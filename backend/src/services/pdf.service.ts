import { extractText } from 'unpdf';

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'text/plain',
  'text/markdown',
]);

export function validateUploadedFile(file: Express.Multer.File): void {
  const lower = file.originalname.toLowerCase();
  const validExt =
    lower.endsWith('.pdf') || lower.endsWith('.txt') || lower.endsWith('.md');

  if (!validExt && !ALLOWED_MIME_TYPES.has(file.mimetype)) {
    throw new Error('Formato no permitido. Sube únicamente archivos PDF, TXT o MD.');
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    throw new Error('El archivo supera el tamaño máximo permitido de 5 MB.');
  }
}

export async function extractDocumentText(
  file: Express.Multer.File
): Promise<string> {
  const lower = file.originalname.toLowerCase();
  if (lower.endsWith('.txt') || lower.endsWith('.md') || file.mimetype.startsWith('text/')) {
    return file.buffer.toString('utf-8').trim();
  }

  const extracted = await extractText(new Uint8Array(file.buffer), {
    mergePages: true,
  });
  const text = Array.isArray(extracted.text)
    ? extracted.text.join('\n')
    : String(extracted.text ?? '');
  return text.trim();
}

export function splitIntoChunks(
  text: string,
  chunkSize = 600,
  overlap = 100
): string[] {
  const clean = text.replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  if (!clean) return [];

  const chunks: string[] = [];
  let start = 0;

  while (start < clean.length) {
    let end = Math.min(start + chunkSize, clean.length);
    if (end < clean.length) {
      const breakPoint = Math.max(
        clean.lastIndexOf('\n', end),
        clean.lastIndexOf('. ', end)
      );
      if (breakPoint > start + chunkSize * 0.5) {
        end = breakPoint + 1;
      }
    }

    const slice = clean.slice(start, end).trim();
    if (slice) chunks.push(slice);
    if (end >= clean.length) break;
    start = Math.max(end - overlap, start + 1);
  }

  return chunks;
}
