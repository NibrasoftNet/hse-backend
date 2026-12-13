import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, type Repository } from 'typeorm';
import { WorkerService } from 'nestjs-graphile-worker';
import { NotificationEntity } from './entities/notification.entity.js';
import type { NotificationJobPayload } from './interfaces/notification-job-payload.js';
import {
  NOTIFICATION_DISPATCH_TASK,
  NotificationService,
} from './notification.service.js';

/**
 * Recovers work after a restart. Scheduled events are re-queued with a
 * deterministic job key, and immediate events that never reached a terminal
 * state are dispatched again; delivery rows make that re-run idempotent.
 */
@Injectable()
export class NotificationRecoveryService implements OnApplicationBootstrap {
  private readonly logger = new Logger(NotificationRecoveryService.name);

  constructor(
    @InjectRepository(NotificationEntity)
    private readonly notifications: Repository<NotificationEntity>,
    private readonly workerService: WorkerService,
    private readonly notificationService: NotificationService,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    if (process.env.NOTIFICATION_WORKER_ENABLED === 'false') {
      return;
    }

    const pending = await this.notifications.find({
      where: { dispatchedAt: IsNull(), cancelledAt: IsNull() },
      order: { createdAt: 'ASC' },
      take: 500,
    });

    for (const notification of pending) {
      try {
        if (
          notification.scheduledFor &&
          notification.scheduledFor.getTime() > Date.now()
        ) {
          await this.workerService.addJob(
            NOTIFICATION_DISPATCH_TASK,
            {
              notificationId: notification.id,
            } satisfies NotificationJobPayload,
            {
              runAt: notification.scheduledFor,
              jobKey:
                notification.dedupeKey ?? `notification:${notification.id}`,
              jobKeyMode: 'replace',
              maxAttempts: 5,
            },
          );
        } else {
          await this.notificationService.dispatch(notification.id);
        }
      } catch (error: unknown) {
        this.logger.warn(
          `Could not recover notification ${notification.id}: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
      }
    }
  }
}
