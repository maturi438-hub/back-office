import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import type {
  AuditLogEntry,
  EmailNotificationRecord,
  Invoice,
  PaymentRecord,
  PurchaseOrder,
  TeamMember,
  WorkspaceSettings,
} from '../src/types.ts';
import {
  INITIAL_AUDIT_LOGS,
  INITIAL_INVOICES,
  INITIAL_NOTIFICATIONS,
  INITIAL_PAYMENTS,
  INITIAL_PURCHASE_ORDERS,
  INITIAL_SETTINGS,
  INITIAL_TEAM_MEMBERS,
} from '../src/shared/seedData.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, '..', 'data');
const DB_PATH = path.join(DATA_DIR, 'backoffice-db.json');

export interface SalesInquiryRecord {
  id: string;
  name: string;
  email: string;
  company: string;
  volume: string;
  createdAt: string;
}

export interface WorkspaceSnapshot {
  invoices: Invoice[];
  purchaseOrders: PurchaseOrder[];
  payments: PaymentRecord[];
  members: TeamMember[];
  auditLogs: AuditLogEntry[];
  notifications: EmailNotificationRecord[];
  settings: WorkspaceSettings;
}

export interface DatabaseState extends WorkspaceSnapshot {
  credentials: Record<string, string>;
  salesInquiries: SalesInquiryRecord[];
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function createInitialDb(): DatabaseState {
  return {
    invoices: clone(INITIAL_INVOICES),
    purchaseOrders: clone(INITIAL_PURCHASE_ORDERS),
    payments: clone(INITIAL_PAYMENTS),
    members: clone(INITIAL_TEAM_MEMBERS),
    auditLogs: clone(INITIAL_AUDIT_LOGS),
    notifications: clone(INITIAL_NOTIFICATIONS),
    settings: clone(INITIAL_SETTINGS),
    credentials: {},
    salesInquiries: [],
  };
}

let cachedDb: DatabaseState | null = null;
let writeQueue: Promise<void> = Promise.resolve();

async function ensureDbLoaded(): Promise<DatabaseState> {
  if (cachedDb) {
    return cachedDb;
  }

  try {
    const raw = await fs.readFile(DB_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<DatabaseState>;
    const defaults = createInitialDb();
    const legacySeedDetected = Array.isArray(parsed.invoices)
      && parsed.invoices.some((inv) => inv.id === 'inv-841' && inv.amount === 14280.5);

    if (legacySeedDetected) {
      cachedDb = {
        ...defaults,
        settings: parsed.settings
          ? {
              ...defaults.settings,
              ...parsed.settings,
              requireManagerSignOffAbove:
                parsed.settings.requireManagerSignOffAbove === 5000
                  ? defaults.settings.requireManagerSignOffAbove
                  : parsed.settings.requireManagerSignOffAbove,
            }
          : defaults.settings,
        credentials: parsed.credentials && typeof parsed.credentials === 'object' ? parsed.credentials : {},
        salesInquiries: Array.isArray(parsed.salesInquiries) ? parsed.salesInquiries : [],
      };
      await persistDb(cachedDb);
    } else {
      cachedDb = {
        invoices: Array.isArray(parsed.invoices) ? parsed.invoices : defaults.invoices,
        purchaseOrders: Array.isArray(parsed.purchaseOrders) ? parsed.purchaseOrders : defaults.purchaseOrders,
        payments: Array.isArray(parsed.payments) ? parsed.payments : defaults.payments,
        members: Array.isArray(parsed.members) ? parsed.members : defaults.members,
        auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : defaults.auditLogs,
        notifications: Array.isArray(parsed.notifications) ? parsed.notifications : defaults.notifications,
        settings: parsed.settings ? { ...defaults.settings, ...parsed.settings } : defaults.settings,
        credentials: parsed.credentials && typeof parsed.credentials === 'object' ? parsed.credentials : {},
        salesInquiries: Array.isArray(parsed.salesInquiries) ? parsed.salesInquiries : [],
      };
    }
  } catch {
    cachedDb = createInitialDb();
    await persistDb(cachedDb);
  }

  return cachedDb;
}

async function persistDb(state: DatabaseState): Promise<void> {
  const snapshot = JSON.stringify(state, null, 2);
  writeQueue = writeQueue.then(async () => {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const tmpPath = `${DB_PATH}.tmp`;
    await fs.writeFile(tmpPath, snapshot, 'utf8');
    await fs.rename(tmpPath, DB_PATH);
  });
  await writeQueue;
}

export async function getDatabase(): Promise<DatabaseState> {
  return ensureDbLoaded();
}

export async function updateDatabase<T>(mutator: (db: DatabaseState) => T | Promise<T>): Promise<T> {
  const db = await ensureDbLoaded();
  const result = await mutator(db);
  await persistDb(db);
  return result;
}

export function toWorkspaceSnapshot(db: DatabaseState): WorkspaceSnapshot {
  return {
    invoices: db.invoices,
    purchaseOrders: db.purchaseOrders,
    payments: db.payments,
    members: db.members,
    auditLogs: db.auditLogs,
    notifications: db.notifications,
    settings: db.settings,
  };
}

export async function resetWorkspaceDatabase(): Promise<WorkspaceSnapshot> {
  return updateDatabase((db) => {
    const fresh = createInitialDb();
    db.invoices = fresh.invoices;
    db.purchaseOrders = fresh.purchaseOrders;
    db.payments = fresh.payments;
    db.members = fresh.members;
    db.auditLogs = fresh.auditLogs;
    db.notifications = fresh.notifications;
    db.settings = fresh.settings;
    return toWorkspaceSnapshot(db);
  });
}

export function formatAuditTimestamp(): string {
  const now = new Date();
  const datePart = now.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' });
  const timePart = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
  return `${datePart} · ${timePart}`;
}
