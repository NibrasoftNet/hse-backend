import { AreaEntity } from '../admin/entities/area.entity.js';
import { DocumentControlEntity } from '../admin/entities/document-control.entity.js';
import { FindingMasterValueEntity } from '../admin/entities/finding-master-value.entity.js';
import { AuditEventEntity } from '../admin/entities/audit-event.entity.js';
import { FindingCategoryEntity } from '../findings-categories/entities/finding-category.entity.js';
import { Account } from '../auth/entities/account.entity.js';
import { Invitation } from '../auth/entities/invitation.entity.js';
import { Member } from '../auth/entities/member.entity.js';
import { Organization } from '../auth/entities/organization.entity.js';
import { Session } from '../auth/entities/session.entity.js';
import { User } from '../auth/entities/user.entity.js';
import { Verification } from '../auth/entities/verification.entity.js';
import { FileEntity } from '../files/entities/file.entity.js';
import { ProjectInvitationEntity } from '../invitations/entities/project-invitation.entity.js';
import { ProjectMemberEntity } from '../projects/entities/project-member.entity.js';
import { ProjectEntity } from '../projects/entities/project.entity.js';
import { FindingEntity } from '../findings/entities/finding.entity.js';
import { FindingAttachmentEntity } from '../findings/entities/finding-attachment.entity.js';
import { FindingCommentEntity } from '../findings/entities/finding-comment.entity.js';
import { FindingLifecycleEntity } from '../findings-lifecycle/entities/finding-lifecycle.entity.js';
import { FindingLifecycleAttachmentEntity } from '../findings-lifecycle/entities/finding-lifecycle-attachment.entity.js';
import { FindingTargetHistoryEntity } from '../findings/entities/finding-target-history.entity.js';
import { PoolSnapshotEntity } from '../internal-pools/entities/pool-snapshot.entity.js';
import { FindingClaimAttemptEntity } from '../internal-pools/entities/finding-claim-attempt.entity.js';
import { DeviceTokenEntity } from '../notification/entities/device-token.entity.js';
import { NotificationDeliveryEntity } from '../notification/entities/notification-delivery.entity.js';
import { NotificationRecipientEntity } from '../notification/entities/notification-recipient.entity.js';
import { NotificationEntity } from '../notification/entities/notification.entity.js';

export const DatabaseEntities = [
  AreaEntity,
  DocumentControlEntity,
  FindingMasterValueEntity,
  AuditEventEntity,
  FindingCategoryEntity,
  Account,
  Invitation,
  Member,
  Organization,
  Session,
  User,
  Verification,
  FileEntity,
  ProjectInvitationEntity,
  ProjectMemberEntity,
  ProjectEntity,
  FindingEntity,
  FindingAttachmentEntity,
  FindingCommentEntity,
  FindingLifecycleEntity,
  FindingLifecycleAttachmentEntity,
  FindingTargetHistoryEntity,
  PoolSnapshotEntity,
  FindingClaimAttemptEntity,
  NotificationEntity,
  NotificationRecipientEntity,
  NotificationDeliveryEntity,
  DeviceTokenEntity,
] as const;
