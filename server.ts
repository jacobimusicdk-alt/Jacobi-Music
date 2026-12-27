import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import cookieParser from 'cookie-parser';
import multer from 'multer';
import { z } from 'zod';
import {
  ADMIN_EMAIL,
  createSessionToken,
  extractBearerToken,
  getAdminAuthStatus,
  hashPassword,
  requireAdmin,
  requireAuthUser,
  verifyAnyAuthToken,
  verifyPassword,
  type AdminRequest,
} from './server/auth.ts';
import {
  castOrToggleTrackVote,
  checkVoteRateLimit,
  computeWeeklyChartRollover,
  getAvailableChartWeeks,
  getChartSnapshot,
  getTrackDetailBySlug,
  startWeeklyChartScheduler,
} from './server/chart.ts';
import {
  adminUpdateUserFields,
  buildAutoSeo,
  buildAutoTags,
  createEmailUser,
  createId,
  db,
  deleteUserById,
  ensureUniquePostSlug,
  ensureUniqueTrackSlug,
  findUserAuthByEmail,
  findUserAuthById,
  findUserById,
  getAdminAuditLogs,
  getAdminOverviewStats,
  getAllHosts,
  getAllN8nApiKeys,
  getAllN8nWebhooks,
  getAllNewsItems,
  getAllNewsSources,
  getAllPosts,
  getAllSegments,
  getAllShows,
  getAllTracks,
  getHostById,
  getHostBySlug,
  getInternalN8nWebhookById,
  getLiveState,
  getN8nWebhookById,
  getNewsItemById,
  getNewsSourceById,
  getPostById,
  getPostTaxonomySummary,
  getRecentChatMessages,
  getRecentN8nLogs,
  getSegmentById,
  getShowById,
  sanitizeHostSocialLinks,
  slugifyHostName,
  getStudioSnapshot,
  getTrackById,
  insertN8nLog,
  listUsersForAdmin,
  normalizeTags,
  recordAdminAuditLog,
  reorderTrackSegmentsByVotes,
  touchUserLastLogin,
  updateLiveState,
  updateUserPasswordHash,
  updateUserProfileFields,
} from './server/db.ts';
import { generateHostScript, generatePostDraft } from './server/gemini.ts';
import { createVideoEditorRouter } from './server/videoEditor.ts';
import {
  deliverToWebhook,
  dispatchN8nEvent,
  generateN8nApiKey,
  requireN8nApiKey,
  retryN8nDelivery,
  startPostScheduler,
  validateOutboundWebhookUrl,
  type N8nRequest,
} from './server/n8n.ts';
import {
  fetchAllEnabledNewsSources,
  fetchNewsSource,
  publishNewsItemToFeed,
  startNewsScheduler,
} from './server/news.ts';
import { buildSitemapXml, getBaseOrigin, injectSeoIntoHtml } from './server/seo.ts';
import { addSseClient, broadcastEvent } from './server/sse.ts';
import {
  getPostMatrixStats,
  scheduleMatrixDrafts,
  setupPostMatrix255025,
} from './server/postMatrix.ts';
import {
  WORKFLOW_TEMPLATES,
  checkWorkflowWebhookRateLimit,
  createWorkflow,
  deleteWorkflow,
  getAllWorkflows,
  getInternalWorkflowByWebhookSlug,
  getWorkflowById,
  getWorkflowRuns,
  rotateWorkflowWebhookSecret,
  runWorkflow,
  startWorkflowScheduler,
  updateWorkflow,
  verifyWorkflowWebhookSecret,
} from './server/workflows.ts';
import {
  SOCIAL_OAUTH_CALLBACK_PATH,
  SOCIAL_STATE_COOKIE_NAME,
  createCampaign,
  createSocialOAuthUrl,
  createSocialPost,
  deleteCampaign,
  deleteSocialPost,
  disconnectSocialAccount,
  fetchYouTubeChannelInfo,
  generateSocialPlatformCaptions,
  getAllSocialPlatformsInfo,
  getSocialHubOverview,
  handleSocialOAuthCallback,
  isSocialPlatform,
  listCampaigns,
  listSocialPosts,
  listUploadedVideos,
  publishSocialPostNow,
  renderSocialOAuthCallbackHtml,
  saveSocialAccountTokens,
  startSocialScheduler,
  updateCampaign,
} from './server/social.ts';
import {
  createCalendarItem,
  createFinanceEntry,
  createLegalRecord,
  createVideoProject,
  deleteCalendarItem,
  deleteFinanceEntry,
  deleteLegalRecord,
  deleteVideoProject,
  getDepartmentsSummary,
  listCalendarItems,
  listFinanceEntries,
  listLegalRecords,
  listVideoProjects,
  updateCalendarItem,
  updateFinanceEntry,
  updateLegalRecord,
  updateVideoProject,
} from './server/departments.ts';
import {
  createArtist,
  deleteArtist,
  getArtistDetailBySlug,
  listArtists,
  updateArtist,
} from './server/artists.ts';
import { createFilmStudioRouter } from './server/filmStudio.ts';

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

const UPLOADS_ROOT = path.resolve(process.cwd(), 'uploads');
const UPLOAD_IMAGES_DIR = path.join(UPLOADS_ROOT, 'images');
const UPLOAD_AUDIO_DIR = path.join(UPLOADS_ROOT, 'audio');
const UPLOAD_VIDEOS_DIR = path.join(UPLOADS_ROOT, 'videos');
fs.mkdirSync(UPLOAD_IMAGES_DIR, { recursive: true });
fs.mkdirSync(UPLOAD_AUDIO_DIR, { recursive: true });
fs.mkdirSync(UPLOAD_VIDEOS_DIR, { recursive: true });

// Validation helpers
function isSafeUrlOrPath(value: string): boolean {
  if (!value) return true;
  if (value.startsWith('/') && !value.startsWith('//')) return true;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

const safeUrlSchema = z
  .string()
  .max(1000)
  .refine(isSafeUrlOrPath, 'Only valid http/https URLs or local paths are allowed.');

const hostSocialLinksSchema = z
  .object({
    spotify: safeUrlSchema.optional(),
    apple_music: safeUrlSchema.optional(),
    youtube: safeUrlSchema.optional(),
    youtube_music: safeUrlSchema.optional(),
    deezer: safeUrlSchema.optional(),
    tidal: safeUrlSchema.optional(),
    amazon_music: safeUrlSchema.optional(),
    pandora: safeUrlSchema.optional(),
    soundcloud: safeUrlSchema.optional(),
    instagram: safeUrlSchema.optional(),
    facebook: safeUrlSchema.optional(),
    tiktok: safeUrlSchema.optional(),
    x: safeUrlSchema.optional(),
    linkedin: safeUrlSchema.optional(),
    website: safeUrlSchema.optional(),
  })
  .optional()
  .default({});

const hostBodySchema = z.object({
  slug: z.string().trim().max(90).optional().default(''),
  name: z.string().trim().min(1).max(120),
  role: z.string().trim().min(1).max(120),
  tagline: z.string().trim().max(180).optional().default(''),
  bio: z.string().trim().max(1200).optional().default(''),
  full_bio: z.string().trim().max(6000).optional().default(''),
  location: z.string().trim().max(140).optional().default(''),
  hometown: z.string().trim().max(140).optional().default(''),
  show_slot: z.string().trim().max(160).optional().default(''),
  specialties: z.array(z.string().trim().min(1).max(80)).max(20).optional().default([]),
  favorite_genres: z.array(z.string().trim().min(1).max(60)).max(20).optional().default([]),
  fun_facts: z.array(z.string().trim().min(1).max(280)).max(12).optional().default([]),
  catchphrase: z.string().trim().max(260).optional().default(''),
  social_links: hostSocialLinksSchema,
  email: z
    .string()
    .trim()
    .max(200)
    .refine((v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), 'Please enter a valid email address.')
    .optional()
    .default(''),
  avatar_url: safeUrlSchema.optional().default(''),
  voice_name: z.string().trim().max(180).optional().default(''),
  voice_pitch: z.number().min(0.5).max(2).optional().default(1),
  voice_rate: z.number().min(0.5).max(2).optional().default(1),
  voice_lang: z.string().trim().min(2).max(20).optional().default('en-US'),
  personality_prompt: z.string().trim().max(2000).optional().default(''),
  color: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/, 'Color must be a valid hex code (#RRGGBB).')
    .optional()
    .default('#F2A634'),
  position: z.enum(['left', 'center', 'right']).optional().default('center'),
  active: z.boolean().optional().default(true),
});

const showBodySchema = z.object({
  title: z.string().trim().min(1).max(180),
  date: z.string().trim().min(4).max(40),
  status: z.enum(['draft', 'published', 'live', 'ended']).optional().default('draft'),
});

const segmentBodySchema = z.object({
  show_id: z.string().trim().min(1),
  sort_order: z.number().int().min(0).optional(),
  type: z.enum(['intro', 'track', 'interview', 'news', 'outro']),
  host_id: z.string().trim().nullable().optional().default(null),
  script: z.string().max(4000).optional().default(''),
  duration: z.number().int().min(5).max(3600).optional().default(30),
  track_id: z.string().trim().nullable().optional().default(null),
  track_url: safeUrlSchema.optional().default(''),
});

const trackBodySchema = z.object({
  title: z.string().trim().min(1).max(160),
  artist: z.string().trim().min(1).max(160),
  slug: z.string().trim().max(140).optional(),
  genre: z.string().trim().min(1).max(40).optional().default('Indie Pop'),
  audio_url: safeUrlSchema.optional().default(''),
  cover_url: safeUrlSchema.optional().default(''),
  spotify_url: safeUrlSchema.optional().default(''),
  apple_music_url: safeUrlSchema.optional().default(''),
  youtube_url: safeUrlSchema.optional().default(''),
  soundcloud_url: safeUrlSchema.optional().default(''),
  duration: z.number().int().min(10).max(3600).optional().default(180),
});

const IMAGE_EXT_MAP: Record<string, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
  'image/gif': '.gif',
};

const AUDIO_EXT_MAP: Record<string, string> = {
  'audio/mpeg': '.mp3',
  'audio/mp3': '.mp3',
  'audio/wav': '.wav',
  'audio/x-wav': '.wav',
  'audio/ogg': '.ogg',
  'audio/mp4': '.m4a',
  'audio/x-m4a': '.m4a',
  'audio/webm': '.webm',
};

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, file, cb) => {
      if (IMAGE_EXT_MAP[file.mimetype]) {
        cb(null, UPLOAD_IMAGES_DIR);
      } else if (AUDIO_EXT_MAP[file.mimetype]) {
        cb(null, UPLOAD_AUDIO_DIR);
      } else {
        cb(new Error('Unsupported file type. Use PNG/JPG/WebP/GIF or MP3/WAV/OGG/M4A.'), '');
      }
    },
    filename: (_req, file, cb) => {
      const ext = IMAGE_EXT_MAP[file.mimetype] || AUDIO_EXT_MAP[file.mimetype] || '';
      cb(null, `${crypto.randomUUID()}${ext}`);
    },
  }),
  limits: {
    fileSize: 40 * 1024 * 1024,
  },
  fileFilter: (_req, file, cb) => {
    if (IMAGE_EXT_MAP[file.mimetype] || AUDIO_EXT_MAP[file.mimetype]) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Allowed formats: image (PNG/JPG/WebP/GIF) or audio (MP3/WAV/OGG/M4A).'));
    }
  },
});

const VIDEO_EXT_MAP: Record<string, string> = {
  'video/mp4': '.mp4',
  'video/quicktime': '.mov',
  'video/webm': '.webm',
};

const videoUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOAD_VIDEOS_DIR),
    filename: (_req, file, cb) => {
      const ext = VIDEO_EXT_MAP[file.mimetype] || '.mp4';
      cb(null, `${crypto.randomUUID()}${ext}`);
    },
  }),
  limits: {
    fileSize: 150 * 1024 * 1024,
  },
  fileFilter: (_req, file, cb) => {
    if (VIDEO_EXT_MAP[file.mimetype]) {
      cb(null, true);
    } else {
      cb(new Error('Unsupported video format. Allowed formats: MP4, MOV, WebM.'));
    }
  },
});

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '2mb' }));
app.use(cookieParser());

// Static safe serving of uploaded files with explicit path confinement
app.get('/uploads/:kind/:filename', (req: Request, res: Response) => {
  const kind = req.params.kind;
  const filename = req.params.filename;
  if (
    (kind !== 'images' && kind !== 'audio' && kind !== 'videos') ||
    !/^[a-zA-Z0-9._-]+$/.test(filename)
  ) {
    res.status(400).json({ error: 'Invalid file path.' });
    return;
  }
  const baseDir =
    kind === 'images'
      ? UPLOAD_IMAGES_DIR
      : kind === 'audio'
        ? UPLOAD_AUDIO_DIR
        : UPLOAD_VIDEOS_DIR;
  const resolved = path.resolve(baseDir, filename);
  if (!resolved.startsWith(baseDir + path.sep) || !fs.existsSync(resolved)) {
    res.status(404).json({ error: 'File not found.' });
    return;
  }
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.sendFile(resolved);
});

// ========================
// Public Health & Snapshot
// ========================
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, timestamp: new Date().toISOString() });
});

app.get('/api/snapshot', (_req, res) => {
  res.json(getStudioSnapshot());
});

// ========================
// Real-time SSE Channel
// ========================
app.get('/api/events', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  // Send immediate snapshot so newly connected viewers stay completely synced
  res.write(`event: snapshot\ndata: ${JSON.stringify(getStudioSnapshot())}\n\n`);

  const removeClient = addSseClient(res);
  req.on('close', removeClient);
});

// ========================
// User Auth (Email/Password Signup + Login + Google Sync) & Admin Backend
// ========================
const authAttempts = new Map<string, { count: number; resetAt: number }>();

function checkAuthRateLimit(key: string, maxAttempts = 15, windowMs = 60_000): boolean {
  const now = Date.now();
  const entry = authAttempts.get(key);
  if (!entry || entry.resetAt <= now) {
    authAttempts.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxAttempts) return false;
  entry.count += 1;
  return true;
}

const signupBodySchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.').max(160),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(128, 'Password is too long.'),
  display_name: z
    .string()
    .trim()
    .min(2, 'Display name must be at least 2 characters.')
    .max(80, 'Display name is too long.'),
  favorite_genre: z.string().trim().max(60).optional(),
});

const loginBodySchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.').max(160),
  password: z.string().min(1, 'Password is required.').max(128),
});

const profileUpdateSchema = z.object({
  display_name: z.string().trim().min(2).max(80).optional(),
  bio: z.string().trim().max(400).optional(),
  favorite_genre: z.string().trim().max(60).optional(),
});

const changePasswordSchema = z.object({
  current_password: z.string().min(1).max(128),
  new_password: z.string().min(8, 'New password must be at least 8 characters.').max(128),
});

const adminUserPatchSchema = z.object({
  role: z.enum(['user', 'editor', 'admin']).optional(),
  status: z.enum(['active', 'suspended']).optional(),
  display_name: z.string().trim().min(2).max(80).optional(),
});

app.post('/api/auth/signup', (req, res) => {
  const clientIp = String(req.ip || req.socket.remoteAddress || 'unknown');
  if (!checkAuthRateLimit(`signup:${clientIp}`, 10, 60_000)) {
    res.status(429).json({ error: 'Too many signup attempts. Please wait a minute.' });
    return;
  }

  const parsed = signupBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid signup data.' });
    return;
  }

  const email = parsed.data.email.toLowerCase();
  if (email === ADMIN_EMAIL) {
    res.status(403).json({
      error: 'This email is reserved for the studio owner. Please sign in with Google.',
    });
    return;
  }

  if (findUserAuthByEmail(email)) {
    res.status(409).json({ error: 'An account with this email already exists. Try signing in.' });
    return;
  }

  try {
    const passwordHash = hashPassword(parsed.data.password);
    const user = createEmailUser({
      email,
      display_name: parsed.data.display_name,
      password_hash: passwordHash,
      favorite_genre: parsed.data.favorite_genre,
    });
    const token = createSessionToken(user);
    recordAdminAuditLog({
      actor_email: user.email,
      actor_uid: user.id,
      action: 'user.signup',
      target_type: 'user',
      target_id: user.id,
      summary: `New member signed up (${user.email})`,
    });
    res.status(201).json({ token, user });
  } catch (err) {
    console.error('Signup error:', err);
    res.status(500).json({ error: 'Could not create your account right now.' });
  }
});

app.post('/api/auth/login', (req, res) => {
  const clientIp = String(req.ip || req.socket.remoteAddress || 'unknown');
  if (!checkAuthRateLimit(`login:${clientIp}`, 20, 60_000)) {
    res.status(429).json({ error: 'Too many sign-in attempts. Please wait a minute.' });
    return;
  }

  const parsed = loginBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid credentials.' });
    return;
  }

  const email = parsed.data.email.toLowerCase();
  const record = findUserAuthByEmail(email);
  if (!record || record.auth_provider !== 'email' || !record.password_hash) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  if (!verifyPassword(parsed.data.password, record.password_hash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  if (record.status === 'suspended') {
    res.status(403).json({ error: 'Your account has been suspended by an administrator.' });
    return;
  }

  touchUserLastLogin(record.id);
  const publicUser = findUserById(record.id);
  if (!publicUser) {
    res.status(500).json({ error: 'Could not load user profile.' });
    return;
  }

  const token = createSessionToken(publicUser);
  res.json({ token, user: publicUser });
});

app.post('/api/auth/sync-google', requireAuthUser, (req: AdminRequest, res) => {
  res.json({ user: req.authUser?.dbUser || null });
});

app.get('/api/auth/me', requireAuthUser, (req: AdminRequest, res) => {
  res.json({
    user: req.authUser?.dbUser || null,
    isAdmin: Boolean(req.authUser?.isAdmin),
    authProvider: req.authUser?.authProvider || 'google',
  });
});

app.put('/api/auth/me', requireAuthUser, (req: AdminRequest, res) => {
  const userId = req.authUser?.userId;
  if (!userId) {
    res.status(400).json({ error: 'User profile record not found.' });
    return;
  }
  const parsed = profileUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid profile data.' });
    return;
  }
  const updated = updateUserProfileFields(userId, parsed.data);
  if (!updated) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }
  res.json({ user: updated });
});

app.post('/api/auth/change-password', requireAuthUser, (req: AdminRequest, res) => {
  const userId = req.authUser?.userId;
  if (!userId) {
    res.status(400).json({ error: 'Password change is only available for email accounts.' });
    return;
  }
  const parsed = changePasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid password input.' });
    return;
  }
  const record = findUserAuthById(userId);
  if (!record || record.auth_provider !== 'email' || !record.password_hash) {
    res.status(400).json({ error: 'This account uses Google Sign-In and has no local password.' });
    return;
  }
  if (!verifyPassword(parsed.data.current_password, record.password_hash)) {
    res.status(401).json({ error: 'Your current password is incorrect.' });
    return;
  }
  updateUserPasswordHash(userId, hashPassword(parsed.data.new_password));
  res.json({ ok: true });
});

app.post('/api/auth/logout', (_req, res) => {
  res.json({ ok: true });
});

app.get('/api/admin/status', async (req, res) => {
  const token = extractBearerToken(req);
  const status = await getAdminAuthStatus(token);
  res.json(status);
});

app.post('/api/admin/logout', (_req, res) => {
  res.json({ ok: true });
});

app.get('/api/admin/overview', requireAdmin, (_req, res) => {
  res.json(getAdminOverviewStats());
});

app.get('/api/admin/audit-logs', requireAdmin, (req, res) => {
  const limitRaw = req.query.limit ? Number(req.query.limit) : 50;
  res.json(getAdminAuditLogs(Number.isFinite(limitRaw) ? limitRaw : 50));
});

app.get('/api/admin/users', requireAdmin, (req, res) => {
  const search = typeof req.query.search === 'string' ? req.query.search : undefined;
  const role = typeof req.query.role === 'string' ? req.query.role : undefined;
  const status = typeof req.query.status === 'string' ? req.query.status : undefined;
  res.json(listUsersForAdmin({ search, role, status, limit: 300 }));
});

app.patch('/api/admin/users/:id', requireAdmin, (req: AdminRequest, res) => {
  const targetId = String(req.params.id);
  const existing = findUserById(targetId);
  if (!existing) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  const parsed = adminUserPatchSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid user update.' });
    return;
  }

  const isTargetOwner = existing.email.toLowerCase() === ADMIN_EMAIL;
  const isSelf = req.adminUser?.userId === existing.id;

  if (isTargetOwner && (parsed.data.role && parsed.data.role !== 'admin')) {
    res.status(403).json({ error: 'The primary owner account must remain an administrator.' });
    return;
  }
  if ((isTargetOwner || isSelf) && parsed.data.status === 'suspended') {
    res.status(403).json({ error: 'You cannot suspend this administrator account.' });
    return;
  }
  if (isSelf && parsed.data.role && parsed.data.role !== 'admin') {
    res.status(403).json({ error: 'You cannot remove your own administrator role.' });
    return;
  }

  const updated = adminUpdateUserFields(targetId, parsed.data);
  if (!updated) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  recordAdminAuditLog({
    actor_email: req.adminUser?.email || 'admin',
    actor_uid: req.adminUser?.uid || '',
    action: 'user.updated',
    target_type: 'user',
    target_id: updated.id,
    summary: `Updated ${updated.email} (role: ${updated.role}, status: ${updated.status})`,
  });

  res.json(updated);
});

app.delete('/api/admin/users/:id', requireAdmin, (req: AdminRequest, res) => {
  const targetId = String(req.params.id);
  const existing = findUserById(targetId);
  if (!existing) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  if (existing.email.toLowerCase() === ADMIN_EMAIL) {
    res.status(403).json({ error: 'The primary owner account cannot be deleted.' });
    return;
  }
  if (req.adminUser?.userId === existing.id) {
    res.status(403).json({ error: 'You cannot delete your own active account.' });
    return;
  }

  deleteUserById(targetId);
  recordAdminAuditLog({
    actor_email: req.adminUser?.email || 'admin',
    actor_uid: req.adminUser?.uid || '',
    action: 'user.deleted',
    target_type: 'user',
    target_id: existing.id,
    summary: `Deleted user account ${existing.email}`,
  });

  res.json({ ok: true });
});

// ========================
// Hosts CRUD
// ========================
app.get('/api/hosts', (_req, res) => {
  res.json(getAllHosts());
});

app.get('/api/hosts/:slugOrId', (req, res) => {
  const host = getHostBySlug(String(req.params.slugOrId));
  if (!host) {
    res.status(404).json({ error: 'Host not found.' });
    return;
  }
  res.json(host);
});

app.post('/api/hosts', requireAdmin, (req, res) => {
  const parsed = hostBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid host data.' });
    return;
  }
  const d = parsed.data;
  const id = createId('host');
  const slug = slugifyHostName(d.slug || d.name) || id;
  const socialLinks = sanitizeHostSocialLinks(d.social_links);
  const ts = new Date().toISOString();
  db.prepare(`
    INSERT INTO hosts (
      id, slug, name, role, tagline, bio, full_bio, location, hometown, show_slot,
      specialties, favorite_genres, fun_facts, catchphrase, social_links, email,
      avatar_url, voice_name, voice_pitch, voice_rate, voice_lang,
      personality_prompt, color, position, active, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    slug,
    d.name,
    d.role,
    d.tagline,
    d.bio,
    d.full_bio,
    d.location,
    d.hometown,
    d.show_slot,
    JSON.stringify(d.specialties),
    JSON.stringify(d.favorite_genres),
    JSON.stringify(d.fun_facts),
    d.catchphrase,
    JSON.stringify(socialLinks),
    d.email,
    d.avatar_url,
    d.voice_name,
    d.voice_pitch,
    d.voice_rate,
    d.voice_lang,
    d.personality_prompt,
    d.color,
    d.position,
    d.active ? 1 : 0,
    ts,
    ts
  );
  const host = getHostById(id);
  broadcastEvent('hosts:changed', getAllHosts());
  res.status(201).json(host);
});

app.put('/api/hosts/:id', requireAdmin, (req, res) => {
  const existing = getHostById(String(req.params.id));
  if (!existing) {
    res.status(404).json({ error: 'Host not found.' });
    return;
  }
  const parsed = hostBodySchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid host data.' });
    return;
  }
  const d = parsed.data;
  const nextName = d.name ?? existing.name;
  const nextSlug = d.slug !== undefined ? slugifyHostName(d.slug || nextName) || existing.id : existing.slug;
  const nextSocial =
    d.social_links !== undefined ? sanitizeHostSocialLinks(d.social_links) : existing.social_links;
  const ts = new Date().toISOString();
  db.prepare(`
    UPDATE hosts
    SET slug = ?, name = ?, role = ?, tagline = ?, bio = ?, full_bio = ?, location = ?,
        hometown = ?, show_slot = ?, specialties = ?, favorite_genres = ?, fun_facts = ?,
        catchphrase = ?, social_links = ?, email = ?, avatar_url = ?, voice_name = ?,
        voice_pitch = ?, voice_rate = ?, voice_lang = ?, personality_prompt = ?, color = ?,
        position = ?, active = ?, updated_at = ?
    WHERE id = ?
  `).run(
    nextSlug,
    nextName,
    d.role ?? existing.role,
    d.tagline ?? existing.tagline,
    d.bio ?? existing.bio,
    d.full_bio ?? existing.full_bio,
    d.location ?? existing.location,
    d.hometown ?? existing.hometown,
    d.show_slot ?? existing.show_slot,
    JSON.stringify(d.specialties ?? existing.specialties),
    JSON.stringify(d.favorite_genres ?? existing.favorite_genres),
    JSON.stringify(d.fun_facts ?? existing.fun_facts),
    d.catchphrase ?? existing.catchphrase,
    JSON.stringify(nextSocial),
    d.email ?? existing.email,
    d.avatar_url ?? existing.avatar_url,
    d.voice_name ?? existing.voice_name,
    d.voice_pitch ?? existing.voice_pitch,
    d.voice_rate ?? existing.voice_rate,
    d.voice_lang ?? existing.voice_lang,
    d.personality_prompt ?? existing.personality_prompt,
    d.color ?? existing.color,
    d.position ?? existing.position,
    (d.active ?? existing.active) ? 1 : 0,
    ts,
    existing.id
  );
  const updated = getHostById(existing.id);
  broadcastEvent('hosts:changed', getAllHosts());
  res.json(updated);
});

app.delete('/api/hosts/:id', requireAdmin, (req, res) => {
  const info = db.prepare('DELETE FROM hosts WHERE id = ?').run(String(req.params.id));
  if (info.changes === 0) {
    res.status(404).json({ error: 'Host not found.' });
    return;
  }
  broadcastEvent('hosts:changed', getAllHosts());
  res.json({ ok: true });
});

// ========================
// Shows CRUD
// ========================
app.get('/api/shows', (_req, res) => {
  res.json(getAllShows());
});

app.post('/api/shows', requireAdmin, (req, res) => {
  const parsed = showBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid show data.' });
    return;
  }
  const d = parsed.data;
  const id = createId('show');
  const ts = new Date().toISOString();
  db.prepare(
    'INSERT INTO shows (id, title, date, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(id, d.title, d.date, d.status, ts, ts);
  const show = getShowById(id);
  broadcastEvent('shows:changed', getAllShows());
  res.status(201).json(show);
});

app.put('/api/shows/:id', requireAdmin, (req, res) => {
  const existing = getShowById(String(req.params.id));
  if (!existing) {
    res.status(404).json({ error: 'Show not found.' });
    return;
  }
  const parsed = showBodySchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid show data.' });
    return;
  }
  const d = parsed.data;
  const ts = new Date().toISOString();
  db.prepare('UPDATE shows SET title = ?, date = ?, status = ?, updated_at = ? WHERE id = ?').run(
    d.title ?? existing.title,
    d.date ?? existing.date,
    d.status ?? existing.status,
    ts,
    existing.id
  );
  if (d.status === 'published' || d.status === 'live') {
    const firstSeg = getAllSegments(existing.id)[0] ?? null;
    const live = updateLiveState({
      active_show_id: existing.id,
      ...(getLiveState().active_show_id !== existing.id
        ? { active_segment_id: firstSeg?.id ?? null }
        : {}),
    });
    broadcastEvent('live_state:changed', live);
  }
  broadcastEvent('shows:changed', getAllShows());
  const updatedShow = getShowById(existing.id);
  if (updatedShow && d.status && d.status !== existing.status) {
    if (d.status === 'published') {
      void dispatchN8nEvent('show.published', { show: updatedShow });
    } else if (d.status === 'live') {
      void dispatchN8nEvent('show.live', { show: updatedShow });
    }
  }
  res.json(updatedShow);
});

app.delete('/api/shows/:id', requireAdmin, (req, res) => {
  const id = String(req.params.id);
  const info = db.prepare('DELETE FROM shows WHERE id = ?').run(id);
  if (info.changes === 0) {
    res.status(404).json({ error: 'Show not found.' });
    return;
  }
  const live = getLiveState();
  if (live.active_show_id === id) {
    const nextShow = getAllShows()[0] ?? null;
    const nextSeg = nextShow ? getAllSegments(nextShow.id)[0] ?? null : null;
    const updatedLive = updateLiveState({
      active_show_id: nextShow?.id ?? null,
      active_segment_id: nextSeg?.id ?? null,
      is_playing: false,
    });
    broadcastEvent('live_state:changed', updatedLive);
  }
  broadcastEvent('shows:changed', getAllShows());
  broadcastEvent('segments:changed', getAllSegments());
  res.json({ ok: true });
});

// ========================
// Segments CRUD + Reorder
// ========================
app.get('/api/segments', (req, res) => {
  const showId = typeof req.query.show_id === 'string' ? req.query.show_id : undefined;
  res.json(getAllSegments(showId));
});

app.put('/api/segments/reorder', requireAdmin, (req, res) => {
  const parsed = z
    .object({
      show_id: z.string().min(1),
      ordered_ids: z.array(z.string().min(1)).min(1),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid segment order.' });
    return;
  }
  const ts = new Date().toISOString();
  const stmt = db.prepare(
    'UPDATE segments SET sort_order = ?, updated_at = ? WHERE id = ? AND show_id = ?'
  );
  const tx = db.transaction((ids: string[], showId: string) => {
    ids.forEach((segId, idx) => stmt.run(idx, ts, segId, showId));
  });
  tx(parsed.data.ordered_ids, parsed.data.show_id);
  broadcastEvent('segments:changed', getAllSegments());
  res.json(getAllSegments(parsed.data.show_id));
});

app.post('/api/segments', requireAdmin, (req, res) => {
  const parsed = segmentBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid segment data.' });
    return;
  }
  const d = parsed.data;
  if (!getShowById(d.show_id)) {
    res.status(404).json({ error: 'Selected show does not exist.' });
    return;
  }
  const existingSegs = getAllSegments(d.show_id);
  const sortOrder = d.sort_order ?? existingSegs.length;
  const resolvedTrack = d.track_id ? getTrackById(d.track_id) : null;
  const id = createId('seg');
  const ts = new Date().toISOString();

  db.prepare(`
    INSERT INTO segments (
      id, show_id, sort_order, type, host_id, script, duration, track_id, track_url, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    d.show_id,
    sortOrder,
    d.type,
    d.host_id,
    d.script,
    d.duration,
    d.track_id,
    d.track_url || resolvedTrack?.audio_url || '',
    ts,
    ts
  );
  broadcastEvent('segments:changed', getAllSegments());
  res.status(201).json(getSegmentById(id));
});

app.put('/api/segments/:id', requireAdmin, (req, res) => {
  const existing = getSegmentById(String(req.params.id));
  if (!existing) {
    res.status(404).json({ error: 'Segment not found.' });
    return;
  }
  const parsed = segmentBodySchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid segment data.' });
    return;
  }
  const d = parsed.data;
  const nextTrackId = d.track_id !== undefined ? d.track_id : existing.track_id;
  const resolvedTrack = nextTrackId ? getTrackById(nextTrackId) : null;
  const nextTrackUrl =
    d.track_url !== undefined ? d.track_url : resolvedTrack?.audio_url ?? existing.track_url;
  const ts = new Date().toISOString();

  db.prepare(`
    UPDATE segments
    SET sort_order = ?, type = ?, host_id = ?, script = ?, duration = ?,
        track_id = ?, track_url = ?, updated_at = ?
    WHERE id = ?
  `).run(
    d.sort_order ?? existing.sort_order,
    d.type ?? existing.type,
    d.host_id !== undefined ? d.host_id : existing.host_id,
    d.script ?? existing.script,
    d.duration ?? existing.duration,
    nextTrackId,
    nextTrackUrl,
    ts,
    existing.id
  );
  broadcastEvent('segments:changed', getAllSegments());
  res.json(getSegmentById(existing.id));
});

app.delete('/api/segments/:id', requireAdmin, (req, res) => {
  const id = String(req.params.id);
  const info = db.prepare('DELETE FROM segments WHERE id = ?').run(id);
  if (info.changes === 0) {
    res.status(404).json({ error: 'Segment not found.' });
    return;
  }
  const live = getLiveState();
  if (live.active_segment_id === id && live.active_show_id) {
    const first = getAllSegments(live.active_show_id)[0] ?? null;
    broadcastEvent(
      'live_state:changed',
      updateLiveState({ active_segment_id: first?.id ?? null })
    );
  }
  broadcastEvent('segments:changed', getAllSegments());
  res.json({ ok: true });
});

// ========================
// Tracks CRUD + Public Vote
// ========================
app.get('/api/tracks', (_req, res) => {
  res.json(getAllTracks());
});

app.post('/api/tracks', requireAdmin, (req, res) => {
  const parsed = trackBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid track data.' });
    return;
  }
  const d = parsed.data;
  const id = createId('track');
  const slug = ensureUniqueTrackSlug(d.slug || `${d.artist}-${d.title}`);
  const ts = new Date().toISOString();
  db.prepare(`
    INSERT INTO tracks (
      id, title, artist, slug, genre, audio_url, cover_url, duration, votes,
      score, spotify_url, apple_music_url, youtube_url, soundcloud_url, created_at
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?, ?, ?, ?)
  `).run(
    id,
    d.title,
    d.artist,
    slug,
    d.genre,
    d.audio_url,
    d.cover_url,
    d.duration,
    d.spotify_url,
    d.apple_music_url,
    d.youtube_url,
    d.soundcloud_url,
    ts
  );
  broadcastEvent('tracks:changed', getAllTracks());
  res.status(201).json(getTrackById(id));
});

app.put('/api/tracks/:id', requireAdmin, (req, res) => {
  const existing = getTrackById(String(req.params.id));
  if (!existing) {
    res.status(404).json({ error: 'Track not found.' });
    return;
  }
  const parsed = trackBodySchema
    .extend({ votes: z.number().int().min(0).optional() })
    .partial()
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid track data.' });
    return;
  }
  const d = parsed.data;
  const nextTitle = d.title ?? existing.title;
  const nextArtist = d.artist ?? existing.artist;
  const nextSlug =
    d.slug || d.title || d.artist
      ? ensureUniqueTrackSlug(d.slug || `${nextArtist}-${nextTitle}`, existing.id)
      : existing.slug;
  const nextVotes = d.votes ?? existing.votes;

  db.prepare(`
    UPDATE tracks
    SET title = ?, artist = ?, slug = ?, genre = ?, audio_url = ?, cover_url = ?,
        duration = ?, votes = ?, score = ?,
        spotify_url = ?, apple_music_url = ?, youtube_url = ?, soundcloud_url = ?
    WHERE id = ?
  `).run(
    nextTitle,
    nextArtist,
    nextSlug,
    d.genre ?? existing.genre,
    d.audio_url ?? existing.audio_url,
    d.cover_url ?? existing.cover_url,
    d.duration ?? existing.duration,
    nextVotes,
    nextVotes * 10,
    d.spotify_url ?? existing.spotify_url,
    d.apple_music_url ?? existing.apple_music_url,
    d.youtube_url ?? existing.youtube_url,
    d.soundcloud_url ?? existing.soundcloud_url,
    existing.id
  );
  broadcastEvent('tracks:changed', getAllTracks());
  res.json(getTrackById(existing.id));
});

app.delete('/api/tracks/:id', requireAdmin, (req, res) => {
  const info = db.prepare('DELETE FROM tracks WHERE id = ?').run(String(req.params.id));
  if (info.changes === 0) {
    res.status(404).json({ error: 'Track not found.' });
    return;
  }
  broadcastEvent('tracks:changed', getAllTracks());
  res.json({ ok: true });
});

async function handleVerifiedTrackVote(req: Request, res: Response): Promise<void> {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Sign in or create an account to vote on the chart.' });
    return;
  }

  let user;
  try {
    user = await verifyAnyAuthToken(token);
  } catch {
    res.status(401).json({ error: 'Could not verify your sign-in.' });
    return;
  }

  if (!user || !user.emailVerified) {
    res.status(401).json({ error: 'A verified account is required to vote.' });
    return;
  }

  const clientIp = String(req.ip || req.socket.remoteAddress || '');
  const limitCheck = checkVoteRateLimit(user.uid, clientIp);
  if (!limitCheck.ok) {
    res.setHeader('Retry-After', String(limitCheck.retryAfterSec ?? 60));
    res.status(429).json({ error: 'Too many votes in a short time. Please wait a minute.' });
    return;
  }

  const trackId = String(req.params.id);
  const result = castOrToggleTrackVote({ userId: user.uid, trackId });
  if (!result) {
    res.status(404).json({ error: 'Track not found.' });
    return;
  }

  void dispatchN8nEvent('track.voted', { track: result.track, action: result.action });
  res.json({
    action: result.action,
    vote_id: result.vote_id,
    track: result.track,
    voted_track_ids: result.voted_track_ids,
    tracks: result.tracks,
    segments: getAllSegments(),
  });
}

// Legacy alias kept locked down with the same verified voting rules
app.post('/api/tracks/:id/vote', (req, res) => {
  void handleVerifiedTrackVote(req, res);
});

// ========================
// Top 100 Music Chart API (Server-Validated Votes + Weekly Rollover)
// ========================
app.get('/api/chart', async (req, res) => {
  const token = extractBearerToken(req);
  let viewerUid: string | null = null;
  if (token) {
    try {
      const verified = await verifyAnyAuthToken(token);
      if (verified) viewerUid = verified.uid;
    } catch {
      viewerUid = null;
    }
  }

  const week = typeof req.query.week === 'string' ? req.query.week : undefined;
  const genre = typeof req.query.genre === 'string' ? req.query.genre : undefined;
  const search = typeof req.query.search === 'string' ? req.query.search : undefined;
  const limitParam = req.query.limit ? Number(req.query.limit) : 100;

  res.json(
    getChartSnapshot({
      week,
      genre,
      search,
      limit: Number.isFinite(limitParam) ? limitParam : 100,
      viewerUid,
    })
  );
});

app.get('/api/chart/weeks', (_req, res) => {
  res.json(getAvailableChartWeeks());
});

app.get('/api/chart/tracks/:slug', async (req, res) => {
  const rawSlug = String(req.params.slug || '').trim().toLowerCase();
  if (!rawSlug || !/^[a-z0-9-]+$/.test(rawSlug)) {
    res.status(400).json({ error: 'Invalid track slug.' });
    return;
  }

  const token = extractBearerToken(req);
  let viewerUid: string | null = null;
  if (token) {
    try {
      const verified = await verifyAnyAuthToken(token);
      if (verified) viewerUid = verified.uid;
    } catch {
      viewerUid = null;
    }
  }

  const detail = getTrackDetailBySlug(rawSlug, viewerUid);
  if (!detail) {
    res.status(404).json({ error: 'Track not found.' });
    return;
  }
  res.json(detail);
});

app.post('/api/chart/tracks/:id/vote', (req, res) => {
  void handleVerifiedTrackVote(req, res);
});

app.post('/api/admin/chart/rollover', requireAdmin, (req, res) => {
  const parsed = z
    .object({
      week_id: z
        .string()
        .regex(/^[0-9]{4}-W[0-5][0-9]$/)
        .optional(),
    })
    .safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid ISO week format (use YYYY-Www).' });
    return;
  }
  const summary = computeWeeklyChartRollover({
    targetWeekId: parsed.data.week_id,
    source: 'manual',
  });
  res.json(summary);
});

// ========================
// File Upload (Photos & Audio)
// ========================
app.post('/api/upload', requireAdmin, (req, res) => {
  upload.single('file')(req, res, (err: unknown) => {
    if (err) {
      const msg = err instanceof Error ? err.message : 'Upload failed.';
      res.status(400).json({ error: msg });
      return;
    }
    const file = req.file;
    if (!file) {
      res.status(400).json({ error: 'No file was received.' });
      return;
    }
    const kind = IMAGE_EXT_MAP[file.mimetype] ? 'images' : 'audio';
    const url = `/uploads/${kind}/${file.filename}`;
    res.status(201).json({
      url,
      kind,
      filename: file.filename,
      size: file.size,
      mimetype: file.mimetype,
    });
  });
});

// ========================
// AI Script Generation (Server-only Gemini API)
// ========================
app.post('/api/generate-script', requireAdmin, async (req, res) => {
  const parsed = z
    .object({
      segment_type: z.enum(['intro', 'track', 'interview', 'news', 'outro']),
      host_id: z.string().min(1),
      track_id: z.string().nullable().optional(),
      show_title: z.string().max(180).optional(),
      notes: z.string().max(800).optional(),
    })
    .safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid parameters for script generator.' });
    return;
  }

  const host = getHostById(parsed.data.host_id);
  if (!host) {
    res.status(404).json({ error: 'Host not found.' });
    return;
  }
  const track = parsed.data.track_id ? getTrackById(parsed.data.track_id) : null;

  try {
    const script = await generateHostScript({
      segmentType: parsed.data.segment_type,
      host,
      track,
      showTitle: parsed.data.show_title,
      notes: parsed.data.notes,
    });
    res.json({ script });
  } catch (err: unknown) {
    const message =
      err instanceof Error
        ? err.message
        : 'Could not generate script with AI right now.';
    res.status(502).json({ error: message });
  }
});

// ========================
// Live Director Control (Admin -> All Viewers via SSE)
// ========================
app.get('/api/live-state', (_req, res) => {
  res.json(getLiveState());
});

app.post('/api/live-control', requireAdmin, (req, res) => {
  const parsed = z
    .object({
      action: z
        .enum([
          'start',
          'pause',
          'next',
          'prev',
          'select_show',
          'select_segment',
          'camera',
          'screen',
          'trigger_lower_third',
          'banner',
        ])
        .optional(),
      show_id: z.string().nullable().optional(),
      segment_id: z.string().nullable().optional(),
      camera_mode: z.enum(['wide', 'closeup', 'twoshot']).optional(),
      screen_mode: z.enum(['logo', 'now_playing', 'visualizer', 'closeup']).optional(),
      host_id: z.string().nullable().optional(),
      banner_message: z.string().max(260).optional(),
    })
    .safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid live command.' });
    return;
  }

  const d = parsed.data;
  const current = getLiveState();
  let next = current;

  if (d.action === 'start') {
    const showId = d.show_id ?? current.active_show_id ?? getAllShows()[0]?.id ?? null;
    const segs = showId ? getAllSegments(showId) : [];
    const activeSegId =
      current.active_show_id === showId && current.active_segment_id
        ? current.active_segment_id
        : segs[0]?.id ?? null;
    next = updateLiveState({
      active_show_id: showId,
      active_segment_id: activeSegId,
      is_playing: true,
    });
  } else if (d.action === 'pause') {
    next = updateLiveState({ is_playing: false });
  } else if (d.action === 'next' || d.action === 'prev') {
    const showId = current.active_show_id ?? getAllShows()[0]?.id ?? null;
    const segs = showId ? getAllSegments(showId) : [];
    if (segs.length > 0) {
      const idx = Math.max(
        0,
        segs.findIndex((s) => s.id === current.active_segment_id)
      );
      const nextIdx =
        d.action === 'next'
          ? (idx + 1) % segs.length
          : (idx - 1 + segs.length) % segs.length;
      const target = segs[nextIdx];
      next = updateLiveState({
        active_show_id: showId,
        active_segment_id: target.id,
        screen_mode: target.type === 'track' ? 'now_playing' : current.screen_mode,
        lower_third_host_id: target.host_id,
        lower_third_nonce: current.lower_third_nonce + 1,
      });
    }
  } else if (d.action === 'select_show') {
    const showId = d.show_id ?? null;
    const segs = showId ? getAllSegments(showId) : [];
    next = updateLiveState({
      active_show_id: showId,
      active_segment_id: segs[0]?.id ?? null,
    });
  } else if (d.action === 'select_segment' && d.segment_id) {
    const seg = getSegmentById(d.segment_id);
    if (seg) {
      next = updateLiveState({
        active_show_id: seg.show_id,
        active_segment_id: seg.id,
        lower_third_host_id: seg.host_id,
        lower_third_nonce: current.lower_third_nonce + 1,
      });
    }
  } else if (d.action === 'camera' && d.camera_mode) {
    next = updateLiveState({ camera_mode: d.camera_mode });
  } else if (d.action === 'screen' && d.screen_mode) {
    next = updateLiveState({ screen_mode: d.screen_mode });
  } else if (d.action === 'trigger_lower_third') {
    next = updateLiveState({
      lower_third_host_id: d.host_id ?? null,
      lower_third_nonce: current.lower_third_nonce + 1,
    });
  } else if (d.action === 'banner') {
    next = updateLiveState({ banner_message: d.banner_message ?? '' });
  }

  broadcastEvent('live_state:changed', next);
  res.json(next);
});

// ========================
// Viewer Chat & Emoji Reactions
// ========================
app.get('/api/chat', (_req, res) => {
  res.json(getRecentChatMessages(60));
});

app.post('/api/chat', (req, res) => {
  const parsed = z
    .object({
      author: z.string().trim().min(1).max(40),
      text: z.string().trim().min(1).max(320),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Enter both a name and a message (max 320 characters).' });
    return;
  }
  const id = createId('chat');
  const ts = new Date().toISOString();
  db.prepare('INSERT INTO chat_messages (id, author, text, created_at) VALUES (?, ?, ?, ?)').run(
    id,
    parsed.data.author,
    parsed.data.text,
    ts
  );
  const msg = { id, author: parsed.data.author, text: parsed.data.text, created_at: ts };
  broadcastEvent('chat:message', msg);
  void dispatchN8nEvent('chat.message', { message: msg });
  res.status(201).json(msg);
});

app.delete('/api/chat/:id', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM chat_messages WHERE id = ?').run(String(req.params.id));
  broadcastEvent('chat:refresh', getRecentChatMessages(60));
  res.json({ ok: true });
});

const ALLOWED_EMOJIS = new Set(['🔥', '❤️', '🎵', '👏', '🙌', '✨']);

app.post('/api/reactions', (req, res) => {
  const parsed = z
    .object({
      emoji: z.string().min(1).max(8),
      author: z.string().trim().max(40).optional(),
    })
    .safeParse(req.body);
  if (!parsed.success || !ALLOWED_EMOJIS.has(parsed.data.emoji)) {
    res.status(400).json({ error: 'Invalid reaction.' });
    return;
  }
  const burst = {
    id: createId('react'),
    emoji: parsed.data.emoji,
    author: parsed.data.author,
    ts: Date.now(),
  };
  broadcastEvent('reaction:burst', burst);
  res.status(201).json(burst);
});

// ========================
// Post System (CMS / Posts & News)
// ========================
const postCategorySchema = z.enum([
  'News',
  'Broadcast',
  'Artist',
  'Chart',
  'Social',
  'Studio',
]);
const postChannelSchema = z.enum([
  'web',
  'instagram',
  'tiktok',
  'youtube',
  'newsletter',
  'discord',
]);
const postStatusSchema = z.enum(['draft', 'scheduled', 'published', 'archived']);

const postBodySchema = z.object({
  title: z.string().trim().min(1).max(160),
  slug: z.string().trim().max(120).optional(),
  excerpt: z.string().trim().max(400).optional().default(''),
  body: z.string().trim().max(20000).optional().default(''),
  category: postCategorySchema.optional().default('News'),
  tags: z.array(z.string().trim().max(32)).max(12).optional().default([]),
  seo_title: z.string().trim().max(90).optional().default(''),
  seo_description: z.string().trim().max(200).optional().default(''),
  seo_keywords: z.string().trim().max(300).optional().default(''),
  channels: z.array(postChannelSchema).min(1).max(6).optional().default(['web']),
  status: postStatusSchema.optional().default('draft'),
  host_id: z.string().trim().nullable().optional().default(null),
  show_id: z.string().trim().nullable().optional().default(null),
  cover_url: safeUrlSchema.optional().default(''),
  side_title: z.string().trim().max(120).optional().default(''),
  side_text: z.string().trim().max(2000).optional().default(''),
  side_banner_url: safeUrlSchema.optional().default(''),
  side_banner_title: z.string().trim().max(120).optional().default(''),
  side_banner_cta: z.string().trim().max(60).optional().default(''),
  side_banner_link: safeUrlSchema.optional().default(''),
  scheduled_for: z.string().datetime({ offset: true }).nullable().optional().default(null),
});

function broadcastPublicPosts(incomingPost?: ReturnType<typeof getPostById>) {
  broadcastEvent('posts:published', getAllPosts({ status: 'published', limit: 200 }));
  if (incomingPost) {
    broadcastEvent('post:incoming', incomingPost);
  }
}

app.get('/api/posts', async (req, res) => {
  const token = extractBearerToken(req);
  const authStatus = await getAdminAuthStatus(token);
  const rawStatus = typeof req.query.status === 'string' ? req.query.status : undefined;
  const parsedStatus = rawStatus ? postStatusSchema.safeParse(rawStatus) : null;

  // Unauthenticated callers can ONLY ever read published posts
  if (!authStatus.isAdmin) {
    res.json(getAllPosts({ status: 'published', limit: 200 }));
    return;
  }

  if (parsedStatus && parsedStatus.success) {
    res.json(getAllPosts({ status: parsedStatus.data, limit: 200 }));
    return;
  }

  res.json(getAllPosts({ limit: 200 }));
});

app.get('/api/posts/overview', requireAdmin, (_req, res) => {
  const stats = getPostMatrixStats();
  const taxonomy = getPostTaxonomySummary();
  const upcoming = getAllPosts({ status: 'scheduled', limit: 150 })
    .filter((p) => Boolean(p.scheduled_for))
    .sort((a, b) => new Date(a.scheduled_for!).getTime() - new Date(b.scheduled_for!).getTime())
    .slice(0, 12)
    .map((p) => ({
      id: p.id,
      title: p.title,
      slug: p.slug,
      category: p.category,
      tags: p.tags,
      host_id: p.host_id,
      channels: p.channels,
      scheduled_for: p.scheduled_for!,
      cover_url: p.cover_url,
    }));
  res.json({
    stats,
    upcoming,
    categories: taxonomy.categories,
    tags: taxonomy.tags,
  });
});

app.get('/api/posts/matrix', requireAdmin, (_req, res) => {
  res.json(getPostMatrixStats());
});

app.post('/api/posts/setup-matrix', requireAdmin, (_req, res) => {
  const result = setupPostMatrix255025();
  res.json(result);
});

app.post('/api/posts/schedule-matrix', requireAdmin, (req, res) => {
  const postsPerDay = Number(req.body?.posts_per_day ?? 2);
  const result = scheduleMatrixDrafts({
    postsPerDay: Number.isFinite(postsPerDay) ? postsPerDay : 2,
  });
  res.json(result);
});

app.get('/api/posts/:id', async (req, res) => {
  const post = getPostById(String(req.params.id));
  if (!post) {
    res.status(404).json({ error: 'Post not found.' });
    return;
  }
  if (post.status !== 'published') {
    const authStatus = await getAdminAuthStatus(extractBearerToken(req));
    if (!authStatus.isAdmin) {
      res.status(404).json({ error: 'Post not found.' });
      return;
    }
  }
  res.json(post);
});

app.post('/api/posts/generate', requireAdmin, async (req, res) => {
  const parsed = z
    .object({
      topic: z.string().trim().min(3).max(400),
      category: postCategorySchema.optional().default('News'),
      channels: z.array(postChannelSchema).optional().default(['web']),
      host_id: z.string().nullable().optional(),
      show_id: z.string().nullable().optional(),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Briefly describe what the post should be about (at least 3 characters).' });
    return;
  }
  const host = parsed.data.host_id ? getHostById(parsed.data.host_id) : null;
  const show = parsed.data.show_id ? getShowById(parsed.data.show_id) : null;

  try {
    const draft = await generatePostDraft({
      topic: parsed.data.topic,
      category: parsed.data.category,
      channels: parsed.data.channels,
      host,
      showTitle: show?.title,
    });
    res.json(draft);
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Could not generate post with AI right now.',
    });
  }
});

app.post('/api/posts', requireAdmin, (req, res) => {
  const parsed = postBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid post data.' });
    return;
  }
  const d = parsed.data;
  const id = createId('post');
  const slug = ensureUniquePostSlug(d.slug || d.title);
  const ts = new Date().toISOString();
  const hostId = d.host_id && getHostById(d.host_id) ? d.host_id : null;
  const showId = d.show_id && getShowById(d.show_id) ? d.show_id : null;
  const publishedAt = d.status === 'published' ? ts : null;

  const normalizedTags = normalizeTags(d.tags);
  const finalTags =
    normalizedTags.length > 0 ? normalizedTags : buildAutoTags(d.title, d.excerpt, d.category);
  const autoSeo = buildAutoSeo({
    title: d.title,
    excerpt: d.excerpt,
    body: d.body,
    category: d.category,
    tags: finalTags,
  });
  const seoTitle = d.seo_title || autoSeo.seo_title;
  const seoDescription = d.seo_description || autoSeo.seo_description;
  const seoKeywords = d.seo_keywords || autoSeo.seo_keywords;

  db.prepare(`
    INSERT INTO posts (
      id, title, slug, excerpt, body, category, tags, seo_title, seo_description, seo_keywords,
      channels, status, host_id, show_id, cover_url,
      side_title, side_text, side_banner_url, side_banner_title, side_banner_cta, side_banner_link,
      external_source, scheduled_for, published_at, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'admin', ?, ?, ?, ?)
  `).run(
    id,
    d.title,
    slug,
    d.excerpt,
    d.body,
    d.category,
    JSON.stringify(finalTags),
    seoTitle,
    seoDescription,
    seoKeywords,
    JSON.stringify(Array.from(new Set(d.channels))),
    d.status,
    hostId,
    showId,
    d.cover_url,
    d.side_title,
    d.side_text,
    d.side_banner_url,
    d.side_banner_title,
    d.side_banner_cta,
    d.side_banner_link,
    d.status === 'scheduled' ? d.scheduled_for : null,
    publishedAt,
    ts,
    ts
  );

  const created = getPostById(id)!;
  if (created.status === 'published') {
    broadcastPublicPosts(created);
    void dispatchN8nEvent('post.published', { post: created, trigger: 'admin_create' });
  } else if (created.status === 'scheduled') {
    void dispatchN8nEvent('post.scheduled', { post: created, trigger: 'admin_create' });
  } else {
    void dispatchN8nEvent('post.created', { post: created, trigger: 'admin_create' });
  }
  res.status(201).json(created);
});

app.put('/api/posts/:id', requireAdmin, (req, res) => {
  const existing = getPostById(String(req.params.id));
  if (!existing) {
    res.status(404).json({ error: 'Post not found.' });
    return;
  }
  const parsed = postBodySchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid post data.' });
    return;
  }
  const d = parsed.data;
  const ts = new Date().toISOString();
  const nextStatus = d.status ?? existing.status;
  const nextTitle = d.title ?? existing.title;
  const nextExcerpt = d.excerpt ?? existing.excerpt;
  const nextBody = d.body ?? existing.body;
  const nextCategory = d.category ?? existing.category;
  const nextSlug =
    d.slug || (d.title && d.title !== existing.title)
      ? ensureUniquePostSlug(d.slug || d.title || existing.slug, existing.id)
      : existing.slug;
  const nextTags =
    d.tags !== undefined
      ? (() => {
          const norm = normalizeTags(d.tags);
          return norm.length > 0 ? norm : buildAutoTags(nextTitle, nextExcerpt, nextCategory);
        })()
      : existing.tags;
  const autoSeo = buildAutoSeo({
    title: nextTitle,
    excerpt: nextExcerpt,
    body: nextBody,
    category: nextCategory,
    tags: nextTags,
  });
  const nextSeoTitle =
    d.seo_title !== undefined ? d.seo_title || autoSeo.seo_title : existing.seo_title || autoSeo.seo_title;
  const nextSeoDescription =
    d.seo_description !== undefined
      ? d.seo_description || autoSeo.seo_description
      : existing.seo_description || autoSeo.seo_description;
  const nextSeoKeywords =
    d.seo_keywords !== undefined
      ? d.seo_keywords || autoSeo.seo_keywords
      : existing.seo_keywords || autoSeo.seo_keywords;
  const nextHostId =
    d.host_id !== undefined ? (d.host_id && getHostById(d.host_id) ? d.host_id : null) : existing.host_id;
  const nextShowId =
    d.show_id !== undefined ? (d.show_id && getShowById(d.show_id) ? d.show_id : null) : existing.show_id;
  const nextScheduledFor =
    nextStatus === 'scheduled'
      ? d.scheduled_for !== undefined
        ? d.scheduled_for
        : existing.scheduled_for
      : null;
  const nextPublishedAt =
    nextStatus === 'published' ? existing.published_at || ts : existing.published_at;

  db.prepare(`
    UPDATE posts
    SET title = ?, slug = ?, excerpt = ?, body = ?, category = ?, tags = ?,
        seo_title = ?, seo_description = ?, seo_keywords = ?, channels = ?,
        status = ?, host_id = ?, show_id = ?, cover_url = ?,
        side_title = ?, side_text = ?, side_banner_url = ?, side_banner_title = ?, side_banner_cta = ?, side_banner_link = ?,
        scheduled_for = ?, published_at = ?, updated_at = ?
    WHERE id = ?
  `).run(
    nextTitle,
    nextSlug,
    nextExcerpt,
    nextBody,
    nextCategory,
    JSON.stringify(nextTags),
    nextSeoTitle,
    nextSeoDescription,
    nextSeoKeywords,
    JSON.stringify(Array.from(new Set(d.channels ?? existing.channels))),
    nextStatus,
    nextHostId,
    nextShowId,
    d.cover_url ?? existing.cover_url,
    d.side_title ?? existing.side_title ?? '',
    d.side_text ?? existing.side_text ?? '',
    d.side_banner_url ?? existing.side_banner_url ?? '',
    d.side_banner_title ?? existing.side_banner_title ?? '',
    d.side_banner_cta ?? existing.side_banner_cta ?? '',
    d.side_banner_link ?? existing.side_banner_link ?? '',
    nextScheduledFor,
    nextPublishedAt,
    ts,
    existing.id
  );

  const updated = getPostById(existing.id)!;
  if (updated.status === 'published' || existing.status === 'published') {
    broadcastPublicPosts(updated.status === 'published' && existing.status !== 'published' ? updated : undefined);
  }
  if (updated.status === 'published' && existing.status !== 'published') {
    void dispatchN8nEvent('post.published', { post: updated, trigger: 'admin_update' });
  } else if (updated.status === 'scheduled' && existing.status !== 'scheduled') {
    void dispatchN8nEvent('post.scheduled', { post: updated, trigger: 'admin_update' });
  } else {
    void dispatchN8nEvent('post.updated', { post: updated, trigger: 'admin_update' });
  }
  res.json(updated);
});

app.post('/api/posts/:id/publish', requireAdmin, (req, res) => {
  const existing = getPostById(String(req.params.id));
  if (!existing) {
    res.status(404).json({ error: 'Post not found.' });
    return;
  }
  const ts = new Date().toISOString();
  db.prepare(
    "UPDATE posts SET status = 'published', published_at = COALESCE(published_at, ?), scheduled_for = NULL, updated_at = ? WHERE id = ?"
  ).run(ts, ts, existing.id);

  const updated = getPostById(existing.id)!;
  broadcastPublicPosts(updated);
  void dispatchN8nEvent('post.published', { post: updated, trigger: 'admin_publish' });
  res.json(updated);
});

app.delete('/api/posts/:id', requireAdmin, (req, res) => {
  const id = String(req.params.id);
  const existing = getPostById(id);
  if (!existing) {
    res.status(404).json({ error: 'Post not found.' });
    return;
  }
  db.prepare('DELETE FROM posts WHERE id = ?').run(id);
  if (existing.status === 'published') {
    broadcastPublicPosts();
  }
  void dispatchN8nEvent('post.deleted', { post_id: id, title: existing.title });
  res.json({ ok: true });
});

// ========================
// n8n Automation Management (Admin-only)
// ========================
const n8nEventSchema = z.enum([
  '*',
  'post.created',
  'post.updated',
  'post.scheduled',
  'post.published',
  'post.deleted',
  'show.published',
  'show.live',
  'track.voted',
  'chat.message',
  'system.test',
]);

const n8nScopeSchema = z.enum(['posts:read', 'posts:write', 'live:control', 'shows:read']);

const n8nWebhookBodySchema = z.object({
  name: z.string().trim().min(1).max(120),
  url: z.string().trim().min(8).max(600),
  events: z.array(n8nEventSchema).min(1).max(12).optional().default(['post.published']),
  signing_secret: z.string().max(200).optional(),
  clear_secret: z.boolean().optional(),
  enabled: z.boolean().optional().default(true),
});

app.get('/api/n8n/webhooks', requireAdmin, (_req, res) => {
  res.json(getAllN8nWebhooks());
});

app.post('/api/n8n/webhooks', requireAdmin, async (req, res) => {
  const parsed = n8nWebhookBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid webhook configuration.' });
    return;
  }
  const d = parsed.data;
  const urlCheck = await validateOutboundWebhookUrl(d.url);
  if (!urlCheck.ok) {
    res.status(400).json({ error: urlCheck.error });
    return;
  }

  const id = createId('n8nhook');
  const ts = new Date().toISOString();
  db.prepare(`
    INSERT INTO n8n_webhooks (
      id, name, url, events, signing_secret, enabled, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    d.name,
    urlCheck.url.toString(),
    JSON.stringify(Array.from(new Set(d.events))),
    d.signing_secret?.trim() ?? '',
    d.enabled ? 1 : 0,
    ts,
    ts
  );
  res.status(201).json(getN8nWebhookById(id));
});

app.put('/api/n8n/webhooks/:id', requireAdmin, async (req, res) => {
  const existing = getInternalN8nWebhookById(String(req.params.id));
  if (!existing) {
    res.status(404).json({ error: 'Webhook not found.' });
    return;
  }
  const parsed = n8nWebhookBodySchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid webhook configuration.' });
    return;
  }
  const d = parsed.data;
  let nextUrl = existing.url;
  if (d.url !== undefined && d.url !== existing.url) {
    const urlCheck = await validateOutboundWebhookUrl(d.url);
    if (!urlCheck.ok) {
      res.status(400).json({ error: urlCheck.error });
      return;
    }
    nextUrl = urlCheck.url.toString();
  }

  const nextSecret = d.clear_secret
    ? ''
    : d.signing_secret !== undefined && d.signing_secret.trim().length > 0
      ? d.signing_secret.trim()
      : existing.signing_secret;

  const ts = new Date().toISOString();
  db.prepare(`
    UPDATE n8n_webhooks
    SET name = ?, url = ?, events = ?, signing_secret = ?, enabled = ?, updated_at = ?
    WHERE id = ?
  `).run(
    d.name ?? existing.name,
    nextUrl,
    JSON.stringify(Array.from(new Set(d.events ?? existing.events))),
    nextSecret,
    (d.enabled ?? existing.enabled) ? 1 : 0,
    ts,
    existing.id
  );
  res.json(getN8nWebhookById(existing.id));
});

app.delete('/api/n8n/webhooks/:id', requireAdmin, (req, res) => {
  const info = db.prepare('DELETE FROM n8n_webhooks WHERE id = ?').run(String(req.params.id));
  if (info.changes === 0) {
    res.status(404).json({ error: 'Webhook not found.' });
    return;
  }
  res.json({ ok: true });
});

app.post('/api/n8n/webhooks/:id/test', requireAdmin, async (req, res) => {
  const webhook = getInternalN8nWebhookById(String(req.params.id));
  if (!webhook) {
    res.status(404).json({ error: 'Webhook not found.' });
    return;
  }
  const log = await deliverToWebhook(webhook, 'system.test', {
    message: 'Test ping from Jacobi Music TV Control Room',
    webhook_name: webhook.name,
  });
  res.json({ log, webhook: getN8nWebhookById(webhook.id) });
});

app.get('/api/n8n/logs', requireAdmin, (req, res) => {
  const limitParam = Number(req.query.limit || 60);
  res.json(getRecentN8nLogs(Number.isFinite(limitParam) ? limitParam : 60));
});

app.post('/api/n8n/logs/:id/retry', requireAdmin, async (req, res) => {
  const retried = await retryN8nDelivery(String(req.params.id));
  if (!retried) {
    res.status(404).json({ error: 'Could not retry this delivery (the webhook may no longer exist).' });
    return;
  }
  res.json(retried);
});

app.get('/api/n8n/api-keys', requireAdmin, (_req, res) => {
  res.json(getAllN8nApiKeys());
});

app.post('/api/n8n/api-keys', requireAdmin, (req, res) => {
  const parsed = z
    .object({
      name: z.string().trim().min(1).max(100),
      scopes: z
        .array(n8nScopeSchema)
        .min(1)
        .max(4)
        .optional()
        .default(['posts:read', 'posts:write', 'shows:read']),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Provide a name and at least one permission scope for the API key.' });
    return;
  }

  const generated = generateN8nApiKey();
  const id = createId('n8nkey');
  const ts = new Date().toISOString();
  db.prepare(`
    INSERT INTO n8n_api_keys (id, name, key_prefix, key_hash, scopes, revoked, created_at)
    VALUES (?, ?, ?, ?, ?, 0, ?)
  `).run(
    id,
    parsed.data.name,
    generated.prefix,
    generated.hash,
    JSON.stringify(Array.from(new Set(parsed.data.scopes))),
    ts
  );

  const row = getAllN8nApiKeys().find((k) => k.id === id);
  // Plaintext key is returned ONCE upon creation and never stored or retrievable again
  res.status(201).json({ api_key: row, plaintext_key: generated.plaintext });
});

app.delete('/api/n8n/api-keys/:id', requireAdmin, (req, res) => {
  const info = db
    .prepare('UPDATE n8n_api_keys SET revoked = 1 WHERE id = ?')
    .run(String(req.params.id));
  if (info.changes === 0) {
    res.status(404).json({ error: 'API key not found.' });
    return;
  }
  res.json({ ok: true });
});

// ========================
// n8n Inbound Automation API (Authenticated via X-API-Key / Bearer)
// ========================
app.get('/api/n8n/inbound/posts', requireN8nApiKey('posts:read'), (req: N8nRequest, res) => {
  const rawStatus = typeof req.query.status === 'string' ? req.query.status : undefined;
  const parsedStatus = rawStatus ? postStatusSchema.safeParse(rawStatus) : null;
  const posts =
    parsedStatus && parsedStatus.success
      ? getAllPosts({ status: parsedStatus.data, limit: 100 })
      : getAllPosts({ limit: 100 });
  insertN8nLog({
    webhook_id: null,
    webhook_name: req.n8nKeyName || 'n8n API',
    event: 'inbound.posts.list',
    direction: 'inbound',
    target_url: req.originalUrl,
    status_code: 200,
    ok: true,
    duration_ms: 0,
    payload_json: JSON.stringify({ status: rawStatus ?? 'all', returned: posts.length }),
  });
  res.json({ posts });
});

app.post('/api/n8n/inbound/posts', requireN8nApiKey('posts:write'), (req: N8nRequest, res) => {
  const startedAt = Date.now();
  const parsed = postBodySchema.safeParse(req.body);
  if (!parsed.success) {
    insertN8nLog({
      webhook_id: null,
      webhook_name: req.n8nKeyName || 'n8n API',
      event: 'inbound.post.create',
      direction: 'inbound',
      target_url: req.originalUrl,
      status_code: 400,
      ok: false,
      duration_ms: Date.now() - startedAt,
      payload_json: JSON.stringify(req.body ?? {}),
      error_message: parsed.error.issues[0]?.message || 'Validation error',
    });
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid post data.' });
    return;
  }

  const d = parsed.data;
  const id = createId('post');
  const slug = ensureUniquePostSlug(d.slug || d.title);
  const ts = new Date().toISOString();
  const hostId = d.host_id && getHostById(d.host_id) ? d.host_id : null;
  const showId = d.show_id && getShowById(d.show_id) ? d.show_id : null;
  const publishedAt = d.status === 'published' ? ts : null;

  db.prepare(`
    INSERT INTO posts (
      id, title, slug, excerpt, body, category, channels, status,
      host_id, show_id, cover_url, external_source, scheduled_for, published_at,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'n8n', ?, ?, ?, ?)
  `).run(
    id,
    d.title,
    slug,
    d.excerpt,
    d.body,
    d.category,
    JSON.stringify(Array.from(new Set(d.channels))),
    d.status,
    hostId,
    showId,
    d.cover_url,
    d.status === 'scheduled' ? d.scheduled_for : null,
    publishedAt,
    ts,
    ts
  );

  const created = getPostById(id)!;
  if (created.status === 'published') {
    broadcastPublicPosts(created);
  }
  insertN8nLog({
    webhook_id: null,
    webhook_name: req.n8nKeyName || 'n8n API',
    event: 'inbound.post.create',
    direction: 'inbound',
    target_url: req.originalUrl,
    status_code: 201,
    ok: true,
    duration_ms: Date.now() - startedAt,
    payload_json: JSON.stringify({ post_id: created.id, title: created.title, status: created.status }),
  });
  res.status(201).json(created);
});

app.patch('/api/n8n/inbound/posts/:id', requireN8nApiKey('posts:write'), (req: N8nRequest, res) => {
  const startedAt = Date.now();
  const existing = getPostById(String(req.params.id));
  if (!existing) {
    res.status(404).json({ error: 'Post not found.' });
    return;
  }
  const parsed = postBodySchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid post data.' });
    return;
  }
  const d = parsed.data;
  const ts = new Date().toISOString();
  const nextStatus = d.status ?? existing.status;
  const nextPublishedAt =
    nextStatus === 'published' ? existing.published_at || ts : existing.published_at;

  db.prepare(`
    UPDATE posts
    SET title = ?, excerpt = ?, body = ?, category = ?, channels = ?,
        status = ?, cover_url = ?, scheduled_for = ?, published_at = ?, updated_at = ?
    WHERE id = ?
  `).run(
    d.title ?? existing.title,
    d.excerpt ?? existing.excerpt,
    d.body ?? existing.body,
    d.category ?? existing.category,
    JSON.stringify(Array.from(new Set(d.channels ?? existing.channels))),
    nextStatus,
    d.cover_url ?? existing.cover_url,
    nextStatus === 'scheduled' ? (d.scheduled_for ?? existing.scheduled_for) : null,
    nextPublishedAt,
    ts,
    existing.id
  );

  const updated = getPostById(existing.id)!;
  if (updated.status === 'published' || existing.status === 'published') {
    broadcastPublicPosts(updated.status === 'published' && existing.status !== 'published' ? updated : undefined);
  }
  insertN8nLog({
    webhook_id: null,
    webhook_name: req.n8nKeyName || 'n8n API',
    event: 'inbound.post.update',
    direction: 'inbound',
    target_url: req.originalUrl,
    status_code: 200,
    ok: true,
    duration_ms: Date.now() - startedAt,
    payload_json: JSON.stringify({ post_id: updated.id, status: updated.status }),
  });
  res.json(updated);
});

app.get('/api/n8n/inbound/shows', requireN8nApiKey('shows:read'), (req: N8nRequest, res) => {
  const shows = getAllShows();
  const segments = getAllSegments();
  insertN8nLog({
    webhook_id: null,
    webhook_name: req.n8nKeyName || 'n8n API',
    event: 'inbound.shows.list',
    direction: 'inbound',
    target_url: req.originalUrl,
    status_code: 200,
    ok: true,
    duration_ms: 0,
    payload_json: JSON.stringify({ shows: shows.length, segments: segments.length }),
  });
  res.json({ shows, segments });
});

app.post('/api/n8n/inbound/live-control', requireN8nApiKey('live:control'), (req: N8nRequest, res) => {
  const startedAt = Date.now();
  const parsed = z
    .object({
      action: z.enum(['start', 'pause', 'next', 'prev', 'camera', 'screen', 'banner']),
      camera_mode: z.enum(['wide', 'closeup', 'twoshot']).optional(),
      screen_mode: z.enum(['logo', 'now_playing', 'visualizer', 'closeup']).optional(),
      banner_message: z.string().max(260).optional(),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid live command from n8n.' });
    return;
  }
  const d = parsed.data;
  const current = getLiveState();
  let next = current;

  if (d.action === 'start') next = updateLiveState({ is_playing: true });
  else if (d.action === 'pause') next = updateLiveState({ is_playing: false });
  else if (d.action === 'camera' && d.camera_mode) next = updateLiveState({ camera_mode: d.camera_mode });
  else if (d.action === 'screen' && d.screen_mode) next = updateLiveState({ screen_mode: d.screen_mode });
  else if (d.action === 'banner') next = updateLiveState({ banner_message: d.banner_message ?? '' });
  else if (d.action === 'next' || d.action === 'prev') {
    const segs = current.active_show_id ? getAllSegments(current.active_show_id) : [];
    if (segs.length > 0) {
      const idx = Math.max(0, segs.findIndex((s) => s.id === current.active_segment_id));
      const nextIdx = d.action === 'next' ? (idx + 1) % segs.length : (idx - 1 + segs.length) % segs.length;
      next = updateLiveState({ active_segment_id: segs[nextIdx].id });
    }
  }

  broadcastEvent('live_state:changed', next);
  insertN8nLog({
    webhook_id: null,
    webhook_name: req.n8nKeyName || 'n8n API',
    event: `inbound.live.${d.action}`,
    direction: 'inbound',
    target_url: req.originalUrl,
    status_code: 200,
    ok: true,
    duration_ms: Date.now() - startedAt,
    payload_json: JSON.stringify(d),
  });
  res.json(next);
});

// ========================
// News System (RSS/Atom Aggregator & Editorial Inbox)
// ========================
const newsSourceBodySchema = z.object({
  name: z.string().trim().min(1).max(120),
  feed_url: z.string().trim().min(8).max(600),
  default_category: postCategorySchema.optional().default('News'),
  auto_publish: z.boolean().optional().default(false),
  enabled: z.boolean().optional().default(true),
});

app.get('/api/news/sources', requireAdmin, (_req, res) => {
  res.json(getAllNewsSources());
});

app.post('/api/news/sources', requireAdmin, async (req, res) => {
  const parsed = newsSourceBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid news source data.' });
    return;
  }
  const d = parsed.data;
  const urlCheck = await validateOutboundWebhookUrl(d.feed_url);
  if (!urlCheck.ok) {
    res.status(400).json({ error: urlCheck.error });
    return;
  }
  const id = createId('ns');
  const ts = new Date().toISOString();
  try {
    db.prepare(`
      INSERT INTO news_sources (
        id, name, feed_url, default_category, auto_publish, enabled,
        last_fetched_at, last_status, last_error, items_imported, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, NULL, NULL, '', 0, ?, ?)
    `).run(
      id,
      d.name,
      urlCheck.url.toString(),
      d.default_category,
      d.auto_publish ? 1 : 0,
      d.enabled ? 1 : 0,
      ts,
      ts
    );
  } catch {
    res.status(409).json({ error: 'A news source with this feed URL already exists.' });
    return;
  }
  res.status(201).json(getNewsSourceById(id));
});

app.put('/api/news/sources/:id', requireAdmin, async (req, res) => {
  const existing = getNewsSourceById(String(req.params.id));
  if (!existing) {
    res.status(404).json({ error: 'News source not found.' });
    return;
  }
  const parsed = newsSourceBodySchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid news source data.' });
    return;
  }
  const d = parsed.data;
  let nextUrl = existing.feed_url;
  if (d.feed_url !== undefined && d.feed_url !== existing.feed_url) {
    const urlCheck = await validateOutboundWebhookUrl(d.feed_url);
    if (!urlCheck.ok) {
      res.status(400).json({ error: urlCheck.error });
      return;
    }
    nextUrl = urlCheck.url.toString();
  }
  const ts = new Date().toISOString();
  try {
    db.prepare(`
      UPDATE news_sources
      SET name = ?, feed_url = ?, default_category = ?, auto_publish = ?, enabled = ?, updated_at = ?
      WHERE id = ?
    `).run(
      d.name ?? existing.name,
      nextUrl,
      d.default_category ?? existing.default_category,
      (d.auto_publish ?? existing.auto_publish) ? 1 : 0,
      (d.enabled ?? existing.enabled) ? 1 : 0,
      ts,
      existing.id
    );
  } catch {
    res.status(409).json({ error: 'Another news source already uses this feed URL.' });
    return;
  }
  res.json(getNewsSourceById(existing.id));
});

app.delete('/api/news/sources/:id', requireAdmin, (req, res) => {
  const info = db.prepare('DELETE FROM news_sources WHERE id = ?').run(String(req.params.id));
  if (info.changes === 0) {
    res.status(404).json({ error: 'News source not found.' });
    return;
  }
  res.json({ ok: true });
});

app.post('/api/news/sources/:id/fetch', requireAdmin, async (req, res) => {
  const result = await fetchNewsSource(String(req.params.id));
  if (!result) {
    res.status(404).json({ error: 'News source not found.' });
    return;
  }
  res.json(result);
});

app.post('/api/news/sync-all', requireAdmin, async (_req, res) => {
  const results = await fetchAllEnabledNewsSources();
  res.json({ results });
});

app.get('/api/news/items', requireAdmin, (req, res) => {
  const rawStatus = typeof req.query.status === 'string' ? req.query.status : undefined;
  const parsed = rawStatus
    ? z.enum(['inbox', 'published', 'dismissed']).safeParse(rawStatus)
    : null;
  const items =
    parsed && parsed.success
      ? getAllNewsItems({ status: parsed.data, limit: 200 })
      : getAllNewsItems({ limit: 200 });
  res.json(items);
});

app.post('/api/news/items/:id/publish', requireAdmin, (req, res) => {
  const parsed = z
    .object({
      title: z.string().trim().min(1).max(160).optional(),
      summary: z.string().trim().max(1200).optional(),
      category: postCategorySchema.optional(),
      host_id: z.string().trim().nullable().optional(),
    })
    .safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid publish options.' });
    return;
  }
  const result = publishNewsItemToFeed(String(req.params.id), parsed.data);
  if (!result) {
    res.status(404).json({ error: 'News item not found.' });
    return;
  }
  res.json(result);
});

app.post('/api/news/items/:id/dismiss', requireAdmin, (req, res) => {
  const id = String(req.params.id);
  const existing = getNewsItemById(id);
  if (!existing) {
    res.status(404).json({ error: 'News item not found.' });
    return;
  }
  db.prepare("UPDATE news_items SET status = 'dismissed' WHERE id = ?").run(id);
  res.json(getNewsItemById(id));
});

app.post('/api/news/items/:id/to-segment', requireAdmin, (req, res) => {
  const item = getNewsItemById(String(req.params.id));
  if (!item) {
    res.status(404).json({ error: 'News item not found.' });
    return;
  }
  const parsed = z
    .object({
      show_id: z.string().trim().min(1).optional(),
      host_id: z.string().trim().nullable().optional(),
    })
    .safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid rundown target.' });
    return;
  }
  const showId = parsed.data.show_id ?? getLiveState().active_show_id ?? getAllShows()[0]?.id;
  if (!showId || !getShowById(showId)) {
    res.status(404).json({ error: 'No active show found to add the news segment to.' });
    return;
  }
  const hostId =
    parsed.data.host_id ??
    getAllHosts().find((h) => h.active && h.role.toLowerCase().includes('music'))?.id ??
    getAllHosts().find((h) => h.active)?.id ??
    null;

  const existingSegs = getAllSegments(showId);
  const segId = createId('seg');
  const ts = new Date().toISOString();
  const script = item.summary
    ? `Here is the latest from ${item.source_name}: ${item.title}. ${item.summary.slice(0, 220)}`
    : `Breaking from ${item.source_name}: ${item.title}.`;

  db.prepare(`
    INSERT INTO segments (
      id, show_id, sort_order, type, host_id, script, duration, track_id, track_url, created_at, updated_at
    ) VALUES (?, ?, ?, 'news', ?, ?, 26, NULL, '', ?, ?)
  `).run(segId, showId, existingSegs.length, hostId, script, ts, ts);

  broadcastEvent('segments:changed', getAllSegments());
  res.status(201).json(getSegmentById(segId));
});

// ========================
// Built-in Workflow Automation Engine (Replaces n8n / Make.com)
// ========================
const workflowNodeTypeSchema = z.enum([
  'trigger_event',
  'trigger_schedule',
  'trigger_webhook',
  'trigger_manual',
  'condition',
  'template',
  'delay',
  'ai_transform',
  'action_create_post',
  'action_live_banner',
  'action_live_control',
  'action_add_segment',
  'action_fetch_news',
  'action_http_request',
  'action_chart_rollover',
  'action_send_chat',
  'action_host_spotlight',
  'action_create_campaign',
  'action_ai_agency_pack',
  'action_social_publish',
]);

const workflowNodeSchema = z.object({
  id: z.string().trim().min(1).max(80),
  type: workflowNodeTypeSchema,
  label: z.string().trim().min(1).max(120),
  config: z.record(z.string(), z.unknown()).optional().default({}),
});

const workflowTriggerTypeSchema = z.enum(['event', 'schedule', 'webhook', 'manual']);

const workflowTriggerConfigSchema = z
  .object({
    event: z.union([n8nEventSchema, z.literal('news.imported')]).optional(),
    interval_minutes: z.number().int().min(5).max(10080).optional(),
    webhook_slug: z
      .string()
      .trim()
      .regex(/^[a-z0-9-]+$/, 'Webhook slug may only use lowercase letters, numbers, and hyphens.')
      .max(60)
      .optional(),
  })
  .optional()
  .default({});

const workflowBodySchema = z.object({
  name: z.string().trim().min(1).max(140),
  description: z.string().trim().max(500).optional().default(''),
  enabled: z.boolean().optional().default(false),
  trigger_type: workflowTriggerTypeSchema.optional().default('manual'),
  trigger_config: workflowTriggerConfigSchema,
  nodes: z.array(workflowNodeSchema).max(25).optional().default([]),
});

app.get('/api/workflows/templates', requireAdmin, (_req, res) => {
  res.json(WORKFLOW_TEMPLATES);
});

app.get('/api/workflows', requireAdmin, (_req, res) => {
  res.json(getAllWorkflows());
});

app.get('/api/workflow-runs', requireAdmin, (req, res) => {
  const limitParam = Number(req.query.limit || 60);
  const workflowId = typeof req.query.workflow_id === 'string' ? req.query.workflow_id : undefined;
  res.json(
    getWorkflowRuns({
      workflowId: workflowId || undefined,
      limit: Number.isFinite(limitParam) ? limitParam : 60,
    })
  );
});

app.get('/api/workflows/:id', requireAdmin, (req, res) => {
  const wf = getWorkflowById(String(req.params.id));
  if (!wf) {
    res.status(404).json({ error: 'Workflow not found.' });
    return;
  }
  res.json(wf);
});

app.post('/api/workflows', requireAdmin, (req, res) => {
  const parsed = workflowBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid workflow configuration.' });
    return;
  }
  const result = createWorkflow(parsed.data);
  res.status(201).json(result);
});

app.put('/api/workflows/:id', requireAdmin, (req, res) => {
  const parsed = workflowBodySchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid workflow configuration.' });
    return;
  }
  const result = updateWorkflow(String(req.params.id), parsed.data);
  if (!result) {
    res.status(404).json({ error: 'Workflow not found.' });
    return;
  }
  res.json(result);
});

app.delete('/api/workflows/:id', requireAdmin, (req, res) => {
  const deleted = deleteWorkflow(String(req.params.id));
  if (!deleted) {
    res.status(404).json({ error: 'Workflow not found.' });
    return;
  }
  res.json({ ok: true });
});

app.post('/api/workflows/:id/toggle', requireAdmin, (req, res) => {
  const existing = getWorkflowById(String(req.params.id));
  if (!existing) {
    res.status(404).json({ error: 'Workflow not found.' });
    return;
  }
  const enabled = typeof req.body?.enabled === 'boolean' ? req.body.enabled : !existing.enabled;
  const result = updateWorkflow(existing.id, { enabled });
  res.json(result?.workflow);
});

app.post('/api/workflows/:id/rotate-secret', requireAdmin, (req, res) => {
  const result = rotateWorkflowWebhookSecret(String(req.params.id));
  if (!result) {
    res.status(404).json({ error: 'Workflow not found.' });
    return;
  }
  res.json(result);
});

app.post('/api/workflows/:id/run', requireAdmin, async (req, res) => {
  const wf = getWorkflowById(String(req.params.id));
  if (!wf) {
    res.status(404).json({ error: 'Workflow not found.' });
    return;
  }
  const rawPayload = req.body?.payload;
  const payload =
    rawPayload && typeof rawPayload === 'object' && !Array.isArray(rawPayload)
      ? (rawPayload as Record<string, unknown>)
      : {};

  const run = await runWorkflow(wf.id, {
    triggerType: 'manual',
    triggerEvent: 'manual.test',
    payload,
    depth: 0,
  });
  res.json({ run, workflow: getWorkflowById(wf.id) });
});

app.get('/api/workflows/:id/runs', requireAdmin, (req, res) => {
  const wf = getWorkflowById(String(req.params.id));
  if (!wf) {
    res.status(404).json({ error: 'Workflow not found.' });
    return;
  }
  const limitParam = Number(req.query.limit || 30);
  res.json(getWorkflowRuns({ workflowId: wf.id, limit: Number.isFinite(limitParam) ? limitParam : 30 }));
});

// Public secret-authenticated inbound webhook trigger (replaces Make/n8n webhook URLs)
app.post('/api/workflows/hook/:slug', async (req, res) => {
  const clientIp = String(req.ip || req.socket.remoteAddress || '');
  if (!checkWorkflowWebhookRateLimit(clientIp)) {
    res.status(429).json({ error: 'Rate limit exceeded. Try again shortly.' });
    return;
  }

  const slug = String(req.params.slug || '').trim().toLowerCase();
  if (!slug || !/^[a-z0-9-]+$/.test(slug)) {
    res.status(400).json({ error: 'Invalid webhook slug.' });
    return;
  }

  const wf = getInternalWorkflowByWebhookSlug(slug);
  if (!wf || !wf.enabled) {
    res.status(404).json({ error: 'Active webhook workflow not found.' });
    return;
  }

  const headerSecret =
    typeof req.headers['x-workflow-secret'] === 'string'
      ? req.headers['x-workflow-secret'].trim()
      : req.headers.authorization?.startsWith('Bearer ')
        ? req.headers.authorization.slice('Bearer '.length).trim()
        : '';

  if (!verifyWorkflowWebhookSecret(wf, headerSecret)) {
    res.status(401).json({ error: 'Missing or invalid X-Workflow-Secret header.' });
    return;
  }

  const payload =
    req.body && typeof req.body === 'object' && !Array.isArray(req.body)
      ? (req.body as Record<string, unknown>)
      : { raw: req.body ?? null };

  const run = await runWorkflow(wf.id, {
    triggerType: 'webhook',
    triggerEvent: `webhook.${slug}`,
    payload,
    depth: 0,
  });

  if (!run) {
    res.status(500).json({ error: 'Workflow execution failed.' });
    return;
  }

  res.status(run.status === 'error' ? 500 : 200).json({
    ok: run.status !== 'error',
    run_id: run.id,
    status: run.status,
    duration_ms: run.duration_ms,
    ...(run.error_message ? { error: run.error_message } : {}),
  });
});

app.get('/sitemap.xml', (req, res) => {
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.send(buildSitemapXml(req));
});

app.get('/robots.txt', (req, res) => {
  const origin = getBaseOrigin(req);
  res
    .setHeader('Content-Type', 'text/plain; charset=utf-8')
    .send(`User-agent: *\nAllow: /\nDisallow: /admin\nSitemap: ${origin}/sitemap.xml\n`);
});

// ========================
// Vite Dev Middleware / Production SPA
// ========================
async function startServer() {
  // ========================
  // Native Marketing Bureau, Direct Social Media Hub & YouTube Upload API
  // (Zero Make.com / n8n / Zapier / Buffer)
  // ========================
  const socialOAuthCallbackHandler = async (req: Request, res: Response) => {
    const state = typeof req.query.state === 'string' ? req.query.state : undefined;
    const code = typeof req.query.code === 'string' ? req.query.code : undefined;
    const errorParam = typeof req.query.error === 'string' ? req.query.error : undefined;
    const cookieNonce =
      typeof req.cookies?.[SOCIAL_STATE_COOKIE_NAME] === 'string'
        ? req.cookies[SOCIAL_STATE_COOKIE_NAME]
        : undefined;

    res.clearCookie(SOCIAL_STATE_COOKIE_NAME, {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      path: SOCIAL_OAUTH_CALLBACK_PATH,
    });

    const result = await handleSocialOAuthCallback({
      state,
      code,
      cookieNonce,
      error: errorParam,
    });
    const html = renderSocialOAuthCallbackHtml(result.ok, result.platform, result.error);
    res.status(result.ok ? 200 : 400).setHeader('Content-Type', 'text/html; charset=utf-8').send(html);
  };

  // Register BOTH with and without trailing slash per OAuth rules
  app.get(SOCIAL_OAUTH_CALLBACK_PATH, (req, res) => {
    void socialOAuthCallbackHandler(req, res);
  });
  app.get(`${SOCIAL_OAUTH_CALLBACK_PATH}/`, (req, res) => {
    void socialOAuthCallbackHandler(req, res);
  });

  app.get('/api/social/overview', requireAdmin, (_req, res) => {
    res.json(getSocialHubOverview());
  });

  app.get('/api/social/platforms', requireAdmin, (_req, res) => {
    res.json(getAllSocialPlatformsInfo());
  });

  app.get('/api/social/oauth/:platform/url', requireAdmin, (req, res) => {
    const platform = String(req.params.platform || '').toLowerCase();
    if (!isSocialPlatform(platform)) {
      res.status(400).json({ error: 'Unsupported social platform.' });
      return;
    }
    try {
      const { url, nonce } = createSocialOAuthUrl(platform);
      res.cookie(SOCIAL_STATE_COOKIE_NAME, nonce, {
        httpOnly: true,
        secure: true,
        sameSite: 'none',
        path: SOCIAL_OAUTH_CALLBACK_PATH,
        maxAge: 10 * 60 * 1000,
      });
      res.json({ url });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Could not initiate OAuth connection.',
      });
    }
  });

  const manualTokenSchema = z.object({
    access_token: z.string().trim().min(10, 'Access token is too short.').max(4000),
    refresh_token: z.string().trim().max(4000).optional(),
    external_account_id: z.string().trim().min(1, 'Account / Page / Channel ID is required.').max(200),
    account_name: z.string().trim().min(1).max(140),
    account_handle: z.string().trim().max(140).optional(),
  });

  app.post('/api/social/platforms/:platform/token', requireAdmin, (req: AdminRequest, res) => {
    const platform = String(req.params.platform || '').toLowerCase();
    if (!isSocialPlatform(platform)) {
      res.status(400).json({ error: 'Unsupported social platform.' });
      return;
    }
    const parsed = manualTokenSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid token data.' });
      return;
    }
    const info = saveSocialAccountTokens({
      platform,
      authMode: 'manual_token',
      externalAccountId: parsed.data.external_account_id,
      accountName: parsed.data.account_name,
      accountHandle: parsed.data.account_handle,
      accessToken: parsed.data.access_token,
      refreshToken: parsed.data.refresh_token,
    });
    recordAdminAuditLog({
      actor_email: req.adminUser?.email || 'admin',
      actor_uid: req.adminUser?.uid || '',
      action: 'social.connected',
      target_type: 'social_account',
      target_id: platform,
      summary: `Connected ${info.label} account (${info.account_name})`,
    });
    res.json(info);
  });

  app.delete('/api/social/platforms/:platform', requireAdmin, (req: AdminRequest, res) => {
    const platform = String(req.params.platform || '').toLowerCase();
    if (!isSocialPlatform(platform)) {
      res.status(400).json({ error: 'Unsupported social platform.' });
      return;
    }
    disconnectSocialAccount(platform);
    recordAdminAuditLog({
      actor_email: req.adminUser?.email || 'admin',
      actor_uid: req.adminUser?.uid || '',
      action: 'social.disconnected',
      target_type: 'social_account',
      target_id: platform,
      summary: `Disconnected ${platform} account`,
    });
    res.json({ ok: true });
  });

  app.get('/api/social/youtube/channel', requireAdmin, async (_req, res) => {
    res.json(await fetchYouTubeChannelInfo());
  });

  app.get('/api/social/videos', requireAdmin, (_req, res) => {
    res.json(listUploadedVideos());
  });

  app.post('/api/social/upload-video', requireAdmin, (req, res) => {
    videoUpload.single('file')(req, res, (err: unknown) => {
      if (err) {
        const msg = err instanceof Error ? err.message : 'Video upload failed.';
        res.status(400).json({ error: msg });
        return;
      }
      if (!req.file) {
        res.status(400).json({ error: 'No video file provided.' });
        return;
      }
      res.status(201).json({
        url: `/uploads/videos/${req.file.filename}`,
        filename: req.file.filename,
        size_bytes: req.file.size,
      });
    });
  });

  const campaignBodySchema = z.object({
    name: z.string().trim().min(2).max(140),
    objective: z.string().trim().max(300).optional(),
    status: z.enum(['draft', 'active', 'paused', 'completed']).optional(),
    platforms: z.array(z.enum(['instagram', 'facebook', 'linkedin', 'x', 'tiktok', 'youtube'])).optional(),
    start_date: z.string().nullable().optional(),
    end_date: z.string().nullable().optional(),
    notes: z.string().trim().max(1200).optional(),
  });

  app.get('/api/social/campaigns', requireAdmin, (_req, res) => {
    res.json(listCampaigns());
  });

  app.post('/api/social/campaigns', requireAdmin, (req: AdminRequest, res) => {
    const parsed = campaignBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid campaign data.' });
      return;
    }
    const created = createCampaign(parsed.data);
    recordAdminAuditLog({
      actor_email: req.adminUser?.email || 'admin',
      actor_uid: req.adminUser?.uid || '',
      action: 'campaign.created',
      target_type: 'campaign',
      target_id: created.id,
      summary: `Created campaign "${created.name}"`,
    });
    res.status(201).json(created);
  });

  app.put('/api/social/campaigns/:id', requireAdmin, (req, res) => {
    const parsed = campaignBodySchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid campaign update.' });
      return;
    }
    const updated = updateCampaign(String(req.params.id), parsed.data);
    if (!updated) {
      res.status(404).json({ error: 'Campaign not found.' });
      return;
    }
    res.json(updated);
  });

  app.delete('/api/social/campaigns/:id', requireAdmin, (req, res) => {
    const ok = deleteCampaign(String(req.params.id));
    if (!ok) {
      res.status(404).json({ error: 'Campaign not found.' });
      return;
    }
    res.json({ ok: true });
  });

  const socialPostBodySchema = z.object({
    campaign_id: z.string().nullable().optional(),
    source_post_id: z.string().nullable().optional(),
    title: z.string().trim().min(1).max(180),
    caption: z.string().trim().max(5000).default(''),
    platform_captions: z.record(z.string(), z.string()).optional(),
    hashtags: z.array(z.string()).optional(),
    media_url: safeUrlSchema.optional().default(''),
    media_type: z.enum(['none', 'image', 'video']).optional().default('none'),
    link_url: safeUrlSchema.optional().default(''),
    platforms: z
      .array(z.enum(['instagram', 'facebook', 'linkedin', 'x', 'tiktok', 'youtube']))
      .min(1, 'Select at least one platform.'),
    youtube_title: z.string().trim().max(100).optional(),
    youtube_description: z.string().trim().max(5000).optional(),
    youtube_tags: z.array(z.string()).optional(),
    youtube_privacy: z.enum(['public', 'unlisted', 'private']).optional(),
    youtube_category_id: z.string().trim().max(10).optional(),
    scheduled_for: z.string().nullable().optional(),
    publish_now: z.boolean().optional(),
  });

  app.get('/api/social/posts', requireAdmin, (req, res) => {
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    const campaignId = typeof req.query.campaign_id === 'string' ? req.query.campaign_id : undefined;
    const platform = typeof req.query.platform === 'string' ? req.query.platform : undefined;
    res.json(listSocialPosts({ status, campaignId, platform }));
  });

  app.post('/api/social/posts', requireAdmin, async (req: AdminRequest, res) => {
    const parsed = socialPostBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid social post.' });
      return;
    }

    const created = createSocialPost({
      ...parsed.data,
      status: parsed.data.scheduled_for && !parsed.data.publish_now ? 'scheduled' : 'draft',
      created_by: req.adminUser?.email || 'admin',
    });

    if (parsed.data.publish_now) {
      const published = await publishSocialPostNow(created.id);
      recordAdminAuditLog({
        actor_email: req.adminUser?.email || 'admin',
        actor_uid: req.adminUser?.uid || '',
        action: 'social.publish_now',
        target_type: 'social_post',
        target_id: created.id,
        summary: `Published "${created.title}" directly to ${created.platforms.join(', ')}`,
      });
      res.status(201).json(published || created);
      return;
    }

    recordAdminAuditLog({
      actor_email: req.adminUser?.email || 'admin',
      actor_uid: req.adminUser?.uid || '',
      action: parsed.data.scheduled_for ? 'social.scheduled' : 'social.draft',
      target_type: 'social_post',
      target_id: created.id,
      summary: `${parsed.data.scheduled_for ? 'Scheduled' : 'Saved draft'} "${created.title}" (${created.platforms.join(', ')})`,
    });
    res.status(201).json(created);
  });

  app.post('/api/social/posts/:id/publish', requireAdmin, async (req: AdminRequest, res) => {
    const postId = String(req.params.id);
    const parsed = z
      .object({
        platforms: z
          .array(z.enum(['instagram', 'facebook', 'linkedin', 'x', 'tiktok', 'youtube']))
          .optional(),
      })
      .safeParse(req.body ?? {});
    const updated = await publishSocialPostNow(
      postId,
      parsed.success ? parsed.data.platforms : undefined
    );
    if (!updated) {
      res.status(404).json({ error: 'Social post not found.' });
      return;
    }
    recordAdminAuditLog({
      actor_email: req.adminUser?.email || 'admin',
      actor_uid: req.adminUser?.uid || '',
      action: 'social.published',
      target_type: 'social_post',
      target_id: updated.id,
      summary: `Dispatched "${updated.title}" (${updated.status})`,
    });
    res.json(updated);
  });

  app.delete('/api/social/posts/:id', requireAdmin, (req, res) => {
    const ok = deleteSocialPost(String(req.params.id));
    if (!ok) {
      res.status(404).json({ error: 'Social post not found.' });
      return;
    }
    res.json({ ok: true });
  });

  app.post('/api/social/generate-captions', requireAdmin, async (req, res) => {
    const parsed = z
      .object({
        topic: z.string().trim().min(3).max(500),
        link_url: safeUrlSchema.optional(),
        tone: z.string().trim().max(120).optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Enter a topic first.' });
      return;
    }
    try {
      const result = await generateSocialPlatformCaptions(parsed.data);
      res.json(result);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Could not generate captions.',
      });
    }
  });

  // ========================
  // 8-Department TV Station Operations (Admin only)
  // ========================
  const deptEnum = z.enum([
    'editorial',
    'music',
    'production',
    'video',
    'marketing',
    'calendar',
    'finance',
    'community',
  ]);
  const calendarItemSchema = z.object({
    title: z.string().trim().min(2).max(160),
    department: deptEnum,
    item_type: z.enum(['broadcast', 'release', 'video', 'campaign', 'deadline', 'meeting']),
    owner_host_id: z.string().trim().max(80).nullable().optional(),
    scheduled_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    scheduled_time: z.string().trim().max(16).optional(),
    status: z.enum(['planned', 'in_progress', 'ready', 'published']).optional(),
    notes: z.string().trim().max(1500).optional(),
  });
  const videoProjectSchema = z.object({
    title: z.string().trim().min(2).max(160),
    format: z.enum(['tv_show', 'reel', 'youtube', 'short', 'music_video', 'cover_art']),
    status: z.enum(['idea', 'filming', 'editing', 'review', 'ready', 'published']).optional(),
    owner_host_id: z.string().trim().max(80).nullable().optional(),
    due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
    video_url: safeUrlSchema.optional().or(z.literal('')),
    thumbnail_url: safeUrlSchema.optional().or(z.literal('')),
    notes: z.string().trim().max(1500).optional(),
  });
  const financeEntrySchema = z.object({
    title: z.string().trim().min(2).max(160),
    kind: z.enum(['income', 'expense']),
    category: z.enum(['sponsorship', 'royalties', 'streaming', 'production', 'marketing', 'software', 'talent', 'other']),
    amount_dkk: z.number().finite().min(0).max(100_000_000),
    entry_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    status: z.enum(['planned', 'invoiced', 'paid']).optional(),
    counterparty: z.string().trim().max(160).optional(),
    owner_host_id: z.string().trim().max(80).nullable().optional(),
    notes: z.string().trim().max(1500).optional(),
  });
  const legalRecordSchema = z.object({
    title: z.string().trim().min(2).max(180),
    record_type: z.enum(['artist_contract', 'master_rights', 'publishing', 'sponsorship', 'talent_release', 'nda']),
    party_name: z.string().trim().max(160).optional(),
    status: z.enum(['draft', 'review', 'signed', 'expiring', 'archived']).optional(),
    effective_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
    expires_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
    owner_host_id: z.string().trim().max(80).nullable().optional(),
    summary: z.string().trim().max(1500).optional(),
  });

  app.get('/api/departments/summary', requireAdmin, (_req, res) => {
    res.json(getDepartmentsSummary());
  });

  app.get('/api/departments/calendar', requireAdmin, (req, res) => {
    const dept = typeof req.query.department === 'string' ? req.query.department : undefined;
    res.json(listCalendarItems(dept));
  });

  app.post('/api/departments/calendar', requireAdmin, (req: AdminRequest, res) => {
    const parsed = calendarItemSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid calendar item.' });
      return;
    }
    const created = createCalendarItem(parsed.data);
    recordAdminAuditLog({
      actor_email: req.adminUser?.email || 'admin',
      actor_uid: req.adminUser?.uid || '',
      action: 'calendar.created',
      target_type: 'calendar_item',
      target_id: created.id,
      summary: `Scheduled "${created.title}" (${created.scheduled_date})`,
    });
    res.status(201).json(created);
  });

  app.put('/api/departments/calendar/:id', requireAdmin, (req, res) => {
    const parsed = calendarItemSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid calendar update.' });
      return;
    }
    const updated = updateCalendarItem(String(req.params.id), parsed.data);
    if (!updated) {
      res.status(404).json({ error: 'Calendar item not found.' });
      return;
    }
    res.json(updated);
  });

  app.delete('/api/departments/calendar/:id', requireAdmin, (req, res) => {
    if (!deleteCalendarItem(String(req.params.id))) {
      res.status(404).json({ error: 'Calendar item not found.' });
      return;
    }
    res.json({ ok: true });
  });

  app.get('/api/departments/videos', requireAdmin, (_req, res) => {
    res.json(listVideoProjects());
  });

  app.post('/api/departments/videos', requireAdmin, (req: AdminRequest, res) => {
    const parsed = videoProjectSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid video project.' });
      return;
    }
    const created = createVideoProject(parsed.data);
    recordAdminAuditLog({
      actor_email: req.adminUser?.email || 'admin',
      actor_uid: req.adminUser?.uid || '',
      action: 'video.created',
      target_type: 'video_project',
      target_id: created.id,
      summary: `Added video project "${created.title}" (${created.format})`,
    });
    res.status(201).json(created);
  });

  app.put('/api/departments/videos/:id', requireAdmin, (req, res) => {
    const parsed = videoProjectSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid video update.' });
      return;
    }
    const updated = updateVideoProject(String(req.params.id), parsed.data);
    if (!updated) {
      res.status(404).json({ error: 'Video project not found.' });
      return;
    }
    res.json(updated);
  });

  app.delete('/api/departments/videos/:id', requireAdmin, (req, res) => {
    if (!deleteVideoProject(String(req.params.id))) {
      res.status(404).json({ error: 'Video project not found.' });
      return;
    }
    res.json({ ok: true });
  });

  app.get('/api/departments/finance', requireAdmin, (_req, res) => {
    res.json(listFinanceEntries());
  });

  app.post('/api/departments/finance', requireAdmin, (req: AdminRequest, res) => {
    const parsed = financeEntrySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid finance entry.' });
      return;
    }
    const created = createFinanceEntry(parsed.data);
    recordAdminAuditLog({
      actor_email: req.adminUser?.email || 'admin',
      actor_uid: req.adminUser?.uid || '',
      action: 'finance.created',
      target_type: 'finance_entry',
      target_id: created.id,
      summary: `Recorded ${created.kind} "${created.title}" (${created.amount_dkk} DKK)`,
    });
    res.status(201).json(created);
  });

  app.put('/api/departments/finance/:id', requireAdmin, (req, res) => {
    const parsed = financeEntrySchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid finance update.' });
      return;
    }
    const updated = updateFinanceEntry(String(req.params.id), parsed.data);
    if (!updated) {
      res.status(404).json({ error: 'Finance entry not found.' });
      return;
    }
    res.json(updated);
  });

  app.delete('/api/departments/finance/:id', requireAdmin, (req, res) => {
    if (!deleteFinanceEntry(String(req.params.id))) {
      res.status(404).json({ error: 'Finance entry not found.' });
      return;
    }
    res.json({ ok: true });
  });

  app.get('/api/departments/legal', requireAdmin, (_req, res) => {
    res.json(listLegalRecords());
  });

  app.post('/api/departments/legal', requireAdmin, (req: AdminRequest, res) => {
    const parsed = legalRecordSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid legal record.' });
      return;
    }
    const created = createLegalRecord(parsed.data);
    recordAdminAuditLog({
      actor_email: req.adminUser?.email || 'admin',
      actor_uid: req.adminUser?.uid || '',
      action: 'legal.created',
      target_type: 'legal_record',
      target_id: created.id,
      summary: `Added legal record "${created.title}" (${created.status})`,
    });
    res.status(201).json(created);
  });

  app.put('/api/departments/legal/:id', requireAdmin, (req, res) => {
    const parsed = legalRecordSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid legal update.' });
      return;
    }
    const updated = updateLegalRecord(String(req.params.id), parsed.data);
    if (!updated) {
      res.status(404).json({ error: 'Legal record not found.' });
      return;
    }
    res.json(updated);
  });

  app.delete('/api/departments/legal/:id', requireAdmin, (req, res) => {
    if (!deleteLegalRecord(String(req.params.id))) {
      res.status(404).json({ error: 'Legal record not found.' });
      return;
    }
    res.json({ ok: true });
  });

  // --- Artist Profiles API ---
  const artistSchema = z.object({
    name: z.string().trim().min(1, 'Artist name is required.').max(120),
    slug: z.string().trim().max(100).optional(),
    tagline: z.string().trim().max(220).optional(),
    genre: z.string().trim().max(80).optional(),
    origin: z.string().trim().max(100).optional(),
    location: z.string().trim().max(100).optional(),
    bio: z.string().trim().max(600).optional(),
    full_bio: z.string().trim().max(6000).optional(),
    image_url: z.string().trim().max(500).optional(),
    banner_url: z.string().trim().max(500).optional(),
    featured: z.boolean().optional(),
    linked_host_id: z.string().trim().max(80).nullable().optional(),
    booking_email: z.string().trim().max(160).optional(),
    label: z.string().trim().max(120).optional(),
    formed_year: z.string().trim().max(12).optional(),
    social_links: z
      .object({
        spotify: z.string().trim().max(300).optional(),
        apple_music: z.string().trim().max(300).optional(),
        youtube: z.string().trim().max(300).optional(),
        youtube_music: z.string().trim().max(300).optional(),
        deezer: z.string().trim().max(300).optional(),
        tidal: z.string().trim().max(300).optional(),
        amazon_music: z.string().trim().max(300).optional(),
        pandora: z.string().trim().max(300).optional(),
        soundcloud: z.string().trim().max(300).optional(),
        instagram: z.string().trim().max(300).optional(),
        facebook: z.string().trim().max(300).optional(),
        tiktok: z.string().trim().max(300).optional(),
        x: z.string().trim().max(300).optional(),
        linkedin: z.string().trim().max(300).optional(),
        website: z.string().trim().max(300).optional(),
      })
      .optional(),
    press_highlights: z.array(z.string().trim().max(300)).max(12).optional(),
    accent_hex: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  });

  app.get('/api/artists', (req, res) => {
    const genre = typeof req.query.genre === 'string' ? req.query.genre : undefined;
    const featured = req.query.featured === '1' || req.query.featured === 'true';
    const q = typeof req.query.q === 'string' ? req.query.q : undefined;
    res.json(listArtists({ genre, featured: featured || undefined, q }));
  });

  app.get('/api/artists/:slug', (req, res) => {
    const detail = getArtistDetailBySlug(String(req.params.slug));
    if (!detail) {
      res.status(404).json({ error: 'Artist profile not found.' });
      return;
    }
    res.json(detail);
  });

  app.post('/api/artists', requireAdmin, (req: AdminRequest, res) => {
    const parsed = artistSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid artist profile.' });
      return;
    }
    const created = createArtist(parsed.data);
    recordAdminAuditLog({
      actor_email: req.adminUser?.email || 'admin',
      actor_uid: req.adminUser?.uid || '',
      action: 'artist.created',
      target_type: 'artist',
      target_id: created.id,
      summary: `Created artist profile "${created.name}"`,
    });
    res.status(201).json(created);
  });

  app.put('/api/artists/:id', requireAdmin, (req: AdminRequest, res) => {
    const parsed = artistSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid artist update.' });
      return;
    }
    const updated = updateArtist(String(req.params.id), parsed.data);
    if (!updated) {
      res.status(404).json({ error: 'Artist profile not found.' });
      return;
    }
    recordAdminAuditLog({
      actor_email: req.adminUser?.email || 'admin',
      actor_uid: req.adminUser?.uid || '',
      action: 'artist.updated',
      target_type: 'artist',
      target_id: updated.id,
      summary: `Updated artist profile "${updated.name}"`,
    });
    res.json(updated);
  });

  app.delete('/api/artists/:id', requireAdmin, (req: AdminRequest, res) => {
    const existing = getArtistDetailBySlug(String(req.params.id));
    if (!deleteArtist(String(req.params.id))) {
      res.status(404).json({ error: 'Artist profile not found.' });
      return;
    }
    recordAdminAuditLog({
      actor_email: req.adminUser?.email || 'admin',
      actor_uid: req.adminUser?.uid || '',
      action: 'artist.deleted',
      target_type: 'artist',
      target_id: String(req.params.id),
      summary: `Deleted artist profile "${existing?.artist.name || req.params.id}"`,
    });
    res.json({ ok: true });
  });

  app.use('/api/film', createFilmStudioRouter());
  app.use('/api/editor', createVideoEditorRouter());

  startPostScheduler();
  startNewsScheduler();
  startWeeklyChartScheduler();
  startWorkflowScheduler();
  startSocialScheduler();

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'custom',
    });
    app.use(vite.middlewares);

    app.get(/^(?!\/api\/|\/uploads\/|\/@|\/src\/|\/node_modules\/|\/assets\/).*/, async (req, res, next) => {
      try {
        const indexPath = path.resolve(process.cwd(), 'index.html');
        const template = fs.readFileSync(indexPath, 'utf8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, template);
        const withSeo = injectSeoIntoHtml(transformed, req);
        res.status(200).setHeader('Content-Type', 'text/html; charset=utf-8').end(withSeo);
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        next(err);
      }
    });
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const indexHtmlPath = path.join(distDir, 'index.html');
    app.use(express.static(distDir, { index: false }));
    app.get(/^(?!\/api\/|\/uploads\/).*/, (req, res) => {
      try {
        const template = fs.readFileSync(indexHtmlPath, 'utf8');
        const withSeo = injectSeoIntoHtml(template, req);
        res.status(200).setHeader('Content-Type', 'text/html; charset=utf-8').end(withSeo);
      } catch {
        res.sendFile(indexHtmlPath);
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Jacobi Music TV Virtual Studio running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
