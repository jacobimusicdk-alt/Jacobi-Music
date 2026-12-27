import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import net from 'node:net';
import type { NextFunction, Request, Response } from 'express';
import {
  createId,
  db,
  findActiveN8nApiKeyByHash,
  getAllPosts,
  getDueScheduledPosts,
  getEnabledN8nWebhooksForEvent,
  getInternalN8nWebhookById,
  getN8nLogById,
  insertN8nLog,
  type InternalN8nWebhookRow,
} from './db.ts';
import { broadcastEvent } from './sse.ts';
import type { N8nDeliveryLog, N8nEventType, N8nScope } from '../src/types/studio.ts';

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'ip6-localhost',
  'ip6-loopback',
  'metadata.google.internal',
  'metadata.goog',
]);

function isPrivateOrBlockedIpv4(ip: string): boolean {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return true;
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  if (a >= 224) return true; // Multicast / reserved
  return false;
}

function isPrivateOrBlockedIpv6(ip: string): boolean {
  const lower = ip.toLowerCase().split('%')[0];
  if (lower === '::' || lower === '::1') return true;
  if (lower.startsWith('::ffff:')) {
    const mappedV4 = lower.slice('::ffff:'.length);
    if (net.isIPv4(mappedV4)) return isPrivateOrBlockedIpv4(mappedV4);
  }
  if (lower.startsWith('fc') || lower.startsWith('fd')) return true; // ULA
  if (lower.startsWith('fe8') || lower.startsWith('fe9') || lower.startsWith('fea') || lower.startsWith('feb')) {
    return true; // Link-local
  }
  if (lower.startsWith('ff')) return true; // Multicast
  return false;
}

function isBlockedIp(ip: string): boolean {
  const version = net.isIP(ip);
  if (version === 4) return isPrivateOrBlockedIpv4(ip);
  if (version === 6) return isPrivateOrBlockedIpv6(ip);
  return true;
}

export async function validateOutboundWebhookUrl(
  rawUrl: string
): Promise<{ ok: true; url: URL } | { ok: false; error: string }> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { ok: false, error: 'Invalid webhook URL.' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { ok: false, error: 'Webhook URL must start with https:// or http://.' };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: 'Webhook URL must not include a username or password.' };
  }

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!host || BLOCKED_HOSTNAMES.has(host) || host.endsWith('.local') || host.endsWith('.internal')) {
    return {
      ok: false,
      error: 'Webhook URL cannot point to localhost or internal network addresses.',
    };
  }

  if (net.isIP(host)) {
    if (isBlockedIp(host)) {
      return { ok: false, error: 'Webhook URL cannot point to private or local IP addresses.' };
    }
    return { ok: true, url: parsed };
  }

  try {
    const records = await dns.lookup(host, { all: true, verbatim: true });
    if (records.length === 0) {
      return { ok: false, error: 'Could not resolve the webhook host DNS address.' };
    }
    for (const rec of records) {
      if (isBlockedIp(rec.address)) {
        return {
          ok: false,
          error: 'The webhook domain resolves to a private or local address and was blocked.',
        };
      }
    }
  } catch {
    // Fail closed for SSRF safety.
    return { ok: false, error: 'Could not verify the webhook domain via DNS.' };
  }

  return { ok: true, url: parsed };
}

function buildSignature(secret: string, timestamp: string, rawBody: string): string {
  const digest = crypto
    .createHmac('sha256', secret)
    .update(`${timestamp}.${rawBody}`)
    .digest('hex');
  return `sha256=${digest}`;
}

export async function deliverToWebhook(
  webhook: InternalN8nWebhookRow,
  event: string,
  payloadObj: Record<string, unknown>
): Promise<N8nDeliveryLog> {
  const startedAt = Date.now();
  const deliveryId = createId('dlv');
  const timestamp = new Date().toISOString();
  const envelope = {
    delivery_id: deliveryId,
    event,
    timestamp,
    source: 'jacobi-music-tv',
    data: payloadObj,
  };
  const rawBody = JSON.stringify(envelope);

  const check = await validateOutboundWebhookUrl(webhook.url);
  if (!check.ok) {
    const ts = new Date().toISOString();
    db.prepare('UPDATE n8n_webhooks SET last_status = ?, last_triggered_at = ?, updated_at = ? WHERE id = ?').run(
      null,
      ts,
      ts,
      webhook.id
    );
    return insertN8nLog({
      webhook_id: webhook.id,
      webhook_name: webhook.name,
      event,
      direction: 'outbound',
      target_url: webhook.url,
      status_code: null,
      ok: false,
      duration_ms: Date.now() - startedAt,
      payload_json: rawBody,
      error_message: check.error,
    });
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'User-Agent': 'JacobiMusicTV-n8n/1.0',
    'X-Jacobi-Event': event,
    'X-Jacobi-Delivery-Id': deliveryId,
    'X-Jacobi-Timestamp': timestamp,
  };

  const effectiveSecret = webhook.signing_secret || process.env.N8N_WEBHOOK_SECRET?.trim() || '';
  if (effectiveSecret) {
    headers['X-Jacobi-Signature'] = buildSignature(effectiveSecret, timestamp, rawBody);
  }

  let statusCode: number | null = null;
  let ok = false;
  let responsePreview = '';
  let errorMessage = '';

  try {
    const res = await fetch(check.url.toString(), {
      method: 'POST',
      headers,
      body: rawBody,
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
    });
    statusCode = res.status;
    ok = res.ok;
    responsePreview = (await res.text().catch(() => '')).slice(0, 800);
    if (!res.ok) {
      errorMessage = `n8n responded with HTTP ${res.status}`;
    }
  } catch (err) {
    errorMessage =
      err instanceof Error ? err.message : 'Network error while sending to the n8n webhook.';
  }

  const ts = new Date().toISOString();
  db.prepare(
    'UPDATE n8n_webhooks SET last_status = ?, last_triggered_at = ?, updated_at = ? WHERE id = ?'
  ).run(statusCode, ts, ts, webhook.id);

  return insertN8nLog({
    webhook_id: webhook.id,
    webhook_name: webhook.name,
    event,
    direction: 'outbound',
    target_url: webhook.url,
    status_code: statusCode,
    ok,
    duration_ms: Date.now() - startedAt,
    payload_json: rawBody,
    response_preview: responsePreview,
    error_message: errorMessage,
  });
}

type StudioEventListener = (event: string, data: Record<string, unknown>) => Promise<void> | void;
const studioEventListeners = new Set<StudioEventListener>();

export function registerStudioEventListener(listener: StudioEventListener): () => void {
  studioEventListeners.add(listener);
  return () => {
    studioEventListeners.delete(listener);
  };
}

export async function dispatchN8nEvent(
  event: N8nEventType | 'news.imported',
  data: Record<string, unknown>
): Promise<void> {
  const tasks: Promise<unknown>[] = [];

  for (const listener of studioEventListeners) {
    tasks.push(Promise.resolve().then(() => listener(event, data)));
  }

  const targets = getEnabledN8nWebhooksForEvent(event as N8nEventType);
  for (const webhook of targets) {
    tasks.push(deliverToWebhook(webhook, event, data));
  }

  if (tasks.length === 0) return;
  await Promise.allSettled(tasks);
}

export async function retryN8nDelivery(logId: string): Promise<N8nDeliveryLog | null> {
  const original = getN8nLogById(logId);
  if (!original || original.direction !== 'outbound' || !original.webhook_id) return null;
  const webhook = getInternalN8nWebhookById(original.webhook_id);
  if (!webhook) return null;

  let parsedData: Record<string, unknown> = {};
  try {
    const envelope = JSON.parse(original.payload_json) as { data?: Record<string, unknown> };
    parsedData = envelope.data && typeof envelope.data === 'object' ? envelope.data : (envelope as Record<string, unknown>);
  } catch {
    parsedData = {};
  }

  return deliverToWebhook(webhook, original.event, parsedData);
}

// ========================
// API Keys for Inbound n8n Requests
// ========================
export function hashN8nApiKey(plaintextKey: string): string {
  return crypto.createHash('sha256').update(plaintextKey).digest('hex');
}

function timingSafeCompareStrings(a: string, b: string): boolean {
  const ha = crypto.createHash('sha256').update(a).digest();
  const hb = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

export function generateN8nApiKey(): { plaintext: string; prefix: string; hash: string } {
  const secretPart = crypto.randomBytes(24).toString('base64url');
  const plaintext = `jm_n8n_${secretPart}`;
  return {
    plaintext,
    prefix: `${plaintext.slice(0, 14)}…`,
    hash: hashN8nApiKey(plaintext),
  };
}

export interface N8nRequest extends Request {
  n8nKeyName?: string;
  n8nKeyId?: string | null;
  n8nScopes?: N8nScope[];
}

function extractApiKeyFromRequest(req: Request): string | null {
  const headerKey = req.headers['x-api-key'];
  if (typeof headerKey === 'string' && headerKey.trim().length > 10) {
    return headerKey.trim();
  }
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice('Bearer '.length).trim();
    if (bearer.length > 10) return bearer;
  }
  return null;
}

export function requireN8nApiKey(requiredScope: N8nScope) {
  return (req: N8nRequest, res: Response, next: NextFunction): void => {
    const presented = extractApiKeyFromRequest(req);
    if (!presented) {
      res.status(401).json({
        error: 'Missing API key. Send X-API-Key or Authorization: Bearer <your_key>.',
      });
      return;
    }

    // Optional env-configured master key
    const envKey = process.env.N8N_API_KEY?.trim();
    if (envKey && timingSafeCompareStrings(presented, envKey)) {
      req.n8nKeyName = 'ENV N8N_API_KEY';
      req.n8nKeyId = null;
      req.n8nScopes = ['posts:read', 'posts:write', 'shows:read', 'live:control'];
      next();
      return;
    }

    const keyHash = hashN8nApiKey(presented);
    const keyRecord = findActiveN8nApiKeyByHash(keyHash);
    if (!keyRecord) {
      res.status(401).json({ error: 'Invalid or revoked n8n API key.' });
      return;
    }

    if (!keyRecord.scopes.includes(requiredScope)) {
      res.status(403).json({
        error: `This API key is missing the "${requiredScope}" permission.`,
      });
      return;
    }

    db.prepare('UPDATE n8n_api_keys SET last_used_at = ? WHERE id = ?').run(
      new Date().toISOString(),
      keyRecord.id
    );

    req.n8nKeyName = keyRecord.name;
    req.n8nKeyId = keyRecord.id;
    req.n8nScopes = keyRecord.scopes;
    next();
  };
}

// ========================
// Background Scheduled-Post Publisher
// ========================
let schedulerStarted = false;

export function startPostScheduler(): void {
  if (schedulerStarted) return;
  schedulerStarted = true;

  const tick = () => {
    try {
      const now = new Date().toISOString();
      const due = getDueScheduledPosts(now);
      if (due.length === 0) return;

      const updateStmt = db.prepare(
        "UPDATE posts SET status = 'published', published_at = ?, updated_at = ? WHERE id = ? AND status = 'scheduled'"
      );

      for (const post of due) {
        const info = updateStmt.run(now, now, post.id);
        if (info.changes > 0) {
          const updatedPost = { ...post, status: 'published' as const, published_at: now, updated_at: now };
          broadcastEvent('post:incoming', updatedPost);
          void dispatchN8nEvent('post.published', { post: updatedPost, trigger: 'scheduler' });
        }
      }

      broadcastEvent('posts:published', getAllPosts({ status: 'published', limit: 200 }));
    } catch (err) {
      console.error('Post scheduler tick failed:', err);
    }
  };

  setInterval(tick, 30_000).unref?.();
}
