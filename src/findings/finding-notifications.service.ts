import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { Member } from '../auth/entities/member.entity.js';
import { parseRoleList } from '../auth/organization/organization.constants.js';
import { NotificationEventType } from '../notification/notification.enum.js';
import { NotificationService } from '../notification/notification.service.js';
import { ProjectMemberEntity } from '../projects/entities/project-member.entity.js';
import type { FindingEntity } from './entities/finding.entity.js';
import { FindingClassification, FindingStatus } from './findings.enum.js';

const HOUR_IN_MS = 60 * 60 * 1000;
const DAY_IN_MS = 24 * HOUR_IN_MS;

export type FindingNotificationData = {
  /** The reason or the comment that explains the event. */
  reason?: string;
  /** The name of the user that triggered the event. */
  actorName?: string;
  /** The users that receive the event in addition to the resolved group. */
  extraRecipientUserIds?: string[];
  /** The users that triggered the event and are not notified about it. */
  excludeUserIds?: string[];
};

/**
 * Publishes notification hooks for external and internal finding lifecycles.
 *
 * Recipients are resolved from project membership and organization roles. Any
 * scheduled reminder is canceled when the finding advances to another action.
 *
 * A notification never fails the business transition that produced it: the
 * event is logged and the workflow continues.
 */
@Injectable()
export class FindingNotificationsService {
  private readonly logger = new Logger(FindingNotificationsService.name);

  constructor(
    @InjectRepository(Member)
    private readonly members: Repository<Member>,
    private readonly notifications: NotificationService,
    @InjectRepository(ProjectMemberEntity)
    private readonly projectMembers: Repository<ProjectMemberEntity>,
  ) {}

  /** The finding waits for an approval decision of the client organization. */
  async notifyPendingApproval(
    finding: FindingEntity,
    data: FindingNotificationData = {},
  ): Promise<void> {
    await this.cancelScheduledReminders(finding.id);
    const approverUserIds = await this.approverUserIds(finding);
    const recipientUserIds = await this.recipientsForFinding(
      finding,
      approverUserIds,
    );
    await this.emit(
      NotificationEventType.FINDING_PENDING_APPROVAL,
      finding,
      recipientUserIds,
      data,
    );
    await this.scheduleApprovalReminders(finding, approverUserIds, data);
  }

  /** The finding was dispatched to the assigned contractor. */
  async notifyAssignedToContractor(
    finding: FindingEntity,
    data: FindingNotificationData = {},
  ): Promise<void> {
    await this.cancelScheduledReminders(finding.id);
    if (this.isInternal(finding)) {
      await this.emit(
        NotificationEventType.FINDING_APPROVED,
        finding,
        await this.internalParticipantUserIds(finding),
        data,
      );
      return;
    }

    const [approverUserIds, contractorUserIds] = await Promise.all([
      this.approverUserIds(finding),
      this.contractorUserIds(finding),
    ]);
    await this.emit(
      NotificationEventType.FINDING_APPROVED,
      finding,
      [finding.observerId, ...approverUserIds, ...contractorUserIds],
      data,
    );
    await this.scheduleContractorReminders(finding, contractorUserIds, data);
  }

  /** The contractor response waits for verification. */
  async notifyPendingVerification(
    finding: FindingEntity,
    data: FindingNotificationData = {},
  ): Promise<void> {
    await this.cancelScheduledReminders(finding.id);
    await this.emit(
      NotificationEventType.FINDING_PENDING_VERIFICATION,
      finding,
      await this.recipientsForFinding(finding, [
        finding.observerId,
        ...(await this.contractorUserIds(finding)),
      ]),
      data,
    );
  }

  /** A response or a finding came back and needs a revision. */
  async notifyReturned(
    finding: FindingEntity,
    data: FindingNotificationData = {},
  ): Promise<void> {
    await this.cancelScheduledReminders(finding.id);
    if (this.isInternal(finding)) {
      await this.emit(
        NotificationEventType.FINDING_RETURNED,
        finding,
        await this.internalParticipantUserIds(finding),
        data,
      );
      return;
    }

    const contractorUserIds = await this.contractorUserIds(finding);
    await this.emit(
      NotificationEventType.FINDING_RETURNED,
      finding,
      [finding.observerId, ...contractorUserIds],
      data,
    );
    await this.scheduleContractorReminders(finding, contractorUserIds, data);
  }

  /** The finding was returned to its Initiator. */
  async notifyInitiator(
    finding: FindingEntity,
    data: FindingNotificationData = {},
  ): Promise<void> {
    await this.cancelScheduledReminders(finding.id);
    await this.emit(
      NotificationEventType.FINDING_RETURNED_TO_ISSUER,
      finding,
      await this.recipientsForFinding(finding, [
        finding.observerId,
        ...(await this.approverUserIds(finding)),
      ]),
      data,
    );
  }

  /** The finding was rejected and is now terminal. */
  async notifyRejected(
    finding: FindingEntity,
    data: FindingNotificationData = {},
  ): Promise<void> {
    await this.cancelScheduledReminders(finding.id);
    await this.emit(
      NotificationEventType.FINDING_REJECTED,
      finding,
      await this.recipientsForFinding(finding, [
        finding.observerId,
        ...(await this.approverUserIds(finding)),
      ]),
      data,
    );
  }

  /** The finding was withdrawn and needs no response any more. */
  async notifyWithdrawn(
    finding: FindingEntity,
    data: FindingNotificationData = {},
  ): Promise<void> {
    await this.cancelScheduledReminders(finding.id);
    await this.emit(
      NotificationEventType.FINDING_WITHDRAWN,
      finding,
      await this.recipientsForFinding(
        finding,
        await this.allStakeholderUserIds(finding),
      ),
      data,
    );
  }

  /** The finding was closed and no further action is required. */
  async notifyClosed(
    finding: FindingEntity,
    data: FindingNotificationData = {},
  ): Promise<void> {
    await this.cancelScheduledReminders(finding.id);
    await this.emit(
      NotificationEventType.FINDING_CLOSED,
      finding,
      await this.recipientsForFinding(
        finding,
        await this.allStakeholderUserIds(finding),
      ),
      data,
    );
  }

  /** A target date extension waits for a decision from the finding's Issuer. */
  async notifyExtensionRequested(
    finding: FindingEntity,
    data: FindingNotificationData = {},
  ): Promise<void> {
    await this.cancelScheduledReminders(finding.id);
    await this.emit(
      NotificationEventType.FINDING_EXTENSION_REQUESTED,
      finding,
      await this.recipientsForFinding(finding, [finding.observerId]),
      data,
    );
  }

  /** The target date extension was decided and the requester is informed. */
  async notifyExtensionDecided(
    finding: FindingEntity,
    data: FindingNotificationData = {},
  ): Promise<void> {
    await this.cancelScheduledReminders(finding.id);
    if (this.isInternal(finding)) {
      await this.emit(
        NotificationEventType.FINDING_EXTENSION_DECIDED,
        finding,
        await this.internalParticipantUserIds(finding),
        data,
      );
      return;
    }

    const contractorUserIds = await this.contractorUserIds(finding);
    await this.emit(
      NotificationEventType.FINDING_EXTENSION_DECIDED,
      finding,
      [finding.observerId, ...contractorUserIds],
      data,
    );
    if (
      finding.status === FindingStatus.AWAITING_RESPONSE ||
      finding.status === FindingStatus.VERIFIED_RETURNED
    ) {
      await this.scheduleContractorReminders(finding, contractorUserIds, data);
    }
  }

  /**
   * The users of an organization that may take an approval decision.
   */
  private async approverUserIds(finding: FindingEntity): Promise<string[]> {
    const [memberships, projectUserIds] = await Promise.all([
      this.members.find({ where: { organizationId: finding.organizationId } }),
      this.projectUserIds(finding.projectId),
    ]);

    return memberships
      .filter((membership) => {
        const roles = parseRoleList(membership.role);
        return (
          projectUserIds.has(membership.userId) &&
          (roles.includes('APPROVER') ||
            (!this.isInternal(finding) &&
              (roles.includes('SUPERADMIN') || roles.includes('owner'))))
        );
      })
      .map((membership) => membership.userId);
  }

  /** Project members with an Issuer or Approver role for internal findings. */
  private async internalParticipantUserIds(
    finding: FindingEntity,
  ): Promise<string[]> {
    const [memberships, projectUserIds] = await Promise.all([
      this.members.find({ where: { organizationId: finding.organizationId } }),
      this.projectUserIds(finding.projectId),
    ]);

    return memberships
      .filter((membership) => {
        const roles = parseRoleList(membership.role);
        return (
          projectUserIds.has(membership.userId) &&
          (roles.includes('INITIATOR') || roles.includes('APPROVER'))
        );
      })
      .map((membership) => membership.userId);
  }

  private async recipientsForFinding(
    finding: FindingEntity,
    externalRecipientUserIds: string[],
  ): Promise<string[]> {
    return this.isInternal(finding)
      ? this.internalParticipantUserIds(finding)
      : externalRecipientUserIds;
  }

  private isInternal(finding: FindingEntity): boolean {
    return finding.classification === FindingClassification.INTERNAL;
  }

  /** The members of the assigned contractor organization. */
  private async contractorUserIds(finding: FindingEntity): Promise<string[]> {
    if (!finding.contractorId) {
      return [];
    }

    const [memberships, projectUserIds] = await Promise.all([
      this.members.find({
        where: { organizationId: finding.contractorId },
      }),
      this.projectUserIds(finding.projectId),
    ]);

    return memberships
      .filter((membership) => projectUserIds.has(membership.userId))
      .map((membership) => membership.userId);
  }

  private async projectUserIds(projectId: string): Promise<Set<string>> {
    const projectMembers = await this.projectMembers.find({
      where: { projectId },
    });
    return new Set(projectMembers.map((membership) => membership.userId));
  }

  private async allStakeholderUserIds(
    finding: FindingEntity,
  ): Promise<string[]> {
    const [approverUserIds, contractorUserIds] = await Promise.all([
      this.approverUserIds(finding),
      this.contractorUserIds(finding),
    ]);
    return [
      finding.observerId,
      ...(finding.superApproverId ? [finding.superApproverId] : []),
      ...approverUserIds,
      ...contractorUserIds,
    ];
  }

  private async cancelScheduledReminders(findingId: string): Promise<void> {
    try {
      await this.notifications.cancelScheduledFindingNotifications(findingId);
    } catch (error: unknown) {
      this.logger.warn(
        `Scheduled reminders for finding ${findingId} could not be canceled: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }

  private async scheduleApprovalReminders(
    finding: FindingEntity,
    approverUserIds: string[],
    data: FindingNotificationData,
  ): Promise<void> {
    const reminders = [
      {
        type: NotificationEventType.FINDING_APPROVAL_REMINDER_4H,
        delay: 4 * HOUR_IN_MS,
        recipients: approverUserIds,
      },
      {
        type: NotificationEventType.FINDING_APPROVAL_ESCALATION_24H,
        delay: DAY_IN_MS,
        recipients: approverUserIds,
      },
      {
        type: NotificationEventType.FINDING_APPROVAL_ESCALATION_48H,
        delay: 2 * DAY_IN_MS,
        recipients:
          finding.superApproverId &&
          (!this.isInternal(finding) ||
            approverUserIds.includes(finding.superApproverId))
            ? [finding.superApproverId]
            : [],
      },
    ];

    await this.scheduleReminders(finding, reminders, data, 'approval');
  }

  private async scheduleContractorReminders(
    finding: FindingEntity,
    contractorUserIds: string[],
    data: FindingNotificationData,
  ): Promise<void> {
    if (
      this.isInternal(finding) ||
      contractorUserIds.length === 0 ||
      !finding.targetDateTime
    ) {
      return;
    }

    const targetDateTime = new Date(finding.targetDateTime);
    const reminderAt = new Date(targetDateTime.getTime() - 2 * DAY_IN_MS);
    const overdueAt = new Date(targetDateTime.getTime() + DAY_IN_MS);
    const now = Date.now();
    const reminders: {
      type: NotificationEventType;
      scheduledFor: Date;
      recipients: string[];
    }[] = [];

    if (reminderAt.getTime() >= now) {
      reminders.push({
        type: NotificationEventType.FINDING_CONTRACTOR_REMINDER_48H,
        scheduledFor: reminderAt,
        recipients: contractorUserIds,
      });
    }

    reminders.push({
      type: NotificationEventType.FINDING_CONTRACTOR_OVERDUE,
      scheduledFor: overdueAt,
      recipients: contractorUserIds,
    });

    await this.scheduleReminders(finding, reminders, data, 'contractor');
  }

  private async scheduleReminders(
    finding: FindingEntity,
    reminders: {
      type: NotificationEventType;
      delay?: number;
      scheduledFor?: Date;
      recipients: string[];
    }[],
    data: FindingNotificationData,
    kind: 'approval' | 'contractor',
  ): Promise<void> {
    const transitionDate =
      finding.updatedAt ??
      finding.submittedAt ??
      finding.createdAt ??
      new Date();
    const generation = new Date(transitionDate).getTime();

    for (const reminder of reminders) {
      if (reminder.recipients.length === 0) {
        continue;
      }

      await this.emit(reminder.type, finding, reminder.recipients, data, {
        dedupeKey: `finding:${finding.id}:${kind}:${reminder.type}:${generation}`,
        scheduledFor:
          reminder.scheduledFor ?? new Date(Date.now() + (reminder.delay ?? 0)),
      });
    }
  }

  /**
   * Records one logical event for the resolved recipients.
   *
   * The workflow guards every transition, so a transition can only be recorded
   * once and the event never has to be deduplicated here.
   */
  private async emit(
    type: NotificationEventType,
    finding: FindingEntity,
    group: string[],
    data: FindingNotificationData,
    options: { dedupeKey?: string; scheduledFor?: Date } = {},
  ): Promise<void> {
    const additionalRecipientUserIds = this.isInternal(finding)
      ? []
      : (data.extraRecipientUserIds ?? []);
    const recipientUserIds = [
      ...new Set([...group, ...additionalRecipientUserIds]),
    ].filter(
      (userId): userId is string =>
        Boolean(userId) && !(data.excludeUserIds ?? []).includes(userId),
    );

    if (recipientUserIds.length === 0) {
      return;
    }

    try {
      await this.notifications.create({
        type,
        recipientUserIds,
        organizationId: finding.organizationId,
        findingId: finding.id,
        dedupeKey: options.dedupeKey,
        scheduledFor: options.scheduledFor,
        templateData: {
          findingNumber: finding.recordNumber,
          findingId: finding.id,
          internalFinding: this.isInternal(finding),
          description: finding.description,
          targetDateTime: finding.targetDateTime
            ? new Date(finding.targetDateTime).toISOString()
            : undefined,
          reason: data.reason,
          actorName: data.actorName,
          deepLink:
            type === NotificationEventType.FINDING_PENDING_APPROVAL ||
            type === NotificationEventType.FINDING_APPROVAL_REMINDER_4H ||
            type === NotificationEventType.FINDING_APPROVAL_ESCALATION_24H ||
            type === NotificationEventType.FINDING_APPROVAL_ESCALATION_48H
              ? `/${finding.organizationId}/findings/${finding.id}`
              : `/findings/${finding.id}`,
        },
      });
    } catch (error: unknown) {
      // A notification never blocks the workflow that produced it.
      this.logger.warn(
        `The ${type} notification of ${finding.recordNumber} could not be recorded: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }
}
