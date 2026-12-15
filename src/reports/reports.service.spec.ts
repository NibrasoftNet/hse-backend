import { beforeEach, describe, expect, it, vi } from 'vitest';
import { OrganizationType } from '../auth/organization/organization.constants.js';
import type { RequestAccessContext } from '../access/access-context.service.js';
import { ReportsService } from './reports.service.js';
import { FindingsExcelGenerator } from './generators/findings-excel.generator.js';
import { FindingsPdfGenerator } from './generators/findings-pdf.generator.js';
import { OfficialFindingPdfGenerator } from './generators/official-finding-pdf.generator.js';
import {
  makeFinding,
  makeLifecycle,
  makeTargetHistory,
  testDocumentControl,
} from './report-test.fixtures.js';

const clientAccess: RequestAccessContext = {
  userId: 'issuer-1',
  organizationId: 'client-1',
  organizationType: OrganizationType.CLIENT,
  roles: ['INITIATOR'],
  contractorOrganizationId: null,
};

const contractorAccess: RequestAccessContext = {
  userId: 'contractor-user-1',
  organizationId: 'contractor-1',
  organizationType: OrganizationType.CONTRACTOR,
  roles: ['CONTRACTOR'],
  contractorOrganizationId: 'contractor-1',
};

function createService() {
  const queryBuilder = {
    leftJoinAndSelect: vi.fn().mockReturnThis(),
    where: vi.fn().mockReturnThis(),
    andWhere: vi.fn().mockReturnThis(),
    orderBy: vi.fn().mockReturnThis(),
    addOrderBy: vi.fn().mockReturnThis(),
    getMany: vi.fn().mockResolvedValue([makeFinding()]),
    getOne: vi.fn().mockResolvedValue(makeFinding()),
  };
  const findingsRepo = {
    createQueryBuilder: vi.fn(() => queryBuilder),
  };
  const lifecycleRepo = {
    find: vi.fn().mockResolvedValue(makeLifecycle()),
  };
  const targetHistoryRepo = {
    find: vi.fn().mockResolvedValue(makeTargetHistory()),
  };
  const documentControlRepo = {
    find: vi.fn().mockResolvedValue([testDocumentControl]),
  };
  const audit = { record: vi.fn().mockResolvedValue({ id: 'audit-1' }) };
  const service = new ReportsService(
    findingsRepo as never,
    lifecycleRepo as never,
    targetHistoryRepo as never,
    documentControlRepo as never,
    audit as never,
    new FindingsExcelGenerator(),
    new FindingsPdfGenerator(),
    new OfficialFindingPdfGenerator(),
  );
  return { service, queryBuilder, audit, lifecycleRepo };
}

describe('ReportsService', () => {
  beforeEach(() => vi.clearAllMocks());

  it('scopes client exports to the active organization and preserves selected columns', async () => {
    const { service, queryBuilder } = createService();
    const dataset = await service.buildFindingsDataset(
      { search: 'pump', columns: ['recordNumber', 'status'] },
      clientAccess,
    );

    expect(queryBuilder.where).toHaveBeenCalledWith(
      'f.organizationId = :organizationId',
      {
        organizationId: 'client-1',
      },
    );
    expect(queryBuilder.andWhere).toHaveBeenCalledWith(
      expect.stringContaining('ILIKE'),
      { search: '%pump%' },
    );
    expect(dataset.total).toBe(1);
    expect(dataset.columns.map((column) => column.key)).toEqual([
      'recordNumber',
      'status',
    ]);
    expect(dataset.rows[0].description).toBe('Oil observed below pump P-101.');
  });

  it('forces contractor scope and never includes contractor drafts or another contractor filter', async () => {
    const { service, queryBuilder } = createService();
    const dataset = await service.buildFindingsDataset(
      { contractorId: ['another-contractor'] },
      contractorAccess,
    );

    expect(queryBuilder.where).toHaveBeenCalledWith(
      'f.contractorId = :contractorOrganizationId',
      {
        contractorOrganizationId: 'contractor-1',
      },
    );
    expect(queryBuilder.andWhere).toHaveBeenCalledWith(
      'f.status != :draftStatus',
      {
        draftStatus: 'DRAFT',
      },
    );
    expect(queryBuilder.andWhere).not.toHaveBeenCalledWith(
      'f.contractorId IN (:...contractorIds)',
      expect.anything(),
    );
    expect(dataset.filters.contractorId).toEqual(['contractor-1']);
  });

  it('rejects a reversed report date range', async () => {
    const { service } = createService();
    await expect(
      service.buildFindingsDataset(
        {
          findingDateFrom: '2026-12-15T00:00:00.000Z',
          findingDateTo: '2026-12-01T00:00:00.000Z',
        },
        clientAccess,
      ),
    ).rejects.toThrow('must be before');
  });

  it('writes a real XLSX and records the scoped export audit event', async () => {
    const { service, audit } = createService();
    const report = await service.exportFindings(
      { format: 'xlsx' },
      clientAccess,
      '/api/v1/reports/findings/export',
    );

    expect(report.buffer.subarray(0, 2).toString()).toBe('PK');
    expect(report.filename).toMatch(
      /^findings-register-\d{4}-\d{2}-\d{2}\.xlsx$/,
    );
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        actorUserId: 'issuer-1',
        action: 'FINDINGS_REGISTER_EXPORT',
        resourceType: 'findings-register',
        payload: expect.objectContaining({ rowCount: 1, format: 'xlsx' }),
      }),
    );
  });

  it('writes the official record only after loading it through the scoped query', async () => {
    const { service, queryBuilder, audit } = createService();
    const report = await service.exportOfficialFindingRecord(
      'finding-1',
      clientAccess,
      '/api/v1/reports/findings/finding-1/official-record.pdf',
    );

    expect(queryBuilder.andWhere).toHaveBeenCalledWith('f.id = :id', {
      id: 'finding-1',
    });
    expect(report.buffer.subarray(0, 5).toString()).toBe('%PDF-');
    expect(report.filename).toMatch(/^HSE-FR-00001-official-record-/);
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'OFFICIAL_FINDING_RECORD_EXPORT',
        resourceType: 'finding',
        resourceId: 'finding-1',
      }),
    );
  });
});
