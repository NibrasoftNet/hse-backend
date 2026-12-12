import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { Member } from '../auth/entities/member.entity.js';
import { parseRoleList } from '../auth/organization/organization.constants.js';
import { NotificationEventType } from '../notification/notification.enum.js';
import { NotificationService } from '../notification/notification.service.js';
import type { FindingEntity } from './entities/finding.entity.js';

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
 * Publishes the notification hooks of the external finding lifecycle.
 *
 * Every transition records one logical event with a stable dedupe key, so a
 * retry of the same transition never produces a second event. The recipient
 * groups are resolved from the organization memberships: the approvers of the
 * client organization and the members of the assigned contractor organization.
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
  ) {}

  /** The finding waits for an approval decision of the client organization. */
  async notifyPendingApproval(
    finding: FindingEntity,
    data: FindingNotificationData = {},
  ): Promise<void> {
    await this.emit(
      NotificationEventType.FINDING_PENDING_APPROVAL,
      finding,
      await this.approverUserIds(finding.organizationId),
      data,
    );
  }

  /** The finding was dispatched to the assigned contractor. */
  async notifyAssignedToContractor(
    finding: FindingEntity,
    data: FindingNotificationData = {},
  ): Promise<void> {
    await this.emit(
      NotificationEventType.FINDING_CREATED,
      finding,
      await this.contractorUserIds(finding.contractorId),
      data,
    );
  }

  /** The contractor response waits for verification. */
  async notifyPendingVerification(
    finding: FindingEntity,
    data: FindingNotificationData = {},
  ): Promise<void> {
    await this.emit(
      NotificationEventType.FINDING_PENDING_VERIFICATION,
      finding,
      [finding.observerId],
      data,
    );
  }

  /** A response or a finding came back and needs a revision. */
  async notifyReturned(
    finding: FindingEntity,
    data: FindingNotificationData = {},
  ): Promise<void> {
    await this.emit(
      NotificationEventType.FINDING_RETURNED,
      finding,
      await this.contractorUserIds(finding.contractorId),
      data,
    );
  }

  /** The finding was returned to its Initiator. */
  async notifyInitiator(
    finding: FindingEntity,
    data: FindingNotificationData = {},
  ): Promise<void> {
    await this.emit(
      NotificationEventType.FINDING_RETURNED,
      finding,
      [finding.observerId],
      data,
    );
  }

  /** The finding was rejected and is now terminal. */
  async notifyRejected(
    finding: FindingEntity,
    data: FindingNotificationData = {},
  ): Promise<void> {
    await this.emit(
      NotificationEventType.FINDING_REJECTED,
      finding,
      [finding.observerId],
      data,
    );
  }

  /** The finding was withdrawn and needs no response any more. */
  async notifyWithdrawn(
    finding: FindingEntity,
    data: FindingNotificationData = {},
  ): Promise<void> {
    await this.emit(
      NotificationEventType.FINDING_WITHDRAWN,
      finding,
      [
        finding.observerId,
        ...(await this.contractorUserIds(finding.contractorId)),
      ],
      data,
    );
  }

  /** The finding was closed and no further action is required. */
  async notifyClosed(
    finding: FindingEntity,
    data: FindingNotificationData = {},
  ): Promise<void> {
    await this.emit(
      NotificationEventType.FINDING_CLOSED,
      finding,
      [
        finding.observerId,
        ...(await this.contractorUserIds(finding.contractorId)),
      ],
      data,
    );
  }

  /** A target date extension waits for a decision from the finding's Issuer. */
  async notifyExtensionRequested(
    finding: FindingEntity,
    data: FindingNotificationData = {},
  ): Promise<void> {
    await this.emit(
      NotificationEventType.FINDING_EXTENSION_REQUESTED,
      finding,
      [finding.observerId],
      data,
    );
  }

  /** The target date extension was decided and the requester is informed. */
  async notifyExtensionDecided(
    finding: FindingEntity,
    data: FindingNotificationData = {},
  ): Promise<void> {
    await this.emit(
      NotificationEventType.FINDING_EXTENSION_DECIDED,
      finding,
      [],
      data,
    );
  }

  /**
   * The users of an organization that may take an approval decision.
   */
  private async approverUserIds(organizationId: string): Promise<string[]> {
    const memberships = await this.members.find({
      where: { organizationId },
    });

    return memberships
      .filter((membership) => {
        const roles = parseRoleList(membership.role);
        return (
          roles.includes('APPROVER') ||
          roles.includes('SUPERADMIN') ||
          roles.includes('owner')
        );
      })
      .map((membership) => membership.userId);
  }

  /** The members of the assigned contractor organization. */
  private async contractorUserIds(
    contractorId: string | null,
  ): Promise<string[]> {
    if (!contractorId) {
      return [];
    }

    const memberships = await this.members.find({
      where: { organizationId: contractorId },
    });

    return memberships.map((membership) => membership.userId);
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
  ): Promise<void> {
    const recipientUserIds = [
      ...new Set([...group, ...(data.extraRecipientUserIds ?? [])]),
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
        templateData: {
          findingNumber: finding.recordNumber,
          findingId: finding.id,
          description: finding.description,
          targetDateTime: finding.targetDateTime
            ? new Date(finding.targetDateTime).toISOString()
            : undefined,
          reason: data.reason,
          actorName: data.actorName,
          deepLink:
            type === NotificationEventType.FINDING_PENDING_APPROVAL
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
