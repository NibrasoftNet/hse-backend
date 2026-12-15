import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository, SelectQueryBuilder } from 'typeorm';
import { FindingEntity } from '../findings/entities/finding.entity.js';
import { FindingLifecycleEntity } from '../findings-lifecycle/entities/finding-lifecycle.entity.js';
import { FindingTargetHistoryEntity } from '../findings/entities/finding-target-history.entity.js';
import { DocumentControlEntity } from '../admin/entities/document-control.entity.js';
import { FindingStatus } from '../findings/findings.enum.js';
import type { RequestAccessContext } from '../access/access-context.service.js';
import { AuditService } from '../admin/audit.service.js';
import {
  DEFAULT_FINDINGS_REPORT_COLUMNS,
  FINDINGS_REPORT_COLUMN_LABELS,
  REPORT_TIME_ZONE,
  type FindingsReportColumn,
} from './reports.constants.js';
import type { FindingsReportDataset } from './report-data.types.js';
import {
  toFindingsReportRow,
  toOfficialFindingReportData,
} from './report-data.mapper.js';
import {
  FindingsReportExportDto,
  FindingsReportQueryDto,
} from './dto/findings-report-query.dto.js';
import { FindingsExcelGenerator } from './generators/findings-excel.generator.js';
import { FindingsPdfGenerator } from './generators/findings-pdf.generator.js';
import { OfficialFindingPdfGenerator } from './generators/official-finding-pdf.generator.js';
import { reportFilename } from './report-text.js';

const PREVIEW_ROWS = 25;

export type GeneratedReport = {
  buffer: Buffer;
  filename: string;
  contentType: string;
};

@Injectable()
export class ReportsService {
  constructor(
    @InjectRepository(FindingEntity)
    private readonly findingsRepo: Repository<FindingEntity>,
    @InjectRepository(FindingLifecycleEntity)
    private readonly lifecycleRepo: Repository<FindingLifecycleEntity>,
    @InjectRepository(FindingTargetHistoryEntity)
    private readonly targetHistoryRepo: Repository<FindingTargetHistoryEntity>,
    @InjectRepository(DocumentControlEntity)
    private readonly documentControlRepo: Repository<DocumentControlEntity>,
    private readonly audit: AuditService,
    private readonly excelGenerator: FindingsExcelGenerator,
    private readonly pdfGenerator: FindingsPdfGenerator,
    private readonly officialPdfGenerator: OfficialFindingPdfGenerator,
  ) {}

  async previewFindings(
    query: FindingsReportQueryDto,
    access: RequestAccessContext,
  ): Promise<FindingsReportDataset> {
    const dataset = await this.buildFindingsDataset(query, access);
    return {
      ...dataset,
      rows: dataset.rows.slice(0, PREVIEW_ROWS),
      previewTruncated: dataset.total > PREVIEW_ROWS,
    };
  }

  async exportFindings(
    query: FindingsReportExportDto,
    access: RequestAccessContext,
    endpoint: string,
  ): Promise<GeneratedReport> {
    const dataset = await this.buildFindingsDataset(query, access);
    const generatedAt = new Date(dataset.generatedAt);
    const buffer =
      query.format === 'xlsx'
        ? await this.excelGenerator.generate(dataset)
        : await this.pdfGenerator.generate(dataset);

    await this.audit.record({
      actorUserId: access.userId,
      action: 'FINDINGS_REGISTER_EXPORT',
      resourceType: 'findings-register',
      endpoint,
      payload: {
        format: query.format,
        filters: dataset.filters,
        columns: dataset.columns.map((column) => column.key),
        rowCount: dataset.total,
        organizationId: access.organizationId,
        contractorOrganizationId: access.contractorOrganizationId,
      },
    });

    return {
      buffer,
      filename: reportFilename('findings-register', query.format, generatedAt),
      contentType:
        query.format === 'xlsx'
          ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
          : 'application/pdf',
    };
  }

  async exportOfficialFindingRecord(
    id: string,
    access: RequestAccessContext,
    endpoint: string,
  ): Promise<GeneratedReport> {
    const generatedAt = new Date();
    const finding = await this.officialFindingQuery(access)
      .andWhere('f.id = :id', { id })
      .getOne();
    if (!finding) {
      throw new NotFoundException(
        'Finding not found or not available for export.',
      );
    }

    const [lifecycle, targetHistory, documentControlRows] = await Promise.all([
      this.lifecycleRepo.find({
        where: { findingId: id },
        relations: { createdBy: true, attachments: { file: true } },
        order: { createdAt: 'ASC' },
      }),
      this.targetHistoryRepo.find({
        where: { findingId: id },
        relations: { requestedBy: true, decidedBy: true },
        order: { createdAt: 'ASC' },
      }),
      this.documentControlRepo.find({
        order: { createdAt: 'DESC' },
        take: 1,
      }),
    ]);
    const data = toOfficialFindingReportData({
      finding,
      lifecycle,
      targetHistory,
      documentControl: documentControlRows[0] ?? null,
      generatedAt,
      timeZone: REPORT_TIME_ZONE,
    });
    const buffer = await this.officialPdfGenerator.generate(data);

    await this.audit.record({
      actorUserId: access.userId,
      action: 'OFFICIAL_FINDING_RECORD_EXPORT',
      resourceType: 'finding',
      resourceId: finding.id,
      endpoint,
      payload: {
        format: 'pdf',
        recordNumber: finding.recordNumber,
        organizationId: access.organizationId,
        contractorOrganizationId: access.contractorOrganizationId,
      },
    });

    return {
      buffer,
      filename: reportFilename(
        `${finding.recordNumber}-official-record`,
        'pdf',
        generatedAt,
      ),
      contentType: 'application/pdf',
    };
  }

  /** Builds the view-model consumed by preview, Excel, and PDF. */
  async buildFindingsDataset(
    query: FindingsReportQueryDto,
    access: RequestAccessContext,
  ): Promise<FindingsReportDataset> {
    if (
      query.findingDateFrom &&
      query.findingDateTo &&
      new Date(query.findingDateFrom) > new Date(query.findingDateTo)
    ) {
      throw new BadRequestException(
        'The finding date From value must be before the To value.',
      );
    }

    const generatedAt = new Date();
    const findings = await this.registerQuery(query, access).getMany();
    const approvals = findings.length
      ? await this.lifecycleRepo.find({
          where: {
            findingId: In(findings.map((finding) => finding.id)),
            action: 'APPROVE',
          },
          relations: { createdBy: true },
          order: { createdAt: 'ASC' },
        })
      : [];
    const approvalByFinding = new Map<string, FindingLifecycleEntity>();
    for (const approval of approvals) {
      if (!approvalByFinding.has(approval.findingId)) {
        approvalByFinding.set(approval.findingId, approval);
      }
    }
    const columns = this.columns(query.columns);
    const filters = {
      search: query.search,
      status: query.status,
      classification: query.classification,
      projectId: query.projectId,
      areaId: query.areaId,
      categoryId: query.categoryId,
      contractorId: access.contractorOrganizationId
        ? [access.contractorOrganizationId]
        : query.contractorId,
      observerId: query.observerId,
      findingDateFrom: query.findingDateFrom,
      findingDateTo: query.findingDateTo,
    };

    return {
      kind: 'findings-register',
      generatedAt: generatedAt.toISOString(),
      timeZone: REPORT_TIME_ZONE,
      columns: columns.map((key) => ({
        key,
        label: FINDINGS_REPORT_COLUMN_LABELS[key],
      })),
      filters,
      total: findings.length,
      rows: findings.map((finding) =>
        toFindingsReportRow(
          finding,
          approvalByFinding.get(finding.id),
          generatedAt,
        ),
      ),
    };
  }

  private columns(
    requested: FindingsReportColumn[] | undefined,
  ): FindingsReportColumn[] {
    return Array.from(
      new Set(
        requested?.length ? requested : [...DEFAULT_FINDINGS_REPORT_COLUMNS],
      ),
    );
  }

  private registerQuery(
    query: FindingsReportQueryDto,
    access: RequestAccessContext,
  ): SelectQueryBuilder<FindingEntity> {
    const qb = this.officialFindingQuery(access);
    if (!access.contractorOrganizationId && query.contractorId?.length) {
      qb.andWhere('f.contractorId IN (:...contractorIds)', {
        contractorIds: query.contractorId,
      });
    }
    if (query.status?.length) {
      qb.andWhere('f.status IN (:...statuses)', { statuses: query.status });
    }
    if (query.classification?.length) {
      qb.andWhere('f.classification IN (:...classifications)', {
        classifications: query.classification,
      });
    }
    if (query.projectId?.length) {
      qb.andWhere('f.projectId IN (:...projectIds)', {
        projectIds: query.projectId,
      });
    }
    if (query.areaId?.length) {
      qb.andWhere('f.areaId IN (:...areaIds)', { areaIds: query.areaId });
    }
    if (query.categoryId?.length) {
      qb.andWhere('f.categoryId IN (:...categoryIds)', {
        categoryIds: query.categoryId,
      });
    }
    if (query.observerId) {
      qb.andWhere('f.observerId = :observerId', {
        observerId: query.observerId,
      });
    }
    if (query.findingDateFrom) {
      qb.andWhere('f.findingDateTime >= :findingDateFrom', {
        findingDateFrom: query.findingDateFrom,
      });
    }
    if (query.findingDateTo) {
      qb.andWhere('f.findingDateTime <= :findingDateTo', {
        findingDateTo: query.findingDateTo,
      });
    }
    if (query.search?.trim()) {
      qb.andWhere(
        '(f.recordNumber ILIKE :search OR f.place ILIKE :search OR f.description ILIKE :search OR f.findingType ILIKE :search)',
        { search: `%${query.search.trim()}%` },
      );
    }
    return qb
      .orderBy('f.findingDateTime', 'DESC')
      .addOrderBy('f.recordNumber', 'DESC');
  }

  /**
   * The report scope mirrors the findings register: contractors see only their
   * assigned, non-draft records; client users see their organization.
   */
  private officialFindingQuery(
    access: RequestAccessContext,
  ): SelectQueryBuilder<FindingEntity> {
    const qb = this.findingsRepo
      .createQueryBuilder('f')
      .leftJoinAndSelect('f.project', 'project')
      .leftJoinAndSelect('f.organization', 'organization')
      .leftJoinAndSelect('f.area', 'area')
      .leftJoinAndSelect('f.category', 'category')
      .leftJoinAndSelect('f.subcategory', 'subcategory')
      .leftJoinAndSelect('f.environmentalCategory', 'environmentalCategory')
      .leftJoinAndSelect('f.contractor', 'contractor')
      .leftJoinAndSelect('f.observer', 'observer')
      .leftJoinAndSelect('f.superApprover', 'superApprover')
      .leftJoinAndSelect('f.attachments', 'attachments')
      .leftJoinAndSelect('attachments.file', 'attachmentFile')
      .leftJoinAndSelect('attachments.uploadedBy', 'attachmentUploader');

    if (access.contractorOrganizationId) {
      qb.where('f.contractorId = :contractorOrganizationId', {
        contractorOrganizationId: access.contractorOrganizationId,
      }).andWhere('f.status != :draftStatus', {
        draftStatus: FindingStatus.DRAFT,
      });
    } else {
      qb.where('f.organizationId = :organizationId', {
        organizationId: access.organizationId,
      });
    }
    return qb;
  }
}
