import { Injectable } from '@nestjs/common';
import ExcelJS from 'exceljs';
import { FindingsReportColumn } from '../reports.constants.js';
import type { FindingsReportDataset } from '../report-data.types.js';
import { formatReportDateTime, spreadsheetSafeText } from '../report-text.js';

const COLUMN_WIDTHS: Record<FindingsReportColumn, number> = {
  [FindingsReportColumn.RECORD_NUMBER]: 19,
  [FindingsReportColumn.FINDING_DATE_TIME]: 23,
  [FindingsReportColumn.FINDING_TYPE]: 24,
  [FindingsReportColumn.CATEGORY]: 28,
  [FindingsReportColumn.PLACE]: 38,
  [FindingsReportColumn.CONTRACTOR]: 28,
  [FindingsReportColumn.TARGET_DATE_TIME]: 23,
  [FindingsReportColumn.STATUS]: 24,
  [FindingsReportColumn.DAYS_OPEN]: 12,
  [FindingsReportColumn.OBSERVER]: 26,
  [FindingsReportColumn.APPROVER]: 26,
};

@Injectable()
export class FindingsExcelGenerator {
  async generate(dataset: FindingsReportDataset): Promise<Buffer> {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'QAFCO HSE';
    workbook.created = new Date(dataset.generatedAt);
    workbook.modified = new Date(dataset.generatedAt);

    const sheet = workbook.addWorksheet('Findings Register', {
      views: [{ state: 'frozen', ySplit: 1 }],
    });
    sheet.columns = dataset.columns.map((column) => ({
      header: column.label,
      key: column.key,
      width: COLUMN_WIDTHS[column.key],
    }));
    sheet.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: 1, column: dataset.columns.length },
    };

    const header = sheet.getRow(1);
    header.height = 24;
    header.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    header.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF1F4E78' },
    };
    header.alignment = { vertical: 'middle', wrapText: true };

    for (const row of dataset.rows) {
      const values: Record<string, string | number> = {};
      for (const column of dataset.columns) {
        values[column.key] = this.cellValue(
          column.key,
          row[column.key],
          dataset.timeZone,
        );
      }
      const excelRow = sheet.addRow(values);
      excelRow.alignment = { vertical: 'top', wrapText: true };
    }

    const details = workbook.addWorksheet('Report Details');
    details.columns = [{ width: 28 }, { width: 110 }];
    const metadata: Array<[string, string]> = [
      ['Report', 'Scoped Findings Register'],
      [
        'Generated at',
        formatReportDateTime(dataset.generatedAt, dataset.timeZone),
      ],
      ['Time zone', dataset.timeZone],
      ['Records', String(dataset.total)],
      ['Filters', JSON.stringify(dataset.filters)],
    ];
    for (const [label, value] of metadata) {
      const row = details.addRow([label, spreadsheetSafeText(value)]);
      row.getCell(1).font = { bold: true };
      row.getCell(2).alignment = { wrapText: true };
    }

    return Buffer.from(await workbook.xlsx.writeBuffer());
  }

  private cellValue(
    column: FindingsReportColumn,
    value: string | number | null,
    timeZone: string,
  ): string | number {
    if (column === FindingsReportColumn.DAYS_OPEN) {
      return typeof value === 'number' ? value : 0;
    }
    if (
      column === FindingsReportColumn.FINDING_DATE_TIME ||
      column === FindingsReportColumn.TARGET_DATE_TIME
    ) {
      return typeof value === 'string' && value
        ? formatReportDateTime(value, timeZone)
        : '—';
    }
    return spreadsheetSafeText(value ?? '—');
  }
}
