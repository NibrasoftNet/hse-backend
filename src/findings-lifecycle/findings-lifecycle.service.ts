import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { FindingEntity } from '../findings/entities/finding.entity.js';
import {
  FindingClassification,
  FindingStatus,
} from '../findings/findings.enum.js';
import { FindingLifecycleEntity } from './entities/finding-lifecycle.entity.js';
import { FindingLifecycleAttachmentEntity } from './entities/finding-lifecycle-attachment.entity.js';
import { CreateCycleResponseDto } from './dto/create-cycle-response.dto.js';
import { UpdateCycleResponseDto } from './dto/update-cycle-response.dto.js';
import type { RequestAccessContext } from '../access/access-context.service.js';
import { findingScope } from '../access/finding-scope.js';
import { type StoredUpload } from '@nestjs/storage';
import { FilesService } from '../files/files.service.js';
import { FindingNotificationsService } from '../findings/finding-notifications.service.js';

const TERMINAL_STATUSES = new Set<FindingStatus>([
  FindingStatus.CLOSED,
  FindingStatus.REJECTED,
  FindingStatus.WITHDRAWN,
]);

@Injectable()
export class FindingsLifecycleService {
  constructor(
    @InjectRepository(FindingEntity)
    private readonly findingsRepo: Repository<FindingEntity>,
    @InjectRepository(FindingLifecycleEntity)
    private readonly lifecycleRepo: Repository<FindingLifecycleEntity>,
    @InjectRepository(FindingLifecycleAttachmentEntity)
    private readonly lifecycleAttachmentRepo: Repository<FindingLifecycleAttachmentEntity>,
    private readonly filesService: FilesService,
    private readonly findingNotifications: FindingNotificationsService,
  ) {}

  async createCycleResponse(
    findingId: string,
    dto: CreateCycleResponseDto,
    files: StoredUpload[] | undefined,
    access: RequestAccessContext,
    investigationReport?: StoredUpload,
  ) {
    const finding = await this.findingsRepo.findOne({
      where: findingScope(access, findingId),
    });

    if (!finding) {
      throw new NotFoundException('Finding not found.');
    }

    if (
      finding.classification === FindingClassification.INTERNAL &&
      finding.observerId === access.userId
    ) {
      throw new ForbiddenException(
        'The finding Issuer cannot submit a response to their own internal finding.',
      );
    }

    if (TERMINAL_STATUSES.has(finding.status)) {
      throw new BadRequestException(
        `Cannot submit response on a terminal (${finding.status}) finding.`,
      );
    }

    if (
      access.contractorOrganizationId &&
      finding.contractorId !== access.contractorOrganizationId
    ) {
      throw new ForbiddenException('Access denied to this finding.');
    }

    if (
      finding.status !== FindingStatus.AWAITING_RESPONSE &&
      finding.status !== FindingStatus.VERIFIED_RETURNED
    ) {
      throw new BadRequestException(
        'Finding is not awaiting a response in this lifecycle cycle.',
      );
    }

    // The investigation report is a distinct attachment type. General
    // supporting evidence never satisfies the gate.
    if (
      finding.investigationRequired &&
      !investigationReport &&
      !dto.investigationReportFileId
    ) {
      throw new BadRequestException(
        'Investigation report attachment is mandatory before response submission.',
      );
    }

    const existingCyclesCount = await this.lifecycleRepo.count({
      where: { findingId },
    });
    const cycleNumber = existingCyclesCount + 1;

    const previousStatus = finding.status;
    finding.status = FindingStatus.RESPONSE_SUBMITTED;
    await this.findingsRepo.save(finding);

    const savedReport = investigationReport
      ? await this.filesService.uploadFile(investigationReport, access)
      : null;

    const lifecycleRecord = this.lifecycleRepo.create({
      findingId,
      createdById: access.userId,
      cycleNumber,
      status: FindingStatus.RESPONSE_SUBMITTED,
      action: 'SUBMIT_CYCLE_RESPONSE',
      fromStatus: previousStatus,
      toStatus: FindingStatus.RESPONSE_SUBMITTED,
      correctiveAction: dto.correctiveAction,
      preventiveAction: dto.preventiveAction,
      completionTime: new Date(dto.completionTime),
      supervisorSignature: dto.supervisorSignature,
      investigationReportFileId:
        savedReport?.id ?? dto.investigationReportFileId ?? null,
      comment: dto.comment ?? 'Cycle response submitted.',
    });

    const savedLifecycle = await this.lifecycleRepo.save(lifecycleRecord);

    if (savedReport) {
      await this.lifecycleAttachmentRepo.save(
        this.lifecycleAttachmentRepo.create({
          lifecycleId: savedLifecycle.id,
          fileId: savedReport.id,
          purpose: 'INVESTIGATION_REPORT',
          uploadedById: access.userId,
        }),
      );
    }

    if (files && files.length > 0) {
      for (const file of files) {
        const savedFile = await this.filesService.uploadFile(file, access);
        await this.lifecycleAttachmentRepo.save(
          this.lifecycleAttachmentRepo.create({
            lifecycleId: savedLifecycle.id,
            fileId: savedFile.id,
            purpose: 'RESPONSE_EVIDENCE',
            uploadedById: access.userId,
          }),
        );
      }
    }

    // The Initiator, and the verifier that was assigned on the record, are
    // told that the response waits for a verification.
    await this.findingNotifications.notifyPendingVerification(finding, {
      extraRecipientUserIds: finding.superApproverId
        ? [finding.superApproverId]
        : [],
      excludeUserIds: [access.userId],
    });

    return this.lifecycleRepo.findOne({
      where: { id: savedLifecycle.id },
      relations: { attachments: { file: true }, createdBy: true },
    });
  }

  async updateCycleResponse(
    findingId: string,
    dto: UpdateCycleResponseDto,
    files: StoredUpload[] | undefined,
    access: RequestAccessContext,
  ) {
    const finding = await this.findingsRepo.findOne({
      where: findingScope(access, findingId),
    });

    if (!finding) {
      throw new NotFoundException('Finding not found.');
    }

    if (
      finding.classification === FindingClassification.INTERNAL &&
      finding.observerId === access.userId
    ) {
      throw new ForbiddenException(
        'The finding Issuer cannot submit a response to their own internal finding.',
      );
    }

    if (TERMINAL_STATUSES.has(finding.status)) {
      throw new BadRequestException(
        `Cannot update response on a terminal (${finding.status}) finding.`,
      );
    }

    if (
      access.contractorOrganizationId &&
      finding.contractorId !== access.contractorOrganizationId
    ) {
      throw new ForbiddenException('Access denied to this finding.');
    }

    if (
      finding.status !== FindingStatus.RESPONSE_SUBMITTED &&
      finding.status !== FindingStatus.RETURNED
    ) {
      throw new BadRequestException(
        'Finding response cannot be updated in its current status.',
      );
    }

    const latestCycle = await this.lifecycleRepo.findOne({
      where: { findingId },
      order: { createdAt: 'DESC' },
      relations: { attachments: { file: true } },
    });

    if (!latestCycle) {
      throw new NotFoundException('No active lifecycle cycle found to update.');
    }

    if (dto.correctiveAction)
      latestCycle.correctiveAction = dto.correctiveAction;
    if (dto.preventiveAction)
      latestCycle.preventiveAction = dto.preventiveAction;
    if (dto.completionTime)
      latestCycle.completionTime = new Date(dto.completionTime);
    if (dto.supervisorSignature)
      latestCycle.supervisorSignature = dto.supervisorSignature;
    if (dto.comment) latestCycle.comment = dto.comment;

    const savedLifecycle = await this.lifecycleRepo.save(latestCycle);

    if (files && files.length > 0) {
      for (const file of files) {
        const savedFile = await this.filesService.uploadFile(file, access);
        await this.lifecycleAttachmentRepo.save(
          this.lifecycleAttachmentRepo.create({
            lifecycleId: savedLifecycle.id,
            fileId: savedFile.id,
            purpose: 'RESPONSE_EVIDENCE_UPDATE',
            uploadedById: access.userId,
          }),
        );
      }
    }

    return this.lifecycleRepo.findOne({
      where: { id: savedLifecycle.id },
      relations: { attachments: { file: true }, createdBy: true },
    });
  }
}
