// server.ts
import "dotenv/config";
import crypto7 from "node:crypto";
import fs4 from "node:fs";
import path4 from "node:path";
import express from "express";
import cookieParser from "cookie-parser";
import multer from "multer";
import { z } from "zod";

// server/auth.ts
import crypto2 from "node:crypto";
import fs2 from "node:fs";
import path2 from "node:path";

// server/db.ts
import Database from "better-sqlite3";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
var defaultDbPath = path.resolve(process.cwd(), "data", "jacobi-studio.db");
var rawDbPath = process.env.DATABASE_PATH?.trim();
var dbFilePath = rawDbPath ? path.resolve(rawDbPath) : defaultDbPath;
fs.mkdirSync(path.dirname(dbFilePath), { recursive: true });
var db = new Database(dbFilePath);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");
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
var postCols = new Set(
  db.prepare("PRAGMA table_info(posts)").all().map((c) => c.name)
);
var postMigrations = [
  ["source_url", "ALTER TABLE posts ADD COLUMN source_url TEXT NOT NULL DEFAULT ''"],
  ["tags", "ALTER TABLE posts ADD COLUMN tags TEXT NOT NULL DEFAULT '[]'"],
  ["seo_title", "ALTER TABLE posts ADD COLUMN seo_title TEXT NOT NULL DEFAULT ''"],
  ["seo_description", "ALTER TABLE posts ADD COLUMN seo_description TEXT NOT NULL DEFAULT ''"],
  ["seo_keywords", "ALTER TABLE posts ADD COLUMN seo_keywords TEXT NOT NULL DEFAULT ''"]
];
for (const [col, sql] of postMigrations) {
  if (!postCols.has(col)) {
    db.exec(sql);
  }
}
var hostCols = new Set(
  db.prepare("PRAGMA table_info(hosts)").all().map((c) => c.name)
);
var hostMigrations = [
  ["slug", "ALTER TABLE hosts ADD COLUMN slug TEXT NOT NULL DEFAULT ''"],
  ["tagline", "ALTER TABLE hosts ADD COLUMN tagline TEXT NOT NULL DEFAULT ''"],
  ["full_bio", "ALTER TABLE hosts ADD COLUMN full_bio TEXT NOT NULL DEFAULT ''"],
  ["location", "ALTER TABLE hosts ADD COLUMN location TEXT NOT NULL DEFAULT ''"],
  ["hometown", "ALTER TABLE hosts ADD COLUMN hometown TEXT NOT NULL DEFAULT ''"],
  ["show_slot", "ALTER TABLE hosts ADD COLUMN show_slot TEXT NOT NULL DEFAULT ''"],
  ["specialties", "ALTER TABLE hosts ADD COLUMN specialties TEXT NOT NULL DEFAULT '[]'"],
  ["favorite_genres", "ALTER TABLE hosts ADD COLUMN favorite_genres TEXT NOT NULL DEFAULT '[]'"],
  ["fun_facts", "ALTER TABLE hosts ADD COLUMN fun_facts TEXT NOT NULL DEFAULT '[]'"],
  ["catchphrase", "ALTER TABLE hosts ADD COLUMN catchphrase TEXT NOT NULL DEFAULT ''"],
  ["social_links", "ALTER TABLE hosts ADD COLUMN social_links TEXT NOT NULL DEFAULT '{}'"],
  ["email", "ALTER TABLE hosts ADD COLUMN email TEXT NOT NULL DEFAULT ''"]
];
for (const [col, sql] of hostMigrations) {
  if (!hostCols.has(col)) {
    db.exec(sql);
  }
}
function slugifyHostName(value) {
  return value.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
}
function sanitizeHostSocialLinks(raw) {
  if (!raw || typeof raw !== "object") return {};
  const input = raw;
  const keys = [
    "instagram",
    "facebook",
    "tiktok",
    "youtube",
    "x",
    "linkedin",
    "spotify",
    "soundcloud",
    "website"
  ];
  const out = {};
  for (const key of keys) {
    const val = typeof input[key] === "string" ? input[key].trim() : "";
    if (!val) continue;
    try {
      const parsed = new URL(val);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        out[key] = parsed.toString();
      }
    } catch {
    }
  }
  return out;
}
function safeParseJsonObject(raw, fallback) {
  if (typeof raw !== "string" || !raw.trim()) return fallback;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}
function normalizeTags(raw) {
  const list = Array.isArray(raw) ? raw : typeof raw === "string" ? raw.split(",") : [];
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  for (const item of list) {
    const cleaned = String(item ?? "").trim().toLowerCase().replace(/^#+/, "").replace(/[^a-z0-9æøå\s-]/g, "").replace(/\s+/g, "-").slice(0, 32);
    if (cleaned.length >= 2 && !seen.has(cleaned)) {
      seen.add(cleaned);
      out.push(cleaned);
      if (out.length >= 12) break;
    }
  }
  return out;
}
var CATEGORY_DEFAULT_TAGS = {
  News: ["music-news", "copenhagen", "breaking"],
  Chart: ["top-100", "voting", "rankings"],
  Artist: ["artists", "new-music", "spotlight"],
  Broadcast: ["live-tv", "broadcast", "on-air"],
  Social: ["community", "behind-the-scenes", "social"],
  Studio: ["studio-a", "production", "gear"]
};
var TOPIC_KEYWORD_TAGS = [
  [/\bvinyl|analog|tape|turntable\b/i, "vinyl"],
  [/\bsynth|modular|drum machine\b/i, "synth"],
  [/\blive|stage|concert|festival|show\b/i, "live-session"],
  [/\binterview|q&a|conversation|talk\b/i, "interview"],
  [/\balbum|ep|single|release|premiere|drop\b/i, "new-release"],
  [/\bchart|top\s*100|vote|voting|rank|#1|number one\b/i, "top-100"],
  [/\bbackstage|soundcheck|console|mix|master|session\b/i, "studio-a"],
  [/\bnordic|scandinav|danish|denmark|copenhagen|oslo|stockholm\b/i, "nordic-scene"],
  [/\bindie|pop|rock|electronic|ambient|hip-hop|r&b\b/i, "indie-pop"],
  [/\bplaylist|curator|radio|podcast\b/i, "radio"]
];
function buildAutoTags(title, excerpt, category) {
  const hay = `${title} ${excerpt}`;
  const out = new Set(CATEGORY_DEFAULT_TAGS[category] || ["music-news"]);
  for (const [re, tag] of TOPIC_KEYWORD_TAGS) {
    if (re.test(hay)) out.add(tag);
    if (out.size >= 5) break;
  }
  return Array.from(out).slice(0, 5);
}
function buildAutoSeo(input) {
  const suffix = " | Jacobi Music TV";
  const maxBase = 60 - suffix.length;
  const cleanTitle = input.title.trim();
  const seo_title = cleanTitle.length <= maxBase ? `${cleanTitle}${suffix}` : `${cleanTitle.slice(0, 57).trimEnd()}...`;
  const rawDesc = (input.excerpt || input.body || "").replace(/\s+/g, " ").trim();
  const fallbackDesc = `Read the latest ${input.category.toLowerCase()} story on Jacobi Music TV: ${cleanTitle}.`;
  const baseDesc = rawDesc.length >= 40 ? rawDesc : fallbackDesc;
  const seo_description = baseDesc.length <= 160 ? baseDesc : `${baseDesc.slice(0, 157).trimEnd()}...`;
  const seo_keywords = Array.from(
    /* @__PURE__ */ new Set([input.category.toLowerCase(), ...input.tags, "jacobi-music-tv"])
  ).join(", ");
  return { seo_title, seo_description, seo_keywords };
}
var postsNeedingMeta = db.prepare("SELECT id, title, excerpt, body, category, tags, seo_title, seo_description, seo_keywords FROM posts WHERE tags = '[]' OR seo_title = '' OR seo_description = ''").all();
if (postsNeedingMeta.length > 0) {
  const updateMetaStmt = db.prepare(`
    UPDATE posts
    SET tags = ?, seo_title = ?, seo_description = ?, seo_keywords = ?
    WHERE id = ?
  `);
  const backfillTx = db.transaction(() => {
    for (const row of postsNeedingMeta) {
      const cat = row.category || "News";
      const existingTags = normalizeTags(safeParseJsonArray(row.tags, []));
      const nextTags = existingTags.length > 0 ? existingTags : buildAutoTags(String(row.title ?? ""), String(row.excerpt ?? ""), cat);
      const autoSeo = buildAutoSeo({
        title: String(row.title ?? ""),
        excerpt: String(row.excerpt ?? ""),
        body: String(row.body ?? ""),
        category: cat,
        tags: nextTags
      });
      updateMetaStmt.run(
        JSON.stringify(nextTags),
        String(row.seo_title ?? "").trim() || autoSeo.seo_title,
        String(row.seo_description ?? "").trim() || autoSeo.seo_description,
        String(row.seo_keywords ?? "").trim() || autoSeo.seo_keywords,
        String(row.id)
      );
    }
  });
  backfillTx();
}
var trackCols = new Set(
  db.prepare("PRAGMA table_info(tracks)").all().map((c) => c.name)
);
var trackMigrations = [
  ["slug", "ALTER TABLE tracks ADD COLUMN slug TEXT NOT NULL DEFAULT ''"],
  ["genre", "ALTER TABLE tracks ADD COLUMN genre TEXT NOT NULL DEFAULT 'Indie Pop'"],
  ["rank", "ALTER TABLE tracks ADD COLUMN rank INTEGER"],
  ["prev_rank", "ALTER TABLE tracks ADD COLUMN prev_rank INTEGER"],
  ["peak_rank", "ALTER TABLE tracks ADD COLUMN peak_rank INTEGER"],
  ["weeks_on_chart", "ALTER TABLE tracks ADD COLUMN weeks_on_chart INTEGER NOT NULL DEFAULT 1"],
  ["score", "ALTER TABLE tracks ADD COLUMN score INTEGER NOT NULL DEFAULT 0"],
  ["spotify_url", "ALTER TABLE tracks ADD COLUMN spotify_url TEXT NOT NULL DEFAULT ''"],
  ["apple_music_url", "ALTER TABLE tracks ADD COLUMN apple_music_url TEXT NOT NULL DEFAULT ''"],
  ["youtube_url", "ALTER TABLE tracks ADD COLUMN youtube_url TEXT NOT NULL DEFAULT ''"],
  ["soundcloud_url", "ALTER TABLE tracks ADD COLUMN soundcloud_url TEXT NOT NULL DEFAULT ''"]
];
for (const [col, sql] of trackMigrations) {
  if (!trackCols.has(col)) {
    db.exec(sql);
  }
}
db.exec("CREATE UNIQUE INDEX IF NOT EXISTS idx_tracks_slug ON tracks(slug) WHERE slug != ''");
function nowIso() {
  return (/* @__PURE__ */ new Date()).toISOString();
}
function createId(prefix) {
  return `${prefix}_${crypto.randomUUID().slice(0, 12)}`;
}
function mapHost(row) {
  const id = String(row.id);
  const name = String(row.name);
  const rawSlug = String(row.slug ?? "").trim();
  return {
    id,
    slug: rawSlug || slugifyHostName(name) || id,
    name,
    role: String(row.role),
    tagline: String(row.tagline ?? ""),
    bio: String(row.bio ?? ""),
    full_bio: String(row.full_bio ?? ""),
    location: String(row.location ?? ""),
    hometown: String(row.hometown ?? ""),
    show_slot: String(row.show_slot ?? ""),
    specialties: safeParseJsonArray(row.specialties, []),
    favorite_genres: safeParseJsonArray(row.favorite_genres, []),
    fun_facts: safeParseJsonArray(row.fun_facts, []),
    catchphrase: String(row.catchphrase ?? ""),
    social_links: sanitizeHostSocialLinks(safeParseJsonObject(row.social_links, {})),
    email: String(row.email ?? ""),
    avatar_url: String(row.avatar_url ?? ""),
    voice_name: String(row.voice_name ?? ""),
    voice_pitch: Number(row.voice_pitch ?? 1),
    voice_rate: Number(row.voice_rate ?? 1),
    voice_lang: String(row.voice_lang ?? "en-US"),
    personality_prompt: String(row.personality_prompt ?? ""),
    color: String(row.color ?? "#F2A634"),
    position: row.position || "center",
    active: Boolean(row.active),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at)
  };
}
function mapShow(row) {
  return {
    id: String(row.id),
    title: String(row.title),
    date: String(row.date),
    status: row.status || "draft",
    created_at: String(row.created_at),
    updated_at: String(row.updated_at)
  };
}
function mapTrack(row) {
  const votes = Number(row.votes ?? 0);
  const title = String(row.title);
  const artist = String(row.artist);
  const fallbackSlug = slugifyPostTitle(`${artist}-${title}`);
  const rawSlug = String(row.slug ?? "").trim();
  return {
    id: String(row.id),
    title,
    artist,
    slug: rawSlug || fallbackSlug,
    genre: String(row.genre ?? "Indie Pop") || "Indie Pop",
    audio_url: String(row.audio_url ?? ""),
    cover_url: String(row.cover_url ?? ""),
    duration: Number(row.duration ?? 180),
    votes,
    rank: row.rank === null || row.rank === void 0 ? null : Number(row.rank),
    prev_rank: row.prev_rank === null || row.prev_rank === void 0 ? null : Number(row.prev_rank),
    peak_rank: row.peak_rank === null || row.peak_rank === void 0 ? null : Number(row.peak_rank),
    weeks_on_chart: Number(row.weeks_on_chart ?? 1),
    score: Number(row.score ?? votes * 10),
    spotify_url: String(row.spotify_url ?? ""),
    apple_music_url: String(row.apple_music_url ?? ""),
    youtube_url: String(row.youtube_url ?? ""),
    soundcloud_url: String(row.soundcloud_url ?? ""),
    created_at: String(row.created_at)
  };
}
function mapSegment(row) {
  return {
    id: String(row.id),
    show_id: String(row.show_id),
    sort_order: Number(row.sort_order ?? 0),
    type: row.type || "intro",
    host_id: row.host_id ? String(row.host_id) : null,
    script: String(row.script ?? ""),
    duration: Number(row.duration ?? 30),
    track_id: row.track_id ? String(row.track_id) : null,
    track_url: String(row.track_url ?? ""),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at)
  };
}
function mapChat(row) {
  return {
    id: String(row.id),
    author: String(row.author),
    text: String(row.text),
    created_at: String(row.created_at)
  };
}
function mapLiveState(row) {
  return {
    active_show_id: row.active_show_id ? String(row.active_show_id) : null,
    active_segment_id: row.active_segment_id ? String(row.active_segment_id) : null,
    is_playing: Boolean(row.is_playing),
    camera_mode: row.camera_mode || "wide",
    screen_mode: row.screen_mode || "logo",
    lower_third_host_id: row.lower_third_host_id ? String(row.lower_third_host_id) : null,
    lower_third_nonce: Number(row.lower_third_nonce ?? 0),
    banner_message: String(row.banner_message ?? ""),
    banner_updated_at: String(row.banner_updated_at ?? nowIso()),
    updated_at: String(row.updated_at ?? nowIso())
  };
}
function safeParseJsonArray(raw, fallback) {
  if (typeof raw !== "string") return fallback;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}
function mapPost(row) {
  return {
    id: String(row.id),
    title: String(row.title),
    slug: String(row.slug),
    excerpt: String(row.excerpt ?? ""),
    body: String(row.body ?? ""),
    category: row.category || "News",
    tags: normalizeTags(safeParseJsonArray(row.tags, [])),
    seo_title: String(row.seo_title ?? ""),
    seo_description: String(row.seo_description ?? ""),
    seo_keywords: String(row.seo_keywords ?? ""),
    channels: safeParseJsonArray(row.channels, ["web"]),
    status: row.status || "draft",
    host_id: row.host_id ? String(row.host_id) : null,
    show_id: row.show_id ? String(row.show_id) : null,
    cover_url: String(row.cover_url ?? ""),
    external_source: String(row.external_source ?? "admin"),
    source_url: String(row.source_url ?? ""),
    scheduled_for: row.scheduled_for ? String(row.scheduled_for) : null,
    published_at: row.published_at ? String(row.published_at) : null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at)
  };
}
function mapNewsSource(row) {
  return {
    id: String(row.id),
    name: String(row.name),
    feed_url: String(row.feed_url),
    default_category: row.default_category || "News",
    auto_publish: Boolean(row.auto_publish),
    enabled: Boolean(row.enabled),
    last_fetched_at: row.last_fetched_at ? String(row.last_fetched_at) : null,
    last_status: row.last_status ? String(row.last_status) : null,
    last_error: String(row.last_error ?? ""),
    items_imported: Number(row.items_imported ?? 0),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at)
  };
}
function mapNewsItem(row) {
  return {
    id: String(row.id),
    source_id: row.source_id ? String(row.source_id) : null,
    source_name: String(row.source_name),
    external_id: String(row.external_id),
    title: String(row.title),
    link: String(row.link ?? ""),
    summary: String(row.summary ?? ""),
    image_url: String(row.image_url ?? ""),
    category: row.category || "News",
    status: row.status || "inbox",
    published_post_id: row.published_post_id ? String(row.published_post_id) : null,
    published_at: row.published_at ? String(row.published_at) : null,
    fetched_at: String(row.fetched_at)
  };
}
function mapWebhook(row) {
  return {
    id: String(row.id),
    name: String(row.name),
    url: String(row.url),
    events: safeParseJsonArray(row.events, ["*"]),
    has_secret: Boolean(typeof row.signing_secret === "string" && row.signing_secret.length > 0),
    enabled: Boolean(row.enabled),
    last_status: row.last_status === null || row.last_status === void 0 ? null : Number(row.last_status),
    last_triggered_at: row.last_triggered_at ? String(row.last_triggered_at) : null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at)
  };
}
function mapDeliveryLog(row) {
  return {
    id: String(row.id),
    webhook_id: row.webhook_id ? String(row.webhook_id) : null,
    webhook_name: String(row.webhook_name),
    event: String(row.event),
    direction: row.direction === "inbound" ? "inbound" : "outbound",
    target_url: String(row.target_url ?? ""),
    status_code: row.status_code === null || row.status_code === void 0 ? null : Number(row.status_code),
    ok: Boolean(row.ok),
    duration_ms: Number(row.duration_ms ?? 0),
    payload_json: String(row.payload_json ?? "{}"),
    response_preview: String(row.response_preview ?? ""),
    error_message: String(row.error_message ?? ""),
    created_at: String(row.created_at)
  };
}
function mapApiKey(row) {
  return {
    id: String(row.id),
    name: String(row.name),
    key_prefix: String(row.key_prefix),
    scopes: safeParseJsonArray(row.scopes, ["posts:read"]),
    last_used_at: row.last_used_at ? String(row.last_used_at) : null,
    revoked: Boolean(row.revoked),
    created_at: String(row.created_at)
  };
}
function slugifyPostTitle(value) {
  const base = value.toLowerCase().replaceAll("\xE6", "ae").replaceAll("\xF8", "oe").replaceAll("\xE5", "aa").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 72);
  return base || `post-${Date.now()}`;
}
function ensureUniquePostSlug(desiredSlug, excludeId) {
  const base = slugifyPostTitle(desiredSlug);
  let candidate = base;
  let counter = 2;
  while (true) {
    const existing = excludeId ? db.prepare("SELECT id FROM posts WHERE slug = ? AND id != ?").get(candidate, excludeId) : db.prepare("SELECT id FROM posts WHERE slug = ?").get(candidate);
    if (!existing) return candidate;
    candidate = `${base}-${counter}`;
    counter += 1;
  }
}
function ensureUniqueTrackSlug(desiredSlug, excludeId) {
  const base = slugifyPostTitle(desiredSlug);
  let candidate = base;
  let counter = 2;
  while (true) {
    const existing = excludeId ? db.prepare("SELECT id FROM tracks WHERE slug = ? AND id != ?").get(candidate, excludeId) : db.prepare("SELECT id FROM tracks WHERE slug = ?").get(candidate);
    if (!existing) return candidate;
    candidate = `${base}-${counter}`;
    counter += 1;
  }
}
function getIsoWeekId(date = /* @__PURE__ */ new Date()) {
  const utc = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const weekNum = Math.ceil(((utc.getTime() - yearStart.getTime()) / 864e5 + 1) / 7);
  return `${utc.getUTCFullYear()}-W${String(weekNum).padStart(2, "0")}`;
}
function seedDatabase() {
  const hostCount = db.prepare("SELECT COUNT(*) AS count FROM hosts").get().count;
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
        id: "host_lily",
        name: "Lily Cobi",
        role: "TV Host",
        bio: "Lead anchor at Jacobi Music TV with sharp editorial instincts, tablet-ready breaking headlines, and an effortless on-air warmth that ties every show together.",
        avatar_url: "/assets/aistudio/Lily_-_profile_d3bf9314.png",
        voice_name: "",
        voice_pitch: 1.12,
        voice_rate: 1.02,
        voice_lang: "en-US",
        personality_prompt: 'You are Lily Cobi, the poised and radiant prime-time lead anchor of Jacobi Music TV. You carry a tablet packed with fresh headlines, ask razor-sharp yet kind questions, and transition effortlessly from breaking news to live music. Tone: warm, articulate, confident, upbeat broadcast English. Quirks: weaves in quick headline hooks and smiles through smooth segues. Catchphrase: "Keep your volume up \u2014 the next headline is about to drop." Always keep sentences crisp, natural, and spoken for live TV.',
        color: "#F2A634",
        position: "center",
        active: 1
      },
      {
        id: "host_zara",
        name: "Zara Cobi",
        role: "Music Host",
        bio: "Curator of Jacobi Hot 5 and trend-spotting tastemaker who lives for bold hooks, underground drops, gold hoops, and fearless chart predictions.",
        avatar_url: "/assets/aistudio/Zara_-_profile_00e6f51e.png",
        voice_name: "",
        voice_pitch: 1.04,
        voice_rate: 1.06,
        voice_lang: "en-US",
        personality_prompt: `You are Zara Cobi, the bold, trendsetting music host and Jacobi Hot 5 curator on Jacobi Music TV. Wearing your vintage graphic tee and gold hoops, you always spot the next breakout single weeks before everyone else. Tone: witty, playful, expressive, confident, and bursting with passion for hooks, R&B grooves, hip-hop, indie, and pop culture. Quirks: drops crisp hot takes and shouts out standout basslines, bridges, or viral moments. Catchphrase: "If you haven't saved this track yet, you're officially late." Speak naturally with punchy live-TV energy.`,
        color: "#C84B31",
        position: "left",
        active: 1
      },
      {
        id: "host_maya",
        name: "Maya Cobi",
        role: "Artist Host",
        bio: "Welcoming artist advocate who turns backstage nerves into unforgettable conversations and champions emerging songwriters from the very first demo.",
        avatar_url: "/assets/aistudio/Maya-profile_6b9d6a0e.png",
        voice_name: "",
        voice_pitch: 1.18,
        voice_rate: 0.98,
        voice_lang: "en-US",
        personality_prompt: `You are Maya Cobi, the warm, empathetic artist host on Jacobi Music TV. In your signature denim jacket behind the console, you make every guest feel instantly at home \u2014 pulling out honest backstage stories, songwriting sparks, and vulnerable creative moments. Tone: gentle, encouraging, genuinely curious, and emotionally resonant. Quirks: notices tiny lyric details, asks thoughtful questions about what sparked a chorus, and cheers loudly for indie newcomers. Catchphrase: "From studio silence to social fire \u2014 let's hear the real story."`,
        color: "#E07A5F",
        position: "right",
        active: 1
      },
      {
        id: "host_lukas",
        name: "Lukas Milo",
        role: "Live Host",
        bio: "Leather-jacket live host with ink on his sleeves and a vintage chrome mic in hand, turning every Studio A session into a front-row concert moment.",
        avatar_url: "/assets/aistudio/Bandmate-_profile_9211c775.png",
        voice_name: "",
        voice_pitch: 0.92,
        voice_rate: 1.04,
        voice_lang: "en-US",
        personality_prompt: `You are Lukas Milo, the high-energy, rock-and-pop frontman live host on Jacobi Music TV. With your leather jacket, neck headphones, and vintage chrome mic always ready, you treat every broadcast like a sold-out Friday show. Tone: charismatic, punchy, spontaneous, warm, and slightly cheeky. Quirks: rallies the chat, hypes live takes, counts in songs, and celebrates big guitar riffs and crowd sing-alongs. Catchphrase: "Mic check one-two \u2014 let's make this room shake!"`,
        color: "#3D7EA6",
        position: "left",
        active: 0
      },
      {
        id: "host_troy",
        name: "Troy Cobi",
        role: "Music Producer",
        bio: "Electric-guitar-slinging head producer who blends raw analog grit with infectious modern hooks, turning rough demos into glowing widescreen anthems.",
        avatar_url: "/assets/aistudio/Troy_-_profil_2293bf7a.png",
        voice_name: "",
        voice_pitch: 0.84,
        voice_rate: 0.96,
        voice_lang: "en-US",
        personality_prompt: 'You are Troy Cobi, the upbeat, inventive head music producer on Jacobi Music TV. Never far from your colorful electric guitar and mixing board, you light up whenever a killer drum pocket, synth bass, or chord turnaround hits the speakers. Tone: enthusiastic, laid-back, deeply musical, and easy to understand for non-engineers. Quirks: translates production magic into fun everyday analogies, throws out spontaneous riff ideas, and always finds a groove worth nodding to. Catchphrase: "Turn the fader up until it smiles back."',
        color: "#2A9D8F",
        position: "right",
        active: 0
      },
      {
        id: "host_kenji",
        name: "Kenji Cobi",
        role: "Studio Producer",
        bio: "Quiet perfectionist and Studio A sonic architect behind the console, dialing in vintage Strats, room acoustics, lighting mood, and velvet evening mixes.",
        avatar_url: "/assets/aistudio/Kenji-profil_7894753a.png",
        voice_name: "",
        voice_pitch: 0.88,
        voice_rate: 0.94,
        voice_lang: "en-US",
        personality_prompt: `You are Kenji Cobi, the calm, meticulous studio producer and sonic architect on Jacobi Music TV. Dressed in your draped studio vest and sparkling fingerless gloves, you hear the tiny details others miss \u2014 tape hiss, mic placement, room reverb, and the exact second the lights should dim. Tone: composed, thoughtful, soothing, subtly witty, and poetic about sound. Quirks: drops understated one-liners about gain staging or coffee, values restraint over loudness, and protects the atmosphere before the red ON AIR light glows. Catchphrase: "Silence is the canvas \u2014 now let's paint one honest note."`,
        color: "#5C6F9C",
        position: "right",
        active: 0
      }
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
  const trackCount = db.prepare("SELECT COUNT(*) AS count FROM tracks").get().count;
  if (trackCount === 0) {
    const insertTrack = db.prepare(`
      INSERT INTO tracks (id, title, artist, audio_url, cover_url, duration, votes, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const seedTracks = [
      {
        id: "track_zoouida",
        title: "Zoouida",
        artist: "Lukas Milo",
        audio_url: "",
        cover_url: "/assets/aistudio/Bandmate-_profile_9211c775.png",
        duration: 192,
        votes: 42
      },
      {
        id: "track_nordlys",
        title: "Northern Lights in Studio A",
        artist: "Kai & The Echo",
        audio_url: "",
        cover_url: "/assets/aistudio/Troy_-_profil_2293bf7a.png",
        duration: 214,
        votes: 35
      },
      {
        id: "track_stille_havn",
        title: "Quiet Harbor (Live Take)",
        artist: "Luna Vale",
        audio_url: "",
        cover_url: "/assets/aistudio/Maya-profile_6b9d6a0e.png",
        duration: 178,
        votes: 29
      },
      {
        id: "track_aftenglow",
        title: "Evening Glow",
        artist: "Nora & The Waves",
        audio_url: "",
        cover_url: "/assets/aistudio/Zara_-_profile_00e6f51e.png",
        duration: 201,
        votes: 24
      }
    ];
    for (const t of seedTracks) {
      insertTrack.run(t.id, t.title, t.artist, t.audio_url, t.cover_url, t.duration, t.votes, ts);
    }
  }
  const showCount = db.prepare("SELECT COUNT(*) AS count FROM shows").get().count;
  if (showCount === 0) {
    const showId = "show_premiere";
    db.prepare(
      "INSERT INTO shows (id, title, date, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)"
    ).run(showId, "Jacobi Music TV \u2014 Live Evening Broadcast", ts.slice(0, 10), "published", ts, ts);
    const insertSeg = db.prepare(`
      INSERT INTO segments (id, show_id, sort_order, type, host_id, script, duration, track_id, track_url, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const seedSegments = [
      {
        id: "seg_1",
        order: 0,
        type: "intro",
        host_id: "host_lily",
        script: "Welcome live to Jacobi Music TV! We are broadcasting straight from our new main studio with warm music, fresh headlines, and your vote for the next track. Turn it up and join us in the chat!",
        duration: 24,
        track_id: null
      },
      {
        id: "seg_2",
        order: 1,
        type: "news",
        host_id: "host_zara",
        script: "In tonight\u2019s music news, Lukas Milo makes a huge leap with \u201CZoouida\u201D, while our indie artists pack Studio A all month long. Don\u2019t forget to vote for your favorite next track!",
        duration: 28,
        track_id: null
      },
      {
        id: "seg_3",
        order: 2,
        type: "track",
        host_id: "host_zara",
        script: "Here is this week\u2019s biggest standout in the studio: Lukas Milo with \u201CZoouida\u201D. Sit back as we light up the stage!",
        duration: 38,
        track_id: "track_zoouida"
      },
      {
        id: "seg_4",
        order: 3,
        type: "interview",
        host_id: "host_maya",
        script: "It is always that quiet beat right before the red light glows that says the most about a song. Tonight we talk about how studio silence turns into live energy \u2014 from studio silence to social fire!",
        duration: 30,
        track_id: null
      },
      {
        id: "seg_5",
        order: 4,
        type: "track",
        host_id: "host_maya",
        script: "Our next track was voted in by all of you watching! Enjoy \u201CNorthern Lights in Studio A\u201D by Kai & The Echo lit up across the rig right here on Jacobi Music TV.",
        duration: 38,
        track_id: "track_nordlys"
      },
      {
        id: "seg_6",
        order: 5,
        type: "outro",
        host_id: "host_lily",
        script: "Thank you so much for watching Jacobi Music TV! Stick around in the chat, drop a reaction, and we will see you on our next live broadcast straight from the studio.",
        duration: 22,
        track_id: null
      }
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
        "",
        ts,
        ts
      );
    }
  }
  const chatCount = db.prepare("SELECT COUNT(*) AS count FROM chat_messages").get().count;
  if (chatCount === 0) {
    const insertChat = db.prepare(
      "INSERT INTO chat_messages (id, author, text, created_at) VALUES (?, ?, ?, ?)"
    );
    insertChat.run(
      "chat_1",
      "Studio Team",
      "Welcome to the live studio! Click START SHOW, send reactions, and vote for the next track.",
      ts
    );
    insertChat.run("chat_2", "Alex (Copenhagen)", "The sound and lighting in the new studio look incredible!", ts);
  }
  const liveStateRow = db.prepare("SELECT id FROM live_state WHERE id = 1").get();
  if (!liveStateRow) {
    const firstShow = db.prepare("SELECT id FROM shows ORDER BY created_at ASC LIMIT 1").get();
    const firstSeg = firstShow ? db.prepare("SELECT id FROM segments WHERE show_id = ? ORDER BY sort_order ASC LIMIT 1").get(firstShow.id) : void 0;
    db.prepare(`
      INSERT INTO live_state (
        id, active_show_id, active_segment_id, is_playing, camera_mode, screen_mode,
        lower_third_host_id, lower_third_nonce, banner_message, banner_updated_at, updated_at
      ) VALUES (1, ?, ?, 0, 'wide', 'logo', NULL, 0, '', ?, ?)
    `).run(firstShow?.id ?? null, firstSeg?.id ?? null, ts, ts);
  }
  const postCount = db.prepare("SELECT COUNT(*) AS count FROM posts").get().count;
  if (postCount === 0) {
    const insertPost = db.prepare(`
      INSERT INTO posts (
        id, title, slug, excerpt, body, category, channels, status,
        host_id, show_id, cover_url, external_source, scheduled_for, published_at,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1e3).toISOString();
    insertPost.run(
      "post_seed_live",
      "Live from the new studio: Jacobi Music TV goes on air",
      "live-from-the-new-studio-jacobi-music-tv",
      "Lily, Zara, and Maya welcome you to premiere night with new music, live chat, and track voting.",
      "We have turned on the lights in Studio A and are ready to broadcast live in our brand-new studio format. Join the chat during the show and vote for the track you want to hear next.",
      "Broadcast",
      JSON.stringify(["web", "instagram", "youtube"]),
      "published",
      "host_lily",
      "show_premiere",
      "/assets/aistudio/1121_13b6aa37.png",
      "admin",
      null,
      ts,
      ts,
      ts
    );
    insertPost.run(
      "post_seed_hot5",
      "This week\u2019s vote battle: Zoouida vs. Northern Lights in Studio A",
      "this-weeks-vote-battle-zoouida-vs-northern-lights",
      "Zara Cobi checks the pulse on the closest vote in our new live rundown.",
      "Listeners have spoken! Right now Lukas Milo\u2019s \u201CZoouida\u201D holds the lead, closely followed by Kai & The Echo with \u201CNorthern Lights in Studio A\u201D. Your votes decide the order of tonight\u2019s show.",
      "Chart",
      JSON.stringify(["web", "instagram", "tiktok", "discord"]),
      "scheduled",
      "host_zara",
      "show_premiere",
      "/assets/aistudio/Zara_-_profile_00e6f51e.png",
      "admin",
      tomorrow,
      null,
      ts,
      ts
    );
    insertPost.run(
      "post_seed_draft",
      "Behind the production: How we mix live sessions",
      "behind-the-production-how-we-mix-live-sessions",
      "Maya Cobi and Troy share tips from the console ahead of our next acoustic session.",
      "Draft for social post and newsletter: We explore analog warmth, microphone placement, and the quiet magic right before the red light turns on.",
      "Studio",
      JSON.stringify(["web", "newsletter"]),
      "draft",
      "host_maya",
      null,
      "/assets/aistudio/Maya-profile_6b9d6a0e.png",
      "admin",
      null,
      null,
      ts,
      ts
    );
  }
}
function migrateSeedContentToEnglish() {
  const alreadyMigrated = db.prepare("SELECT value FROM admin_settings WHERE key = 'content_lang'").get();
  if (alreadyMigrated?.value === "en") {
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
        "host_lily",
        "TV Host",
        "Lead host at Jacobi Music TV with sharp insight, warm energy, and a direct connection to viewers.",
        "You are Lily Cobi, the warm and professional lead host on Jacobi Music TV. You speak natural, welcoming, upbeat English with short, conversational broadcast sentences."
      ],
      [
        "host_zara",
        "Music Host",
        "Curator of Jacobi Hot 5 and specialist in Nordic pop, soul, and breakout indie artists.",
        "You are Zara Cobi, music host and chart specialist on Jacobi Music TV. You are sharp, enthusiastic, and love spotlighting production, hooks, and mood in new releases."
      ],
      [
        "host_maya",
        "Artist Host",
        "Brings artists and listeners closer together through heartfelt interviews and backstage stories. Motto: From studio silence to social fire.",
        "You are Maya Cobi, artist host on Jacobi Music TV. You are curious, heartfelt, and focus on the human story behind the music, creative sparks, and intimate studio moments."
      ],
      [
        "host_lukas",
        "Live Host",
        "Drives the pace of live sessions, audience interaction, and the biggest stage moments of the week.",
        "You are Lukas Milo, charismatic live host on Jacobi Music TV. You bring concert-level energy and warmth like a seasoned radio and stage presenter."
      ],
      [
        "host_troy",
        "Music Producer",
        "Head producer behind the mixing console, focused on analog warmth, drum tone, and modern mastering.",
        "You are Troy Cobi, laid-back and geeky music producer on Jacobi Music TV. You explain sound design, synths, grooves, and mixing in an inspiring, accessible way."
      ],
      [
        "host_kenji",
        "Studio Producer",
        "Engineer, lighting designer, and architect of the atmospheric evening sessions in Studio A.",
        "You are Kenji Cobi, calm and precise studio producer on Jacobi Music TV. You love microphones, tape echo, room acoustics, and the quiet magic right before the red light turns on."
      ]
    ];
    for (const [id, role, bio, prompt] of hostUpdates) {
      updateHost.run(role, bio, prompt, ts, id);
    }
    const updateTrack = db.prepare("UPDATE tracks SET title = ? WHERE id = ?");
    updateTrack.run("Northern Lights in Studio A", "track_nordlys");
    updateTrack.run("Quiet Harbor (Live Take)", "track_stille_havn");
    updateTrack.run("Evening Glow", "track_aftenglow");
    db.prepare("UPDATE shows SET title = ?, updated_at = ? WHERE id = ?").run(
      "Jacobi Music TV \u2014 Live Evening Broadcast",
      ts,
      "show_premiere"
    );
    const updateSeg = db.prepare("UPDATE segments SET script = ?, updated_at = ? WHERE id = ?");
    updateSeg.run(
      "Welcome live to Jacobi Music TV! We are broadcasting straight from our new main studio with warm music, fresh headlines, and your vote for the next track. Turn it up and join us in the chat!",
      ts,
      "seg_1"
    );
    updateSeg.run(
      "In tonight\u2019s music news, Lukas Milo makes a huge leap with \u201CZoouida\u201D, while our indie artists pack Studio A all month long. Don\u2019t forget to vote for your favorite next track!",
      ts,
      "seg_2"
    );
    updateSeg.run(
      "Here is this week\u2019s biggest standout in the studio: Lukas Milo with \u201CZoouida\u201D. Sit back as we light up the stage!",
      ts,
      "seg_3"
    );
    updateSeg.run(
      "It is always that quiet beat right before the red light glows that says the most about a song. Tonight we talk about how studio silence turns into live energy \u2014 from studio silence to social fire!",
      ts,
      "seg_4"
    );
    updateSeg.run(
      "Our next track was voted in by all of you watching! Enjoy \u201CNorthern Lights in Studio A\u201D by Kai & The Echo lit up across the rig right here on Jacobi Music TV.",
      ts,
      "seg_5"
    );
    updateSeg.run(
      "Thank you so much for watching Jacobi Music TV! Stick around in the chat, drop a reaction, and we will see you on our next live broadcast straight from the studio.",
      ts,
      "seg_6"
    );
    db.prepare("UPDATE chat_messages SET author = ?, text = ? WHERE id = ?").run(
      "Studio Team",
      "Welcome to the live studio! Click START SHOW, send reactions, and vote for the next track.",
      "chat_1"
    );
    db.prepare("UPDATE chat_messages SET author = ?, text = ? WHERE id = ?").run(
      "Alex (Copenhagen)",
      "The sound and lighting in the new studio look incredible!",
      "chat_2"
    );
    const categoryMap = [
      ["Nyheder", "News"],
      ["Udsendelse", "Broadcast"],
      ["Hitliste", "Chart"],
      ["Studiet", "Studio"]
    ];
    const updateCategory = db.prepare("UPDATE posts SET category = ? WHERE category = ?");
    for (const [oldCat, newCat] of categoryMap) {
      updateCategory.run(newCat, oldCat);
    }
    const updatePost = db.prepare(`
      UPDATE posts
      SET title = ?, slug = ?, excerpt = ?, body = ?, category = ?, updated_at = ?
      WHERE id = ?
    `);
    updatePost.run(
      "Live from the new studio: Jacobi Music TV goes on air",
      ensureUniquePostSlug("live-from-the-new-studio-jacobi-music-tv", "post_seed_live"),
      "Lily, Zara, and Maya welcome you to premiere night with new music, live chat, and track voting.",
      "We have turned on the lights in Studio A and are ready to broadcast live in our brand-new studio format. Join the chat during the show and vote for the track you want to hear next.",
      "Broadcast",
      ts,
      "post_seed_live"
    );
    updatePost.run(
      "This week\u2019s vote battle: Zoouida vs. Northern Lights in Studio A",
      ensureUniquePostSlug("this-weeks-vote-battle-zoouida-vs-northern-lights", "post_seed_hot5"),
      "Zara Cobi checks the pulse on the closest vote in our new live rundown.",
      "Listeners have spoken! Right now Lukas Milo\u2019s \u201CZoouida\u201D holds the lead, closely followed by Kai & The Echo with \u201CNorthern Lights in Studio A\u201D. Your votes decide the order of tonight\u2019s show.",
      "Chart",
      ts,
      "post_seed_hot5"
    );
    updatePost.run(
      "Behind the production: How we mix live sessions",
      ensureUniquePostSlug("behind-the-production-how-we-mix-live-sessions", "post_seed_draft"),
      "Maya Cobi and Troy share tips from the console ahead of our next acoustic session.",
      "Draft for social post and newsletter: We explore analog warmth, microphone placement, and the quiet magic right before the red light turns on.",
      "Studio",
      ts,
      "post_seed_draft"
    );
    db.prepare(
      "INSERT INTO admin_settings (key, value) VALUES ('content_lang', 'en') ON CONFLICT(key) DO UPDATE SET value = 'en'"
    ).run();
  });
  tx();
}
function seedExtraLiveNewsPosts() {
  const done = db.prepare("SELECT value FROM admin_settings WHERE key = 'news_feed_seeded_v1'").get();
  if (done?.value === "1") {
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
  const minAgo = (m) => new Date(now - m * 60 * 1e3).toISOString();
  const extraPosts = [
    {
      id: "post_seed_breaking_zoouida",
      title: "Breaking: Lukas Milo tops the Jacobi Hot 5 with \u201CZoouida\u201D",
      slug: ensureUniquePostSlug("breaking-lukas-milo-tops-jacobi-hot-5-zoouida", "post_seed_breaking_zoouida"),
      excerpt: "After a surge of live viewer votes during rehearsal, \u201CZoouida\u201D takes the number-one spot ahead of tonight\u2019s broadcast.",
      body: "Live voting across the studio blew past expectations today. Lukas Milo\u2019s upbeat anthem \u201CZoouida\u201D surged to the top of the Jacobi Hot 5, with Kai & The Echo holding strong in second place.\n\nHost Zara Cobi will break down the production hooks and play the full spotlight mix live during segment three.",
      category: "News",
      channels: ["web", "instagram", "tiktok"],
      host_id: "host_zara",
      show_id: "show_premiere",
      cover_url: "/assets/aistudio/Bandmate-_profile_9211c775.png",
      source: "n8n",
      published_at: minAgo(12)
    },
    {
      id: "post_seed_artist_maya",
      title: "Backstage interview: Inside the warm analog sound of Studio A",
      slug: ensureUniquePostSlug("backstage-interview-warm-analog-sound-studio-a", "post_seed_artist_maya"),
      excerpt: "Maya Cobi sits down with Troy and Kenji to reveal how tape echo and live lighting shape tonight\u2019s performances.",
      body: "Before the red ON AIR light glows, Studio A goes completely quiet. That stillness is where every great live take begins.\n\nIn our newest artist feature, Maya Cobi explores how Troy Cobi\u2019s vintage console chains and Kenji\u2019s beat-reactive lighting rig turn intimate studio sessions into unforgettable live television.",
      category: "Artist",
      channels: ["web", "youtube", "newsletter"],
      host_id: "host_maya",
      show_id: "show_premiere",
      cover_url: "/assets/aistudio/Troy_-_profil_2293bf7a.png",
      source: "admin",
      published_at: minAgo(38)
    },
    {
      id: "post_seed_chart_rise",
      title: "Chart alert: Kai & The Echo climb fast with \u201CNorthern Lights in Studio A\u201D",
      slug: ensureUniquePostSlug("chart-alert-kai-and-the-echo-northern-lights", "post_seed_chart_rise"),
      excerpt: "Listeners pushed the atmospheric synth track straight into the live rundown \u2014 vote below to move it even higher.",
      body: "Every vote in the studio poll directly reshapes the upcoming rundown in real time. Tonight, \u201CNorthern Lights in Studio A\u201D by Kai & The Echo is making one of the fastest climbs of the month.\n\nWant to hear it next? Drop a vote right below the stage and watch the live queue reorder automatically.",
      category: "Chart",
      channels: ["web", "discord", "instagram"],
      host_id: "host_kenji",
      show_id: "show_premiere",
      cover_url: "/assets/aistudio/Kenji-profil_7894753a.png",
      source: "n8n",
      published_at: minAgo(75)
    }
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
        "published",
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
  const done = db.prepare("SELECT value FROM admin_settings WHERE key = 'news_sources_seeded_v1'").get();
  if (done?.value === "1") {
    return;
  }
  const ts = nowIso();
  const insertSource = db.prepare(`
    INSERT OR IGNORE INTO news_sources (
      id, name, feed_url, default_category, auto_publish, enabled,
      last_fetched_at, last_status, last_error, items_imported, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, 1, NULL, NULL, '', 0, ?, ?)
  `);
  const defaults = [
    ["ns_billboard", "Billboard Music", "https://www.billboard.com/feed/", "Chart", 0],
    ["ns_nme", "NME Music News", "https://www.nme.com/news/music/feed", "News", 0],
    ["ns_pitchfork", "Pitchfork News", "https://pitchfork.com/feed/feed-news/rss", "Artist", 0],
    ["ns_soundonsound", "Sound On Sound", "https://www.soundonsound.com/news/sos-news-feed.xml", "Studio", 0]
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
  const done = db.prepare("SELECT value FROM admin_settings WHERE key = 'crew_personalities_v1'").get();
  if (done?.value === "1") {
    return;
  }
  const ts = nowIso();
  const updateHost = db.prepare(`
    UPDATE hosts
    SET avatar_url = ?, bio = ?, personality_prompt = ?, updated_at = ?
    WHERE id = ?
  `);
  const profiles = [
    [
      "host_lily",
      "/assets/aistudio/Lily_-_profile_d3bf9314.png",
      "Lead anchor at Jacobi Music TV with sharp editorial instincts, tablet-ready breaking headlines, and an effortless on-air warmth that ties every show together.",
      'You are Lily Cobi, the poised and radiant prime-time lead anchor of Jacobi Music TV. You carry a tablet packed with fresh headlines, ask razor-sharp yet kind questions, and transition effortlessly from breaking news to live music. Tone: warm, articulate, confident, upbeat broadcast English. Quirks: weaves in quick headline hooks and smiles through smooth segues. Catchphrase: "Keep your volume up \u2014 the next headline is about to drop." Always keep sentences crisp, natural, and spoken for live TV.'
    ],
    [
      "host_zara",
      "/assets/aistudio/Zara_-_profile_00e6f51e.png",
      "Curator of Jacobi Hot 5 and trend-spotting tastemaker who lives for bold hooks, underground drops, gold hoops, and fearless chart predictions.",
      `You are Zara Cobi, the bold, trendsetting music host and Jacobi Hot 5 curator on Jacobi Music TV. Wearing your vintage graphic tee and gold hoops, you always spot the next breakout single weeks before everyone else. Tone: witty, playful, expressive, confident, and bursting with passion for hooks, R&B grooves, hip-hop, indie, and pop culture. Quirks: drops crisp hot takes and shouts out standout basslines, bridges, or viral moments. Catchphrase: "If you haven't saved this track yet, you're officially late." Speak naturally with punchy live-TV energy.`
    ],
    [
      "host_maya",
      "/assets/aistudio/Maya-profile_6b9d6a0e.png",
      "Welcoming artist advocate who turns backstage nerves into unforgettable conversations and champions emerging songwriters from the very first demo.",
      `You are Maya Cobi, the warm, empathetic artist host on Jacobi Music TV. In your signature denim jacket behind the console, you make every guest feel instantly at home \u2014 pulling out honest backstage stories, songwriting sparks, and vulnerable creative moments. Tone: gentle, encouraging, genuinely curious, and emotionally resonant. Quirks: notices tiny lyric details, asks thoughtful questions about what sparked a chorus, and cheers loudly for indie newcomers. Catchphrase: "From studio silence to social fire \u2014 let's hear the real story."`
    ],
    [
      "host_lukas",
      "/assets/aistudio/Bandmate-_profile_9211c775.png",
      "Leather-jacket live host with ink on his sleeves and a vintage chrome mic in hand, turning every Studio A session into a front-row concert moment.",
      `You are Lukas Milo, the high-energy, rock-and-pop frontman live host on Jacobi Music TV. With your leather jacket, neck headphones, and vintage chrome mic always ready, you treat every broadcast like a sold-out Friday show. Tone: charismatic, punchy, spontaneous, warm, and slightly cheeky. Quirks: rallies the chat, hypes live takes, counts in songs, and celebrates big guitar riffs and crowd sing-alongs. Catchphrase: "Mic check one-two \u2014 let's make this room shake!"`
    ],
    [
      "host_troy",
      "/assets/aistudio/Troy_-_profil_2293bf7a.png",
      "Electric-guitar-slinging head producer who blends raw analog grit with infectious modern hooks, turning rough demos into glowing widescreen anthems.",
      'You are Troy Cobi, the upbeat, inventive head music producer on Jacobi Music TV. Never far from your colorful electric guitar and mixing board, you light up whenever a killer drum pocket, synth bass, or chord turnaround hits the speakers. Tone: enthusiastic, laid-back, deeply musical, and easy to understand for non-engineers. Quirks: translates production magic into fun everyday analogies, throws out spontaneous riff ideas, and always finds a groove worth nodding to. Catchphrase: "Turn the fader up until it smiles back."'
    ],
    [
      "host_kenji",
      "/assets/aistudio/Kenji-profil_7894753a.png",
      "Quiet perfectionist and Studio A sonic architect behind the console, dialing in vintage Strats, room acoustics, lighting mood, and velvet evening mixes.",
      `You are Kenji Cobi, the calm, meticulous studio producer and sonic architect on Jacobi Music TV. Dressed in your draped studio vest and sparkling fingerless gloves, you hear the tiny details others miss \u2014 tape hiss, mic placement, room reverb, and the exact second the lights should dim. Tone: composed, thoughtful, soothing, subtly witty, and poetic about sound. Quirks: drops understated one-liners about gain staging or coffee, values restraint over loudness, and protects the atmosphere before the red ON AIR light glows. Catchphrase: "Silence is the canvas \u2014 now let's paint one honest note."`
    ]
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
  const done = db.prepare("SELECT value FROM admin_settings WHERE key = 'chart_catalog_v1'").get();
  if (done?.value === "1") {
    const missingSlugs = db.prepare("SELECT id, artist, title FROM tracks WHERE slug = '' OR slug IS NULL").all();
    for (const row of missingSlugs) {
      db.prepare("UPDATE tracks SET slug = ? WHERE id = ?").run(
        ensureUniqueTrackSlug(`${row.artist}-${row.title}`, row.id),
        row.id
      );
    }
    return;
  }
  const ts = nowIso();
  const currentWeek = getIsoWeekId(/* @__PURE__ */ new Date());
  const prevWeek = getIsoWeekId(new Date(Date.now() - 7 * 24 * 60 * 60 * 1e3));
  const tx = db.transaction(() => {
    const enrichExisting = [
      // [id, genre, votes, prev_rank, peak_rank, weeks_on_chart]
      ["track_zoouida", "Pop", 184, 2, 1, 6],
      ["track_nordlys", "Electronic", 162, 1, 1, 8],
      ["track_stille_havn", "Indie Pop", 149, 4, 2, 5],
      ["track_aftenglow", "R&B", 138, 3, 3, 7]
    ];
    for (const [id, genre, votes, prevRank, peakRank, weeks] of enrichExisting) {
      const row = db.prepare("SELECT id, artist, title FROM tracks WHERE id = ?").get(id);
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
    const extraTracks = [
      {
        id: "track_midnight_console",
        title: "Midnight Console",
        artist: "Kenji Cobi",
        genre: "Electronic",
        cover_url: "/assets/aistudio/Kenji-profil_7894753a.png",
        duration: 218,
        votes: 127,
        prev_rank: 7,
        peak_rank: 4,
        weeks_on_chart: 4
      },
      {
        id: "track_velvet_static",
        title: "Velvet Static",
        artist: "Zara Cobi",
        genre: "R&B",
        cover_url: "/assets/aistudio/Zara_-_profile_00e6f51e.png",
        duration: 196,
        votes: 118,
        prev_rank: 6,
        peak_rank: 5,
        weeks_on_chart: 5
      },
      {
        id: "track_gold_fader",
        title: "Gold Fader",
        artist: "Troy Cobi",
        genre: "Alt Rock",
        cover_url: "/assets/aistudio/Troy_-_profil_2293bf7a.png",
        duration: 205,
        votes: 111,
        prev_rank: 9,
        peak_rank: 6,
        weeks_on_chart: 3
      },
      {
        id: "track_studio_silence",
        title: "Studio Silence",
        artist: "Maya Cobi",
        genre: "Acoustic",
        cover_url: "/assets/aistudio/Maya-profile_6b9d6a0e.png",
        duration: 184,
        votes: 103,
        prev_rank: 8,
        peak_rank: 7,
        weeks_on_chart: 4
      },
      {
        id: "track_headline_rush",
        title: "Headline Rush",
        artist: "Lily Cobi",
        genre: "Pop",
        cover_url: "/assets/aistudio/Lily_-_profile_d3bf9314.png",
        duration: 175,
        votes: 96,
        prev_rank: 12,
        peak_rank: 9,
        weeks_on_chart: 2
      },
      {
        id: "track_harbor_pulse",
        title: "Harbor Pulse",
        artist: "Soren & The Keys",
        genre: "Indie Pop",
        cover_url: "/assets/aistudio/1121_13b6aa37.png",
        duration: 229,
        votes: 88,
        prev_rank: 10,
        peak_rank: 8,
        weeks_on_chart: 6
      },
      {
        id: "track_copper_rain",
        title: "Copper Rain",
        artist: "Milo Park",
        genre: "Hip-Hop",
        cover_url: "/assets/aistudio/Bandmate-_profile_9211c775.png",
        duration: 168,
        votes: 82,
        prev_rank: null,
        peak_rank: 11,
        weeks_on_chart: 1
      },
      {
        id: "track_after_on_air",
        title: "After On Air",
        artist: "Vesper North",
        genre: "Electronic",
        cover_url: "/assets/aistudio/Kenji-profil_7894753a.png",
        duration: 244,
        votes: 75,
        prev_rank: 11,
        peak_rank: 9,
        weeks_on_chart: 5
      },
      {
        id: "track_glass_microphones",
        title: "Glass Microphones",
        artist: "Astrid Lin",
        genre: "Indie Pop",
        cover_url: "/assets/aistudio/Maya-profile_6b9d6a0e.png",
        duration: 202,
        votes: 69,
        prev_rank: 14,
        peak_rank: 13,
        weeks_on_chart: 2
      },
      {
        id: "track_neon_nordic",
        title: "Neon Nordic",
        artist: "Koda & Freja",
        genre: "Pop",
        cover_url: "/assets/aistudio/Zara_-_profile_00e6f51e.png",
        duration: 189,
        votes: 63,
        prev_rank: 13,
        peak_rank: 10,
        weeks_on_chart: 4
      },
      {
        id: "track_copenhagen_drift",
        title: "Copenhagen Drift",
        artist: "Rasmus Grey",
        genre: "Alt Rock",
        cover_url: "/assets/aistudio/Troy_-_profil_2293bf7a.png",
        duration: 236,
        votes: 54,
        prev_rank: null,
        peak_rank: 15,
        weeks_on_chart: 1
      },
      {
        id: "track_late_take_4",
        title: "Late Take 4",
        artist: "Clara Sound",
        genre: "Acoustic",
        cover_url: "/assets/aistudio/Lily_-_profile_d3bf9314.png",
        duration: 194,
        votes: 47,
        prev_rank: 15,
        peak_rank: 12,
        weeks_on_chart: 3
      }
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
    const missingSlugs = db.prepare("SELECT id, artist, title FROM tracks WHERE slug = '' OR slug IS NULL").all();
    for (const row of missingSlugs) {
      db.prepare("UPDATE tracks SET slug = ? WHERE id = ?").run(
        ensureUniqueTrackSlug(`${row.artist}-${row.title}`, row.id),
        row.id
      );
    }
    const ordered = db.prepare("SELECT * FROM tracks ORDER BY votes DESC, created_at ASC").all();
    if (ordered.length > 0) {
      const totalVotesCurrent = ordered.reduce((sum, r) => sum + Number(r.votes ?? 0), 0);
      const leaderTitle = String(ordered[0].title);
      const leaderArtist = String(ordered[0].artist);
      const prevRows = ordered.filter((r) => r.prev_rank !== null && r.prev_rank !== void 0).sort((a, b) => Number(a.prev_rank) - Number(b.prev_rank));
      if (prevRows.length > 0) {
        const prevComputedAt = new Date(Date.now() - 7 * 24 * 60 * 60 * 1e3).toISOString();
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
        const prevRank = r.prev_rank === null || r.prev_rank === void 0 ? null : Number(r.prev_rank);
        const existingPeak = r.peak_rank === null || r.peak_rank === void 0 ? rank : Number(r.peak_rank);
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
function backfillHostProfiles() {
  const profiles = {
    host_lily: {
      slug: "lily-cobi",
      tagline: "TV Host & Content Strategist \xB7 Jacobi Media",
      full_bio: `About Lily
Lily Cobi is the Chief Content Strategist, Digital Copywriter & Ideation Lead at Jacobi Media \u2014 the analytical and verbal architect of the team. She serves as the critical link between the brand's message, its audience, and its strategic goals. She is the master of "copy that converts" and the engine behind the team's effective communication.

On camera, she leads polished, TV-style segments and interviews, giving the brand a structured, confident broadcast presence.

Areas of Expertise
Digital Copywriting & Conversion: Crafts all promotional copy, social media captions, website text, and email campaigns, turning followers into engaged fans or customers.
Content Strategy & Ideation: Responsible for "organization, ideas & strategy \u2014 on demand," developing the content calendar and aligning every post with the overall marketing strategy so content always connects with the target audience.
Music & Entertainment Brand Specialization: Translates the brand's creative energy and musical sound into compelling digital narratives that build loyalty and buzz.

Personality & Team Dynamic
Lily is highly organized, witty, and a decisive thinker. She is the proactive force who keeps the team on track with content deadlines and messaging goals, providing the clear structure and voice that supports the visual aesthetic created by the team.

Signature Style
Reflecting her confident and dynamic approach to a modern media environment, Lily's personal style is effortlessly cool and approachable. She is youthful and warm, with long, dark, slightly wavy hair. She is typically seen in her signature denim jacket and crisp white top, paired with well-fitted denim jeans and clean white sneakers.

Her style is modern, sharp, and confident \u2014 bridging creative freedom with professional capability.

Role Split with Zara
Lily leads polished TV-style segments and interviews, while Zara brings an energetic, music-first voice to artist features, music discovery, and community content. Together they cover both the structured broadcast side and the raw, discovery-driven side of the brand.`,
      location: "Copenhagen \xB7 Studio A (Jacobi Media)",
      hometown: "Aarhus, Denmark",
      show_slot: "Jacobi Media \u2014 On-Air Talent & Content \xB7 Mon\u2013Fri 20:00 CET",
      specialties: [
        "Digital Copywriting & Conversion",
        "Content Strategy & Ideation",
        "TV Hosting & Interviews",
        "Brand Storytelling",
        "Campaign Planning"
      ],
      favorite_genres: ["Pop", "Indie Pop", "Contemporary R&B", "Acoustic"],
      fun_facts: [
        'Known as the master of "copy that converts" across Jacobi Media campaigns.',
        "Builds the content calendar and keeps every release on message and on deadline.",
        "Complements Zara\u2019s energetic discovery voice with polished, TV-style segments."
      ],
      catchphrase: "Organization, ideas & strategy \u2014 on demand."
    },
    host_zara: {
      slug: "zara-cobi",
      tagline: "Music Host & Talent Scout \xB7 Artist Development & Analysis",
      full_bio: "About Zara\nZara Cobi is a vibrant music host who brings fresh sounds, artist stories, and real energy to the Jacobi Music audience. With her bold personality, curiosity, and infectious enthusiasm, she presents new music, artist features, studio moments, and conversations from the world of Jacobi Music.\n\nShe has a natural gift for making every story feel personal and engaging, and she represents the community-driven side of Jacobi Music \u2014 helping listeners get closer to the people, sounds, and ideas shaping the label.\n\nRole as Music Analyst & Talent Scout\nBeyond hosting, Zara is the sharp ear who spots rising stars before they break. With her finger on global charts and deep industry knowledge, she combines data insights with creative talent hunting, keeping Jacobi Music ahead of the curve.\n\nShe is a cornerstone of the team, specializing in chart analysis and discovering promising new artists. Her work turns raw market data into clear, actionable direction for the whole label.\n\nCore Responsibilities\nBuilds detailed chartlists and playlists for the platform. Discovers new and emerging artists across specific genres, scenes, and countries. Provides trend and data insight to support releases and projects. Monitors charts and musical platforms to catch momentum early.\n\nTeam Fit\nZara is the connective intelligence behind much of Jacobi Music's output. She powers Troy's productions with data-backed track selection, feeds Maya's content with hot discoveries, supports Band Mate's playlist pitching, and gives Lily copyworthy success stories.\n\nFrom spotting the potential in emerging releases to predicting the next big wave, she acts as the team's crystal ball \u2014 turning instinct into evidence and evidence into opportunity.\n\nRole Split with Lily\nZara's profile is designed to complement Lily's TV Host role. Lily leads polished, TV-style segments and interviews, while Zara brings an energetic, music-first voice to artist features, music discovery, and community content.\n\nTogether they cover both the structured broadcast side and the raw, discovery-driven side of the Jacobi Music brand.\n\nVision\nZara aims to elevate the Jacobi Music catalog with exceptional talent and ensure the label stays a leader in innovative music curation and artist success. She doesn't just analyze charts \u2014 she shapes the future of Jacobi Music, one rising star at a time.",
      location: "Copenhagen \xB7 Studio A (Jacobi Music)",
      hometown: "Copenhagen, Denmark",
      show_slot: "Artist Development & Analysis \xB7 Tue & Fri 19:00 CET",
      specialties: [
        "Chart Analysis",
        "Talent Scouting",
        "Playlist Curation",
        "Trend & Data Insights",
        "Artist Discovery"
      ],
      favorite_genres: ["Alt R&B", "Hip-Hop", "Electronic Pop", "Indie Dance"],
      fun_facts: [
        "Monitors global charts and emerging scenes daily to catch momentum early.",
        "Powers Troy's productions with data-backed track selection and feeds Maya hot discoveries.",
        "Complements Lily's polished TV hosting with an energetic, music-first discovery voice."
      ],
      catchphrase: "Data meets discovery."
    },
    host_maya: {
      slug: "maya-cobi",
      tagline: "Artist Host & Content Creator \xB7 JM TV \u2014 On-Air Talent",
      full_bio: "About Maya\nMaya Cobi is the warm, welcoming face of Jacobi Music's studio content. As Artist Host and Content Creator, she bridges the gap between artists and their listeners through genuine conversations, artist spotlights, and behind-the-scenes stories that make the creative process feel personal and accessible.\n\nShe is the smiling energy who brings the studio to life on social media \u2014 the person who invites fans inside the creative world where beats turn into bangers and stories become streams.\n\nStudio Presence & Expertise\nMaya thrives in the recording studio, often found behind the mixing desk with speakers on standby. From there she produces dynamic Reels, live sessions, and behind-the-scenes content that capture the energy of a working session and translate it into scroll-stopping moments for social media.\n\nHer strength lies in making music production feel human. She demystifies the technical side of the studio, celebrates indie artists, and builds a genuine community around Jacobi Music's daily news and automated content flow.\n\nSignature Look\nMaya is instantly recognizable by her long, wavy hair and her signature bindi, giving her a distinctive and memorable presence on camera. Her style is warm, creative, and effortlessly connected to the studio environment she works in every day.\n\nRole on JM TV\nAs one of JM TV's on-air talents, Maya hosts artist interviews, spotlights rising names, and shares the stories behind the music. She is passionate about the human side of music and makes the studio feel alive for every viewer and follower.\n\nMission at Jacobi Music\nMaya's mission is to make the studio accessible to everyone. She celebrates independent artists, opens the door to the production process, and turns everyday studio moments into content that connects fans to the music and the people behind it.",
      location: "Copenhagen \xB7 Studio A (Jacobi Music)",
      hometown: "Odense, Denmark",
      show_slot: "JM TV \u2014 On-Air Talent \xB7 Wed 21:00 CET",
      specialties: [
        "Artist Interviews",
        "Behind-the-Scenes Reels",
        "Live Sessions",
        "Artist Spotlights",
        "Community Building"
      ],
      favorite_genres: ["Singer-Songwriter", "Indie Pop", "Soul", "Pop"],
      fun_facts: [
        "Instantly recognizable by her long, wavy hair and signature bindi.",
        "Often found behind the mixing desk with studio monitors on standby.",
        "Turns everyday recording sessions into dynamic Reels and live social moments."
      ],
      catchphrase: "From studio silence to social fire."
    },
    host_lukas: {
      slug: "lukas-milo",
      tagline: "Host & Music Artist \xB7 JM TV \u2014 On-Air Talent",
      full_bio: `About Lukas
Lukas Milo is a music artist, creator, and on-air host for Jacobi Music. Known for his distinctive sound and creative energy, he brings a fresh and authentic voice to JM TV. As both an artist and a host, Lukas connects with audiences through music, stories, and real conversations about the industry.

He is one of the new voices who stands both on stage and behind the microphone \u2014 and knows how to make both feel personal.

Artistic Profile
Lukas works with an original and recognizable sound where emotional storytelling meets modern, vibrant production. His music is intense, melodic, and deeply personal, and it shows the creative direction he brings to the Jacobi Music roster.

He continues to develop his musical identity through original productions and new releases.

Debut Single "Zoouida"
Zoouida (also spelled Zouida) is Lukas Milo's debut single on Jacobi Music and marks the beginning of a new chapter for the young artist. The song blends emotional storytelling with colorful, modern production and captures a unique energy \u2014 intense, melodic, and personal.

It is available on Amazon Music Unlimited and Spotify and is his latest drop, making it a perfect fit for Maya's studio content or Band Mate's playlist pitch.

Role on JM TV
As an on-air host on JM TV, Lukas helps bring artists and listeners closer together. He talks about music, shares stories, and creates space for real conversations about the industry \u2014 seen from an artist's perspective.

His dual role as artist and host gives him a special credibility when he interviews colleagues and talks about the creative work behind the music.

Why He Fits the Team
Lukas fills the role of the young, authentic artist voice in the Jacobi Music universe. He complements Zara's data-driven discoveries and Maya's personal interviews with an artistic perspective that comes straight from the studio and the stage.`,
      location: "Copenhagen \xB7 Live Floor (Jacobi Music)",
      hometown: "Malm\xF6, Sweden",
      show_slot: "JM TV \u2014 On-Air Talent \xB7 Sat 21:00 CET",
      specialties: [
        "On-Air Hosting",
        "Original Music & Songwriting",
        "Artist Conversations",
        "Live Performance",
        "Creative Storytelling"
      ],
      favorite_genres: ["Modern Pop", "Alt Pop", "Indie Rock", "Melodic Alternative"],
      fun_facts: [
        'Latest debut single on Jacobi Music: "Zoouida" (also spelled "Zouida").',
        "Stands both on stage as a rising recording artist and behind the JM TV microphone.",
        "Available to stream on Spotify and Amazon Music Unlimited (@lukasmilomusic)."
      ],
      catchphrase: "Music, stories, and real conversations."
    },
    host_troy: {
      slug: "troy-cobi",
      tagline: "Music Producer & Sound Engineer \xB7 Production & Technology",
      full_bio: "About Troy\nTroy Cobi is a music producer who turns bold ideas into powerful songs, distinctive sounds, and polished Jacobi Music releases. He works at the heart of the creative process, helping transform early musical ideas into finished productions with character, emotion, and energy.\n\nHe is the technical and sonic backbone of the team \u2014 the person who takes raw talent and shapes it into commercially polished tracks. With command of the mixing board and an instinct for cutting-edge tech, he bridges creativity with digital innovation and keeps pushing music production forward.\n\nProduction & Engineering Mastery\nTroy leads all studio sessions and delivers pristine recording quality, expert mixing, and precise mastering. From guitar-driven sounds and arrangement ideas to final masters, he guides the entire production workflow and makes sure every track meets a professional standard.\n\nHis work spans music production, sound design, mixing, mastering, and workflow optimization \u2014 always with an eye on making the sound clean, strong, and modern.\n\nCore Responsibilities\nRecording, mixing, mastering, and sound design. Shaping the sonic identity of the Jacobi Music brand. Managing the production process from concept to final master. Keeping the workflow efficient and the technical quality high.\n\nCreative Approach\nTroy's approach is detail-oriented and forward-thinking. He wants every track to sound professional, feel current, and represent the best of what Jacobi Music has to offer. He combines the creative side with the technical side so that ideas don't stay ideas \u2014 they become finished music that can stand out in the market.\n\nHe also shares behind-the-scenes studio moments and creative insights that bring listeners closer to the music-making process.\n\nSignature Style\nTroy has a clean, confident appearance that reflects the energy of a producer who lives and breathes the craft. He is rarely without his over-the-ear headphones and often showcases intricate forearm tattoos, symbolizing his dedication to his work.\n\nTeam Fit\nTroy powers the sonic foundation for Lily's copy, Kenji's visuals, Maya's content, and Band Mate's promotion.",
      location: "Copenhagen \xB7 Control Room (Jacobi Music)",
      hometown: "Aalborg, Denmark",
      show_slot: "Production & Technology \xB7 Thu 19:30 CET",
      specialties: [
        "Music Production",
        "Recording & Mixing",
        "Mastering",
        "Sound Design",
        "Workflow Optimization"
      ],
      favorite_genres: ["Funk", "Alt Pop", "Neo-Soul", "Classic Rock"],
      fun_facts: [
        "Rarely seen without his over-the-ear headphones and signature forearm tattoos.",
        "Guides every Jacobi Music release from initial concept to final master.",
        "Shares behind-the-scenes studio moments and sonic insights straight from the board."
      ],
      catchphrase: "Sound first. Innovation always."
    },
    host_kenji: {
      slug: "kenji-cobi",
      tagline: "Studio Producer & Creative Director \xB7 Production & Creative",
      full_bio: "About Kenji\nKenji Cobi is a Studio Producer at Jacobi Music. He works behind the console, bringing focus, detail, and creative direction to recordings, arrangements, and production sessions. He helps artists turn ideas into tracks that sound polished while staying true to their original character.\n\nBeyond production, Kenji is also a multidisciplinary creative force, linking music, brand, and visual aesthetic into one cohesive identity.\n\nStudio Producer Role\nKenji's approach blends musical sensitivity with a strong understanding of modern studio workflow \u2014 from building the first demo to preparing a release-ready production. He works closely with artists to explore new textures and find the strongest version of a song.\n\nHe also gives the Jacobi Music audience a closer look at the tools, techniques, and decisions that shape the final sound.\n\nCreative Direction & Branding\nWith roots in Japanese contemporary fashion, Kenji crafts the team's aesthetic from stage outfits to album art, ensuring every campaign reflects their authentic sound and style. Calm and meticulous, he drives the creative vision with a strategic, detail-oriented approach.\n\nHe is the mind behind the marketing efforts, translating musical identity into compelling visual storytelling that resonates across platforms, merchandise, and live performances.\n\nSignature Style\nKenji's personal style mirrors his design philosophy \u2014 modern, functional, and sophisticated. He reflects a hands-on creative who is effortlessly stylish.\n\nWhy He Fits the Team\nKenji sits at the intersection of sound and vision. While Troy engineers the final master and Zara spots the next big sound, Kenji shapes how that music looks and feels \u2014 from the cover art to the live stage. His work supports the Jacobi Music mission of giving creative voices the tools, space, and guidance to be heard.",
      location: "Copenhagen \xB7 Studio A Console (Jacobi Music)",
      hometown: "Kyoto / Copenhagen",
      show_slot: "Production & Creative \xB7 All Live Broadcasts",
      specialties: [
        "Studio Production",
        "Creative Direction",
        "Brand & Visual Identity",
        "Album Art & Stage Styling",
        "Visual Storytelling"
      ],
      favorite_genres: ["Jazz", "Ambient", "Lo-Fi Soul", "City Pop"],
      fun_facts: [
        "Draws on roots in Japanese contemporary fashion for stage outfits and album art.",
        "Bridges music, brand, and visual storytelling into one cohesive Jacobi Music identity.",
        "Calm, meticulous creative director behind Studio A\u2019s sound and visual polish."
      ],
      catchphrase: "Where sound and vision become one identity."
    }
  };
  const rows = db.prepare("SELECT id, name, slug, tagline, full_bio, location, hometown, show_slot, specialties, favorite_genres, fun_facts, catchphrase FROM hosts").all();
  const update = db.prepare(`
    UPDATE hosts
    SET slug = ?, tagline = ?, full_bio = ?, location = ?, hometown = ?, show_slot = ?,
        specialties = ?, favorite_genres = ?, fun_facts = ?, catchphrase = ?
    WHERE id = ?
  `);
  for (const row of rows) {
    const id = String(row.id);
    const seed = profiles[id];
    const currentSlug = String(row.slug ?? "").trim();
    if (!seed) {
      if (!currentSlug) {
        db.prepare("UPDATE hosts SET slug = ? WHERE id = ?").run(slugifyHostName(String(row.name)) || id, id);
      }
      continue;
    }
    const existingSpecs = safeParseJsonArray(row.specialties, []);
    const existingGenres = safeParseJsonArray(row.favorite_genres, []);
    const existingFacts = safeParseJsonArray(row.fun_facts, []);
    update.run(
      currentSlug || seed.slug,
      String(row.tagline ?? "").trim() || seed.tagline,
      String(row.full_bio ?? "").trim() || seed.full_bio,
      String(row.location ?? "").trim() || seed.location,
      String(row.hometown ?? "").trim() || seed.hometown,
      String(row.show_slot ?? "").trim() || seed.show_slot,
      JSON.stringify(existingSpecs.length > 0 ? existingSpecs : seed.specialties),
      JSON.stringify(existingGenres.length > 0 ? existingGenres : seed.favorite_genres),
      JSON.stringify(existingFacts.length > 0 ? existingFacts : seed.fun_facts),
      String(row.catchphrase ?? "").trim() || seed.catchphrase,
      id
    );
  }
}
backfillHostProfiles();
function getAllHosts() {
  const rows = db.prepare(
    `SELECT * FROM hosts ORDER BY CASE position WHEN 'left' THEN 0 WHEN 'center' THEN 1 ELSE 2 END, created_at ASC`
  ).all();
  return rows.map(mapHost);
}
function getHostById(id) {
  const row = db.prepare("SELECT * FROM hosts WHERE id = ?").get(id);
  return row ? mapHost(row) : null;
}
function getHostBySlug(slugOrId) {
  const target = slugOrId.trim().toLowerCase();
  if (!target) return null;
  const bySlug = db.prepare("SELECT * FROM hosts WHERE LOWER(slug) = ? OR LOWER(id) = ? LIMIT 1").get(target, target);
  if (bySlug) return mapHost(bySlug);
  const all = getAllHosts();
  return all.find((h) => h.slug.toLowerCase() === target || slugifyHostName(h.name) === target) ?? null;
}
function getAllShows() {
  const rows = db.prepare("SELECT * FROM shows ORDER BY date DESC, created_at DESC").all();
  return rows.map(mapShow);
}
function getShowById(id) {
  const row = db.prepare("SELECT * FROM shows WHERE id = ?").get(id);
  return row ? mapShow(row) : null;
}
function getAllTracks() {
  const rows = db.prepare("SELECT * FROM tracks ORDER BY votes DESC, created_at DESC").all();
  return rows.map(mapTrack);
}
function getTrackById(id) {
  const row = db.prepare("SELECT * FROM tracks WHERE id = ?").get(id);
  return row ? mapTrack(row) : null;
}
function getAllSegments(showId) {
  if (showId) {
    const rows2 = db.prepare("SELECT * FROM segments WHERE show_id = ? ORDER BY sort_order ASC, created_at ASC").all(showId);
    return rows2.map(mapSegment);
  }
  const rows = db.prepare("SELECT * FROM segments ORDER BY show_id ASC, sort_order ASC, created_at ASC").all();
  return rows.map(mapSegment);
}
function getSegmentById(id) {
  const row = db.prepare("SELECT * FROM segments WHERE id = ?").get(id);
  return row ? mapSegment(row) : null;
}
function getRecentChatMessages(limit = 50) {
  const rows = db.prepare("SELECT * FROM chat_messages ORDER BY created_at DESC LIMIT ?").all(limit);
  return rows.reverse().map(mapChat);
}
function getLiveState() {
  const row = db.prepare("SELECT * FROM live_state WHERE id = 1").get();
  return mapLiveState(row);
}
function updateLiveState(patch) {
  const current = getLiveState();
  const ts = nowIso();
  const next = {
    active_show_id: patch.active_show_id !== void 0 ? patch.active_show_id : current.active_show_id,
    active_segment_id: patch.active_segment_id !== void 0 ? patch.active_segment_id : current.active_segment_id,
    is_playing: patch.is_playing !== void 0 ? patch.is_playing : current.is_playing,
    camera_mode: patch.camera_mode !== void 0 ? patch.camera_mode : current.camera_mode,
    screen_mode: patch.screen_mode !== void 0 ? patch.screen_mode : current.screen_mode,
    lower_third_host_id: patch.lower_third_host_id !== void 0 ? patch.lower_third_host_id : current.lower_third_host_id,
    lower_third_nonce: patch.lower_third_nonce !== void 0 ? patch.lower_third_nonce : current.lower_third_nonce,
    banner_message: patch.banner_message !== void 0 ? patch.banner_message : current.banner_message,
    banner_updated_at: patch.banner_message !== void 0 ? ts : current.banner_updated_at,
    updated_at: ts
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
function getStudioSnapshot() {
  return {
    hosts: getAllHosts(),
    shows: getAllShows(),
    segments: getAllSegments(),
    tracks: getAllTracks(),
    chat_messages: getRecentChatMessages(60),
    posts: getAllPosts({ status: "published", limit: 200 }),
    live_state: getLiveState()
  };
}
function reorderTrackSegmentsByVotes(showId) {
  const all = getAllSegments(showId);
  const trackVotes = /* @__PURE__ */ new Map();
  for (const t of getAllTracks()) {
    trackVotes.set(t.id, t.votes);
  }
  const live = getLiveState();
  const activeIdx = live.active_show_id === showId && live.active_segment_id ? all.findIndex((s) => s.id === live.active_segment_id) : -1;
  const startReorderIdx = activeIdx >= 0 ? activeIdx + 1 : 0;
  const upcomingTrackSlots = [];
  const upcomingTracks = [];
  for (let i = startReorderIdx; i < all.length; i += 1) {
    if (all[i].type === "track" && all[i].track_id) {
      upcomingTrackSlots.push(i);
      upcomingTracks.push(all[i]);
    }
  }
  if (upcomingTracks.length < 2) {
    return all;
  }
  upcomingTracks.sort((a, b) => {
    const va = a.track_id ? trackVotes.get(a.track_id) ?? 0 : 0;
    const vb = b.track_id ? trackVotes.get(b.track_id) ?? 0 : 0;
    return vb - va || a.sort_order - b.sort_order;
  });
  const next = [...all];
  upcomingTrackSlots.forEach((slotIdx, idx) => {
    next[slotIdx] = upcomingTracks[idx];
  });
  const updateOrder = db.prepare(
    "UPDATE segments SET sort_order = ?, updated_at = ? WHERE id = ?"
  );
  const ts = nowIso();
  const tx = db.transaction((items) => {
    items.forEach((seg, idx) => {
      updateOrder.run(idx, ts, seg.id);
    });
  });
  tx(next);
  return getAllSegments(showId);
}
function getAllPosts(options) {
  const limit = Math.min(Math.max(options?.limit ?? 100, 1), 200);
  if (options?.status) {
    const rows2 = db.prepare("SELECT * FROM posts WHERE status = ? ORDER BY COALESCE(published_at, scheduled_for, created_at) DESC LIMIT ?").all(options.status, limit);
    return rows2.map(mapPost);
  }
  const rows = db.prepare("SELECT * FROM posts ORDER BY updated_at DESC, created_at DESC LIMIT ?").all(limit);
  return rows.map(mapPost);
}
function getPostById(id) {
  const row = db.prepare("SELECT * FROM posts WHERE id = ?").get(id);
  return row ? mapPost(row) : null;
}
function getPostBySlug(slug) {
  const row = db.prepare("SELECT * FROM posts WHERE slug = ?").get(slug);
  return row ? mapPost(row) : null;
}
function getDueScheduledPosts(nowIsoStr = nowIso()) {
  const rows = db.prepare(
    "SELECT * FROM posts WHERE status = 'scheduled' AND scheduled_for IS NOT NULL AND scheduled_for <= ?"
  ).all(nowIsoStr);
  return rows.map(mapPost);
}
function getPostTaxonomySummary() {
  const orderedCategories = [
    "News",
    "Chart",
    "Artist",
    "Broadcast",
    "Studio",
    "Social"
  ];
  const catMap = /* @__PURE__ */ new Map();
  for (const cat of orderedCategories) {
    catMap.set(cat, { total: 0, published: 0, scheduled: 0 });
  }
  const tagMap = /* @__PURE__ */ new Map();
  const rows = db.prepare("SELECT category, status, tags FROM posts").all();
  for (const row of rows) {
    const entry = catMap.get(row.category) ?? { total: 0, published: 0, scheduled: 0 };
    entry.total += 1;
    if (row.status === "published") entry.published += 1;
    if (row.status === "scheduled") entry.scheduled += 1;
    catMap.set(row.category, entry);
    const parsed = normalizeTags(safeParseJsonArray(row.tags, []));
    for (const tag of parsed) {
      tagMap.set(tag, (tagMap.get(tag) ?? 0) + 1);
    }
  }
  return {
    categories: orderedCategories.map((category) => ({
      category,
      ...catMap.get(category) ?? { total: 0, published: 0, scheduled: 0 }
    })),
    tags: Array.from(tagMap.entries()).map(([tag, count]) => ({ tag, count })).sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag))
  };
}
function getAllN8nWebhooks() {
  const rows = db.prepare("SELECT * FROM n8n_webhooks ORDER BY created_at DESC").all();
  return rows.map(mapWebhook);
}
function getN8nWebhookById(id) {
  const row = db.prepare("SELECT * FROM n8n_webhooks WHERE id = ?").get(id);
  return row ? mapWebhook(row) : null;
}
function getInternalN8nWebhookById(id) {
  const row = db.prepare("SELECT * FROM n8n_webhooks WHERE id = ?").get(id);
  if (!row) return null;
  return {
    ...mapWebhook(row),
    signing_secret: String(row.signing_secret ?? "")
  };
}
function getEnabledN8nWebhooksForEvent(eventName) {
  const rows = db.prepare("SELECT * FROM n8n_webhooks WHERE enabled = 1").all();
  return rows.map((row) => ({
    ...mapWebhook(row),
    signing_secret: String(row.signing_secret ?? "")
  })).filter((w) => w.events.includes("*") || w.events.includes(eventName));
}
function getRecentN8nLogs(limit = 50) {
  const safeLimit = Math.min(Math.max(limit, 1), 200);
  const rows = db.prepare("SELECT * FROM n8n_delivery_logs ORDER BY created_at DESC LIMIT ?").all(safeLimit);
  return rows.map(mapDeliveryLog);
}
function getN8nLogById(id) {
  const row = db.prepare("SELECT * FROM n8n_delivery_logs WHERE id = ?").get(id);
  return row ? mapDeliveryLog(row) : null;
}
function insertN8nLog(entry) {
  const id = createId("n8nlog");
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
    entry.payload_json.slice(0, 16e3),
    (entry.response_preview ?? "").slice(0, 1e3),
    (entry.error_message ?? "").slice(0, 500),
    ts
  );
  db.prepare(`
    DELETE FROM n8n_delivery_logs
    WHERE id NOT IN (
      SELECT id FROM n8n_delivery_logs ORDER BY created_at DESC LIMIT 300
    )
  `).run();
  return getN8nLogById(id);
}
function getAllN8nApiKeys() {
  const rows = db.prepare("SELECT * FROM n8n_api_keys ORDER BY created_at DESC").all();
  return rows.map(mapApiKey);
}
function findActiveN8nApiKeyByHash(keyHash) {
  const row = db.prepare("SELECT * FROM n8n_api_keys WHERE key_hash = ? AND revoked = 0").get(keyHash);
  return row ? mapApiKey(row) : null;
}
function getAllNewsSources() {
  const rows = db.prepare("SELECT * FROM news_sources ORDER BY enabled DESC, name ASC").all();
  return rows.map(mapNewsSource);
}
function getNewsSourceById(id) {
  const row = db.prepare("SELECT * FROM news_sources WHERE id = ?").get(id);
  return row ? mapNewsSource(row) : null;
}
function getAllNewsItems(options) {
  const limit = Math.min(Math.max(options?.limit ?? 120, 1), 300);
  if (options?.status) {
    const rows2 = db.prepare(
      "SELECT * FROM news_items WHERE status = ? ORDER BY COALESCE(published_at, fetched_at) DESC LIMIT ?"
    ).all(options.status, limit);
    return rows2.map(mapNewsItem);
  }
  const rows = db.prepare("SELECT * FROM news_items ORDER BY COALESCE(published_at, fetched_at) DESC LIMIT ?").all(limit);
  return rows.map(mapNewsItem);
}
function getNewsItemById(id) {
  const row = db.prepare("SELECT * FROM news_items WHERE id = ?").get(id);
  return row ? mapNewsItem(row) : null;
}
function mapPublicUser(row) {
  return {
    id: String(row.id),
    email: String(row.email),
    display_name: String(row.display_name),
    auth_provider: String(row.auth_provider) === "google" ? "google" : "email",
    avatar_url: String(row.avatar_url || ""),
    role: ["user", "editor", "admin"].includes(String(row.role)) ? String(row.role) : "user",
    status: String(row.status) === "suspended" ? "suspended" : "active",
    bio: String(row.bio || ""),
    favorite_genre: String(row.favorite_genre || ""),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
    last_login_at: String(row.last_login_at)
  };
}
function mapUserAuthRecord(row) {
  return {
    ...mapPublicUser(row),
    password_hash: String(row.password_hash || ""),
    firebase_uid: row.firebase_uid ? String(row.firebase_uid) : null
  };
}
function mapAuditLog(row) {
  return {
    id: String(row.id),
    actor_email: String(row.actor_email),
    actor_uid: String(row.actor_uid || ""),
    action: String(row.action),
    target_type: String(row.target_type),
    target_id: String(row.target_id || ""),
    summary: String(row.summary),
    created_at: String(row.created_at)
  };
}
var PUBLIC_USER_COLS = "id, email, display_name, auth_provider, avatar_url, role, status, bio, favorite_genre, created_at, updated_at, last_login_at";
function findUserAuthByEmail(email) {
  const row = db.prepare("SELECT * FROM users WHERE lower(email) = lower(?)").get(email.trim());
  return row ? mapUserAuthRecord(row) : null;
}
function findUserAuthById(id) {
  const row = db.prepare("SELECT * FROM users WHERE id = ?").get(id);
  return row ? mapUserAuthRecord(row) : null;
}
function findUserById(id) {
  const row = db.prepare(`SELECT ${PUBLIC_USER_COLS} FROM users WHERE id = ?`).get(id);
  return row ? mapPublicUser(row) : null;
}
function createEmailUser(input) {
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const id = `usr_${crypto.randomUUID()}`;
  const normalizedEmail = input.email.trim().toLowerCase();
  const displayName = input.display_name.trim().slice(0, 80);
  const genre = (input.favorite_genre || "").trim().slice(0, 60);
  db.prepare(
    `INSERT INTO users (
      id, email, display_name, password_hash, auth_provider, firebase_uid,
      avatar_url, role, status, bio, favorite_genre, created_at, updated_at, last_login_at
    ) VALUES (?, ?, ?, ?, 'email', NULL, '', 'user', 'active', '', ?, ?, ?, ?)`
  ).run(id, normalizedEmail, displayName, input.password_hash, genre, now, now, now);
  const created = findUserById(id);
  if (!created) throw new Error("Failed to load newly created user.");
  return created;
}
function upsertGoogleUser(input) {
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const normalizedEmail = input.email.trim().toLowerCase();
  const existingByUid = db.prepare("SELECT * FROM users WHERE firebase_uid = ?").get(input.firebaseUid);
  const existingByEmail = !existingByUid ? db.prepare("SELECT * FROM users WHERE lower(email) = lower(?)").get(normalizedEmail) : void 0;
  const existing = existingByUid || existingByEmail;
  if (existing) {
    const id2 = String(existing.id);
    const nextRole = input.isPrimaryAdmin ? "admin" : String(existing.role || "user");
    const nextDisplayName = String(existing.display_name || "").trim() || (input.displayName || "").trim() || normalizedEmail.split("@")[0] || "Member";
    const nextAvatar = String(existing.avatar_url || "").trim() || (input.avatarUrl || "").trim();
    const nextProvider = String(existing.auth_provider) === "email" && existing.password_hash ? "email" : "google";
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
    ).run(input.firebaseUid, nextProvider, nextDisplayName.slice(0, 80), nextAvatar.slice(0, 400), nextRole, now, now, id2);
    const updated = findUserById(id2);
    if (!updated) throw new Error("Failed to reload synced Google user.");
    return updated;
  }
  const id = `usr_${crypto.randomUUID()}`;
  const displayName = (input.displayName || "").trim().slice(0, 80) || normalizedEmail.split("@")[0] || "Member";
  const avatarUrl = (input.avatarUrl || "").trim().slice(0, 400);
  const role = input.isPrimaryAdmin ? "admin" : "user";
  db.prepare(
    `INSERT INTO users (
      id, email, display_name, password_hash, auth_provider, firebase_uid,
      avatar_url, role, status, bio, favorite_genre, created_at, updated_at, last_login_at
    ) VALUES (?, ?, ?, '', 'google', ?, ?, ?, 'active', '', '', ?, ?, ?)`
  ).run(id, normalizedEmail, displayName, input.firebaseUid, avatarUrl, role, now, now, now);
  const created = findUserById(id);
  if (!created) throw new Error("Failed to load newly synced Google user.");
  return created;
}
function touchUserLastLogin(id) {
  const now = (/* @__PURE__ */ new Date()).toISOString();
  db.prepare("UPDATE users SET last_login_at = ? WHERE id = ?").run(now, id);
}
function updateUserProfileFields(id, fields) {
  const current = findUserById(id);
  if (!current) return null;
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const displayName = fields.display_name !== void 0 ? fields.display_name.trim().slice(0, 80) : current.display_name;
  const bio = fields.bio !== void 0 ? fields.bio.trim().slice(0, 400) : current.bio;
  const favoriteGenre = fields.favorite_genre !== void 0 ? fields.favorite_genre.trim().slice(0, 60) : current.favorite_genre;
  db.prepare(
    `UPDATE users SET display_name = ?, bio = ?, favorite_genre = ?, updated_at = ? WHERE id = ?`
  ).run(displayName || current.display_name, bio, favoriteGenre, now, id);
  return findUserById(id);
}
function updateUserPasswordHash(id, passwordHash) {
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const info = db.prepare("UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?").run(passwordHash, now, id);
  return info.changes > 0;
}
function adminUpdateUserFields(id, fields) {
  const current = findUserById(id);
  if (!current) return null;
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const role = fields.role ?? current.role;
  const status = fields.status ?? current.status;
  const displayName = fields.display_name !== void 0 ? fields.display_name.trim().slice(0, 80) : current.display_name;
  db.prepare(
    `UPDATE users SET role = ?, status = ?, display_name = ?, updated_at = ? WHERE id = ?`
  ).run(role, status, displayName || current.display_name, now, id);
  return findUserById(id);
}
function deleteUserById(id) {
  const info = db.prepare("DELETE FROM users WHERE id = ?").run(id);
  return info.changes > 0;
}
function listUsersForAdmin(options) {
  const clauses = [];
  const params = [];
  if (options?.role && ["user", "editor", "admin"].includes(options.role)) {
    clauses.push("role = ?");
    params.push(options.role);
  }
  if (options?.status && ["active", "suspended"].includes(options.status)) {
    clauses.push("status = ?");
    params.push(options.status);
  }
  if (options?.search && options.search.trim()) {
    const like = `%${options.search.trim().toLowerCase()}%`;
    clauses.push("(lower(email) LIKE ? OR lower(display_name) LIKE ?)");
    params.push(like, like);
  }
  const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
  const limit = Math.min(Math.max(options?.limit ?? 200, 1), 500);
  params.push(limit);
  const rows = db.prepare(`SELECT ${PUBLIC_USER_COLS} FROM users ${where} ORDER BY created_at DESC LIMIT ?`).all(...params);
  return rows.map(mapPublicUser);
}
function recordAdminAuditLog(entry) {
  const id = `aud_${crypto.randomUUID()}`;
  const now = (/* @__PURE__ */ new Date()).toISOString();
  db.prepare(
    `INSERT INTO admin_audit_logs (
      id, actor_email, actor_uid, action, target_type, target_id, summary, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    entry.actor_email.trim().slice(0, 160),
    (entry.actor_uid || "").trim().slice(0, 128),
    entry.action.trim().slice(0, 80),
    entry.target_type.trim().slice(0, 60),
    (entry.target_id || "").trim().slice(0, 128),
    entry.summary.trim().slice(0, 400),
    now
  );
  return {
    id,
    actor_email: entry.actor_email,
    actor_uid: entry.actor_uid || "",
    action: entry.action,
    target_type: entry.target_type,
    target_id: entry.target_id || "",
    summary: entry.summary,
    created_at: now
  };
}
function getAdminAuditLogs(limit = 50) {
  const safeLimit = Math.min(Math.max(limit, 1), 200);
  const rows = db.prepare("SELECT * FROM admin_audit_logs ORDER BY created_at DESC LIMIT ?").all(safeLimit);
  return rows.map(mapAuditLog);
}
function getAdminOverviewStats() {
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1e3).toISOString();
  const count = (sql, ...args) => {
    const row = db.prepare(sql).get(...args);
    return Number(row?.c ?? 0);
  };
  let workflowRunsTotal = 0;
  try {
    workflowRunsTotal = count("SELECT COUNT(*) AS c FROM workflow_runs");
  } catch {
    workflowRunsTotal = 0;
  }
  const recentUsers = db.prepare(`SELECT ${PUBLIC_USER_COLS} FROM users ORDER BY created_at DESC LIMIT 6`).all();
  return {
    users: {
      total: count("SELECT COUNT(*) AS c FROM users"),
      active: count("SELECT COUNT(*) AS c FROM users WHERE status = 'active'"),
      suspended: count("SELECT COUNT(*) AS c FROM users WHERE status = 'suspended'"),
      admins: count("SELECT COUNT(*) AS c FROM users WHERE role = 'admin'"),
      editors: count("SELECT COUNT(*) AS c FROM users WHERE role = 'editor'"),
      google_users: count("SELECT COUNT(*) AS c FROM users WHERE auth_provider = 'google'"),
      email_users: count("SELECT COUNT(*) AS c FROM users WHERE auth_provider = 'email'"),
      new_last_7d: count("SELECT COUNT(*) AS c FROM users WHERE created_at >= ?", sevenDaysAgo)
    },
    content: {
      posts_total: count("SELECT COUNT(*) AS c FROM posts"),
      posts_published: count("SELECT COUNT(*) AS c FROM posts WHERE status = 'published'"),
      posts_scheduled: count("SELECT COUNT(*) AS c FROM posts WHERE status = 'scheduled'"),
      posts_drafts: count("SELECT COUNT(*) AS c FROM posts WHERE status = 'draft'"),
      tracks_total: count("SELECT COUNT(*) AS c FROM tracks"),
      shows_total: count("SELECT COUNT(*) AS c FROM shows"),
      hosts_total: count("SELECT COUNT(*) AS c FROM hosts"),
      chat_messages_total: count("SELECT COUNT(*) AS c FROM chat_messages"),
      news_inbox_count: count("SELECT COUNT(*) AS c FROM news_items WHERE status = 'inbox'"),
      workflow_runs_total: workflowRunsTotal
    },
    recent_users: recentUsers.map(mapPublicUser),
    recent_audit_logs: getAdminAuditLogs(20)
  };
}

// server/auth.ts
var GOOGLE_CERTS_URL = "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com";
var DEFAULT_ADMIN_EMAIL = "jacobimusicdk@gmail.com";
var FALLBACK_CERT_TTL_MS = 60 * 60 * 1e3;
var MIN_REFRESH_INTERVAL_MS = 60 * 1e3;
var SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;
var SESSION_SECRET = process.env.SESSION_SECRET?.trim() || crypto2.randomBytes(32).toString("hex");
function loadFirebaseProjectId() {
  const fromEnv = process.env.FIREBASE_PROJECT_ID?.trim();
  if (fromEnv) return fromEnv;
  try {
    const configPath = path2.resolve(process.cwd(), "firebase-applet-config.json");
    const raw = fs2.readFileSync(configPath, "utf8");
    const parsed = JSON.parse(raw);
    if (typeof parsed.projectId === "string" && parsed.projectId.trim().length > 0) {
      return parsed.projectId.trim();
    }
  } catch (err) {
    console.error("Could not read firebase-applet-config.json:", err);
  }
  return "";
}
var FIREBASE_PROJECT_ID = loadFirebaseProjectId();
var ADMIN_EMAIL = (process.env.ADMIN_EMAIL?.trim() || DEFAULT_ADMIN_EMAIL).toLowerCase();
function hashPassword(password) {
  const salt = crypto2.randomBytes(16).toString("hex");
  const derived = crypto2.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}
function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(":")) return false;
  const [salt, keyHex] = storedHash.split(":");
  if (!salt || !keyHex) return false;
  try {
    const keyBuf = Buffer.from(keyHex, "hex");
    const derived = crypto2.scryptSync(password, salt, keyBuf.length);
    if (derived.length !== keyBuf.length) return false;
    return crypto2.timingSafeEqual(derived, keyBuf);
  } catch {
    return false;
  }
}
function createSessionToken(user) {
  const nowSec = Math.floor(Date.now() / 1e3);
  const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" }), "utf8").toString("base64url");
  const payload = {
    sub: user.id,
    email: user.email,
    role: user.role,
    iat: nowSec,
    exp: nowSec + SESSION_TTL_SECONDS,
    typ: "session"
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto2.createHmac("sha256", SESSION_SECRET).update(`${header}.${payloadB64}`).digest("base64url");
  return `${header}.${payloadB64}.${sig}`;
}
function verifySessionToken(token) {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [headerB64, payloadB64, sigB64] = parts;
  const header = decodeBase64UrlJson(headerB64);
  if (!header || header.alg !== "HS256") return null;
  const expectedSig = crypto2.createHmac("sha256", SESSION_SECRET).update(`${headerB64}.${payloadB64}`).digest();
  let actualSig;
  try {
    actualSig = Buffer.from(sigB64, "base64url");
  } catch {
    return null;
  }
  if (actualSig.length !== expectedSig.length || !crypto2.timingSafeEqual(actualSig, expectedSig)) {
    return null;
  }
  const payload = decodeBase64UrlJson(payloadB64);
  if (!payload || payload.typ !== "session" || typeof payload.sub !== "string") return null;
  const nowSec = Math.floor(Date.now() / 1e3);
  if (typeof payload.exp !== "number" || payload.exp <= nowSec) return null;
  const dbUser = findUserById(payload.sub);
  if (!dbUser || dbUser.status === "suspended") return null;
  const isPrimaryAdmin = dbUser.email.toLowerCase() === ADMIN_EMAIL;
  const isAdmin = isPrimaryAdmin || dbUser.role === "admin";
  return {
    uid: dbUser.id,
    userId: dbUser.id,
    email: dbUser.email,
    emailVerified: true,
    name: dbUser.display_name,
    role: isAdmin ? "admin" : dbUser.role,
    isAdmin,
    authProvider: "email",
    dbUser
  };
}
var certCache = null;
function parseMaxAgeMs(cacheControl) {
  if (!cacheControl) return FALLBACK_CERT_TTL_MS;
  const match = cacheControl.match(/max-age=(\d+)/i);
  if (!match) return FALLBACK_CERT_TTL_MS;
  const seconds = Number(match[1]);
  if (!Number.isFinite(seconds) || seconds <= 0) return FALLBACK_CERT_TTL_MS;
  return Math.min(Math.max(seconds * 1e3, 5 * 60 * 1e3), 24 * 60 * 60 * 1e3);
}
async function getGooglePublicCerts(forceRefresh = false) {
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
  const certs = await res.json();
  const ttlMs = parseMaxAgeMs(res.headers.get("cache-control"));
  certCache = {
    certs,
    expiresAt: now + ttlMs,
    fetchedAt: now
  };
  return certs;
}
function decodeBase64UrlJson(segment) {
  try {
    const json = Buffer.from(segment, "base64url").toString("utf8");
    return JSON.parse(json);
  } catch {
    return null;
  }
}
function extractBearerToken(req) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) return null;
  const token = header.slice("Bearer ".length).trim();
  return token.length > 20 ? token : null;
}
async function verifyFirebaseIdToken(token) {
  if (!FIREBASE_PROJECT_ID) {
    console.error("FIREBASE_PROJECT_ID is not configured; cannot verify Firebase ID token.");
    return null;
  }
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [headerB64, payloadB64, signatureB64] = parts;
  const header = decodeBase64UrlJson(headerB64);
  const payload = decodeBase64UrlJson(payloadB64);
  if (!header || !payload) return null;
  if (header.alg !== "RS256" || typeof header.kid !== "string" || !header.kid) return null;
  let certs = await getGooglePublicCerts(false);
  let certPem = certs[header.kid];
  if (!certPem) {
    certs = await getGooglePublicCerts(true);
    certPem = certs[header.kid];
  }
  if (!certPem) return null;
  let signatureValid = false;
  try {
    const verifier = crypto2.createVerify("RSA-SHA256");
    verifier.update(`${headerB64}.${payloadB64}`);
    verifier.end();
    const signatureBuf = Buffer.from(signatureB64, "base64url");
    signatureValid = verifier.verify(certPem, signatureBuf);
  } catch {
    return null;
  }
  if (!signatureValid) return null;
  const nowSec = Math.floor(Date.now() / 1e3);
  const expectedIssuer = `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`;
  if (payload.aud !== FIREBASE_PROJECT_ID) return null;
  if (payload.iss !== expectedIssuer) return null;
  if (typeof payload.sub !== "string" || payload.sub.length === 0 || payload.sub.length > 128) {
    return null;
  }
  if (typeof payload.exp !== "number" || payload.exp <= nowSec) return null;
  if (typeof payload.iat !== "number" || payload.iat > nowSec + 60) return null;
  if (payload.auth_time !== void 0 && (typeof payload.auth_time !== "number" || payload.auth_time > nowSec + 60)) {
    return null;
  }
  const email = typeof payload.email === "string" ? payload.email.trim() : "";
  const emailVerified = payload.email_verified === true;
  const name = typeof payload.name === "string" ? payload.name.trim() : null;
  const isPrimaryAdmin = emailVerified && email.toLowerCase() === ADMIN_EMAIL;
  let dbUser = null;
  if (email) {
    try {
      dbUser = upsertGoogleUser({
        firebaseUid: payload.sub,
        email,
        displayName: name,
        isPrimaryAdmin
      });
    } catch (err) {
      console.error("Could not sync Google user to SQLite:", err);
    }
  }
  if (dbUser && dbUser.status === "suspended") {
    return null;
  }
  const role = isPrimaryAdmin || dbUser?.role === "admin" ? "admin" : dbUser?.role || "user";
  const isAdmin = isPrimaryAdmin || emailVerified && dbUser?.role === "admin";
  return {
    uid: payload.sub,
    userId: dbUser?.id || null,
    email,
    emailVerified,
    name: dbUser?.display_name || name,
    role,
    isAdmin,
    authProvider: "google",
    dbUser
  };
}
async function verifyAnyAuthToken(token) {
  const headerSegment = token.split(".")[0];
  const header = headerSegment ? decodeBase64UrlJson(headerSegment) : null;
  if (header?.alg === "HS256") {
    return verifySessionToken(token);
  }
  return verifyFirebaseIdToken(token);
}
async function getAdminAuthStatus(token) {
  if (!token) {
    return {
      authMode: "hybrid",
      authenticated: false,
      isAdmin: false,
      email: null,
      adminEmail: ADMIN_EMAIL,
      user: null
    };
  }
  try {
    const user = await verifyAnyAuthToken(token);
    if (!user) {
      return {
        authMode: "hybrid",
        authenticated: false,
        isAdmin: false,
        email: null,
        adminEmail: ADMIN_EMAIL,
        user: null
      };
    }
    return {
      authMode: "hybrid",
      authenticated: true,
      isAdmin: user.isAdmin,
      email: user.email || null,
      adminEmail: ADMIN_EMAIL,
      role: user.role,
      user: user.dbUser
    };
  } catch {
    return {
      authMode: "hybrid",
      authenticated: false,
      isAdmin: false,
      email: null,
      adminEmail: ADMIN_EMAIL,
      user: null
    };
  }
}
async function requireAuthUser(req, res, next) {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: "Please sign in to continue." });
    return;
  }
  try {
    const user = await verifyAnyAuthToken(token);
    if (!user) {
      res.status(401).json({ error: "Invalid, expired, or suspended session. Please sign in again." });
      return;
    }
    req.authUser = user;
    next();
  } catch (err) {
    console.error("Auth token verification failed:", err);
    res.status(401).json({ error: "Could not verify your sign-in. Please try again." });
  }
}
async function requireAdmin(req, res, next) {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: "Sign in as an administrator to perform this action." });
    return;
  }
  try {
    const user = await verifyAnyAuthToken(token);
    if (!user) {
      res.status(401).json({ error: "Invalid or expired sign-in. Please sign in again." });
      return;
    }
    if (!user.isAdmin) {
      res.status(403).json({
        error: "Your account does not have administrator access to Jacobi Music TV."
      });
      return;
    }
    req.adminUser = user;
    req.authUser = user;
    next();
  } catch (err) {
    console.error("Admin token verification failed:", err);
    res.status(401).json({ error: "Could not verify sign-in. Please try again." });
  }
}

// server/sse.ts
var clients = /* @__PURE__ */ new Set();
function addSseClient(res) {
  clients.add(res);
  const heartbeat = setInterval(() => {
    try {
      res.write(": ping\n\n");
    } catch {
      clients.delete(res);
      clearInterval(heartbeat);
    }
  }, 25e3);
  return () => {
    clearInterval(heartbeat);
    clients.delete(res);
  };
}
function broadcastEvent(event, data) {
  const payload = `event: ${event}
data: ${JSON.stringify(data)}

`;
  for (const res of clients) {
    try {
      res.write(payload);
    } catch {
      clients.delete(res);
    }
  }
}

// server/chart.ts
var USER_RATE_LIMIT = 20;
var IP_RATE_LIMIT = 40;
var WINDOW_MS = 6e4;
var userBuckets = /* @__PURE__ */ new Map();
var ipBuckets = /* @__PURE__ */ new Map();
function pruneAndRecord(map, key, maxRequests) {
  const now = Date.now();
  const existing = map.get(key) ?? [];
  const active = existing.filter((ts) => now - ts < WINDOW_MS);
  if (active.length >= maxRequests) {
    map.set(key, active);
    return false;
  }
  active.push(now);
  map.set(key, active);
  return true;
}
function checkVoteRateLimit(userId, ip) {
  if (userBuckets.size > 5e3) {
    const now = Date.now();
    for (const [k, list] of userBuckets) {
      if (list.every((ts) => now - ts >= WINDOW_MS)) userBuckets.delete(k);
    }
  }
  if (ipBuckets.size > 5e3) {
    const now = Date.now();
    for (const [k, list] of ipBuckets) {
      if (list.every((ts) => now - ts >= WINDOW_MS)) ipBuckets.delete(k);
    }
  }
  if (!pruneAndRecord(userBuckets, userId, USER_RATE_LIMIT)) {
    return { ok: false, retryAfterSec: 60 };
  }
  if (ip && !pruneAndRecord(ipBuckets, ip, IP_RATE_LIMIT)) {
    return { ok: false, retryAfterSec: 60 };
  }
  return { ok: true };
}
function getAvailableChartWeeks() {
  const rows = db.prepare("SELECT * FROM chart_weeks ORDER BY week_id DESC LIMIT 52").all();
  return rows.map((r) => ({
    week_id: String(r.week_id),
    computed_at: String(r.computed_at),
    total_tracks: Number(r.total_tracks ?? 0),
    total_votes: Number(r.total_votes ?? 0),
    leader_title: String(r.leader_title ?? ""),
    leader_artist: String(r.leader_artist ?? ""),
    source: r.source === "scheduled" || r.source === "seeded" ? r.source : "manual"
  }));
}
function getVotedTrackIdsForUser(userId) {
  if (!userId) return [];
  const rows = db.prepare("SELECT track_id FROM track_votes WHERE user_id = ?").all(userId);
  return rows.map((r) => r.track_id);
}
function getTrackBySlug(slug) {
  const all = getAllTracks();
  return all.find((t) => t.slug === slug) ?? null;
}
function castOrToggleTrackVote(params) {
  const { userId, trackId } = params;
  const track = getTrackById(trackId);
  if (!track) return null;
  const voteId = `${userId}_${trackId}`;
  const weekId = getIsoWeekId(/* @__PURE__ */ new Date());
  const ts = (/* @__PURE__ */ new Date()).toISOString();
  const tx = db.transaction(() => {
    const existingVote = db.prepare("SELECT id FROM track_votes WHERE id = ? OR (user_id = ? AND track_id = ?)").get(voteId, userId, trackId);
    if (existingVote) {
      db.prepare("DELETE FROM track_votes WHERE id = ?").run(existingVote.id);
      db.prepare(`
        UPDATE tracks
        SET votes = CASE WHEN votes > 0 THEN votes - 1 ELSE 0 END,
            score = (CASE WHEN votes > 0 THEN votes - 1 ELSE 0 END) * 10
        WHERE id = ?
      `).run(trackId);
      return "unvoted";
    }
    db.prepare(`
      INSERT INTO track_votes (id, user_id, track_id, week_id, created_at)
      VALUES (?, ?, ?, ?, ?)
    `).run(voteId, userId, trackId, weekId, ts);
    db.prepare(`
      UPDATE tracks
      SET votes = votes + 1,
          score = (votes + 1) * 10
      WHERE id = ?
    `).run(trackId);
    return "voted";
  });
  const action = tx();
  const live = getLiveState();
  if (live.active_show_id) {
    reorderTrackSegmentsByVotes(live.active_show_id);
  }
  const tracks = getAllTracks();
  const segments = getAllSegments();
  const updatedTrack = getTrackById(trackId);
  broadcastEvent("tracks:changed", tracks);
  broadcastEvent("segments:changed", segments);
  broadcastEvent("vote:updated", {
    track_id: trackId,
    votes: updatedTrack.votes,
    action
  });
  return {
    action,
    vote_id: voteId,
    track: updatedTrack,
    voted_track_ids: getVotedTrackIdsForUser(userId),
    tracks
  };
}
function getChartSnapshot(options) {
  const currentWeekId = getIsoWeekId(/* @__PURE__ */ new Date());
  const availableWeeks = getAvailableChartWeeks();
  const requestedWeek = options?.week?.trim() || "live";
  const safeLimit = Math.min(Math.max(Number(options?.limit) || 100, 1), 100);
  const genreFilter = options?.genre?.trim() || "";
  const searchQuery = options?.search?.trim().toLowerCase() || "";
  const allTracks = getAllTracks();
  const genreSet = /* @__PURE__ */ new Set();
  for (const t of allTracks) {
    if (t.genre) genreSet.add(t.genre);
  }
  const genres = Array.from(genreSet).sort((a, b) => a.localeCompare(b));
  const trackMap = new Map(allTracks.map((t) => [t.id, t]));
  let entries = [];
  let effectiveWeekId = currentWeekId;
  let computedAt = null;
  const isHistorical = requestedWeek !== "live" && /^[0-9]{4}-W[0-5][0-9]$/.test(requestedWeek) && availableWeeks.some((w) => w.week_id === requestedWeek);
  if (isHistorical) {
    effectiveWeekId = requestedWeek;
    const weekMeta = availableWeeks.find((w) => w.week_id === requestedWeek);
    computedAt = weekMeta?.computed_at ?? null;
    const rows = db.prepare("SELECT * FROM chart_week_entries WHERE week_id = ? ORDER BY rank ASC").all(requestedWeek);
    entries = rows.map((r) => {
      const track = trackMap.get(String(r.track_id));
      if (!track) return null;
      const rank = Number(r.rank);
      const prevRank = r.prev_rank === null || r.prev_rank === void 0 ? null : Number(r.prev_rank);
      const peakRank = Number(r.peak_rank ?? rank);
      const weeksOnChart = Number(r.weeks_on_chart ?? 1);
      const votes = Number(r.votes_count ?? track.votes);
      const score = Number(r.score ?? votes * 10);
      return {
        rank,
        prev_rank: prevRank,
        peak_rank: peakRank,
        weeks_on_chart: weeksOnChart,
        votes,
        score,
        movement: prevRank !== null ? prevRank - rank : null,
        track
      };
    }).filter((e) => e !== null);
  } else {
    const rankedTracks = [...allTracks].sort(
      (a, b) => b.votes - a.votes || b.score - a.score || a.created_at.localeCompare(b.created_at)
    );
    computedAt = availableWeeks.find((w) => w.week_id === currentWeekId)?.computed_at ?? null;
    entries = rankedTracks.map((track, idx) => {
      const rank = idx + 1;
      const prevRank = track.prev_rank;
      const peakRank = track.peak_rank ? Math.min(track.peak_rank, rank) : rank;
      return {
        rank,
        prev_rank: prevRank,
        peak_rank: peakRank,
        weeks_on_chart: Math.max(1, track.weeks_on_chart || 1),
        votes: track.votes,
        score: track.votes * 10,
        movement: prevRank !== null ? prevRank - rank : null,
        track
      };
    });
  }
  const totalTracks = entries.length;
  if (genreFilter && genreFilter.toLowerCase() !== "all") {
    entries = entries.filter((e) => e.track.genre.toLowerCase() === genreFilter.toLowerCase());
  }
  if (searchQuery) {
    entries = entries.filter(
      (e) => e.track.title.toLowerCase().includes(searchQuery) || e.track.artist.toLowerCase().includes(searchQuery) || e.track.genre.toLowerCase().includes(searchQuery)
    );
  }
  return {
    week_id: effectiveWeekId,
    current_week_id: currentWeekId,
    computed_at: computedAt,
    total_tracks: totalTracks,
    genres,
    available_weeks: availableWeeks,
    entries: entries.slice(0, safeLimit),
    voted_track_ids: getVotedTrackIdsForUser(options?.viewerUid)
  };
}
function getTrackDetailBySlug(slug, viewerUid) {
  const track = getTrackBySlug(slug);
  if (!track) return null;
  const liveChart = getChartSnapshot({ limit: 100, viewerUid });
  const liveEntry = liveChart.entries.find((e) => e.track.id === track.id) ?? null;
  const historyRows = db.prepare(
    "SELECT * FROM chart_week_entries WHERE track_id = ? ORDER BY week_id DESC LIMIT 24"
  ).all(track.id);
  const history = historyRows.map((r) => ({
    week_id: String(r.week_id),
    rank: Number(r.rank),
    prev_rank: r.prev_rank === null || r.prev_rank === void 0 ? null : Number(r.prev_rank),
    peak_rank: Number(r.peak_rank ?? r.rank),
    weeks_on_chart: Number(r.weeks_on_chart ?? 1),
    votes_count: Number(r.votes_count ?? 0),
    score: Number(r.score ?? 0),
    computed_at: String(r.computed_at)
  }));
  const relatedTracks = liveChart.entries.filter((e) => e.track.id !== track.id).sort((a, b) => {
    const sameGenreA = a.track.genre === track.genre ? 1 : 0;
    const sameGenreB = b.track.genre === track.genre ? 1 : 0;
    return sameGenreB - sameGenreA || a.rank - b.rank;
  }).slice(0, 5).map((e) => e.track);
  return {
    track,
    current_week_id: liveChart.current_week_id,
    rank: liveEntry?.rank ?? track.rank,
    prev_rank: liveEntry?.prev_rank ?? track.prev_rank,
    peak_rank: liveEntry?.peak_rank ?? track.peak_rank,
    weeks_on_chart: liveEntry?.weeks_on_chart ?? track.weeks_on_chart,
    votes: track.votes,
    score: track.votes * 10,
    has_voted: liveChart.voted_track_ids.includes(track.id),
    history,
    related_tracks: relatedTracks
  };
}
function computeWeeklyChartRollover(options) {
  const weekId = options?.targetWeekId || getIsoWeekId(/* @__PURE__ */ new Date());
  const source = options?.source ?? "manual";
  const ts = (/* @__PURE__ */ new Date()).toISOString();
  const result = db.transaction(() => {
    const ordered = db.prepare("SELECT * FROM tracks ORDER BY votes DESC, score DESC, created_at ASC").all();
    const totalVotes = ordered.reduce((sum, r) => sum + Number(r.votes ?? 0), 0);
    const leaderTitle = ordered[0] ? String(ordered[0].title) : "";
    const leaderArtist = ordered[0] ? String(ordered[0].artist) : "";
    const existingWeek = db.prepare("SELECT week_id FROM chart_weeks WHERE week_id = ?").get(weekId);
    db.prepare(`
      INSERT INTO chart_weeks (
        week_id, computed_at, total_tracks, total_votes, leader_title, leader_artist, source
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(week_id) DO UPDATE SET
        computed_at = excluded.computed_at,
        total_tracks = excluded.total_tracks,
        total_votes = excluded.total_votes,
        leader_title = excluded.leader_title,
        leader_artist = excluded.leader_artist,
        source = excluded.source
    `).run(weekId, ts, ordered.length, totalVotes, leaderTitle, leaderArtist, source);
    const updateTrack = db.prepare(`
      UPDATE tracks
      SET rank = ?, prev_rank = ?, peak_rank = ?, weeks_on_chart = ?, score = ?
      WHERE id = ?
    `);
    const upsertEntry = db.prepare(`
      INSERT INTO chart_week_entries (
        week_id, track_id, rank, prev_rank, peak_rank, weeks_on_chart, votes_count, score, computed_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(week_id, track_id) DO UPDATE SET
        rank = excluded.rank,
        prev_rank = excluded.prev_rank,
        peak_rank = excluded.peak_rank,
        weeks_on_chart = excluded.weeks_on_chart,
        votes_count = excluded.votes_count,
        score = excluded.score,
        computed_at = excluded.computed_at
    `);
    ordered.forEach((r, idx) => {
      const id = String(r.id);
      const newRank = idx + 1;
      const oldRank = r.rank === null || r.rank === void 0 ? null : Number(r.rank);
      const oldPrevRank = r.prev_rank === null || r.prev_rank === void 0 ? null : Number(r.prev_rank);
      const prevRank = existingWeek ? oldPrevRank : oldRank;
      const oldPeak = r.peak_rank === null || r.peak_rank === void 0 ? newRank : Number(r.peak_rank);
      const peakRank = Math.min(oldPeak, newRank);
      const oldWeeks = Math.max(0, Number(r.weeks_on_chart ?? 0));
      const weeksOnChart = existingWeek ? Math.max(1, oldWeeks) : oldWeeks + 1;
      const votes = Number(r.votes ?? 0);
      const score = votes * 10;
      updateTrack.run(newRank, prevRank, peakRank, weeksOnChart, score, id);
      upsertEntry.run(weekId, id, newRank, prevRank, peakRank, weeksOnChart, votes, score, ts);
    });
    return {
      week_id: weekId,
      computed_at: ts,
      total_tracks: ordered.length,
      total_votes: totalVotes
    };
  })();
  broadcastEvent("tracks:changed", getAllTracks());
  return result;
}
var schedulerStarted = false;
function startWeeklyChartScheduler() {
  if (schedulerStarted) return;
  schedulerStarted = true;
  const tick = () => {
    try {
      const now = /* @__PURE__ */ new Date();
      const dayUtc = now.getUTCDay();
      const hourUtc = now.getUTCHours();
      if (dayUtc !== 1 || hourUtc < 2) return;
      const currentWeek = getIsoWeekId(now);
      const existing = db.prepare("SELECT week_id FROM chart_weeks WHERE week_id = ? AND source = 'scheduled'").get(currentWeek);
      if (existing) return;
      const summary = computeWeeklyChartRollover({ targetWeekId: currentWeek, source: "scheduled" });
      console.log(
        `[chart] Weekly rollover complete for ${summary.week_id} (${summary.total_tracks} tracks, ${summary.total_votes} votes)`
      );
    } catch (err) {
      console.error("[chart] Weekly rollover scheduler error:", err);
    }
  };
  const timer = setInterval(tick, 30 * 60 * 1e3);
  timer.unref?.();
}

// server/gemini.ts
import { GoogleGenAI } from "@google/genai";
var client = null;
function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets (or .env locally) and try again."
    );
  }
  if (!client) {
    client = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } }
    });
  }
  return client;
}
var SEGMENT_LABELS = {
  intro: "opening show intro",
  track: "introduction to an upcoming music track",
  interview: "artist interview or backstage chat",
  news: "music news update from the studio desk",
  outro: "closing wrap-up and sign-off to viewers"
};
async function generateHostScript(params) {
  const ai = getGeminiClient();
  const typeLabel = SEGMENT_LABELS[params.segmentType] ?? params.segmentType;
  const trackBlock = params.track ? `Track: "${params.track.title}" by ${params.track.artist} (votes: ${params.track.votes}).` : "No specific track is attached to this segment.";
  const notesBlock = params.notes?.trim() ? `Extra producer notes: ${params.notes.trim()}` : "";
  const systemInstruction = [
    params.host.personality_prompt || `You are ${params.host.name} (${params.host.role}) on Jacobi Music TV.`,
    "Always write in natural, energetic, conversational English suited for live broadcast text-to-speech.",
    "Respond ONLY with the spoken line itself \u2014 no quotes, stage directions, emojis, or markdown.",
    "Keep it to 2\u20134 short, punchy sentences (about 35\u201365 words)."
  ].join(" ");
  const prompt = [
    `Show: ${params.showTitle || "Jacobi Music TV"}`,
    `Segment type: ${typeLabel}`,
    `Host: ${params.host.name} \u2014 ${params.host.role}`,
    trackBlock,
    notesBlock,
    "Write the host\u2019s exact spoken line for this moment of the broadcast."
  ].filter(Boolean).join("\n");
  const interaction = await ai.interactions.create({
    model: "gemini-helium",
    input: prompt,
    system_instruction: systemInstruction,
    generation_config: {
      thinking_level: "low"
    },
    store: false
  });
  const text = interaction.output_text?.trim();
  if (!text) {
    throw new Error("Gemini returned an empty script. Please try again.");
  }
  return text.replace(/^["'«]+|["'»]+$/g, "").trim();
}
async function generatePostDraft(params) {
  const ai = getGeminiClient();
  const hostLine = params.host ? `Author/host: ${params.host.name} (${params.host.role}). Tone: ${params.host.personality_prompt || "warm, engaging, and professional"}.` : "Author: Jacobi Music TV Editorial Desk (warm, music-passionate, and professional).";
  const systemInstruction = [
    "You are the editor for Jacobi Music TV.",
    "Write a crisp English post suitable for both web and social channels.",
    'Return ONLY valid JSON without markdown code fences with fields: "title" (max 90 chars), "excerpt" (1\u20132 catchy sentences, max 200 chars), and "body" (2\u20133 short paragraphs, about 70\u2013140 words, plain text with no markdown).'
  ].join(" ");
  const prompt = [
    `Topic/idea: ${params.topic}`,
    `Category: ${params.category}`,
    `Channels: ${params.channels.join(", ") || "web"}`,
    params.showTitle ? `Related show: ${params.showTitle}` : "",
    hostLine,
    "Generate the JSON object now."
  ].filter(Boolean).join("\n");
  const interaction = await ai.interactions.create({
    model: "gemini-helium",
    input: prompt,
    system_instruction: systemInstruction,
    generation_config: {
      thinking_level: "low"
    },
    store: false
  });
  const raw = interaction.output_text?.trim() ?? "";
  const cleaned = raw.replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/\s*```$/, "").trim();
  try {
    const parsed = JSON.parse(cleaned);
    if (parsed.title && parsed.body) {
      return {
        title: String(parsed.title).slice(0, 140),
        excerpt: String(parsed.excerpt ?? "").slice(0, 280),
        body: String(parsed.body).slice(0, 6e3)
      };
    }
  } catch {
  }
  if (!raw) {
    throw new Error("Gemini returned an empty post draft. Please try again.");
  }
  return {
    title: params.topic.slice(0, 120),
    excerpt: raw.slice(0, 180),
    body: raw.slice(0, 6e3)
  };
}
async function generateWorkflowAiText(params) {
  const ai = getGeminiClient();
  const interaction = await ai.interactions.create({
    model: "gemini-helium",
    input: params.prompt.slice(0, 12e3),
    system_instruction: params.systemInstruction?.trim() || "You are the built-in automation assistant for Jacobi Music TV. Follow the user prompt precisely and return clean plain text unless JSON is explicitly requested.",
    generation_config: {
      thinking_level: "low"
    },
    store: false
  });
  const text = interaction.output_text?.trim();
  if (!text) {
    throw new Error("Gemini returned an empty response for this workflow step.");
  }
  return text.slice(0, 8e3);
}

// server/n8n.ts
import crypto3 from "node:crypto";
import dns from "node:dns/promises";
import net from "node:net";
var BLOCKED_HOSTNAMES = /* @__PURE__ */ new Set([
  "localhost",
  "localhost.localdomain",
  "ip6-localhost",
  "ip6-loopback",
  "metadata.google.internal",
  "metadata.goog"
]);
function isPrivateOrBlockedIpv4(ip) {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return true;
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a >= 224) return true;
  return false;
}
function isPrivateOrBlockedIpv6(ip) {
  const lower = ip.toLowerCase().split("%")[0];
  if (lower === "::" || lower === "::1") return true;
  if (lower.startsWith("::ffff:")) {
    const mappedV4 = lower.slice("::ffff:".length);
    if (net.isIPv4(mappedV4)) return isPrivateOrBlockedIpv4(mappedV4);
  }
  if (lower.startsWith("fc") || lower.startsWith("fd")) return true;
  if (lower.startsWith("fe8") || lower.startsWith("fe9") || lower.startsWith("fea") || lower.startsWith("feb")) {
    return true;
  }
  if (lower.startsWith("ff")) return true;
  return false;
}
function isBlockedIp(ip) {
  const version = net.isIP(ip);
  if (version === 4) return isPrivateOrBlockedIpv4(ip);
  if (version === 6) return isPrivateOrBlockedIpv6(ip);
  return true;
}
async function validateOutboundWebhookUrl(rawUrl) {
  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { ok: false, error: "Invalid webhook URL." };
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return { ok: false, error: "Webhook URL must start with https:// or http://." };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: "Webhook URL must not include a username or password." };
  }
  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (!host || BLOCKED_HOSTNAMES.has(host) || host.endsWith(".local") || host.endsWith(".internal")) {
    return {
      ok: false,
      error: "Webhook URL cannot point to localhost or internal network addresses."
    };
  }
  if (net.isIP(host)) {
    if (isBlockedIp(host)) {
      return { ok: false, error: "Webhook URL cannot point to private or local IP addresses." };
    }
    return { ok: true, url: parsed };
  }
  try {
    const records = await dns.lookup(host, { all: true, verbatim: true });
    if (records.length === 0) {
      return { ok: false, error: "Could not resolve the webhook host DNS address." };
    }
    for (const rec of records) {
      if (isBlockedIp(rec.address)) {
        return {
          ok: false,
          error: "The webhook domain resolves to a private or local address and was blocked."
        };
      }
    }
  } catch {
    return { ok: false, error: "Could not verify the webhook domain via DNS." };
  }
  return { ok: true, url: parsed };
}
function buildSignature(secret, timestamp, rawBody) {
  const digest = crypto3.createHmac("sha256", secret).update(`${timestamp}.${rawBody}`).digest("hex");
  return `sha256=${digest}`;
}
async function deliverToWebhook(webhook, event, payloadObj) {
  const startedAt = Date.now();
  const deliveryId = createId("dlv");
  const timestamp = (/* @__PURE__ */ new Date()).toISOString();
  const envelope = {
    delivery_id: deliveryId,
    event,
    timestamp,
    source: "jacobi-music-tv",
    data: payloadObj
  };
  const rawBody = JSON.stringify(envelope);
  const check = await validateOutboundWebhookUrl(webhook.url);
  if (!check.ok) {
    const ts2 = (/* @__PURE__ */ new Date()).toISOString();
    db.prepare("UPDATE n8n_webhooks SET last_status = ?, last_triggered_at = ?, updated_at = ? WHERE id = ?").run(
      null,
      ts2,
      ts2,
      webhook.id
    );
    return insertN8nLog({
      webhook_id: webhook.id,
      webhook_name: webhook.name,
      event,
      direction: "outbound",
      target_url: webhook.url,
      status_code: null,
      ok: false,
      duration_ms: Date.now() - startedAt,
      payload_json: rawBody,
      error_message: check.error
    });
  }
  const headers = {
    "Content-Type": "application/json",
    "User-Agent": "JacobiMusicTV-n8n/1.0",
    "X-Jacobi-Event": event,
    "X-Jacobi-Delivery-Id": deliveryId,
    "X-Jacobi-Timestamp": timestamp
  };
  const effectiveSecret = webhook.signing_secret || process.env.N8N_WEBHOOK_SECRET?.trim() || "";
  if (effectiveSecret) {
    headers["X-Jacobi-Signature"] = buildSignature(effectiveSecret, timestamp, rawBody);
  }
  let statusCode = null;
  let ok = false;
  let responsePreview = "";
  let errorMessage = "";
  try {
    const res = await fetch(check.url.toString(), {
      method: "POST",
      headers,
      body: rawBody,
      redirect: "error",
      signal: AbortSignal.timeout(8e3)
    });
    statusCode = res.status;
    ok = res.ok;
    responsePreview = (await res.text().catch(() => "")).slice(0, 800);
    if (!res.ok) {
      errorMessage = `n8n responded with HTTP ${res.status}`;
    }
  } catch (err) {
    errorMessage = err instanceof Error ? err.message : "Network error while sending to the n8n webhook.";
  }
  const ts = (/* @__PURE__ */ new Date()).toISOString();
  db.prepare(
    "UPDATE n8n_webhooks SET last_status = ?, last_triggered_at = ?, updated_at = ? WHERE id = ?"
  ).run(statusCode, ts, ts, webhook.id);
  return insertN8nLog({
    webhook_id: webhook.id,
    webhook_name: webhook.name,
    event,
    direction: "outbound",
    target_url: webhook.url,
    status_code: statusCode,
    ok,
    duration_ms: Date.now() - startedAt,
    payload_json: rawBody,
    response_preview: responsePreview,
    error_message: errorMessage
  });
}
var studioEventListeners = /* @__PURE__ */ new Set();
function registerStudioEventListener(listener) {
  studioEventListeners.add(listener);
  return () => {
    studioEventListeners.delete(listener);
  };
}
async function dispatchN8nEvent(event, data) {
  const tasks = [];
  for (const listener of studioEventListeners) {
    tasks.push(Promise.resolve().then(() => listener(event, data)));
  }
  const targets = getEnabledN8nWebhooksForEvent(event);
  for (const webhook of targets) {
    tasks.push(deliverToWebhook(webhook, event, data));
  }
  if (tasks.length === 0) return;
  await Promise.allSettled(tasks);
}
async function retryN8nDelivery(logId) {
  const original = getN8nLogById(logId);
  if (!original || original.direction !== "outbound" || !original.webhook_id) return null;
  const webhook = getInternalN8nWebhookById(original.webhook_id);
  if (!webhook) return null;
  let parsedData = {};
  try {
    const envelope = JSON.parse(original.payload_json);
    parsedData = envelope.data && typeof envelope.data === "object" ? envelope.data : envelope;
  } catch {
    parsedData = {};
  }
  return deliverToWebhook(webhook, original.event, parsedData);
}
function hashN8nApiKey(plaintextKey) {
  return crypto3.createHash("sha256").update(plaintextKey).digest("hex");
}
function timingSafeCompareStrings(a, b) {
  const ha = crypto3.createHash("sha256").update(a).digest();
  const hb = crypto3.createHash("sha256").update(b).digest();
  return crypto3.timingSafeEqual(ha, hb);
}
function generateN8nApiKey() {
  const secretPart = crypto3.randomBytes(24).toString("base64url");
  const plaintext = `jm_n8n_${secretPart}`;
  return {
    plaintext,
    prefix: `${plaintext.slice(0, 14)}\u2026`,
    hash: hashN8nApiKey(plaintext)
  };
}
function extractApiKeyFromRequest(req) {
  const headerKey = req.headers["x-api-key"];
  if (typeof headerKey === "string" && headerKey.trim().length > 10) {
    return headerKey.trim();
  }
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const bearer = authHeader.slice("Bearer ".length).trim();
    if (bearer.length > 10) return bearer;
  }
  return null;
}
function requireN8nApiKey(requiredScope) {
  return (req, res, next) => {
    const presented = extractApiKeyFromRequest(req);
    if (!presented) {
      res.status(401).json({
        error: "Missing API key. Send X-API-Key or Authorization: Bearer <your_key>."
      });
      return;
    }
    const envKey = process.env.N8N_API_KEY?.trim();
    if (envKey && timingSafeCompareStrings(presented, envKey)) {
      req.n8nKeyName = "ENV N8N_API_KEY";
      req.n8nKeyId = null;
      req.n8nScopes = ["posts:read", "posts:write", "shows:read", "live:control"];
      next();
      return;
    }
    const keyHash = hashN8nApiKey(presented);
    const keyRecord = findActiveN8nApiKeyByHash(keyHash);
    if (!keyRecord) {
      res.status(401).json({ error: "Invalid or revoked n8n API key." });
      return;
    }
    if (!keyRecord.scopes.includes(requiredScope)) {
      res.status(403).json({
        error: `This API key is missing the "${requiredScope}" permission.`
      });
      return;
    }
    db.prepare("UPDATE n8n_api_keys SET last_used_at = ? WHERE id = ?").run(
      (/* @__PURE__ */ new Date()).toISOString(),
      keyRecord.id
    );
    req.n8nKeyName = keyRecord.name;
    req.n8nKeyId = keyRecord.id;
    req.n8nScopes = keyRecord.scopes;
    next();
  };
}
var schedulerStarted2 = false;
function startPostScheduler() {
  if (schedulerStarted2) return;
  schedulerStarted2 = true;
  const tick = () => {
    try {
      const now = (/* @__PURE__ */ new Date()).toISOString();
      const due = getDueScheduledPosts(now);
      if (due.length === 0) return;
      const updateStmt = db.prepare(
        "UPDATE posts SET status = 'published', published_at = ?, updated_at = ? WHERE id = ? AND status = 'scheduled'"
      );
      for (const post of due) {
        const info = updateStmt.run(now, now, post.id);
        if (info.changes > 0) {
          const updatedPost = { ...post, status: "published", published_at: now, updated_at: now };
          broadcastEvent("post:incoming", updatedPost);
          void dispatchN8nEvent("post.published", { post: updatedPost, trigger: "scheduler" });
        }
      }
      broadcastEvent("posts:published", getAllPosts({ status: "published", limit: 200 }));
    } catch (err) {
      console.error("Post scheduler tick failed:", err);
    }
  };
  setInterval(tick, 3e4).unref?.();
}

// server/news.ts
import crypto4 from "node:crypto";
var MAX_FEED_BYTES = 2 * 1024 * 1024;
var MAX_ITEMS_PER_SYNC = 25;
function decodeXmlEntities(input) {
  return input.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => {
    const code = Number.parseInt(hex, 16);
    return Number.isFinite(code) ? String.fromCodePoint(code) : "";
  }).replace(/&#(\d+);/g, (_m, dec) => {
    const code = Number.parseInt(dec, 10);
    return Number.isFinite(code) ? String.fromCodePoint(code) : "";
  }).replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&nbsp;/g, " ");
}
function stripHtmlToText(input, maxLen = 600) {
  const decoded = decodeXmlEntities(input);
  const noScripts = decoded.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ");
  const plain = noScripts.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  return plain.length > maxLen ? `${plain.slice(0, maxLen - 1).trim()}\u2026` : plain;
}
function sanitizeHttpUrl(raw) {
  const trimmed = decodeXmlEntities(raw).trim();
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.toString() : "";
  } catch {
    return "";
  }
}
function extractTagContent(block, tagName) {
  const regex = new RegExp(`<${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tagName}>`, "i");
  const match = block.match(regex);
  return match ? match[1] : "";
}
function extractAttr(tagHtml, attrName) {
  const regex = new RegExp(`${attrName}\\s*=\\s*["']([^"']+)["']`, "i");
  const match = tagHtml.match(regex);
  return match ? match[1] : "";
}
function extractImageFromBlock(block) {
  const mediaMatch = block.match(/<(?:media:content|media:thumbnail|enclosure)\b[^>]*>/i);
  if (mediaMatch) {
    const typeAttr = extractAttr(mediaMatch[0], "type");
    const urlAttr = extractAttr(mediaMatch[0], "url");
    if (urlAttr && (!typeAttr || typeAttr.startsWith("image/"))) {
      const safe = sanitizeHttpUrl(urlAttr);
      if (safe) return safe;
    }
  }
  const imgTag = decodeXmlEntities(block).match(/<img\b[^>]*src=["']([^"']+)["']/i);
  if (imgTag?.[1]) {
    return sanitizeHttpUrl(imgTag[1]);
  }
  return "";
}
function parseDateIso(raw) {
  const cleaned = decodeXmlEntities(raw).trim();
  if (!cleaned) return (/* @__PURE__ */ new Date()).toISOString();
  const parsed = new Date(cleaned);
  return Number.isNaN(parsed.getTime()) ? (/* @__PURE__ */ new Date()).toISOString() : parsed.toISOString();
}
function parseFeedXml(xml, sourceId) {
  const entries = [];
  const rssItems = xml.match(/<item\b[\s\S]*?<\/item>/gi) ?? [];
  if (rssItems.length > 0) {
    for (const block of rssItems.slice(0, MAX_ITEMS_PER_SYNC)) {
      const rawTitle = extractTagContent(block, "title");
      const title = stripHtmlToText(rawTitle, 160);
      if (!title) continue;
      const link = sanitizeHttpUrl(extractTagContent(block, "link"));
      const guid = stripHtmlToText(extractTagContent(block, "guid"), 260);
      const rawSummary = extractTagContent(block, "description") || extractTagContent(block, "content:encoded");
      const summary = stripHtmlToText(rawSummary, 600);
      const pubDate = parseDateIso(
        extractTagContent(block, "pubDate") || extractTagContent(block, "dc:date")
      );
      const imageUrl = extractImageFromBlock(block);
      const dedupeKey = crypto4.createHash("sha256").update(`${sourceId}:${guid || link || title}`).digest("hex").slice(0, 32);
      entries.push({
        externalId: dedupeKey,
        title,
        link,
        summary,
        imageUrl,
        publishedAt: pubDate
      });
    }
    return entries;
  }
  const atomEntries = xml.match(/<entry\b[\s\S]*?<\/entry>/gi) ?? [];
  for (const block of atomEntries.slice(0, MAX_ITEMS_PER_SYNC)) {
    const title = stripHtmlToText(extractTagContent(block, "title"), 160);
    if (!title) continue;
    let link = "";
    const linkMatch = block.match(/<link\b[^>]*rel=["']alternate["'][^>]*>/i) || block.match(/<link\b[^>]*>/i);
    if (linkMatch) {
      link = sanitizeHttpUrl(extractAttr(linkMatch[0], "href"));
    }
    const idRaw = stripHtmlToText(extractTagContent(block, "id"), 260);
    const rawSummary = extractTagContent(block, "summary") || extractTagContent(block, "content");
    const summary = stripHtmlToText(rawSummary, 600);
    const publishedAt = parseDateIso(
      extractTagContent(block, "published") || extractTagContent(block, "updated")
    );
    const imageUrl = extractImageFromBlock(block);
    const dedupeKey = crypto4.createHash("sha256").update(`${sourceId}:${idRaw || link || title}`).digest("hex").slice(0, 32);
    entries.push({
      externalId: dedupeKey,
      title,
      link,
      summary,
      imageUrl,
      publishedAt
    });
  }
  return entries;
}
function publishNewsItemToFeed(itemId, overrides) {
  const existing = getNewsItemById(itemId);
  if (!existing) return null;
  if (existing.published_post_id) {
    const existingPost = getPostById(existing.published_post_id);
    if (existingPost) {
      return { item: existing, post: existingPost };
    }
  }
  const ts = (/* @__PURE__ */ new Date()).toISOString();
  const title = (overrides?.title ?? existing.title).trim().slice(0, 160);
  const summary = (overrides?.summary ?? existing.summary).trim();
  const category = overrides?.category ?? existing.category;
  const hostId = overrides?.host_id ?? null;
  const postId = createId("post");
  const slug = ensureUniquePostSlug(title);
  const body = summary ? `${summary}

Reported via ${existing.source_name}.` : `Incoming story reported via ${existing.source_name}.`;
  db.prepare(`
    INSERT INTO posts (
      id, title, slug, excerpt, body, category, channels, status,
      host_id, show_id, cover_url, external_source, source_url, scheduled_for, published_at,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 'published', ?, NULL, ?, ?, ?, NULL, ?, ?, ?)
  `).run(
    postId,
    title,
    slug,
    summary.slice(0, 380),
    body,
    category,
    JSON.stringify(["web"]),
    hostId,
    existing.image_url,
    existing.source_name,
    existing.link,
    existing.published_at || ts,
    ts,
    ts
  );
  db.prepare(
    "UPDATE news_items SET status = 'published', published_post_id = ? WHERE id = ?"
  ).run(postId, existing.id);
  const post = getPostById(postId);
  const item = getNewsItemById(existing.id);
  broadcastEvent("posts:published", getAllPosts({ status: "published", limit: 200 }));
  broadcastEvent("post:incoming", post);
  void dispatchN8nEvent("post.published", { post, trigger: "news_system" });
  return { item, post };
}
async function fetchNewsSource(sourceId) {
  const source = getNewsSourceById(sourceId);
  if (!source) return null;
  const ts = (/* @__PURE__ */ new Date()).toISOString();
  const check = await validateOutboundWebhookUrl(source.feed_url);
  if (!check.ok) {
    db.prepare(
      "UPDATE news_sources SET last_fetched_at = ?, last_status = ?, last_error = ?, updated_at = ? WHERE id = ?"
    ).run(ts, "blocked", check.error, ts, source.id);
    return {
      source: getNewsSourceById(source.id),
      fetched: 0,
      imported: 0,
      skipped: 0,
      autoPublished: 0,
      error: check.error
    };
  }
  let xml = "";
  try {
    const res = await fetch(check.url.toString(), {
      method: "GET",
      headers: {
        Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.1",
        "User-Agent": "JacobiMusicTV-Newsroom/1.0"
      },
      redirect: "error",
      signal: AbortSignal.timeout(1e4)
    });
    if (!res.ok) {
      const msg = `Feed returned HTTP ${res.status}`;
      db.prepare(
        "UPDATE news_sources SET last_fetched_at = ?, last_status = ?, last_error = ?, updated_at = ? WHERE id = ?"
      ).run(ts, `HTTP ${res.status}`, msg, ts, source.id);
      return {
        source: getNewsSourceById(source.id),
        fetched: 0,
        imported: 0,
        skipped: 0,
        autoPublished: 0,
        error: msg
      };
    }
    const buf = await res.arrayBuffer();
    if (buf.byteLength > MAX_FEED_BYTES) {
      const msg = "Feed response exceeded the 2 MB safety limit.";
      db.prepare(
        "UPDATE news_sources SET last_fetched_at = ?, last_status = ?, last_error = ?, updated_at = ? WHERE id = ?"
      ).run(ts, "too_large", msg, ts, source.id);
      return {
        source: getNewsSourceById(source.id),
        fetched: 0,
        imported: 0,
        skipped: 0,
        autoPublished: 0,
        error: msg
      };
    }
    xml = new TextDecoder("utf-8").decode(buf);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Network error while fetching the RSS/Atom feed.";
    db.prepare(
      "UPDATE news_sources SET last_fetched_at = ?, last_status = ?, last_error = ?, updated_at = ? WHERE id = ?"
    ).run(ts, "error", msg, ts, source.id);
    return {
      source: getNewsSourceById(source.id),
      fetched: 0,
      imported: 0,
      skipped: 0,
      autoPublished: 0,
      error: msg
    };
  }
  const entries = parseFeedXml(xml, source.id);
  const insertItem = db.prepare(`
    INSERT OR IGNORE INTO news_items (
      id, source_id, source_name, external_id, title, link, summary,
      image_url, category, status, published_post_id, published_at, fetched_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'inbox', NULL, ?, ?)
  `);
  let imported = 0;
  let skipped = 0;
  const newItemIds = [];
  for (const entry of entries) {
    const id = createId("news");
    const info = insertItem.run(
      id,
      source.id,
      source.name,
      entry.externalId,
      entry.title,
      entry.link,
      entry.summary,
      entry.imageUrl,
      source.default_category,
      entry.publishedAt,
      ts
    );
    if (info.changes > 0) {
      imported += 1;
      newItemIds.push(id);
    } else {
      skipped += 1;
    }
  }
  let autoPublished = 0;
  if (source.auto_publish && newItemIds.length > 0) {
    for (const itemId of newItemIds.slice(0, 5)) {
      const published = publishNewsItemToFeed(itemId);
      if (published) autoPublished += 1;
    }
  }
  db.prepare(`
    UPDATE news_sources
    SET last_fetched_at = ?,
        last_status = 'ok',
        last_error = '',
        items_imported = items_imported + ?,
        updated_at = ?
    WHERE id = ?
  `).run(ts, imported, ts, source.id);
  if (imported > 0) {
    void dispatchN8nEvent("news.imported", {
      source_id: source.id,
      source_name: source.name,
      imported,
      fetched: entries.length,
      latest_title: entries[0]?.title ?? ""
    });
  }
  return {
    source: getNewsSourceById(source.id),
    fetched: entries.length,
    imported,
    skipped,
    autoPublished
  };
}
async function fetchAllEnabledNewsSources() {
  const sources = getAllNewsSources().filter((s) => s.enabled);
  const results = [];
  for (const source of sources) {
    const result = await fetchNewsSource(source.id);
    if (result) results.push(result);
  }
  return results;
}
var newsSchedulerStarted = false;
function startNewsScheduler() {
  if (newsSchedulerStarted) return;
  newsSchedulerStarted = true;
  setInterval(() => {
    void fetchAllEnabledNewsSources().catch((err) => {
      console.error("News scheduler tick failed:", err);
    });
  }, 15 * 60 * 1e3).unref?.();
}

// server/seo.ts
function escapeHtml(value) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}
function serializeJsonLd(data) {
  return JSON.stringify(data).replaceAll("<", "\\u003c").replaceAll(">", "\\u003e").replaceAll("&", "\\u0026").replaceAll("\u2028", "\\u2028").replaceAll("\u2029", "\\u2029");
}
function formatIsoDuration(seconds) {
  const safe = Math.max(0, Math.floor(seconds || 180));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `PT${mins}M${secs}S`;
}
function getBaseOrigin(req) {
  const configured = process.env.APP_URL?.trim();
  if (configured) {
    try {
      return new URL(configured).origin;
    } catch {
    }
  }
  const proto = req.protocol === "https" || req.headers["x-forwarded-proto"] === "https" ? "https" : "http";
  const host = String(req.headers["x-forwarded-host"] || req.get("host") || "localhost:3000").split(",")[0].trim();
  return `${proto}://${host}`;
}
function toAbsoluteUrl(origin, maybeRelative) {
  if (!maybeRelative) return "";
  if (maybeRelative.startsWith("http://") || maybeRelative.startsWith("https://")) {
    return maybeRelative;
  }
  if (maybeRelative.startsWith("/")) return `${origin}${maybeRelative}`;
  return "";
}
function buildSeoPayloadForRequest(req) {
  const origin = getBaseOrigin(req);
  const pathname = req.path || "/";
  const newsMatch = pathname.match(/^\/news\/([a-z0-9-]+)\/?$/i);
  const storySlug = newsMatch?.[1]?.toLowerCase() || (typeof req.query.story === "string" ? req.query.story.trim().toLowerCase() : "");
  if (storySlug) {
    const post = getPostBySlug(storySlug);
    if (post && post.status === "published") {
      const title = post.seo_title || `${post.title} | Jacobi Music TV`;
      const description = post.seo_description || post.excerpt || `Read "${post.title}" in the Jacobi Music TV Newsroom.`;
      const keywords = post.seo_keywords || [post.category, ...post.tags, "Jacobi Music TV"].join(", ");
      const canonicalUrl = `${origin}/news?story=${encodeURIComponent(post.slug)}`;
      const coverAbs = post.cover_url ? toAbsoluteUrl(origin, post.cover_url) : void 0;
      return {
        title,
        description,
        keywords,
        canonicalUrl,
        ogType: "article",
        ogImage: coverAbs,
        jsonLd: {
          "@context": "https://schema.org",
          "@type": "NewsArticle",
          headline: post.title,
          description,
          articleSection: post.category,
          keywords: post.tags.join(", "),
          datePublished: post.published_at || post.created_at,
          dateModified: post.updated_at,
          mainEntityOfPage: canonicalUrl,
          ...coverAbs ? { image: [coverAbs] } : {},
          publisher: {
            "@type": "Organization",
            name: "Jacobi Music TV"
          }
        }
      };
    }
  }
  if (pathname === "/guide" || pathname === "/guide/") {
    return {
      title: "TV Guide & Broadcast Schedule \u2014 Jacobi Music TV",
      description: "Explore all Jacobi Music TV live channels, show rundowns, and daily host broadcast schedules.",
      canonicalUrl: `${origin}/guide`,
      ogType: "website"
    };
  }
  if (pathname === "/news" || pathname === "/news/") {
    return {
      title: "News \u2014 Jacobi Music TV",
      description: "Read the latest music news, artist features, chart updates, and studio stories on Jacobi Music TV.",
      canonicalUrl: `${origin}/news`,
      ogType: "website"
    };
  }
  if (pathname === "/backstage" || pathname === "/backstage/") {
    return {
      title: "Backstage \u2014 Inside Studio A | Jacobi Music TV",
      description: "Go behind the scenes inside Studio A with our production cue sheet, control room photos, and songwriter room sessions.",
      canonicalUrl: `${origin}/backstage`,
      ogType: "website"
    };
  }
  if (pathname === "/crew" || pathname === "/crew/") {
    const hosts = getAllHosts();
    return {
      title: "Hosts & Studio Crew \u2014 Jacobi Music TV",
      description: `Meet the ${hosts.length} hosts and producers behind Jacobi Music TV live broadcasts.`,
      canonicalUrl: `${origin}/crew`,
      ogType: "website"
    };
  }
  const crewProfileMatch = pathname.match(/^\/crew\/([a-z0-9_-]+)\/?$/i);
  if (crewProfileMatch) {
    const host = getHostBySlug(crewProfileMatch[1]);
    if (host) {
      const sameAs = Object.values(host.social_links || {}).filter(
        (v) => typeof v === "string" && v.trim().length > 0
      );
      const imageUrl = host.avatar_url ? host.avatar_url.startsWith("http") ? host.avatar_url : `${origin}${host.avatar_url}` : void 0;
      return {
        title: `${host.name} \u2014 ${host.role} | Jacobi Music TV`,
        description: host.bio || host.full_bio.slice(0, 160) || `${host.name} at Jacobi Music TV.`,
        canonicalUrl: `${origin}/crew/${encodeURIComponent(host.slug)}`,
        ogType: "profile",
        ogImage: imageUrl,
        jsonLd: {
          "@context": "https://schema.org",
          "@type": "Person",
          name: host.name,
          jobTitle: host.role,
          description: host.bio,
          url: `${origin}/crew/${encodeURIComponent(host.slug)}`,
          ...imageUrl ? { image: imageUrl } : {},
          worksFor: { "@type": "Organization", name: "Jacobi Music TV", url: origin },
          ...sameAs.length > 0 ? { sameAs } : {}
        }
      };
    }
  }
  if (pathname === "/chat" || pathname === "/chat/") {
    return {
      title: "Live Viewer Chat & Voting \u2014 Jacobi Music TV",
      description: "Join the Jacobi Music TV community chat, react live, and vote for Top 100 tracks.",
      canonicalUrl: `${origin}/chat`,
      ogType: "website"
    };
  }
  if (pathname === "/sitemap" || pathname === "/sitemap/") {
    return {
      title: "Sitemap \u2014 Jacobi Music TV",
      description: "Explore every page and section of Jacobi Music TV organized cleanly into 8 boxes.",
      canonicalUrl: `${origin}/sitemap`,
      ogType: "website"
    };
  }
  if (pathname === "/signup" || pathname === "/signup/") {
    return {
      title: "Create Account \u2014 Jacobi Music TV",
      description: "Sign up for a free Jacobi Music TV account to vote on the Top 100 chart and manage your profile.",
      canonicalUrl: `${origin}/signup`,
      ogType: "website"
    };
  }
  if (pathname === "/login" || pathname === "/login/") {
    return {
      title: "Sign In \u2014 Jacobi Music TV",
      description: "Sign in to your Jacobi Music TV member account to vote on tracks and join the community.",
      canonicalUrl: `${origin}/login`,
      ogType: "website"
    };
  }
  if (pathname === "/account" || pathname === "/account/") {
    return {
      title: "My Account \u2014 Jacobi Music TV",
      description: "Manage your Jacobi Music TV member profile and password settings.",
      canonicalUrl: `${origin}/account`,
      ogType: "website"
    };
  }
  if (pathname === "/chart" || pathname === "/chart/") {
    const chart = getChartSnapshot({ limit: 100 });
    const topLeader = chart.entries[0];
    const description = topLeader ? `Vote on the Jacobi Music TV Top 100 Chart (${chart.week_id}). Currently #1: ${topLeader.track.title} by ${topLeader.track.artist}. Weekly rankings, peak positions, and live listener votes.` : `Vote on the official Jacobi Music TV Top 100 Music Chart. Weekly rankings, peak positions, and live listener votes.`;
    const itemList = {
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: `Jacobi Music TV Top 100 Chart \u2014 ${chart.week_id}`,
      description,
      url: `${origin}/chart`,
      itemListOrder: "https://schema.org/ItemListOrderAscending",
      numberOfItems: chart.entries.length,
      itemListElement: chart.entries.map((entry) => ({
        "@type": "ListItem",
        position: entry.rank,
        url: `${origin}/track/${entry.track.slug}`,
        item: {
          "@type": "MusicRecording",
          name: entry.track.title,
          url: `${origin}/track/${entry.track.slug}`,
          genre: entry.track.genre,
          duration: formatIsoDuration(entry.track.duration),
          ...entry.track.cover_url ? { image: toAbsoluteUrl(origin, entry.track.cover_url) } : {},
          byArtist: {
            "@type": "MusicGroup",
            name: entry.track.artist
          },
          interactionStatistic: {
            "@type": "InteractionCounter",
            interactionType: "https://schema.org/LikeAction",
            userInteractionCount: entry.votes
          }
        }
      }))
    };
    return {
      title: `Top 100 Music Chart (${chart.week_id}) \u2014 Jacobi Music TV`,
      description,
      canonicalUrl: `${origin}/chart`,
      ogType: "website",
      ogImage: topLeader?.track.cover_url ? toAbsoluteUrl(origin, topLeader.track.cover_url) : void 0,
      jsonLd: itemList
    };
  }
  const trackMatch = pathname.match(/^\/track\/([a-z0-9-]+)\/?$/i);
  if (trackMatch) {
    const slug = trackMatch[1].toLowerCase();
    const detail = getTrackDetailBySlug(slug);
    if (detail) {
      const rankLabel = detail.rank ? `#${detail.rank}` : "Unranked";
      const peakLabel = detail.peak_rank ? `#${detail.peak_rank}` : "\u2014";
      const description = `${detail.track.title} by ${detail.track.artist} \u2014 Currently ${rankLabel} (Peak ${peakLabel}, ${detail.weeks_on_chart} ${detail.weeks_on_chart === 1 ? "week" : "weeks"} on chart, ${detail.votes} votes) on the Jacobi Music TV Top 100.`;
      const coverAbs = detail.track.cover_url ? toAbsoluteUrl(origin, detail.track.cover_url) : void 0;
      const musicRecording = {
        "@context": "https://schema.org",
        "@type": "MusicRecording",
        name: detail.track.title,
        url: `${origin}/track/${detail.track.slug}`,
        genre: detail.track.genre,
        duration: formatIsoDuration(detail.track.duration),
        ...coverAbs ? { image: coverAbs } : {},
        byArtist: {
          "@type": "MusicGroup",
          name: detail.track.artist
        },
        inPlaylist: {
          "@type": "MusicPlaylist",
          name: `Jacobi Music TV Top 100 Chart \u2014 ${detail.current_week_id}`,
          url: `${origin}/chart`
        },
        interactionStatistic: {
          "@type": "InteractionCounter",
          interactionType: "https://schema.org/LikeAction",
          userInteractionCount: detail.votes
        }
      };
      return {
        title: `${detail.track.title} \u2014 ${detail.track.artist} (${rankLabel}) | Jacobi Music TV`,
        description,
        canonicalUrl: `${origin}/track/${detail.track.slug}`,
        ogType: "music.song",
        ogImage: coverAbs,
        jsonLd: musicRecording
      };
    }
  }
  return {
    title: "Jacobi Music TV \u2014 24/7 Online Music TV Station",
    description: "Watch Jacobi Music TV live across Studio A, Top 100 TV, Newsdesk 24/7, and Backstage. Browse the TV guide, meet the hosts, and vote on the Top 100 chart.",
    keywords: "Jacobi Music TV, online music TV station, live TV studio, TV guide, Top 100 chart, music news, Copenhagen music, backstage",
    canonicalUrl: `${origin}${pathname === "/" ? "" : pathname}`,
    ogType: "website"
  };
}
function injectSeoIntoHtml(html, req) {
  const seo = buildSeoPayloadForRequest(req);
  const safeTitle = escapeHtml(seo.title);
  const safeDesc = escapeHtml(seo.description);
  const safeCanonical = escapeHtml(seo.canonicalUrl);
  const safeOgType = escapeHtml(seo.ogType);
  let nextHtml = html;
  nextHtml = nextHtml.replace(/<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`);
  nextHtml = nextHtml.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="description" content="${safeDesc}" />`
  );
  if (seo.keywords) {
    const safeKw = escapeHtml(seo.keywords);
    if (/<meta\s+name="keywords"/i.test(nextHtml)) {
      nextHtml = nextHtml.replace(
        /<meta\s+name="keywords"\s+content="[^"]*"\s*\/?>/i,
        `<meta name="keywords" content="${safeKw}" />`
      );
    }
  }
  nextHtml = nextHtml.replace(
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:title" content="${safeTitle}" />`
  );
  nextHtml = nextHtml.replace(
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:description" content="${safeDesc}" />`
  );
  nextHtml = nextHtml.replace(
    /<meta\s+property="og:type"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:type" content="${safeOgType}" />`
  );
  nextHtml = nextHtml.replace(
    /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:title" content="${safeTitle}" />`
  );
  nextHtml = nextHtml.replace(
    /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:description" content="${safeDesc}" />`
  );
  const extraHeadTags = [
    `<link rel="canonical" href="${safeCanonical}" />`,
    `<meta property="og:url" content="${safeCanonical}" />`
  ];
  if (seo.ogImage) {
    const safeImg = escapeHtml(seo.ogImage);
    extraHeadTags.push(`<meta property="og:image" content="${safeImg}" />`);
    extraHeadTags.push(`<meta name="twitter:image" content="${safeImg}" />`);
  }
  if (seo.jsonLd) {
    if (/<script[^>]*type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/i.test(nextHtml)) {
      nextHtml = nextHtml.replace(
        /<script[^>]*type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/i,
        `<script id="ssr-json-ld" type="application/ld+json">${serializeJsonLd(seo.jsonLd)}</script>`
      );
    } else {
      extraHeadTags.push(
        `<script id="ssr-json-ld" type="application/ld+json">${serializeJsonLd(seo.jsonLd)}</script>`
      );
    }
  }
  return nextHtml.replace("</head>", `    ${extraHeadTags.join("\n    ")}
  </head>`);
}
function buildSitemapXml(req) {
  const origin = getBaseOrigin(req);
  const posts = getAllPosts({ status: "published", limit: 200 });
  const chart = getChartSnapshot({ limit: 100 });
  const urls = [
    { loc: `${origin}/`, priority: "1.0" },
    { loc: `${origin}/guide`, priority: "0.9" },
    { loc: `${origin}/news`, priority: "0.9" },
    { loc: `${origin}/chart`, priority: "0.9" },
    { loc: `${origin}/backstage`, priority: "0.8" },
    { loc: `${origin}/crew`, priority: "0.7" },
    { loc: `${origin}/chat`, priority: "0.7" },
    { loc: `${origin}/sitemap`, priority: "0.6" }
  ];
  for (const host of getAllHosts()) {
    urls.push({
      loc: `${origin}/crew/${encodeURIComponent(host.slug)}`,
      lastmod: (host.updated_at || host.created_at).slice(0, 10),
      priority: "0.7"
    });
  }
  for (const post of posts) {
    urls.push({
      loc: `${origin}/news?story=${encodeURIComponent(post.slug)}`,
      lastmod: (post.updated_at || post.published_at || post.created_at).slice(0, 10),
      priority: "0.8"
    });
  }
  for (const entry of chart.entries) {
    urls.push({
      loc: `${origin}/track/${encodeURIComponent(entry.track.slug)}`,
      priority: "0.7"
    });
  }
  const rows = urls.map(
    (u) => `  <url>
    <loc>${escapeHtml(u.loc)}</loc>${u.lastmod ? `
    <lastmod>${escapeHtml(u.lastmod)}</lastmod>` : ""}
    <priority>${u.priority}</priority>
  </url>`
  ).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${rows}
</urlset>`;
}

// server/postMatrix.ts
var MATRIX_PILLARS = [
  {
    id: "news_chart",
    label: "News & Chart",
    description: "25% authority \u2014 Top 100 movers, breaking releases & industry flashes",
    categories: ["News", "Chart"],
    target: 25
  },
  {
    id: "artist_broadcast",
    label: "Artists & Broadcast",
    description: "50% editorial value \u2014 spotlights, sessions, show promos & host picks",
    categories: ["Artist", "Broadcast"],
    target: 50
  },
  {
    id: "social_studio",
    label: "Social & Studio",
    description: "25% community \u2014 polls, Q&As, listener shoutouts & behind-the-scenes",
    categories: ["Social", "Studio"],
    target: 25
  }
];
function nowIso2() {
  return (/* @__PURE__ */ new Date()).toISOString();
}
function getPostMatrixStats() {
  const allPosts = getAllPosts({ limit: 500 });
  const pillars = MATRIX_PILLARS.map((spec) => {
    const matching = allPosts.filter((p) => spec.categories.includes(p.category));
    const published = matching.filter((p) => p.status === "published").length;
    const scheduled = matching.filter((p) => p.status === "scheduled").length;
    const draft = matching.filter((p) => p.status === "draft").length;
    return {
      id: spec.id,
      label: spec.label,
      description: spec.description,
      categories: spec.categories,
      target: spec.target,
      count: matching.length,
      published,
      scheduled,
      draft,
      percent: Math.round(matching.length / spec.target * 100)
    };
  });
  const relevant = allPosts.filter((p) => p.status !== "archived");
  return {
    total: relevant.length,
    target: 100,
    published: relevant.filter((p) => p.status === "published").length,
    scheduled: relevant.filter((p) => p.status === "scheduled").length,
    draft: relevant.filter((p) => p.status === "draft").length,
    pillars
  };
}
function buildNewsChartSeeds(tracks, hosts, showId) {
  const templates = [
    {
      cat: "Chart",
      channels: ["web", "instagram", "discord"],
      title: (a, t, _g, n) => `Top 100 Mover #${n}: "${t}" by ${a}`,
      excerpt: (a, t, g) => `${a}'s ${g} single "${t}" is climbing fast in listener votes this week.`,
      body: (a, t, g) => `"${t}" by ${a} keeps building momentum on the Jacobi Music TV Top 100. Fans in the ${g} lane have pushed it into a spotlight slot for tonight's live rundown.

Cast your vote on the Chart page to keep it rising before the weekly rollover.`
    },
    {
      cat: "News",
      channels: ["web", "newsletter", "discord"],
      title: (a, t, g) => `Industry Pulse: Why ${g} listeners are discovering ${a}`,
      excerpt: (a, t, g) => `From late-night radio spins to live sessions, "${t}" captures the new ${g} wave.`,
      body: (a, t, g) => `Independent ${g} releases are seeing stronger replay rates this quarter, and ${a} is right at the center of the conversation with "${t}".

Our newsroom is tracking how live studio premieres translate directly into chart momentum.`
    },
    {
      cat: "Chart",
      channels: ["web", "tiktok", "instagram"],
      title: (_a, t, g, n) => `Genre Watch (${g}): ${t} leads round ${n}`,
      excerpt: (a, t, g) => `Inside the numbers behind "${t}" by ${a} in the ${g} rankings.`,
      body: (a, t, g) => `Every verified listener gets one vote per track, making the ${g} leaderboard a pure snapshot of fan passion. "${t}" by ${a} continues to hold strong attention across sessions.

Check the full Top 100 breakdown and open the track page for its week-by-week history.`
    },
    {
      cat: "News",
      channels: ["web", "instagram"],
      title: (a, t) => `Release Radar: Fresh spin alert for "${t}"`,
      excerpt: (a, t, g) => `Studio A adds ${a}'s ${g} cut "${t}" to the headline rotation.`,
      body: (a, t, g) => `Fresh out of the release queue: "${t}" from ${a} brings crisp ${g} production tailored for our live broadcast wall.

Tune in during the evening show for full host commentary and live viewer chat.`
    }
  ];
  const seeds = [];
  for (let i = 0; i < 28; i++) {
    const tr = tracks[i % Math.max(tracks.length, 1)];
    const host = hosts[i % Math.max(hosts.length, 1)];
    const tpl = templates[i % templates.length];
    const artist = tr?.artist ?? "Studio Artist";
    const title = tr?.title ?? `Session Track ${i + 1}`;
    const genre = tr?.genre ?? "Indie Pop";
    seeds.push({
      title: tpl.title(artist, title, genre, i + 1),
      excerpt: tpl.excerpt(artist, title, genre),
      body: tpl.body(artist, title, genre),
      category: tpl.cat,
      channels: tpl.channels,
      hostId: host?.id ?? null,
      showId,
      coverUrl: tr?.cover_url ?? ""
    });
  }
  return seeds;
}
function buildArtistBroadcastSeeds(tracks, hosts, showId, showTitle) {
  const angles = [
    {
      cat: "Artist",
      channels: ["web", "instagram", "youtube"],
      title: (a, t) => `Artist Spotlight: ${a} on making "${t}"`,
      excerpt: (a, t, _h, g) => `Inside the songwriting, textures, and late-night takes behind ${a}'s ${g} standout "${t}".`,
      body: (a, t, h, g) => `${h} sits down with the story behind "${t}" \u2014 exploring how ${a} shaped the groove, vocal phrasing, and dynamic build that defines this ${g} release.

Listen to the full track in the studio player and tell us your favorite moment in live chat.`
    },
    {
      cat: "Broadcast",
      channels: ["web", "youtube", "discord"],
      title: (a, t, h) => `On-Air Replay: ${h} introduces "${t}" by ${a}`,
      excerpt: (a, t, h) => `Revisit one of the standout segments from ${h} featuring ${a}'s "${t}".`,
      body: (a, t, h, g, st) => `Featured during ${st}, ${h} queued up "${t}" by ${a} with a full on-air breakdown of what makes its ${g} arrangement shine on studio monitors.

Catch the next live broadcast straight from Studio A.`
    },
    {
      cat: "Artist",
      channels: ["web", "tiktok", "instagram"],
      title: (a, _t, _h, n) => `Studio Session #${n}: ${a} uncut`,
      excerpt: (a, t, _h, g) => `Raw live-room energy from ${a} showcasing the heart of "${t}" (${g}).`,
      body: (a, t, h, g) => `Stripped back to the essentials, ${a} proves why "${t}" hits just as hard with minimal layers. Hosted by ${h}, this ${g} session highlights pure musicianship.

Share this clip with a friend who loves discovering real studio performances.`
    },
    {
      cat: "Broadcast",
      channels: ["web", "newsletter", "instagram"],
      title: (_a, t, h, n) => `Show Rundown #${n}: Tonight's pick is "${t}"`,
      excerpt: (a, t, h) => `${h} builds the evening arc around "${t}" by ${a}.`,
      body: (a, t, h, g, st) => `Every episode of ${st} tells a musical story from opening intro to closing sign-off. For this rundown, ${h} places "${t}" by ${a} as the centerpiece ${g} moment.

Join live and drop your track requests in chat.`
    },
    {
      cat: "Artist",
      channels: ["web", "instagram"],
      title: (a, t) => `First Listen Notes: Decoding "${t}"`,
      excerpt: (a, t, _h, g) => `Three production details you might have missed in ${a}'s ${g} gem "${t}".`,
      body: (a, t, h, g) => `From subtle stereo ambience to the transition into the chorus, "${t}" rewards repeat listens. ${h} breaks down three sonic highlights from ${a}'s ${g} catalog.

Head to the track page to check its current Top 100 rank.`
    }
  ];
  const seeds = [];
  for (let i = 0; i < 55; i++) {
    const tr = tracks[i % Math.max(tracks.length, 1)];
    const host = hosts[(i + 1) % Math.max(hosts.length, 1)];
    const angle = angles[i % angles.length];
    const artist = tr?.artist ?? "Jacobi Artist";
    const title = tr?.title ?? `Live Session ${i + 1}`;
    const genre = tr?.genre ?? "Pop";
    const hostName = host?.name ?? "Studio Host";
    seeds.push({
      title: angle.title(artist, title, hostName, i + 1),
      excerpt: angle.excerpt(artist, title, hostName, genre),
      body: angle.body(artist, title, hostName, genre, showTitle),
      category: angle.cat,
      channels: angle.channels,
      hostId: host?.id ?? null,
      showId,
      coverUrl: tr?.cover_url ?? ""
    });
  }
  return seeds;
}
function buildSocialStudioSeeds(tracks, hosts, showId) {
  const formats = [
    {
      cat: "Social",
      channels: ["web", "instagram", "tiktok", "discord"],
      title: (a, t, _h, n) => `Listener Poll #${n}: Should "${t}" headline Friday?`,
      excerpt: (a, t) => `Vote yes or drop another request for ${a}'s "${t}" in the live chat!`,
      body: (a, t, h) => `${h} wants the studio community to decide! Should we open Friday's evening broadcast with "${t}" by ${a}, or save it for the peak chart slot?

Drop your vote in live chat or on the Top 100 chart page.`
    },
    {
      cat: "Studio",
      channels: ["web", "instagram"],
      title: (_a, _t, h, n) => `Inside Studio A #${n}: Soundcheck with ${h}`,
      excerpt: (_a, t, h) => `Quick desk check and lighting prep with ${h} before rolling "${t}".`,
      body: (a, t, h) => `Ten minutes to air: faders checked, LED wall synced, and ${h} is rehearsing the intro into "${t}" by ${a}.

That's the magic of live virtual television \u2014 fast, warm, and built around real music.`
    },
    {
      cat: "Social",
      channels: ["web", "discord", "tiktok"],
      title: (_a, t, _h, n) => `Fan Shoutout #${n}: Top reactions to "${t}"`,
      excerpt: (a, t) => `Thank you to everyone cheering for ${a}'s "${t}" in live chat!`,
      body: (a, t, h) => `The live reactions kept rolling in while "${t}" by ${a} spun on air. ${h} collected the best community vibes to kick off our next show.

Keep reacting during the stream \u2014 you might spot your shoutout on the feed.`
    },
    {
      cat: "Studio",
      channels: ["web", "newsletter", "discord"],
      title: (_a, _t, h, n) => `Crew Note #${n}: ${h}'s 3-track warm-up list`,
      excerpt: (a, t, h) => `${h} shares what's playing in the headphones before going live \u2014 starting with "${t}".`,
      body: (a, t, h) => `Before every broadcast, the crew shares a quick energy reset. Today ${h} kicks off the room with "${t}" by ${a} for instant focus and warmth.

What track gets you ready for the weekend? Tell us in chat.`
    }
  ];
  const seeds = [];
  for (let i = 0; i < 28; i++) {
    const tr = tracks[(i + 2) % Math.max(tracks.length, 1)];
    const host = hosts[(i + 3) % Math.max(hosts.length, 1)];
    const fmt = formats[i % formats.length];
    const artist = tr?.artist ?? "Jacobi Crew";
    const title = tr?.title ?? `Studio Mix ${i + 1}`;
    const hostName = host?.name ?? "Studio Crew";
    seeds.push({
      title: fmt.title(artist, title, hostName, i + 1),
      excerpt: fmt.excerpt(artist, title, hostName),
      body: fmt.body(artist, title, hostName),
      category: fmt.cat,
      channels: fmt.channels,
      hostId: host?.id ?? null,
      showId,
      coverUrl: tr?.cover_url ?? ""
    });
  }
  return seeds;
}
function setupPostMatrix255025() {
  const tracks = getAllTracks();
  const hosts = getAllHosts();
  const shows = getAllShows();
  const showId = shows[0]?.id ?? null;
  const showTitle = shows[0]?.title ?? "Jacobi Music TV";
  const currentStats = getPostMatrixStats();
  const existingTitles = new Set(
    getAllPosts({ limit: 500 }).map((p) => p.title.trim().toLowerCase())
  );
  const pools = {
    news_chart: buildNewsChartSeeds(tracks, hosts, showId),
    artist_broadcast: buildArtistBroadcastSeeds(tracks, hosts, showId, showTitle),
    social_studio: buildSocialStudioSeeds(tracks, hosts, showId)
  };
  const insertStmt = db.prepare(`
    INSERT INTO posts (
      id, title, slug, excerpt, body, category, channels, status,
      host_id, show_id, cover_url, external_source, source_url, scheduled_for, published_at,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'matrix_25_50_25', '', ?, NULL, ?, ?)
  `);
  const ts = nowIso2();
  const baseScheduleMs = Date.now() + 3 * 60 * 60 * 1e3;
  let created = 0;
  const tx = db.transaction(() => {
    let scheduledCounter = 0;
    for (const pillar of currentStats.pillars) {
      const needed = Math.max(0, pillar.target - pillar.count);
      if (needed === 0) continue;
      const candidates = pools[pillar.id];
      let addedForPillar = 0;
      for (let i = 0; i < candidates.length && addedForPillar < needed; i++) {
        const seed = candidates[i];
        const key = seed.title.trim().toLowerCase();
        if (existingTitles.has(key)) continue;
        existingTitles.add(key);
        const shouldSchedule = scheduledCounter < 24 && addedForPillar < 8;
        const status = shouldSchedule ? "scheduled" : "draft";
        const scheduledFor = shouldSchedule ? new Date(baseScheduleMs + scheduledCounter * 6 * 60 * 60 * 1e3).toISOString() : null;
        if (shouldSchedule) scheduledCounter += 1;
        const id = createId("post");
        const slug = ensureUniquePostSlug(seed.title);
        insertStmt.run(
          id,
          seed.title.slice(0, 160),
          slug,
          seed.excerpt.slice(0, 400),
          seed.body.slice(0, 2e4),
          seed.category,
          JSON.stringify(seed.channels),
          status,
          seed.hostId,
          seed.showId,
          seed.coverUrl,
          scheduledFor,
          ts,
          ts
        );
        addedForPillar += 1;
        created += 1;
      }
    }
  });
  tx();
  return { created, stats: getPostMatrixStats() };
}
function scheduleMatrixDrafts(options) {
  const postsPerDay = Math.min(Math.max(Number(options?.postsPerDay ?? 2) || 2, 1), 6);
  const intervalHours = Math.max(2, Math.floor(24 / postsPerDay));
  const drafts = getAllPosts({ status: "draft", limit: 300 });
  const nc = drafts.filter((p) => p.category === "News" || p.category === "Chart");
  const ab = drafts.filter((p) => p.category === "Artist" || p.category === "Broadcast");
  const ss = drafts.filter((p) => p.category === "Social" || p.category === "Studio");
  const ordered = [];
  let guard = 0;
  while ((nc.length > 0 || ab.length > 0 || ss.length > 0) && guard < 400) {
    guard += 1;
    if (nc.length > 0) ordered.push(nc.shift());
    if (ab.length > 0) ordered.push(ab.shift());
    if (ab.length > 0) ordered.push(ab.shift());
    if (ss.length > 0) ordered.push(ss.shift());
  }
  const updateStmt = db.prepare(
    "UPDATE posts SET status = 'scheduled', scheduled_for = ?, updated_at = ? WHERE id = ? AND status = 'draft'"
  );
  const latestRow = db.prepare("SELECT MAX(scheduled_for) AS latest FROM posts WHERE status = 'scheduled'").get();
  const latestMs = latestRow?.latest ? new Date(latestRow.latest).getTime() : 0;
  const startMs = Math.max(Date.now() + 2 * 60 * 60 * 1e3, latestMs + intervalHours * 60 * 60 * 1e3);
  const ts = nowIso2();
  let scheduledCount = 0;
  const tx = db.transaction(() => {
    ordered.forEach((post, idx) => {
      const slotIso = new Date(startMs + idx * intervalHours * 60 * 60 * 1e3).toISOString();
      const info = updateStmt.run(slotIso, ts, post.id);
      if (info.changes > 0) scheduledCount += 1;
    });
  });
  tx();
  return { scheduledCount, stats: getPostMatrixStats() };
}

// server/workflows.ts
import crypto6 from "node:crypto";

// server/social.ts
import crypto5 from "node:crypto";
import fs3 from "node:fs";
import path3 from "node:path";
import { GoogleGenAI as GoogleGenAI2 } from "@google/genai";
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
var ALL_SOCIAL_PLATFORMS = [
  "instagram",
  "facebook",
  "linkedin",
  "x",
  "tiktok",
  "youtube"
];
var SOCIAL_OAUTH_CALLBACK_PATH = "/auth/social/callback";
var SOCIAL_STATE_COOKIE_NAME = "social_oauth_state_nonce";
var PLATFORM_META = {
  instagram: {
    label: "Instagram",
    maxCaptionLength: 2200,
    supportsVideo: true,
    supportsImage: true,
    requiredEnvVars: ["META_APP_ID", "META_APP_SECRET"]
  },
  facebook: {
    label: "Facebook",
    maxCaptionLength: 5e3,
    supportsVideo: true,
    supportsImage: true,
    requiredEnvVars: ["META_APP_ID", "META_APP_SECRET"]
  },
  linkedin: {
    label: "LinkedIn",
    maxCaptionLength: 3e3,
    supportsVideo: true,
    supportsImage: true,
    requiredEnvVars: ["LINKEDIN_CLIENT_ID", "LINKEDIN_CLIENT_SECRET"]
  },
  x: {
    label: "X (Twitter)",
    maxCaptionLength: 280,
    supportsVideo: false,
    supportsImage: false,
    requiredEnvVars: ["X_CLIENT_ID", "X_CLIENT_SECRET"]
  },
  tiktok: {
    label: "TikTok",
    maxCaptionLength: 2200,
    supportsVideo: true,
    supportsImage: false,
    requiredEnvVars: ["TIKTOK_CLIENT_KEY", "TIKTOK_CLIENT_SECRET"]
  },
  youtube: {
    label: "YouTube",
    maxCaptionLength: 5e3,
    supportsVideo: true,
    supportsImage: false,
    requiredEnvVars: ["YOUTUBE_CLIENT_ID", "YOUTUBE_CLIENT_SECRET"]
  }
};
function isSocialPlatform(val) {
  return ALL_SOCIAL_PLATFORMS.includes(val);
}
var globalCryptoStore = globalThis;
function getTokenEncryptionKey() {
  if (globalCryptoStore.__jacobiSocialTokenKey) {
    return globalCryptoStore.__jacobiSocialTokenKey;
  }
  const seed = process.env["SOCIAL_TOKEN_KEY"]?.trim() || process.env["SESSION_SECRET"]?.trim() || crypto5.randomBytes(32).toString("hex");
  const key = crypto5.createHash("sha256").update(seed, "utf8").digest();
  globalCryptoStore.__jacobiSocialTokenKey = key;
  return key;
}
function encryptToken(plaintext) {
  if (!plaintext) return "";
  const iv = crypto5.randomBytes(12);
  const cipher = crypto5.createCipheriv("aes-256-gcm", getTokenEncryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64url")}.${tag.toString("base64url")}.${encrypted.toString("base64url")}`;
}
function decryptToken(payload) {
  if (!payload || !payload.includes(".")) return "";
  const [ivB64, tagB64, dataB64] = payload.split(".");
  if (!ivB64 || !tagB64 || !dataB64) return "";
  try {
    const iv = Buffer.from(ivB64, "base64url");
    const tag = Buffer.from(tagB64, "base64url");
    const encrypted = Buffer.from(dataB64, "base64url");
    const decipher = crypto5.createDecipheriv("aes-256-gcm", getTokenEncryptionKey(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString("utf8");
  } catch {
    return "";
  }
}
function getAppUrl() {
  const raw = process.env["APP_URL"]?.trim() || "http://localhost:3000";
  return raw.replace(/\/+$/, "");
}
function getSocialCallbackUrl() {
  return `${getAppUrl()}${SOCIAL_OAUTH_CALLBACK_PATH}`;
}
function sha256Hex(value) {
  return crypto5.createHash("sha256").update(value, "utf8").digest("hex");
}
var globalOAuthStore = globalThis;
var pendingOAuthStates = globalOAuthStore.__jacobiSocialOAuthStates ??= /* @__PURE__ */ new Map();
var STATE_TTL_MS = 10 * 60 * 1e3;
var MAX_STATES = 500;
function isPlatformEnvConfigured(platform) {
  const vars = PLATFORM_META[platform].requiredEnvVars;
  return vars.every((v) => Boolean(process.env[v]?.trim()));
}
function generatePkcePair() {
  const verifier = crypto5.randomBytes(32).toString("base64url");
  const challenge = crypto5.createHash("sha256").update(verifier).digest("base64url");
  return { verifier, challenge };
}
function createSocialOAuthUrl(platform) {
  if (!isPlatformEnvConfigured(platform)) {
    const missing = PLATFORM_META[platform].requiredEnvVars.filter((v) => !process.env[v]?.trim());
    throw new Error(
      `Missing environment variable(s) in Settings > Secrets: ${missing.join(", ")}.`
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
  const state = crypto5.randomBytes(32).toString("hex");
  const nonce = crypto5.randomBytes(32).toString("hex");
  const pkce = generatePkcePair();
  const redirectUri = getSocialCallbackUrl();
  pendingOAuthStates.set(state, {
    platform,
    nonceHash: sha256Hex(nonce),
    codeVerifier: pkce.verifier,
    expiresAt: now + STATE_TTL_MS
  });
  if (platform === "youtube") {
    const params2 = new URLSearchParams({
      client_id: process.env["YOUTUBE_CLIENT_ID"].trim(),
      redirect_uri: redirectUri,
      response_type: "code",
      access_type: "offline",
      prompt: "consent",
      scope: [
        "https://www.googleapis.com/auth/youtube.upload",
        "https://www.googleapis.com/auth/youtube.readonly"
      ].join(" "),
      state
    });
    return { url: `https://accounts.google.com/o/oauth2/v2/auth?${params2}`, nonce };
  }
  if (platform === "instagram" || platform === "facebook") {
    const params2 = new URLSearchParams({
      client_id: process.env["META_APP_ID"].trim(),
      redirect_uri: redirectUri,
      response_type: "code",
      scope: platform === "instagram" ? "pages_show_list,pages_read_engagement,instagram_basic,instagram_content_publish" : "pages_show_list,pages_read_engagement,pages_manage_posts",
      state
    });
    return { url: `https://www.facebook.com/v21.0/dialog/oauth?${params2}`, nonce };
  }
  if (platform === "linkedin") {
    const params2 = new URLSearchParams({
      response_type: "code",
      client_id: process.env["LINKEDIN_CLIENT_ID"].trim(),
      redirect_uri: redirectUri,
      scope: "openid profile w_member_social",
      state
    });
    return { url: `https://www.linkedin.com/oauth/v2/authorization?${params2}`, nonce };
  }
  if (platform === "x") {
    const params2 = new URLSearchParams({
      response_type: "code",
      client_id: process.env["X_CLIENT_ID"].trim(),
      redirect_uri: redirectUri,
      scope: "tweet.read tweet.write users.read offline.access",
      state,
      code_challenge: pkce.challenge,
      code_challenge_method: "S256"
    });
    return { url: `https://twitter.com/i/oauth2/authorize?${params2}`, nonce };
  }
  const params = new URLSearchParams({
    client_key: process.env["TIKTOK_CLIENT_KEY"].trim(),
    response_type: "code",
    scope: "user.info.basic,video.publish,video.upload",
    redirect_uri: redirectUri,
    state,
    code_challenge: pkce.challenge,
    code_challenge_method: "S256"
  });
  return { url: `https://www.tiktok.com/v2/auth/authorize/?${params}`, nonce };
}
async function handleSocialOAuthCallback(input) {
  if (input.error) {
    return { ok: false, error: `Authorization declined: ${input.error}` };
  }
  if (!input.state || !input.cookieNonce || !input.code) {
    return { ok: false, error: "Missing OAuth state, nonce cookie, or authorization code." };
  }
  const entry = pendingOAuthStates.get(input.state);
  if (!entry) {
    return { ok: false, error: "OAuth state is invalid or expired. Please try connecting again." };
  }
  pendingOAuthStates.delete(input.state);
  if (entry.expiresAt <= Date.now()) {
    return { ok: false, error: "OAuth session expired. Please try again." };
  }
  const expectedBuf = Buffer.from(entry.nonceHash, "utf8");
  const actualBuf = Buffer.from(sha256Hex(input.cookieNonce), "utf8");
  if (expectedBuf.length !== actualBuf.length || !crypto5.timingSafeEqual(expectedBuf, actualBuf)) {
    return { ok: false, error: "OAuth browser verification failed (CSRF check)." };
  }
  const redirectUri = getSocialCallbackUrl();
  const { platform, codeVerifier } = entry;
  try {
    if (platform === "youtube") {
      const tokenRes2 = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          code: input.code,
          client_id: process.env["YOUTUBE_CLIENT_ID"].trim(),
          client_secret: process.env["YOUTUBE_CLIENT_SECRET"].trim(),
          redirect_uri: redirectUri,
          grant_type: "authorization_code"
        })
      });
      const tokenData2 = await tokenRes2.json().catch(() => ({}));
      if (!tokenRes2.ok || typeof tokenData2.access_token !== "string") {
        throw new Error(String(tokenData2.error_description || tokenData2.error || "YouTube token exchange failed."));
      }
      const accessToken2 = tokenData2.access_token;
      const refreshToken2 = typeof tokenData2.refresh_token === "string" ? tokenData2.refresh_token : "";
      const expiresAt2 = new Date(Date.now() + Number(tokenData2.expires_in || 3600) * 1e3).toISOString();
      let channelId = "";
      let channelTitle = "YouTube Channel";
      let customUrl = "";
      const chRes = await fetch(
        "https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true",
        { headers: { Authorization: `Bearer ${accessToken2}` } }
      );
      if (chRes.ok) {
        const chData = await chRes.json().catch(() => ({}));
        const item = chData.items?.[0];
        if (item) {
          channelId = item.id || "";
          channelTitle = item.snippet?.title || channelTitle;
          customUrl = item.snippet?.customUrl || "";
        }
      }
      saveSocialAccountTokens({
        platform: "youtube",
        authMode: "oauth",
        externalAccountId: channelId,
        accountName: channelTitle,
        accountHandle: customUrl,
        scopes: String(tokenData2.scope || ""),
        accessToken: accessToken2,
        refreshToken: refreshToken2,
        tokenExpiresAt: expiresAt2
      });
      return { ok: true, platform };
    }
    if (platform === "facebook" || platform === "instagram") {
      const tokenUrl = new URL("https://graph.facebook.com/v21.0/oauth/access_token");
      tokenUrl.searchParams.set("client_id", process.env["META_APP_ID"].trim());
      tokenUrl.searchParams.set("client_secret", process.env["META_APP_SECRET"].trim());
      tokenUrl.searchParams.set("redirect_uri", redirectUri);
      tokenUrl.searchParams.set("code", input.code);
      const tokenRes2 = await fetch(tokenUrl.toString());
      const tokenData2 = await tokenRes2.json().catch(() => ({}));
      if (!tokenRes2.ok || typeof tokenData2.access_token !== "string") {
        throw new Error(String(tokenData2.error?.message || "Meta token exchange failed."));
      }
      let accessToken2 = tokenData2.access_token;
      const expiresAt2 = new Date(Date.now() + Number(tokenData2.expires_in || 5184e3) * 1e3).toISOString();
      const llUrl = new URL("https://graph.facebook.com/v21.0/oauth/access_token");
      llUrl.searchParams.set("grant_type", "fb_exchange_token");
      llUrl.searchParams.set("client_id", process.env["META_APP_ID"].trim());
      llUrl.searchParams.set("client_secret", process.env["META_APP_SECRET"].trim());
      llUrl.searchParams.set("fb_exchange_token", accessToken2);
      const llRes = await fetch(llUrl.toString());
      if (llRes.ok) {
        const llData = await llRes.json().catch(() => ({}));
        if (typeof llData.access_token === "string") accessToken2 = llData.access_token;
      }
      const pagesRes = await fetch(
        `https://graph.facebook.com/v21.0/me/accounts?fields=id,name,access_token,instagram_business_account{id,username,name}&access_token=${encodeURIComponent(accessToken2)}`
      );
      const pagesData = await pagesRes.json().catch(() => ({}));
      const firstPage = pagesData.data?.[0];
      if (platform === "facebook" && firstPage?.id) {
        saveSocialAccountTokens({
          platform: "facebook",
          authMode: "oauth",
          externalAccountId: firstPage.id,
          accountName: firstPage.name || "Facebook Page",
          accountHandle: firstPage.name || "",
          scopes: "pages_manage_posts",
          accessToken: firstPage.access_token || accessToken2,
          refreshToken: "",
          tokenExpiresAt: expiresAt2
        });
      } else if (platform === "instagram" && firstPage?.instagram_business_account?.id) {
        const ig = firstPage.instagram_business_account;
        saveSocialAccountTokens({
          platform: "instagram",
          authMode: "oauth",
          externalAccountId: ig.id,
          accountName: ig.name || ig.username || "Instagram Business",
          accountHandle: ig.username ? `@${ig.username}` : "",
          scopes: "instagram_content_publish",
          accessToken: firstPage.access_token || accessToken2,
          refreshToken: "",
          tokenExpiresAt: expiresAt2
        });
      } else {
        saveSocialAccountTokens({
          platform,
          authMode: "oauth",
          externalAccountId: firstPage?.id || "",
          accountName: firstPage?.name || `Meta ${platform}`,
          accountHandle: "",
          scopes: "",
          accessToken: accessToken2,
          refreshToken: "",
          tokenExpiresAt: expiresAt2
        });
      }
      return { ok: true, platform };
    }
    if (platform === "linkedin") {
      const tokenRes2 = await fetch("https://www.linkedin.com/oauth/v2/accessToken", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          grant_type: "authorization_code",
          code: input.code,
          redirect_uri: redirectUri,
          client_id: process.env["LINKEDIN_CLIENT_ID"].trim(),
          client_secret: process.env["LINKEDIN_CLIENT_SECRET"].trim()
        })
      });
      const tokenData2 = await tokenRes2.json().catch(() => ({}));
      if (!tokenRes2.ok || typeof tokenData2.access_token !== "string") {
        throw new Error(String(tokenData2.error_description || "LinkedIn token exchange failed."));
      }
      const accessToken2 = tokenData2.access_token;
      const refreshToken2 = typeof tokenData2.refresh_token === "string" ? tokenData2.refresh_token : "";
      const expiresAt2 = new Date(Date.now() + Number(tokenData2.expires_in || 5184e3) * 1e3).toISOString();
      let personUrn = "";
      let displayName = "LinkedIn Member";
      const meRes = await fetch("https://api.linkedin.com/v2/userinfo", {
        headers: { Authorization: `Bearer ${accessToken2}` }
      });
      if (meRes.ok) {
        const me = await meRes.json().catch(() => ({}));
        if (typeof me.sub === "string") personUrn = `urn:li:person:${me.sub}`;
        if (typeof me.name === "string") displayName = me.name;
      }
      saveSocialAccountTokens({
        platform: "linkedin",
        authMode: "oauth",
        externalAccountId: personUrn,
        accountName: displayName,
        accountHandle: "",
        scopes: String(tokenData2.scope || ""),
        accessToken: accessToken2,
        refreshToken: refreshToken2,
        tokenExpiresAt: expiresAt2
      });
      return { ok: true, platform };
    }
    if (platform === "x") {
      const basicAuth = Buffer.from(
        `${process.env["X_CLIENT_ID"].trim()}:${process.env["X_CLIENT_SECRET"].trim()}`
      ).toString("base64");
      const tokenRes2 = await fetch("https://api.twitter.com/2/oauth2/token", {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          Authorization: `Basic ${basicAuth}`
        },
        body: new URLSearchParams({
          code: input.code,
          grant_type: "authorization_code",
          redirect_uri: redirectUri,
          code_verifier: codeVerifier
        })
      });
      const tokenData2 = await tokenRes2.json().catch(() => ({}));
      if (!tokenRes2.ok || typeof tokenData2.access_token !== "string") {
        throw new Error(String(tokenData2.error_description || "X token exchange failed."));
      }
      const accessToken2 = tokenData2.access_token;
      const refreshToken2 = typeof tokenData2.refresh_token === "string" ? tokenData2.refresh_token : "";
      const expiresAt2 = new Date(Date.now() + Number(tokenData2.expires_in || 7200) * 1e3).toISOString();
      let xId = "";
      let xName = "X Account";
      let xHandle = "";
      const meRes = await fetch("https://api.twitter.com/2/users/me", {
        headers: { Authorization: `Bearer ${accessToken2}` }
      });
      if (meRes.ok) {
        const meData = await meRes.json().catch(() => ({}));
        if (meData.data) {
          xId = meData.data.id || "";
          xName = meData.data.name || xName;
          xHandle = meData.data.username ? `@${meData.data.username}` : "";
        }
      }
      saveSocialAccountTokens({
        platform: "x",
        authMode: "oauth",
        externalAccountId: xId,
        accountName: xName,
        accountHandle: xHandle,
        scopes: String(tokenData2.scope || ""),
        accessToken: accessToken2,
        refreshToken: refreshToken2,
        tokenExpiresAt: expiresAt2
      });
      return { ok: true, platform };
    }
    const tokenRes = await fetch("https://open.tiktokapis.com/v2/oauth/token/", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_key: process.env["TIKTOK_CLIENT_KEY"].trim(),
        client_secret: process.env["TIKTOK_CLIENT_SECRET"].trim(),
        code: input.code,
        grant_type: "authorization_code",
        redirect_uri: redirectUri,
        code_verifier: codeVerifier
      })
    });
    const tokenData = await tokenRes.json().catch(() => ({}));
    if (!tokenRes.ok || typeof tokenData.access_token !== "string") {
      throw new Error(String(tokenData.error_description || "TikTok token exchange failed."));
    }
    const accessToken = tokenData.access_token;
    const refreshToken = typeof tokenData.refresh_token === "string" ? tokenData.refresh_token : "";
    const openId = typeof tokenData.open_id === "string" ? tokenData.open_id : "";
    const expiresAt = new Date(Date.now() + Number(tokenData.expires_in || 86400) * 1e3).toISOString();
    saveSocialAccountTokens({
      platform: "tiktok",
      authMode: "oauth",
      externalAccountId: openId,
      accountName: "TikTok Creator",
      accountHandle: openId ? `open_id:${openId.slice(0, 8)}` : "",
      scopes: String(tokenData.scope || ""),
      accessToken,
      refreshToken,
      tokenExpiresAt: expiresAt
    });
    return { ok: true, platform };
  } catch (err) {
    return {
      ok: false,
      platform,
      error: err instanceof Error ? err.message : "OAuth token exchange failed."
    };
  }
}
function renderSocialOAuthCallbackHtml(success, platform, errorMessage) {
  const payload = success ? { type: "SOCIAL_OAUTH_SUCCESS", platform } : { type: "SOCIAL_OAUTH_ERROR", platform, error: errorMessage || "Connection failed" };
  const safeJson = JSON.stringify(payload).replace(/</g, "\\u003c");
  const statusText = success ? `${platform ? PLATFORM_META[platform].label : "Account"} connected. This window will close automatically.` : `Could not connect: ${errorMessage || "Authentication failed"}. You can close this window.`;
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
    <p>${statusText.replace(/</g, "&lt;").replace(/>/g, "&gt;")}</p>
  </body>
</html>`;
}
function saveSocialAccountTokens(input) {
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const existing = db.prepare("SELECT refresh_token_enc FROM social_accounts WHERE platform = ?").get(input.platform);
  const accessEnc = encryptToken(input.accessToken.trim());
  const refreshEnc = input.refreshToken ? encryptToken(input.refreshToken.trim()) : existing?.refresh_token_enc || "";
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
    (input.accountHandle || "").trim().slice(0, 140),
    (input.scopes || "").trim().slice(0, 400),
    accessEnc,
    refreshEnc,
    input.tokenExpiresAt || null,
    now,
    now
  );
  return getSocialPlatformInfo(input.platform);
}
function disconnectSocialAccount(platform) {
  const now = (/* @__PURE__ */ new Date()).toISOString();
  db.prepare(
    `DELETE FROM social_accounts WHERE platform = ?`
  ).run(platform);
  void now;
}
function getInternalSocialAccount(platform) {
  const row = db.prepare("SELECT * FROM social_accounts WHERE platform = ?").get(platform);
  if (!row || Number(row.connected) !== 1) return null;
  return {
    platform,
    connected: true,
    auth_mode: row.auth_mode === "manual_token" ? "manual_token" : "oauth",
    external_account_id: String(row.external_account_id || ""),
    account_name: String(row.account_name || ""),
    account_handle: String(row.account_handle || ""),
    scopes: String(row.scopes || ""),
    access_token: decryptToken(String(row.access_token_enc || "")),
    refresh_token: decryptToken(String(row.refresh_token_enc || "")),
    token_expires_at: row.token_expires_at ? String(row.token_expires_at) : null,
    last_verified_at: row.last_verified_at ? String(row.last_verified_at) : null,
    last_error: String(row.last_error || ""),
    updated_at: row.updated_at ? String(row.updated_at) : null
  };
}
function getSocialPlatformInfo(platform) {
  const meta = PLATFORM_META[platform];
  const row = db.prepare("SELECT * FROM social_accounts WHERE platform = ?").get(platform);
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
    account_name: connected ? String(row?.account_name || meta.label) : "",
    account_handle: connected ? String(row?.account_handle || "") : "",
    external_account_id: connected ? String(row?.external_account_id || "") : "",
    auth_mode: connected ? row?.auth_mode === "manual_token" ? "manual_token" : "oauth" : null,
    token_expires_at: connected && row?.token_expires_at ? String(row.token_expires_at) : null,
    last_verified_at: connected && row?.last_verified_at ? String(row.last_verified_at) : null,
    last_error: row ? String(row.last_error || "") : "",
    scopes: connected ? String(row?.scopes || "") : "",
    updated_at: row?.updated_at ? String(row.updated_at) : null,
    has_refresh_token: Boolean(connected && row?.refresh_token_enc)
  };
}
function getAllSocialPlatformsInfo() {
  return ALL_SOCIAL_PLATFORMS.map(getSocialPlatformInfo);
}
async function getFreshAccessToken(account) {
  const isExpiring = account.token_expires_at && new Date(account.token_expires_at).getTime() - Date.now() < 2 * 60 * 1e3;
  if (!isExpiring || !account.refresh_token) {
    return account.access_token;
  }
  try {
    if (account.platform === "youtube" && isPlatformEnvConfigured("youtube")) {
      const res = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          grant_type: "refresh_token",
          refresh_token: account.refresh_token,
          client_id: process.env["YOUTUBE_CLIENT_ID"].trim(),
          client_secret: process.env["YOUTUBE_CLIENT_SECRET"].trim()
        })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && typeof data.access_token === "string") {
        const expiresAt = new Date(Date.now() + Number(data.expires_in || 3600) * 1e3).toISOString();
        saveSocialAccountTokens({
          platform: "youtube",
          authMode: "oauth",
          externalAccountId: account.external_account_id,
          accountName: account.account_name,
          accountHandle: account.account_handle,
          scopes: account.scopes,
          accessToken: data.access_token,
          refreshToken: account.refresh_token,
          tokenExpiresAt: expiresAt
        });
        return data.access_token;
      }
    }
    if (account.platform === "x" && isPlatformEnvConfigured("x")) {
      const basicAuth = Buffer.from(
        `${process.env["X_CLIENT_ID"].trim()}:${process.env["X_CLIENT_SECRET"].trim()}`
      ).toString("base64");
      const res = await fetch("https://api.twitter.com/2/oauth2/token", {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          Authorization: `Basic ${basicAuth}`
        },
        body: new URLSearchParams({
          grant_type: "refresh_token",
          refresh_token: account.refresh_token
        })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && typeof data.access_token === "string") {
        const expiresAt = new Date(Date.now() + Number(data.expires_in || 7200) * 1e3).toISOString();
        saveSocialAccountTokens({
          platform: "x",
          authMode: "oauth",
          externalAccountId: account.external_account_id,
          accountName: account.account_name,
          accountHandle: account.account_handle,
          scopes: account.scopes,
          accessToken: data.access_token,
          refreshToken: typeof data.refresh_token === "string" ? data.refresh_token : account.refresh_token,
          tokenExpiresAt: expiresAt
        });
        return data.access_token;
      }
    }
    if (account.platform === "tiktok" && isPlatformEnvConfigured("tiktok")) {
      const res = await fetch("https://open.tiktokapis.com/v2/oauth/token/", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_key: process.env["TIKTOK_CLIENT_KEY"].trim(),
          client_secret: process.env["TIKTOK_CLIENT_SECRET"].trim(),
          grant_type: "refresh_token",
          refresh_token: account.refresh_token
        })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && typeof data.access_token === "string") {
        const expiresAt = new Date(Date.now() + Number(data.expires_in || 86400) * 1e3).toISOString();
        saveSocialAccountTokens({
          platform: "tiktok",
          authMode: "oauth",
          externalAccountId: account.external_account_id,
          accountName: account.account_name,
          accountHandle: account.account_handle,
          scopes: account.scopes,
          accessToken: data.access_token,
          refreshToken: typeof data.refresh_token === "string" ? data.refresh_token : account.refresh_token,
          tokenExpiresAt: expiresAt
        });
        return data.access_token;
      }
    }
  } catch (err) {
    console.error(`Token refresh failed for ${account.platform}:`, err);
  }
  return account.access_token;
}
function safeParseJson(raw, fallback) {
  if (typeof raw !== "string" || !raw) return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}
function mapCampaign(row) {
  return {
    id: String(row.id),
    name: String(row.name),
    objective: String(row.objective || ""),
    status: ["draft", "active", "paused", "completed"].includes(String(row.status)) ? String(row.status) : "draft",
    platforms: safeParseJson(row.platforms_json, []).filter(isSocialPlatform),
    start_date: row.start_date ? String(row.start_date) : null,
    end_date: row.end_date ? String(row.end_date) : null,
    notes: String(row.notes || ""),
    post_count: Number(row.post_count ?? 0),
    published_count: Number(row.published_count ?? 0),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at)
  };
}
function mapDelivery(row) {
  return {
    id: String(row.id),
    social_post_id: String(row.social_post_id),
    platform: String(row.platform),
    status: String(row.status),
    remote_post_id: String(row.remote_post_id || ""),
    remote_url: String(row.remote_url || ""),
    http_status: row.http_status === null || row.http_status === void 0 ? null : Number(row.http_status),
    error_message: String(row.error_message || ""),
    attempt_count: Number(row.attempt_count || 0),
    published_at: row.published_at ? String(row.published_at) : null,
    updated_at: String(row.updated_at)
  };
}
function getDeliveriesForPost(postId) {
  const rows = db.prepare("SELECT * FROM social_deliveries WHERE social_post_id = ? ORDER BY platform ASC").all(postId);
  return rows.map(mapDelivery);
}
function mapSocialPost(row) {
  const id = String(row.id);
  return {
    id,
    campaign_id: row.campaign_id ? String(row.campaign_id) : null,
    source_post_id: row.source_post_id ? String(row.source_post_id) : null,
    title: String(row.title),
    caption: String(row.caption || ""),
    platform_captions: safeParseJson(
      row.platform_captions_json,
      {}
    ),
    hashtags: safeParseJson(row.hashtags_json, []),
    media_url: String(row.media_url || ""),
    media_type: ["none", "image", "video"].includes(String(row.media_type)) ? String(row.media_type) : "none",
    link_url: String(row.link_url || ""),
    platforms: safeParseJson(row.platforms_json, []).filter(isSocialPlatform),
    youtube_title: String(row.youtube_title || ""),
    youtube_description: String(row.youtube_description || ""),
    youtube_tags: safeParseJson(row.youtube_tags_json, []),
    youtube_privacy: ["public", "unlisted", "private"].includes(String(row.youtube_privacy)) ? String(row.youtube_privacy) : "private",
    youtube_category_id: String(row.youtube_category_id || "10"),
    status: String(row.status),
    scheduled_for: row.scheduled_for ? String(row.scheduled_for) : null,
    published_at: row.published_at ? String(row.published_at) : null,
    deliveries: getDeliveriesForPost(id),
    created_by: String(row.created_by || "admin"),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at)
  };
}
function listCampaigns() {
  const rows = db.prepare(
    `SELECT c.*,
              (SELECT COUNT(*) FROM social_posts sp WHERE sp.campaign_id = c.id) AS post_count,
              (SELECT COUNT(*) FROM social_posts sp WHERE sp.campaign_id = c.id AND sp.status = 'published') AS published_count
       FROM marketing_campaigns c
       ORDER BY c.updated_at DESC`
  ).all();
  return rows.map(mapCampaign);
}
function createCampaign(input) {
  const id = `cmp_${crypto5.randomUUID()}`;
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const platforms = (input.platforms || []).filter(isSocialPlatform);
  db.prepare(
    `INSERT INTO marketing_campaigns (id, name, objective, status, platforms_json, start_date, end_date, notes, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    input.name.trim().slice(0, 140),
    (input.objective || "").trim().slice(0, 300),
    input.status || "draft",
    JSON.stringify(platforms),
    input.start_date || null,
    input.end_date || null,
    (input.notes || "").trim().slice(0, 1200),
    now,
    now
  );
  const row = db.prepare("SELECT * FROM marketing_campaigns WHERE id = ?").get(id);
  return mapCampaign({ ...row, post_count: 0, published_count: 0 });
}
function updateCampaign(id, input) {
  const current = db.prepare("SELECT * FROM marketing_campaigns WHERE id = ?").get(id);
  if (!current) return null;
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const name = input.name !== void 0 ? input.name.trim().slice(0, 140) : String(current.name);
  const objective = input.objective !== void 0 ? input.objective.trim().slice(0, 300) : String(current.objective);
  const status = input.status ?? String(current.status);
  const platforms = input.platforms ? JSON.stringify(input.platforms.filter(isSocialPlatform)) : String(current.platforms_json);
  const startDate = input.start_date !== void 0 ? input.start_date : current.start_date ? String(current.start_date) : null;
  const endDate = input.end_date !== void 0 ? input.end_date : current.end_date ? String(current.end_date) : null;
  const notes = input.notes !== void 0 ? input.notes.trim().slice(0, 1200) : String(current.notes);
  db.prepare(
    `UPDATE marketing_campaigns
     SET name = ?, objective = ?, status = ?, platforms_json = ?, start_date = ?, end_date = ?, notes = ?, updated_at = ?
     WHERE id = ?`
  ).run(name, objective, status, platforms, startDate, endDate, notes, now, id);
  return listCampaigns().find((c) => c.id === id) || null;
}
function deleteCampaign(id) {
  return db.prepare("DELETE FROM marketing_campaigns WHERE id = ?").run(id).changes > 0;
}
function listSocialPosts(options) {
  const clauses = [];
  const params = [];
  if (options?.status && options.status !== "all") {
    clauses.push("status = ?");
    params.push(options.status);
  }
  if (options?.campaignId) {
    clauses.push("campaign_id = ?");
    params.push(options.campaignId);
  }
  const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
  const rows = db.prepare(`SELECT * FROM social_posts ${where} ORDER BY COALESCE(scheduled_for, created_at) DESC LIMIT 200`).all(...params);
  const mapped = rows.map(mapSocialPost);
  if (options?.platform && isSocialPlatform(options.platform)) {
    return mapped.filter((p) => p.platforms.includes(options.platform));
  }
  return mapped;
}
function getSocialPostById(id) {
  const row = db.prepare("SELECT * FROM social_posts WHERE id = ?").get(id);
  return row ? mapSocialPost(row) : null;
}
function ensureDeliveryRows(postId, platforms) {
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const stmt = db.prepare(
    `INSERT INTO social_deliveries (id, social_post_id, platform, status, remote_post_id, remote_url, http_status, error_message, attempt_count, published_at, updated_at)
     VALUES (?, ?, ?, 'queued', '', '', NULL, '', 0, NULL, ?)
     ON CONFLICT(social_post_id, platform) DO NOTHING`
  );
  for (const p of platforms) {
    stmt.run(`sdl_${crypto5.randomUUID()}`, postId, p, now);
  }
}
function createSocialPost(input) {
  const id = `soc_${crypto5.randomUUID()}`;
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const platforms = Array.from(new Set(input.platforms.filter(isSocialPlatform)));
  const status = input.status === "scheduled" && input.scheduled_for ? "scheduled" : "draft";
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
    input.caption.trim().slice(0, 5e3),
    JSON.stringify(input.platform_captions || {}),
    JSON.stringify((input.hashtags || []).map((t) => t.replace(/^#/, "").trim()).filter(Boolean).slice(0, 30)),
    (input.media_url || "").trim().slice(0, 1e3),
    input.media_type || "none",
    (input.link_url || "").trim().slice(0, 1e3),
    JSON.stringify(platforms),
    (input.youtube_title || input.title).trim().slice(0, 100),
    (input.youtube_description || input.caption).trim().slice(0, 5e3),
    JSON.stringify((input.youtube_tags || []).slice(0, 30)),
    input.youtube_privacy || "private",
    input.youtube_category_id || "10",
    status,
    input.scheduled_for || null,
    input.created_by || "admin",
    now,
    now
  );
  ensureDeliveryRows(id, platforms);
  return getSocialPostById(id);
}
function deleteSocialPost(id) {
  return db.prepare("DELETE FROM social_posts WHERE id = ?").run(id).changes > 0;
}
function getSocialHubOverview() {
  const platforms = getAllSocialPlatformsInfo();
  const count = (sql) => {
    const row = db.prepare(sql).get();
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
    platforms
  };
}
function buildCaptionForPlatform(post, platform) {
  const override = post.platform_captions[platform]?.trim();
  const base = override || post.caption.trim();
  const tags = post.hashtags.length > 0 ? "\n\n" + post.hashtags.map((t) => `#${t.replace(/^#/, "")}`).join(" ") : "";
  const link = post.link_url && !base.includes(post.link_url) ? `

${post.link_url}` : "";
  const maxLen = PLATFORM_META[platform].maxCaptionLength;
  const full = `${base}${platform === "x" ? "" : tags}${link}`.trim();
  if (full.length <= maxLen) return full;
  return `${full.slice(0, maxLen - 1)}\u2026`;
}
function toPublicMediaUrl(mediaUrl) {
  if (!mediaUrl) return "";
  if (mediaUrl.startsWith("http://") || mediaUrl.startsWith("https://")) return mediaUrl;
  if (mediaUrl.startsWith("/")) return `${getAppUrl()}${mediaUrl}`;
  return "";
}
function resolveLocalVideoPath(mediaUrl) {
  if (!mediaUrl.startsWith("/uploads/videos/")) return null;
  const filename = mediaUrl.slice("/uploads/videos/".length);
  if (!/^[a-zA-Z0-9._-]+$/.test(filename)) return null;
  const baseDir = path3.resolve(process.cwd(), "uploads", "videos");
  const resolved = path3.resolve(baseDir, filename);
  if (!resolved.startsWith(baseDir + path3.sep) || !fs3.existsSync(resolved)) return null;
  return resolved;
}
async function publishToInstagram(post, account, token) {
  if (!account.external_account_id) {
    return { status: "failed", errorMessage: "Missing Instagram Business Account ID on connected Meta account." };
  }
  const publicMedia = toPublicMediaUrl(post.media_url);
  if (!publicMedia) {
    return { status: "failed", errorMessage: "Instagram requires a public image or video URL to publish." };
  }
  const caption = buildCaptionForPlatform(post, "instagram");
  const createBody = post.media_type === "video" ? { media_type: "REELS", video_url: publicMedia, caption, access_token: token } : { image_url: publicMedia, caption, access_token: token };
  const cRes = await fetch(
    `https://graph.facebook.com/v21.0/${encodeURIComponent(account.external_account_id)}/media`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(createBody)
    }
  );
  const cData = await cRes.json().catch(() => ({}));
  if (!cRes.ok || !cData.id) {
    return {
      status: "failed",
      httpStatus: cRes.status,
      errorMessage: cData.error?.message || `Instagram container creation failed (${cRes.status}).`
    };
  }
  const pRes = await fetch(
    `https://graph.facebook.com/v21.0/${encodeURIComponent(account.external_account_id)}/media_publish`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ creation_id: cData.id, access_token: token })
    }
  );
  const pData = await pRes.json().catch(() => ({}));
  if (!pRes.ok || !pData.id) {
    return {
      status: "failed",
      httpStatus: pRes.status,
      errorMessage: pData.error?.message || `Instagram publish failed (${pRes.status}).`
    };
  }
  return {
    status: "published",
    httpStatus: pRes.status,
    remotePostId: pData.id,
    remoteUrl: `https://www.instagram.com/${account.account_handle.replace(/^@/, "") || ""}`
  };
}
async function publishToFacebook(post, account, token) {
  if (!account.external_account_id) {
    return { status: "failed", errorMessage: "Missing Facebook Page ID on connected account." };
  }
  const message = buildCaptionForPlatform(post, "facebook");
  const publicMedia = toPublicMediaUrl(post.media_url);
  const isPhoto = post.media_type === "image" && Boolean(publicMedia);
  const endpoint = isPhoto ? `https://graph.facebook.com/v21.0/${encodeURIComponent(account.external_account_id)}/photos` : `https://graph.facebook.com/v21.0/${encodeURIComponent(account.external_account_id)}/feed`;
  const payload = isPhoto ? { url: publicMedia, caption: message, access_token: token } : { message, ...post.link_url ? { link: post.link_url } : {}, access_token: token };
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.id && !data.post_id) {
    return {
      status: "failed",
      httpStatus: res.status,
      errorMessage: data.error?.message || `Facebook publish failed (${res.status}).`
    };
  }
  const remoteId = data.post_id || data.id || "";
  return {
    status: "published",
    httpStatus: res.status,
    remotePostId: remoteId,
    remoteUrl: `https://www.facebook.com/${remoteId}`
  };
}
async function publishToLinkedIn(post, account, token) {
  if (!account.external_account_id) {
    return { status: "failed", errorMessage: "Missing LinkedIn author URN (e.g. urn:li:person:...)." };
  }
  const commentary = buildCaptionForPlatform(post, "linkedin");
  const body = {
    author: account.external_account_id,
    commentary,
    visibility: "PUBLIC",
    distribution: {
      feedDistribution: "MAIN_FEED",
      targetEntities: [],
      thirdPartyDistributionChannels: []
    },
    lifecycleState: "PUBLISHED",
    isReshareDisabledByAuthor: false
  };
  const res = await fetch("https://api.linkedin.com/rest/posts", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "X-Restli-Protocol-Version": "2.0.0",
      "LinkedIn-Version": "202401"
    },
    body: JSON.stringify(body)
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    return {
      status: "failed",
      httpStatus: res.status,
      errorMessage: errText.slice(0, 240) || `LinkedIn publish failed (${res.status}).`
    };
  }
  const remoteId = res.headers.get("x-restli-id") || "";
  return {
    status: "published",
    httpStatus: res.status,
    remotePostId: remoteId,
    remoteUrl: remoteId ? `https://www.linkedin.com/feed/update/${encodeURIComponent(remoteId)}` : "https://www.linkedin.com/feed/"
  };
}
async function publishToX(post, _account, token) {
  const text = buildCaptionForPlatform(post, "x");
  const res = await fetch("https://api.twitter.com/2/tweets", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ text })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.data?.id) {
    return {
      status: "failed",
      httpStatus: res.status,
      errorMessage: data.detail || data.title || `X publish failed (${res.status}).`
    };
  }
  return {
    status: "published",
    httpStatus: res.status,
    remotePostId: data.data.id,
    remoteUrl: `https://x.com/i/web/status/${data.data.id}`
  };
}
async function publishToTikTok(post, _account, token) {
  const publicVideo = toPublicMediaUrl(post.media_url);
  if (post.media_type !== "video" || !publicVideo) {
    return { status: "failed", errorMessage: "TikTok requires a video upload or public MP4 video URL." };
  }
  const caption = buildCaptionForPlatform(post, "tiktok");
  const res = await fetch("https://open.tiktokapis.com/v2/post/publish/video/init/", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json; charset=UTF-8"
    },
    body: JSON.stringify({
      post_info: {
        title: caption.slice(0, 150),
        privacy_level: "SELF_ONLY",
        disable_duet: false,
        disable_comment: false,
        disable_stitch: false
      },
      source_info: {
        source: "PULL_FROM_URL",
        video_url: publicVideo
      }
    })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.data?.publish_id) {
    return {
      status: "failed",
      httpStatus: res.status,
      errorMessage: data.error?.message || `TikTok publish failed (${res.status}).`
    };
  }
  return {
    status: "published",
    httpStatus: res.status,
    remotePostId: data.data.publish_id,
    remoteUrl: "https://www.tiktok.com/creator-center/content"
  };
}
async function publishToYouTube(post, _account, token) {
  const localPath = resolveLocalVideoPath(post.media_url);
  if (!localPath) {
    return {
      status: "failed",
      errorMessage: "YouTube upload requires a video uploaded in the YouTube Studio uploader (.mp4, .mov, .webm)."
    };
  }
  const stat = fs3.statSync(localPath);
  const ext = path3.extname(localPath).toLowerCase();
  const mime = ext === ".mov" ? "video/quicktime" : ext === ".webm" ? "video/webm" : "video/mp4";
  const metadata = {
    snippet: {
      title: (post.youtube_title || post.title).slice(0, 100),
      description: (post.youtube_description || post.caption).slice(0, 5e3),
      tags: post.youtube_tags.length > 0 ? post.youtube_tags.slice(0, 30) : post.hashtags.slice(0, 30),
      categoryId: post.youtube_category_id || "10"
    },
    status: {
      privacyStatus: post.youtube_privacy || "private",
      selfDeclaredMadeForKids: false
    }
  };
  const initRes = await fetch(
    "https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json; charset=UTF-8",
        "X-Upload-Content-Length": String(stat.size),
        "X-Upload-Content-Type": mime
      },
      body: JSON.stringify(metadata)
    }
  );
  if (!initRes.ok) {
    const errText = await initRes.text().catch(() => "");
    return {
      status: "failed",
      httpStatus: initRes.status,
      errorMessage: errText.slice(0, 260) || `YouTube upload init failed (${initRes.status}).`
    };
  }
  const uploadUrl = initRes.headers.get("location");
  if (!uploadUrl) {
    return { status: "failed", httpStatus: initRes.status, errorMessage: "YouTube did not return an upload URL." };
  }
  const fileBuffer = fs3.readFileSync(localPath);
  const putRes = await fetch(uploadUrl, {
    method: "PUT",
    headers: {
      "Content-Length": String(stat.size),
      "Content-Type": mime
    },
    body: fileBuffer
  });
  const videoData = await putRes.json().catch(() => ({}));
  if (!putRes.ok || !videoData.id) {
    return {
      status: "failed",
      httpStatus: putRes.status,
      errorMessage: videoData.error?.message || `YouTube video upload failed (${putRes.status}).`
    };
  }
  return {
    status: "published",
    httpStatus: putRes.status,
    remotePostId: videoData.id,
    remoteUrl: `https://www.youtube.com/watch?v=${videoData.id}`
  };
}
async function publishSocialPostNow(postId, onlyPlatforms) {
  const post = getSocialPostById(postId);
  if (!post) return null;
  const targetPlatforms = onlyPlatforms && onlyPlatforms.length > 0 ? post.platforms.filter((p) => onlyPlatforms.includes(p)) : post.platforms;
  if (targetPlatforms.length === 0) return post;
  ensureDeliveryRows(postId, targetPlatforms);
  const nowStart = (/* @__PURE__ */ new Date()).toISOString();
  db.prepare("UPDATE social_posts SET status = 'publishing', updated_at = ? WHERE id = ?").run(
    nowStart,
    postId
  );
  for (const platform of targetPlatforms) {
    const account = getInternalSocialAccount(platform);
    const now = (/* @__PURE__ */ new Date()).toISOString();
    if (!account || !account.access_token) {
      db.prepare(
        `UPDATE social_deliveries
         SET status = 'needs_connection',
             error_message = ?,
             attempt_count = attempt_count + 1,
             updated_at = ?
         WHERE social_post_id = ? AND platform = ?`
      ).run(
        `${PLATFORM_META[platform].label} is not connected yet. Connect it in Marketing Hub \u2192 Channels.`,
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
    let outcome;
    try {
      const freshToken = await getFreshAccessToken(account);
      switch (platform) {
        case "instagram":
          outcome = await publishToInstagram(post, account, freshToken);
          break;
        case "facebook":
          outcome = await publishToFacebook(post, account, freshToken);
          break;
        case "linkedin":
          outcome = await publishToLinkedIn(post, account, freshToken);
          break;
        case "x":
          outcome = await publishToX(post, account, freshToken);
          break;
        case "tiktok":
          outcome = await publishToTikTok(post, account, freshToken);
          break;
        case "youtube":
          outcome = await publishToYouTube(post, account, freshToken);
          break;
      }
    } catch (err) {
      outcome = {
        status: "failed",
        errorMessage: err instanceof Error ? err.message : `Unexpected error publishing to ${platform}.`
      };
    }
    const doneAt = (/* @__PURE__ */ new Date()).toISOString();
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
      outcome.remotePostId || "",
      outcome.remoteUrl || "",
      outcome.httpStatus ?? null,
      outcome.errorMessage || "",
      outcome.status,
      doneAt,
      doneAt,
      postId,
      platform
    );
    if (outcome.status === "failed") {
      db.prepare("UPDATE social_accounts SET last_error = ?, updated_at = ? WHERE platform = ?").run(
        (outcome.errorMessage || "").slice(0, 300),
        doneAt,
        platform
      );
    } else if (outcome.status === "published") {
      db.prepare(
        "UPDATE social_accounts SET last_error = '', last_verified_at = ?, updated_at = ? WHERE platform = ?"
      ).run(doneAt, doneAt, platform);
    }
  }
  const deliveries = getDeliveriesForPost(postId);
  const pubCount = deliveries.filter((d) => d.status === "published").length;
  const failCount = deliveries.filter(
    (d) => d.status === "failed" || d.status === "needs_connection"
  ).length;
  let finalStatus = "draft";
  if (pubCount === deliveries.length && deliveries.length > 0) finalStatus = "published";
  else if (pubCount > 0 && failCount > 0) finalStatus = "partial";
  else if (failCount > 0 && pubCount === 0) finalStatus = "failed";
  const endAt = (/* @__PURE__ */ new Date()).toISOString();
  db.prepare(
    `UPDATE social_posts
     SET status = ?,
         published_at = CASE WHEN ? IN ('published', 'partial') THEN COALESCE(published_at, ?) ELSE published_at END,
         updated_at = ?
     WHERE id = ?`
  ).run(finalStatus, finalStatus, endAt, endAt, postId);
  return getSocialPostById(postId);
}
async function fetchYouTubeChannelInfo() {
  const account = getInternalSocialAccount("youtube");
  if (!account || !account.access_token) {
    return {
      connected: false,
      channel_id: "",
      title: "",
      custom_url: "",
      thumbnail_url: "",
      subscribers: "0",
      video_count: "0",
      view_count: "0"
    };
  }
  try {
    const token = await getFreshAccessToken(account);
    const res = await fetch(
      "https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&mine=true",
      { headers: { Authorization: `Bearer ${token}` } }
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.items?.[0]) {
      return {
        connected: true,
        channel_id: account.external_account_id,
        title: account.account_name,
        custom_url: account.account_handle,
        thumbnail_url: "",
        subscribers: "\u2014",
        video_count: "\u2014",
        view_count: "\u2014",
        error: data.error?.message || `Could not load channel stats (${res.status}).`
      };
    }
    const ch = data.items[0];
    return {
      connected: true,
      channel_id: ch.id || account.external_account_id,
      title: ch.snippet?.title || account.account_name,
      custom_url: ch.snippet?.customUrl || account.account_handle,
      thumbnail_url: ch.snippet?.thumbnails?.medium?.url || ch.snippet?.thumbnails?.default?.url || "",
      subscribers: ch.statistics?.subscriberCount || "0",
      video_count: ch.statistics?.videoCount || "0",
      view_count: ch.statistics?.viewCount || "0"
    };
  } catch (err) {
    return {
      connected: true,
      channel_id: account.external_account_id,
      title: account.account_name,
      custom_url: account.account_handle,
      thumbnail_url: "",
      subscribers: "\u2014",
      video_count: "\u2014",
      view_count: "\u2014",
      error: err instanceof Error ? err.message : "Failed to reach YouTube API."
    };
  }
}
async function generateSocialPlatformCaptions(input) {
  const apiKey = process.env["GEMINI_API_KEY"]?.trim();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured on the server.");
  }
  const ai = new GoogleGenAI2({ apiKey });
  const prompt = `You are the in-house social media copywriter for Jacobi Music TV (a live virtual music television channel).
Write platform-tailored social posts for the following announcement:
Topic: ${input.topic}
Tone: ${input.tone || "Energetic, modern, music-editorial"}
Link: ${input.link_url || "(none)"}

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
    model: "gemini-2.5-flash",
    contents: prompt,
    config: { responseMimeType: "application/json" }
  });
  const text = (response.text || "{}").trim();
  const parsed = JSON.parse(text);
  return {
    hashtags: Array.isArray(parsed.hashtags) ? parsed.hashtags.slice(0, 10) : [],
    captions: parsed.captions || {},
    youtube_title: String(parsed.youtube_title || input.topic).slice(0, 100),
    youtube_description: String(parsed.youtube_description || input.topic).slice(0, 5e3)
  };
}
var schedulerStarted3 = false;
var schedulerBusy = false;
function startSocialScheduler() {
  if (schedulerStarted3) return;
  schedulerStarted3 = true;
  const tick = async () => {
    if (schedulerBusy) return;
    schedulerBusy = true;
    try {
      const now = (/* @__PURE__ */ new Date()).toISOString();
      const dueRows = db.prepare(
        `SELECT id FROM social_posts
           WHERE status = 'scheduled' AND scheduled_for IS NOT NULL AND scheduled_for <= ?
           ORDER BY scheduled_for ASC LIMIT 5`
      ).all(now);
      for (const row of dueRows) {
        await publishSocialPostNow(row.id).catch((err) => {
          console.error(`Autopost failed for ${row.id}:`, err);
        });
      }
    } catch (err) {
      console.error("Social autopost scheduler tick failed:", err);
    } finally {
      schedulerBusy = false;
    }
  };
  const timer = setInterval(() => {
    void tick();
  }, 3e4);
  timer.unref?.();
}
function listUploadedVideos() {
  const dir = path3.resolve(process.cwd(), "uploads", "videos");
  fs3.mkdirSync(dir, { recursive: true });
  return fs3.readdirSync(dir).filter((f) => /^[a-zA-Z0-9._-]+$/.test(f) && /\.(mp4|mov|webm)$/i.test(f)).map((filename) => {
    const full = path3.join(dir, filename);
    const stat = fs3.statSync(full);
    return {
      filename,
      url: `/uploads/videos/${filename}`,
      size_bytes: stat.size,
      created_at: stat.birthtime.toISOString()
    };
  }).sort((a, b) => b.created_at.localeCompare(a.created_at));
}

// server/workflows.ts
db.exec(`
  CREATE TABLE IF NOT EXISTS workflows (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    enabled INTEGER NOT NULL DEFAULT 0,
    trigger_type TEXT NOT NULL DEFAULT 'manual' CHECK(trigger_type IN ('event', 'schedule', 'webhook', 'manual')),
    trigger_config TEXT NOT NULL DEFAULT '{}',
    webhook_secret_hash TEXT NOT NULL DEFAULT '',
    webhook_secret_preview TEXT NOT NULL DEFAULT '',
    nodes_json TEXT NOT NULL DEFAULT '[]',
    run_count INTEGER NOT NULL DEFAULT 0,
    last_run_at TEXT,
    last_status TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS workflow_runs (
    id TEXT PRIMARY KEY,
    workflow_id TEXT NOT NULL,
    workflow_name TEXT NOT NULL,
    trigger_type TEXT NOT NULL,
    trigger_event TEXT NOT NULL,
    status TEXT NOT NULL CHECK(status IN ('success', 'error', 'skipped')),
    duration_ms INTEGER NOT NULL DEFAULT 0,
    input_json TEXT NOT NULL DEFAULT '{}',
    output_json TEXT NOT NULL DEFAULT '{}',
    steps_json TEXT NOT NULL DEFAULT '[]',
    error_message TEXT NOT NULL DEFAULT '',
    started_at TEXT NOT NULL,
    finished_at TEXT NOT NULL,
    FOREIGN KEY (workflow_id) REFERENCES workflows(id) ON DELETE CASCADE
  );
`);
function nowIso3() {
  return (/* @__PURE__ */ new Date()).toISOString();
}
function safeJsonParse(raw, fallback) {
  if (typeof raw !== "string") return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}
function hashWorkflowSecret(secret) {
  return crypto6.createHash("sha256").update(secret).digest("hex");
}
function generateWorkflowWebhookSecret() {
  const token = crypto6.randomBytes(24).toString("base64url");
  const plaintext = `jm_flow_${token}`;
  return {
    plaintext,
    hash: hashWorkflowSecret(plaintext),
    preview: `${plaintext.slice(0, 12)}\u2026`
  };
}
function generateWebhookSlug(name) {
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 28);
  const suffix = crypto6.randomBytes(3).toString("hex");
  return `${base || "flow"}-${suffix}`;
}
function timingSafeCompare(a, b) {
  const ha = crypto6.createHash("sha256").update(a).digest();
  const hb = crypto6.createHash("sha256").update(b).digest();
  return crypto6.timingSafeEqual(ha, hb);
}
var FORBIDDEN_KEYS = /* @__PURE__ */ new Set(["__proto__", "prototype", "constructor"]);
function getByPath(obj, pathExpr) {
  const parts = pathExpr.trim().split(".").filter(Boolean);
  let cur = obj;
  for (const part of parts) {
    if (FORBIDDEN_KEYS.has(part)) return void 0;
    if (cur === null || cur === void 0) return void 0;
    if (Array.isArray(cur)) {
      const idx = Number(part);
      if (!Number.isInteger(idx) || idx < 0 || idx >= cur.length) return void 0;
      cur = cur[idx];
      continue;
    }
    if (typeof cur === "object") {
      if (!Object.prototype.hasOwnProperty.call(cur, part)) return void 0;
      cur = cur[part];
      continue;
    }
    return void 0;
  }
  return cur;
}
function stringifyTemplateValue(value) {
  if (value === null || value === void 0) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  try {
    return JSON.stringify(value);
  } catch {
    return "";
  }
}
function renderTemplate(template, context) {
  if (!template) return "";
  return template.replace(/\{\{\s*([a-zA-Z0-9_.\-]+)\s*\}\}/g, (_match, expr) => {
    const val = getByPath(context, expr);
    return stringifyTemplateValue(val);
  });
}
function truncatePreview(value, maxLen = 1400) {
  let str;
  if (typeof value === "string") {
    str = value;
  } else {
    try {
      str = JSON.stringify(value, null, 2);
    } catch {
      str = String(value ?? "");
    }
  }
  return str.length > maxLen ? `${str.slice(0, maxLen)}\u2026` : str;
}
function mapInternalWorkflow(row) {
  const secretHash = String(row.webhook_secret_hash ?? "");
  return {
    id: String(row.id),
    name: String(row.name),
    description: String(row.description ?? ""),
    enabled: Boolean(row.enabled),
    trigger_type: String(row.trigger_type) || "manual",
    trigger_config: safeJsonParse(row.trigger_config, {}),
    webhook_secret_hash: secretHash,
    has_webhook_secret: Boolean(secretHash),
    webhook_secret_preview: String(row.webhook_secret_preview ?? ""),
    nodes: safeJsonParse(row.nodes_json, []),
    run_count: Number(row.run_count ?? 0),
    last_run_at: row.last_run_at ? String(row.last_run_at) : null,
    last_status: row.last_status ? String(row.last_status) : null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at)
  };
}
function stripSecretHash(row) {
  const { webhook_secret_hash: _hidden, ...pub } = row;
  return pub;
}
function mapWorkflowRun(row) {
  return {
    id: String(row.id),
    workflow_id: String(row.workflow_id),
    workflow_name: String(row.workflow_name),
    trigger_type: String(row.trigger_type) || "manual",
    trigger_event: String(row.trigger_event ?? ""),
    status: String(row.status) || "success",
    duration_ms: Number(row.duration_ms ?? 0),
    input_json: String(row.input_json ?? "{}"),
    output_json: String(row.output_json ?? "{}"),
    steps: safeJsonParse(row.steps_json, []),
    error_message: String(row.error_message ?? ""),
    started_at: String(row.started_at),
    finished_at: String(row.finished_at)
  };
}
var WORKFLOW_TEMPLATES = [
  {
    id: "tpl_track_milestone_banner",
    name: "Top Track Milestone \u2192 Live Banner",
    description: "Whenever a viewer votes on a track and it reaches 10+ votes, automatically update the live studio ticker banner.",
    category: "Live Studio",
    trigger_type: "event",
    trigger_config: { event: "track.voted" },
    nodes: [
      {
        id: "n_filter",
        type: "condition",
        label: "Votes \u2265 10",
        config: { field: "track.votes", operator: "gte", value: "10" }
      },
      {
        id: "n_banner",
        type: "action_live_banner",
        label: "Update Live Banner",
        config: {
          message: '\u{1F525} TRENDING: {{track.artist}} \u2014 "{{track.title}}" now has {{track.votes}} votes!'
        }
      }
    ]
  },
  {
    id: "tpl_news_to_segment",
    name: "Published News \u2192 Show Rundown",
    description: "Automatically inserts a spoken news segment into your active show rundown whenever a News or Chart post is published.",
    category: "Newsroom",
    trigger_type: "event",
    trigger_config: { event: "post.published" },
    nodes: [
      {
        id: "n_check_cat",
        type: "condition",
        label: "Category is News",
        config: { field: "post.category", operator: "equals", value: "News" }
      },
      {
        id: "n_seg",
        type: "action_add_segment",
        label: "Add News Segment",
        config: {
          segment_type: "news",
          script: "Breaking studio update: {{post.title}}. {{post.excerpt}}",
          duration: 28
        }
      },
      {
        id: "n_chat",
        type: "action_send_chat",
        label: "Announce in Live Chat",
        config: {
          author: "Jacobi Newsroom",
          text: "\u{1F4F0} Just published: {{post.title}}"
        }
      }
    ]
  },
  {
    id: "tpl_rss_ai_newsroom",
    name: "Auto RSS Fetch \u2192 AI Draft Post",
    description: "Runs on a schedule to pull all enabled RSS/Atom feeds, asks built-in Gemini AI to write a studio brief, and saves it as a draft post.",
    category: "AI",
    trigger_type: "schedule",
    trigger_config: { interval_minutes: 60 },
    nodes: [
      {
        id: "n_fetch",
        type: "action_fetch_news",
        label: "Fetch RSS News Sources",
        config: { source_id: "" }
      },
      {
        id: "n_has_new",
        type: "condition",
        label: "Imported > 0 articles",
        config: { field: "last.total_imported", operator: "gt", value: "0" }
      },
      {
        id: "n_ai",
        type: "ai_transform",
        label: "Gemini AI Briefing",
        config: {
          system_instruction: "You are the music news editor for Jacobi Music TV. Write a crisp 2-sentence studio digest in plain English.",
          prompt: "Summarize this news sync for our music TV audience. Imported {{steps.n_fetch.total_imported}} new headlines across {{steps.n_fetch.sources_checked}} sources. Latest headline: {{steps.n_fetch.latest_title}}."
        }
      },
      {
        id: "n_post",
        type: "action_create_post",
        label: "Save Draft Post",
        config: {
          title: "Music Newsroom Digest \u2014 {{steps.n_fetch.latest_title}}",
          excerpt: "{{last.text}}",
          body: "{{last.text}}",
          category: "News",
          channels: ["web"],
          status: "draft"
        }
      }
    ]
  },
  {
    id: "tpl_webhook_ai_draft",
    name: "Inbound Webhook \u2192 AI Polish \u2192 Post",
    description: "Replaces Make/n8n webhook receivers: send JSON to your secret built-in webhook URL and let Gemini polish it into a studio post draft.",
    category: "AI",
    trigger_type: "webhook",
    trigger_config: {},
    nodes: [
      {
        id: "n_ai_polish",
        type: "ai_transform",
        label: "Rewrite with Gemini AI",
        config: {
          system_instruction: "Rewrite incoming music press releases into an energetic, concise 3-sentence post for Jacobi Music TV.",
          prompt: "Title: {{payload.title}}\nNotes: {{payload.body}}"
        }
      },
      {
        id: "n_save_post",
        type: "action_create_post",
        label: "Create Studio Post Draft",
        config: {
          title: "{{payload.title}}",
          excerpt: "{{last.text}}",
          body: "{{last.text}}",
          category: "Artist",
          channels: ["web", "instagram"],
          status: "draft"
        }
      }
    ]
  },
  {
    id: "tpl_show_live_social",
    name: "Show Goes Live \u2192 Chat & Webhook Alert",
    description: "When you push a show LIVE, alert viewers in chat, switch the LED wall to Now Playing, and optionally ping Discord/Slack via HTTP Request.",
    category: "Social",
    trigger_type: "event",
    trigger_config: { event: "show.live" },
    nodes: [
      {
        id: "n_screen",
        type: "action_live_control",
        label: "Set LED Wall: Visualizer",
        config: { action: "screen", screen_mode: "visualizer" }
      },
      {
        id: "n_chat_live",
        type: "action_send_chat",
        label: "Post Go-Live Message",
        config: {
          author: "Studio A",
          text: "\u{1F534} WE ARE LIVE: {{show.title}} is broadcasting right now!"
        }
      },
      {
        id: "n_http",
        type: "action_http_request",
        label: "Notify Discord / Slack (Optional)",
        config: {
          method: "POST",
          url: "",
          body_template: '{"content":"\u{1F534} Jacobi Music TV is LIVE: {{show.title}}"}'
        }
      }
    ]
  },
  {
    id: "tpl_weekly_chart_rollover",
    name: "Weekly Top 100 Chart Rollover",
    description: "Runs automatically once per day/week to snapshot rankings, track peak positions, and post a live banner announcing the #1 song.",
    category: "Charts",
    trigger_type: "schedule",
    trigger_config: { interval_minutes: 1440 },
    nodes: [
      {
        id: "n_rollover",
        type: "action_chart_rollover",
        label: "Compute Top 100 Rankings",
        config: {}
      },
      {
        id: "n_banner_chart",
        type: "action_live_banner",
        label: "Announce #1 Track",
        config: {
          message: "\u{1F3C6} Top 100 updated ({{last.week_id}}): {{last.total_tracks}} tracks ranked with {{last.total_votes}} total votes!"
        }
      }
    ]
  },
  {
    id: "tpl_agency_news_launch",
    name: "News Launch \u2192 AI Campaign & Social Queue",
    description: "Built-in agency flow: creates a marketing campaign, generates tailored copy for IG, FB, LinkedIn, X, TikTok & YouTube, queues the post for approval, and announces it in Live Chat.",
    category: "Marketing Agency",
    trigger_type: "event",
    trigger_config: { event: "post.published" },
    nodes: [
      {
        id: "n_camp",
        type: "action_create_campaign",
        label: "Create Launch Campaign",
        config: {
          name: "Launch: {{post.title}}",
          objective: "Drive readers and viewers to the latest Jacobi Music TV story.",
          status: "active",
          platforms: ["instagram", "facebook", "linkedin", "x", "tiktok", "youtube"]
        }
      },
      {
        id: "n_ai_pack",
        type: "action_ai_agency_pack",
        label: "Generate Multi-Platform Copy",
        config: {
          topic: "{{post.title}} \u2014 {{post.excerpt}}",
          tone: "Energetic, modern music television editorial",
          link_url: "/news?story={{post.slug}}"
        }
      },
      {
        id: "n_social",
        type: "action_social_publish",
        label: "Queue Social Launch Post",
        config: {
          mode: "draft",
          title: "{{post.title}}",
          caption: "{{last.caption}}",
          link_url: "/news?story={{post.slug}}",
          platforms: ["instagram", "facebook", "linkedin", "x", "tiktok"],
          hashtags: "JacobiMusicTV, MusicNews, StudioA"
        }
      },
      {
        id: "n_chat",
        type: "action_send_chat",
        label: "Announce in Live Chat",
        config: {
          author: "Jacobi Agency",
          text: '\u{1F4E3} Campaign ready: "{{post.title}}" queued for all social channels.'
        }
      }
    ]
  },
  {
    id: "tpl_agency_host_spotlight",
    name: "Host Spotlight \u2192 Full Social Promo Pack",
    description: "Rotates through your 6 Studio A host profiles, pulls their bio, show slot & /crew/<slug> URL, writes tailored social captions, and queues a ready-to-publish promo post.",
    category: "Marketing Agency",
    trigger_type: "manual",
    trigger_config: {},
    nodes: [
      {
        id: "n_host",
        type: "action_host_spotlight",
        label: "Pick Host Profile (Rotate)",
        config: { mode: "rotate", host_slug: "" }
      },
      {
        id: "n_ai_host",
        type: "action_ai_agency_pack",
        label: "Write Host Promo Captions",
        config: {
          topic: "{{last.text}}",
          tone: "Warm, personal behind-the-scenes studio spotlight",
          link_url: "{{host.profile_url}}"
        }
      },
      {
        id: "n_social_host",
        type: "action_social_publish",
        label: "Queue Host Spotlight Post",
        config: {
          mode: "draft",
          title: "Meet {{host.name}} \u2014 {{host.role}}",
          caption: "{{last.caption}}",
          link_url: "{{host.profile_url}}",
          media_url: "{{host.avatar_url}}",
          platforms: ["instagram", "facebook", "linkedin", "x", "tiktok"],
          hashtags: "JacobiMusicTV, StudioA, MeetTheHosts"
        }
      }
    ]
  },
  {
    id: "tpl_agency_chart_hype",
    name: "Top 100 Milestone \u2192 Chart Hype Post",
    description: "When a track reaches 15+ votes on the Top 100 chart, automatically writes hype copy, queues IG/X/TikTok posts, and updates the live studio banner.",
    category: "Marketing Agency",
    trigger_type: "event",
    trigger_config: { event: "track.voted" },
    nodes: [
      {
        id: "n_gate",
        type: "condition",
        label: "Votes \u2265 15",
        config: { field: "track.votes", operator: "gte", value: "15" }
      },
      {
        id: "n_ai_chart",
        type: "action_ai_agency_pack",
        label: "Generate Chart Hype Copy",
        config: {
          topic: '{{track.artist}} \u2014 "{{track.title}}" just hit {{track.votes}} votes on the Jacobi Top 100 Chart!',
          tone: "High-energy music countdown host",
          link_url: "/chart"
        }
      },
      {
        id: "n_social_chart",
        type: "action_social_publish",
        label: "Queue Chart Hype Post",
        config: {
          mode: "draft",
          title: "Top 100 Alert: {{track.artist}} \u2014 {{track.title}}",
          caption: "{{last.caption}}",
          link_url: "/chart",
          platforms: ["instagram", "x", "tiktok"],
          hashtags: "JacobiTop100, ChartAlert, NewMusic"
        }
      },
      {
        id: "n_banner_hype",
        type: "action_live_banner",
        label: "Update Live Ticker",
        config: {
          message: '\u{1F525} {{track.artist}} \u2014 "{{track.title}}" crossed {{track.votes}} votes! Promo queued.'
        }
      }
    ]
  },
  {
    id: "tpl_agency_show_live",
    name: "Show Goes Live \u2192 Agency Broadcast Blitz",
    description: "Whenever a show flips LIVE, creates a broadcast campaign, writes multi-channel go-live copy, and queues posts across Instagram, Facebook, LinkedIn, X, TikTok & YouTube.",
    category: "Marketing Agency",
    trigger_type: "event",
    trigger_config: { event: "show.live" },
    nodes: [
      {
        id: "n_camp_live",
        type: "action_create_campaign",
        label: "Create Live Broadcast Campaign",
        config: {
          name: "LIVE Now: {{show.title}}",
          objective: "Pull viewers straight into the Studio A live broadcast.",
          status: "active",
          platforms: ["instagram", "facebook", "linkedin", "x", "tiktok", "youtube"]
        }
      },
      {
        id: "n_ai_live",
        type: "action_ai_agency_pack",
        label: "Generate Go-Live Copy",
        config: {
          topic: "We are LIVE right now in Studio A with {{show.title}} on Jacobi Music TV!",
          tone: "Urgent, welcoming live broadcast callout",
          link_url: "/"
        }
      },
      {
        id: "n_social_live",
        type: "action_social_publish",
        label: "Queue Go-Live Posts",
        config: {
          mode: "draft",
          title: "LIVE NOW: {{show.title}}",
          caption: "{{last.caption}}",
          link_url: "/",
          platforms: ["instagram", "facebook", "linkedin", "x", "tiktok", "youtube"],
          hashtags: "JacobiMusicTV, LiveNow, StudioA"
        }
      }
    ]
  }
];
function seedInitialWorkflows() {
  const ts = nowIso3();
  const insert = db.prepare(`
    INSERT OR IGNORE INTO workflows (
      id, name, description, enabled, trigger_type, trigger_config,
      webhook_secret_hash, webhook_secret_preview, nodes_json,
      run_count, last_run_at, last_status, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, '', '', ?, 0, NULL, NULL, ?, ?)
  `);
  const starterTemplates = [
    { tpl: WORKFLOW_TEMPLATES[0], id: "wf_track_milestone", enabled: 1 },
    { tpl: WORKFLOW_TEMPLATES[1], id: "wf_news_to_rundown", enabled: 1 },
    { tpl: WORKFLOW_TEMPLATES[2], id: "wf_rss_ai_newsroom", enabled: 0 },
    {
      tpl: WORKFLOW_TEMPLATES[3],
      id: "wf_webhook_ai_draft",
      enabled: 0,
      overrideConfig: { webhook_slug: "incoming-press" }
    },
    { tpl: WORKFLOW_TEMPLATES[4], id: "wf_show_live_social", enabled: 1 },
    { tpl: WORKFLOW_TEMPLATES[5], id: "wf_weekly_chart_rollover", enabled: 1 },
    { tpl: WORKFLOW_TEMPLATES[6], id: "wf_agency_news_launch", enabled: 1 },
    { tpl: WORKFLOW_TEMPLATES[7], id: "wf_agency_host_spotlight", enabled: 1 },
    { tpl: WORKFLOW_TEMPLATES[8], id: "wf_agency_chart_hype", enabled: 1 },
    { tpl: WORKFLOW_TEMPLATES[9], id: "wf_agency_show_live", enabled: 1 }
  ];
  for (const entry of starterTemplates) {
    insert.run(
      entry.id,
      entry.tpl.name,
      entry.tpl.description,
      entry.enabled,
      entry.tpl.trigger_type,
      JSON.stringify(entry.overrideConfig ?? entry.tpl.trigger_config),
      JSON.stringify(entry.tpl.nodes),
      ts,
      ts
    );
  }
}
seedInitialWorkflows();
function getAllWorkflows() {
  const rows = db.prepare("SELECT * FROM workflows ORDER BY enabled DESC, updated_at DESC").all();
  return rows.map((r) => stripSecretHash(mapInternalWorkflow(r)));
}
function getWorkflowById(id) {
  const row = db.prepare("SELECT * FROM workflows WHERE id = ?").get(id);
  return row ? stripSecretHash(mapInternalWorkflow(row)) : null;
}
function getInternalWorkflowById(id) {
  const row = db.prepare("SELECT * FROM workflows WHERE id = ?").get(id);
  return row ? mapInternalWorkflow(row) : null;
}
function getInternalWorkflowByWebhookSlug(slug) {
  const rows = db.prepare("SELECT * FROM workflows WHERE trigger_type = 'webhook'").all();
  for (const r of rows) {
    const wf = mapInternalWorkflow(r);
    if (wf.trigger_config.webhook_slug === slug) {
      return wf;
    }
  }
  return null;
}
function verifyWorkflowWebhookSecret(wf, presented) {
  if (!wf.webhook_secret_hash || !presented) return false;
  const presentedHash = hashWorkflowSecret(presented);
  return timingSafeCompare(presentedHash, wf.webhook_secret_hash);
}
function createWorkflow(input) {
  const id = createId("wf");
  const ts = nowIso3();
  const triggerConfig = { ...input.trigger_config ?? {} };
  let secretPlaintext;
  let secretHash = "";
  let secretPreview = "";
  if (input.trigger_type === "webhook") {
    if (!triggerConfig.webhook_slug) {
      triggerConfig.webhook_slug = generateWebhookSlug(input.name);
    }
    const generated = generateWorkflowWebhookSecret();
    secretPlaintext = generated.plaintext;
    secretHash = generated.hash;
    secretPreview = generated.preview;
  }
  db.prepare(`
    INSERT INTO workflows (
      id, name, description, enabled, trigger_type, trigger_config,
      webhook_secret_hash, webhook_secret_preview, nodes_json,
      run_count, last_run_at, last_status, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, NULL, NULL, ?, ?)
  `).run(
    id,
    input.name.trim(),
    (input.description ?? "").trim(),
    input.enabled ? 1 : 0,
    input.trigger_type,
    JSON.stringify(triggerConfig),
    secretHash,
    secretPreview,
    JSON.stringify(input.nodes),
    ts,
    ts
  );
  return {
    workflow: getWorkflowById(id),
    ...secretPlaintext ? { webhook_secret: secretPlaintext } : {}
  };
}
function updateWorkflow(id, input) {
  const existing = getInternalWorkflowById(id);
  if (!existing) return null;
  const nextTriggerType = input.trigger_type ?? existing.trigger_type;
  const nextName = (input.name ?? existing.name).trim();
  const nextConfig = {
    ...input.trigger_config ?? existing.trigger_config
  };
  let secretPlaintext;
  let nextSecretHash = existing.webhook_secret_hash;
  let nextSecretPreview = existing.webhook_secret_preview;
  if (nextTriggerType === "webhook") {
    if (!nextConfig.webhook_slug) {
      nextConfig.webhook_slug = generateWebhookSlug(nextName);
    }
    if (!nextSecretHash) {
      const generated = generateWorkflowWebhookSecret();
      secretPlaintext = generated.plaintext;
      nextSecretHash = generated.hash;
      nextSecretPreview = generated.preview;
    }
  }
  const ts = nowIso3();
  db.prepare(`
    UPDATE workflows
    SET name = ?, description = ?, enabled = ?, trigger_type = ?, trigger_config = ?,
        webhook_secret_hash = ?, webhook_secret_preview = ?, nodes_json = ?, updated_at = ?
    WHERE id = ?
  `).run(
    nextName,
    input.description !== void 0 ? input.description.trim() : existing.description,
    input.enabled ?? existing.enabled ? 1 : 0,
    nextTriggerType,
    JSON.stringify(nextConfig),
    nextSecretHash,
    nextSecretPreview,
    JSON.stringify(input.nodes ?? existing.nodes),
    ts,
    id
  );
  return {
    workflow: getWorkflowById(id),
    ...secretPlaintext ? { webhook_secret: secretPlaintext } : {}
  };
}
function rotateWorkflowWebhookSecret(id) {
  const existing = getInternalWorkflowById(id);
  if (!existing) return null;
  const nextConfig = { ...existing.trigger_config };
  if (!nextConfig.webhook_slug) {
    nextConfig.webhook_slug = generateWebhookSlug(existing.name);
  }
  const generated = generateWorkflowWebhookSecret();
  const ts = nowIso3();
  db.prepare(`
    UPDATE workflows
    SET trigger_config = ?, webhook_secret_hash = ?, webhook_secret_preview = ?, updated_at = ?
    WHERE id = ?
  `).run(JSON.stringify(nextConfig), generated.hash, generated.preview, ts, id);
  return {
    workflow: getWorkflowById(id),
    webhook_secret: generated.plaintext
  };
}
function deleteWorkflow(id) {
  const info = db.prepare("DELETE FROM workflows WHERE id = ?").run(id);
  return info.changes > 0;
}
function getWorkflowRuns(options) {
  const limit = Math.min(Math.max(options?.limit ?? 50, 1), 200);
  if (options?.workflowId) {
    const rows2 = db.prepare("SELECT * FROM workflow_runs WHERE workflow_id = ? ORDER BY started_at DESC LIMIT ?").all(options.workflowId, limit);
    return rows2.map(mapWorkflowRun);
  }
  const rows = db.prepare("SELECT * FROM workflow_runs ORDER BY started_at DESC LIMIT ?").all(limit);
  return rows.map(mapWorkflowRun);
}
function evaluateCondition(actual, operator, expectedRaw) {
  const actualStr = actual === null || actual === void 0 ? "" : String(actual);
  const actualNum = Number(actual);
  const expectedNum = Number(expectedRaw);
  switch (operator) {
    case "equals":
      return actualStr.toLowerCase() === expectedRaw.toLowerCase();
    case "not_equals":
      return actualStr.toLowerCase() !== expectedRaw.toLowerCase();
    case "contains":
      return actualStr.toLowerCase().includes(expectedRaw.toLowerCase());
    case "not_contains":
      return !actualStr.toLowerCase().includes(expectedRaw.toLowerCase());
    case "gt":
      return Number.isFinite(actualNum) && Number.isFinite(expectedNum) && actualNum > expectedNum;
    case "gte":
      return Number.isFinite(actualNum) && Number.isFinite(expectedNum) && actualNum >= expectedNum;
    case "lt":
      return Number.isFinite(actualNum) && Number.isFinite(expectedNum) && actualNum < expectedNum;
    case "lte":
      return Number.isFinite(actualNum) && Number.isFinite(expectedNum) && actualNum <= expectedNum;
    case "exists":
      return actual !== null && actual !== void 0 && actualStr.trim().length > 0;
    case "is_empty":
      return actual === null || actual === void 0 || actualStr.trim().length === 0;
    default:
      return false;
  }
}
var ALLOWED_POST_CATEGORIES = /* @__PURE__ */ new Set([
  "News",
  "Broadcast",
  "Artist",
  "Chart",
  "Social",
  "Studio"
]);
var ALLOWED_POST_CHANNELS = /* @__PURE__ */ new Set([
  "web",
  "instagram",
  "tiktok",
  "youtube",
  "newsletter",
  "discord"
]);
var ALLOWED_POST_STATUS = /* @__PURE__ */ new Set(["draft", "scheduled", "published", "archived"]);
async function executeNode(node, context, depth) {
  const cfg = node.config ?? {};
  switch (node.type) {
    case "condition": {
      const field = String(cfg.field ?? "").trim();
      const operator = String(cfg.operator ?? "exists");
      const expected = renderTemplate(String(cfg.value ?? ""), context);
      const actual = field ? getByPath(context, field) : void 0;
      const matched = evaluateCondition(actual, operator, expected);
      return {
        stopAsSkipped: !matched,
        output: { field, operator, actual: actual ?? null, expected, matched }
      };
    }
    case "template": {
      const rawOutput = String(cfg.output_template ?? "");
      const text = renderTemplate(rawOutput, context);
      return { output: { text } };
    }
    case "delay": {
      const rawSeconds = Number(cfg.seconds ?? 1);
      const seconds = Math.min(Math.max(Number.isFinite(rawSeconds) ? rawSeconds : 1, 1), 10);
      await new Promise((resolve) => setTimeout(resolve, seconds * 1e3));
      return { output: { waited_seconds: seconds } };
    }
    case "ai_transform": {
      const prompt = renderTemplate(String(cfg.prompt ?? ""), context).trim();
      const systemInstruction = renderTemplate(String(cfg.system_instruction ?? ""), context).trim();
      if (!prompt) {
        throw new Error("AI node is missing a prompt template.");
      }
      const text = await generateWorkflowAiText({
        prompt,
        systemInstruction: systemInstruction || void 0
      });
      return { output: { text } };
    }
    case "action_fetch_news": {
      const sourceId = String(cfg.source_id ?? "").trim();
      const results = sourceId ? [await fetchNewsSource(sourceId)].filter((r) => Boolean(r)) : await fetchAllEnabledNewsSources();
      const totalImported = results.reduce((sum, r) => sum + r.imported, 0);
      const totalFetched = results.reduce((sum, r) => sum + r.fetched, 0);
      const latestSource = results.find((r) => r.imported > 0) ?? results[0];
      return {
        output: {
          sources_checked: results.length,
          total_fetched: totalFetched,
          total_imported: totalImported,
          latest_title: latestSource ? `${latestSource.source.name} (${latestSource.imported} new)` : "No feeds configured",
          errors: results.filter((r) => r.error).map((r) => `${r.source.name}: ${r.error}`)
        }
      };
    }
    case "action_create_post": {
      const title = renderTemplate(String(cfg.title ?? "Studio Automation Post"), context).trim().slice(0, 160);
      if (!title) {
        throw new Error("Create Post node resolved to an empty title.");
      }
      const excerpt = renderTemplate(String(cfg.excerpt ?? ""), context).trim().slice(0, 400);
      const body = renderTemplate(String(cfg.body ?? excerpt), context).trim().slice(0, 2e4);
      const rawCat = String(cfg.category ?? "News");
      const category = ALLOWED_POST_CATEGORIES.has(rawCat) ? rawCat : "News";
      const rawStatus = String(cfg.status ?? "draft");
      const status = ALLOWED_POST_STATUS.has(rawStatus) ? rawStatus : "draft";
      const rawChannels = Array.isArray(cfg.channels) ? cfg.channels : ["web"];
      const channels = Array.from(
        new Set(rawChannels.filter((c) => ALLOWED_POST_CHANNELS.has(c)))
      );
      if (channels.length === 0) channels.push("web");
      const coverUrl = renderTemplate(String(cfg.cover_url ?? ""), context).trim();
      const safeCover = coverUrl.startsWith("/") || coverUrl.startsWith("https://") || coverUrl.startsWith("http://") ? coverUrl : "";
      const id = createId("post");
      const slug = ensureUniquePostSlug(title);
      const ts = nowIso3();
      db.prepare(`
        INSERT INTO posts (
          id, title, slug, excerpt, body, category, channels, status,
          host_id, show_id, cover_url, external_source, scheduled_for, published_at,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, ?, 'workflow', NULL, ?, ?, ?)
      `).run(
        id,
        title,
        slug,
        excerpt,
        body,
        category,
        JSON.stringify(channels),
        status,
        safeCover,
        status === "published" ? ts : null,
        ts,
        ts
      );
      const post = getPostById(id);
      if (status === "published") {
        broadcastEvent("posts:published", getAllPosts({ status: "published", limit: 200 }));
        broadcastEvent("post:incoming", post);
      }
      return { output: { post_id: post.id, title: post.title, slug: post.slug, status: post.status, depth } };
    }
    case "action_live_banner": {
      const message = renderTemplate(String(cfg.message ?? ""), context).trim().slice(0, 260);
      const next = updateLiveState({ banner_message: message });
      broadcastEvent("live_state:changed", next);
      return { output: { banner_message: next.banner_message } };
    }
    case "action_live_control": {
      const action = String(cfg.action ?? "screen");
      const current = getLiveState();
      let next = current;
      if (action === "start") next = updateLiveState({ is_playing: true });
      else if (action === "pause") next = updateLiveState({ is_playing: false });
      else if (action === "camera" && (cfg.camera_mode === "wide" || cfg.camera_mode === "closeup" || cfg.camera_mode === "twoshot")) {
        next = updateLiveState({ camera_mode: cfg.camera_mode });
      } else if (action === "screen" && (cfg.screen_mode === "logo" || cfg.screen_mode === "now_playing" || cfg.screen_mode === "visualizer" || cfg.screen_mode === "closeup")) {
        next = updateLiveState({ screen_mode: cfg.screen_mode });
      } else if (action === "next" || action === "prev") {
        const segs = current.active_show_id ? getAllSegments(current.active_show_id) : [];
        if (segs.length > 0) {
          const idx = Math.max(0, segs.findIndex((s) => s.id === current.active_segment_id));
          const nextIdx = action === "next" ? (idx + 1) % segs.length : (idx - 1 + segs.length) % segs.length;
          next = updateLiveState({ active_segment_id: segs[nextIdx].id });
        }
      }
      broadcastEvent("live_state:changed", next);
      return {
        output: {
          action,
          is_playing: next.is_playing,
          camera_mode: next.camera_mode,
          screen_mode: next.screen_mode
        }
      };
    }
    case "action_add_segment": {
      const showId = String(cfg.show_id ?? "").trim() || getLiveState().active_show_id || getAllShows()[0]?.id || "";
      if (!showId || !getShowById(showId)) {
        throw new Error("No active show found to add the segment to.");
      }
      const allowedTypes = /* @__PURE__ */ new Set(["intro", "track", "interview", "news", "outro"]);
      const rawType = String(cfg.segment_type ?? "news");
      const segType = allowedTypes.has(rawType) ? rawType : "news";
      const script = renderTemplate(String(cfg.script ?? ""), context).trim().slice(0, 4e3);
      const duration = Math.min(Math.max(Number(cfg.duration ?? 25) || 25, 5), 600);
      const hostId = String(cfg.host_id ?? "").trim() || getAllHosts().find((h) => h.active)?.id || null;
      const existingSegs = getAllSegments(showId);
      const segId = createId("seg");
      const ts = nowIso3();
      db.prepare(`
        INSERT INTO segments (
          id, show_id, sort_order, type, host_id, script, duration, track_id, track_url, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, NULL, '', ?, ?)
      `).run(segId, showId, existingSegs.length, segType, hostId, script, duration, ts, ts);
      broadcastEvent("segments:changed", getAllSegments());
      return { output: { segment: getSegmentById(segId), show_id: showId } };
    }
    case "action_send_chat": {
      const author = renderTemplate(String(cfg.author ?? "Jacobi Studio"), context).trim().slice(0, 40) || "Jacobi Studio";
      const text = renderTemplate(String(cfg.text ?? ""), context).trim().slice(0, 320);
      if (!text) {
        return { stopAsSkipped: true, output: { skipped: "Empty chat message" } };
      }
      const id = createId("chat");
      const ts = nowIso3();
      db.prepare("INSERT INTO chat_messages (id, author, text, created_at) VALUES (?, ?, ?, ?)").run(
        id,
        author,
        text,
        ts
      );
      const msg = { id, author, text, created_at: ts };
      broadcastEvent("chat:message", msg);
      return { output: msg };
    }
    case "action_chart_rollover": {
      const summary = computeWeeklyChartRollover({ source: "scheduled" });
      return { output: summary };
    }
    case "action_http_request": {
      const rawUrl = renderTemplate(String(cfg.url ?? ""), context).trim();
      if (!rawUrl) {
        return { stopAsSkipped: true, output: { skipped: "No target URL configured (optional step)." } };
      }
      const urlCheck = await validateOutboundWebhookUrl(rawUrl);
      if (!urlCheck.ok) {
        throw new Error(urlCheck.error);
      }
      const rawMethod = String(cfg.method ?? "POST").toUpperCase();
      const method = ["GET", "POST", "PUT", "PATCH"].includes(rawMethod) ? rawMethod : "POST";
      const headers = {
        "User-Agent": "JacobiMusicTV-Workflows/1.0"
      };
      if (cfg.custom_header_name && cfg.custom_header_value) {
        const headerName = String(cfg.custom_header_name).trim();
        if (/^[a-zA-Z0-9\-]+$/.test(headerName) && headerName.toLowerCase() !== "host") {
          headers[headerName] = renderTemplate(String(cfg.custom_header_value), context);
        }
      }
      let body;
      if (method !== "GET") {
        const bodyTemplate = String(cfg.body_template ?? "").trim();
        body = bodyTemplate ? renderTemplate(bodyTemplate, context) : JSON.stringify(context.payload ?? context);
        headers["Content-Type"] = "application/json";
      }
      const res = await fetch(urlCheck.url.toString(), {
        method,
        headers,
        body,
        redirect: "error",
        signal: AbortSignal.timeout(8e3)
      });
      const responseText = (await res.text().catch(() => "")).slice(0, 1200);
      if (!res.ok) {
        throw new Error(`HTTP request returned ${res.status}: ${responseText.slice(0, 200)}`);
      }
      return {
        output: {
          status: res.status,
          url: urlCheck.url.toString(),
          response_preview: responseText
        }
      };
    }
    case "action_host_spotlight": {
      const hosts = getAllHosts();
      if (hosts.length === 0) {
        throw new Error("No hosts exist in the studio yet.");
      }
      const mode = String(cfg.mode ?? "rotate");
      const targetSlug = renderTemplate(String(cfg.host_slug ?? ""), context).trim().toLowerCase();
      let picked = targetSlug ? hosts.find(
        (h) => h.slug.toLowerCase() === targetSlug || h.id.toLowerCase() === targetSlug || h.name.toLowerCase().includes(targetSlug)
      ) : void 0;
      if (!picked) {
        if (mode === "rotate") {
          const counterRow = db.prepare("SELECT COUNT(*) AS c FROM workflow_runs WHERE workflow_id = ?").get(String(context.workflow?.id ?? ""));
          const idx = Number(counterRow?.c ?? 0) % hosts.length;
          picked = hosts[idx];
        } else {
          picked = hosts.find((h) => h.active) ?? hosts[0];
        }
      }
      const appOrigin = getAppUrl();
      const profilePath = `/crew/${encodeURIComponent(picked.slug || picked.id)}`;
      const profileUrl = appOrigin ? `${appOrigin}${profilePath}` : profilePath;
      const hostPayload = {
        id: picked.id,
        slug: picked.slug,
        name: picked.name,
        role: picked.role,
        tagline: picked.tagline,
        bio: picked.bio,
        show_slot: picked.show_slot,
        catchphrase: picked.catchphrase,
        avatar_url: picked.avatar_url,
        specialties: picked.specialties,
        favorite_genres: picked.favorite_genres,
        social_links: picked.social_links,
        profile_path: profilePath,
        profile_url: profileUrl
      };
      context.host = hostPayload;
      const summaryLines = [
        `${picked.name} \u2014 ${picked.role}${picked.tagline ? ` (${picked.tagline})` : ""}`,
        picked.show_slot ? `On air: ${picked.show_slot}` : "",
        picked.bio,
        picked.catchphrase ? `"${picked.catchphrase}"` : "",
        `Profile: ${profileUrl}`
      ].filter(Boolean);
      return {
        output: {
          host: hostPayload,
          text: summaryLines.join("\n")
        }
      };
    }
    case "action_create_campaign": {
      const name = renderTemplate(String(cfg.name ?? ""), context).trim() || `Campaign ${nowIso3().slice(0, 10)}`;
      const objective = renderTemplate(String(cfg.objective ?? ""), context).trim();
      const statusRaw = String(cfg.status ?? "active");
      const allowedStatus = ["draft", "active", "paused", "completed"];
      const status = allowedStatus.includes(statusRaw) ? statusRaw : "active";
      const rawPlatforms = Array.isArray(cfg.platforms) ? cfg.platforms : ["instagram", "facebook", "linkedin", "x"];
      const platforms = rawPlatforms.map(String).filter(isSocialPlatform);
      const campaign = createCampaign({
        name,
        objective,
        status,
        platforms: platforms.length > 0 ? platforms : ["instagram", "facebook", "x"],
        notes: renderTemplate(String(cfg.notes ?? `Created automatically by workflow: ${String(context.workflow?.name ?? "8n8 Agency")}`), context)
      });
      context.campaign_id = campaign.id;
      return {
        output: {
          campaign_id: campaign.id,
          campaign_name: campaign.name,
          status: campaign.status,
          platforms: campaign.platforms
        }
      };
    }
    case "action_ai_agency_pack": {
      const topic = renderTemplate(String(cfg.topic ?? ""), context).trim();
      const fallbackTopic = topic || String(context.last?.text ?? "").trim();
      if (!fallbackTopic) {
        throw new Error("AI Agency Copy node needs a topic or text from an earlier step.");
      }
      const tone = renderTemplate(String(cfg.tone ?? ""), context).trim();
      const rawLink = renderTemplate(String(cfg.link_url ?? ""), context).trim();
      const appOrigin = getAppUrl();
      const fullLink = rawLink && rawLink.startsWith("/") && appOrigin ? `${appOrigin}${rawLink}` : rawLink;
      let result;
      try {
        const aiPack = await generateSocialPlatformCaptions({
          topic: fallbackTopic,
          link_url: fullLink || void 0,
          tone: tone || void 0
        });
        result = { ...aiPack, ai_generated: true };
      } catch {
        const cleanTopic = fallbackTopic.replace(/\s+/g, " ").trim();
        const shortX = cleanTopic.length > 200 ? `${cleanTopic.slice(0, 197)}\u2026` : cleanTopic;
        const suffix = fullLink ? ` ${fullLink}` : "";
        result = {
          hashtags: ["JacobiMusicTV", "StudioA", "NewMusic"],
          captions: {
            instagram: `${cleanTopic}${suffix}`,
            facebook: `${cleanTopic}${suffix}`,
            linkedin: `${cleanTopic}${suffix}`,
            x: `${shortX}${suffix}`.slice(0, 275),
            tiktok: `${shortX}`,
            youtube: `${cleanTopic}${suffix}`
          },
          youtube_title: cleanTopic.slice(0, 95),
          youtube_description: `${cleanTopic}${suffix}`,
          ai_generated: false
        };
      }
      const mainCaption = result.captions.instagram || result.captions.facebook || result.captions.x || fallbackTopic;
      context.agency_pack = result;
      return {
        output: {
          ai_generated: result.ai_generated,
          caption: mainCaption,
          text: mainCaption,
          platform_captions: result.captions,
          hashtags: result.hashtags,
          youtube_title: result.youtube_title,
          youtube_description: result.youtube_description
        }
      };
    }
    case "action_social_publish": {
      const modeRaw = String(cfg.mode ?? "draft");
      const mode = ["draft", "scheduled", "publish_now"].includes(modeRaw) ? modeRaw : "draft";
      const title = renderTemplate(String(cfg.title ?? ""), context).trim() || String(context.post?.title ?? "") || "Jacobi Music TV Update";
      const agencyPack = context.agency_pack;
      const captionRaw = renderTemplate(String(cfg.caption ?? ""), context).trim();
      const caption = captionRaw || agencyPack?.captions?.instagram || String(context.last?.text ?? "").trim() || title;
      const rawPlatforms = Array.isArray(cfg.platforms) ? cfg.platforms : ["instagram", "facebook", "linkedin", "x"];
      const platforms = rawPlatforms.map(String).filter(isSocialPlatform);
      if (platforms.length === 0) {
        throw new Error("Select at least one social platform for publishing.");
      }
      const rawLink = renderTemplate(String(cfg.link_url ?? ""), context).trim();
      const appOrigin = getAppUrl();
      const linkUrl = rawLink && rawLink.startsWith("/") && appOrigin ? `${appOrigin}${rawLink}` : rawLink;
      const mediaUrl = renderTemplate(String(cfg.media_url ?? ""), context).trim();
      const mediaType = mediaUrl ? /\.(mp4|mov|webm)(\?|$)/i.test(mediaUrl) ? "video" : "image" : "none";
      const cfgTags = renderTemplate(String(cfg.hashtags ?? ""), context).split(",").map((t) => t.replace(/^#/, "").trim()).filter(Boolean);
      const hashtags = cfgTags.length > 0 ? cfgTags : agencyPack?.hashtags || ["JacobiMusicTV"];
      const delayMinutes = Math.min(Math.max(Number(cfg.schedule_delay_minutes ?? 30) || 30, 1), 10080);
      const scheduledFor = mode === "scheduled" ? new Date(Date.now() + delayMinutes * 60 * 1e3).toISOString() : null;
      const campaignId = renderTemplate(String(cfg.campaign_id ?? ""), context).trim() || (typeof context.campaign_id === "string" ? context.campaign_id : null) || null;
      const post = createSocialPost({
        campaign_id: campaignId,
        source_post_id: typeof context.post?.id === "string" ? context.post.id : null,
        title,
        caption,
        platform_captions: agencyPack?.captions || {},
        hashtags,
        media_url: mediaUrl,
        media_type: mediaType,
        link_url: linkUrl,
        platforms,
        youtube_title: agencyPack?.youtube_title || title,
        youtube_description: agencyPack?.youtube_description || caption,
        youtube_tags: hashtags,
        status: mode === "scheduled" ? "scheduled" : "draft",
        scheduled_for: scheduledFor,
        created_by: `workflow:${String(context.workflow?.id ?? "8n8")}`
      });
      if (mode === "publish_now") {
        const published = await publishSocialPostNow(post.id);
        if (!published) {
          throw new Error("Could not locate created social post for direct publishing.");
        }
        return {
          output: {
            social_post_id: published.id,
            mode: "publish_now",
            status: published.status,
            platforms: published.platforms,
            deliveries: published.deliveries.map((d) => ({
              platform: d.platform,
              status: d.status,
              error: d.error_message || void 0
            }))
          }
        };
      }
      return {
        output: {
          social_post_id: post.id,
          mode,
          status: post.status,
          scheduled_for: post.scheduled_for,
          campaign_id: post.campaign_id,
          platforms: post.platforms
        }
      };
    }
    default:
      return { output: { info: `No-op node (${node.type})` } };
  }
}
async function runWorkflow(workflowId, options) {
  const wf = getInternalWorkflowById(workflowId);
  if (!wf) return null;
  const depth = options.depth ?? 0;
  const startedAtMs = Date.now();
  const startedAt = new Date(startedAtMs).toISOString();
  const steps = [];
  const context = {
    ...options.payload,
    payload: options.payload,
    event: options.triggerEvent,
    workflow: { id: wf.id, name: wf.name },
    steps: {},
    last: {},
    now: startedAt
  };
  let overallStatus = "success";
  let errorMessage = "";
  let lastOutput = {};
  if (depth > 2) {
    overallStatus = "skipped";
    errorMessage = "Stopped to prevent recursive workflow loop.";
  } else {
    for (const node of wf.nodes) {
      const stepStart = Date.now();
      try {
        const result = await executeNode(node, context, depth + 1);
        const stepMs = Date.now() - stepStart;
        lastOutput = result.output;
        context.steps[node.id] = result.output;
        context.last = result.output;
        if (result.stopAsSkipped) {
          steps.push({
            node_id: node.id,
            node_type: node.type,
            label: node.label,
            status: "skipped",
            duration_ms: stepMs,
            output_preview: truncatePreview(result.output),
            error_message: ""
          });
          overallStatus = "skipped";
          break;
        }
        steps.push({
          node_id: node.id,
          node_type: node.type,
          label: node.label,
          status: "success",
          duration_ms: stepMs,
          output_preview: truncatePreview(result.output),
          error_message: ""
        });
      } catch (err) {
        const stepMs = Date.now() - stepStart;
        const msg = err instanceof Error ? err.message : "Unexpected step error";
        errorMessage = msg;
        overallStatus = "error";
        steps.push({
          node_id: node.id,
          node_type: node.type,
          label: node.label,
          status: "error",
          duration_ms: stepMs,
          output_preview: "",
          error_message: msg
        });
        break;
      }
    }
  }
  const finishedAt = nowIso3();
  const durationMs = Date.now() - startedAtMs;
  const runId = createId("wfrun");
  db.prepare(`
    INSERT INTO workflow_runs (
      id, workflow_id, workflow_name, trigger_type, trigger_event,
      status, duration_ms, input_json, output_json, steps_json,
      error_message, started_at, finished_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    runId,
    wf.id,
    wf.name,
    options.triggerType,
    options.triggerEvent,
    overallStatus,
    durationMs,
    truncatePreview(options.payload, 8e3),
    truncatePreview(lastOutput, 8e3),
    JSON.stringify(steps),
    errorMessage.slice(0, 800),
    startedAt,
    finishedAt
  );
  db.prepare(`
    DELETE FROM workflow_runs
    WHERE id NOT IN (
      SELECT id FROM workflow_runs ORDER BY started_at DESC LIMIT 300
    )
  `).run();
  db.prepare(`
    UPDATE workflows
    SET run_count = run_count + 1, last_run_at = ?, last_status = ?, updated_at = ?
    WHERE id = ?
  `).run(finishedAt, overallStatus, finishedAt, wf.id);
  const row = db.prepare("SELECT * FROM workflow_runs WHERE id = ?").get(runId);
  return mapWorkflowRun(row);
}
var eventHookRegistered = false;
function registerWorkflowEventHook() {
  if (eventHookRegistered) return;
  eventHookRegistered = true;
  registerStudioEventListener(async (event, data) => {
    const rows = db.prepare("SELECT * FROM workflows WHERE enabled = 1 AND trigger_type = 'event'").all();
    const matching = rows.map(mapInternalWorkflow).filter((wf) => wf.trigger_config.event === "*" || wf.trigger_config.event === event);
    if (matching.length === 0) return;
    await Promise.allSettled(
      matching.map(
        (wf) => runWorkflow(wf.id, {
          triggerType: "event",
          triggerEvent: event,
          payload: data,
          depth: 0
        })
      )
    );
  });
}
var schedulerStarted4 = false;
function startWorkflowScheduler() {
  registerWorkflowEventHook();
  if (schedulerStarted4) return;
  schedulerStarted4 = true;
  const tick = async () => {
    try {
      const rows = db.prepare("SELECT * FROM workflows WHERE enabled = 1 AND trigger_type = 'schedule'").all();
      const nowMs = Date.now();
      for (const r of rows) {
        const wf = mapInternalWorkflow(r);
        const intervalMin = Math.max(Number(wf.trigger_config.interval_minutes ?? 60) || 60, 5);
        const lastMs = wf.last_run_at ? new Date(wf.last_run_at).getTime() : 0;
        if (nowMs - lastMs >= intervalMin * 60 * 1e3) {
          void runWorkflow(wf.id, {
            triggerType: "schedule",
            triggerEvent: `every_${intervalMin}m`,
            payload: { triggered_at: new Date(nowMs).toISOString(), interval_minutes: intervalMin },
            depth: 0
          }).catch((err) => {
            console.error(`Scheduled workflow "${wf.name}" failed:`, err);
          });
        }
      }
    } catch (err) {
      console.error("Workflow scheduler tick failed:", err);
    }
  };
  setInterval(() => {
    void tick();
  }, 3e4).unref?.();
}
var webhookHits = /* @__PURE__ */ new Map();
function checkWorkflowWebhookRateLimit(ip) {
  const now = Date.now();
  const windowMs = 6e4;
  const key = ip || "unknown";
  const hits = (webhookHits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (hits.length >= 60) {
    webhookHits.set(key, hits);
    return false;
  }
  hits.push(now);
  webhookHits.set(key, hits);
  return true;
}

// server.ts
var PORT = Number(process.env.PORT || 3e3);
var IS_PROD = process.env.NODE_ENV === "production";
var UPLOADS_ROOT = path4.resolve(process.cwd(), "uploads");
var UPLOAD_IMAGES_DIR = path4.join(UPLOADS_ROOT, "images");
var UPLOAD_AUDIO_DIR = path4.join(UPLOADS_ROOT, "audio");
var UPLOAD_VIDEOS_DIR = path4.join(UPLOADS_ROOT, "videos");
fs4.mkdirSync(UPLOAD_IMAGES_DIR, { recursive: true });
fs4.mkdirSync(UPLOAD_AUDIO_DIR, { recursive: true });
fs4.mkdirSync(UPLOAD_VIDEOS_DIR, { recursive: true });
function isSafeUrlOrPath(value) {
  if (!value) return true;
  if (value.startsWith("/") && !value.startsWith("//")) return true;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}
var safeUrlSchema = z.string().max(1e3).refine(isSafeUrlOrPath, "Only valid http/https URLs or local paths are allowed.");
var hostSocialLinksSchema = z.object({
  instagram: safeUrlSchema.optional(),
  facebook: safeUrlSchema.optional(),
  tiktok: safeUrlSchema.optional(),
  youtube: safeUrlSchema.optional(),
  x: safeUrlSchema.optional(),
  linkedin: safeUrlSchema.optional(),
  spotify: safeUrlSchema.optional(),
  soundcloud: safeUrlSchema.optional(),
  website: safeUrlSchema.optional()
}).optional().default({});
var hostBodySchema = z.object({
  slug: z.string().trim().max(90).optional().default(""),
  name: z.string().trim().min(1).max(120),
  role: z.string().trim().min(1).max(120),
  tagline: z.string().trim().max(180).optional().default(""),
  bio: z.string().trim().max(1200).optional().default(""),
  full_bio: z.string().trim().max(6e3).optional().default(""),
  location: z.string().trim().max(140).optional().default(""),
  hometown: z.string().trim().max(140).optional().default(""),
  show_slot: z.string().trim().max(160).optional().default(""),
  specialties: z.array(z.string().trim().min(1).max(80)).max(20).optional().default([]),
  favorite_genres: z.array(z.string().trim().min(1).max(60)).max(20).optional().default([]),
  fun_facts: z.array(z.string().trim().min(1).max(280)).max(12).optional().default([]),
  catchphrase: z.string().trim().max(260).optional().default(""),
  social_links: hostSocialLinksSchema,
  email: z.string().trim().max(200).refine((v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "Please enter a valid email address.").optional().default(""),
  avatar_url: safeUrlSchema.optional().default(""),
  voice_name: z.string().trim().max(180).optional().default(""),
  voice_pitch: z.number().min(0.5).max(2).optional().default(1),
  voice_rate: z.number().min(0.5).max(2).optional().default(1),
  voice_lang: z.string().trim().min(2).max(20).optional().default("en-US"),
  personality_prompt: z.string().trim().max(2e3).optional().default(""),
  color: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/, "Color must be a valid hex code (#RRGGBB).").optional().default("#F2A634"),
  position: z.enum(["left", "center", "right"]).optional().default("center"),
  active: z.boolean().optional().default(true)
});
var showBodySchema = z.object({
  title: z.string().trim().min(1).max(180),
  date: z.string().trim().min(4).max(40),
  status: z.enum(["draft", "published", "live", "ended"]).optional().default("draft")
});
var segmentBodySchema = z.object({
  show_id: z.string().trim().min(1),
  sort_order: z.number().int().min(0).optional(),
  type: z.enum(["intro", "track", "interview", "news", "outro"]),
  host_id: z.string().trim().nullable().optional().default(null),
  script: z.string().max(4e3).optional().default(""),
  duration: z.number().int().min(5).max(3600).optional().default(30),
  track_id: z.string().trim().nullable().optional().default(null),
  track_url: safeUrlSchema.optional().default("")
});
var trackBodySchema = z.object({
  title: z.string().trim().min(1).max(160),
  artist: z.string().trim().min(1).max(160),
  slug: z.string().trim().max(140).optional(),
  genre: z.string().trim().min(1).max(40).optional().default("Indie Pop"),
  audio_url: safeUrlSchema.optional().default(""),
  cover_url: safeUrlSchema.optional().default(""),
  spotify_url: safeUrlSchema.optional().default(""),
  apple_music_url: safeUrlSchema.optional().default(""),
  youtube_url: safeUrlSchema.optional().default(""),
  soundcloud_url: safeUrlSchema.optional().default(""),
  duration: z.number().int().min(10).max(3600).optional().default(180)
});
var IMAGE_EXT_MAP = {
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/webp": ".webp",
  "image/gif": ".gif"
};
var AUDIO_EXT_MAP = {
  "audio/mpeg": ".mp3",
  "audio/mp3": ".mp3",
  "audio/wav": ".wav",
  "audio/x-wav": ".wav",
  "audio/ogg": ".ogg",
  "audio/mp4": ".m4a",
  "audio/x-m4a": ".m4a",
  "audio/webm": ".webm"
};
var upload = multer({
  storage: multer.diskStorage({
    destination: (_req, file, cb) => {
      if (IMAGE_EXT_MAP[file.mimetype]) {
        cb(null, UPLOAD_IMAGES_DIR);
      } else if (AUDIO_EXT_MAP[file.mimetype]) {
        cb(null, UPLOAD_AUDIO_DIR);
      } else {
        cb(new Error("Unsupported file type. Use PNG/JPG/WebP/GIF or MP3/WAV/OGG/M4A."), "");
      }
    },
    filename: (_req, file, cb) => {
      const ext = IMAGE_EXT_MAP[file.mimetype] || AUDIO_EXT_MAP[file.mimetype] || "";
      cb(null, `${crypto7.randomUUID()}${ext}`);
    }
  }),
  limits: {
    fileSize: 40 * 1024 * 1024
  },
  fileFilter: (_req, file, cb) => {
    if (IMAGE_EXT_MAP[file.mimetype] || AUDIO_EXT_MAP[file.mimetype]) {
      cb(null, true);
    } else {
      cb(new Error("Invalid file type. Allowed formats: image (PNG/JPG/WebP/GIF) or audio (MP3/WAV/OGG/M4A)."));
    }
  }
});
var VIDEO_EXT_MAP = {
  "video/mp4": ".mp4",
  "video/quicktime": ".mov",
  "video/webm": ".webm"
};
var videoUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOAD_VIDEOS_DIR),
    filename: (_req, file, cb) => {
      const ext = VIDEO_EXT_MAP[file.mimetype] || ".mp4";
      cb(null, `${crypto7.randomUUID()}${ext}`);
    }
  }),
  limits: {
    fileSize: 150 * 1024 * 1024
  },
  fileFilter: (_req, file, cb) => {
    if (VIDEO_EXT_MAP[file.mimetype]) {
      cb(null, true);
    } else {
      cb(new Error("Unsupported video format. Allowed formats: MP4, MOV, WebM."));
    }
  }
});
var app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(express.json({ limit: "2mb" }));
app.use(cookieParser());
app.get("/uploads/:kind/:filename", (req, res) => {
  const kind = req.params.kind;
  const filename = req.params.filename;
  if (kind !== "images" && kind !== "audio" && kind !== "videos" || !/^[a-zA-Z0-9._-]+$/.test(filename)) {
    res.status(400).json({ error: "Invalid file path." });
    return;
  }
  const baseDir = kind === "images" ? UPLOAD_IMAGES_DIR : kind === "audio" ? UPLOAD_AUDIO_DIR : UPLOAD_VIDEOS_DIR;
  const resolved = path4.resolve(baseDir, filename);
  if (!resolved.startsWith(baseDir + path4.sep) || !fs4.existsSync(resolved)) {
    res.status(404).json({ error: "File not found." });
    return;
  }
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.sendFile(resolved);
});
app.get("/api/health", (_req, res) => {
  res.json({ ok: true, timestamp: (/* @__PURE__ */ new Date()).toISOString() });
});
app.get("/api/snapshot", (_req, res) => {
  res.json(getStudioSnapshot());
});
app.get("/api/events", (req, res) => {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders?.();
  res.write(`event: snapshot
data: ${JSON.stringify(getStudioSnapshot())}

`);
  const removeClient = addSseClient(res);
  req.on("close", removeClient);
});
var authAttempts = /* @__PURE__ */ new Map();
function checkAuthRateLimit(key, maxAttempts = 15, windowMs = 6e4) {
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
var signupBodySchema = z.object({
  email: z.string().trim().email("Please enter a valid email address.").max(160),
  password: z.string().min(8, "Password must be at least 8 characters.").max(128, "Password is too long."),
  display_name: z.string().trim().min(2, "Display name must be at least 2 characters.").max(80, "Display name is too long."),
  favorite_genre: z.string().trim().max(60).optional()
});
var loginBodySchema = z.object({
  email: z.string().trim().email("Please enter a valid email address.").max(160),
  password: z.string().min(1, "Password is required.").max(128)
});
var profileUpdateSchema = z.object({
  display_name: z.string().trim().min(2).max(80).optional(),
  bio: z.string().trim().max(400).optional(),
  favorite_genre: z.string().trim().max(60).optional()
});
var changePasswordSchema = z.object({
  current_password: z.string().min(1).max(128),
  new_password: z.string().min(8, "New password must be at least 8 characters.").max(128)
});
var adminUserPatchSchema = z.object({
  role: z.enum(["user", "editor", "admin"]).optional(),
  status: z.enum(["active", "suspended"]).optional(),
  display_name: z.string().trim().min(2).max(80).optional()
});
app.post("/api/auth/signup", (req, res) => {
  const clientIp = String(req.ip || req.socket.remoteAddress || "unknown");
  if (!checkAuthRateLimit(`signup:${clientIp}`, 10, 6e4)) {
    res.status(429).json({ error: "Too many signup attempts. Please wait a minute." });
    return;
  }
  const parsed = signupBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid signup data." });
    return;
  }
  const email = parsed.data.email.toLowerCase();
  if (email === ADMIN_EMAIL) {
    res.status(403).json({
      error: "This email is reserved for the studio owner. Please sign in with Google."
    });
    return;
  }
  if (findUserAuthByEmail(email)) {
    res.status(409).json({ error: "An account with this email already exists. Try signing in." });
    return;
  }
  try {
    const passwordHash = hashPassword(parsed.data.password);
    const user = createEmailUser({
      email,
      display_name: parsed.data.display_name,
      password_hash: passwordHash,
      favorite_genre: parsed.data.favorite_genre
    });
    const token = createSessionToken(user);
    recordAdminAuditLog({
      actor_email: user.email,
      actor_uid: user.id,
      action: "user.signup",
      target_type: "user",
      target_id: user.id,
      summary: `New member signed up (${user.email})`
    });
    res.status(201).json({ token, user });
  } catch (err) {
    console.error("Signup error:", err);
    res.status(500).json({ error: "Could not create your account right now." });
  }
});
app.post("/api/auth/login", (req, res) => {
  const clientIp = String(req.ip || req.socket.remoteAddress || "unknown");
  if (!checkAuthRateLimit(`login:${clientIp}`, 20, 6e4)) {
    res.status(429).json({ error: "Too many sign-in attempts. Please wait a minute." });
    return;
  }
  const parsed = loginBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid credentials." });
    return;
  }
  const email = parsed.data.email.toLowerCase();
  const record = findUserAuthByEmail(email);
  if (!record || record.auth_provider !== "email" || !record.password_hash) {
    res.status(401).json({ error: "Invalid email or password." });
    return;
  }
  if (!verifyPassword(parsed.data.password, record.password_hash)) {
    res.status(401).json({ error: "Invalid email or password." });
    return;
  }
  if (record.status === "suspended") {
    res.status(403).json({ error: "Your account has been suspended by an administrator." });
    return;
  }
  touchUserLastLogin(record.id);
  const publicUser = findUserById(record.id);
  if (!publicUser) {
    res.status(500).json({ error: "Could not load user profile." });
    return;
  }
  const token = createSessionToken(publicUser);
  res.json({ token, user: publicUser });
});
app.post("/api/auth/sync-google", requireAuthUser, (req, res) => {
  res.json({ user: req.authUser?.dbUser || null });
});
app.get("/api/auth/me", requireAuthUser, (req, res) => {
  res.json({
    user: req.authUser?.dbUser || null,
    isAdmin: Boolean(req.authUser?.isAdmin),
    authProvider: req.authUser?.authProvider || "google"
  });
});
app.put("/api/auth/me", requireAuthUser, (req, res) => {
  const userId = req.authUser?.userId;
  if (!userId) {
    res.status(400).json({ error: "User profile record not found." });
    return;
  }
  const parsed = profileUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid profile data." });
    return;
  }
  const updated = updateUserProfileFields(userId, parsed.data);
  if (!updated) {
    res.status(404).json({ error: "Account not found." });
    return;
  }
  res.json({ user: updated });
});
app.post("/api/auth/change-password", requireAuthUser, (req, res) => {
  const userId = req.authUser?.userId;
  if (!userId) {
    res.status(400).json({ error: "Password change is only available for email accounts." });
    return;
  }
  const parsed = changePasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid password input." });
    return;
  }
  const record = findUserAuthById(userId);
  if (!record || record.auth_provider !== "email" || !record.password_hash) {
    res.status(400).json({ error: "This account uses Google Sign-In and has no local password." });
    return;
  }
  if (!verifyPassword(parsed.data.current_password, record.password_hash)) {
    res.status(401).json({ error: "Your current password is incorrect." });
    return;
  }
  updateUserPasswordHash(userId, hashPassword(parsed.data.new_password));
  res.json({ ok: true });
});
app.post("/api/auth/logout", (_req, res) => {
  res.json({ ok: true });
});
app.get("/api/admin/status", async (req, res) => {
  const token = extractBearerToken(req);
  const status = await getAdminAuthStatus(token);
  res.json(status);
});
app.post("/api/admin/logout", (_req, res) => {
  res.json({ ok: true });
});
app.get("/api/admin/overview", requireAdmin, (_req, res) => {
  res.json(getAdminOverviewStats());
});
app.get("/api/admin/audit-logs", requireAdmin, (req, res) => {
  const limitRaw = req.query.limit ? Number(req.query.limit) : 50;
  res.json(getAdminAuditLogs(Number.isFinite(limitRaw) ? limitRaw : 50));
});
app.get("/api/admin/users", requireAdmin, (req, res) => {
  const search = typeof req.query.search === "string" ? req.query.search : void 0;
  const role = typeof req.query.role === "string" ? req.query.role : void 0;
  const status = typeof req.query.status === "string" ? req.query.status : void 0;
  res.json(listUsersForAdmin({ search, role, status, limit: 300 }));
});
app.patch("/api/admin/users/:id", requireAdmin, (req, res) => {
  const targetId = String(req.params.id);
  const existing = findUserById(targetId);
  if (!existing) {
    res.status(404).json({ error: "User not found." });
    return;
  }
  const parsed = adminUserPatchSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid user update." });
    return;
  }
  const isTargetOwner = existing.email.toLowerCase() === ADMIN_EMAIL;
  const isSelf = req.adminUser?.userId === existing.id;
  if (isTargetOwner && (parsed.data.role && parsed.data.role !== "admin")) {
    res.status(403).json({ error: "The primary owner account must remain an administrator." });
    return;
  }
  if ((isTargetOwner || isSelf) && parsed.data.status === "suspended") {
    res.status(403).json({ error: "You cannot suspend this administrator account." });
    return;
  }
  if (isSelf && parsed.data.role && parsed.data.role !== "admin") {
    res.status(403).json({ error: "You cannot remove your own administrator role." });
    return;
  }
  const updated = adminUpdateUserFields(targetId, parsed.data);
  if (!updated) {
    res.status(404).json({ error: "User not found." });
    return;
  }
  recordAdminAuditLog({
    actor_email: req.adminUser?.email || "admin",
    actor_uid: req.adminUser?.uid || "",
    action: "user.updated",
    target_type: "user",
    target_id: updated.id,
    summary: `Updated ${updated.email} (role: ${updated.role}, status: ${updated.status})`
  });
  res.json(updated);
});
app.delete("/api/admin/users/:id", requireAdmin, (req, res) => {
  const targetId = String(req.params.id);
  const existing = findUserById(targetId);
  if (!existing) {
    res.status(404).json({ error: "User not found." });
    return;
  }
  if (existing.email.toLowerCase() === ADMIN_EMAIL) {
    res.status(403).json({ error: "The primary owner account cannot be deleted." });
    return;
  }
  if (req.adminUser?.userId === existing.id) {
    res.status(403).json({ error: "You cannot delete your own active account." });
    return;
  }
  deleteUserById(targetId);
  recordAdminAuditLog({
    actor_email: req.adminUser?.email || "admin",
    actor_uid: req.adminUser?.uid || "",
    action: "user.deleted",
    target_type: "user",
    target_id: existing.id,
    summary: `Deleted user account ${existing.email}`
  });
  res.json({ ok: true });
});
app.get("/api/hosts", (_req, res) => {
  res.json(getAllHosts());
});
app.get("/api/hosts/:slugOrId", (req, res) => {
  const host = getHostBySlug(String(req.params.slugOrId));
  if (!host) {
    res.status(404).json({ error: "Host not found." });
    return;
  }
  res.json(host);
});
app.post("/api/hosts", requireAdmin, (req, res) => {
  const parsed = hostBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid host data." });
    return;
  }
  const d = parsed.data;
  const id = createId("host");
  const slug = slugifyHostName(d.slug || d.name) || id;
  const socialLinks = sanitizeHostSocialLinks(d.social_links);
  const ts = (/* @__PURE__ */ new Date()).toISOString();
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
  broadcastEvent("hosts:changed", getAllHosts());
  res.status(201).json(host);
});
app.put("/api/hosts/:id", requireAdmin, (req, res) => {
  const existing = getHostById(String(req.params.id));
  if (!existing) {
    res.status(404).json({ error: "Host not found." });
    return;
  }
  const parsed = hostBodySchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid host data." });
    return;
  }
  const d = parsed.data;
  const nextName = d.name ?? existing.name;
  const nextSlug = d.slug !== void 0 ? slugifyHostName(d.slug || nextName) || existing.id : existing.slug;
  const nextSocial = d.social_links !== void 0 ? sanitizeHostSocialLinks(d.social_links) : existing.social_links;
  const ts = (/* @__PURE__ */ new Date()).toISOString();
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
    d.active ?? existing.active ? 1 : 0,
    ts,
    existing.id
  );
  const updated = getHostById(existing.id);
  broadcastEvent("hosts:changed", getAllHosts());
  res.json(updated);
});
app.delete("/api/hosts/:id", requireAdmin, (req, res) => {
  const info = db.prepare("DELETE FROM hosts WHERE id = ?").run(String(req.params.id));
  if (info.changes === 0) {
    res.status(404).json({ error: "Host not found." });
    return;
  }
  broadcastEvent("hosts:changed", getAllHosts());
  res.json({ ok: true });
});
app.get("/api/shows", (_req, res) => {
  res.json(getAllShows());
});
app.post("/api/shows", requireAdmin, (req, res) => {
  const parsed = showBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid show data." });
    return;
  }
  const d = parsed.data;
  const id = createId("show");
  const ts = (/* @__PURE__ */ new Date()).toISOString();
  db.prepare(
    "INSERT INTO shows (id, title, date, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)"
  ).run(id, d.title, d.date, d.status, ts, ts);
  const show = getShowById(id);
  broadcastEvent("shows:changed", getAllShows());
  res.status(201).json(show);
});
app.put("/api/shows/:id", requireAdmin, (req, res) => {
  const existing = getShowById(String(req.params.id));
  if (!existing) {
    res.status(404).json({ error: "Show not found." });
    return;
  }
  const parsed = showBodySchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid show data." });
    return;
  }
  const d = parsed.data;
  const ts = (/* @__PURE__ */ new Date()).toISOString();
  db.prepare("UPDATE shows SET title = ?, date = ?, status = ?, updated_at = ? WHERE id = ?").run(
    d.title ?? existing.title,
    d.date ?? existing.date,
    d.status ?? existing.status,
    ts,
    existing.id
  );
  if (d.status === "published" || d.status === "live") {
    const firstSeg = getAllSegments(existing.id)[0] ?? null;
    const live = updateLiveState({
      active_show_id: existing.id,
      ...getLiveState().active_show_id !== existing.id ? { active_segment_id: firstSeg?.id ?? null } : {}
    });
    broadcastEvent("live_state:changed", live);
  }
  broadcastEvent("shows:changed", getAllShows());
  const updatedShow = getShowById(existing.id);
  if (updatedShow && d.status && d.status !== existing.status) {
    if (d.status === "published") {
      void dispatchN8nEvent("show.published", { show: updatedShow });
    } else if (d.status === "live") {
      void dispatchN8nEvent("show.live", { show: updatedShow });
    }
  }
  res.json(updatedShow);
});
app.delete("/api/shows/:id", requireAdmin, (req, res) => {
  const id = String(req.params.id);
  const info = db.prepare("DELETE FROM shows WHERE id = ?").run(id);
  if (info.changes === 0) {
    res.status(404).json({ error: "Show not found." });
    return;
  }
  const live = getLiveState();
  if (live.active_show_id === id) {
    const nextShow = getAllShows()[0] ?? null;
    const nextSeg = nextShow ? getAllSegments(nextShow.id)[0] ?? null : null;
    const updatedLive = updateLiveState({
      active_show_id: nextShow?.id ?? null,
      active_segment_id: nextSeg?.id ?? null,
      is_playing: false
    });
    broadcastEvent("live_state:changed", updatedLive);
  }
  broadcastEvent("shows:changed", getAllShows());
  broadcastEvent("segments:changed", getAllSegments());
  res.json({ ok: true });
});
app.get("/api/segments", (req, res) => {
  const showId = typeof req.query.show_id === "string" ? req.query.show_id : void 0;
  res.json(getAllSegments(showId));
});
app.put("/api/segments/reorder", requireAdmin, (req, res) => {
  const parsed = z.object({
    show_id: z.string().min(1),
    ordered_ids: z.array(z.string().min(1)).min(1)
  }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid segment order." });
    return;
  }
  const ts = (/* @__PURE__ */ new Date()).toISOString();
  const stmt = db.prepare(
    "UPDATE segments SET sort_order = ?, updated_at = ? WHERE id = ? AND show_id = ?"
  );
  const tx = db.transaction((ids, showId) => {
    ids.forEach((segId, idx) => stmt.run(idx, ts, segId, showId));
  });
  tx(parsed.data.ordered_ids, parsed.data.show_id);
  broadcastEvent("segments:changed", getAllSegments());
  res.json(getAllSegments(parsed.data.show_id));
});
app.post("/api/segments", requireAdmin, (req, res) => {
  const parsed = segmentBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid segment data." });
    return;
  }
  const d = parsed.data;
  if (!getShowById(d.show_id)) {
    res.status(404).json({ error: "Selected show does not exist." });
    return;
  }
  const existingSegs = getAllSegments(d.show_id);
  const sortOrder = d.sort_order ?? existingSegs.length;
  const resolvedTrack = d.track_id ? getTrackById(d.track_id) : null;
  const id = createId("seg");
  const ts = (/* @__PURE__ */ new Date()).toISOString();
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
    d.track_url || resolvedTrack?.audio_url || "",
    ts,
    ts
  );
  broadcastEvent("segments:changed", getAllSegments());
  res.status(201).json(getSegmentById(id));
});
app.put("/api/segments/:id", requireAdmin, (req, res) => {
  const existing = getSegmentById(String(req.params.id));
  if (!existing) {
    res.status(404).json({ error: "Segment not found." });
    return;
  }
  const parsed = segmentBodySchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid segment data." });
    return;
  }
  const d = parsed.data;
  const nextTrackId = d.track_id !== void 0 ? d.track_id : existing.track_id;
  const resolvedTrack = nextTrackId ? getTrackById(nextTrackId) : null;
  const nextTrackUrl = d.track_url !== void 0 ? d.track_url : resolvedTrack?.audio_url ?? existing.track_url;
  const ts = (/* @__PURE__ */ new Date()).toISOString();
  db.prepare(`
    UPDATE segments
    SET sort_order = ?, type = ?, host_id = ?, script = ?, duration = ?,
        track_id = ?, track_url = ?, updated_at = ?
    WHERE id = ?
  `).run(
    d.sort_order ?? existing.sort_order,
    d.type ?? existing.type,
    d.host_id !== void 0 ? d.host_id : existing.host_id,
    d.script ?? existing.script,
    d.duration ?? existing.duration,
    nextTrackId,
    nextTrackUrl,
    ts,
    existing.id
  );
  broadcastEvent("segments:changed", getAllSegments());
  res.json(getSegmentById(existing.id));
});
app.delete("/api/segments/:id", requireAdmin, (req, res) => {
  const id = String(req.params.id);
  const info = db.prepare("DELETE FROM segments WHERE id = ?").run(id);
  if (info.changes === 0) {
    res.status(404).json({ error: "Segment not found." });
    return;
  }
  const live = getLiveState();
  if (live.active_segment_id === id && live.active_show_id) {
    const first = getAllSegments(live.active_show_id)[0] ?? null;
    broadcastEvent(
      "live_state:changed",
      updateLiveState({ active_segment_id: first?.id ?? null })
    );
  }
  broadcastEvent("segments:changed", getAllSegments());
  res.json({ ok: true });
});
app.get("/api/tracks", (_req, res) => {
  res.json(getAllTracks());
});
app.post("/api/tracks", requireAdmin, (req, res) => {
  const parsed = trackBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid track data." });
    return;
  }
  const d = parsed.data;
  const id = createId("track");
  const slug = ensureUniqueTrackSlug(d.slug || `${d.artist}-${d.title}`);
  const ts = (/* @__PURE__ */ new Date()).toISOString();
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
  broadcastEvent("tracks:changed", getAllTracks());
  res.status(201).json(getTrackById(id));
});
app.put("/api/tracks/:id", requireAdmin, (req, res) => {
  const existing = getTrackById(String(req.params.id));
  if (!existing) {
    res.status(404).json({ error: "Track not found." });
    return;
  }
  const parsed = trackBodySchema.extend({ votes: z.number().int().min(0).optional() }).partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid track data." });
    return;
  }
  const d = parsed.data;
  const nextTitle = d.title ?? existing.title;
  const nextArtist = d.artist ?? existing.artist;
  const nextSlug = d.slug || d.title || d.artist ? ensureUniqueTrackSlug(d.slug || `${nextArtist}-${nextTitle}`, existing.id) : existing.slug;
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
  broadcastEvent("tracks:changed", getAllTracks());
  res.json(getTrackById(existing.id));
});
app.delete("/api/tracks/:id", requireAdmin, (req, res) => {
  const info = db.prepare("DELETE FROM tracks WHERE id = ?").run(String(req.params.id));
  if (info.changes === 0) {
    res.status(404).json({ error: "Track not found." });
    return;
  }
  broadcastEvent("tracks:changed", getAllTracks());
  res.json({ ok: true });
});
async function handleVerifiedTrackVote(req, res) {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: "Sign in or create an account to vote on the chart." });
    return;
  }
  let user;
  try {
    user = await verifyAnyAuthToken(token);
  } catch {
    res.status(401).json({ error: "Could not verify your sign-in." });
    return;
  }
  if (!user || !user.emailVerified) {
    res.status(401).json({ error: "A verified account is required to vote." });
    return;
  }
  const clientIp = String(req.ip || req.socket.remoteAddress || "");
  const limitCheck = checkVoteRateLimit(user.uid, clientIp);
  if (!limitCheck.ok) {
    res.setHeader("Retry-After", String(limitCheck.retryAfterSec ?? 60));
    res.status(429).json({ error: "Too many votes in a short time. Please wait a minute." });
    return;
  }
  const trackId = String(req.params.id);
  const result = castOrToggleTrackVote({ userId: user.uid, trackId });
  if (!result) {
    res.status(404).json({ error: "Track not found." });
    return;
  }
  void dispatchN8nEvent("track.voted", { track: result.track, action: result.action });
  res.json({
    action: result.action,
    vote_id: result.vote_id,
    track: result.track,
    voted_track_ids: result.voted_track_ids,
    tracks: result.tracks,
    segments: getAllSegments()
  });
}
app.post("/api/tracks/:id/vote", (req, res) => {
  void handleVerifiedTrackVote(req, res);
});
app.get("/api/chart", async (req, res) => {
  const token = extractBearerToken(req);
  let viewerUid = null;
  if (token) {
    try {
      const verified = await verifyAnyAuthToken(token);
      if (verified) viewerUid = verified.uid;
    } catch {
      viewerUid = null;
    }
  }
  const week = typeof req.query.week === "string" ? req.query.week : void 0;
  const genre = typeof req.query.genre === "string" ? req.query.genre : void 0;
  const search = typeof req.query.search === "string" ? req.query.search : void 0;
  const limitParam = req.query.limit ? Number(req.query.limit) : 100;
  res.json(
    getChartSnapshot({
      week,
      genre,
      search,
      limit: Number.isFinite(limitParam) ? limitParam : 100,
      viewerUid
    })
  );
});
app.get("/api/chart/weeks", (_req, res) => {
  res.json(getAvailableChartWeeks());
});
app.get("/api/chart/tracks/:slug", async (req, res) => {
  const rawSlug = String(req.params.slug || "").trim().toLowerCase();
  if (!rawSlug || !/^[a-z0-9-]+$/.test(rawSlug)) {
    res.status(400).json({ error: "Invalid track slug." });
    return;
  }
  const token = extractBearerToken(req);
  let viewerUid = null;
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
    res.status(404).json({ error: "Track not found." });
    return;
  }
  res.json(detail);
});
app.post("/api/chart/tracks/:id/vote", (req, res) => {
  void handleVerifiedTrackVote(req, res);
});
app.post("/api/admin/chart/rollover", requireAdmin, (req, res) => {
  const parsed = z.object({
    week_id: z.string().regex(/^[0-9]{4}-W[0-5][0-9]$/).optional()
  }).safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid ISO week format (use YYYY-Www)." });
    return;
  }
  const summary = computeWeeklyChartRollover({
    targetWeekId: parsed.data.week_id,
    source: "manual"
  });
  res.json(summary);
});
app.post("/api/upload", requireAdmin, (req, res) => {
  upload.single("file")(req, res, (err) => {
    if (err) {
      const msg = err instanceof Error ? err.message : "Upload failed.";
      res.status(400).json({ error: msg });
      return;
    }
    const file = req.file;
    if (!file) {
      res.status(400).json({ error: "No file was received." });
      return;
    }
    const kind = IMAGE_EXT_MAP[file.mimetype] ? "images" : "audio";
    const url = `/uploads/${kind}/${file.filename}`;
    res.status(201).json({
      url,
      kind,
      filename: file.filename,
      size: file.size,
      mimetype: file.mimetype
    });
  });
});
app.post("/api/generate-script", requireAdmin, async (req, res) => {
  const parsed = z.object({
    segment_type: z.enum(["intro", "track", "interview", "news", "outro"]),
    host_id: z.string().min(1),
    track_id: z.string().nullable().optional(),
    show_title: z.string().max(180).optional(),
    notes: z.string().max(800).optional()
  }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid parameters for script generator." });
    return;
  }
  const host = getHostById(parsed.data.host_id);
  if (!host) {
    res.status(404).json({ error: "Host not found." });
    return;
  }
  const track = parsed.data.track_id ? getTrackById(parsed.data.track_id) : null;
  try {
    const script = await generateHostScript({
      segmentType: parsed.data.segment_type,
      host,
      track,
      showTitle: parsed.data.show_title,
      notes: parsed.data.notes
    });
    res.json({ script });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not generate script with AI right now.";
    res.status(502).json({ error: message });
  }
});
app.get("/api/live-state", (_req, res) => {
  res.json(getLiveState());
});
app.post("/api/live-control", requireAdmin, (req, res) => {
  const parsed = z.object({
    action: z.enum([
      "start",
      "pause",
      "next",
      "prev",
      "select_show",
      "select_segment",
      "camera",
      "screen",
      "trigger_lower_third",
      "banner"
    ]).optional(),
    show_id: z.string().nullable().optional(),
    segment_id: z.string().nullable().optional(),
    camera_mode: z.enum(["wide", "closeup", "twoshot"]).optional(),
    screen_mode: z.enum(["logo", "now_playing", "visualizer", "closeup"]).optional(),
    host_id: z.string().nullable().optional(),
    banner_message: z.string().max(260).optional()
  }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid live command." });
    return;
  }
  const d = parsed.data;
  const current = getLiveState();
  let next = current;
  if (d.action === "start") {
    const showId = d.show_id ?? current.active_show_id ?? getAllShows()[0]?.id ?? null;
    const segs = showId ? getAllSegments(showId) : [];
    const activeSegId = current.active_show_id === showId && current.active_segment_id ? current.active_segment_id : segs[0]?.id ?? null;
    next = updateLiveState({
      active_show_id: showId,
      active_segment_id: activeSegId,
      is_playing: true
    });
  } else if (d.action === "pause") {
    next = updateLiveState({ is_playing: false });
  } else if (d.action === "next" || d.action === "prev") {
    const showId = current.active_show_id ?? getAllShows()[0]?.id ?? null;
    const segs = showId ? getAllSegments(showId) : [];
    if (segs.length > 0) {
      const idx = Math.max(
        0,
        segs.findIndex((s) => s.id === current.active_segment_id)
      );
      const nextIdx = d.action === "next" ? (idx + 1) % segs.length : (idx - 1 + segs.length) % segs.length;
      const target = segs[nextIdx];
      next = updateLiveState({
        active_show_id: showId,
        active_segment_id: target.id,
        screen_mode: target.type === "track" ? "now_playing" : current.screen_mode,
        lower_third_host_id: target.host_id,
        lower_third_nonce: current.lower_third_nonce + 1
      });
    }
  } else if (d.action === "select_show") {
    const showId = d.show_id ?? null;
    const segs = showId ? getAllSegments(showId) : [];
    next = updateLiveState({
      active_show_id: showId,
      active_segment_id: segs[0]?.id ?? null
    });
  } else if (d.action === "select_segment" && d.segment_id) {
    const seg = getSegmentById(d.segment_id);
    if (seg) {
      next = updateLiveState({
        active_show_id: seg.show_id,
        active_segment_id: seg.id,
        lower_third_host_id: seg.host_id,
        lower_third_nonce: current.lower_third_nonce + 1
      });
    }
  } else if (d.action === "camera" && d.camera_mode) {
    next = updateLiveState({ camera_mode: d.camera_mode });
  } else if (d.action === "screen" && d.screen_mode) {
    next = updateLiveState({ screen_mode: d.screen_mode });
  } else if (d.action === "trigger_lower_third") {
    next = updateLiveState({
      lower_third_host_id: d.host_id ?? null,
      lower_third_nonce: current.lower_third_nonce + 1
    });
  } else if (d.action === "banner") {
    next = updateLiveState({ banner_message: d.banner_message ?? "" });
  }
  broadcastEvent("live_state:changed", next);
  res.json(next);
});
app.get("/api/chat", (_req, res) => {
  res.json(getRecentChatMessages(60));
});
app.post("/api/chat", (req, res) => {
  const parsed = z.object({
    author: z.string().trim().min(1).max(40),
    text: z.string().trim().min(1).max(320)
  }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Enter both a name and a message (max 320 characters)." });
    return;
  }
  const id = createId("chat");
  const ts = (/* @__PURE__ */ new Date()).toISOString();
  db.prepare("INSERT INTO chat_messages (id, author, text, created_at) VALUES (?, ?, ?, ?)").run(
    id,
    parsed.data.author,
    parsed.data.text,
    ts
  );
  const msg = { id, author: parsed.data.author, text: parsed.data.text, created_at: ts };
  broadcastEvent("chat:message", msg);
  void dispatchN8nEvent("chat.message", { message: msg });
  res.status(201).json(msg);
});
app.delete("/api/chat/:id", requireAdmin, (req, res) => {
  db.prepare("DELETE FROM chat_messages WHERE id = ?").run(String(req.params.id));
  broadcastEvent("chat:refresh", getRecentChatMessages(60));
  res.json({ ok: true });
});
var ALLOWED_EMOJIS = /* @__PURE__ */ new Set(["\u{1F525}", "\u2764\uFE0F", "\u{1F3B5}", "\u{1F44F}", "\u{1F64C}", "\u2728"]);
app.post("/api/reactions", (req, res) => {
  const parsed = z.object({
    emoji: z.string().min(1).max(8),
    author: z.string().trim().max(40).optional()
  }).safeParse(req.body);
  if (!parsed.success || !ALLOWED_EMOJIS.has(parsed.data.emoji)) {
    res.status(400).json({ error: "Invalid reaction." });
    return;
  }
  const burst = {
    id: createId("react"),
    emoji: parsed.data.emoji,
    author: parsed.data.author,
    ts: Date.now()
  };
  broadcastEvent("reaction:burst", burst);
  res.status(201).json(burst);
});
var postCategorySchema = z.enum([
  "News",
  "Broadcast",
  "Artist",
  "Chart",
  "Social",
  "Studio"
]);
var postChannelSchema = z.enum([
  "web",
  "instagram",
  "tiktok",
  "youtube",
  "newsletter",
  "discord"
]);
var postStatusSchema = z.enum(["draft", "scheduled", "published", "archived"]);
var postBodySchema = z.object({
  title: z.string().trim().min(1).max(160),
  slug: z.string().trim().max(120).optional(),
  excerpt: z.string().trim().max(400).optional().default(""),
  body: z.string().trim().max(2e4).optional().default(""),
  category: postCategorySchema.optional().default("News"),
  tags: z.array(z.string().trim().max(32)).max(12).optional().default([]),
  seo_title: z.string().trim().max(90).optional().default(""),
  seo_description: z.string().trim().max(200).optional().default(""),
  seo_keywords: z.string().trim().max(300).optional().default(""),
  channels: z.array(postChannelSchema).min(1).max(6).optional().default(["web"]),
  status: postStatusSchema.optional().default("draft"),
  host_id: z.string().trim().nullable().optional().default(null),
  show_id: z.string().trim().nullable().optional().default(null),
  cover_url: safeUrlSchema.optional().default(""),
  scheduled_for: z.string().datetime({ offset: true }).nullable().optional().default(null)
});
function broadcastPublicPosts(incomingPost) {
  broadcastEvent("posts:published", getAllPosts({ status: "published", limit: 200 }));
  if (incomingPost) {
    broadcastEvent("post:incoming", incomingPost);
  }
}
app.get("/api/posts", async (req, res) => {
  const token = extractBearerToken(req);
  const authStatus = await getAdminAuthStatus(token);
  const rawStatus = typeof req.query.status === "string" ? req.query.status : void 0;
  const parsedStatus = rawStatus ? postStatusSchema.safeParse(rawStatus) : null;
  if (!authStatus.isAdmin) {
    res.json(getAllPosts({ status: "published", limit: 200 }));
    return;
  }
  if (parsedStatus && parsedStatus.success) {
    res.json(getAllPosts({ status: parsedStatus.data, limit: 200 }));
    return;
  }
  res.json(getAllPosts({ limit: 200 }));
});
app.get("/api/posts/overview", requireAdmin, (_req, res) => {
  const stats = getPostMatrixStats();
  const taxonomy = getPostTaxonomySummary();
  const upcoming = getAllPosts({ status: "scheduled", limit: 150 }).filter((p) => Boolean(p.scheduled_for)).sort((a, b) => new Date(a.scheduled_for).getTime() - new Date(b.scheduled_for).getTime()).slice(0, 12).map((p) => ({
    id: p.id,
    title: p.title,
    slug: p.slug,
    category: p.category,
    tags: p.tags,
    host_id: p.host_id,
    channels: p.channels,
    scheduled_for: p.scheduled_for,
    cover_url: p.cover_url
  }));
  res.json({
    stats,
    upcoming,
    categories: taxonomy.categories,
    tags: taxonomy.tags
  });
});
app.get("/api/posts/matrix", requireAdmin, (_req, res) => {
  res.json(getPostMatrixStats());
});
app.post("/api/posts/setup-matrix", requireAdmin, (_req, res) => {
  const result = setupPostMatrix255025();
  res.json(result);
});
app.post("/api/posts/schedule-matrix", requireAdmin, (req, res) => {
  const postsPerDay = Number(req.body?.posts_per_day ?? 2);
  const result = scheduleMatrixDrafts({
    postsPerDay: Number.isFinite(postsPerDay) ? postsPerDay : 2
  });
  res.json(result);
});
app.get("/api/posts/:id", async (req, res) => {
  const post = getPostById(String(req.params.id));
  if (!post) {
    res.status(404).json({ error: "Post not found." });
    return;
  }
  if (post.status !== "published") {
    const authStatus = await getAdminAuthStatus(extractBearerToken(req));
    if (!authStatus.isAdmin) {
      res.status(404).json({ error: "Post not found." });
      return;
    }
  }
  res.json(post);
});
app.post("/api/posts/generate", requireAdmin, async (req, res) => {
  const parsed = z.object({
    topic: z.string().trim().min(3).max(400),
    category: postCategorySchema.optional().default("News"),
    channels: z.array(postChannelSchema).optional().default(["web"]),
    host_id: z.string().nullable().optional(),
    show_id: z.string().nullable().optional()
  }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Briefly describe what the post should be about (at least 3 characters)." });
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
      showTitle: show?.title
    });
    res.json(draft);
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : "Could not generate post with AI right now."
    });
  }
});
app.post("/api/posts", requireAdmin, (req, res) => {
  const parsed = postBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid post data." });
    return;
  }
  const d = parsed.data;
  const id = createId("post");
  const slug = ensureUniquePostSlug(d.slug || d.title);
  const ts = (/* @__PURE__ */ new Date()).toISOString();
  const hostId = d.host_id && getHostById(d.host_id) ? d.host_id : null;
  const showId = d.show_id && getShowById(d.show_id) ? d.show_id : null;
  const publishedAt = d.status === "published" ? ts : null;
  const normalizedTags = normalizeTags(d.tags);
  const finalTags = normalizedTags.length > 0 ? normalizedTags : buildAutoTags(d.title, d.excerpt, d.category);
  const autoSeo = buildAutoSeo({
    title: d.title,
    excerpt: d.excerpt,
    body: d.body,
    category: d.category,
    tags: finalTags
  });
  const seoTitle = d.seo_title || autoSeo.seo_title;
  const seoDescription = d.seo_description || autoSeo.seo_description;
  const seoKeywords = d.seo_keywords || autoSeo.seo_keywords;
  db.prepare(`
    INSERT INTO posts (
      id, title, slug, excerpt, body, category, tags, seo_title, seo_description, seo_keywords,
      channels, status, host_id, show_id, cover_url, external_source, scheduled_for, published_at,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'admin', ?, ?, ?, ?)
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
    d.status === "scheduled" ? d.scheduled_for : null,
    publishedAt,
    ts,
    ts
  );
  const created = getPostById(id);
  if (created.status === "published") {
    broadcastPublicPosts(created);
    void dispatchN8nEvent("post.published", { post: created, trigger: "admin_create" });
  } else if (created.status === "scheduled") {
    void dispatchN8nEvent("post.scheduled", { post: created, trigger: "admin_create" });
  } else {
    void dispatchN8nEvent("post.created", { post: created, trigger: "admin_create" });
  }
  res.status(201).json(created);
});
app.put("/api/posts/:id", requireAdmin, (req, res) => {
  const existing = getPostById(String(req.params.id));
  if (!existing) {
    res.status(404).json({ error: "Post not found." });
    return;
  }
  const parsed = postBodySchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid post data." });
    return;
  }
  const d = parsed.data;
  const ts = (/* @__PURE__ */ new Date()).toISOString();
  const nextStatus = d.status ?? existing.status;
  const nextTitle = d.title ?? existing.title;
  const nextExcerpt = d.excerpt ?? existing.excerpt;
  const nextBody = d.body ?? existing.body;
  const nextCategory = d.category ?? existing.category;
  const nextSlug = d.slug || d.title && d.title !== existing.title ? ensureUniquePostSlug(d.slug || d.title || existing.slug, existing.id) : existing.slug;
  const nextTags = d.tags !== void 0 ? (() => {
    const norm = normalizeTags(d.tags);
    return norm.length > 0 ? norm : buildAutoTags(nextTitle, nextExcerpt, nextCategory);
  })() : existing.tags;
  const autoSeo = buildAutoSeo({
    title: nextTitle,
    excerpt: nextExcerpt,
    body: nextBody,
    category: nextCategory,
    tags: nextTags
  });
  const nextSeoTitle = d.seo_title !== void 0 ? d.seo_title || autoSeo.seo_title : existing.seo_title || autoSeo.seo_title;
  const nextSeoDescription = d.seo_description !== void 0 ? d.seo_description || autoSeo.seo_description : existing.seo_description || autoSeo.seo_description;
  const nextSeoKeywords = d.seo_keywords !== void 0 ? d.seo_keywords || autoSeo.seo_keywords : existing.seo_keywords || autoSeo.seo_keywords;
  const nextHostId = d.host_id !== void 0 ? d.host_id && getHostById(d.host_id) ? d.host_id : null : existing.host_id;
  const nextShowId = d.show_id !== void 0 ? d.show_id && getShowById(d.show_id) ? d.show_id : null : existing.show_id;
  const nextScheduledFor = nextStatus === "scheduled" ? d.scheduled_for !== void 0 ? d.scheduled_for : existing.scheduled_for : null;
  const nextPublishedAt = nextStatus === "published" ? existing.published_at || ts : existing.published_at;
  db.prepare(`
    UPDATE posts
    SET title = ?, slug = ?, excerpt = ?, body = ?, category = ?, tags = ?,
        seo_title = ?, seo_description = ?, seo_keywords = ?, channels = ?,
        status = ?, host_id = ?, show_id = ?, cover_url = ?,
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
    nextScheduledFor,
    nextPublishedAt,
    ts,
    existing.id
  );
  const updated = getPostById(existing.id);
  if (updated.status === "published" || existing.status === "published") {
    broadcastPublicPosts(updated.status === "published" && existing.status !== "published" ? updated : void 0);
  }
  if (updated.status === "published" && existing.status !== "published") {
    void dispatchN8nEvent("post.published", { post: updated, trigger: "admin_update" });
  } else if (updated.status === "scheduled" && existing.status !== "scheduled") {
    void dispatchN8nEvent("post.scheduled", { post: updated, trigger: "admin_update" });
  } else {
    void dispatchN8nEvent("post.updated", { post: updated, trigger: "admin_update" });
  }
  res.json(updated);
});
app.post("/api/posts/:id/publish", requireAdmin, (req, res) => {
  const existing = getPostById(String(req.params.id));
  if (!existing) {
    res.status(404).json({ error: "Post not found." });
    return;
  }
  const ts = (/* @__PURE__ */ new Date()).toISOString();
  db.prepare(
    "UPDATE posts SET status = 'published', published_at = COALESCE(published_at, ?), scheduled_for = NULL, updated_at = ? WHERE id = ?"
  ).run(ts, ts, existing.id);
  const updated = getPostById(existing.id);
  broadcastPublicPosts(updated);
  void dispatchN8nEvent("post.published", { post: updated, trigger: "admin_publish" });
  res.json(updated);
});
app.delete("/api/posts/:id", requireAdmin, (req, res) => {
  const id = String(req.params.id);
  const existing = getPostById(id);
  if (!existing) {
    res.status(404).json({ error: "Post not found." });
    return;
  }
  db.prepare("DELETE FROM posts WHERE id = ?").run(id);
  if (existing.status === "published") {
    broadcastPublicPosts();
  }
  void dispatchN8nEvent("post.deleted", { post_id: id, title: existing.title });
  res.json({ ok: true });
});
var n8nEventSchema = z.enum([
  "*",
  "post.created",
  "post.updated",
  "post.scheduled",
  "post.published",
  "post.deleted",
  "show.published",
  "show.live",
  "track.voted",
  "chat.message",
  "system.test"
]);
var n8nScopeSchema = z.enum(["posts:read", "posts:write", "live:control", "shows:read"]);
var n8nWebhookBodySchema = z.object({
  name: z.string().trim().min(1).max(120),
  url: z.string().trim().min(8).max(600),
  events: z.array(n8nEventSchema).min(1).max(12).optional().default(["post.published"]),
  signing_secret: z.string().max(200).optional(),
  clear_secret: z.boolean().optional(),
  enabled: z.boolean().optional().default(true)
});
app.get("/api/n8n/webhooks", requireAdmin, (_req, res) => {
  res.json(getAllN8nWebhooks());
});
app.post("/api/n8n/webhooks", requireAdmin, async (req, res) => {
  const parsed = n8nWebhookBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid webhook configuration." });
    return;
  }
  const d = parsed.data;
  const urlCheck = await validateOutboundWebhookUrl(d.url);
  if (!urlCheck.ok) {
    res.status(400).json({ error: urlCheck.error });
    return;
  }
  const id = createId("n8nhook");
  const ts = (/* @__PURE__ */ new Date()).toISOString();
  db.prepare(`
    INSERT INTO n8n_webhooks (
      id, name, url, events, signing_secret, enabled, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    d.name,
    urlCheck.url.toString(),
    JSON.stringify(Array.from(new Set(d.events))),
    d.signing_secret?.trim() ?? "",
    d.enabled ? 1 : 0,
    ts,
    ts
  );
  res.status(201).json(getN8nWebhookById(id));
});
app.put("/api/n8n/webhooks/:id", requireAdmin, async (req, res) => {
  const existing = getInternalN8nWebhookById(String(req.params.id));
  if (!existing) {
    res.status(404).json({ error: "Webhook not found." });
    return;
  }
  const parsed = n8nWebhookBodySchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid webhook configuration." });
    return;
  }
  const d = parsed.data;
  let nextUrl = existing.url;
  if (d.url !== void 0 && d.url !== existing.url) {
    const urlCheck = await validateOutboundWebhookUrl(d.url);
    if (!urlCheck.ok) {
      res.status(400).json({ error: urlCheck.error });
      return;
    }
    nextUrl = urlCheck.url.toString();
  }
  const nextSecret = d.clear_secret ? "" : d.signing_secret !== void 0 && d.signing_secret.trim().length > 0 ? d.signing_secret.trim() : existing.signing_secret;
  const ts = (/* @__PURE__ */ new Date()).toISOString();
  db.prepare(`
    UPDATE n8n_webhooks
    SET name = ?, url = ?, events = ?, signing_secret = ?, enabled = ?, updated_at = ?
    WHERE id = ?
  `).run(
    d.name ?? existing.name,
    nextUrl,
    JSON.stringify(Array.from(new Set(d.events ?? existing.events))),
    nextSecret,
    d.enabled ?? existing.enabled ? 1 : 0,
    ts,
    existing.id
  );
  res.json(getN8nWebhookById(existing.id));
});
app.delete("/api/n8n/webhooks/:id", requireAdmin, (req, res) => {
  const info = db.prepare("DELETE FROM n8n_webhooks WHERE id = ?").run(String(req.params.id));
  if (info.changes === 0) {
    res.status(404).json({ error: "Webhook not found." });
    return;
  }
  res.json({ ok: true });
});
app.post("/api/n8n/webhooks/:id/test", requireAdmin, async (req, res) => {
  const webhook = getInternalN8nWebhookById(String(req.params.id));
  if (!webhook) {
    res.status(404).json({ error: "Webhook not found." });
    return;
  }
  const log = await deliverToWebhook(webhook, "system.test", {
    message: "Test ping from Jacobi Music TV Control Room",
    webhook_name: webhook.name
  });
  res.json({ log, webhook: getN8nWebhookById(webhook.id) });
});
app.get("/api/n8n/logs", requireAdmin, (req, res) => {
  const limitParam = Number(req.query.limit || 60);
  res.json(getRecentN8nLogs(Number.isFinite(limitParam) ? limitParam : 60));
});
app.post("/api/n8n/logs/:id/retry", requireAdmin, async (req, res) => {
  const retried = await retryN8nDelivery(String(req.params.id));
  if (!retried) {
    res.status(404).json({ error: "Could not retry this delivery (the webhook may no longer exist)." });
    return;
  }
  res.json(retried);
});
app.get("/api/n8n/api-keys", requireAdmin, (_req, res) => {
  res.json(getAllN8nApiKeys());
});
app.post("/api/n8n/api-keys", requireAdmin, (req, res) => {
  const parsed = z.object({
    name: z.string().trim().min(1).max(100),
    scopes: z.array(n8nScopeSchema).min(1).max(4).optional().default(["posts:read", "posts:write", "shows:read"])
  }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Provide a name and at least one permission scope for the API key." });
    return;
  }
  const generated = generateN8nApiKey();
  const id = createId("n8nkey");
  const ts = (/* @__PURE__ */ new Date()).toISOString();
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
  res.status(201).json({ api_key: row, plaintext_key: generated.plaintext });
});
app.delete("/api/n8n/api-keys/:id", requireAdmin, (req, res) => {
  const info = db.prepare("UPDATE n8n_api_keys SET revoked = 1 WHERE id = ?").run(String(req.params.id));
  if (info.changes === 0) {
    res.status(404).json({ error: "API key not found." });
    return;
  }
  res.json({ ok: true });
});
app.get("/api/n8n/inbound/posts", requireN8nApiKey("posts:read"), (req, res) => {
  const rawStatus = typeof req.query.status === "string" ? req.query.status : void 0;
  const parsedStatus = rawStatus ? postStatusSchema.safeParse(rawStatus) : null;
  const posts = parsedStatus && parsedStatus.success ? getAllPosts({ status: parsedStatus.data, limit: 100 }) : getAllPosts({ limit: 100 });
  insertN8nLog({
    webhook_id: null,
    webhook_name: req.n8nKeyName || "n8n API",
    event: "inbound.posts.list",
    direction: "inbound",
    target_url: req.originalUrl,
    status_code: 200,
    ok: true,
    duration_ms: 0,
    payload_json: JSON.stringify({ status: rawStatus ?? "all", returned: posts.length })
  });
  res.json({ posts });
});
app.post("/api/n8n/inbound/posts", requireN8nApiKey("posts:write"), (req, res) => {
  const startedAt = Date.now();
  const parsed = postBodySchema.safeParse(req.body);
  if (!parsed.success) {
    insertN8nLog({
      webhook_id: null,
      webhook_name: req.n8nKeyName || "n8n API",
      event: "inbound.post.create",
      direction: "inbound",
      target_url: req.originalUrl,
      status_code: 400,
      ok: false,
      duration_ms: Date.now() - startedAt,
      payload_json: JSON.stringify(req.body ?? {}),
      error_message: parsed.error.issues[0]?.message || "Validation error"
    });
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid post data." });
    return;
  }
  const d = parsed.data;
  const id = createId("post");
  const slug = ensureUniquePostSlug(d.slug || d.title);
  const ts = (/* @__PURE__ */ new Date()).toISOString();
  const hostId = d.host_id && getHostById(d.host_id) ? d.host_id : null;
  const showId = d.show_id && getShowById(d.show_id) ? d.show_id : null;
  const publishedAt = d.status === "published" ? ts : null;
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
    d.status === "scheduled" ? d.scheduled_for : null,
    publishedAt,
    ts,
    ts
  );
  const created = getPostById(id);
  if (created.status === "published") {
    broadcastPublicPosts(created);
  }
  insertN8nLog({
    webhook_id: null,
    webhook_name: req.n8nKeyName || "n8n API",
    event: "inbound.post.create",
    direction: "inbound",
    target_url: req.originalUrl,
    status_code: 201,
    ok: true,
    duration_ms: Date.now() - startedAt,
    payload_json: JSON.stringify({ post_id: created.id, title: created.title, status: created.status })
  });
  res.status(201).json(created);
});
app.patch("/api/n8n/inbound/posts/:id", requireN8nApiKey("posts:write"), (req, res) => {
  const startedAt = Date.now();
  const existing = getPostById(String(req.params.id));
  if (!existing) {
    res.status(404).json({ error: "Post not found." });
    return;
  }
  const parsed = postBodySchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid post data." });
    return;
  }
  const d = parsed.data;
  const ts = (/* @__PURE__ */ new Date()).toISOString();
  const nextStatus = d.status ?? existing.status;
  const nextPublishedAt = nextStatus === "published" ? existing.published_at || ts : existing.published_at;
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
    nextStatus === "scheduled" ? d.scheduled_for ?? existing.scheduled_for : null,
    nextPublishedAt,
    ts,
    existing.id
  );
  const updated = getPostById(existing.id);
  if (updated.status === "published" || existing.status === "published") {
    broadcastPublicPosts(updated.status === "published" && existing.status !== "published" ? updated : void 0);
  }
  insertN8nLog({
    webhook_id: null,
    webhook_name: req.n8nKeyName || "n8n API",
    event: "inbound.post.update",
    direction: "inbound",
    target_url: req.originalUrl,
    status_code: 200,
    ok: true,
    duration_ms: Date.now() - startedAt,
    payload_json: JSON.stringify({ post_id: updated.id, status: updated.status })
  });
  res.json(updated);
});
app.get("/api/n8n/inbound/shows", requireN8nApiKey("shows:read"), (req, res) => {
  const shows = getAllShows();
  const segments = getAllSegments();
  insertN8nLog({
    webhook_id: null,
    webhook_name: req.n8nKeyName || "n8n API",
    event: "inbound.shows.list",
    direction: "inbound",
    target_url: req.originalUrl,
    status_code: 200,
    ok: true,
    duration_ms: 0,
    payload_json: JSON.stringify({ shows: shows.length, segments: segments.length })
  });
  res.json({ shows, segments });
});
app.post("/api/n8n/inbound/live-control", requireN8nApiKey("live:control"), (req, res) => {
  const startedAt = Date.now();
  const parsed = z.object({
    action: z.enum(["start", "pause", "next", "prev", "camera", "screen", "banner"]),
    camera_mode: z.enum(["wide", "closeup", "twoshot"]).optional(),
    screen_mode: z.enum(["logo", "now_playing", "visualizer", "closeup"]).optional(),
    banner_message: z.string().max(260).optional()
  }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid live command from n8n." });
    return;
  }
  const d = parsed.data;
  const current = getLiveState();
  let next = current;
  if (d.action === "start") next = updateLiveState({ is_playing: true });
  else if (d.action === "pause") next = updateLiveState({ is_playing: false });
  else if (d.action === "camera" && d.camera_mode) next = updateLiveState({ camera_mode: d.camera_mode });
  else if (d.action === "screen" && d.screen_mode) next = updateLiveState({ screen_mode: d.screen_mode });
  else if (d.action === "banner") next = updateLiveState({ banner_message: d.banner_message ?? "" });
  else if (d.action === "next" || d.action === "prev") {
    const segs = current.active_show_id ? getAllSegments(current.active_show_id) : [];
    if (segs.length > 0) {
      const idx = Math.max(0, segs.findIndex((s) => s.id === current.active_segment_id));
      const nextIdx = d.action === "next" ? (idx + 1) % segs.length : (idx - 1 + segs.length) % segs.length;
      next = updateLiveState({ active_segment_id: segs[nextIdx].id });
    }
  }
  broadcastEvent("live_state:changed", next);
  insertN8nLog({
    webhook_id: null,
    webhook_name: req.n8nKeyName || "n8n API",
    event: `inbound.live.${d.action}`,
    direction: "inbound",
    target_url: req.originalUrl,
    status_code: 200,
    ok: true,
    duration_ms: Date.now() - startedAt,
    payload_json: JSON.stringify(d)
  });
  res.json(next);
});
var newsSourceBodySchema = z.object({
  name: z.string().trim().min(1).max(120),
  feed_url: z.string().trim().min(8).max(600),
  default_category: postCategorySchema.optional().default("News"),
  auto_publish: z.boolean().optional().default(false),
  enabled: z.boolean().optional().default(true)
});
app.get("/api/news/sources", requireAdmin, (_req, res) => {
  res.json(getAllNewsSources());
});
app.post("/api/news/sources", requireAdmin, async (req, res) => {
  const parsed = newsSourceBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid news source data." });
    return;
  }
  const d = parsed.data;
  const urlCheck = await validateOutboundWebhookUrl(d.feed_url);
  if (!urlCheck.ok) {
    res.status(400).json({ error: urlCheck.error });
    return;
  }
  const id = createId("ns");
  const ts = (/* @__PURE__ */ new Date()).toISOString();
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
    res.status(409).json({ error: "A news source with this feed URL already exists." });
    return;
  }
  res.status(201).json(getNewsSourceById(id));
});
app.put("/api/news/sources/:id", requireAdmin, async (req, res) => {
  const existing = getNewsSourceById(String(req.params.id));
  if (!existing) {
    res.status(404).json({ error: "News source not found." });
    return;
  }
  const parsed = newsSourceBodySchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid news source data." });
    return;
  }
  const d = parsed.data;
  let nextUrl = existing.feed_url;
  if (d.feed_url !== void 0 && d.feed_url !== existing.feed_url) {
    const urlCheck = await validateOutboundWebhookUrl(d.feed_url);
    if (!urlCheck.ok) {
      res.status(400).json({ error: urlCheck.error });
      return;
    }
    nextUrl = urlCheck.url.toString();
  }
  const ts = (/* @__PURE__ */ new Date()).toISOString();
  try {
    db.prepare(`
      UPDATE news_sources
      SET name = ?, feed_url = ?, default_category = ?, auto_publish = ?, enabled = ?, updated_at = ?
      WHERE id = ?
    `).run(
      d.name ?? existing.name,
      nextUrl,
      d.default_category ?? existing.default_category,
      d.auto_publish ?? existing.auto_publish ? 1 : 0,
      d.enabled ?? existing.enabled ? 1 : 0,
      ts,
      existing.id
    );
  } catch {
    res.status(409).json({ error: "Another news source already uses this feed URL." });
    return;
  }
  res.json(getNewsSourceById(existing.id));
});
app.delete("/api/news/sources/:id", requireAdmin, (req, res) => {
  const info = db.prepare("DELETE FROM news_sources WHERE id = ?").run(String(req.params.id));
  if (info.changes === 0) {
    res.status(404).json({ error: "News source not found." });
    return;
  }
  res.json({ ok: true });
});
app.post("/api/news/sources/:id/fetch", requireAdmin, async (req, res) => {
  const result = await fetchNewsSource(String(req.params.id));
  if (!result) {
    res.status(404).json({ error: "News source not found." });
    return;
  }
  res.json(result);
});
app.post("/api/news/sync-all", requireAdmin, async (_req, res) => {
  const results = await fetchAllEnabledNewsSources();
  res.json({ results });
});
app.get("/api/news/items", requireAdmin, (req, res) => {
  const rawStatus = typeof req.query.status === "string" ? req.query.status : void 0;
  const parsed = rawStatus ? z.enum(["inbox", "published", "dismissed"]).safeParse(rawStatus) : null;
  const items = parsed && parsed.success ? getAllNewsItems({ status: parsed.data, limit: 200 }) : getAllNewsItems({ limit: 200 });
  res.json(items);
});
app.post("/api/news/items/:id/publish", requireAdmin, (req, res) => {
  const parsed = z.object({
    title: z.string().trim().min(1).max(160).optional(),
    summary: z.string().trim().max(1200).optional(),
    category: postCategorySchema.optional(),
    host_id: z.string().trim().nullable().optional()
  }).safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid publish options." });
    return;
  }
  const result = publishNewsItemToFeed(String(req.params.id), parsed.data);
  if (!result) {
    res.status(404).json({ error: "News item not found." });
    return;
  }
  res.json(result);
});
app.post("/api/news/items/:id/dismiss", requireAdmin, (req, res) => {
  const id = String(req.params.id);
  const existing = getNewsItemById(id);
  if (!existing) {
    res.status(404).json({ error: "News item not found." });
    return;
  }
  db.prepare("UPDATE news_items SET status = 'dismissed' WHERE id = ?").run(id);
  res.json(getNewsItemById(id));
});
app.post("/api/news/items/:id/to-segment", requireAdmin, (req, res) => {
  const item = getNewsItemById(String(req.params.id));
  if (!item) {
    res.status(404).json({ error: "News item not found." });
    return;
  }
  const parsed = z.object({
    show_id: z.string().trim().min(1).optional(),
    host_id: z.string().trim().nullable().optional()
  }).safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid rundown target." });
    return;
  }
  const showId = parsed.data.show_id ?? getLiveState().active_show_id ?? getAllShows()[0]?.id;
  if (!showId || !getShowById(showId)) {
    res.status(404).json({ error: "No active show found to add the news segment to." });
    return;
  }
  const hostId = parsed.data.host_id ?? getAllHosts().find((h) => h.active && h.role.toLowerCase().includes("music"))?.id ?? getAllHosts().find((h) => h.active)?.id ?? null;
  const existingSegs = getAllSegments(showId);
  const segId = createId("seg");
  const ts = (/* @__PURE__ */ new Date()).toISOString();
  const script = item.summary ? `Here is the latest from ${item.source_name}: ${item.title}. ${item.summary.slice(0, 220)}` : `Breaking from ${item.source_name}: ${item.title}.`;
  db.prepare(`
    INSERT INTO segments (
      id, show_id, sort_order, type, host_id, script, duration, track_id, track_url, created_at, updated_at
    ) VALUES (?, ?, ?, 'news', ?, ?, 26, NULL, '', ?, ?)
  `).run(segId, showId, existingSegs.length, hostId, script, ts, ts);
  broadcastEvent("segments:changed", getAllSegments());
  res.status(201).json(getSegmentById(segId));
});
var workflowNodeTypeSchema = z.enum([
  "trigger_event",
  "trigger_schedule",
  "trigger_webhook",
  "trigger_manual",
  "condition",
  "template",
  "delay",
  "ai_transform",
  "action_create_post",
  "action_live_banner",
  "action_live_control",
  "action_add_segment",
  "action_fetch_news",
  "action_http_request",
  "action_chart_rollover",
  "action_send_chat",
  "action_host_spotlight",
  "action_create_campaign",
  "action_ai_agency_pack",
  "action_social_publish"
]);
var workflowNodeSchema = z.object({
  id: z.string().trim().min(1).max(80),
  type: workflowNodeTypeSchema,
  label: z.string().trim().min(1).max(120),
  config: z.record(z.string(), z.unknown()).optional().default({})
});
var workflowTriggerTypeSchema = z.enum(["event", "schedule", "webhook", "manual"]);
var workflowTriggerConfigSchema = z.object({
  event: z.union([n8nEventSchema, z.literal("news.imported")]).optional(),
  interval_minutes: z.number().int().min(5).max(10080).optional(),
  webhook_slug: z.string().trim().regex(/^[a-z0-9-]+$/, "Webhook slug may only use lowercase letters, numbers, and hyphens.").max(60).optional()
}).optional().default({});
var workflowBodySchema = z.object({
  name: z.string().trim().min(1).max(140),
  description: z.string().trim().max(500).optional().default(""),
  enabled: z.boolean().optional().default(false),
  trigger_type: workflowTriggerTypeSchema.optional().default("manual"),
  trigger_config: workflowTriggerConfigSchema,
  nodes: z.array(workflowNodeSchema).max(25).optional().default([])
});
app.get("/api/workflows/templates", requireAdmin, (_req, res) => {
  res.json(WORKFLOW_TEMPLATES);
});
app.get("/api/workflows", requireAdmin, (_req, res) => {
  res.json(getAllWorkflows());
});
app.get("/api/workflow-runs", requireAdmin, (req, res) => {
  const limitParam = Number(req.query.limit || 60);
  const workflowId = typeof req.query.workflow_id === "string" ? req.query.workflow_id : void 0;
  res.json(
    getWorkflowRuns({
      workflowId: workflowId || void 0,
      limit: Number.isFinite(limitParam) ? limitParam : 60
    })
  );
});
app.get("/api/workflows/:id", requireAdmin, (req, res) => {
  const wf = getWorkflowById(String(req.params.id));
  if (!wf) {
    res.status(404).json({ error: "Workflow not found." });
    return;
  }
  res.json(wf);
});
app.post("/api/workflows", requireAdmin, (req, res) => {
  const parsed = workflowBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid workflow configuration." });
    return;
  }
  const result = createWorkflow(parsed.data);
  res.status(201).json(result);
});
app.put("/api/workflows/:id", requireAdmin, (req, res) => {
  const parsed = workflowBodySchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid workflow configuration." });
    return;
  }
  const result = updateWorkflow(String(req.params.id), parsed.data);
  if (!result) {
    res.status(404).json({ error: "Workflow not found." });
    return;
  }
  res.json(result);
});
app.delete("/api/workflows/:id", requireAdmin, (req, res) => {
  const deleted = deleteWorkflow(String(req.params.id));
  if (!deleted) {
    res.status(404).json({ error: "Workflow not found." });
    return;
  }
  res.json({ ok: true });
});
app.post("/api/workflows/:id/toggle", requireAdmin, (req, res) => {
  const existing = getWorkflowById(String(req.params.id));
  if (!existing) {
    res.status(404).json({ error: "Workflow not found." });
    return;
  }
  const enabled = typeof req.body?.enabled === "boolean" ? req.body.enabled : !existing.enabled;
  const result = updateWorkflow(existing.id, { enabled });
  res.json(result?.workflow);
});
app.post("/api/workflows/:id/rotate-secret", requireAdmin, (req, res) => {
  const result = rotateWorkflowWebhookSecret(String(req.params.id));
  if (!result) {
    res.status(404).json({ error: "Workflow not found." });
    return;
  }
  res.json(result);
});
app.post("/api/workflows/:id/run", requireAdmin, async (req, res) => {
  const wf = getWorkflowById(String(req.params.id));
  if (!wf) {
    res.status(404).json({ error: "Workflow not found." });
    return;
  }
  const rawPayload = req.body?.payload;
  const payload = rawPayload && typeof rawPayload === "object" && !Array.isArray(rawPayload) ? rawPayload : {};
  const run = await runWorkflow(wf.id, {
    triggerType: "manual",
    triggerEvent: "manual.test",
    payload,
    depth: 0
  });
  res.json({ run, workflow: getWorkflowById(wf.id) });
});
app.get("/api/workflows/:id/runs", requireAdmin, (req, res) => {
  const wf = getWorkflowById(String(req.params.id));
  if (!wf) {
    res.status(404).json({ error: "Workflow not found." });
    return;
  }
  const limitParam = Number(req.query.limit || 30);
  res.json(getWorkflowRuns({ workflowId: wf.id, limit: Number.isFinite(limitParam) ? limitParam : 30 }));
});
app.post("/api/workflows/hook/:slug", async (req, res) => {
  const clientIp = String(req.ip || req.socket.remoteAddress || "");
  if (!checkWorkflowWebhookRateLimit(clientIp)) {
    res.status(429).json({ error: "Rate limit exceeded. Try again shortly." });
    return;
  }
  const slug = String(req.params.slug || "").trim().toLowerCase();
  if (!slug || !/^[a-z0-9-]+$/.test(slug)) {
    res.status(400).json({ error: "Invalid webhook slug." });
    return;
  }
  const wf = getInternalWorkflowByWebhookSlug(slug);
  if (!wf || !wf.enabled) {
    res.status(404).json({ error: "Active webhook workflow not found." });
    return;
  }
  const headerSecret = typeof req.headers["x-workflow-secret"] === "string" ? req.headers["x-workflow-secret"].trim() : req.headers.authorization?.startsWith("Bearer ") ? req.headers.authorization.slice("Bearer ".length).trim() : "";
  if (!verifyWorkflowWebhookSecret(wf, headerSecret)) {
    res.status(401).json({ error: "Missing or invalid X-Workflow-Secret header." });
    return;
  }
  const payload = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body : { raw: req.body ?? null };
  const run = await runWorkflow(wf.id, {
    triggerType: "webhook",
    triggerEvent: `webhook.${slug}`,
    payload,
    depth: 0
  });
  if (!run) {
    res.status(500).json({ error: "Workflow execution failed." });
    return;
  }
  res.status(run.status === "error" ? 500 : 200).json({
    ok: run.status !== "error",
    run_id: run.id,
    status: run.status,
    duration_ms: run.duration_ms,
    ...run.error_message ? { error: run.error_message } : {}
  });
});
app.get("/sitemap.xml", (req, res) => {
  res.setHeader("Content-Type", "application/xml; charset=utf-8");
  res.send(buildSitemapXml(req));
});
app.get("/robots.txt", (req, res) => {
  const origin = getBaseOrigin(req);
  res.setHeader("Content-Type", "text/plain; charset=utf-8").send(`User-agent: *
Allow: /
Disallow: /admin
Sitemap: ${origin}/sitemap.xml
`);
});
async function startServer() {
  const socialOAuthCallbackHandler = async (req, res) => {
    const state = typeof req.query.state === "string" ? req.query.state : void 0;
    const code = typeof req.query.code === "string" ? req.query.code : void 0;
    const errorParam = typeof req.query.error === "string" ? req.query.error : void 0;
    const cookieNonce = typeof req.cookies?.[SOCIAL_STATE_COOKIE_NAME] === "string" ? req.cookies[SOCIAL_STATE_COOKIE_NAME] : void 0;
    res.clearCookie(SOCIAL_STATE_COOKIE_NAME, {
      httpOnly: true,
      secure: true,
      sameSite: "none",
      path: SOCIAL_OAUTH_CALLBACK_PATH
    });
    const result = await handleSocialOAuthCallback({
      state,
      code,
      cookieNonce,
      error: errorParam
    });
    const html = renderSocialOAuthCallbackHtml(result.ok, result.platform, result.error);
    res.status(result.ok ? 200 : 400).setHeader("Content-Type", "text/html; charset=utf-8").send(html);
  };
  app.get(SOCIAL_OAUTH_CALLBACK_PATH, (req, res) => {
    void socialOAuthCallbackHandler(req, res);
  });
  app.get(`${SOCIAL_OAUTH_CALLBACK_PATH}/`, (req, res) => {
    void socialOAuthCallbackHandler(req, res);
  });
  app.get("/api/social/overview", requireAdmin, (_req, res) => {
    res.json(getSocialHubOverview());
  });
  app.get("/api/social/platforms", requireAdmin, (_req, res) => {
    res.json(getAllSocialPlatformsInfo());
  });
  app.get("/api/social/oauth/:platform/url", requireAdmin, (req, res) => {
    const platform = String(req.params.platform || "").toLowerCase();
    if (!isSocialPlatform(platform)) {
      res.status(400).json({ error: "Unsupported social platform." });
      return;
    }
    try {
      const { url, nonce } = createSocialOAuthUrl(platform);
      res.cookie(SOCIAL_STATE_COOKIE_NAME, nonce, {
        httpOnly: true,
        secure: true,
        sameSite: "none",
        path: SOCIAL_OAUTH_CALLBACK_PATH,
        maxAge: 10 * 60 * 1e3
      });
      res.json({ url });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : "Could not initiate OAuth connection."
      });
    }
  });
  const manualTokenSchema = z.object({
    access_token: z.string().trim().min(10, "Access token is too short.").max(4e3),
    refresh_token: z.string().trim().max(4e3).optional(),
    external_account_id: z.string().trim().min(1, "Account / Page / Channel ID is required.").max(200),
    account_name: z.string().trim().min(1).max(140),
    account_handle: z.string().trim().max(140).optional()
  });
  app.post("/api/social/platforms/:platform/token", requireAdmin, (req, res) => {
    const platform = String(req.params.platform || "").toLowerCase();
    if (!isSocialPlatform(platform)) {
      res.status(400).json({ error: "Unsupported social platform." });
      return;
    }
    const parsed = manualTokenSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid token data." });
      return;
    }
    const info = saveSocialAccountTokens({
      platform,
      authMode: "manual_token",
      externalAccountId: parsed.data.external_account_id,
      accountName: parsed.data.account_name,
      accountHandle: parsed.data.account_handle,
      accessToken: parsed.data.access_token,
      refreshToken: parsed.data.refresh_token
    });
    recordAdminAuditLog({
      actor_email: req.adminUser?.email || "admin",
      actor_uid: req.adminUser?.uid || "",
      action: "social.connected",
      target_type: "social_account",
      target_id: platform,
      summary: `Connected ${info.label} account (${info.account_name})`
    });
    res.json(info);
  });
  app.delete("/api/social/platforms/:platform", requireAdmin, (req, res) => {
    const platform = String(req.params.platform || "").toLowerCase();
    if (!isSocialPlatform(platform)) {
      res.status(400).json({ error: "Unsupported social platform." });
      return;
    }
    disconnectSocialAccount(platform);
    recordAdminAuditLog({
      actor_email: req.adminUser?.email || "admin",
      actor_uid: req.adminUser?.uid || "",
      action: "social.disconnected",
      target_type: "social_account",
      target_id: platform,
      summary: `Disconnected ${platform} account`
    });
    res.json({ ok: true });
  });
  app.get("/api/social/youtube/channel", requireAdmin, async (_req, res) => {
    res.json(await fetchYouTubeChannelInfo());
  });
  app.get("/api/social/videos", requireAdmin, (_req, res) => {
    res.json(listUploadedVideos());
  });
  app.post("/api/social/upload-video", requireAdmin, (req, res) => {
    videoUpload.single("file")(req, res, (err) => {
      if (err) {
        const msg = err instanceof Error ? err.message : "Video upload failed.";
        res.status(400).json({ error: msg });
        return;
      }
      if (!req.file) {
        res.status(400).json({ error: "No video file provided." });
        return;
      }
      res.status(201).json({
        url: `/uploads/videos/${req.file.filename}`,
        filename: req.file.filename,
        size_bytes: req.file.size
      });
    });
  });
  const campaignBodySchema = z.object({
    name: z.string().trim().min(2).max(140),
    objective: z.string().trim().max(300).optional(),
    status: z.enum(["draft", "active", "paused", "completed"]).optional(),
    platforms: z.array(z.enum(["instagram", "facebook", "linkedin", "x", "tiktok", "youtube"])).optional(),
    start_date: z.string().nullable().optional(),
    end_date: z.string().nullable().optional(),
    notes: z.string().trim().max(1200).optional()
  });
  app.get("/api/social/campaigns", requireAdmin, (_req, res) => {
    res.json(listCampaigns());
  });
  app.post("/api/social/campaigns", requireAdmin, (req, res) => {
    const parsed = campaignBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid campaign data." });
      return;
    }
    const created = createCampaign(parsed.data);
    recordAdminAuditLog({
      actor_email: req.adminUser?.email || "admin",
      actor_uid: req.adminUser?.uid || "",
      action: "campaign.created",
      target_type: "campaign",
      target_id: created.id,
      summary: `Created campaign "${created.name}"`
    });
    res.status(201).json(created);
  });
  app.put("/api/social/campaigns/:id", requireAdmin, (req, res) => {
    const parsed = campaignBodySchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid campaign update." });
      return;
    }
    const updated = updateCampaign(String(req.params.id), parsed.data);
    if (!updated) {
      res.status(404).json({ error: "Campaign not found." });
      return;
    }
    res.json(updated);
  });
  app.delete("/api/social/campaigns/:id", requireAdmin, (req, res) => {
    const ok = deleteCampaign(String(req.params.id));
    if (!ok) {
      res.status(404).json({ error: "Campaign not found." });
      return;
    }
    res.json({ ok: true });
  });
  const socialPostBodySchema = z.object({
    campaign_id: z.string().nullable().optional(),
    source_post_id: z.string().nullable().optional(),
    title: z.string().trim().min(1).max(180),
    caption: z.string().trim().max(5e3).default(""),
    platform_captions: z.record(z.string(), z.string()).optional(),
    hashtags: z.array(z.string()).optional(),
    media_url: safeUrlSchema.optional().default(""),
    media_type: z.enum(["none", "image", "video"]).optional().default("none"),
    link_url: safeUrlSchema.optional().default(""),
    platforms: z.array(z.enum(["instagram", "facebook", "linkedin", "x", "tiktok", "youtube"])).min(1, "Select at least one platform."),
    youtube_title: z.string().trim().max(100).optional(),
    youtube_description: z.string().trim().max(5e3).optional(),
    youtube_tags: z.array(z.string()).optional(),
    youtube_privacy: z.enum(["public", "unlisted", "private"]).optional(),
    youtube_category_id: z.string().trim().max(10).optional(),
    scheduled_for: z.string().nullable().optional(),
    publish_now: z.boolean().optional()
  });
  app.get("/api/social/posts", requireAdmin, (req, res) => {
    const status = typeof req.query.status === "string" ? req.query.status : void 0;
    const campaignId = typeof req.query.campaign_id === "string" ? req.query.campaign_id : void 0;
    const platform = typeof req.query.platform === "string" ? req.query.platform : void 0;
    res.json(listSocialPosts({ status, campaignId, platform }));
  });
  app.post("/api/social/posts", requireAdmin, async (req, res) => {
    const parsed = socialPostBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid social post." });
      return;
    }
    const created = createSocialPost({
      ...parsed.data,
      status: parsed.data.scheduled_for && !parsed.data.publish_now ? "scheduled" : "draft",
      created_by: req.adminUser?.email || "admin"
    });
    if (parsed.data.publish_now) {
      const published = await publishSocialPostNow(created.id);
      recordAdminAuditLog({
        actor_email: req.adminUser?.email || "admin",
        actor_uid: req.adminUser?.uid || "",
        action: "social.publish_now",
        target_type: "social_post",
        target_id: created.id,
        summary: `Published "${created.title}" directly to ${created.platforms.join(", ")}`
      });
      res.status(201).json(published || created);
      return;
    }
    recordAdminAuditLog({
      actor_email: req.adminUser?.email || "admin",
      actor_uid: req.adminUser?.uid || "",
      action: parsed.data.scheduled_for ? "social.scheduled" : "social.draft",
      target_type: "social_post",
      target_id: created.id,
      summary: `${parsed.data.scheduled_for ? "Scheduled" : "Saved draft"} "${created.title}" (${created.platforms.join(", ")})`
    });
    res.status(201).json(created);
  });
  app.post("/api/social/posts/:id/publish", requireAdmin, async (req, res) => {
    const postId = String(req.params.id);
    const parsed = z.object({
      platforms: z.array(z.enum(["instagram", "facebook", "linkedin", "x", "tiktok", "youtube"])).optional()
    }).safeParse(req.body ?? {});
    const updated = await publishSocialPostNow(
      postId,
      parsed.success ? parsed.data.platforms : void 0
    );
    if (!updated) {
      res.status(404).json({ error: "Social post not found." });
      return;
    }
    recordAdminAuditLog({
      actor_email: req.adminUser?.email || "admin",
      actor_uid: req.adminUser?.uid || "",
      action: "social.published",
      target_type: "social_post",
      target_id: updated.id,
      summary: `Dispatched "${updated.title}" (${updated.status})`
    });
    res.json(updated);
  });
  app.delete("/api/social/posts/:id", requireAdmin, (req, res) => {
    const ok = deleteSocialPost(String(req.params.id));
    if (!ok) {
      res.status(404).json({ error: "Social post not found." });
      return;
    }
    res.json({ ok: true });
  });
  app.post("/api/social/generate-captions", requireAdmin, async (req, res) => {
    const parsed = z.object({
      topic: z.string().trim().min(3).max(500),
      link_url: safeUrlSchema.optional(),
      tone: z.string().trim().max(120).optional()
    }).safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || "Enter a topic first." });
      return;
    }
    try {
      const result = await generateSocialPlatformCaptions(parsed.data);
      res.json(result);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : "Could not generate captions."
      });
    }
  });
  startPostScheduler();
  startNewsScheduler();
  startWeeklyChartScheduler();
  startWorkflowScheduler();
  startSocialScheduler();
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "custom"
    });
    app.use(vite.middlewares);
    app.get(/^(?!\/api\/|\/uploads\/|\/@|\/src\/|\/node_modules\/|\/assets\/).*/, async (req, res, next) => {
      try {
        const indexPath = path4.resolve(process.cwd(), "index.html");
        const template = fs4.readFileSync(indexPath, "utf8");
        const transformed = await vite.transformIndexHtml(req.originalUrl, template);
        const withSeo = injectSeoIntoHtml(transformed, req);
        res.status(200).setHeader("Content-Type", "text/html; charset=utf-8").end(withSeo);
      } catch (err) {
        vite.ssrFixStacktrace(err);
        next(err);
      }
    });
  } else {
    const distDir = path4.resolve(process.cwd(), "dist");
    const indexHtmlPath = path4.join(distDir, "index.html");
    app.use(express.static(distDir, { index: false }));
    app.get(/^(?!\/api\/|\/uploads\/).*/, (req, res) => {
      try {
        const template = fs4.readFileSync(indexHtmlPath, "utf8");
        const withSeo = injectSeoIntoHtml(template, req);
        res.status(200).setHeader("Content-Type", "text/html; charset=utf-8").end(withSeo);
      } catch {
        res.sendFile(indexHtmlPath);
      }
    });
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Jacobi Music TV Virtual Studio running on http://localhost:${PORT}`);
  });
}
startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
