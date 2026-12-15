const NAMED_ENTITIES: Record<string, string> = {
  '&nbsp;': ' ',
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&apos;': "'",
};

/**
 * Converts the editor's HTML to safe, readable text for tabular and PDF output.
 * Report renderers never inject finding HTML into an HTML document.
 */
export function reportPlainText(value: unknown): string {
  if (value === null || value === undefined) return '';
  let text = typeof value === 'string' ? value : (JSON.stringify(value) ?? '');
  text = text.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '');
  text = text.replace(/<br\s*\/?>/gi, '\n');
  text = text.replace(/<\/(p|div|li|tr|h[1-6])>/gi, '\n');
  text = text.replace(/<li\b[^>]*>/gi, '• ');
  text = text.replace(/<[^>]+>/g, '');
  text = text.replace(/&(?:nbsp|amp|lt|gt|quot|apos);|&#39;/gi, (entity) => {
    const normalized = entity.toLowerCase() === '&apos;' ? '&apos;' : entity;
    return NAMED_ENTITIES[normalized] ?? NAMED_ENTITIES[entity] ?? entity;
  });
  text = text.replace(/&#(\d+);/g, (_match, code: string) =>
    String.fromCodePoint(Number(code)),
  );
  text = text.replace(/&#x([0-9a-f]+);/gi, (_match, code: string) =>
    String.fromCodePoint(Number.parseInt(code, 16)),
  );
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/[\t \u00a0]+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Prevents spreadsheet applications from evaluating a finding value as a formula. */
export function spreadsheetSafeText(value: unknown): string {
  const text = reportPlainText(value);
  return /^[\s]*[=+\-@]/.test(text) ? `'${text}` : text;
}

export function reportDisplay(value: unknown, fallback = '—'): string {
  return reportPlainText(value) || fallback;
}

export function reportYesNo(value: boolean | null | undefined): string {
  if (value === true) return 'Yes';
  if (value === false) return 'No';
  return '—';
}

export function formatReportDateTime(
  value: Date | string | null | undefined,
  timeZone: string,
): string {
  if (!value) return '—';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? '';
  return `${get('day')} ${get('month')} ${get('year')} ${get('hour')}:${get('minute')}`;
}

export function formatReportDate(
  value: Date | string | null | undefined,
  timeZone: string,
): string {
  if (!value) return '—';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    timeZone,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function daysBetween(start: Date | string, end: Date | string): number {
  const startTime = new Date(start).getTime();
  const endTime = new Date(end).getTime();
  if (Number.isNaN(startTime) || Number.isNaN(endTime)) return 0;
  return Math.floor(Math.max(0, endTime - startTime) / 86_400_000);
}

export function reportFilePart(value: string): string {
  const normalized = value
    .normalize('NFKD')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[-.]+|[-.]+$/g, '');
  return normalized || 'hse-report';
}

export function reportFilename(
  prefix: string,
  extension: 'pdf' | 'xlsx',
  generatedAt = new Date(),
): string {
  const date = generatedAt.toISOString().slice(0, 10);
  return `${reportFilePart(prefix)}-${date}.${extension}`;
}

export function signatureImage(
  value: string | null | undefined,
): Buffer | null {
  if (!value) return null;
  const match = /^data:image\/(png|jpeg);base64,([a-z0-9+/=\r\n]+)$/i.exec(
    value.trim(),
  );
  if (!match) return null;
  try {
    return Buffer.from(match[2], 'base64');
  } catch {
    return null;
  }
}
