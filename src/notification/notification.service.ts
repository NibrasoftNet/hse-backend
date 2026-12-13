import {
  HttpException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import type { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity.js';
import {
  DataSource,
  In,
  IsNull,
  LessThanOrEqual,
  Not,
  type EntityManager,
  type FindOptionsWhere,
  type Repository,
} from 'typeorm';
import { WorkerService } from 'nestjs-graphile-worker';
import { Member } from '../auth/entities/member.entity.js';
import { User } from '../auth/entities/user.entity.js';
import { OrganizationType } from '../auth/organization/organization.constants.js';
import type { AllConfigType } from '../config/config.type.js';
import { MailService } from '../mail/mail.service.js';
import { FirebaseMessagingService } from '../utils/firabase-fcm/firebase.service.js';
import { RegisterDeviceTokenDto } from './dto/register-device-token.dto.js';
import { NotificationQueryDto } from './dto/notification-query.dto.js';
import { DeviceTokenEntity } from './entities/device-token.entity.js';
import { NotificationDeliveryEntity } from './entities/notification-delivery.entity.js';
import { NotificationRecipientEntity } from './entities/notification-recipient.entity.js';
import { NotificationEntity } from './entities/notification.entity.js';
import type {
  CreateNotificationInput,
  DispatchNotificationResult,
} from './interfaces/create-notification-input.js';
import type { NotificationJobPayload } from './interfaces/notification-job-payload.js';
import {
  DEFAULT_NOTIFICATION_CHANNELS,
  NotificationChannel,
  NotificationDeliveryStatus,
} from './notification.enum.js';
import { buildNotificationContent } from './notification.templates.js';

export const NOTIFICATION_DISPATCH_TASK = 'notification.dispatch';
const MAX_DELIVERY_ATTEMPTS = 3;

type DeliveryContext = {
  notification: NotificationEntity;
  user: User | undefined;
  member: Member | undefined;
  deviceTokens: string[];
};

@Injectable()
export class NotificationService {
  private readonly logger = new Logger(NotificationService.name);

  constructor(
    @InjectRepository(NotificationEntity)
    private readonly notifications: Repository<NotificationEntity>,
    @InjectRepository(NotificationRecipientEntity)
    private readonly recipients: Repository<NotificationRecipientEntity>,
    @InjectRepository(NotificationDeliveryEntity)
    private readonly deliveries: Repository<NotificationDeliveryEntity>,
    @InjectRepository(DeviceTokenEntity)
    private readonly deviceTokens: Repository<DeviceTokenEntity>,
    @InjectRepository(User)
    private readonly users: Repository<User>,
    private readonly dataSource: DataSource,
    private readonly workerService: WorkerService,
    private readonly mailService: MailService,
    private readonly messagingService: FirebaseMessagingService,
    private readonly configService: ConfigService<AllConfigType>,
  ) {}

  /**
   * Persists one logical event and either dispatches it now (immediate) or
   * schedules it for `scheduledFor` (programmed reminder). The unique
   * `dedupeKey` makes repeated workflow transitions idempotent.
   */
  async create(input: CreateNotificationInput): Promise<NotificationEntity> {
    if (input.recipientUserIds.length === 0) {
      throw new Error('A notification needs at least one recipient.');
    }

    const dedupeKey = input.dedupeKey ?? null;
    if (dedupeKey) {
      const existing = await this.notifications.findOne({
        where: { dedupeKey },
      });
      if (existing) {
        return existing;
      }
    }

    const content = {
      ...buildNotificationContent(input.type, input.templateData ?? {}),
      ...input.content,
    };
    const notification = this.notifications.create({
      type: input.type,
      dedupeKey,
      organizationId: input.organizationId ?? null,
      findingId: input.findingId ?? null,
      title: content.title,
      body: content.body,
      deepLink: content.deepLink ?? null,
      payload: {
        ...input.payload,
        recipientUserIds: [...new Set(input.recipientUserIds)],
        channels: input.channels ?? DEFAULT_NOTIFICATION_CHANNELS,
      },
      scheduledFor: input.scheduledFor ?? null,
      createdBy: input.createdBy ?? null,
    });

    let saved: NotificationEntity;
    try {
      saved = await this.notifications.save(notification);
    } catch (error: unknown) {
      if (dedupeKey && isUniqueViolation(error)) {
        const existing = await this.notifications.findOne({
          where: { dedupeKey },
        });
        if (existing) {
          return existing;
        }
      }
      throw error;
    }

    if (input.scheduledFor && input.scheduledFor.getTime() > Date.now()) {
      await this.workerService.addJob(
        NOTIFICATION_DISPATCH_TASK,
        { notificationId: saved.id } satisfies NotificationJobPayload,
        {
          runAt: input.scheduledFor,
          jobKey: dedupeKey ?? `notification:${saved.id}`,
          jobKeyMode: 'replace',
          maxAttempts: MAX_DELIVERY_ATTEMPTS + 2,
        },
      );
      return saved;
    }

    try {
      await this.dispatch(saved.id);
    } catch (error: unknown) {
      // A transient provider failure must not fail the business transaction.
      // The worker retries with the same job key and per-delivery guards.
      this.logger.warn(
        `Immediate notification ${saved.id} will be retried: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      await this.workerService.addJob(
        NOTIFICATION_DISPATCH_TASK,
        { notificationId: saved.id } satisfies NotificationJobPayload,
        {
          jobKey: dedupeKey ?? `notification:${saved.id}`,
          jobKeyMode: 'replace',
          maxAttempts: MAX_DELIVERY_ATTEMPTS + 2,
        },
      );
    }
    return saved;
  }

  async cancelScheduledFindingNotifications(findingId: string): Promise<void> {
    await this.notifications.update(
      {
        findingId,
        scheduledFor: Not(IsNull()),
        dispatchedAt: IsNull(),
        cancelledAt: IsNull(),
      },
      { cancelledAt: new Date() },
    );
  }

  /**
   * Fans an event out to one inbox row per recipient and one delivery row per
   * recipient/channel. Safe to call again after a worker retry: delivered
   * channels are left alone, transient failures are retried up to the bound.
   */
  async dispatch(notificationId: string): Promise<DispatchNotificationResult> {
    const result = await this.dataSource.transaction(async (manager) => {
      const eventRepository = manager.getRepository(NotificationEntity);
      const notification = await eventRepository.findOne({
        where: { id: notificationId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!notification) {
        throw new NotFoundException('Notification not found.');
      }
      if (notification.dispatchedAt) {
        return { skipped: true, retryable: false };
      }
      if (notification.cancelledAt) {
        return { skipped: true, retryable: false };
      }

      const recipients = await this.ensureRecipients(manager, notification);
      const users = await manager.getRepository(User).find({
        where: { id: In(recipients.map((recipient) => recipient.userId)) },
      });
      const memberships =
        recipients.length > 0 &&
        this.resolveChannels(notification).includes(NotificationChannel.EMAIL)
          ? await manager.getRepository(Member).find({
              where: { userId: In(recipients.map((item) => item.userId)) },
              relations: { organization: true },
            })
          : [];
      const tokens = await manager.getRepository(DeviceTokenEntity).find({
        where: {
          userId: In(recipients.map((recipient) => recipient.userId)),
          active: true,
        },
      });
      const userById = new Map(users.map((user) => [user.id, user]));
      const membershipsByUserId = new Map<string, Member[]>();
      for (const membership of memberships) {
        const userMemberships =
          membershipsByUserId.get(membership.userId) ?? [];
        userMemberships.push(membership);
        membershipsByUserId.set(membership.userId, userMemberships);
      }
      const tokensByUser = new Map<string, string[]>();
      for (const token of tokens) {
        const list = tokensByUser.get(token.userId) ?? [];
        if (!list.includes(token.token)) {
          list.push(token.token);
        }
        tokensByUser.set(token.userId, list);
      }

      let retryable = false;
      for (const recipient of recipients) {
        const context: DeliveryContext = {
          notification,
          user: userById.get(recipient.userId),
          member: this.selectRecipientMember(
            notification,
            membershipsByUserId.get(recipient.userId) ?? [],
          ),
          deviceTokens: tokensByUser.get(recipient.userId) ?? [],
        };
        retryable =
          (await this.dispatchRecipient(manager, recipient, context)) ||
          retryable;
      }

      if (!retryable) {
        notification.dispatchedAt = new Date();
        await eventRepository.save(notification);
      }

      return { skipped: false, retryable };
    });

    if (result.retryable) {
      throw new Error(
        `Notification ${notificationId} has deliveries awaiting retry.`,
      );
    }

    return result;
  }

  async listForUser(userId: string, query: NotificationQueryDto = {}) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const [data, total] = await this.recipients.findAndCount({
      where: this.visibleRecipientWhere(userId),
      relations: { notification: true },
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });
    const unread = await this.recipients.count({
      where: this.visibleRecipientWhere(userId, false),
    });

    return { data, total, page, limit, unread };
  }

  async unreadCount(userId: string): Promise<number> {
    return this.recipients.count({
      where: this.visibleRecipientWhere(userId, false),
    });
  }

  async markRead(
    userId: string,
    recipientId: string,
  ): Promise<NotificationRecipientEntity> {
    const recipient = await this.recipients.findOne({
      where: this.visibleRecipientWhere(userId).map((where) => ({
        ...where,
        id: recipientId,
      })),
    });
    if (!recipient) {
      throw new NotFoundException('Notification not found.');
    }
    if (!recipient.isRead) {
      recipient.isRead = true;
      recipient.readAt = new Date();
      await this.recipients.save(recipient);
    }
    return recipient;
  }

  async markAllRead(userId: string): Promise<{ updated: number }> {
    const result = await this.recipients
      .createQueryBuilder()
      .update()
      .set({ isRead: true, readAt: new Date() })
      .where(
        'user_id = :userId AND is_read = false AND EXISTS (SELECT 1 FROM notification WHERE notification.id = notification_recipient.notification_id AND notification.cancelled_at IS NULL AND (notification.scheduled_for IS NULL OR notification.scheduled_for <= :now))',
        { userId, now: new Date() },
      )
      .execute();
    return { updated: result.affected ?? 0 };
  }

  async registerDeviceToken(
    userId: string,
    dto: RegisterDeviceTokenDto,
  ): Promise<DeviceTokenEntity> {
    const existing = await this.deviceTokens.findOne({
      where: { token: dto.token },
    });
    if (existing) {
      existing.userId = userId;
      existing.platform = dto.platform ?? existing.platform;
      existing.active = true;
      existing.lastSeenAt = new Date();
      return this.deviceTokens.save(existing);
    }

    return this.deviceTokens.save(
      this.deviceTokens.create({
        userId,
        token: dto.token,
        platform: dto.platform ?? 'WEB',
        active: true,
        lastSeenAt: new Date(),
      }),
    );
  }

  async removeDeviceToken(userId: string, token: string): Promise<void> {
    await this.deviceTokens.delete({ userId, token });
  }

  private async ensureRecipients(
    manager: EntityManager,
    notification: NotificationEntity,
  ): Promise<NotificationRecipientEntity[]> {
    const repository = manager.getRepository(NotificationRecipientEntity);
    const userIds = [
      ...new Set(
        (notification.payload?.recipientUserIds as string[] | undefined) ?? [],
      ),
    ];

    if (userIds.length === 0) {
      return [];
    }

    await repository
      .createQueryBuilder()
      .insert()
      .into(NotificationRecipientEntity)
      .values(
        userIds.map(
          (userId) =>
            ({
              notificationId: notification.id,
              userId,
              isRead: false,
              readAt: null,
            }) as QueryDeepPartialEntity<NotificationRecipientEntity>,
        ),
      )
      .orIgnore()
      .execute();

    return repository.find({
      where: { notificationId: notification.id },
      order: { createdAt: 'ASC' },
    });
  }

  private visibleRecipientWhere(
    userId: string,
    isRead?: boolean,
  ): FindOptionsWhere<NotificationRecipientEntity>[] {
    const now = new Date();
    const recipientFilter: FindOptionsWhere<NotificationRecipientEntity> = {
      userId,
      ...(isRead === undefined ? {} : { isRead }),
    };

    return [
      {
        ...recipientFilter,
        notification: { cancelledAt: IsNull(), scheduledFor: IsNull() },
      },
      {
        ...recipientFilter,
        notification: {
          cancelledAt: IsNull(),
          scheduledFor: LessThanOrEqual(now),
        },
      },
    ];
  }

  private async dispatchRecipient(
    manager: EntityManager,
    recipient: NotificationRecipientEntity,
    context: DeliveryContext,
  ): Promise<boolean> {
    const channels = this.resolveChannels(context.notification);
    let retryable = false;

    for (const channel of channels) {
      const delivery = await this.ensureDelivery(manager, recipient, channel);
      if (
        delivery.status === NotificationDeliveryStatus.SENT ||
        delivery.status === NotificationDeliveryStatus.SKIPPED ||
        delivery.status === NotificationDeliveryStatus.FAILED
      ) {
        continue;
      }

      try {
        await this.sendOnChannel(channel, recipient, context);
        delivery.status = NotificationDeliveryStatus.SENT;
        delivery.sentAt = new Date();
        delivery.lastError = null;
      } catch (error: unknown) {
        if (error instanceof UnavailableChannelError) {
          delivery.status = NotificationDeliveryStatus.SKIPPED;
          delivery.lastError = error.message;
        } else {
          delivery.attempts += 1;
          delivery.lastError = safeErrorMessage(error);
          if (delivery.attempts >= MAX_DELIVERY_ATTEMPTS) {
            delivery.status = NotificationDeliveryStatus.FAILED;
          } else {
            delivery.status = NotificationDeliveryStatus.RETRYING;
            retryable = true;
          }
        }
        this.logger.warn(
          `Notification ${context.notification.id} ${channel} delivery failed for ${recipient.userId}: ${delivery.lastError}`,
        );
      }

      await manager.getRepository(NotificationDeliveryEntity).save(delivery);
    }

    return retryable;
  }

  private async ensureDelivery(
    manager: EntityManager,
    recipient: NotificationRecipientEntity,
    channel: NotificationChannel,
  ): Promise<NotificationDeliveryEntity> {
    const repository = manager.getRepository(NotificationDeliveryEntity);
    await repository
      .createQueryBuilder()
      .insert()
      .into(NotificationDeliveryEntity)
      .values({
        recipientId: recipient.id,
        userId: recipient.userId,
        channel,
        status: NotificationDeliveryStatus.QUEUED,
        attempts: 0,
      })
      .orIgnore()
      .execute();

    const delivery = await repository.findOneOrFail({
      where: { recipientId: recipient.id, channel },
    });
    return delivery;
  }

  private async sendOnChannel(
    channel: NotificationChannel,
    recipient: NotificationRecipientEntity,
    context: DeliveryContext,
  ): Promise<void> {
    if (channel === NotificationChannel.IN_APP) {
      return;
    }

    if (channel === NotificationChannel.EMAIL) {
      if (!context.user?.email) {
        throw new UnavailableChannelError('Recipient has no email address.');
      }
      await this.mailService.sendNotification(context.user.email, {
        title: context.notification.title,
        body: context.notification.body,
        deepLink: this.emailDeepLink(context),
      });
      return;
    }

    if (context.deviceTokens.length === 0) {
      throw new UnavailableChannelError(
        'Recipient has no active device token.',
      );
    }

    await this.messagingService
      .sendNotification({
        tokens: context.deviceTokens,
        notification: {
          title: context.notification.title,
          body: context.notification.body,
        },
        webpush: {
          notification: {
            icon: '/notification-icon.png',
            image: '/notification-image.png',
          },
        },
        data: {
          notificationId: context.notification.id,
          deepLink: context.notification.deepLink ?? '',
        },
      })
      .catch(async (error: unknown) => {
        if (!hasInvalidTokenCode(error)) {
          throw error;
        }

        // Firebase reports dead registrations instead of delivering to them.
        // Deactivate them so later notifications skip the same dead tokens.
        await this.deviceTokens.update(
          { token: In(context.deviceTokens) },
          { active: false },
        );
        throw new UnavailableChannelError(
          'Device tokens are no longer registered.',
        );
      });
  }

  private resolveChannels(
    notification: NotificationEntity,
  ): NotificationChannel[] {
    const payloadChannels = notification.payload?.channels as
      NotificationChannel[] | undefined;
    return payloadChannels?.length
      ? payloadChannels
      : DEFAULT_NOTIFICATION_CHANNELS;
  }

  private selectRecipientMember(
    notification: NotificationEntity,
    memberships: Member[],
  ): Member | undefined {
    return (
      memberships.find(
        (membership) =>
          membership.organizationId === notification.organizationId,
      ) ??
      memberships.find(
        (membership) =>
          membership.organization?.type === OrganizationType.CONTRACTOR,
      ) ??
      memberships.find(
        (membership) =>
          membership.organization?.type === OrganizationType.CLIENT,
      ) ??
      memberships[0]
    );
  }

  private emailDeepLink(context: DeliveryContext): string | null {
    const { notification, member } = context;
    if (!notification.deepLink) {
      return null;
    }

    const isContractor =
      member?.organization?.type === OrganizationType.CONTRACTOR;
    const frontendUrl = new URL(
      isContractor
        ? (this.configService.get('app.contractorFrontendUrl', {
            infer: true,
          }) ?? 'http://localhost:4003')
        : (this.configService.get('app.clientFrontendUrl', { infer: true }) ??
            'http://localhost:4002'),
    );
    const tenantId = isContractor
      ? member.organizationId
      : (notification.organizationId ?? member?.organizationId);
    const route = new URL(notification.deepLink, frontendUrl);
    const findingPath =
      notification.findingId && tenantId
        ? `/${encodeURIComponent(tenantId)}/findings/${encodeURIComponent(notification.findingId)}`
        : `${route.pathname}${route.search}${route.hash}`;

    return new URL(findingPath, frontendUrl).toString();
  }
}

class UnavailableChannelError extends Error {}

const INVALID_TOKEN_CODES = [
  'messaging/registration-token-not-registered',
  'messaging/invalid-registration-token',
  'messaging/invalid-argument',
];

function hasInvalidTokenCode(error: unknown): boolean {
  if (!(error instanceof HttpException)) {
    return false;
  }
  const response = JSON.stringify(error.getResponse());
  return INVALID_TOKEN_CODES.some((code) => response.includes(code));
}

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === '23505'
  );
}

function safeErrorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : 'Delivery failed';
  return message.slice(0, 500);
}
