import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Link2Off,
  Receipt,
  ScanLine,
} from 'lucide-react';
import { DashboardTab, ExceptionCategory, Invoice } from '../types';
import { MONTHLY_RECONCILIATION, PROCESSING_TREND_POINTS } from '../data/mockData';
import { downloadCsv, formatCurrency } from '../utils/csvExport';
import { StatusBadge } from './StatusBadge';

interface OverviewViewProps {
  invoices: Invoice[];
  searchQuery: string;
  onInspectInvoice: (invoice: Invoice) => void;
  onNavigateTab: (tab: DashboardTab, filterException?: ExceptionCategory) => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  invoices,
  searchQuery,
  onInspectInvoice,
  onNavigateTab,
}) => {
  const [hoveredTrendIdx, setHoveredTrendIdx] = useState<number | null>(null);
  const [hoveredMonthIdx, setHoveredMonthIdx] = useState<number | null>(null);

  // Compute live metrics anchored to the Nov 2026 baseline in Stitch design
  const metrics = useMemo(() => {
    const baseInitialCount = 8; // number of seed records in INITIAL_INVOICES
    const addedInvoices = Math.max(0, invoices.length - baseInitialCount);

    const activeMismatches = invoices.filter((i) => i.status === 'Mismatch').length;
    const activeMissingPo = invoices.filter((i) => i.status === 'Missing PO').length;
    const activeDuplicates = invoices.filter((i) => i.status === 'Duplicate').length;
    const activeLowOcr = invoices.filter((i) => i.status === 'Low OCR').length;
    const activeManualExceptions = invoices.filter((i) => i.status === 'Exception').length;
    const activePendingRec = invoices.filter((i) => i.status === 'Pending Reconciliation').length;
    const activePending =
      activeMismatches + activeMissingPo + activeDuplicates + activeLowOcr + activeManualExceptions + activePendingRec;

    // Seed baseline had 5 non-matched exceptions (2 mismatch, 1 duplicate, 1 missing PO, 1 low OCR)
    const resolvedDelta = Math.max(0, 5 - activePending);
    const totalInvoices = 1482 + addedInvoices;
    const processedInvoices = 1458 + addedInvoices;
    const matchedInvoices = 1394 + resolvedDelta + invoices.slice(baseInitialCount).filter((i) => i.status === 'Matched').length;
    const unmatchedInvoices = Math.max(
      0,
      42 -
        resolvedDelta +
        Math.max(0, activeMismatches + activeMissingPo + activeLowOcr + activeManualExceptions + activePendingRec - 4),
    );
    const duplicateInvoices = Math.max(0, 4 - (1 - activeDuplicates) + Math.max(0, activeDuplicates - 1));
    const pendingReviews = Math.max(0, 18 - (5 - activePending));

    const matchRate = processedInvoices > 0 ? ((matchedInvoices / processedInvoices) * 100).toFixed(1) : '0.0';
    const extractedRate = totalInvoices > 0 ? ((processedInvoices / totalInvoices) * 100).toFixed(1) : '0.0';

    const duplicateBlockedAmount = invoices
      .filter((i) => i.status === 'Duplicate')
      .reduce((acc, i) => acc + i.amount, 1173425); // 1173425 + 391760 = ₹15,65,185.00 baseline

    return {
      totalInvoices,
      processedInvoices,
      matchedInvoices,
      unmatchedInvoices,
      duplicateInvoices,
      pendingReviews,
      matchRate,
      extractedRate,
      duplicateBlockedAmount,
      catMismatch: Math.max(0, 21 - (2 - activeMismatches)),
      catMissingPo: Math.max(0, 13 - (1 - activeMissingPo)),
      catDuplicate: Math.max(0, 4 - (1 - activeDuplicates)),
      catLowOcr: Math.max(0, 4 - (1 - activeLowOcr)),
    };
  }, [invoices]);

  const filteredRecent = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = q
      ? invoices.filter(
          (inv) =>
            inv.invoiceNumber.toLowerCase().includes(q) ||
            inv.vendor.toLowerCase().includes(q) ||
            inv.poNumber.toLowerCase().includes(q) ||
            inv.status.toLowerCase().includes(q),
        )
      : invoices.slice(0, 6);
    return list;
  }, [invoices, searchQuery]);

  const handleExportCsv = () => {
    downloadCsv(
      'backoffice-ai-recent-invoices.csv',
      ['Invoice Number', 'Vendor', 'Invoice Date', 'PO Number', 'Amount (INR)', 'Status', 'OCR Confidence'],
      filteredRecent.map((inv) => [
        inv.invoiceNumber,
        inv.vendor,
        inv.invoiceDate,
        inv.poNumber || 'None',
        inv.amount.toFixed(2),
        inv.status,
        `${inv.ocrConfidence}%`,
      ]),
    );
  };

  // Build SVG polyline points from data
  const maxVal = 155;
  const chartHeight = 130;
  const chartWidth = 600;
  const stepX = chartWidth / (PROCESSING_TREND_POINTS.length - 1);

  const toY = (val: number) => Math.round(chartHeight - (val / maxVal) * 112);

  const processedPoints = PROCESSING_TREND_POINTS.map((p, idx) => `${Math.round(idx * stepX)},${toY(p.processed)}`).join(' ');
  const matchedPoints = PROCESSING_TREND_POINTS.map((p, idx) => `${Math.round(idx * stepX)},${toY(p.matched)}`).join(' ');
  const areaPoints = `${processedPoints} 600,${chartHeight} 0,${chartHeight}`;

  return (
    <div className="flex flex-col gap-6">
      {/* 6 Metric Cards Grid (3x2 on desktop) */}
      <section aria-label="Key Financial Metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch">
        <article className="bg-surface-container border border-outline-variant rounded-md p-4 flex flex-col justify-between gap-2">
          <header className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-on-surface-variant">Total Invoices</span>
            <Receipt className="w-[18px] h-[18px] text-on-primary-container" aria-hidden="true" />
          </header>
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-2xl font-semibold text-on-surface tabular-nums">
              {metrics.totalInvoices.toLocaleString()}
            </p>
            <span className="font-mono text-xs text-secondary tabular-nums">+12.4% vs last mo</span>
          </div>
        </article>

        <article className="bg-surface-container border border-outline-variant rounded-md p-4 flex flex-col justify-between gap-2">
          <header className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-on-surface-variant">Processed Invoices</span>
            <ScanLine className="w-[18px] h-[18px] text-on-primary-container" aria-hidden="true" />
          </header>
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-2xl font-semibold text-on-surface tabular-nums">
              {metrics.processedInvoices.toLocaleString()}
            </p>
            <span className="font-mono text-xs text-on-surface-variant tabular-nums">{metrics.extractedRate}% extracted</span>
          </div>
        </article>

        <article className="bg-surface-container border border-outline-variant rounded-md p-4 flex flex-col justify-between gap-2">
          <header className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-on-surface-variant">Matched Invoices</span>
            <CheckCircle2 className="w-[18px] h-[18px] text-secondary" aria-hidden="true" />
          </header>
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-2xl font-semibold text-secondary tabular-nums">
              {metrics.matchedInvoices.toLocaleString()}
            </p>
            <span className="font-mono text-xs text-secondary tabular-nums">{metrics.matchRate}% match rate</span>
          </div>
        </article>

        <article className="bg-surface-container border border-outline-variant rounded-md p-4 flex flex-col justify-between gap-2">
          <header className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-on-surface-variant">Unmatched Invoices</span>
            <Link2Off className="w-[18px] h-[18px] text-warning" aria-hidden="true" />
          </header>
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-2xl font-semibold text-warning tabular-nums">
              {metrics.unmatchedInvoices.toLocaleString()}
            </p>
            <span className="font-mono text-xs text-on-surface-variant tabular-nums">Missing PO or variance</span>
          </div>
        </article>

        <article className="bg-surface-container border border-outline-variant rounded-md p-4 flex flex-col justify-between gap-2">
          <header className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-on-surface-variant">Duplicate Invoices</span>
            <Copy className="w-[18px] h-[18px] text-error" aria-hidden="true" />
          </header>
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-2xl font-semibold text-error tabular-nums">
              {metrics.duplicateInvoices}
            </p>
            <span className="font-mono text-xs text-on-error-container tabular-nums">
              {formatCurrency(metrics.duplicateBlockedAmount)} blocked
            </span>
          </div>
        </article>

        <article className="bg-surface-container border border-outline-variant rounded-md p-4 flex flex-col justify-between gap-2">
          <header className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-on-surface-variant">Pending Reviews</span>
            <Clock className="w-[18px] h-[18px] text-warning" aria-hidden="true" />
          </header>
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-2xl font-semibold text-on-surface tabular-nums">
              {metrics.pendingReviews}
            </p>
            <button
              type="button"
              onClick={() => onNavigateTab('exceptions')}
              className="font-mono text-xs text-on-primary-container hover:underline cursor-pointer"
            >
              Human sign-off →
            </button>
          </div>
        </article>
      </section>

      {/* Charts Row 1: Processing Trends & Monthly Reconciliation Status */}
      <section aria-label="Processing and Reconciliation Charts" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Invoice Processing Trends */}
        <article className="lg:col-span-7 bg-surface-container border border-outline-variant rounded-md p-6 flex flex-col gap-4">
          <header className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-on-surface">Invoice Processing Trends</h2>
              <p className="text-[13px] text-on-surface-variant">Daily AI-extracted vs auto-matched volume (Last 14 days)</p>
            </div>
            <div className="text-right">
              {hoveredTrendIdx !== null ? (
                <span className="font-mono text-xs text-on-primary-container tabular-nums">
                  {PROCESSING_TREND_POINTS[hoveredTrendIdx].date}: {PROCESSING_TREND_POINTS[hoveredTrendIdx].processed} proc ·{' '}
                  {PROCESSING_TREND_POINTS[hoveredTrendIdx].matched} match
                </span>
              ) : (
                <span className="font-mono text-xs text-on-primary-container tabular-nums">Avg 106 / day</span>
              )}
            </div>
          </header>

          <div className="w-full pt-2">
            <svg viewBox="0 0 600 165" className="w-full h-44 overflow-visible" role="img" aria-label="Invoice processing trends chart">
              <line x1="0" y1="30" x2="600" y2="30" stroke="#263248" strokeDasharray="4 4" />
              <line x1="0" y1="80" x2="600" y2="80" stroke="#263248" strokeDasharray="4 4" />
              <line x1="0" y1="130" x2="600" y2="130" stroke="#263248" />
              <polygon points={areaPoints} fill="#635BFF" fillOpacity="0.14" />
              <polyline fill="none" stroke="#635BFF" strokeWidth="2.5" points={processedPoints} />
              <polyline fill="none" stroke="#22C55E" strokeWidth="2" strokeDasharray="5 3" points={matchedPoints} />
              {PROCESSING_TREND_POINTS.map((point, idx) => {
                const cx = Math.round(idx * stepX);
                const cy = toY(point.processed);
                return (
                  <g key={point.date}>
                    <circle
                      cx={cx}
                      cy={cy}
                      r={hoveredTrendIdx === idx ? 5 : 3}
                      fill={hoveredTrendIdx === idx ? '#FFFFFF' : '#635BFF'}
                      stroke="#635BFF"
                      strokeWidth="2"
                      className="transition-all cursor-pointer"
                      onMouseEnter={() => setHoveredTrendIdx(idx)}
                      onMouseLeave={() => setHoveredTrendIdx(null)}
                    />
                  </g>
                );
              })}
              <text x="0" y="154" fill="#94A3B8" fontSize="11" fontFamily="JetBrains Mono">Nov 15</text>
              <text x="275" y="154" fill="#94A3B8" fontSize="11" fontFamily="JetBrains Mono">Nov 21</text>
              <text x="556" y="154" fill="#94A3B8" fontSize="11" fontFamily="JetBrains Mono">Nov 28</text>
            </svg>
            <div className="flex items-center gap-6 pt-1">
              <span className="inline-flex items-center gap-2 text-xs font-medium text-on-surface-variant">
                <span className="w-3 h-0.5 bg-primary inline-block" /> Processed
              </span>
              <span className="inline-flex items-center gap-2 text-xs font-medium text-on-surface-variant">
                <span className="w-3 h-0.5 bg-secondary inline-block" /> Auto-Matched
              </span>
            </div>
          </div>
        </article>

        {/* Monthly Reconciliation Status */}
        <article className="lg:col-span-5 bg-surface-container border border-outline-variant rounded-md p-6 flex flex-col justify-between gap-4">
          <header className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-on-surface">Monthly Reconciliation Status</h2>
              <p className="text-[13px] text-on-surface-variant">Matched vs exception volume across Q3–Q4</p>
            </div>
            {hoveredMonthIdx !== null && (
              <span className="font-mono text-xs text-on-primary-container tabular-nums">
                {MONTHLY_RECONCILIATION[hoveredMonthIdx].month}: {MONTHLY_RECONCILIATION[hoveredMonthIdx].matchedCount} /{' '}
                {MONTHLY_RECONCILIATION[hoveredMonthIdx].exceptionCount} exc
              </span>
            )}
          </header>

          <div className="grid grid-cols-6 gap-2 items-end h-40 pt-4 border-b border-outline-variant pb-2">
            {MONTHLY_RECONCILIATION.map((m, idx) => (
              <div
                key={m.month}
                onMouseEnter={() => setHoveredMonthIdx(idx)}
                onMouseLeave={() => setHoveredMonthIdx(null)}
                className="flex flex-col items-center gap-1 h-full justify-end cursor-pointer group"
              >
                <div
                  className="w-full max-w-[32px] bg-warning group-hover:brightness-110 transition-all rounded-t-sm"
                  style={{ height: `${m.exceptionPct}%` }}
                />
                <div
                  className="w-full max-w-[32px] bg-secondary group-hover:brightness-110 transition-all rounded-b-sm"
                  style={{ height: `${m.matchedPct}%` }}
                />
              </div>
            ))}
          </div>

          <div className="grid grid-cols-6 gap-2 text-center font-mono text-xs text-on-surface-variant tabular-nums">
            {MONTHLY_RECONCILIATION.map((m) => (
              <span key={m.month}>{m.month}</span>
            ))}
          </div>
        </article>
      </section>

      {/* Charts Row 2: Matched vs Unmatched & Exception Categories */}
      <section aria-label="Breakdown Charts" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Matched vs Unmatched Invoices */}
        <article className="lg:col-span-5 bg-surface-container border border-outline-variant rounded-md p-6 flex flex-col justify-between gap-4">
          <header>
            <h2 className="text-base font-semibold text-on-surface">Matched vs Unmatched Invoices</h2>
            <p className="text-[13px] text-on-surface-variant">Current billing cycle reconciliation split</p>
          </header>

          <div className="flex flex-col sm:flex-row items-center gap-6">
            <div className="relative w-32 h-32 shrink-0 flex items-center justify-center">
              <svg viewBox="0 0 36 36" className="w-32 h-32 -rotate-90" role="img" aria-label={`${metrics.matchRate}% matched invoices`}>
                <circle cx="18" cy="18" r="15.5" fill="none" stroke="#263248" strokeWidth="3.5" />
                <circle
                  cx="18"
                  cy="18"
                  r="15.5"
                  fill="none"
                  stroke="#22C55E"
                  strokeWidth="3.5"
                  strokeDasharray={`${Math.min(100, Number(metrics.matchRate))} 100`}
                />
              </svg>
              <span className="absolute text-lg font-semibold text-on-surface tabular-nums">{metrics.matchRate}%</span>
            </div>

            <div className="flex-1 w-full flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-sm text-on-surface">
                  <span className="w-2.5 h-2.5 rounded-sm bg-secondary" /> Matched
                </span>
                <span className="font-mono text-[13px] text-on-surface tabular-nums">
                  {metrics.matchedInvoices.toLocaleString()}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-sm text-on-surface-variant">
                  <span className="w-2.5 h-2.5 rounded-sm bg-warning" /> Unmatched
                </span>
                <span className="font-mono text-[13px] text-on-surface-variant tabular-nums">
                  {metrics.unmatchedInvoices.toLocaleString()}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-sm text-on-surface-variant">
                  <span className="w-2.5 h-2.5 rounded-sm bg-error" /> Duplicate
                </span>
                <span className="font-mono text-[13px] text-on-error-container tabular-nums">
                  {metrics.duplicateInvoices}
                </span>
              </div>
            </div>
          </div>
        </article>

        {/* Exception Categories */}
        <article className="lg:col-span-7 bg-surface-container border border-outline-variant rounded-md p-6 flex flex-col justify-between gap-4">
          <header className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-on-surface">Exception Categories</h2>
              <p className="text-[13px] text-on-surface-variant">Active issues requiring human verification</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('exceptions')}
              className="text-xs font-medium text-on-primary-container hover:underline cursor-pointer"
            >
              View Queue
            </button>
          </header>

          <div className="flex flex-col gap-3.5">
            {[
              {
                label: 'Amount Mismatch (Invoice vs PO)',
                count: metrics.catMismatch,
                pct: Math.min(100, Math.round((metrics.catMismatch / 42) * 100)),
                color: 'bg-warning',
                category: 'Amount Mismatch' as ExceptionCategory,
              },
              {
                label: 'Missing Purchase Order',
                count: metrics.catMissingPo,
                pct: Math.min(100, Math.round((metrics.catMissingPo / 42) * 100)),
                color: 'bg-primary',
                category: 'Missing Purchase Order' as ExceptionCategory,
              },
              {
                label: 'Duplicate Invoice Number',
                count: metrics.catDuplicate,
                pct: Math.min(100, Math.max(4, Math.round((metrics.catDuplicate / 42) * 100))),
                color: 'bg-error',
                category: 'Duplicate Invoice Number' as ExceptionCategory,
              },
              {
                label: 'Low OCR Confidence (<85%)',
                count: metrics.catLowOcr,
                pct: Math.min(100, Math.max(4, Math.round((metrics.catLowOcr / 42) * 100))),
                color: 'bg-outline',
                category: 'Low OCR Confidence' as ExceptionCategory,
              },
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => onNavigateTab('exceptions', item.category)}
                className="flex flex-col gap-1.5 text-left group cursor-pointer"
              >
                <div className="flex items-center justify-between text-[13px]">
                  <span className="text-on-surface group-hover:text-on-primary-container transition-colors">
                    {item.label}
                  </span>
                  <span className="font-mono text-xs text-on-surface tabular-nums">{item.count}</span>
                </div>
                <div className="w-full h-2 rounded-full bg-surface-container-low overflow-hidden">
                  <div className={`h-full ${item.color} rounded-full transition-all`} style={{ width: `${item.pct}%` }} />
                </div>
              </button>
            ))}
          </div>
        </article>
      </section>

      {/* Recent Activity Table */}
      <section aria-label="Recent Invoice Activity" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-on-surface">Recent Activity</h2>
            <p className="text-[13px] text-on-surface-variant">Latest processed invoices and reconciliation outcomes</p>
          </div>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded bg-surface-container border border-outline-variant text-on-surface-variant hover:text-on-surface transition-colors text-xs font-medium cursor-pointer"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>Export CSV</span>
          </button>
        </div>

        <div className="bg-surface-container border border-outline-variant rounded-md overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-container-low border-b border-outline-variant">
                <tr>
                  <th scope="col" className="py-3 px-4 text-xs font-medium text-on-surface-variant whitespace-nowrap">Invoice Number</th>
                  <th scope="col" className="py-3 px-4 text-xs font-medium text-on-surface-variant whitespace-nowrap">Vendor</th>
                  <th scope="col" className="py-3 px-4 text-xs font-medium text-on-surface-variant whitespace-nowrap">Invoice Date</th>
                  <th scope="col" className="py-3 px-4 text-xs font-medium text-on-surface-variant text-right whitespace-nowrap">Invoice Amount</th>
                  <th scope="col" className="py-3 px-4 text-xs font-medium text-on-surface-variant whitespace-nowrap">Status</th>
                  <th scope="col" className="py-3 px-4 text-xs font-medium text-on-surface-variant text-right whitespace-nowrap">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {filteredRecent.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 px-4 text-center text-sm text-on-surface-variant">
                      No invoices match "{searchQuery}". Clear search to view recent activity.
                    </td>
                  </tr>
                ) : (
                  filteredRecent.map((inv) => {
                    const actionLabel =
                      inv.status === 'Matched'
                        ? 'Inspect'
                        : inv.status === 'Duplicate'
                          ? 'Resolve'
                          : 'Review';
                    return (
                      <tr key={inv.id} className="hover:bg-surface-container-high/50 transition-colors">
                        <td className="py-3.5 px-4 font-mono text-[13px] text-on-surface tabular-nums whitespace-nowrap">
                          {inv.invoiceNumber}
                        </td>
                        <td className="py-3.5 px-4 text-sm text-on-surface whitespace-nowrap">{inv.vendor}</td>
                        <td className="py-3.5 px-4 text-sm text-on-surface-variant tabular-nums whitespace-nowrap">
                          {inv.invoiceDate}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-[13px] text-on-surface text-right tabular-nums whitespace-nowrap">
                          {formatCurrency(inv.amount)}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <StatusBadge status={inv.status} />
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onInspectInvoice(inv)}
                            className="text-xs font-medium text-on-primary-container hover:underline whitespace-nowrap cursor-pointer"
                          >
                            {actionLabel}
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
};
