import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AutoMap } from '@automapper/classes';
import { EntityHelperDto } from '../../utils/dtos/entity-helper.dto.js';
import {
  FindingAssignmentMode,
  FindingClassification,
  FindingPotentialConsequence,
  FindingStatus,
} from '../findings.enum.js';
import { FindingCategoryDto } from '../../findings-categories/serialization/finding-category.dto.js';
import { ProjectDto } from '../../projects/dto/project.dto.js';
import { FileDto } from '../../files/dto/file.dto.js';
import { UserSummaryDto } from '../../auth/dto/user-summary.dto.js';
import { AreaDto } from '../../master-data/dto/area.dto.js';
import { FindingPartyDto } from './finding-party.dto.js';

export class FindingCommentDto {
  @ApiProperty()
  @AutoMap()
  id: string;

  @ApiProperty()
  @AutoMap()
  findingId: string;

  @ApiProperty()
  @AutoMap()
  authorId: string;

  @ApiPropertyOptional({ type: () => UserSummaryDto })
  @AutoMap(() => UserSummaryDto)
  author?: UserSummaryDto;

  @ApiProperty()
  @AutoMap()
  comment: string;

  @ApiProperty()
  @AutoMap(() => Date)
  createdAt: Date;
}

export class FindingWorkflowEventDto {
  @ApiProperty()
  @AutoMap()
  id: string;

  @ApiProperty()
  @AutoMap()
  findingId: string;

  @ApiProperty()
  @AutoMap()
  actorId: string;

  @ApiPropertyOptional({ type: () => UserSummaryDto })
  @AutoMap(() => UserSummaryDto)
  createdBy?: UserSummaryDto;

  @ApiProperty()
  @AutoMap()
  action: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  @AutoMap(() => String)
  fromStatus?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  @AutoMap(() => String)
  toStatus?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  @AutoMap(() => String)
  comment?: string | null;

  @ApiProperty()
  @AutoMap(() => Date)
  createdAt: Date;
}

export class FindingTargetHistoryDto {
  @ApiProperty()
  @AutoMap()
  id: string;

  @ApiProperty()
  @AutoMap()
  findingId: string;

  @ApiProperty()
  @AutoMap()
  requestNumber: number;

  @ApiProperty()
  @AutoMap()
  status: string;

  @ApiProperty()
  @AutoMap(() => Date)
  oldTargetDateTime: Date;

  @ApiProperty()
  @AutoMap(() => Date)
  newTargetDateTime: Date;

  @ApiProperty()
  @AutoMap()
  reason: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  @AutoMap(() => String)
  decisionComment?: string | null;

  @ApiProperty()
  @AutoMap()
  requestedById: string;

  @ApiPropertyOptional({ type: () => UserSummaryDto })
  @AutoMap(() => UserSummaryDto)
  requestedBy?: UserSummaryDto;

  @ApiPropertyOptional({ type: String, nullable: true })
  @AutoMap(() => String)
  decidedById?: string | null;

  @ApiPropertyOptional({ type: () => UserSummaryDto })
  @AutoMap(() => UserSummaryDto)
  decidedBy?: UserSummaryDto | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  @AutoMap(() => Date)
  decidedAt?: Date | null;

  @ApiProperty()
  @AutoMap(() => Date)
  createdAt: Date;
}

export class FindingAttachmentDto {
  @ApiProperty()
  @AutoMap()
  id: string;

  @ApiProperty()
  @AutoMap()
  findingId: string;

  @ApiProperty()
  @AutoMap()
  fileId: string;

  @ApiProperty({ type: () => FileDto })
  @AutoMap(() => FileDto)
  file: FileDto;

  @ApiProperty()
  @AutoMap()
  purpose: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  @AutoMap(() => String)
  checksum?: string | null;

  @ApiProperty()
  @AutoMap()
  visibility: string;

  @ApiPropertyOptional({ type: Object, nullable: true })
  @AutoMap(() => Object)
  annotations?: Record<string, unknown> | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  @AutoMap(() => String)
  uploadedById?: string | null;

  @ApiProperty()
  @AutoMap(() => Date)
  createdAt: Date;
}

/**
 * Evidence submitted with one response revision.
 *
 * The cycle number tells the reader which submission the file belongs to, so
 * the original submission and a later revision never look alike.
 */
export class FindingResponseAttachmentDto {
  @ApiProperty()
  @AutoMap()
  id: string;

  @ApiProperty()
  @AutoMap()
  lifecycleId: string;

  @ApiProperty()
  @AutoMap()
  cycleNumber: number;

  @ApiProperty()
  @AutoMap()
  fileId: string;

  @ApiProperty({ type: () => FileDto })
  @AutoMap(() => FileDto)
  file: FileDto;

  @ApiProperty()
  @AutoMap()
  purpose: string;

  @ApiProperty()
  @AutoMap()
  visibility: string;

  @ApiPropertyOptional({ type: Object, nullable: true })
  @AutoMap(() => Object)
  annotations?: Record<string, unknown> | null;

  @ApiProperty()
  @AutoMap()
  createdAt: Date;
}

/**
 * One response revision submitted by the assigned contractor.
 *
 * Every revision is kept, so a verifier can tell the original submission from
 * the revision that followed a return.
 */
export class FindingResponseRevisionDto {
  @ApiProperty()
  @AutoMap()
  id: string;

  @ApiProperty()
  @AutoMap()
  cycleNumber: number;

  /**
   * The position of this revision among the responses of the finding.
   *
   * The cycle number counts every lifecycle row, so the first response of a
   * finding that was approved and submitted already carries a higher number.
   * The revision number counts the responses alone.
   */
  @ApiProperty()
  @AutoMap()
  revisionNumber: number;

  @ApiProperty()
  @AutoMap()
  status: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  @AutoMap(() => String)
  correctiveAction?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  @AutoMap(() => String)
  preventiveAction?: string | null;

  @ApiPropertyOptional({ type: Date, nullable: true })
  @AutoMap(() => Date)
  completionTime?: Date | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  @AutoMap(() => String)
  supervisorSignature?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  @AutoMap(() => String)
  investigationReportFileId?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  @AutoMap(() => String)
  comment?: string | null;

  @ApiPropertyOptional({ type: () => UserSummaryDto, nullable: true })
  @AutoMap(() => UserSummaryDto)
  submittedBy?: UserSummaryDto | null;

  @ApiProperty()
  @AutoMap(() => Date)
  submittedAt: Date;
}

export class FindingDto extends EntityHelperDto {
  @ApiProperty()
  @AutoMap()
  id: string;

  @ApiProperty()
  @AutoMap()
  recordNumber: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  @AutoMap(() => String)
  lineageParentId?: string | null;

  @ApiProperty()
  @AutoMap()
  revisionNumber: number;

  @ApiProperty()
  @AutoMap()
  organizationId: string;

  @ApiProperty()
  @AutoMap()
  projectId: string;

  @ApiPropertyOptional({ type: () => ProjectDto })
  @AutoMap(() => ProjectDto)
  project?: ProjectDto;

  @ApiProperty({ enum: FindingClassification })
  @AutoMap(() => String)
  classification: FindingClassification;

  @ApiProperty({ enum: FindingAssignmentMode })
  @AutoMap(() => String)
  assignmentMode: FindingAssignmentMode;

  @ApiProperty({ enum: FindingStatus })
  @AutoMap(() => String)
  status: FindingStatus;

  @ApiProperty()
  @AutoMap(() => Date)
  findingDateTime: Date;

  @ApiProperty()
  @AutoMap()
  observerId: string;

  @ApiPropertyOptional({ type: () => UserSummaryDto })
  @AutoMap(() => UserSummaryDto)
  observer?: UserSummaryDto;

  @ApiProperty()
  @AutoMap()
  areaId: string;

  @ApiPropertyOptional({ type: () => AreaDto })
  @AutoMap(() => AreaDto)
  area?: AreaDto;

  @ApiProperty()
  @AutoMap()
  place: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  @AutoMap(() => String)
  contractorId?: string | null;

  @ApiPropertyOptional({ type: () => FindingPartyDto })
  @AutoMap(() => FindingPartyDto)
  contractor?: FindingPartyDto | null;

  @ApiPropertyOptional({ type: Boolean, nullable: true })
  @AutoMap(() => Boolean)
  supervisorAvailable?: boolean | null;

  @ApiPropertyOptional({ type: Boolean, nullable: true })
  @AutoMap(() => Boolean)
  safetyOfficerAvailable?: boolean | null;

  @ApiProperty()
  @AutoMap()
  investigationRequired: boolean;

  @ApiProperty()
  @AutoMap(() => Date)
  targetDateTime: Date;

  @ApiProperty()
  @AutoMap()
  findingType: string;

  @ApiProperty()
  @AutoMap()
  categoryId: string;

  @ApiPropertyOptional({ type: () => FindingCategoryDto })
  @AutoMap(() => FindingCategoryDto)
  category?: FindingCategoryDto;

  @ApiPropertyOptional({ type: String, nullable: true })
  @AutoMap(() => String)
  subcategoryId?: string | null;

  @ApiPropertyOptional({ type: () => FindingCategoryDto })
  @AutoMap(() => FindingCategoryDto)
  subcategory?: FindingCategoryDto | null;

  @ApiProperty({ enum: FindingPotentialConsequence })
  @AutoMap(() => String)
  potentialConsequence: FindingPotentialConsequence;

  @ApiPropertyOptional({ type: String, nullable: true })
  @AutoMap(() => String)
  consequenceExplanation?: string | null;

  @ApiProperty()
  @AutoMap()
  activity: string;

  @ApiProperty()
  @AutoMap()
  description: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  @AutoMap(() => String)
  immediateRectification?: string | null;

  @ApiProperty({ description: 'Project Phase value' })
  @AutoMap(() => String)
  projectPhase: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  @AutoMap(() => String)
  environmentalCategoryId?: string | null;

  @ApiPropertyOptional({ type: () => FindingCategoryDto })
  @AutoMap(() => FindingCategoryDto)
  environmentalCategory?: FindingCategoryDto | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  @AutoMap(() => Date)
  submittedAt?: Date | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  @AutoMap(() => Date)
  closedAt?: Date | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  @AutoMap(() => String)
  superApproverId?: string | null;

  @ApiPropertyOptional({ type: () => UserSummaryDto, nullable: true })
  @AutoMap(() => UserSummaryDto)
  superApprover?: UserSummaryDto | null;

  @ApiProperty()
  @AutoMap()
  daysOpen: number;

  @ApiPropertyOptional({ type: () => [FindingCommentDto] })
  @AutoMap(() => [FindingCommentDto])
  comments?: FindingCommentDto[];

  @ApiPropertyOptional({ type: () => [FindingWorkflowEventDto] })
  @AutoMap(() => [FindingWorkflowEventDto])
  workflowEvents?: FindingWorkflowEventDto[];

  @ApiPropertyOptional({ type: () => [FindingTargetHistoryDto] })
  @AutoMap(() => [FindingTargetHistoryDto])
  targetHistory?: FindingTargetHistoryDto[];

  @ApiPropertyOptional({ type: () => [FindingAttachmentDto] })
  @AutoMap(() => [FindingAttachmentDto])
  attachments?: FindingAttachmentDto[];

  @ApiPropertyOptional({ type: () => [FindingResponseAttachmentDto] })
  @AutoMap(() => [FindingResponseAttachmentDto])
  responseAttachments?: FindingResponseAttachmentDto[];

  @ApiPropertyOptional({ type: () => [FindingResponseRevisionDto] })
  @AutoMap(() => [FindingResponseRevisionDto])
  responseRevisions?: FindingResponseRevisionDto[];
}
