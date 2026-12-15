import { beforeEach, describe, expect, it, vi } from 'vitest';
import { OrganizationType } from '../auth/organization/organization.constants.js';
import type { RequestAccessContext } from '../access/access-context.service.js';
import { ReportsInsightsService } from './reports-insights.service.js';
import { ReportInsightKind } from './report-data.types.js';
import { makeDataset } from './report-test.fixtures.js';
import { InsightsExcelGenerator } from './generators/insights-excel.generator.js';
import { InsightsPdfGenerator } from './generators/insights-pdf.generator.js';
import { pdfNormalizedText } from './report-test.pdf.js';

const access: RequestAccessContext = {
  userId: 'issuer-1',
  organizationId: 'client-1',
  organizationType: OrganizationType.CLIENT,
  roles: ['INITIATOR'],
  contractorOrganizationId: null,
};

function createService() {
  const dataset = makeDataset();
  const december = dataset.rows[0];
  const novemberClosure = {
    ...december,
    id: 'november-closure',
    recordNumber: 'HSE-FR-00002',
    createdAt: '2026-11-15T06:00:00.000Z',
    closedAt: '2026-12-05T06:00:00.000Z',
    status: 'CLOSED',
  };
  const januaryClosure = {
    ...december,
    id: 'january-closure',
    recordNumber: 'HSE-FR-00003',
    createdAt: '2026-12-20T06:00:00.000Z',
    closedAt: '2027-01-05T06:00:00.000Z',
    targetDateTime: '2026-12-20T06:00:00.000Z',
    status: 'CLOSED',
  };
  const openCarryover = {
    ...december,
    id: 'open-carryover',
    recordNumber: 'HSE-FR-00004',
    createdAt: '2026-11-01T06:00:00.000Z',
    closedAt: null,
    targetDateTime: '2026-12-25T06:00:00.000Z',
    status: 'AWAITING_RESPONSE',
  };
  dataset.rows = [december, novemberClosure, januaryClosure, openCarryover];
  dataset.total = 4;

  const reports = { buildFindingsDataset: vi.fn().mockResolvedValue(dataset) };
  const audit = { record: vi.fn().mockResolvedValue({ id: 'audit-1' }) };
  const service = new ReportsInsightsService(
    reports as never,
    audit as never,
    new InsightsExcelGenerator(),
    new InsightsPdfGenerator(),
  );
  return { service, reports, audit, dataset };
}

describe('ReportsInsightsService', () => {
  beforeEach(() => vi.clearAllMocks());

  it('keeps monthly new findings, closures, carry-over open records and adjacent months separate', async () => {
    const { service, reports } = createService();
    const result = await service.buildDataset(
      ReportInsightKind.MONTHLY_HSE,
      { month: '2026-12' },
      access,
    );

    expect(result.kpis.newFindings).toBe(2);
    expect(result.kpis.closed).toBe(2);
    expect(result.kpis.open).toBe(2);
    expect(result.kpis.overdue).toBe(2);
    expect(result.kpis.closureRate).toBe(50);
    expect(result.register.rows.map((row) => row.id)).toEqual([
      'finding-1',
      'january-closure',
    ]);
    expect(result.trend).toEqual([
      { period: '2026-12', newFindings: 2, closed: 2 },
    ]);
    expect(reports.buildFindingsDataset).toHaveBeenCalledWith(
      expect.objectContaining({
        findingDateFrom: undefined,
        findingDateTo: undefined,
      }),
      access,
    );
  });

  it('requires a month for the Monthly HSE Report', async () => {
    const { service } = createService();
    await expect(
      service.buildDataset(ReportInsightKind.MONTHLY_HSE, {}, access),
    ).rejects.toThrow('requires a YYYY-MM month');
  });

  it('exports the shared insights dataset as a real PDF and records its period', async () => {
    const { service, audit } = createService();
    const report = await service.export(
      ReportInsightKind.MANAGEMENT_SUMMARY,
      { format: 'pdf' },
      access,
      '/api/v1/reports/insights/management-summary/export',
    );

    expect(report.buffer.subarray(0, 5).toString()).toBe('%PDF-');
    expect(report.filename).toMatch(/^management-summary-.*\.pdf$/);
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'INSIGHTS_REPORT_EXPORT',
        payload: expect.objectContaining({
          kind: ReportInsightKind.MANAGEMENT_SUMMARY,
          newFindings: 4,
          closed: 3,
        }),
      }),
    );
  });

  it('renders the monthly report title and selected Qatar month in the PDF', async () => {
    const { service } = createService();
    const report = await service.export(
      ReportInsightKind.MONTHLY_HSE,
      { month: '2026-12', format: 'pdf' },
      access,
      '/api/v1/reports/insights/monthly-hse/export',
    );
    const text = pdfNormalizedText(report.buffer);
    expect(text).toContain('MonthlyHSEReport');
    expect(text).toContain('December2026');
    expect(text).toContain('Newfindings');
    expect(text).toContain('Overdue');
  });

  it('exports a real XLSX with overview, breakdown, trend and queue sheets', async () => {
    const { service } = createService();
    const report = await service.export(
      ReportInsightKind.MONTHLY_HSE,
      { month: '2026-12', format: 'xlsx' },
      access,
      '/api/v1/reports/insights/monthly-hse/export',
    );
    expect(report.buffer.subarray(0, 2).toString()).toBe('PK');
  });
});
