import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { FindingEntity } from '../findings/entities/finding.entity.js';
import { FindingStatus } from '../findings/findings.enum.js';
import { AnalyticsQueryDto } from './dto/analytics-query.dto.js';
import type { RequestAccessContext } from '../access/access-context.service.js';

@Injectable()
export class AnalyticsService {
  constructor(
    @InjectRepository(FindingEntity)
    private readonly findingsRepo: Repository<FindingEntity>,
  ) {}

  async getKpis(query: AnalyticsQueryDto, access: RequestAccessContext) {
    const qb = this.findingsRepo
      .createQueryBuilder('f')
      .where('f.organizationId = :orgId', { orgId: access.organizationId });

    if (access.contractorOrganizationId) {
      qb.andWhere('f.contractorId = :contractorId', { contractorId: access.contractorOrganizationId });
    } else if (query.contractorId) {
      qb.andWhere('f.contractorId = :contractorId', { contractorId: query.contractorId });
    }

    if (query.projectId) {
      qb.andWhere('f.projectId = :projectId', { projectId: query.projectId });
    }

    const allFindings = await qb.getMany();
    const now = new Date();

    let open = 0;
    let overdue = 0;
    let closed = 0;
    let pendingApproval = 0;
    let awaitingResponse = 0;
    let pendingVerification = 0;
    let extended = 0;
    let investigationRequired = 0;

    for (const f of allFindings) {
      const isClosed = f.status === FindingStatus.CLOSED;
      const isRejected = f.status === FindingStatus.REJECTED;
      const isWithdrawn = f.status === FindingStatus.WITHDRAWN;

      if (isClosed) {
        closed++;
      } else if (!isRejected && !isWithdrawn) {
        open++;
        if (new Date(f.targetDateTime) < now) {
          overdue++;
        }
      }

      if (f.status === FindingStatus.SUBMITTED) pendingApproval++;
      if (f.status === FindingStatus.AWAITING_RESPONSE) awaitingResponse++;
      if (f.status === FindingStatus.RESPONSE_SUBMITTED) pendingVerification++;
      if (f.status === FindingStatus.EXTENDED) extended++;
      if (f.investigationRequired) investigationRequired++;
    }

    return {
      total: allFindings.length,
      open,
      overdue,
      closed,
      pendingApproval,
      awaitingResponse,
      pendingVerification,
      extended,
      investigationRequired,
    };
  }

  async getCharts(query: AnalyticsQueryDto, access: RequestAccessContext) {
    const qb = this.findingsRepo
      .createQueryBuilder('f')
      .leftJoin('f.area', 'area')
      .leftJoin('f.category', 'category')
      .select('f.status', 'status')
      .addSelect('f.findingType', 'findingType')
      .addSelect('area.name', 'areaName')
      .addSelect('category.name', 'categoryName')
      .addSelect('COUNT(f.id)', 'count')
      .where('f.organizationId = :orgId', { orgId: access.organizationId })
      .groupBy('f.status')
      .addGroupBy('f.findingType')
      .addGroupBy('area.name')
      .addGroupBy('category.name');

    if (access.contractorOrganizationId) {
      qb.andWhere('f.contractorId = :contractorId', { contractorId: access.contractorOrganizationId });
    } else if (query.contractorId) {
      qb.andWhere('f.contractorId = :contractorId', { contractorId: query.contractorId });
    }

    if (query.projectId) {
      qb.andWhere('f.projectId = :projectId', { projectId: query.projectId });
    }

    const rawResults = await qb.getRawMany();
    return {
      breakdown: rawResults,
    };
  }
}
