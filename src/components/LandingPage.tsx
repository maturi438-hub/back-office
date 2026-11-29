import React, { useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileCheck2,
  Layers,
  Menu,
  ScanLine,
  ShieldCheck,
  AlertTriangle,
  X,
} from 'lucide-react';
import { AppRoute } from '../types';
import { submitSalesInquiryApi } from '../services/api';

interface LandingPageProps {
  onNavigate: (route: AppRoute) => void;
  onQuickEnterDashboard: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  onNavigate,
  onQuickEnterDashboard,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [salesModalOpen, setSalesModalOpen] = useState(false);
  const [salesSubmitted, setSalesSubmitted] = useState(false);
  const [salesSubmitting, setSalesSubmitting] = useState(false);
  const [salesError, setSalesError] = useState<string | null>(null);
  const [salesForm, setSalesForm] = useState({ name: '', email: '', company: '', volume: '1,000 - 10,000 / mo' });

  const handleSalesSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSalesError(null);
    setSalesSubmitting(true);
    try {
      await submitSalesInquiryApi(salesForm);
      setSalesSubmitted(true);
    } catch (err: unknown) {
      setSalesError(err instanceof Error ? err.message : 'Unable to submit inquiry.');
    } finally {
      setSalesSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface">
      {/* Sticky Navigation Bar */}
      <header className="sticky top-0 z-30 bg-surface/95 backdrop-blur-sm border-b border-outline-variant">
        <div className="max-w-7xl mx-auto px-4 md:px-6 h-16 flex items-center justify-between gap-8">
          {/* Brand */}
          <a
            href="#home"
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded"
          >
            <div className="w-8 h-8 rounded bg-primary flex items-center justify-center text-on-primary">
              <Layers className="w-4 h-4" aria-hidden="true" />
            </div>
            <span className="text-[16px] font-semibold tracking-tight text-on-surface">BackOffice AI</span>
          </a>

          {/* Desktop Navigation */}
          <nav aria-label="Primary Navigation" className="hidden lg:flex items-center gap-7">
            <a href="#features" className="text-sm font-medium text-on-surface-variant hover:text-on-surface transition-colors whitespace-nowrap shrink-0">
              Features
            </a>
            <a href="#solutions" className="text-sm font-medium text-on-surface-variant hover:text-on-surface transition-colors whitespace-nowrap shrink-0">
              Solutions
            </a>
            <a href="#how-it-works" className="text-sm font-medium text-on-surface-variant hover:text-on-surface transition-colors whitespace-nowrap shrink-0">
              How It Works
            </a>
            <a href="#pricing" className="text-sm font-medium text-on-surface-variant hover:text-on-surface transition-colors whitespace-nowrap shrink-0">
              Pricing
            </a>
            <a href="#about" className="text-sm font-medium text-on-surface-variant hover:text-on-surface transition-colors whitespace-nowrap shrink-0">
              About
            </a>
          </nav>

          {/* Auth & Primary CTA */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('login')}
              className="hidden sm:inline-flex items-center justify-center px-3.5 py-2 rounded text-sm font-medium text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => onNavigate('login')}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-primary text-on-primary hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer"
            >
              Get Started
            </button>
            <button
              type="button"
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded bg-surface-container border border-outline-variant text-on-surface-variant hover:text-on-surface cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-outline-variant bg-surface-container-low px-4 py-4">
            <nav className="flex flex-col gap-2">
              {[
                { href: '#features', label: 'Features' },
                { href: '#solutions', label: 'Solutions' },
                { href: '#how-it-works', label: 'How It Works' },
                { href: '#pricing', label: 'Pricing' },
                { href: '#about', label: 'About' },
              ].map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="py-2 text-sm font-medium text-on-surface-variant hover:text-on-surface"
                >
                  {item.label}
                </a>
              ))}
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onNavigate('login');
                }}
                className="py-2 text-left text-sm font-medium text-on-primary-container"
              >
                Login
              </button>
            </nav>
          </div>
        )}
      </header>

      <main id="home" className="flex-1">
        {/* Hero Section */}
        <section className="py-12 md:py-20 border-b border-outline-variant">
          <div className="max-w-7xl mx-auto px-4 md:px-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 flex flex-col gap-6">
              <div className="flex items-center gap-2 text-xs font-medium text-on-surface-variant">
                <ScanLine className="w-4 h-4 text-secondary shrink-0" aria-hidden="true" />
                <span>AI Invoice Processing</span>
                <span aria-hidden="true">·</span>
                <span>Three-Way PO Reconciliation</span>
              </div>

              <h1 className="text-[32px] md:text-[52px] leading-[1.12] tracking-[-0.03em] font-bold text-on-surface text-balance">
                Automate Your Back Office. Focus on Growing Your Business.
              </h1>

              <p className="text-base md:text-lg leading-relaxed text-on-surface-variant max-w-prose">
                BackOffice AI transforms repetitive business operations into intelligent workflows using AI-powered document processing, reconciliation, and automation.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <button
                  type="button"
                  onClick={() => onNavigate('login')}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded bg-primary text-on-primary hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors text-sm font-medium whitespace-nowrap cursor-pointer"
                >
                  <span>Get Started</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={onQuickEnterDashboard}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded bg-surface-container border border-outline-variant text-on-surface hover:bg-surface-container-high focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors text-sm font-medium whitespace-nowrap cursor-pointer"
                >
                  <span>Explore Platform</span>
                </button>
              </div>
            </div>

            {/* AI Document Processing Illustration */}
            <div className="lg:col-span-5">
              <div className="bg-surface-container border border-outline-variant rounded-lg p-2 shadow-2xl">
                {!imgError ? (
                  <img
                    src="/src/assets/images/ai_doc_processing_1795885430319.jpg"
                    alt="AI document processing pipeline transforming PDF invoices into structured financial ledger entries"
                    referrerPolicy="no-referrer"
                    onError={() => setImgError(true)}
                    className="w-full h-auto rounded-md object-cover aspect-video bg-surface-container-low"
                  />
                ) : (
                  <div className="w-full aspect-video rounded-md bg-gradient-to-br from-surface-container-low via-primary-container/40 to-surface-container flex flex-col items-center justify-center gap-2 p-6 text-center border border-outline-variant">
                    <ScanLine className="w-10 h-10 text-primary" aria-hidden="true" />
                    <span className="text-sm font-semibold text-on-surface">AI Document Extraction Pipeline</span>
                    <span className="text-xs font-mono text-on-surface-variant">PDF Invoice → Structured JSON → PO Ledger</span>
                  </div>
                )}
                <div className="px-2 py-2.5 flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs text-on-surface-variant">OCR + LLM Extraction</span>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-on-secondary-container">
                    <CheckCircle2 className="w-3.5 h-3.5 text-secondary" aria-hidden="true" />
                    <span>Verified</span>
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Hero Live Dashboard Preview */}
          <div className="max-w-7xl mx-auto px-4 md:px-6 mt-12">
            <div className="bg-surface-container-low border border-outline-variant rounded-lg overflow-hidden shadow-2xl">
              <div className="px-6 py-4 bg-surface-container border-b border-outline-variant flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-on-primary-container" aria-hidden="true" />
                  <span className="text-base font-semibold text-on-surface">Reconciliation Overview</span>
                </div>
                <div className="flex items-center gap-4">
                  <span className="font-mono text-xs text-on-surface-variant">Sample Preview · Nov 2026</span>
                  <button
                    type="button"
                    onClick={onQuickEnterDashboard}
                    className="text-xs font-medium text-on-primary-container hover:underline cursor-pointer"
                  >
                    Launch Workspace
                  </button>
                </div>
              </div>

              <div className="p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-stretch">
                <div className="bg-surface-container border border-outline-variant rounded-md p-4 flex flex-col justify-between gap-2">
                  <span className="text-xs font-medium text-on-surface-variant">Total Invoices Processed</span>
                  <p className="text-2xl font-semibold text-on-surface tabular-nums">14,820</p>
                  <span className="font-mono text-xs text-secondary tabular-nums">+18.4% MoM</span>
                </div>

                <div className="bg-surface-container border border-outline-variant rounded-md p-4 flex flex-col justify-between gap-2">
                  <span className="text-xs font-medium text-on-surface-variant">Successful Matches</span>
                  <p className="text-2xl font-semibold text-secondary tabular-nums">13,942</p>
                  <span className="font-mono text-xs text-on-surface-variant tabular-nums">PO + Payment Verified</span>
                </div>

                <div className="bg-surface-container border border-outline-variant rounded-md p-4 flex flex-col justify-between gap-2">
                  <span className="text-xs font-medium text-on-surface-variant">Pending Reviews</span>
                  <p className="text-2xl font-semibold text-warning tabular-nums">64</p>
                  <span className="font-mono text-xs text-on-surface-variant tabular-nums">Human Approval Queue</span>
                </div>

                <div className="bg-surface-container border border-outline-variant rounded-md p-4 flex flex-col justify-between gap-2">
                  <span className="text-xs font-medium text-on-surface-variant">Potential Duplicate Invoices</span>
                  <p className="text-2xl font-semibold text-error tabular-nums">19</p>
                  <span className="font-mono text-xs text-on-surface-variant tabular-nums">₹35,85,300.00 Flagged</span>
                </div>

                <div className="bg-surface-container border border-outline-variant rounded-md p-4 flex flex-col justify-between gap-2">
                  <span className="text-xs font-medium text-on-surface-variant">Automation Rate</span>
                  <p className="text-2xl font-semibold text-on-surface tabular-nums">94.1%</p>
                  <span className="font-mono text-xs text-on-primary-container tabular-nums">Straight-Through</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section id="features" className="py-20 bg-surface-container-low border-b border-outline-variant">
          <div className="max-w-7xl mx-auto px-4 md:px-6">
            <div className="max-w-2xl mb-8">
              <h2 className="text-[28px] md:text-[40px] leading-[1.2] tracking-[-0.025em] font-bold text-on-surface mb-2 text-balance">
                Built for Financial Accuracy and Audit Control
              </h2>
              <p className="text-base md:text-lg text-on-surface-variant">
                Every module pairs structured AI extraction with deterministic validation and mandatory human sign-off on exceptions.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch">
              <article className="bg-surface-container border border-outline-variant rounded-md p-6 flex flex-col gap-4 h-full">
                <div className="w-10 h-10 rounded bg-primary-container text-on-primary-container flex items-center justify-center">
                  <ScanLine className="w-5 h-5" aria-hidden="true" />
                </div>
                <h3 className="text-lg font-semibold text-on-surface">AI Invoice Extraction</h3>
                <p className="text-sm leading-relaxed text-on-surface-variant">
                  Extract invoice number, vendor, date, subtotal, GST, and total amount from PDF documents with confidence scoring.
                </p>
              </article>

              <article className="bg-surface-container border border-outline-variant rounded-md p-6 flex flex-col gap-4 h-full">
                <div className="w-10 h-10 rounded bg-secondary-container text-on-secondary-container flex items-center justify-center">
                  <FileCheck2 className="w-5 h-5" aria-hidden="true" />
                </div>
                <h3 className="text-lg font-semibold text-on-surface">Invoice Reconciliation</h3>
                <p className="text-sm leading-relaxed text-on-surface-variant">
                  Compare extracted invoices against purchase orders and payment records across CSV, Excel, and ERP exports.
                </p>
              </article>

              <article className="bg-surface-container border border-outline-variant rounded-md p-6 flex flex-col gap-4 h-full">
                <div className="w-10 h-10 rounded bg-error-container text-on-error-container flex items-center justify-center">
                  <Copy className="w-5 h-5" aria-hidden="true" />
                </div>
                <h3 className="text-lg font-semibold text-on-surface">Duplicate Detection</h3>
                <p className="text-sm leading-relaxed text-on-surface-variant">
                  Identify duplicate invoices and suspicious repeated vendor entries before funds leave your accounts.
                </p>
              </article>

              <article className="bg-surface-container border border-outline-variant rounded-md p-6 flex flex-col gap-4 h-full">
                <div className="w-10 h-10 rounded bg-warning-container text-on-warning-container flex items-center justify-center">
                  <AlertTriangle className="w-5 h-5" aria-hidden="true" />
                </div>
                <h3 className="text-lg font-semibold text-on-surface">Exception Management</h3>
                <p className="text-sm leading-relaxed text-on-surface-variant">
                  Highlight missing information, amount mismatches, and unmatched records in a prioritized review queue.
                </p>
              </article>

              <article className="bg-surface-container border border-outline-variant rounded-md p-6 flex flex-col gap-4 h-full">
                <div className="w-10 h-10 rounded bg-primary-container text-on-primary-container flex items-center justify-center">
                  <ShieldCheck className="w-5 h-5" aria-hidden="true" />
                </div>
                <h3 className="text-lg font-semibold text-on-surface">Human Approval Workflow</h3>
                <p className="text-sm leading-relaxed text-on-surface-variant">
                  Route uncertain transactions to finance managers for manual review, commentary, and full audit trail logging.
                </p>
              </article>

              <article className="bg-surface-container border border-outline-variant rounded-md p-6 flex flex-col gap-4 h-full">
                <div className="w-10 h-10 rounded bg-secondary-container text-on-secondary-container flex items-center justify-center">
                  <Download className="w-5 h-5" aria-hidden="true" />
                </div>
                <h3 className="text-lg font-semibold text-on-surface">Automated Reporting</h3>
                <p className="text-sm leading-relaxed text-on-surface-variant">
                  Generate audit-ready downloadable Excel and CSV reconciliation reports segmented by vendor, status, and period.
                </p>
              </article>
            </div>
          </div>
        </section>

        {/* How It Works Section (5-Step Workflow) */}
        <section id="how-it-works" className="py-20 border-b border-outline-variant">
          <div className="max-w-7xl mx-auto px-4 md:px-6">
            <div className="max-w-2xl mb-8">
              <h2 className="text-[28px] md:text-[40px] leading-[1.2] tracking-[-0.025em] font-bold text-on-surface mb-2 text-balance">
                Five Steps from Raw PDF to Reconciled Ledger
              </h2>
              <p className="text-base md:text-lg text-on-surface-variant">
                A transparent, deterministic pipeline designed for finance teams that require full traceability.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-5 gap-4 items-stretch">
              {[
                { step: '01. Upload Docs', desc: 'Drop batch PDF invoices, PO spreadsheets, and payment ledgers.' },
                { step: '02. AI Extraction', desc: 'Structured JSON extraction captures line totals, GST, and vendor IDs.' },
                { step: '03. PO Matching', desc: 'Cross-reference invoices against PO numbers and settled payments.' },
                { step: '04. Flag Exceptions', desc: 'Flag duplicates, missing POs, and amount variances automatically.' },
                { step: '05. Human Approval', desc: 'Export Excel/CSV summaries and route exceptions to reviewers.' },
              ].map((item) => (
                <div
                  key={item.step}
                  className="bg-surface-container border border-outline-variant rounded-md p-4 flex flex-col gap-2 h-full"
                >
                  <h3 className="text-base font-semibold text-on-surface">{item.step}</h3>
                  <p className="text-[13px] leading-relaxed text-on-surface-variant">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Solutions Summary */}
        <section id="solutions" className="py-20 bg-surface-container-low border-b border-outline-variant">
          <div className="max-w-7xl mx-auto px-4 md:px-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 flex flex-col gap-4">
              <h2 className="text-[28px] md:text-[40px] leading-[1.2] tracking-[-0.025em] font-bold text-on-surface text-balance">
                Built for Every Finance &amp; Operations Team
              </h2>
              <p className="text-base md:text-lg text-on-surface-variant">
                Starting with AP and invoice reconciliation, and engineered to expand into insurance claims processing and lease abstraction.
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={onQuickEnterDashboard}
                  className="inline-flex items-center gap-2 text-sm font-medium text-on-primary-container hover:underline cursor-pointer"
                >
                  <span>Open Interactive Dashboard</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-surface-container border border-outline-variant rounded-md p-4">
                <h3 className="text-base font-semibold text-on-surface mb-1">Small &amp; Medium Businesses</h3>
                <p className="text-[13px] text-on-surface-variant">Eliminate manual spreadsheet entry and catch duplicate vendor billing early.</p>
              </div>
              <div className="bg-surface-container border border-outline-variant rounded-md p-4">
                <h3 className="text-base font-semibold text-on-surface mb-1">Finance &amp; Accounting Teams</h3>
                <p className="text-[13px] text-on-surface-variant">Close month-end faster with automated three-way PO and payment matching.</p>
              </div>
              <div className="bg-surface-container border border-outline-variant rounded-md p-4">
                <h3 className="text-base font-semibold text-on-surface mb-1">Accounts Payable &amp; Firms</h3>
                <p className="text-[13px] text-on-surface-variant">Process multi-client invoice batches with role-based reviewer sign-off.</p>
              </div>
              <div className="bg-surface-container border border-outline-variant rounded-md p-4">
                <h3 className="text-base font-semibold text-on-surface mb-1">Enterprise Operations</h3>
                <p className="text-[13px] text-on-surface-variant">Enforce audit logs, custom approval thresholds, and API integrations.</p>
              </div>
            </div>
          </div>
        </section>

        {/* Pricing Preview */}
        <section id="pricing" className="py-20 border-b border-outline-variant">
          <div className="max-w-7xl mx-auto px-4 md:px-6">
            <div className="text-center max-w-2xl mx-auto mb-8">
              <h2 className="text-[28px] md:text-[40px] leading-[1.2] tracking-[-0.025em] font-bold text-on-surface mb-2 text-balance">
                Transparent Plans for Growing Operations
              </h2>
              <p className="text-base md:text-lg text-on-surface-variant">
                Start with core invoice extraction or scale to enterprise-wide reconciliation workflows.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
              {/* Starter */}
              <div className="bg-surface-container border border-outline-variant rounded-md p-6 flex flex-col justify-between gap-6 h-full">
                <div className="flex flex-col gap-4">
                  <h3 className="text-lg font-semibold text-on-surface">Starter</h3>
                  <div className="flex items-baseline gap-1">
                    <span className="text-3xl font-semibold text-on-surface tabular-nums">₹12,499</span>
                    <span className="text-xs text-on-surface-variant">/ month</span>
                  </div>
                  <ul className="flex flex-col gap-2.5 text-sm text-on-surface-variant">
                    <li className="flex items-center gap-2"><Check className="w-4 h-4 text-secondary shrink-0" /><span>Basic invoice processing</span></li>
                    <li className="flex items-center gap-2"><Check className="w-4 h-4 text-secondary shrink-0" /><span>Document upload (up to 500/mo)</span></li>
                    <li className="flex items-center gap-2"><Check className="w-4 h-4 text-secondary shrink-0" /><span>Basic reconciliation</span></li>
                    <li className="flex items-center gap-2"><Check className="w-4 h-4 text-secondary shrink-0" /><span>CSV reports</span></li>
                  </ul>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('login')}
                  className="inline-flex items-center justify-center w-full py-2.5 rounded bg-surface-container-high border border-outline-variant text-on-surface hover:border-outline transition-colors text-sm font-medium cursor-pointer"
                >
                  Start with Starter
                </button>
              </div>

              {/* Professional */}
              <div className="bg-surface-container border-2 border-primary rounded-md p-6 flex flex-col justify-between gap-6 h-full">
                <div className="flex flex-col gap-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-lg font-semibold text-on-surface">Professional</h3>
                    <span className="text-xs font-semibold text-on-primary-container whitespace-nowrap">Most Popular</span>
                  </div>
                  <div className="flex items-baseline gap-1">
                    <span className="text-3xl font-semibold text-on-surface tabular-nums">₹33,999</span>
                    <span className="text-xs text-on-surface-variant">/ month</span>
                  </div>
                  <ul className="flex flex-col gap-2.5 text-sm text-on-surface-variant">
                    <li className="flex items-center gap-2"><Check className="w-4 h-4 text-secondary shrink-0" /><span>Advanced AI extraction</span></li>
                    <li className="flex items-center gap-2"><Check className="w-4 h-4 text-secondary shrink-0" /><span>PO and payment matching</span></li>
                    <li className="flex items-center gap-2"><Check className="w-4 h-4 text-secondary shrink-0" /><span>Duplicate detection</span></li>
                    <li className="flex items-center gap-2"><Check className="w-4 h-4 text-secondary shrink-0" /><span>Exception management &amp; Excel reports</span></li>
                  </ul>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('login')}
                  className="inline-flex items-center justify-center w-full py-2.5 rounded bg-primary text-on-primary hover:bg-primary/90 transition-colors text-sm font-medium cursor-pointer"
                >
                  Get Started
                </button>
              </div>

              {/* Enterprise */}
              <div className="bg-surface-container border border-outline-variant rounded-md p-6 flex flex-col justify-between gap-6 h-full">
                <div className="flex flex-col gap-4">
                  <h3 className="text-lg font-semibold text-on-surface">Enterprise</h3>
                  <div className="flex items-baseline gap-1">
                    <span className="text-3xl font-semibold text-on-surface">Custom</span>
                  </div>
                  <ul className="flex flex-col gap-2.5 text-sm text-on-surface-variant">
                    <li className="flex items-center gap-2"><Check className="w-4 h-4 text-secondary shrink-0" /><span>Custom workflows &amp; volume</span></li>
                    <li className="flex items-center gap-2"><Check className="w-4 h-4 text-secondary shrink-0" /><span>Multiple users &amp; RBAC permissions</span></li>
                    <li className="flex items-center gap-2"><Check className="w-4 h-4 text-secondary shrink-0" /><span>ERP &amp; API integrations</span></li>
                    <li className="flex items-center gap-2"><Check className="w-4 h-4 text-secondary shrink-0" /><span>Dedicated support &amp; SLA</span></li>
                  </ul>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSalesSubmitted(false);
                    setSalesModalOpen(true);
                  }}
                  className="inline-flex items-center justify-center w-full py-2.5 rounded bg-surface-container-high border border-outline-variant text-on-surface hover:border-outline transition-colors text-sm font-medium cursor-pointer"
                >
                  Contact Sales
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer / About Anchor */}
      <footer id="about" className="bg-surface-container-low py-12">
        <div className="max-w-7xl mx-auto px-4 md:px-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="max-w-md flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded bg-primary flex items-center justify-center text-on-primary">
                <Layers className="w-3.5 h-3.5" aria-hidden="true" />
              </div>
              <span className="text-base font-semibold text-on-surface">BackOffice AI</span>
            </div>
            <p className="text-[13px] text-on-surface-variant">
              Our mission is to make business operations faster, smarter, and more reliable through practical AI automation.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs font-medium text-on-surface-variant">
            <a href="#features" className="hover:text-on-surface">Features</a>
            <a href="#solutions" className="hover:text-on-surface">Solutions</a>
            <a href="#how-it-works" className="hover:text-on-surface">How It Works</a>
            <a href="#pricing" className="hover:text-on-surface">Pricing</a>
            <button
              type="button"
              onClick={() => onNavigate('login')}
              className="text-on-primary-container hover:underline cursor-pointer"
            >
              Dashboard Login
            </button>
          </div>
        </div>
      </footer>

      {/* Enterprise Contact Sales Modal */}
      {salesModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="sales-modal-title">
          <div className="w-full max-w-md bg-surface-container border border-outline-variant rounded-lg p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 id="sales-modal-title" className="text-lg font-semibold text-on-surface">Enterprise Sales Inquiry</h2>
              <button
                type="button"
                onClick={() => setSalesModalOpen(false)}
                aria-label="Close modal"
                className="w-8 h-8 rounded flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {salesSubmitted ? (
              <div className="flex flex-col gap-4 py-2">
                <div className="flex items-center gap-2 text-secondary font-medium text-sm">
                  <CheckCircle2 className="w-5 h-5" />
                  <span>Request received for {salesForm.company || 'your team'}.</span>
                </div>
                <p className="text-sm text-on-surface-variant">
                  Our solutions team will follow up at <span className="text-on-surface font-mono">{salesForm.email}</span> with ERP integration documentation and SLA pricing.
                </p>
                <button
                  type="button"
                  onClick={() => setSalesModalOpen(false)}
                  className="w-full py-2.5 rounded bg-primary text-on-primary text-sm font-medium cursor-pointer"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleSalesSubmit} className="flex flex-col gap-4">
                <div className="flex flex-col gap-1">
                  <label htmlFor="sales-name" className="text-xs font-medium text-on-surface">Full Name</label>
                  <input
                    id="sales-name"
                    type="text"
                    required
                    value={salesForm.name}
                    onChange={(e) => setSalesForm({ ...salesForm, name: e.target.value })}
                    placeholder="Marcus Vance"
                    className="rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-sm text-on-surface focus:border-primary focus:outline-none"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="sales-email" className="text-xs font-medium text-on-surface">Work Email</label>
                  <input
                    id="sales-email"
                    type="email"
                    required
                    value={salesForm.email}
                    onChange={(e) => setSalesForm({ ...salesForm, email: e.target.value })}
                    placeholder="name@company.com"
                    className="rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-sm text-on-surface focus:border-primary focus:outline-none"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="sales-company" className="text-xs font-medium text-on-surface">Organization</label>
                  <input
                    id="sales-company"
                    type="text"
                    required
                    value={salesForm.company}
                    onChange={(e) => setSalesForm({ ...salesForm, company: e.target.value })}
                    placeholder="Northstar Operations Inc."
                    className="rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-sm text-on-surface focus:border-primary focus:outline-none"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="sales-volume" className="text-xs font-medium text-on-surface">Monthly Invoice Volume</label>
                  <select
                    id="sales-volume"
                    value={salesForm.volume}
                    onChange={(e) => setSalesForm({ ...salesForm, volume: e.target.value })}
                    className="rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-sm text-on-surface focus:border-primary focus:outline-none"
                  >
                    <option>1,000 - 10,000 / mo</option>
                    <option>10,000 - 50,000 / mo</option>
                    <option>50,000+ / mo</option>
                  </select>
                </div>
                {salesError && (
                  <p className="text-xs text-error">{salesError}</p>
                )}
                <button
                  type="submit"
                  disabled={salesSubmitting}
                  className="w-full py-2.5 rounded bg-primary text-on-primary hover:bg-primary/90 disabled:opacity-60 text-sm font-medium cursor-pointer"
                >
                  {salesSubmitting ? 'Submitting...' : 'Request Custom Quote'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
