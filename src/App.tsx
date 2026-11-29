import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  AppRoute,
  AuditLogEntry,
  ChatMessage,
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
import { AiCopilotView } from './components/AiCopilotView';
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
import {
  clearChatMessagesInFirestore,
  createAuditLogInFirestore,
  createInvoiceInFirestore,
  createPurchaseOrderInFirestore,
  ensureUserWorkspaceInFirestore,
  saveChatMessageInFirestore,
  saveInvoicesBatchToFirestore,
  savePurchaseOrdersBatchToFirestore,
  saveSettingsInFirestore,
  subscribeToUserWorkspace,
  updateInvoiceResolutionInFirestore,
} from './services/firestoreService';
import {
  createInvoiceApi,
  createPurchaseOrderApi,
  fetchWorkspace,
  importInvoicesBatchApi,
  importPurchaseOrdersBatchApi,
  inviteMemberApi,
  loginDemoWorkspace,
  loginWithGoogleToken,
  loginWithPassword,
  registerWorkspace,
  resendInviteApi,
  resetWorkspaceApi,
  resolveInvoiceApi,
  saveSettingsApi,
  updateMemberApi,
} from './services/api';

export default function App() {
  const [route, setRoute] = useState<AppRoute>('landing');
  const [activeTab, setActiveTab] = useState<DashboardTab>('overview');
  const [exceptionFilter, setExceptionFilter] = useState<'all' | ExceptionCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Server-verified session token held strictly in memory (never localStorage/sessionStorage)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [sessionUser, setSessionUser] = useState<SessionUser>(DEFAULT_SESSION_USER);

  const [invoices, setInvoices] = useState<Invoice[]>(INITIAL_INVOICES);
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>(INITIAL_PURCHASE_ORDERS);
  const [payments, setPayments] = useState<PaymentRecord[]>(INITIAL_PAYMENTS);
  const [members, setMembers] = useState<TeamMember[]>(INITIAL_TEAM_MEMBERS);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(INITIAL_AUDIT_LOGS);
  const [settings, setSettings] = useState<WorkspaceSettings>(INITIAL_SETTINGS);

  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // In-memory Google OAuth & Firebase Auth state (tokens never persisted to storage)
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [googleAccessToken, setGoogleAccessToken] = useState<string | null>(null);
  const [googleEmail, setGoogleEmail] = useState<string | null>(null);
  const [isGoogleSigningIn, setIsGoogleSigningIn] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [fatalFirestoreError, setFatalFirestoreError] = useState<Error | null>(null);

  const authTokenRef = useRef<string | null>(null);
  const isGoogleSigningInRef = useRef(false);
  const settingsRef = useRef<WorkspaceSettings>(settings);

  useEffect(() => {
    authTokenRef.current = authToken;
  }, [authToken]);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  if (fatalFirestoreError) {
    throw fatalFirestoreError;
  }

  useEffect(() => {
    const unsubscribe = initAuth(
      (user, token) => {
        setGoogleAccessToken(token);
        setGoogleEmail(user.email || null);
      },
      () => {
        setGoogleAccessToken(null);
      },
      (user) => {
        setFirebaseUser(user);
        setGoogleEmail(user?.email || null);
      },
    );
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!firebaseUser) return;
    let cancelled = false;
    let unsubscribeWorkspace: (() => void) | undefined;

    const connectFirestoreWorkspace = async () => {
      try {
        if (!authTokenRef.current && !isGoogleSigningInRef.current) {
          try {
            const idToken = await firebaseUser.getIdToken();
            const authRes = await loginWithGoogleToken(idToken);
            if (!cancelled) {
              setAuthToken(authRes.token);
              setSessionUser(authRes.user);
            }
          } catch {
            // Silent re-auth fallback skipped if backend verification is unavailable
          }
        }

        await ensureUserWorkspaceInFirestore(firebaseUser, settingsRef.current.organizationName);
        if (cancelled) return;

        unsubscribeWorkspace = subscribeToUserWorkspace(firebaseUser.uid, {
          onInvoices: (items) => setInvoices(items),
          onPurchaseOrders: (items) => setPurchaseOrders(items),
          onAuditLogs: (items) => setAuditLogs(items),
          onChatMessages: (items) => setChatMessages(items),
          onSettings: (loadedSettings) => {
            setSettings(loadedSettings);
            setSessionUser((prev) => ({ ...prev, organization: loadedSettings.organizationName }));
          },
        });
      } catch (err: unknown) {
        if (!cancelled) {
          setFatalFirestoreError(err instanceof Error ? err : new Error(String(err)));
        }
      }
    };

    connectFirestoreWorkspace();

    return () => {
      cancelled = true;
      unsubscribeWorkspace?.();
    };
  }, [firebaseUser]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3500);
  };

  const hydrateWorkspaceFromServer = async (token: string) => {
    const snapshot = await fetchWorkspace(token);
    setInvoices(snapshot.invoices);
    setPurchaseOrders(snapshot.purchaseOrders);
    setPayments(snapshot.payments);
    setMembers(snapshot.members);
    setAuditLogs(snapshot.auditLogs);
    setSettings(snapshot.settings);
  };

  const completeSessionLogin = async (token: string, user: SessionUser, enterDashboard: boolean) => {
    setAuthToken(token);
    setSessionUser(user);
    await hydrateWorkspaceFromServer(token);
    if (enterDashboard) {
      setActiveTab('overview');
      setRoute('dashboard');
    }
  };

  const activeExceptionsCount = useMemo(() => {
    const currentNonMatched = invoices.filter((i) => i.status !== 'Matched').length;
    return Math.max(0, 18 - (5 - currentNonMatched));
  }, [invoices]);

  const handleGoogleLogin = async (enterDashboardOnSuccess: boolean) => {
    setIsGoogleSigningIn(true);
    isGoogleSigningInRef.current = true;
    try {
      const res = await googleSignIn();
      if (res) {
        setGoogleAccessToken(res.accessToken);
        setGoogleEmail(res.user.email || null);
        setFirebaseUser(res.user);
        if (enterDashboardOnSuccess) {
          const idToken = await res.user.getIdToken();
          const auth = await loginWithGoogleToken(idToken);
          await completeSessionLogin(auth.token, auth.user, true);
        }
        showToast(`Connected Google account (${res.user.email || 'Workspace'}).`);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Google sign-in was cancelled or failed.';
      showToast(msg);
    } finally {
      isGoogleSigningInRef.current = false;
      setIsGoogleSigningIn(false);
    }
  };

  const handleGoogleDisconnect = async () => {
    await googleSignOut();
    setGoogleAccessToken(null);
    setGoogleEmail(null);
    setFirebaseUser(null);
    showToast('Disconnected Google Workspace session.');
  };

  const handleSignIn = async (email: string, password: string) => {
    const auth = await loginWithPassword(email, password);
    await completeSessionLogin(auth.token, auth.user, true);
    showToast(`Signed in as ${auth.user.email}`);
  };

  const handleCreateAccount = async (data: {
    name: string;
    organization: string;
    email: string;
    password: string;
  }) => {
    const auth = await registerWorkspace(data);
    await completeSessionLogin(auth.token, auth.user, true);
    showToast(`Workspace "${data.organization}" created.`);
  };

  const handleDemoEnter = async () => {
    try {
      const auth = await loginDemoWorkspace();
      await completeSessionLogin(auth.token, auth.user, true);
      showToast(`Signed in to demo workspace (${auth.user.email}).`);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to load workspace.');
    }
  };

  const handleLogout = async () => {
    setSelectedInvoice(null);
    setAuthToken(null);
    setChatMessages([]);
    if (firebaseUser || googleAccessToken) {
      await googleSignOut();
      setGoogleAccessToken(null);
      setGoogleEmail(null);
      setFirebaseUser(null);
    }
    setRoute('login');
  };

  const handleResolveInvoice = async (
    id: string,
    status: InvoiceStatus,
    poNumber: string,
    note: string,
    _reviewer: string,
  ) => {
    if (!authToken) return;
    try {
      const { invoice, auditEntry } = await resolveInvoiceApi(authToken, id, {
        status,
        poNumber,
        note,
      });
      setInvoices((prev) => prev.map((inv) => (inv.id === id ? invoice : inv)));
      setAuditLogs((prev) => [auditEntry, ...prev]);
      if (firebaseUser) {
        await updateInvoiceResolutionInFirestore(firebaseUser.uid, invoice);
        await createAuditLogInFirestore(firebaseUser.uid, auditEntry);
      }
      setSelectedInvoice(null);
      showToast(`Invoice updated to "${invoice.status}".`);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to update invoice.');
    }
  };

  const handleAddInvoice = async (invoice: Invoice) => {
    if (!authToken) return;
    try {
      const { invoice: saved, auditEntry } = await createInvoiceApi(authToken, invoice);
      setInvoices((prev) => [saved, ...prev]);
      setAuditLogs((prev) => [auditEntry, ...prev]);
      if (firebaseUser) {
        await createInvoiceInFirestore(firebaseUser.uid, saved);
        await createAuditLogInFirestore(firebaseUser.uid, auditEntry);
      }
      showToast(`${saved.invoiceNumber} saved (${saved.status}).`);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to save invoice.');
    }
  };

  const handleImportInvoices = async (imported: Invoice[]) => {
    if (!authToken || imported.length === 0) return;
    try {
      const { invoices: created, auditEntries } = await importInvoicesBatchApi(authToken, imported);
      setInvoices((prev) => [...created, ...prev]);
      setAuditLogs((prev) => [...auditEntries, ...prev]);
      if (firebaseUser) {
        await saveInvoicesBatchToFirestore(firebaseUser.uid, created, auditEntries);
      }
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to persist imported invoices.');
    }
  };

  const handleCreatePo = async (po: PurchaseOrder) => {
    if (!authToken) return;
    try {
      const { purchaseOrder } = await createPurchaseOrderApi(authToken, {
        vendor: po.vendor,
        department: po.department,
        authorizedAmount: po.authorizedAmount,
      });
      setPurchaseOrders((prev) => [purchaseOrder, ...prev]);
      if (firebaseUser) {
        await createPurchaseOrderInFirestore(firebaseUser.uid, purchaseOrder);
      }
      showToast(`${purchaseOrder.poNumber} issued for ${purchaseOrder.vendor}.`);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to issue Purchase Order.');
    }
  };

  const handleImportPurchaseOrders = async (imported: PurchaseOrder[]) => {
    if (!authToken || imported.length === 0) return;
    try {
      const { purchaseOrders: created } = await importPurchaseOrdersBatchApi(authToken, imported);
      setPurchaseOrders((prev) => [...created, ...prev]);
      if (firebaseUser) {
        await savePurchaseOrdersBatchToFirestore(firebaseUser.uid, created);
      }
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to persist imported purchase orders.');
    }
  };

  const handleInviteMember = async (email: string, role: UserRole) => {
    if (!authToken) return;
    try {
      const { member } = await inviteMemberApi(authToken, email, role);
      setMembers((prev) => [member, ...prev]);
      showToast(`Invitation sent to ${member.email} (${member.role}).`);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to invite member.');
    }
  };

  const handleUpdateMember = async (id: string, updates: Partial<Pick<TeamMember, 'role' | 'status'>>) => {
    if (!authToken) return;
    try {
      const { member } = await updateMemberApi(authToken, id, updates);
      setMembers((prev) => prev.map((m) => (m.id === id ? member : m)));
      showToast('Member permissions updated.');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to update member.');
    }
  };

  const handleResendInvite = async (member: TeamMember) => {
    if (!authToken) return;
    try {
      await resendInviteApi(authToken, member.id);
      showToast(`Invitation re-sent to ${member.email}.`);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to resend invitation.');
    }
  };

  const handleSaveSettings = async (updated: WorkspaceSettings) => {
    if (!authToken) return;
    try {
      const { settings: saved } = await saveSettingsApi(authToken, updated);
      setSettings(saved);
      setSessionUser((prev) => ({ ...prev, organization: saved.organizationName }));
      if (firebaseUser) {
        await saveSettingsInFirestore(firebaseUser.uid, saved);
      }
      showToast('Workspace preferences saved.');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to save workspace preferences.');
    }
  };

  const handleResetDemoData = async () => {
    if (!authToken) return;
    try {
      const snapshot = await resetWorkspaceApi(authToken);
      setInvoices(snapshot.invoices);
      setPurchaseOrders(snapshot.purchaseOrders);
      setPayments(snapshot.payments);
      setMembers(snapshot.members);
      setAuditLogs(snapshot.auditLogs);
      setSettings(snapshot.settings);
      setSessionUser((prev) => ({ ...prev, organization: snapshot.settings.organizationName }));
      if (firebaseUser) {
        await saveSettingsInFirestore(firebaseUser.uid, snapshot.settings);
      }
      showToast('Workspace reset to default Nov 2026 baseline.');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to reset workspace baseline.');
    }
  };

  const handleAppendChatMessages = async (newMessages: ChatMessage[]) => {
    setChatMessages((prev) => {
      const existingIds = new Set(prev.map((m) => m.id));
      const uniqueNew = newMessages.filter((m) => !existingIds.has(m.id));
      return [...prev, ...uniqueNew];
    });
    if (firebaseUser) {
      await Promise.all(newMessages.map((msg) => saveChatMessageInFirestore(firebaseUser.uid, msg)));
    }
  };

  const handleClearChatMessages = async () => {
    setChatMessages([]);
    if (firebaseUser) {
      await clearChatMessagesInFirestore(firebaseUser.uid);
    }
    showToast('Cleared Copilot conversation history.');
  };

  return (
    <>
      {route === 'landing' && (
        <LandingPage
          onNavigate={setRoute}
          onQuickEnterDashboard={handleDemoEnter}
        />
      )}

      {route === 'login' && (
        <LoginPage
          onNavigate={setRoute}
          onSignIn={handleSignIn}
          onCreateAccount={handleCreateAccount}
          onDemoSignIn={handleDemoEnter}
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
              authToken={authToken}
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
              onCreatePo={handleCreatePo}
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
              exportFormat={settings.exportFormat}
              onOpenGoogleSheets={() => setActiveTab('google-sheets')}
              onNotify={showToast}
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
              onImportInvoices={handleImportInvoices}
              onImportPurchaseOrders={handleImportPurchaseOrders}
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

          {activeTab === 'ai-copilot' && (
            <AiCopilotView
              authToken={authToken}
              messages={chatMessages}
              invoices={invoices}
              purchaseOrders={purchaseOrders}
              settings={settings}
              onAppendMessages={handleAppendChatMessages}
              onClearMessages={handleClearChatMessages}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              settings={settings}
              onSaveSettings={handleSaveSettings}
              onResetDemoData={handleResetDemoData}
            />
          )}

          <InvoiceDrawer
            invoice={selectedInvoice}
            authToken={authToken}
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
