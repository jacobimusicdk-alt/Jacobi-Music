import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { NextFunction, Request, Response } from 'express';
import { findUserById, upsertGoogleUser } from './db.ts';
import type { PublicUser, UserRole } from '../src/types/studio.ts';

const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

const DEFAULT_ADMIN_EMAIL = 'jacobimusicdk@gmail.com';
const FALLBACK_CERT_TTL_MS = 60 * 60 * 1000; // 1 hour
const MIN_REFRESH_INTERVAL_MS = 60 * 1000; // 1 minute
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days
const SESSION_SECRET = process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

interface FirebaseConfigFile {
  projectId?: string;
}

function loadFirebaseProjectId(): string {
  const fromEnv = process.env.FIREBASE_PROJECT_ID?.trim();
  if (fromEnv) return fromEnv;

  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    const raw = fs.readFileSync(configPath, 'utf8');
    const parsed = JSON.parse(raw) as FirebaseConfigFile;
    if (typeof parsed.projectId === 'string' && parsed.projectId.trim().length > 0) {
      return parsed.projectId.trim();
    }
  } catch (err) {
    console.error('Could not read firebase-applet-config.json:', err);
  }

  return '';
}

export const FIREBASE_PROJECT_ID = loadFirebaseProjectId();
export const ADMIN_EMAIL = (process.env.ADMIN_EMAIL?.trim() || DEFAULT_ADMIN_EMAIL).toLowerCase();

export interface VerifiedAdminUser {
  uid: string;
  userId: string | null;
  email: string;
  emailVerified: boolean;
  name: string | null;
  role: UserRole;
  isAdmin: boolean;
  authProvider: 'google' | 'email';
  dbUser: PublicUser | null;
}

export interface AdminRequest extends Request {
  adminUser?: VerifiedAdminUser;
  authUser?: VerifiedAdminUser;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  try {
    const keyBuf = Buffer.from(keyHex, 'hex');
    const derived = crypto.scryptSync(password, salt, keyBuf.length);
    if (derived.length !== keyBuf.length) return false;
    return crypto.timingSafeEqual(derived, keyBuf);
  } catch {
    return false;
  }
}

interface SessionPayload {
  sub: string;
  email: string;
  role: UserRole;
  iat: number;
  exp: number;
  typ: 'session';
}

export function createSessionToken(user: PublicUser): string {
  const nowSec = Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' }), 'utf8').toString('base64url');
  const payload: SessionPayload = {
    sub: user.id,
    email: user.email,
    role: user.role,
    iat: nowSec,
    exp: nowSec + SESSION_TTL_SECONDS,
    typ: 'session',
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(`${header}.${payloadB64}`)
    .digest('base64url');
  return `${header}.${payloadB64}.${sig}`;
}

export function verifySessionToken(token: string): VerifiedAdminUser | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [headerB64, payloadB64, sigB64] = parts;
  const header = decodeBase64UrlJson<{ alg?: unknown }>(headerB64);
  if (!header || header.alg !== 'HS256') return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(`${headerB64}.${payloadB64}`)
    .digest();
  let actualSig: Buffer;
  try {
    actualSig = Buffer.from(sigB64, 'base64url');
  } catch {
    return null;
  }
  if (actualSig.length !== expectedSig.length || !crypto.timingSafeEqual(actualSig, expectedSig)) {
    return null;
  }

  const payload = decodeBase64UrlJson<Partial<SessionPayload>>(payloadB64);
  if (!payload || payload.typ !== 'session' || typeof payload.sub !== 'string') return null;
  const nowSec = Math.floor(Date.now() / 1000);
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec) return null;

  const dbUser = findUserById(payload.sub);
  if (!dbUser || dbUser.status === 'suspended') return null;

  const isPrimaryAdmin = dbUser.email.toLowerCase() === ADMIN_EMAIL;
  const isAdmin = isPrimaryAdmin || dbUser.role === 'admin';

  return {
    uid: dbUser.id,
    userId: dbUser.id,
    email: dbUser.email,
    emailVerified: true,
    name: dbUser.display_name,
    role: isAdmin ? 'admin' : dbUser.role,
    isAdmin,
    authProvider: 'email',
    dbUser,
  };
}

let certCache: { certs: Record<string, string>; expiresAt: number; fetchedAt: number } | null =
  null;

function parseMaxAgeMs(cacheControl: string | null): number {
  if (!cacheControl) return FALLBACK_CERT_TTL_MS;
  const match = cacheControl.match(/max-age=(\d+)/i);
  if (!match) return FALLBACK_CERT_TTL_MS;
  const seconds = Number(match[1]);
  if (!Number.isFinite(seconds) || seconds <= 0) return FALLBACK_CERT_TTL_MS;
  return Math.min(Math.max(seconds * 1000, 5 * 60 * 1000), 24 * 60 * 60 * 1000);
}

async function getGooglePublicCerts(forceRefresh = false): Promise<Record<string, string>> {
  const now = Date.now();
  if (certCache && !forceRefresh && certCache.expiresAt > now) {
    return certCache.certs;
  }
  if (certCache && forceRefresh && now - certCache.fetchedAt < MIN_REFRESH_INTERVAL_MS) {
    return certCache.certs;
  }

  const res = await fetch(GOOGLE_CERTS_URL);
  if (!res.ok) {
    if (certCache) return certCache.certs;
    throw new Error(`Failed to fetch Google Firebase public keys (${res.status}).`);
  }

  const certs = (await res.json()) as Record<string, string>;
  const ttlMs = parseMaxAgeMs(res.headers.get('cache-control'));
  certCache = {
    certs,
    expiresAt: now + ttlMs,
    fetchedAt: now,
  };
  return certs;
}

function decodeBase64UrlJson<T>(segment: string): T | null {
  try {
    const json = Buffer.from(segment, 'base64url').toString('utf8');
    return JSON.parse(json) as T;
  } catch {
    return null;
  }
}

interface JwtHeader {
  alg?: unknown;
  kid?: unknown;
}

interface FirebaseJwtPayload {
  aud?: unknown;
  iss?: unknown;
  sub?: unknown;
  exp?: unknown;
  iat?: unknown;
  auth_time?: unknown;
  email?: unknown;
  email_verified?: unknown;
  name?: unknown;
}

export function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  return token.length > 20 ? token : null;
}

export async function verifyFirebaseIdToken(token: string): Promise<VerifiedAdminUser | null> {
  if (!FIREBASE_PROJECT_ID) {
    console.error('FIREBASE_PROJECT_ID is not configured; cannot verify Firebase ID token.');
    return null;
  }

  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const [headerB64, payloadB64, signatureB64] = parts;
  const header = decodeBase64UrlJson<JwtHeader>(headerB64);
  const payload = decodeBase64UrlJson<FirebaseJwtPayload>(payloadB64);

  if (!header || !payload) return null;
  if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) return null;

  let certs = await getGooglePublicCerts(false);
  let certPem = certs[header.kid];
  if (!certPem) {
    certs = await getGooglePublicCerts(true);
    certPem = certs[header.kid];
  }
  if (!certPem) return null;

  let signatureValid = false;
  try {
    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${headerB64}.${payloadB64}`);
    verifier.end();
    const signatureBuf = Buffer.from(signatureB64, 'base64url');
    signatureValid = verifier.verify(certPem, signatureBuf);
  } catch {
    return null;
  }
  if (!signatureValid) return null;

  const nowSec = Math.floor(Date.now() / 1000);
  const expectedIssuer = `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`;

  if (payload.aud !== FIREBASE_PROJECT_ID) return null;
  if (payload.iss !== expectedIssuer) return null;
  if (typeof payload.sub !== 'string' || payload.sub.length === 0 || payload.sub.length > 128) {
    return null;
  }
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec) return null;
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + 60) return null;
  if (payload.auth_time !== undefined && (typeof payload.auth_time !== 'number' || payload.auth_time > nowSec + 60)) {
    return null;
  }

  const email = typeof payload.email === 'string' ? payload.email.trim() : '';
  const emailVerified = payload.email_verified === true;
  const name = typeof payload.name === 'string' ? payload.name.trim() : null;
  const isPrimaryAdmin = emailVerified && email.toLowerCase() === ADMIN_EMAIL;

  let dbUser: PublicUser | null = null;
  if (email) {
    try {
      dbUser = upsertGoogleUser({
        firebaseUid: payload.sub,
        email,
        displayName: name,
        isPrimaryAdmin,
      });
    } catch (err) {
      console.error('Could not sync Google user to SQLite:', err);
    }
  }

  if (dbUser && dbUser.status === 'suspended') {
    return null;
  }

  const role: UserRole = isPrimaryAdmin || dbUser?.role === 'admin' ? 'admin' : dbUser?.role || 'user';
  const isAdmin = isPrimaryAdmin || (emailVerified && dbUser?.role === 'admin');

  return {
    uid: payload.sub,
    userId: dbUser?.id || null,
    email,
    emailVerified,
    name: dbUser?.display_name || name,
    role,
    isAdmin,
    authProvider: 'google',
    dbUser,
  };
}

export async function verifyAnyAuthToken(token: string): Promise<VerifiedAdminUser | null> {
  // Fast check for HS256 backend session tokens first
  const headerSegment = token.split('.')[0];
  const header = headerSegment ? decodeBase64UrlJson<{ alg?: unknown }>(headerSegment) : null;
  if (header?.alg === 'HS256') {
    return verifySessionToken(token);
  }
  return verifyFirebaseIdToken(token);
}

export async function getAdminAuthStatus(token: string | null): Promise<{
  authMode: 'hybrid';
  authenticated: boolean;
  isAdmin: boolean;
  email: string | null;
  adminEmail: string;
  role?: UserRole;
  user?: PublicUser | null;
}> {
  if (!token) {
    return {
      authMode: 'hybrid',
      authenticated: false,
      isAdmin: false,
      email: null,
      adminEmail: ADMIN_EMAIL,
      user: null,
    };
  }

  try {
    const user = await verifyAnyAuthToken(token);
    if (!user) {
      return {
        authMode: 'hybrid',
        authenticated: false,
        isAdmin: false,
        email: null,
        adminEmail: ADMIN_EMAIL,
        user: null,
      };
    }
    return {
      authMode: 'hybrid',
      authenticated: true,
      isAdmin: user.isAdmin,
      email: user.email || null,
      adminEmail: ADMIN_EMAIL,
      role: user.role,
      user: user.dbUser,
    };
  } catch {
    return {
      authMode: 'hybrid',
      authenticated: false,
      isAdmin: false,
      email: null,
      adminEmail: ADMIN_EMAIL,
      user: null,
    };
  }
}

export async function requireAuthUser(
  req: AdminRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Please sign in to continue.' });
    return;
  }

  try {
    const user = await verifyAnyAuthToken(token);
    if (!user) {
      res.status(401).json({ error: 'Invalid, expired, or suspended session. Please sign in again.' });
      return;
    }
    req.authUser = user;
    next();
  } catch (err) {
    console.error('Auth token verification failed:', err);
    res.status(401).json({ error: 'Could not verify your sign-in. Please try again.' });
  }
}

export async function requireAdmin(
  req: AdminRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Sign in as an administrator to perform this action.' });
    return;
  }

  try {
    const user = await verifyAnyAuthToken(token);
    if (!user) {
      res.status(401).json({ error: 'Invalid or expired sign-in. Please sign in again.' });
      return;
    }
    if (!user.isAdmin) {
      res.status(403).json({
        error: 'Your account does not have administrator access to Jacobi Music TV.',
      });
      return;
    }
    req.adminUser = user;
    req.authUser = user;
    next();
  } catch (err) {
    console.error('Admin token verification failed:', err);
    res.status(401).json({ error: 'Could not verify sign-in. Please try again.' });
  }
}
