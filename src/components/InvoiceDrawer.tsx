import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  ExternalLink,
  FileCheck2,
  Globe,
  History,
  Loader2,
  X,
} from 'lucide-react';
import { AuditLogEntry, GroundingSource, Invoice, InvoiceStatus, PurchaseOrder } from '../types';
import { formatCurrency } from '../utils/csvExport';
import { StatusBadge } from './StatusBadge';
import { AudioRecorderButton } from './AudioRecorderButton';
import { lookupVendorApi } from '../services/api';

interface InvoiceDrawerProps {
  invoice: Invoice | null;
  authToken: string | null;
  purchaseOrders: PurchaseOrder[];
  auditLogs: AuditLogEntry[];
  reviewerName: string;
  onClose: () => void;
  onResolve: (id: string, status: InvoiceStatus, poNumber: string, note: string, reviewer: string) => void;
}

export const InvoiceDrawer: React.FC<InvoiceDrawerProps> = ({
  invoice,
  authToken,
  purchaseOrders,
  auditLogs,
  reviewerName,
  onClose,
  onResolve,
}) => {
  const [poInput, setPoInput] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const [vendorLookupLoading, setVendorLookupLoading] = useState(false);
  const [vendorLookupError, setVendorLookupError] = useState<string | null>(null);
  const [vendorSummary, setVendorSummary] = useState<string | null>(null);
  const [vendorSources, setVendorSources] = useState<GroundingSource[]>([]);

  useEffect(() => {
    if (invoice) {
      setPoInput(invoice.poNumber || '');
      setNoteInput(invoice.reviewerNote || '');
      setVoiceError(null);
      setVendorLookupError(null);
      setVendorSummary(null);
      setVendorSources([]);
    }
  }, [invoice]);

  if (!invoice) return null;

  const matchedPo = purchaseOrders.find((p) => p.poNumber === (poInput || invoice.poNumber));
  const variance = matchedPo ? invoice.amount - matchedPo.authorizedAmount : null;

  const handleVendorLookup = async () => {
    if (!authToken || vendorLookupLoading) return;
    setVendorLookupLoading(true);
    setVendorLookupError(null);
    try {
      const res = await lookupVendorApi(authToken, {
        vendor: invoice.vendor,
        invoiceNumber: invoice.invoiceNumber,
        amount: invoice.amount,
      });
      setVendorSummary(res.summary);
      setVendorSources(res.groundingSources || []);
    } catch (err: unknown) {
      setVendorLookupError(err instanceof Error ? err.message : 'Unable to verify vendor via Google Search.');
    } finally {
      setVendorLookupLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/70" role="dialog" aria-modal="true" aria-labelledby="drawer-invoice-title">
      <div className="w-full max-w-xl bg-surface-container-low border-l border-outline-variant h-full flex flex-col justify-between overflow-y-auto">
        <div className="p-6 flex flex-col gap-6">
          {/* Header */}
          <div className="flex items-start justify-between gap-4 border-b border-outline-variant pb-4">
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-3">
                <h2 id="drawer-invoice-title" className="font-mono text-lg font-semibold text-on-surface">
                  {invoice.invoiceNumber}
                </h2>
                <StatusBadge status={invoice.status} />
              </div>
              <p className="text-sm text-on-surface-variant">
                {invoice.vendor} · Issued {invoice.invoiceDate} · Due {invoice.dueDate}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close invoice drawer"
              className="w-8 h-8 rounded flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Financial Summary */}
          <div className="grid grid-cols-3 gap-3">
            <div className="bg-surface-container border border-outline-variant rounded p-3">
              <span className="text-xs text-on-surface-variant">Subtotal</span>
              <p className="font-mono text-sm font-semibold text-on-surface tabular-nums mt-1">
                {formatCurrency(invoice.subtotal)}
              </p>
            </div>
            <div className="bg-surface-container border border-outline-variant rounded p-3">
              <span className="text-xs text-on-surface-variant">GST / Tax</span>
              <p className="font-mono text-sm font-semibold text-on-surface tabular-nums mt-1">
                {formatCurrency(invoice.gst)}
              </p>
            </div>
            <div className="bg-surface-container border border-outline-variant rounded p-3">
              <span className="text-xs text-on-surface-variant">Total Amount</span>
              <p className="font-mono text-sm font-semibold text-on-surface tabular-nums mt-1">
                {formatCurrency(invoice.amount)}
              </p>
            </div>
          </div>

          {/* OCR & PO Match Check */}
          <div className="bg-surface-container border border-outline-variant rounded-md p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-on-surface">Three-Way Reconciliation Check</span>
              <span className="font-mono text-xs text-on-surface-variant tabular-nums">
                OCR Confidence: {invoice.ocrConfidence}%
              </span>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="drawer-po-select" className="text-xs text-on-surface-variant">
                Linked Purchase Order
              </label>
              <select
                id="drawer-po-select"
                value={poInput}
                onChange={(e) => setPoInput(e.target.value)}
                className="rounded bg-surface-container-low border border-outline-variant px-3 py-2 font-mono text-xs text-on-surface focus:border-primary focus:outline-none"
              >
                <option value="">-- No PO Linked --</option>
                {purchaseOrders.map((po) => (
                  <option key={po.id} value={po.poNumber}>
                    {po.poNumber} · {po.vendor} ({formatCurrency(po.authorizedAmount)})
                  </option>
                ))}
              </select>
            </div>

            {matchedPo ? (
              <div className="flex items-center justify-between text-xs pt-1 border-t border-outline-variant">
                <span className="text-on-surface-variant">
                  PO Authorized: <span className="font-mono text-on-surface tabular-nums">{formatCurrency(matchedPo.authorizedAmount)}</span>
                </span>
                {variance !== null && Math.abs(variance) < 0.01 ? (
                  <span className="text-secondary font-medium">Exact Match (₹0.00 variance)</span>
                ) : (
                  <span className="text-warning font-mono tabular-nums">
                    Variance: {variance! > 0 ? '+' : ''}
                    {formatCurrency(variance!)}
                  </span>
                )}
              </div>
            ) : (
              <p className="text-xs text-warning">No matching Purchase Order linked yet.</p>
            )}
          </div>

          {/* Vendor Verification via Google Search Grounding */}
          <div className="bg-surface-container border border-outline-variant rounded-md p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="text-xs font-medium text-on-surface">Vendor Verification (Google Search)</span>
                <p className="text-[11px] text-on-surface-variant">
                  Ground vendor legitimacy with live Google Search via gemini-4-hydrogen
                </p>
              </div>
              <button
                type="button"
                onClick={handleVendorLookup}
                disabled={vendorLookupLoading || !authToken}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-surface-container-low border border-outline-variant text-xs font-medium text-on-surface hover:border-primary disabled:opacity-50 cursor-pointer shrink-0"
              >
                {vendorLookupLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Globe className="w-3.5 h-3.5 text-primary" />}
                <span>{vendorLookupLoading ? 'Searching...' : 'Verify Vendor'}</span>
              </button>
            </div>

            {vendorLookupError && <p className="text-xs text-error">{vendorLookupError}</p>}

            {vendorSummary && (
              <div className="flex flex-col gap-2 pt-2 border-t border-outline-variant">
                <p className="text-xs text-on-surface whitespace-pre-wrap leading-relaxed">{vendorSummary}</p>
                {vendorSources.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {vendorSources.map((src) => (
                      <a
                        key={src.uri}
                        href={src.uri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2 py-1 rounded bg-surface-container-low border border-outline-variant text-[11px] text-on-primary-container hover:border-primary"
                      >
                        <ExternalLink className="w-3 h-3 shrink-0" />
                        <span className="truncate max-w-[180px]">{src.title}</span>
                      </a>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Extracted Line Items */}
          <div className="flex flex-col gap-2">
            <h3 className="text-xs font-semibold text-on-surface-variant">Extracted Line Items</h3>
            <div className="bg-surface-container border border-outline-variant rounded-md overflow-hidden">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-surface-container-low border-b border-outline-variant">
                  <tr>
                    <th className="py-2 px-3 font-medium text-on-surface-variant">Description</th>
                    <th className="py-2 px-3 font-medium text-on-surface-variant text-right">Qty</th>
                    <th className="py-2 px-3 font-medium text-on-surface-variant text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant">
                  {invoice.lineItems.map((item, idx) => (
                    <tr key={idx}>
                      <td className="py-2.5 px-3 text-on-surface">{item.description}</td>
                      <td className="py-2.5 px-3 font-mono text-on-surface-variant text-right tabular-nums">{item.quantity}</td>
                      <td className="py-2.5 px-3 font-mono text-on-surface text-right tabular-nums">{formatCurrency(item.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Reviewer Notes with Voice Dictation */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="drawer-review-note" className="text-xs font-medium text-on-surface">
                Audit Trail / Reviewer Commentary
              </label>
              <AudioRecorderButton
                authToken={authToken}
                compact
                label="Voice Note"
                onTranscript={(transcript) => {
                  setVoiceError(null);
                  setNoteInput((prev) => (prev.trim() ? `${prev.trim()} ${transcript}` : transcript));
                }}
                onError={(msg) => setVoiceError(msg)}
              />
            </div>
            {voiceError && <p className="text-xs text-error">{voiceError}</p>}
            <textarea
              id="drawer-review-note"
              rows={3}
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder="Document approval rationale, PO variance notes, or dictate via microphone..."
              className="rounded bg-surface-container border border-outline-variant px-3 py-2 text-sm text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:outline-none"
            />
          </div>

          {/* Per-Invoice Audit History */}
          {(() => {
            const invoiceHistory = auditLogs.filter(
              (entry) => entry.invoiceId === invoice.id || entry.invoiceNumber === invoice.invoiceNumber,
            );
            return (
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-on-surface-variant">
                  <History className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Audit History ({invoiceHistory.length})</span>
                </div>
                {invoiceHistory.length === 0 ? (
                  <p className="text-xs text-on-surface-variant bg-surface-container border border-outline-variant rounded p-3">
                    No prior changes recorded for this invoice yet.
                  </p>
                ) : (
                  <div className="bg-surface-container border border-outline-variant rounded-md divide-y divide-outline-variant">
                    {invoiceHistory.map((entry) => (
                      <div key={entry.id} className="p-3 flex flex-col gap-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-on-surface">{entry.action}</span>
                          <span className="font-mono text-[11px] text-on-surface-variant tabular-nums">
                            {entry.timestamp}
                          </span>
                        </div>
                        <p className="text-xs text-on-surface-variant leading-relaxed">{entry.note}</p>
                        <span className="text-[11px] text-on-surface-variant">
                          {entry.actorName} ({entry.actorRole})
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })()}
        </div>

        {/* Action Footer */}
        <div className="p-4 border-t border-outline-variant bg-surface-container flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onResolve(invoice.id, 'Duplicate', poInput, noteInput || 'Confirmed duplicate entry.', reviewerName)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded bg-error-container text-on-error-container hover:brightness-110 text-xs font-medium cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Flag Duplicate</span>
          </button>

          <div className="flex items-center gap-2">
            {invoice.status !== 'Matched' && (
              <button
                type="button"
                onClick={() =>
                  onResolve(
                    invoice.id,
                    'Matched',
                    poInput || invoice.poNumber,
                    noteInput || `Approved by ${reviewerName}.`,
                    reviewerName,
                  )
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-secondary text-on-secondary hover:brightness-110 text-xs font-semibold cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Approve &amp; Match</span>
              </button>
            )}
            {invoice.status === 'Matched' && (
              <button
                type="button"
                onClick={() => onResolve(invoice.id, 'Matched', poInput, noteInput, reviewerName)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-primary text-on-primary hover:bg-primary/90 text-xs font-medium cursor-pointer"
              >
                <FileCheck2 className="w-3.5 h-3.5" />
                <span>Save Note</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
