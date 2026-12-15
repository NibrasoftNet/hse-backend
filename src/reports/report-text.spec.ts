import { describe, expect, it } from 'vitest';
import {
  daysBetween,
  formatReportDateTime,
  reportFilename,
  reportPlainText,
  signatureImage,
  spreadsheetSafeText,
} from './report-text.js';

describe('report text safety and formatting', () => {
  it('turns editor HTML into readable plain text without script content', () => {
    expect(
      reportPlainText(
        '<p>Observed <strong>leak</strong><br>near pump</p><script>alert(1)</script><ul><li>Isolated</li></ul>',
      ),
    ).toBe('Observed leak\nnear pump\n• Isolated');
  });

  it('neutralizes spreadsheet formulas in every text cell', () => {
    expect(spreadsheetSafeText('=HYPERLINK("https://evil.example")')).toBe(
      '\'=HYPERLINK("https://evil.example")',
    );
    expect(spreadsheetSafeText('+1+1')).toBe("'+1+1");
    expect(spreadsheetSafeText('Normal observation')).toBe(
      'Normal observation',
    );
  });

  it('formats timestamps in Qatar site time', () => {
    expect(formatReportDateTime('2026-12-15T00:30:00.000Z', 'Asia/Qatar')).toBe(
      '15 Dec 2026 03:30',
    );
  });

  it('uses closed-at for days open and never returns negative values', () => {
    expect(
      daysBetween('2026-12-01T00:00:00.000Z', '2026-12-15T00:00:00.000Z'),
    ).toBe(14);
    expect(
      daysBetween('2026-12-15T00:00:00.000Z', '2026-12-01T00:00:00.000Z'),
    ).toBe(0);
  });

  it('creates safe deterministic filenames', () => {
    expect(
      reportFilename(
        'HSE-FR-00001 official / record',
        'pdf',
        new Date('2026-12-15T00:00:00.000Z'),
      ),
    ).toBe('HSE-FR-00001-official-record-2026-12-15.pdf');
  });

  it('accepts only supported base64 signature images', () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47]).toString('base64');
    expect(signatureImage(`data:image/png;base64,${png}`)).toEqual(
      Buffer.from([0x89, 0x50, 0x4e, 0x47]),
    );
    expect(signatureImage('data:text/html;base64,PHNjcmlwdD4=')).toBeNull();
    expect(signatureImage('A. Approver')).toBeNull();
  });
});
