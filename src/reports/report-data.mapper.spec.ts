import { describe, expect, it } from 'vitest';
import { FindingStatus } from '../findings/findings.enum.js';
import { REPORT_TIME_ZONE } from './reports.constants.js';
import {
  toFindingsReportRow,
  toOfficialFindingReportData,
} from './report-data.mapper.js';
import {
  makeFinding,
  makeLifecycle,
  makeTargetHistory,
  testDocumentControl,
} from './report-test.fixtures.js';

describe('official finding report view-model', () => {
  it('includes applicable signatures, environmental fields and investigation evidence for a signed closed record', () => {
    const finding = makeFinding();
    const data = toOfficialFindingReportData({
      finding,
      lifecycle: makeLifecycle(),
      targetHistory: makeTargetHistory(),
      documentControl: testDocumentControl,
      generatedAt: new Date('2026-12-15T00:00:00.000Z'),
      timeZone: REPORT_TIME_ZONE,
    });

    expect(data.record.recordNumber).toBe('HSE-FR-00001');
    expect(data.record.environmentalCategory).toBe('Soil Contamination');
    expect(data.approval?.value).toBe('A. Approver');
    expect(data.responses).toHaveLength(1);
    expect(data.responses[0].supervisorSignature?.value).toBe('S. Supervisor');
    expect(data.responses[0].investigationReportName).toBe('investigation.pdf');
    expect(data.responses[0].evidenceNames).toEqual(['repair.jpg']);
    expect(data.closure?.signature?.value).toBe('V. Verifier');
    expect(data.targetHistory).toHaveLength(1);
    expect(data.workflow).toHaveLength(3);
    expect(data.documentControl?.code).toBe('QAFCO-HSE-FR-01');
  });

  it('omits inapplicable signatures, environmental fields and closure data for an unsigned open record', () => {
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

    expect(data.approval).toBeNull();
    expect(data.responses).toEqual([]);
    expect(data.closure).toBeNull();
    expect(data.record.environmentalCategory).toBe('');
    expect(data.initialEvidenceNames).toEqual([]);
    expect(data.documentControl).toBeNull();
    expect(data).not.toHaveProperty('riskScore');
    expect(data).not.toHaveProperty('latitude');
  });

  it('calculates days open from closed-at and removes HTML from register text', () => {
    const row = toFindingsReportRow(
      makeFinding(),
      makeLifecycle()[0],
      new Date('2026-12-15T00:00:00.000Z'),
    );
    expect(row.daysOpen).toBe(9);
    expect(row.description).toBe('Oil observed below pump P-101.');
    expect(row.approver).toBe('Adam Approver');
  });
});
