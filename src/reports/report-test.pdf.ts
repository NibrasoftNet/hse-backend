import { inflateSync } from 'node:zlib';

/**
 * Extracts the uncompressed PDF drawing streams used by the content tests.
 * This is deliberately a test helper, not a production PDF parser.
 */
export function pdfDrawingText(buffer: Buffer): string {
  const source = buffer.toString('latin1');
  const streams = source.matchAll(/stream\r?\n([\s\S]*?)endstream/g);
  const text: string[] = [];
  for (const match of streams) {
    try {
      const stream = inflateSync(Buffer.from(match[1], 'latin1')).toString(
        'latin1',
      );
      // PDFKit writes standard-font text as hexadecimal glyph strings. Decode
      // those strings so the tests can assert the visible report content.
      text.push(
        stream.replace(/\[([\s\S]*?)\]\s*TJ/g, (_match, array: string) => {
          const hexValues: string[] = [];
          const withoutKerning = array
            .replace(/<([0-9a-f]+)>/gi, (_match, hex: string) => {
              hexValues.push(hex);
              return '@@HEX@@';
            })
            .replace(/-?\d+(?:\.\d+)?/g, '');
          let index = 0;
          return withoutKerning.replace(/@@HEX@@/g, () =>
            Buffer.from(hexValues[index++], 'hex').toString('latin1'),
          );
        }),
      );
    } catch {
      // Image and font streams are not text and can be ignored here.
    }
  }
  return text.join('\n');
}

/** Removes layout whitespace and kerning gaps for robust content assertions. */
export function pdfNormalizedText(buffer: Buffer): string {
  return pdfDrawingText(buffer).replace(/\s+/g, '');
}
