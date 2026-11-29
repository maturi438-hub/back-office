import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { app, auth } from './googleAuth';
import type {
  AuditLogEntry,
  ChatMessage,
  EmailNotificationRecord,
  Invoice,
  PurchaseOrder,
  WorkspaceSettings,
} from '../types';
import {
  INITIAL_AUDIT_LOGS,
  INITIAL_INVOICES,
  INITIAL_NOTIFICATIONS,
  INITIAL_PURCHASE_ORDERS,
  INITIAL_SETTINGS,
} from '../shared/seedData';

const firestoreDatabaseId = (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId;
export const db = firestoreDatabaseId ? getFirestore(app, firestoreDatabaseId) : getFirestore(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: Array<{
      providerId?: string | null;
      email?: string | null;
    }>;
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

testConnection();

function sanitizeId(raw: string, fallbackPrefix: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 120);
  return cleaned || `${fallbackPrefix}-${Date.now()}`;
}

function deriveInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase().slice(0, 8);
  }
  return (parts[0] || 'US').slice(0, 2).toUpperCase();
}

function buildInvoicePayload(uid: string, inv: Invoice, includeCreatedAt: boolean) {
  const safeId = sanitizeId(inv.id, 'inv');
  const safeLineItems = (inv.lineItems && inv.lineItems.length > 0
    ? inv.lineItems
    : [{ description: 'Invoice Line Item', quantity: 1, unitPrice: Number(inv.subtotal) || 0, total: Number(inv.subtotal) || 0 }]
  )
    .slice(0, 25)
    .map((item) => ({
      description: String(item.description || 'Line Item').slice(0, 240),
      quantity: Number(item.quantity) || 1,
      unitPrice: Number(item.unitPrice) || 0,
      total: Number(item.total) || 0,
    }));

  const payload: Record<string, unknown> = {
    id: safeId,
    ownerUid: uid,
    invoiceNumber: String(inv.invoiceNumber || 'INV-UNKNOWN').slice(0, 80),
    vendor: String(inv.vendor || 'Unknown Vendor').slice(0, 160),
    invoiceDate: String(inv.invoiceDate || 'Nov 28, 2026').slice(0, 64),
    dueDate: String(inv.dueDate || 'Dec 28, 2026').slice(0, 64),
    poNumber: String(inv.poNumber || '').slice(0, 80),
    subtotal: Math.max(0, Number(inv.subtotal) || 0),
    gst: Math.max(0, Number(inv.gst) || 0),
    amount: Math.max(0, Number(inv.amount) || 0),
    status: inv.status,
    ocrConfidence: Math.min(100, Math.max(0, Number(inv.ocrConfidence) || 95)),
    lineItems: safeLineItems,
    updatedAt: serverTimestamp(),
  };

  if (includeCreatedAt) {
    payload.createdAt = serverTimestamp();
  }
  if (typeof inv.poAmount === 'number' && !Number.isNaN(inv.poAmount)) {
    payload.poAmount = inv.poAmount;
  }
  if (inv.paymentId) {
    payload.paymentId = String(inv.paymentId).slice(0, 80);
  }
  if (inv.exceptionCategory) {
    payload.exceptionCategory = String(inv.exceptionCategory).slice(0, 64);
  }
  if (inv.reviewerNote) {
    payload.reviewerNote = String(inv.reviewerNote).slice(0, 1000);
  }
  if (inv.resolvedBy) {
    payload.resolvedBy = String(inv.resolvedBy).slice(0, 120);
  }
  if (inv.assignedManager) {
    payload.assignedManager = String(inv.assignedManager).slice(0, 120);
  }
  if (inv.assignedManagerEmail && inv.assignedManagerEmail.trim().length >= 3) {
    payload.assignedManagerEmail = String(inv.assignedManagerEmail).trim().slice(0, 160);
  }

  return { safeId, payload };
}

function buildPurchaseOrderPayload(uid: string, po: PurchaseOrder) {
  const safeId = sanitizeId(po.id, 'po');
  return {
    safeId,
    payload: {
      id: safeId,
      ownerUid: uid,
      poNumber: String(po.poNumber || 'PO-2026-0000').slice(0, 80),
      vendor: String(po.vendor || 'Vendor').slice(0, 160),
      issuedDate: String(po.issuedDate || 'Nov 28, 2026').slice(0, 64),
      department: String(po.department || 'Operations').slice(0, 100),
      authorizedAmount: Math.max(0, Number(po.authorizedAmount) || 0),
      billedAmount: Math.max(0, Number(po.billedAmount) || 0),
      status: po.status,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    },
  };
}

function buildAuditLogPayload(uid: string, log: AuditLogEntry) {
  const safeId = sanitizeId(log.id, 'aud');
  const payload: Record<string, unknown> = {
    id: safeId,
    ownerUid: uid,
    timestamp: String(log.timestamp || 'Nov 28, 2026 · 09:00').slice(0, 64),
    invoiceId: String(log.invoiceId || 'inv-unknown').slice(0, 128),
    invoiceNumber: String(log.invoiceNumber || 'INV-UNKNOWN').slice(0, 80),
    vendor: String(log.vendor || 'Unknown Vendor').slice(0, 160),
    action: log.action,
    newStatus: log.newStatus,
    note: String(log.note || 'Updated record.').slice(0, 1000),
    actorName: String(log.actorName || 'Workspace User').slice(0, 120),
    actorRole: log.actorRole,
    createdAt: serverTimestamp(),
  };

  if (log.previousStatus) {
    payload.previousStatus = String(log.previousStatus).slice(0, 32);
  }
  if (log.poNumber) {
    payload.poNumber = String(log.poNumber).slice(0, 80);
  }
  return { safeId, payload };
}

function buildNotificationPayload(uid: string, notif: EmailNotificationRecord, includeCreatedAt: boolean) {
  const safeId = sanitizeId(notif.id, 'notif');
  const payload: Record<string, unknown> = {
    id: safeId,
    ownerUid: uid,
    invoiceId: String(notif.invoiceId || 'inv-unknown').slice(0, 128),
    invoiceNumber: String(notif.invoiceNumber || 'INV-UNKNOWN').slice(0, 80),
    vendor: String(notif.vendor || 'Unknown Vendor').slice(0, 160),
    amount: Math.max(0, Number(notif.amount) || 0),
    triggerStatus: notif.triggerStatus === 'Pending Reconciliation' ? 'Pending Reconciliation' : 'Exception',
    recipientName: String(notif.recipientName || 'Account Manager').slice(0, 120),
    recipientEmail: String(notif.recipientEmail || 'manager@northstarops.io').trim().slice(0, 160),
    subject: String(notif.subject || 'Invoice Escalation Alert').slice(0, 240),
    summaryText: String(notif.summaryText || 'Invoice requires attention.').slice(0, 4000),
    deliveryChannel: notif.deliveryChannel,
    deliveryStatus: notif.deliveryStatus,
    triggeredBy: String(notif.triggeredBy || 'Workspace Reviewer').slice(0, 120),
    createdAtLabel: String(notif.createdAtLabel || 'Nov 28, 2026 · 09:00').slice(0, 64),
    updatedAt: serverTimestamp(),
  };

  if (includeCreatedAt) {
    payload.createdAt = serverTimestamp();
  }
  if (notif.sentAtLabel) {
    payload.sentAtLabel = String(notif.sentAtLabel).slice(0, 64);
  }
  if (notif.gmailMessageId) {
    payload.gmailMessageId = String(notif.gmailMessageId).slice(0, 128);
  }
  if (notif.errorMessage) {
    payload.errorMessage = String(notif.errorMessage).slice(0, 500);
  }

  return { safeId, payload };
}

export async function ensureUserWorkspaceInFirestore(user: User, organizationName: string): Promise<void> {
  const uid = user.uid;
  const userPath = `users/${uid}`;
  const privatePath = `users/${uid}/private/info`;
  const settingsPath = `users/${uid}/settings/preferences`;

  try {
    const userRef = doc(db, 'users', uid);
    const existingProfile = await getDoc(userRef);
    const displayName = (user.displayName || user.email?.split('@')[0] || 'Finance User').slice(0, 120);
    const initials = deriveInitials(displayName);

    if (!existingProfile.exists()) {
      const assignedRole = user.email === 'maturi438@gmail.com' ? 'Admin' : 'Finance Manager';
      await setDoc(userRef, {
        uid,
        displayName,
        initials,
        role: assignedRole,
        organization: organizationName.slice(0, 160),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(userRef, {
        displayName,
        initials,
        organization: organizationName.slice(0, 160),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }

  if (user.email) {
    try {
      const privateRef = doc(db, 'users', uid, 'private', 'info');
      const existingPrivate = await getDoc(privateRef);
      if (!existingPrivate.exists()) {
        await setDoc(privateRef, {
          uid,
          email: user.email.slice(0, 160),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(privateRef, {
          email: user.email.slice(0, 160),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, privatePath);
    }
  }

  try {
    const settingsRef = doc(db, 'users', uid, 'settings', 'preferences');
    const existingSettings = await getDoc(settingsRef);
    if (!existingSettings.exists()) {
      await setDoc(settingsRef, {
        ownerUid: uid,
        organizationName: INITIAL_SETTINGS.organizationName.slice(0, 160),
        varianceTolerancePercent: INITIAL_SETTINGS.varianceTolerancePercent,
        autoApproveThreshold: INITIAL_SETTINGS.autoApproveThreshold,
        duplicateCheckEnabled: INITIAL_SETTINGS.duplicateCheckEnabled,
        requireManagerSignOffAbove: INITIAL_SETTINGS.requireManagerSignOffAbove,
        exportFormat: INITIAL_SETTINGS.exportFormat,
        autoNotifyOnException: Boolean(INITIAL_SETTINGS.autoNotifyOnException ?? true),
        defaultAccountManagerName: String(INITIAL_SETTINGS.defaultAccountManagerName || 'Priya Nair').slice(0, 120),
        defaultAccountManagerEmail: String(INITIAL_SETTINGS.defaultAccountManagerEmail || 'priya.nair@northstarops.io').slice(0, 160),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, settingsPath);
  }

  try {
    const invColl = collection(db, 'users', uid, 'invoices');
    const existingInvoices = await getDocs(invColl);
    const hasLegacyUsdSeed = existingInvoices.docs.some((d) => {
      const data = d.data();
      return d.id === 'inv-841' && Number(data.amount) === 14280.5;
    });

    if (existingInvoices.empty) {
      const batch = writeBatch(db);
      INITIAL_INVOICES.forEach((inv) => {
        const { safeId, payload } = buildInvoicePayload(uid, inv, true);
        batch.set(doc(db, 'users', uid, 'invoices', safeId), payload);
      });
      INITIAL_PURCHASE_ORDERS.forEach((po) => {
        const { safeId, payload } = buildPurchaseOrderPayload(uid, po);
        batch.set(doc(db, 'users', uid, 'purchaseOrders', safeId), payload);
      });
      INITIAL_AUDIT_LOGS.forEach((log) => {
        const { safeId, payload } = buildAuditLogPayload(uid, log);
        batch.set(doc(db, 'users', uid, 'auditLogs', safeId), payload);
      });
      INITIAL_NOTIFICATIONS.forEach((notif) => {
        const { safeId, payload } = buildNotificationPayload(uid, notif, true);
        batch.set(doc(db, 'users', uid, 'notifications', safeId), payload);
      });
      await batch.commit();
    } else if (hasLegacyUsdSeed) {
      const seedInvIds = new Set(INITIAL_INVOICES.map((i) => i.id));
      const legacyInvDocs = existingInvoices.docs.filter((d) => seedInvIds.has(d.id));
      await Promise.all(legacyInvDocs.map((d) => deleteDoc(d.ref)));

      const poColl = collection(db, 'users', uid, 'purchaseOrders');
      const existingPos = await getDocs(poColl);
      const seedPoIds = new Set(INITIAL_PURCHASE_ORDERS.map((p) => p.id));
      const legacyPoDocs = existingPos.docs.filter((d) => seedPoIds.has(d.id));
      await Promise.all(legacyPoDocs.map((d) => deleteDoc(d.ref)));

      const batch = writeBatch(db);
      INITIAL_INVOICES.forEach((inv) => {
        const { safeId, payload } = buildInvoicePayload(uid, inv, true);
        batch.set(doc(db, 'users', uid, 'invoices', safeId), payload);
      });
      INITIAL_PURCHASE_ORDERS.forEach((po) => {
        const { safeId, payload } = buildPurchaseOrderPayload(uid, po);
        batch.set(doc(db, 'users', uid, 'purchaseOrders', safeId), payload);
      });
      await batch.commit();

      const settingsRef = doc(db, 'users', uid, 'settings', 'preferences');
      const settingsSnap = await getDoc(settingsRef);
      if (settingsSnap.exists() && Number(settingsSnap.data().requireManagerSignOffAbove) === 5000) {
        await updateDoc(settingsRef, {
          requireManagerSignOffAbove: INITIAL_SETTINGS.requireManagerSignOffAbove,
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/invoices`);
  }
}

export function subscribeToUserWorkspace(
  uid: string,
  callbacks: {
    onInvoices: (items: Invoice[]) => void;
    onPurchaseOrders: (items: PurchaseOrder[]) => void;
    onAuditLogs: (items: AuditLogEntry[]) => void;
    onChatMessages: (items: ChatMessage[]) => void;
    onNotifications: (items: EmailNotificationRecord[]) => void;
    onSettings: (settings: WorkspaceSettings) => void;
  },
): () => void {
  const unsubscribers: Array<() => void> = [];

  const invoicesPath = `users/${uid}/invoices`;
  unsubscribers.push(
    onSnapshot(
      query(collection(db, 'users', uid, 'invoices'), orderBy('createdAt', 'desc')),
      (snapshot) => {
        const items: Invoice[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: String(data.id || d.id),
            invoiceNumber: String(data.invoiceNumber || ''),
            vendor: String(data.vendor || ''),
            invoiceDate: String(data.invoiceDate || ''),
            dueDate: String(data.dueDate || ''),
            poNumber: String(data.poNumber || ''),
            subtotal: Number(data.subtotal) || 0,
            gst: Number(data.gst) || 0,
            amount: Number(data.amount) || 0,
            poAmount: typeof data.poAmount === 'number' ? data.poAmount : undefined,
            paymentId: typeof data.paymentId === 'string' ? data.paymentId : undefined,
            status: data.status,
            exceptionCategory: data.exceptionCategory,
            ocrConfidence: Number(data.ocrConfidence) || 95,
            reviewerNote: typeof data.reviewerNote === 'string' ? data.reviewerNote : undefined,
            resolvedBy: typeof data.resolvedBy === 'string' ? data.resolvedBy : undefined,
            assignedManager: typeof data.assignedManager === 'string' ? data.assignedManager : undefined,
            assignedManagerEmail: typeof data.assignedManagerEmail === 'string' ? data.assignedManagerEmail : undefined,
            lineItems: Array.isArray(data.lineItems) ? data.lineItems : [],
          };
        });
        if (items.length > 0) {
          callbacks.onInvoices(items);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, invoicesPath);
      },
    ),
  );

  const poPath = `users/${uid}/purchaseOrders`;
  unsubscribers.push(
    onSnapshot(
      query(collection(db, 'users', uid, 'purchaseOrders'), orderBy('createdAt', 'desc')),
      (snapshot) => {
        const items: PurchaseOrder[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: String(data.id || d.id),
            poNumber: String(data.poNumber || ''),
            vendor: String(data.vendor || ''),
            issuedDate: String(data.issuedDate || ''),
            department: String(data.department || ''),
            authorizedAmount: Number(data.authorizedAmount) || 0,
            billedAmount: Number(data.billedAmount) || 0,
            status: data.status,
          };
        });
        if (items.length > 0) {
          callbacks.onPurchaseOrders(items);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, poPath);
      },
    ),
  );

  const auditPath = `users/${uid}/auditLogs`;
  unsubscribers.push(
    onSnapshot(
      query(collection(db, 'users', uid, 'auditLogs'), orderBy('createdAt', 'desc')),
      (snapshot) => {
        const items: AuditLogEntry[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: String(data.id || d.id),
            timestamp: String(data.timestamp || ''),
            invoiceId: String(data.invoiceId || ''),
            invoiceNumber: String(data.invoiceNumber || ''),
            vendor: String(data.vendor || ''),
            action: data.action,
            previousStatus: data.previousStatus,
            newStatus: data.newStatus,
            poNumber: typeof data.poNumber === 'string' ? data.poNumber : undefined,
            note: String(data.note || ''),
            actorName: String(data.actorName || ''),
            actorRole: data.actorRole,
          };
        });
        if (items.length > 0) {
          callbacks.onAuditLogs(items);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, auditPath);
      },
    ),
  );

  const chatPath = `users/${uid}/chatMessages`;
  unsubscribers.push(
    onSnapshot(
      query(collection(db, 'users', uid, 'chatMessages'), orderBy('createdAt', 'asc')),
      (snapshot) => {
        const items: ChatMessage[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: String(data.id || d.id),
            role: data.role,
            text: String(data.text || ''),
            modelUsed: typeof data.modelUsed === 'string' ? data.modelUsed : undefined,
            mode: data.mode,
            timestampLabel: String(data.timestampLabel || ''),
            groundingSources: Array.isArray(data.groundingSources) ? data.groundingSources : undefined,
          };
        });
        callbacks.onChatMessages(items);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, chatPath);
      },
    ),
  );

  const notificationsPath = `users/${uid}/notifications`;
  unsubscribers.push(
    onSnapshot(
      query(collection(db, 'users', uid, 'notifications'), orderBy('createdAt', 'desc')),
      (snapshot) => {
        const items: EmailNotificationRecord[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: String(data.id || d.id),
            invoiceId: String(data.invoiceId || ''),
            invoiceNumber: String(data.invoiceNumber || ''),
            vendor: String(data.vendor || ''),
            amount: Number(data.amount) || 0,
            triggerStatus: data.triggerStatus,
            recipientName: String(data.recipientName || ''),
            recipientEmail: String(data.recipientEmail || ''),
            subject: String(data.subject || ''),
            summaryText: String(data.summaryText || ''),
            deliveryChannel: data.deliveryChannel,
            deliveryStatus: data.deliveryStatus,
            triggeredBy: String(data.triggeredBy || ''),
            createdAtLabel: String(data.createdAtLabel || ''),
            sentAtLabel: typeof data.sentAtLabel === 'string' ? data.sentAtLabel : undefined,
            gmailMessageId: typeof data.gmailMessageId === 'string' ? data.gmailMessageId : undefined,
            errorMessage: typeof data.errorMessage === 'string' ? data.errorMessage : undefined,
          };
        });
        if (items.length > 0) {
          callbacks.onNotifications(items);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, notificationsPath);
      },
    ),
  );

  const settingsPath = `users/${uid}/settings/preferences`;
  unsubscribers.push(
    onSnapshot(
      doc(db, 'users', uid, 'settings', 'preferences'),
      (snapshot) => {
        if (snapshot.exists()) {
          const data = snapshot.data();
          callbacks.onSettings({
            organizationName: String(data.organizationName || INITIAL_SETTINGS.organizationName),
            varianceTolerancePercent: Number(data.varianceTolerancePercent) ?? INITIAL_SETTINGS.varianceTolerancePercent,
            autoApproveThreshold: Number(data.autoApproveThreshold) ?? INITIAL_SETTINGS.autoApproveThreshold,
            duplicateCheckEnabled: Boolean(data.duplicateCheckEnabled),
            requireManagerSignOffAbove: Number(data.requireManagerSignOffAbove) ?? INITIAL_SETTINGS.requireManagerSignOffAbove,
            exportFormat: data.exportFormat === 'excel-csv' ? 'excel-csv' : 'csv',
            autoNotifyOnException:
              typeof data.autoNotifyOnException === 'boolean'
                ? data.autoNotifyOnException
                : INITIAL_SETTINGS.autoNotifyOnException,
            defaultAccountManagerName:
              typeof data.defaultAccountManagerName === 'string'
                ? data.defaultAccountManagerName
                : INITIAL_SETTINGS.defaultAccountManagerName,
            defaultAccountManagerEmail:
              typeof data.defaultAccountManagerEmail === 'string'
                ? data.defaultAccountManagerEmail
                : INITIAL_SETTINGS.defaultAccountManagerEmail,
          });
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, settingsPath);
      },
    ),
  );

  return () => {
    unsubscribers.forEach((u) => u());
  };
}

export async function createInvoiceInFirestore(uid: string, invoice: Invoice): Promise<void> {
  const { safeId, payload } = buildInvoicePayload(uid, invoice, true);
  const path = `users/${uid}/invoices/${safeId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'invoices', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateInvoiceResolutionInFirestore(uid: string, invoice: Invoice): Promise<void> {
  const safeId = sanitizeId(invoice.id, 'inv');
  const path = `users/${uid}/invoices/${safeId}`;
  try {
    const updateData: Record<string, unknown> = {
      status: invoice.status,
      poNumber: String(invoice.poNumber || '').slice(0, 80),
      reviewerNote: String(invoice.reviewerNote || '').slice(0, 1000),
      resolvedBy: String(invoice.resolvedBy || 'Workspace Reviewer').slice(0, 120),
      updatedAt: serverTimestamp(),
    };
    if (invoice.assignedManager) {
      updateData.assignedManager = String(invoice.assignedManager).slice(0, 120);
    }
    if (invoice.assignedManagerEmail && invoice.assignedManagerEmail.trim().length >= 3) {
      updateData.assignedManagerEmail = String(invoice.assignedManagerEmail).trim().slice(0, 160);
    }
    if (invoice.exceptionCategory) {
      updateData.exceptionCategory = invoice.exceptionCategory;
    } else {
      updateData.exceptionCategory = deleteField();
    }
    await updateDoc(doc(db, 'users', uid, 'invoices', safeId), updateData);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createAuditLogInFirestore(uid: string, entry: AuditLogEntry): Promise<void> {
  const { safeId, payload } = buildAuditLogPayload(uid, entry);
  const path = `users/${uid}/auditLogs/${safeId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'auditLogs', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function createPurchaseOrderInFirestore(uid: string, po: PurchaseOrder): Promise<void> {
  const { safeId, payload } = buildPurchaseOrderPayload(uid, po);
  const path = `users/${uid}/purchaseOrders/${safeId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'purchaseOrders', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveInvoicesBatchToFirestore(uid: string, invoices: Invoice[], auditLogs: AuditLogEntry[]): Promise<void> {
  const path = `users/${uid}/invoices`;
  try {
    const batch = writeBatch(db);
    invoices.slice(0, 200).forEach((inv) => {
      const { safeId, payload } = buildInvoicePayload(uid, inv, true);
      batch.set(doc(db, 'users', uid, 'invoices', safeId), payload);
    });
    auditLogs.slice(0, 200).forEach((entry) => {
      const { safeId, payload } = buildAuditLogPayload(uid, entry);
      batch.set(doc(db, 'users', uid, 'auditLogs', safeId), payload);
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function savePurchaseOrdersBatchToFirestore(uid: string, pos: PurchaseOrder[]): Promise<void> {
  const path = `users/${uid}/purchaseOrders`;
  try {
    const batch = writeBatch(db);
    pos.slice(0, 200).forEach((po) => {
      const { safeId, payload } = buildPurchaseOrderPayload(uid, po);
      batch.set(doc(db, 'users', uid, 'purchaseOrders', safeId), payload);
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveChatMessageInFirestore(uid: string, message: ChatMessage): Promise<void> {
  const safeId = sanitizeId(message.id, 'msg');
  const path = `users/${uid}/chatMessages/${safeId}`;
  try {
    const payload: Record<string, unknown> = {
      id: safeId,
      ownerUid: uid,
      role: message.role,
      text: String(message.text || '').slice(0, 8000),
      mode: message.mode,
      timestampLabel: String(message.timestampLabel || '').slice(0, 64),
      createdAt: serverTimestamp(),
    };
    if (message.modelUsed) {
      payload.modelUsed = String(message.modelUsed).slice(0, 64);
    }
    if (message.groundingSources && message.groundingSources.length > 0) {
      payload.groundingSources = message.groundingSources.slice(0, 10).map((s) => ({
        title: String(s.title || 'Web Source').slice(0, 200),
        uri: String(s.uri || '').slice(0, 500),
      }));
    }
    await setDoc(doc(db, 'users', uid, 'chatMessages', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function clearChatMessagesInFirestore(uid: string): Promise<void> {
  const path = `users/${uid}/chatMessages`;
  try {
    const snap = await getDocs(collection(db, 'users', uid, 'chatMessages'));
    await Promise.all(snap.docs.map((d) => deleteDoc(d.ref)));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createNotificationInFirestore(
  uid: string,
  notification: EmailNotificationRecord,
): Promise<void> {
  const { safeId, payload } = buildNotificationPayload(uid, notification, true);
  const path = `users/${uid}/notifications/${safeId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'notifications', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateNotificationInFirestore(
  uid: string,
  notification: EmailNotificationRecord,
): Promise<void> {
  const safeId = sanitizeId(notification.id, 'notif');
  const path = `users/${uid}/notifications/${safeId}`;
  try {
    const updateData: Record<string, unknown> = {
      deliveryChannel: notification.deliveryChannel,
      deliveryStatus: notification.deliveryStatus,
      recipientName: String(notification.recipientName || 'Account Manager').slice(0, 120),
      recipientEmail: String(notification.recipientEmail || 'manager@northstarops.io').trim().slice(0, 160),
      updatedAt: serverTimestamp(),
    };
    if (notification.sentAtLabel) {
      updateData.sentAtLabel = String(notification.sentAtLabel).slice(0, 64);
    }
    if (notification.gmailMessageId) {
      updateData.gmailMessageId = String(notification.gmailMessageId).slice(0, 128);
    }
    if (notification.errorMessage) {
      updateData.errorMessage = String(notification.errorMessage).slice(0, 500);
    } else {
      updateData.errorMessage = deleteField();
    }
    await updateDoc(doc(db, 'users', uid, 'notifications', safeId), updateData);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveSettingsInFirestore(uid: string, settings: WorkspaceSettings): Promise<void> {
  const path = `users/${uid}/settings/preferences`;
  try {
    const updateData: Record<string, unknown> = {
      organizationName: String(settings.organizationName).slice(0, 160),
      varianceTolerancePercent: Number(settings.varianceTolerancePercent),
      autoApproveThreshold: Number(settings.autoApproveThreshold),
      duplicateCheckEnabled: Boolean(settings.duplicateCheckEnabled),
      requireManagerSignOffAbove: Number(settings.requireManagerSignOffAbove),
      exportFormat: settings.exportFormat === 'excel-csv' ? 'excel-csv' : 'csv',
      autoNotifyOnException: Boolean(settings.autoNotifyOnException ?? true),
      updatedAt: serverTimestamp(),
    };
    if (settings.defaultAccountManagerName) {
      updateData.defaultAccountManagerName = String(settings.defaultAccountManagerName).slice(0, 120);
    }
    if (settings.defaultAccountManagerEmail && settings.defaultAccountManagerEmail.trim().length >= 3) {
      updateData.defaultAccountManagerEmail = String(settings.defaultAccountManagerEmail).trim().slice(0, 160);
    }
    await updateDoc(doc(db, 'users', uid, 'settings', 'preferences'), updateData);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
