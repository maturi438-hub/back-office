import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Invoice } from '../types';
import { THIRTY_DAY_STATUS_TRENDS } from '../data/mockData';

interface ReportsChartsSectionProps {
  invoices: Invoice[];
}

interface CustomTooltipPayloadItem {
  name?: string;
  value?: number;
  color?: string;
}

const CustomChartTooltip: React.FC<{
  active?: boolean;
  label?: string;
  payload?: CustomTooltipPayloadItem[];
}> = ({ active, label, payload }) => {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="bg-surface-container-low border border-outline-variant rounded-md px-3 py-2.5 shadow-xl text-xs">
      {label && <p className="font-mono font-semibold text-on-surface mb-1.5">{label}, 2026</p>}
      <div className="flex flex-col gap-1">
        {payload.map((entry) => (
          <div key={entry.name} className="flex items-center justify-between gap-4">
            <span className="inline-flex items-center gap-1.5 text-on-surface-variant">
              <span
                className="w-2 h-2 rounded-xs shrink-0"
                style={{ backgroundColor: entry.color }}
                aria-hidden="true"
              />
              <span>{entry.name}</span>
            </span>
            <span className="font-mono font-medium text-on-surface tabular-nums">{entry.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

export const ReportsChartsSection: React.FC<ReportsChartsSectionProps> = ({ invoices }) => {
  const [chartType, setChartType] = useState<'area' | 'bar'>('area');
  const [windowDays, setWindowDays] = useState<30 | 14 | 7>(30);

  // Reflect live invoice mutations on the latest day (Nov 28) while keeping the 30-day baseline
  const trendData = useMemo(() => {
    const addedCount = Math.max(0, invoices.length - 8);
    const liveMatched = invoices.filter((i) => i.status === 'Matched').length;
    const liveMismatch = invoices.filter((i) => i.status === 'Mismatch').length;
    const liveMissingPo = invoices.filter((i) => i.status === 'Missing PO').length;
    const liveDuplicate = invoices.filter((i) => i.status === 'Duplicate').length;
    const liveLowOcr = invoices.filter((i) => i.status === 'Low OCR').length;
    const liveException = invoices.filter((i) => i.status === 'Exception').length;
    const livePendingRec = invoices.filter((i) => i.status === 'Pending Reconciliation').length;

    const cloned = THIRTY_DAY_STATUS_TRENDS.map((point, idx) => {
      if (idx !== THIRTY_DAY_STATUS_TRENDS.length - 1) {
        return {
          ...point,
          escalated: 0,
        };
      }
      return {
        ...point,
        matched: Math.max(0, point.matched + (liveMatched - 3)),
        mismatch: Math.max(0, point.mismatch + (liveMismatch - 2)),
        missingPo: Math.max(0, point.missingPo + (liveMissingPo - 1)),
        duplicate: Math.max(0, point.duplicate + (liveDuplicate - 1)),
        lowOcr: Math.max(0, point.lowOcr + (liveLowOcr - 1) + Math.min(addedCount, 0)),
        escalated: liveException + livePendingRec,
      };
    });

    return cloned.slice(-windowDays);
  }, [invoices, windowDays]);

  const statusDistribution = useMemo(() => {
    const counts = {
      Matched: invoices.filter((i) => i.status === 'Matched').length,
      Mismatch: invoices.filter((i) => i.status === 'Mismatch').length,
      'Missing PO': invoices.filter((i) => i.status === 'Missing PO').length,
      Duplicate: invoices.filter((i) => i.status === 'Duplicate').length,
      'Low OCR': invoices.filter((i) => i.status === 'Low OCR').length,
      Exception: invoices.filter((i) => i.status === 'Exception').length,
      'Pending Reconciliation': invoices.filter((i) => i.status === 'Pending Reconciliation').length,
    };

    return [
      { name: 'Matched', value: counts.Matched, color: '#22C55E' },
      { name: 'Mismatch', value: counts.Mismatch, color: '#F59E0B' },
      { name: 'Missing PO', value: counts['Missing PO'], color: '#635BFF' },
      { name: 'Duplicate', value: counts.Duplicate, color: '#EF4444' },
      { name: 'Low OCR', value: counts['Low OCR'], color: '#94A3B8' },
      { name: 'Exception', value: counts.Exception, color: '#FB7185' },
      { name: 'Pending Reconciliation', value: counts['Pending Reconciliation'], color: '#38BDF8' },
    ].filter((item) => item.value > 0);
  }, [invoices]);

  const periodTotals = useMemo(() => {
    const matched = trendData.reduce((acc, d) => acc + d.matched, 0);
    const exceptions = trendData.reduce(
      (acc, d) => acc + d.mismatch + d.missingPo + d.duplicate + d.lowOcr + d.escalated,
      0,
    );
    const total = matched + exceptions;
    const rate = total > 0 ? ((matched / total) * 100).toFixed(1) : '0.0';
    return { matched, exceptions, total, rate };
  }, [trendData]);

  return (
    <section aria-label="Invoice Status Trends Analytics" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      {/* Main 30-Day Invoice Status Trends Chart */}
      <article className="lg:col-span-8 bg-surface-container border border-outline-variant rounded-md p-6 flex flex-col gap-5">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-on-surface">
              Invoice Status Trends (Last {windowDays} Days)
            </h3>
            <p className="text-[13px] text-on-surface-variant tabular-nums">
              {periodTotals.total.toLocaleString()} invoices processed · {periodTotals.rate}% straight-through match rate
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Timeframe Selector */}
            <div className="flex items-center gap-1 p-1 bg-surface-container-low border border-outline-variant rounded">
              {([30, 14, 7] as const).map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => setWindowDays(days)}
                  className={`px-2.5 py-1 rounded-sm text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    windowDays === days
                      ? 'bg-surface-container-high text-on-surface'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {days}d
                </button>
              ))}
            </div>

            {/* Chart Type Selector */}
            <div className="flex items-center gap-1 p-1 bg-surface-container-low border border-outline-variant rounded">
              <button
                type="button"
                onClick={() => setChartType('area')}
                className={`px-2.5 py-1 rounded-sm text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  chartType === 'area'
                    ? 'bg-surface-container-high text-on-surface'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                Area
              </button>
              <button
                type="button"
                onClick={() => setChartType('bar')}
                className={`px-2.5 py-1 rounded-sm text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  chartType === 'bar'
                    ? 'bg-surface-container-high text-on-surface'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                Stacked Bar
              </button>
            </div>
          </div>
        </header>

        <div className="w-full h-72">
          <ResponsiveContainer width="100%" height="100%">
            {chartType === 'area' ? (
              <AreaChart data={trendData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="gradMatched" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#22C55E" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#22C55E" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="gradMismatch" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#F59E0B" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#F59E0B" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#263248" strokeDasharray="4 4" vertical={false} />
                <XAxis
                  dataKey="date"
                  stroke="#94A3B8"
                  tick={{ fill: '#94A3B8', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                  tickLine={false}
                  axisLine={{ stroke: '#263248' }}
                  minTickGap={22}
                />
                <YAxis
                  stroke="#94A3B8"
                  tick={{ fill: '#94A3B8', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip content={<CustomChartTooltip />} />
                <Legend
                  wrapperStyle={{ fontSize: '12px', paddingTop: '10px', color: '#94A3B8' }}
                  iconType="square"
                  iconSize={10}
                />
                <Area
                  type="monotone"
                  dataKey="matched"
                  name="Matched"
                  stroke="#22C55E"
                  strokeWidth={2}
                  fill="url(#gradMatched)"
                />
                <Area
                  type="monotone"
                  dataKey="mismatch"
                  name="Amount Mismatch"
                  stroke="#F59E0B"
                  strokeWidth={2}
                  fill="url(#gradMismatch)"
                />
                <Area
                  type="monotone"
                  dataKey="missingPo"
                  name="Missing PO"
                  stroke="#635BFF"
                  strokeWidth={2}
                  fill="none"
                />
                <Area
                  type="monotone"
                  dataKey="duplicate"
                  name="Duplicate"
                  stroke="#EF4444"
                  strokeWidth={2}
                  fill="none"
                />
                <Area
                  type="monotone"
                  dataKey="escalated"
                  name="Exception / Pending Rec"
                  stroke="#38BDF8"
                  strokeWidth={2}
                  fill="none"
                />
              </AreaChart>
            ) : (
              <BarChart data={trendData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid stroke="#263248" strokeDasharray="4 4" vertical={false} />
                <XAxis
                  dataKey="date"
                  stroke="#94A3B8"
                  tick={{ fill: '#94A3B8', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                  tickLine={false}
                  axisLine={{ stroke: '#263248' }}
                  minTickGap={22}
                />
                <YAxis
                  stroke="#94A3B8"
                  tick={{ fill: '#94A3B8', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip content={<CustomChartTooltip />} cursor={{ fill: 'rgba(99, 91, 255, 0.08)' }} />
                <Legend
                  wrapperStyle={{ fontSize: '12px', paddingTop: '10px', color: '#94A3B8' }}
                  iconType="square"
                  iconSize={10}
                />
                <Bar dataKey="matched" name="Matched" stackId="status" fill="#22C55E" />
                <Bar dataKey="mismatch" name="Amount Mismatch" stackId="status" fill="#F59E0B" />
                <Bar dataKey="missingPo" name="Missing PO" stackId="status" fill="#635BFF" />
                <Bar dataKey="duplicate" name="Duplicate" stackId="status" fill="#EF4444" />
                <Bar dataKey="escalated" name="Exception / Pending Rec" stackId="status" fill="#38BDF8" radius={[3, 3, 0, 0]} />
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
      </article>

      {/* Side Breakdown: Active Batch Status Distribution */}
      <article className="lg:col-span-4 bg-surface-container border border-outline-variant rounded-md p-6 flex flex-col justify-between gap-4">
        <header>
          <h3 className="text-base font-semibold text-on-surface">Active Ledger Status Mix</h3>
          <p className="text-[13px] text-on-surface-variant">
            Live status distribution across {invoices.length} active batch invoices
          </p>
        </header>

        <div className="w-full h-48">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={statusDistribution}
                dataKey="value"
                nameKey="name"
                innerRadius={48}
                outerRadius={74}
                paddingAngle={3}
                stroke="none"
              >
                {statusDistribution.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip content={<CustomChartTooltip />} />
            </PieChart>
          </ResponsiveContainer>
        </div>

        <div className="flex flex-col gap-2 pt-2 border-t border-outline-variant">
          {statusDistribution.map((item) => {
            const pct = invoices.length > 0 ? Math.round((item.value / invoices.length) * 100) : 0;
            return (
              <div key={item.name} className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-2 text-on-surface">
                  <span
                    className="w-2.5 h-2.5 rounded-xs shrink-0"
                    style={{ backgroundColor: item.color }}
                    aria-hidden="true"
                  />
                  <span>{item.name}</span>
                </span>
                <span className="font-mono text-on-surface-variant tabular-nums">
                  {item.value} ({pct}%)
                </span>
              </div>
            );
          })}
        </div>
      </article>
    </section>
  );
};
