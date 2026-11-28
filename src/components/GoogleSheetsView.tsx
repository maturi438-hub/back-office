import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Upload,
  X,
} from 'lucide-react';
import { Invoice, PurchaseOrder } from '../types';
import {
  createSpreadsheet,
  DriveSpreadsheetFile,
  getSpreadsheetMetadata,
  listSpreadsheets,
  readSheetValues,
  SheetTabMeta,
  writeSheetValues,
} from '../services/googleAuth';
import { GoogleSignInButton } from './GoogleSignInButton';

interface GoogleSheetsViewProps {
  accessToken: string | null;
  googleEmail: string | null;
  isSigningIn: boolean;
  onGoogleSignIn: () => Promise<void>;
  onGoogleDisconnect: () => Promise<void>;
  invoices: Invoice[];
  purchaseOrders: PurchaseOrder[];
  onImportInvoices: (imported: Invoice[]) => void;
  onImportPurchaseOrders: (imported: PurchaseOrder[]) => void;
  onNotify: (msg: string) => void;
}

interface PendingWriteConfirmation {
  mode: 'overwrite' | 'append';
  datasetLabel: string;
  spreadsheetId: string;
  spreadsheetTitle: string;
  sheetTitle: string;
  rows: Array<Array<string | number>>;
}

export const GoogleSheetsView: React.FC<GoogleSheetsViewProps> = ({
  accessToken,
  googleEmail,
  isSigningIn,
  onGoogleSignIn,
  onGoogleDisconnect,
  invoices,
  purchaseOrders,
  onImportInvoices,
  onImportPurchaseOrders,
  onNotify,
}) => {
  const [files, setFiles] = useState<DriveSpreadsheetFile[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [selectedFile, setSelectedFile] = useState<DriveSpreadsheetFile | null>(null);
  const [spreadsheetTitle, setSpreadsheetTitle] = useState('');
  const [tabs, setTabs] = useState<SheetTabMeta[]>([]);
  const [selectedTab, setSelectedTab] = useState('');
  const [sheetRows, setSheetRows] = useState<string[][]>([]);
  const [loadingSheet, setLoadingSheet] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [newSheetName, setNewSheetName] = useState('BackOffice AI — Reconciliation Ledger');
  const [creatingSheet, setCreatingSheet] = useState(false);

  const [pendingWrite, setPendingWrite] = useState<PendingWriteConfirmation | null>(null);
  const [writingSheet, setWritingSheet] = useState(false);

  const loadFiles = useCallback(async () => {
    if (!accessToken) return;
    setLoadingFiles(true);
    setErrorMsg(null);
    try {
      const list = await listSpreadsheets(accessToken, searchTerm);
      setFiles(list);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to load Google Drive spreadsheets.';
      if (msg === 'AUTH_EXPIRED') {
        setErrorMsg('Your Google Workspace session expired. Please sign in again.');
      } else {
        setErrorMsg(msg);
      }
    } finally {
      setLoadingFiles(false);
    }
  }, [accessToken, searchTerm]);

  useEffect(() => {
    if (accessToken) {
      loadFiles();
    } else {
      setFiles([]);
      setSelectedFile(null);
      setTabs([]);
      setSheetRows([]);
    }
  }, [accessToken, loadFiles]);

  const loadSpreadsheetTabs = async (file: DriveSpreadsheetFile) => {
    if (!accessToken) return;
    setSelectedFile(file);
    setLoadingSheet(true);
    setErrorMsg(null);
    setSheetRows([]);
    try {
      const meta = await getSpreadsheetMetadata(accessToken, file.id);
      setSpreadsheetTitle(meta.title);
      setTabs(meta.sheets);
      const firstTab = meta.sheets[0]?.title || '';
      setSelectedTab(firstTab);
      if (firstTab) {
        const rows = await readSheetValues(accessToken, file.id, firstTab);
        setSheetRows(rows);
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load spreadsheet metadata.');
    } finally {
      setLoadingSheet(false);
    }
  };

  const handleTabChange = async (tabTitle: string) => {
    if (!accessToken || !selectedFile) return;
    setSelectedTab(tabTitle);
    setLoadingSheet(true);
    setErrorMsg(null);
    try {
      const rows = await readSheetValues(accessToken, selectedFile.id, tabTitle);
      setSheetRows(rows);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to read tab values.');
    } finally {
      setLoadingSheet(false);
    }
  };

  const handleCreateLedgerSheet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken || !newSheetName.trim()) return;
    setCreatingSheet(true);
    setErrorMsg(null);
    try {
      const created = await createSpreadsheet(accessToken, newSheetName.trim(), [
        'Invoices Ledger',
        'Exceptions Queue',
        'Purchase Orders',
      ]);
      const createdFile: DriveSpreadsheetFile = {
        id: created.spreadsheetId,
        name: created.title,
        webViewLink: created.spreadsheetUrl,
        modifiedTime: new Date().toISOString(),
      };
      setCreateOpen(false);
      await loadFiles();
      await loadSpreadsheetTabs(createdFile);
      onNotify(`Created Google Sheet "${created.title}".`);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to create Google Spreadsheet.');
    } finally {
      setCreatingSheet(false);
    }
  };

  const buildInvoiceRows = (items: Invoice[], includeHeader: boolean): Array<Array<string | number>> => {
    const header = [
      'Invoice Number',
      'Vendor',
      'Invoice Date',
      'Due Date',
      'PO Number',
      'Subtotal',
      'GST',
      'Total Amount',
      'Status',
      'OCR Confidence',
    ];
    const body = items.map((inv) => [
      inv.invoiceNumber,
      inv.vendor,
      inv.invoiceDate,
      inv.dueDate,
      inv.poNumber || '',
      Number(inv.subtotal.toFixed(2)),
      Number(inv.gst.toFixed(2)),
      Number(inv.amount.toFixed(2)),
      inv.status,
      `${inv.ocrConfidence}%`,
    ]);
    return includeHeader ? [header, ...body] : body;
  };

  const buildPoRows = (items: PurchaseOrder[], includeHeader: boolean): Array<Array<string | number>> => {
    const header = ['PO Number', 'Vendor', 'Department', 'Issued Date', 'Authorized Amount', 'Billed Amount', 'Status'];
    const body = items.map((po) => [
      po.poNumber,
      po.vendor,
      po.department,
      po.issuedDate,
      Number(po.authorizedAmount.toFixed(2)),
      Number(po.billedAmount.toFixed(2)),
      po.status,
    ]);
    return includeHeader ? [header, ...body] : body;
  };

  const requestWriteConfirmation = (
    mode: 'overwrite' | 'append',
    kind: 'invoices' | 'exceptions' | 'purchase-orders',
  ) => {
    if (!selectedFile || !selectedTab) return;
    const includeHeader = mode === 'overwrite' || sheetRows.length === 0;
    let rows: Array<Array<string | number>> = [];
    let datasetLabel = '';

    if (kind === 'invoices') {
      rows = buildInvoiceRows(invoices, includeHeader);
      datasetLabel = `${invoices.length} invoice records`;
    } else if (kind === 'exceptions') {
      const exc = invoices.filter((i) => i.status !== 'Matched');
      rows = buildInvoiceRows(exc, includeHeader);
      datasetLabel = `${exc.length} exception records`;
    } else {
      rows = buildPoRows(purchaseOrders, includeHeader);
      datasetLabel = `${purchaseOrders.length} purchase orders`;
    }

    setPendingWrite({
      mode,
      datasetLabel,
      spreadsheetId: selectedFile.id,
      spreadsheetTitle: spreadsheetTitle || selectedFile.name,
      sheetTitle: selectedTab,
      rows,
    });
  };

  const executeConfirmedWrite = async () => {
    if (!accessToken || !pendingWrite) return;
    setWritingSheet(true);
    setErrorMsg(null);
    try {
      const result = await writeSheetValues(
        accessToken,
        pendingWrite.spreadsheetId,
        pendingWrite.sheetTitle,
        pendingWrite.rows,
        pendingWrite.mode,
      );
      onNotify(
        `Synced ${result.updatedRows} rows to "${pendingWrite.spreadsheetTitle}" (${pendingWrite.sheetTitle}).`,
      );
      setPendingWrite(null);
      const updated = await readSheetValues(
        accessToken,
        pendingWrite.spreadsheetId,
        pendingWrite.sheetTitle,
      );
      setSheetRows(updated);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to write to Google Sheets.');
      setPendingWrite(null);
    } finally {
      setWritingSheet(false);
    }
  };

  const handleImportPurchaseOrders = () => {
    if (sheetRows.length < 2) {
      setErrorMsg('Selected tab needs a header row and at least one data row to import Purchase Orders.');
      return;
    }
    const headers = sheetRows[0].map((h) => h.toLowerCase());
    const poIdx = headers.findIndex((h) => h.includes('po'));
    const vendorIdx = headers.findIndex((h) => h.includes('vendor') || h.includes('supplier'));
    const deptIdx = headers.findIndex((h) => h.includes('dept') || h.includes('department'));
    const amtIdx = headers.findIndex((h) => h.includes('amount') || h.includes('authorized') || h.includes('total'));
    const dateIdx = headers.findIndex((h) => h.includes('date'));

    const imported: PurchaseOrder[] = [];
    for (let i = 1; i < sheetRows.length; i++) {
      const row = sheetRows[i];
      if (!row || row.every((c) => !String(c).trim())) continue;
      const rawAmt = String(row[amtIdx >= 0 ? amtIdx : 4] ?? '0').replace(/[^0-9.-]/g, '');
      const amount = parseFloat(rawAmt) || 0;
      const poNumber = String(row[poIdx >= 0 ? poIdx : 0] || `PO-GS-${Date.now()}-${i}`).trim();
      const vendor = String(row[vendorIdx >= 0 ? vendorIdx : 1] || 'Imported Vendor').trim();

      if (!poNumber || amount <= 0) continue;
      imported.push({
        id: `po-gs-${Date.now()}-${i}`,
        poNumber,
        vendor,
        department: String(row[deptIdx >= 0 ? deptIdx : 2] || 'Operations').trim(),
        issuedDate: String(row[dateIdx >= 0 ? dateIdx : 3] || 'Nov 28, 2026').trim(),
        authorizedAmount: amount,
        billedAmount: 0,
        status: 'Open',
      });
    }

    if (imported.length === 0) {
      setErrorMsg('No valid Purchase Order rows found. Expected columns for PO Number, Vendor, and Amount.');
      return;
    }
    onImportPurchaseOrders(imported);
    onNotify(`Imported ${imported.length} Purchase Order(s) from "${selectedTab}".`);
  };

  const handleImportInvoices = () => {
    if (sheetRows.length < 2) {
      setErrorMsg('Selected tab needs a header row and at least one data row to import Invoices.');
      return;
    }
    const headers = sheetRows[0].map((h) => h.toLowerCase());
    const invIdx = headers.findIndex((h) => h.includes('invoice') && (h.includes('num') || h.includes('#') || h.includes('id')));
    const vendorIdx = headers.findIndex((h) => h.includes('vendor') || h.includes('supplier'));
    const dateIdx = headers.findIndex((h) => h.includes('date') && !h.includes('due'));
    const poIdx = headers.findIndex((h) => h.includes('po'));
    const amtIdx = headers.findIndex((h) => h.includes('total') || h.includes('amount'));

    const imported: Invoice[] = [];
    for (let i = 1; i < sheetRows.length; i++) {
      const row = sheetRows[i];
      if (!row || row.every((c) => !String(c).trim())) continue;
      const rawAmt = String(row[amtIdx >= 0 ? amtIdx : 7] ?? row[3] ?? '0').replace(/[^0-9.-]/g, '');
      const amount = parseFloat(rawAmt) || 0;
      const invoiceNumber = String(row[invIdx >= 0 ? invIdx : 0] || `INV-GS-${i}`).trim();
      const vendor = String(row[vendorIdx >= 0 ? vendorIdx : 1] || 'Sheet Vendor').trim();
      const poNumber = String(row[poIdx >= 0 ? poIdx : 4] || '').trim();
      if (amount <= 0) continue;

      const matchedPo = purchaseOrders.find((p) => p.poNumber.toLowerCase() === poNumber.toLowerCase());
      const isDuplicate = invoices.some((existing) => existing.invoiceNumber.toLowerCase() === invoiceNumber.toLowerCase());
      const subtotal = Number((amount / 1.1).toFixed(2));
      const gst = Number((amount - subtotal).toFixed(2));

      let status: Invoice['status'] = 'Matched';
      let exceptionCategory: Invoice['exceptionCategory'];
      let reviewerNote: string | undefined;

      if (isDuplicate) {
        status = 'Duplicate';
        exceptionCategory = 'Duplicate Invoice Number';
        reviewerNote = `Imported from Google Sheets: duplicates existing ${invoiceNumber}.`;
      } else if (!poNumber || !matchedPo) {
        status = 'Missing PO';
        exceptionCategory = 'Missing Purchase Order';
        reviewerNote = 'Imported from Google Sheets without a matching Purchase Order.';
      } else if (Math.abs(amount - matchedPo.authorizedAmount) > matchedPo.authorizedAmount * 0.02) {
        status = 'Mismatch';
        exceptionCategory = 'Amount Mismatch';
        reviewerNote = `Amount differs from ${matchedPo.poNumber} authorized value.`;
      }

      imported.push({
        id: `inv-gs-${Date.now()}-${i}`,
        invoiceNumber,
        vendor,
        invoiceDate: String(row[dateIdx >= 0 ? dateIdx : 2] || 'Nov 28, 2026').trim(),
        dueDate: 'Dec 28, 2026',
        poNumber,
        subtotal,
        gst,
        amount,
        poAmount: matchedPo?.authorizedAmount,
        status,
        exceptionCategory,
        ocrConfidence: 100,
        reviewerNote,
        lineItems: [{ description: `Imported from ${selectedTab}`, quantity: 1, unitPrice: subtotal, total: subtotal }],
      });
    }

    if (imported.length === 0) {
      setErrorMsg('No valid Invoice rows detected. Expected columns for Invoice Number, Vendor, and Total/Amount.');
      return;
    }
    onImportInvoices(imported);
    onNotify(`Imported ${imported.length} Invoice(s) from "${selectedTab}".`);
  };

  if (!accessToken) {
    return (
      <div className="max-w-2xl mx-auto bg-surface-container border border-outline-variant rounded-md p-8 flex flex-col items-center text-center gap-5 my-6">
        <div className="w-12 h-12 rounded-md bg-primary-container text-on-primary-container flex items-center justify-center">
          <FileSpreadsheet className="w-6 h-6" aria-hidden="true" />
        </div>
        <div className="flex flex-col gap-2">
          <h2 className="text-xl font-semibold text-on-surface">Connect Google Sheets &amp; Drive</h2>
          <p className="text-sm text-on-surface-variant max-w-md">
            Sign in with your Google account to browse spreadsheets in Drive, import Purchase Orders or invoice batches, and sync reconciled ledgers directly to Google Sheets.
          </p>
        </div>
        {errorMsg && (
          <div className="w-full rounded bg-error-container border border-error/40 p-3 text-xs text-on-error-container">
            {errorMsg}
          </div>
        )}
        <GoogleSignInButton
          onClick={onGoogleSignIn}
          disabled={isSigningIn}
          label={isSigningIn ? 'Connecting to Google...' : 'Sign in with Google'}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Connected Bar */}
      <div className="bg-surface-container border border-outline-variant rounded-md p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded bg-secondary-container text-on-secondary-container flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5 text-secondary" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-on-surface">Google Sheets Connected</h2>
            <p className="text-xs text-on-surface-variant">
              Authenticated as <span className="font-mono text-on-surface">{googleEmail || 'Google Workspace User'}</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setCreateOpen((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded bg-primary text-on-primary hover:bg-primary/90 text-xs font-medium cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Ledger Sheet</span>
          </button>
          <button
            type="button"
            onClick={onGoogleDisconnect}
            className="px-3 py-2 rounded bg-surface-container-high border border-outline-variant text-xs font-medium text-on-surface-variant hover:text-on-surface cursor-pointer"
          >
            Disconnect
          </button>
        </div>
      </div>

      {/* Create New Spreadsheet Form */}
      {createOpen && (
        <form
          onSubmit={handleCreateLedgerSheet}
          className="bg-surface-container border border-outline-variant rounded-md p-4 flex flex-wrap items-end gap-4"
        >
          <div className="flex-1 min-w-[240px] flex flex-col gap-1">
            <label htmlFor="new-sheet-title" className="text-xs font-medium text-on-surface">
              New Spreadsheet Title
            </label>
            <input
              id="new-sheet-title"
              type="text"
              required
              value={newSheetName}
              onChange={(e) => setNewSheetName(e.target.value)}
              className="rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-sm text-on-surface focus:border-primary focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={creatingSheet}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-primary text-on-primary hover:bg-primary/90 text-xs font-medium cursor-pointer"
            >
              {creatingSheet && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Create Spreadsheet</span>
            </button>
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="px-3 py-2 rounded bg-surface-container-high border border-outline-variant text-xs font-medium text-on-surface cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {errorMsg && (
        <div className="rounded bg-error-container border border-error/40 p-3 flex items-center gap-2 text-xs text-on-error-container">
          <AlertTriangle className="w-4 h-4 text-error shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Main Split: Drive Spreadsheets Browser & Selected Sheet Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Spreadsheet List */}
        <section className="lg:col-span-4 bg-surface-container border border-outline-variant rounded-md p-4 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-on-surface">Your Google Spreadsheets</h3>
            <button
              type="button"
              onClick={loadFiles}
              disabled={loadingFiles}
              aria-label="Refresh spreadsheets"
              className="w-8 h-8 rounded bg-surface-container-low border border-outline-variant flex items-center justify-center text-on-surface-variant hover:text-on-surface cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingFiles ? 'animate-spin' : ''}`} />
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadFiles();
            }}
            className="flex items-center gap-2 bg-surface-container-low border border-outline-variant rounded px-3 py-1.5"
          >
            <Search className="w-3.5 h-3.5 text-on-surface-variant shrink-0" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Filter spreadsheets..."
              aria-label="Filter Google Spreadsheets"
              className="w-full bg-transparent border-0 p-0 text-xs text-on-surface placeholder:text-on-surface-variant focus:outline-none"
            />
          </form>

          <div className="flex flex-col gap-1.5 max-h-[460px] overflow-y-auto">
            {loadingFiles ? (
              <div className="py-8 flex items-center justify-center gap-2 text-xs text-on-surface-variant">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Loading spreadsheets...</span>
              </div>
            ) : files.length === 0 ? (
              <p className="py-6 text-center text-xs text-on-surface-variant">
                No spreadsheets found. Create a new ledger sheet above.
              </p>
            ) : (
              files.map((f) => {
                const isSelected = selectedFile?.id === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => loadSpreadsheetTabs(f)}
                    className={`w-full text-left p-3 rounded border transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-primary-container border-primary text-on-primary-container'
                        : 'bg-surface-container-low border-outline-variant text-on-surface hover:bg-surface-container-high'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <FileSpreadsheet className="w-4 h-4 shrink-0 text-secondary" />
                      <span className="text-xs font-medium truncate">{f.name}</span>
                    </div>
                    {f.modifiedTime && (
                      <span className="block text-[11px] text-on-surface-variant mt-1 font-mono tabular-nums">
                        Modified {new Date(f.modifiedTime).toLocaleDateString()}
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* Right: Selected Sheet Preview & Sync Controls */}
        <section className="lg:col-span-8 bg-surface-container border border-outline-variant rounded-md p-6 flex flex-col gap-5">
          {!selectedFile ? (
            <div className="py-16 flex flex-col items-center justify-center text-center gap-2 border border-outline-variant rounded bg-surface-container-low px-6">
              <FileSpreadsheet className="w-8 h-8 text-on-surface-variant" />
              <p className="text-sm font-medium text-on-surface">Select a Spreadsheet</p>
              <p className="text-xs text-on-surface-variant max-w-sm">
                Choose a Google Sheet from the left panel to preview tabs, import Purchase Orders or invoices, or export reconciled BackOffice AI ledgers.
              </p>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-outline-variant pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-semibold text-on-surface">{spreadsheetTitle || selectedFile.name}</h3>
                    {selectedFile.webViewLink && (
                      <a
                        href={selectedFile.webViewLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-on-primary-container hover:underline"
                      >
                        <span>Open</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                  <p className="text-xs text-on-surface-variant mt-0.5">
                    Select a tab below to inspect live cell values or sync BackOffice AI records
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <label htmlFor="sheet-tab-select" className="text-xs text-on-surface-variant">
                    Tab:
                  </label>
                  <select
                    id="sheet-tab-select"
                    value={selectedTab}
                    onChange={(e) => handleTabChange(e.target.value)}
                    className="rounded bg-surface-container-low border border-outline-variant px-3 py-1.5 text-xs text-on-surface focus:border-primary focus:outline-none"
                  >
                    {tabs.map((tab) => (
                      <option key={tab.sheetId} value={tab.title}>
                        {tab.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Actions Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleImportPurchaseOrders}
                    disabled={loadingSheet || sheetRows.length < 2}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-surface-container-high border border-outline-variant text-xs font-medium text-on-surface hover:border-primary disabled:opacity-50 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Import as POs</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleImportInvoices}
                    disabled={loadingSheet || sheetRows.length < 2}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-surface-container-high border border-outline-variant text-xs font-medium text-on-surface hover:border-primary disabled:opacity-50 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Import as Invoices</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => requestWriteConfirmation('append', 'invoices')}
                    disabled={loadingSheet || !selectedTab}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-surface-container-high border border-outline-variant text-xs font-medium text-on-surface hover:border-secondary disabled:opacity-50 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Append Invoices</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => requestWriteConfirmation('overwrite', 'invoices')}
                    disabled={loadingSheet || !selectedTab}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-primary text-on-primary hover:bg-primary/90 text-xs font-medium disabled:opacity-50 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Sync Invoices (Overwrite Tab)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => requestWriteConfirmation('overwrite', 'exceptions')}
                    disabled={loadingSheet || !selectedTab}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-warning-container text-on-warning-container hover:brightness-110 text-xs font-medium disabled:opacity-50 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Sync Exceptions</span>
                  </button>
                </div>
              </div>

              {/* Sheet Values Table */}
              <div className="bg-surface-container-low border border-outline-variant rounded overflow-hidden">
                {loadingSheet ? (
                  <div className="py-12 flex items-center justify-center gap-2 text-xs text-on-surface-variant">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Loading cell values from "{selectedTab}"...</span>
                  </div>
                ) : sheetRows.length === 0 ? (
                  <div className="py-12 text-center text-xs text-on-surface-variant">
                    Tab "{selectedTab}" is currently empty. Use a Sync action above to populate it with BackOffice AI data.
                  </div>
                ) : (
                  <div className="overflow-x-auto max-h-[380px]">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="bg-surface-container border-b border-outline-variant sticky top-0">
                        <tr>
                          {sheetRows[0].map((cell, idx) => (
                            <th key={idx} className="py-2.5 px-3 font-semibold text-on-surface-variant whitespace-nowrap">
                              {cell || `Col ${idx + 1}`}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-outline-variant">
                        {sheetRows.slice(1).map((row, rIdx) => (
                          <tr key={rIdx} className="hover:bg-surface-container/60">
                            {sheetRows[0].map((_, cIdx) => (
                              <td key={cIdx} className="py-2 px-3 text-on-surface whitespace-nowrap tabular-nums">
                                {row[cIdx] ?? ''}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}
        </section>
      </div>

      {/* Explicit Confirmation Dialog for Mutating Google Sheets Operations */}
      {pendingWrite && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-sheet-write-title"
        >
          <div className="w-full max-w-md bg-surface-container border border-outline-variant rounded-lg p-6 shadow-2xl flex flex-col gap-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-warning shrink-0" />
                <h2 id="confirm-sheet-write-title" className="text-base font-semibold text-on-surface">
                  Confirm Google Sheets Update
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setPendingWrite(null)}
                aria-label="Cancel write operation"
                className="text-on-surface-variant hover:text-on-surface cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-sm text-on-surface-variant leading-relaxed">
              {pendingWrite.mode === 'overwrite' ? (
                <>
                  This will <strong className="text-on-surface">clear and overwrite</strong> all existing data in tab{' '}
                  <span className="font-mono text-on-surface">"{pendingWrite.sheetTitle}"</span> of spreadsheet{' '}
                  <span className="font-mono text-on-surface">"{pendingWrite.spreadsheetTitle}"</span> with{' '}
                  <strong className="text-on-surface">{pendingWrite.datasetLabel}</strong> ({pendingWrite.rows.length}{' '}
                  total rows including header).
                </>
              ) : (
                <>
                  This will <strong className="text-on-surface">append</strong>{' '}
                  <strong className="text-on-surface">{pendingWrite.datasetLabel}</strong> to tab{' '}
                  <span className="font-mono text-on-surface">"{pendingWrite.sheetTitle}"</span> in spreadsheet{' '}
                  <span className="font-mono text-on-surface">"{pendingWrite.spreadsheetTitle}"</span>.
                </>
              )}
            </p>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={writingSheet}
                onClick={() => setPendingWrite(null)}
                className="px-4 py-2 rounded bg-surface-container-high border border-outline-variant text-sm font-medium text-on-surface cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={writingSheet}
                onClick={executeConfirmedWrite}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-primary text-on-primary hover:bg-primary/90 text-sm font-medium cursor-pointer"
              >
                {writingSheet && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Confirm &amp; Write</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
