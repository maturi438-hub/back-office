import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { Request, Response, NextFunction } from 'express';
import type { SessionUser, UserRole } from '../src/types.ts';

function loadConfiguredFirebaseProjectIds(): string[] {
  const ids = new Set<string>(['gen-lang-client-0919771612']);
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8')) as { projectId?: string };
    if (parsed.projectId) {
      ids.add(parsed.projectId);
    }
  } catch {
    // Fallback to default project ID if config file cannot be read
  }
  return Array.from(ids);
}

const ALLOWED_FIREBASE_PROJECT_IDS = loadConfiguredFirebaseProjectIds();
const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_SECONDS = 60 * 60 * 12; // 12 hours

interface TokenPayload extends SessionUser {
  iat: number;
  exp: number;
}

export interface AuthenticatedRequest extends Request {
  sessionUser?: SessionUser;
}

let cachedCerts: { certs: Record<string, string>; expiresAt: number } | null = null;

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function base64UrlDecodeToBuffer(input: string): Buffer {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((input.length + 3) % 4);
  return Buffer.from(padded, 'base64');
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') {
    return false;
  }
  const [, salt, hexHash] = parts;
  const expected = Buffer.from(hexHash, 'hex');
  const derived = crypto.scryptSync(password, salt, 64);
  if (expected.length !== derived.length) {
    return false;
  }
  return crypto.timingSafeEqual(expected, derived);
}

export function createSessionToken(user: SessionUser): string {
  const now = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload: TokenPayload = {
    name: user.name,
    email: user.email,
    initials: user.initials,
    role: user.role,
    organization: user.organization,
    iat: now,
    exp: now + TOKEN_TTL_SECONDS,
  };
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const signingInput = `${header}.${encodedPayload}`;
  const signature = base64UrlEncode(
    crypto.createHmac('sha256', SESSION_SECRET).update(signingInput).digest(),
  );
  return `${signingInput}.${signature}`;
}

export function verifySessionToken(token: string): SessionUser | null {
  const segments = token.split('.');
  if (segments.length !== 3) {
    return null;
  }
  const [headerB64, payloadB64, sigB64] = segments;
  const signingInput = `${headerB64}.${payloadB64}`;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(signingInput).digest();
  let actualSig: Buffer;
  try {
    actualSig = base64UrlDecodeToBuffer(sigB64);
  } catch {
    return null;
  }
  if (expectedSig.length !== actualSig.length || !crypto.timingSafeEqual(expectedSig, actualSig)) {
    return null;
  }

  try {
    const parsed = JSON.parse(base64UrlDecodeToBuffer(payloadB64).toString('utf8')) as TokenPayload;
    const now = Math.floor(Date.now() / 1000);
    if (!parsed.email || !parsed.exp || parsed.exp < now) {
      return null;
    }
    return {
      name: parsed.name,
      email: parsed.email,
      initials: parsed.initials,
      role: parsed.role,
      organization: parsed.organization,
    };
  } catch {
    return null;
  }
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required. Please sign in to continue.' });
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const user = verifySessionToken(token);
  if (!user) {
    return res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
  }
  req.sessionUser = user;
  next();
}

export function requireRoles(allowedRoles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const user = req.sessionUser;
    if (!user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    if (!allowedRoles.includes(user.role)) {
      return res.status(403).json({
        error: `Insufficient permissions. Requires one of: ${allowedRoles.join(', ')}.`,
      });
    }
    next();
  };
}

async function getFirebasePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (cachedCerts && cachedCerts.expiresAt > now) {
    return cachedCerts.certs;
  }
  const response = await fetch(GOOGLE_CERTS_URL);
  if (!response.ok) {
    throw new Error('Failed to fetch Firebase authentication certificates.');
  }
  const cacheControl = response.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
  const maxAgeSeconds = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  const certs = (await response.json()) as Record<string, string>;
  cachedCerts = {
    certs,
    expiresAt: now + maxAgeSeconds * 1000,
  };
  return certs;
}

export interface VerifiedFirebaseUser {
  email: string;
  name: string;
}

export async function verifyFirebaseIdToken(idToken: string): Promise<VerifiedFirebaseUser> {
  const segments = idToken.split('.');
  if (segments.length !== 3) {
    throw new Error('Invalid Firebase ID token format.');
  }
  const [headerB64, payloadB64, sigB64] = segments;
  const header = JSON.parse(base64UrlDecodeToBuffer(headerB64).toString('utf8')) as {
    alg?: string;
    kid?: string;
  };
  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Unsupported Firebase token algorithm or missing key ID.');
  }

  const certs = await getFirebasePublicCerts();
  const certPem = certs[header.kid];
  if (!certPem) {
    throw new Error('Matching Firebase signing certificate not found.');
  }

  const verified = crypto.verify(
    'RSA-SHA256',
    Buffer.from(`${headerB64}.${payloadB64}`),
    certPem,
    base64UrlDecodeToBuffer(sigB64),
  );
  if (!verified) {
    throw new Error('Firebase ID token signature verification failed.');
  }

  const payload = JSON.parse(base64UrlDecodeToBuffer(payloadB64).toString('utf8')) as {
    aud?: string;
    iss?: string;
    exp?: number;
    iat?: number;
    sub?: string;
    email?: string;
    name?: string;
  };
  const now = Math.floor(Date.now() / 1000);
  if (!payload.aud || !ALLOWED_FIREBASE_PROJECT_IDS.includes(payload.aud)) {
    throw new Error('Firebase token audience mismatch.');
  }
  if (payload.iss !== `https://securetoken.google.com/${payload.aud}`) {
    throw new Error('Firebase token issuer mismatch.');
  }
  if (!payload.exp || payload.exp < now) {
    throw new Error('Firebase token has expired.');
  }
  if (!payload.sub || !payload.email) {
    throw new Error('Firebase token does not contain an email identity.');
  }

  return {
    email: payload.email,
    name: payload.name || payload.email.split('@')[0],
  };
}
