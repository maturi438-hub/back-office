import React, { useState } from 'react';
import { Loader2, Mail, Send, ShieldAlert, X } from 'lucide-react';
import type { EmailNotificationRecord } from '../types';
import { formatCurrency } from '../utils/csvExport';

interface EmailConfirmationModalProps {
  notification: EmailNotificationRecord | null;
  googleEmail: string | null;
  hasGmailToken: boolean;
  isSending: boolean;
  isConnectingGoogle: boolean;
  onConnectGoogle: () => Promise<void>;
  onConfirmSend: (notification: EmailNotificationRecord, recipientEmailOverride?: string) => Promise<void>;
  onClose: () => void;
}

export const EmailConfirmationModal: React.FC<EmailConfirmationModalProps> = ({
  notification,
  googleEmail,
  hasGmailToken,
  isSending,
  isConnectingGoogle,
  onConnectGoogle,
  onConfirmSend,
  onClose,
}) => {
  const [recipientEmail, setRecipientEmail] = useState<string>('');

  if (!notification) return null;

  const activeRecipient = (recipientEmail || notification.recipientEmail).trim();

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gmail-confirm-title"
    >
      <div className="w-full max-w-lg bg-surface-container-low border border-outline-variant rounded-md shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-outline-variant flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <div className="w-8 h-8 rounded bg-primary-container text-on-primary-container flex items-center justify-center shrink-0 mt-0.5">
              <Mail className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h2 id="gmail-confirm-title" className="text-base font-semibold text-on-surface">
                Confirm Summary Email via Gmail
              </h2>
              <p className="text-xs text-on-surface-variant mt-0.5">
                Review the recipient and invoice summary before sending this alert from your Gmail account.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cancel email confirmation"
            className="w-8 h-8 rounded flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3 bg-surface-container border border-outline-variant rounded p-3 text-xs">
            <div>
              <span className="text-on-surface-variant block">Affected Invoice</span>
              <span className="font-mono font-semibold text-on-surface tabular-nums">
                {notification.invoiceNumber} · {formatCurrency(notification.amount)}
              </span>
            </div>
            <div>
              <span className="text-on-surface-variant block">Trigger Status</span>
              <span className="inline-flex items-center gap-1 font-semibold text-warning">
                <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{notification.triggerStatus}</span>
              </span>
            </div>
            <div className="col-span-2 pt-2 border-t border-outline-variant">
              <label htmlFor="confirm-recipient-email" className="text-on-surface-variant block mb-1">
                Assigned Account Manager ({notification.recipientName})
              </label>
              <input
                id="confirm-recipient-email"
                type="email"
                value={recipientEmail || notification.recipientEmail}
                onChange={(e) => setRecipientEmail(e.target.value)}
                className="w-full rounded bg-surface-container-low border border-outline-variant px-2.5 py-1.5 font-mono text-xs text-on-surface focus:border-primary focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-on-surface-variant">Email Subject</span>
            <p className="text-xs font-medium text-on-surface bg-surface-container border border-outline-variant rounded px-3 py-2">
              {notification.subject}
            </p>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-on-surface-variant">Summary Body Preview</span>
            <pre className="text-xs text-on-surface-variant bg-surface-container border border-outline-variant rounded p-3 whitespace-pre-wrap font-sans leading-relaxed max-h-48 overflow-y-auto">
              {notification.summaryText}
            </pre>
          </div>

          {!hasGmailToken && (
            <div className="rounded bg-warning-container border border-warning/40 p-3 flex flex-col gap-2 text-xs text-on-warning-container">
              <p>
                Connect your Google account with Gmail permission to dispatch this summary email directly to{' '}
                <span className="font-mono">{activeRecipient}</span>.
              </p>
              <button
                type="button"
                disabled={isConnectingGoogle}
                onClick={onConnectGoogle}
                className="self-start inline-flex items-center gap-2 px-3 py-1.5 rounded bg-primary text-on-primary hover:bg-primary/90 disabled:opacity-50 text-xs font-medium cursor-pointer"
              >
                {isConnectingGoogle ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Mail className="w-3.5 h-3.5" />}
                <span>{isConnectingGoogle ? 'Connecting Google...' : 'Connect Google Account'}</span>
              </button>
            </div>
          )}

          {hasGmailToken && googleEmail && (
            <p className="text-[11px] text-on-surface-variant">
              Sending from connected Gmail account: <span className="font-mono text-on-surface">{googleEmail}</span>
            </p>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-outline-variant bg-surface-container flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={isSending}
            onClick={onClose}
            className="px-3.5 py-2 rounded bg-surface-container-high border border-outline-variant text-xs font-medium text-on-surface hover:border-outline cursor-pointer"
          >
            Cancel (Keep in Queue)
          </button>
          <button
            type="button"
            disabled={!hasGmailToken || isSending || !activeRecipient}
            onClick={() => onConfirmSend(notification, activeRecipient)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-primary text-on-primary hover:bg-primary/90 disabled:opacity-50 text-xs font-semibold cursor-pointer"
          >
            {isSending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            <span>{isSending ? 'Sending via Gmail...' : 'Confirm & Send via Gmail'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
