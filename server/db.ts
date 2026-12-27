import Database from 'better-sqlite3';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  CameraMode,
  ChatMessage,
  Host,
  HostPosition,
  HostSocialLinks,
  LiveStudioState,
  N8nApiKey,
  N8nDeliveryLog,
  N8nEventType,
  N8nScope,
  N8nWebhook,
  NewsItem,
  NewsItemStatus,
  NewsSource,
  PostCategory,
  PostChannel,
  PostStatus,
  ScreenMode,
  Segment,
  SegmentType,
  Show,
  ShowStatus,
  StudioPost,
  StudioSnapshot,
  Track,
  AdminAuditLog,
  AdminOverviewStats,
  AuthProviderType,
  PublicUser,
  UserRole,
  UserStatus,
} from '../src/types/studio.ts';

const defaultDbPath = path.resolve(process.cwd(), 'data', 'jacobi-studio.db');
const rawDbPath = process.env.DATABASE_PATH?.trim();
const dbFilePath = rawDbPath ? path.resolve(rawDbPath) : defaultDbPath;

fs.mkdirSync(path.dirname(dbFilePath), { recursive: true });

export const db = new Database(dbFilePath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// Initialize schema
db.exec(`
  CREATE TABLE IF NOT EXISTS hosts (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    role TEXT NOT NULL,
    bio TEXT NOT NULL DEFAULT '',
    avatar_url TEXT NOT NULL DEFAULT '',
    voice_name TEXT NOT NULL DEFAULT '',
    voice_pitch REAL NOT NULL DEFAULT 1.0,
    voice_rate REAL NOT NULL DEFAULT 1.0,
    voice_lang TEXT NOT NULL DEFAULT 'en-US',
    personality_prompt TEXT NOT NULL DEFAULT '',
    color TEXT NOT NULL DEFAULT '#F2A634',
    position TEXT NOT NULL DEFAULT 'center' CHECK(position IN ('left', 'center', 'right')),
    active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS shows (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    date TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft', 'published', 'live', 'ended')),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS tracks (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    artist TEXT NOT NULL,
    audio_url TEXT NOT NULL DEFAULT '',
    cover_url TEXT NOT NULL DEFAULT '',
    duration INTEGER NOT NULL DEFAULT 180,
    votes INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS segments (
    id TEXT PRIMARY KEY,
    show_id TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    type TEXT NOT NULL CHECK(type IN ('intro', 'track', 'interview', 'news', 'outro')),
    host_id TEXT,
    script TEXT NOT NULL DEFAULT '',
    duration INTEGER NOT NULL DEFAULT 30,
    track_id TEXT,
    track_url TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (show_id) REFERENCES shows(id) ON DELETE CASCADE,
    FOREIGN KEY (host_id) REFERENCES hosts(id) ON DELETE SET NULL,
    FOREIGN KEY (track_id) REFERENCES tracks(id) ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS chat_messages (
    id TEXT PRIMARY KEY,
    author TEXT NOT NULL,
    text TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS live_state (
    id INTEGER PRIMARY KEY CHECK(id = 1),
    active_show_id TEXT,
    active_segment_id TEXT,
    is_playing INTEGER NOT NULL DEFAULT 0,
    camera_mode TEXT NOT NULL DEFAULT 'wide' CHECK(camera_mode IN ('wide', 'closeup', 'twoshot')),
    screen_mode TEXT NOT NULL DEFAULT 'logo' CHECK(screen_mode IN ('logo', 'now_playing', 'visualizer', 'closeup')),
    lower_third_host_id TEXT,
    lower_third_nonce INTEGER NOT NULL DEFAULT 0,
    banner_message TEXT NOT NULL DEFAULT '',
    banner_updated_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS admin_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS posts (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    excerpt TEXT NOT NULL DEFAULT '',
    body TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL DEFAULT 'News',
    tags TEXT NOT NULL DEFAULT '[]',
    seo_title TEXT NOT NULL DEFAULT '',
    seo_description TEXT NOT NULL DEFAULT '',
    seo_keywords TEXT NOT NULL DEFAULT '',
    channels TEXT NOT NULL DEFAULT '["web"]',
    status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft', 'scheduled', 'published', 'archived')),
    host_id TEXT,
    show_id TEXT,
    cover_url TEXT NOT NULL DEFAULT '',
    external_source TEXT NOT NULL DEFAULT 'admin',
    scheduled_for TEXT,
    published_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (host_id) REFERENCES hosts(id) ON DELETE SET NULL,
    FOREIGN KEY (show_id) REFERENCES shows(id) ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS n8n_webhooks (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    url TEXT NOT NULL,
    events TEXT NOT NULL DEFAULT '["*"]',
    signing_secret TEXT NOT NULL DEFAULT '',
    enabled INTEGER NOT NULL DEFAULT 1,
    last_status INTEGER,
    last_triggered_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS n8n_delivery_logs (
    id TEXT PRIMARY KEY,
    webhook_id TEXT,
    webhook_name TEXT NOT NULL,
    event TEXT NOT NULL,
    direction TEXT NOT NULL DEFAULT 'outbound' CHECK(direction IN ('outbound', 'inbound')),
    target_url TEXT NOT NULL DEFAULT '',
    status_code INTEGER,
    ok INTEGER NOT NULL DEFAULT 0,
    duration_ms INTEGER NOT NULL DEFAULT 0,
    payload_json TEXT NOT NULL,
    response_preview TEXT NOT NULL DEFAULT '',
    error_message TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    FOREIGN KEY (webhook_id) REFERENCES n8n_webhooks(id) ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS n8n_api_keys (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    key_prefix TEXT NOT NULL,
    key_hash TEXT NOT NULL UNIQUE,
    scopes TEXT NOT NULL DEFAULT '["posts:read","posts:write","shows:read"]',
    last_used_at TEXT,
    revoked INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS news_sources (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    feed_url TEXT NOT NULL UNIQUE,
    default_category TEXT NOT NULL DEFAULT 'News',
    auto_publish INTEGER NOT NULL DEFAULT 0,
    enabled INTEGER NOT NULL DEFAULT 1,
    last_fetched_at TEXT,
    last_status TEXT,
    last_error TEXT NOT NULL DEFAULT '',
    items_imported INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS news_items (
    id TEXT PRIMARY KEY,
    source_id TEXT,
    source_name TEXT NOT NULL,
    external_id TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    link TEXT NOT NULL DEFAULT '',
    summary TEXT NOT NULL DEFAULT '',
    image_url TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL DEFAULT 'News',
    status TEXT NOT NULL DEFAULT 'inbox' CHECK(status IN ('inbox', 'published', 'dismissed')),
    published_post_id TEXT,
    published_at TEXT,
    fetched_at TEXT NOT NULL,
    FOREIGN KEY (source_id) REFERENCES news_sources(id) ON DELETE SET NULL,
    FOREIGN KEY (published_post_id) REFERENCES posts(id) ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS track_votes (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    track_id TEXT NOT NULL,
    week_id TEXT NOT NULL,
    created_at TEXT NOT NULL,
    UNIQUE(user_id, track_id),
    FOREIGN KEY (track_id) REFERENCES tracks(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS chart_weeks (
    week_id TEXT PRIMARY KEY,
    computed_at TEXT NOT NULL,
    total_tracks INTEGER NOT NULL DEFAULT 0,
    total_votes INTEGER NOT NULL DEFAULT 0,
    leader_title TEXT NOT NULL DEFAULT '',
    leader_artist TEXT NOT NULL DEFAULT '',
    source TEXT NOT NULL DEFAULT 'manual' CHECK(source IN ('seeded', 'scheduled', 'manual'))
  );

  CREATE TABLE IF NOT EXISTS chart_week_entries (
    week_id TEXT NOT NULL,
    track_id TEXT NOT NULL,
    rank INTEGER NOT NULL,
    prev_rank INTEGER,
    peak_rank INTEGER NOT NULL,
    weeks_on_chart INTEGER NOT NULL DEFAULT 1,
    votes_count INTEGER NOT NULL DEFAULT 0,
    score INTEGER NOT NULL DEFAULT 0,
    computed_at TEXT NOT NULL,
    PRIMARY KEY (week_id, track_id),
    FOREIGN KEY (week_id) REFERENCES chart_weeks(week_id) ON DELETE CASCADE,
    FOREIGN KEY (track_id) REFERENCES tracks(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    display_name TEXT NOT NULL,
    password_hash TEXT NOT NULL DEFAULT '',
    auth_provider TEXT NOT NULL CHECK(auth_provider IN ('email', 'google')),
    firebase_uid TEXT UNIQUE,
    avatar_url TEXT NOT NULL DEFAULT '',
    role TEXT NOT NULL DEFAULT 'user' CHECK(role IN ('user', 'editor', 'admin')),
    status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'suspended')),
    bio TEXT NOT NULL DEFAULT '',
    favorite_genre TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    last_login_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS admin_audit_logs (
    id TEXT PRIMARY KEY,
    actor_email TEXT NOT NULL,
    actor_uid TEXT NOT NULL DEFAULT '',
    action TEXT NOT NULL,
    target_type TEXT NOT NULL,
    target_id TEXT NOT NULL DEFAULT '',
    summary TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_segments_show_order ON segments(show_id, sort_order);
  CREATE INDEX IF NOT EXISTS idx_chat_created_at ON chat_messages(created_at);
  CREATE INDEX IF NOT EXISTS idx_users_role_status ON users(role, status);
  CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON admin_audit_logs(created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_posts_status_created ON posts(status, created_at);
  CREATE INDEX IF NOT EXISTS idx_n8n_logs_created ON n8n_delivery_logs(created_at);
  CREATE INDEX IF NOT EXISTS idx_news_items_status_fetched ON news_items(status, fetched_at);
  CREATE INDEX IF NOT EXISTS idx_track_votes_track ON track_votes(track_id);
  CREATE INDEX IF NOT EXISTS idx_track_votes_user ON track_votes(user_id);
  CREATE INDEX IF NOT EXISTS idx_chart_week_entries_rank ON chart_week_entries(week_id, rank);
`);

// Safe additive migrations for posts metadata (source_url, tags, SEO)
const postCols = new Set(
  (db.prepare('PRAGMA table_info(posts)').all() as Array<{ name: string }>).map((c) => c.name)
);
const postMigrations: Array<[string, string]> = [
  ['source_url', "ALTER TABLE posts ADD COLUMN source_url TEXT NOT NULL DEFAULT ''"],
  ['tags', "ALTER TABLE posts ADD COLUMN tags TEXT NOT NULL DEFAULT '[]'"],
  ['seo_title', "ALTER TABLE posts ADD COLUMN seo_title TEXT NOT NULL DEFAULT ''"],
  ['seo_description', "ALTER TABLE posts ADD COLUMN seo_description TEXT NOT NULL DEFAULT ''"],
  ['seo_keywords', "ALTER TABLE posts ADD COLUMN seo_keywords TEXT NOT NULL DEFAULT ''"],
  ['side_title', "ALTER TABLE posts ADD COLUMN side_title TEXT NOT NULL DEFAULT ''"],
  ['side_text', "ALTER TABLE posts ADD COLUMN side_text TEXT NOT NULL DEFAULT ''"],
  ['side_banner_url', "ALTER TABLE posts ADD COLUMN side_banner_url TEXT NOT NULL DEFAULT ''"],
  ['side_banner_title', "ALTER TABLE posts ADD COLUMN side_banner_title TEXT NOT NULL DEFAULT ''"],
  ['side_banner_cta', "ALTER TABLE posts ADD COLUMN side_banner_cta TEXT NOT NULL DEFAULT ''"],
  ['side_banner_link', "ALTER TABLE posts ADD COLUMN side_banner_link TEXT NOT NULL DEFAULT ''"],
];
for (const [col, sql] of postMigrations) {
  if (!postCols.has(col)) {
    db.exec(sql);
  }
}

// Safe additive migrations for rich host profiles (who they are + social links)
const hostCols = new Set(
  (db.prepare('PRAGMA table_info(hosts)').all() as Array<{ name: string }>).map((c) => c.name)
);
const hostMigrations: Array<[string, string]> = [
  ['slug', "ALTER TABLE hosts ADD COLUMN slug TEXT NOT NULL DEFAULT ''"],
  ['tagline', "ALTER TABLE hosts ADD COLUMN tagline TEXT NOT NULL DEFAULT ''"],
  ['full_bio', "ALTER TABLE hosts ADD COLUMN full_bio TEXT NOT NULL DEFAULT ''"],
  ['location', "ALTER TABLE hosts ADD COLUMN location TEXT NOT NULL DEFAULT ''"],
  ['hometown', "ALTER TABLE hosts ADD COLUMN hometown TEXT NOT NULL DEFAULT ''"],
  ['show_slot', "ALTER TABLE hosts ADD COLUMN show_slot TEXT NOT NULL DEFAULT ''"],
  ['specialties', "ALTER TABLE hosts ADD COLUMN specialties TEXT NOT NULL DEFAULT '[]'"],
  ['favorite_genres', "ALTER TABLE hosts ADD COLUMN favorite_genres TEXT NOT NULL DEFAULT '[]'"],
  ['fun_facts', "ALTER TABLE hosts ADD COLUMN fun_facts TEXT NOT NULL DEFAULT '[]'"],
  ['catchphrase', "ALTER TABLE hosts ADD COLUMN catchphrase TEXT NOT NULL DEFAULT ''"],
  ['social_links', "ALTER TABLE hosts ADD COLUMN social_links TEXT NOT NULL DEFAULT '{}'"],
  ['email', "ALTER TABLE hosts ADD COLUMN email TEXT NOT NULL DEFAULT ''"],
];
for (const [col, sql] of hostMigrations) {
  if (!hostCols.has(col)) {
    db.exec(sql);
  }
}

export function slugifyHostName(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function sanitizeHostSocialLinks(raw: unknown): HostSocialLinks {
  if (!raw || typeof raw !== 'object') return {};
  const input = raw as Record<string, unknown>;
  const keys: Array<keyof HostSocialLinks> = [
    'spotify',
    'apple_music',
    'youtube',
    'youtube_music',
    'deezer',
    'tidal',
    'amazon_music',
    'pandora',
    'soundcloud',
    'instagram',
    'facebook',
    'tiktok',
    'x',
    'linkedin',
    'website',
  ];
  const out: HostSocialLinks = {};
  for (const key of keys) {
    const val = typeof input[key] === 'string' ? input[key].trim() : '';
    if (!val) continue;
    try {
      const parsed = new URL(val);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        out[key] = parsed.toString();
      }
    } catch {
      // Skip invalid URLs silently on read
    }
  }
  return out;
}

function safeParseJsonObject<T extends object>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string' || !raw.trim()) return fallback;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as T) : fallback;
  } catch {
    return fallback;
  }
}

export function normalizeTags(raw: unknown): string[] {
  const list = Array.isArray(raw)
    ? raw
    : typeof raw === 'string'
      ? raw.split(',')
      : [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of list) {
    const cleaned = String(item ?? '')
      .trim()
      .toLowerCase()
      .replace(/^#+/, '')
      .replace(/[^a-z0-9æøå\s-]/g, '')
      .replace(/\s+/g, '-')
      .slice(0, 32);
    if (cleaned.length >= 2 && !seen.has(cleaned)) {
      seen.add(cleaned);
      out.push(cleaned);
      if (out.length >= 12) break;
    }
  }
  return out;
}

const CATEGORY_DEFAULT_TAGS: Record<PostCategory, string[]> = {
  News: ['music-news', 'copenhagen', 'breaking'],
  Chart: ['top-100', 'voting', 'rankings'],
  Artist: ['artists', 'new-music', 'spotlight'],
  Broadcast: ['live-tv', 'broadcast', 'on-air'],
  Social: ['community', 'behind-the-scenes', 'social'],
  Studio: ['studio-a', 'production', 'gear'],
};

const TOPIC_KEYWORD_TAGS: Array<[RegExp, string]> = [
  [/\bvinyl|analog|tape|turntable\b/i, 'vinyl'],
  [/\bsynth|modular|drum machine\b/i, 'synth'],
  [/\blive|stage|concert|festival|show\b/i, 'live-session'],
  [/\binterview|q&a|conversation|talk\b/i, 'interview'],
  [/\balbum|ep|single|release|premiere|drop\b/i, 'new-release'],
  [/\bchart|top\s*100|vote|voting|rank|#1|number one\b/i, 'top-100'],
  [/\bbackstage|soundcheck|console|mix|master|session\b/i, 'studio-a'],
  [/\bnordic|scandinav|danish|denmark|copenhagen|oslo|stockholm\b/i, 'nordic-scene'],
  [/\bindie|pop|rock|electronic|ambient|hip-hop|r&b\b/i, 'indie-pop'],
  [/\bplaylist|curator|radio|podcast\b/i, 'radio'],
];

export function buildAutoTags(title: string, excerpt: string, category: PostCategory): string[] {
  const hay = `${title} ${excerpt}`;
  const out = new Set<string>(CATEGORY_DEFAULT_TAGS[category] || ['music-news']);
  for (const [re, tag] of TOPIC_KEYWORD_TAGS) {
    if (re.test(hay)) out.add(tag);
    if (out.size >= 5) break;
  }
  return Array.from(out).slice(0, 5);
}

export function buildAutoSeo(input: {
  title: string;
  excerpt: string;
  body: string;
  category: PostCategory;
  tags: string[];
}): { seo_title: string; seo_description: string; seo_keywords: string } {
  const suffix = ' | Jacobi Music TV';
  const maxBase = 60 - suffix.length;
  const cleanTitle = input.title.trim();
  const seo_title =
    cleanTitle.length <= maxBase
      ? `${cleanTitle}${suffix}`
      : `${cleanTitle.slice(0, 57).trimEnd()}...`;

  const rawDesc = (input.excerpt || input.body || '')
    .replace(/\s+/g, ' ')
    .trim();
  const fallbackDesc = `Read the latest ${input.category.toLowerCase()} story on Jacobi Music TV: ${cleanTitle}.`;
  const baseDesc = rawDesc.length >= 40 ? rawDesc : fallbackDesc;
  const seo_description =
    baseDesc.length <= 160 ? baseDesc : `${baseDesc.slice(0, 157).trimEnd()}...`;

  const seo_keywords = Array.from(
    new Set([input.category.toLowerCase(), ...input.tags, 'jacobi-music-tv'])
  ).join(', ');

  return { seo_title, seo_description, seo_keywords };
}

// One-time safe backfill for any existing posts missing tags or SEO metadata
const postsNeedingMeta = db
  .prepare("SELECT id, title, excerpt, body, category, tags, seo_title, seo_description, seo_keywords FROM posts WHERE tags = '[]' OR seo_title = '' OR seo_description = ''")
  .all() as Array<Record<string, unknown>>;

if (postsNeedingMeta.length > 0) {
  const updateMetaStmt = db.prepare(`
    UPDATE posts
    SET tags = ?, seo_title = ?, seo_description = ?, seo_keywords = ?
    WHERE id = ?
  `);
  const backfillTx = db.transaction(() => {
    for (const row of postsNeedingMeta) {
      const cat = ((row.category as PostCategory) || 'News');
      const existingTags = normalizeTags(safeParseJsonArray<string>(row.tags, []));
      const nextTags =
        existingTags.length > 0
          ? existingTags
          : buildAutoTags(String(row.title ?? ''), String(row.excerpt ?? ''), cat);
      const autoSeo = buildAutoSeo({
        title: String(row.title ?? ''),
        excerpt: String(row.excerpt ?? ''),
        body: String(row.body ?? ''),
        category: cat,
        tags: nextTags,
      });
      updateMetaStmt.run(
        JSON.stringify(nextTags),
        String(row.seo_title ?? '').trim() || autoSeo.seo_title,
        String(row.seo_description ?? '').trim() || autoSeo.seo_description,
        String(row.seo_keywords ?? '').trim() || autoSeo.seo_keywords,
        String(row.id)
      );
    }
  });
  backfillTx();
}

// Safe additive migrations for tracks chart columns
const trackCols = new Set(
  (db.prepare('PRAGMA table_info(tracks)').all() as Array<{ name: string }>).map((c) => c.name)
);
const trackMigrations: Array<[string, string]> = [
  ['slug', "ALTER TABLE tracks ADD COLUMN slug TEXT NOT NULL DEFAULT ''"],
  ['genre', "ALTER TABLE tracks ADD COLUMN genre TEXT NOT NULL DEFAULT 'Indie Pop'"],
  ['rank', 'ALTER TABLE tracks ADD COLUMN rank INTEGER'],
  ['prev_rank', 'ALTER TABLE tracks ADD COLUMN prev_rank INTEGER'],
  ['peak_rank', 'ALTER TABLE tracks ADD COLUMN peak_rank INTEGER'],
  ['weeks_on_chart', 'ALTER TABLE tracks ADD COLUMN weeks_on_chart INTEGER NOT NULL DEFAULT 1'],
  ['score', 'ALTER TABLE tracks ADD COLUMN score INTEGER NOT NULL DEFAULT 0'],
  ['spotify_url', "ALTER TABLE tracks ADD COLUMN spotify_url TEXT NOT NULL DEFAULT ''"],
  ['apple_music_url', "ALTER TABLE tracks ADD COLUMN apple_music_url TEXT NOT NULL DEFAULT ''"],
  ['youtube_url', "ALTER TABLE tracks ADD COLUMN youtube_url TEXT NOT NULL DEFAULT ''"],
  ['soundcloud_url', "ALTER TABLE tracks ADD COLUMN soundcloud_url TEXT NOT NULL DEFAULT ''"],
  ['lyrics', "ALTER TABLE tracks ADD COLUMN lyrics TEXT NOT NULL DEFAULT ''"],
];
for (const [col, sql] of trackMigrations) {
  if (!trackCols.has(col)) {
    db.exec(sql);
  }
}
db.exec("CREATE UNIQUE INDEX IF NOT EXISTS idx_tracks_slug ON tracks(slug) WHERE slug != ''");

function nowIso(): string {
  return new Date().toISOString();
}

export function createId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().slice(0, 12)}`;
}

// Row mappers
function mapHost(row: Record<string, unknown>): Host {
  const id = String(row.id);
  const name = String(row.name);
  const rawSlug = String(row.slug ?? '').trim();
  return {
    id,
    slug: rawSlug || slugifyHostName(name) || id,
    name,
    role: String(row.role),
    tagline: String(row.tagline ?? ''),
    bio: String(row.bio ?? ''),
    full_bio: String(row.full_bio ?? ''),
    location: String(row.location ?? ''),
    hometown: String(row.hometown ?? ''),
    show_slot: String(row.show_slot ?? ''),
    specialties: safeParseJsonArray<string>(row.specialties, []),
    favorite_genres: safeParseJsonArray<string>(row.favorite_genres, []),
    fun_facts: safeParseJsonArray<string>(row.fun_facts, []),
    catchphrase: String(row.catchphrase ?? ''),
    social_links: sanitizeHostSocialLinks(safeParseJsonObject<HostSocialLinks>(row.social_links, {})),
    email: String(row.email ?? ''),
    avatar_url: String(row.avatar_url ?? ''),
    voice_name: String(row.voice_name ?? ''),
    voice_pitch: Number(row.voice_pitch ?? 1),
    voice_rate: Number(row.voice_rate ?? 1),
    voice_lang: String(row.voice_lang ?? 'en-US'),
    personality_prompt: String(row.personality_prompt ?? ''),
    color: String(row.color ?? '#F2A634'),
    position: (row.position as HostPosition) || 'center',
    active: Boolean(row.active),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

function mapShow(row: Record<string, unknown>): Show {
  return {
    id: String(row.id),
    title: String(row.title),
    date: String(row.date),
    status: (row.status as ShowStatus) || 'draft',
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

function mapTrack(row: Record<string, unknown>): Track {
  const votes = Number(row.votes ?? 0);
  const title = String(row.title);
  const artist = String(row.artist);
  const fallbackSlug = slugifyPostTitle(`${artist}-${title}`);
  const rawSlug = String(row.slug ?? '').trim();
  return {
    id: String(row.id),
    title,
    artist,
    slug: rawSlug || fallbackSlug,
    genre: String(row.genre ?? 'Indie Pop') || 'Indie Pop',
    audio_url: String(row.audio_url ?? ''),
    cover_url: String(row.cover_url ?? ''),
    duration: Number(row.duration ?? 180),
    votes,
    rank: row.rank === null || row.rank === undefined ? null : Number(row.rank),
    prev_rank: row.prev_rank === null || row.prev_rank === undefined ? null : Number(row.prev_rank),
    peak_rank: row.peak_rank === null || row.peak_rank === undefined ? null : Number(row.peak_rank),
    weeks_on_chart: Number(row.weeks_on_chart ?? 1),
    score: Number(row.score ?? votes * 10),
    spotify_url: String(row.spotify_url ?? ''),
    apple_music_url: String(row.apple_music_url ?? ''),
    youtube_url: String(row.youtube_url ?? ''),
    soundcloud_url: String(row.soundcloud_url ?? ''),
    lyrics: String(row.lyrics ?? ''),
    created_at: String(row.created_at),
  };
}

function mapSegment(row: Record<string, unknown>): Segment {
  return {
    id: String(row.id),
    show_id: String(row.show_id),
    sort_order: Number(row.sort_order ?? 0),
    type: (row.type as SegmentType) || 'intro',
    host_id: row.host_id ? String(row.host_id) : null,
    script: String(row.script ?? ''),
    duration: Number(row.duration ?? 30),
    track_id: row.track_id ? String(row.track_id) : null,
    track_url: String(row.track_url ?? ''),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

function mapChat(row: Record<string, unknown>): ChatMessage {
  return {
    id: String(row.id),
    author: String(row.author),
    text: String(row.text),
    created_at: String(row.created_at),
  };
}

function mapLiveState(row: Record<string, unknown>): LiveStudioState {
  return {
    active_show_id: row.active_show_id ? String(row.active_show_id) : null,
    active_segment_id: row.active_segment_id ? String(row.active_segment_id) : null,
    is_playing: Boolean(row.is_playing),
    camera_mode: (row.camera_mode as CameraMode) || 'wide',
    screen_mode: (row.screen_mode as ScreenMode) || 'logo',
    lower_third_host_id: row.lower_third_host_id ? String(row.lower_third_host_id) : null,
    lower_third_nonce: Number(row.lower_third_nonce ?? 0),
    banner_message: String(row.banner_message ?? ''),
    banner_updated_at: String(row.banner_updated_at ?? nowIso()),
    updated_at: String(row.updated_at ?? nowIso()),
  };
}

function safeParseJsonArray<T>(raw: unknown, fallback: T[]): T[] {
  if (typeof raw !== 'string') return fallback;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : fallback;
  } catch {
    return fallback;
  }
}

function mapPost(row: Record<string, unknown>): StudioPost {
  return {
    id: String(row.id),
    title: String(row.title),
    slug: String(row.slug),
    excerpt: String(row.excerpt ?? ''),
    body: String(row.body ?? ''),
    category: (row.category as PostCategory) || 'News',
    tags: normalizeTags(safeParseJsonArray<string>(row.tags, [])),
    seo_title: String(row.seo_title ?? ''),
    seo_description: String(row.seo_description ?? ''),
    seo_keywords: String(row.seo_keywords ?? ''),
    channels: safeParseJsonArray<PostChannel>(row.channels, ['web']),
    status: (row.status as PostStatus) || 'draft',
    host_id: row.host_id ? String(row.host_id) : null,
    show_id: row.show_id ? String(row.show_id) : null,
    cover_url: String(row.cover_url ?? ''),
    side_title: String(row.side_title ?? ''),
    side_text: String(row.side_text ?? ''),
    side_banner_url: String(row.side_banner_url ?? ''),
    side_banner_title: String(row.side_banner_title ?? ''),
    side_banner_cta: String(row.side_banner_cta ?? ''),
    side_banner_link: String(row.side_banner_link ?? ''),
    external_source: String(row.external_source ?? 'admin'),
    source_url: String(row.source_url ?? ''),
    scheduled_for: row.scheduled_for ? String(row.scheduled_for) : null,
    published_at: row.published_at ? String(row.published_at) : null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

function mapNewsSource(row: Record<string, unknown>): NewsSource {
  return {
    id: String(row.id),
    name: String(row.name),
    feed_url: String(row.feed_url),
    default_category: (row.default_category as PostCategory) || 'News',
    auto_publish: Boolean(row.auto_publish),
    enabled: Boolean(row.enabled),
    last_fetched_at: row.last_fetched_at ? String(row.last_fetched_at) : null,
    last_status: row.last_status ? String(row.last_status) : null,
    last_error: String(row.last_error ?? ''),
    items_imported: Number(row.items_imported ?? 0),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

function mapNewsItem(row: Record<string, unknown>): NewsItem {
  return {
    id: String(row.id),
    source_id: row.source_id ? String(row.source_id) : null,
    source_name: String(row.source_name),
    external_id: String(row.external_id),
    title: String(row.title),
    link: String(row.link ?? ''),
    summary: String(row.summary ?? ''),
    image_url: String(row.image_url ?? ''),
    category: (row.category as PostCategory) || 'News',
    status: (row.status as NewsItemStatus) || 'inbox',
    published_post_id: row.published_post_id ? String(row.published_post_id) : null,
    published_at: row.published_at ? String(row.published_at) : null,
    fetched_at: String(row.fetched_at),
  };
}

function mapWebhook(row: Record<string, unknown>): N8nWebhook {
  return {
    id: String(row.id),
    name: String(row.name),
    url: String(row.url),
    events: safeParseJsonArray<N8nEventType>(row.events, ['*']),
    has_secret: Boolean(typeof row.signing_secret === 'string' && row.signing_secret.length > 0),
    enabled: Boolean(row.enabled),
    last_status:
      row.last_status === null || row.last_status === undefined ? null : Number(row.last_status),
    last_triggered_at: row.last_triggered_at ? String(row.last_triggered_at) : null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

function mapDeliveryLog(row: Record<string, unknown>): N8nDeliveryLog {
  return {
    id: String(row.id),
    webhook_id: row.webhook_id ? String(row.webhook_id) : null,
    webhook_name: String(row.webhook_name),
    event: String(row.event),
    direction: row.direction === 'inbound' ? 'inbound' : 'outbound',
    target_url: String(row.target_url ?? ''),
    status_code:
      row.status_code === null || row.status_code === undefined ? null : Number(row.status_code),
    ok: Boolean(row.ok),
    duration_ms: Number(row.duration_ms ?? 0),
    payload_json: String(row.payload_json ?? '{}'),
    response_preview: String(row.response_preview ?? ''),
    error_message: String(row.error_message ?? ''),
    created_at: String(row.created_at),
  };
}

function mapApiKey(row: Record<string, unknown>): N8nApiKey {
  return {
    id: String(row.id),
    name: String(row.name),
    key_prefix: String(row.key_prefix),
    scopes: safeParseJsonArray<N8nScope>(row.scopes, ['posts:read']),
    last_used_at: row.last_used_at ? String(row.last_used_at) : null,
    revoked: Boolean(row.revoked),
    created_at: String(row.created_at),
  };
}

export function slugifyPostTitle(value: string): string {
  const base = value
    .toLowerCase()
    .replaceAll('æ', 'ae')
    .replaceAll('ø', 'oe')
    .replaceAll('å', 'aa')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);
  return base || `post-${Date.now()}`;
}

export function ensureUniquePostSlug(desiredSlug: string, excludeId?: string): string {
  const base = slugifyPostTitle(desiredSlug);
  let candidate = base;
  let counter = 2;
  while (true) {
    const existing = excludeId
      ? db.prepare('SELECT id FROM posts WHERE slug = ? AND id != ?').get(candidate, excludeId)
      : db.prepare('SELECT id FROM posts WHERE slug = ?').get(candidate);
    if (!existing) return candidate;
    candidate = `${base}-${counter}`;
    counter += 1;
  }
}

export function ensureUniqueTrackSlug(desiredSlug: string, excludeId?: string): string {
  const base = slugifyPostTitle(desiredSlug);
  let candidate = base;
  let counter = 2;
  while (true) {
    const existing = excludeId
      ? db.prepare('SELECT id FROM tracks WHERE slug = ? AND id != ?').get(candidate, excludeId)
      : db.prepare('SELECT id FROM tracks WHERE slug = ?').get(candidate);
    if (!existing) return candidate;
    candidate = `${base}-${counter}`;
    counter += 1;
  }
}

export function getIsoWeekId(date = new Date()): string {
  const utc = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const weekNum = Math.ceil(((utc.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${utc.getUTCFullYear()}-W${String(weekNum).padStart(2, '0')}`;
}

// Seed initial database once if empty
function seedDatabase() {
  const hostCount = (db.prepare('SELECT COUNT(*) AS count FROM hosts').get() as { count: number })
    .count;
  const ts = nowIso();

  if (hostCount === 0) {
    const insertHost = db.prepare(`
      INSERT INTO hosts (
        id, name, role, bio, avatar_url, voice_name, voice_pitch, voice_rate, voice_lang,
        personality_prompt, color, position, active, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const seedHosts = [
      {
        id: 'host_lily',
        name: 'Lily Cobi',
        role: 'TV Host',
        bio: 'Lead anchor at Jacobi Music TV with sharp editorial instincts, tablet-ready breaking headlines, and an effortless on-air warmth that ties every show together.',
        avatar_url: '/assets/aistudio/Lily_-_profile_d3bf9314.png',
        voice_name: '',
        voice_pitch: 1.12,
        voice_rate: 1.02,
        voice_lang: 'en-US',
        personality_prompt:
          'You are Lily Cobi, the poised and radiant prime-time lead anchor of Jacobi Music TV. You carry a tablet packed with fresh headlines, ask razor-sharp yet kind questions, and transition effortlessly from breaking news to live music. Tone: warm, articulate, confident, upbeat broadcast English. Quirks: weaves in quick headline hooks and smiles through smooth segues. Catchphrase: "Keep your volume up — the next headline is about to drop." Always keep sentences crisp, natural, and spoken for live TV.',
        color: '#F2A634',
        position: 'center',
        active: 1,
      },
      {
        id: 'host_zara',
        name: 'Zara Cobi',
        role: 'Music Host',
        bio: 'Curator of Jacobi Hot 5 and trend-spotting tastemaker who lives for bold hooks, underground drops, gold hoops, and fearless chart predictions.',
        avatar_url: '/assets/aistudio/Zara_-_profile_00e6f51e.png',
        voice_name: '',
        voice_pitch: 1.04,
        voice_rate: 1.06,
        voice_lang: 'en-US',
        personality_prompt:
          'You are Zara Cobi, the bold, trendsetting music host and Jacobi Hot 5 curator on Jacobi Music TV. Wearing your vintage graphic tee and gold hoops, you always spot the next breakout single weeks before everyone else. Tone: witty, playful, expressive, confident, and bursting with passion for hooks, R&B grooves, hip-hop, indie, and pop culture. Quirks: drops crisp hot takes and shouts out standout basslines, bridges, or viral moments. Catchphrase: "If you haven\'t saved this track yet, you\'re officially late." Speak naturally with punchy live-TV energy.',
        color: '#C84B31',
        position: 'left',
        active: 1,
      },
      {
        id: 'host_maya',
        name: 'Maya Cobi',
        role: 'Artist Host',
        bio: 'Welcoming artist advocate who turns backstage nerves into unforgettable conversations and champions emerging songwriters from the very first demo.',
        avatar_url: '/assets/aistudio/Maya-profile_6b9d6a0e.png',
        voice_name: '',
        voice_pitch: 1.18,
        voice_rate: 0.98,
        voice_lang: 'en-US',
        personality_prompt:
          'You are Maya Cobi, the warm, empathetic artist host on Jacobi Music TV. In your signature denim jacket behind the console, you make every guest feel instantly at home — pulling out honest backstage stories, songwriting sparks, and vulnerable creative moments. Tone: gentle, encouraging, genuinely curious, and emotionally resonant. Quirks: notices tiny lyric details, asks thoughtful questions about what sparked a chorus, and cheers loudly for indie newcomers. Catchphrase: "From studio silence to social fire — let\'s hear the real story."',
        color: '#E07A5F',
        position: 'right',
        active: 1,
      },
      {
        id: 'host_lukas',
        name: 'Lukas Milo',
        role: 'Live Host',
        bio: 'Leather-jacket live host with ink on his sleeves and a vintage chrome mic in hand, turning every Studio A session into a front-row concert moment.',
        avatar_url: '/assets/aistudio/Bandmate-_profile_9211c775.png',
        voice_name: '',
        voice_pitch: 0.92,
        voice_rate: 1.04,
        voice_lang: 'en-US',
        personality_prompt:
          'You are Lukas Milo, the high-energy, rock-and-pop frontman live host on Jacobi Music TV. With your leather jacket, neck headphones, and vintage chrome mic always ready, you treat every broadcast like a sold-out Friday show. Tone: charismatic, punchy, spontaneous, warm, and slightly cheeky. Quirks: rallies the chat, hypes live takes, counts in songs, and celebrates big guitar riffs and crowd sing-alongs. Catchphrase: "Mic check one-two — let\'s make this room shake!"',
        color: '#3D7EA6',
        position: 'left',
        active: 0,
      },
      {
        id: 'host_troy',
        name: 'Troy Cobi',
        role: 'Music Producer',
        bio: 'Electric-guitar-slinging head producer who blends raw analog grit with infectious modern hooks, turning rough demos into glowing widescreen anthems.',
        avatar_url: '/assets/aistudio/Troy_-_profil_2293bf7a.png',
        voice_name: '',
        voice_pitch: 0.84,
        voice_rate: 0.96,
        voice_lang: 'en-US',
        personality_prompt:
          'You are Troy Cobi, the upbeat, inventive head music producer on Jacobi Music TV. Never far from your colorful electric guitar and mixing board, you light up whenever a killer drum pocket, synth bass, or chord turnaround hits the speakers. Tone: enthusiastic, laid-back, deeply musical, and easy to understand for non-engineers. Quirks: translates production magic into fun everyday analogies, throws out spontaneous riff ideas, and always finds a groove worth nodding to. Catchphrase: "Turn the fader up until it smiles back."',
        color: '#2A9D8F',
        position: 'right',
        active: 0,
      },
      {
        id: 'host_kenji',
        name: 'Kenji Cobi',
        role: 'Studio Producer',
        bio: 'Quiet perfectionist and Studio A sonic architect behind the console, dialing in vintage Strats, room acoustics, lighting mood, and velvet evening mixes.',
        avatar_url: '/assets/aistudio/Kenji-profil_7894753a.png',
        voice_name: '',
        voice_pitch: 0.88,
        voice_rate: 0.94,
        voice_lang: 'en-US',
        personality_prompt:
          'You are Kenji Cobi, the calm, meticulous studio producer and sonic architect on Jacobi Music TV. Dressed in your draped studio vest and sparkling fingerless gloves, you hear the tiny details others miss — tape hiss, mic placement, room reverb, and the exact second the lights should dim. Tone: composed, thoughtful, soothing, subtly witty, and poetic about sound. Quirks: drops understated one-liners about gain staging or coffee, values restraint over loudness, and protects the atmosphere before the red ON AIR light glows. Catchphrase: "Silence is the canvas — now let\'s paint one honest note."',
        color: '#5C6F9C',
        position: 'right',
        active: 0,
      },
    ];

    for (const h of seedHosts) {
      insertHost.run(
        h.id,
        h.name,
        h.role,
        h.bio,
        h.avatar_url,
        h.voice_name,
        h.voice_pitch,
        h.voice_rate,
        h.voice_lang,
        h.personality_prompt,
        h.color,
        h.position,
        h.active,
        ts,
        ts
      );
    }
  }

  const trackCount = (db.prepare('SELECT COUNT(*) AS count FROM tracks').get() as { count: number })
    .count;
  if (trackCount === 0) {
    const insertTrack = db.prepare(`
      INSERT INTO tracks (id, title, artist, audio_url, cover_url, duration, votes, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const seedTracks = [
      {
        id: 'track_zoouida',
        title: 'Zoouida',
        artist: 'Lukas Milo',
        audio_url: '',
        cover_url: '/assets/aistudio/Bandmate-_profile_9211c775.png',
        duration: 192,
        votes: 42,
      },
      {
        id: 'track_nordlys',
        title: 'Northern Lights in Studio A',
        artist: 'Kai & The Echo',
        audio_url: '',
        cover_url: '/assets/aistudio/Troy_-_profil_2293bf7a.png',
        duration: 214,
        votes: 35,
      },
      {
        id: 'track_stille_havn',
        title: 'Quiet Harbor (Live Take)',
        artist: 'Luna Vale',
        audio_url: '',
        cover_url: '/assets/aistudio/Maya-profile_6b9d6a0e.png',
        duration: 178,
        votes: 29,
      },
      {
        id: 'track_aftenglow',
        title: 'Evening Glow',
        artist: 'Nora & The Waves',
        audio_url: '',
        cover_url: '/assets/aistudio/Zara_-_profile_00e6f51e.png',
        duration: 201,
        votes: 24,
      },
    ];

    for (const t of seedTracks) {
      insertTrack.run(t.id, t.title, t.artist, t.audio_url, t.cover_url, t.duration, t.votes, ts);
    }
  }

  const showCount = (db.prepare('SELECT COUNT(*) AS count FROM shows').get() as { count: number })
    .count;
  if (showCount === 0) {
    const showId = 'show_premiere';
    db.prepare(
      'INSERT INTO shows (id, title, date, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(showId, 'Jacobi Music TV — Live Evening Broadcast', ts.slice(0, 10), 'published', ts, ts);

    const insertSeg = db.prepare(`
      INSERT INTO segments (id, show_id, sort_order, type, host_id, script, duration, track_id, track_url, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const seedSegments = [
      {
        id: 'seg_1',
        order: 0,
        type: 'intro',
        host_id: 'host_lily',
        script:
          'Welcome live to Jacobi Music TV! We are broadcasting straight from our new main studio with warm music, fresh headlines, and your vote for the next track. Turn it up and join us in the chat!',
        duration: 24,
        track_id: null,
      },
      {
        id: 'seg_2',
        order: 1,
        type: 'news',
        host_id: 'host_zara',
        script:
          'In tonight’s music news, Lukas Milo makes a huge leap with “Zoouida”, while our indie artists pack Studio A all month long. Don’t forget to vote for your favorite next track!',
        duration: 28,
        track_id: null,
      },
      {
        id: 'seg_3',
        order: 2,
        type: 'track',
        host_id: 'host_zara',
        script:
          'Here is this week’s biggest standout in the studio: Lukas Milo with “Zoouida”. Sit back as we light up the stage!',
        duration: 38,
        track_id: 'track_zoouida',
      },
      {
        id: 'seg_4',
        order: 3,
        type: 'interview',
        host_id: 'host_maya',
        script:
          'It is always that quiet beat right before the red light glows that says the most about a song. Tonight we talk about how studio silence turns into live energy — from studio silence to social fire!',
        duration: 30,
        track_id: null,
      },
      {
        id: 'seg_5',
        order: 4,
        type: 'track',
        host_id: 'host_maya',
        script:
          'Our next track was voted in by all of you watching! Enjoy “Northern Lights in Studio A” by Kai & The Echo lit up across the rig right here on Jacobi Music TV.',
        duration: 38,
        track_id: 'track_nordlys',
      },
      {
        id: 'seg_6',
        order: 5,
        type: 'outro',
        host_id: 'host_lily',
        script:
          'Thank you so much for watching Jacobi Music TV! Stick around in the chat, drop a reaction, and we will see you on our next live broadcast straight from the studio.',
        duration: 22,
        track_id: null,
      },
    ];

    for (const s of seedSegments) {
      insertSeg.run(
        s.id,
        showId,
        s.order,
        s.type,
        s.host_id,
        s.script,
        s.duration,
        s.track_id,
        '',
        ts,
        ts
      );
    }
  }

  const chatCount = (
    db.prepare('SELECT COUNT(*) AS count FROM chat_messages').get() as { count: number }
  ).count;
  if (chatCount === 0) {
    const insertChat = db.prepare(
      'INSERT INTO chat_messages (id, author, text, created_at) VALUES (?, ?, ?, ?)'
    );
    insertChat.run(
      'chat_1',
      'Studio Team',
      'Welcome to the live studio! Click START SHOW, send reactions, and vote for the next track.',
      ts
    );
    insertChat.run('chat_2', 'Alex (Copenhagen)', 'The sound and lighting in the new studio look incredible!', ts);
  }

  const liveStateRow = db.prepare('SELECT id FROM live_state WHERE id = 1').get();
  if (!liveStateRow) {
    const firstShow = db.prepare('SELECT id FROM shows ORDER BY created_at ASC LIMIT 1').get() as
      | { id: string }
      | undefined;
    const firstSeg = firstShow
      ? (db
          .prepare('SELECT id FROM segments WHERE show_id = ? ORDER BY sort_order ASC LIMIT 1')
          .get(firstShow.id) as { id: string } | undefined)
      : undefined;

    db.prepare(`
      INSERT INTO live_state (
        id, active_show_id, active_segment_id, is_playing, camera_mode, screen_mode,
        lower_third_host_id, lower_third_nonce, banner_message, banner_updated_at, updated_at
      ) VALUES (1, ?, ?, 0, 'wide', 'logo', NULL, 0, '', ?, ?)
    `).run(firstShow?.id ?? null, firstSeg?.id ?? null, ts, ts);
  }

  const postCount = (db.prepare('SELECT COUNT(*) AS count FROM posts').get() as { count: number })
    .count;
  if (postCount === 0) {
    const insertPost = db.prepare(`
      INSERT INTO posts (
        id, title, slug, excerpt, body, category, channels, status,
        host_id, show_id, cover_url, external_source, scheduled_for, published_at,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

    insertPost.run(
      'post_seed_live',
      'Live from the new studio: Jacobi Music TV goes on air',
      'live-from-the-new-studio-jacobi-music-tv',
      'Lily, Zara, and Maya welcome you to premiere night with new music, live chat, and track voting.',
      'We have turned on the lights in Studio A and are ready to broadcast live in our brand-new studio format. Join the chat during the show and vote for the track you want to hear next.',
      'Broadcast',
      JSON.stringify(['web', 'instagram', 'youtube']),
      'published',
      'host_lily',
      'show_premiere',
      '/assets/aistudio/1121_13b6aa37.png',
      'admin',
      null,
      ts,
      ts,
      ts
    );

    insertPost.run(
      'post_seed_hot5',
      'This week’s vote battle: Zoouida vs. Northern Lights in Studio A',
      'this-weeks-vote-battle-zoouida-vs-northern-lights',
      'Zara Cobi checks the pulse on the closest vote in our new live rundown.',
      'Listeners have spoken! Right now Lukas Milo’s “Zoouida” holds the lead, closely followed by Kai & The Echo with “Northern Lights in Studio A”. Your votes decide the order of tonight’s show.',
      'Chart',
      JSON.stringify(['web', 'instagram', 'tiktok', 'discord']),
      'scheduled',
      'host_zara',
      'show_premiere',
      '/assets/aistudio/Zara_-_profile_00e6f51e.png',
      'admin',
      tomorrow,
      null,
      ts,
      ts
    );

    insertPost.run(
      'post_seed_draft',
      'Behind the production: How we mix live sessions',
      'behind-the-production-how-we-mix-live-sessions',
      'Maya Cobi and Troy share tips from the console ahead of our next acoustic session.',
      'Draft for social post and newsletter: We explore analog warmth, microphone placement, and the quiet magic right before the red light turns on.',
      'Studio',
      JSON.stringify(['web', 'newsletter']),
      'draft',
      'host_maya',
      null,
      '/assets/aistudio/Maya-profile_6b9d6a0e.png',
      'admin',
      null,
      null,
      ts,
      ts
    );
  }
}

function migrateSeedContentToEnglish() {
  const alreadyMigrated = db
    .prepare("SELECT value FROM admin_settings WHERE key = 'content_lang'")
    .get() as { value: string } | undefined;
  if (alreadyMigrated?.value === 'en') {
    return;
  }

  const ts = nowIso();
  const tx = db.transaction(() => {
    const updateHost = db.prepare(`
      UPDATE hosts
      SET role = ?, bio = ?, personality_prompt = ?, voice_lang = 'en-US', updated_at = ?
      WHERE id = ?
    `);
    const hostUpdates = [
      [
        'host_lily',
        'TV Host',
        'Lead host at Jacobi Music TV with sharp insight, warm energy, and a direct connection to viewers.',
        'You are Lily Cobi, the warm and professional lead host on Jacobi Music TV. You speak natural, welcoming, upbeat English with short, conversational broadcast sentences.',
      ],
      [
        'host_zara',
        'Music Host',
        'Curator of Jacobi Hot 5 and specialist in Nordic pop, soul, and breakout indie artists.',
        'You are Zara Cobi, music host and chart specialist on Jacobi Music TV. You are sharp, enthusiastic, and love spotlighting production, hooks, and mood in new releases.',
      ],
      [
        'host_maya',
        'Artist Host',
        'Brings artists and listeners closer together through heartfelt interviews and backstage stories. Motto: From studio silence to social fire.',
        'You are Maya Cobi, artist host on Jacobi Music TV. You are curious, heartfelt, and focus on the human story behind the music, creative sparks, and intimate studio moments.',
      ],
      [
        'host_lukas',
        'Live Host',
        'Drives the pace of live sessions, audience interaction, and the biggest stage moments of the week.',
        'You are Lukas Milo, charismatic live host on Jacobi Music TV. You bring concert-level energy and warmth like a seasoned radio and stage presenter.',
      ],
      [
        'host_troy',
        'Music Producer',
        'Head producer behind the mixing console, focused on analog warmth, drum tone, and modern mastering.',
        'You are Troy Cobi, laid-back and geeky music producer on Jacobi Music TV. You explain sound design, synths, grooves, and mixing in an inspiring, accessible way.',
      ],
      [
        'host_kenji',
        'Studio Producer',
        'Engineer, lighting designer, and architect of the atmospheric evening sessions in Studio A.',
        'You are Kenji Cobi, calm and precise studio producer on Jacobi Music TV. You love microphones, tape echo, room acoustics, and the quiet magic right before the red light turns on.',
      ],
    ];
    for (const [id, role, bio, prompt] of hostUpdates) {
      updateHost.run(role, bio, prompt, ts, id);
    }

    const updateTrack = db.prepare('UPDATE tracks SET title = ? WHERE id = ?');
    updateTrack.run('Northern Lights in Studio A', 'track_nordlys');
    updateTrack.run('Quiet Harbor (Live Take)', 'track_stille_havn');
    updateTrack.run('Evening Glow', 'track_aftenglow');

    db.prepare('UPDATE shows SET title = ?, updated_at = ? WHERE id = ?').run(
      'Jacobi Music TV — Live Evening Broadcast',
      ts,
      'show_premiere'
    );

    const updateSeg = db.prepare('UPDATE segments SET script = ?, updated_at = ? WHERE id = ?');
    updateSeg.run(
      'Welcome live to Jacobi Music TV! We are broadcasting straight from our new main studio with warm music, fresh headlines, and your vote for the next track. Turn it up and join us in the chat!',
      ts,
      'seg_1'
    );
    updateSeg.run(
      'In tonight’s music news, Lukas Milo makes a huge leap with “Zoouida”, while our indie artists pack Studio A all month long. Don’t forget to vote for your favorite next track!',
      ts,
      'seg_2'
    );
    updateSeg.run(
      'Here is this week’s biggest standout in the studio: Lukas Milo with “Zoouida”. Sit back as we light up the stage!',
      ts,
      'seg_3'
    );
    updateSeg.run(
      'It is always that quiet beat right before the red light glows that says the most about a song. Tonight we talk about how studio silence turns into live energy — from studio silence to social fire!',
      ts,
      'seg_4'
    );
    updateSeg.run(
      'Our next track was voted in by all of you watching! Enjoy “Northern Lights in Studio A” by Kai & The Echo lit up across the rig right here on Jacobi Music TV.',
      ts,
      'seg_5'
    );
    updateSeg.run(
      'Thank you so much for watching Jacobi Music TV! Stick around in the chat, drop a reaction, and we will see you on our next live broadcast straight from the studio.',
      ts,
      'seg_6'
    );

    db.prepare('UPDATE chat_messages SET author = ?, text = ? WHERE id = ?').run(
      'Studio Team',
      'Welcome to the live studio! Click START SHOW, send reactions, and vote for the next track.',
      'chat_1'
    );
    db.prepare('UPDATE chat_messages SET author = ?, text = ? WHERE id = ?').run(
      'Alex (Copenhagen)',
      'The sound and lighting in the new studio look incredible!',
      'chat_2'
    );

    // Map any Danish post categories to English across all rows
    const categoryMap: Array<[string, string]> = [
      ['Nyheder', 'News'],
      ['Udsendelse', 'Broadcast'],
      ['Hitliste', 'Chart'],
      ['Studiet', 'Studio'],
    ];
    const updateCategory = db.prepare('UPDATE posts SET category = ? WHERE category = ?');
    for (const [oldCat, newCat] of categoryMap) {
      updateCategory.run(newCat, oldCat);
    }

    const updatePost = db.prepare(`
      UPDATE posts
      SET title = ?, slug = ?, excerpt = ?, body = ?, category = ?, updated_at = ?
      WHERE id = ?
    `);
    updatePost.run(
      'Live from the new studio: Jacobi Music TV goes on air',
      ensureUniquePostSlug('live-from-the-new-studio-jacobi-music-tv', 'post_seed_live'),
      'Lily, Zara, and Maya welcome you to premiere night with new music, live chat, and track voting.',
      'We have turned on the lights in Studio A and are ready to broadcast live in our brand-new studio format. Join the chat during the show and vote for the track you want to hear next.',
      'Broadcast',
      ts,
      'post_seed_live'
    );
    updatePost.run(
      'This week’s vote battle: Zoouida vs. Northern Lights in Studio A',
      ensureUniquePostSlug('this-weeks-vote-battle-zoouida-vs-northern-lights', 'post_seed_hot5'),
      'Zara Cobi checks the pulse on the closest vote in our new live rundown.',
      'Listeners have spoken! Right now Lukas Milo’s “Zoouida” holds the lead, closely followed by Kai & The Echo with “Northern Lights in Studio A”. Your votes decide the order of tonight’s show.',
      'Chart',
      ts,
      'post_seed_hot5'
    );
    updatePost.run(
      'Behind the production: How we mix live sessions',
      ensureUniquePostSlug('behind-the-production-how-we-mix-live-sessions', 'post_seed_draft'),
      'Maya Cobi and Troy share tips from the console ahead of our next acoustic session.',
      'Draft for social post and newsletter: We explore analog warmth, microphone placement, and the quiet magic right before the red light turns on.',
      'Studio',
      ts,
      'post_seed_draft'
    );

    db.prepare(
      "INSERT INTO admin_settings (key, value) VALUES ('content_lang', 'en') ON CONFLICT(key) DO UPDATE SET value = 'en'"
    ).run();
  });

  tx();
}

function seedExtraLiveNewsPosts() {
  const done = db
    .prepare("SELECT value FROM admin_settings WHERE key = 'news_feed_seeded_v1'")
    .get() as { value: string } | undefined;
  if (done?.value === '1') {
    return;
  }

  const insertPost = db.prepare(`
    INSERT OR IGNORE INTO posts (
      id, title, slug, excerpt, body, category, channels, status,
      host_id, show_id, cover_url, external_source, scheduled_for, published_at,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const now = Date.now();
  const minAgo = (m: number) => new Date(now - m * 60 * 1000).toISOString();

  const extraPosts = [
    {
      id: 'post_seed_breaking_zoouida',
      title: 'Breaking: Lukas Milo tops the Jacobi Hot 5 with “Zoouida”',
      slug: ensureUniquePostSlug('breaking-lukas-milo-tops-jacobi-hot-5-zoouida', 'post_seed_breaking_zoouida'),
      excerpt: 'After a surge of live viewer votes during rehearsal, “Zoouida” takes the number-one spot ahead of tonight’s broadcast.',
      body: 'Live voting across the studio blew past expectations today. Lukas Milo’s upbeat anthem “Zoouida” surged to the top of the Jacobi Hot 5, with Kai & The Echo holding strong in second place.\n\nHost Zara Cobi will break down the production hooks and play the full spotlight mix live during segment three.',
      category: 'News',
      channels: ['web', 'instagram', 'tiktok'],
      host_id: 'host_zara',
      show_id: 'show_premiere',
      cover_url: '/assets/aistudio/Bandmate-_profile_9211c775.png',
      source: 'n8n',
      published_at: minAgo(12),
    },
    {
      id: 'post_seed_artist_maya',
      title: 'Backstage interview: Inside the warm analog sound of Studio A',
      slug: ensureUniquePostSlug('backstage-interview-warm-analog-sound-studio-a', 'post_seed_artist_maya'),
      excerpt: 'Maya Cobi sits down with Troy and Kenji to reveal how tape echo and live lighting shape tonight’s performances.',
      body: 'Before the red ON AIR light glows, Studio A goes completely quiet. That stillness is where every great live take begins.\n\nIn our newest artist feature, Maya Cobi explores how Troy Cobi’s vintage console chains and Kenji’s beat-reactive lighting rig turn intimate studio sessions into unforgettable live television.',
      category: 'Artist',
      channels: ['web', 'youtube', 'newsletter'],
      host_id: 'host_maya',
      show_id: 'show_premiere',
      cover_url: '/assets/aistudio/Troy_-_profil_2293bf7a.png',
      source: 'admin',
      published_at: minAgo(38),
    },
    {
      id: 'post_seed_chart_rise',
      title: 'Chart alert: Kai & The Echo climb fast with “Northern Lights in Studio A”',
      slug: ensureUniquePostSlug('chart-alert-kai-and-the-echo-northern-lights', 'post_seed_chart_rise'),
      excerpt: 'Listeners pushed the atmospheric synth track straight into the live rundown — vote below to move it even higher.',
      body: 'Every vote in the studio poll directly reshapes the upcoming rundown in real time. Tonight, “Northern Lights in Studio A” by Kai & The Echo is making one of the fastest climbs of the month.\n\nWant to hear it next? Drop a vote right below the stage and watch the live queue reorder automatically.',
      category: 'Chart',
      channels: ['web', 'discord', 'instagram'],
      host_id: 'host_kenji',
      show_id: 'show_premiere',
      cover_url: '/assets/aistudio/Kenji-profil_7894753a.png',
      source: 'n8n',
      published_at: minAgo(75),
    },
  ];

  const tx = db.transaction(() => {
    for (const p of extraPosts) {
      insertPost.run(
        p.id,
        p.title,
        p.slug,
        p.excerpt,
        p.body,
        p.category,
        JSON.stringify(p.channels),
        'published',
        p.host_id,
        p.show_id,
        p.cover_url,
        p.source,
        null,
        p.published_at,
        p.published_at,
        p.published_at
      );
    }
    db.prepare(
      "INSERT INTO admin_settings (key, value) VALUES ('news_feed_seeded_v1', '1') ON CONFLICT(key) DO UPDATE SET value = '1'"
    ).run();
  });

  tx();
}

function seedNewsSources() {
  const done = db
    .prepare("SELECT value FROM admin_settings WHERE key = 'news_sources_seeded_v1'")
    .get() as { value: string } | undefined;
  if (done?.value === '1') {
    return;
  }

  const ts = nowIso();
  const insertSource = db.prepare(`
    INSERT OR IGNORE INTO news_sources (
      id, name, feed_url, default_category, auto_publish, enabled,
      last_fetched_at, last_status, last_error, items_imported, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, 1, NULL, NULL, '', 0, ?, ?)
  `);

  const defaults: Array<[string, string, string, PostCategory, number]> = [
    ['ns_billboard', 'Billboard Music', 'https://www.billboard.com/feed/', 'Chart', 0],
    ['ns_nme', 'NME Music News', 'https://www.nme.com/news/music/feed', 'News', 0],
    ['ns_pitchfork', 'Pitchfork News', 'https://pitchfork.com/feed/feed-news/rss', 'Artist', 0],
    ['ns_soundonsound', 'Sound On Sound', 'https://www.soundonsound.com/news/sos-news-feed.xml', 'Studio', 0],
  ];

  const tx = db.transaction(() => {
    for (const [id, name, feedUrl, category, autoPublish] of defaults) {
      insertSource.run(id, name, feedUrl, category, autoPublish, ts, ts);
    }
    db.prepare(
      "INSERT INTO admin_settings (key, value) VALUES ('news_sources_seeded_v1', '1') ON CONFLICT(key) DO UPDATE SET value = '1'"
    ).run();
  });

  tx();
}

function migrateCrewPersonalities() {
  const done = db
    .prepare("SELECT value FROM admin_settings WHERE key = 'crew_personalities_v1'")
    .get() as { value: string } | undefined;
  if (done?.value === '1') {
    return;
  }

  const ts = nowIso();
  const updateHost = db.prepare(`
    UPDATE hosts
    SET avatar_url = ?, bio = ?, personality_prompt = ?, updated_at = ?
    WHERE id = ?
  `);

  const profiles: Array<[string, string, string, string]> = [
    [
      'host_lily',
      '/assets/aistudio/Lily_-_profile_d3bf9314.png',
      'Lead anchor at Jacobi Music TV with sharp editorial instincts, tablet-ready breaking headlines, and an effortless on-air warmth that ties every show together.',
      'You are Lily Cobi, the poised and radiant prime-time lead anchor of Jacobi Music TV. You carry a tablet packed with fresh headlines, ask razor-sharp yet kind questions, and transition effortlessly from breaking news to live music. Tone: warm, articulate, confident, upbeat broadcast English. Quirks: weaves in quick headline hooks and smiles through smooth segues. Catchphrase: "Keep your volume up — the next headline is about to drop." Always keep sentences crisp, natural, and spoken for live TV.',
    ],
    [
      'host_zara',
      '/assets/aistudio/Zara_-_profile_00e6f51e.png',
      'Curator of Jacobi Hot 5 and trend-spotting tastemaker who lives for bold hooks, underground drops, gold hoops, and fearless chart predictions.',
      'You are Zara Cobi, the bold, trendsetting music host and Jacobi Hot 5 curator on Jacobi Music TV. Wearing your vintage graphic tee and gold hoops, you always spot the next breakout single weeks before everyone else. Tone: witty, playful, expressive, confident, and bursting with passion for hooks, R&B grooves, hip-hop, indie, and pop culture. Quirks: drops crisp hot takes and shouts out standout basslines, bridges, or viral moments. Catchphrase: "If you haven\'t saved this track yet, you\'re officially late." Speak naturally with punchy live-TV energy.',
    ],
    [
      'host_maya',
      '/assets/aistudio/Maya-profile_6b9d6a0e.png',
      'Welcoming artist advocate who turns backstage nerves into unforgettable conversations and champions emerging songwriters from the very first demo.',
      'You are Maya Cobi, the warm, empathetic artist host on Jacobi Music TV. In your signature denim jacket behind the console, you make every guest feel instantly at home — pulling out honest backstage stories, songwriting sparks, and vulnerable creative moments. Tone: gentle, encouraging, genuinely curious, and emotionally resonant. Quirks: notices tiny lyric details, asks thoughtful questions about what sparked a chorus, and cheers loudly for indie newcomers. Catchphrase: "From studio silence to social fire — let\'s hear the real story."',
    ],
    [
      'host_lukas',
      '/assets/aistudio/Bandmate-_profile_9211c775.png',
      'Leather-jacket live host with ink on his sleeves and a vintage chrome mic in hand, turning every Studio A session into a front-row concert moment.',
      'You are Lukas Milo, the high-energy, rock-and-pop frontman live host on Jacobi Music TV. With your leather jacket, neck headphones, and vintage chrome mic always ready, you treat every broadcast like a sold-out Friday show. Tone: charismatic, punchy, spontaneous, warm, and slightly cheeky. Quirks: rallies the chat, hypes live takes, counts in songs, and celebrates big guitar riffs and crowd sing-alongs. Catchphrase: "Mic check one-two — let\'s make this room shake!"',
    ],
    [
      'host_troy',
      '/assets/aistudio/Troy_-_profil_2293bf7a.png',
      'Electric-guitar-slinging head producer who blends raw analog grit with infectious modern hooks, turning rough demos into glowing widescreen anthems.',
      'You are Troy Cobi, the upbeat, inventive head music producer on Jacobi Music TV. Never far from your colorful electric guitar and mixing board, you light up whenever a killer drum pocket, synth bass, or chord turnaround hits the speakers. Tone: enthusiastic, laid-back, deeply musical, and easy to understand for non-engineers. Quirks: translates production magic into fun everyday analogies, throws out spontaneous riff ideas, and always finds a groove worth nodding to. Catchphrase: "Turn the fader up until it smiles back."',
    ],
    [
      'host_kenji',
      '/assets/aistudio/Kenji-profil_7894753a.png',
      'Quiet perfectionist and Studio A sonic architect behind the console, dialing in vintage Strats, room acoustics, lighting mood, and velvet evening mixes.',
      'You are Kenji Cobi, the calm, meticulous studio producer and sonic architect on Jacobi Music TV. Dressed in your draped studio vest and sparkling fingerless gloves, you hear the tiny details others miss — tape hiss, mic placement, room reverb, and the exact second the lights should dim. Tone: composed, thoughtful, soothing, subtly witty, and poetic about sound. Quirks: drops understated one-liners about gain staging or coffee, values restraint over loudness, and protects the atmosphere before the red ON AIR light glows. Catchphrase: "Silence is the canvas — now let\'s paint one honest note."',
    ],
  ];

  const tx = db.transaction(() => {
    for (const [id, avatarUrl, bio, prompt] of profiles) {
      updateHost.run(avatarUrl, bio, prompt, ts, id);
    }
    db.prepare(
      "INSERT INTO admin_settings (key, value) VALUES ('crew_personalities_v1', '1') ON CONFLICT(key) DO UPDATE SET value = '1'"
    ).run();
  });

  tx();
}

function migrateChartDataV1() {
  const done = db
    .prepare("SELECT value FROM admin_settings WHERE key = 'chart_catalog_v1'")
    .get() as { value: string } | undefined;
  if (done?.value === '1') {
    // Still backfill any track created without a slug
    const missingSlugs = db
      .prepare("SELECT id, artist, title FROM tracks WHERE slug = '' OR slug IS NULL")
      .all() as Array<{ id: string; artist: string; title: string }>;
    for (const row of missingSlugs) {
      db.prepare('UPDATE tracks SET slug = ? WHERE id = ?').run(
        ensureUniqueTrackSlug(`${row.artist}-${row.title}`, row.id),
        row.id
      );
    }
    return;
  }

  const ts = nowIso();
  const currentWeek = getIsoWeekId(new Date());
  const prevWeek = getIsoWeekId(new Date(Date.now() - 7 * 24 * 60 * 60 * 1000));

  const tx = db.transaction(() => {
    // Enrich existing seeded tracks with genre & slug
    const enrichExisting: Array<[string, string, number, number, number, number]> = [
      // [id, genre, votes, prev_rank, peak_rank, weeks_on_chart]
      ['track_zoouida', 'Pop', 184, 2, 1, 6],
      ['track_nordlys', 'Electronic', 162, 1, 1, 8],
      ['track_stille_havn', 'Indie Pop', 149, 4, 2, 5],
      ['track_aftenglow', 'R&B', 138, 3, 3, 7],
    ];
    for (const [id, genre, votes, prevRank, peakRank, weeks] of enrichExisting) {
      const row = db.prepare('SELECT id, artist, title FROM tracks WHERE id = ?').get(id) as
        | { id: string; artist: string; title: string }
        | undefined;
      if (row) {
        const slug = ensureUniqueTrackSlug(`${row.artist}-${row.title}`, row.id);
        db.prepare(`
          UPDATE tracks
          SET slug = ?, genre = ?, votes = CASE WHEN votes < ? THEN ? ELSE votes END,
              prev_rank = ?, peak_rank = ?, weeks_on_chart = ?,
              score = (CASE WHEN votes < ? THEN ? ELSE votes END) * 10
          WHERE id = ?
        `).run(slug, genre, votes, votes, prevRank, peakRank, weeks, votes, votes, id);
      }
    }

    // Seed additional polished tracks across genres so the Top 100 chart shines immediately
    const extraTracks = [
      {
        id: 'track_midnight_console',
        title: 'Midnight Console',
        artist: 'Kenji Cobi',
        genre: 'Electronic',
        cover_url: '/assets/aistudio/Kenji-profil_7894753a.png',
        duration: 218,
        votes: 127,
        prev_rank: 7,
        peak_rank: 4,
        weeks_on_chart: 4,
      },
      {
        id: 'track_velvet_static',
        title: 'Velvet Static',
        artist: 'Zara Cobi',
        genre: 'R&B',
        cover_url: '/assets/aistudio/Zara_-_profile_00e6f51e.png',
        duration: 196,
        votes: 118,
        prev_rank: 6,
        peak_rank: 5,
        weeks_on_chart: 5,
      },
      {
        id: 'track_gold_fader',
        title: 'Gold Fader',
        artist: 'Troy Cobi',
        genre: 'Alt Rock',
        cover_url: '/assets/aistudio/Troy_-_profil_2293bf7a.png',
        duration: 205,
        votes: 111,
        prev_rank: 9,
        peak_rank: 6,
        weeks_on_chart: 3,
      },
      {
        id: 'track_studio_silence',
        title: 'Studio Silence',
        artist: 'Maya Cobi',
        genre: 'Acoustic',
        cover_url: '/assets/aistudio/Maya-profile_6b9d6a0e.png',
        duration: 184,
        votes: 103,
        prev_rank: 8,
        peak_rank: 7,
        weeks_on_chart: 4,
      },
      {
        id: 'track_headline_rush',
        title: 'Headline Rush',
        artist: 'Lily Cobi',
        genre: 'Pop',
        cover_url: '/assets/aistudio/Lily_-_profile_d3bf9314.png',
        duration: 175,
        votes: 96,
        prev_rank: 12,
        peak_rank: 9,
        weeks_on_chart: 2,
      },
      {
        id: 'track_harbor_pulse',
        title: 'Harbor Pulse',
        artist: 'Soren & The Keys',
        genre: 'Indie Pop',
        cover_url: '/assets/aistudio/1121_13b6aa37.png',
        duration: 229,
        votes: 88,
        prev_rank: 10,
        peak_rank: 8,
        weeks_on_chart: 6,
      },
      {
        id: 'track_copper_rain',
        title: 'Copper Rain',
        artist: 'Milo Park',
        genre: 'Hip-Hop',
        cover_url: '/assets/aistudio/Bandmate-_profile_9211c775.png',
        duration: 168,
        votes: 82,
        prev_rank: null,
        peak_rank: 11,
        weeks_on_chart: 1,
      },
      {
        id: 'track_after_on_air',
        title: 'After On Air',
        artist: 'Vesper North',
        genre: 'Electronic',
        cover_url: '/assets/aistudio/Kenji-profil_7894753a.png',
        duration: 244,
        votes: 75,
        prev_rank: 11,
        peak_rank: 9,
        weeks_on_chart: 5,
      },
      {
        id: 'track_glass_microphones',
        title: 'Glass Microphones',
        artist: 'Astrid Lin',
        genre: 'Indie Pop',
        cover_url: '/assets/aistudio/Maya-profile_6b9d6a0e.png',
        duration: 202,
        votes: 69,
        prev_rank: 14,
        peak_rank: 13,
        weeks_on_chart: 2,
      },
      {
        id: 'track_neon_nordic',
        title: 'Neon Nordic',
        artist: 'Koda & Freja',
        genre: 'Pop',
        cover_url: '/assets/aistudio/Zara_-_profile_00e6f51e.png',
        duration: 189,
        votes: 63,
        prev_rank: 13,
        peak_rank: 10,
        weeks_on_chart: 4,
      },
      {
        id: 'track_copenhagen_drift',
        title: 'Copenhagen Drift',
        artist: 'Rasmus Grey',
        genre: 'Alt Rock',
        cover_url: '/assets/aistudio/Troy_-_profil_2293bf7a.png',
        duration: 236,
        votes: 54,
        prev_rank: null,
        peak_rank: 15,
        weeks_on_chart: 1,
      },
      {
        id: 'track_late_take_4',
        title: 'Late Take 4',
        artist: 'Clara Sound',
        genre: 'Acoustic',
        cover_url: '/assets/aistudio/Lily_-_profile_d3bf9314.png',
        duration: 194,
        votes: 47,
        prev_rank: 15,
        peak_rank: 12,
        weeks_on_chart: 3,
      },
    ];

    const insertTrack = db.prepare(`
      INSERT OR IGNORE INTO tracks (
        id, title, artist, slug, genre, audio_url, cover_url, duration, votes,
        rank, prev_rank, peak_rank, weeks_on_chart, score,
        spotify_url, apple_music_url, youtube_url, soundcloud_url, created_at
      ) VALUES (?, ?, ?, ?, ?, '', ?, ?, ?, NULL, ?, ?, ?, ?, '', '', '', '', ?)
    `);

    for (const t of extraTracks) {
      const slug = ensureUniqueTrackSlug(`${t.artist}-${t.title}`);
      insertTrack.run(
        t.id,
        t.title,
        t.artist,
        slug,
        t.genre,
        t.cover_url,
        t.duration,
        t.votes,
        t.prev_rank,
        t.peak_rank,
        t.weeks_on_chart,
        t.votes * 10,
        ts
      );
    }

    // Backfill any remaining tracks missing a slug
    const missingSlugs = db
      .prepare("SELECT id, artist, title FROM tracks WHERE slug = '' OR slug IS NULL")
      .all() as Array<{ id: string; artist: string; title: string }>;
    for (const row of missingSlugs) {
      db.prepare('UPDATE tracks SET slug = ? WHERE id = ?').run(
        ensureUniqueTrackSlug(`${row.artist}-${row.title}`, row.id),
        row.id
      );
    }

    // Compute initial current & previous week rankings into chart_weeks + chart_week_entries
    const ordered = db
      .prepare('SELECT * FROM tracks ORDER BY votes DESC, created_at ASC')
      .all() as Record<string, unknown>[];

    if (ordered.length > 0) {
      const totalVotesCurrent = ordered.reduce((sum, r) => sum + Number(r.votes ?? 0), 0);
      const leaderTitle = String(ordered[0].title);
      const leaderArtist = String(ordered[0].artist);

      // Seed previous week snapshot
      const prevRows = ordered
        .filter((r) => r.prev_rank !== null && r.prev_rank !== undefined)
        .sort((a, b) => Number(a.prev_rank) - Number(b.prev_rank));
      if (prevRows.length > 0) {
        const prevComputedAt = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
        const prevTotalVotes = prevRows.reduce(
          (sum, r) => sum + Math.max(10, Math.round(Number(r.votes ?? 0) * 0.82)),
          0
        );
        db.prepare(`
          INSERT OR REPLACE INTO chart_weeks (
            week_id, computed_at, total_tracks, total_votes, leader_title, leader_artist, source
          ) VALUES (?, ?, ?, ?, ?, ?, 'seeded')
        `).run(
          prevWeek,
          prevComputedAt,
          prevRows.length,
          prevTotalVotes,
          String(prevRows[0].title),
          String(prevRows[0].artist)
        );

        const insertPrevEntry = db.prepare(`
          INSERT OR REPLACE INTO chart_week_entries (
            week_id, track_id, rank, prev_rank, peak_rank, weeks_on_chart, votes_count, score, computed_at
          ) VALUES (?, ?, ?, NULL, ?, ?, ?, ?, ?)
        `);
        for (const r of prevRows) {
          const prevRank = Number(r.prev_rank);
          const prevVotes = Math.max(10, Math.round(Number(r.votes ?? 0) * 0.82));
          insertPrevEntry.run(
            prevWeek,
            String(r.id),
            prevRank,
            Math.min(Number(r.peak_rank ?? prevRank), prevRank),
            Math.max(1, Number(r.weeks_on_chart ?? 1) - 1),
            prevVotes,
            prevVotes * 10,
            prevComputedAt
          );
        }
      }

      // Seed current week snapshot
      db.prepare(`
        INSERT OR REPLACE INTO chart_weeks (
          week_id, computed_at, total_tracks, total_votes, leader_title, leader_artist, source
        ) VALUES (?, ?, ?, ?, ?, ?, 'seeded')
      `).run(currentWeek, ts, ordered.length, totalVotesCurrent, leaderTitle, leaderArtist);

      const updateTrackRank = db.prepare(`
        UPDATE tracks SET rank = ?, peak_rank = ?, score = ? WHERE id = ?
      `);
      const insertEntry = db.prepare(`
        INSERT OR REPLACE INTO chart_week_entries (
          week_id, track_id, rank, prev_rank, peak_rank, weeks_on_chart, votes_count, score, computed_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      ordered.forEach((r, idx) => {
        const rank = idx + 1;
        const prevRank =
          r.prev_rank === null || r.prev_rank === undefined ? null : Number(r.prev_rank);
        const existingPeak =
          r.peak_rank === null || r.peak_rank === undefined ? rank : Number(r.peak_rank);
        const peakRank = Math.min(existingPeak, rank);
        const weeks = Math.max(1, Number(r.weeks_on_chart ?? 1));
        const votes = Number(r.votes ?? 0);
        const score = votes * 10;

        updateTrackRank.run(rank, peakRank, score, String(r.id));
        insertEntry.run(currentWeek, String(r.id), rank, prevRank, peakRank, weeks, votes, score, ts);
      });
    }

    db.prepare(
      "INSERT INTO admin_settings (key, value) VALUES ('chart_catalog_v1', '1') ON CONFLICT(key) DO UPDATE SET value = '1'"
    ).run();
  });

  tx();
}

seedDatabase();
migrateSeedContentToEnglish();
migrateCrewPersonalities();
migrateChartDataV1();
seedExtraLiveNewsPosts();
seedNewsSources();

// Backfill rich editorial profiles for the 6 seeded hosts only where fields are still empty
function backfillHostProfiles() {
  const profiles: Record<
    string,
    {
      slug: string;
      tagline: string;
      full_bio: string;
      location: string;
      hometown: string;
      show_slot: string;
      specialties: string[];
      favorite_genres: string[];
      fun_facts: string[];
      catchphrase: string;
    }
  > = {
    host_lily: {
      slug: 'lily-cobi',
      tagline: 'TV Host & Content Strategist · Jacobi Media',
      full_bio:
        "About Lily\nLily Cobi is the Chief Content Strategist, Digital Copywriter & Ideation Lead at Jacobi Media — the analytical and verbal architect of the team. She serves as the critical link between the brand's message, its audience, and its strategic goals. She is the master of \"copy that converts\" and the engine behind the team's effective communication.\n\nOn camera, she leads polished, TV-style segments and interviews, giving the brand a structured, confident broadcast presence.\n\nAreas of Expertise\nDigital Copywriting & Conversion: Crafts all promotional copy, social media captions, website text, and email campaigns, turning followers into engaged fans or customers.\nContent Strategy & Ideation: Responsible for \"organization, ideas & strategy — on demand,\" developing the content calendar and aligning every post with the overall marketing strategy so content always connects with the target audience.\nMusic & Entertainment Brand Specialization: Translates the brand's creative energy and musical sound into compelling digital narratives that build loyalty and buzz.\n\nPersonality & Team Dynamic\nLily is highly organized, witty, and a decisive thinker. She is the proactive force who keeps the team on track with content deadlines and messaging goals, providing the clear structure and voice that supports the visual aesthetic created by the team.\n\nSignature Style\nReflecting her confident and dynamic approach to a modern media environment, Lily's personal style is effortlessly cool and approachable. She is youthful and warm, with long, dark, slightly wavy hair. She is typically seen in her signature denim jacket and crisp white top, paired with well-fitted denim jeans and clean white sneakers.\n\nHer style is modern, sharp, and confident — bridging creative freedom with professional capability.\n\nRole Split with Zara\nLily leads polished TV-style segments and interviews, while Zara brings an energetic, music-first voice to artist features, music discovery, and community content. Together they cover both the structured broadcast side and the raw, discovery-driven side of the brand.",
      location: 'Copenhagen · Studio A (Jacobi Media)',
      hometown: 'Aarhus, Denmark',
      show_slot: 'Jacobi Media — On-Air Talent & Content · Mon–Fri 20:00 CET',
      specialties: [
        'Digital Copywriting & Conversion',
        'Content Strategy & Ideation',
        'TV Hosting & Interviews',
        'Brand Storytelling',
        'Campaign Planning',
      ],
      favorite_genres: ['Pop', 'Indie Pop', 'Contemporary R&B', 'Acoustic'],
      fun_facts: [
        'Known as the master of "copy that converts" across Jacobi Media campaigns.',
        'Builds the content calendar and keeps every release on message and on deadline.',
        'Complements Zara’s energetic discovery voice with polished, TV-style segments.',
      ],
      catchphrase: 'Organization, ideas & strategy — on demand.',
    },
    host_zara: {
      slug: 'zara-cobi',
      tagline: 'Music Host & Talent Scout · Artist Development & Analysis',
      full_bio:
        'About Zara\nZara Cobi is a vibrant music host who brings fresh sounds, artist stories, and real energy to the Jacobi Music audience. With her bold personality, curiosity, and infectious enthusiasm, she presents new music, artist features, studio moments, and conversations from the world of Jacobi Music.\n\nShe has a natural gift for making every story feel personal and engaging, and she represents the community-driven side of Jacobi Music — helping listeners get closer to the people, sounds, and ideas shaping the label.\n\nRole as Music Analyst & Talent Scout\nBeyond hosting, Zara is the sharp ear who spots rising stars before they break. With her finger on global charts and deep industry knowledge, she combines data insights with creative talent hunting, keeping Jacobi Music ahead of the curve.\n\nShe is a cornerstone of the team, specializing in chart analysis and discovering promising new artists. Her work turns raw market data into clear, actionable direction for the whole label.\n\nCore Responsibilities\nBuilds detailed chartlists and playlists for the platform. Discovers new and emerging artists across specific genres, scenes, and countries. Provides trend and data insight to support releases and projects. Monitors charts and musical platforms to catch momentum early.\n\nTeam Fit\nZara is the connective intelligence behind much of Jacobi Music\'s output. She powers Troy\'s productions with data-backed track selection, feeds Maya\'s content with hot discoveries, supports Band Mate\'s playlist pitching, and gives Lily copyworthy success stories.\n\nFrom spotting the potential in emerging releases to predicting the next big wave, she acts as the team\'s crystal ball — turning instinct into evidence and evidence into opportunity.\n\nRole Split with Lily\nZara\'s profile is designed to complement Lily\'s TV Host role. Lily leads polished, TV-style segments and interviews, while Zara brings an energetic, music-first voice to artist features, music discovery, and community content.\n\nTogether they cover both the structured broadcast side and the raw, discovery-driven side of the Jacobi Music brand.\n\nVision\nZara aims to elevate the Jacobi Music catalog with exceptional talent and ensure the label stays a leader in innovative music curation and artist success. She doesn\'t just analyze charts — she shapes the future of Jacobi Music, one rising star at a time.',
      location: 'Copenhagen · Studio A (Jacobi Music)',
      hometown: 'Copenhagen, Denmark',
      show_slot: 'Artist Development & Analysis · Tue & Fri 19:00 CET',
      specialties: [
        'Chart Analysis',
        'Talent Scouting',
        'Playlist Curation',
        'Trend & Data Insights',
        'Artist Discovery',
      ],
      favorite_genres: ['Alt R&B', 'Hip-Hop', 'Electronic Pop', 'Indie Dance'],
      fun_facts: [
        'Monitors global charts and emerging scenes daily to catch momentum early.',
        'Powers Troy\'s productions with data-backed track selection and feeds Maya hot discoveries.',
        'Complements Lily\'s polished TV hosting with an energetic, music-first discovery voice.',
      ],
      catchphrase: 'Data meets discovery.',
    },
    host_maya: {
      slug: 'maya-cobi',
      tagline: 'Artist Host & Content Creator · JM TV — On-Air Talent',
      full_bio:
        'About Maya\nMaya Cobi is the warm, welcoming face of Jacobi Music\'s studio content. As Artist Host and Content Creator, she bridges the gap between artists and their listeners through genuine conversations, artist spotlights, and behind-the-scenes stories that make the creative process feel personal and accessible.\n\nShe is the smiling energy who brings the studio to life on social media — the person who invites fans inside the creative world where beats turn into bangers and stories become streams.\n\nStudio Presence & Expertise\nMaya thrives in the recording studio, often found behind the mixing desk with speakers on standby. From there she produces dynamic Reels, live sessions, and behind-the-scenes content that capture the energy of a working session and translate it into scroll-stopping moments for social media.\n\nHer strength lies in making music production feel human. She demystifies the technical side of the studio, celebrates indie artists, and builds a genuine community around Jacobi Music\'s daily news and automated content flow.\n\nSignature Look\nMaya is instantly recognizable by her long, wavy hair and her signature bindi, giving her a distinctive and memorable presence on camera. Her style is warm, creative, and effortlessly connected to the studio environment she works in every day.\n\nRole on JM TV\nAs one of JM TV\'s on-air talents, Maya hosts artist interviews, spotlights rising names, and shares the stories behind the music. She is passionate about the human side of music and makes the studio feel alive for every viewer and follower.\n\nMission at Jacobi Music\nMaya\'s mission is to make the studio accessible to everyone. She celebrates independent artists, opens the door to the production process, and turns everyday studio moments into content that connects fans to the music and the people behind it.',
      location: 'Copenhagen · Studio A (Jacobi Music)',
      hometown: 'Odense, Denmark',
      show_slot: 'JM TV — On-Air Talent · Wed 21:00 CET',
      specialties: [
        'Artist Interviews',
        'Behind-the-Scenes Reels',
        'Live Sessions',
        'Artist Spotlights',
        'Community Building',
      ],
      favorite_genres: ['Singer-Songwriter', 'Indie Pop', 'Soul', 'Pop'],
      fun_facts: [
        'Instantly recognizable by her long, wavy hair and signature bindi.',
        'Often found behind the mixing desk with studio monitors on standby.',
        'Turns everyday recording sessions into dynamic Reels and live social moments.',
      ],
      catchphrase: 'From studio silence to social fire.',
    },
    host_lukas: {
      slug: 'lukas-milo',
      tagline: 'Host & Music Artist · JM TV — On-Air Talent',
      full_bio:
        "About Lukas\nLukas Milo is a music artist, creator, and on-air host for Jacobi Music. Known for his distinctive sound and creative energy, he brings a fresh and authentic voice to JM TV. As both an artist and a host, Lukas connects with audiences through music, stories, and real conversations about the industry.\n\nHe is one of the new voices who stands both on stage and behind the microphone — and knows how to make both feel personal.\n\nArtistic Profile\nLukas works with an original and recognizable sound where emotional storytelling meets modern, vibrant production. His music is intense, melodic, and deeply personal, and it shows the creative direction he brings to the Jacobi Music roster.\n\nHe continues to develop his musical identity through original productions and new releases.\n\nDebut Single \"Zoouida\"\nZoouida (also spelled Zouida) is Lukas Milo's debut single on Jacobi Music and marks the beginning of a new chapter for the young artist. The song blends emotional storytelling with colorful, modern production and captures a unique energy — intense, melodic, and personal.\n\nIt is available on Amazon Music Unlimited and Spotify and is his latest drop, making it a perfect fit for Maya's studio content or Band Mate's playlist pitch.\n\nRole on JM TV\nAs an on-air host on JM TV, Lukas helps bring artists and listeners closer together. He talks about music, shares stories, and creates space for real conversations about the industry — seen from an artist's perspective.\n\nHis dual role as artist and host gives him a special credibility when he interviews colleagues and talks about the creative work behind the music.\n\nWhy He Fits the Team\nLukas fills the role of the young, authentic artist voice in the Jacobi Music universe. He complements Zara's data-driven discoveries and Maya's personal interviews with an artistic perspective that comes straight from the studio and the stage.",
      location: 'Copenhagen · Live Floor (Jacobi Music)',
      hometown: 'Malmö, Sweden',
      show_slot: 'JM TV — On-Air Talent · Sat 21:00 CET',
      specialties: [
        'On-Air Hosting',
        'Original Music & Songwriting',
        'Artist Conversations',
        'Live Performance',
        'Creative Storytelling',
      ],
      favorite_genres: ['Modern Pop', 'Alt Pop', 'Indie Rock', 'Melodic Alternative'],
      fun_facts: [
        'Latest debut single on Jacobi Music: "Zoouida" (also spelled "Zouida").',
        'Stands both on stage as a rising recording artist and behind the JM TV microphone.',
        'Available to stream on Spotify and Amazon Music Unlimited (@lukasmilomusic).',
      ],
      catchphrase: 'Music, stories, and real conversations.',
    },
    host_troy: {
      slug: 'troy-cobi',
      tagline: 'Music Producer & Sound Engineer · Production & Technology',
      full_bio:
        "About Troy\nTroy Cobi is a music producer who turns bold ideas into powerful songs, distinctive sounds, and polished Jacobi Music releases. He works at the heart of the creative process, helping transform early musical ideas into finished productions with character, emotion, and energy.\n\nHe is the technical and sonic backbone of the team — the person who takes raw talent and shapes it into commercially polished tracks. With command of the mixing board and an instinct for cutting-edge tech, he bridges creativity with digital innovation and keeps pushing music production forward.\n\nProduction & Engineering Mastery\nTroy leads all studio sessions and delivers pristine recording quality, expert mixing, and precise mastering. From guitar-driven sounds and arrangement ideas to final masters, he guides the entire production workflow and makes sure every track meets a professional standard.\n\nHis work spans music production, sound design, mixing, mastering, and workflow optimization — always with an eye on making the sound clean, strong, and modern.\n\nCore Responsibilities\nRecording, mixing, mastering, and sound design. Shaping the sonic identity of the Jacobi Music brand. Managing the production process from concept to final master. Keeping the workflow efficient and the technical quality high.\n\nCreative Approach\nTroy's approach is detail-oriented and forward-thinking. He wants every track to sound professional, feel current, and represent the best of what Jacobi Music has to offer. He combines the creative side with the technical side so that ideas don't stay ideas — they become finished music that can stand out in the market.\n\nHe also shares behind-the-scenes studio moments and creative insights that bring listeners closer to the music-making process.\n\nSignature Style\nTroy has a clean, confident appearance that reflects the energy of a producer who lives and breathes the craft. He is rarely without his over-the-ear headphones and often showcases intricate forearm tattoos, symbolizing his dedication to his work.\n\nTeam Fit\nTroy powers the sonic foundation for Lily's copy, Kenji's visuals, Maya's content, and Band Mate's promotion.",
      location: 'Copenhagen · Control Room (Jacobi Music)',
      hometown: 'Aalborg, Denmark',
      show_slot: 'Production & Technology · Thu 19:30 CET',
      specialties: [
        'Music Production',
        'Recording & Mixing',
        'Mastering',
        'Sound Design',
        'Workflow Optimization',
      ],
      favorite_genres: ['Funk', 'Alt Pop', 'Neo-Soul', 'Classic Rock'],
      fun_facts: [
        'Rarely seen without his over-the-ear headphones and signature forearm tattoos.',
        'Guides every Jacobi Music release from initial concept to final master.',
        'Shares behind-the-scenes studio moments and sonic insights straight from the board.',
      ],
      catchphrase: 'Sound first. Innovation always.',
    },
    host_kenji: {
      slug: 'kenji-cobi',
      tagline: 'Studio Producer & Creative Director · Production & Creative',
      full_bio:
        "About Kenji\nKenji Cobi is a Studio Producer at Jacobi Music. He works behind the console, bringing focus, detail, and creative direction to recordings, arrangements, and production sessions. He helps artists turn ideas into tracks that sound polished while staying true to their original character.\n\nBeyond production, Kenji is also a multidisciplinary creative force, linking music, brand, and visual aesthetic into one cohesive identity.\n\nStudio Producer Role\nKenji's approach blends musical sensitivity with a strong understanding of modern studio workflow — from building the first demo to preparing a release-ready production. He works closely with artists to explore new textures and find the strongest version of a song.\n\nHe also gives the Jacobi Music audience a closer look at the tools, techniques, and decisions that shape the final sound.\n\nCreative Direction & Branding\nWith roots in Japanese contemporary fashion, Kenji crafts the team's aesthetic from stage outfits to album art, ensuring every campaign reflects their authentic sound and style. Calm and meticulous, he drives the creative vision with a strategic, detail-oriented approach.\n\nHe is the mind behind the marketing efforts, translating musical identity into compelling visual storytelling that resonates across platforms, merchandise, and live performances.\n\nSignature Style\nKenji's personal style mirrors his design philosophy — modern, functional, and sophisticated. He reflects a hands-on creative who is effortlessly stylish.\n\nWhy He Fits the Team\nKenji sits at the intersection of sound and vision. While Troy engineers the final master and Zara spots the next big sound, Kenji shapes how that music looks and feels — from the cover art to the live stage. His work supports the Jacobi Music mission of giving creative voices the tools, space, and guidance to be heard.",
      location: 'Copenhagen · Studio A Console (Jacobi Music)',
      hometown: 'Kyoto / Copenhagen',
      show_slot: 'Production & Creative · All Live Broadcasts',
      specialties: [
        'Studio Production',
        'Creative Direction',
        'Brand & Visual Identity',
        'Album Art & Stage Styling',
        'Visual Storytelling',
      ],
      favorite_genres: ['Jazz', 'Ambient', 'Lo-Fi Soul', 'City Pop'],
      fun_facts: [
        'Draws on roots in Japanese contemporary fashion for stage outfits and album art.',
        'Bridges music, brand, and visual storytelling into one cohesive Jacobi Music identity.',
        'Calm, meticulous creative director behind Studio A’s sound and visual polish.',
      ],
      catchphrase: 'Where sound and vision become one identity.',
    },
  };

  const rows = db.prepare('SELECT id, name, slug, tagline, full_bio, location, hometown, show_slot, specialties, favorite_genres, fun_facts, catchphrase FROM hosts').all() as Array<Record<string, unknown>>;
  const update = db.prepare(`
    UPDATE hosts
    SET slug = ?, tagline = ?, full_bio = ?, location = ?, hometown = ?, show_slot = ?,
        specialties = ?, favorite_genres = ?, fun_facts = ?, catchphrase = ?
    WHERE id = ?
  `);

  for (const row of rows) {
    const id = String(row.id);
    const seed = profiles[id];
    const currentSlug = String(row.slug ?? '').trim();
    if (!seed) {
      if (!currentSlug) {
        db.prepare('UPDATE hosts SET slug = ? WHERE id = ?').run(slugifyHostName(String(row.name)) || id, id);
      }
      continue;
    }
    const existingSpecs = safeParseJsonArray<string>(row.specialties, []);
    const existingGenres = safeParseJsonArray<string>(row.favorite_genres, []);
    const existingFacts = safeParseJsonArray<string>(row.fun_facts, []);
    update.run(
      currentSlug || seed.slug,
      String(row.tagline ?? '').trim() || seed.tagline,
      String(row.full_bio ?? '').trim() || seed.full_bio,
      String(row.location ?? '').trim() || seed.location,
      String(row.hometown ?? '').trim() || seed.hometown,
      String(row.show_slot ?? '').trim() || seed.show_slot,
      JSON.stringify(existingSpecs.length > 0 ? existingSpecs : seed.specialties),
      JSON.stringify(existingGenres.length > 0 ? existingGenres : seed.favorite_genres),
      JSON.stringify(existingFacts.length > 0 ? existingFacts : seed.fun_facts),
      String(row.catchphrase ?? '').trim() || seed.catchphrase,
      id
    );
  }
}

backfillHostProfiles();

// Queries
export function getAllHosts(): Host[] {
  const rows = db
    .prepare(
      `SELECT * FROM hosts ORDER BY CASE position WHEN 'left' THEN 0 WHEN 'center' THEN 1 ELSE 2 END, created_at ASC`
    )
    .all() as Record<string, unknown>[];
  return rows.map(mapHost);
}

export function getHostById(id: string): Host | null {
  const row = db.prepare('SELECT * FROM hosts WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined;
  return row ? mapHost(row) : null;
}

export function getHostBySlug(slugOrId: string): Host | null {
  const target = slugOrId.trim().toLowerCase();
  if (!target) return null;
  const bySlug = db.prepare('SELECT * FROM hosts WHERE LOWER(slug) = ? OR LOWER(id) = ? LIMIT 1').get(target, target) as
    | Record<string, unknown>
    | undefined;
  if (bySlug) return mapHost(bySlug);
  const all = getAllHosts();
  return all.find((h) => h.slug.toLowerCase() === target || slugifyHostName(h.name) === target) ?? null;
}

export function getAllShows(): Show[] {
  const rows = db.prepare('SELECT * FROM shows ORDER BY date DESC, created_at DESC').all() as Record<
    string,
    unknown
  >[];
  return rows.map(mapShow);
}

export function getShowById(id: string): Show | null {
  const row = db.prepare('SELECT * FROM shows WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined;
  return row ? mapShow(row) : null;
}

export function getAllTracks(): Track[] {
  const rows = db
    .prepare('SELECT * FROM tracks ORDER BY votes DESC, created_at DESC')
    .all() as Record<string, unknown>[];
  return rows.map(mapTrack);
}

export function getTrackById(id: string): Track | null {
  const row = db.prepare('SELECT * FROM tracks WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined;
  return row ? mapTrack(row) : null;
}

export function getAllSegments(showId?: string): Segment[] {
  if (showId) {
    const rows = db
      .prepare('SELECT * FROM segments WHERE show_id = ? ORDER BY sort_order ASC, created_at ASC')
      .all(showId) as Record<string, unknown>[];
    return rows.map(mapSegment);
  }
  const rows = db
    .prepare('SELECT * FROM segments ORDER BY show_id ASC, sort_order ASC, created_at ASC')
    .all() as Record<string, unknown>[];
  return rows.map(mapSegment);
}

export function getSegmentById(id: string): Segment | null {
  const row = db.prepare('SELECT * FROM segments WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined;
  return row ? mapSegment(row) : null;
}

export function getRecentChatMessages(limit = 50): ChatMessage[] {
  const rows = db
    .prepare('SELECT * FROM chat_messages ORDER BY created_at DESC LIMIT ?')
    .all(limit) as Record<string, unknown>[];
  return rows.reverse().map(mapChat);
}

export function getLiveState(): LiveStudioState {
  const row = db.prepare('SELECT * FROM live_state WHERE id = 1').get() as Record<string, unknown>;
  return mapLiveState(row);
}

export function updateLiveState(patch: Partial<LiveStudioState>): LiveStudioState {
  const current = getLiveState();
  const ts = nowIso();
  const next: LiveStudioState = {
    active_show_id:
      patch.active_show_id !== undefined ? patch.active_show_id : current.active_show_id,
    active_segment_id:
      patch.active_segment_id !== undefined ? patch.active_segment_id : current.active_segment_id,
    is_playing: patch.is_playing !== undefined ? patch.is_playing : current.is_playing,
    camera_mode: patch.camera_mode !== undefined ? patch.camera_mode : current.camera_mode,
    screen_mode: patch.screen_mode !== undefined ? patch.screen_mode : current.screen_mode,
    lower_third_host_id:
      patch.lower_third_host_id !== undefined
        ? patch.lower_third_host_id
        : current.lower_third_host_id,
    lower_third_nonce:
      patch.lower_third_nonce !== undefined
        ? patch.lower_third_nonce
        : current.lower_third_nonce,
    banner_message:
      patch.banner_message !== undefined ? patch.banner_message : current.banner_message,
    banner_updated_at:
      patch.banner_message !== undefined ? ts : current.banner_updated_at,
    updated_at: ts,
  };

  db.prepare(`
    UPDATE live_state
    SET active_show_id = ?,
        active_segment_id = ?,
        is_playing = ?,
        camera_mode = ?,
        screen_mode = ?,
        lower_third_host_id = ?,
        lower_third_nonce = ?,
        banner_message = ?,
        banner_updated_at = ?,
        updated_at = ?
    WHERE id = 1
  `).run(
    next.active_show_id,
    next.active_segment_id,
    next.is_playing ? 1 : 0,
    next.camera_mode,
    next.screen_mode,
    next.lower_third_host_id,
    next.lower_third_nonce,
    next.banner_message,
    next.banner_updated_at,
    next.updated_at
  );

  return next;
}

export function getStudioSnapshot(): StudioSnapshot {
  return {
    hosts: getAllHosts(),
    shows: getAllShows(),
    segments: getAllSegments(),
    tracks: getAllTracks(),
    chat_messages: getRecentChatMessages(60),
    posts: getAllPosts({ status: 'published', limit: 200 }),
    live_state: getLiveState(),
  };
}

export function getSetting(key: string): string | null {
  const row = db.prepare('SELECT value FROM admin_settings WHERE key = ?').get(key) as
    | { value: string }
    | undefined;
  return row ? row.value : null;
}

export function setSetting(key: string, value: string): void {
  db.prepare(
    'INSERT INTO admin_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
  ).run(key, value);
}

export function reorderTrackSegmentsByVotes(showId: string): Segment[] {
  const all = getAllSegments(showId);
  const trackVotes = new Map<string, number>();
  for (const t of getAllTracks()) {
    trackVotes.set(t.id, t.votes);
  }

  const live = getLiveState();
  const activeIdx =
    live.active_show_id === showId && live.active_segment_id
      ? all.findIndex((s) => s.id === live.active_segment_id)
      : -1;

  // Only reorder upcoming 'track' segments after the active segment so we never interrupt what's on air
  const startReorderIdx = activeIdx >= 0 ? activeIdx + 1 : 0;
  const upcomingTrackSlots: number[] = [];
  const upcomingTracks: Segment[] = [];

  for (let i = startReorderIdx; i < all.length; i += 1) {
    if (all[i].type === 'track' && all[i].track_id) {
      upcomingTrackSlots.push(i);
      upcomingTracks.push(all[i]);
    }
  }

  if (upcomingTracks.length < 2) {
    return all;
  }

  upcomingTracks.sort((a, b) => {
    const va = a.track_id ? (trackVotes.get(a.track_id) ?? 0) : 0;
    const vb = b.track_id ? (trackVotes.get(b.track_id) ?? 0) : 0;
    return vb - va || a.sort_order - b.sort_order;
  });

  const next = [...all];
  upcomingTrackSlots.forEach((slotIdx, idx) => {
    next[slotIdx] = upcomingTracks[idx];
  });

  const updateOrder = db.prepare(
    'UPDATE segments SET sort_order = ?, updated_at = ? WHERE id = ?'
  );
  const ts = nowIso();
  const tx = db.transaction((items: Segment[]) => {
    items.forEach((seg, idx) => {
      updateOrder.run(idx, ts, seg.id);
    });
  });
  tx(next);

  return getAllSegments(showId);
}

// ========================
// Posts CRUD
// ========================
export function getAllPosts(options?: { status?: PostStatus; limit?: number }): StudioPost[] {
  const limit = Math.min(Math.max(options?.limit ?? 100, 1), 200);
  if (options?.status) {
    const rows = db
      .prepare('SELECT * FROM posts WHERE status = ? ORDER BY COALESCE(published_at, scheduled_for, created_at) DESC LIMIT ?')
      .all(options.status, limit) as Record<string, unknown>[];
    return rows.map(mapPost);
  }
  const rows = db
    .prepare('SELECT * FROM posts ORDER BY updated_at DESC, created_at DESC LIMIT ?')
    .all(limit) as Record<string, unknown>[];
  return rows.map(mapPost);
}

export function getPostById(id: string): StudioPost | null {
  const row = db.prepare('SELECT * FROM posts WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined;
  return row ? mapPost(row) : null;
}

export function getPostBySlug(slug: string): StudioPost | null {
  const row = db.prepare('SELECT * FROM posts WHERE slug = ?').get(slug) as
    | Record<string, unknown>
    | undefined;
  return row ? mapPost(row) : null;
}

export function getDueScheduledPosts(nowIsoStr = nowIso()): StudioPost[] {
  const rows = db
    .prepare(
      "SELECT * FROM posts WHERE status = 'scheduled' AND scheduled_for IS NOT NULL AND scheduled_for <= ?"
    )
    .all(nowIsoStr) as Record<string, unknown>[];
  return rows.map(mapPost);
}

export function getPostTaxonomySummary(): {
  categories: Array<{ category: PostCategory; total: number; published: number; scheduled: number }>;
  tags: Array<{ tag: string; count: number }>;
} {
  const orderedCategories: PostCategory[] = [
    'News',
    'Chart',
    'Artist',
    'Broadcast',
    'Studio',
    'Social',
  ];
  const catMap = new Map<PostCategory, { total: number; published: number; scheduled: number }>();
  for (const cat of orderedCategories) {
    catMap.set(cat, { total: 0, published: 0, scheduled: 0 });
  }
  const tagMap = new Map<string, number>();

  const rows = db
    .prepare('SELECT category, status, tags FROM posts')
    .all() as Array<{ category: PostCategory; status: PostStatus; tags: string }>;

  for (const row of rows) {
    const entry = catMap.get(row.category) ?? { total: 0, published: 0, scheduled: 0 };
    entry.total += 1;
    if (row.status === 'published') entry.published += 1;
    if (row.status === 'scheduled') entry.scheduled += 1;
    catMap.set(row.category, entry);

    const parsed = normalizeTags(safeParseJsonArray<string>(row.tags, []));
    for (const tag of parsed) {
      tagMap.set(tag, (tagMap.get(tag) ?? 0) + 1);
    }
  }

  return {
    categories: orderedCategories.map((category) => ({
      category,
      ...(catMap.get(category) ?? { total: 0, published: 0, scheduled: 0 }),
    })),
    tags: Array.from(tagMap.entries())
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag)),
  };
}

// ========================
// n8n Webhooks, Delivery Logs & API Keys
// ========================
export function getAllN8nWebhooks(): N8nWebhook[] {
  const rows = db
    .prepare('SELECT * FROM n8n_webhooks ORDER BY created_at DESC')
    .all() as Record<string, unknown>[];
  return rows.map(mapWebhook);
}

export function getN8nWebhookById(id: string): N8nWebhook | null {
  const row = db.prepare('SELECT * FROM n8n_webhooks WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined;
  return row ? mapWebhook(row) : null;
}

export interface InternalN8nWebhookRow extends N8nWebhook {
  signing_secret: string;
}

export function getInternalN8nWebhookById(id: string): InternalN8nWebhookRow | null {
  const row = db.prepare('SELECT * FROM n8n_webhooks WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined;
  if (!row) return null;
  return {
    ...mapWebhook(row),
    signing_secret: String(row.signing_secret ?? ''),
  };
}

export function getEnabledN8nWebhooksForEvent(eventName: string): InternalN8nWebhookRow[] {
  const rows = db
    .prepare('SELECT * FROM n8n_webhooks WHERE enabled = 1')
    .all() as Record<string, unknown>[];
  return rows
    .map((row) => ({
      ...mapWebhook(row),
      signing_secret: String(row.signing_secret ?? ''),
    }))
    .filter((w) => w.events.includes('*') || w.events.includes(eventName as N8nEventType));
}

export function getRecentN8nLogs(limit = 50): N8nDeliveryLog[] {
  const safeLimit = Math.min(Math.max(limit, 1), 200);
  const rows = db
    .prepare('SELECT * FROM n8n_delivery_logs ORDER BY created_at DESC LIMIT ?')
    .all(safeLimit) as Record<string, unknown>[];
  return rows.map(mapDeliveryLog);
}

export function getN8nLogById(id: string): N8nDeliveryLog | null {
  const row = db.prepare('SELECT * FROM n8n_delivery_logs WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined;
  return row ? mapDeliveryLog(row) : null;
}

export function insertN8nLog(entry: {
  webhook_id: string | null;
  webhook_name: string;
  event: string;
  direction: 'outbound' | 'inbound';
  target_url: string;
  status_code: number | null;
  ok: boolean;
  duration_ms: number;
  payload_json: string;
  response_preview?: string;
  error_message?: string;
}): N8nDeliveryLog {
  const id = createId('n8nlog');
  const ts = nowIso();
  db.prepare(`
    INSERT INTO n8n_delivery_logs (
      id, webhook_id, webhook_name, event, direction, target_url,
      status_code, ok, duration_ms, payload_json, response_preview, error_message, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    entry.webhook_id,
    entry.webhook_name,
    entry.event,
    entry.direction,
    entry.target_url,
    entry.status_code,
    entry.ok ? 1 : 0,
    entry.duration_ms,
    entry.payload_json.slice(0, 16000),
    (entry.response_preview ?? '').slice(0, 1000),
    (entry.error_message ?? '').slice(0, 500),
    ts
  );
  // Keep table compact by retaining the latest 300 logs
  db.prepare(`
    DELETE FROM n8n_delivery_logs
    WHERE id NOT IN (
      SELECT id FROM n8n_delivery_logs ORDER BY created_at DESC LIMIT 300
    )
  `).run();
  return getN8nLogById(id)!;
}

export function getAllN8nApiKeys(): N8nApiKey[] {
  const rows = db
    .prepare('SELECT * FROM n8n_api_keys ORDER BY created_at DESC')
    .all() as Record<string, unknown>[];
  return rows.map(mapApiKey);
}

export function findActiveN8nApiKeyByHash(keyHash: string): N8nApiKey | null {
  const row = db
    .prepare('SELECT * FROM n8n_api_keys WHERE key_hash = ? AND revoked = 0')
    .get(keyHash) as Record<string, unknown> | undefined;
  return row ? mapApiKey(row) : null;
}

// ========================
// News Sources & Editorial Inbox
// ========================
export function getAllNewsSources(): NewsSource[] {
  const rows = db
    .prepare('SELECT * FROM news_sources ORDER BY enabled DESC, name ASC')
    .all() as Record<string, unknown>[];
  return rows.map(mapNewsSource);
}

export function getNewsSourceById(id: string): NewsSource | null {
  const row = db.prepare('SELECT * FROM news_sources WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined;
  return row ? mapNewsSource(row) : null;
}

export function getAllNewsItems(options?: { status?: NewsItemStatus; limit?: number }): NewsItem[] {
  const limit = Math.min(Math.max(options?.limit ?? 120, 1), 300);
  if (options?.status) {
    const rows = db
      .prepare(
        'SELECT * FROM news_items WHERE status = ? ORDER BY COALESCE(published_at, fetched_at) DESC LIMIT ?'
      )
      .all(options.status, limit) as Record<string, unknown>[];
    return rows.map(mapNewsItem);
  }
  const rows = db
    .prepare('SELECT * FROM news_items ORDER BY COALESCE(published_at, fetched_at) DESC LIMIT ?')
    .all(limit) as Record<string, unknown>[];
  return rows.map(mapNewsItem);
}

export function getNewsItemById(id: string): NewsItem | null {
  const row = db.prepare('SELECT * FROM news_items WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined;
  return row ? mapNewsItem(row) : null;
}

// ========================
// Users & Admin Backend Audit Logs
// ========================
export interface UserAuthRecord extends PublicUser {
  password_hash: string;
  firebase_uid: string | null;
}

function mapPublicUser(row: Record<string, unknown>): PublicUser {
  return {
    id: String(row.id),
    email: String(row.email),
    display_name: String(row.display_name),
    auth_provider: (String(row.auth_provider) === 'google' ? 'google' : 'email') as AuthProviderType,
    avatar_url: String(row.avatar_url || ''),
    role: (['user', 'editor', 'admin'].includes(String(row.role)) ? String(row.role) : 'user') as UserRole,
    status: (String(row.status) === 'suspended' ? 'suspended' : 'active') as UserStatus,
    bio: String(row.bio || ''),
    favorite_genre: String(row.favorite_genre || ''),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
    last_login_at: String(row.last_login_at),
  };
}

function mapUserAuthRecord(row: Record<string, unknown>): UserAuthRecord {
  return {
    ...mapPublicUser(row),
    password_hash: String(row.password_hash || ''),
    firebase_uid: row.firebase_uid ? String(row.firebase_uid) : null,
  };
}

function mapAuditLog(row: Record<string, unknown>): AdminAuditLog {
  return {
    id: String(row.id),
    actor_email: String(row.actor_email),
    actor_uid: String(row.actor_uid || ''),
    action: String(row.action),
    target_type: String(row.target_type),
    target_id: String(row.target_id || ''),
    summary: String(row.summary),
    created_at: String(row.created_at),
  };
}

const PUBLIC_USER_COLS =
  'id, email, display_name, auth_provider, avatar_url, role, status, bio, favorite_genre, created_at, updated_at, last_login_at';

export function findUserAuthByEmail(email: string): UserAuthRecord | null {
  const row = db
    .prepare('SELECT * FROM users WHERE lower(email) = lower(?)')
    .get(email.trim()) as Record<string, unknown> | undefined;
  return row ? mapUserAuthRecord(row) : null;
}

export function findUserAuthById(id: string): UserAuthRecord | null {
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined;
  return row ? mapUserAuthRecord(row) : null;
}

export function findUserById(id: string): PublicUser | null {
  const row = db.prepare(`SELECT ${PUBLIC_USER_COLS} FROM users WHERE id = ?`).get(id) as
    | Record<string, unknown>
    | undefined;
  return row ? mapPublicUser(row) : null;
}

export function findUserByFirebaseUid(firebaseUid: string): PublicUser | null {
  const row = db
    .prepare(`SELECT ${PUBLIC_USER_COLS} FROM users WHERE firebase_uid = ?`)
    .get(firebaseUid) as Record<string, unknown> | undefined;
  return row ? mapPublicUser(row) : null;
}

export function createEmailUser(input: {
  email: string;
  display_name: string;
  password_hash: string;
  favorite_genre?: string;
}): PublicUser {
  const now = new Date().toISOString();
  const id = `usr_${crypto.randomUUID()}`;
  const normalizedEmail = input.email.trim().toLowerCase();
  const displayName = input.display_name.trim().slice(0, 80);
  const genre = (input.favorite_genre || '').trim().slice(0, 60);

  db.prepare(
    `INSERT INTO users (
      id, email, display_name, password_hash, auth_provider, firebase_uid,
      avatar_url, role, status, bio, favorite_genre, created_at, updated_at, last_login_at
    ) VALUES (?, ?, ?, ?, 'email', NULL, '', 'user', 'active', '', ?, ?, ?, ?)`
  ).run(id, normalizedEmail, displayName, input.password_hash, genre, now, now, now);

  const created = findUserById(id);
  if (!created) throw new Error('Failed to load newly created user.');
  return created;
}

export function upsertGoogleUser(input: {
  firebaseUid: string;
  email: string;
  displayName?: string | null;
  avatarUrl?: string | null;
  isPrimaryAdmin: boolean;
}): PublicUser {
  const now = new Date().toISOString();
  const normalizedEmail = input.email.trim().toLowerCase();
  const existingByUid = db
    .prepare('SELECT * FROM users WHERE firebase_uid = ?')
    .get(input.firebaseUid) as Record<string, unknown> | undefined;

  const existingByEmail = !existingByUid
    ? (db.prepare('SELECT * FROM users WHERE lower(email) = lower(?)').get(normalizedEmail) as
        | Record<string, unknown>
        | undefined)
    : undefined;

  const existing = existingByUid || existingByEmail;

  if (existing) {
    const id = String(existing.id);
    const nextRole = input.isPrimaryAdmin ? 'admin' : String(existing.role || 'user');
    const nextDisplayName =
      String(existing.display_name || '').trim() ||
      (input.displayName || '').trim() ||
      normalizedEmail.split('@')[0] ||
      'Member';
    const nextAvatar = String(existing.avatar_url || '').trim() || (input.avatarUrl || '').trim();
    const nextProvider = String(existing.auth_provider) === 'email' && existing.password_hash ? 'email' : 'google';

    db.prepare(
      `UPDATE users
       SET firebase_uid = COALESCE(firebase_uid, ?),
           auth_provider = ?,
           display_name = ?,
           avatar_url = ?,
           role = ?,
           last_login_at = ?,
           updated_at = ?
       WHERE id = ?`
    ).run(input.firebaseUid, nextProvider, nextDisplayName.slice(0, 80), nextAvatar.slice(0, 400), nextRole, now, now, id);

    const updated = findUserById(id);
    if (!updated) throw new Error('Failed to reload synced Google user.');
    return updated;
  }

  const id = `usr_${crypto.randomUUID()}`;
  const displayName =
    (input.displayName || '').trim().slice(0, 80) ||
    normalizedEmail.split('@')[0] ||
    'Member';
  const avatarUrl = (input.avatarUrl || '').trim().slice(0, 400);
  const role: UserRole = input.isPrimaryAdmin ? 'admin' : 'user';

  db.prepare(
    `INSERT INTO users (
      id, email, display_name, password_hash, auth_provider, firebase_uid,
      avatar_url, role, status, bio, favorite_genre, created_at, updated_at, last_login_at
    ) VALUES (?, ?, ?, '', 'google', ?, ?, ?, 'active', '', '', ?, ?, ?)`
  ).run(id, normalizedEmail, displayName, input.firebaseUid, avatarUrl, role, now, now, now);

  const created = findUserById(id);
  if (!created) throw new Error('Failed to load newly synced Google user.');
  return created;
}

export function touchUserLastLogin(id: string): void {
  const now = new Date().toISOString();
  db.prepare('UPDATE users SET last_login_at = ? WHERE id = ?').run(now, id);
}

export function updateUserProfileFields(
  id: string,
  fields: { display_name?: string; bio?: string; favorite_genre?: string }
): PublicUser | null {
  const current = findUserById(id);
  if (!current) return null;
  const now = new Date().toISOString();
  const displayName =
    fields.display_name !== undefined ? fields.display_name.trim().slice(0, 80) : current.display_name;
  const bio = fields.bio !== undefined ? fields.bio.trim().slice(0, 400) : current.bio;
  const favoriteGenre =
    fields.favorite_genre !== undefined
      ? fields.favorite_genre.trim().slice(0, 60)
      : current.favorite_genre;

  db.prepare(
    `UPDATE users SET display_name = ?, bio = ?, favorite_genre = ?, updated_at = ? WHERE id = ?`
  ).run(displayName || current.display_name, bio, favoriteGenre, now, id);
  return findUserById(id);
}

export function updateUserPasswordHash(id: string, passwordHash: string): boolean {
  const now = new Date().toISOString();
  const info = db
    .prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?')
    .run(passwordHash, now, id);
  return info.changes > 0;
}

export function adminUpdateUserFields(
  id: string,
  fields: { role?: UserRole; status?: UserStatus; display_name?: string }
): PublicUser | null {
  const current = findUserById(id);
  if (!current) return null;
  const now = new Date().toISOString();
  const role: UserRole = fields.role ?? current.role;
  const status: UserStatus = fields.status ?? current.status;
  const displayName =
    fields.display_name !== undefined ? fields.display_name.trim().slice(0, 80) : current.display_name;

  db.prepare(
    `UPDATE users SET role = ?, status = ?, display_name = ?, updated_at = ? WHERE id = ?`
  ).run(role, status, displayName || current.display_name, now, id);
  return findUserById(id);
}

export function deleteUserById(id: string): boolean {
  const info = db.prepare('DELETE FROM users WHERE id = ?').run(id);
  return info.changes > 0;
}

export function listUsersForAdmin(options?: {
  search?: string;
  role?: string;
  status?: string;
  limit?: number;
}): PublicUser[] {
  const clauses: string[] = [];
  const params: unknown[] = [];

  if (options?.role && ['user', 'editor', 'admin'].includes(options.role)) {
    clauses.push('role = ?');
    params.push(options.role);
  }
  if (options?.status && ['active', 'suspended'].includes(options.status)) {
    clauses.push('status = ?');
    params.push(options.status);
  }
  if (options?.search && options.search.trim()) {
    const like = `%${options.search.trim().toLowerCase()}%`;
    clauses.push('(lower(email) LIKE ? OR lower(display_name) LIKE ?)');
    params.push(like, like);
  }

  const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const limit = Math.min(Math.max(options?.limit ?? 200, 1), 500);
  params.push(limit);

  const rows = db
    .prepare(`SELECT ${PUBLIC_USER_COLS} FROM users ${where} ORDER BY created_at DESC LIMIT ?`)
    .all(...params) as Record<string, unknown>[];
  return rows.map(mapPublicUser);
}

export function recordAdminAuditLog(entry: {
  actor_email: string;
  actor_uid?: string;
  action: string;
  target_type: string;
  target_id?: string;
  summary: string;
}): AdminAuditLog {
  const id = `aud_${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO admin_audit_logs (
      id, actor_email, actor_uid, action, target_type, target_id, summary, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    entry.actor_email.trim().slice(0, 160),
    (entry.actor_uid || '').trim().slice(0, 128),
    entry.action.trim().slice(0, 80),
    entry.target_type.trim().slice(0, 60),
    (entry.target_id || '').trim().slice(0, 128),
    entry.summary.trim().slice(0, 400),
    now
  );
  return {
    id,
    actor_email: entry.actor_email,
    actor_uid: entry.actor_uid || '',
    action: entry.action,
    target_type: entry.target_type,
    target_id: entry.target_id || '',
    summary: entry.summary,
    created_at: now,
  };
}

export function getAdminAuditLogs(limit = 50): AdminAuditLog[] {
  const safeLimit = Math.min(Math.max(limit, 1), 200);
  const rows = db
    .prepare('SELECT * FROM admin_audit_logs ORDER BY created_at DESC LIMIT ?')
    .all(safeLimit) as Record<string, unknown>[];
  return rows.map(mapAuditLog);
}

export function getAdminOverviewStats(): AdminOverviewStats {
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

  const count = (sql: string, ...args: unknown[]): number => {
    const row = db.prepare(sql).get(...args) as { c?: number } | undefined;
    return Number(row?.c ?? 0);
  };

  let workflowRunsTotal = 0;
  try {
    workflowRunsTotal = count('SELECT COUNT(*) AS c FROM workflow_runs');
  } catch {
    workflowRunsTotal = 0;
  }

  const recentUsers = db
    .prepare(`SELECT ${PUBLIC_USER_COLS} FROM users ORDER BY created_at DESC LIMIT 6`)
    .all() as Record<string, unknown>[];

  return {
    users: {
      total: count('SELECT COUNT(*) AS c FROM users'),
      active: count("SELECT COUNT(*) AS c FROM users WHERE status = 'active'"),
      suspended: count("SELECT COUNT(*) AS c FROM users WHERE status = 'suspended'"),
      admins: count("SELECT COUNT(*) AS c FROM users WHERE role = 'admin'"),
      editors: count("SELECT COUNT(*) AS c FROM users WHERE role = 'editor'"),
      google_users: count("SELECT COUNT(*) AS c FROM users WHERE auth_provider = 'google'"),
      email_users: count("SELECT COUNT(*) AS c FROM users WHERE auth_provider = 'email'"),
      new_last_7d: count('SELECT COUNT(*) AS c FROM users WHERE created_at >= ?', sevenDaysAgo),
    },
    content: {
      posts_total: count('SELECT COUNT(*) AS c FROM posts'),
      posts_published: count("SELECT COUNT(*) AS c FROM posts WHERE status = 'published'"),
      posts_scheduled: count("SELECT COUNT(*) AS c FROM posts WHERE status = 'scheduled'"),
      posts_drafts: count("SELECT COUNT(*) AS c FROM posts WHERE status = 'draft'"),
      tracks_total: count('SELECT COUNT(*) AS c FROM tracks'),
      shows_total: count('SELECT COUNT(*) AS c FROM shows'),
      hosts_total: count('SELECT COUNT(*) AS c FROM hosts'),
      chat_messages_total: count('SELECT COUNT(*) AS c FROM chat_messages'),
      news_inbox_count: count("SELECT COUNT(*) AS c FROM news_items WHERE status = 'inbox'"),
      workflow_runs_total: workflowRunsTotal,
    },
    recent_users: recentUsers.map(mapPublicUser),
    recent_audit_logs: getAdminAuditLogs(20),
  };
}


