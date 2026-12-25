import { env } from '../config/env.js';
import { Citation, DocumentChunkRecord } from '../types/models.js';

const COLLECTION_NAME = 'supportai_knowledge';

async function isChromaUp(): Promise<boolean> {
  try {
    const res = await fetch(`${env.chromaUrl}/api/v1/heartbeat`, {
      signal: AbortSignal.timeout(1200),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function getOrCreateChromaCollectionId(): Promise<string | null> {
  try {
    const res = await fetch(`${env.chromaUrl}/api/v1/collections`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: COLLECTION_NAME,
        get_or_create: true,
      }),
      signal: AbortSignal.timeout(2000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { id?: string };
    return data.id ?? null;
  } catch {
    return null;
  }
}

/**
 * Generates a lightweight deterministic 64-dim embedding locally if Ollama
 * embeddings are unavailable, or uses Ollama `/api/embeddings` when online.
 */
async function getEmbedding(text: string): Promise<number[]> {
  try {
    const res = await fetch(`${env.ollamaUrl}/api/embeddings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: env.ollamaModel,
        prompt: text,
      }),
      signal: AbortSignal.timeout(3000),
    });
    if (res.ok) {
      const data = (await res.json()) as { embedding?: number[] };
      if (data.embedding?.length) return data.embedding;
    }
  } catch {
    // Fallback to deterministic hash embedding below
  }

  const vec = new Array<number>(64).fill(0);
  const words = text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 2);

  for (const w of words) {
    let hash = 0;
    for (let i = 0; i < w.length; i++) {
      hash = (hash * 31 + w.charCodeAt(i)) >>> 0;
    }
    vec[hash % 64] += 1;
  }
  const norm = Math.sqrt(vec.reduce((sum, v) => sum + v * v, 0)) || 1;
  return vec.map((v) => v / norm);
}

export async function indexChunksInVectorStore(
  chunks: DocumentChunkRecord[]
): Promise<{ chromaIndexed: boolean }> {
  if (chunks.length === 0) return { chromaIndexed: false };
  if (!(await isChromaUp())) return { chromaIndexed: false };

  const collectionId = await getOrCreateChromaCollectionId();
  if (!collectionId) return { chromaIndexed: false };

  const embeddings = await Promise.all(chunks.map((c) => getEmbedding(c.content)));

  const res = await fetch(
    `${env.chromaUrl}/api/v1/collections/${collectionId}/add`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ids: chunks.map((c) => c.id),
        embeddings,
        documents: chunks.map((c) => c.content),
        metadatas: chunks.map((c) => ({
          documentId: c.documentId,
          documentTitle: c.documentTitle,
          chunkIndex: c.chunkIndex,
        })),
      }),
      signal: AbortSignal.timeout(5000),
    }
  );

  return { chromaIndexed: res.ok };
}

export async function deleteDocumentFromVectorStore(
  documentId: string
): Promise<void> {
  if (!(await isChromaUp())) return;
  const collectionId = await getOrCreateChromaCollectionId();
  if (!collectionId) return;

  await fetch(`${env.chromaUrl}/api/v1/collections/${collectionId}/delete`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ where: { documentId } }),
    signal: AbortSignal.timeout(3000),
  }).catch(() => undefined);
}

export async function checkChromaStatus(): Promise<boolean> {
  return isChromaUp();
}

/**
 * Searches relevant chunks either via ChromaDB (if running) or local lexical+cosine fallback.
 */
export async function searchRelevantChunks(
  question: string,
  allChunks: DocumentChunkRecord[],
  topK = 3
): Promise<{ citations: Citation[]; usedChroma: boolean }> {
  if (allChunks.length === 0) {
    return { citations: [], usedChroma: false };
  }

  if (await isChromaUp()) {
    const collectionId = await getOrCreateChromaCollectionId();
    if (collectionId) {
      try {
        const queryEmbedding = await getEmbedding(question);
        const res = await fetch(
          `${env.chromaUrl}/api/v1/collections/${collectionId}/query`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              query_embeddings: [queryEmbedding],
              n_results: topK,
            }),
            signal: AbortSignal.timeout(3000),
          }
        );

        if (res.ok) {
          const data = (await res.json()) as {
            documents?: string[][];
            distances?: number[][];
            metadatas?: Array<
              Array<{
                documentId: string;
                documentTitle: string;
                chunkIndex: number;
              }>
            >;
          };

          const docs = data.documents?.[0] ?? [];
          const metas = data.metadatas?.[0] ?? [];
          const dists = data.distances?.[0] ?? [];

          if (docs.length > 0) {
            const citations: Citation[] = docs.map((content, idx) => ({
              documentId: metas[idx]?.documentId ?? 'unknown',
              documentTitle: metas[idx]?.documentTitle ?? 'Documento',
              chunkIndex: metas[idx]?.chunkIndex ?? idx,
              snippet: content,
              score: Math.max(0, Math.min(1, 1 - (dists[idx] ?? 0.35))),
            }));
            return { citations, usedChroma: true };
          }
        }
      } catch {
        // Fall through to local lexical scorer
      }
    }
  }

  const normalize = (s: string) =>
    s
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9\s]/g, ' ');

  const stopWords = new Set([
    'que', 'cual', 'como', 'para', 'con', 'los', 'las', 'una', 'uno', 'del',
    'sobre', 'donde', 'cuando', 'quien', 'tiene', 'tienen', 'cuales', 'hay',
  ]);

  const terms = normalize(question)
    .split(/\s+/)
    .filter((t) => t.length > 2 && !stopWords.has(t));

  const scored = allChunks
    .map((chunk) => {
      const normalizedBody = normalize(chunk.content);
      let hits = 0;
      for (const term of terms) {
        if (normalizedBody.includes(term)) hits += 1;
      }
      const score = terms.length > 0 ? hits / terms.length : 0;
      return {
        documentId: chunk.documentId,
        documentTitle: chunk.documentTitle,
        chunkIndex: chunk.chunkIndex,
        snippet: chunk.content,
        score,
      };
    })
    .filter((c) => c.score >= 0.2)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);

  return { citations: scored, usedChroma: false };
}
