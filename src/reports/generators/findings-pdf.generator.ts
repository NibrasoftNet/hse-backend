import { Injectable } from '@nestjs/common';
import PDFDocument from 'pdfkit';
import { FindingsReportColumn } from '../reports.constants.js';
import type { FindingsReportDataset } from '../report-data.types.js';
import { formatReportDateTime, reportDisplay } from '../report-text.js';
import {
  addPdfPageNumbers,
  collectPdf,
  type PdfDocument,
  PDF_BLUE,
  PDF_TEXT,
  truncatePdfText,
} from './pdf-report.utils.js';

const COLUMN_WIDTHS: Record<FindingsReportColumn, number> = {
  [FindingsReportColumn.RECORD_NUMBER]: 70,
  [FindingsReportColumn.FINDING_DATE_TIME]: 75,
  [FindingsReportColumn.FINDING_TYPE]: 65,
  [FindingsReportColumn.CATEGORY]: 80,
  [FindingsReportColumn.PLACE]: 95,
  [FindingsReportColumn.CONTRACTOR]: 75,
  [FindingsReportColumn.TARGET_DATE_TIME]: 75,
  [FindingsReportColumn.STATUS]: 65,
  [FindingsReportColumn.DAYS_OPEN]: 38,
  [FindingsReportColumn.OBSERVER]: 65,
  [FindingsReportColumn.APPROVER]: 65,
};

@Injectable()
export class FindingsPdfGenerator {
  async generate(dataset: FindingsReportDataset): Promise<Buffer> {
    const doc = new PDFDocument({
      size: 'A4',
      layout: 'landscape',
      margins: { top: 36, right: 36, bottom: 48, left: 36 },
      bufferPages: true,
      info: {
        Title: 'QAFCO HSE Findings Register',
        Author: 'QAFCO HSE',
        Subject: 'Scoped findings register export',
        CreationDate: new Date(dataset.generatedAt),
      },
    });
    const result = collectPdf(doc);

    doc
      .fillColor(PDF_BLUE)
      .font('Helvetica-Bold')
      .fontSize(17)
      .text('QAFCO HSE — Findings Register', { lineBreak: false });
    doc
      .fillColor(PDF_TEXT)
      .font('Helvetica')
      .fontSize(9)
      .text(
        `Generated ${formatReportDateTime(dataset.generatedAt, dataset.timeZone)} (${dataset.timeZone}) · ${dataset.total} record(s)`,
      );
    const filters = Object.entries(dataset.filters)
      .filter(([, value]) => value !== undefined && value !== '')
      .map(
        ([key, value]) =>
          `${key}: ${Array.isArray(value) ? value.join(', ') : value}`,
      )
      .join(' | ');
    if (filters) {
      doc.fontSize(7.5).text(`Filters — ${filters}`, { width: 760 });
    }
    doc.moveDown(0.5);
    this.tableHeader(doc, dataset);

    dataset.rows.forEach((row, index) => {
      this.tableRow(doc, dataset, row, index);
    });
    if (dataset.rows.length === 0) {
      doc.fontSize(9).text('No findings match the selected filters.');
    }

    addPdfPageNumbers(
      doc,
      `Generated ${formatReportDateTime(dataset.generatedAt, dataset.timeZone)}`,
    );
    doc.end();
    return result;
  }

  private tableHeader(doc: PdfDocument, dataset: FindingsReportDataset): void {
    const startX = doc.page.margins.left;
    const y = doc.y;
    const width = this.totalWidth(dataset);
    doc.rect(startX, y, width, 20).fill(PDF_BLUE);
    let x = startX;
    for (const column of dataset.columns) {
      const columnWidth = COLUMN_WIDTHS[column.key];
      doc
        .fillColor('#FFFFFF')
        .font('Helvetica-Bold')
        .fontSize(7)
        .text(column.label, x + 3, y + 5, {
          width: columnWidth - 6,
          lineBreak: false,
        });
      x += columnWidth;
    }
    doc.y = y + 22;
  }

  private tableRow(
    doc: PdfDocument,
    dataset: FindingsReportDataset,
    row: FindingsReportDataset['rows'][number],
    index: number,
  ): void {
    const heights = dataset.columns.map((column) => {
      const value = this.cellText(
        column.key,
        row[column.key],
        dataset.timeZone,
      );
      return doc.heightOfString(value, {
        width: COLUMN_WIDTHS[column.key] - 6,
      });
    });
    const rowHeight = Math.max(17, Math.max(...heights) + 7);
    if (doc.y + rowHeight > doc.page.height - doc.page.margins.bottom - 12) {
      doc.addPage();
      this.tableHeader(doc, dataset);
    }
    const startX = doc.page.margins.left;
    const y = doc.y;
    if (index % 2 === 1) {
      doc.rect(startX, y, this.totalWidth(dataset), rowHeight).fill('#F4F6F8');
    }
    let x = startX;
    dataset.columns.forEach((column) => {
      const columnWidth = COLUMN_WIDTHS[column.key];
      const value = this.cellText(
        column.key,
        row[column.key],
        dataset.timeZone,
      );
      doc
        .fillColor(PDF_TEXT)
        .font('Helvetica')
        .fontSize(6.5)
        .text(value, x + 3, y + 4, {
          width: columnWidth - 6,
          height: rowHeight - 5,
        });
      x += columnWidth;
    });
    doc.y = y + rowHeight;
  }

  private cellText(
    column: FindingsReportColumn,
    value: string | number | null,
    timeZone: string,
  ): string {
    if (
      column === FindingsReportColumn.FINDING_DATE_TIME ||
      column === FindingsReportColumn.TARGET_DATE_TIME
    ) {
      return typeof value === 'string' && value
        ? formatReportDateTime(value, timeZone)
        : '—';
    }
    return truncatePdfText(reportDisplay(value), 90);
  }

  private totalWidth(dataset: FindingsReportDataset): number {
    return dataset.columns.reduce(
      (total, column) => total + COLUMN_WIDTHS[column.key],
      0,
    );
  }
}
