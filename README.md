<div align="center">

<br />

# SupportAI
### Asistente Inteligente de Atención al Cliente Basado en Documentos Empresariales

Aplicación **Full-Stack** de soporte empresarial con **IA local (Ollama)** y **búsqueda semántica (ChromaDB)** diseñada bajo una estrategia de **coste cero en desarrollo local** y arquitectura preparada para **AWS**.

<p>
  <img src="https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=000" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5.7-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Node.js-Express-339933?style=for-the-badge&logo=nodedotjs&logoColor=white" alt="Node.js" />
  <img src="https://img.shields.io/badge/Ollama-IA_Local-111827?style=for-the-badge" alt="Ollama" />
  <img src="https://img.shields.io/badge/ChromaDB-Vector_Search-F59E0B?style=for-the-badge" alt="ChromaDB" />
  <img src="https://img.shields.io/badge/Docker-Compose-2496ED?style=for-the-badge&logo=docker&logoColor=white" alt="Docker" />
</p>

</div>

---

## ✨ Funcionalidades Principales

* **Chat Contextual con Referencias:** Responde preguntas basándose exclusivamente en documentos autorizados e incluye citas al documento y fragmento consultado.
* **Política de Abstención:** Cuando no existe evidencia suficiente en la base de conocimiento, el sistema responde explícitamente que no cuenta con datos confiables en lugar de inventar información.
* **Base de Conocimiento (PDF / TXT / MD):** Carga, extracción de texto (`unpdf`), división en fragmentos (*chunking*), indexación vectorial y retiro de documentos.
* **Seguridad y Roles (RBAC):** Autenticación JWT con separación estricta entre **Usuario** (consultas e historial propio) y **Administrador** (gestión documental, métricas y auditoría).

---

## ☁️ Arquitectura Local (Coste $0) vs. Proyección AWS

```mermaid
flowchart LR
    U["👤 Usuario / Admin (React + TS)"] --> API["⚙️ Node.js Express API (JWT + RBAC)"]
    API --> V["🔎 ChromaDB (Local Docker)"]
    API --> LLM["🧠 Ollama (Modelo Local)"]
    API -. "Migración gradual AWS" .-> APIGW["Amazon API Gateway + AWS Lambda"]
    APIGW -.-> S3["Amazon S3 (Documentos)"]
    APIGW -.-> DDB["Amazon DynamoDB + IAM + CloudWatch"]
```

---

## 🚀 Ejecución Local (Coste Cero)

```powershell
# 1. (Opcional) Levantar ChromaDB y Ollama con Docker
docker compose up -d
# Si usas Ollama en Docker, descarga el modelo una sola vez:
# docker exec -it supportai-ollama ollama pull llama3.2

# 2. Backend Node.js (http://localhost:4000)
cd backend
npm install
npm run dev

# 3. Frontend React (http://localhost:5173)
cd ..\frontend
npm install
npm run dev
```

*(Nota: Si aún no has levantado los contenedores de Docker, el backend detecta automáticamente la ausencia de Ollama/ChromaDB y opera en modo fallback local seguro para pruebas de flujo y UI).*

### Cuentas Demo
* **Administrador:** `admin@supportai.local` / `Admin123!`
* **Usuario:** `cliente@supportai.local` / `User123!`
