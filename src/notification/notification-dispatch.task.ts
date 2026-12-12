import { Injectable, Logger } from '@nestjs/common';
import { Task, TaskHandler } from 'nestjs-graphile-worker';
import type { JobHelpers } from 'graphile-worker';
import type { NotificationJobPayload } from '../notification/interfaces/notification-job-payload.js';
import { NotificationService } from '../notification/notification.service.js';

/**
 * Executes immediate notifications and programmed reminders. Graphile Worker
 * claims each job once; the service itself also guards on the event's
 * `dispatchedAt` and per-delivery rows, so retries never duplicate a sent
 * channel.
 */
@Injectable()
@Task('notification.dispatch')
export class NotificationDispatchTask {
  private readonly logger = new Logger(NotificationDispatchTask.name);

  constructor(private readonly notifications: NotificationService) {}

  @TaskHandler()
  async handler(payload: NotificationJobPayload, helpers?: JobHelpers) {
    this.logger.log(
      `Dispatching notification ${payload.notificationId} (attempt ${helpers?.job.attempts ?? 1})`,
    );
    await this.notifications.dispatch(payload.notificationId);
  }
}
