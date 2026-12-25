export type UserRole = 'user' | 'admin';

export interface User {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
}

export interface Citation {
  documentId: string;
  documentTitle: string;
  chunkIndex: number;
  snippet: string;
  score: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  citations?: Citation[];
  abstained?: boolean;
  engine?: 'ollama' | 'fallback';
  createdAt: string;
}

export interface Conversation {
  id: string;
  userId: string;
  userName: string;
  title: string;
  messages: ChatMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface KnowledgeDocument {
  id: string;
  title: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  chunkCount: number;
  uploadedBy: string;
  createdAt: string;
}

export interface HealthStatus {
  ok: boolean;
  ollamaOnline: boolean;
  ollamaModel: string;
  chromaOnline: boolean;
}

export interface AdminMetrics {
  totalDocuments: number;
  totalChunks: number;
  totalConversations: number;
  totalQueries: number;
  abstentions: number;
  ollamaOnline: boolean;
  ollamaModel: string;
  chromaOnline: boolean;
  recentConversations: Array<{
    id: string;
    title: string;
    userName: string;
    messageCount: number;
    updatedAt: string;
  }>;
}
