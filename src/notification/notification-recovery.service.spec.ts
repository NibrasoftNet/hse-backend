import { describe, expect, it, vi } from 'vitest';
import type { Repository } from 'typeorm';
import { NotificationEntity } from './entities/notification.entity.js';
import { NotificationEventType } from './notification.enum.js';
import { NotificationRecoveryService } from './notification-recovery.service.js';
import { NOTIFICATION_DISPATCH_TASK } from './notification.service.js';

function notification(overrides: Partial<NotificationEntity>) {
  return Object.assign(new NotificationEntity(), {
    id: 'notification-id',
    type: NotificationEventType.INT_DISPATCH,
    dedupeKey: 'dedupe',
    scheduledFor: null,
    dispatchedAt: null,
    cancelledAt: null,
    ...overrides,
  });
}

function createRecovery(notifications: NotificationEntity[]) {
  const find = vi.fn(async () =>
    notifications.filter((notification) => !notification.cancelledAt),
  );
  const repository = { find } as unknown as Repository<NotificationEntity>;
  const worker = { addJob: vi.fn(async () => ({})) };
  const service = { dispatch: vi.fn(async () => ({ skipped: false })) };
  const recovery = new NotificationRecoveryService(
    repository,
    worker as never,
    service as never,
  );

  return { recovery, find, worker, service };
}

describe('NotificationRecoveryService', () => {
  it('re-queues future reminders with their deterministic job key', async () => {
    const runAt = new Date(Date.now() + 60 * 60 * 1000);
    const { recovery, worker, service } = createRecovery([
      notification({
        id: 'reminder-id',
        dedupeKey: 'finding:reminder-4h',
        scheduledFor: runAt,
      }),
    ]);

    await recovery.onApplicationBootstrap();

    expect(worker.addJob).toHaveBeenCalledWith(
      NOTIFICATION_DISPATCH_TASK,
      { notificationId: 'reminder-id' },
      expect.objectContaining({
        runAt,
        jobKey: 'finding:reminder-4h',
        jobKeyMode: 'replace',
      }),
    );
    expect(service.dispatch).not.toHaveBeenCalled();
  });

  it('re-dispatches past-due immediate events after a restart', async () => {
    const { recovery, worker, service } = createRecovery([
      notification({ id: 'immediate-id' }),
      notification({
        id: 'due-id',
        dedupeKey: null,
        scheduledFor: new Date(Date.now() - 60_000),
      }),
    ]);

    await recovery.onApplicationBootstrap();

    expect(worker.addJob).not.toHaveBeenCalled();
    expect(service.dispatch).toHaveBeenCalledWith('immediate-id');
    expect(service.dispatch).toHaveBeenCalledWith('due-id');
  });

  it('does nothing when the worker is disabled', async () => {
    const previous = process.env.NOTIFICATION_WORKER_ENABLED;
    process.env.NOTIFICATION_WORKER_ENABLED = 'false';
    try {
      const { recovery, find, worker } = createRecovery([
        notification({ id: 'immediate-id' }),
      ]);

      await recovery.onApplicationBootstrap();

      expect(find).not.toHaveBeenCalled();
      expect(worker.addJob).not.toHaveBeenCalled();
    } finally {
      if (previous === undefined) {
        delete process.env.NOTIFICATION_WORKER_ENABLED;
      } else {
        process.env.NOTIFICATION_WORKER_ENABLED = previous;
      }
    }
  });

  it('does not requeue canceled reminders after a restart', async () => {
    const { recovery, find, worker, service } = createRecovery([
      notification({
        id: 'canceled-reminder-id',
        scheduledFor: new Date(Date.now() + 60 * 60 * 1000),
        cancelledAt: new Date(),
      }),
    ]);

    await recovery.onApplicationBootstrap();

    expect(find).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ cancelledAt: expect.anything() }),
      }),
    );
    expect(worker.addJob).not.toHaveBeenCalled();
    expect(service.dispatch).not.toHaveBeenCalled();
  });
});
