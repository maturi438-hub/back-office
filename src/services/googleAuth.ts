import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

export const SCOPES = [
  'https://www.googleapis.com/auth/drive',
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/drive.readonly',
  'https://www.googleapis.com/auth/spreadsheets',
  'https://www.googleapis.com/auth/spreadsheets.readonly',
  'https://www.googleapis.com/auth/gmail.send',
] as const;

export const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);

const provider = new GoogleAuthProvider();
SCOPES.forEach((scope) => provider.addScope(scope));

let isSigningIn = false;
// Strictly in-memory OAuth access token cache (never stored in localStorage/sessionStorage)
let cachedAccessToken: string | null = null;

export const initAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void,
  onFirebaseUser?: (user: User | null) => void,
) => {
  return onAuthStateChanged(auth, (user: User | null) => {
    onFirebaseUser?.(user);
    if (user) {
      if (cachedAccessToken) {
        onAuthSuccess?.(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        onAuthFailure?.();
      }
    } else {
      cachedAccessToken = null;
      onAuthFailure?.();
    }
  });
};

export const googleSignIn = async (): Promise<{ user: User; accessToken: string } | null> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Failed to obtain Google Workspace access token from sign-in.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
};

export const getAccessToken = (): string | null => cachedAccessToken;

export const clearAccessToken = () => {
  cachedAccessToken = null;
};

export const googleSignOut = async () => {
  cachedAccessToken = null;
  await auth.signOut();
};

export interface DriveSpreadsheetFile {
  id: string;
  name: string;
  modifiedTime?: string;
  webViewLink?: string;
}

export interface SheetTabMeta {
  sheetId: number;
  title: string;
  rowCount?: number;
  columnCount?: number;
}

async function fetchGoogleApi<T>(url: string, token: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });

  if (res.status === 401) {
    cachedAccessToken = null;
    throw new Error('AUTH_EXPIRED');
  }

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error?.message || `Google API request failed (${res.status})`);
  }
  return data as T;
}

export async function listSpreadsheets(token: string, queryText = ''): Promise<DriveSpreadsheetFile[]> {
  const qParts = [
    "mimeType='application/vnd.google-apps.spreadsheet'",
    'trashed=false',
  ];
  if (queryText.trim()) {
    const escaped = queryText.trim().replace(/'/g, "\\'");
    qParts.push(`name contains '${escaped}'`);
  }
  const params = new URLSearchParams({
    q: qParts.join(' and '),
    fields: 'files(id,name,modifiedTime,webViewLink)',
    orderBy: 'modifiedTime desc',
    pageSize: '25',
  });
  const data = await fetchGoogleApi<{ files?: DriveSpreadsheetFile[] }>(
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
    token,
  );
  return data.files || [];
}

export async function getSpreadsheetMetadata(
  token: string,
  spreadsheetId: string,
): Promise<{ title: string; sheets: SheetTabMeta[] }> {
  const data = await fetchGoogleApi<{
    properties?: { title?: string };
    sheets?: Array<{
      properties?: {
        sheetId?: number;
        title?: string;
        gridProperties?: { rowCount?: number; columnCount?: number };
      };
    }>;
  }>(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}?fields=properties.title,sheets.properties`,
    token,
  );

  return {
    title: data.properties?.title || 'Untitled Spreadsheet',
    sheets: (data.sheets || []).map((s, idx) => ({
      sheetId: s.properties?.sheetId ?? idx,
      title: s.properties?.title || `Sheet ${idx + 1}`,
      rowCount: s.properties?.gridProperties?.rowCount,
      columnCount: s.properties?.gridProperties?.columnCount,
    })),
  };
}

export async function readSheetValues(
  token: string,
  spreadsheetId: string,
  sheetTitle: string,
  rangeSuffix = 'A1:Z100',
): Promise<string[][]> {
  const range = `'${sheetTitle.replace(/'/g, "''")}'!${rangeSuffix}`;
  const data = await fetchGoogleApi<{ values?: string[][] }>(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}`,
    token,
  );
  return data.values || [];
}

export async function createSpreadsheet(
  token: string,
  title: string,
  tabNames: string[],
): Promise<{ spreadsheetId: string; spreadsheetUrl: string; title: string }> {
  const data = await fetchGoogleApi<{
    spreadsheetId: string;
    spreadsheetUrl: string;
    properties?: { title?: string };
  }>('https://sheets.googleapis.com/v4/spreadsheets', token, {
    method: 'POST',
    body: JSON.stringify({
      properties: { title },
      sheets: tabNames.map((tab) => ({ properties: { title: tab } })),
    }),
  });
  return {
    spreadsheetId: data.spreadsheetId,
    spreadsheetUrl: data.spreadsheetUrl,
    title: data.properties?.title || title,
  };
}

export async function writeSheetValues(
  token: string,
  spreadsheetId: string,
  sheetTitle: string,
  values: Array<Array<string | number>>,
  mode: 'overwrite' | 'append',
): Promise<{ updatedRows: number }> {
  const escapedTab = `'${sheetTitle.replace(/'/g, "''")}'`;

  if (mode === 'overwrite') {
    await fetchGoogleApi(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(`${escapedTab}!A:Z`)}:clear`,
      token,
      { method: 'POST', body: JSON.stringify({}) },
    );

    const data = await fetchGoogleApi<{ updatedRows?: number }>(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(`${escapedTab}!A1`)}?valueInputOption=USER_ENTERED`,
      token,
      {
        method: 'PUT',
        body: JSON.stringify({ values }),
      },
    );
    return { updatedRows: data.updatedRows ?? values.length };
  }

  const data = await fetchGoogleApi<{ updates?: { updatedRows?: number } }>(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(`${escapedTab}!A1`)}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({ values }),
    },
  );
  return { updatedRows: data.updates?.updatedRows ?? values.length };
}

function sanitizeMimeHeader(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

function encodeBase64UrlUtf8(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function sendGmailMessage(
  token: string,
  params: { toName?: string; toEmail: string; subject: string; body: string },
): Promise<{ id: string; threadId?: string }> {
  const cleanEmail = sanitizeMimeHeader(params.toEmail);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Recipient email address is invalid.');
  }

  const cleanName = sanitizeMimeHeader(params.toName || '').replace(/["<>]/g, '');
  const toHeader = cleanName ? `"${cleanName}" <${cleanEmail}>` : cleanEmail;
  const cleanSubject = sanitizeMimeHeader(params.subject);

  const mimeLines = [
    `To: ${toHeader}`,
    `Subject: ${cleanSubject}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: 8bit',
    '',
    params.body,
  ];
  const raw = encodeBase64UrlUtf8(mimeLines.join('\r\n'));

  return fetchGoogleApi<{ id: string; threadId?: string }>(
    'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
    token,
    {
      method: 'POST',
      body: JSON.stringify({ raw }),
    },
  );
}
