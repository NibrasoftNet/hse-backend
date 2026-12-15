import PDFDocument from 'pdfkit';
import {
  formatReportDateTime,
  reportDisplay,
  signatureImage,
} from '../report-text.js';
import type { ReportSignature } from '../report-data.types.js';

export const PDF_BLUE = '#1F4E78';
export const PDF_GREY = '#F2F2F2';
export const PDF_TEXT = '#202124';

export type PdfDocument = InstanceType<typeof PDFDocument>;

export function collectPdf(doc: PdfDocument): Promise<Buffer> {
  return new Promise<Buffer>((resolve, reject) => {
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });
}

export function ensurePdfSpace(doc: PdfDocument, height: number): void {
  const bottom = doc.page.height - doc.page.margins.bottom - 12;
  if (doc.y + height > bottom) {
    doc.addPage();
  }
}

export function addPdfSectionTitle(doc: PdfDocument, title: string): void {
  ensurePdfSpace(doc, 42);
  doc.moveDown(0.45);
  doc.fillColor(PDF_BLUE).font('Helvetica-Bold').fontSize(12).text(title, {
    lineBreak: false,
  });
  const y = doc.y + 3;
  doc
    .strokeColor(PDF_BLUE)
    .lineWidth(0.8)
    .moveTo(doc.page.margins.left, y)
    .lineTo(doc.page.width - doc.page.margins.right, y)
    .stroke();
  doc.y = y + 8;
  doc.fillColor(PDF_TEXT).font('Helvetica').fontSize(9);
}

export function addPdfKeyValue(
  doc: PdfDocument,
  label: string,
  value: unknown,
): void {
  const labelWidth = 165;
  const width = doc.page.width - doc.page.margins.left - doc.page.margins.right;
  const text = reportDisplay(value);
  const valueHeight = doc.heightOfString(text, { width: width - labelWidth });
  const height = Math.max(14, valueHeight + 4);
  ensurePdfSpace(doc, height);
  const y = doc.y;
  doc
    .fillColor('#4A4A4A')
    .font('Helvetica-Bold')
    .fontSize(8.5)
    .text(label, doc.page.margins.left, y, {
      width: labelWidth - 8,
      lineBreak: false,
    });
  doc
    .fillColor(PDF_TEXT)
    .font('Helvetica')
    .fontSize(9)
    .text(text, doc.page.margins.left + labelWidth, y, {
      width: width - labelWidth,
    });
  doc.y = y + height;
}

export function addPdfParagraph(
  doc: PdfDocument,
  text: unknown,
  options?: { indent?: number; italic?: boolean },
): void {
  const width =
    doc.page.width -
    doc.page.margins.left -
    doc.page.margins.right -
    (options?.indent ?? 0);
  const content = reportDisplay(text);
  const height = doc.heightOfString(content, { width }) + 7;
  ensurePdfSpace(doc, Math.min(height, 90));
  doc
    .fillColor(PDF_TEXT)
    .font(options?.italic ? 'Helvetica-Oblique' : 'Helvetica')
    .fontSize(9)
    .text(content, doc.page.margins.left + (options?.indent ?? 0), doc.y, {
      width,
    });
  doc.moveDown(0.25);
}

export function addPdfSignature(
  doc: PdfDocument,
  label: string,
  signature: ReportSignature | null,
  timeZone: string,
): void {
  ensurePdfSpace(doc, 95);
  doc.fillColor(PDF_TEXT).font('Helvetica-Bold').fontSize(9).text(label);
  if (!signature) {
    doc.font('Helvetica').fontSize(9).text('Not signed');
    return;
  }
  doc
    .font('Helvetica')
    .fontSize(8.5)
    .text(
      `${signature.signedBy} · ${formatReportDateTime(signature.signedAt, timeZone)}`,
    );
  const image = signatureImage(signature.value);
  if (image) {
    try {
      doc.image(image, { fit: [180, 55] });
      return;
    } catch {
      // An invalid stored image falls back to its text representation below.
    }
  }
  const y = doc.y + 3;
  doc.rect(doc.page.margins.left, y, 190, 42).strokeColor('#999999').stroke();
  doc
    .fillColor(PDF_TEXT)
    .font('Helvetica-Oblique')
    .fontSize(11)
    .text(signature.value, doc.page.margins.left + 6, y + 14, {
      width: 178,
      lineBreak: false,
    });
  doc.y = y + 48;
}

export function addPdfPageNumbers(
  doc: PdfDocument,
  generatedLabel: string,
): void {
  const range = doc.bufferedPageRange();
  for (let index = range.start; index < range.start + range.count; index++) {
    doc.switchToPage(index);
    doc
      .fillColor('#666666')
      .font('Helvetica')
      .fontSize(8)
      .text(
        `${generatedLabel}  |  Page ${index + 1} of ${range.count}`,
        doc.page.margins.left,
        doc.page.height - 34,
        {
          width:
            doc.page.width - doc.page.margins.left - doc.page.margins.right,
          align: 'center',
          lineBreak: false,
        },
      );
  }
}

export function truncatePdfText(value: unknown, maximum: number): string {
  const text = reportDisplay(value);
  return text.length > maximum ? `${text.slice(0, maximum - 1)}…` : text;
}
