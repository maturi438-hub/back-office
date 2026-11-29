import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  ExternalLink,
  Globe,
  Loader2,
  Send,
  Sparkles,
  Trash2,
  Zap,
} from 'lucide-react';
import type { ChatMessage, ChatMode, Invoice, PurchaseOrder, WorkspaceSettings } from '../types';
import { sendChatApi } from '../services/api';
import { AudioRecorderButton } from './AudioRecorderButton';
import { formatCurrency } from '../utils/csvExport';

interface AiCopilotViewProps {
  authToken: string | null;
  messages: ChatMessage[];
  invoices: Invoice[];
  purchaseOrders: PurchaseOrder[];
  settings: WorkspaceSettings;
  onAppendMessages: (newMessages: ChatMessage[]) => Promise<void> | void;
  onClearMessages: () => Promise<void> | void;
}

const MODE_OPTIONS: Array<{
  id: ChatMode;
  label: string;
  modelLabel: string;
  desc: string;
  icon: React.ReactNode;
}> = [
  {
    id: 'general',
    label: 'General AP',
    modelLabel: 'gemini-4-hydrogen',
    desc: 'Balanced reconciliation & ledger reasoning',
    icon: <Bot className="w-3.5 h-3.5" />,
  },
  {
    id: 'fast',
    label: 'Fast Lookup',
    modelLabel: 'gemini-3.1-flash-lite',
    desc: 'Low-latency quick answers',
    icon: <Zap className="w-3.5 h-3.5" />,
  },
  {
    id: 'search',
    label: 'Google Search',
    modelLabel: 'gemini-4-hydrogen + Search',
    desc: 'Live web & tax regulation grounding',
    icon: <Globe className="w-3.5 h-3.5" />,
  },
  {
    id: 'deep',
    label: 'Deep Audit',
    modelLabel: 'gemini-4-hydrogen (XHIGH)',
    desc: 'Extended multi-step exception analysis',
    icon: <Sparkles className="w-3.5 h-3.5" />,
  },
];

export const AiCopilotView: React.FC<AiCopilotViewProps> = ({
  authToken,
  messages,
  invoices,
  purchaseOrders,
  settings,
  onAppendMessages,
  onClearMessages,
}) => {
  const [mode, setMode] = useState<ChatMode>('general');
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const scrollEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const workspaceSummary = useMemo(() => {
    const exceptions = invoices.filter((i) => i.status !== 'Matched');
    const totalValue = invoices.reduce((sum, i) => sum + i.amount, 0);
    const exceptionLines = exceptions
      .slice(0, 10)
      .map(
        (e) =>
          `- ${e.invoiceNumber} | ${e.vendor} | ${formatCurrency(e.amount)} | Status: ${e.status} | PO: ${e.poNumber || 'None'} | Note: ${e.reviewerNote || 'N/A'}`,
      )
      .join('\n');

    return `Organization: ${settings.organizationName}
Variance Tolerance: ${settings.varianceTolerancePercent}% | Auto-Approve OCR >= ${settings.autoApproveThreshold}% | Sign-off above ${formatCurrency(settings.requireManagerSignOffAbove)}
Total Invoices: ${invoices.length} (${formatCurrency(totalValue)}), Open Exceptions: ${exceptions.length}, Purchase Orders: ${purchaseOrders.length}
Open Exceptions Detail:
${exceptionLines || 'None'}`;
  }, [invoices, purchaseOrders, settings]);

  const formatTimeLabel = () =>
    new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });

  const handleSend = async (promptOverride?: string, forcedMode?: ChatMode) => {
    const text = (promptOverride ?? input).trim();
    if (!text || sending) return;
    if (!authToken) {
      setErrorMsg('Please sign in to chat with Gemini Copilot.');
      return;
    }

    const activeMode = forcedMode ?? mode;
    if (forcedMode) {
      setMode(forcedMode);
    }

    setErrorMsg(null);
    if (!promptOverride) setInput('');
    setSending(true);

    const userMsg: ChatMessage = {
      id: `msg-u-${Date.now()}`,
      role: 'user',
      text,
      mode: activeMode,
      timestampLabel: formatTimeLabel(),
    };

    try {
      const historyForApi = messages.map((m) => ({ role: m.role, text: m.text }));
      await onAppendMessages([userMsg]);

      const res = await sendChatApi(authToken, {
        message: text,
        mode: activeMode,
        history: historyForApi,
        workspaceSummary,
      });

      const assistantMsg: ChatMessage = {
        id: `msg-a-${Date.now() + 1}`,
        role: 'assistant',
        text: res.reply,
        modelUsed: res.modelUsed,
        mode: activeMode,
        timestampLabel: formatTimeLabel(),
        groundingSources: res.groundingSources,
      };
      await onAppendMessages([assistantMsg]);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to reach Gemini Copilot.');
    } finally {
      setSending(false);
    }
  };

  const quickPrompts: Array<{ label: string; prompt: string; mode: ChatMode }> = [
    {
      label: 'Triage open exceptions',
      prompt: 'Review all current open exceptions in our workspace and recommend concrete resolution steps ordered by dollar exposure.',
      mode: 'deep',
    },
    {
      label: 'Check 2026 AP / GST compliance (Search)',
      prompt: 'Search current 2026 US and international B2B electronic invoicing and GST/VAT audit retention rules.',
      mode: 'search',
    },
    {
      label: 'Quick PO variance summary',
      prompt: 'Which invoices exceed our variance tolerance right now and by how much?',
      mode: 'fast',
    },
  ];

  return (
    <div className="flex flex-col gap-4 h-[calc(100vh-8.5rem)] min-h-[540px]">
      {/* Header & Model Routing Bar */}
      <section className="bg-surface-container border border-outline-variant rounded-md p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-on-surface">BackOffice AI Copilot</h2>
          <p className="text-[13px] text-on-surface-variant">
            Multi-turn financial assistant with voice dictation and live Google Search grounding
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {MODE_OPTIONS.map((opt) => {
            const active = mode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setMode(opt.id)}
                title={`${opt.modelLabel} — ${opt.desc}`}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium border transition-colors cursor-pointer ${
                  active
                    ? 'bg-primary-container border-primary/50 text-on-primary-container'
                    : 'bg-surface-container-low border-outline-variant text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {opt.icon}
                <span>{opt.label}</span>
              </button>
            );
          })}
          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => onClearMessages()}
              title="Clear conversation thread"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-surface-container-low border border-outline-variant text-xs font-medium text-on-surface-variant hover:text-error cursor-pointer ml-1"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          )}
        </div>
      </section>

      {/* Scrollable Chat Thread */}
      <section className="flex-1 bg-surface-container border border-outline-variant rounded-md flex flex-col overflow-hidden">
        <div className="flex-1 overflow-y-auto p-4 md:p-6 flex flex-col gap-4">
          {messages.length === 0 ? (
            <div className="my-auto flex flex-col items-center text-center max-w-xl mx-auto gap-4 py-8">
              <div className="w-11 h-11 rounded-md bg-primary-container text-on-primary-container flex items-center justify-center">
                <Bot className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-on-surface">Ask BackOffice AI Copilot</h3>
                <p className="text-sm text-on-surface-variant mt-1">
                  Analyze exception queues, check live regulatory changes with Google Search, or dictate voice instructions directly via microphone.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                {quickPrompts.map((qp) => (
                  <button
                    key={qp.label}
                    type="button"
                    onClick={() => handleSend(qp.prompt, qp.mode)}
                    className="px-3 py-1.5 rounded bg-surface-container-low border border-outline-variant text-xs font-medium text-on-surface hover:border-primary transition-colors cursor-pointer"
                  >
                    {qp.label}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col gap-1.5 max-w-3xl ${isUser ? 'self-end items-end' : 'self-start items-start'}`}
                >
                  <div className="flex items-center gap-2 text-[11px] text-on-surface-variant px-1">
                    <span className="font-semibold text-on-surface">
                      {isUser ? 'You' : 'BackOffice Copilot'}
                    </span>
                    {msg.modelUsed && (
                      <span className="font-mono text-on-primary-container">· {msg.modelUsed}</span>
                    )}
                    {msg.mode === 'search' && (
                      <span className="inline-flex items-center gap-1 text-secondary font-medium">
                        <Globe className="w-3 h-3" />
                        Search Grounded
                      </span>
                    )}
                    <span className="font-mono tabular-nums">{msg.timestampLabel}</span>
                  </div>

                  <div
                    className={`rounded-md px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap border ${
                      isUser
                        ? 'bg-primary text-on-primary border-primary'
                        : 'bg-surface-container-low text-on-surface border-outline-variant'
                    }`}
                  >
                    {msg.text}
                  </div>

                  {msg.groundingSources && msg.groundingSources.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-0.5 max-w-3xl">
                      {msg.groundingSources.map((src) => (
                        <a
                          key={src.uri}
                          href={src.uri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-surface-container-high border border-outline-variant text-[11px] text-on-primary-container hover:border-primary transition-colors"
                        >
                          <ExternalLink className="w-3 h-3 shrink-0" />
                          <span className="truncate max-w-[220px]">{src.title}</span>
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}

          {sending && (
            <div className="self-start flex items-center gap-2 px-4 py-2.5 rounded-md bg-surface-container-low border border-outline-variant text-xs text-on-surface-variant">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
              <span>
                {mode === 'search'
                  ? 'Searching web sources via gemini-4-hydrogen...'
                  : mode === 'fast'
                    ? 'Generating fast response via gemini-3.1-flash-lite...'
                    : 'Analyzing workspace data via gemini-4-hydrogen...'}
              </span>
            </div>
          )}

          <div ref={scrollEndRef} />
        </div>

        {/* Error Banner */}
        {errorMsg && (
          <div className="mx-4 mb-2 rounded bg-error-container border border-error/40 px-3 py-2 flex items-center gap-2 text-xs text-on-error-container">
            <AlertTriangle className="w-4 h-4 text-error shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="p-3 md:p-4 border-t border-outline-variant bg-surface-container-low flex flex-wrap sm:flex-nowrap items-center gap-2"
        >
          <AudioRecorderButton
            authToken={authToken}
            compact
            label="Voice"
            onTranscript={(transcript) =>
              setInput((prev) => (prev.trim() ? `${prev.trim()} ${transcript}` : transcript))
            }
            onError={(msg) => setErrorMsg(msg)}
          />
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              mode === 'search'
                ? 'Ask a question grounded with Google Search...'
                : 'Ask about invoices, PO variances, duplicates, or audit rules...'
            }
            aria-label="Message Gemini Copilot"
            className="flex-1 min-w-[200px] rounded bg-surface-container border border-outline-variant px-3 py-2 text-sm text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:outline-none"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded bg-primary text-on-primary hover:bg-primary/90 disabled:opacity-50 text-sm font-medium cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span>Send</span>
          </button>
        </form>
      </section>
    </div>
  );
};
