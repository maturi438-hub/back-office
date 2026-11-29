import type {
  AuditLogEntry,
  ChatMode,
  EmailNotificationRecord,
  GroundingSource,
  Invoice,
  InvoiceStatus,
  MemberStatus,
  NotificationDeliveryChannel,
  NotificationDeliveryStatus,
  PaymentRecord,
  PurchaseOrder,
  SessionUser,
  TeamMember,
  UserRole,
  WorkspaceSettings,
} from '../types';

export interface WorkspacePayload {
  invoices: Invoice[];
  purchaseOrders: PurchaseOrder[];
  payments: PaymentRecord[];
  members: TeamMember[];
  auditLogs: AuditLogEntry[];
  notifications: EmailNotificationRecord[];
  settings: WorkspaceSettings;
}

export interface AuthResponse {
  token: string;
  user: SessionUser;
}

async function apiRequest<T>(
  url: string,
  options: {
    method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    token?: string | null;
    body?: unknown;
  } = {},
): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  const res = await fetch(url, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export function loginWithPassword(email: string, password: string): Promise<AuthResponse> {
  return apiRequest<AuthResponse>('/api/auth/login', {
    method: 'POST',
    body: { email, password },
  });
}

export function registerWorkspace(data: {
  name: string;
  organization: string;
  email: string;
  password: string;
}): Promise<AuthResponse> {
  return apiRequest<AuthResponse>('/api/auth/register', {
    method: 'POST',
    body: data,
  });
}

export function loginDemoWorkspace(): Promise<AuthResponse> {
  return apiRequest<AuthResponse>('/api/auth/demo', {
    method: 'POST',
  });
}

export function loginWithGoogleToken(idToken: string): Promise<AuthResponse> {
  return apiRequest<AuthResponse>('/api/auth/google', {
    method: 'POST',
    body: { idToken },
  });
}

export function fetchWorkspace(token: string): Promise<WorkspacePayload> {
  return apiRequest<WorkspacePayload>('/api/workspace', { token });
}

export function createInvoiceApi(
  token: string,
  invoice: Partial<Invoice>,
): Promise<{ invoice: Invoice; auditEntry: AuditLogEntry }> {
  return apiRequest<{ invoice: Invoice; auditEntry: AuditLogEntry }>('/api/invoices', {
    method: 'POST',
    token,
    body: invoice,
  });
}

export function importInvoicesBatchApi(
  token: string,
  invoices: Invoice[],
): Promise<{ invoices: Invoice[]; auditEntries: AuditLogEntry[] }> {
  return apiRequest<{ invoices: Invoice[]; auditEntries: AuditLogEntry[] }>('/api/invoices/batch', {
    method: 'POST',
    token,
    body: { invoices },
  });
}

export function resolveInvoiceApi(
  token: string,
  id: string,
  payload: {
    status: InvoiceStatus;
    poNumber: string;
    note: string;
    assignedManager?: string;
    assignedManagerEmail?: string;
  },
): Promise<{ invoice: Invoice; auditEntry: AuditLogEntry; notification?: EmailNotificationRecord }> {
  return apiRequest<{ invoice: Invoice; auditEntry: AuditLogEntry; notification?: EmailNotificationRecord }>(
    `/api/invoices/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      token,
      body: payload,
    },
  );
}

export function updateNotificationApi(
  token: string,
  id: string,
  payload: Partial<{
    deliveryChannel: NotificationDeliveryChannel;
    deliveryStatus: NotificationDeliveryStatus;
    sentAtLabel: string;
    gmailMessageId: string;
    errorMessage: string;
    recipientName: string;
    recipientEmail: string;
  }>,
): Promise<{ notification: EmailNotificationRecord }> {
  return apiRequest<{ notification: EmailNotificationRecord }>(`/api/notifications/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    token,
    body: payload,
  });
}

export function dispatchNotificationSmtpApi(
  token: string,
  id: string,
): Promise<{ notification: EmailNotificationRecord }> {
  return apiRequest<{ notification: EmailNotificationRecord }>(
    `/api/notifications/${encodeURIComponent(id)}/dispatch-smtp`,
    {
      method: 'POST',
      token,
    },
  );
}

export function createPurchaseOrderApi(
  token: string,
  payload: { vendor: string; department: string; authorizedAmount: number },
): Promise<{ purchaseOrder: PurchaseOrder }> {
  return apiRequest<{ purchaseOrder: PurchaseOrder }>('/api/purchase-orders', {
    method: 'POST',
    token,
    body: payload,
  });
}

export function importPurchaseOrdersBatchApi(
  token: string,
  purchaseOrders: PurchaseOrder[],
): Promise<{ purchaseOrders: PurchaseOrder[] }> {
  return apiRequest<{ purchaseOrders: PurchaseOrder[] }>('/api/purchase-orders/batch', {
    method: 'POST',
    token,
    body: { purchaseOrders },
  });
}

export function inviteMemberApi(
  token: string,
  email: string,
  role: UserRole,
): Promise<{ member: TeamMember }> {
  return apiRequest<{ member: TeamMember }>('/api/members/invite', {
    method: 'POST',
    token,
    body: { email, role },
  });
}

export function updateMemberApi(
  token: string,
  id: string,
  updates: Partial<{ role: UserRole; status: MemberStatus }>,
): Promise<{ member: TeamMember }> {
  return apiRequest<{ member: TeamMember }>(`/api/members/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    token,
    body: updates,
  });
}

export function resendInviteApi(token: string, id: string): Promise<{ ok: boolean; member: TeamMember }> {
  return apiRequest<{ ok: boolean; member: TeamMember }>(`/api/members/${encodeURIComponent(id)}/resend`, {
    method: 'POST',
    token,
  });
}

export function saveSettingsApi(
  token: string,
  settings: WorkspaceSettings,
): Promise<{ settings: WorkspaceSettings }> {
  return apiRequest<{ settings: WorkspaceSettings }>('/api/settings', {
    method: 'PUT',
    token,
    body: settings,
  });
}

export function resetWorkspaceApi(token: string): Promise<WorkspacePayload> {
  return apiRequest<WorkspacePayload>('/api/workspace/reset', {
    method: 'POST',
    token,
  });
}

export function submitSalesInquiryApi(payload: {
  name: string;
  email: string;
  company: string;
  volume: string;
}): Promise<{ inquiry: { id: string } }> {
  return apiRequest<{ inquiry: { id: string } }>('/api/sales-inquiry', {
    method: 'POST',
    body: payload,
  });
}

export function sendChatApi(
  token: string,
  payload: {
    message: string;
    mode: ChatMode;
    history: Array<{ role: 'user' | 'assistant'; text: string }>;
    workspaceSummary?: string;
  },
): Promise<{ reply: string; modelUsed: string; groundingSources: GroundingSource[] }> {
  return apiRequest<{ reply: string; modelUsed: string; groundingSources: GroundingSource[] }>('/api/chat', {
    method: 'POST',
    token,
    body: payload,
  });
}

export function transcribeAudioApi(
  token: string,
  payload: { base64Audio: string; mimeType: string },
): Promise<{ transcript: string; modelUsed: string }> {
  return apiRequest<{ transcript: string; modelUsed: string }>('/api/transcribe-audio', {
    method: 'POST',
    token,
    body: payload,
  });
}

export function lookupVendorApi(
  token: string,
  payload: { vendor: string; invoiceNumber?: string; amount?: number },
): Promise<{ summary: string; groundingSources: GroundingSource[]; modelUsed: string }> {
  return apiRequest<{ summary: string; groundingSources: GroundingSource[]; modelUsed: string }>(
    '/api/vendor-lookup',
    {
      method: 'POST',
      token,
      body: payload,
    },
  );
}

