import { HttpException, NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import type { DataSource, EntityManager, Repository } from 'typeorm';
import { Member } from '../auth/entities/member.entity.js';
import { User } from '../auth/entities/user.entity.js';
import { OrganizationType } from '../auth/organization/organization.constants.js';
import { DeviceTokenEntity } from './entities/device-token.entity.js';
import { NotificationDeliveryEntity } from './entities/notification-delivery.entity.js';
import { NotificationRecipientEntity } from './entities/notification-recipient.entity.js';
import { NotificationEntity } from './entities/notification.entity.js';
import {
  NotificationChannel,
  NotificationDeliveryStatus,
  NotificationEventType,
} from './notification.enum.js';
import { NOTIFICATION_TEMPLATES } from './notification.templates.js';
import {
  NOTIFICATION_DISPATCH_TASK,
  NotificationService,
} from './notification.service.js';

function queryBuilder() {
  const builder = {
    insert: vi.fn(() => builder),
    into: vi.fn(() => builder),
    values: vi.fn(() => builder),
    orIgnore: vi.fn(() => builder),
    update: vi.fn(() => builder),
    set: vi.fn(() => builder),
    where: vi.fn(() => builder),
    execute: vi.fn(async () => ({ affected: 1 })),
  };
  return builder;
}

function createNotificationRepository() {
  return {
    create: vi.fn((input: Partial<NotificationEntity>) => input),
    save: vi.fn(async (input: NotificationEntity) =>
      Object.assign(new NotificationEntity(), input, {
        id: input.id ?? 'notification-id',
      }),
    ),
    findOne: vi.fn(),
    update: vi.fn(async () => ({ affected: 1 })),
  };
}

function createDispatcher(input: {
  users?: User[];
  members?: Member[];
  deviceTokens?: DeviceTokenEntity[];
  mailSend?: ReturnType<typeof vi.fn>;
  pushSend?: ReturnType<typeof vi.fn>;
  existingDeliveries?: NotificationDeliveryEntity[];
  notification?: Partial<NotificationEntity>;
}) {
  const recipients: NotificationRecipientEntity[] = (
    (input.notification?.payload?.recipientUserIds as string[] | undefined) ??
    []
  ).map((userId, index) => ({
    id: `recipient-${index}`,
    notificationId: 'notification-id',
    userId,
    isRead: false,
    readAt: null,
    createdAt: new Date(),
  })) as NotificationRecipientEntity[];

  const deliveries = new Map<string, NotificationDeliveryEntity>();
  for (const delivery of input.existingDeliveries ?? []) {
    deliveries.set(`${delivery.recipientId}:${delivery.channel}`, delivery);
  }

  const notification: NotificationEntity = {
    id: 'notification-id',
    type: NotificationEventType.INT_DISPATCH,
    dedupeKey: 'dedupe',
    organizationId: null,
    findingId: 'finding-id',
    title: 'Finding HSE-1 is ready to claim',
    body: 'Respond before the target date.',
    deepLink: '/findings/finding-id',
    payload: { recipientUserIds: ['user-1'], channels: [] },
    scheduledFor: null,
    dispatchedAt: null,
    cancelledAt: null,
    createdBy: null,
    ...input.notification,
  } as NotificationEntity;

  const notificationRepository = {
    findOne: vi.fn(async () => notification),
    save: vi.fn(async (value: NotificationEntity) => value),
  };
  const recipientRepository = {
    createQueryBuilder: vi.fn(() => queryBuilder()),
    find: vi.fn(async () => recipients),
  };
  const deliveryRepository = {
    createQueryBuilder: vi.fn(() => queryBuilder()),
    findOneOrFail: vi.fn(
      async ({
        where,
      }: {
        where: { recipientId: string; channel: NotificationChannel };
      }) => {
        const key = `${where.recipientId}:${where.channel}`;
        if (!deliveries.has(key)) {
          deliveries.set(key, {
            id: `delivery-${deliveries.size}`,
            recipientId: where.recipientId,
            userId: 'user-1',
            channel: where.channel,
            status: NotificationDeliveryStatus.QUEUED,
            attempts: 0,
            sentAt: null,
            lastError: null,
          } as NotificationDeliveryEntity);
        }
        return deliveries.get(key);
      },
    ),
    save: vi.fn(async (value: NotificationDeliveryEntity) => value),
  };
  const userRepository = {
    find: vi.fn(async () => input.users ?? []),
  };
  const memberRepository = {
    find: vi.fn(async () => input.members ?? []),
  };
  const deviceTokenRepository = {
    find: vi.fn(async () => input.deviceTokens ?? []),
  };

  const manager = {
    getRepository: vi.fn((entity: unknown) => {
      if (entity === NotificationEntity) return notificationRepository;
      if (entity === NotificationRecipientEntity) return recipientRepository;
      if (entity === NotificationDeliveryEntity) return deliveryRepository;
      if (entity === User) return userRepository;
      if (entity === Member) return memberRepository;
      if (entity === DeviceTokenEntity) return deviceTokenRepository;
      throw new Error('Unexpected repository');
    }),
  } as unknown as EntityManager;

  const dataSource = {
    transaction: vi.fn(
      async (run: (manager: EntityManager) => Promise<unknown>) => run(manager),
    ),
  } as unknown as DataSource;

  return {
    dataSource,
    deliveries,
    notification,
    notificationRepository,
    recipientRepository,
    deliveryRepository,
    memberRepository,
  };
}

function createService(
  options: {
    notifications?: ReturnType<typeof createNotificationRepository>;
    dataSource?: DataSource;
    worker?: { addJob: ReturnType<typeof vi.fn> };
    mail?: { sendNotification: ReturnType<typeof vi.fn> };
    messaging?: { sendNotification: ReturnType<typeof vi.fn> };
    recipients?: Partial<Repository<NotificationRecipientEntity>>;
    deviceTokens?: Partial<Repository<DeviceTokenEntity>>;
    users?: Partial<Repository<User>>;
    config?: { get: (key: string) => string | undefined };
  } = {},
) {
  const notifications = options.notifications ?? createNotificationRepository();
  const recipients = {
    findAndCount: vi.fn(async () => [[], 0]),
    count: vi.fn(async () => 0),
    findOne: vi.fn(),
    save: vi.fn(),
    createQueryBuilder: vi.fn(() => queryBuilder()),
    ...options.recipients,
  };
  const deviceTokens = {
    update: vi.fn(async () => ({ affected: 0 })),
    findOne: vi.fn(),
    create: vi.fn((input) => input),
    save: vi.fn(),
    delete: vi.fn(),
    ...options.deviceTokens,
  };
  const users = {
    find: vi.fn(async () => []),
    ...options.users,
  };
  const worker = options.worker ?? { addJob: vi.fn(async () => ({})) };
  const mail = options.mail ?? {
    sendNotification: vi.fn(async () => undefined),
  };
  const messaging = options.messaging ?? {
    sendNotification: vi.fn(async () => undefined),
  };
  const config =
    options.config ??
    ({
      get: (key: string) =>
        ({
          'app.clientFrontendUrl': 'https://client.example',
          'app.contractorFrontendUrl': 'https://contractor.example',
        })[key],
    } satisfies { get: (key: string) => string | undefined });

  const service = new NotificationService(
    notifications as unknown as Repository<NotificationEntity>,
    recipients as unknown as Repository<NotificationRecipientEntity>,
    {} as Repository<NotificationDeliveryEntity>,
    deviceTokens as unknown as Repository<DeviceTokenEntity>,
    users as Repository<User>,
    (options.dataSource ?? { transaction: vi.fn() }) as DataSource,
    worker as never,
    mail as never,
    messaging as never,
    config as never,
  );

  return {
    service,
    notifications,
    recipients,
    deviceTokens,
    users,
    worker,
    mail,
    messaging,
  };
}

describe('NotificationService', () => {
  it('stores an immediate event and dispatches it right away', async () => {
    const { service, notifications, worker } = createService();
    const dispatch = vi
      .spyOn(service, 'dispatch')
      .mockResolvedValue({ skipped: false, retryable: false });

    await service.create({
      type: NotificationEventType.INT_DISPATCH,
      recipientUserIds: ['user-1'],
      findingId: 'finding-id',
      templateData: { findingNumber: 'HSE-1', description: 'Missing guard' },
    });

    expect(notifications.save).toHaveBeenCalledWith(
      expect.objectContaining({
        type: NotificationEventType.INT_DISPATCH,
        title: expect.stringContaining('HSE-1'),
        findingId: 'finding-id',
        payload: expect.objectContaining({
          recipientUserIds: ['user-1'],
          channels: [
            NotificationChannel.IN_APP,
            NotificationChannel.EMAIL,
            NotificationChannel.PUSH,
          ],
        }),
      }),
    );
    expect(worker.addJob).not.toHaveBeenCalled();
    expect(dispatch).toHaveBeenCalledWith('notification-id');
  });

  it('queues a retry instead of failing the caller when immediate dispatch fails', async () => {
    const { service, worker } = createService();
    vi.spyOn(service, 'dispatch').mockRejectedValue(new Error('SMTP timeout'));

    await expect(
      service.create({
        type: NotificationEventType.INT_DISPATCH,
        recipientUserIds: ['user-1'],
        dedupeKey: 'retry-me',
      }),
    ).resolves.toMatchObject({ id: 'notification-id' });

    expect(worker.addJob).toHaveBeenCalledWith(
      NOTIFICATION_DISPATCH_TASK,
      { notificationId: 'notification-id' },
      expect.objectContaining({ jobKey: 'retry-me', jobKeyMode: 'replace' }),
    );
  });

  it('schedules a programmed reminder with an idempotent job key', async () => {
    const { service, worker } = createService();
    const dispatch = vi.spyOn(service, 'dispatch');
    const runAt = new Date(Date.now() + 60 * 60 * 1000);

    await service.create({
      type: NotificationEventType.INT_REMINDER_4H,
      recipientUserIds: ['user-1'],
      findingId: 'finding-id',
      dedupeKey: 'finding-id:reminder-4h',
      scheduledFor: runAt,
    });

    expect(worker.addJob).toHaveBeenCalledWith(
      NOTIFICATION_DISPATCH_TASK,
      { notificationId: 'notification-id' },
      expect.objectContaining({
        runAt,
        jobKey: 'finding-id:reminder-4h',
        jobKeyMode: 'replace',
      }),
    );
    expect(dispatch).not.toHaveBeenCalled();
  });

  it('cancels future finding reminders without deleting their records', async () => {
    const { service, notifications } = createService();

    await service.cancelScheduledFindingNotifications('finding-id');

    expect(notifications.update).toHaveBeenCalledWith(
      expect.objectContaining({
        findingId: 'finding-id',
        cancelledAt: expect.anything(),
      }),
      { cancelledAt: expect.any(Date) },
    );
  });

  it('hides future and canceled reminders from inbox and unread counts', async () => {
    const inboxFilters: Record<string, unknown>[][] = [];
    const findAndCount = vi.fn(
      async (options: { where: Record<string, unknown>[] }) => {
        inboxFilters.push(options.where);
        return [[], 0] as const;
      },
    );
    const count = vi.fn(async () => 0);
    const { service } = createService({
      recipients: {
        findAndCount: findAndCount as never,
        count: count as never,
      },
    });

    await service.listForUser('user-1');

    const where = inboxFilters[0] ?? [];
    expect(where).toHaveLength(2);
    for (const condition of where) {
      expect(condition).toMatchObject({
        userId: 'user-1',
        notification: {
          cancelledAt: expect.anything(),
          scheduledFor: expect.anything(),
        },
      });
    }
    expect(count).toHaveBeenCalled();
  });

  it('marks only visible notifications as read when clearing the inbox', async () => {
    const builder = queryBuilder();
    const { service } = createService({
      recipients: { createQueryBuilder: vi.fn(() => builder) as never },
    });

    await service.markAllRead('user-1');

    expect(builder.where).toHaveBeenCalledWith(
      expect.stringContaining('notification.scheduled_for <= :now'),
      expect.objectContaining({ userId: 'user-1', now: expect.any(Date) }),
    );
    expect(builder.where).toHaveBeenCalledWith(
      expect.stringContaining('notification.cancelled_at IS NULL'),
      expect.any(Object),
    );
  });

  it('returns the existing event for a repeated dedupe key', async () => {
    const notifications = createNotificationRepository();
    notifications.findOne.mockResolvedValue({
      id: 'existing-id',
      dedupeKey: 'same-event',
    } as NotificationEntity);
    const { service } = createService({ notifications });

    const result = await service.create({
      type: NotificationEventType.INT_DISPATCH,
      recipientUserIds: ['user-1'],
      dedupeKey: 'same-event',
    });

    expect(result.id).toBe('existing-id');
    expect(notifications.save).not.toHaveBeenCalled();
  });

  it('creates inbox and sent delivery rows for in-app recipients', async () => {
    const dispatch = createDispatcher({
      users: [{ id: 'user-1', email: 'user@example.com' } as User],
      notification: {
        payload: { recipientUserIds: ['user-1'], channels: [] },
      },
    });
    const { service } = createService({
      dataSource: dispatch.dataSource,
      mail: { sendNotification: vi.fn(async () => undefined) },
      messaging: { sendNotification: vi.fn(async () => undefined) },
    });

    const result = await service.dispatch('notification-id');

    expect(result).toEqual({ skipped: false, retryable: false });
    expect(dispatch.notificationRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({ dispatchedAt: expect.any(Date) }),
    );
  });

  it('skips a reminder that was canceled before its worker job ran', async () => {
    const dispatch = createDispatcher({
      notification: {
        cancelledAt: new Date(),
        payload: { recipientUserIds: ['user-1'], channels: [] },
      },
    });
    const { service } = createService({ dataSource: dispatch.dataSource });

    await expect(service.dispatch('notification-id')).resolves.toEqual({
      skipped: true,
      retryable: false,
    });
    expect(dispatch.recipientRepository.find).not.toHaveBeenCalled();
  });

  it('marks a delivery skipped when no push token exists', async () => {
    const dispatch = createDispatcher({
      users: [{ id: 'user-1', email: 'user@example.com' } as User],
      notification: {
        payload: {
          recipientUserIds: ['user-1'],
          channels: [NotificationChannel.PUSH],
        },
      },
    });
    const { service } = createService({ dataSource: dispatch.dataSource });

    const result = await service.dispatch('notification-id');

    expect(result.retryable).toBe(false);
    expect(dispatch.deliveries.get('recipient-0:PUSH')?.status).toBe(
      NotificationDeliveryStatus.SKIPPED,
    );
  });

  it('sends push notifications to active device-token rows', async () => {
    const dispatch = createDispatcher({
      users: [
        {
          id: 'user-1',
          email: 'user@example.com',
        } as User,
      ],
      deviceTokens: [
        {
          id: 'device-1',
          userId: 'user-1',
          token: 'fcm-device-token',
          platform: 'WEB',
          active: true,
          lastSeenAt: new Date(),
        } as DeviceTokenEntity,
      ],
      notification: {
        payload: {
          recipientUserIds: ['user-1'],
          channels: [NotificationChannel.PUSH],
        },
      },
    });
    const messaging = { sendNotification: vi.fn(async () => undefined) };
    const { service } = createService({
      dataSource: dispatch.dataSource,
      messaging,
    });

    await service.dispatch('notification-id');

    expect(messaging.sendNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        tokens: ['fcm-device-token'],
        notification: {
          title: 'Finding HSE-1 is ready to claim',
          body: 'Respond before the target date.',
        },
        webpush: {
          notification: {
            icon: '/notification-icon.png',
            image: '/notification-image.png',
          },
        },
        data: {
          notificationId: 'notification-id',
          deepLink: '/findings/finding-id',
        },
      }),
    );
  });

  it('registers a device token in the device-token registry', async () => {
    const deviceToken = {
      id: 'device-1',
      userId: 'user-1',
      token: 'fcm-device-token',
      platform: 'WEB',
      active: false,
      lastSeenAt: null,
    } as DeviceTokenEntity;
    const { service, deviceTokens } = createService({
      deviceTokens: {
        findOne: vi.fn().mockResolvedValue(deviceToken),
        save: vi.fn(async (value) => value),
      },
    });
    const result = await service.registerDeviceToken('user-1', {
      token: 'fcm-device-token',
    });

    expect(result).toMatchObject({ active: true, token: 'fcm-device-token' });
    expect(deviceTokens.save).toHaveBeenCalledWith(
      expect.objectContaining({ active: true, token: 'fcm-device-token' }),
    );
  });

  it('deactivates device tokens Firebase reports as unregistered', async () => {
    const dispatch = createDispatcher({
      users: [{ id: 'user-1', email: 'user@example.com' } as User],
      deviceTokens: [
        {
          id: 'device-1',
          userId: 'user-1',
          token: 'stale-token',
          active: true,
        } as DeviceTokenEntity,
      ],
      notification: {
        payload: {
          recipientUserIds: ['user-1'],
          channels: [NotificationChannel.PUSH],
        },
      },
    });
    const messaging = {
      sendNotification: vi.fn(async () => {
        throw new HttpException(
          {
            status: 424,
            errors: {
              firebase: 'Failed to send 1 notification(s)',
              errorCodes: ['messaging/registration-token-not-registered'],
            },
          },
          424,
        );
      }),
    };
    const updateToken = vi.fn(
      async (_criteria: unknown, _partialEntity: unknown) => ({ affected: 0 }),
    );
    const { service } = createService({
      dataSource: dispatch.dataSource,
      messaging,
      deviceTokens: { update: updateToken as never },
    });

    await expect(service.dispatch('notification-id')).resolves.toEqual({
      skipped: false,
      retryable: false,
    });

    const delivery = dispatch.deliveries.get('recipient-0:PUSH');
    expect(delivery?.status).toBe(NotificationDeliveryStatus.SKIPPED);
    expect(delivery?.lastError).toContain('no longer registered');
    expect(updateToken).toHaveBeenCalledWith(
      { token: expect.anything() },
      { active: false },
    );
    const updateCriteria = updateToken.mock.calls.at(0)?.[0] as {
      token: { _value: string[] };
    };
    const tokens = updateCriteria.token;
    expect(tokens._value).toEqual(['stale-token']);
  });

  it('retries transient email failures and marks permanent exhaustion failed', async () => {
    const dispatch = createDispatcher({
      users: [{ id: 'user-1', email: 'user@example.com' } as User],
      notification: {
        payload: {
          recipientUserIds: ['user-1'],
          channels: [NotificationChannel.EMAIL],
        },
      },
    });
    const mail = {
      sendNotification: vi.fn(async () => {
        throw new Error('SMTP timeout');
      }),
    };
    const { service } = createService({
      dataSource: dispatch.dataSource,
      mail,
    });

    await expect(service.dispatch('notification-id')).rejects.toThrow(
      /awaiting retry/,
    );
    const delivery = dispatch.deliveries.get('recipient-0:EMAIL');
    expect(delivery?.status).toBe(NotificationDeliveryStatus.RETRYING);
    expect(delivery?.attempts).toBe(1);
    expect(delivery?.lastError).toContain('SMTP timeout');

    dispatch.notificationRepository.findOne.mockResolvedValue(
      Object.assign(new NotificationEntity(), dispatch.notification, {
        payload: {
          recipientUserIds: ['user-1'],
          channels: [NotificationChannel.EMAIL],
        },
        dispatchedAt: null,
      }),
    );
    delivery!.status = NotificationDeliveryStatus.QUEUED;
    delivery!.attempts = 2;

    await expect(service.dispatch('notification-id')).resolves.toEqual({
      skipped: false,
      retryable: false,
    });
    expect(delivery?.status).toBe(NotificationDeliveryStatus.FAILED);
    expect(delivery?.attempts).toBe(3);
  });

  it('uses the recipient app and tenant in finding email links', async () => {
    const dispatch = createDispatcher({
      users: [
        { id: 'client-user', email: 'issuer@example.com' } as User,
        { id: 'contractor-user', email: 'contractor@example.com' } as User,
      ],
      members: [
        {
          userId: 'client-user',
          organizationId: 'client-org',
          organization: { type: OrganizationType.CLIENT },
        } as Member,
        {
          userId: 'contractor-user',
          organizationId: 'contractor-org',
          organization: { type: OrganizationType.CONTRACTOR },
        } as Member,
      ],
      notification: {
        organizationId: 'client-org',
        findingId: 'finding-id',
        deepLink: '/findings/finding-id',
        payload: {
          recipientUserIds: ['client-user', 'contractor-user'],
          channels: [NotificationChannel.EMAIL],
        },
      },
    });
    const mail = { sendNotification: vi.fn(async () => undefined) };
    const { service } = createService({
      dataSource: dispatch.dataSource,
      mail,
    });

    await service.dispatch('notification-id');

    expect(mail.sendNotification).toHaveBeenNthCalledWith(
      1,
      'issuer@example.com',
      expect.objectContaining({
        deepLink: 'https://client.example/client-org/findings/finding-id',
      }),
    );
    expect(mail.sendNotification).toHaveBeenNthCalledWith(
      2,
      'contractor@example.com',
      expect.objectContaining({
        deepLink:
          'https://contractor.example/contractor-org/findings/finding-id',
      }),
    );
  });

  it('does not dispatch the same event twice', async () => {
    const dispatch = createDispatcher({
      notification: {
        dispatchedAt: new Date(),
        payload: { recipientUserIds: ['user-1'], channels: [] },
      },
    });
    const { service } = createService({ dataSource: dispatch.dataSource });

    await expect(service.dispatch('notification-id')).resolves.toEqual({
      skipped: true,
      retryable: false,
    });
    expect(dispatch.recipientRepository.find).not.toHaveBeenCalled();
  });

  it('marks only the signed-in user notification as read', async () => {
    const recipient = Object.assign(new NotificationRecipientEntity(), {
      id: 'recipient-1',
      notificationId: 'notification-id',
      userId: 'user-1',
      isRead: false,
      readAt: null,
    });
    const saveRecipient = vi.fn(
      async (value: NotificationRecipientEntity) => value,
    );
    const { service } = createService({
      recipients: {
        findOne: vi.fn(async () => recipient) as never,
        save: saveRecipient as never,
      },
    });

    await service.markRead('user-1', 'recipient-1');

    expect(saveRecipient).toHaveBeenCalledWith(
      expect.objectContaining({
        isRead: true,
        readAt: expect.any(Date),
      }),
    );
  });

  it('rejects reading another user notification', async () => {
    const { service } = createService({
      recipients: { findOne: vi.fn(async () => null) },
    });

    await expect(
      service.markRead('user-1', 'recipient-2'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('provides a template for every supported notification type', () => {
    for (const type of Object.values(NotificationEventType)) {
      expect(NOTIFICATION_TEMPLATES[type]).toBeTypeOf('function');
      const content = NOTIFICATION_TEMPLATES[type]({ findingNumber: 'HSE-1' });
      expect(content.title.length).toBeGreaterThan(0);
      expect(content.body.length).toBeGreaterThan(0);
    }
  });

  it('uses internal workflow wording for internal approval and verification alerts', () => {
    expect(
      NOTIFICATION_TEMPLATES[NotificationEventType.FINDING_APPROVED]({
        internalFinding: true,
      }).body,
    ).toBe('The finding is approved and ready for internal action.');
    expect(
      NOTIFICATION_TEMPLATES[
        NotificationEventType.FINDING_PENDING_VERIFICATION
      ]({ internalFinding: true }).body,
    ).toBe('An internal response is waiting for verification.');
    expect(
      NOTIFICATION_TEMPLATES[NotificationEventType.FINDING_APPROVED]({}).body,
    ).toBe('The finding is approved and now requires a contractor response.');
  });
});
