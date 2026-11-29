import type {
  AuditLogEntry,
  EmailNotificationRecord,
  Invoice,
  PaymentRecord,
  PurchaseOrder,
  SessionUser,
  TeamMember,
  WorkspaceSettings,
} from '../types.ts';

export const DEFAULT_SESSION_USER: SessionUser = {
  name: 'Elena Chen',
  email: 'elena.chen@northstarops.io',
  initials: 'EC',
  role: 'Finance Manager',
  organization: 'Northstar Operations Inc.',
};

export const INITIAL_INVOICES: Invoice[] = [
  {
    id: 'inv-841',
    invoiceNumber: 'INV-2026-0841',
    vendor: 'Northstar Logistics Inc.',
    invoiceDate: 'Nov 28, 2026',
    dueDate: 'Dec 28, 2026',
    poNumber: 'PO-2026-4102',
    subtotal: 1030000.0,
    gst: 185400.0,
    amount: 1215400.0,
    poAmount: 1215400.0,
    paymentId: 'PAY-9921',
    status: 'Matched',
    ocrConfidence: 99,
    assignedManager: 'Elena Chen',
    assignedManagerEmail: 'elena.chen@northstarops.io',
    lineItems: [
      { description: 'Cross-border Freight Allocation (West Corridor)', quantity: 14, unitPrice: 66300.0, total: 928200.0 },
      { description: 'Cold-Chain Handling Surcharge', quantity: 1, unitPrice: 101800.0, total: 101800.0 },
    ],
  },
  {
    id: 'inv-840',
    invoiceNumber: 'INV-2026-0840',
    vendor: 'Apex Cloud Services',
    invoiceDate: 'Nov 27, 2026',
    dueDate: 'Dec 27, 2026',
    poNumber: 'PO-2026-4098',
    subtotal: 645000.0,
    gst: 116100.0,
    amount: 761100.0,
    poAmount: 715000.0,
    paymentId: 'PAY-9918',
    status: 'Mismatch',
    exceptionCategory: 'Amount Mismatch',
    ocrConfidence: 97,
    assignedManager: 'Priya Nair',
    assignedManagerEmail: 'priya.nair@northstarops.io',
    reviewerNote: 'Invoice exceeds PO-2026-4098 by ₹46,100.00 due to unapproved compute burst.',
    lineItems: [
      { description: 'Production GPU Cluster Reservation (Nov)', quantity: 1, unitPrice: 595000.0, total: 595000.0 },
      { description: 'Egress & Snapshot Storage Overage', quantity: 1, unitPrice: 50000.0, total: 50000.0 },
    ],
  },
  {
    id: 'inv-839',
    invoiceNumber: 'INV-2026-0839',
    vendor: 'Meridian Freight Co.',
    invoiceDate: 'Nov 27, 2026',
    dueDate: 'Dec 27, 2026',
    poNumber: 'PO-2026-4081',
    subtotal: 332000.0,
    gst: 59760.0,
    amount: 391760.0,
    poAmount: 391760.0,
    status: 'Duplicate',
    exceptionCategory: 'Duplicate Invoice Number',
    ocrConfidence: 98,
    assignedManager: 'Marcus Vance',
    assignedManagerEmail: 'marcus.vance@northstarops.io',
    reviewerNote: 'Matches INV-2026-0812 settled on Nov 19, 2026 for identical line items.',
    lineItems: [
      { description: 'Container Drayage & Port Clearance', quantity: 5, unitPrice: 66400.0, total: 332000.0 },
    ],
  },
  {
    id: 'inv-838',
    invoiceNumber: 'INV-2026-0838',
    vendor: 'Pacific Hardware Supply',
    invoiceDate: 'Nov 26, 2026',
    dueDate: 'Dec 26, 2026',
    poNumber: 'PO-2026-4076',
    subtotal: 225000.0,
    gst: 40500.0,
    amount: 265500.0,
    poAmount: 265500.0,
    paymentId: 'PAY-9912',
    status: 'Matched',
    ocrConfidence: 96,
    assignedManager: 'Elena Chen',
    assignedManagerEmail: 'elena.chen@northstarops.io',
    lineItems: [
      { description: 'Industrial Barcode Scanners (Model BX-4)', quantity: 15, unitPrice: 15000.0, total: 225000.0 },
    ],
  },
  {
    id: 'inv-837',
    invoiceNumber: 'INV-2026-0837',
    vendor: 'Vertex Consulting Group',
    invoiceDate: 'Nov 26, 2026',
    dueDate: 'Dec 26, 2026',
    poNumber: '',
    subtotal: 828000.0,
    gst: 149040.0,
    amount: 977040.0,
    status: 'Missing PO',
    exceptionCategory: 'Missing Purchase Order',
    ocrConfidence: 95,
    assignedManager: 'Priya Nair',
    assignedManagerEmail: 'priya.nair@northstarops.io',
    reviewerNote: 'No purchase order reference detected on PDF header.',
    lineItems: [
      { description: 'Q4 SOX Compliance & Internal Controls Audit', quantity: 40, unitPrice: 20700.0, total: 828000.0 },
    ],
  },
  {
    id: 'inv-836',
    invoiceNumber: 'INV-2026-0836',
    vendor: 'Harbor Packaging Systems',
    invoiceDate: 'Nov 25, 2026',
    dueDate: 'Dec 25, 2026',
    poNumber: 'PO-2026-4069',
    subtotal: 445200.0,
    gst: 80136.0,
    amount: 525336.0,
    poAmount: 525336.0,
    paymentId: 'PAY-9904',
    status: 'Matched',
    ocrConfidence: 99,
    assignedManager: 'Elena Chen',
    assignedManagerEmail: 'elena.chen@northstarops.io',
    lineItems: [
      { description: 'Corrugated Shipping Cartons (Pallet x24)', quantity: 24, unitPrice: 18550.0, total: 445200.0 },
    ],
  },
  {
    id: 'inv-835',
    invoiceNumber: 'INV-2026-0835',
    vendor: 'Cascade Energy Partners',
    invoiceDate: 'Nov 24, 2026',
    dueDate: 'Dec 24, 2026',
    poNumber: 'PO-2026-4054',
    subtotal: 273000.0,
    gst: 49140.0,
    amount: 322140.0,
    poAmount: 322140.0,
    status: 'Low OCR',
    exceptionCategory: 'Low OCR Confidence',
    ocrConfidence: 78,
    assignedManager: 'Priya Nair',
    assignedManagerEmail: 'priya.nair@northstarops.io',
    reviewerNote: 'Scanned thermal receipt had 78% OCR confidence on unit rate column.',
    lineItems: [
      { description: 'Warehouse Facility Peak Grid Usage (Nov)', quantity: 1, unitPrice: 273000.0, total: 273000.0 },
    ],
  },
  {
    id: 'inv-834',
    invoiceNumber: 'INV-2026-0834',
    vendor: 'Atlas Security Systems',
    invoiceDate: 'Nov 23, 2026',
    dueDate: 'Dec 23, 2026',
    poNumber: 'PO-2026-4048',
    subtotal: 533000.0,
    gst: 95940.0,
    amount: 628940.0,
    poAmount: 586500.0,
    status: 'Mismatch',
    exceptionCategory: 'Amount Mismatch',
    ocrConfidence: 94,
    assignedManager: 'Marcus Vance',
    assignedManagerEmail: 'marcus.vance@northstarops.io',
    reviewerNote: 'On-site badge reader installation surcharge (₹42,440.00) not in original PO.',
    lineItems: [
      { description: '24/7 Perimeter Monitoring Retainer', quantity: 1, unitPrice: 495000.0, total: 495000.0 },
      { description: 'Hardware Calibration Fee', quantity: 1, unitPrice: 38000.0, total: 38000.0 },
    ],
  },
];

export const INITIAL_PURCHASE_ORDERS: PurchaseOrder[] = [
  { id: 'po-1', poNumber: 'PO-2026-4102', vendor: 'Northstar Logistics Inc.', issuedDate: 'Nov 12, 2026', department: 'Supply Chain', authorizedAmount: 1215400.0, billedAmount: 1215400.0, status: 'Matched' },
  { id: 'po-2', poNumber: 'PO-2026-4098', vendor: 'Apex Cloud Services', issuedDate: 'Nov 10, 2026', department: 'Infrastructure', authorizedAmount: 715000.0, billedAmount: 761100.0, status: 'Variance' },
  { id: 'po-3', poNumber: 'PO-2026-4081', vendor: 'Meridian Freight Co.', issuedDate: 'Nov 04, 2026', department: 'Logistics', authorizedAmount: 391760.0, billedAmount: 391760.0, status: 'Matched' },
  { id: 'po-4', poNumber: 'PO-2026-4076', vendor: 'Pacific Hardware Supply', issuedDate: 'Nov 02, 2026', department: 'Warehouse Ops', authorizedAmount: 265500.0, billedAmount: 265500.0, status: 'Matched' },
  { id: 'po-5', poNumber: 'PO-2026-4069', vendor: 'Harbor Packaging Systems', issuedDate: 'Oct 29, 2026', department: 'Fulfillment', authorizedAmount: 525336.0, billedAmount: 525336.0, status: 'Matched' },
  { id: 'po-6', poNumber: 'PO-2026-4054', vendor: 'Cascade Energy Partners', issuedDate: 'Oct 22, 2026', department: 'Facilities', authorizedAmount: 322140.0, billedAmount: 322140.0, status: 'Open' },
  { id: 'po-7', poNumber: 'PO-2026-4048', vendor: 'Atlas Security Systems', issuedDate: 'Oct 18, 2026', department: 'Facilities', authorizedAmount: 586500.0, billedAmount: 628940.0, status: 'Variance' },
];

export const INITIAL_PAYMENTS: PaymentRecord[] = [
  { id: 'pay-1', paymentRef: 'PAY-9921', vendor: 'Northstar Logistics Inc.', invoiceNumber: 'INV-2026-0841', poNumber: 'PO-2026-4102', paymentDate: 'Nov 28, 2026', method: 'NEFT/RTGS Wire', amount: 1215400.0, status: 'Settled' },
  { id: 'pay-2', paymentRef: 'PAY-9918', vendor: 'Apex Cloud Services', invoiceNumber: 'INV-2026-0840', poNumber: 'PO-2026-4098', paymentDate: 'Nov 27, 2026', method: 'Corporate Card', amount: 715000.0, status: 'Held' },
  { id: 'pay-3', paymentRef: 'PAY-9912', vendor: 'Pacific Hardware Supply', invoiceNumber: 'INV-2026-0838', poNumber: 'PO-2026-4076', paymentDate: 'Nov 26, 2026', method: 'NEFT/RTGS Wire', amount: 265500.0, status: 'Settled' },
  { id: 'pay-4', paymentRef: 'PAY-9904', vendor: 'Harbor Packaging Systems', invoiceNumber: 'INV-2026-0836', poNumber: 'PO-2026-4069', paymentDate: 'Nov 25, 2026', method: 'NEFT/RTGS Wire', amount: 525336.0, status: 'Settled' },
  { id: 'pay-5', paymentRef: 'PAY-9897', vendor: 'Meridian Freight Co.', invoiceNumber: 'INV-2026-0812', poNumber: 'PO-2026-4081', paymentDate: 'Nov 19, 2026', method: 'NEFT/RTGS Wire', amount: 391760.0, status: 'Settled' },
];

export const INITIAL_TEAM_MEMBERS: TeamMember[] = [
  {
    id: 'usr-1',
    name: 'Marcus Vance',
    email: 'marcus.vance@northstarops.io',
    initials: 'MV',
    role: 'Admin',
    status: 'Active',
    lastActive: 'Nov 28, 2026',
  },
  {
    id: 'usr-2',
    name: 'Elena Chen',
    email: 'elena.chen@northstarops.io',
    initials: 'EC',
    role: 'Finance Manager',
    status: 'Active',
    lastActive: 'Nov 28, 2026',
  },
  {
    id: 'usr-3',
    name: 'Priya Nair',
    email: 'priya.nair@northstarops.io',
    initials: 'PN',
    role: 'Finance Manager',
    status: 'Active',
    lastActive: 'Nov 27, 2026',
  },
  {
    id: 'usr-4',
    name: 'David Kim',
    email: 'david.kim@northstarops.io',
    initials: 'DK',
    role: 'Employee',
    status: 'Active',
    lastActive: 'Nov 26, 2026',
  },
  {
    id: 'usr-5',
    name: 'Sarah Jenkins',
    email: 'sarah.jenkins@northstarops.io',
    initials: 'SJ',
    role: 'Employee',
    status: 'Invited',
    lastActive: 'Pending',
  },
];

export const INITIAL_SETTINGS: WorkspaceSettings = {
  organizationName: 'Northstar Operations Inc.',
  varianceTolerancePercent: 2.0,
  autoApproveThreshold: 92,
  duplicateCheckEnabled: true,
  requireManagerSignOffAbove: 425000,
  exportFormat: 'csv',
  autoNotifyOnException: true,
  defaultAccountManagerName: 'Priya Nair',
  defaultAccountManagerEmail: 'priya.nair@northstarops.io',
};

export const PROCESSING_TREND_POINTS = [
  { date: 'Nov 15', processed: 84, matched: 78 },
  { date: 'Nov 16', processed: 92, matched: 85 },
  { date: 'Nov 17', processed: 89, matched: 83 },
  { date: 'Nov 18', processed: 108, matched: 99 },
  { date: 'Nov 19', processed: 101, matched: 94 },
  { date: 'Nov 20', processed: 116, matched: 109 },
  { date: 'Nov 21', processed: 111, matched: 105 },
  { date: 'Nov 22', processed: 124, matched: 117 },
  { date: 'Nov 23', processed: 119, matched: 112 },
  { date: 'Nov 24', processed: 132, matched: 125 },
  { date: 'Nov 25', processed: 128, matched: 120 },
  { date: 'Nov 26', processed: 138, matched: 131 },
  { date: 'Nov 27', processed: 135, matched: 127 },
  { date: 'Nov 28', processed: 144, matched: 137 },
];

export const MONTHLY_RECONCILIATION = [
  { month: 'Jun', matchedPct: 52, exceptionPct: 14, matchedCount: 980, exceptionCount: 92 },
  { month: 'Jul', matchedPct: 58, exceptionPct: 12, matchedCount: 1090, exceptionCount: 84 },
  { month: 'Aug', matchedPct: 66, exceptionPct: 10, matchedCount: 1185, exceptionCount: 72 },
  { month: 'Sep', matchedPct: 72, exceptionPct: 8, matchedCount: 1260, exceptionCount: 61 },
  { month: 'Oct', matchedPct: 78, exceptionPct: 7, matchedCount: 1325, exceptionCount: 54 },
  { month: 'Nov', matchedPct: 86, exceptionPct: 5, matchedCount: 1394, exceptionCount: 42 },
];

export interface DailyStatusTrendPoint {
  date: string;
  matched: number;
  mismatch: number;
  missingPo: number;
  duplicate: number;
  lowOcr: number;
}

export const THIRTY_DAY_STATUS_TRENDS: DailyStatusTrendPoint[] = [
  { date: 'Oct 30', matched: 38, mismatch: 4, missingPo: 2, duplicate: 1, lowOcr: 1 },
  { date: 'Oct 31', matched: 42, mismatch: 3, missingPo: 3, duplicate: 0, lowOcr: 1 },
  { date: 'Nov 01', matched: 36, mismatch: 2, missingPo: 2, duplicate: 0, lowOcr: 0 },
  { date: 'Nov 02', matched: 40, mismatch: 3, missingPo: 1, duplicate: 1, lowOcr: 1 },
  { date: 'Nov 03', matched: 45, mismatch: 4, missingPo: 2, duplicate: 0, lowOcr: 0 },
  { date: 'Nov 04', matched: 49, mismatch: 3, missingPo: 2, duplicate: 0, lowOcr: 1 },
  { date: 'Nov 05', matched: 47, mismatch: 2, missingPo: 1, duplicate: 1, lowOcr: 0 },
  { date: 'Nov 06', matched: 51, mismatch: 3, missingPo: 2, duplicate: 0, lowOcr: 1 },
  { date: 'Nov 07', matched: 46, mismatch: 2, missingPo: 1, duplicate: 0, lowOcr: 0 },
  { date: 'Nov 08', matched: 41, mismatch: 2, missingPo: 1, duplicate: 0, lowOcr: 1 },
  { date: 'Nov 09', matched: 44, mismatch: 3, missingPo: 2, duplicate: 0, lowOcr: 0 },
  { date: 'Nov 10', matched: 53, mismatch: 3, missingPo: 1, duplicate: 1, lowOcr: 0 },
  { date: 'Nov 11', matched: 56, mismatch: 2, missingPo: 2, duplicate: 0, lowOcr: 1 },
  { date: 'Nov 12', matched: 54, mismatch: 3, missingPo: 1, duplicate: 0, lowOcr: 0 },
  { date: 'Nov 13', matched: 58, mismatch: 2, missingPo: 2, duplicate: 0, lowOcr: 1 },
  { date: 'Nov 14', matched: 52, mismatch: 2, missingPo: 1, duplicate: 0, lowOcr: 0 },
  { date: 'Nov 15', matched: 48, mismatch: 3, missingPo: 1, duplicate: 1, lowOcr: 0 },
  { date: 'Nov 16', matched: 55, mismatch: 2, missingPo: 2, duplicate: 0, lowOcr: 1 },
  { date: 'Nov 17', matched: 59, mismatch: 2, missingPo: 1, duplicate: 0, lowOcr: 0 },
  { date: 'Nov 18', matched: 63, mismatch: 3, missingPo: 2, duplicate: 0, lowOcr: 1 },
  { date: 'Nov 19', matched: 61, mismatch: 2, missingPo: 1, duplicate: 1, lowOcr: 0 },
  { date: 'Nov 20', matched: 66, mismatch: 2, missingPo: 2, duplicate: 0, lowOcr: 0 },
  { date: 'Nov 21', matched: 64, mismatch: 1, missingPo: 1, duplicate: 0, lowOcr: 1 },
  { date: 'Nov 22', matched: 68, mismatch: 2, missingPo: 1, duplicate: 0, lowOcr: 0 },
  { date: 'Nov 23', matched: 65, mismatch: 2, missingPo: 1, duplicate: 0, lowOcr: 1 },
  { date: 'Nov 24', matched: 70, mismatch: 1, missingPo: 1, duplicate: 0, lowOcr: 1 },
  { date: 'Nov 25', matched: 72, mismatch: 2, missingPo: 1, duplicate: 0, lowOcr: 0 },
  { date: 'Nov 26', matched: 75, mismatch: 1, missingPo: 2, duplicate: 0, lowOcr: 0 },
  { date: 'Nov 27', matched: 74, mismatch: 2, missingPo: 1, duplicate: 1, lowOcr: 0 },
  { date: 'Nov 28', matched: 79, mismatch: 1, missingPo: 1, duplicate: 0, lowOcr: 0 },
];

export const SAMPLE_INVOICE_PRESETS = [
  {
    id: 'sample-clean',
    label: 'Clean PO-Matched Invoice (Northstar Logistics)',
    fileName: 'INV-2026-0842_Northstar_Logistics.txt',
    text: `TAX INVOICE
Invoice Number: INV-2026-0842
Issue Date: Nov 28, 2026
Due Date: Dec 28, 2026
Vendor: Northstar Logistics Inc.
Purchase Order: PO-2026-4102

Line Items:
1. Regional Linehaul Dispatch (8 routes @ ₹1,16,025.00) = ₹9,28,200.00
2. Automated Pallet Telemetry Fee (1 unit @ ₹1,01,800.00) = ₹1,01,800.00

Subtotal: ₹10,30,000.00
GST (18%): ₹1,85,400.00
Total Amount Due: ₹12,15,400.00`,
  },
  {
    id: 'sample-variance',
    label: 'Amount Mismatch Invoice (Apex Cloud Services)',
    fileName: 'INV-2026-0843_Apex_Cloud.txt',
    text: `INVOICE SUMMARY
Invoice #: INV-2026-0843
Date: Nov 28, 2026
Due Date: Dec 28, 2026
Supplier: Apex Cloud Services
Reference PO: PO-2026-4098

Items:
- Dedicated Inference Cluster (Monthly) Qty 1 x ₹6,25,000.00 = ₹6,25,000.00
- Cross-Region Replication Traffic Qty 1 x ₹75,000.00 = ₹75,000.00

Subtotal: ₹7,00,000.00
GST (18%): ₹1,26,000.00
Total Due: ₹8,26,000.00`,
  },
  {
    id: 'sample-duplicate',
    label: 'Duplicate Invoice Alert (Meridian Freight Co.)',
    fileName: 'INV-2026-0839_Meridian_Resubmission.txt',
    text: `COMMERCIAL INVOICE
Invoice Number: INV-2026-0839
Invoice Date: Nov 28, 2026
Due Date: Dec 28, 2026
Vendor: Meridian Freight Co.
PO Reference: PO-2026-4081

Description:
Container Drayage & Port Clearance - 5 units @ ₹66,400.00 = ₹3,32,000.00

Subtotal: ₹3,32,000.00
GST (18%): ₹59,760.00
Total Amount: ₹3,91,760.00`,
  },
];

export const INITIAL_AUDIT_LOGS: AuditLogEntry[] = [
  {
    id: 'aud-101',
    timestamp: 'Nov 28, 2026 · 08:42',
    invoiceId: 'inv-841',
    invoiceNumber: 'INV-2026-0841',
    vendor: 'Northstar Logistics Inc.',
    action: 'Approved & Matched',
    previousStatus: 'Low OCR',
    newStatus: 'Matched',
    poNumber: 'PO-2026-4102',
    note: 'Verified cold-chain handling surcharge against signed bill of lading; three-way match confirmed with PAY-9921.',
    actorName: 'Elena Chen',
    actorRole: 'Finance Manager',
  },
  {
    id: 'aud-102',
    timestamp: 'Nov 27, 2026 · 17:15',
    invoiceId: 'inv-840',
    invoiceNumber: 'INV-2026-0840',
    vendor: 'Apex Cloud Services',
    action: 'Status Changed',
    previousStatus: 'Matched',
    newStatus: 'Mismatch',
    poNumber: 'PO-2026-4098',
    note: 'Invoice exceeds PO-2026-4098 by ₹46,100.00 due to unapproved compute burst. Payment PAY-9918 placed on hold pending infrastructure approval.',
    actorName: 'Priya Nair',
    actorRole: 'Finance Manager',
  },
  {
    id: 'aud-103',
    timestamp: 'Nov 27, 2026 · 14:08',
    invoiceId: 'inv-839',
    invoiceNumber: 'INV-2026-0839',
    vendor: 'Meridian Freight Co.',
    action: 'Duplicate Flagged',
    newStatus: 'Duplicate',
    poNumber: 'PO-2026-4081',
    note: 'Matches INV-2026-0812 settled on Nov 19, 2026 for identical line items (₹3,91,760.00). Disbursement blocked.',
    actorName: 'BackOffice Extraction Engine',
    actorRole: 'AI Pipeline',
  },
  {
    id: 'aud-104',
    timestamp: 'Nov 26, 2026 · 16:30',
    invoiceId: 'inv-838',
    invoiceNumber: 'INV-2026-0838',
    vendor: 'Pacific Hardware Supply',
    action: 'Approved & Matched',
    newStatus: 'Matched',
    poNumber: 'PO-2026-4076',
    note: 'Straight-through PO and payment match verified at 96% OCR confidence.',
    actorName: 'BackOffice Extraction Engine',
    actorRole: 'AI Pipeline',
  },
  {
    id: 'aud-105',
    timestamp: 'Nov 26, 2026 · 11:22',
    invoiceId: 'inv-837',
    invoiceNumber: 'INV-2026-0837',
    vendor: 'Vertex Consulting Group',
    action: 'Note Updated',
    newStatus: 'Missing PO',
    note: 'No purchase order reference detected on PDF header. Requested retroactive PO issuance from Finance Ops.',
    actorName: 'David Kim',
    actorRole: 'Employee',
  },
  {
    id: 'aud-106',
    timestamp: 'Nov 24, 2026 · 15:04',
    invoiceId: 'inv-835',
    invoiceNumber: 'INV-2026-0835',
    vendor: 'Cascade Energy Partners',
    action: 'Invoice Extracted',
    newStatus: 'Low OCR',
    poNumber: 'PO-2026-4054',
    note: 'Scanned thermal receipt had 78% OCR confidence on unit rate column; routed to manual review queue.',
    actorName: 'BackOffice Extraction Engine',
    actorRole: 'AI Pipeline',
  },
  {
    id: 'aud-107',
    timestamp: 'Nov 23, 2026 · 09:50',
    invoiceId: 'inv-834',
    invoiceNumber: 'INV-2026-0834',
    vendor: 'Atlas Security Systems',
    action: 'Status Changed',
    previousStatus: 'Matched',
    newStatus: 'Mismatch',
    poNumber: 'PO-2026-4048',
    note: 'On-site badge reader installation surcharge (₹42,440.00) not in original PO. Escalated to Facilities lead.',
    actorName: 'Marcus Vance',
    actorRole: 'Admin',
  },
];

export const INITIAL_NOTIFICATIONS: EmailNotificationRecord[] = [
  {
    id: 'notif-201',
    invoiceId: 'inv-840',
    invoiceNumber: 'INV-2026-0840',
    vendor: 'Apex Cloud Services',
    amount: 761100.0,
    triggerStatus: 'Exception',
    recipientName: 'Priya Nair',
    recipientEmail: 'priya.nair@northstarops.io',
    subject: '[BackOffice AI] Exception Alert: INV-2026-0840 (Apex Cloud Services · ₹7,61,100.00)',
    summaryText:
      'Invoice INV-2026-0840 from Apex Cloud Services (₹7,61,100.00) requires Finance Manager attention.\nStatus: Exception\nPO Reference: PO-2026-4098 (Authorized: ₹7,15,000.00)\nReviewer Note: Invoice exceeds PO-2026-4098 by ₹46,100.00 due to unapproved compute burst.',
    deliveryChannel: 'smtp',
    deliveryStatus: 'Sent',
    triggeredBy: 'Elena Chen',
    createdAtLabel: 'Nov 27, 2026 · 17:16',
    sentAtLabel: 'Nov 27, 2026 · 17:16',
  },
];
