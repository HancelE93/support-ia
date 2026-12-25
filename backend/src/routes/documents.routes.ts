import { Router } from 'express';
import multer from 'multer';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import {
  extractDocumentText,
  splitIntoChunks,
  validateUploadedFile,
} from '../services/pdf.service.js';
import { loadDb, saveDb } from '../services/storage.service.js';
import {
  deleteDocumentFromVectorStore,
  indexChunksInVectorStore,
} from '../services/vector.service.js';
import { DocumentChunkRecord, KnowledgeDocument } from '../types/models.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

export const documentRoutes = Router();

documentRoutes.get('/', requireAuth, (_req, res) => {
  const db = loadDb();
  res.json(db.documents);
});

documentRoutes.post(
  '/',
  requireAuth,
  requireAdmin,
  upload.single('file'),
  async (req, res) => {
    try {
      const file = req.file;
      let title = String(req.body?.title ?? '').trim();
      let fileName = 'documento-texto.txt';
      let mimeType = 'text/plain';
      let sizeBytes = 0;
      let rawText = '';

      if (file) {
        validateUploadedFile(file);
        fileName = file.originalname;
        mimeType = file.mimetype;
        sizeBytes = file.size;
        if (!title) {
          title = file.originalname.replace(/\.(pdf|txt|md)$/i, '');
        }
        rawText = await extractDocumentText(file);
      } else {
        rawText = String(req.body?.content ?? '').trim();
        sizeBytes = Buffer.byteLength(rawText, 'utf-8');
        if (!title) title = 'Documento de referencia';
      }

      if (!rawText || rawText.length < 20) {
        res.status(400).json({
          error:
            'El documento no contiene suficiente texto legible para indexar.',
        });
        return;
      }

      const chunksText = splitIntoChunks(rawText);
      const docId = `doc-${Date.now()}`;
      const newDoc: KnowledgeDocument = {
        id: docId,
        title,
        fileName,
        mimeType,
        sizeBytes,
        chunkCount: chunksText.length,
        uploadedBy: req.user?.fullName ?? 'Administrador',
        createdAt: new Date().toISOString(),
      };

      const chunkRecords: DocumentChunkRecord[] = chunksText.map(
        (content, idx) => ({
          id: `${docId}-${idx}`,
          documentId: docId,
          documentTitle: title,
          chunkIndex: idx,
          content,
        })
      );

      const db = loadDb();
      db.documents.unshift(newDoc);
      db.chunks.push(...chunkRecords);
      saveDb(db);

      const vectorStatus = await indexChunksInVectorStore(chunkRecords);

      res.status(201).json({
        document: newDoc,
        chromaIndexed: vectorStatus.chromaIndexed,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Error al procesar el documento.';
      res.status(400).json({ error: message });
    }
  }
);

documentRoutes.delete('/:id', requireAuth, requireAdmin, async (req, res) => {
  const id = String(req.params.id);
  const db = loadDb();
  const exists = db.documents.some((d) => d.id === id);
  if (!exists) {
    res.status(404).json({ error: 'Documento no encontrado.' });
    return;
  }

  db.documents = db.documents.filter((d) => d.id !== id);
  db.chunks = db.chunks.filter((c) => c.documentId !== id);
  saveDb(db);

  await deleteDocumentFromVectorStore(id);
  res.status(204).send();
});
