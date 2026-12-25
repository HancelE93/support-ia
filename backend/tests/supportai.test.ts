import assert from 'node:assert/strict';
import test from 'node:test';
import type { NextFunction, Request, Response } from 'express';
import { requireAdmin, requireAuth, signToken } from '../src/middleware/auth.js';
import { generateGroundedAnswer } from '../src/services/ollama.service.js';
import { splitIntoChunks, validateUploadedFile } from '../src/services/pdf.service.js';
import { searchRelevantChunks } from '../src/services/vector.service.js';
import { DocumentChunkRecord } from '../src/types/models.js';

function createMockRes() {
  const res = {
    statusCode: 200,
    body: null as unknown,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(payload: unknown) {
      this.body = payload;
      return this;
    },
  };
  return res as unknown as Response & { statusCode: number; body: unknown };
}

test('validateUploadedFile accepts valid PDFs under 5 MB and rejects invalid files', () => {
  const validPdf = {
    originalname: 'manual.pdf',
    mimetype: 'application/pdf',
    size: 1024 * 200,
  } as Express.Multer.File;
  assert.doesNotThrow(() => validateUploadedFile(validPdf));

  const invalidExt = {
    originalname: 'script.exe',
    mimetype: 'application/octet-stream',
    size: 1024,
  } as Express.Multer.File;
  assert.throws(() => validateUploadedFile(invalidExt), /Formato no permitido/);

  const oversized = {
    originalname: 'huge.pdf',
    mimetype: 'application/pdf',
    size: 6 * 1024 * 1024,
  } as Express.Multer.File;
  assert.throws(() => validateUploadedFile(oversized), /5 MB/);
});

test('splitIntoChunks preserves content across overlapping segments', () => {
  const text = 'Primera oración importante. '.repeat(35);
  const chunks = splitIntoChunks(text, 300, 60);
  assert.ok(chunks.length > 1);
  assert.ok(chunks.every((c) => c.length <= 305));
});

test('searchRelevantChunks finds matching document snippets and abstains when missing', async () => {
  const sampleChunks: DocumentChunkRecord[] = [
    {
      id: 'c-1',
      documentId: 'd-1',
      documentTitle: 'Manual de Garantías',
      chunkIndex: 0,
      content: 'Todos los equipos cuentan con garantía limitada de 12 meses.',
    },
  ];

  const found = await searchRelevantChunks('¿Cuánto dura la garantía?', sampleChunks, 3);
  assert.equal(found.citations.length, 1);
  assert.equal(found.citations[0].documentTitle, 'Manual de Garantías');

  const missing = await searchRelevantChunks(
    '¿Cuál es el teléfono VIP en domingos?',
    sampleChunks,
    3
  );
  assert.equal(missing.citations.length, 0);

  const abstention = await generateGroundedAnswer(
    '¿Cuál es el teléfono VIP en domingos?',
    [],
    missing.citations
  );
  assert.equal(abstention.abstained, true);
  assert.match(abstention.content, /No encontré evidencia suficiente/);
});

test('RBAC middleware enforces authentication and admin-only permissions', () => {
  const unauthReq = { headers: {} } as Request;
  const unauthRes = createMockRes();
  let nextCalled = false;
  requireAuth(unauthReq, unauthRes, (() => {
    nextCalled = true;
  }) as NextFunction);
  assert.equal(nextCalled, false);
  assert.equal(unauthRes.statusCode, 401);

  const userToken = signToken({
    userId: 'u1',
    email: 'user@supportai.local',
    fullName: 'Cliente Demo',
    role: 'user',
  });
  const userReq = {
    headers: { authorization: `Bearer ${userToken}` },
  } as Request;
  const userRes = createMockRes();
  requireAuth(userReq, userRes, (() => {
    nextCalled = true;
  }) as NextFunction);
  assert.equal(nextCalled, true);

  const adminCheckRes = createMockRes();
  let adminNext = false;
  requireAdmin(userReq, adminCheckRes, (() => {
    adminNext = true;
  }) as NextFunction);
  assert.equal(adminNext, false);
  assert.equal(adminCheckRes.statusCode, 403);
});
