import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, type Repository } from 'typeorm';
import { paginate, type PaginateQuery } from 'nestjs-paginate';
import { InjectMapper } from '@automapper/nestjs';
import type { Mapper } from '@automapper/core';
import { FindingEntity } from './entities/finding.entity.js';
import {
  FindingAssignmentMode,
  FindingClassification,
  FindingStatus,
} from './findings.enum.js';
import { FindingCommentEntity } from './entities/finding-comment.entity.js';
import { FindingLifecycleEntity } from '../findings-lifecycle/entities/finding-lifecycle.entity.js';
import {
  ExtensionRequestStatus,
  FindingTargetHistoryEntity,
} from './entities/finding-target-history.entity.js';
import { FindingCategoryEntity } from '../findings-categories/entities/finding-category.entity.js';
import { FindingAttachmentEntity } from './entities/finding-attachment.entity.js';
import { CreateFindingDto } from './dto/create-finding.dto.js';
import { UpdateFindingDto } from './dto/update-finding.dto.js';
import { CreateCommentDto } from './dto/create-comment.dto.js';
import {
  SubmitFindingDto,
  ApproveFindingDto,
  ReturnFindingDto,
  RejectFindingDto,
  WithdrawFindingDto,
  SubmitResponseDto,
  RequestExtensionDto,
  DecideExtensionDto,
  CloseFindingDto,
} from './dto/workflow-transition.dto.js';
import { findingsPaginationConfig } from './config/findings-pagination.config.js';
import type { RequestAccessContext } from '../access/access-context.service.js';
import { findingScope } from '../access/finding-scope.js';
import { FilesService } from '../files/files.service.js';
import { FileEntity } from '../files/entities/file.entity.js';
import { FileDto } from '../files/dto/file.dto.js';
import { type StoredUpload } from '@nestjs/storage';
import {
  FindingAttachmentDto,
  FindingCommentDto,
  FindingResponseAttachmentDto,
  FindingResponseRevisionDto,
  FindingTargetHistoryDto,
  FindingWorkflowEventDto,
} from './dto/finding.dto.js';
import { UpdateAnnotationsDto } from './dto/update-annotations.dto.js';
import { AssignSuperApproverDto } from './dto/assign-super-approver.dto.js';
import { SuperApproverDto } from './dto/super-approver.dto.js';
import { FindingNotificationsService } from './finding-notifications.service.js';
import { Member } from '../auth/entities/member.entity.js';
import {
  OrganizationRole,
  parseRoleList,
} from '../auth/organization/organization.constants.js';
import { User } from '../auth/entities/user.entity.js';
import {
  FindingMasterValueEntity,
  FindingMasterValueType,
} from '../admin/entities/finding-master-value.entity.js';
import { UserSummaryDto } from '../auth/dto/user-summary.dto.js';
import { AreaEntity } from '../admin/entities/area.entity.js';

const TERMINAL_STATUSES = new Set<FindingStatus>([
  FindingStatus.CLOSED,
  FindingStatus.REJECTED,
  FindingStatus.WITHDRAWN,
]);

@Injectable()
export class FindingsService {
  private readonly logger = new Logger(FindingsService.name);

  constructor(
    @InjectRepository(FindingEntity)
    private readonly findingsRepo: Repository<FindingEntity>,
    @InjectRepository(FindingCommentEntity)
    private readonly commentsRepo: Repository<FindingCommentEntity>,
    @InjectRepository(FindingLifecycleEntity)
    private readonly lifecycleRepo: Repository<FindingLifecycleEntity>,
    @InjectRepository(FindingTargetHistoryEntity)
    private readonly targetHistoryRepo: Repository<FindingTargetHistoryEntity>,
    @InjectRepository(FindingCategoryEntity)
    private readonly categoryRepo: Repository<FindingCategoryEntity>,
    @InjectRepository(AreaEntity)
    private readonly areasRepo: Repository<AreaEntity>,
    @InjectRepository(FindingAttachmentEntity)
    private readonly findingAttachmentRepo: Repository<FindingAttachmentEntity>,
    @InjectRepository(Member)
    private readonly membersRepo: Repository<Member>,
    private readonly filesService: FilesService,
    @InjectMapper() private readonly mapper: Mapper,
    private readonly findingNotifications: FindingNotificationsService,
  ) {}

  /**
   * Runs a notification hook without letting it break the transition.
   *
   * The workflow is the source of truth: a notification that cannot be
   * published is logged and the transition stays committed.
   */
  private async notify(action: () => Promise<void>): Promise<void> {
    try {
      await action();
    } catch (error: unknown) {
      this.logger.warn(
        `The notification of a finding transition could not be published: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }

  private async resolveAreaPath(areaId: string): Promise<string> {
    const path: AreaEntity[] = [];
    const seen = new Set<string>();
    let current: AreaEntity | null = await this.areasRepo.findOne({
      where: { id: areaId },
    });
    while (current) {
      if (seen.has(current.id) || path.length >= 3) {
        throw new BadRequestException(
          'The selected Area hierarchy is invalid.',
        );
      }
      if (!current.active) {
        throw new BadRequestException('The selected Area is inactive.');
      }
      seen.add(current.id);
      path.unshift(current);
      const parentId = current.parentId;
      if (!parentId) break;
      current = await this.areasRepo.findOne({ where: { id: parentId } });
      if (!current) {
        throw new BadRequestException(
          'The selected Area hierarchy is invalid.',
        );
      }
    }
    if (!path.length)
      throw new BadRequestException('The selected Area does not exist.');
    return path.map((area) => area.name).join(' / ');
  }

  private async generateRecordNumber(
    manager: any = this.findingsRepo,
  ): Promise<string> {
    const result = await manager.query(`SELECT nextval('finding_seq') as seq`);
    const seqNum = Number(result[0]?.seq ?? 1);
    const padded = String(seqNum).padStart(5, '0');
    return `HSE-FR-${padded}`;
  }

  private async validateCategories(
    categoryId: string,
    subcategoryId?: string | null,
  ) {
    const category = await this.categoryRepo.findOne({
      where: { id: categoryId, active: true },
    });
    if (!category) {
      throw new BadRequestException('Main category not found or inactive.');
    }
    if (subcategoryId) {
      const subcategory = await this.categoryRepo.findOne({
        where: { id: subcategoryId, active: true },
      });
      if (!subcategory) {
        throw new BadRequestException('Sub category not found or inactive.');
      }
      if (subcategory.parentId !== categoryId) {
        throw new BadRequestException(
          'Sub category does not belong to the selected main category.',
        );
      }
    }
  }

  private assertNotTerminal(status: FindingStatus) {
    if (TERMINAL_STATUSES.has(status)) {
      throw new BadRequestException(
        `Cannot perform action on a terminal (${status}) finding.`,
      );
    }
  }

  private assertClientUser(access: RequestAccessContext) {
    if (access.contractorOrganizationId) {
      throw new ForbiddenException(
        'Contractors are not permitted to perform this action.',
      );
    }
  }

  private assertApproverRole(access: RequestAccessContext) {
    this.assertClientUser(access);
    if (
      !access.roles.includes('APPROVER') &&
      !access.roles.includes('SUPERADMIN')
    ) {
      throw new ForbiddenException('Approver or Super Admin role is required.');
    }
  }

  private assertFindingIssuer(access: RequestAccessContext) {
    this.assertClientUser(access);
    if (
      !access.roles.includes(OrganizationRole.INITIATOR) &&
      !access.roles.includes(OrganizationRole.APPROVER)
    ) {
      throw new ForbiddenException('Issuer or Approver role is required.');
    }
  }

  private assertIssuerDoesNotAssignSelf(
    superApproverId: string,
    access: RequestAccessContext,
  ) {
    if (superApproverId === access.userId) {
      throw new BadRequestException(
        'The Issuer cannot assign themselves as the finding Super-Approver.',
      );
    }
  }

  private async assertActiveProjectPhase(value: string): Promise<void> {
    const phase = await this.findingsRepo.manager
      .getRepository(FindingMasterValueEntity)
      .findOne({
        where: {
          type: FindingMasterValueType.PROJECT_PHASE,
          value,
          active: true,
        },
      });
    if (!phase)
      throw new BadRequestException('Select an active Project Phase.');
  }

  private async assertAssignableSuperApprover(
    userId: string,
    organizationId: string,
  ): Promise<void> {
    const membership = await this.membersRepo.findOne({
      where: { userId, organizationId },
    });
    const roles = membership ? parseRoleList(membership.role) : [];
    if (
      !membership ||
      (!roles.includes(OrganizationRole.APPROVER) &&
        !roles.includes(OrganizationRole.SUPERADMIN))
    ) {
      throw new BadRequestException(
        'The Super-Approver must be an Approver in the client organization.',
      );
    }
  }

  /**
   * The verification and the closure of a finding belong to the Initiator who
   * raised it.
   *
   * An Approver or a Super Admin can take that responsibility over as the
   * finding's Super Approver, but only after the handover was recorded on the
   * record. Every other user is refused.
   */
  private assertSuperApproverAuthority(
    finding: FindingEntity,
    access: RequestAccessContext,
  ) {
    this.assertClientUser(access);

    if (finding.observerId === access.userId) {
      return;
    }

    const isAssignedSuperApprover =
      finding.superApproverId === access.userId &&
      (access.roles.includes('APPROVER') ||
        access.roles.includes('SUPERADMIN'));

    if (!isAssignedSuperApprover) {
      throw new ForbiddenException(
        'Only the Initiator of the finding or the explicitly assigned Super Approver can verify and close it.',
      );
    }
  }

  /**
   * Lists the members of the client organization that may become the Super
   * Approver of a finding.
   *
   * The assignment is taken by an Approver or a Super Admin of the client
   * organization, so the list holds the members whose role carries the
   * approval authority. A plain Initiator or Contractor is never a candidate.
   */
  async listSuperApprovers(
    access: RequestAccessContext,
  ): Promise<SuperApproverDto[]> {
    this.assertClientUser(access);

    const memberships = await this.membersRepo.find({
      where: { organizationId: access.organizationId },
      relations: { user: true },
    });

    return memberships
      .filter((membership) => {
        const roles = parseRoleList(membership.role);
        return (
          roles.includes(OrganizationRole.APPROVER) ||
          roles.includes(OrganizationRole.SUPERADMIN)
        );
      })
      .map((membership) => ({
        id: membership.userId,
        name:
          membership.user?.name ?? membership.user?.email ?? membership.userId,
        email: membership.user?.email ?? '',
      }));
  }

  /**
   * Hands the verification and the closure of a finding to an Approver, who
   * becomes the Super Approver of the record.
   *
   * The assignment is explicit: it is recorded on the record, it shows up in
   * the workflow history, and it can be handed over again at any time.
   */
  async assignSuperApprover(
    id: string,
    dto: AssignSuperApproverDto,
    access: RequestAccessContext,
  ) {
    this.assertClientUser(access);
    this.assertIssuerDoesNotAssignSelf(dto.superApproverId, access);

    return this.findingsRepo.manager.transaction(async (manager) => {
      const finding = await manager.findOne(FindingEntity, {
        where: findingScope(access, id),
        lock: { mode: 'pessimistic_write' },
      });

      if (!finding) throw new NotFoundException('Finding not found.');
      this.assertNotTerminal(finding.status);
      if (finding.observerId !== access.userId) {
        throw new ForbiddenException(
          'Only the finding Issuer may assign or reassign its Super-Approver.',
        );
      }
      if (finding.status !== FindingStatus.DRAFT && !dto.comment?.trim()) {
        throw new BadRequestException(
          'A reason is required to change the Super-Approver after Draft.',
        );
      }

      const superApprover = await manager.findOne(User, {
        where: { id: dto.superApproverId },
      });

      if (!superApprover) {
        throw new NotFoundException(
          'The assigned Super Approver was not found.',
        );
      }

      await this.assertAssignableSuperApprover(
        superApprover.id,
        finding.organizationId,
      );

      const previousSuperApproverId = finding.superApproverId;
      finding.superApproverId = superApprover.id;
      await manager.save(FindingEntity, finding);

      await manager.save(
        FindingLifecycleEntity,
        manager.create(FindingLifecycleEntity, {
          findingId: id,
          createdById: access.userId,
          cycleNumber: 1,
          status: finding.status,
          action: 'ASSIGN_SUPER_APPROVER',
          fromStatus: finding.status,
          toStatus: finding.status,
          comment:
            dto.comment ??
            `Verification authority assigned to ${superApprover.name ?? superApprover.email}.`,
          metadata: {
            superApproverId: superApprover.id,
            previousSuperApproverId,
          },
        }),
      );

      return this.findOne(id, access);
    });
  }

  async create(
    dto: CreateFindingDto,
    access: RequestAccessContext,
    files?: StoredUpload[],
  ) {
    this.assertFindingIssuer(access);
    await this.validateCategories(dto.categoryId, dto.subcategoryId);
    await this.assertActiveProjectPhase(dto.projectPhase);
    if (dto.asDraft === false && !dto.superApproverId)
      throw new HttpException(
        {
          errors: {
            findings: 'Assign a Super-Approver before submitting the finding.',
          },
        },
        HttpStatus.BAD_REQUEST,
      );
    if (dto.superApproverId) {
      this.assertIssuerDoesNotAssignSelf(dto.superApproverId, access);
      await this.assertAssignableSuperApprover(
        dto.superApproverId,
        access.organizationId,
      );
    }

    if (
      dto.assignmentMode === FindingAssignmentMode.DIRECT_CONTRACTOR &&
      !dto.contractorId &&
      dto.asDraft === false
    ) {
      throw new HttpException(
        {
          errors: {
            findings: 'Contractor account is required for external findings.',
          },
        },
        HttpStatus.BAD_REQUEST,
      );
    }

    const place = await this.resolveAreaPath(dto.areaId);
    const recordNumber = await this.generateRecordNumber();
    const status =
      dto.asDraft === false ? FindingStatus.SUBMITTED : FindingStatus.DRAFT;

    const finding = this.findingsRepo.create({
      recordNumber,
      organizationId: access.organizationId,
      projectId: dto.projectId,
      classification: dto.classification,
      assignmentMode: dto.assignmentMode,
      status,
      findingDateTime: new Date(dto.findingDateTime),
      observerId: access.userId,
      areaId: dto.areaId,
      place,
      contractorId: dto.contractorId ?? null,
      supervisorAvailable: dto.supervisorAvailable ?? null,
      safetyOfficerAvailable: dto.safetyOfficerAvailable ?? null,
      investigationRequired: dto.investigationRequired ?? false,
      targetDateTime: new Date(dto.targetDateTime),
      findingType: dto.findingType,
      categoryId: dto.categoryId,
      subcategoryId: dto.subcategoryId ?? null,
      potentialConsequence: dto.potentialConsequence,
      consequenceExplanation: dto.consequenceExplanation ?? null,
      activity: dto.activity,
      description: dto.description,
      immediateRectification: dto.immediateRectification ?? null,
      projectPhase: dto.projectPhase,
      superApproverId: dto.superApproverId ?? null,
      environmentalCategoryId: dto.environmentalCategoryId ?? null,
      submittedAt: status === FindingStatus.SUBMITTED ? new Date() : null,
    });

    const saved = await this.findingsRepo.save(finding);

    if (files && files.length > 0) {
      for (const file of files) {
        const savedFile = await this.filesService.uploadFile(file, access);
        await this.findingAttachmentRepo.save(
          this.findingAttachmentRepo.create({
            findingId: saved.id,
            fileId: savedFile.id,
            purpose: 'INITIAL_EVIDENCE',
            uploadedById: access.userId,
          }),
        );
      }
    }

    await this.lifecycleRepo.save(
      this.lifecycleRepo.create({
        findingId: saved.id,
        createdById: access.userId,
        cycleNumber: 1,
        status: status,
        action: status === FindingStatus.SUBMITTED ? 'SUBMIT' : 'CREATE_DRAFT',
        fromStatus: null,
        toStatus: status,
        comment:
          status === FindingStatus.SUBMITTED
            ? 'Finding submitted for approval.'
            : 'Draft created.',
      }),
    );

    if (dto.superApproverId) {
      await this.lifecycleRepo.save(
        this.lifecycleRepo.create({
          findingId: saved.id,
          createdById: access.userId,
          cycleNumber: 1,
          status,
          action: 'ASSIGN_SUPER_APPROVER',
          fromStatus: status,
          toStatus: status,
          comment: 'Super-Approver assigned by the Issuer.',
          metadata: {
            superApproverId: dto.superApproverId,
            previousSuperApproverId: null,
          },
        }),
      );
    }

    const created = await this.findOne(saved.id, access);

    // A finding that is raised and submitted in one step waits for an approval
    // decision just like a draft that was submitted afterwards.
    if (status === FindingStatus.SUBMITTED) {
      await this.notify(() =>
        this.findingNotifications.notifyPendingApproval(created),
      );
    }

    return created;
  }

  async createCorrection(id: string, access: RequestAccessContext) {
    this.assertClientUser(access);

    const original = await this.findingsRepo.findOne({
      where: findingScope(access, id),
    });

    if (!original) {
      throw new NotFoundException('Original finding not found.');
    }

    if (original.status !== FindingStatus.REJECTED) {
      throw new HttpException(
        {
          errors: {
            findings:
              'Only REJECTED findings can be used to create a corrected draft.',
          },
        },
        HttpStatus.BAD_REQUEST,
      );
    }

    const recordNumber = await this.generateRecordNumber();

    const correction = this.findingsRepo.create({
      recordNumber,
      lineageParentId: original.id,
      revisionNumber: original.revisionNumber + 1,
      organizationId: original.organizationId,
      projectId: original.projectId,
      classification: original.classification,
      assignmentMode: original.assignmentMode,
      status: FindingStatus.DRAFT,
      findingDateTime: original.findingDateTime,
      observerId: access.userId,
      areaId: original.areaId,
      place: original.place,
      contractorId: original.contractorId,
      supervisorAvailable: original.supervisorAvailable,
      safetyOfficerAvailable: original.safetyOfficerAvailable,
      investigationRequired: original.investigationRequired,
      targetDateTime: original.targetDateTime,
      findingType: original.findingType,
      categoryId: original.categoryId,
      subcategoryId: original.subcategoryId,
      potentialConsequence: original.potentialConsequence,
      consequenceExplanation: original.consequenceExplanation,
      activity: original.activity,
      description: original.description,
      immediateRectification: original.immediateRectification,
      projectPhase: original.projectPhase,
      environmentalCategoryId: original.environmentalCategoryId,
    });

    const saved = await this.findingsRepo.save(correction);

    await this.lifecycleRepo.save(
      this.lifecycleRepo.create({
        findingId: saved.id,
        createdById: access.userId,
        cycleNumber: 1,
        status: FindingStatus.DRAFT,
        action: 'CREATE_CORRECTION_DRAFT',
        fromStatus: null,
        toStatus: FindingStatus.DRAFT,
        comment: `Correction draft created from rejected finding ${original.recordNumber} (Rev -R${saved.revisionNumber}).`,
      }),
    );

    return this.findOne(saved.id, access);
  }

  async findAll(query: PaginateQuery, access: RequestAccessContext) {
    // The relations are loaded through the pagination configuration so the
    // list and the single record publish the same shape. Joining them here as
    // well would add a second alias for the same relation and drop the
    // nested file of every attachment.
    const qb = this.findingsRepo.createQueryBuilder('f');

    if (access.contractorOrganizationId) {
      // A contractor reads the findings assigned to its own organization, and
      // never the drafts of another party.
      qb.where('f.contractorId = :contractorId', {
        contractorId: access.contractorOrganizationId,
      });
      qb.andWhere('f.status != :draftStatus', {
        draftStatus: FindingStatus.DRAFT,
      });
    } else {
      qb.where('f.organizationId = :orgId', {
        orgId: access.organizationId,
      });
    }

    const paginated = await paginate<FindingEntity>(
      query,
      qb,
      findingsPaginationConfig,
    );
    const now = new Date().getTime();

    const data = paginated.data.map((item) => {
      const end = item.closedAt ? new Date(item.closedAt).getTime() : now;
      const start = new Date(item.createdAt).getTime();
      const daysOpen = Math.floor(
        Math.max(0, end - start) / (1000 * 60 * 60 * 24),
      );
      return {
        ...item,
        daysOpen,
      };
    });

    // The register shows the approver of a record and the queues have to spot
    // the findings with a pending extension request, so both collections
    // travel with the page.
    const findingIds = data.map((item) => item.id);
    const [workflowEvents, targetHistory] = await Promise.all([
      this.loadWorkflowEvents(findingIds),
      this.loadTargetHistory(findingIds),
    ]);

    return {
      ...paginated,
      data: data.map((item) => ({
        ...item,
        workflowEvents: workflowEvents.get(item.id) ?? [],
        targetHistory: targetHistory.get(item.id) ?? [],
      })),
    };
  }

  /** Loads the lifecycle events of the listed findings, grouped by finding. */
  private async loadWorkflowEvents(findingIds: string[]) {
    const grouped = new Map<string, FindingWorkflowEventDto[]>();
    if (findingIds.length === 0) {
      return grouped;
    }

    const events = await this.lifecycleRepo.find({
      where: { findingId: In(findingIds) },
      relations: { createdBy: true },
      order: { createdAt: 'ASC' },
    });

    for (const event of events) {
      const mapped = this.mapper.map(
        event,
        FindingLifecycleEntity,
        FindingWorkflowEventDto,
      );
      const list = grouped.get(event.findingId) ?? [];
      list.push(mapped);
      grouped.set(event.findingId, list);
    }

    return grouped;
  }

  /** Loads the target date history of the listed findings, grouped by finding. */
  private async loadTargetHistory(findingIds: string[]) {
    const grouped = new Map<string, FindingTargetHistoryDto[]>();
    if (findingIds.length === 0) {
      return grouped;
    }

    const entries = await this.targetHistoryRepo.find({
      where: { findingId: In(findingIds) },
      relations: { requestedBy: true, decidedBy: true },
      order: { requestNumber: 'ASC' },
    });

    for (const entry of entries) {
      const mapped = this.mapper.map(
        entry,
        FindingTargetHistoryEntity,
        FindingTargetHistoryDto,
      );
      const list = grouped.get(entry.findingId) ?? [];
      list.push(mapped);
      grouped.set(entry.findingId, list);
    }

    return grouped;
  }

  async findOne(id: string, access: RequestAccessContext) {
    const finding = await this.findingsRepo.findOne({
      where: findingScope(access, id),
      relations: {
        area: true,
        category: true,
        subcategory: true,
        contractor: true,
        observer: true,
        superApprover: true,
        project: true,
        attachments: { file: true },
      },
    });

    if (!finding) {
      throw new NotFoundException('Finding not found.');
    }

    if (access.contractorOrganizationId) {
      if (
        finding.contractorId !== access.contractorOrganizationId ||
        finding.status === FindingStatus.DRAFT
      ) {
        throw new ForbiddenException('Access denied to this finding.');
      }
    }

    const comments = await this.commentsRepo.find({
      where: { findingId: id },
      relations: { author: true },
      order: { createdAt: 'ASC' },
    });

    const workflowEvents = await this.lifecycleRepo.find({
      where: { findingId: id },
      relations: { createdBy: true, attachments: { file: true } },
      order: { createdAt: 'ASC' },
    });

    const targetHistory = await this.targetHistoryRepo.find({
      where: { findingId: id },
      relations: { requestedBy: true, decidedBy: true },
      order: { createdAt: 'ASC' },
    });

    const now = new Date().getTime();
    const end = finding.closedAt ? new Date(finding.closedAt).getTime() : now;
    const start = new Date(finding.createdAt).getTime();
    const daysOpen = Math.floor(
      Math.max(0, end - start) / (1000 * 60 * 60 * 24),
    );

    // The evidence of every response revision is published next to the finding
    // so a reader can tell the original submission from a later revision.
    const responseAttachments: FindingResponseAttachmentDto[] =
      workflowEvents.flatMap((cycle) =>
        (cycle.attachments ?? []).map((attachment) => ({
          id: attachment.id,
          lifecycleId: attachment.lifecycleId,
          cycleNumber: cycle.cycleNumber,
          fileId: attachment.fileId,
          purpose: attachment.purpose,
          visibility: attachment.visibility,
          annotations: attachment.annotations,
          createdAt: attachment.createdAt,
          file: this.mapper.map(attachment.file, FileEntity, FileDto),
        })),
      );

    // Only the cycles that carry a response are published as revisions: the
    // other lifecycle rows are the approvals, returns, and extensions. The
    // revision number counts the responses alone, so the first response of a
    // finding is revision 1.
    const responseRevisions: FindingResponseRevisionDto[] = workflowEvents
      .filter((cycle) => Boolean(cycle.correctiveAction))
      .map((cycle, index) => ({
        id: cycle.id,
        cycleNumber: cycle.cycleNumber,
        revisionNumber: index + 1,
        status: cycle.status,
        correctiveAction: cycle.correctiveAction,
        preventiveAction: cycle.preventiveAction,
        completionTime: cycle.completionTime,
        supervisorSignature: cycle.supervisorSignature,
        investigationReportFileId: cycle.investigationReportFileId,
        comment: cycle.comment,
        submittedBy: cycle.createdBy
          ? this.mapper.map(cycle.createdBy, User, UserSummaryDto)
          : null,
        submittedAt: cycle.createdAt,
      }));

    return {
      ...finding,
      daysOpen,
      comments: this.mapper.mapArray(
        comments,
        FindingCommentEntity,
        FindingCommentDto,
      ),
      workflowEvents: this.mapper.mapArray(
        workflowEvents,
        FindingLifecycleEntity,
        FindingWorkflowEventDto,
      ),
      targetHistory: this.mapper.mapArray(
        targetHistory,
        FindingTargetHistoryEntity,
        FindingTargetHistoryDto,
      ),
      responseAttachments,
      responseRevisions,
    };
  }

  /**
   * Attaches more evidence to a finding that already exists.
   *
   * The finding owner, a Super Admin, and the assigned contractor may add
   * evidence. A terminal record accepts nothing more.
   */
  async addAttachments(
    id: string,
    files: StoredUpload[] | undefined,
    access: RequestAccessContext,
  ) {
    const finding = await this.findingsRepo.findOne({
      where: findingScope(access, id),
    });

    if (!finding) {
      throw new NotFoundException('Finding not found.');
    }

    this.assertNotTerminal(finding.status);

    const isOwner = finding.observerId === access.userId;
    const isSuperAdmin = access.roles.includes('SUPERADMIN');
    const isAssignedContractor =
      Boolean(access.contractorOrganizationId) &&
      access.contractorOrganizationId === finding.contractorId;

    if (!isOwner && !isSuperAdmin && !isAssignedContractor) {
      throw new ForbiddenException(
        'Only the initiator, a Super Admin, or the assigned contractor may attach evidence to this finding.',
      );
    }

    if (!files || files.length === 0) {
      throw new BadRequestException('At least one file must be supplied.');
    }

    for (const file of files) {
      const savedFile = await this.filesService.uploadFile(file, access);
      await this.findingAttachmentRepo.save(
        this.findingAttachmentRepo.create({
          findingId: finding.id,
          fileId: savedFile.id,
          purpose: 'INITIAL_EVIDENCE',
          uploadedById: access.userId,
        }),
      );
    }

    return this.findOne(id, access);
  }

  /**
   * Stores the freehand marks drawn over an evidence photograph.
   *
   * The photograph itself is never replaced: the strokes are kept with the
   * attachment and redrawn on top of the original.
   */
  async updateAnnotations(
    id: string,
    attachmentId: string,
    dto: UpdateAnnotationsDto,
    access: RequestAccessContext,
  ) {
    const finding = await this.findingsRepo.findOne({
      where: findingScope(access, id),
    });

    if (!finding) {
      throw new NotFoundException('Finding not found.');
    }

    if (access.contractorOrganizationId) {
      if (
        finding.contractorId !== access.contractorOrganizationId ||
        finding.status === FindingStatus.DRAFT
      ) {
        throw new ForbiddenException('Access denied to this finding.');
      }
    }

    const attachment = await this.findingAttachmentRepo.findOne({
      where: { id: attachmentId, findingId: id },
      relations: { file: true },
    });

    if (!attachment) {
      throw new NotFoundException('Evidence attachment not found.');
    }

    attachment.annotations = { strokes: dto.strokes };
    const saved = await this.findingAttachmentRepo.save(attachment);

    return this.mapper.map(
      saved,
      FindingAttachmentEntity,
      FindingAttachmentDto,
    );
  }

  async update(
    id: string,
    dto: UpdateFindingDto,
    access: RequestAccessContext,
  ) {
    this.assertClientUser(access);

    const finding = await this.findingsRepo.findOne({
      where: findingScope(access, id),
    });

    if (!finding) {
      throw new NotFoundException('Finding not found.');
    }

    this.assertNotTerminal(finding.status);

    if (
      finding.status !== FindingStatus.DRAFT &&
      finding.status !== FindingStatus.RETURNED
    ) {
      throw new BadRequestException(
        'Only findings in DRAFT or RETURNED status can be edited.',
      );
    }

    if (
      finding.observerId !== access.userId &&
      !access.roles.includes('SUPERADMIN')
    ) {
      throw new ForbiddenException(
        'You can only edit your own drafts or returned findings.',
      );
    }

    if (dto.categoryId || dto.subcategoryId !== undefined) {
      await this.validateCategories(
        dto.categoryId ?? finding.categoryId,
        dto.subcategoryId ?? finding.subcategoryId,
      );
    }
    const controlledPlace = dto.areaId
      ? await this.resolveAreaPath(dto.areaId)
      : undefined;
    if (dto.projectPhase !== undefined)
      await this.assertActiveProjectPhase(dto.projectPhase);
    if (dto.superApproverId)
      this.assertIssuerDoesNotAssignSelf(dto.superApproverId, access);
    if (
      dto.superApproverId &&
      dto.superApproverId !== finding.superApproverId
    ) {
      if (finding.observerId !== access.userId)
        throw new ForbiddenException(
          'Only the finding Issuer may assign or reassign its Super-Approver.',
        );
      await this.assertAssignableSuperApprover(
        dto.superApproverId,
        finding.organizationId,
      );
      if (
        finding.status !== FindingStatus.DRAFT &&
        !dto.superApproverReason?.trim()
      )
        throw new BadRequestException(
          'A reason is required to reassign the Super-Approver after Draft.',
        );
    }

    const previousSuperApproverId = finding.superApproverId;

    Object.assign(finding, {
      projectId: dto.projectId ?? finding.projectId,
      classification: dto.classification ?? finding.classification,
      assignmentMode: dto.assignmentMode ?? finding.assignmentMode,
      findingDateTime: dto.findingDateTime
        ? new Date(dto.findingDateTime)
        : finding.findingDateTime,
      areaId: dto.areaId ?? finding.areaId,
      place: controlledPlace ?? finding.place,
      contractorId:
        dto.contractorId !== undefined
          ? dto.contractorId
          : finding.contractorId,
      supervisorAvailable:
        dto.supervisorAvailable !== undefined
          ? dto.supervisorAvailable
          : finding.supervisorAvailable,
      safetyOfficerAvailable:
        dto.safetyOfficerAvailable !== undefined
          ? dto.safetyOfficerAvailable
          : finding.safetyOfficerAvailable,
      investigationRequired:
        dto.investigationRequired !== undefined
          ? dto.investigationRequired
          : finding.investigationRequired,
      targetDateTime: dto.targetDateTime
        ? new Date(dto.targetDateTime)
        : finding.targetDateTime,
      findingType: dto.findingType ?? finding.findingType,
      categoryId: dto.categoryId ?? finding.categoryId,
      subcategoryId:
        dto.subcategoryId !== undefined
          ? dto.subcategoryId
          : finding.subcategoryId,
      potentialConsequence:
        dto.potentialConsequence ?? finding.potentialConsequence,
      consequenceExplanation:
        dto.consequenceExplanation !== undefined
          ? dto.consequenceExplanation
          : finding.consequenceExplanation,
      activity: dto.activity ?? finding.activity,
      description: dto.description ?? finding.description,
      immediateRectification:
        dto.immediateRectification !== undefined
          ? dto.immediateRectification
          : finding.immediateRectification,
      projectPhase: dto.projectPhase ?? finding.projectPhase,
      environmentalCategoryId:
        dto.environmentalCategoryId !== undefined
          ? dto.environmentalCategoryId
          : finding.environmentalCategoryId,
      superApproverId: dto.superApproverId ?? finding.superApproverId,
    });

    const updated = await this.findingsRepo.save(finding);

    await this.lifecycleRepo.save(
      this.lifecycleRepo.create({
        findingId: updated.id,
        createdById: access.userId,
        cycleNumber: 1,
        status: updated.status,
        action: 'UPDATE_DRAFT',
        fromStatus: updated.status,
        toStatus: updated.status,
        comment: 'Finding draft updated.',
      }),
    );

    if (
      dto.superApproverId &&
      dto.superApproverId !== previousSuperApproverId
    ) {
      // Persisted record update already carries the Issuer's selected value.
      await this.lifecycleRepo.save(
        this.lifecycleRepo.create({
          findingId: updated.id,
          createdById: access.userId,
          cycleNumber: 1,
          status: updated.status,
          action: 'ASSIGN_SUPER_APPROVER',
          fromStatus: updated.status,
          toStatus: updated.status,
          comment:
            dto.superApproverReason?.trim() ||
            'Super-Approver assigned by the Issuer.',
          metadata: {
            superApproverId: dto.superApproverId,
            previousSuperApproverId,
          },
        }),
      );
    }

    return this.findOne(updated.id, access);
  }

  async submit(
    id: string,
    dto: SubmitFindingDto,
    access: RequestAccessContext,
  ) {
    this.assertFindingIssuer(access);

    const submitted = await this.findingsRepo.manager.transaction(
      async (manager) => {
        const finding = await manager.findOne(FindingEntity, {
          where: findingScope(access, id),
          lock: { mode: 'pessimistic_write' },
        });

        if (!finding) throw new NotFoundException('Finding not found.');
        this.assertNotTerminal(finding.status);

        if (finding.observerId !== access.userId) {
          throw new ForbiddenException(
            'Only the Issuer who created the finding can submit it for approval.',
          );
        }

        if (
          finding.status !== FindingStatus.DRAFT &&
          finding.status !== FindingStatus.RETURNED
        ) {
          throw new BadRequestException(
            'Only DRAFT or RETURNED findings can be submitted.',
          );
        }

        if (!finding.superApproverId)
          throw new BadRequestException(
            'Assign a Super-Approver before submitting the finding.',
          );

        if (
          finding.assignmentMode === FindingAssignmentMode.DIRECT_CONTRACTOR &&
          !finding.contractorId
        ) {
          throw new BadRequestException(
            'Contractor assignment is required before submitting an external finding.',
          );
        }

        const previousStatus = finding.status;
        finding.status = FindingStatus.SUBMITTED;
        finding.submittedAt = new Date();
        await manager.save(FindingEntity, finding);

        await manager.save(
          FindingLifecycleEntity,
          manager.create(FindingLifecycleEntity, {
            findingId: id,
            createdById: access.userId,
            cycleNumber: 1,
            status: FindingStatus.SUBMITTED,
            action: 'SUBMIT',
            fromStatus: previousStatus,
            toStatus: FindingStatus.SUBMITTED,
            comment: dto.comment ?? 'Finding submitted for approval.',
          }),
        );

        return this.findOne(id, access);
      },
    );

    // The approvers of the client organization are told that a decision waits
    // for them.
    await this.notify(() =>
      this.findingNotifications.notifyPendingApproval(submitted, {}),
    );

    return submitted;
  }

  async approve(
    id: string,
    dto: ApproveFindingDto,
    access: RequestAccessContext,
  ) {
    this.assertApproverRole(access);

    const approved = await this.findingsRepo.manager.transaction(
      async (manager) => {
        const finding = await manager.findOne(FindingEntity, {
          where: findingScope(access, id),
          lock: { mode: 'pessimistic_write' },
        });

        if (!finding) throw new NotFoundException('Finding not found.');
        this.assertNotTerminal(finding.status);

        if (finding.status !== FindingStatus.SUBMITTED) {
          throw new BadRequestException(
            'Only SUBMITTED findings can be approved (first approver action wins).',
          );
        }

        if (finding.observerId === access.userId) {
          throw new ForbiddenException('You cannot approve your own finding.');
        }

        const previousStatus = finding.status;
        finding.status = FindingStatus.AWAITING_RESPONSE;
        await manager.save(FindingEntity, finding);

        await manager.save(
          FindingLifecycleEntity,
          manager.create(FindingLifecycleEntity, {
            findingId: id,
            createdById: access.userId,
            cycleNumber: 1,
            status: FindingStatus.AWAITING_RESPONSE,
            action: 'APPROVE',
            fromStatus: previousStatus,
            toStatus: FindingStatus.AWAITING_RESPONSE,
            comment:
              dto.comment ??
              `Approved with signature: ${dto.approverSignature}`,
            metadata: { approverSignature: dto.approverSignature },
          }),
        );

        return this.findOne(id, access);
      },
    );

    // The assigned contractor is told that the finding waits for a response.
    await this.notify(() =>
      this.findingNotifications.notifyAssignedToContractor(approved, {
        excludeUserIds: [access.userId],
      }),
    );

    return approved;
  }

  async returnToInitiator(
    id: string,
    dto: ReturnFindingDto,
    access: RequestAccessContext,
  ) {
    this.assertApproverRole(access);

    const returned = await this.findingsRepo.manager.transaction(
      async (manager) => {
        const finding = await manager.findOne(FindingEntity, {
          where: findingScope(access, id),
          lock: { mode: 'pessimistic_write' },
        });

        if (!finding) throw new NotFoundException('Finding not found.');
        this.assertNotTerminal(finding.status);

        if (finding.status !== FindingStatus.SUBMITTED) {
          throw new BadRequestException(
            'Only SUBMITTED findings can be returned to Initiator.',
          );
        }

        const previousStatus = finding.status;
        finding.status = FindingStatus.RETURNED;
        await manager.save(FindingEntity, finding);

        await manager.save(
          FindingLifecycleEntity,
          manager.create(FindingLifecycleEntity, {
            findingId: id,
            createdById: access.userId,
            cycleNumber: 1,
            status: FindingStatus.RETURNED,
            action: 'RETURN_TO_INITIATOR',
            fromStatus: previousStatus,
            toStatus: FindingStatus.RETURNED,
            comment: dto.reason,
          }),
        );

        return this.findOne(id, access);
      },
    );

    // The Initiator is told that the finding came back for a correction.
    await this.notify(() =>
      this.findingNotifications.notifyInitiator(returned, {
        reason: dto.reason,
        excludeUserIds: [access.userId],
      }),
    );

    return returned;
  }

  async returnToContractor(
    id: string,
    dto: ReturnFindingDto,
    access: RequestAccessContext,
  ) {
    this.assertClientUser(access);

    const returned = await this.findingsRepo.manager.transaction(
      async (manager) => {
        const finding = await manager.findOne(FindingEntity, {
          where: findingScope(access, id),
          lock: { mode: 'pessimistic_write' },
        });

        if (!finding) throw new NotFoundException('Finding not found.');
        this.assertNotTerminal(finding.status);

        // The verification belongs to the Initiator of the record or to the
        // Super Approver that was explicitly assigned the closure.
        this.assertSuperApproverAuthority(finding, access);

        if (finding.status !== FindingStatus.RESPONSE_SUBMITTED) {
          throw new BadRequestException(
            'Only RESPONSE_SUBMITTED findings can be returned to Contractor.',
          );
        }

        const previousStatus = finding.status;
        finding.status = FindingStatus.VERIFIED_RETURNED;
        await manager.save(FindingEntity, finding);

        await manager.save(
          FindingLifecycleEntity,
          manager.create(FindingLifecycleEntity, {
            findingId: id,
            createdById: access.userId,
            cycleNumber: 1,
            status: FindingStatus.VERIFIED_RETURNED,
            action: 'RETURN_TO_CONTRACTOR',
            fromStatus: previousStatus,
            toStatus: FindingStatus.VERIFIED_RETURNED,
            comment: dto.reason,
          }),
        );

        return this.findOne(id, access);
      },
    );

    // The contractor is told that the response has to be revised.
    await this.notify(() =>
      this.findingNotifications.notifyReturned(returned, {
        reason: dto.reason,
        excludeUserIds: [access.userId],
      }),
    );

    return returned;
  }

  async reject(
    id: string,
    dto: RejectFindingDto,
    access: RequestAccessContext,
  ) {
    this.assertApproverRole(access);

    const rejected = await this.findingsRepo.manager.transaction(
      async (manager) => {
        const finding = await manager.findOne(FindingEntity, {
          where: findingScope(access, id),
          lock: { mode: 'pessimistic_write' },
        });

        if (!finding) throw new NotFoundException('Finding not found.');
        this.assertNotTerminal(finding.status);

        if (finding.status !== FindingStatus.SUBMITTED) {
          throw new BadRequestException(
            'Only SUBMITTED findings can be rejected.',
          );
        }

        const previousStatus = finding.status;
        finding.status = FindingStatus.REJECTED;
        await manager.save(FindingEntity, finding);

        await manager.save(
          FindingLifecycleEntity,
          manager.create(FindingLifecycleEntity, {
            findingId: id,
            createdById: access.userId,
            cycleNumber: 1,
            status: FindingStatus.REJECTED,
            action: 'REJECT',
            fromStatus: previousStatus,
            toStatus: FindingStatus.REJECTED,
            comment: dto.reason,
          }),
        );

        return this.findOne(id, access);
      },
    );

    // The Initiator is told that the record is terminal.
    await this.notify(() =>
      this.findingNotifications.notifyRejected(rejected, {
        reason: dto.reason,
        excludeUserIds: [access.userId],
      }),
    );

    return rejected;
  }

  async submitResponse(
    id: string,
    dto: SubmitResponseDto,
    access: RequestAccessContext,
  ) {
    const finding = await this.findingsRepo.findOne({
      where: findingScope(access, id),
    });
    if (!finding) throw new NotFoundException('Finding not found.');
    this.assertNotTerminal(finding.status);

    if (
      finding.classification === FindingClassification.INTERNAL &&
      finding.observerId === access.userId
    ) {
      throw new ForbiddenException(
        'The finding Issuer cannot submit a response to their own internal finding.',
      );
    }

    if (
      access.contractorOrganizationId &&
      finding.contractorId !== access.contractorOrganizationId
    ) {
      throw new ForbiddenException('Access denied to respond to this finding.');
    }

    if (
      finding.status !== FindingStatus.AWAITING_RESPONSE &&
      finding.status !== FindingStatus.VERIFIED_RETURNED
    ) {
      throw new BadRequestException(
        'Finding is not awaiting contractor response.',
      );
    }

    if (finding.investigationRequired && !dto.investigationReportFileId) {
      throw new BadRequestException(
        'Investigation report attachment is mandatory before response submission.',
      );
    }

    const previousStatus = finding.status;
    finding.status = FindingStatus.RESPONSE_SUBMITTED;
    await this.findingsRepo.save(finding);

    await this.lifecycleRepo.save(
      this.lifecycleRepo.create({
        findingId: id,
        createdById: access.userId,
        cycleNumber: 1,
        status: FindingStatus.RESPONSE_SUBMITTED,
        action: 'SUBMIT_RESPONSE',
        fromStatus: previousStatus,
        toStatus: FindingStatus.RESPONSE_SUBMITTED,
        correctiveAction: dto.correctiveAction,
        preventiveAction: dto.preventiveAction,
        completionTime: new Date(dto.completionTime),
        supervisorSignature: dto.supervisorSignature,
        investigationReportFileId: dto.investigationReportFileId ?? null,
        comment: `Corrective: ${dto.correctiveAction} | Preventive: ${dto.preventiveAction} | Supervisor: ${dto.supervisorSignature}`,
        metadata: {
          correctiveAction: dto.correctiveAction,
          preventiveAction: dto.preventiveAction,
          completionTime: dto.completionTime,
          supervisorSignature: dto.supervisorSignature,
          investigationReportFileId: dto.investigationReportFileId ?? null,
        },
      }),
    );

    const submitted = await this.findOne(id, access);

    // The Initiator, and the Super Approver that was assigned on the record,
    // are told that the response waits for a verification.
    await this.notify(() =>
      this.findingNotifications.notifyPendingVerification(submitted, {
        extraRecipientUserIds: finding.superApproverId
          ? [finding.superApproverId]
          : [],
        excludeUserIds: [access.userId],
      }),
    );

    return submitted;
  }

  async requestExtension(
    id: string,
    dto: RequestExtensionDto,
    access: RequestAccessContext,
  ) {
    const finding = await this.findingsRepo.findOne({
      where: findingScope(access, id),
    });
    if (!finding) throw new NotFoundException('Finding not found.');
    this.assertNotTerminal(finding.status);

    if (
      access.contractorOrganizationId &&
      finding.contractorId !== access.contractorOrganizationId
    ) {
      throw new ForbiddenException(
        'Access denied to request extension on this finding.',
      );
    }

    if (
      finding.status !== FindingStatus.AWAITING_RESPONSE &&
      finding.status !== FindingStatus.VERIFIED_RETURNED
    ) {
      throw new BadRequestException(
        'Extension can only be requested while awaiting response.',
      );
    }

    const count = await this.targetHistoryRepo.count({
      where: { findingId: id },
    });
    const oldTarget = finding.targetDateTime;
    const newTarget = new Date(dto.newTargetDateTime);

    const request = await this.targetHistoryRepo.save(
      this.targetHistoryRepo.create({
        findingId: id,
        requestNumber: count + 1,
        status: ExtensionRequestStatus.PENDING,
        oldTargetDateTime: oldTarget,
        newTargetDateTime: newTarget,
        reason: dto.reason,
        requestedById: access.userId,
      }),
    );

    await this.lifecycleRepo.save(
      this.lifecycleRepo.create({
        findingId: id,
        createdById: access.userId,
        cycleNumber: 1,
        status: finding.status,
        action: 'REQUEST_EXTENSION',
        fromStatus: finding.status,
        toStatus: finding.status,
        comment: `Extension request #${request.requestNumber} to ${dto.newTargetDateTime} pending approval: ${dto.reason}`,
      }),
    );

    const raised = await this.findOne(id, access);

    // The approvers of the client organization decide on the request.
    await this.notify(() =>
      this.findingNotifications.notifyExtensionRequested(raised, {
        reason: dto.reason,
        excludeUserIds: [access.userId],
      }),
    );

    return raised;
  }

  async decideExtension(
    id: string,
    extensionId: string,
    dto: DecideExtensionDto,
    access: RequestAccessContext,
  ) {
    this.assertFindingIssuer(access);

    const decided = await this.findingsRepo.manager.transaction(
      async (manager) => {
        const finding = await manager.findOne(FindingEntity, {
          where: findingScope(access, id),
          lock: { mode: 'pessimistic_write' },
        });

        if (!finding) throw new NotFoundException('Finding not found.');
        this.assertNotTerminal(finding.status);
        if (finding.observerId !== access.userId) {
          throw new ForbiddenException(
            'Only the original Issuer who raised this finding may decide its extension request.',
          );
        }

        const extension = await manager.findOne(FindingTargetHistoryEntity, {
          where: { id: extensionId, findingId: id },
          lock: { mode: 'pessimistic_write' },
        });

        if (!extension)
          throw new NotFoundException('Extension request not found.');
        if (extension.status !== ExtensionRequestStatus.PENDING) {
          throw new BadRequestException(
            'Extension request has already been decided.',
          );
        }

        extension.status = dto.approved
          ? ExtensionRequestStatus.APPROVED
          : ExtensionRequestStatus.REJECTED;
        extension.decisionComment = dto.comment;
        extension.decidedById = access.userId;
        extension.decidedAt = new Date();
        await manager.save(FindingTargetHistoryEntity, extension);

        if (dto.approved) {
          finding.targetDateTime = extension.newTargetDateTime;
          await manager.save(FindingEntity, finding);
        }

        await manager.save(
          FindingLifecycleEntity,
          manager.create(FindingLifecycleEntity, {
            findingId: id,
            createdById: access.userId,
            cycleNumber: 1,
            status: finding.status,
            action: dto.approved ? 'EXTENSION_APPROVED' : 'EXTENSION_REJECTED',
            fromStatus: finding.status,
            toStatus: finding.status,
            comment: `Extension request #${extension.requestNumber} ${dto.approved ? 'approved' : 'rejected'}: ${dto.comment}`,
          }),
        );

        return {
          finding: await this.findOne(id, access),
          requestedById: extension.requestedById,
        };
      },
    );

    // The requester learns about the decision and its comment.
    await this.notify(() =>
      this.findingNotifications.notifyExtensionDecided(decided.finding, {
        reason: dto.comment,
        extraRecipientUserIds: [
          decided.requestedById,
          decided.finding.observerId,
        ],
        excludeUserIds: [access.userId],
      }),
    );

    return decided.finding;
  }

  async close(id: string, dto: CloseFindingDto, access: RequestAccessContext) {
    this.assertClientUser(access);

    const closed = await this.findingsRepo.manager.transaction(
      async (manager) => {
        const finding = await manager.findOne(FindingEntity, {
          where: findingScope(access, id),
          lock: { mode: 'pessimistic_write' },
        });

        if (!finding) throw new NotFoundException('Finding not found.');
        this.assertNotTerminal(finding.status);

        // The closure belongs to the Initiator of the record or to the
        // Super Approver that was explicitly assigned the closure.
        this.assertSuperApproverAuthority(finding, access);

        if (finding.status !== FindingStatus.RESPONSE_SUBMITTED) {
          throw new BadRequestException(
            'Only findings with submitted responses can be closed.',
          );
        }

        const previousStatus = finding.status;
        finding.status = FindingStatus.CLOSED;
        finding.closedAt = new Date();
        await manager.save(FindingEntity, finding);

        await manager.save(
          FindingLifecycleEntity,
          manager.create(FindingLifecycleEntity, {
            findingId: id,
            createdById: access.userId,
            cycleNumber: 1,
            status: FindingStatus.CLOSED,
            action: 'CLOSE',
            fromStatus: previousStatus,
            toStatus: FindingStatus.CLOSED,
            comment: `Closed by ${dto.verifierSignature} (Preventive completed ${dto.preventiveCompletionTime}): ${dto.comment}`,
            metadata: {
              verifierSignature: dto.verifierSignature,
              preventiveCompletionTime: dto.preventiveCompletionTime,
            },
          }),
        );

        return this.findOne(id, access);
      },
    );

    // The contractor and the Initiator are told that the finding is closed.
    await this.notify(() =>
      this.findingNotifications.notifyClosed(closed, {
        excludeUserIds: [access.userId],
      }),
    );

    return closed;
  }

  async withdraw(
    id: string,
    dto: WithdrawFindingDto,
    access: RequestAccessContext,
  ) {
    this.assertClientUser(access);

    const withdrawn = await this.findingsRepo.manager.transaction(
      async (manager) => {
        const finding = await manager.findOne(FindingEntity, {
          where: findingScope(access, id),
          lock: { mode: 'pessimistic_write' },
        });

        if (!finding) throw new NotFoundException('Finding not found.');
        this.assertNotTerminal(finding.status);
        if (finding.superApproverId !== access.userId) {
          throw new ForbiddenException(
            'Only the currently assigned Super-Approver may withdraw this finding.',
          );
        }

        const previousStatus = finding.status;
        finding.status = FindingStatus.WITHDRAWN;
        await manager.save(FindingEntity, finding);

        await manager.save(
          FindingLifecycleEntity,
          manager.create(FindingLifecycleEntity, {
            findingId: id,
            createdById: access.userId,
            cycleNumber: 1,
            status: FindingStatus.WITHDRAWN,
            action: 'WITHDRAW',
            fromStatus: previousStatus,
            toStatus: FindingStatus.WITHDRAWN,
            comment: dto.reason,
          }),
        );

        return this.findOne(id, access);
      },
    );

    // The contractor and the Initiator are told that the record is terminal.
    await this.notify(() =>
      this.findingNotifications.notifyWithdrawn(withdrawn, {
        reason: dto.reason,
        excludeUserIds: [access.userId],
      }),
    );

    return withdrawn;
  }

  async addComment(
    id: string,
    dto: CreateCommentDto,
    access: RequestAccessContext,
  ) {
    const finding = await this.findingsRepo.findOne({
      where: findingScope(access, id),
    });

    if (!finding) {
      throw new NotFoundException('Finding not found.');
    }

    if (
      access.contractorOrganizationId &&
      finding.contractorId !== access.contractorOrganizationId
    ) {
      throw new ForbiddenException('Access denied to this finding.');
    }

    const comment = this.commentsRepo.create({
      findingId: id,
      authorId: access.userId,
      comment: dto.comment,
    });

    const saved = await this.commentsRepo.save(comment);

    await this.lifecycleRepo.save(
      this.lifecycleRepo.create({
        findingId: id,
        createdById: access.userId,
        cycleNumber: 1,
        status: finding.status,
        action: 'ADD_COMMENT',
        fromStatus: finding.status,
        toStatus: finding.status,
        comment: 'Discussion comment added.',
      }),
    );

    return this.commentsRepo.findOne({
      where: { id: saved.id },
      relations: { author: true },
    });
  }
}
