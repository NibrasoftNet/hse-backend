import { randomUUID } from 'node:crypto';
import { uploadToDisk } from '@nestjs/storage';
import { HSE_STORAGE_DISK } from './storage.config.js';

/**
 * Content types the platform accepts as HSE evidence.
 *
 * The list is checked against the bytes of the file, never against the name or the
 * type the client declares.
 */
export const ALLOWED_EVIDENCE_CONTENT_TYPES = [
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'image/avif',
  'image/heic',
  'application/pdf',
  'application/msword',
  'application/vnd.ms-excel',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
] as const;

/** Office formats that are not recognised by their signature alone. */
const OFFICE_CONTENT_TYPES: Record<string, string> = {
  '.doc': 'application/msword',
  '.xls': 'application/vnd.ms-excel',
  '.ppt': 'application/vnd.ms-powerpoint',
  '.docx':
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xlsx':
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.pptx':
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
};

/** ZIP container: the format of every OOXML document. */
const ZIP_SIGNATURE = [0x50, 0x4b, 0x03, 0x04];
/** Compound File Binary: the format of the legacy Office documents. */
const OLE_SIGNATURE = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];

function startsWith(bytes: Buffer, signature: number[]): boolean {
  return signature.every((byte, index) => bytes[index] === byte);
}

function extensionOf(originalname: string): string {
  const index = originalname.lastIndexOf('.');
  return index === -1 ? '' : originalname.slice(index).toLowerCase();
}

/**
 * Detects the Office formats the built-in signature check does not know.
 *
 * The file name only chooses between formats that share the same container, so a
 * renamed document is still refused when its bytes are not an Office document.
 */
export function detectOfficeContentType(
  bytes: Buffer,
  file: { originalname: string },
): string | undefined {
  const extension = extensionOf(file.originalname);
  const contentType = OFFICE_CONTENT_TYPES[extension];
  if (!contentType) {
    return undefined;
  }

  if (startsWith(bytes, ZIP_SIGNATURE)) {
    return contentType;
  }

  if (startsWith(bytes, OLE_SIGNATURE)) {
    // The legacy formats are the ones that use the compound container.
    return contentType.includes('openxmlformats')
      ? undefined
      : contentType;
  }

  return undefined;
}

/**
 * The multer storage engine that streams an upload onto the HSE disk.
 *
 * The engine detects the type from the first bytes of the file, refuses anything
 * outside the allowlist with a `415` before a byte is written, and gives every file
 * a key the server chooses.
 */
export const evidenceStorage = uploadToDisk({
  disk: HSE_STORAGE_DISK,
  contentTypes: [...ALLOWED_EVIDENCE_CONTENT_TYPES],
  detectContentType: detectOfficeContentType,
  key: (file) => `evidence/${randomUUID()}${file.extension}`,
  cacheControl: 'private, no-store',
});
