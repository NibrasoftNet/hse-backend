import { describe, expect, it, vi } from 'vitest';
import { NotificationEventType } from '../notification/notification.enum.js';
import { FindingNotificationsService } from './finding-notifications.service.js';
import type { FindingEntity } from './entities/finding.entity.js';

describe('FindingNotificationsService', () => {
  it('uses the client organization route for pending-approval notifications', async () => {
    const notifications = { create: vi.fn().mockResolvedValue(undefined) };
    const members = {
      find: vi
        .fn()
        .mockResolvedValue([{ userId: 'approver-1', role: 'APPROVER' }]),
    };
    const service = new FindingNotificationsService(
      members as never,
      notifications as never,
    );

    await service.notifyPendingApproval({
      id: 'finding-1',
      organizationId: 'client-1',
      contractorId: 'contractor-1',
      observerId: 'initiator-1',
      recordNumber: 'HSE-FR-00001',
      description: 'Unsafe condition',
      targetDateTime: new Date('2026-01-01T00:00:00.000Z'),
    } as FindingEntity);

    expect(notifications.create).toHaveBeenCalledWith(
      expect.objectContaining({
        type: NotificationEventType.FINDING_PENDING_APPROVAL,
        recipientUserIds: ['approver-1'],
        organizationId: 'client-1',
        findingId: 'finding-1',
        templateData: expect.objectContaining({
          deepLink: '/client-1/findings/finding-1',
        }),
      }),
    );
  });
});
