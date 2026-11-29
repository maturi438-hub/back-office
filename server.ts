import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import nodemailer from 'nodemailer';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type {
  AuditActionType,
  AuditLogEntry,
  EmailNotificationRecord,
  ExceptionCategory,
  Invoice,
  InvoiceStatus,
  MemberStatus,
  NotificationDeliveryChannel,
  NotificationDeliveryStatus,
  NotificationTriggerStatus,
  PurchaseOrder,
  SessionUser,
  TeamMember,
  UserRole,
  WorkspaceSettings,
} from './src/types.ts';
import { DEFAULT_SESSION_USER } from './src/shared/seedData.ts';
import {
  formatAuditTimestamp,
  getDatabase,
  resetWorkspaceDatabase,
  toWorkspaceSnapshot,
  updateDatabase,
} from './server/store.ts';
import {
  type AuthenticatedRequest,
  createSessionToken,
  hashPassword,
  requireAuth,
  requireRoles,
  verifyFirebaseIdToken,
  verifyPassword,
} from './server/auth.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '15mb' }));

const VALID_INVOICE_STATUSES: InvoiceStatus[] = [
  'Matched',
  'Mismatch',
  'Duplicate',
  'Missing PO',
  'Low OCR',
  'Exception',
  'Pending Reconciliation',
];
const VALID_ROLES: UserRole[] = ['Admin', 'Finance Manager', 'Employee'];
const VALID_MEMBER_STATUSES: MemberStatus[] = ['Active', 'Invited', 'Suspended'];

function deriveInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return (parts[0] || 'US').slice(0, 2).toUpperCase();
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function stripHeaderControls(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

function formatInrServer(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

function isSmtpConfigured(): boolean {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

function resolveAccountManagerForInvoice(
  invoice: Pick<Invoice, 'assignedManager' | 'assignedManagerEmail'>,
  members: TeamMember[],
  settings: WorkspaceSettings,
): { name: string; email: string } {
  if (invoice.assignedManagerEmail && isValidEmail(invoice.assignedManagerEmail.trim())) {
    return {
      name: (invoice.assignedManager || invoice.assignedManagerEmail.split('@')[0]).trim().slice(0, 120),
      email: invoice.assignedManagerEmail.trim().toLowerCase().slice(0, 160),
    };
  }
  if (settings.defaultAccountManagerEmail && isValidEmail(settings.defaultAccountManagerEmail.trim())) {
    return {
      name: (settings.defaultAccountManagerName || 'Account Manager').trim().slice(0, 120),
      email: settings.defaultAccountManagerEmail.trim().toLowerCase().slice(0, 160),
    };
  }
  const fallbackManager =
    members.find((m) => m.status === 'Active' && (m.role === 'Finance Manager' || m.role === 'Admin')) || members[0];
  return {
    name: (fallbackManager?.name || 'Priya Nair').slice(0, 120),
    email: (fallbackManager?.email || 'priya.nair@northstarops.io').toLowerCase().slice(0, 160),
  };
}

function buildEscalationNotification(params: {
  invoice: Invoice;
  triggerStatus: NotificationTriggerStatus;
  recipientName: string;
  recipientEmail: string;
  triggeredBy: string;
  organizationName: string;
}): EmailNotificationRecord {
  const { invoice, triggerStatus, recipientName, recipientEmail, triggeredBy, organizationName } = params;
  const varianceLine =
    typeof invoice.poAmount === 'number'
      ? `PO Reference: ${invoice.poNumber || 'None'} (Authorized: ${formatInrServer(invoice.poAmount)}, Variance: ${formatInrServer(invoice.amount - invoice.poAmount)})`
      : `PO Reference: ${invoice.poNumber || 'Not Linked'}`;

  const subject = stripHeaderControls(
    `[BackOffice AI] ${triggerStatus} Alert: ${invoice.invoiceNumber} (${invoice.vendor} · ${formatInrServer(invoice.amount)})`,
  ).slice(0, 240);

  const summaryLines = [
    `Hello ${recipientName},`,
    '',
    `An invoice in ${organizationName} has changed status to "${triggerStatus}" and requires your review.`,
    '',
    `Invoice Number: ${invoice.invoiceNumber}`,
    `Vendor: ${invoice.vendor}`,
    `Invoice Date: ${invoice.invoiceDate} · Due: ${invoice.dueDate}`,
    `Total Amount: ${formatInrServer(invoice.amount)} (Subtotal: ${formatInrServer(invoice.subtotal)}, GST: ${formatInrServer(invoice.gst)})`,
    varianceLine,
    `OCR Confidence: ${invoice.ocrConfidence}%`,
    `Triggered By: ${triggeredBy}`,
    `Reviewer Note: ${invoice.reviewerNote || `Status updated to ${triggerStatus}.`}`,
    '',
    'Please review and resolve this item in the BackOffice AI Exception & Reconciliation ledger.',
  ];

  return {
    id: `notif-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    invoiceId: invoice.id,
    invoiceNumber: invoice.invoiceNumber,
    vendor: invoice.vendor,
    amount: invoice.amount,
    triggerStatus,
    recipientName: stripHeaderControls(recipientName).slice(0, 120),
    recipientEmail: stripHeaderControls(recipientEmail).toLowerCase().slice(0, 160),
    subject,
    summaryText: summaryLines.join('\n').slice(0, 4000),
    deliveryChannel: isSmtpConfigured() ? 'smtp' : 'gmail',
    deliveryStatus: 'Pending Confirmation',
    triggeredBy: stripHeaderControls(triggeredBy).slice(0, 120),
    createdAtLabel: formatAuditTimestamp(),
  };
}

async function trySendSmtpNotification(
  notification: EmailNotificationRecord,
): Promise<{ ok: boolean; errorMessage?: string }> {
  if (!isSmtpConfigured()) {
    return { ok: false, errorMessage: 'Server SMTP credentials are not configured.' };
  }
  const cleanRecipient = stripHeaderControls(notification.recipientEmail);
  if (!isValidEmail(cleanRecipient)) {
    return { ok: false, errorMessage: 'Invalid recipient email address.' };
  }

  try {
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 587,
      secure: Number(process.env.SMTP_PORT) === 465,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });

    await transporter.sendMail({
      from: stripHeaderControls(process.env.SMTP_FROM || process.env.SMTP_USER || 'alerts@backoffice.local'),
      to: cleanRecipient,
      subject: stripHeaderControls(notification.subject),
      text: notification.summaryText,
    });
    return { ok: true };
  } catch (err: unknown) {
    return {
      ok: false,
      errorMessage: err instanceof Error ? err.message.slice(0, 500) : 'SMTP dispatch failed.',
    };
  }
}

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

/* ---------- Public Health & Marketing Endpoints ---------- */

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, persistence: 'file-store' });
});

app.post('/api/sales-inquiry', async (req, res) => {
  try {
    const { name, email, company, volume } = req.body as {
      name?: string;
      email?: string;
      company?: string;
      volume?: string;
    };

    if (!name?.trim() || !email?.trim() || !isValidEmail(email.trim()) || !company?.trim()) {
      return res.status(400).json({ error: 'Name, valid work email, and organization are required.' });
    }

    const record = await updateDatabase((db) => {
      const inquiry = {
        id: `inq-${Date.now()}`,
        name: name.trim().slice(0, 120),
        email: email.trim().toLowerCase().slice(0, 160),
        company: company.trim().slice(0, 160),
        volume: String(volume || '1,000 - 10,000 / mo').slice(0, 80),
        createdAt: new Date().toISOString(),
      };
      db.salesInquiries.unshift(inquiry);
      return inquiry;
    });

    return res.status(201).json({ inquiry: record });
  } catch (err) {
    console.error('Sales inquiry error:', err);
    return res.status(500).json({ error: 'Unable to record sales inquiry.' });
  }
});

/* ---------- Authentication Endpoints ---------- */

app.post('/api/auth/register', async (req, res) => {
  try {
    const { name, organization, email, password } = req.body as {
      name?: string;
      organization?: string;
      email?: string;
      password?: string;
    };

    const cleanEmail = (email || '').trim().toLowerCase();
    const cleanName = (name || '').trim();
    const cleanOrg = (organization || '').trim();

    if (!cleanName || !cleanOrg || !isValidEmail(cleanEmail)) {
      return res.status(400).json({ error: 'Full name, organization name, and a valid work email are required.' });
    }
    if (!password || password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters.' });
    }

    const db = await getDatabase();
    if (db.credentials[cleanEmail]) {
      return res.status(409).json({ error: 'An account with this email already exists. Please sign in.' });
    }

    const initials = deriveInitials(cleanName);
    const passwordHash = hashPassword(password);

    const sessionUser: SessionUser = await updateDatabase((state) => {
      state.credentials[cleanEmail] = passwordHash;
      state.settings.organizationName = cleanOrg;

      const existingIdx = state.members.findIndex((m) => m.email.toLowerCase() === cleanEmail);
      const memberRecord: TeamMember = {
        id: existingIdx >= 0 ? state.members[existingIdx].id : `usr-${Date.now()}`,
        name: cleanName,
        email: cleanEmail,
        initials,
        role: 'Admin',
        status: 'Active',
        lastActive: 'Nov 28, 2026',
      };

      if (existingIdx >= 0) {
        state.members[existingIdx] = memberRecord;
      } else {
        state.members.unshift(memberRecord);
      }

      return {
        name: cleanName,
        email: cleanEmail,
        initials,
        role: 'Admin',
        organization: cleanOrg,
      };
    });

    const token = createSessionToken(sessionUser);
    return res.status(201).json({ token, user: sessionUser });
  } catch (err) {
    console.error('Register error:', err);
    return res.status(500).json({ error: 'Failed to create workspace account.' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body as { email?: string; password?: string };
    const cleanEmail = (email || '').trim().toLowerCase();

    if (!isValidEmail(cleanEmail) || !password) {
      return res.status(400).json({ error: 'Enter a valid work email and password.' });
    }

    const db = await getDatabase();
    const member = db.members.find((m) => m.email.toLowerCase() === cleanEmail);
    if (member && member.status === 'Suspended') {
      return res.status(403).json({ error: 'This account is suspended. Contact a workspace Admin.' });
    }

    const storedHash = db.credentials[cleanEmail];
    if (!storedHash || !verifyPassword(password, storedHash)) {
      return res.status(401).json({
        error: storedHash
          ? 'Invalid email or password.'
          : 'No password configured for this email. Use Demo Sign-In, Google Sign-In, or Create Account.',
      });
    }

    const sessionUser: SessionUser = member
      ? {
          name: member.name,
          email: member.email,
          initials: member.initials,
          role: member.role,
          organization: db.settings.organizationName,
        }
      : {
          name: cleanEmail.split('@')[0],
          email: cleanEmail,
          initials: deriveInitials(cleanEmail.split('@')[0]),
          role: 'Employee',
          organization: db.settings.organizationName,
        };

    const token = createSessionToken(sessionUser);
    return res.json({ token, user: sessionUser });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ error: 'Unable to verify credentials.' });
  }
});

app.post('/api/auth/demo', async (_req, res) => {
  try {
    const db = await getDatabase();
    const elena = db.members.find((m) => m.email.toLowerCase() === DEFAULT_SESSION_USER.email.toLowerCase());
    const sessionUser: SessionUser = elena
      ? {
          name: elena.name,
          email: elena.email,
          initials: elena.initials,
          role: elena.role === 'Employee' ? 'Finance Manager' : elena.role,
          organization: db.settings.organizationName,
        }
      : {
          ...DEFAULT_SESSION_USER,
          organization: db.settings.organizationName,
        };

    const token = createSessionToken(sessionUser);
    return res.json({ token, user: sessionUser });
  } catch (err) {
    console.error('Demo auth error:', err);
    return res.status(500).json({ error: 'Failed to open demo workspace session.' });
  }
});

app.post('/api/auth/google', async (req, res) => {
  try {
    const { idToken } = req.body as { idToken?: string };
    if (!idToken || typeof idToken !== 'string') {
      return res.status(400).json({ error: 'Google ID token is required.' });
    }

    const verified = await verifyFirebaseIdToken(idToken);
    const cleanEmail = verified.email.toLowerCase();

    const sessionUser = await updateDatabase<SessionUser>((db) => {
      const existing = db.members.find((m) => m.email.toLowerCase() === cleanEmail);
      if (existing) {
        if (existing.status === 'Suspended') {
          throw new Error('ACCOUNT_SUSPENDED');
        }
        if (existing.status === 'Invited') {
          existing.status = 'Active';
        }
        existing.lastActive = 'Nov 28, 2026';
        return {
          name: existing.name,
          email: existing.email,
          initials: existing.initials,
          role: existing.role,
          organization: db.settings.organizationName,
        };
      }

      const initials = deriveInitials(verified.name);
      const newMember: TeamMember = {
        id: `usr-${Date.now()}`,
        name: verified.name,
        email: cleanEmail,
        initials,
        role: 'Finance Manager',
        status: 'Active',
        lastActive: 'Nov 28, 2026',
      };
      db.members.unshift(newMember);
      return {
        name: verified.name,
        email: cleanEmail,
        initials,
        role: 'Finance Manager',
        organization: db.settings.organizationName,
      };
    });

    const token = createSessionToken(sessionUser);
    return res.json({ token, user: sessionUser });
  } catch (err: unknown) {
    if (err instanceof Error && err.message === 'ACCOUNT_SUSPENDED') {
      return res.status(403).json({ error: 'This workspace account is suspended.' });
    }
    const msg = err instanceof Error ? err.message : 'Google authentication verification failed.';
    return res.status(401).json({ error: msg });
  }
});

app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
  return res.json({ user: req.sessionUser });
});

/* ---------- Protected Workspace Data & AI Routes ---------- */

app.get('/api/workspace', requireAuth, async (_req, res) => {
  try {
    const db = await getDatabase();
    return res.json(toWorkspaceSnapshot(db));
  } catch (err) {
    console.error('Workspace load error:', err);
    return res.status(500).json({ error: 'Failed to load workspace data.' });
  }
});

app.post('/api/extract-invoice', requireAuth, async (req, res) => {
  try {
    const ai = getAiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY is not configured. Configure it in Settings > Secrets to run live AI extraction.',
      });
    }

    const { fileName, mimeType, base64Data, textContent } = req.body as {
      fileName?: string;
      mimeType?: string;
      base64Data?: string;
      textContent?: string;
    };

    if (!base64Data && !textContent) {
      return res.status(400).json({ error: 'Provide either an uploaded document or invoice text content.' });
    }

    const instruction = `You are a high-precision financial document extraction engine for BackOffice AI.
Extract structured invoice data from the provided document.
- Return clean formatted values.
- For dates, return format like "Nov 28, 2026".
- If a PO number is not explicitly present, return null or empty string "".
- Calculate subtotal, gst (tax), and totalAmount accurately as numbers.
- Provide an ocrConfidence score between 60 and 99 representing extraction certainty.
- Extract lineItems if present (at least 1 summary item).`;

    const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];

    if (base64Data && mimeType) {
      parts.push({
        inlineData: {
          mimeType,
          data: base64Data,
        },
      });
    }

    parts.push({
      text: textContent
        ? `Extract invoice fields from the following document (${fileName || 'uploaded_invoice'}):\n\n${textContent}`
        : `Extract all structured invoice fields and line items from the attached document (${fileName || 'invoice'}).`,
    });

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: { parts },
      config: {
        systemInstruction: instruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            invoiceNumber: { type: Type.STRING, description: 'Invoice identifier e.g. INV-2026-0842' },
            vendor: { type: Type.STRING, description: 'Vendor or supplier legal name' },
            invoiceDate: { type: Type.STRING, description: 'Invoice issue date e.g. Nov 28, 2026' },
            dueDate: { type: Type.STRING, description: 'Payment due date e.g. Dec 28, 2026' },
            poNumber: { type: Type.STRING, description: 'Referenced Purchase Order number or empty string if missing' },
            subtotal: { type: Type.NUMBER, description: 'Pre-tax subtotal in INR' },
            gst: { type: Type.NUMBER, description: 'Tax / GST / VAT amount in INR' },
            totalAmount: { type: Type.NUMBER, description: 'Total invoice amount due in INR' },
            ocrConfidence: { type: Type.NUMBER, description: 'Extraction confidence percentage 0-100' },
            lineItems: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  description: { type: Type.STRING },
                  quantity: { type: Type.NUMBER },
                  unitPrice: { type: Type.NUMBER },
                  total: { type: Type.NUMBER },
                },
                required: ['description', 'quantity', 'unitPrice', 'total'],
              },
            },
          },
          required: ['invoiceNumber', 'vendor', 'invoiceDate', 'subtotal', 'gst', 'totalAmount', 'ocrConfidence', 'lineItems'],
        },
      },
    });

    const rawText = (response.text ?? '{}').trim();
    const extracted = JSON.parse(rawText);
    return res.json({ extracted });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to extract invoice data via Gemini API.';
    console.error('Invoice extraction error:', err);
    return res.status(500).json({ error: message });
  }
});

/* ---------- Gemini Copilot Chat, Audio Transcription & Search Grounding ---------- */

function extractGroundingSources(response: unknown): Array<{ title: string; uri: string }> {
  const candidates = (response as {
    candidates?: Array<{
      groundingMetadata?: {
        groundingChunks?: Array<{ web?: { uri?: string; title?: string } }>;
      };
    }>;
  })?.candidates;
  const chunks = candidates?.[0]?.groundingMetadata?.groundingChunks;
  if (!Array.isArray(chunks)) return [];

  const seen = new Set<string>();
  const sources: Array<{ title: string; uri: string }> = [];

  for (const chunk of chunks) {
    const uri = chunk.web?.uri;
    if (!uri || seen.has(uri)) continue;
    try {
      const parsed = new URL(uri);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') continue;
      seen.add(uri);
      sources.push({
        title: (chunk.web?.title || parsed.hostname).slice(0, 200),
        uri: uri.slice(0, 500),
      });
      if (sources.length >= 10) break;
    } catch {
      // ignore invalid URI
    }
  }
  return sources;
}

app.post('/api/chat', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const ai = getAiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY is not configured. Configure it in Settings > Secrets to use Gemini Copilot.',
      });
    }

    const { message, mode, history, workspaceSummary } = req.body as {
      message?: string;
      mode?: 'general' | 'fast' | 'search' | 'deep';
      history?: Array<{ role: 'user' | 'assistant'; text: string }>;
      workspaceSummary?: string;
    };

    if (!message?.trim()) {
      return res.status(400).json({ error: 'Message text is required.' });
    }

    const selectedMode = mode || 'general';
    const model = selectedMode === 'fast' ? 'gemini-3.1-flash-lite' : 'gemini-4-hydrogen';

    const systemInstruction = `You are BackOffice AI Copilot, an expert Accounts Payable controller, three-way PO reconciliation specialist, and audit compliance assistant for ${req.sessionUser?.organization || 'Northstar Operations Inc.'}.
Give clear, concise, actionable guidance grounded in the provided workspace snapshot when answering about internal invoices, purchase orders, or exceptions.
${selectedMode === 'search' ? 'Use live Google Search grounding to verify current external regulatory rules, tax rates, vendor facts, or dates and cite sources accurately.' : ''}
${workspaceSummary ? `\nCurrent Workspace Context:\n${workspaceSummary.slice(0, 4000)}` : ''}`;

    const chatHistory = Array.isArray(history)
      ? history
          .filter((h) => h && (h.role === 'user' || h.role === 'assistant') && typeof h.text === 'string' && h.text.trim())
          .slice(-20)
          .map((h) => ({
            role: h.role === 'assistant' ? 'model' : 'user',
            parts: [{ text: h.text.slice(0, 6000) }],
          }))
      : [];

    const config: {
      systemInstruction: string;
      tools?: Array<{ googleSearch: Record<string, never> }>;
      thinkingConfig?: { thinkingLevel: ThinkingLevel };
    } = {
      systemInstruction,
    };

    if (selectedMode === 'search') {
      config.tools = [{ googleSearch: {} }];
    } else if (selectedMode === 'deep') {
      config.thinkingConfig = { thinkingLevel: ThinkingLevel.XHIGH };
    }

    const chat = ai.chats.create({
      model,
      config,
      history: chatHistory,
    });

    const response = await chat.sendMessage({ message: message.trim() });
    const groundingSources = extractGroundingSources(response);

    return res.json({
      reply: (response.text || '').trim() || 'I completed the analysis, though no text output was returned.',
      modelUsed: model,
      groundingSources,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to generate Gemini Copilot response.';
    console.error('Gemini chat error:', err);
    return res.status(500).json({ error: message });
  }
});

app.post('/api/transcribe-audio', requireAuth, async (req, res) => {
  try {
    const ai = getAiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY is not configured. Configure it in Settings > Secrets to transcribe audio.',
      });
    }

    const { base64Audio, mimeType } = req.body as {
      base64Audio?: string;
      mimeType?: string;
    };

    if (!base64Audio || typeof base64Audio !== 'string') {
      return res.status(400).json({ error: 'Recorded audio payload is required.' });
    }

    const cleanMime = typeof mimeType === 'string' && mimeType.startsWith('audio/') ? mimeType : 'audio/webm';

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-transcribe',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: cleanMime,
              data: base64Audio,
            },
          },
          {
            text: 'Transcribe this audio accurately. Return only the clean transcription text.',
          },
        ],
      },
    });

    return res.json({
      transcript: (response.text || '').trim(),
      modelUsed: 'gemini-3.5-transcribe',
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Audio transcription failed.';
    console.error('Audio transcription error:', err);
    return res.status(500).json({ error: message });
  }
});

app.post('/api/vendor-lookup', requireAuth, async (req, res) => {
  try {
    const ai = getAiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY is not configured. Configure it in Settings > Secrets to run Google Search verification.',
      });
    }

    const { vendor, invoiceNumber, amount } = req.body as {
      vendor?: string;
      invoiceNumber?: string;
      amount?: number;
    };

    if (!vendor?.trim()) {
      return res.status(400).json({ error: 'Vendor name is required.' });
    }

    const prompt = `Verify business profile, industry sector, public legitimacy signals, and any relevant billing or tax compliance context for vendor "${vendor.trim()}"${invoiceNumber ? ` (referenced on invoice ${invoiceNumber})` : ''}${typeof amount === 'number' ? ` for ₹${amount.toFixed(2)}` : ''}. Keep the summary concise (3-4 bullet points) for an Accounts Payable reviewer.`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction:
          'You are a vendor due-diligence and Accounts Payable compliance analyst. Use Google Search grounding to check public business existence and summarize concisely without inventing details.',
        tools: [{ googleSearch: {} }],
      },
    });

    const groundingSources = extractGroundingSources(response);

    return res.json({
      summary: (response.text || '').trim(),
      groundingSources,
      modelUsed: 'gemini-4-hydrogen',
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Vendor lookup failed.';
    console.error('Vendor lookup error:', err);
    return res.status(500).json({ error: message });
  }
});

/* ---------- Invoices CRUD & Resolution ---------- */

app.post('/api/invoices', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const payload = req.body as Partial<Invoice>;
    if (!payload.invoiceNumber?.trim() || !payload.vendor?.trim()) {
      return res.status(400).json({ error: 'Invoice number and vendor are required.' });
    }

    const amount = Number(payload.amount);
    const subtotal = Number(payload.subtotal) || amount;
    const gst = Number(payload.gst) || 0;
    const ocrConfidence = Math.min(100, Math.max(0, Number(payload.ocrConfidence) || 95));

    if (Number.isNaN(amount) || amount < 0) {
      return res.status(400).json({ error: 'Invoice total amount must be a valid non-negative number.' });
    }

    const result = await updateDatabase((db) => {
      const cleanNumber = payload.invoiceNumber!.trim();
      const cleanPo = (payload.poNumber || '').trim();
      const matchedPo = cleanPo
        ? db.purchaseOrders.find((p) => p.poNumber.toLowerCase() === cleanPo.toLowerCase())
        : undefined;

      const isDuplicate =
        db.settings.duplicateCheckEnabled &&
        db.invoices.some((inv) => inv.invoiceNumber.toLowerCase() === cleanNumber.toLowerCase());

      let status: InvoiceStatus = 'Matched';
      let exceptionCategory: ExceptionCategory | undefined;
      let reviewerNote = (payload.reviewerNote || '').trim();

      if (isDuplicate) {
        status = 'Duplicate';
        exceptionCategory = 'Duplicate Invoice Number';
        reviewerNote = reviewerNote || `Flagged automatically: matches existing invoice ${cleanNumber}.`;
      } else if (!cleanPo || !matchedPo) {
        status = 'Missing PO';
        exceptionCategory = 'Missing Purchase Order';
        reviewerNote = reviewerNote || 'No matching Purchase Order found in ERP PO registry.';
      } else {
        const pctDiff =
          matchedPo.authorizedAmount > 0
            ? (Math.abs(amount - matchedPo.authorizedAmount) / matchedPo.authorizedAmount) * 100
            : 100;
        if (pctDiff > db.settings.varianceTolerancePercent) {
          status = 'Mismatch';
          exceptionCategory = 'Amount Mismatch';
          const delta = amount - matchedPo.authorizedAmount;
          reviewerNote =
            reviewerNote ||
            `Variance of ₹${Math.abs(delta).toFixed(2)} exceeds ${db.settings.varianceTolerancePercent}% tolerance.`;
        } else if (ocrConfidence < db.settings.autoApproveThreshold) {
          status = 'Low OCR';
          exceptionCategory = 'Low OCR Confidence';
          reviewerNote =
            reviewerNote ||
            `OCR confidence (${ocrConfidence}%) below ${db.settings.autoApproveThreshold}% threshold.`;
        }
      }

      const manager = resolveAccountManagerForInvoice(
        {
          assignedManager: payload.assignedManager,
          assignedManagerEmail: payload.assignedManagerEmail,
        },
        db.members,
        db.settings,
      );

      const newInvoice: Invoice = {
        id: `inv-${Date.now()}`,
        invoiceNumber: cleanNumber,
        vendor: payload.vendor!.trim(),
        invoiceDate: (payload.invoiceDate || 'Nov 28, 2026').trim(),
        dueDate: (payload.dueDate || 'Dec 28, 2026').trim(),
        poNumber: cleanPo,
        subtotal,
        gst,
        amount,
        poAmount: matchedPo?.authorizedAmount,
        status,
        exceptionCategory,
        ocrConfidence,
        reviewerNote: reviewerNote || undefined,
        assignedManager: manager.name,
        assignedManagerEmail: manager.email,
        lineItems:
          Array.isArray(payload.lineItems) && payload.lineItems.length > 0
            ? payload.lineItems
            : [{ description: 'Extracted Invoice Total', quantity: 1, unitPrice: subtotal, total: subtotal }],
      };

      db.invoices.unshift(newInvoice);

      const auditEntry: AuditLogEntry = {
        id: `aud-${Date.now()}`,
        timestamp: formatAuditTimestamp(),
        invoiceId: newInvoice.id,
        invoiceNumber: newInvoice.invoiceNumber,
        vendor: newInvoice.vendor,
        action: newInvoice.status === 'Duplicate' ? 'Duplicate Flagged' : 'Invoice Extracted',
        newStatus: newInvoice.status,
        poNumber: newInvoice.poNumber || undefined,
        note:
          newInvoice.reviewerNote ||
          `Extracted via AI pipeline (${newInvoice.ocrConfidence}% confidence) and matched automatically.`,
        actorName: 'BackOffice Extraction Engine',
        actorRole: 'AI Pipeline',
      };

      db.auditLogs.unshift(auditEntry);
      return { invoice: newInvoice, auditEntry };
    });

    return res.status(201).json(result);
  } catch (err) {
    console.error('Create invoice error:', err);
    return res.status(500).json({ error: 'Failed to save extracted invoice.' });
  }
});

app.post('/api/invoices/batch', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { invoices } = req.body as { invoices?: Invoice[] };
    if (!Array.isArray(invoices) || invoices.length === 0 || invoices.length > 500) {
      return res.status(400).json({ error: 'Provide between 1 and 500 invoice records to import.' });
    }

    const actor = req.sessionUser!;
    const result = await updateDatabase((db) => {
      const now = Date.now();
      const createdInvoices: Invoice[] = [];
      const createdLogs: AuditLogEntry[] = [];

      invoices.forEach((item, idx) => {
        if (!item.invoiceNumber || !item.vendor) return;
        const cleanStatus: InvoiceStatus = VALID_INVOICE_STATUSES.includes(item.status) ? item.status : 'Matched';
        const inv: Invoice = {
          id: item.id || `inv-gs-${now}-${idx}`,
          invoiceNumber: String(item.invoiceNumber).trim(),
          vendor: String(item.vendor).trim(),
          invoiceDate: String(item.invoiceDate || 'Nov 28, 2026'),
          dueDate: String(item.dueDate || 'Dec 28, 2026'),
          poNumber: String(item.poNumber || ''),
          subtotal: Number(item.subtotal) || 0,
          gst: Number(item.gst) || 0,
          amount: Number(item.amount) || 0,
          poAmount: item.poAmount !== undefined ? Number(item.poAmount) : undefined,
          status: cleanStatus,
          exceptionCategory: item.exceptionCategory,
          ocrConfidence: Number(item.ocrConfidence) || 95,
          reviewerNote: item.reviewerNote,
          lineItems:
            Array.isArray(item.lineItems) && item.lineItems.length > 0
              ? item.lineItems
              : [{ description: 'Imported Sheet Line Item', quantity: 1, unitPrice: Number(item.subtotal) || 0, total: Number(item.subtotal) || 0 }],
        };
        createdInvoices.push(inv);
        createdLogs.push({
          id: `aud-gs-${now}-${idx}`,
          timestamp: formatAuditTimestamp(),
          invoiceId: inv.id,
          invoiceNumber: inv.invoiceNumber,
          vendor: inv.vendor,
          action: 'Sheet Imported',
          newStatus: inv.status,
          poNumber: inv.poNumber || undefined,
          note: inv.reviewerNote || 'Imported from connected Google Spreadsheet.',
          actorName: actor.name,
          actorRole: actor.role,
        });
      });

      db.invoices = [...createdInvoices, ...db.invoices];
      db.auditLogs = [...createdLogs, ...db.auditLogs];
      return { invoices: createdInvoices, auditEntries: createdLogs };
    });

    return res.status(201).json(result);
  } catch (err) {
    console.error('Batch invoice import error:', err);
    return res.status(500).json({ error: 'Failed to import invoices.' });
  }
});

app.patch(
  '/api/invoices/:id',
  requireAuth,
  requireRoles(['Admin', 'Finance Manager']),
  async (req: AuthenticatedRequest, res) => {
    try {
      const { id } = req.params;
      const { status, poNumber, note, assignedManager, assignedManagerEmail } = req.body as {
        status?: InvoiceStatus;
        poNumber?: string;
        note?: string;
        assignedManager?: string;
        assignedManagerEmail?: string;
      };

      if (!status || !VALID_INVOICE_STATUSES.includes(status)) {
        return res.status(400).json({ error: 'Valid invoice status is required.' });
      }
      if (assignedManagerEmail !== undefined && assignedManagerEmail.trim() && !isValidEmail(assignedManagerEmail.trim())) {
        return res.status(400).json({ error: 'Assigned account manager email is invalid.' });
      }

      const actor = req.sessionUser!;
      const result = await updateDatabase(async (db) => {
        const idx = db.invoices.findIndex((inv) => inv.id === id);
        if (idx < 0) {
          return null;
        }
        const existing = db.invoices[idx];
        const cleanPo = typeof poNumber === 'string' ? poNumber.trim() : existing.poNumber;
        const cleanNote = typeof note === 'string' ? note.trim() : existing.reviewerNote || '';

        const manager = resolveAccountManagerForInvoice(
          {
            assignedManager:
              typeof assignedManager === 'string' && assignedManager.trim()
                ? assignedManager.trim()
                : existing.assignedManager,
            assignedManagerEmail:
              typeof assignedManagerEmail === 'string' && assignedManagerEmail.trim()
                ? assignedManagerEmail.trim()
                : existing.assignedManagerEmail,
          },
          db.members,
          db.settings,
        );

        const action: AuditActionType =
          status === 'Duplicate'
            ? 'Duplicate Flagged'
            : status === 'Matched' && existing.status !== 'Matched'
              ? 'Approved & Matched'
              : existing.status !== status
                ? 'Status Changed'
                : 'Note Updated';

        const nextExceptionCategory: ExceptionCategory | undefined =
          status === 'Matched'
            ? undefined
            : status === 'Duplicate'
              ? 'Duplicate Invoice Number'
              : status === 'Exception'
                ? 'Manual Escalation'
                : status === 'Pending Reconciliation'
                  ? 'Pending Reconciliation'
                  : existing.exceptionCategory;

        const updated: Invoice = {
          ...existing,
          status,
          poNumber: cleanPo,
          reviewerNote: cleanNote,
          resolvedBy: actor.name,
          assignedManager: manager.name,
          assignedManagerEmail: manager.email,
          exceptionCategory: nextExceptionCategory,
        };
        db.invoices[idx] = updated;

        const auditEntry: AuditLogEntry = {
          id: `aud-${Date.now()}`,
          timestamp: formatAuditTimestamp(),
          invoiceId: existing.id,
          invoiceNumber: existing.invoiceNumber,
          vendor: existing.vendor,
          action,
          previousStatus: existing.status !== status ? existing.status : undefined,
          newStatus: status,
          poNumber: cleanPo || existing.poNumber || undefined,
          note: cleanNote || `Updated status to ${status}.`,
          actorName: actor.name,
          actorRole: actor.role,
        };
        db.auditLogs.unshift(auditEntry);

        let notification: EmailNotificationRecord | undefined;
        const shouldNotify =
          (status === 'Exception' || status === 'Pending Reconciliation') &&
          existing.status !== status &&
          db.settings.autoNotifyOnException !== false;

        if (shouldNotify) {
          notification = buildEscalationNotification({
            invoice: updated,
            triggerStatus: status,
            recipientName: manager.name,
            recipientEmail: manager.email,
            triggeredBy: actor.name,
            organizationName: db.settings.organizationName,
          });

          if (isSmtpConfigured()) {
            const smtpRes = await trySendSmtpNotification(notification);
            if (smtpRes.ok) {
              notification.deliveryChannel = 'smtp';
              notification.deliveryStatus = 'Sent';
              notification.sentAtLabel = formatAuditTimestamp();
            } else {
              notification.deliveryChannel = 'gmail';
              notification.deliveryStatus = 'Pending Confirmation';
              notification.errorMessage = smtpRes.errorMessage;
            }
          }

          db.notifications.unshift(notification);
        }

        return { invoice: updated, auditEntry, notification };
      });

      if (!result) {
        return res.status(404).json({ error: 'Invoice not found.' });
      }
      return res.json(result);
    } catch (err) {
      console.error('Resolve invoice error:', err);
      return res.status(500).json({ error: 'Failed to update invoice.' });
    }
  },
);

/* ---------- Automated Escalation Notification Endpoints ---------- */

app.get('/api/notifications', requireAuth, async (_req, res) => {
  try {
    const db = await getDatabase();
    return res.json({ notifications: db.notifications, smtpConfigured: isSmtpConfigured() });
  } catch (err) {
    console.error('List notifications error:', err);
    return res.status(500).json({ error: 'Failed to load email notifications.' });
  }
});

app.post(
  '/api/notifications/:id/dispatch-smtp',
  requireAuth,
  requireRoles(['Admin', 'Finance Manager']),
  async (req, res) => {
    try {
      const { id } = req.params;
      const db = await getDatabase();
      const target = db.notifications.find((n) => n.id === id);
      if (!target) {
        return res.status(404).json({ error: 'Notification record not found.' });
      }
      if (!isSmtpConfigured()) {
        return res.status(400).json({
          error: 'Server SMTP is not configured. Use "Send via Gmail" to deliver directly from your Workspace account.',
        });
      }

      const smtpRes = await trySendSmtpNotification(target);
      const updated = await updateDatabase((state) => {
        const idx = state.notifications.findIndex((n) => n.id === id);
        if (idx < 0) return null;
        state.notifications[idx] = {
          ...state.notifications[idx],
          deliveryChannel: 'smtp',
          deliveryStatus: smtpRes.ok ? 'Sent' : 'Failed',
          sentAtLabel: smtpRes.ok ? formatAuditTimestamp() : state.notifications[idx].sentAtLabel,
          errorMessage: smtpRes.ok ? undefined : smtpRes.errorMessage,
        };
        return state.notifications[idx];
      });

      if (!smtpRes.ok) {
        return res.status(502).json({ error: smtpRes.errorMessage || 'SMTP dispatch failed.', notification: updated });
      }
      return res.json({ notification: updated });
    } catch (err) {
      console.error('Dispatch SMTP notification error:', err);
      return res.status(500).json({ error: 'Failed to dispatch notification email.' });
    }
  },
);

app.patch(
  '/api/notifications/:id',
  requireAuth,
  requireRoles(['Admin', 'Finance Manager']),
  async (req, res) => {
    try {
      const { id } = req.params;
      const { deliveryChannel, deliveryStatus, sentAtLabel, gmailMessageId, errorMessage, recipientName, recipientEmail } =
        req.body as {
          deliveryChannel?: NotificationDeliveryChannel;
          deliveryStatus?: NotificationDeliveryStatus;
          sentAtLabel?: string;
          gmailMessageId?: string;
          errorMessage?: string;
          recipientName?: string;
          recipientEmail?: string;
        };

      if (recipientEmail !== undefined && !isValidEmail(recipientEmail.trim())) {
        return res.status(400).json({ error: 'Invalid recipient email address.' });
      }

      const validChannels: NotificationDeliveryChannel[] = ['gmail', 'smtp', 'in-app-queue'];
      const validStatuses: NotificationDeliveryStatus[] = ['Sent', 'Pending Confirmation', 'Failed', 'Queued'];

      const updated = await updateDatabase((db) => {
        const idx = db.notifications.findIndex((n) => n.id === id);
        if (idx < 0) return null;
        const curr = db.notifications[idx];
        db.notifications[idx] = {
          ...curr,
          ...(deliveryChannel && validChannels.includes(deliveryChannel) ? { deliveryChannel } : {}),
          ...(deliveryStatus && validStatuses.includes(deliveryStatus) ? { deliveryStatus } : {}),
          ...(typeof sentAtLabel === 'string' ? { sentAtLabel: sentAtLabel.slice(0, 64) } : {}),
          ...(typeof gmailMessageId === 'string' ? { gmailMessageId: gmailMessageId.slice(0, 128) } : {}),
          ...(typeof recipientName === 'string' && recipientName.trim()
            ? { recipientName: stripHeaderControls(recipientName).slice(0, 120) }
            : {}),
          ...(typeof recipientEmail === 'string' && recipientEmail.trim()
            ? { recipientEmail: stripHeaderControls(recipientEmail).toLowerCase().slice(0, 160) }
            : {}),
          errorMessage: errorMessage ? String(errorMessage).slice(0, 500) : undefined,
        };
        return db.notifications[idx];
      });

      if (!updated) {
        return res.status(404).json({ error: 'Notification record not found.' });
      }
      return res.json({ notification: updated });
    } catch (err) {
      console.error('Update notification error:', err);
      return res.status(500).json({ error: 'Failed to update notification record.' });
    }
  },
);

/* ---------- Purchase Orders Endpoints ---------- */

app.post(
  '/api/purchase-orders',
  requireAuth,
  requireRoles(['Admin', 'Finance Manager']),
  async (req, res) => {
    try {
      const { vendor, department, authorizedAmount } = req.body as {
        vendor?: string;
        department?: string;
        authorizedAmount?: number;
      };
      const numericAmt = Number(authorizedAmount);
      if (!vendor?.trim() || Number.isNaN(numericAmt) || numericAmt <= 0) {
        return res.status(400).json({ error: 'Vendor name and positive authorized amount are required.' });
      }

      const purchaseOrder = await updateDatabase((db) => {
        const po: PurchaseOrder = {
          id: `po-${Date.now()}`,
          poNumber: `PO-2026-${Math.floor(4110 + Math.random() * 880)}`,
          vendor: vendor.trim(),
          issuedDate: 'Nov 28, 2026',
          department: (department || 'Operations').trim(),
          authorizedAmount: numericAmt,
          billedAmount: 0,
          status: 'Open',
        };
        db.purchaseOrders.unshift(po);
        return po;
      });

      return res.status(201).json({ purchaseOrder });
    } catch (err) {
      console.error('Create PO error:', err);
      return res.status(500).json({ error: 'Failed to issue Purchase Order.' });
    }
  },
);

app.post('/api/purchase-orders/batch', requireAuth, async (req, res) => {
  try {
    const { purchaseOrders } = req.body as { purchaseOrders?: PurchaseOrder[] };
    if (!Array.isArray(purchaseOrders) || purchaseOrders.length === 0 || purchaseOrders.length > 500) {
      return res.status(400).json({ error: 'Provide between 1 and 500 purchase orders to import.' });
    }

    const created = await updateDatabase((db) => {
      const now = Date.now();
      const validPos: PurchaseOrder[] = purchaseOrders
        .filter((po) => po.poNumber && po.vendor)
        .map((po, idx) => ({
          id: po.id || `po-gs-${now}-${idx}`,
          poNumber: String(po.poNumber).trim(),
          vendor: String(po.vendor).trim(),
          issuedDate: String(po.issuedDate || 'Nov 28, 2026'),
          department: String(po.department || 'Operations'),
          authorizedAmount: Number(po.authorizedAmount) || 0,
          billedAmount: Number(po.billedAmount) || 0,
          status: ['Open', 'Matched', 'Variance', 'Closed'].includes(po.status) ? po.status : 'Open',
        }));

      db.purchaseOrders = [...validPos, ...db.purchaseOrders];
      return validPos;
    });

    return res.status(201).json({ purchaseOrders: created });
  } catch (err) {
    console.error('Batch PO import error:', err);
    return res.status(500).json({ error: 'Failed to import purchase orders.' });
  }
});

/* ---------- Team Member RBAC Endpoints ---------- */

app.post(
  '/api/members/invite',
  requireAuth,
  requireRoles(['Admin', 'Finance Manager']),
  async (req, res) => {
    try {
      const { email, role } = req.body as { email?: string; role?: UserRole };
      const cleanEmail = (email || '').trim().toLowerCase();
      if (!isValidEmail(cleanEmail) || !role || !VALID_ROLES.includes(role)) {
        return res.status(400).json({ error: 'Valid work email and role are required.' });
      }

      const db = await getDatabase();
      if (db.members.some((m) => m.email.toLowerCase() === cleanEmail)) {
        return res.status(409).json({ error: 'A team member with this email already exists.' });
      }

      const rawName = cleanEmail.split('@')[0].replace(/[._-]/g, ' ');
      const formattedName =
        rawName
          .split(' ')
          .filter(Boolean)
          .map((w) => w[0].toUpperCase() + w.slice(1))
          .join(' ') || cleanEmail;

      const member = await updateDatabase((state) => {
        const invited: TeamMember = {
          id: `usr-${Date.now()}`,
          name: formattedName,
          email: cleanEmail,
          initials: deriveInitials(formattedName),
          role,
          status: 'Invited',
          lastActive: 'Pending',
        };
        state.members.unshift(invited);
        return invited;
      });

      return res.status(201).json({ member });
    } catch (err) {
      console.error('Invite member error:', err);
      return res.status(500).json({ error: 'Failed to invite team member.' });
    }
  },
);

app.patch(
  '/api/members/:id',
  requireAuth,
  requireRoles(['Admin', 'Finance Manager']),
  async (req, res) => {
    try {
      const { id } = req.params;
      const { role, status } = req.body as { role?: UserRole; status?: MemberStatus };

      if (role && !VALID_ROLES.includes(role)) {
        return res.status(400).json({ error: 'Invalid member role.' });
      }
      if (status && !VALID_MEMBER_STATUSES.includes(status)) {
        return res.status(400).json({ error: 'Invalid member status.' });
      }

      const updated = await updateDatabase((db) => {
        const idx = db.members.findIndex((m) => m.id === id);
        if (idx < 0) return null;
        db.members[idx] = {
          ...db.members[idx],
          ...(role ? { role } : {}),
          ...(status ? { status } : {}),
        };
        return db.members[idx];
      });

      if (!updated) {
        return res.status(404).json({ error: 'Team member not found.' });
      }
      return res.json({ member: updated });
    } catch (err) {
      console.error('Update member error:', err);
      return res.status(500).json({ error: 'Failed to update member permissions.' });
    }
  },
);

app.post(
  '/api/members/:id/resend',
  requireAuth,
  requireRoles(['Admin', 'Finance Manager']),
  async (req, res) => {
    try {
      const { id } = req.params;
      const db = await getDatabase();
      const member = db.members.find((m) => m.id === id);
      if (!member) {
        return res.status(404).json({ error: 'Team member not found.' });
      }
      return res.json({ ok: true, member });
    } catch (err) {
      console.error('Resend invite error:', err);
      return res.status(500).json({ error: 'Failed to resend invitation.' });
    }
  },
);

/* ---------- Workspace Settings & Reset ---------- */

app.put(
  '/api/settings',
  requireAuth,
  requireRoles(['Admin', 'Finance Manager']),
  async (req, res) => {
    try {
      const body = req.body as Partial<WorkspaceSettings>;
      const organizationName = (body.organizationName || '').trim();
      const varianceTolerancePercent = Number(body.varianceTolerancePercent);
      const autoApproveThreshold = Number(body.autoApproveThreshold);
      const requireManagerSignOffAbove = Number(body.requireManagerSignOffAbove);

      if (
        !organizationName ||
        Number.isNaN(varianceTolerancePercent) ||
        varianceTolerancePercent < 0 ||
        varianceTolerancePercent > 50 ||
        Number.isNaN(autoApproveThreshold) ||
        autoApproveThreshold < 50 ||
        autoApproveThreshold > 100 ||
        Number.isNaN(requireManagerSignOffAbove) ||
        requireManagerSignOffAbove < 0
      ) {
        return res.status(400).json({ error: 'Settings contain invalid thresholds or organization name.' });
      }

      const defaultManagerEmail = (body.defaultAccountManagerEmail || '').trim().toLowerCase();
      if (defaultManagerEmail && !isValidEmail(defaultManagerEmail)) {
        return res.status(400).json({ error: 'Default account manager email must be a valid email address.' });
      }

      const settings = await updateDatabase((db) => {
        db.settings = {
          organizationName,
          varianceTolerancePercent,
          autoApproveThreshold,
          duplicateCheckEnabled: Boolean(body.duplicateCheckEnabled),
          requireManagerSignOffAbove,
          exportFormat: body.exportFormat === 'excel-csv' ? 'excel-csv' : 'csv',
          autoNotifyOnException: body.autoNotifyOnException !== undefined ? Boolean(body.autoNotifyOnException) : true,
          defaultAccountManagerName: (body.defaultAccountManagerName || db.settings.defaultAccountManagerName || 'Priya Nair')
            .trim()
            .slice(0, 120),
          defaultAccountManagerEmail:
            defaultManagerEmail || db.settings.defaultAccountManagerEmail || 'priya.nair@northstarops.io',
        };
        return db.settings;
      });

      return res.json({ settings });
    } catch (err) {
      console.error('Settings update error:', err);
      return res.status(500).json({ error: 'Failed to update workspace preferences.' });
    }
  },
);

app.post(
  '/api/workspace/reset',
  requireAuth,
  requireRoles(['Admin', 'Finance Manager']),
  async (_req, res) => {
    try {
      const snapshot = await resetWorkspaceDatabase();
      return res.json(snapshot);
    } catch (err) {
      console.error('Workspace reset error:', err);
      return res.status(500).json({ error: 'Failed to reset workspace baseline.' });
    }
  },
);

async function startServer() {
  await getDatabase();

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BackOffice AI server running at http://0.0.0.0:${PORT}`);
  });
}

startServer();
