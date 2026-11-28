import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import {
  AppRoute,
  AuditActionType,
  AuditLogEntry,
  DashboardTab,
  ExceptionCategory,
  Invoice,
  InvoiceStatus,
  PaymentRecord,
  PurchaseOrder,
  SessionUser,
  TeamMember,
  UserRole,
  WorkspaceSettings,
} from './types';
import {
  DEFAULT_SESSION_USER,
  INITIAL_AUDIT_LOGS,
  INITIAL_INVOICES,
  INITIAL_PAYMENTS,
  INITIAL_PURCHASE_ORDERS,
  INITIAL_SETTINGS,
  INITIAL_TEAM_MEMBERS,
} from './data/mockData';
import { LandingPage } from './components/LandingPage';
import { LoginPage } from './components/LoginPage';
import { DashboardLayout } from './components/DashboardLayout';
import { OverviewView } from './components/OverviewView';
import { UserManagementView } from './components/UserManagementView';
import { InvoiceDrawer } from './components/InvoiceDrawer';
import { GoogleSheetsView } from './components/GoogleSheetsView';
import { AuditLogView } from './components/AuditLogView';
import {
  ExceptionsView,
  InvoiceProcessingView,
  PaymentsView,
  PurchaseOrdersView,
  ReconciliationView,
  ReportsView,
  SettingsView,
  UploadDocumentsView,
} from './components/WorkspaceViews';
import { googleSignIn, googleSignOut, initAuth } from './services/googleAuth';

const STORAGE_KEY = 'backoffice_ai_workspace_v1';

interface PersistedState {
  invoices: Invoice[];
  purchaseOrders: PurchaseOrder[];
  payments: PaymentRecord[];
  members: TeamMember[];
  auditLogs: AuditLogEntry[];
  settings: WorkspaceSettings;
  sessionUser: SessionUser;
}

function formatAuditTimestamp(): string {
  const now = new Date();
  const datePart = now.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' });
  const timePart = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
  return `${datePart} · ${timePart}`;
}

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      if (parsed.invoices && parsed.members && parsed.purchaseOrders) {
        return {
          invoices: parsed.invoices,
          purchaseOrders: parsed.purchaseOrders,
          payments: parsed.payments || INITIAL_PAYMENTS,
          members: parsed.members,
          auditLogs: parsed.auditLogs || INITIAL_AUDIT_LOGS,
          settings: parsed.settings || INITIAL_SETTINGS,
          sessionUser: parsed.sessionUser || DEFAULT_SESSION_USER,
        };
      }
    }
  } catch {
    // ignore storage errors
  }
  return {
    invoices: INITIAL_INVOICES,
    purchaseOrders: INITIAL_PURCHASE_ORDERS,
    payments: INITIAL_PAYMENTS,
    members: INITIAL_TEAM_MEMBERS,
    auditLogs: INITIAL_AUDIT_LOGS,
    settings: INITIAL_SETTINGS,
    sessionUser: DEFAULT_SESSION_USER,
  };
}

export default function App() {
  const initial = useMemo(() => loadInitialState(), []);

  const [route, setRoute] = useState<AppRoute>('landing');
  const [activeTab, setActiveTab] = useState<DashboardTab>('overview');
  const [exceptionFilter, setExceptionFilter] = useState<'all' | ExceptionCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [invoices, setInvoices] = useState<Invoice[]>(initial.invoices);
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>(initial.purchaseOrders);
  const [payments, setPayments] = useState<PaymentRecord[]>(initial.payments);
  const [members, setMembers] = useState<TeamMember[]>(initial.members);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(initial.auditLogs);
  const [settings, setSettings] = useState<WorkspaceSettings>(initial.settings);
  const [sessionUser, setSessionUser] = useState<SessionUser>(initial.sessionUser);

  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // In-memory Google OAuth access token state (never persisted to storage)
  const [googleAccessToken, setGoogleAccessToken] = useState<string | null>(null);
  const [googleEmail, setGoogleEmail] = useState<string | null>(null);
  const [isGoogleSigningIn, setIsGoogleSigningIn] = useState(false);

  useEffect(() => {
    const unsubscribe = initAuth(
      (user, token) => {
        setGoogleAccessToken(token);
        setGoogleEmail(user.email || null);
      },
      () => {
        setGoogleAccessToken(null);
        setGoogleEmail(null);
      },
    );
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ invoices, purchaseOrders, payments, members, auditLogs, settings, sessionUser }),
      );
    } catch {
      // ignore storage quota errors
    }
  }, [invoices, purchaseOrders, payments, members, auditLogs, settings, sessionUser]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3500);
  };

  const activeExceptionsCount = useMemo(() => {
    const currentNonMatched = invoices.filter((i) => i.status !== 'Matched').length;
    return Math.max(0, 18 - (5 - currentNonMatched));
  }, [invoices]);

  const handleGoogleLogin = async (enterDashboardOnSuccess: boolean) => {
    setIsGoogleSigningIn(true);
    try {
      const res = await googleSignIn();
      if (res) {
        setGoogleAccessToken(res.accessToken);
        setGoogleEmail(res.user.email || null);
        if (enterDashboardOnSuccess) {
          const email = res.user.email || 'user@company.com';
          const displayName = res.user.displayName || email.split('@')[0];
          const parts = displayName.trim().split(/\s+/);
          const initials =
            parts.length >= 2
              ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
              : displayName.slice(0, 2).toUpperCase();
          setSessionUser({
            name: displayName,
            email,
            initials,
            role: 'Finance Manager',
            organization: settings.organizationName,
          });
          setActiveTab('overview');
          setRoute('dashboard');
        }
        showToast(`Connected Google account (${res.user.email || 'Workspace'}).`);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Google sign-in was cancelled or failed.';
      showToast(msg);
    } finally {
      setIsGoogleSigningIn(false);
    }
  };

  const handleGoogleDisconnect = async () => {
    await googleSignOut();
    setGoogleAccessToken(null);
    setGoogleEmail(null);
    showToast('Disconnected Google Workspace session.');
  };

  const handleSignIn = (user: Partial<SessionUser> & { email: string }) => {
    const matchedMember = members.find((m) => m.email.toLowerCase() === user.email.toLowerCase());
    if (matchedMember) {
      setSessionUser({
        name: matchedMember.name,
        email: matchedMember.email,
        initials: matchedMember.initials,
        role: matchedMember.role,
        organization: user.organization || settings.organizationName,
      });
    } else {
      const displayName = user.name || user.email.split('@')[0].replace(/[._]/g, ' ');
      const parts = displayName.trim().split(/\s+/);
      const initials =
        parts.length >= 2
          ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
          : displayName.slice(0, 2).toUpperCase();
      setSessionUser({
        name: displayName,
        email: user.email,
        initials,
        role: user.role || 'Finance Manager',
        organization: user.organization || settings.organizationName,
      });
    }
    setActiveTab('overview');
    setRoute('dashboard');
    showToast(`Signed in as ${user.email}`);
  };

  const handleCreateAccount = (data: { name: string; organization: string; email: string }) => {
    const parts = data.name.trim().split(/\s+/);
    const initials =
      parts.length >= 2
        ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
        : data.name.slice(0, 2).toUpperCase();

    const newMember: TeamMember = {
      id: `usr-${Date.now()}`,
      name: data.name,
      email: data.email,
      initials,
      role: 'Admin',
      status: 'Active',
      lastActive: 'Nov 28, 2026',
    };

    setMembers((prev) => [newMember, ...prev.filter((m) => m.email.toLowerCase() !== data.email.toLowerCase())]);
    setSettings((prev) => ({ ...prev, organizationName: data.organization }));
    setSessionUser({
      name: data.name,
      email: data.email,
      initials,
      role: 'Admin',
      organization: data.organization,
    });
    setActiveTab('overview');
    setRoute('dashboard');
    showToast(`Workspace "${data.organization}" created.`);
  };

  const handleLogout = async () => {
    setSelectedInvoice(null);
    if (googleAccessToken) {
      await googleSignOut();
      setGoogleAccessToken(null);
      setGoogleEmail(null);
    }
    setRoute('login');
  };

  const appendAuditEntries = (entries: AuditLogEntry[]) => {
    setAuditLogs((prev) => [...entries, ...prev]);
  };

  const handleResolveInvoice = (
    id: string,
    status: InvoiceStatus,
    poNumber: string,
    note: string,
    reviewer: string,
  ) => {
    const existing = invoices.find((inv) => inv.id === id);
    if (existing) {
      const action: AuditActionType =
        status === 'Duplicate'
          ? 'Duplicate Flagged'
          : status === 'Matched' && existing.status !== 'Matched'
            ? 'Approved & Matched'
            : existing.status !== status
              ? 'Status Changed'
              : 'Note Updated';

      appendAuditEntries([
        {
          id: `aud-${Date.now()}`,
          timestamp: formatAuditTimestamp(),
          invoiceId: existing.id,
          invoiceNumber: existing.invoiceNumber,
          vendor: existing.vendor,
          action,
          previousStatus: existing.status !== status ? existing.status : undefined,
          newStatus: status,
          poNumber: poNumber || existing.poNumber || undefined,
          note: note.trim() || `Updated status to ${status}.`,
          actorName: reviewer,
          actorRole: sessionUser.role,
        },
      ]);
    }

    setInvoices((prev) =>
      prev.map((inv) =>
        inv.id === id
          ? {
              ...inv,
              status,
              poNumber,
              reviewerNote: note,
              resolvedBy: reviewer,
              exceptionCategory: status === 'Matched' ? undefined : status === 'Duplicate' ? 'Duplicate Invoice Number' : inv.exceptionCategory,
            }
          : inv,
      ),
    );
    setSelectedInvoice(null);
    showToast(`Invoice updated to "${status}".`);
  };

  const handleAddInvoice = (invoice: Invoice) => {
    setInvoices((prev) => [invoice, ...prev]);
    appendAuditEntries([
      {
        id: `aud-${Date.now()}`,
        timestamp: formatAuditTimestamp(),
        invoiceId: invoice.id,
        invoiceNumber: invoice.invoiceNumber,
        vendor: invoice.vendor,
        action: invoice.status === 'Duplicate' ? 'Duplicate Flagged' : 'Invoice Extracted',
        newStatus: invoice.status,
        poNumber: invoice.poNumber || undefined,
        note:
          invoice.reviewerNote ||
          `Extracted via AI pipeline (${invoice.ocrConfidence}% confidence) and matched automatically.`,
        actorName: 'BackOffice Extraction Engine',
        actorRole: 'AI Pipeline',
      },
    ]);
    showToast(`${invoice.invoiceNumber} added (${invoice.status}).`);
  };

  const handleInviteMember = (email: string, role: UserRole) => {
    const rawName = email.split('@')[0].replace(/[._-]/g, ' ');
    const formattedName = rawName
      .split(' ')
      .filter(Boolean)
      .map((w) => w[0].toUpperCase() + w.slice(1))
      .join(' ');
    const parts = formattedName.split(' ');
    const initials =
      parts.length >= 2 ? `${parts[0][0]}${parts[1][0]}`.toUpperCase() : formattedName.slice(0, 2).toUpperCase();

    const invited: TeamMember = {
      id: `usr-${Date.now()}`,
      name: formattedName || email,
      email,
      initials: initials || 'US',
      role,
      status: 'Invited',
      lastActive: 'Pending',
    };
    setMembers((prev) => [invited, ...prev]);
    showToast(`Invitation sent to ${email} (${role}).`);
  };

  const handleUpdateMember = (id: string, updates: Partial<Pick<TeamMember, 'role' | 'status'>>) => {
    setMembers((prev) => prev.map((m) => (m.id === id ? { ...m, ...updates } : m)));
    showToast('Member permissions updated.');
  };

  const handleResendInvite = (member: TeamMember) => {
    showToast(`Invitation re-sent to ${member.email}.`);
  };

  const handleResetDemoData = () => {
    setInvoices(INITIAL_INVOICES);
    setPurchaseOrders(INITIAL_PURCHASE_ORDERS);
    setPayments(INITIAL_PAYMENTS);
    setMembers(INITIAL_TEAM_MEMBERS);
    setAuditLogs(INITIAL_AUDIT_LOGS);
    setSettings(INITIAL_SETTINGS);
    setSessionUser(DEFAULT_SESSION_USER);
    showToast('Workspace reset to default Nov 2026 baseline.');
  };

  return (
    <>
      {route === 'landing' && (
        <LandingPage
          onNavigate={setRoute}
          onQuickEnterDashboard={() => {
            setActiveTab('overview');
            setRoute('dashboard');
          }}
        />
      )}

      {route === 'login' && (
        <LoginPage
          onNavigate={setRoute}
          onSignIn={handleSignIn}
          onCreateAccount={handleCreateAccount}
          onGoogleSignIn={() => handleGoogleLogin(true)}
          isGoogleSigningIn={isGoogleSigningIn}
        />
      )}

      {route === 'dashboard' && (
        <DashboardLayout
          activeTab={activeTab}
          onSelectTab={(tab) => {
            setExceptionFilter('all');
            setActiveTab(tab);
          }}
          onNavigate={setRoute}
          onLogout={handleLogout}
          sessionUser={sessionUser}
          exceptionsCount={activeExceptionsCount}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
        >
          {activeTab === 'overview' && (
            <OverviewView
              invoices={invoices}
              searchQuery={searchQuery}
              onInspectInvoice={setSelectedInvoice}
              onNavigateTab={(tab, filterExc) => {
                if (filterExc) setExceptionFilter(filterExc);
                setActiveTab(tab);
              }}
            />
          )}

          {activeTab === 'invoice-processing' && (
            <InvoiceProcessingView
              invoices={invoices}
              searchQuery={searchQuery}
              onInspectInvoice={setSelectedInvoice}
              onGoToUpload={() => setActiveTab('upload-documents')}
            />
          )}

          {activeTab === 'upload-documents' && (
            <UploadDocumentsView
              existingInvoices={invoices}
              purchaseOrders={purchaseOrders}
              settings={settings}
              onAddInvoice={handleAddInvoice}
            />
          )}

          {activeTab === 'reconciliation' && (
            <ReconciliationView
              invoices={invoices}
              purchaseOrders={purchaseOrders}
              payments={payments}
              onInspectInvoice={setSelectedInvoice}
            />
          )}

          {activeTab === 'purchase-orders' && (
            <PurchaseOrdersView
              purchaseOrders={purchaseOrders}
              searchQuery={searchQuery}
              onCreatePo={(po) => {
                setPurchaseOrders((prev) => [po, ...prev]);
                showToast(`${po.poNumber} issued for ${po.vendor}.`);
              }}
            />
          )}

          {activeTab === 'payments' && <PaymentsView payments={payments} searchQuery={searchQuery} />}

          {activeTab === 'exceptions' && (
            <ExceptionsView
              invoices={invoices}
              initialCategoryFilter={exceptionFilter}
              onInspectInvoice={setSelectedInvoice}
            />
          )}

          {activeTab === 'reports' && (
            <ReportsView
              invoices={invoices}
              onOpenGoogleSheets={() => setActiveTab('google-sheets')}
            />
          )}

          {activeTab === 'google-sheets' && (
            <GoogleSheetsView
              accessToken={googleAccessToken}
              googleEmail={googleEmail}
              isSigningIn={isGoogleSigningIn}
              onGoogleSignIn={() => handleGoogleLogin(false)}
              onGoogleDisconnect={handleGoogleDisconnect}
              invoices={invoices}
              purchaseOrders={purchaseOrders}
              onImportInvoices={(imported) => {
                setInvoices((prev) => [...imported, ...prev]);
                appendAuditEntries(
                  imported.map((inv, idx) => ({
                    id: `aud-gs-${Date.now()}-${idx}`,
                    timestamp: formatAuditTimestamp(),
                    invoiceId: inv.id,
                    invoiceNumber: inv.invoiceNumber,
                    vendor: inv.vendor,
                    action: 'Sheet Imported',
                    newStatus: inv.status,
                    poNumber: inv.poNumber || undefined,
                    note: inv.reviewerNote || 'Imported from connected Google Spreadsheet.',
                    actorName: sessionUser.name,
                    actorRole: sessionUser.role,
                  })),
                );
              }}
              onImportPurchaseOrders={(imported) => setPurchaseOrders((prev) => [...imported, ...prev])}
              onNotify={showToast}
            />
          )}

          {activeTab === 'audit-log' && (
            <AuditLogView
              logs={auditLogs}
              invoices={invoices}
              searchQuery={searchQuery}
              onInspectInvoice={setSelectedInvoice}
            />
          )}

          {activeTab === 'user-management' && (
            <UserManagementView
              members={members}
              searchQuery={searchQuery}
              onInviteMember={handleInviteMember}
              onUpdateMember={handleUpdateMember}
              onResendInvite={handleResendInvite}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              settings={settings}
              onSaveSettings={(updated) => {
                setSettings(updated);
                setSessionUser((prev) => ({ ...prev, organization: updated.organizationName }));
                showToast('Workspace preferences saved.');
              }}
              onResetDemoData={handleResetDemoData}
            />
          )}

          <InvoiceDrawer
            invoice={selectedInvoice}
            purchaseOrders={purchaseOrders}
            auditLogs={auditLogs}
            reviewerName={sessionUser.name}
            onClose={() => setSelectedInvoice(null)}
            onResolve={handleResolveInvoice}
          />
        </DashboardLayout>
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 right-4 z-50 bg-surface-container-high border border-outline-variant text-on-surface px-4 py-2.5 rounded-md shadow-2xl flex items-center gap-2.5 text-xs font-medium"
        >
          <CheckCircle2 className="w-4 h-4 text-secondary shrink-0" />
          <span>{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className="text-on-surface-variant hover:text-on-surface ml-1 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </>
  );
}
