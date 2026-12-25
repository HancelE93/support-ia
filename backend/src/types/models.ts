export type UserRole = 'user' | 'admin';

export interface UserRecord {
  id: string;
  fullName: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  createdAt: string;
}

export interface DocumentChunkRecord {
  id: string;
  documentId: string;
  documentTitle: string;
  chunkIndex: number;
  content: string;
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
