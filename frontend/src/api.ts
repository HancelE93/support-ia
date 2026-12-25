import {
  AdminMetrics,
  Conversation,
  HealthStatus,
  KnowledgeDocument,
  User,
  UserRole,
} from './types';

const TOKEN_KEY = 'supportai_token';
const USER_KEY = 'supportai_user';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function getStoredUser(): User | null {
  const raw = localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as User;
  } catch {
    return null;
  }
}

export function clearSession(): void {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(init.headers);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (!(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(`/api${path}`, { ...init, headers });
  if (res.status === 204) return undefined as T;
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error ?? 'Error en la comunicación con el servidor.');
  }
  return data as T;
}

export async function demoLogin(role: UserRole): Promise<User> {
  const data = await apiFetch<{ token: string; user: User }>('/auth/demo', {
    method: 'POST',
    body: JSON.stringify({ role }),
  });
  localStorage.setItem(TOKEN_KEY, data.token);
  localStorage.setItem(USER_KEY, JSON.stringify(data.user));
  return data.user;
}

export async function login(email: string, password: string): Promise<User> {
  const data = await apiFetch<{ token: string; user: User }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  localStorage.setItem(TOKEN_KEY, data.token);
  localStorage.setItem(USER_KEY, JSON.stringify(data.user));
  return data.user;
}

export function getHealth(): Promise<HealthStatus> {
  return apiFetch<HealthStatus>('/admin/health');
}

export function getConversations(): Promise<Conversation[]> {
  return apiFetch<Conversation[]>('/chat/conversations');
}

export function createConversation(title?: string): Promise<Conversation> {
  return apiFetch<Conversation>('/chat/conversations', {
    method: 'POST',
    body: JSON.stringify({ title }),
  });
}

export function askQuestion(
  question: string,
  conversationId?: string
): Promise<{ conversation: Conversation; usedChroma: boolean }> {
  return apiFetch('/chat/ask', {
    method: 'POST',
    body: JSON.stringify({ question, conversationId }),
  });
}

export function getDocuments(): Promise<KnowledgeDocument[]> {
  return apiFetch<KnowledgeDocument[]>('/documents');
}

export function uploadDocument(
  file: File | null,
  title: string,
  content?: string
): Promise<{ document: KnowledgeDocument; chromaIndexed: boolean }> {
  if (file) {
    const form = new FormData();
    form.append('file', file);
    if (title) form.append('title', title);
    return apiFetch('/documents', { method: 'POST', body: form });
  }
  return apiFetch('/documents', {
    method: 'POST',
    body: JSON.stringify({ title, content }),
  });
}

export function deleteDocument(id: string): Promise<void> {
  return apiFetch<void>(`/documents/${id}`, { method: 'DELETE' });
}

export function getAdminMetrics(): Promise<AdminMetrics> {
  return apiFetch<AdminMetrics>('/admin/metrics');
}
