import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  FileUp,
  Loader2,
  Plus,
  RotateCcw,
  ScanLine,
} from 'lucide-react';
import {
  ExceptionCategory,
  Invoice,
  InvoiceStatus,
  LineItem,
  PaymentRecord,
  PurchaseOrder,
  TeamMember,
  WorkspaceSettings,
} from '../types';
import { SAMPLE_INVOICE_PRESETS } from '../data/mockData';
import { downloadCsv, formatCurrency } from '../utils/csvExport';
import { StatusBadge } from './StatusBadge';
import { ReportsChartsSection } from './ReportsChartsSection';

/* 1. Invoice Processing View */
export const InvoiceProcessingView: React.FC<{
  invoices: Invoice[];
  searchQuery: string;
  onInspectInvoice: (inv: Invoice) => void;
  onGoToUpload: () => void;
}> = ({ invoices, searchQuery, onInspectInvoice, onGoToUpload }) => {
  const [statusFilter, setStatusFilter] = useState<'all' | InvoiceStatus>('all');

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return invoices.filter((inv) => {
      const matchesStatus = statusFilter === 'all' || inv.status === statusFilter;
      const matchesSearch =
        !q ||
        inv.invoiceNumber.toLowerCase().includes(q) ||
        inv.vendor.toLowerCase().includes(q) ||
        inv.poNumber.toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [invoices, statusFilter, searchQuery]);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-on-surface">Extracted Invoice Ledger</h2>
          <p className="text-[13px] text-on-surface-variant">
            Structured OCR + LLM extraction results with confidence scoring and tax verification
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-surface-container border border-outline-variant rounded">
            {(
              ['all', 'Matched', 'Mismatch', 'Duplicate', 'Missing PO', 'Low OCR', 'Exception', 'Pending Reconciliation'] as const
            ).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`px-2.5 py-1 rounded-sm text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  statusFilter === tab
                    ? 'bg-surface-container-high text-on-surface'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {tab === 'all' ? 'All' : tab}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onGoToUpload}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded bg-primary text-on-primary hover:bg-primary/90 text-xs font-medium whitespace-nowrap cursor-pointer"
          >
            <FileUp className="w-3.5 h-3.5" />
            <span>Process New Invoice</span>
          </button>
        </div>
      </div>

      <div className="bg-surface-container border border-outline-variant rounded-md overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-surface-container-low border-b border-outline-variant">
              <tr>
                <th className="py-3 px-4 text-xs font-medium text-on-surface-variant whitespace-nowrap">Invoice #</th>
                <th className="py-3 px-4 text-xs font-medium text-on-surface-variant whitespace-nowrap">Vendor</th>
                <th className="py-3 px-4 text-xs font-medium text-on-surface-variant whitespace-nowrap">PO Reference</th>
                <th className="py-3 px-4 text-xs font-medium text-on-surface-variant text-right whitespace-nowrap">Subtotal</th>
                <th className="py-3 px-4 text-xs font-medium text-on-surface-variant text-right whitespace-nowrap">GST</th>
                <th className="py-3 px-4 text-xs font-medium text-on-surface-variant text-right whitespace-nowrap">Total</th>
                <th className="py-3 px-4 text-xs font-medium text-on-surface-variant text-right whitespace-nowrap">Confidence</th>
                <th className="py-3 px-4 text-xs font-medium text-on-surface-variant whitespace-nowrap">Status</th>
                <th className="py-3 px-4 text-xs font-medium text-on-surface-variant text-right whitespace-nowrap">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 px-4 text-center text-sm text-on-surface-variant">
                    No invoices match the current filter.
                  </td>
                </tr>
              ) : (
                filtered.map((inv) => (
                  <tr key={inv.id} className="hover:bg-surface-container-high/50 transition-colors">
                    <td className="py-3 px-4 font-mono text-[13px] text-on-surface tabular-nums whitespace-nowrap">
                      {inv.invoiceNumber}
                    </td>
                    <td className="py-3 px-4 text-sm text-on-surface whitespace-nowrap">{inv.vendor}</td>
                    <td className="py-3 px-4 font-mono text-xs text-on-surface-variant tabular-nums whitespace-nowrap">
                      {inv.poNumber || '—'}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-on-surface-variant text-right tabular-nums whitespace-nowrap">
                      {formatCurrency(inv.subtotal)}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-on-surface-variant text-right tabular-nums whitespace-nowrap">
                      {formatCurrency(inv.gst)}
                    </td>
                    <td className="py-3 px-4 font-mono text-[13px] text-on-surface text-right tabular-nums whitespace-nowrap">
                      {formatCurrency(inv.amount)}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-right tabular-nums whitespace-nowrap">
                      <span className={inv.ocrConfidence < 85 ? 'text-warning' : 'text-secondary'}>
                        {inv.ocrConfidence}%
                      </span>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <StatusBadge status={inv.status} />
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onInspectInvoice(inv)}
                        className="text-xs font-medium text-on-primary-container hover:underline cursor-pointer"
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

/* 2. Upload Documents View (Real Server-Side Gemini AI Extraction) */
interface ExtractedDraft {
  invoiceNumber: string;
  vendor: string;
  invoiceDate: string;
  dueDate: string;
  poNumber: string;
  subtotal: number;
  gst: number;
  totalAmount: number;
  ocrConfidence: number;
  lineItems: LineItem[];
}

export const UploadDocumentsView: React.FC<{
  authToken: string | null;
  existingInvoices: Invoice[];
  purchaseOrders: PurchaseOrder[];
  settings: WorkspaceSettings;
  onAddInvoice: (invoice: Invoice) => void;
}> = ({ authToken, existingInvoices, purchaseOrders, settings, onAddInvoice }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<{ name: string; mimeType: string; base64: string } | null>(null);
  const [textContent, setTextContent] = useState<string>(SAMPLE_INVOICE_PRESETS[0].text);
  const [fileName, setFileName] = useState<string>(SAMPLE_INVOICE_PRESETS[0].fileName);
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);
  const [draft, setDraft] = useState<ExtractedDraft | null>(null);
  const [savedSuccess, setSavedSuccess] = useState<string | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setExtractError(null);
    setSavedSuccess(null);
    setDraft(null);
    setFileName(file.name);

    if (file.type === 'text/plain' || file.name.endsWith('.txt') || file.name.endsWith('.csv')) {
      const reader = new FileReader();
      reader.onload = () => {
        setSelectedFile(null);
        setTextContent(String(reader.result || ''));
      };
      reader.readAsText(file);
    } else {
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result || '');
        const base64 = result.includes(',') ? result.split(',')[1] : result;
        setSelectedFile({ name: file.name, mimeType: file.type || 'application/pdf', base64 });
        setTextContent('');
      };
      reader.readAsDataURL(file);
    }
  };

  const handleExtract = async () => {
    setIsExtracting(true);
    setExtractError(null);
    setSavedSuccess(null);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`;
      }
      const res = await fetch('/api/extract-invoice', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          fileName,
          mimeType: selectedFile?.mimeType,
          base64Data: selectedFile?.base64,
          textContent: selectedFile ? undefined : textContent,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Extraction request failed.');
      }
      setDraft(data.extracted as ExtractedDraft);
    } catch (err: unknown) {
      setExtractError(err instanceof Error ? err.message : 'Unable to extract invoice fields.');
    } finally {
      setIsExtracting(false);
    }
  };

  const handleCommitToLedger = () => {
    if (!draft) return;

    const isDuplicate =
      settings.duplicateCheckEnabled &&
      existingInvoices.some((inv) => inv.invoiceNumber.toLowerCase() === draft.invoiceNumber.toLowerCase());

    const matchedPo = draft.poNumber
      ? purchaseOrders.find((po) => po.poNumber.toLowerCase() === draft.poNumber.toLowerCase())
      : undefined;

    let status: InvoiceStatus = 'Matched';
    let exceptionCategory: ExceptionCategory | undefined;
    let reviewerNote = '';

    if (isDuplicate) {
      status = 'Duplicate';
      exceptionCategory = 'Duplicate Invoice Number';
      reviewerNote = `Flagged automatically: matches existing invoice ${draft.invoiceNumber}.`;
    } else if (!draft.poNumber || !matchedPo) {
      status = 'Missing PO';
      exceptionCategory = 'Missing Purchase Order';
      reviewerNote = 'No matching Purchase Order found in ERP PO registry.';
    } else {
      const pctDiff = (Math.abs(draft.totalAmount - matchedPo.authorizedAmount) / matchedPo.authorizedAmount) * 100;
      if (pctDiff > settings.varianceTolerancePercent) {
        status = 'Mismatch';
        exceptionCategory = 'Amount Mismatch';
        reviewerNote = `Variance of ${formatCurrency(draft.totalAmount - matchedPo.authorizedAmount)} exceeds ${settings.varianceTolerancePercent}% tolerance.`;
      } else if (draft.ocrConfidence < settings.autoApproveThreshold) {
        status = 'Low OCR';
        exceptionCategory = 'Low OCR Confidence';
        reviewerNote = `OCR confidence (${draft.ocrConfidence}%) below ${settings.autoApproveThreshold}% threshold.`;
      }
    }

    const newInvoice: Invoice = {
      id: `inv-${Date.now()}`,
      invoiceNumber: draft.invoiceNumber,
      vendor: draft.vendor,
      invoiceDate: draft.invoiceDate || 'Nov 28, 2026',
      dueDate: draft.dueDate || 'Dec 28, 2026',
      poNumber: draft.poNumber || '',
      subtotal: Number(draft.subtotal) || 0,
      gst: Number(draft.gst) || 0,
      amount: Number(draft.totalAmount) || 0,
      poAmount: matchedPo?.authorizedAmount,
      status,
      exceptionCategory,
      ocrConfidence: Number(draft.ocrConfidence) || 95,
      reviewerNote: reviewerNote || undefined,
      lineItems: draft.lineItems?.length
        ? draft.lineItems
        : [{ description: 'Extracted Invoice Total', quantity: 1, unitPrice: draft.subtotal, total: draft.subtotal }],
    };

    onAddInvoice(newInvoice);
    setSavedSuccess(`${newInvoice.invoiceNumber} added to ledger with status "${newInvoice.status}".`);
    setDraft(null);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Document Input & Presets */}
      <section className="lg:col-span-6 bg-surface-container border border-outline-variant rounded-md p-6 flex flex-col gap-5">
        <header>
          <h2 className="text-lg font-semibold text-on-surface">Upload &amp; Extract Invoice</h2>
          <p className="text-[13px] text-on-surface-variant">
            Upload a PDF, image, or raw invoice text to extract structured JSON and run automatic PO reconciliation.
          </p>
        </header>

        {/* Dropzone */}
        <div
          onClick={() => fileInputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
          }}
          className="border border-dashed border-outline rounded-md p-6 bg-surface-container-low hover:border-primary transition-colors flex flex-col items-center justify-center gap-2 text-center cursor-pointer"
        >
          <FileUp className="w-7 h-7 text-on-primary-container" aria-hidden="true" />
          <span className="text-sm font-medium text-on-surface">
            {selectedFile ? `Selected: ${selectedFile.name}` : 'Click to upload PDF, PNG, JPG, or TXT invoice'}
          </span>
          <span className="text-xs text-on-surface-variant">Processed server-side with Gemini structured extraction</span>
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.png,.jpg,.jpeg,.webp,.txt"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>

        {/* Sample Invoice Presets */}
        <div className="flex flex-col gap-2">
          <span className="text-xs font-medium text-on-surface-variant">Or load a sample invoice document:</span>
          <div className="flex flex-wrap gap-2">
            {SAMPLE_INVOICE_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  setSelectedFile(null);
                  setFileName(preset.fileName);
                  setTextContent(preset.text);
                  setDraft(null);
                  setExtractError(null);
                  setSavedSuccess(null);
                }}
                className="px-3 py-1.5 rounded bg-surface-container-low border border-outline-variant text-xs text-on-surface hover:border-primary transition-colors cursor-pointer"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {/* Raw Text Preview / Editor */}
        {!selectedFile && (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="invoice-text-input" className="text-xs font-medium text-on-surface">
              Document Text Content ({fileName})
            </label>
            <textarea
              id="invoice-text-input"
              rows={9}
              value={textContent}
              onChange={(e) => setTextContent(e.target.value)}
              className="rounded bg-surface-container-low border border-outline-variant p-3 font-mono text-xs text-on-surface focus:border-primary focus:outline-none"
            />
          </div>
        )}

        {extractError && (
          <div className="rounded bg-error-container border border-error/40 p-3 flex items-start gap-2 text-xs text-on-error-container">
            <AlertTriangle className="w-4 h-4 text-error shrink-0 mt-0.5" />
            <span>{extractError}</span>
          </div>
        )}

        {savedSuccess && (
          <div className="rounded bg-secondary-container border border-secondary/40 p-3 flex items-start gap-2 text-xs text-on-secondary-container">
            <CheckCircle2 className="w-4 h-4 text-secondary shrink-0 mt-0.5" />
            <span>{savedSuccess}</span>
          </div>
        )}

        <button
          type="button"
          disabled={isExtracting || (!selectedFile && !textContent.trim())}
          onClick={handleExtract}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-primary text-on-primary hover:bg-primary/90 disabled:opacity-50 text-sm font-medium cursor-pointer"
        >
          {isExtracting ? <Loader2 className="w-4 h-4 animate-spin" /> : <ScanLine className="w-4 h-4" />}
          <span>{isExtracting ? 'Extracting Structured Fields...' : 'Run AI Extraction'}</span>
        </button>
      </section>

      {/* Right: Structured Output & Reconciliation Preview */}
      <section className="lg:col-span-6 bg-surface-container border border-outline-variant rounded-md p-6 flex flex-col gap-5">
        <header className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-on-surface">Structured Extraction Output</h2>
            <p className="text-[13px] text-on-surface-variant">
              Verify extracted fields before committing to the reconciliation ledger
            </p>
          </div>
          {draft && (
            <span className="font-mono text-xs text-secondary tabular-nums">
              Confidence: {draft.ocrConfidence}%
            </span>
          )}
        </header>

        {!draft ? (
          <div className="py-16 flex flex-col items-center justify-center text-center gap-2 border border-outline-variant rounded bg-surface-container-low px-6">
            <FileText className="w-8 h-8 text-on-surface-variant" aria-hidden="true" />
            <p className="text-sm font-medium text-on-surface">Awaiting Document Extraction</p>
            <p className="text-xs text-on-surface-variant max-w-sm">
              Upload a PDF/image or select a sample invoice on the left, then click Run AI Extraction.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-surface-container-low border border-outline-variant rounded p-3">
                <span className="text-xs text-on-surface-variant">Invoice Number</span>
                <p className="font-mono text-sm font-semibold text-on-surface mt-1">{draft.invoiceNumber}</p>
              </div>
              <div className="bg-surface-container-low border border-outline-variant rounded p-3">
                <span className="text-xs text-on-surface-variant">PO Reference</span>
                <p className="font-mono text-sm font-semibold text-on-surface mt-1">{draft.poNumber || 'Not Detected'}</p>
              </div>
              <div className="bg-surface-container-low border border-outline-variant rounded p-3">
                <span className="text-xs text-on-surface-variant">Vendor</span>
                <p className="text-sm font-medium text-on-surface mt-1">{draft.vendor}</p>
              </div>
              <div className="bg-surface-container-low border border-outline-variant rounded p-3">
                <span className="text-xs text-on-surface-variant">Invoice Date</span>
                <p className="text-sm text-on-surface mt-1 tabular-nums">{draft.invoiceDate}</p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="bg-surface-container-low border border-outline-variant rounded p-3">
                <span className="text-xs text-on-surface-variant">Subtotal</span>
                <p className="font-mono text-sm text-on-surface tabular-nums mt-1">{formatCurrency(draft.subtotal)}</p>
              </div>
              <div className="bg-surface-container-low border border-outline-variant rounded p-3">
                <span className="text-xs text-on-surface-variant">GST</span>
                <p className="font-mono text-sm text-on-surface tabular-nums mt-1">{formatCurrency(draft.gst)}</p>
              </div>
              <div className="bg-surface-container-low border border-outline-variant rounded p-3">
                <span className="text-xs text-on-surface-variant">Total</span>
                <p className="font-mono text-sm font-semibold text-secondary tabular-nums mt-1">
                  {formatCurrency(draft.totalAmount)}
                </p>
              </div>
            </div>

            <div className="bg-surface-container-low border border-outline-variant rounded overflow-hidden">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="border-b border-outline-variant">
                  <tr>
                    <th className="py-2 px-3 text-on-surface-variant font-medium">Line Item</th>
                    <th className="py-2 px-3 text-on-surface-variant font-medium text-right">Qty</th>
                    <th className="py-2 px-3 text-on-surface-variant font-medium text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant">
                  {draft.lineItems?.map((item, idx) => (
                    <tr key={idx}>
                      <td className="py-2 px-3 text-on-surface">{item.description}</td>
                      <td className="py-2 px-3 font-mono text-on-surface-variant text-right tabular-nums">{item.quantity}</td>
                      <td className="py-2 px-3 font-mono text-on-surface text-right tabular-nums">{formatCurrency(item.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <button
              type="button"
              onClick={handleCommitToLedger}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-secondary text-on-secondary hover:brightness-110 text-sm font-semibold cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Run PO Match &amp; Save to Ledger</span>
            </button>
          </div>
        )}
      </section>
    </div>
  );
};

/* 3. Reconciliation View */
export const ReconciliationView: React.FC<{
  invoices: Invoice[];
  purchaseOrders: PurchaseOrder[];
  payments: PaymentRecord[];
  onInspectInvoice: (inv: Invoice) => void;
}> = ({ invoices, purchaseOrders, payments, onInspectInvoice }) => {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="text-lg font-semibold text-on-surface">Three-Way Reconciliation Ledger</h2>
        <p className="text-[13px] text-on-surface-variant">
          Automated cross-reference across extracted invoices, purchase orders, and settled payments
        </p>
      </div>

      <div className="bg-surface-container border border-outline-variant rounded-md overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-surface-container-low border-b border-outline-variant">
              <tr>
                <th className="py-3 px-4 text-xs font-medium text-on-surface-variant whitespace-nowrap">Invoice #</th>
                <th className="py-3 px-4 text-xs font-medium text-on-surface-variant whitespace-nowrap">Vendor</th>
                <th className="py-3 px-4 text-xs font-medium text-on-surface-variant text-right whitespace-nowrap">Invoice Amt</th>
                <th className="py-3 px-4 text-xs font-medium text-on-surface-variant whitespace-nowrap">PO #</th>
                <th className="py-3 px-4 text-xs font-medium text-on-surface-variant text-right whitespace-nowrap">PO Amt</th>
                <th className="py-3 px-4 text-xs font-medium text-on-surface-variant text-right whitespace-nowrap">Variance</th>
                <th className="py-3 px-4 text-xs font-medium text-on-surface-variant whitespace-nowrap">Payment Ref</th>
                <th className="py-3 px-4 text-xs font-medium text-on-surface-variant whitespace-nowrap">Match Status</th>
                <th className="py-3 px-4 text-xs font-medium text-on-surface-variant text-right whitespace-nowrap">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {invoices.map((inv) => {
                const po = purchaseOrders.find((p) => p.poNumber === inv.poNumber);
                const pay = payments.find((p) => p.invoiceNumber === inv.invoiceNumber || p.paymentRef === inv.paymentId);
                const variance = po ? inv.amount - po.authorizedAmount : null;
                return (
                  <tr key={inv.id} className="hover:bg-surface-container-high/50 transition-colors">
                    <td className="py-3 px-4 font-mono text-[13px] text-on-surface tabular-nums whitespace-nowrap">
                      {inv.invoiceNumber}
                    </td>
                    <td className="py-3 px-4 text-sm text-on-surface whitespace-nowrap">{inv.vendor}</td>
                    <td className="py-3 px-4 font-mono text-[13px] text-on-surface text-right tabular-nums whitespace-nowrap">
                      {formatCurrency(inv.amount)}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-on-surface-variant whitespace-nowrap">
                      {po ? po.poNumber : 'Missing'}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-on-surface-variant text-right tabular-nums whitespace-nowrap">
                      {po ? formatCurrency(po.authorizedAmount) : '—'}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-right tabular-nums whitespace-nowrap">
                      {variance === null ? (
                        <span className="text-warning">Unlinked</span>
                      ) : Math.abs(variance) < 0.01 ? (
                        <span className="text-secondary">₹0.00</span>
                      ) : (
                        <span className="text-warning">
                          {variance > 0 ? '+' : ''}
                          {formatCurrency(variance)}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-on-surface-variant whitespace-nowrap">
                      {pay ? `${pay.paymentRef} (${pay.status})` : 'Unpaid'}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <StatusBadge status={inv.status} />
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onInspectInvoice(inv)}
                        className="text-xs font-medium text-on-primary-container hover:underline cursor-pointer"
                      >
                        {inv.status === 'Matched' ? 'Inspect' : 'Reconcile'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

/* 4. Purchase Orders View */
export const PurchaseOrdersView: React.FC<{
  purchaseOrders: PurchaseOrder[];
  searchQuery: string;
  onCreatePo: (po: PurchaseOrder) => void;
}> = ({ purchaseOrders, searchQuery, onCreatePo }) => {
  const [showCreate, setShowCreate] = useState(false);
  const [vendor, setVendor] = useState('');
  const [department, setDepartment] = useState('Operations');
  const [amount, setAmount] = useState('');

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return q
      ? purchaseOrders.filter(
          (p) =>
            p.poNumber.toLowerCase().includes(q) ||
            p.vendor.toLowerCase().includes(q) ||
            p.department.toLowerCase().includes(q),
        )
      : purchaseOrders;
  }, [purchaseOrders, searchQuery]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmt = parseFloat(amount);
    if (!vendor.trim() || Number.isNaN(numericAmt) || numericAmt <= 0) return;

    onCreatePo({
      id: `po-${Date.now()}`,
      poNumber: `PO-2026-${Math.floor(4110 + Math.random() * 880)}`,
      vendor: vendor.trim(),
      issuedDate: 'Nov 28, 2026',
      department: department.trim() || 'Operations',
      authorizedAmount: numericAmt,
      billedAmount: 0,
      status: 'Open',
    });
    setVendor('');
    setAmount('');
    setShowCreate(false);
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-on-surface">Purchase Orders</h2>
          <p className="text-[13px] text-on-surface-variant">Authorized departmental purchase orders synced from ERP</p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate((prev) => !prev)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-primary text-on-primary hover:bg-primary/90 text-sm font-medium cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>New Purchase Order</span>
        </button>
      </div>

      {showCreate && (
        <form
          onSubmit={handleSubmit}
          className="bg-surface-container border border-outline-variant rounded-md p-4 grid grid-cols-1 md:grid-cols-4 gap-4 items-end"
        >
          <div className="flex flex-col gap-1">
            <label htmlFor="po-vendor" className="text-xs font-medium text-on-surface">Vendor Name</label>
            <input
              id="po-vendor"
              type="text"
              required
              value={vendor}
              onChange={(e) => setVendor(e.target.value)}
              placeholder="Vertex Consulting Group"
              className="rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-sm text-on-surface focus:border-primary focus:outline-none"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="po-dept" className="text-xs font-medium text-on-surface">Department</label>
            <input
              id="po-dept"
              type="text"
              required
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-sm text-on-surface focus:border-primary focus:outline-none"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="po-amount" className="text-xs font-medium text-on-surface">Authorized Amount (₹)</label>
            <input
              id="po-amount"
              type="number"
              step="0.01"
              min="1"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="977040.00"
              className="rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-sm text-on-surface focus:border-primary focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-2">
            <button type="submit" className="px-4 py-2 rounded bg-primary text-on-primary text-sm font-medium cursor-pointer">
              Issue PO
            </button>
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="px-4 py-2 rounded bg-surface-container-high border border-outline-variant text-on-surface text-sm font-medium cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="bg-surface-container border border-outline-variant rounded-md overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-surface-container-low border-b border-outline-variant">
              <tr>
                <th className="py-3 px-4 text-xs font-medium text-on-surface-variant whitespace-nowrap">PO Number</th>
                <th className="py-3 px-4 text-xs font-medium text-on-surface-variant whitespace-nowrap">Vendor</th>
                <th className="py-3 px-4 text-xs font-medium text-on-surface-variant whitespace-nowrap">Department</th>
                <th className="py-3 px-4 text-xs font-medium text-on-surface-variant whitespace-nowrap">Issued Date</th>
                <th className="py-3 px-4 text-xs font-medium text-on-surface-variant text-right whitespace-nowrap">Authorized</th>
                <th className="py-3 px-4 text-xs font-medium text-on-surface-variant text-right whitespace-nowrap">Billed</th>
                <th className="py-3 px-4 text-xs font-medium text-on-surface-variant whitespace-nowrap">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {filtered.map((po) => (
                <tr key={po.id} className="hover:bg-surface-container-high/50 transition-colors">
                  <td className="py-3 px-4 font-mono text-[13px] text-on-surface tabular-nums whitespace-nowrap">{po.poNumber}</td>
                  <td className="py-3 px-4 text-sm text-on-surface whitespace-nowrap">{po.vendor}</td>
                  <td className="py-3 px-4 text-sm text-on-surface-variant whitespace-nowrap">{po.department}</td>
                  <td className="py-3 px-4 text-sm text-on-surface-variant tabular-nums whitespace-nowrap">{po.issuedDate}</td>
                  <td className="py-3 px-4 font-mono text-[13px] text-on-surface text-right tabular-nums whitespace-nowrap">
                    {formatCurrency(po.authorizedAmount)}
                  </td>
                  <td className="py-3 px-4 font-mono text-[13px] text-on-surface-variant text-right tabular-nums whitespace-nowrap">
                    {formatCurrency(po.billedAmount)}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center px-2.5 py-1 rounded text-xs font-semibold ${
                        po.status === 'Matched'
                          ? 'bg-secondary-container text-on-secondary-container'
                          : po.status === 'Variance'
                            ? 'bg-warning-container text-on-warning-container'
                            : 'bg-primary-container text-on-primary-container'
                      }`}
                    >
                      {po.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

/* 5. Payments View */
export const PaymentsView: React.FC<{ payments: PaymentRecord[]; searchQuery: string }> = ({ payments, searchQuery }) => {
  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return q
      ? payments.filter(
          (p) =>
            p.paymentRef.toLowerCase().includes(q) ||
            p.vendor.toLowerCase().includes(q) ||
            p.invoiceNumber.toLowerCase().includes(q),
        )
      : payments;
  }, [payments, searchQuery]);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="text-lg font-semibold text-on-surface">Disbursements &amp; Payments</h2>
        <p className="text-[13px] text-on-surface-variant">Bank clearing and payment status matched against approved invoices</p>
      </div>

      <div className="bg-surface-container border border-outline-variant rounded-md overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-surface-container-low border-b border-outline-variant">
              <tr>
                <th className="py-3 px-4 text-xs font-medium text-on-surface-variant whitespace-nowrap">Payment Ref</th>
                <th className="py-3 px-4 text-xs font-medium text-on-surface-variant whitespace-nowrap">Vendor</th>
                <th className="py-3 px-4 text-xs font-medium text-on-surface-variant whitespace-nowrap">Invoice #</th>
                <th className="py-3 px-4 text-xs font-medium text-on-surface-variant whitespace-nowrap">PO #</th>
                <th className="py-3 px-4 text-xs font-medium text-on-surface-variant whitespace-nowrap">Method</th>
                <th className="py-3 px-4 text-xs font-medium text-on-surface-variant whitespace-nowrap">Date</th>
                <th className="py-3 px-4 text-xs font-medium text-on-surface-variant text-right whitespace-nowrap">Amount</th>
                <th className="py-3 px-4 text-xs font-medium text-on-surface-variant whitespace-nowrap">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {filtered.map((pay) => (
                <tr key={pay.id} className="hover:bg-surface-container-high/50 transition-colors">
                  <td className="py-3 px-4 font-mono text-[13px] text-on-surface tabular-nums whitespace-nowrap">{pay.paymentRef}</td>
                  <td className="py-3 px-4 text-sm text-on-surface whitespace-nowrap">{pay.vendor}</td>
                  <td className="py-3 px-4 font-mono text-xs text-on-surface-variant whitespace-nowrap">{pay.invoiceNumber}</td>
                  <td className="py-3 px-4 font-mono text-xs text-on-surface-variant whitespace-nowrap">{pay.poNumber}</td>
                  <td className="py-3 px-4 text-sm text-on-surface-variant whitespace-nowrap">{pay.method}</td>
                  <td className="py-3 px-4 text-sm text-on-surface-variant tabular-nums whitespace-nowrap">{pay.paymentDate}</td>
                  <td className="py-3 px-4 font-mono text-[13px] text-on-surface text-right tabular-nums whitespace-nowrap">
                    {formatCurrency(pay.amount)}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center px-2.5 py-1 rounded text-xs font-semibold ${
                        pay.status === 'Settled'
                          ? 'bg-secondary-container text-on-secondary-container'
                          : 'bg-warning-container text-on-warning-container'
                      }`}
                    >
                      {pay.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

/* 6. Exceptions Queue View */
export const ExceptionsView: React.FC<{
  invoices: Invoice[];
  initialCategoryFilter: 'all' | ExceptionCategory;
  onInspectInvoice: (inv: Invoice) => void;
}> = ({ invoices, initialCategoryFilter, onInspectInvoice }) => {
  const [categoryFilter, setCategoryFilter] = useState<'all' | ExceptionCategory>(initialCategoryFilter);

  const exceptionInvoices = useMemo(() => {
    return invoices.filter((inv) => {
      if (inv.status === 'Matched') return false;
      if (categoryFilter === 'all') return true;
      return inv.exceptionCategory === categoryFilter;
    });
  }, [invoices, categoryFilter]);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-on-surface">Exception Review Queue</h2>
          <p className="text-[13px] text-on-surface-variant">
            Invoices flagged for amount variances, missing purchase orders, duplicates, or low OCR confidence
          </p>
        </div>

        <select
          aria-label="Filter exception category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as 'all' | ExceptionCategory)}
          className="rounded bg-surface-container border border-outline-variant px-3 py-2 text-xs font-medium text-on-surface focus:border-primary focus:outline-none"
        >
          <option value="all">All Exception Types</option>
          <option value="Amount Mismatch">Amount Mismatch</option>
          <option value="Missing Purchase Order">Missing Purchase Order</option>
          <option value="Duplicate Invoice Number">Duplicate Invoice Number</option>
          <option value="Low OCR Confidence">Low OCR Confidence</option>
          <option value="Manual Escalation">Manual Escalation</option>
          <option value="Pending Reconciliation">Pending Reconciliation</option>
        </select>
      </div>

      {exceptionInvoices.length === 0 ? (
        <div className="bg-surface-container border border-outline-variant rounded-md p-10 text-center flex flex-col items-center gap-2">
          <CheckCircle2 className="w-8 h-8 text-secondary" />
          <h3 className="text-base font-semibold text-on-surface">All Active Exceptions Resolved</h3>
          <p className="text-sm text-on-surface-variant">No invoices require manual sign-off under this filter.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {exceptionInvoices.map((inv) => (
            <article
              key={inv.id}
              className="bg-surface-container border border-outline-variant rounded-md p-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="flex flex-col gap-1.5">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-mono text-sm font-semibold text-on-surface tabular-nums">{inv.invoiceNumber}</span>
                  <StatusBadge status={inv.status} />
                  <span className="text-xs text-on-surface-variant">{inv.vendor}</span>
                  {inv.assignedManager && (
                    <span className="text-xs text-on-primary-container font-medium">
                      Mgr: {inv.assignedManager}
                      {inv.assignedManagerEmail ? ` (${inv.assignedManagerEmail})` : ''}
                    </span>
                  )}
                </div>
                <p className="text-xs text-on-surface-variant">
                  {inv.reviewerNote || 'Requires finance manager approval before payment release.'}
                </p>
              </div>

              <div className="flex items-center gap-4 shrink-0">
                <div className="text-right">
                  <span className="text-xs text-on-surface-variant block">Invoice Total</span>
                  <span className="font-mono text-sm font-semibold text-on-surface tabular-nums">
                    {formatCurrency(inv.amount)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onInspectInvoice(inv)}
                  className="px-4 py-2 rounded bg-primary text-on-primary hover:bg-primary/90 text-xs font-medium cursor-pointer"
                >
                  Review &amp; Resolve
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};

/* 7. Reports View */
export const ReportsView: React.FC<{
  invoices: Invoice[];
  exportFormat?: 'csv' | 'excel-csv';
  onOpenGoogleSheets?: () => void;
  onNotify?: (msg: string) => void;
}> = ({ invoices, exportFormat = 'csv', onOpenGoogleSheets, onNotify }) => {
  const [statusFilter, setStatusFilter] = useState<'all' | 'exceptions' | InvoiceStatus>('all');
  const [vendorFilter, setVendorFilter] = useState<string>('all');
  const [includePoDetails, setIncludePoDetails] = useState(true);
  const [includeTaxBreakdown, setIncludeTaxBreakdown] = useState(true);
  const [includeAuditNotes, setIncludeAuditNotes] = useState(true);
  const [includeLineItems, setIncludeLineItems] = useState(false);
  const [useExcelBom, setUseExcelBom] = useState(exportFormat === 'excel-csv');

  useEffect(() => {
    setUseExcelBom(exportFormat === 'excel-csv');
  }, [exportFormat]);

  const totalSpend = useMemo(() => invoices.reduce((sum, i) => sum + i.amount, 0), [invoices]);
  const totalGst = useMemo(() => invoices.reduce((sum, i) => sum + i.gst, 0), [invoices]);
  const exceptionCount = useMemo(() => invoices.filter((i) => i.status !== 'Matched').length, [invoices]);

  const uniqueVendors = useMemo(
    () => Array.from(new Set(invoices.map((i) => i.vendor))).sort((a, b) => a.localeCompare(b)),
    [invoices],
  );

  const filteredInvoices = useMemo(() => {
    return invoices.filter((inv) => {
      const matchesStatus =
        statusFilter === 'all'
          ? true
          : statusFilter === 'exceptions'
            ? inv.status !== 'Matched'
            : inv.status === statusFilter;
      const matchesVendor = vendorFilter === 'all' || inv.vendor === vendorFilter;
      return matchesStatus && matchesVendor;
    });
  }, [invoices, statusFilter, vendorFilter]);

  const filteredTotal = useMemo(
    () => filteredInvoices.reduce((sum, inv) => sum + inv.amount, 0),
    [filteredInvoices],
  );

  const exportCustomCsv = () => {
    if (filteredInvoices.length === 0) {
      onNotify?.('No invoices match the selected filters to export.');
      return;
    }

    const headers: string[] = ['Invoice ID', 'Invoice Number', 'Vendor', 'Invoice Date', 'Due Date', 'Status'];
    if (includePoDetails) {
      headers.push('PO Number', 'PO Authorized Amount', 'Payment ID', 'OCR Confidence (%)');
    }
    if (includeTaxBreakdown) {
      headers.push('Subtotal (INR)', 'GST / Tax (INR)', 'Total Amount (INR)');
    } else {
      headers.push('Total Amount (INR)');
    }
    if (includeAuditNotes) {
      headers.push('Exception Category', 'Reviewer Note', 'Resolved By', 'Assigned Manager', 'Manager Email');
    }
    if (includeLineItems) {
      headers.push('Line Items Summary');
    }

    const rows = filteredInvoices.map((inv) => {
      const row: Array<string | number> = [
        inv.id,
        inv.invoiceNumber,
        inv.vendor,
        inv.invoiceDate,
        inv.dueDate,
        inv.status,
      ];
      if (includePoDetails) {
        row.push(
          inv.poNumber || 'None',
          inv.poAmount !== undefined ? inv.poAmount.toFixed(2) : '',
          inv.paymentId || '',
          inv.ocrConfidence,
        );
      }
      if (includeTaxBreakdown) {
        row.push(inv.subtotal.toFixed(2), inv.gst.toFixed(2), inv.amount.toFixed(2));
      } else {
        row.push(inv.amount.toFixed(2));
      }
      if (includeAuditNotes) {
        row.push(
          inv.exceptionCategory || '',
          inv.reviewerNote || '',
          inv.resolvedBy || '',
          inv.assignedManager || '',
          inv.assignedManagerEmail || '',
        );
      }
      if (includeLineItems) {
        const summary = inv.lineItems
          .map((li) => `${li.description} (x${li.quantity}: ₹${li.total.toFixed(2)})`)
          .join(' | ');
        row.push(summary);
      }
      return row;
    });

    const dateStamp = new Date().toISOString().slice(0, 10);
    const scopeSlug = statusFilter === 'all' ? 'all' : statusFilter.toLowerCase().replace(/\s+/g, '-');
    const filename = `backoffice-ai-invoices-${scopeSlug}-${dateStamp}.csv`;

    downloadCsv(filename, headers, rows, { bom: useExcelBom });
    onNotify?.(`Exported ${filteredInvoices.length} invoice${filteredInvoices.length === 1 ? '' : 's'} to ${filename}.`);
  };

  const exportFullLedger = () => {
    const filename = 'backoffice-ai-full-reconciliation-report.csv';
    downloadCsv(
      filename,
      ['Invoice Number', 'Vendor', 'Invoice Date', 'Due Date', 'PO Number', 'Subtotal', 'GST', 'Total Amount', 'Status', 'OCR Confidence'],
      invoices.map((i) => [
        i.invoiceNumber,
        i.vendor,
        i.invoiceDate,
        i.dueDate,
        i.poNumber || 'None',
        i.subtotal.toFixed(2),
        i.gst.toFixed(2),
        i.amount.toFixed(2),
        i.status,
        `${i.ocrConfidence}%`,
      ]),
      { bom: useExcelBom },
    );
    onNotify?.(`Exported full ledger (${invoices.length} invoices) to ${filename}.`);
  };

  const exportExceptionsReport = () => {
    const exc = invoices.filter((i) => i.status !== 'Matched');
    const filename = 'backoffice-ai-exceptions-audit.csv';
    downloadCsv(
      filename,
      ['Invoice Number', 'Vendor', 'Amount', 'Exception Category', 'Status', 'Reviewer Note'],
      exc.map((i) => [
        i.invoiceNumber,
        i.vendor,
        i.amount.toFixed(2),
        i.exceptionCategory || i.status,
        i.status,
        i.reviewerNote || '',
      ]),
      { bom: useExcelBom },
    );
    onNotify?.(`Exported ${exc.length} exception record${exc.length === 1 ? '' : 's'} to ${filename}.`);
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="text-lg font-semibold text-on-surface">Audit &amp; Reconciliation Reports</h2>
        <p className="text-[13px] text-on-surface-variant">
          Download structured CSV and Excel-ready audit summaries segmented by status, vendor, and ledger fields
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-surface-container border border-outline-variant rounded-md p-4">
          <span className="text-xs text-on-surface-variant">Active Batch Value</span>
          <p className="font-mono text-2xl font-semibold text-on-surface tabular-nums mt-1">{formatCurrency(totalSpend)}</p>
        </div>
        <div className="bg-surface-container border border-outline-variant rounded-md p-4">
          <span className="text-xs text-on-surface-variant">Total Extracted GST</span>
          <p className="font-mono text-2xl font-semibold text-on-surface tabular-nums mt-1">{formatCurrency(totalGst)}</p>
        </div>
        <div className="bg-surface-container border border-outline-variant rounded-md p-4">
          <span className="text-xs text-on-surface-variant">Open Exception Items</span>
          <p className="font-mono text-2xl font-semibold text-warning tabular-nums mt-1">{exceptionCount}</p>
        </div>
      </div>

      <ReportsChartsSection invoices={invoices} />

      {/* Custom Offline CSV Archive Builder */}
      <section className="bg-surface-container border border-outline-variant rounded-md p-6 flex flex-col gap-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-outline-variant pb-4">
          <div>
            <h3 className="text-base font-semibold text-on-surface">Custom Invoice CSV Export (Offline Archive)</h3>
            <p className="text-[13px] text-on-surface-variant mt-0.5">
              Filter records and choose which reconciliation, tax, and audit columns to include for offline bookkeeping.
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <div className="text-right">
              <span className="text-[11px] text-on-surface-variant block">Matching Selection</span>
              <span className="font-mono text-sm font-semibold text-on-surface tabular-nums">
                {filteredInvoices.length} {filteredInvoices.length === 1 ? 'invoice' : 'invoices'} · {formatCurrency(filteredTotal)}
              </span>
            </div>
            <button
              type="button"
              onClick={exportCustomCsv}
              disabled={filteredInvoices.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2 rounded bg-primary text-on-primary hover:bg-primary/90 disabled:opacity-50 text-sm font-medium cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Export Filtered CSV</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="report-csv-status" className="text-xs font-medium text-on-surface">
              Invoice Status Scope
            </label>
            <select
              id="report-csv-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | 'exceptions' | InvoiceStatus)}
              className="rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-xs text-on-surface focus:border-primary focus:outline-none"
            >
              <option value="all">All Invoices ({invoices.length})</option>
              <option value="Matched">Matched Only</option>
              <option value="exceptions">All Exceptions ({exceptionCount})</option>
              <option value="Mismatch">Mismatch</option>
              <option value="Duplicate">Duplicate</option>
              <option value="Missing PO">Missing PO</option>
              <option value="Low OCR">Low OCR</option>
              <option value="Exception">Exception</option>
              <option value="Pending Reconciliation">Pending Reconciliation</option>
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="report-csv-vendor" className="text-xs font-medium text-on-surface">
              Vendor Filter
            </label>
            <select
              id="report-csv-vendor"
              value={vendorFilter}
              onChange={(e) => setVendorFilter(e.target.value)}
              className="rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-xs text-on-surface focus:border-primary focus:outline-none"
            >
              <option value="all">All Vendors ({uniqueVendors.length})</option>
              {uniqueVendors.map((vendor) => (
                <option key={vendor} value={vendor}>
                  {vendor}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="report-csv-encoding" className="text-xs font-medium text-on-surface">
              CSV Encoding Format
            </label>
            <select
              id="report-csv-encoding"
              value={useExcelBom ? 'excel-csv' : 'csv'}
              onChange={(e) => setUseExcelBom(e.target.value === 'excel-csv')}
              className="rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-xs text-on-surface focus:border-primary focus:outline-none"
            >
              <option value="csv">Standard RFC-4180 CSV (UTF-8)</option>
              <option value="excel-csv">Excel-Compatible CSV (UTF-8 BOM)</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 pt-1">
          <span className="text-xs font-medium text-on-surface-variant">Included Columns:</span>
          <label className="inline-flex items-center gap-2 text-xs text-on-surface cursor-pointer">
            <input
              type="checkbox"
              checked={includePoDetails}
              onChange={(e) => setIncludePoDetails(e.target.checked)}
              className="w-3.5 h-3.5 accent-primary"
            />
            <span>PO, Payment ID &amp; OCR Score</span>
          </label>
          <label className="inline-flex items-center gap-2 text-xs text-on-surface cursor-pointer">
            <input
              type="checkbox"
              checked={includeTaxBreakdown}
              onChange={(e) => setIncludeTaxBreakdown(e.target.checked)}
              className="w-3.5 h-3.5 accent-primary"
            />
            <span>Subtotal &amp; GST Breakdown</span>
          </label>
          <label className="inline-flex items-center gap-2 text-xs text-on-surface cursor-pointer">
            <input
              type="checkbox"
              checked={includeAuditNotes}
              onChange={(e) => setIncludeAuditNotes(e.target.checked)}
              className="w-3.5 h-3.5 accent-primary"
            />
            <span>Exception Category &amp; Reviewer Notes</span>
          </label>
          <label className="inline-flex items-center gap-2 text-xs text-on-surface cursor-pointer">
            <input
              type="checkbox"
              checked={includeLineItems}
              onChange={(e) => setIncludeLineItems(e.target.checked)}
              className="w-3.5 h-3.5 accent-primary"
            />
            <span>Line Items Summary</span>
          </label>
        </div>

        {/* Live CSV Preview */}
        <div className="bg-surface-container-low border border-outline-variant rounded overflow-hidden">
          <div className="px-3 py-2 border-b border-outline-variant flex items-center justify-between text-[11px] text-on-surface-variant">
            <span>Export Preview ({Math.min(5, filteredInvoices.length)} of {filteredInvoices.length} rows)</span>
            <span className="font-mono">
              {useExcelBom ? 'UTF-8 with BOM' : 'UTF-8'}
            </span>
          </div>
          {filteredInvoices.length === 0 ? (
            <div className="p-4 text-xs text-on-surface-variant text-center">
              No invoices match the selected status and vendor filters.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="border-b border-outline-variant text-on-surface-variant">
                  <tr>
                    <th className="py-2 px-3 font-medium">Invoice #</th>
                    <th className="py-2 px-3 font-medium">Vendor</th>
                    <th className="py-2 px-3 font-medium">Date</th>
                    {includePoDetails && <th className="py-2 px-3 font-medium">PO #</th>}
                    {includeTaxBreakdown && <th className="py-2 px-3 font-medium text-right">GST</th>}
                    <th className="py-2 px-3 font-medium text-right">Total</th>
                    <th className="py-2 px-3 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant">
                  {filteredInvoices.slice(0, 5).map((inv) => (
                    <tr key={inv.id}>
                      <td className="py-2 px-3 font-mono text-on-surface whitespace-nowrap">{inv.invoiceNumber}</td>
                      <td className="py-2 px-3 text-on-surface whitespace-nowrap">{inv.vendor}</td>
                      <td className="py-2 px-3 text-on-surface-variant whitespace-nowrap tabular-nums">{inv.invoiceDate}</td>
                      {includePoDetails && (
                        <td className="py-2 px-3 font-mono text-on-surface-variant whitespace-nowrap">
                          {inv.poNumber || 'None'}
                        </td>
                      )}
                      {includeTaxBreakdown && (
                        <td className="py-2 px-3 font-mono text-on-surface-variant text-right whitespace-nowrap tabular-nums">
                          {formatCurrency(inv.gst)}
                        </td>
                      )}
                      <td className="py-2 px-3 font-mono text-on-surface text-right whitespace-nowrap tabular-nums">
                        {formatCurrency(inv.amount)}
                      </td>
                      <td className="py-2 px-3 whitespace-nowrap">
                        <StatusBadge status={inv.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <article className="bg-surface-container border border-outline-variant rounded-md p-6 flex flex-col justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h3 className="text-base font-semibold text-on-surface">Full Reconciliation Ledger (CSV)</h3>
            <p className="text-[13px] text-on-surface-variant">
              Complete invoice breakdown including vendor, PO reference, GST, subtotal, and match status for all {invoices.length} active records.
            </p>
          </div>
          <button
            type="button"
            onClick={exportFullLedger}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-primary text-on-primary hover:bg-primary/90 text-sm font-medium self-start cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Download Full Ledger</span>
          </button>
        </article>

        <article className="bg-surface-container border border-outline-variant rounded-md p-6 flex flex-col justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h3 className="text-base font-semibold text-on-surface">Exceptions &amp; Duplicate Audit Log</h3>
            <p className="text-[13px] text-on-surface-variant">
              Filtered export of flagged variances, duplicate detections, and missing PO entries with reviewer notes.
            </p>
          </div>
          <button
            type="button"
            onClick={exportExceptionsReport}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-surface-container-high border border-outline-variant text-on-surface hover:border-outline text-sm font-medium self-start cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Download Exceptions CSV</span>
          </button>
        </article>

        <article className="bg-surface-container border border-outline-variant rounded-md p-6 flex flex-col justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h3 className="text-base font-semibold text-on-surface">Sync to Google Sheets</h3>
            <p className="text-[13px] text-on-surface-variant">
              Push reconciled invoices, exceptions, or purchase orders directly into a live Google Spreadsheet.
            </p>
          </div>
          {onOpenGoogleSheets && (
            <button
              type="button"
              onClick={onOpenGoogleSheets}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-secondary-container text-on-secondary-container hover:brightness-110 text-sm font-medium self-start cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Open Google Sheets Sync</span>
            </button>
          )}
        </article>
      </div>
    </div>
  );
};

/* 8. Settings View */
export const SettingsView: React.FC<{
  settings: WorkspaceSettings;
  members?: TeamMember[];
  onSaveSettings: (updated: WorkspaceSettings) => void;
  onResetDemoData: () => void;
}> = ({ settings, members = [], onSaveSettings, onResetDemoData }) => {
  const [form, setForm] = useState<WorkspaceSettings>(settings);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSettings(form);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 3000);
  };

  const handleSelectDefaultMember = (email: string) => {
    if (!email) return;
    const match = members.find((m) => m.email.toLowerCase() === email.toLowerCase());
    if (match) {
      setForm((prev) => ({
        ...prev,
        defaultAccountManagerName: match.name,
        defaultAccountManagerEmail: match.email,
      }));
    }
  };

  return (
    <div className="max-w-2xl flex flex-col gap-6">
      <div>
        <h2 className="text-lg font-semibold text-on-surface">Workspace &amp; Automation Controls</h2>
        <p className="text-[13px] text-on-surface-variant">
          Configure three-way match tolerance, duplicate prevention, and automated escalation email routing
        </p>
      </div>

      <form onSubmit={handleSubmit} className="bg-surface-container border border-outline-variant rounded-md p-6 flex flex-col gap-5">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="org-name" className="text-xs font-medium text-on-surface">Organization Name</label>
          <input
            id="org-name"
            type="text"
            required
            value={form.organizationName}
            onChange={(e) => setForm({ ...form, organizationName: e.target.value })}
            className="rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-sm text-on-surface focus:border-primary focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="variance-tol" className="text-xs font-medium text-on-surface">
              PO Variance Tolerance (%)
            </label>
            <input
              id="variance-tol"
              type="number"
              step="0.5"
              min="0"
              max="25"
              value={form.varianceTolerancePercent}
              onChange={(e) => setForm({ ...form, varianceTolerancePercent: Number(e.target.value) })}
              className="rounded bg-surface-container-low border border-outline-variant px-3 py-2 font-mono text-sm text-on-surface focus:border-primary focus:outline-none"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="ocr-thresh" className="text-xs font-medium text-on-surface">
              Minimum OCR Confidence (%)
            </label>
            <input
              id="ocr-thresh"
              type="number"
              min="50"
              max="99"
              value={form.autoApproveThreshold}
              onChange={(e) => setForm({ ...form, autoApproveThreshold: Number(e.target.value) })}
              className="rounded bg-surface-container-low border border-outline-variant px-3 py-2 font-mono text-sm text-on-surface focus:border-primary focus:outline-none"
            />
          </div>
        </div>

        <div className="flex items-center justify-between py-2 border-t border-b border-outline-variant">
          <div>
            <span className="text-sm font-medium text-on-surface block">Strict Duplicate Detection</span>
            <span className="text-xs text-on-surface-variant">Automatically block repeated invoice numbers across vendors</span>
          </div>
          <input
            type="checkbox"
            aria-label="Enable strict duplicate detection"
            checked={form.duplicateCheckEnabled}
            onChange={(e) => setForm({ ...form, duplicateCheckEnabled: e.target.checked })}
            className="w-4 h-4 accent-primary cursor-pointer"
          />
        </div>

        {/* Automated Escalation Emails */}
        <div className="flex flex-col gap-4 pb-2 border-b border-outline-variant">
          <div className="flex items-center justify-between gap-4">
            <div>
              <span className="text-sm font-medium text-on-surface block">Automated Account Manager Escalation Emails</span>
              <span className="text-xs text-on-surface-variant">
                Prepare a summary email alert whenever an invoice changes to Exception or Pending Reconciliation
              </span>
            </div>
            <input
              type="checkbox"
              aria-label="Enable automated exception summary emails"
              checked={form.autoNotifyOnException ?? true}
              onChange={(e) => setForm({ ...form, autoNotifyOnException: e.target.checked })}
              className="w-4 h-4 accent-primary cursor-pointer"
            />
          </div>

          {members.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <label htmlFor="default-mgr-preset" className="text-xs font-medium text-on-surface">
                Quick-Fill from Team Directory
              </label>
              <select
                id="default-mgr-preset"
                value={
                  members.some(
                    (m) => m.email.toLowerCase() === (form.defaultAccountManagerEmail || '').toLowerCase(),
                  )
                    ? form.defaultAccountManagerEmail
                    : ''
                }
                onChange={(e) => handleSelectDefaultMember(e.target.value)}
                className="rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-xs text-on-surface focus:border-primary focus:outline-none"
              >
                <option value="">Select team member preset...</option>
                {members.map((m) => (
                  <option key={m.id} value={m.email}>
                    {m.name} ({m.role}) — {m.email}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="default-mgr-name" className="text-xs font-medium text-on-surface">
                Default Account Manager Name
              </label>
              <input
                id="default-mgr-name"
                type="text"
                value={form.defaultAccountManagerName || ''}
                onChange={(e) => setForm({ ...form, defaultAccountManagerName: e.target.value })}
                placeholder="Priya Nair"
                className="rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-sm text-on-surface focus:border-primary focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="default-mgr-email" className="text-xs font-medium text-on-surface">
                Default Account Manager Email
              </label>
              <input
                id="default-mgr-email"
                type="email"
                value={form.defaultAccountManagerEmail || ''}
                onChange={(e) => setForm({ ...form, defaultAccountManagerEmail: e.target.value })}
                placeholder="priya.nair@northstarops.io"
                className="rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-sm text-on-surface focus:border-primary focus:outline-none"
              />
            </div>
          </div>
        </div>

        {savedNotice && (
          <div className="rounded bg-secondary-container px-3 py-2 text-xs text-on-secondary-container flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-secondary" />
            <span>Automation thresholds and notification routing updated.</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            type="button"
            onClick={onResetDemoData}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded bg-surface-container-high border border-outline-variant text-on-surface-variant hover:text-on-surface text-xs font-medium cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Sample Data</span>
          </button>
          <button
            type="submit"
            className="px-4 py-2 rounded bg-primary text-on-primary hover:bg-primary/90 text-sm font-medium cursor-pointer"
          >
            Save Preferences
          </button>
        </div>
      </form>
    </div>
  );
};
