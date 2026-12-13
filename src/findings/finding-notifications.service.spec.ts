import { afterEach, describe, expect, it, vi } from 'vitest';
import { NotificationEventType } from '../notification/notification.enum.js';
import { FindingNotificationsService } from './finding-notifications.service.js';
import type { FindingEntity } from './entities/finding.entity.js';
import { FindingClassification, FindingStatus } from './findings.enum.js';

function createService() {
  const memberships = [
    { organizationId: 'client-1', userId: 'issuer-1', role: 'INITIATOR' },
    { organizationId: 'client-1', userId: 'approver-1', role: 'APPROVER' },
    { organizationId: 'client-1', userId: 'approver-2', role: 'APPROVER' },
    { organizationId: 'client-1', userId: 'not-on-project', role: 'APPROVER' },
    { organizationId: 'contractor-1', userId: 'contractor-1', role: 'member' },
    { organizationId: 'contractor-1', userId: 'contractor-2', role: 'member' },
    {
      organizationId: 'contractor-1',
      userId: 'not-on-project-contractor',
      role: 'member',
    },
  ];
  const members = {
    find: vi.fn(async ({ where }: { where: { organizationId: string } }) =>
      memberships.filter(
        (membership) => membership.organizationId === where.organizationId,
      ),
    ),
  };
  const projectMembers = {
    find: vi
      .fn()
      .mockResolvedValue([
        { userId: 'approver-1' },
        { userId: 'approver-2' },
        { userId: 'issuer-1' },
        { userId: 'contractor-1' },
        { userId: 'contractor-2' },
      ]),
  };
  const notifications = {
    create: vi.fn().mockResolvedValue(undefined),
    cancelScheduledFindingNotifications: vi.fn().mockResolvedValue(undefined),
  };
  const service = new FindingNotificationsService(
    members as never,
    notifications as never,
    projectMembers as never,
  );

  return { service, members, projectMembers, notifications };
}

function finding(overrides: Partial<FindingEntity> = {}) {
  return {
    id: 'finding-1',
    projectId: 'project-1',
    organizationId: 'client-1',
    contractorId: 'contractor-1',
    observerId: 'issuer-1',
    superApproverId: 'super-approver-1',
    recordNumber: 'HSE-FR-00001',
    description: 'Unsafe condition',
    classification: FindingClassification.EXTERNAL,
    targetDateTime: new Date('2026-01-10T00:00:00.000Z'),
    submittedAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    ...overrides,
  } as FindingEntity;
}

afterEach(() => {
  vi.useRealTimers();
});

describe('FindingNotificationsService', () => {
  it('notifies only project approvers and schedules approval reminders', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T00:00:00.000Z'));
    const { service, notifications } = createService();

    await service.notifyPendingApproval(finding());

    expect(notifications.create).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        type: NotificationEventType.FINDING_PENDING_APPROVAL,
        recipientUserIds: ['approver-1', 'approver-2'],
        organizationId: 'client-1',
        findingId: 'finding-1',
        templateData: expect.objectContaining({
          deepLink: '/client-1/findings/finding-1',
        }),
      }),
    );
    expect(notifications.create).toHaveBeenCalledWith(
      expect.objectContaining({
        type: NotificationEventType.FINDING_APPROVAL_REMINDER_4H,
        recipientUserIds: ['approver-1', 'approver-2'],
        scheduledFor: new Date('2026-01-01T04:00:00.000Z'),
      }),
    );
    expect(notifications.create).toHaveBeenCalledWith(
      expect.objectContaining({
        type: NotificationEventType.FINDING_APPROVAL_ESCALATION_24H,
        recipientUserIds: ['approver-1', 'approver-2'],
        scheduledFor: new Date('2026-01-02T00:00:00.000Z'),
      }),
    );
    expect(notifications.create).toHaveBeenCalledWith(
      expect.objectContaining({
        type: NotificationEventType.FINDING_APPROVAL_ESCALATION_48H,
        recipientUserIds: ['super-approver-1'],
        scheduledFor: new Date('2026-01-03T00:00:00.000Z'),
      }),
    );
  });

  it('limits every internal finding notification to project Issuers and Approvers', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T00:00:00.000Z'));
    const { service, notifications } = createService();
    const internalFinding = finding({
      classification: FindingClassification.INTERNAL,
      status: FindingStatus.AWAITING_RESPONSE,
    });

    await service.notifyPendingApproval(internalFinding);
    await service.notifyAssignedToContractor(internalFinding);
    await service.notifyPendingVerification(internalFinding, {
      extraRecipientUserIds: ['contractor-1', 'not-on-project-contractor'],
    });
    await service.notifyReturned(internalFinding);
    await service.notifyInitiator(internalFinding);
    await service.notifyRejected(internalFinding);
    await service.notifyWithdrawn(internalFinding);
    await service.notifyClosed(internalFinding);
    await service.notifyExtensionRequested(internalFinding);
    await service.notifyExtensionDecided(internalFinding, {
      extraRecipientUserIds: ['contractor-2'],
    });

    const allowedRecipients = new Set(['issuer-1', 'approver-1', 'approver-2']);
    const notificationsCreated = notifications.create.mock.calls.map(
      ([input]) => input,
    );

    expect(notificationsCreated.length).toBeGreaterThan(0);
    for (const notification of notificationsCreated) {
      expect(
        notification.recipientUserIds.every((userId) =>
          allowedRecipients.has(userId),
        ),
      ).toBe(true);
    }

    for (const type of [
      NotificationEventType.FINDING_PENDING_APPROVAL,
      NotificationEventType.FINDING_APPROVED,
      NotificationEventType.FINDING_PENDING_VERIFICATION,
      NotificationEventType.FINDING_RETURNED,
      NotificationEventType.FINDING_RETURNED_TO_ISSUER,
      NotificationEventType.FINDING_REJECTED,
      NotificationEventType.FINDING_WITHDRAWN,
      NotificationEventType.FINDING_CLOSED,
      NotificationEventType.FINDING_EXTENSION_REQUESTED,
      NotificationEventType.FINDING_EXTENSION_DECIDED,
    ]) {
      expect(notifications.create).toHaveBeenCalledWith(
        expect.objectContaining({
          type,
          recipientUserIds: ['issuer-1', 'approver-1', 'approver-2'],
        }),
      );
    }

    expect(notifications.create).not.toHaveBeenCalledWith(
      expect.objectContaining({
        type: NotificationEventType.FINDING_CONTRACTOR_REMINDER_48H,
      }),
    );
    expect(notifications.create).not.toHaveBeenCalledWith(
      expect.objectContaining({
        type: NotificationEventType.FINDING_CONTRACTOR_OVERDUE,
      }),
    );
  });

  it('notifies the Issuer, other project approvers, and project contractor staff on approval', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T00:00:00.000Z'));
    const { service, notifications } = createService();

    await service.notifyAssignedToContractor(finding(), {
      excludeUserIds: ['approver-1'],
    });

    expect(notifications.create).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        type: NotificationEventType.FINDING_APPROVED,
        recipientUserIds: [
          'issuer-1',
          'approver-2',
          'contractor-1',
          'contractor-2',
        ],
      }),
    );
    expect(notifications.create).not.toHaveBeenCalledWith(
      expect.objectContaining({
        recipientUserIds: expect.arrayContaining([
          'not-on-project',
          'not-on-project-contractor',
          'approver-1',
        ]),
      }),
    );
    expect(notifications.create).toHaveBeenCalledWith(
      expect.objectContaining({
        type: NotificationEventType.FINDING_CONTRACTOR_REMINDER_48H,
        recipientUserIds: ['contractor-1', 'contractor-2'],
        scheduledFor: new Date('2026-01-08T00:00:00.000Z'),
      }),
    );
    expect(notifications.create).toHaveBeenCalledWith(
      expect.objectContaining({
        type: NotificationEventType.FINDING_CONTRACTOR_OVERDUE,
        recipientUserIds: ['contractor-1', 'contractor-2'],
        scheduledFor: new Date('2026-01-11T00:00:00.000Z'),
      }),
    );
  });

  it('notifies the Issuer and other contractor staff when a contractor responds', async () => {
    const { service, notifications } = createService();

    await service.notifyPendingVerification(finding(), {
      extraRecipientUserIds: ['super-approver-1'],
      excludeUserIds: ['contractor-1'],
    });

    expect(notifications.create).toHaveBeenCalledWith(
      expect.objectContaining({
        type: NotificationEventType.FINDING_PENDING_VERIFICATION,
        recipientUserIds: ['issuer-1', 'contractor-2', 'super-approver-1'],
      }),
    );
  });

  it('keeps a return-to-contractor notification between the Issuer and project contractor staff', async () => {
    const { service, notifications } = createService();

    await service.notifyReturned(finding(), {
      reason: 'Please revise the corrective action.',
      excludeUserIds: ['issuer-1'],
    });

    expect(notifications.create).toHaveBeenCalledWith(
      expect.objectContaining({
        type: NotificationEventType.FINDING_RETURNED,
        recipientUserIds: ['contractor-1', 'contractor-2'],
      }),
    );
  });

  it('notifies the Issuer and other approvers on return-to-Issuer or rejection', async () => {
    const { service, notifications } = createService();

    await service.notifyInitiator(finding(), {
      excludeUserIds: ['approver-1'],
    });
    await service.notifyRejected(finding(), {
      excludeUserIds: ['approver-1'],
    });

    expect(notifications.create).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        type: NotificationEventType.FINDING_RETURNED_TO_ISSUER,
        recipientUserIds: ['issuer-1', 'approver-2'],
      }),
    );
    expect(notifications.create).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        type: NotificationEventType.FINDING_REJECTED,
        recipientUserIds: ['issuer-1', 'approver-2'],
      }),
    );
  });

  it('notifies all project stakeholders on closure except the actor', async () => {
    const { service, notifications } = createService();

    await service.notifyClosed(finding(), {
      excludeUserIds: ['super-approver-1'],
    });

    expect(notifications.create).toHaveBeenCalledWith(
      expect.objectContaining({
        type: NotificationEventType.FINDING_CLOSED,
        recipientUserIds: [
          'issuer-1',
          'approver-1',
          'approver-2',
          'contractor-1',
          'contractor-2',
        ],
      }),
    );
  });

  it('notifies all project stakeholders on super-approver withdrawal except the actor', async () => {
    const { service, notifications } = createService();

    await service.notifyWithdrawn(finding(), {
      excludeUserIds: ['super-approver-1'],
    });

    expect(notifications.create).toHaveBeenCalledWith(
      expect.objectContaining({
        type: NotificationEventType.FINDING_WITHDRAWN,
        recipientUserIds: [
          'issuer-1',
          'approver-1',
          'approver-2',
          'contractor-1',
          'contractor-2',
        ],
      }),
    );
  });
});
