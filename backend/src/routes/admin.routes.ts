import { Router } from 'express';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { checkOllamaStatus } from '../services/ollama.service.js';
import { loadDb } from '../services/storage.service.js';
import { checkChromaStatus } from '../services/vector.service.js';

export const adminRoutes = Router();

adminRoutes.get('/health', async (_req, res) => {
  const [ollama, chromaOnline] = await Promise.all([
    checkOllamaStatus(),
    checkChromaStatus(),
  ]);

  res.json({
    ok: true,
    ollamaOnline: ollama.online,
    ollamaModel: ollama.model,
    chromaOnline,
  });
});

adminRoutes.get('/metrics', requireAuth, requireAdmin, async (_req, res) => {
  const db = loadDb();
  const [ollama, chromaOnline] = await Promise.all([
    checkOllamaStatus(),
    checkChromaStatus(),
  ]);

  res.json({
    totalDocuments: db.documents.length,
    totalChunks: db.chunks.length,
    totalConversations: db.conversations.length,
    totalQueries: db.metrics.totalQueries,
    abstentions: db.metrics.abstentions,
    ollamaOnline: ollama.online,
    ollamaModel: ollama.model,
    chromaOnline,
    recentConversations: db.conversations.slice(0, 8).map((c) => ({
      id: c.id,
      title: c.title,
      userName: c.userName,
      messageCount: c.messages.length,
      updatedAt: c.updatedAt,
    })),
  });
});
