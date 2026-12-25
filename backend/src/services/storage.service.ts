import bcrypt from 'bcryptjs';
import fs from 'node:fs';
import path from 'node:path';
import {
  Conversation,
  DocumentChunkRecord,
  KnowledgeDocument,
  UserRecord,
} from '../types/models.js';

interface SupportAiDb {
  users: UserRecord[];
  documents: KnowledgeDocument[];
  chunks: DocumentChunkRecord[];
  conversations: Conversation[];
  metrics: {
    totalQueries: number;
    abstentions: number;
  };
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'supportai-db.json');

function createSeedDb(): SupportAiDb {
  const now = new Date().toISOString();
  const adminHash = bcrypt.hashSync('Admin123!', 10);
  const userHash = bcrypt.hashSync('User123!', 10);

  const docs: KnowledgeDocument[] = [
    {
      id: 'doc-garantias',
      title: 'Manual de Garantías y Soporte Técnico',
      fileName: 'Manual_Garantias_Soporte.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 4280,
      chunkCount: 3,
      uploadedBy: 'Laura Torres (Admin)',
      createdAt: now,
    },
    {
      id: 'doc-envios',
      title: 'Política de Envíos y Devoluciones 2026',
      fileName: 'Politica_Envios_Devoluciones.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 3150,
      chunkCount: 2,
      uploadedBy: 'Laura Torres (Admin)',
      createdAt: now,
    },
  ];

  const chunks: DocumentChunkRecord[] = [
    {
      id: 'doc-garantias-0',
      documentId: 'doc-garantias',
      documentTitle: 'Manual de Garantías y Soporte Técnico',
      chunkIndex: 0,
      content:
        'GARANTÍA ESTÁNDAR DE PRODUCTOS: Todos los equipos electrónicos cuentan con una garantía limitada de 12 meses a partir de la fecha de entrega. La garantía cubre defectos de fabricación en hardware, fuente de alimentación y placa base.',
    },
    {
      id: 'doc-garantias-1',
      documentId: 'doc-garantias',
      documentTitle: 'Manual de Garantías y Soporte Técnico',
      chunkIndex: 1,
      content:
        'EXCLUSIONES DE GARANTÍA: No están cubiertos los daños ocasionados por líquidos, golpes físicos, variaciones de voltaje sin regulador, ni manipulación por centros técnicos no autorizados.',
    },
    {
      id: 'doc-garantias-2',
      documentId: 'doc-garantias',
      documentTitle: 'Manual de Garantías y Soporte Técnico',
      chunkIndex: 2,
      content:
        'HORARIOS Y CANALES DE SOPORTE: El equipo de Soporte Nivel 1 atiende de lunes a viernes de 08:30 a 18:30 y sábados de 09:00 a 13:00. El tiempo máximo de primera respuesta para incidentes críticos es de 2 horas hábiles mediante ticket o chat.',
    },
    {
      id: 'doc-envios-0',
      documentId: 'doc-envios',
      documentTitle: 'Política de Envíos y Devoluciones 2026',
      chunkIndex: 0,
      content:
        'TIEMPOS DE ENTREGA: Los pedidos confirmados antes de las 15:00 se despachan el mismo día hábil. En ciudad principal el envío demora 24 a 48 horas; en provincias de 3 a 5 días hábiles. El envío es gratuito en compras superiores a USD $75.00.',
    },
    {
      id: 'doc-envios-1',
      documentId: 'doc-envios',
      documentTitle: 'Política de Envíos y Devoluciones 2026',
      chunkIndex: 1,
      content:
        'DEVOLUCIONES Y REEMBOLSOS: El cliente dispone de 15 días calendario desde la recepción para solicitar cambio o devolución, siempre que el producto conserve su empaque original sellado y comprobante de compra. El reembolso se procesa en un máximo de 5 días hábiles.',
    },
  ];

  return {
    users: [
      {
        id: 'usr-admin',
        fullName: 'Laura Torres (Admin)',
        email: 'admin@supportai.local',
        passwordHash: adminHash,
        role: 'admin',
        createdAt: now,
      },
      {
        id: 'usr-client',
        fullName: 'Carlos Mendoza',
        email: 'cliente@supportai.local',
        passwordHash: userHash,
        role: 'user',
        createdAt: now,
      },
    ],
    documents: docs,
    chunks,
    conversations: [],
    metrics: {
      totalQueries: 0,
      abstentions: 0,
    },
  };
}

export function loadDb(): SupportAiDb {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_FILE)) {
    const seed = createSeedDb();
    fs.writeFileSync(DB_FILE, JSON.stringify(seed, null, 2), 'utf-8');
    return seed;
  }
  const raw = fs.readFileSync(DB_FILE, 'utf-8');
  return JSON.parse(raw) as SupportAiDb;
}

export function saveDb(db: SupportAiDb): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf-8');
}
