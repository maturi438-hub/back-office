import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Copy,
  Download,
  FileEdit,
  History,
  ScanLine,
  ShieldAlert,
} from 'lucide-react';
import { AuditActionType, AuditLogEntry, Invoice } from '../types';
import { downloadCsv } from '../utils/csvExport';
import { StatusBadge } from './StatusBadge';

interface AuditLogViewProps {
  logs: AuditLogEntry[];
  invoices: Invoice[];
  searchQuery: string;
  onInspectInvoice: (invoice: Invoice) => void;
}

const ACTION_FILTERS: Array<'all' | AuditActionType> = [
  'all',
  'Approved & Matched',
  'Status Changed',
  'Duplicate Flagged',
  'Note Updated',
  'Invoice Extracted',
  'Sheet Imported',
];

function getActionIcon(action: AuditActionType) {
  switch (action) {
    case 'Approved & Matched':
      return <CheckCircle2 className="w-4 h-4 text-secondary shrink-0" aria-hidden="true" />;
    case 'Duplicate Flagged':
      return <Copy className="w-4 h-4 text-error shrink-0" aria-hidden="true" />;
    case 'Status Changed':
      return <ShieldAlert className="w-4 h-4 text-warning shrink-0" aria-hidden="true" />;
    case 'Note Updated':
      return <FileEdit className="w-4 h-4 text-on-primary-container shrink-0" aria-hidden="true" />;
    case 'Invoice Extracted':
    case 'Sheet Imported':
      return <ScanLine className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />;
  }
}

export const AuditLogView: React.FC<AuditLogViewProps> = ({
  logs,
  invoices,
  searchQuery,
  onInspectInvoice,
}) => {
  const [actionFilter, setActionFilter] = useState<'all' | AuditActionType>('all');
  const [actorFilter, setActorFilter] = useState<string>('all');

  const uniqueActors = useMemo(() => {
    const set = new Set(logs.map((l) => l.actorName));
    return Array.from(set);
  }, [logs]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return logs.filter((entry) => {
      const matchesAction = actionFilter === 'all' || entry.action === actionFilter;
      const matchesActor = actorFilter === 'all' || entry.actorName === actorFilter;
      const matchesQuery =
        !q ||
        entry.invoiceNumber.toLowerCase().includes(q) ||
        entry.vendor.toLowerCase().includes(q) ||
        entry.note.toLowerCase().includes(q) ||
        entry.actorName.toLowerCase().includes(q) ||
        (entry.poNumber || '').toLowerCase().includes(q);
      return matchesAction && matchesActor && matchesQuery;
    });
  }, [logs, actionFilter, actorFilter, searchQuery]);

  const summary = useMemo(() => {
    const approvals = logs.filter((l) => l.action === 'Approved & Matched').length;
    const statusChanges = logs.filter(
      (l) => l.action === 'Status Changed' || l.action === 'Duplicate Flagged',
    ).length;
    const humanReviews = logs.filter((l) => l.actorRole !== 'AI Pipeline').length;
    return {
      total: logs.length,
      approvals,
      statusChanges,
      humanReviews,
    };
  }, [logs]);

  const handleExportAuditCsv = () => {
    downloadCsv(
      'backoffice-ai-audit-log.csv',
      [
        'Timestamp',
        'Invoice Number',
        'Vendor',
        'Action',
        'Previous Status',
        'New Status',
        'PO Reference',
        'Reviewer / Actor',
        'Role',
        'Reconciliation Note',
      ],
      filteredLogs.map((l) => [
        l.timestamp,
        l.invoiceNumber,
        l.vendor,
        l.action,
        l.previousStatus || '—',
        l.newStatus,
        l.poNumber || '—',
        l.actorName,
        l.actorRole,
        l.note,
      ]),
    );
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Audit Summary KPI Strip */}
      <section aria-label="Audit Trail Summary" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <article className="bg-surface-container border border-outline-variant rounded-md p-4 flex flex-col justify-between gap-2">
          <span className="text-xs font-medium text-on-surface-variant">Total Audit Events</span>
          <p className="text-2xl font-semibold text-on-surface tabular-nums">{summary.total}</p>
        </article>
        <article className="bg-surface-container border border-outline-variant rounded-md p-4 flex flex-col justify-between gap-2">
          <span className="text-xs font-medium text-on-surface-variant">Approvals &amp; Matches</span>
          <p className="text-2xl font-semibold text-secondary tabular-nums">{summary.approvals}</p>
        </article>
        <article className="bg-surface-container border border-outline-variant rounded-md p-4 flex flex-col justify-between gap-2">
          <span className="text-xs font-medium text-on-surface-variant">Exceptions &amp; Flags</span>
          <p className="text-2xl font-semibold text-warning tabular-nums">{summary.statusChanges}</p>
        </article>
        <article className="bg-surface-container border border-outline-variant rounded-md p-4 flex flex-col justify-between gap-2">
          <span className="text-xs font-medium text-on-surface-variant">Human Sign-Offs &amp; Notes</span>
          <p className="text-2xl font-semibold text-on-primary-container tabular-nums">{summary.humanReviews}</p>
        </article>
      </section>

      {/* Filters & Export Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-on-surface">Invoice Audit Trail</h2>
          <p className="text-[13px] text-on-surface-variant">
            Immutable chronological record of invoice status transitions, PO links, and reviewer notes
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by audit action"
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value as 'all' | AuditActionType)}
            className="rounded bg-surface-container border border-outline-variant px-3 py-2 text-xs font-medium text-on-surface focus:border-primary focus:outline-none"
          >
            {ACTION_FILTERS.map((act) => (
              <option key={act} value={act}>
                {act === 'all' ? 'All Actions' : act}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by reviewer or actor"
            value={actorFilter}
            onChange={(e) => setActorFilter(e.target.value)}
            className="rounded bg-surface-container border border-outline-variant px-3 py-2 text-xs font-medium text-on-surface focus:border-primary focus:outline-none"
          >
            <option value="all">All Reviewers &amp; Systems</option>
            {uniqueActors.map((actor) => (
              <option key={actor} value={actor}>
                {actor}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleExportAuditCsv}
            className="inline-flex items-center gap-2 px-3 py-2 rounded bg-surface-container border border-outline-variant text-xs font-medium text-on-surface-variant hover:text-on-surface transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>Export Audit CSV</span>
          </button>
        </div>
      </div>

      {/* Audit Entries List */}
      {filteredLogs.length === 0 ? (
        <div className="bg-surface-container border border-outline-variant rounded-md p-10 text-center flex flex-col items-center gap-2">
          <History className="w-8 h-8 text-on-surface-variant" aria-hidden="true" />
          <h3 className="text-base font-semibold text-on-surface">No Matching Audit Entries</h3>
          <p className="text-sm text-on-surface-variant">
            Adjust your action filter or search term to view invoice history records.
          </p>
        </div>
      ) : (
        <div className="bg-surface-container border border-outline-variant rounded-md overflow-hidden">
          <div className="divide-y divide-outline-variant">
            {filteredLogs.map((entry) => {
              const linkedInvoice = invoices.find(
                (i) => i.id === entry.invoiceId || i.invoiceNumber === entry.invoiceNumber,
              );
              return (
                <article
                  key={entry.id}
                  className="p-4 md:p-5 hover:bg-surface-container-high/40 transition-colors flex flex-col gap-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-3">
                      {getActionIcon(entry.action)}
                      <span className="text-sm font-semibold text-on-surface">{entry.action}</span>
                      <span aria-hidden="true" className="text-on-surface-variant">·</span>
                      {linkedInvoice ? (
                        <button
                          type="button"
                          onClick={() => onInspectInvoice(linkedInvoice)}
                          className="font-mono text-xs font-semibold text-on-primary-container hover:underline cursor-pointer tabular-nums"
                        >
                          {entry.invoiceNumber}
                        </button>
                      ) : (
                        <span className="font-mono text-xs font-semibold text-on-surface tabular-nums">
                          {entry.invoiceNumber}
                        </span>
                      )}
                      <span className="text-xs text-on-surface-variant">{entry.vendor}</span>
                    </div>

                    <span className="font-mono text-xs text-on-surface-variant tabular-nums">
                      {entry.timestamp}
                    </span>
                  </div>

                  {/* Status Transition & PO Reference */}
                  <div className="flex flex-wrap items-center gap-2.5 pl-7">
                    {entry.previousStatus && (
                      <>
                        <StatusBadge status={entry.previousStatus} />
                        <ArrowRight className="w-3.5 h-3.5 text-on-surface-variant shrink-0" aria-hidden="true" />
                      </>
                    )}
                    <StatusBadge status={entry.newStatus} />
                    {entry.poNumber && (
                      <span className="font-mono text-xs text-on-surface-variant ml-1">
                        PO: {entry.poNumber}
                      </span>
                    )}
                  </div>

                  {/* Reconciliation Note */}
                  <p className="text-[13px] leading-relaxed text-on-surface pl-7">
                    {entry.note}
                  </p>

                  {/* Actor Attribution */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pl-7 text-xs text-on-surface-variant">
                    <span>
                      Recorded by <span className="text-on-surface font-medium">{entry.actorName}</span> ·{' '}
                      <span>{entry.actorRole}</span>
                    </span>
                    {linkedInvoice && (
                      <button
                        type="button"
                        onClick={() => onInspectInvoice(linkedInvoice)}
                        className="text-xs font-medium text-on-primary-container hover:underline cursor-pointer"
                      >
                        Inspect Invoice
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
