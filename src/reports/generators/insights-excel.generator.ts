import { Injectable } from '@nestjs/common';
import ExcelJS from 'exceljs';
import type { FindingsInsightsDataset } from '../report-data.types.js';
import { ReportInsightKind } from '../report-data.types.js';
import { formatReportDateTime, spreadsheetSafeText } from '../report-text.js';

const TITLES: Record<ReportInsightKind, string> = {
  [ReportInsightKind.MANAGEMENT_SUMMARY]: 'Management Summary',
  [ReportInsightKind.EXECUTIVE_DASHBOARD]: 'Executive Dashboard Report',
  [ReportInsightKind.MONTHLY_HSE]: 'Monthly HSE Report',
};

@Injectable()
export class InsightsExcelGenerator {
  async generate(data: FindingsInsightsDataset): Promise<Buffer> {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'QAFCO HSE';
    workbook.created = new Date(data.generatedAt);

    const overview = workbook.addWorksheet('Overview');
    overview.columns = [{ width: 34 }, { width: 42 }];
    overview.addRow([TITLES[data.kind]]);
    overview.getRow(1).font = {
      bold: true,
      size: 16,
      color: { argb: 'FF1F4E78' },
    };
    overview.addRow(['Reporting period', data.period.label]);
    overview.addRow([
      'Generated at',
      formatReportDateTime(data.generatedAt, data.timeZone),
    ]);
    overview.addRow([]);
    const kpis: Array<[string, string | number]> = [
      ['New findings', data.kpis.newFindings],
      ['Closed findings', data.kpis.closed],
      ['Open findings', data.kpis.open],
      ['Overdue findings', data.kpis.overdue],
      ['Pending approval', data.kpis.pendingApproval],
      ['Awaiting response', data.kpis.awaitingResponse],
      ['Pending verification', data.kpis.pendingVerification],
      ['Extended findings', data.kpis.extended],
      ['Investigation required', data.kpis.investigationRequired],
      ['Closure rate', `${data.kpis.closureRate}%`],
      ['Average days to close', data.kpis.averageDaysToClose],
    ];
    for (const [label, value] of kpis) {
      const row = overview.addRow([label, value]);
      row.getCell(1).font = { bold: true };
    }

    const breakdown = workbook.addWorksheet('Breakdowns');
    breakdown.columns = [
      { header: 'Dimension', width: 20 },
      { header: 'Value', width: 38 },
      { header: 'Count', width: 12 },
    ];
    this.header(breakdown.getRow(1));
    for (const [dimension, entries] of Object.entries(data.breakdowns)) {
      for (const entry of entries) {
        breakdown.addRow([
          dimension,
          spreadsheetSafeText(entry.label),
          entry.count,
        ]);
      }
    }

    const trend = workbook.addWorksheet('Trend');
    trend.columns = [
      { header: 'Period', width: 20 },
      { header: 'New findings', width: 18 },
      { header: 'Closed findings', width: 18 },
    ];
    this.header(trend.getRow(1));
    for (const entry of data.trend) {
      trend.addRow([entry.period, entry.newFindings, entry.closed]);
    }

    const queues = workbook.addWorksheet('Queues');
    queues.columns = [
      { header: 'Queue', width: 24 },
      { header: 'Record No.', width: 20 },
      { header: 'Status', width: 24 },
      { header: 'Owner', width: 28 },
      { header: 'Target date', width: 24 },
      { header: 'Days open', width: 12 },
    ];
    this.header(queues.getRow(1));
    for (const [queue, entries] of Object.entries(data.queues)) {
      for (const entry of entries) {
        queues.addRow([
          queue,
          spreadsheetSafeText(entry.recordNumber),
          entry.status,
          spreadsheetSafeText(entry.owner),
          formatReportDateTime(entry.targetDateTime, data.timeZone),
          entry.daysOpen,
        ]);
      }
    }

    const register = workbook.addWorksheet('Register');
    register.columns = data.register.columns.map((column) => ({
      header: column.label,
      key: column.key,
      width: 24,
    }));
    this.header(register.getRow(1));
    for (const row of data.register.rows) {
      const values: Record<string, string | number> = {};
      for (const column of data.register.columns) {
        const value = row[column.key];
        values[column.key] =
          column.key === 'findingDateTime' || column.key === 'targetDateTime'
            ? formatReportDateTime(value as string | null, data.timeZone)
            : spreadsheetSafeText(value ?? '—');
      }
      register.addRow(values);
    }

    return Buffer.from(await workbook.xlsx.writeBuffer());
  }

  private header(row: ExcelJS.Row): void {
    row.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    row.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF1F4E78' },
    };
  }
}
