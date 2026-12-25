import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  BookOpen,
  Bot,
  CheckCircle2,
  Cpu,
  Database,
  FileText,
  LogOut,
  MessageSquare,
  Plus,
  Send,
  Shield,
  Trash2,
  UploadCloud,
  User as UserIcon,
} from 'lucide-react';
import {
  askQuestion,
  clearSession,
  createConversation,
  deleteDocument,
  demoLogin,
  getAdminMetrics,
  getConversations,
  getDocuments,
  getHealth,
  getStoredUser,
  login,
  uploadDocument,
} from './api';
import {
  AdminMetrics,
  Conversation,
  HealthStatus,
  KnowledgeDocument,
  User,
  UserRole,
} from './types';

type ActiveTab = 'chat' | 'knowledge' | 'admin';

const SAMPLE_QUESTIONS = [
  '¿Cuánto tiempo dura la garantía de los equipos?',
  '¿Cuándo aplica envío gratuito y cuánto demora a provincias?',
  '¿Cuál es el teléfono de soporte VIP en domingos?', // Triggers abstention
];

export function App() {
  const [user, setUser] = useState<User | null>(() => getStoredUser());
  const [tab, setTab] = useState<ActiveTab>('chat');
  const [health, setHealth] = useState<HealthStatus | null>(null);

  // Auth form
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  // Chat state
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [questionInput, setQuestionInput] = useState('');
  const [sending, setSending] = useState(false);

  // Knowledge base & Admin state
  const [documents, setDocuments] = useState<KnowledgeDocument[]>([]);
  const [metrics, setMetrics] = useState<AdminMetrics | null>(null);
  const [docTitle, setDocTitle] = useState('');
  const [docText, setDocText] = useState('');
  const [uploading, setUploading] = useState(false);
  const [docMessage, setDocMessage] = useState<string | null>(null);

  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    void getHealth().then(setHealth).catch(() => null);
  }, []);

  useEffect(() => {
    if (!user) return;
    void refreshWorkspace(user);
  }, [user]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [conversations, activeConvId, sending]);

  async function refreshWorkspace(currentUser: User) {
    try {
      const [convs, docs, h] = await Promise.all([
        getConversations(),
        getDocuments(),
        getHealth(),
      ]);
      setConversations(convs);
      setDocuments(docs);
      setHealth(h);
      if (convs.length > 0 && !activeConvId) {
        setActiveConvId(convs[0].id);
      }
      if (currentUser.role === 'admin') {
        const m = await getAdminMetrics();
        setMetrics(m);
      }
    } catch {
      // session expired or backend unreachable
    }
  }

  async function handleDemo(role: UserRole) {
    setAuthLoading(true);
    setAuthError(null);
    try {
      const u = await demoLogin(role);
      setUser(u);
      setTab('chat');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Error al iniciar sesión.');
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleLoginSubmit(e: React.FormEvent) {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError(null);
    try {
      const u = await login(email, password);
      setUser(u);
      setTab('chat');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Credenciales inválidas.');
    } finally {
      setAuthLoading(false);
    }
  }

  function handleLogout() {
    clearSession();
    setUser(null);
    setConversations([]);
    setActiveConvId(null);
  }

  async function handleNewConversation() {
    const conv = await createConversation('Nueva consulta');
    setConversations((prev) => [conv, ...prev]);
    setActiveConvId(conv.id);
    setTab('chat');
  }

  async function handleSendQuestion(customText?: string) {
    const q = (customText ?? questionInput).trim();
    if (!q || sending) return;
    if (!customText) setQuestionInput('');
    setSending(true);
    try {
      const { conversation } = await askQuestion(q, activeConvId ?? undefined);
      setConversations((prev) => {
        const exists = prev.some((c) => c.id === conversation.id);
        return exists
          ? prev.map((c) => (c.id === conversation.id ? conversation : c))
          : [conversation, ...prev];
      });
      setActiveConvId(conversation.id);
      if (user?.role === 'admin') {
        void getAdminMetrics().then(setMetrics).catch(() => null);
      }
    } finally {
      setSending(false);
    }
  }

  async function handleFileUpload(file: File | null) {
    if (!file) return;
    setUploading(true);
    setDocMessage(null);
    try {
      const res = await uploadDocument(file, docTitle);
      setDocuments((prev) => [res.document, ...prev]);
      setDocTitle('');
      setDocMessage(
        `Documento "${res.document.title}" indexado en ${res.document.chunkCount} fragmentos.`
      );
      if (user?.role === 'admin') {
        void getAdminMetrics().then(setMetrics).catch(() => null);
      }
    } catch (err) {
      setDocMessage(
        err instanceof Error ? err.message : 'Error subiendo documento.'
      );
    } finally {
      setUploading(false);
    }
  }

  async function handleTextIngest(e: React.FormEvent) {
    e.preventDefault();
    if (!docText.trim()) return;
    setUploading(true);
    setDocMessage(null);
    try {
      const res = await uploadDocument(null, docTitle || 'Nota de soporte', docText);
      setDocuments((prev) => [res.document, ...prev]);
      setDocTitle('');
      setDocText('');
      setDocMessage(
        `Texto "${res.document.title}" indexado en ${res.document.chunkCount} fragmentos.`
      );
    } catch (err) {
      setDocMessage(err instanceof Error ? err.message : 'Error al indexar.');
    } finally {
      setUploading(false);
    }
  }

  async function handleDeleteDoc(id: string) {
    await deleteDocument(id);
    setDocuments((prev) => prev.filter((d) => d.id !== id));
    if (user?.role === 'admin') {
      void getAdminMetrics().then(setMetrics).catch(() => null);
    }
  }

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900/85 p-7 shadow-2xl backdrop-blur-md">
          <div className="mb-6 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white shadow-lg shadow-blue-600/30">
              <Bot className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-white">SupportAI</h1>
              <p className="text-xs text-slate-400">
                Asistente Empresarial con Documentos (Ollama + ChromaDB)
              </p>
            </div>
          </div>

          <div className="mb-5">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Acceso rápido demo por rol
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={authLoading}
                onClick={() => void handleDemo('user')}
                className="rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-2 text-xs font-semibold text-slate-100 transition hover:border-blue-500 hover:bg-slate-800"
              >
                👤 Cliente / Usuario
              </button>
              <button
                type="button"
                disabled={authLoading}
                onClick={() => void handleDemo('admin')}
                className="rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-2 text-xs font-semibold text-slate-100 transition hover:border-blue-500 hover:bg-slate-800"
              >
                🛡️ Administrador
              </button>
            </div>
          </div>

          {authError && (
            <div className="mb-4 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {authError}
            </div>
          )}

          <form onSubmit={handleLoginSubmit} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                Correo corporativo
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@supportai.local"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white outline-none focus:border-blue-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                Contraseña
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white outline-none focus:border-blue-500"
              />
            </div>
            <button
              type="submit"
              disabled={authLoading}
              className="w-full rounded-xl bg-blue-600 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-500 disabled:opacity-50"
            >
              {authLoading ? 'Ingresando...' : 'Iniciar sesión'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const activeConv =
    conversations.find((c) => c.id === activeConvId) ?? conversations[0] ?? null;

  return (
    <div className="flex h-screen overflow-hidden bg-[#070d19] text-slate-100">
      {/* Column 1: Compact Left Icon Rail */}
      <aside className="flex w-16 flex-col items-center justify-between border-r border-slate-800/80 bg-[#0b1324] py-4">
        <div className="flex flex-col items-center gap-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white shadow-lg shadow-blue-600/25">
            <Bot className="h-5 w-5" />
          </div>

          <nav className="mt-2 flex flex-col gap-2">
            <button
              type="button"
              onClick={() => setTab('chat')}
              title="Chat de Soporte"
              className={`flex h-10 w-10 items-center justify-center rounded-xl transition ${
                tab === 'chat'
                  ? 'bg-blue-600/20 text-blue-400 border border-blue-500/40'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <MessageSquare className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={() => setTab('knowledge')}
              title="Base de Conocimiento"
              className={`flex h-10 w-10 items-center justify-center rounded-xl transition ${
                tab === 'knowledge'
                  ? 'bg-blue-600/20 text-blue-400 border border-blue-500/40'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <BookOpen className="h-5 w-5" />
            </button>

            {user.role === 'admin' && (
              <button
                type="button"
                onClick={() => setTab('admin')}
                title="Métricas y Administración"
                className={`flex h-10 w-10 items-center justify-center rounded-xl transition ${
                  tab === 'admin'
                    ? 'bg-blue-600/20 text-blue-400 border border-blue-500/40'
                    : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <BarChart3 className="h-5 w-5" />
              </button>
            )}
          </nav>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          title="Cerrar sesión"
          className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 transition hover:bg-rose-500/15 hover:text-rose-400"
        >
          <LogOut className="h-5 w-5" />
        </button>
      </aside>

      {/* Column 2: Middle List Panel (Conversations or Documents) */}
      <section className="hidden w-76 flex-col border-r border-slate-800/80 bg-[#0d1628] md:flex">
        <div className="border-b border-slate-800/80 p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-white">
              {tab === 'knowledge'
                ? 'Documentos Autorizados'
                : 'Conversaciones'}
            </h2>
            {tab === 'chat' && (
              <button
                type="button"
                onClick={() => void handleNewConversation()}
                className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-blue-500"
              >
                <Plus className="h-3.5 w-3.5" />
                Nueva
              </button>
            )}
          </div>
        </div>

        <div className="flex-1 space-y-2 overflow-y-auto p-3">
          {tab === 'knowledge' ? (
            documents.map((doc) => (
              <div
                key={doc.id}
                className="rounded-xl border border-slate-800 bg-slate-900/70 p-3 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 font-semibold text-slate-100">
                    <FileText className="h-4 w-4 shrink-0 text-blue-400" />
                    <span className="line-clamp-2">{doc.title}</span>
                  </div>
                  {user.role === 'admin' && (
                    <button
                      type="button"
                      onClick={() => void handleDeleteDoc(doc.id)}
                      className="text-slate-500 hover:text-rose-400"
                      title="Retirar documento"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400 tabular-nums">
                  <span>{doc.fileName}</span>
                  <span>{doc.chunkCount} frag.</span>
                </div>
              </div>
            ))
          ) : (
            <>
              {conversations.length === 0 && (
                <p className="px-2 py-4 text-xs text-slate-400">
                  Aún no hay conversaciones. Escribe una pregunta o prueba una
                  consulta rápida abajo.
                </p>
              )}
              {conversations.map((conv) => (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => {
                    setActiveConvId(conv.id);
                    setTab('chat');
                  }}
                  className={`w-full rounded-xl border px-3 py-2.5 text-left transition ${
                    activeConv?.id === conv.id
                      ? 'border-blue-500/50 bg-blue-600/15 text-white'
                      : 'border-slate-800/80 bg-slate-900/50 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <div className="truncate text-xs font-semibold">
                    {conv.title}
                  </div>
                  <div className="mt-1 text-[11px] text-slate-400 tabular-nums">
                    {conv.messages.length} mensajes
                  </div>
                </button>
              ))}
            </>
          )}
        </div>
      </section>

      {/* Column 3: Main Workspace (Chat, Knowledge Upload, or Admin Metrics) */}
      <main className="flex flex-1 flex-col overflow-hidden">
        {/* Top Header */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 bg-[#0b1324]/90 px-5 py-3">
          <div className="flex items-center gap-2.5">
            <span className="text-sm font-bold text-white">SupportAI</span>
            <span className="rounded-full border border-slate-700 bg-slate-800/80 px-2.5 py-0.5 text-[11px] text-slate-300">
              {documents.length} docs indexados
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 ${
                health?.ollamaOnline
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                  : 'border-amber-500/30 bg-amber-500/10 text-amber-300'
              }`}
            >
              <Cpu className="h-3 w-3" />
              Ollama: {health?.ollamaOnline ? health.ollamaModel : 'Fallback local'}
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 ${
                health?.chromaOnline
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                  : 'border-slate-700 bg-slate-800 text-slate-300'
              }`}
            >
              <Database className="h-3 w-3" />
              ChromaDB: {health?.chromaOnline ? 'Conectado' : 'Modo Local'}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-blue-500/30 bg-blue-500/15 px-2.5 py-0.5 font-semibold text-blue-300">
              <Shield className="h-3 w-3" />
              {user.fullName} ({user.role === 'admin' ? 'Admin' : 'Usuario'})
            </span>
          </div>
        </header>

        {tab === 'admin' && user.role === 'admin' ? (
          <div className="flex-1 overflow-y-auto p-6">
            <h2 className="mb-4 text-lg font-bold text-white">
              Panel de Administración y Métricas
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
                <p className="text-xs text-slate-400">Documentos Activos</p>
                <p className="mt-1 text-2xl font-bold text-white tabular-nums">
                  {metrics?.totalDocuments ?? documents.length}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
                <p className="text-xs text-slate-400">Fragmentos Indexados</p>
                <p className="mt-1 text-2xl font-bold text-blue-400 tabular-nums">
                  {metrics?.totalChunks ?? 0}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
                <p className="text-xs text-slate-400">Consultas Totales</p>
                <p className="mt-1 text-2xl font-bold text-emerald-400 tabular-nums">
                  {metrics?.totalQueries ?? 0}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
                <p className="text-xs text-slate-400">
                  Abstenciones (Sin Evidencia)
                </p>
                <p className="mt-1 text-2xl font-bold text-amber-400 tabular-nums">
                  {metrics?.abstentions ?? 0}
                </p>
              </div>
            </div>
          </div>
        ) : tab === 'knowledge' ? (
          <div className="flex-1 overflow-y-auto p-6">
            <div className="mx-auto max-w-2xl space-y-5">
              <div>
                <h2 className="text-lg font-bold text-white">
                  Base de Conocimiento Empresarial
                </h2>
                <p className="text-xs text-slate-400">
                  {user.role === 'admin'
                    ? 'Carga manuales PDF, TXT o textos de referencia para fundamentar las respuestas del asistente.'
                    : 'Consulta los documentos autorizados vigentes (solo los administradores pueden cargar o retirar archivos).'}
                </p>
              </div>

              {user.role === 'admin' && (
                <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
                  <input
                    type="text"
                    value={docTitle}
                    onChange={(e) => setDocTitle(e.target.value)}
                    placeholder="Título del documento (opcional)"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white outline-none focus:border-blue-500"
                  />

                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => fileInputRef.current?.click()}
                    className="flex w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-blue-500/40 bg-blue-500/5 px-4 py-6 text-center hover:border-blue-400"
                  >
                    <UploadCloud className="h-6 w-6 text-blue-400" />
                    <span className="text-sm font-semibold text-white">
                      {uploading
                        ? 'Procesando e indexando...'
                        : 'Subir PDF, TXT o MD (máx. 5 MB)'}
                    </span>
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.txt,.md"
                    className="hidden"
                    onChange={(e) => {
                      void handleFileUpload(e.target.files?.[0] ?? null);
                      e.target.value = '';
                    }}
                  />

                  <form onSubmit={handleTextIngest} className="space-y-2">
                    <textarea
                      rows={3}
                      value={docText}
                      onChange={(e) => setDocText(e.target.value)}
                      placeholder="O pega aquí una política / FAQ de texto directamente..."
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white outline-none focus:border-blue-500"
                    />
                    <button
                      type="submit"
                      disabled={uploading || docText.trim().length < 20}
                      className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
                    >
                      Indexar texto
                    </button>
                  </form>

                  {docMessage && (
                    <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      <span>{docMessage}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        ) : (
          /* Chat Stream */
          <>
            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              {(!activeConv || activeConv.messages.length === 0) && (
                <div className="mx-auto mt-10 max-w-xl rounded-2xl border border-slate-800 bg-slate-900/60 p-6 text-center">
                  <Bot className="mx-auto mb-3 h-8 w-8 text-blue-400" />
                  <h3 className="text-base font-bold text-white">
                    Bienvenido a SupportAI
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">
                    Haz una pregunta sobre los documentos autorizados. Si no hay
                    evidencia suficiente, el asistente se abstendrá en lugar de
                    inventar datos.
                  </p>
                </div>
              )}

              {activeConv?.messages.map((msg) =>
                msg.role === 'user' ? (
                  <div key={msg.id} className="flex justify-end gap-2.5">
                    <div className="max-w-[78%] rounded-2xl rounded-tr-sm bg-blue-600 px-4 py-3 text-sm text-white shadow">
                      {msg.content}
                    </div>
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-500/20 text-blue-300">
                      <UserIcon className="h-4 w-4" />
                    </div>
                  </div>
                ) : (
                  <div key={msg.id} className="flex gap-2.5">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-800 text-blue-400">
                      <Bot className="h-4 w-4" />
                    </div>
                    <div
                      className={`max-w-[82%] space-y-2 rounded-2xl rounded-tl-sm border p-4 text-sm leading-relaxed ${
                        msg.abstained
                          ? 'border-amber-500/40 bg-amber-950/30 text-amber-100'
                          : 'border-slate-800 bg-slate-900/85 text-slate-100'
                      }`}
                    >
                      {msg.abstained && (
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                          <AlertCircle className="h-4 w-4" />
                          <span>Respuesta de abstención (sin evidencia suficiente)</span>
                        </div>
                      )}
                      <div className="whitespace-pre-wrap">{msg.content}</div>
                      {msg.citations && msg.citations.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {msg.citations.map((c, idx) => (
                            <span
                              key={`${c.documentId}-${c.chunkIndex}-${idx}`}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-950 px-2 py-0.5 text-[11px] text-blue-300"
                            >
                              <FileText className="h-3 w-3" />
                              {c.documentTitle} (#{c.chunkIndex + 1})
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )
              )}

              {sending && (
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <Bot className="h-4 w-4 animate-pulse text-blue-400" />
                  <span>Buscando evidencia documental y redactando respuesta...</span>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            <div className="border-t border-slate-800/80 bg-[#0b1324] p-4">
              <div className="mb-2.5 flex flex-wrap gap-2">
                {SAMPLE_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={sending}
                    onClick={() => void handleSendQuestion(q)}
                    className="rounded-full border border-slate-700 bg-slate-900 px-3 py-1 text-xs text-slate-300 transition hover:border-blue-500 hover:text-white"
                  >
                    {q}
                  </button>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleSendQuestion();
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={questionInput}
                  onChange={(e) => setQuestionInput(e.target.value)}
                  placeholder="Escribe tu consulta sobre garantías, envíos o manuales..."
                  className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-blue-500"
                />
                <button
                  type="submit"
                  disabled={sending || !questionInput.trim()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                  <span>Enviar</span>
                </button>
              </form>
            </div>
          </>
        )}
      </main>
    </div>
  );
}

export default App;
