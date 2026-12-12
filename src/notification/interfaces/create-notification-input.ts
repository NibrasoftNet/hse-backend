import type {
  NotificationChannel,
  NotificationEventType,
} from '../notification.enum.js';
import type {
  NotificationContent,
  NotificationTemplateData,
} from '../notification.templates.js';

export interface CreateNotificationInput {
  type: NotificationEventType;
  recipientUserIds: string[];
  organizationId?: string | null;
  findingId?: string | null;
  channels?: NotificationChannel[];
  /**
   * Explicit copy for one-off events. When omitted, the type's template is
   * rendered from `templateData`.
   */
  content?: Partial<NotificationContent>;
  templateData?: NotificationTemplateData;
  /**
   * Unique logical-event key. The same key never produces a second event or a
   * second set of deliveries, which makes workflow retries and scheduler
   * recovery idempotent.
   */
  dedupeKey?: string | null;
  /**
   * A future instant turns this into a programmed notification (a reminder).
   * The row is persisted now and the dispatch job runs at the requested time.
   */
  scheduledFor?: Date | null;
  payload?: Record<string, unknown> | null;
  createdBy?: string | null;
}

export interface DispatchNotificationResult {
  skipped: boolean;
  retryable: boolean;
}
