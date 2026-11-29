import React from 'react';
import { AlertTriangle, CheckCircle2, Clock, Copy, FileQuestion, ScanSearch, ShieldAlert } from 'lucide-react';
import { InvoiceStatus } from '../types';

export const StatusBadge: React.FC<{ status: InvoiceStatus }> = ({ status }) => {
  switch (status) {
    case 'Matched':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-secondary-container text-on-secondary-container text-xs font-semibold whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5 text-secondary shrink-0" aria-hidden="true" />
          <span>Matched</span>
        </span>
      );
    case 'Mismatch':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-warning-container text-on-warning-container text-xs font-semibold whitespace-nowrap">
          <AlertTriangle className="w-3.5 h-3.5 text-warning shrink-0" aria-hidden="true" />
          <span>Mismatch</span>
        </span>
      );
    case 'Duplicate':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-error-container text-on-error-container text-xs font-semibold whitespace-nowrap">
          <Copy className="w-3.5 h-3.5 text-error shrink-0" aria-hidden="true" />
          <span>Duplicate</span>
        </span>
      );
    case 'Missing PO':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-warning-container text-on-warning-container text-xs font-semibold whitespace-nowrap">
          <FileQuestion className="w-3.5 h-3.5 text-warning shrink-0" aria-hidden="true" />
          <span>Missing PO</span>
        </span>
      );
    case 'Low OCR':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-surface-container-high text-on-surface text-xs font-semibold whitespace-nowrap border border-outline-variant">
          <ScanSearch className="w-3.5 h-3.5 text-on-surface-variant shrink-0" aria-hidden="true" />
          <span>Low OCR</span>
        </span>
      );
    case 'Exception':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-error-container text-on-error-container text-xs font-semibold whitespace-nowrap">
          <ShieldAlert className="w-3.5 h-3.5 text-error shrink-0" aria-hidden="true" />
          <span>Exception</span>
        </span>
      );
    case 'Pending Reconciliation':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-primary-container text-on-primary-container text-xs font-semibold whitespace-nowrap">
          <Clock className="w-3.5 h-3.5 text-on-primary-container shrink-0" aria-hidden="true" />
          <span>Pending Reconciliation</span>
        </span>
      );
  }
};
