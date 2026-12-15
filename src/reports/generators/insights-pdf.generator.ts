import { Injectable } from '@nestjs/common';
import PDFDocument from 'pdfkit';
import type { FindingsInsightsDataset } from '../report-data.types.js';
import { ReportInsightKind } from '../report-data.types.js';
import { formatReportDateTime, reportDisplay } from '../report-text.js';
import {
  addPdfKeyValue,
  addPdfPageNumbers,
  addPdfParagraph,
  addPdfSectionTitle,
  collectPdf,
  PDF_BLUE,
  PDF_TEXT,
  type PdfDocument,
} from './pdf-report.utils.js';

const TITLES: Record<ReportInsightKind, string> = {
  [ReportInsightKind.MANAGEMENT_SUMMARY]: 'Management Summary',
  [ReportInsightKind.EXECUTIVE_DASHBOARD]: 'Executive Dashboard Report',
  [ReportInsightKind.MONTHLY_HSE]: 'Monthly HSE Report',
};

@Injectable()
export class InsightsPdfGenerator {
  async generate(data: FindingsInsightsDataset): Promise<Buffer> {
    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 40, right: 42, bottom: 52, left: 42 },
      bufferPages: true,
      info: {
        Title: `QAFCO HSE — ${TITLES[data.kind]}`,
        Author: 'QAFCO HSE',
        Subject: 'Scoped HSE operational report',
        CreationDate: new Date(data.generatedAt),
      },
    });
    const result = collectPdf(doc);

    doc
      .fillColor(PDF_BLUE)
      .font('Helvetica-Bold')
      .fontSize(18)
      .text(`QAFCO HSE — ${TITLES[data.kind]}`, { lineBreak: false });
    doc
      .fillColor(PDF_TEXT)
      .font('Helvetica')
      .fontSize(9)
      .text(`Reporting period: ${data.period.label}`);
    doc.text(
      `Generated ${formatReportDateTime(data.generatedAt, data.timeZone)} (${data.timeZone})`,
    );

    addPdfSectionTitle(doc, '1. Key performance indicators');
    addPdfKeyValue(doc, 'New findings', data.kpis.newFindings);
    addPdfKeyValue(doc, 'Closed findings', data.kpis.closed);
    addPdfKeyValue(doc, 'Open findings', data.kpis.open);
    addPdfKeyValue(doc, 'Overdue findings', data.kpis.overdue);
    addPdfKeyValue(doc, 'Pending approval', data.kpis.pendingApproval);
    addPdfKeyValue(doc, 'Awaiting response', data.kpis.awaitingResponse);
    addPdfKeyValue(doc, 'Pending verification', data.kpis.pendingVerification);
    addPdfKeyValue(doc, 'Extended findings', data.kpis.extended);
    addPdfKeyValue(
      doc,
      'Investigation required',
      data.kpis.investigationRequired,
    );
    addPdfKeyValue(doc, 'Closure rate', `${data.kpis.closureRate}%`);
    addPdfKeyValue(doc, 'Average days to close', data.kpis.averageDaysToClose);

    this.breakdown(doc, '2. Findings by status', data.breakdowns.status);
    this.breakdown(
      doc,
      '3. Findings by hazard category',
      data.breakdowns.category,
    );
    this.breakdown(doc, '4. Findings by area', data.breakdowns.area);
    this.breakdown(
      doc,
      '5. Findings by contractor',
      data.breakdowns.contractor,
    );

    addPdfSectionTitle(doc, '6. Monthly trend');
    if (data.trend.length === 0) {
      addPdfParagraph(doc, 'No findings fall within the reporting period.');
    }
    for (const entry of data.trend) {
      addPdfKeyValue(
        doc,
        entry.period,
        `${entry.newFindings} new · ${entry.closed} closed`,
      );
    }

    this.queue(doc, '7. Pending approval', data.queues.pendingApproval, data);
    this.queue(doc, '8. Awaiting response', data.queues.awaitingResponse, data);
    this.queue(
      doc,
      '9. Pending verification',
      data.queues.pendingVerification,
      data,
    );
    this.queue(doc, '10. Overdue findings', data.queues.overdue, data);

    addPdfPageNumbers(
      doc,
      `${TITLES[data.kind]} · Generated ${formatReportDateTime(data.generatedAt, data.timeZone)}`,
    );
    doc.end();
    return result;
  }

  private breakdown(
    doc: PdfDocument,
    title: string,
    entries: FindingsInsightsDataset['breakdowns']['status'],
  ): void {
    addPdfSectionTitle(doc, title);
    if (entries.length === 0) {
      addPdfParagraph(doc, 'No data for this reporting period.');
      return;
    }
    const maximum = Math.max(...entries.map((entry) => entry.count), 1);
    for (const entry of entries.slice(0, 12)) {
      const bars = Math.max(1, Math.round((entry.count / maximum) * 20));
      addPdfKeyValue(
        doc,
        reportDisplay(entry.label),
        `${'#'.repeat(bars)} ${entry.count}`,
      );
    }
  }

  private queue(
    doc: PdfDocument,
    title: string,
    entries: FindingsInsightsDataset['queues']['overdue'],
    data: FindingsInsightsDataset,
  ): void {
    addPdfSectionTitle(doc, title);
    if (entries.length === 0) {
      addPdfParagraph(doc, 'No records in this queue.');
      return;
    }
    for (const entry of entries) {
      addPdfParagraph(
        doc,
        `${entry.recordNumber} · ${entry.status} · ${entry.owner} · Target ${formatReportDateTime(entry.targetDateTime, data.timeZone)} · ${entry.daysOpen} days open`,
      );
    }
  }
}
