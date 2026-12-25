<div align="center">

<br />

# SupportAI
### Asistente Inteligente de Atención al Cliente Basado en Documentos Empresariales (RAG)

Sistema **Full-Stack** de soporte corporativo con **IA local (`Ollama`)**, **búsqueda semántica (`ChromaDB`)** y control de acceso por roles (**RBAC**), diseñado bajo una estrategia **FinOps de coste cero (`$0`)** en desarrollo local y arquitectura preparada para **AWS**.

<p>
  <a href="#-características-principales">Características</a> •
  <a href="#-flujo-rag-y-abstención">Flujo RAG</a> •
  <a href="#-arquitectura-local-y-aws">Arquitectura AWS</a> •
  <a href="#-estructura-y-api">Estructura y API</a> •
  <a href="#-instalación-local">Instalación</a> •
  <a href="#-cuentas-demo">Demo</a>
</p>

<p>
  <img src="https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=000" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5.7-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Node.js-Express-339933?style=for-the-badge&logo=nodedotjs&logoColor=white" alt="Node.js Express" />
  <img src="https://img.shields.io/badge/Ollama-IA_Local-111827?style=for-the-badge&logo=ollama&logoColor=white" alt="Ollama" />
  <img src="https://img.shields.io/badge/ChromaDB-Vector_DB-F59E0B?style=for-the-badge" alt="ChromaDB" />
  <img src="https://img.shields.io/badge/Docker-Compose-2496ED?style=for-the-badge&logo=docker&logoColor=white" alt="Docker" />
</p>
<p>
  <img src="https://img.shields.io/badge/Auth-JWT_RBAC-1E293B?style=flat-square&logo=jsonwebtokens&logoColor=white" alt="JWT RBAC" />
  <img src="https://img.shields.io/badge/PDF_Engine-unpdf-2563EB?style=flat-square" alt="unpdf" />
  <img src="https://img.shields.io/badge/Tests-4%2F4_Passing-10B981?style=flat-square" alt="Tests Passing" />
  <img src="https://img.shields.io/badge/Cloud_Target-AWS_Serverless-FF9900?style=flat-square&logo=amazonaws&logoColor=white" alt="AWS Target" />
</p>

</div>

---

## ✨ Características Principales

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>🧠 Chat RAG con Citas Verificables</h3>
      <p>Responde consultas de clientes basándose <strong>exclusivamente</strong> en manuales, políticas y documentos autorizados, mostrando el título del documento y el fragmento exacto utilizado.</p>
    </td>
    <td width="50%" valign="top">
      <h3>🛡️ Política de Abstención Anti-Alucinación</h3>
      <p>Cuando no existe evidencia suficiente en la base de conocimiento, el asistente <strong>se abstiene explícitamente</strong> de responder en lugar de inventar precios, plazos o políticas.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>📄 Ingesta Documental (PDF / TXT / MD)</h3>
      <p>Validación estricta de formato y tamaño (<code>máx. 5 MB</code>), extracción de texto con <code>unpdf</code>, segmentación con solapamiento (<em>chunking</em>) e indexación vectorial en <strong>ChromaDB</strong>.</p>
    </td>
    <td width="50%" valign="top">
      <h3>🔐 Seguridad RBAC &amp; Panel Admin</h3>
      <p>Separación de permisos mediante <strong>JWT + BCrypt</strong> entre <code>Usuario</code> (consultas propias) y <code>Administrador</code> (gestión documental, métricas y auditoría de abstenciones).</p>
    </td>
  </tr>
</table>

---

## 🔄 Flujo RAG y Abstención

```mermaid
flowchart LR
    A["👤 Pregunta del Cliente"] --> B["🔎 Búsqueda Semántica (ChromaDB / Fallback)"]
    B -->|"Evidencia encontrada"| C["🧠 Ollama LLM (Prompt Estricto)"]
    B -->|"Sin evidencia suficiente"| D["⚠️ Respuesta de Abstención"]
    C --> E["📄 Respuesta con Citas Verificables"]
    D --> F["📊 Registro en Métricas Admin"]
    E --> F

    style A fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
    style B fill:#fef3c7,stroke:#d97706,color:#92400e
    style C fill:#dcfce7,stroke:#10b981,color:#065f46
    style D fill:#fee2e2,stroke:#ef4444,color:#991b1b
    style E fill:#e0e7ff,stroke:#4f46e5,color:#312e81
    style F fill:#f1f5f9,stroke:#64748b,color:#0f172a
```

---

## ☁️ Arquitectura Local (`$0`) y Proyección AWS

> [!IMPORTANT]
> **Estrategia FinOps de Coste Cero:** Toda la primera fase se ejecuta y valida **100% en local** con Docker (`Ollama` + `ChromaDB`), evitando cargos de APIs externas o servicios cloud durante el desarrollo. La migración a **AWS** está diseñada para ejecutarse de forma gradual bajo límites verificados y alertas en **AWS Budgets**.

```mermaid
flowchart TB
    subgraph Local["💻 Entorno Local (Coste $0)"]
        FE["React 19 + TypeScript (Vite)"] --> API["Node.js + Express API (JWT / RBAC)"]
        API --> CH["ChromaDB (Docker :8000)"]
        API --> OL["Ollama LLM (Docker :11434)"]
    end

    subgraph AWS["☁️ Arquitectura Objetivo AWS"]
        CF["Frontend Estático"] --> APIGW["Amazon API Gateway"]
        APIGW --> LAM["AWS Lambda"]
        LAM --> S3["Amazon S3 (Documentos PDF)"]
        LAM --> DDB["Amazon DynamoDB (Metadatos & Chats)"]
        LAM --> IAM["AWS IAM + CloudWatch"]
    end

    Local -. "Migración gradual controlada" .-> AWS
```

| Servicio AWS Previsto | Responsabilidad en Producción |
| :--- | :--- |
| **Amazon S3** | Almacenamiento seguro de documentos PDF cargados por administradores |
| **AWS Lambda** | Ejecución serverless bajo demanda de la lógica de negocio e ingesta |
| **Amazon API Gateway** | Exposición de endpoints HTTP seguros para el frontend |
| **Amazon DynamoDB** | Persistencia de metadatos de documentos y conversaciones |
| **AWS IAM** | Control de permisos mínimos entre servicios |
| **Amazon CloudWatch** | Registros, métricas y diagnóstico de errores |

---

## 🛠 Stack Tecnológico

| Capa | Tecnologías |
| :--- | :--- |
| **Frontend** | React 19, TypeScript 5.7, Vite 6, Tailwind CSS v4, Lucide Icons (Interfaz de 3 columnas) |
| **Backend** | Node.js, Express 4, TypeScript, JWT (`jsonwebtoken`), `bcryptjs`, `multer`, `unpdf` |
| **IA & Vector Search** | Ollama (`llama3.2` / embeddings locales), ChromaDB (`chromadb/chroma`), Fallback semántico local |
| **Infraestructura & Tests** | Docker Compose, `tsx --test` (`node:test` + `node:assert`), Git & GitHub |

---

## 🧱 Estructura y API

<details>
<summary><strong>📁 Ver estructura completa del repositorio</strong></summary>

```text
support-ai/
├── docker-compose.yml                # Contenedores locales: ChromaDB (:8000) y Ollama (:11434)
├── backend/                          # API REST Node.js + Express + TypeScript
│   ├── src/
│   │   ├── config/env.ts             # Variables de entorno tipadas
│   │   ├── middleware/auth.ts        # JWT + control de roles (requireAuth, requireAdmin)
│   │   ├── routes/                   # auth, documents, chat, admin
│   │   ├── services/                 # pdf.service, vector.service, ollama.service, storage.service
│   │   └── server.ts                 # Servidor Express (:4000)
│   └── tests/supportai.test.ts       # Pruebas automatizadas de validación, RAG, abstención y RBAC
└── frontend/                         # SPA React 19 + TypeScript + Tailwind CSS
    └── src/
        ├── api.ts                    # Cliente HTTP tipado con manejo de JWT
        ├── types.ts                  # Contratos TypeScript
        └── App.tsx                   # Interfaz de 3 columnas (Chat, Base de Conocimiento, Admin)
```

</details>

<details>
<summary><strong>🔌 Ver endpoints de la API REST</strong></summary>

| Método | Endpoint | Acceso | Descripción |
| :--- | :--- | :---: | :--- |
| `POST` | `/api/auth/login` | Público | Autenticación con correo y contraseña |
| `POST` | `/api/auth/register` | Público | Registro de nuevo usuario (`user`) |
| `POST` | `/api/auth/demo` | Público | Acceso rápido demo (`user` o `admin`) |
| `GET` | `/api/documents` | Auth | Listar documentos autorizados vigentes |
| `POST` | `/api/documents` | **Admin** | Cargar PDF/TXT/MD o texto, extraer e indexar fragmentos |
| `DELETE` | `/api/documents/:id` | **Admin** | Retirar documento y limpiar fragmentos |
| `GET` / `POST` | `/api/chat/conversations` | Auth | Listar o crear conversaciones |
| `POST` | `/api/chat/ask` | Auth | Consultar RAG con citas y abstención |
| `GET` | `/api/admin/health` | Público | Estado en vivo de Ollama y ChromaDB |
| `GET` | `/api/admin/metrics` | **Admin** | Métricas de documentos, consultas y abstenciones |

</details>

---

## 🚀 Instalación Local

> [!TIP]
> Si aún no inicias Docker, el backend detecta automáticamente la ausencia de **Ollama** y **ChromaDB** y activa un modo *fallback* seguro para probar todo el flujo RAG, citas y abstención desde el primer segundo.

```powershell
# 1. Clonar repositorio
git clone https://github.com/HancelE93/support-ia.git
cd support-ia

# 2. (Opcional) Levantar ChromaDB y Ollama con Docker
docker compose up -d
# Descargar modelo local una sola vez:
# docker exec -it supportai-ollama ollama pull llama3.2

# 3. Instalar y levantar Backend (http://localhost:4000)
cd backend
npm install
npm run dev

# 4. En otra terminal: instalar y levantar Frontend (http://localhost:5173)
cd ..\frontend
npm install
npm run dev
```

### 🧪 Pruebas Automatizadas (Etapa 7)

```powershell
cd backend
npm test
```

* **Resultados verificados:** `4/4` pruebas aprobadas (`validateUploadedFile`, `splitIntoChunks`, `searchRelevantChunks` + abstención, y middleware `RBAC`).

---

## 🔑 Cuentas Demo

| Rol | Correo | Contraseña | Capacidades |
| :--- | :--- | :--- | :--- |
| **Administrador** | `admin@supportai.local` | `Admin123!` | Subir/eliminar PDFs, ver métricas, abstenciones y chat |
| **Usuario / Cliente** | `cliente@supportai.local` | `User123!` | Conversar con el asistente y consultar documentos autorizados |
