import { describe, expect, it } from 'vitest';
import ExcelJS from 'exceljs';
import { FindingsExcelGenerator } from './generators/findings-excel.generator.js';
import { FindingsPdfGenerator } from './generators/findings-pdf.generator.js';
import { OfficialFindingPdfGenerator } from './generators/official-finding-pdf.generator.js';
import { toOfficialFindingReportData } from './report-data.mapper.js';
import { REPORT_TIME_ZONE } from './reports.constants.js';
import { pdfNormalizedText } from './report-test.pdf.js';
import { FindingStatus } from '../findings/findings.enum.js';
import {
  makeDataset,
  makeFinding,
  makeLifecycle,
  makeTargetHistory,
  testDocumentControl,
} from './report-test.fixtures.js';

describe('report generators', () => {
  it('writes a real XLSX workbook with the scoped rows and formula-safe text', async () => {
    const dataset = makeDataset();
    dataset.rows[0].recordNumber = '=1+1';
    const buffer = await new FindingsExcelGenerator().generate(dataset);
    expect(buffer.subarray(0, 2).toString()).toBe('PK');

    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer);
    const sheet = workbook.getWorksheet('Findings Register');
    expect(sheet?.rowCount).toBe(2);
    expect(sheet?.getRow(2).getCell(1).text).toBe("'=1+1");
    expect(workbook.getWorksheet('Report Details')).toBeDefined();
  });

  it('writes a real PDF register with a table', async () => {
    const buffer = await new FindingsPdfGenerator().generate(makeDataset());
    expect(buffer.subarray(0, 5).toString()).toBe('%PDF-');
    expect(buffer.length).toBeGreaterThan(1000);
  });

  it('writes an official record with buffered page numbering across pages', async () => {
    const finding = makeFinding();
    const lifecycle = makeLifecycle();
    const data = toOfficialFindingReportData({
      finding,
      lifecycle,
      targetHistory: makeTargetHistory(),
      documentControl: testDocumentControl,
      generatedAt: new Date('2026-12-15T00:00:00.000Z'),
      timeZone: REPORT_TIME_ZONE,
    });
    data.responses = Array.from({ length: 16 }, (_value, index) => ({
      ...data.responses[0],
      revisionNumber: index + 1,
      correctiveAction: `<p>Corrective action revision ${index + 1} with enough detail to wrap over the official page.</p>`,
    }));

    const buffer = await new OfficialFindingPdfGenerator().generate(data);
    expect(buffer.subarray(0, 5).toString()).toBe('%PDF-');
    const pageObjects =
      buffer.toString('latin1').match(/\/Type \/Page\b/g) ?? [];
    expect(pageObjects.length).toBeGreaterThan(1);
    const text = pdfNormalizedText(buffer);
    expect(text).toContain('QAFCOHSEFINDINGRECORD');
    expect(text).toContain('Page1of');
  });

  it('contains applicable official sections and signatures in a signed closed record', async () => {
    const data = toOfficialFindingReportData({
      finding: makeFinding(),
      lifecycle: makeLifecycle(),
      targetHistory: makeTargetHistory(),
      documentControl: testDocumentControl,
      generatedAt: new Date('2026-12-15T00:00:00.000Z'),
      timeZone: REPORT_TIME_ZONE,
    });
    const buffer = await new OfficialFindingPdfGenerator().generate(data);
    const text = pdfNormalizedText(buffer);

    expect(text).toContain('HSE-FR-00001');
    expect(text).toContain('Documentcontrol');
    expect(text).toContain('Approversignature');
    expect(text).toContain('Supervisorsignature');
    expect(text).toContain('ClosureSignature');
    expect(text).toContain('EnvironmentalFindingCategory');
    expect(text).toContain('InvestigationReport');
    expect(text).toContain('Extensionrequesthistory');
  });

  it('omits inapplicable sections from an unsigned open record', async () => {
    const finding = makeFinding({
      status: FindingStatus.SUBMITTED,
      closedAt: null,
      investigationRequired: false,
      environmentalCategoryId: null,
      environmentalCategory: null,
      attachments: [],
    });
    const data = toOfficialFindingReportData({
      finding,
      lifecycle: [],
      targetHistory: [],
      documentControl: null,
      generatedAt: new Date('2026-12-15T00:00:00.000Z'),
      timeZone: REPORT_TIME_ZONE,
    });
    const buffer = await new OfficialFindingPdfGenerator().generate(data);
    const text = pdfNormalizedText(buffer);

    expect(text).toContain('HSE-FR-00001');
    expect(text).not.toContain('Approversignature');
    expect(text).not.toContain('Supervisorsignature');
    expect(text).not.toContain('ClosureSignature');
    expect(text).not.toContain('EnvironmentalFindingCategory');
    expect(text).not.toContain('InvestigationReport');
    expect(text).not.toContain('Riskassessment');
    expect(text).not.toContain('GPS');
  });
});
