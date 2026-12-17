import { describe, expect, it, vi } from 'vitest';
import type { Repository } from 'typeorm';
import { AnalyticsService } from './analytics.service.js';
import { FindingEntity } from '../findings/entities/finding.entity.js';
import { FindingStatus } from '../findings/findings.enum.js';
import type { RequestAccessContext } from '../access/access-context.service.js';
import { OrganizationType } from '../auth/organization/organization.constants.js';

const clientAccess: RequestAccessContext = {
  userId: 'user-1',
  organizationId: 'client-1',
  organizationType: OrganizationType.CLIENT,
  roles: ['INITIATOR'],
  contractorOrganizationId: null,
};

const contractorAccess: RequestAccessContext = {
  ...clientAccess,
  organizationId: 'contractor-1',
  organizationType: OrganizationType.CONTRACTOR,
  roles: ['CONTRACTOR'],
  contractorOrganizationId: 'contractor-1',
};

function finding(status: FindingStatus, target = '2999-01-01T00:00:00.000Z') {
  return {
    status,
    targetDateTime: new Date(target),
    investigationRequired: false,
  } as FindingEntity;
}

function createService(rows: FindingEntity[] = []) {
  const andWhere = vi.fn().mockReturnThis();
  const qb = {
    where: vi.fn().mockReturnThis(),
    andWhere,
    leftJoin: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    addSelect: vi.fn().mockReturnThis(),
    groupBy: vi.fn().mockReturnThis(),
    addGroupBy: vi.fn().mockReturnThis(),
    getMany: vi.fn().mockResolvedValue(rows),
    getRawMany: vi.fn().mockResolvedValue([]),
  };
  const repository = {
    createQueryBuilder: vi.fn(() => qb),
  } as unknown as Repository<FindingEntity>;
  return {
    service: new AnalyticsService(repository),
    andWhere,
  };
}

describe('AnalyticsService', () => {
  it('counts role-relevant workflow states without treating drafts as open', async () => {
    const overdueDraft = finding(FindingStatus.DRAFT, '2020-01-01T00:00:00Z');
    const { service } = createService([
      overdueDraft,
      finding(FindingStatus.SUBMITTED),
      finding(FindingStatus.RETURNED),
      finding(FindingStatus.AWAITING_RESPONSE, '2020-01-01T00:00:00Z'),
      finding(FindingStatus.VERIFIED_RETURNED),
      finding(FindingStatus.RESPONSE_SUBMITTED),
      finding(FindingStatus.UNDER_VERIFICATION),
      finding(FindingStatus.CLOSED),
      finding(FindingStatus.REJECTED),
      finding(FindingStatus.WITHDRAWN),
    ]);

    const result = await service.getKpis({}, clientAccess);

    expect(result).toMatchObject({
      total: 10,
      open: 6,
      overdue: 1,
      closed: 1,
      drafts: 1,
      pendingApproval: 1,
      returnedToInitiator: 1,
      awaitingResponse: 1,
      returnedToContractor: 1,
      pendingVerification: 2,
    });
  });

  it('forces contractor scope and excludes drafts from KPI and chart queries', async () => {
    const { service, andWhere } = createService();
    await service.getKpis(
      { contractorId: 'another-contractor' },
      contractorAccess,
    );
    await service.getCharts({}, contractorAccess);

    expect(andWhere).toHaveBeenCalledWith('f.contractorId = :contractorId', {
      contractorId: 'contractor-1',
    });
    expect(andWhere).toHaveBeenCalledWith('f.status != :draftStatus', {
      draftStatus: FindingStatus.DRAFT,
    });
    expect(andWhere).not.toHaveBeenCalledWith(
      'f.contractorId = :contractorId',
      { contractorId: 'another-contractor' },
    );
  });

  it('applies project and client-selected contractor filters to both queries', async () => {
    const { service, andWhere } = createService();
    const query = { projectId: 'project-1', contractorId: 'contractor-2' };
    await service.getKpis(query, clientAccess);
    await service.getCharts(query, clientAccess);

    expect(andWhere).toHaveBeenCalledWith('f.projectId = :projectId', {
      projectId: 'project-1',
    });
    expect(andWhere).toHaveBeenCalledWith('f.contractorId = :contractorId', {
      contractorId: 'contractor-2',
    });
    expect(andWhere).not.toHaveBeenCalledWith(
      'f.status != :draftStatus',
      expect.anything(),
    );
  });
});
