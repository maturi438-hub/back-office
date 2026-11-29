export type AppRoute = 'landing' | 'login' | 'dashboard';

export type DashboardTab =
  | 'overview'
  | 'invoice-processing'
  | 'upload-documents'
  | 'reconciliation'
  | 'purchase-orders'
  | 'payments'
  | 'exceptions'
  | 'notifications'
  | 'reports'
  | 'google-sheets'
  | 'audit-log'
  | 'ai-copilot'
  | 'user-management'
  | 'settings';

export type InvoiceStatus =
  | 'Matched'
  | 'Mismatch'
  | 'Duplicate'
  | 'Missing PO'
  | 'Low OCR'
  | 'Exception'
  | 'Pending Reconciliation';

export type ExceptionCategory =
  | 'Amount Mismatch'
  | 'Missing Purchase Order'
  | 'Duplicate Invoice Number'
  | 'Low OCR Confidence'
  | 'Manual Escalation'
  | 'Pending Reconciliation';

export type UserRole = 'Admin' | 'Finance Manager' | 'Employee';

export type MemberStatus = 'Active' | 'Invited' | 'Suspended';

export interface LineItem {
  description: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  vendor: string;
  invoiceDate: string;
  dueDate: string;
  poNumber: string;
  subtotal: number;
  gst: number;
  amount: number;
  poAmount?: number;
  paymentId?: string;
  status: InvoiceStatus;
  exceptionCategory?: ExceptionCategory;
  ocrConfidence: number;
  reviewerNote?: string;
  resolvedBy?: string;
  assignedManager?: string;
  assignedManagerEmail?: string;
  lineItems: LineItem[];
}

export interface PurchaseOrder {
  id: string;
  poNumber: string;
  vendor: string;
  issuedDate: string;
  department: string;
  authorizedAmount: number;
  billedAmount: number;
  status: 'Open' | 'Matched' | 'Variance' | 'Closed';
}

export interface PaymentRecord {
  id: string;
  paymentRef: string;
  vendor: string;
  invoiceNumber: string;
  poNumber: string;
  paymentDate: string;
  method: 'NEFT/RTGS Wire' | 'ACH Wire' | 'Corporate Card' | 'SEPA Transfer';
  amount: number;
  status: 'Settled' | 'Pending Approval' | 'Held';
}

export interface TeamMember {
  id: string;
  name: string;
  email: string;
  initials: string;
  role: UserRole;
  status: MemberStatus;
  lastActive: string;
}

export interface WorkspaceSettings {
  organizationName: string;
  varianceTolerancePercent: number;
  autoApproveThreshold: number;
  duplicateCheckEnabled: boolean;
  requireManagerSignOffAbove: number;
  exportFormat: 'csv' | 'excel-csv';
  autoNotifyOnException?: boolean;
  defaultAccountManagerName?: string;
  defaultAccountManagerEmail?: string;
}

export interface SessionUser {
  name: string;
  email: string;
  initials: string;
  role: UserRole;
  organization: string;
}

export type AuditActionType =
  | 'Approved & Matched'
  | 'Status Changed'
  | 'Duplicate Flagged'
  | 'Note Updated'
  | 'Invoice Extracted'
  | 'Sheet Imported';

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  invoiceId: string;
  invoiceNumber: string;
  vendor: string;
  action: AuditActionType;
  previousStatus?: InvoiceStatus;
  newStatus: InvoiceStatus;
  poNumber?: string;
  note: string;
  actorName: string;
  actorRole: UserRole | 'AI Pipeline';
}

export type NotificationTriggerStatus = 'Exception' | 'Pending Reconciliation';
export type NotificationDeliveryChannel = 'gmail' | 'smtp' | 'in-app-queue';
export type NotificationDeliveryStatus = 'Sent' | 'Pending Confirmation' | 'Failed' | 'Queued';

export interface EmailNotificationRecord {
  id: string;
  invoiceId: string;
  invoiceNumber: string;
  vendor: string;
  amount: number;
  triggerStatus: NotificationTriggerStatus;
  recipientName: string;
  recipientEmail: string;
  subject: string;
  summaryText: string;
  deliveryChannel: NotificationDeliveryChannel;
  deliveryStatus: NotificationDeliveryStatus;
  triggeredBy: string;
  createdAtLabel: string;
  sentAtLabel?: string;
  gmailMessageId?: string;
  errorMessage?: string;
}

export type ChatMode = 'general' | 'fast' | 'search' | 'deep';

export interface GroundingSource {
  title: string;
  uri: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  modelUsed?: string;
  mode: ChatMode;
  timestampLabel: string;
  groundingSources?: GroundingSource[];
}
