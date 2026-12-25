import { env } from '../config/env.js';
import { ChatMessage, Citation } from '../types/models.js';

export interface RagAnswerResult {
  content: string;
  abstained: boolean;
  engine: 'ollama' | 'fallback';
}

const ABSTENTION_MESSAGE =
  'No encontré evidencia suficiente en los documentos autorizados de la base de conocimiento para responder esta pregunta con certeza. Por seguridad y precisión, prefiero no inventar datos.';

export async function checkOllamaStatus(): Promise<{
  online: boolean;
  model: string;
}> {
  try {
    const res = await fetch(`${env.ollamaUrl}/api/tags`, {
      signal: AbortSignal.timeout(1200),
    });
    return { online: res.ok, model: env.ollamaModel };
  } catch {
    return { online: false, model: env.ollamaModel };
  }
}

export async function generateGroundedAnswer(
  question: string,
  history: ChatMessage[],
  citations: Citation[]
): Promise<RagAnswerResult> {
  // Abstain immediately if no relevant evidence was found in the knowledge base
  if (citations.length === 0) {
    return {
      content: ABSTENTION_MESSAGE,
      abstained: true,
      engine: 'fallback',
    };
  }

  const contextBlock = citations
    .map(
      (c, i) =>
        `[Fuente ${i + 1}: "${c.documentTitle}", Fragmento #${c.chunkIndex + 1}]\n${c.snippet}`
    )
    .join('\n\n---\n\n');

  const recentHistory = history
    .slice(-4)
    .map((m) => `${m.role === 'user' ? 'Cliente' : 'SupportAI'}: ${m.content}`)
    .join('\n');

  const systemPrompt = `Eres SupportAI, asistente oficial de atención al cliente.
REGLAS ESTRICTAS:
1. Responde únicamente en español basándote EXCLUSIVAMENTE en los fragmentos autorizados proporcionados.
2. Cita el documento fuente entre corchetes (ejemplo: [Manual de Garantías y Soporte Técnico]).
3. Si los fragmentos no contienen la respuesta exacta, responde literalmente: "${ABSTENTION_MESSAGE}"
4. No inventes precios, fechas, teléfonos ni políticas externas.`;

  const userPrompt = `${recentHistory ? `HISTORIAL RECIENTE:\n${recentHistory}\n\n` : ''}DOCUMENTOS AUTORIZADOS:\n${contextBlock}\n\nPREGUNTA ACTUAL DEL CLIENTE:\n${question}`;

  try {
    const res = await fetch(`${env.ollamaUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: env.ollamaModel,
        stream: false,
        options: { temperature: 0.1 },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
      signal: AbortSignal.timeout(25000),
    });

    if (res.ok) {
      const data = (await res.json()) as {
        message?: { content?: string };
      };
      const text = data.message?.content?.trim();
      if (text) {
        const abstained = text.includes('No encontré evidencia suficiente');
        return { content: text, abstained, engine: 'ollama' };
      }
    }
  } catch {
    // Fall through to deterministic local grounded synthesis when Ollama container is stopped
  }

  const top = citations[0];
  const secondary = citations[1];
  const lines = [
    `Según **${top.documentTitle}** (Fragmento #${top.chunkIndex + 1}):`,
    '',
    top.snippet,
  ];
  if (secondary) {
    lines.push(
      '',
      `Información complementaria de **${secondary.documentTitle}**: ${secondary.snippet}`
    );
  }
  return {
    content: lines.join('\n'),
    abstained: false,
    engine: 'fallback',
  };
}
