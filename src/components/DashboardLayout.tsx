import React, { useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Bot,
  CreditCard,
  FileCheck2,
  FileSpreadsheet,
  FileUp,
  History,
  Layers,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  ScanLine,
  Search,
  Settings,
  ShoppingBag,
  Users,
  X,
} from 'lucide-react';
import { AppRoute, DashboardTab, SessionUser } from '../types';

interface DashboardLayoutProps {
  activeTab: DashboardTab;
  onSelectTab: (tab: DashboardTab) => void;
  onNavigate: (route: AppRoute) => void;
  onLogout: () => void;
  sessionUser: SessionUser;
  exceptionsCount: number;
  pendingNotificationsCount?: number;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  children: React.ReactNode;
}

const TAB_TITLES: Record<DashboardTab, string> = {
  overview: 'Overview',
  'invoice-processing': 'Invoice Processing',
  'upload-documents': 'Upload Documents',
  reconciliation: 'Reconciliation',
  'purchase-orders': 'Purchase Orders',
  payments: 'Payments',
  exceptions: 'Exceptions',
  notifications: 'Notifications',
  reports: 'Reports',
  'google-sheets': 'Google Sheets',
  'audit-log': 'Audit Log',
  'ai-copilot': 'AI Copilot',
  'user-management': 'User Management',
  settings: 'Settings',
};

export const DashboardLayout: React.FC<DashboardLayoutProps> = ({
  activeTab,
  onSelectTab,
  onNavigate,
  onLogout,
  sessionUser,
  exceptionsCount,
  pendingNotificationsCount = 0,
  searchQuery,
  onSearchChange,
  children,
}) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const primaryNav: Array<{ id: DashboardTab; label: string; icon: React.ReactNode; badge?: number }> = [
    { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="w-[18px] h-[18px]" /> },
    { id: 'invoice-processing', label: 'Invoice Processing', icon: <ScanLine className="w-[18px] h-[18px]" /> },
    { id: 'upload-documents', label: 'Upload Documents', icon: <FileUp className="w-[18px] h-[18px]" /> },
    { id: 'reconciliation', label: 'Reconciliation', icon: <FileCheck2 className="w-[18px] h-[18px]" /> },
    { id: 'purchase-orders', label: 'Purchase Orders', icon: <ShoppingBag className="w-[18px] h-[18px]" /> },
    { id: 'payments', label: 'Payments', icon: <CreditCard className="w-[18px] h-[18px]" /> },
    { id: 'exceptions', label: 'Exceptions', icon: <AlertTriangle className="w-[18px] h-[18px]" />, badge: exceptionsCount },
    {
      id: 'notifications',
      label: 'Notifications',
      icon: <Mail className="w-[18px] h-[18px]" />,
      badge: pendingNotificationsCount > 0 ? pendingNotificationsCount : undefined,
    },
    { id: 'reports', label: 'Reports', icon: <BarChart3 className="w-[18px] h-[18px]" /> },
    { id: 'google-sheets', label: 'Google Sheets', icon: <FileSpreadsheet className="w-[18px] h-[18px]" /> },
    { id: 'audit-log', label: 'Audit Log', icon: <History className="w-[18px] h-[18px]" /> },
    { id: 'ai-copilot', label: 'AI Copilot', icon: <Bot className="w-[18px] h-[18px]" /> },
  ];

  const secondaryNav: Array<{ id: DashboardTab; label: string; icon: React.ReactNode }> = [
    { id: 'user-management', label: 'User Management', icon: <Users className="w-[18px] h-[18px]" /> },
    { id: 'settings', label: 'Settings', icon: <Settings className="w-[18px] h-[18px]" /> },
  ];

  const handleNavClick = (tab: DashboardTab) => {
    onSelectTab(tab);
    setSidebarOpen(false);
  };

  const sidebarContent = (
    <div className="flex flex-col justify-between h-full">
      <div className="flex flex-col">
        {/* Brand Header */}
        <div className="h-16 px-4 border-b border-outline-variant flex items-center justify-between">
          <button
            type="button"
            onClick={() => onNavigate('landing')}
            className="flex items-center gap-2.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded"
          >
            <div className="w-8 h-8 rounded bg-primary flex items-center justify-center text-on-primary">
              <Layers className="w-4 h-4" aria-hidden="true" />
            </div>
            <span className="text-[16px] font-semibold tracking-tight text-on-surface">BackOffice AI</span>
          </button>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
            className="lg:hidden w-8 h-8 rounded flex items-center justify-center text-on-surface-variant hover:text-on-surface"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation */}
        <nav aria-label="Dashboard Navigation" className="p-2 flex flex-col gap-1">
          {primaryNav.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2 rounded text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-primary-container text-on-primary-container'
                    : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  {item.icon}
                  <span>{item.label}</span>
                </span>
                {typeof item.badge === 'number' && (
                  <span className="inline-flex items-center justify-center min-w-6 h-5 px-1.5 rounded bg-warning-container text-on-warning-container font-mono text-xs font-semibold tabular-nums">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}

          <div className="my-2 border-t border-outline-variant" />

          {secondaryNav.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-primary-container text-on-primary-container'
                    : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* User Profile & Logout */}
      <div className="p-2 border-t border-outline-variant flex flex-col gap-1">
        <div className="px-3 py-2 flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center text-xs font-semibold shrink-0">
            {sessionUser.initials}
          </div>
          <div className="flex flex-col min-w-0">
            <span className="text-xs font-medium text-on-surface truncate">{sessionUser.name}</span>
            <span className="text-xs text-on-surface-variant truncate">{sessionUser.role}</span>
          </div>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded text-sm font-medium text-on-surface-variant hover:text-error hover:bg-surface-container transition-colors cursor-pointer"
        >
          <LogOut className="w-[18px] h-[18px]" aria-hidden="true" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-surface text-on-surface">
      {/* Desktop Persistent Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 min-h-screen flex-col bg-surface-container-low border-r border-outline-variant sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-50 w-64 bg-surface-container-low border-r border-outline-variant h-full">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Sticky Top Bar */}
        <header className="sticky top-0 z-20 h-16 bg-surface/95 backdrop-blur-sm border-b border-outline-variant px-4 md:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Toggle navigation sidebar"
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded bg-surface-container border border-outline-variant text-on-surface-variant hover:text-on-surface cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-xl md:text-2xl font-semibold tracking-tight text-on-surface truncate">
              {TAB_TITLES[activeTab]}
            </h1>
            <span className="hidden sm:inline-block text-xs font-medium text-on-primary-container whitespace-nowrap">
              · {sessionUser.organization}
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="hidden md:flex items-center bg-surface-container border border-outline-variant rounded px-3 py-1.5 gap-2 w-64 focus-within:border-primary">
              <Search className="w-4 h-4 text-on-surface-variant shrink-0" aria-hidden="true" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search invoices, vendors, POs..."
                aria-label="Search invoices, vendors, or purchase orders"
                className="w-full bg-transparent border-0 p-0 text-[13px] text-on-surface placeholder:text-on-surface-variant focus:ring-0 focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => onSelectTab('upload-documents')}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-primary text-on-primary hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors text-sm font-medium whitespace-nowrap cursor-pointer"
            >
              <FileUp className="w-4 h-4" aria-hidden="true" />
              <span>Upload</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 md:p-6 flex flex-col gap-6">{children}</main>
      </div>
    </div>
  );
};
