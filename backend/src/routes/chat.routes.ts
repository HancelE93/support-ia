import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { generateGroundedAnswer } from '../services/ollama.service.js';
import { loadDb, saveDb } from '../services/storage.service.js';
import { searchRelevantChunks } from '../services/vector.service.js';
import { ChatMessage, Conversation } from '../types/models.js';

export const chatRoutes = Router();

chatRoutes.get('/conversations', requireAuth, (req, res) => {
  const db = loadDb();
  const isAdmin = req.user?.role === 'admin';
  const list = isAdmin
    ? db.conversations
    : db.conversations.filter((c) => c.userId === req.user?.userId);

  const sorted = [...list].sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt)
  );
  res.json(sorted);
});

chatRoutes.post('/conversations', requireAuth, (req, res) => {
  const title = String(req.body?.title ?? 'Nueva consulta').trim();
  const now = new Date().toISOString();
  const conv: Conversation = {
    id: `conv-${Date.now()}`,
    userId: req.user!.userId,
    userName: req.user!.fullName,
    title: title || 'Nueva consulta',
    messages: [],
    createdAt: now,
    updatedAt: now,
  };

  const db = loadDb();
  db.conversations.unshift(conv);
  saveDb(db);
  res.status(201).json(conv);
});

chatRoutes.post('/ask', requireAuth, async (req, res) => {
  const { conversationId, question } = (req.body ?? {}) as {
    conversationId?: string;
    question?: string;
  };

  const cleanQuestion = (question ?? '').trim();
  if (!cleanQuestion) {
    res.status(400).json({ error: 'Escribe una pregunta para el asistente.' });
    return;
  }

  const db = loadDb();
  let conv = db.conversations.find((c) => c.id === conversationId);
  const now = new Date().toISOString();

  if (!conv) {
    conv = {
      id: `conv-${Date.now()}`,
      userId: req.user!.userId,
      userName: req.user!.fullName,
      title: cleanQuestion.slice(0, 48),
      messages: [],
      createdAt: now,
      updatedAt: now,
    };
    db.conversations.unshift(conv);
  } else if (conv.userId !== req.user!.userId && req.user!.role !== 'admin') {
    res.status(403).json({ error: 'No tienes acceso a esta conversación.' });
    return;
  }

  const userMsg: ChatMessage = {
    id: `msg-${Date.now()}-u`,
    role: 'user',
    content: cleanQuestion,
    createdAt: now,
  };

  const { citations, usedChroma } = await searchRelevantChunks(
    cleanQuestion,
    db.chunks,
    3
  );
  const answer = await generateGroundedAnswer(
    cleanQuestion,
    conv.messages,
    citations
  );

  const assistantMsg: ChatMessage = {
    id: `msg-${Date.now()}-a`,
    role: 'assistant',
    content: answer.content,
    citations,
    abstained: answer.abstained,
    engine: answer.engine,
    createdAt: new Date().toISOString(),
  };

  if (conv.messages.length === 0) {
    conv.title = cleanQuestion.slice(0, 48);
  }
  conv.messages.push(userMsg, assistantMsg);
  conv.updatedAt = assistantMsg.createdAt;

  db.metrics.totalQueries += 1;
  if (answer.abstained) {
    db.metrics.abstentions += 1;
  }
  saveDb(db);

  res.json({
    conversation: conv,
    reply: assistantMsg,
    usedChroma,
  });
});
