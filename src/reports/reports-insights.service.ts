import { BadRequestException, Injectable } from '@nestjs/common';
import type { RequestAccessContext } from '../access/access-context.service.js';
import { AuditService } from '../admin/audit.service.js';
import { ReportsService, type GeneratedReport } from './reports.service.js';
import { REPORT_TIME_ZONE } from './reports.constants.js';
import {
  ReportInsightKind,
  type FindingsInsightsDataset,
  type FindingsReportRow,
  type ReportBreakdownEntry,
  type ReportQueueEntry,
} from './report-data.types.js';
import {
  FindingsInsightsExportDto,
  FindingsInsightsQueryDto,
} from './dto/findings-insights-query.dto.js';
import { InsightsExcelGenerator } from './generators/insights-excel.generator.js';
import { InsightsPdfGenerator } from './generators/insights-pdf.generator.js';
import { reportFilename } from './report-text.js';

const TERMINAL = new Set(['CLOSED', 'REJECTED', 'WITHDRAWN']);

@Injectable()
export class ReportsInsightsService {
  constructor(
    private readonly reports: ReportsService,
    private readonly audit: AuditService,
    private readonly excelGenerator: InsightsExcelGenerator,
    private readonly pdfGenerator: InsightsPdfGenerator,
  ) {}

  async preview(
    kind: ReportInsightKind,
    query: FindingsInsightsQueryDto,
    access: RequestAccessContext,
  ): Promise<FindingsInsightsDataset> {
    return this.buildDataset(kind, query, access);
  }

  async export(
    kind: ReportInsightKind,
    query: FindingsInsightsExportDto,
    access: RequestAccessContext,
    endpoint: string,
  ): Promise<GeneratedReport> {
    const dataset = await this.buildDataset(kind, query, access);
    const generatedAt = new Date(dataset.generatedAt);
    const buffer =
      query.format === 'xlsx'
        ? await this.excelGenerator.generate(dataset)
        : await this.pdfGenerator.generate(dataset);

    await this.audit.record({
      actorUserId: access.userId,
      action: 'INSIGHTS_REPORT_EXPORT',
      resourceType: 'findings-insights',
      endpoint,
      payload: {
        kind,
        format: query.format,
        period: dataset.period,
        filters: dataset.filters,
        newFindings: dataset.kpis.newFindings,
        closed: dataset.kpis.closed,
        organizationId: access.organizationId,
        contractorOrganizationId: access.contractorOrganizationId,
      },
    });

    return {
      buffer,
      filename: reportFilename(kind, query.format, generatedAt),
      contentType:
        query.format === 'xlsx'
          ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
          : 'application/pdf',
    };
  }

  async buildDataset(
    kind: ReportInsightKind,
    query: FindingsInsightsQueryDto,
    access: RequestAccessContext,
  ): Promise<FindingsInsightsDataset> {
    const period = this.period(kind, query);
    const generatedAt = new Date();
    // Date filtering is applied here, independently for creation and closure,
    // rather than dropping records that closed outside their creation month.
    const reportQuery = Object.assign({}, query, {
      findingDateFrom: undefined,
      findingDateTo: undefined,
    });
    const all = await this.reports.buildFindingsDataset(reportQuery, access);
    const newRows = all.rows.filter((row) =>
      this.within(row.createdAt, period.from, period.to),
    );
    const closedRows = all.rows.filter((row) =>
      this.within(row.closedAt, period.from, period.to),
    );
    const openAtEnd = all.rows.filter((row) =>
      this.isOpenAt(row, period.to ?? generatedAt),
    );
    const overdueAtEnd = openAtEnd.filter((row) =>
      this.before(row.targetDateTime, period.to ?? generatedAt),
    );
    const pendingApproval = newRows.filter((row) => row.status === 'SUBMITTED');
    const awaitingResponse = newRows.filter(
      (row) => row.status === 'AWAITING_RESPONSE',
    );
    const pendingVerification = newRows.filter((row) =>
      ['RESPONSE_SUBMITTED', 'UNDER_VERIFICATION'].includes(row.status),
    );
    const open = period.to
      ? openAtEnd
      : newRows.filter((row) => !TERMINAL.has(row.status));
    const overdue = period.to
      ? overdueAtEnd
      : open.filter((row) => this.before(row.targetDateTime, generatedAt));
    const totalActivity = newRows.length + closedRows.length;

    return {
      kind,
      generatedAt: generatedAt.toISOString(),
      timeZone: REPORT_TIME_ZONE,
      period: {
        from: period.from?.toISOString() ?? null,
        to: period.to?.toISOString() ?? null,
        label: period.label,
      },
      filters: {
        ...all.filters,
        findingDateFrom: period.from?.toISOString() ?? query.findingDateFrom,
        findingDateTo: period.to?.toISOString() ?? query.findingDateTo,
      },
      kpis: {
        newFindings: newRows.length,
        closed: closedRows.length,
        open: open.length,
        overdue: overdue.length,
        pendingApproval: pendingApproval.length,
        awaitingResponse: awaitingResponse.length,
        pendingVerification: pendingVerification.length,
        extended: newRows.filter((row) => row.status === 'EXTENDED').length,
        investigationRequired: newRows.filter(
          (row) => row.investigationRequired,
        ).length,
        closureRate: totalActivity
          ? Number(((closedRows.length / totalActivity) * 100).toFixed(1))
          : 0,
        averageDaysToClose: closedRows.length
          ? Number(
              (
                closedRows.reduce((total, row) => total + row.daysOpen, 0) /
                closedRows.length
              ).toFixed(1),
            )
          : 0,
      },
      breakdowns: {
        status: this.breakdown(newRows, (row) => row.status),
        category: this.breakdown(newRows, (row) => row.category),
        area: this.breakdown(newRows, (row) => row.area),
        contractor: this.breakdown(newRows, (row) => row.contractor),
      },
      trend: this.trend(newRows, closedRows),
      queues: {
        pendingApproval: this.queue(pendingApproval, 'observer'),
        awaitingResponse: this.queue(awaitingResponse, 'contractor'),
        pendingVerification: this.queue(pendingVerification, 'observer'),
        overdue: this.queue(overdue, 'contractor'),
      },
      register: {
        ...all,
        total: newRows.length,
        rows: newRows,
      },
    };
  }

  private period(
    kind: ReportInsightKind,
    query: FindingsInsightsQueryDto,
  ): { from: Date | null; to: Date | null; label: string } {
    if (kind === ReportInsightKind.MONTHLY_HSE) {
      if (!query.month) {
        throw new BadRequestException(
          'The Monthly HSE Report requires a YYYY-MM month.',
        );
      }
      const [year, month] = query.month.split('-').map(Number);
      const from = new Date(`${query.month}-01T00:00:00+03:00`);
      const nextMonth = new Date(Date.UTC(year, month, 1, -3, 0, 0, 0));
      const to = new Date(nextMonth.getTime() - 1);
      return {
        from,
        to,
        label: new Intl.DateTimeFormat('en-GB', {
          timeZone: REPORT_TIME_ZONE,
          month: 'long',
          year: 'numeric',
        }).format(from),
      };
    }
    const from = query.findingDateFrom ? new Date(query.findingDateFrom) : null;
    const to = query.findingDateTo ? new Date(query.findingDateTo) : null;
    if (from && to && from > to) {
      throw new BadRequestException(
        'The reporting period From value must be before the To value.',
      );
    }
    return {
      from,
      to,
      label:
        from || to
          ? `${from?.toISOString().slice(0, 10) ?? 'Beginning'} — ${to?.toISOString().slice(0, 10) ?? 'Now'}`
          : 'All available records',
    };
  }

  private within(
    value: string | null,
    from: Date | null,
    to: Date | null,
  ): boolean {
    if (!value) return false;
    const time = new Date(value).getTime();
    if (Number.isNaN(time)) return false;
    if (from && time < from.getTime()) return false;
    if (to && time > to.getTime()) return false;
    return true;
  }

  private before(value: string | null, boundary: Date): boolean {
    if (!value) return false;
    const time = new Date(value).getTime();
    return !Number.isNaN(time) && time < boundary.getTime();
  }

  private isOpenAt(row: FindingsReportRow, boundary: Date): boolean {
    if (row.status === 'CLOSED') {
      return row.closedAt
        ? new Date(row.closedAt).getTime() > boundary.getTime()
        : false;
    }
    return !['REJECTED', 'WITHDRAWN'].includes(row.status);
  }

  private breakdown(
    rows: FindingsReportRow[],
    label: (row: FindingsReportRow) => string,
  ): ReportBreakdownEntry[] {
    const counts = new Map<string, number>();
    for (const row of rows) {
      const key = label(row) || '—';
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return [...counts.entries()]
      .map(([entryLabel, count]) => ({ label: entryLabel, count }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  }

  private queue(
    rows: FindingsReportRow[],
    owner: 'observer' | 'contractor',
  ): ReportQueueEntry[] {
    return [...rows]
      .sort((a, b) => {
        const aTime = a.targetDateTime
          ? new Date(a.targetDateTime).getTime()
          : Number.MAX_SAFE_INTEGER;
        const bTime = b.targetDateTime
          ? new Date(b.targetDateTime).getTime()
          : Number.MAX_SAFE_INTEGER;
        return aTime - bTime || a.recordNumber.localeCompare(b.recordNumber);
      })
      .slice(0, 10)
      .map((row) => ({
        id: row.id,
        recordNumber: row.recordNumber,
        status: row.status,
        targetDateTime: row.targetDateTime,
        daysOpen: row.daysOpen,
        owner: row[owner],
      }));
  }

  private trend(
    newRows: FindingsReportRow[],
    closedRows: FindingsReportRow[],
  ): FindingsInsightsDataset['trend'] {
    const periods = new Map<
      string,
      { period: string; newFindings: number; closed: number }
    >();
    const add = (row: FindingsReportRow, key: 'newFindings' | 'closed') => {
      const value = key === 'newFindings' ? row.createdAt : row.closedAt;
      if (!value) return;
      const period = this.monthKey(value);
      const current = periods.get(period) ?? {
        period,
        newFindings: 0,
        closed: 0,
      };
      current[key]++;
      periods.set(period, current);
    };
    newRows.forEach((row) => add(row, 'newFindings'));
    closedRows.forEach((row) => add(row, 'closed'));
    return [...periods.values()].sort((a, b) =>
      a.period.localeCompare(b.period),
    );
  }

  private monthKey(value: string): string {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: REPORT_TIME_ZONE,
      year: 'numeric',
      month: '2-digit',
    }).format(new Date(value));
  }
}
