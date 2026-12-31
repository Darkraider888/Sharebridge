import { AppError } from './errors';
import { MAX_UPLOAD_BYTES } from '@/lib/constants';

/**
 * Checks what a file really is by its first bytes, never by its name, and removes
 * hidden data (GPS position, phone model, comments) before it is stored.
 */
export function cleanImage(input: Buffer): { mime: 'image/jpeg' | 'image/png'; data: Buffer } {
  if (input.length > MAX_UPLOAD_BYTES) throw new AppError('file_large', 413);
  if (input.length > 4 && input[0] === 0xff && input[1] === 0xd8 && input[2] === 0xff) return { mime: 'image/jpeg', data: cleanJpeg(input) };
  if (input.length > 8 && input.subarray(0, 8).equals(PNG)) return { mime: 'image/png', data: cleanPng(input) };
  throw new AppError('file_type', 415);
}

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function cleanJpeg(b: Buffer): Buffer {
  const parts: Buffer[] = [b.subarray(0, 2)];
  let i = 2;
  while (i + 4 <= b.length) {
    if (b[i] !== 0xff) throw new AppError('file_unreadable', 415);
    const marker = b[i + 1];
    if (marker === 0xff) { i++; continue; }
    if (marker === 0xda) {
      // The picture itself starts here. Anything after the end marker (such as an embedded original) is dropped.
      const end = b.lastIndexOf(Buffer.from([0xff, 0xd9]));
      if (end < i) throw new AppError('file_unreadable', 415);
      parts.push(b.subarray(i, end + 2));
      return Buffer.concat(parts);
    }
    const size = b.readUInt16BE(i + 2);
    if (size < 2 || i + 2 + size > b.length) throw new AppError('file_unreadable', 415);
    const isMetadata = (marker >= 0xe1 && marker <= 0xef && marker !== 0xe2 && marker !== 0xee) || marker === 0xfe;
    if (!isMetadata) parts.push(b.subarray(i, i + 2 + size));
    i += 2 + size;
  }
  throw new AppError('file_unreadable', 415);
}

const KEEP = new Set(['IHDR', 'PLTE', 'IDAT', 'IEND', 'tRNS', 'gAMA', 'cHRM', 'sRGB', 'iCCP', 'sBIT', 'bKGD', 'pHYs']);

function cleanPng(b: Buffer): Buffer {
  const parts: Buffer[] = [PNG];
  let i = 8;
  while (i + 12 <= b.length) {
    const size = b.readUInt32BE(i);
    const type = b.toString('latin1', i + 4, i + 8);
    if (i + 12 + size > b.length) break;
    if (KEEP.has(type)) parts.push(b.subarray(i, i + 12 + size));
    i += 12 + size;
    if (type === 'IEND') return Buffer.concat(parts);
  }
  throw new AppError('file_unreadable', 415);
}
