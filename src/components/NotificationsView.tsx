import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Mail,
  Send,
  Server,
} from 'lucide-react';
import type { EmailNotificationRecord, Invoice, NotificationDeliveryStatus } from '../types';
import { formatCurrency } from '../utils/csvExport';
import { StatusBadge } from './StatusBadge';

interface NotificationsViewProps {
  notifications: EmailNotificationRecord[];
  invoices: Invoice[];
  searchQuery: string;
  googleEmail: string | null;
  hasGmailToken: boolean;
  isConnectingGoogle: boolean;
  onConnectGoogle: () => Promise<void>;
  onRequestGmailSend: (notification: EmailNotificationRecord) => void;
  onDispatchSmtp: (notification: EmailNotificationRecord) => Promise<void>;
  onInspectInvoice: (invoice: Invoice) => void;
  onOpenSettings: () => void;
}

export const NotificationsView: React.FC<NotificationsViewProps> = ({
  notifications,
  invoices,
  searchQuery,
  googleEmail,
  hasGmailToken,
  isConnectingGoogle,
  onConnectGoogle,
  onRequestGmailSend,
  onDispatchSmtp,
  onInspectInvoice,
  onOpenSettings,
}) => {
  const [statusFilter, setStatusFilter] = useState<'all' | NotificationDeliveryStatus>('all');
  const [triggerFilter, setTriggerFilter] = useState<'all' | 'Exception' | 'Pending Reconciliation'>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [smtpBusyId, setSmtpBusyId] = useState<string | null>(null);

  const summary = useMemo(() => {
    return {
      total: notifications.length,
      sent: notifications.filter((n) => n.deliveryStatus === 'Sent').length,
      pending: notifications.filter(
        (n) => n.deliveryStatus === 'Pending Confirmation' || n.deliveryStatus === 'Queued',
      ).length,
      failed: notifications.filter((n) => n.deliveryStatus === 'Failed').length,
    };
  }, [notifications]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return notifications.filter((item) => {
      const matchesDelivery = statusFilter === 'all' || item.deliveryStatus === statusFilter;
      const matchesTrigger = triggerFilter === 'all' || item.triggerStatus === triggerFilter;
      const matchesQuery =
        !q ||
        item.invoiceNumber.toLowerCase().includes(q) ||
        item.vendor.toLowerCase().includes(q) ||
        item.recipientName.toLowerCase().includes(q) ||
        item.recipientEmail.toLowerCase().includes(q) ||
        item.subject.toLowerCase().includes(q);
      return matchesDelivery && matchesTrigger && matchesQuery;
    });
  }, [notifications, statusFilter, triggerFilter, searchQuery]);

  const handleSmtpClick = async (item: EmailNotificationRecord) => {
    setSmtpBusyId(item.id);
    try {
      await onDispatchSmtp(item);
    } finally {
      setSmtpBusyId(null);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* KPI Strip */}
      <section aria-label="Notification Dispatch Summary" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <article className="bg-surface-container border border-outline-variant rounded-md p-4 flex flex-col justify-between gap-2">
          <span className="text-xs font-medium text-on-surface-variant">Total Escalation Alerts</span>
          <p className="text-2xl font-semibold text-on-surface tabular-nums">{summary.total}</p>
        </article>
        <article className="bg-surface-container border border-outline-variant rounded-md p-4 flex flex-col justify-between gap-2">
          <span className="text-xs font-medium text-on-surface-variant">Delivered Summary Emails</span>
          <p className="text-2xl font-semibold text-secondary tabular-nums">{summary.sent}</p>
        </article>
        <article className="bg-surface-container border border-outline-variant rounded-md p-4 flex flex-col justify-between gap-2">
          <span className="text-xs font-medium text-on-surface-variant">Awaiting Gmail Confirmation</span>
          <p className="text-2xl font-semibold text-warning tabular-nums">{summary.pending}</p>
        </article>
        <article className="bg-surface-container border border-outline-variant rounded-md p-4 flex flex-col justify-between gap-2">
          <span className="text-xs font-medium text-on-surface-variant">Delivery Failures</span>
          <p className="text-2xl font-semibold text-error tabular-nums">{summary.failed}</p>
        </article>
      </section>

      {/* Gmail Dispatch Status Banner */}
      <section className="bg-surface-container border border-outline-variant rounded-md p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
            <Mail className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-on-surface">
              Automated Account Manager Escalation Alerts
            </h2>
            <p className="text-xs text-on-surface-variant mt-0.5">
              Summary emails are generated automatically whenever an invoice transitions to{' '}
              <span className="text-on-surface font-medium">Exception</span> or{' '}
              <span className="text-on-surface font-medium">Pending Reconciliation</span>.{' '}
              {hasGmailToken && googleEmail ? (
                <span>
                  Connected Gmail sender: <span className="font-mono text-secondary">{googleEmail}</span>
                </span>
              ) : (
                <span>Connect Google Workspace to confirm and send queued alerts directly via Gmail.</span>
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {!hasGmailToken && (
            <button
              type="button"
              disabled={isConnectingGoogle}
              onClick={onConnectGoogle}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded bg-primary text-on-primary hover:bg-primary/90 disabled:opacity-50 text-xs font-medium cursor-pointer"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>{isConnectingGoogle ? 'Connecting...' : 'Connect Gmail'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenSettings}
            className="px-3 py-2 rounded bg-surface-container-low border border-outline-variant text-xs font-medium text-on-surface hover:border-primary cursor-pointer"
          >
            Routing Settings
          </button>
        </div>
      </section>

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-lg font-semibold text-on-surface">Notification Dispatch Log</h3>
          <p className="text-[13px] text-on-surface-variant">
            Inspect generated summary emails, confirm Gmail dispatch, or retry delivery
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by trigger status"
            value={triggerFilter}
            onChange={(e) => setTriggerFilter(e.target.value as 'all' | 'Exception' | 'Pending Reconciliation')}
            className="rounded bg-surface-container border border-outline-variant px-3 py-2 text-xs font-medium text-on-surface focus:border-primary focus:outline-none"
          >
            <option value="all">All Trigger Statuses</option>
            <option value="Exception">Exception</option>
            <option value="Pending Reconciliation">Pending Reconciliation</option>
          </select>

          <select
            aria-label="Filter by delivery status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | NotificationDeliveryStatus)}
            className="rounded bg-surface-container border border-outline-variant px-3 py-2 text-xs font-medium text-on-surface focus:border-primary focus:outline-none"
          >
            <option value="all">All Delivery States</option>
            <option value="Pending Confirmation">Pending Confirmation</option>
            <option value="Sent">Sent</option>
            <option value="Queued">Queued</option>
            <option value="Failed">Failed</option>
          </select>
        </div>
      </div>

      {/* Dispatch Queue List */}
      {filtered.length === 0 ? (
        <div className="bg-surface-container border border-outline-variant rounded-md p-10 text-center flex flex-col items-center gap-2">
          <Mail className="w-8 h-8 text-on-surface-variant" aria-hidden="true" />
          <h4 className="text-base font-semibold text-on-surface">No Email Notifications Found</h4>
          <p className="text-sm text-on-surface-variant max-w-md">
            Update an invoice status to Exception or Pending Reconciliation in the invoice drawer to trigger an automated summary alert.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {filtered.map((item) => {
            const isExpanded = expandedId === item.id;
            const linkedInvoice = invoices.find(
              (inv) => inv.id === item.invoiceId || inv.invoiceNumber === item.invoiceNumber,
            );

            return (
              <article
                key={item.id}
                className="bg-surface-container border border-outline-variant rounded-md overflow-hidden"
              >
                <div className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="flex flex-col gap-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2.5">
                      {linkedInvoice ? (
                        <button
                          type="button"
                          onClick={() => onInspectInvoice(linkedInvoice)}
                          className="font-mono text-sm font-semibold text-on-primary-container hover:underline cursor-pointer tabular-nums"
                        >
                          {item.invoiceNumber}
                        </button>
                      ) : (
                        <span className="font-mono text-sm font-semibold text-on-surface tabular-nums">
                          {item.invoiceNumber}
                        </span>
                      )}
                      <StatusBadge status={item.triggerStatus} />
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold ${
                          item.deliveryStatus === 'Sent'
                            ? 'bg-secondary-container text-on-secondary-container'
                            : item.deliveryStatus === 'Failed'
                              ? 'bg-error-container text-on-error-container'
                              : 'bg-warning-container text-on-warning-container'
                        }`}
                      >
                        {item.deliveryStatus === 'Sent' ? (
                          <CheckCircle2 className="w-3 h-3 text-secondary" aria-hidden="true" />
                        ) : item.deliveryStatus === 'Failed' ? (
                          <AlertTriangle className="w-3 h-3 text-error" aria-hidden="true" />
                        ) : (
                          <Clock className="w-3 h-3 text-warning" aria-hidden="true" />
                        )}
                        <span>{item.deliveryStatus}</span>
                      </span>
                      <span className="font-mono text-xs text-on-surface-variant tabular-nums">
                        {formatCurrency(item.amount)}
                      </span>
                    </div>

                    <p className="text-xs text-on-surface font-medium truncate">{item.subject}</p>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-on-surface-variant">
                      <span>
                        To: <span className="text-on-surface font-medium">{item.recipientName}</span>{' '}
                        <span className="font-mono">&lt;{item.recipientEmail}&gt;</span>
                      </span>
                      <span>·</span>
                      <span>Channel: {item.deliveryChannel === 'gmail' ? 'Gmail API' : item.deliveryChannel === 'smtp' ? 'Server SMTP' : 'Queue'}</span>
                      <span>·</span>
                      <span className="font-mono tabular-nums">
                        {item.sentAtLabel ? `Sent ${item.sentAtLabel}` : `Queued ${item.createdAtLabel}`}
                      </span>
                    </div>

                    {item.errorMessage && (
                      <p className="text-xs text-error mt-0.5">{item.errorMessage}</p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : item.id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-surface-container-low border border-outline-variant text-xs font-medium text-on-surface-variant hover:text-on-surface cursor-pointer"
                    >
                      {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      <span>{isExpanded ? 'Hide Summary' : 'Preview Email'}</span>
                    </button>

                    {item.deliveryStatus !== 'Sent' && (
                      <>
                        <button
                          type="button"
                          onClick={() => onRequestGmailSend(item)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-primary text-on-primary hover:bg-primary/90 text-xs font-semibold cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>Send via Gmail</span>
                        </button>
                        <button
                          type="button"
                          disabled={smtpBusyId === item.id}
                          onClick={() => handleSmtpClick(item)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-surface-container-low border border-outline-variant text-xs font-medium text-on-surface hover:border-primary disabled:opacity-50 cursor-pointer"
                        >
                          <Server className="w-3.5 h-3.5" />
                          <span>{smtpBusyId === item.id ? 'Sending...' : 'Server SMTP'}</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {isExpanded && (
                  <div className="px-4 pb-4 pt-3 border-t border-outline-variant bg-surface-container-low">
                    <div className="flex items-center justify-between text-[11px] text-on-surface-variant mb-2">
                      <span>Triggered by {item.triggeredBy}</span>
                      {item.gmailMessageId && <span className="font-mono">Gmail ID: {item.gmailMessageId}</span>}
                    </div>
                    <pre className="text-xs text-on-surface whitespace-pre-wrap font-sans leading-relaxed bg-surface-container border border-outline-variant rounded p-3">
                      {item.summaryText}
                    </pre>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
