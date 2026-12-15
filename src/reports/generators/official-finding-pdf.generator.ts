import { Injectable } from '@nestjs/common';
import PDFDocument from 'pdfkit';
import type { OfficialFindingReportData } from '../report-data.types.js';
import {
  formatReportDate,
  formatReportDateTime,
  reportDisplay,
  reportYesNo,
} from '../report-text.js';
import {
  addPdfKeyValue,
  addPdfPageNumbers,
  addPdfParagraph,
  addPdfSectionTitle,
  addPdfSignature,
  collectPdf,
  ensurePdfSpace,
  type PdfDocument,
  PDF_BLUE,
  PDF_TEXT,
} from './pdf-report.utils.js';

@Injectable()
export class OfficialFindingPdfGenerator {
  async generate(data: OfficialFindingReportData): Promise<Buffer> {
    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 40, right: 42, bottom: 52, left: 42 },
      bufferPages: true,
      info: {
        Title: `${data.record.recordNumber} — Official HSE Finding Record`,
        Author: 'QAFCO HSE',
        Subject: 'Official HSE Finding Record',
        CreationDate: new Date(data.generatedAt),
      },
    });
    const result = collectPdf(doc);

    this.header(doc, data);
    this.generalInformation(doc, data);
    this.observation(doc, data);
    this.approval(doc, data);
    this.responses(doc, data);
    this.extensions(doc, data);
    this.closure(doc, data);
    this.evidence(doc, data);
    this.workflow(doc, data);

    addPdfPageNumbers(
      doc,
      `${data.record.recordNumber} · Generated ${formatReportDateTime(data.generatedAt, data.timeZone)}`,
    );
    doc.end();
    return result;
  }

  private header(doc: PdfDocument, data: OfficialFindingReportData): void {
    const width =
      doc.page.width - doc.page.margins.left - doc.page.margins.right;
    const top = doc.y;
    doc.rect(doc.page.margins.left, top, width, 74).fill(PDF_BLUE);
    doc
      .fillColor('#FFFFFF')
      .font('Helvetica-Bold')
      .fontSize(17)
      .text('QAFCO HSE FINDING RECORD', doc.page.margins.left + 16, top + 13, {
        lineBreak: false,
      });
    doc
      .font('Helvetica')
      .fontSize(10)
      .text(
        `${data.record.recordNumber}  ·  Revision ${data.record.revisionNumber}  ·  ${data.record.status}`,
        doc.page.margins.left + 16,
        top + 39,
        { lineBreak: false },
      );
    doc
      .fontSize(8)
      .text(
        `${data.record.projectName}  ·  ${data.record.organizationName}`,
        doc.page.margins.left + 16,
        top + 56,
        { lineBreak: false },
      );
    doc.y = top + 88;

    if (data.documentControl) {
      const control = data.documentControl;
      doc
        .fillColor(PDF_TEXT)
        .font('Helvetica-Bold')
        .fontSize(8.5)
        .text('Document control', { lineBreak: false });
      doc
        .font('Helvetica')
        .fontSize(8.5)
        .text(
          `${control.code} · Rev ${control.revisionNumber} · ${formatReportDate(control.revisionDate, data.timeZone)} · Prepared by ${control.preparedBy} · Verified by ${control.verifiedBy} · Approved by ${control.approvedBy}`,
          { width },
        );
      doc.moveDown(0.35);
    }
  }

  private generalInformation(
    doc: PdfDocument,
    data: OfficialFindingReportData,
  ): void {
    const record = data.record;
    addPdfSectionTitle(doc, '1. General information');
    addPdfKeyValue(doc, 'Record No.', record.recordNumber);
    addPdfKeyValue(doc, 'Classification', record.classification);
    addPdfKeyValue(doc, 'Assignment Mode', record.assignmentMode);
    addPdfKeyValue(doc, 'Status', record.status);
    addPdfKeyValue(
      doc,
      'Date and Time of Finding',
      formatReportDateTime(record.findingDateTime, data.timeZone),
    );
    addPdfKeyValue(doc, 'Recorded By', record.recordedBy);
    addPdfKeyValue(doc, 'Super-Approver', record.superApprover);
    addPdfKeyValue(doc, 'Area of Finding', record.area);
    addPdfKeyValue(doc, 'Place of Finding', record.place);
    addPdfKeyValue(doc, 'Contractor', record.contractor);
    addPdfKeyValue(
      doc,
      'Supervisor Available?',
      reportYesNo(record.supervisorAvailable),
    );
    addPdfKeyValue(
      doc,
      'Safety Officer Available?',
      reportYesNo(record.safetyOfficerAvailable),
    );
    addPdfKeyValue(
      doc,
      'Investigation Required',
      reportYesNo(record.investigationRequired),
    );
    addPdfKeyValue(
      doc,
      'Target Date',
      formatReportDateTime(record.targetDateTime, data.timeZone),
    );
    addPdfKeyValue(doc, 'Project Phase', record.projectPhase);
    addPdfKeyValue(doc, 'Finding Type', record.findingType);
  }

  private observation(doc: PdfDocument, data: OfficialFindingReportData): void {
    const record = data.record;
    addPdfSectionTitle(doc, '2. Observation and classification');
    addPdfKeyValue(doc, 'Hazard Category', record.category);
    if (record.subcategory !== '—') {
      addPdfKeyValue(doc, 'Sub-category', record.subcategory);
    }
    if (record.environmentalCategory) {
      addPdfKeyValue(
        doc,
        'Environmental Finding Category',
        record.environmentalCategory,
      );
    }
    addPdfKeyValue(doc, 'Potential Consequences', record.potentialConsequence);
    if (record.consequenceExplanation) {
      addPdfParagraph(doc, 'Potential consequences — explanation', {
        italic: true,
      });
      addPdfParagraph(doc, record.consequenceExplanation, { indent: 12 });
    }
    addPdfParagraph(doc, 'Description of Activity', { italic: true });
    addPdfParagraph(doc, record.activity, { indent: 12 });
    addPdfParagraph(doc, 'Description of Finding', { italic: true });
    addPdfParagraph(doc, record.description, { indent: 12 });
    if (record.immediateRectification) {
      addPdfParagraph(doc, 'Action Taken / Rectification', { italic: true });
      addPdfParagraph(doc, record.immediateRectification, { indent: 12 });
    }
  }

  private approval(doc: PdfDocument, data: OfficialFindingReportData): void {
    if (!data.approval) return;
    addPdfSectionTitle(doc, '3. Approver decision');
    addPdfSignature(doc, 'Approver signature', data.approval, data.timeZone);
  }

  private responses(doc: PdfDocument, data: OfficialFindingReportData): void {
    if (data.responses.length === 0) return;
    addPdfSectionTitle(doc, '4. Corrective and preventive actions');
    for (const response of data.responses) {
      ensurePdfSpace(doc, 90);
      doc
        .fillColor(PDF_TEXT)
        .font('Helvetica-Bold')
        .fontSize(10)
        .text(`Response revision ${response.revisionNumber}`);
      doc
        .font('Helvetica')
        .fontSize(8.5)
        .text(
          `${response.submittedBy} · ${formatReportDateTime(response.submittedAt, data.timeZone)}`,
        );
      addPdfParagraph(doc, 'Description of Corrective Action(s) Taken', {
        italic: true,
      });
      addPdfParagraph(doc, response.correctiveAction, { indent: 12 });
      addPdfParagraph(doc, 'Description of Preventive Action(s) Planned', {
        italic: true,
      });
      addPdfParagraph(doc, response.preventiveAction, { indent: 12 });
      addPdfKeyValue(
        doc,
        'Date and Time for Completion',
        formatReportDateTime(response.completionTime, data.timeZone),
      );
      addPdfSignature(
        doc,
        'Supervisor signature',
        response.supervisorSignature,
        data.timeZone,
      );
      if (response.investigationReportName) {
        addPdfKeyValue(
          doc,
          'Investigation Report',
          response.investigationReportName,
        );
      }
      if (response.evidenceNames.length > 0) {
        addPdfKeyValue(
          doc,
          'Supporting Evidence',
          response.evidenceNames.join(', '),
        );
      }
    }
  }

  private extensions(doc: PdfDocument, data: OfficialFindingReportData): void {
    if (data.targetHistory.length === 0) return;
    addPdfSectionTitle(doc, '5. Extension request history');
    for (const extension of data.targetHistory) {
      ensurePdfSpace(doc, 100);
      doc
        .fillColor(PDF_TEXT)
        .font('Helvetica-Bold')
        .fontSize(9.5)
        .text(`Request ${extension.requestNumber} — ${extension.status}`);
      addPdfKeyValue(
        doc,
        'Requested by / at',
        `${extension.requestedBy} · ${formatReportDateTime(extension.requestedAt, data.timeZone)}`,
      );
      addPdfKeyValue(
        doc,
        'Previous / proposed target',
        `${formatReportDateTime(extension.oldTargetDateTime, data.timeZone)} → ${formatReportDateTime(extension.newTargetDateTime, data.timeZone)}`,
      );
      addPdfKeyValue(doc, 'Justification', extension.reason);
      if (extension.decidedAt) {
        addPdfKeyValue(
          doc,
          'Decision by / at',
          `${extension.decidedBy} · ${formatReportDateTime(extension.decidedAt, data.timeZone)}`,
        );
        addPdfKeyValue(doc, 'Decision comment', extension.decisionComment);
      }
    }
  }

  private closure(doc: PdfDocument, data: OfficialFindingReportData): void {
    if (!data.closure) return;
    const closure = data.closure;
    addPdfSectionTitle(doc, '6. Closing of finding — company / initiator');
    addPdfKeyValue(doc, 'Closed By (Name)', closure.closedBy);
    addPdfKeyValue(
      doc,
      'Preventive Action(s) Completed On',
      formatReportDateTime(closure.preventiveCompletionTime, data.timeZone),
    );
    addPdfKeyValue(
      doc,
      'Closed Date/Time',
      formatReportDateTime(closure.closedAt, data.timeZone),
    );
    addPdfKeyValue(doc, 'Closure Comments', closure.comment);
    addPdfSignature(doc, 'Closure Signature', closure.signature, data.timeZone);
  }

  private evidence(doc: PdfDocument, data: OfficialFindingReportData): void {
    if (data.initialEvidenceNames.length === 0) return;
    addPdfSectionTitle(doc, '7. Initial attachments and evidence');
    for (const name of data.initialEvidenceNames) {
      addPdfParagraph(doc, `• ${name}`);
    }
  }

  private workflow(doc: PdfDocument, data: OfficialFindingReportData): void {
    if (data.workflow.length === 0) return;
    addPdfSectionTitle(doc, '8. Lifecycle and audit history');
    for (const event of data.workflow) {
      ensurePdfSpace(doc, 48);
      doc
        .fillColor(PDF_TEXT)
        .font('Helvetica-Bold')
        .fontSize(8.5)
        .text(
          `${event.action} · ${formatReportDateTime(event.createdAt, data.timeZone)} · ${event.actor}`,
        );
      const transition = [event.fromStatus, event.toStatus]
        .filter(Boolean)
        .join(' → ');
      if (transition) {
        doc.font('Helvetica').fontSize(8).text(transition);
      }
      if (event.comment) {
        addPdfParagraph(doc, reportDisplay(event.comment), { indent: 12 });
      }
    }
  }
}
