import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';
import { db } from './db.ts';
import type {
  CampaignStatus,
  MarketingCampaign,
  SocialDelivery,
  SocialDeliveryStatus,
  SocialHubOverview,
  SocialPlatform,
  SocialPlatformInfo,
  SocialPost,
  SocialPostStatus,
  YouTubeChannelInfo,
} from '../src/types/studio.ts';

// ========================
// Schema Initialization (Self-Contained in SQLite)
// ========================
db.exec(`
  CREATE TABLE IF NOT EXISTS social_accounts (
    platform TEXT PRIMARY KEY CHECK(platform IN ('instagram', 'facebook', 'linkedin', 'x', 'tiktok', 'youtube')),
    connected INTEGER NOT NULL DEFAULT 0,
    auth_mode TEXT CHECK(auth_mode IN ('oauth', 'manual_token')),
    external_account_id TEXT NOT NULL DEFAULT '',
    account_name TEXT NOT NULL DEFAULT '',
    account_handle TEXT NOT NULL DEFAULT '',
    scopes TEXT NOT NULL DEFAULT '',
    access_token_enc TEXT NOT NULL DEFAULT '',
    refresh_token_enc TEXT NOT NULL DEFAULT '',
    token_expires_at TEXT,
    last_verified_at TEXT,
    last_error TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS marketing_campaigns (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    objective TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft', 'active', 'paused', 'completed')),
    platforms_json TEXT NOT NULL DEFAULT '[]',
    start_date TEXT,
    end_date TEXT,
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS social_posts (
    id TEXT PRIMARY KEY,
    campaign_id TEXT,
    source_post_id TEXT,
    title TEXT NOT NULL,
    caption TEXT NOT NULL DEFAULT '',
    platform_captions_json TEXT NOT NULL DEFAULT '{}',
    hashtags_json TEXT NOT NULL DEFAULT '[]',
    media_url TEXT NOT NULL DEFAULT '',
    media_type TEXT NOT NULL DEFAULT 'none' CHECK(media_type IN ('none', 'image', 'video')),
    link_url TEXT NOT NULL DEFAULT '',
    platforms_json TEXT NOT NULL DEFAULT '[]',
    youtube_title TEXT NOT NULL DEFAULT '',
    youtube_description TEXT NOT NULL DEFAULT '',
    youtube_tags_json TEXT NOT NULL DEFAULT '[]',
    youtube_privacy TEXT NOT NULL DEFAULT 'private' CHECK(youtube_privacy IN ('public', 'unlisted', 'private')),
    youtube_category_id TEXT NOT NULL DEFAULT '10',
    status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft', 'scheduled', 'publishing', 'published', 'partial', 'failed')),
    scheduled_for TEXT,
    published_at TEXT,
    created_by TEXT NOT NULL DEFAULT 'admin',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (campaign_id) REFERENCES marketing_campaigns(id) ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS social_deliveries (
    id TEXT PRIMARY KEY,
    social_post_id TEXT NOT NULL,
    platform TEXT NOT NULL CHECK(platform IN ('instagram', 'facebook', 'linkedin', 'x', 'tiktok', 'youtube')),
    status TEXT NOT NULL DEFAULT 'queued' CHECK(status IN ('queued', 'publishing', 'published', 'failed', 'needs_connection')),
    remote_post_id TEXT NOT NULL DEFAULT '',
    remote_url TEXT NOT NULL DEFAULT '',
    http_status INTEGER,
    error_message TEXT NOT NULL DEFAULT '',
    attempt_count INTEGER NOT NULL DEFAULT 0,
    published_at TEXT,
    updated_at TEXT NOT NULL,
    UNIQUE(social_post_id, platform),
    FOREIGN KEY (social_post_id) REFERENCES social_posts(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_social_posts_status_sched ON social_posts(status, scheduled_for);
  CREATE INDEX IF NOT EXISTS idx_social_deliveries_post ON social_deliveries(social_post_id);
`);

// ========================
// Constants & Platform Definitions
// ========================
export const ALL_SOCIAL_PLATFORMS: SocialPlatform[] = [
  'instagram',
  'facebook',
  'linkedin',
  'x',
  'tiktok',
  'youtube',
];

export const SOCIAL_OAUTH_CALLBACK_PATH = '/auth/social/callback';
export const SOCIAL_STATE_COOKIE_NAME = 'social_oauth_state_nonce';

const PLATFORM_META: Record<
  SocialPlatform,
  {
    label: string;
    maxCaptionLength: number;
    supportsVideo: boolean;
    supportsImage: boolean;
    requiredEnvVars: string[];
  }
> = {
  instagram: {
    label: 'Instagram',
    maxCaptionLength: 2200,
    supportsVideo: true,
    supportsImage: true,
    requiredEnvVars: ['META_APP_ID', 'META_APP_SECRET'],
  },
  facebook: {
    label: 'Facebook',
    maxCaptionLength: 5000,
    supportsVideo: true,
    supportsImage: true,
    requiredEnvVars: ['META_APP_ID', 'META_APP_SECRET'],
  },
  linkedin: {
    label: 'LinkedIn',
    maxCaptionLength: 3000,
    supportsVideo: true,
    supportsImage: true,
    requiredEnvVars: ['LINKEDIN_CLIENT_ID', 'LINKEDIN_CLIENT_SECRET'],
  },
  x: {
    label: 'X (Twitter)',
    maxCaptionLength: 280,
    supportsVideo: false,
    supportsImage: false,
    requiredEnvVars: ['X_CLIENT_ID', 'X_CLIENT_SECRET'],
  },
  tiktok: {
    label: 'TikTok',
    maxCaptionLength: 2200,
    supportsVideo: true,
    supportsImage: false,
    requiredEnvVars: ['TIKTOK_CLIENT_KEY', 'TIKTOK_CLIENT_SECRET'],
  },
  youtube: {
    label: 'YouTube',
    maxCaptionLength: 5000,
    supportsVideo: true,
    supportsImage: false,
    requiredEnvVars: ['YOUTUBE_CLIENT_ID', 'YOUTUBE_CLIENT_SECRET'],
  },
};

export function isSocialPlatform(val: string): val is SocialPlatform {
  return ALL_SOCIAL_PLATFORMS.includes(val as SocialPlatform);
}

// ========================
// AES-256-GCM Token Encryption at Rest
// ========================
const globalCryptoStore = globalThis as typeof globalThis & {
  __jacobiSocialTokenKey?: Buffer;
};

function getTokenEncryptionKey(): Buffer {
  if (globalCryptoStore.__jacobiSocialTokenKey) {
    return globalCryptoStore.__jacobiSocialTokenKey;
  }
  const seed =
    process.env['SOCIAL_TOKEN_KEY']?.trim() ||
    process.env['SESSION_SECRET']?.trim() ||
    crypto.randomBytes(32).toString('hex');
  const key = crypto.createHash('sha256').update(seed, 'utf8').digest();
  globalCryptoStore.__jacobiSocialTokenKey = key;
  return key;
}

function encryptToken(plaintext: string): string {
  if (!plaintext) return '';
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getTokenEncryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('base64url')}.${tag.toString('base64url')}.${encrypted.toString('base64url')}`;
}

function decryptToken(payload: string): string {
  if (!payload || !payload.includes('.')) return '';
  const [ivB64, tagB64, dataB64] = payload.split('.');
  if (!ivB64 || !tagB64 || !dataB64) return '';
  try {
    const iv = Buffer.from(ivB64, 'base64url');
    const tag = Buffer.from(tagB64, 'base64url');
    const encrypted = Buffer.from(dataB64, 'base64url');
    const decipher = crypto.createDecipheriv('aes-256-gcm', getTokenEncryptionKey(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8');
  } catch {
    return '';
  }
}

// ========================
// APP_URL & Browser-Bound OAuth CSRF State Store
// ========================
export function getAppUrl(): string {
  const raw = process.env['APP_URL']?.trim() || 'http://localhost:3000';
  return raw.replace(/\/+$/, '');
}

export function getSocialCallbackUrl(): string {
  return `${getAppUrl()}${SOCIAL_OAUTH_CALLBACK_PATH}`;
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

interface PendingSocialOAuthState {
  platform: SocialPlatform;
  nonceHash: string;
  codeVerifier: string;
  expiresAt: number;
}

const globalOAuthStore = globalThis as typeof globalThis & {
  __jacobiSocialOAuthStates?: Map<string, PendingSocialOAuthState>;
};
const pendingOAuthStates = (globalOAuthStore.__jacobiSocialOAuthStates ??= new Map());
const STATE_TTL_MS = 10 * 60 * 1000;
const MAX_STATES = 500;

export function isPlatformEnvConfigured(platform: SocialPlatform): boolean {
  const vars = PLATFORM_META[platform].requiredEnvVars;
  return vars.every((v) => Boolean(process.env[v]?.trim()));
}

function generatePkcePair(): { verifier: string; challenge: string } {
  const verifier = crypto.randomBytes(32).toString('base64url');
  const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');
  return { verifier, challenge };
}

export function createSocialOAuthUrl(platform: SocialPlatform): {
  url: string;
  nonce: string;
} {
  if (!isPlatformEnvConfigured(platform)) {
    const missing = PLATFORM_META[platform].requiredEnvVars.filter((v) => !process.env[v]?.trim());
    throw new Error(
      `Missing environment variable(s) in Settings > Secrets: ${missing.join(', ')}.`
    );
  }

  const now = Date.now();
  for (const [k, entry] of pendingOAuthStates.entries()) {
    if (entry.expiresAt <= now) pendingOAuthStates.delete(k);
  }
  while (pendingOAuthStates.size >= MAX_STATES) {
    const oldest = pendingOAuthStates.keys().next().value;
    if (!oldest) break;
    pendingOAuthStates.delete(oldest);
  }

  const state = crypto.randomBytes(32).toString('hex');
  const nonce = crypto.randomBytes(32).toString('hex');
  const pkce = generatePkcePair();
  const redirectUri = getSocialCallbackUrl();

  pendingOAuthStates.set(state, {
    platform,
    nonceHash: sha256Hex(nonce),
    codeVerifier: pkce.verifier,
    expiresAt: now + STATE_TTL_MS,
  });

  if (platform === 'youtube') {
    const params = new URLSearchParams({
      client_id: process.env['YOUTUBE_CLIENT_ID']!.trim(),
      redirect_uri: redirectUri,
      response_type: 'code',
      access_type: 'offline',
      prompt: 'consent',
      scope: [
        'https://www.googleapis.com/auth/youtube.upload',
        'https://www.googleapis.com/auth/youtube.readonly',
      ].join(' '),
      state,
    });
    return { url: `https://accounts.google.com/o/oauth2/v2/auth?${params}`, nonce };
  }

  if (platform === 'instagram' || platform === 'facebook') {
    const params = new URLSearchParams({
      client_id: process.env['META_APP_ID']!.trim(),
      redirect_uri: redirectUri,
      response_type: 'code',
      scope:
        platform === 'instagram'
          ? 'pages_show_list,pages_read_engagement,instagram_basic,instagram_content_publish'
          : 'pages_show_list,pages_read_engagement,pages_manage_posts',
      state,
    });
    return { url: `https://www.facebook.com/v21.0/dialog/oauth?${params}`, nonce };
  }

  if (platform === 'linkedin') {
    const params = new URLSearchParams({
      response_type: 'code',
      client_id: process.env['LINKEDIN_CLIENT_ID']!.trim(),
      redirect_uri: redirectUri,
      scope: 'openid profile w_member_social',
      state,
    });
    return { url: `https://www.linkedin.com/oauth/v2/authorization?${params}`, nonce };
  }

  if (platform === 'x') {
    const params = new URLSearchParams({
      response_type: 'code',
      client_id: process.env['X_CLIENT_ID']!.trim(),
      redirect_uri: redirectUri,
      scope: 'tweet.read tweet.write users.read offline.access',
      state,
      code_challenge: pkce.challenge,
      code_challenge_method: 'S256',
    });
    return { url: `https://twitter.com/i/oauth2/authorize?${params}`, nonce };
  }

  // TikTok
  const params = new URLSearchParams({
    client_key: process.env['TIKTOK_CLIENT_KEY']!.trim(),
    response_type: 'code',
    scope: 'user.info.basic,video.publish,video.upload',
    redirect_uri: redirectUri,
    state,
    code_challenge: pkce.challenge,
    code_challenge_method: 'S256',
  });
  return { url: `https://www.tiktok.com/v2/auth/authorize/?${params}`, nonce };
}

export async function handleSocialOAuthCallback(input: {
  state?: string;
  code?: string;
  cookieNonce?: string;
  error?: string;
}): Promise<{ ok: boolean; platform?: SocialPlatform; error?: string }> {
  if (input.error) {
    return { ok: false, error: `Authorization declined: ${input.error}` };
  }
  if (!input.state || !input.cookieNonce || !input.code) {
    return { ok: false, error: 'Missing OAuth state, nonce cookie, or authorization code.' };
  }

  const entry = pendingOAuthStates.get(input.state);
  if (!entry) {
    return { ok: false, error: 'OAuth state is invalid or expired. Please try connecting again.' };
  }
  pendingOAuthStates.delete(input.state); // Single-use

  if (entry.expiresAt <= Date.now()) {
    return { ok: false, error: 'OAuth session expired. Please try again.' };
  }

  const expectedBuf = Buffer.from(entry.nonceHash, 'utf8');
  const actualBuf = Buffer.from(sha256Hex(input.cookieNonce), 'utf8');
  if (expectedBuf.length !== actualBuf.length || !crypto.timingSafeEqual(expectedBuf, actualBuf)) {
    return { ok: false, error: 'OAuth browser verification failed (CSRF check).' };
  }

  const redirectUri = getSocialCallbackUrl();
  const { platform, codeVerifier } = entry;

  try {
    if (platform === 'youtube') {
      const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code: input.code,
          client_id: process.env['YOUTUBE_CLIENT_ID']!.trim(),
          client_secret: process.env['YOUTUBE_CLIENT_SECRET']!.trim(),
          redirect_uri: redirectUri,
          grant_type: 'authorization_code',
        }),
      });
      const tokenData = (await tokenRes.json().catch(() => ({}))) as Record<string, unknown>;
      if (!tokenRes.ok || typeof tokenData.access_token !== 'string') {
        throw new Error(String(tokenData.error_description || tokenData.error || 'YouTube token exchange failed.'));
      }

      const accessToken = tokenData.access_token;
      const refreshToken = typeof tokenData.refresh_token === 'string' ? tokenData.refresh_token : '';
      const expiresAt = new Date(Date.now() + Number(tokenData.expires_in || 3600) * 1000).toISOString();

      let channelId = '';
      let channelTitle = 'YouTube Channel';
      let customUrl = '';
      const chRes = await fetch(
        'https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true',
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      if (chRes.ok) {
        const chData = (await chRes.json().catch(() => ({}))) as {
          items?: Array<{ id?: string; snippet?: { title?: string; customUrl?: string } }>;
        };
        const item = chData.items?.[0];
        if (item) {
          channelId = item.id || '';
          channelTitle = item.snippet?.title || channelTitle;
          customUrl = item.snippet?.customUrl || '';
        }
      }

      saveSocialAccountTokens({
        platform: 'youtube',
        authMode: 'oauth',
        externalAccountId: channelId,
        accountName: channelTitle,
        accountHandle: customUrl,
        scopes: String(tokenData.scope || ''),
        accessToken,
        refreshToken,
        tokenExpiresAt: expiresAt,
      });
      return { ok: true, platform };
    }

    if (platform === 'facebook' || platform === 'instagram') {
      const tokenUrl = new URL('https://graph.facebook.com/v21.0/oauth/access_token');
      tokenUrl.searchParams.set('client_id', process.env['META_APP_ID']!.trim());
      tokenUrl.searchParams.set('client_secret', process.env['META_APP_SECRET']!.trim());
      tokenUrl.searchParams.set('redirect_uri', redirectUri);
      tokenUrl.searchParams.set('code', input.code);

      const tokenRes = await fetch(tokenUrl.toString());
      const tokenData = (await tokenRes.json().catch(() => ({}))) as Record<string, unknown>;
      if (!tokenRes.ok || typeof tokenData.access_token !== 'string') {
        throw new Error(String((tokenData.error as { message?: string } | undefined)?.message || 'Meta token exchange failed.'));
      }

      let accessToken = tokenData.access_token;
      const expiresAt = new Date(Date.now() + Number(tokenData.expires_in || 5184000) * 1000).toISOString();

      // Upgrade to long-lived user token when available
      const llUrl = new URL('https://graph.facebook.com/v21.0/oauth/access_token');
      llUrl.searchParams.set('grant_type', 'fb_exchange_token');
      llUrl.searchParams.set('client_id', process.env['META_APP_ID']!.trim());
      llUrl.searchParams.set('client_secret', process.env['META_APP_SECRET']!.trim());
      llUrl.searchParams.set('fb_exchange_token', accessToken);
      const llRes = await fetch(llUrl.toString());
      if (llRes.ok) {
        const llData = (await llRes.json().catch(() => ({}))) as Record<string, unknown>;
        if (typeof llData.access_token === 'string') accessToken = llData.access_token;
      }

      // Resolve Page / Instagram Business Account
      const pagesRes = await fetch(
        `https://graph.facebook.com/v21.0/me/accounts?fields=id,name,access_token,instagram_business_account{id,username,name}&access_token=${encodeURIComponent(accessToken)}`
      );
      const pagesData = (await pagesRes.json().catch(() => ({}))) as {
        data?: Array<{
          id?: string;
          name?: string;
          access_token?: string;
          instagram_business_account?: { id?: string; username?: string; name?: string };
        }>;
      };
      const firstPage = pagesData.data?.[0];

      if (platform === 'facebook' && firstPage?.id) {
        saveSocialAccountTokens({
          platform: 'facebook',
          authMode: 'oauth',
          externalAccountId: firstPage.id,
          accountName: firstPage.name || 'Facebook Page',
          accountHandle: firstPage.name || '',
          scopes: 'pages_manage_posts',
          accessToken: firstPage.access_token || accessToken,
          refreshToken: '',
          tokenExpiresAt: expiresAt,
        });
      } else if (platform === 'instagram' && firstPage?.instagram_business_account?.id) {
        const ig = firstPage.instagram_business_account;
        saveSocialAccountTokens({
          platform: 'instagram',
          authMode: 'oauth',
          externalAccountId: ig.id!,
          accountName: ig.name || ig.username || 'Instagram Business',
          accountHandle: ig.username ? `@${ig.username}` : '',
          scopes: 'instagram_content_publish',
          accessToken: firstPage.access_token || accessToken,
          refreshToken: '',
          tokenExpiresAt: expiresAt,
        });
      } else {
        saveSocialAccountTokens({
          platform,
          authMode: 'oauth',
          externalAccountId: firstPage?.id || '',
          accountName: firstPage?.name || `Meta ${platform}`,
          accountHandle: '',
          scopes: '',
          accessToken,
          refreshToken: '',
          tokenExpiresAt: expiresAt,
        });
      }
      return { ok: true, platform };
    }

    if (platform === 'linkedin') {
      const tokenRes = await fetch('https://www.linkedin.com/oauth/v2/accessToken', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          code: input.code,
          redirect_uri: redirectUri,
          client_id: process.env['LINKEDIN_CLIENT_ID']!.trim(),
          client_secret: process.env['LINKEDIN_CLIENT_SECRET']!.trim(),
        }),
      });
      const tokenData = (await tokenRes.json().catch(() => ({}))) as Record<string, unknown>;
      if (!tokenRes.ok || typeof tokenData.access_token !== 'string') {
        throw new Error(String(tokenData.error_description || 'LinkedIn token exchange failed.'));
      }
      const accessToken = tokenData.access_token;
      const refreshToken = typeof tokenData.refresh_token === 'string' ? tokenData.refresh_token : '';
      const expiresAt = new Date(Date.now() + Number(tokenData.expires_in || 5184000) * 1000).toISOString();

      let personUrn = '';
      let displayName = 'LinkedIn Member';
      const meRes = await fetch('https://api.linkedin.com/v2/userinfo', {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (meRes.ok) {
        const me = (await meRes.json().catch(() => ({}))) as Record<string, unknown>;
        if (typeof me.sub === 'string') personUrn = `urn:li:person:${me.sub}`;
        if (typeof me.name === 'string') displayName = me.name;
      }

      saveSocialAccountTokens({
        platform: 'linkedin',
        authMode: 'oauth',
        externalAccountId: personUrn,
        accountName: displayName,
        accountHandle: '',
        scopes: String(tokenData.scope || ''),
        accessToken,
        refreshToken,
        tokenExpiresAt: expiresAt,
      });
      return { ok: true, platform };
    }

    if (platform === 'x') {
      const basicAuth = Buffer.from(
        `${process.env['X_CLIENT_ID']!.trim()}:${process.env['X_CLIENT_SECRET']!.trim()}`
      ).toString('base64');
      const tokenRes = await fetch('https://api.twitter.com/2/oauth2/token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Authorization: `Basic ${basicAuth}`,
        },
        body: new URLSearchParams({
          code: input.code,
          grant_type: 'authorization_code',
          redirect_uri: redirectUri,
          code_verifier: codeVerifier,
        }),
      });
      const tokenData = (await tokenRes.json().catch(() => ({}))) as Record<string, unknown>;
      if (!tokenRes.ok || typeof tokenData.access_token !== 'string') {
        throw new Error(String(tokenData.error_description || 'X token exchange failed.'));
      }
      const accessToken = tokenData.access_token;
      const refreshToken = typeof tokenData.refresh_token === 'string' ? tokenData.refresh_token : '';
      const expiresAt = new Date(Date.now() + Number(tokenData.expires_in || 7200) * 1000).toISOString();

      let xId = '';
      let xName = 'X Account';
      let xHandle = '';
      const meRes = await fetch('https://api.twitter.com/2/users/me', {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (meRes.ok) {
        const meData = (await meRes.json().catch(() => ({}))) as {
          data?: { id?: string; name?: string; username?: string };
        };
        if (meData.data) {
          xId = meData.data.id || '';
          xName = meData.data.name || xName;
          xHandle = meData.data.username ? `@${meData.data.username}` : '';
        }
      }

      saveSocialAccountTokens({
        platform: 'x',
        authMode: 'oauth',
        externalAccountId: xId,
        accountName: xName,
        accountHandle: xHandle,
        scopes: String(tokenData.scope || ''),
        accessToken,
        refreshToken,
        tokenExpiresAt: expiresAt,
      });
      return { ok: true, platform };
    }

    // TikTok
    const tokenRes = await fetch('https://open.tiktokapis.com/v2/oauth/token/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_key: process.env['TIKTOK_CLIENT_KEY']!.trim(),
        client_secret: process.env['TIKTOK_CLIENT_SECRET']!.trim(),
        code: input.code,
        grant_type: 'authorization_code',
        redirect_uri: redirectUri,
        code_verifier: codeVerifier,
      }),
    });
    const tokenData = (await tokenRes.json().catch(() => ({}))) as Record<string, unknown>;
    if (!tokenRes.ok || typeof tokenData.access_token !== 'string') {
      throw new Error(String(tokenData.error_description || 'TikTok token exchange failed.'));
    }
    const accessToken = tokenData.access_token;
    const refreshToken = typeof tokenData.refresh_token === 'string' ? tokenData.refresh_token : '';
    const openId = typeof tokenData.open_id === 'string' ? tokenData.open_id : '';
    const expiresAt = new Date(Date.now() + Number(tokenData.expires_in || 86400) * 1000).toISOString();

    saveSocialAccountTokens({
      platform: 'tiktok',
      authMode: 'oauth',
      externalAccountId: openId,
      accountName: 'TikTok Creator',
      accountHandle: openId ? `open_id:${openId.slice(0, 8)}` : '',
      scopes: String(tokenData.scope || ''),
      accessToken,
      refreshToken,
      tokenExpiresAt: expiresAt,
    });
    return { ok: true, platform };
  } catch (err) {
    return {
      ok: false,
      platform,
      error: err instanceof Error ? err.message : 'OAuth token exchange failed.',
    };
  }
}

export function renderSocialOAuthCallbackHtml(
  success: boolean,
  platform?: SocialPlatform,
  errorMessage?: string
): string {
  const payload = success
    ? { type: 'SOCIAL_OAUTH_SUCCESS', platform }
    : { type: 'SOCIAL_OAUTH_ERROR', platform, error: errorMessage || 'Connection failed' };
  const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
  const statusText = success
    ? `${platform ? PLATFORM_META[platform].label : 'Account'} connected. This window will close automatically.`
    : `Could not connect: ${errorMessage || 'Authentication failed'}. You can close this window.`;

  return `<!doctype html>
<html>
  <head><meta charset="utf-8" /><title>Social Connection</title></head>
  <body style="font-family:system-ui,sans-serif;padding:2rem;text-align:center;background:#F6F2EA;color:#1D2C47;">
    <script>
      (function () {
        var msg = ${safeJson};
        if (window.opener) {
          window.opener.postMessage(msg, window.location.origin);
          window.close();
        } else {
          window.location.href = '/admin?tab=marketing';
        }
      })();
    </script>
    <p>${statusText.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</p>
  </body>
</html>`;
}

// ========================
// Social Account Storage Helpers
// ========================
export function saveSocialAccountTokens(input: {
  platform: SocialPlatform;
  authMode: 'oauth' | 'manual_token';
  externalAccountId: string;
  accountName: string;
  accountHandle?: string;
  scopes?: string;
  accessToken: string;
  refreshToken?: string;
  tokenExpiresAt?: string | null;
}): SocialPlatformInfo {
  const now = new Date().toISOString();
  const existing = db
    .prepare('SELECT refresh_token_enc FROM social_accounts WHERE platform = ?')
    .get(input.platform) as { refresh_token_enc?: string } | undefined;

  const accessEnc = encryptToken(input.accessToken.trim());
  const refreshEnc = input.refreshToken
    ? encryptToken(input.refreshToken.trim())
    : existing?.refresh_token_enc || '';

  db.prepare(
    `INSERT INTO social_accounts (
      platform, connected, auth_mode, external_account_id, account_name, account_handle,
      scopes, access_token_enc, refresh_token_enc, token_expires_at, last_verified_at, last_error, updated_at
    ) VALUES (?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', ?)
    ON CONFLICT(platform) DO UPDATE SET
      connected = 1,
      auth_mode = excluded.auth_mode,
      external_account_id = excluded.external_account_id,
      account_name = excluded.account_name,
      account_handle = excluded.account_handle,
      scopes = excluded.scopes,
      access_token_enc = excluded.access_token_enc,
      refresh_token_enc = excluded.refresh_token_enc,
      token_expires_at = excluded.token_expires_at,
      last_verified_at = excluded.last_verified_at,
      last_error = '',
      updated_at = excluded.updated_at`
  ).run(
    input.platform,
    input.authMode,
    input.externalAccountId.trim().slice(0, 200),
    input.accountName.trim().slice(0, 140),
    (input.accountHandle || '').trim().slice(0, 140),
    (input.scopes || '').trim().slice(0, 400),
    accessEnc,
    refreshEnc,
    input.tokenExpiresAt || null,
    now,
    now
  );

  return getSocialPlatformInfo(input.platform);
}

export function disconnectSocialAccount(platform: SocialPlatform): void {
  const now = new Date().toISOString();
  db.prepare(
    `DELETE FROM social_accounts WHERE platform = ?`
  ).run(platform);
  void now;
}

interface InternalSocialAccount {
  platform: SocialPlatform;
  connected: boolean;
  auth_mode: 'oauth' | 'manual_token' | null;
  external_account_id: string;
  account_name: string;
  account_handle: string;
  scopes: string;
  access_token: string;
  refresh_token: string;
  token_expires_at: string | null;
  last_verified_at: string | null;
  last_error: string;
  updated_at: string | null;
}

function getInternalSocialAccount(platform: SocialPlatform): InternalSocialAccount | null {
  const row = db.prepare('SELECT * FROM social_accounts WHERE platform = ?').get(platform) as
    | Record<string, unknown>
    | undefined;
  if (!row || Number(row.connected) !== 1) return null;
  return {
    platform,
    connected: true,
    auth_mode: (row.auth_mode === 'manual_token' ? 'manual_token' : 'oauth') as 'oauth' | 'manual_token',
    external_account_id: String(row.external_account_id || ''),
    account_name: String(row.account_name || ''),
    account_handle: String(row.account_handle || ''),
    scopes: String(row.scopes || ''),
    access_token: decryptToken(String(row.access_token_enc || '')),
    refresh_token: decryptToken(String(row.refresh_token_enc || '')),
    token_expires_at: row.token_expires_at ? String(row.token_expires_at) : null,
    last_verified_at: row.last_verified_at ? String(row.last_verified_at) : null,
    last_error: String(row.last_error || ''),
    updated_at: row.updated_at ? String(row.updated_at) : null,
  };
}

export function getSocialPlatformInfo(platform: SocialPlatform): SocialPlatformInfo {
  const meta = PLATFORM_META[platform];
  const row = db.prepare('SELECT * FROM social_accounts WHERE platform = ?').get(platform) as
    | Record<string, unknown>
    | undefined;
  const connected = Boolean(row && Number(row.connected) === 1 && row.access_token_enc);
  return {
    platform,
    label: meta.label,
    max_caption_length: meta.maxCaptionLength,
    supports_video: meta.supportsVideo,
    supports_image: meta.supportsImage,
    env_configured: isPlatformEnvConfigured(platform),
    required_env_vars: meta.requiredEnvVars,
    connected,
    account_name: connected ? String(row?.account_name || meta.label) : '',
    account_handle: connected ? String(row?.account_handle || '') : '',
    external_account_id: connected ? String(row?.external_account_id || '') : '',
    auth_mode: connected ? ((row?.auth_mode === 'manual_token' ? 'manual_token' : 'oauth')) : null,
    token_expires_at: connected && row?.token_expires_at ? String(row.token_expires_at) : null,
    last_verified_at: connected && row?.last_verified_at ? String(row.last_verified_at) : null,
    last_error: row ? String(row.last_error || '') : '',
    scopes: connected ? String(row?.scopes || '') : '',
    updated_at: row?.updated_at ? String(row.updated_at) : null,
    has_refresh_token: Boolean(connected && row?.refresh_token_enc),
  };
}

export function getAllSocialPlatformsInfo(): SocialPlatformInfo[] {
  return ALL_SOCIAL_PLATFORMS.map(getSocialPlatformInfo);
}

// ========================
// Automatic Token Refresh
// ========================
async function getFreshAccessToken(account: InternalSocialAccount): Promise<string> {
  const isExpiring =
    account.token_expires_at &&
    new Date(account.token_expires_at).getTime() - Date.now() < 2 * 60 * 1000;

  if (!isExpiring || !account.refresh_token) {
    return account.access_token;
  }

  try {
    if (account.platform === 'youtube' && isPlatformEnvConfigured('youtube')) {
      const res = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'refresh_token',
          refresh_token: account.refresh_token,
          client_id: process.env['YOUTUBE_CLIENT_ID']!.trim(),
          client_secret: process.env['YOUTUBE_CLIENT_SECRET']!.trim(),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (res.ok && typeof data.access_token === 'string') {
        const expiresAt = new Date(Date.now() + Number(data.expires_in || 3600) * 1000).toISOString();
        saveSocialAccountTokens({
          platform: 'youtube',
          authMode: 'oauth',
          externalAccountId: account.external_account_id,
          accountName: account.account_name,
          accountHandle: account.account_handle,
          scopes: account.scopes,
          accessToken: data.access_token,
          refreshToken: account.refresh_token,
          tokenExpiresAt: expiresAt,
        });
        return data.access_token;
      }
    }

    if (account.platform === 'x' && isPlatformEnvConfigured('x')) {
      const basicAuth = Buffer.from(
        `${process.env['X_CLIENT_ID']!.trim()}:${process.env['X_CLIENT_SECRET']!.trim()}`
      ).toString('base64');
      const res = await fetch('https://api.twitter.com/2/oauth2/token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Authorization: `Basic ${basicAuth}`,
        },
        body: new URLSearchParams({
          grant_type: 'refresh_token',
          refresh_token: account.refresh_token,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (res.ok && typeof data.access_token === 'string') {
        const expiresAt = new Date(Date.now() + Number(data.expires_in || 7200) * 1000).toISOString();
        saveSocialAccountTokens({
          platform: 'x',
          authMode: 'oauth',
          externalAccountId: account.external_account_id,
          accountName: account.account_name,
          accountHandle: account.account_handle,
          scopes: account.scopes,
          accessToken: data.access_token,
          refreshToken: typeof data.refresh_token === 'string' ? data.refresh_token : account.refresh_token,
          tokenExpiresAt: expiresAt,
        });
        return data.access_token;
      }
    }

    if (account.platform === 'tiktok' && isPlatformEnvConfigured('tiktok')) {
      const res = await fetch('https://open.tiktokapis.com/v2/oauth/token/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_key: process.env['TIKTOK_CLIENT_KEY']!.trim(),
          client_secret: process.env['TIKTOK_CLIENT_SECRET']!.trim(),
          grant_type: 'refresh_token',
          refresh_token: account.refresh_token,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (res.ok && typeof data.access_token === 'string') {
        const expiresAt = new Date(Date.now() + Number(data.expires_in || 86400) * 1000).toISOString();
        saveSocialAccountTokens({
          platform: 'tiktok',
          authMode: 'oauth',
          externalAccountId: account.external_account_id,
          accountName: account.account_name,
          accountHandle: account.account_handle,
          scopes: account.scopes,
          accessToken: data.access_token,
          refreshToken: typeof data.refresh_token === 'string' ? data.refresh_token : account.refresh_token,
          tokenExpiresAt: expiresAt,
        });
        return data.access_token;
      }
    }
  } catch (err) {
    console.error(`Token refresh failed for ${account.platform}:`, err);
  }

  return account.access_token;
}

// ========================
// Campaigns & Social Posts CRUD
// ========================
function safeParseJson<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string' || !raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function mapCampaign(row: Record<string, unknown>): MarketingCampaign {
  return {
    id: String(row.id),
    name: String(row.name),
    objective: String(row.objective || ''),
    status: (['draft', 'active', 'paused', 'completed'].includes(String(row.status))
      ? String(row.status)
      : 'draft') as CampaignStatus,
    platforms: safeParseJson<SocialPlatform[]>(row.platforms_json, []).filter(isSocialPlatform),
    start_date: row.start_date ? String(row.start_date) : null,
    end_date: row.end_date ? String(row.end_date) : null,
    notes: String(row.notes || ''),
    post_count: Number(row.post_count ?? 0),
    published_count: Number(row.published_count ?? 0),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

function mapDelivery(row: Record<string, unknown>): SocialDelivery {
  return {
    id: String(row.id),
    social_post_id: String(row.social_post_id),
    platform: String(row.platform) as SocialPlatform,
    status: String(row.status) as SocialDeliveryStatus,
    remote_post_id: String(row.remote_post_id || ''),
    remote_url: String(row.remote_url || ''),
    http_status: row.http_status === null || row.http_status === undefined ? null : Number(row.http_status),
    error_message: String(row.error_message || ''),
    attempt_count: Number(row.attempt_count || 0),
    published_at: row.published_at ? String(row.published_at) : null,
    updated_at: String(row.updated_at),
  };
}

function getDeliveriesForPost(postId: string): SocialDelivery[] {
  const rows = db
    .prepare('SELECT * FROM social_deliveries WHERE social_post_id = ? ORDER BY platform ASC')
    .all(postId) as Record<string, unknown>[];
  return rows.map(mapDelivery);
}

function mapSocialPost(row: Record<string, unknown>): SocialPost {
  const id = String(row.id);
  return {
    id,
    campaign_id: row.campaign_id ? String(row.campaign_id) : null,
    source_post_id: row.source_post_id ? String(row.source_post_id) : null,
    title: String(row.title),
    caption: String(row.caption || ''),
    platform_captions: safeParseJson<Partial<Record<SocialPlatform, string>>>(
      row.platform_captions_json,
      {}
    ),
    hashtags: safeParseJson<string[]>(row.hashtags_json, []),
    media_url: String(row.media_url || ''),
    media_type: (['none', 'image', 'video'].includes(String(row.media_type))
      ? String(row.media_type)
      : 'none') as 'none' | 'image' | 'video',
    link_url: String(row.link_url || ''),
    platforms: safeParseJson<SocialPlatform[]>(row.platforms_json, []).filter(isSocialPlatform),
    youtube_title: String(row.youtube_title || ''),
    youtube_description: String(row.youtube_description || ''),
    youtube_tags: safeParseJson<string[]>(row.youtube_tags_json, []),
    youtube_privacy: (['public', 'unlisted', 'private'].includes(String(row.youtube_privacy))
      ? String(row.youtube_privacy)
      : 'private') as 'public' | 'unlisted' | 'private',
    youtube_category_id: String(row.youtube_category_id || '10'),
    status: String(row.status) as SocialPostStatus,
    scheduled_for: row.scheduled_for ? String(row.scheduled_for) : null,
    published_at: row.published_at ? String(row.published_at) : null,
    deliveries: getDeliveriesForPost(id),
    created_by: String(row.created_by || 'admin'),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

export function listCampaigns(): MarketingCampaign[] {
  const rows = db
    .prepare(
      `SELECT c.*,
              (SELECT COUNT(*) FROM social_posts sp WHERE sp.campaign_id = c.id) AS post_count,
              (SELECT COUNT(*) FROM social_posts sp WHERE sp.campaign_id = c.id AND sp.status = 'published') AS published_count
       FROM marketing_campaigns c
       ORDER BY c.updated_at DESC`
    )
    .all() as Record<string, unknown>[];
  return rows.map(mapCampaign);
}

export function createCampaign(input: {
  name: string;
  objective?: string;
  status?: CampaignStatus;
  platforms?: SocialPlatform[];
  start_date?: string | null;
  end_date?: string | null;
  notes?: string;
}): MarketingCampaign {
  const id = `cmp_${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  const platforms = (input.platforms || []).filter(isSocialPlatform);
  db.prepare(
    `INSERT INTO marketing_campaigns (id, name, objective, status, platforms_json, start_date, end_date, notes, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    input.name.trim().slice(0, 140),
    (input.objective || '').trim().slice(0, 300),
    input.status || 'draft',
    JSON.stringify(platforms),
    input.start_date || null,
    input.end_date || null,
    (input.notes || '').trim().slice(0, 1200),
    now,
    now
  );
  const row = db.prepare('SELECT * FROM marketing_campaigns WHERE id = ?').get(id) as Record<string, unknown>;
  return mapCampaign({ ...row, post_count: 0, published_count: 0 });
}

export function updateCampaign(
  id: string,
  input: Partial<{
    name: string;
    objective: string;
    status: CampaignStatus;
    platforms: SocialPlatform[];
    start_date: string | null;
    end_date: string | null;
    notes: string;
  }>
): MarketingCampaign | null {
  const current = db.prepare('SELECT * FROM marketing_campaigns WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined;
  if (!current) return null;
  const now = new Date().toISOString();
  const name = input.name !== undefined ? input.name.trim().slice(0, 140) : String(current.name);
  const objective = input.objective !== undefined ? input.objective.trim().slice(0, 300) : String(current.objective);
  const status = input.status ?? String(current.status);
  const platforms = input.platforms
    ? JSON.stringify(input.platforms.filter(isSocialPlatform))
    : String(current.platforms_json);
  const startDate = input.start_date !== undefined ? input.start_date : (current.start_date ? String(current.start_date) : null);
  const endDate = input.end_date !== undefined ? input.end_date : (current.end_date ? String(current.end_date) : null);
  const notes = input.notes !== undefined ? input.notes.trim().slice(0, 1200) : String(current.notes);

  db.prepare(
    `UPDATE marketing_campaigns
     SET name = ?, objective = ?, status = ?, platforms_json = ?, start_date = ?, end_date = ?, notes = ?, updated_at = ?
     WHERE id = ?`
  ).run(name, objective, status, platforms, startDate, endDate, notes, now, id);
  return listCampaigns().find((c) => c.id === id) || null;
}

export function deleteCampaign(id: string): boolean {
  return db.prepare('DELETE FROM marketing_campaigns WHERE id = ?').run(id).changes > 0;
}

export function listSocialPosts(options?: { status?: string; campaignId?: string; platform?: string }): SocialPost[] {
  const clauses: string[] = [];
  const params: unknown[] = [];

  if (options?.status && options.status !== 'all') {
    clauses.push('status = ?');
    params.push(options.status);
  }
  if (options?.campaignId) {
    clauses.push('campaign_id = ?');
    params.push(options.campaignId);
  }
  const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = db
    .prepare(`SELECT * FROM social_posts ${where} ORDER BY COALESCE(scheduled_for, created_at) DESC LIMIT 200`)
    .all(...params) as Record<string, unknown>[];

  const mapped = rows.map(mapSocialPost);
  if (options?.platform && isSocialPlatform(options.platform)) {
    return mapped.filter((p) => p.platforms.includes(options.platform as SocialPlatform));
  }
  return mapped;
}

export function getSocialPostById(id: string): SocialPost | null {
  const row = db.prepare('SELECT * FROM social_posts WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined;
  return row ? mapSocialPost(row) : null;
}

function ensureDeliveryRows(postId: string, platforms: SocialPlatform[]): void {
  const now = new Date().toISOString();
  const stmt = db.prepare(
    `INSERT INTO social_deliveries (id, social_post_id, platform, status, remote_post_id, remote_url, http_status, error_message, attempt_count, published_at, updated_at)
     VALUES (?, ?, ?, 'queued', '', '', NULL, '', 0, NULL, ?)
     ON CONFLICT(social_post_id, platform) DO NOTHING`
  );
  for (const p of platforms) {
    stmt.run(`sdl_${crypto.randomUUID()}`, postId, p, now);
  }
}

export function createSocialPost(input: {
  campaign_id?: string | null;
  source_post_id?: string | null;
  title: string;
  caption: string;
  platform_captions?: Partial<Record<SocialPlatform, string>>;
  hashtags?: string[];
  media_url?: string;
  media_type?: 'none' | 'image' | 'video';
  link_url?: string;
  platforms: SocialPlatform[];
  youtube_title?: string;
  youtube_description?: string;
  youtube_tags?: string[];
  youtube_privacy?: 'public' | 'unlisted' | 'private';
  youtube_category_id?: string;
  status?: 'draft' | 'scheduled';
  scheduled_for?: string | null;
  created_by?: string;
}): SocialPost {
  const id = `soc_${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  const platforms = Array.from(new Set(input.platforms.filter(isSocialPlatform)));
  const status: SocialPostStatus =
    input.status === 'scheduled' && input.scheduled_for ? 'scheduled' : 'draft';

  db.prepare(
    `INSERT INTO social_posts (
      id, campaign_id, source_post_id, title, caption, platform_captions_json, hashtags_json,
      media_url, media_type, link_url, platforms_json,
      youtube_title, youtube_description, youtube_tags_json, youtube_privacy, youtube_category_id,
      status, scheduled_for, published_at, created_by, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?)`
  ).run(
    id,
    input.campaign_id || null,
    input.source_post_id || null,
    input.title.trim().slice(0, 180),
    input.caption.trim().slice(0, 5000),
    JSON.stringify(input.platform_captions || {}),
    JSON.stringify((input.hashtags || []).map((t) => t.replace(/^#/, '').trim()).filter(Boolean).slice(0, 30)),
    (input.media_url || '').trim().slice(0, 1000),
    input.media_type || 'none',
    (input.link_url || '').trim().slice(0, 1000),
    JSON.stringify(platforms),
    (input.youtube_title || input.title).trim().slice(0, 100),
    (input.youtube_description || input.caption).trim().slice(0, 5000),
    JSON.stringify((input.youtube_tags || []).slice(0, 30)),
    input.youtube_privacy || 'private',
    input.youtube_category_id || '10',
    status,
    input.scheduled_for || null,
    input.created_by || 'admin',
    now,
    now
  );

  ensureDeliveryRows(id, platforms);
  return getSocialPostById(id)!;
}

export function deleteSocialPost(id: string): boolean {
  return db.prepare('DELETE FROM social_posts WHERE id = ?').run(id).changes > 0;
}

export function getSocialHubOverview(): SocialHubOverview {
  const platforms = getAllSocialPlatformsInfo();
  const count = (sql: string): number => {
    const row = db.prepare(sql).get() as { c?: number } | undefined;
    return Number(row?.c ?? 0);
  };
  return {
    callback_url: getSocialCallbackUrl(),
    connected_count: platforms.filter((p) => p.connected).length,
    total_platforms: platforms.length,
    queued_posts: count("SELECT COUNT(*) AS c FROM social_posts WHERE status IN ('draft', 'scheduled')"),
    published_deliveries: count("SELECT COUNT(*) AS c FROM social_deliveries WHERE status = 'published'"),
    failed_deliveries: count("SELECT COUNT(*) AS c FROM social_deliveries WHERE status IN ('failed', 'needs_connection')"),
    active_campaigns: count("SELECT COUNT(*) AS c FROM marketing_campaigns WHERE status = 'active'"),
    youtube_uploads: count("SELECT COUNT(*) AS c FROM social_deliveries WHERE platform = 'youtube' AND status = 'published'"),
    platforms,
  };
}

// ========================
// Direct Platform Publishing Engine (NO Make.com / n8n / Zapier / Buffer!)
// ========================
function buildCaptionForPlatform(post: SocialPost, platform: SocialPlatform): string {
  const override = post.platform_captions[platform]?.trim();
  const base = override || post.caption.trim();
  const tags =
    post.hashtags.length > 0
      ? '\n\n' + post.hashtags.map((t) => `#${t.replace(/^#/, '')}`).join(' ')
      : '';
  const link = post.link_url && !base.includes(post.link_url) ? `\n\n${post.link_url}` : '';
  const maxLen = PLATFORM_META[platform].maxCaptionLength;
  const full = `${base}${platform === 'x' ? '' : tags}${link}`.trim();
  if (full.length <= maxLen) return full;
  return `${full.slice(0, maxLen - 1)}…`;
}

function toPublicMediaUrl(mediaUrl: string): string {
  if (!mediaUrl) return '';
  if (mediaUrl.startsWith('http://') || mediaUrl.startsWith('https://')) return mediaUrl;
  if (mediaUrl.startsWith('/')) return `${getAppUrl()}${mediaUrl}`;
  return '';
}

function resolveLocalVideoPath(mediaUrl: string): string | null {
  if (!mediaUrl.startsWith('/uploads/videos/')) return null;
  const filename = mediaUrl.slice('/uploads/videos/'.length);
  if (!/^[a-zA-Z0-9._-]+$/.test(filename)) return null;
  const baseDir = path.resolve(process.cwd(), 'uploads', 'videos');
  const resolved = path.resolve(baseDir, filename);
  if (!resolved.startsWith(baseDir + path.sep) || !fs.existsSync(resolved)) return null;
  return resolved;
}

interface PublishOutcome {
  status: SocialDeliveryStatus;
  remotePostId?: string;
  remoteUrl?: string;
  httpStatus?: number | null;
  errorMessage?: string;
}

async function publishToInstagram(post: SocialPost, account: InternalSocialAccount, token: string): Promise<PublishOutcome> {
  if (!account.external_account_id) {
    return { status: 'failed', errorMessage: 'Missing Instagram Business Account ID on connected Meta account.' };
  }
  const publicMedia = toPublicMediaUrl(post.media_url);
  if (!publicMedia) {
    return { status: 'failed', errorMessage: 'Instagram requires a public image or video URL to publish.' };
  }

  const caption = buildCaptionForPlatform(post, 'instagram');
  const createBody =
    post.media_type === 'video'
      ? { media_type: 'REELS', video_url: publicMedia, caption, access_token: token }
      : { image_url: publicMedia, caption, access_token: token };

  const cRes = await fetch(
    `https://graph.facebook.com/v21.0/${encodeURIComponent(account.external_account_id)}/media`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(createBody),
    }
  );
  const cData = (await cRes.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };
  if (!cRes.ok || !cData.id) {
    return {
      status: 'failed',
      httpStatus: cRes.status,
      errorMessage: cData.error?.message || `Instagram container creation failed (${cRes.status}).`,
    };
  }

  const pRes = await fetch(
    `https://graph.facebook.com/v21.0/${encodeURIComponent(account.external_account_id)}/media_publish`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ creation_id: cData.id, access_token: token }),
    }
  );
  const pData = (await pRes.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };
  if (!pRes.ok || !pData.id) {
    return {
      status: 'failed',
      httpStatus: pRes.status,
      errorMessage: pData.error?.message || `Instagram publish failed (${pRes.status}).`,
    };
  }
  return {
    status: 'published',
    httpStatus: pRes.status,
    remotePostId: pData.id,
    remoteUrl: `https://www.instagram.com/${account.account_handle.replace(/^@/, '') || ''}`,
  };
}

async function publishToFacebook(post: SocialPost, account: InternalSocialAccount, token: string): Promise<PublishOutcome> {
  if (!account.external_account_id) {
    return { status: 'failed', errorMessage: 'Missing Facebook Page ID on connected account.' };
  }
  const message = buildCaptionForPlatform(post, 'facebook');
  const publicMedia = toPublicMediaUrl(post.media_url);
  const isPhoto = post.media_type === 'image' && Boolean(publicMedia);
  const endpoint = isPhoto
    ? `https://graph.facebook.com/v21.0/${encodeURIComponent(account.external_account_id)}/photos`
    : `https://graph.facebook.com/v21.0/${encodeURIComponent(account.external_account_id)}/feed`;
  const payload = isPhoto
    ? { url: publicMedia, caption: message, access_token: token }
    : { message, ...(post.link_url ? { link: post.link_url } : {}), access_token: token };

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as {
    id?: string;
    post_id?: string;
    error?: { message?: string };
  };
  if (!res.ok || (!data.id && !data.post_id)) {
    return {
      status: 'failed',
      httpStatus: res.status,
      errorMessage: data.error?.message || `Facebook publish failed (${res.status}).`,
    };
  }
  const remoteId = data.post_id || data.id || '';
  return {
    status: 'published',
    httpStatus: res.status,
    remotePostId: remoteId,
    remoteUrl: `https://www.facebook.com/${remoteId}`,
  };
}

async function publishToLinkedIn(post: SocialPost, account: InternalSocialAccount, token: string): Promise<PublishOutcome> {
  if (!account.external_account_id) {
    return { status: 'failed', errorMessage: 'Missing LinkedIn author URN (e.g. urn:li:person:...).' };
  }
  const commentary = buildCaptionForPlatform(post, 'linkedin');
  const body = {
    author: account.external_account_id,
    commentary,
    visibility: 'PUBLIC',
    distribution: {
      feedDistribution: 'MAIN_FEED',
      targetEntities: [],
      thirdPartyDistributionChannels: [],
    },
    lifecycleState: 'PUBLISHED',
    isReshareDisabledByAuthor: false,
  };
  const res = await fetch('https://api.linkedin.com/rest/posts', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'X-Restli-Protocol-Version': '2.0.0',
      'LinkedIn-Version': '202401',
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    return {
      status: 'failed',
      httpStatus: res.status,
      errorMessage: errText.slice(0, 240) || `LinkedIn publish failed (${res.status}).`,
    };
  }
  const remoteId = res.headers.get('x-restli-id') || '';
  return {
    status: 'published',
    httpStatus: res.status,
    remotePostId: remoteId,
    remoteUrl: remoteId ? `https://www.linkedin.com/feed/update/${encodeURIComponent(remoteId)}` : 'https://www.linkedin.com/feed/',
  };
}

async function publishToX(post: SocialPost, _account: InternalSocialAccount, token: string): Promise<PublishOutcome> {
  const text = buildCaptionForPlatform(post, 'x');
  const res = await fetch('https://api.twitter.com/2/tweets', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ text }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    data?: { id?: string };
    detail?: string;
    title?: string;
  };
  if (!res.ok || !data.data?.id) {
    return {
      status: 'failed',
      httpStatus: res.status,
      errorMessage: data.detail || data.title || `X publish failed (${res.status}).`,
    };
  }
  return {
    status: 'published',
    httpStatus: res.status,
    remotePostId: data.data.id,
    remoteUrl: `https://x.com/i/web/status/${data.data.id}`,
  };
}

async function publishToTikTok(post: SocialPost, _account: InternalSocialAccount, token: string): Promise<PublishOutcome> {
  const publicVideo = toPublicMediaUrl(post.media_url);
  if (post.media_type !== 'video' || !publicVideo) {
    return { status: 'failed', errorMessage: 'TikTok requires a video upload or public MP4 video URL.' };
  }
  const caption = buildCaptionForPlatform(post, 'tiktok');
  const res = await fetch('https://open.tiktokapis.com/v2/post/publish/video/init/', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json; charset=UTF-8',
    },
    body: JSON.stringify({
      post_info: {
        title: caption.slice(0, 150),
        privacy_level: 'SELF_ONLY',
        disable_duet: false,
        disable_comment: false,
        disable_stitch: false,
      },
      source_info: {
        source: 'PULL_FROM_URL',
        video_url: publicVideo,
      },
    }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    data?: { publish_id?: string };
    error?: { message?: string; code?: string };
  };
  if (!res.ok || !data.data?.publish_id) {
    return {
      status: 'failed',
      httpStatus: res.status,
      errorMessage: data.error?.message || `TikTok publish failed (${res.status}).`,
    };
  }
  return {
    status: 'published',
    httpStatus: res.status,
    remotePostId: data.data.publish_id,
    remoteUrl: 'https://www.tiktok.com/creator-center/content',
  };
}

async function publishToYouTube(post: SocialPost, _account: InternalSocialAccount, token: string): Promise<PublishOutcome> {
  const localPath = resolveLocalVideoPath(post.media_url);
  if (!localPath) {
    return {
      status: 'failed',
      errorMessage: 'YouTube upload requires a video uploaded in the YouTube Studio uploader (.mp4, .mov, .webm).',
    };
  }

  const stat = fs.statSync(localPath);
  const ext = path.extname(localPath).toLowerCase();
  const mime =
    ext === '.mov' ? 'video/quicktime' : ext === '.webm' ? 'video/webm' : 'video/mp4';

  const metadata = {
    snippet: {
      title: (post.youtube_title || post.title).slice(0, 100),
      description: (post.youtube_description || post.caption).slice(0, 5000),
      tags: post.youtube_tags.length > 0 ? post.youtube_tags.slice(0, 30) : post.hashtags.slice(0, 30),
      categoryId: post.youtube_category_id || '10',
    },
    status: {
      privacyStatus: post.youtube_privacy || 'private',
      selfDeclaredMadeForKids: false,
    },
  };

  // Step 1: Initialize YouTube resumable upload session
  const initRes = await fetch(
    'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json; charset=UTF-8',
        'X-Upload-Content-Length': String(stat.size),
        'X-Upload-Content-Type': mime,
      },
      body: JSON.stringify(metadata),
    }
  );
  if (!initRes.ok) {
    const errText = await initRes.text().catch(() => '');
    return {
      status: 'failed',
      httpStatus: initRes.status,
      errorMessage: errText.slice(0, 260) || `YouTube upload init failed (${initRes.status}).`,
    };
  }

  const uploadUrl = initRes.headers.get('location');
  if (!uploadUrl) {
    return { status: 'failed', httpStatus: initRes.status, errorMessage: 'YouTube did not return an upload URL.' };
  }

  // Step 2: Stream file bytes directly to Google
  const fileBuffer = fs.readFileSync(localPath);
  const putRes = await fetch(uploadUrl, {
    method: 'PUT',
    headers: {
      'Content-Length': String(stat.size),
      'Content-Type': mime,
    },
    body: fileBuffer,
  });
  const videoData = (await putRes.json().catch(() => ({}))) as {
    id?: string;
    error?: { message?: string };
  };
  if (!putRes.ok || !videoData.id) {
    return {
      status: 'failed',
      httpStatus: putRes.status,
      errorMessage: videoData.error?.message || `YouTube video upload failed (${putRes.status}).`,
    };
  }
  return {
    status: 'published',
    httpStatus: putRes.status,
    remotePostId: videoData.id,
    remoteUrl: `https://www.youtube.com/watch?v=${videoData.id}`,
  };
}

export async function publishSocialPostNow(
  postId: string,
  onlyPlatforms?: SocialPlatform[]
): Promise<SocialPost | null> {
  const post = getSocialPostById(postId);
  if (!post) return null;

  const targetPlatforms =
    onlyPlatforms && onlyPlatforms.length > 0
      ? post.platforms.filter((p) => onlyPlatforms.includes(p))
      : post.platforms;

  if (targetPlatforms.length === 0) return post;

  ensureDeliveryRows(postId, targetPlatforms);
  const nowStart = new Date().toISOString();
  db.prepare("UPDATE social_posts SET status = 'publishing', updated_at = ? WHERE id = ?").run(
    nowStart,
    postId
  );

  for (const platform of targetPlatforms) {
    const account = getInternalSocialAccount(platform);
    const now = new Date().toISOString();

    if (!account || !account.access_token) {
      db.prepare(
        `UPDATE social_deliveries
         SET status = 'needs_connection',
             error_message = ?,
             attempt_count = attempt_count + 1,
             updated_at = ?
         WHERE social_post_id = ? AND platform = ?`
      ).run(
        `${PLATFORM_META[platform].label} is not connected yet. Connect it in Marketing Hub → Channels.`,
        now,
        postId,
        platform
      );
      continue;
    }

    db.prepare(
      `UPDATE social_deliveries
       SET status = 'publishing', attempt_count = attempt_count + 1, updated_at = ?
       WHERE social_post_id = ? AND platform = ?`
    ).run(now, postId, platform);

    let outcome: PublishOutcome;
    try {
      const freshToken = await getFreshAccessToken(account);
      switch (platform) {
        case 'instagram':
          outcome = await publishToInstagram(post, account, freshToken);
          break;
        case 'facebook':
          outcome = await publishToFacebook(post, account, freshToken);
          break;
        case 'linkedin':
          outcome = await publishToLinkedIn(post, account, freshToken);
          break;
        case 'x':
          outcome = await publishToX(post, account, freshToken);
          break;
        case 'tiktok':
          outcome = await publishToTikTok(post, account, freshToken);
          break;
        case 'youtube':
          outcome = await publishToYouTube(post, account, freshToken);
          break;
      }
    } catch (err) {
      outcome = {
        status: 'failed',
        errorMessage: err instanceof Error ? err.message : `Unexpected error publishing to ${platform}.`,
      };
    }

    const doneAt = new Date().toISOString();
    db.prepare(
      `UPDATE social_deliveries
       SET status = ?,
           remote_post_id = COALESCE(NULLIF(?, ''), remote_post_id),
           remote_url = COALESCE(NULLIF(?, ''), remote_url),
           http_status = ?,
           error_message = ?,
           published_at = CASE WHEN ? = 'published' THEN ? ELSE published_at END,
           updated_at = ?
       WHERE social_post_id = ? AND platform = ?`
    ).run(
      outcome.status,
      outcome.remotePostId || '',
      outcome.remoteUrl || '',
      outcome.httpStatus ?? null,
      outcome.errorMessage || '',
      outcome.status,
      doneAt,
      doneAt,
      postId,
      platform
    );

    if (outcome.status === 'failed') {
      db.prepare('UPDATE social_accounts SET last_error = ?, updated_at = ? WHERE platform = ?').run(
        (outcome.errorMessage || '').slice(0, 300),
        doneAt,
        platform
      );
    } else if (outcome.status === 'published') {
      db.prepare(
        "UPDATE social_accounts SET last_error = '', last_verified_at = ?, updated_at = ? WHERE platform = ?"
      ).run(doneAt, doneAt, platform);
    }
  }

  // Compute aggregate post status
  const deliveries = getDeliveriesForPost(postId);
  const pubCount = deliveries.filter((d) => d.status === 'published').length;
  const failCount = deliveries.filter(
    (d) => d.status === 'failed' || d.status === 'needs_connection'
  ).length;

  let finalStatus: SocialPostStatus = 'draft';
  if (pubCount === deliveries.length && deliveries.length > 0) finalStatus = 'published';
  else if (pubCount > 0 && failCount > 0) finalStatus = 'partial';
  else if (failCount > 0 && pubCount === 0) finalStatus = 'failed';

  const endAt = new Date().toISOString();
  db.prepare(
    `UPDATE social_posts
     SET status = ?,
         published_at = CASE WHEN ? IN ('published', 'partial') THEN COALESCE(published_at, ?) ELSE published_at END,
         updated_at = ?
     WHERE id = ?`
  ).run(finalStatus, finalStatus, endAt, endAt, postId);

  return getSocialPostById(postId);
}

// ========================
// YouTube Live Channel Info
// ========================
export async function fetchYouTubeChannelInfo(): Promise<YouTubeChannelInfo> {
  const account = getInternalSocialAccount('youtube');
  if (!account || !account.access_token) {
    return {
      connected: false,
      channel_id: '',
      title: '',
      custom_url: '',
      thumbnail_url: '',
      subscribers: '0',
      video_count: '0',
      view_count: '0',
    };
  }
  try {
    const token = await getFreshAccessToken(account);
    const res = await fetch(
      'https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&mine=true',
      { headers: { Authorization: `Bearer ${token}` } }
    );
    const data = (await res.json().catch(() => ({}))) as {
      items?: Array<{
        id?: string;
        snippet?: {
          title?: string;
          customUrl?: string;
          thumbnails?: { default?: { url?: string }; medium?: { url?: string } };
        };
        statistics?: { subscriberCount?: string; videoCount?: string; viewCount?: string };
      }>;
      error?: { message?: string };
    };
    if (!res.ok || !data.items?.[0]) {
      return {
        connected: true,
        channel_id: account.external_account_id,
        title: account.account_name,
        custom_url: account.account_handle,
        thumbnail_url: '',
        subscribers: '—',
        video_count: '—',
        view_count: '—',
        error: data.error?.message || `Could not load channel stats (${res.status}).`,
      };
    }
    const ch = data.items[0];
    return {
      connected: true,
      channel_id: ch.id || account.external_account_id,
      title: ch.snippet?.title || account.account_name,
      custom_url: ch.snippet?.customUrl || account.account_handle,
      thumbnail_url: ch.snippet?.thumbnails?.medium?.url || ch.snippet?.thumbnails?.default?.url || '',
      subscribers: ch.statistics?.subscriberCount || '0',
      video_count: ch.statistics?.videoCount || '0',
      view_count: ch.statistics?.viewCount || '0',
    };
  } catch (err) {
    return {
      connected: true,
      channel_id: account.external_account_id,
      title: account.account_name,
      custom_url: account.account_handle,
      thumbnail_url: '',
      subscribers: '—',
      video_count: '—',
      view_count: '—',
      error: err instanceof Error ? err.message : 'Failed to reach YouTube API.',
    };
  }
}

// ========================
// Optional Server-Side AI Multi-Platform Copy Adapter
// ========================
export async function generateSocialPlatformCaptions(input: {
  topic: string;
  link_url?: string;
  tone?: string;
}): Promise<{
  hashtags: string[];
  captions: Partial<Record<SocialPlatform, string>>;
  youtube_title: string;
  youtube_description: string;
}> {
  const apiKey = process.env['GEMINI_API_KEY']?.trim();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }

  const ai = new GoogleGenAI({ apiKey });
  const prompt = `You are the in-house social media copywriter for Jacobi Music TV (a live virtual music television channel).
Write platform-tailored social posts for the following announcement:
Topic: ${input.topic}
Tone: ${input.tone || 'Energetic, modern, music-editorial'}
Link: ${input.link_url || '(none)'}

Return ONLY valid JSON with this exact shape:
{
  "hashtags": ["JacobiMusicTV", "...up to 6 tags without #"],
  "captions": {
    "instagram": "engaging visual caption with emojis",
    "facebook": "friendly community post",
    "linkedin": "professional media/creator announcement",
    "x": "punchy post strictly under 240 characters",
    "tiktok": "short hook for TikTok video",
    "youtube": "clear description for YouTube viewers"
  },
  "youtube_title": "catchy video title under 80 chars",
  "youtube_description": "complete YouTube video description with call to action"
}`;

  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: prompt,
    config: { responseMimeType: 'application/json' },
  });
  const text = (response.text || '{}').trim();
  const parsed = JSON.parse(text) as {
    hashtags?: string[];
    captions?: Partial<Record<SocialPlatform, string>>;
    youtube_title?: string;
    youtube_description?: string;
  };
  return {
    hashtags: Array.isArray(parsed.hashtags) ? parsed.hashtags.slice(0, 10) : [],
    captions: parsed.captions || {},
    youtube_title: String(parsed.youtube_title || input.topic).slice(0, 100),
    youtube_description: String(parsed.youtube_description || input.topic).slice(0, 5000),
  };
}

// ========================
// Built-In Autopost Scheduler (Zero External Brokers)
// ========================
let schedulerStarted = false;
let schedulerBusy = false;

export function startSocialScheduler(): void {
  if (schedulerStarted) return;
  schedulerStarted = true;

  const tick = async () => {
    if (schedulerBusy) return;
    schedulerBusy = true;
    try {
      const now = new Date().toISOString();
      const dueRows = db
        .prepare(
          `SELECT id FROM social_posts
           WHERE status = 'scheduled' AND scheduled_for IS NOT NULL AND scheduled_for <= ?
           ORDER BY scheduled_for ASC LIMIT 5`
        )
        .all(now) as Array<{ id: string }>;

      for (const row of dueRows) {
        await publishSocialPostNow(row.id).catch((err) => {
          console.error(`Autopost failed for ${row.id}:`, err);
        });
      }
    } catch (err) {
      console.error('Social autopost scheduler tick failed:', err);
    } finally {
      schedulerBusy = false;
    }
  };

  const timer = setInterval(() => {
    void tick();
  }, 30_000);
  timer.unref?.();
}

export function listUploadedVideos(): Array<{ filename: string; url: string; size_bytes: number; created_at: string }> {
  const dir = path.resolve(process.cwd(), 'uploads', 'videos');
  fs.mkdirSync(dir, { recursive: true });
  return fs
    .readdirSync(dir)
    .filter((f) => /^[a-zA-Z0-9._-]+$/.test(f) && /\.(mp4|mov|webm)$/i.test(f))
    .map((filename) => {
      const full = path.join(dir, filename);
      const stat = fs.statSync(full);
      return {
        filename,
        url: `/uploads/videos/${filename}`,
        size_bytes: stat.size,
        created_at: stat.birthtime.toISOString(),
      };
    })
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}
