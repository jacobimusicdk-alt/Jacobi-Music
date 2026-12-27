import crypto from 'node:crypto';
import {
  createId,
  db,
  ensureUniquePostSlug,
  getAllHosts,
  getAllPosts,
  getAllSegments,
  getAllShows,
  getLiveState,
  getPostById,
  getSegmentById,
  getShowById,
  updateLiveState,
} from './db.ts';
import { computeWeeklyChartRollover } from './chart.ts';
import { generateWorkflowAiText } from './gemini.ts';
import { registerStudioEventListener, validateOutboundWebhookUrl } from './n8n.ts';
import { fetchAllEnabledNewsSources, fetchNewsSource } from './news.ts';
import {
  createCampaign,
  createSocialPost,
  generateSocialPlatformCaptions,
  getAppUrl,
  isSocialPlatform,
  publishSocialPostNow,
} from './social.ts';
import { broadcastEvent } from './sse.ts';
import type {
  CampaignStatus,
  PostCategory,
  PostChannel,
  PostStatus,
  SocialPlatform,
  WorkflowDefinition,
  WorkflowNode,
  WorkflowNodeType,
  WorkflowRun,
  WorkflowStepTrace,
  WorkflowTemplate,
  WorkflowTriggerConfig,
  WorkflowTriggerType,
} from '../src/types/studio.ts';

// ========================
// Database Schema (Built-in Workflow Engine)
// ========================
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

function nowIso(): string {
  return new Date().toISOString();
}

function safeJsonParse<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string') return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function hashWorkflowSecret(secret: string): string {
  return crypto.createHash('sha256').update(secret).digest('hex');
}

export function generateWorkflowWebhookSecret(): {
  plaintext: string;
  hash: string;
  preview: string;
} {
  const token = crypto.randomBytes(24).toString('base64url');
  const plaintext = `jm_flow_${token}`;
  return {
    plaintext,
    hash: hashWorkflowSecret(plaintext),
    preview: `${plaintext.slice(0, 12)}…`,
  };
}

export function generateWebhookSlug(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 28);
  const suffix = crypto.randomBytes(3).toString('hex');
  return `${base || 'flow'}-${suffix}`;
}

function timingSafeCompare(a: string, b: string): boolean {
  const ha = crypto.createHash('sha256').update(a).digest();
  const hb = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

// ========================
// Safe Dot-Path Lookup & Template Interpolation (No eval / prototype traversal)
// ========================
const FORBIDDEN_KEYS = new Set(['__proto__', 'prototype', 'constructor']);

function getByPath(obj: unknown, pathExpr: string): unknown {
  const parts = pathExpr.trim().split('.').filter(Boolean);
  let cur: unknown = obj;
  for (const part of parts) {
    if (FORBIDDEN_KEYS.has(part)) return undefined;
    if (cur === null || cur === undefined) return undefined;
    if (Array.isArray(cur)) {
      const idx = Number(part);
      if (!Number.isInteger(idx) || idx < 0 || idx >= cur.length) return undefined;
      cur = cur[idx];
      continue;
    }
    if (typeof cur === 'object') {
      if (!Object.prototype.hasOwnProperty.call(cur, part)) return undefined;
      cur = (cur as Record<string, unknown>)[part];
      continue;
    }
    return undefined;
  }
  return cur;
}

function stringifyTemplateValue(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  try {
    return JSON.stringify(value);
  } catch {
    return '';
  }
}

export function renderTemplate(template: string, context: Record<string, unknown>): string {
  if (!template) return '';
  return template.replace(/\{\{\s*([a-zA-Z0-9_.\-]+)\s*\}\}/g, (_match, expr: string) => {
    const val = getByPath(context, expr);
    return stringifyTemplateValue(val);
  });
}

function truncatePreview(value: unknown, maxLen = 1400): string {
  let str: string;
  if (typeof value === 'string') {
    str = value;
  } else {
    try {
      str = JSON.stringify(value, null, 2);
    } catch {
      str = String(value ?? '');
    }
  }
  return str.length > maxLen ? `${str.slice(0, maxLen)}…` : str;
}

// ========================
// Row Mappers
// ========================
interface InternalWorkflowRow extends WorkflowDefinition {
  webhook_secret_hash: string;
}

function mapInternalWorkflow(row: Record<string, unknown>): InternalWorkflowRow {
  const secretHash = String(row.webhook_secret_hash ?? '');
  return {
    id: String(row.id),
    name: String(row.name),
    description: String(row.description ?? ''),
    enabled: Boolean(row.enabled),
    trigger_type: (String(row.trigger_type) as WorkflowTriggerType) || 'manual',
    trigger_config: safeJsonParse<WorkflowTriggerConfig>(row.trigger_config, {}),
    webhook_secret_hash: secretHash,
    has_webhook_secret: Boolean(secretHash),
    webhook_secret_preview: String(row.webhook_secret_preview ?? ''),
    nodes: safeJsonParse<WorkflowNode[]>(row.nodes_json, []),
    run_count: Number(row.run_count ?? 0),
    last_run_at: row.last_run_at ? String(row.last_run_at) : null,
    last_status: row.last_status ? (String(row.last_status) as 'success' | 'error' | 'skipped') : null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

function stripSecretHash(row: InternalWorkflowRow): WorkflowDefinition {
  const { webhook_secret_hash: _hidden, ...pub } = row;
  return pub;
}

function mapWorkflowRun(row: Record<string, unknown>): WorkflowRun {
  return {
    id: String(row.id),
    workflow_id: String(row.workflow_id),
    workflow_name: String(row.workflow_name),
    trigger_type: (String(row.trigger_type) as WorkflowTriggerType) || 'manual',
    trigger_event: String(row.trigger_event ?? ''),
    status: (String(row.status) as 'success' | 'error' | 'skipped') || 'success',
    duration_ms: Number(row.duration_ms ?? 0),
    input_json: String(row.input_json ?? '{}'),
    output_json: String(row.output_json ?? '{}'),
    steps: safeJsonParse<WorkflowStepTrace[]>(row.steps_json, []),
    error_message: String(row.error_message ?? ''),
    started_at: String(row.started_at),
    finished_at: String(row.finished_at),
  };
}

// ========================
// Built-in Workflow Templates (Zero External Tools Required)
// ========================
export const WORKFLOW_TEMPLATES: WorkflowTemplate[] = [
  {
    id: 'tpl_track_milestone_banner',
    name: 'Top Track Milestone → Live Banner',
    description:
      'Whenever a viewer votes on a track and it reaches 10+ votes, automatically update the live studio ticker banner.',
    category: 'Live Studio',
    trigger_type: 'event',
    trigger_config: { event: 'track.voted' },
    nodes: [
      {
        id: 'n_filter',
        type: 'condition',
        label: 'Votes ≥ 10',
        config: { field: 'track.votes', operator: 'gte', value: '10' },
      },
      {
        id: 'n_banner',
        type: 'action_live_banner',
        label: 'Update Live Banner',
        config: {
          message: '🔥 TRENDING: {{track.artist}} — "{{track.title}}" now has {{track.votes}} votes!',
        },
      },
    ],
  },
  {
    id: 'tpl_news_to_segment',
    name: 'Published News → Show Rundown',
    description:
      'Automatically inserts a spoken news segment into your active show rundown whenever a News or Chart post is published.',
    category: 'Newsroom',
    trigger_type: 'event',
    trigger_config: { event: 'post.published' },
    nodes: [
      {
        id: 'n_check_cat',
        type: 'condition',
        label: 'Category is News',
        config: { field: 'post.category', operator: 'equals', value: 'News' },
      },
      {
        id: 'n_seg',
        type: 'action_add_segment',
        label: 'Add News Segment',
        config: {
          segment_type: 'news',
          script: 'Breaking studio update: {{post.title}}. {{post.excerpt}}',
          duration: 28,
        },
      },
      {
        id: 'n_chat',
        type: 'action_send_chat',
        label: 'Announce in Live Chat',
        config: {
          author: 'Jacobi Newsroom',
          text: '📰 Just published: {{post.title}}',
        },
      },
    ],
  },
  {
    id: 'tpl_rss_ai_newsroom',
    name: 'Auto RSS Fetch → AI Draft Post',
    description:
      'Runs on a schedule to pull all enabled RSS/Atom feeds, asks built-in Gemini AI to write a studio brief, and saves it as a draft post.',
    category: 'AI',
    trigger_type: 'schedule',
    trigger_config: { interval_minutes: 60 },
    nodes: [
      {
        id: 'n_fetch',
        type: 'action_fetch_news',
        label: 'Fetch RSS News Sources',
        config: { source_id: '' },
      },
      {
        id: 'n_has_new',
        type: 'condition',
        label: 'Imported > 0 articles',
        config: { field: 'last.total_imported', operator: 'gt', value: '0' },
      },
      {
        id: 'n_ai',
        type: 'ai_transform',
        label: 'Gemini AI Briefing',
        config: {
          system_instruction:
            'You are the music news editor for Jacobi Music TV. Write a crisp 2-sentence studio digest in plain English.',
          prompt:
            'Summarize this news sync for our music TV audience. Imported {{steps.n_fetch.total_imported}} new headlines across {{steps.n_fetch.sources_checked}} sources. Latest headline: {{steps.n_fetch.latest_title}}.',
        },
      },
      {
        id: 'n_post',
        type: 'action_create_post',
        label: 'Save Draft Post',
        config: {
          title: 'Music Newsroom Digest — {{steps.n_fetch.latest_title}}',
          excerpt: '{{last.text}}',
          body: '{{last.text}}',
          category: 'News',
          channels: ['web'],
          status: 'draft',
        },
      },
    ],
  },
  {
    id: 'tpl_webhook_ai_draft',
    name: 'Inbound Webhook → AI Polish → Post',
    description:
      'Replaces Make/n8n webhook receivers: send JSON to your secret built-in webhook URL and let Gemini polish it into a studio post draft.',
    category: 'AI',
    trigger_type: 'webhook',
    trigger_config: {},
    nodes: [
      {
        id: 'n_ai_polish',
        type: 'ai_transform',
        label: 'Rewrite with Gemini AI',
        config: {
          system_instruction:
            'Rewrite incoming music press releases into an energetic, concise 3-sentence post for Jacobi Music TV.',
          prompt: 'Title: {{payload.title}}\nNotes: {{payload.body}}',
        },
      },
      {
        id: 'n_save_post',
        type: 'action_create_post',
        label: 'Create Studio Post Draft',
        config: {
          title: '{{payload.title}}',
          excerpt: '{{last.text}}',
          body: '{{last.text}}',
          category: 'Artist',
          channels: ['web', 'instagram'],
          status: 'draft',
        },
      },
    ],
  },
  {
    id: 'tpl_show_live_social',
    name: 'Show Goes Live → Chat & Webhook Alert',
    description:
      'When you push a show LIVE, alert viewers in chat, switch the LED wall to Now Playing, and optionally ping Discord/Slack via HTTP Request.',
    category: 'Social',
    trigger_type: 'event',
    trigger_config: { event: 'show.live' },
    nodes: [
      {
        id: 'n_screen',
        type: 'action_live_control',
        label: 'Set LED Wall: Visualizer',
        config: { action: 'screen', screen_mode: 'visualizer' },
      },
      {
        id: 'n_chat_live',
        type: 'action_send_chat',
        label: 'Post Go-Live Message',
        config: {
          author: 'Studio A',
          text: '🔴 WE ARE LIVE: {{show.title}} is broadcasting right now!',
        },
      },
      {
        id: 'n_http',
        type: 'action_http_request',
        label: 'Notify Discord / Slack (Optional)',
        config: {
          method: 'POST',
          url: '',
          body_template: '{"content":"🔴 Jacobi Music TV is LIVE: {{show.title}}"}',
        },
      },
    ],
  },
  {
    id: 'tpl_weekly_chart_rollover',
    name: 'Weekly Top 100 Chart Rollover',
    description:
      'Runs automatically once per day/week to snapshot rankings, track peak positions, and post a live banner announcing the #1 song.',
    category: 'Charts',
    trigger_type: 'schedule',
    trigger_config: { interval_minutes: 1440 },
    nodes: [
      {
        id: 'n_rollover',
        type: 'action_chart_rollover',
        label: 'Compute Top 100 Rankings',
        config: {},
      },
      {
        id: 'n_banner_chart',
        type: 'action_live_banner',
        label: 'Announce #1 Track',
        config: {
          message:
            '🏆 Top 100 updated ({{last.week_id}}): {{last.total_tracks}} tracks ranked with {{last.total_votes}} total votes!',
        },
      },
    ],
  },
  {
    id: 'tpl_agency_news_launch',
    name: 'News Launch → AI Campaign & Social Queue',
    description:
      'Built-in agency flow: creates a marketing campaign, generates tailored copy for IG, FB, LinkedIn, X, TikTok & YouTube, queues the post for approval, and announces it in Live Chat.',
    category: 'Marketing Agency',
    trigger_type: 'event',
    trigger_config: { event: 'post.published' },
    nodes: [
      {
        id: 'n_camp',
        type: 'action_create_campaign',
        label: 'Create Launch Campaign',
        config: {
          name: 'Launch: {{post.title}}',
          objective: 'Drive readers and viewers to the latest Jacobi Music TV story.',
          status: 'active',
          platforms: ['instagram', 'facebook', 'linkedin', 'x', 'tiktok', 'youtube'],
        },
      },
      {
        id: 'n_ai_pack',
        type: 'action_ai_agency_pack',
        label: 'Generate Multi-Platform Copy',
        config: {
          topic: '{{post.title}} — {{post.excerpt}}',
          tone: 'Energetic, modern music television editorial',
          link_url: '/news?story={{post.slug}}',
        },
      },
      {
        id: 'n_social',
        type: 'action_social_publish',
        label: 'Queue Social Launch Post',
        config: {
          mode: 'draft',
          title: '{{post.title}}',
          caption: '{{last.caption}}',
          link_url: '/news?story={{post.slug}}',
          platforms: ['instagram', 'facebook', 'linkedin', 'x', 'tiktok'],
          hashtags: 'JacobiMusicTV, MusicNews, StudioA',
        },
      },
      {
        id: 'n_chat',
        type: 'action_send_chat',
        label: 'Announce in Live Chat',
        config: {
          author: 'Jacobi Agency',
          text: '📣 Campaign ready: "{{post.title}}" queued for all social channels.',
        },
      },
    ],
  },
  {
    id: 'tpl_agency_host_spotlight',
    name: 'Host Spotlight → Full Social Promo Pack',
    description:
      'Rotates through your 6 Studio A host profiles, pulls their bio, show slot & /crew/<slug> URL, writes tailored social captions, and queues a ready-to-publish promo post.',
    category: 'Marketing Agency',
    trigger_type: 'manual',
    trigger_config: {},
    nodes: [
      {
        id: 'n_host',
        type: 'action_host_spotlight',
        label: 'Pick Host Profile (Rotate)',
        config: { mode: 'rotate', host_slug: '' },
      },
      {
        id: 'n_ai_host',
        type: 'action_ai_agency_pack',
        label: 'Write Host Promo Captions',
        config: {
          topic: '{{last.text}}',
          tone: 'Warm, personal behind-the-scenes studio spotlight',
          link_url: '{{host.profile_url}}',
        },
      },
      {
        id: 'n_social_host',
        type: 'action_social_publish',
        label: 'Queue Host Spotlight Post',
        config: {
          mode: 'draft',
          title: 'Meet {{host.name}} — {{host.role}}',
          caption: '{{last.caption}}',
          link_url: '{{host.profile_url}}',
          media_url: '{{host.avatar_url}}',
          platforms: ['instagram', 'facebook', 'linkedin', 'x', 'tiktok'],
          hashtags: 'JacobiMusicTV, StudioA, MeetTheHosts',
        },
      },
    ],
  },
  {
    id: 'tpl_agency_chart_hype',
    name: 'Top 100 Milestone → Chart Hype Post',
    description:
      'When a track reaches 15+ votes on the Top 100 chart, automatically writes hype copy, queues IG/X/TikTok posts, and updates the live studio banner.',
    category: 'Marketing Agency',
    trigger_type: 'event',
    trigger_config: { event: 'track.voted' },
    nodes: [
      {
        id: 'n_gate',
        type: 'condition',
        label: 'Votes ≥ 15',
        config: { field: 'track.votes', operator: 'gte', value: '15' },
      },
      {
        id: 'n_ai_chart',
        type: 'action_ai_agency_pack',
        label: 'Generate Chart Hype Copy',
        config: {
          topic: '{{track.artist}} — "{{track.title}}" just hit {{track.votes}} votes on the Jacobi Top 100 Chart!',
          tone: 'High-energy music countdown host',
          link_url: '/chart',
        },
      },
      {
        id: 'n_social_chart',
        type: 'action_social_publish',
        label: 'Queue Chart Hype Post',
        config: {
          mode: 'draft',
          title: 'Top 100 Alert: {{track.artist}} — {{track.title}}',
          caption: '{{last.caption}}',
          link_url: '/chart',
          platforms: ['instagram', 'x', 'tiktok'],
          hashtags: 'JacobiTop100, ChartAlert, NewMusic',
        },
      },
      {
        id: 'n_banner_hype',
        type: 'action_live_banner',
        label: 'Update Live Ticker',
        config: {
          message: '🔥 {{track.artist}} — "{{track.title}}" crossed {{track.votes}} votes! Promo queued.',
        },
      },
    ],
  },
  {
    id: 'tpl_agency_show_live',
    name: 'Show Goes Live → Agency Broadcast Blitz',
    description:
      'Whenever a show flips LIVE, creates a broadcast campaign, writes multi-channel go-live copy, and queues posts across Instagram, Facebook, LinkedIn, X, TikTok & YouTube.',
    category: 'Marketing Agency',
    trigger_type: 'event',
    trigger_config: { event: 'show.live' },
    nodes: [
      {
        id: 'n_camp_live',
        type: 'action_create_campaign',
        label: 'Create Live Broadcast Campaign',
        config: {
          name: 'LIVE Now: {{show.title}}',
          objective: 'Pull viewers straight into the Studio A live broadcast.',
          status: 'active',
          platforms: ['instagram', 'facebook', 'linkedin', 'x', 'tiktok', 'youtube'],
        },
      },
      {
        id: 'n_ai_live',
        type: 'action_ai_agency_pack',
        label: 'Generate Go-Live Copy',
        config: {
          topic: 'We are LIVE right now in Studio A with {{show.title}} on Jacobi Music TV!',
          tone: 'Urgent, welcoming live broadcast callout',
          link_url: '/',
        },
      },
      {
        id: 'n_social_live',
        type: 'action_social_publish',
        label: 'Queue Go-Live Posts',
        config: {
          mode: 'draft',
          title: 'LIVE NOW: {{show.title}}',
          caption: '{{last.caption}}',
          link_url: '/',
          platforms: ['instagram', 'facebook', 'linkedin', 'x', 'tiktok', 'youtube'],
          hashtags: 'JacobiMusicTV, LiveNow, StudioA',
        },
      },
    ],
  },
];

// ========================
// Seed Initial Built-in Workflows Once
// ========================
function seedInitialWorkflows(): void {
  const ts = nowIso();
  const insert = db.prepare(`
    INSERT OR IGNORE INTO workflows (
      id, name, description, enabled, trigger_type, trigger_config,
      webhook_secret_hash, webhook_secret_preview, nodes_json,
      run_count, last_run_at, last_status, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, '', '', ?, 0, NULL, NULL, ?, ?)
  `);

  const starterTemplates: Array<{
    tpl: WorkflowTemplate;
    id: string;
    enabled: number;
    overrideConfig?: WorkflowTriggerConfig;
  }> = [
    { tpl: WORKFLOW_TEMPLATES[0], id: 'wf_track_milestone', enabled: 1 },
    { tpl: WORKFLOW_TEMPLATES[1], id: 'wf_news_to_rundown', enabled: 1 },
    { tpl: WORKFLOW_TEMPLATES[2], id: 'wf_rss_ai_newsroom', enabled: 0 },
    {
      tpl: WORKFLOW_TEMPLATES[3],
      id: 'wf_webhook_ai_draft',
      enabled: 0,
      overrideConfig: { webhook_slug: 'incoming-press' },
    },
    { tpl: WORKFLOW_TEMPLATES[4], id: 'wf_show_live_social', enabled: 1 },
    { tpl: WORKFLOW_TEMPLATES[5], id: 'wf_weekly_chart_rollover', enabled: 1 },
    { tpl: WORKFLOW_TEMPLATES[6], id: 'wf_agency_news_launch', enabled: 1 },
    { tpl: WORKFLOW_TEMPLATES[7], id: 'wf_agency_host_spotlight', enabled: 1 },
    { tpl: WORKFLOW_TEMPLATES[8], id: 'wf_agency_chart_hype', enabled: 1 },
    { tpl: WORKFLOW_TEMPLATES[9], id: 'wf_agency_show_live', enabled: 1 },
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

// ========================
// CRUD Operations
// ========================
export function getAllWorkflows(): WorkflowDefinition[] {
  const rows = db
    .prepare('SELECT * FROM workflows ORDER BY enabled DESC, updated_at DESC')
    .all() as Record<string, unknown>[];
  return rows.map((r) => stripSecretHash(mapInternalWorkflow(r)));
}

export function getWorkflowById(id: string): WorkflowDefinition | null {
  const row = db.prepare('SELECT * FROM workflows WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined;
  return row ? stripSecretHash(mapInternalWorkflow(row)) : null;
}

function getInternalWorkflowById(id: string): InternalWorkflowRow | null {
  const row = db.prepare('SELECT * FROM workflows WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined;
  return row ? mapInternalWorkflow(row) : null;
}

export function getInternalWorkflowByWebhookSlug(slug: string): InternalWorkflowRow | null {
  const rows = db
    .prepare("SELECT * FROM workflows WHERE trigger_type = 'webhook'")
    .all() as Record<string, unknown>[];
  for (const r of rows) {
    const wf = mapInternalWorkflow(r);
    if (wf.trigger_config.webhook_slug === slug) {
      return wf;
    }
  }
  return null;
}

export function verifyWorkflowWebhookSecret(wf: InternalWorkflowRow, presented: string): boolean {
  if (!wf.webhook_secret_hash || !presented) return false;
  const presentedHash = hashWorkflowSecret(presented);
  return timingSafeCompare(presentedHash, wf.webhook_secret_hash);
}

export function createWorkflow(input: {
  name: string;
  description?: string;
  enabled?: boolean;
  trigger_type: WorkflowTriggerType;
  trigger_config?: WorkflowTriggerConfig;
  nodes: WorkflowNode[];
}): { workflow: WorkflowDefinition; webhook_secret?: string } {
  const id = createId('wf');
  const ts = nowIso();
  const triggerConfig: WorkflowTriggerConfig = { ...(input.trigger_config ?? {}) };
  let secretPlaintext: string | undefined;
  let secretHash = '';
  let secretPreview = '';

  if (input.trigger_type === 'webhook') {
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
    (input.description ?? '').trim(),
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
    workflow: getWorkflowById(id)!,
    ...(secretPlaintext ? { webhook_secret: secretPlaintext } : {}),
  };
}

export function updateWorkflow(
  id: string,
  input: {
    name?: string;
    description?: string;
    enabled?: boolean;
    trigger_type?: WorkflowTriggerType;
    trigger_config?: WorkflowTriggerConfig;
    nodes?: WorkflowNode[];
  }
): { workflow: WorkflowDefinition; webhook_secret?: string } | null {
  const existing = getInternalWorkflowById(id);
  if (!existing) return null;

  const nextTriggerType = input.trigger_type ?? existing.trigger_type;
  const nextName = (input.name ?? existing.name).trim();
  const nextConfig: WorkflowTriggerConfig = {
    ...(input.trigger_config ?? existing.trigger_config),
  };

  let secretPlaintext: string | undefined;
  let nextSecretHash = existing.webhook_secret_hash;
  let nextSecretPreview = existing.webhook_secret_preview;

  if (nextTriggerType === 'webhook') {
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

  const ts = nowIso();
  db.prepare(`
    UPDATE workflows
    SET name = ?, description = ?, enabled = ?, trigger_type = ?, trigger_config = ?,
        webhook_secret_hash = ?, webhook_secret_preview = ?, nodes_json = ?, updated_at = ?
    WHERE id = ?
  `).run(
    nextName,
    input.description !== undefined ? input.description.trim() : existing.description,
    (input.enabled ?? existing.enabled) ? 1 : 0,
    nextTriggerType,
    JSON.stringify(nextConfig),
    nextSecretHash,
    nextSecretPreview,
    JSON.stringify(input.nodes ?? existing.nodes),
    ts,
    id
  );

  return {
    workflow: getWorkflowById(id)!,
    ...(secretPlaintext ? { webhook_secret: secretPlaintext } : {}),
  };
}

export function rotateWorkflowWebhookSecret(
  id: string
): { workflow: WorkflowDefinition; webhook_secret: string } | null {
  const existing = getInternalWorkflowById(id);
  if (!existing) return null;

  const nextConfig: WorkflowTriggerConfig = { ...existing.trigger_config };
  if (!nextConfig.webhook_slug) {
    nextConfig.webhook_slug = generateWebhookSlug(existing.name);
  }
  const generated = generateWorkflowWebhookSecret();
  const ts = nowIso();

  db.prepare(`
    UPDATE workflows
    SET trigger_config = ?, webhook_secret_hash = ?, webhook_secret_preview = ?, updated_at = ?
    WHERE id = ?
  `).run(JSON.stringify(nextConfig), generated.hash, generated.preview, ts, id);

  return {
    workflow: getWorkflowById(id)!,
    webhook_secret: generated.plaintext,
  };
}

export function deleteWorkflow(id: string): boolean {
  const info = db.prepare('DELETE FROM workflows WHERE id = ?').run(id);
  return info.changes > 0;
}

export function getWorkflowRuns(options?: {
  workflowId?: string;
  limit?: number;
}): WorkflowRun[] {
  const limit = Math.min(Math.max(options?.limit ?? 50, 1), 200);
  if (options?.workflowId) {
    const rows = db
      .prepare('SELECT * FROM workflow_runs WHERE workflow_id = ? ORDER BY started_at DESC LIMIT ?')
      .all(options.workflowId, limit) as Record<string, unknown>[];
    return rows.map(mapWorkflowRun);
  }
  const rows = db
    .prepare('SELECT * FROM workflow_runs ORDER BY started_at DESC LIMIT ?')
    .all(limit) as Record<string, unknown>[];
  return rows.map(mapWorkflowRun);
}

// ========================
// Condition Evaluator
// ========================
function evaluateCondition(
  actual: unknown,
  operator: string,
  expectedRaw: string
): boolean {
  const actualStr = actual === null || actual === undefined ? '' : String(actual);
  const actualNum = Number(actual);
  const expectedNum = Number(expectedRaw);

  switch (operator) {
    case 'equals':
      return actualStr.toLowerCase() === expectedRaw.toLowerCase();
    case 'not_equals':
      return actualStr.toLowerCase() !== expectedRaw.toLowerCase();
    case 'contains':
      return actualStr.toLowerCase().includes(expectedRaw.toLowerCase());
    case 'not_contains':
      return !actualStr.toLowerCase().includes(expectedRaw.toLowerCase());
    case 'gt':
      return Number.isFinite(actualNum) && Number.isFinite(expectedNum) && actualNum > expectedNum;
    case 'gte':
      return Number.isFinite(actualNum) && Number.isFinite(expectedNum) && actualNum >= expectedNum;
    case 'lt':
      return Number.isFinite(actualNum) && Number.isFinite(expectedNum) && actualNum < expectedNum;
    case 'lte':
      return Number.isFinite(actualNum) && Number.isFinite(expectedNum) && actualNum <= expectedNum;
    case 'exists':
      return actual !== null && actual !== undefined && actualStr.trim().length > 0;
    case 'is_empty':
      return actual === null || actual === undefined || actualStr.trim().length === 0;
    default:
      return false;
  }
}

// ========================
// Core Workflow Executor (Built-in Nodes)
// ========================
const ALLOWED_POST_CATEGORIES = new Set<PostCategory>([
  'News',
  'Broadcast',
  'Artist',
  'Chart',
  'Social',
  'Studio',
]);
const ALLOWED_POST_CHANNELS = new Set<PostChannel>([
  'web',
  'instagram',
  'tiktok',
  'youtube',
  'newsletter',
  'discord',
]);
const ALLOWED_POST_STATUS = new Set<PostStatus>(['draft', 'scheduled', 'published', 'archived']);

interface ExecutionNodeResult {
  stopAsSkipped?: boolean;
  output: Record<string, unknown>;
}

async function executeNode(
  node: WorkflowNode,
  context: Record<string, unknown>,
  depth: number
): Promise<ExecutionNodeResult> {
  const cfg = node.config ?? {};

  switch (node.type as WorkflowNodeType) {
    case 'condition': {
      const field = String(cfg.field ?? '').trim();
      const operator = String(cfg.operator ?? 'exists');
      const expected = renderTemplate(String(cfg.value ?? ''), context);
      const actual = field ? getByPath(context, field) : undefined;
      const matched = evaluateCondition(actual, operator, expected);
      return {
        stopAsSkipped: !matched,
        output: { field, operator, actual: actual ?? null, expected, matched },
      };
    }

    case 'template': {
      const rawOutput = String(cfg.output_template ?? '');
      const text = renderTemplate(rawOutput, context);
      return { output: { text } };
    }

    case 'delay': {
      const rawSeconds = Number(cfg.seconds ?? 1);
      const seconds = Math.min(Math.max(Number.isFinite(rawSeconds) ? rawSeconds : 1, 1), 10);
      await new Promise((resolve) => setTimeout(resolve, seconds * 1000));
      return { output: { waited_seconds: seconds } };
    }

    case 'ai_transform': {
      const prompt = renderTemplate(String(cfg.prompt ?? ''), context).trim();
      const systemInstruction = renderTemplate(String(cfg.system_instruction ?? ''), context).trim();
      if (!prompt) {
        throw new Error('AI node is missing a prompt template.');
      }
      const text = await generateWorkflowAiText({
        prompt,
        systemInstruction: systemInstruction || undefined,
      });
      return { output: { text } };
    }

    case 'action_fetch_news': {
      const sourceId = String(cfg.source_id ?? '').trim();
      const results = sourceId
        ? [await fetchNewsSource(sourceId)].filter((r): r is NonNullable<typeof r> => Boolean(r))
        : await fetchAllEnabledNewsSources();
      const totalImported = results.reduce((sum, r) => sum + r.imported, 0);
      const totalFetched = results.reduce((sum, r) => sum + r.fetched, 0);
      const latestSource = results.find((r) => r.imported > 0) ?? results[0];
      return {
        output: {
          sources_checked: results.length,
          total_fetched: totalFetched,
          total_imported: totalImported,
          latest_title: latestSource ? `${latestSource.source.name} (${latestSource.imported} new)` : 'No feeds configured',
          errors: results.filter((r) => r.error).map((r) => `${r.source.name}: ${r.error}`),
        },
      };
    }

    case 'action_create_post': {
      const title = renderTemplate(String(cfg.title ?? 'Studio Automation Post'), context).trim().slice(0, 160);
      if (!title) {
        throw new Error('Create Post node resolved to an empty title.');
      }
      const excerpt = renderTemplate(String(cfg.excerpt ?? ''), context).trim().slice(0, 400);
      const body = renderTemplate(String(cfg.body ?? excerpt), context).trim().slice(0, 20000);
      const rawCat = String(cfg.category ?? 'News') as PostCategory;
      const category: PostCategory = ALLOWED_POST_CATEGORIES.has(rawCat) ? rawCat : 'News';
      const rawStatus = String(cfg.status ?? 'draft') as PostStatus;
      const status: PostStatus = ALLOWED_POST_STATUS.has(rawStatus) ? rawStatus : 'draft';
      const rawChannels = Array.isArray(cfg.channels) ? cfg.channels : ['web'];
      const channels = Array.from(
        new Set(rawChannels.filter((c): c is PostChannel => ALLOWED_POST_CHANNELS.has(c as PostChannel)))
      );
      if (channels.length === 0) channels.push('web');
      const coverUrl = renderTemplate(String(cfg.cover_url ?? ''), context).trim();
      const safeCover =
        coverUrl.startsWith('/') || coverUrl.startsWith('https://') || coverUrl.startsWith('http://')
          ? coverUrl
          : '';

      const id = createId('post');
      const slug = ensureUniquePostSlug(title);
      const ts = nowIso();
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
        status === 'published' ? ts : null,
        ts,
        ts
      );
      const post = getPostById(id)!;
      if (status === 'published') {
        broadcastEvent('posts:published', getAllPosts({ status: 'published', limit: 200 }));
        broadcastEvent('post:incoming', post);
      }
      return { output: { post_id: post.id, title: post.title, slug: post.slug, status: post.status, depth } };
    }

    case 'action_live_banner': {
      const message = renderTemplate(String(cfg.message ?? ''), context).trim().slice(0, 260);
      const next = updateLiveState({ banner_message: message });
      broadcastEvent('live_state:changed', next);
      return { output: { banner_message: next.banner_message } };
    }

    case 'action_live_control': {
      const action = String(cfg.action ?? 'screen');
      const current = getLiveState();
      let next = current;
      if (action === 'start') next = updateLiveState({ is_playing: true });
      else if (action === 'pause') next = updateLiveState({ is_playing: false });
      else if (action === 'camera' && (cfg.camera_mode === 'wide' || cfg.camera_mode === 'closeup' || cfg.camera_mode === 'twoshot')) {
        next = updateLiveState({ camera_mode: cfg.camera_mode });
      } else if (
        action === 'screen' &&
        (cfg.screen_mode === 'logo' || cfg.screen_mode === 'now_playing' || cfg.screen_mode === 'visualizer' || cfg.screen_mode === 'closeup')
      ) {
        next = updateLiveState({ screen_mode: cfg.screen_mode });
      } else if (action === 'next' || action === 'prev') {
        const segs = current.active_show_id ? getAllSegments(current.active_show_id) : [];
        if (segs.length > 0) {
          const idx = Math.max(0, segs.findIndex((s) => s.id === current.active_segment_id));
          const nextIdx =
            action === 'next' ? (idx + 1) % segs.length : (idx - 1 + segs.length) % segs.length;
          next = updateLiveState({ active_segment_id: segs[nextIdx].id });
        }
      }
      broadcastEvent('live_state:changed', next);
      return {
        output: {
          action,
          is_playing: next.is_playing,
          camera_mode: next.camera_mode,
          screen_mode: next.screen_mode,
        },
      };
    }

    case 'action_add_segment': {
      const showId =
        String(cfg.show_id ?? '').trim() ||
        getLiveState().active_show_id ||
        getAllShows()[0]?.id ||
        '';
      if (!showId || !getShowById(showId)) {
        throw new Error('No active show found to add the segment to.');
      }
      const allowedTypes = new Set(['intro', 'track', 'interview', 'news', 'outro']);
      const rawType = String(cfg.segment_type ?? 'news');
      const segType = allowedTypes.has(rawType) ? rawType : 'news';
      const script = renderTemplate(String(cfg.script ?? ''), context).trim().slice(0, 4000);
      const duration = Math.min(Math.max(Number(cfg.duration ?? 25) || 25, 5), 600);
      const hostId =
        String(cfg.host_id ?? '').trim() ||
        getAllHosts().find((h) => h.active)?.id ||
        null;
      const existingSegs = getAllSegments(showId);
      const segId = createId('seg');
      const ts = nowIso();
      db.prepare(`
        INSERT INTO segments (
          id, show_id, sort_order, type, host_id, script, duration, track_id, track_url, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, NULL, '', ?, ?)
      `).run(segId, showId, existingSegs.length, segType, hostId, script, duration, ts, ts);
      broadcastEvent('segments:changed', getAllSegments());
      return { output: { segment: getSegmentById(segId), show_id: showId } };
    }

    case 'action_send_chat': {
      const author = renderTemplate(String(cfg.author ?? 'Jacobi Studio'), context).trim().slice(0, 40) || 'Jacobi Studio';
      const text = renderTemplate(String(cfg.text ?? ''), context).trim().slice(0, 320);
      if (!text) {
        return { stopAsSkipped: true, output: { skipped: 'Empty chat message' } };
      }
      const id = createId('chat');
      const ts = nowIso();
      db.prepare('INSERT INTO chat_messages (id, author, text, created_at) VALUES (?, ?, ?, ?)').run(
        id,
        author,
        text,
        ts
      );
      const msg = { id, author, text, created_at: ts };
      broadcastEvent('chat:message', msg);
      return { output: msg };
    }

    case 'action_chart_rollover': {
      const summary = computeWeeklyChartRollover({ source: 'scheduled' });
      return { output: summary as unknown as Record<string, unknown> };
    }

    case 'action_http_request': {
      const rawUrl = renderTemplate(String(cfg.url ?? ''), context).trim();
      if (!rawUrl) {
        return { stopAsSkipped: true, output: { skipped: 'No target URL configured (optional step).' } };
      }
      const urlCheck = await validateOutboundWebhookUrl(rawUrl);
      if (!urlCheck.ok) {
        throw new Error(urlCheck.error);
      }
      const rawMethod = String(cfg.method ?? 'POST').toUpperCase();
      const method = ['GET', 'POST', 'PUT', 'PATCH'].includes(rawMethod) ? rawMethod : 'POST';
      const headers: Record<string, string> = {
        'User-Agent': 'JacobiMusicTV-Workflows/1.0',
      };
      if (cfg.custom_header_name && cfg.custom_header_value) {
        const headerName = String(cfg.custom_header_name).trim();
        if (/^[a-zA-Z0-9\-]+$/.test(headerName) && headerName.toLowerCase() !== 'host') {
          headers[headerName] = renderTemplate(String(cfg.custom_header_value), context);
        }
      }
      let body: string | undefined;
      if (method !== 'GET') {
        const bodyTemplate = String(cfg.body_template ?? '').trim();
        body = bodyTemplate ? renderTemplate(bodyTemplate, context) : JSON.stringify(context.payload ?? context);
        headers['Content-Type'] = 'application/json';
      }

      const res = await fetch(urlCheck.url.toString(), {
        method,
        headers,
        body,
        redirect: 'error',
        signal: AbortSignal.timeout(8000),
      });
      const responseText = (await res.text().catch(() => '')).slice(0, 1200);
      if (!res.ok) {
        throw new Error(`HTTP request returned ${res.status}: ${responseText.slice(0, 200)}`);
      }
      return {
        output: {
          status: res.status,
          url: urlCheck.url.toString(),
          response_preview: responseText,
        },
      };
    }

    case 'action_host_spotlight': {
      const hosts = getAllHosts();
      if (hosts.length === 0) {
        throw new Error('No hosts exist in the studio yet.');
      }
      const mode = String(cfg.mode ?? 'rotate');
      const targetSlug = renderTemplate(String(cfg.host_slug ?? ''), context).trim().toLowerCase();
      let picked = targetSlug
        ? hosts.find(
            (h) =>
              h.slug.toLowerCase() === targetSlug ||
              h.id.toLowerCase() === targetSlug ||
              h.name.toLowerCase().includes(targetSlug)
          )
        : undefined;
      if (!picked) {
        if (mode === 'rotate') {
          const counterRow = db
            .prepare("SELECT COUNT(*) AS c FROM workflow_runs WHERE workflow_id = ?")
            .get(String((context.workflow as { id?: string } | undefined)?.id ?? '')) as
            | { c: number }
            | undefined;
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
        profile_url: profileUrl,
      };
      // Expose directly at context.host for downstream {{host.*}} templates
      context.host = hostPayload;
      const summaryLines = [
        `${picked.name} — ${picked.role}${picked.tagline ? ` (${picked.tagline})` : ''}`,
        picked.show_slot ? `On air: ${picked.show_slot}` : '',
        picked.bio,
        picked.catchphrase ? `"${picked.catchphrase}"` : '',
        `Profile: ${profileUrl}`,
      ].filter(Boolean);
      return {
        output: {
          host: hostPayload,
          text: summaryLines.join('\n'),
        },
      };
    }

    case 'action_create_campaign': {
      const name = renderTemplate(String(cfg.name ?? ''), context).trim() || `Campaign ${nowIso().slice(0, 10)}`;
      const objective = renderTemplate(String(cfg.objective ?? ''), context).trim();
      const statusRaw = String(cfg.status ?? 'active');
      const allowedStatus: CampaignStatus[] = ['draft', 'active', 'paused', 'completed'];
      const status: CampaignStatus = allowedStatus.includes(statusRaw as CampaignStatus)
        ? (statusRaw as CampaignStatus)
        : 'active';
      const rawPlatforms = Array.isArray(cfg.platforms) ? cfg.platforms : ['instagram', 'facebook', 'linkedin', 'x'];
      const platforms = rawPlatforms.map(String).filter(isSocialPlatform) as SocialPlatform[];
      const campaign = createCampaign({
        name,
        objective,
        status,
        platforms: platforms.length > 0 ? platforms : ['instagram', 'facebook', 'x'],
        notes: renderTemplate(String(cfg.notes ?? `Created automatically by workflow: ${String((context.workflow as { name?: string } | undefined)?.name ?? '8n8 Agency')}`), context),
      });
      context.campaign_id = campaign.id;
      return {
        output: {
          campaign_id: campaign.id,
          campaign_name: campaign.name,
          status: campaign.status,
          platforms: campaign.platforms,
        },
      };
    }

    case 'action_ai_agency_pack': {
      const topic = renderTemplate(String(cfg.topic ?? ''), context).trim();
      const fallbackTopic = topic || String((context.last as { text?: string } | undefined)?.text ?? '').trim();
      if (!fallbackTopic) {
        throw new Error('AI Agency Copy node needs a topic or text from an earlier step.');
      }
      const tone = renderTemplate(String(cfg.tone ?? ''), context).trim();
      const rawLink = renderTemplate(String(cfg.link_url ?? ''), context).trim();
      const appOrigin = getAppUrl();
      const fullLink =
        rawLink && rawLink.startsWith('/') && appOrigin ? `${appOrigin}${rawLink}` : rawLink;

      let result: {
        hashtags: string[];
        captions: Partial<Record<SocialPlatform, string>>;
        youtube_title: string;
        youtube_description: string;
        ai_generated: boolean;
      };
      try {
        const aiPack = await generateSocialPlatformCaptions({
          topic: fallbackTopic,
          link_url: fullLink || undefined,
          tone: tone || undefined,
        });
        result = { ...aiPack, ai_generated: true };
      } catch {
        const cleanTopic = fallbackTopic.replace(/\s+/g, ' ').trim();
        const shortX = cleanTopic.length > 200 ? `${cleanTopic.slice(0, 197)}…` : cleanTopic;
        const suffix = fullLink ? ` ${fullLink}` : '';
        result = {
          hashtags: ['JacobiMusicTV', 'StudioA', 'NewMusic'],
          captions: {
            instagram: `${cleanTopic}${suffix}`,
            facebook: `${cleanTopic}${suffix}`,
            linkedin: `${cleanTopic}${suffix}`,
            x: `${shortX}${suffix}`.slice(0, 275),
            tiktok: `${shortX}`,
            youtube: `${cleanTopic}${suffix}`,
          },
          youtube_title: cleanTopic.slice(0, 95),
          youtube_description: `${cleanTopic}${suffix}`,
          ai_generated: false,
        };
      }
      const mainCaption =
        result.captions.instagram ||
        result.captions.facebook ||
        result.captions.x ||
        fallbackTopic;
      context.agency_pack = result;
      return {
        output: {
          ai_generated: result.ai_generated,
          caption: mainCaption,
          text: mainCaption,
          platform_captions: result.captions,
          hashtags: result.hashtags,
          youtube_title: result.youtube_title,
          youtube_description: result.youtube_description,
        },
      };
    }

    case 'action_social_publish': {
      const modeRaw = String(cfg.mode ?? 'draft');
      const mode = ['draft', 'scheduled', 'publish_now'].includes(modeRaw) ? modeRaw : 'draft';
      const title =
        renderTemplate(String(cfg.title ?? ''), context).trim() ||
        String((context.post as { title?: string } | undefined)?.title ?? '') ||
        'Jacobi Music TV Update';
      const agencyPack = context.agency_pack as
        | {
            captions?: Partial<Record<SocialPlatform, string>>;
            hashtags?: string[];
            youtube_title?: string;
            youtube_description?: string;
          }
        | undefined;
      const captionRaw = renderTemplate(String(cfg.caption ?? ''), context).trim();
      const caption =
        captionRaw ||
        agencyPack?.captions?.instagram ||
        String((context.last as { text?: string } | undefined)?.text ?? '').trim() ||
        title;
      const rawPlatforms = Array.isArray(cfg.platforms)
        ? cfg.platforms
        : ['instagram', 'facebook', 'linkedin', 'x'];
      const platforms = rawPlatforms.map(String).filter(isSocialPlatform) as SocialPlatform[];
      if (platforms.length === 0) {
        throw new Error('Select at least one social platform for publishing.');
      }

      const rawLink = renderTemplate(String(cfg.link_url ?? ''), context).trim();
      const appOrigin = getAppUrl();
      const linkUrl =
        rawLink && rawLink.startsWith('/') && appOrigin ? `${appOrigin}${rawLink}` : rawLink;
      const mediaUrl = renderTemplate(String(cfg.media_url ?? ''), context).trim();
      const mediaType: 'none' | 'image' | 'video' = mediaUrl
        ? /\.(mp4|mov|webm)(\?|$)/i.test(mediaUrl)
          ? 'video'
          : 'image'
        : 'none';

      const cfgTags = renderTemplate(String(cfg.hashtags ?? ''), context)
        .split(',')
        .map((t) => t.replace(/^#/, '').trim())
        .filter(Boolean);
      const hashtags = cfgTags.length > 0 ? cfgTags : agencyPack?.hashtags || ['JacobiMusicTV'];

      const delayMinutes = Math.min(Math.max(Number(cfg.schedule_delay_minutes ?? 30) || 30, 1), 10080);
      const scheduledFor =
        mode === 'scheduled'
          ? new Date(Date.now() + delayMinutes * 60 * 1000).toISOString()
          : null;

      const campaignId =
        renderTemplate(String(cfg.campaign_id ?? ''), context).trim() ||
        (typeof context.campaign_id === 'string' ? context.campaign_id : null) ||
        null;

      const post = createSocialPost({
        campaign_id: campaignId,
        source_post_id:
          typeof (context.post as { id?: string } | undefined)?.id === 'string'
            ? (context.post as { id: string }).id
            : null,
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
        status: mode === 'scheduled' ? 'scheduled' : 'draft',
        scheduled_for: scheduledFor,
        created_by: `workflow:${String((context.workflow as { id?: string } | undefined)?.id ?? '8n8')}`,
      });

      if (mode === 'publish_now') {
        const published = await publishSocialPostNow(post.id);
        if (!published) {
          throw new Error('Could not locate created social post for direct publishing.');
        }
        return {
          output: {
            social_post_id: published.id,
            mode: 'publish_now',
            status: published.status,
            platforms: published.platforms,
            deliveries: published.deliveries.map((d) => ({
              platform: d.platform,
              status: d.status,
              error: d.error_message || undefined,
            })),
          },
        };
      }

      return {
        output: {
          social_post_id: post.id,
          mode,
          status: post.status,
          scheduled_for: post.scheduled_for,
          campaign_id: post.campaign_id,
          platforms: post.platforms,
        },
      };
    }

    default:
      return { output: { info: `No-op node (${node.type})` } };
  }
}

export async function runWorkflow(
  workflowId: string,
  options: {
    triggerType: WorkflowTriggerType;
    triggerEvent: string;
    payload: Record<string, unknown>;
    depth?: number;
  }
): Promise<WorkflowRun | null> {
  const wf = getInternalWorkflowById(workflowId);
  if (!wf) return null;

  const depth = options.depth ?? 0;
  const startedAtMs = Date.now();
  const startedAt = new Date(startedAtMs).toISOString();
  const steps: WorkflowStepTrace[] = [];

  // Shared context exposed to {{templates}} across every node
  const context: Record<string, unknown> = {
    ...options.payload,
    payload: options.payload,
    event: options.triggerEvent,
    workflow: { id: wf.id, name: wf.name },
    steps: {} as Record<string, unknown>,
    last: {},
    now: startedAt,
  };

  let overallStatus: 'success' | 'error' | 'skipped' = 'success';
  let errorMessage = '';
  let lastOutput: Record<string, unknown> = {};

  if (depth > 2) {
    overallStatus = 'skipped';
    errorMessage = 'Stopped to prevent recursive workflow loop.';
  } else {
    for (const node of wf.nodes) {
      const stepStart = Date.now();
      try {
        const result = await executeNode(node, context, depth + 1);
        const stepMs = Date.now() - stepStart;
        lastOutput = result.output;
        (context.steps as Record<string, unknown>)[node.id] = result.output;
        context.last = result.output;

        if (result.stopAsSkipped) {
          steps.push({
            node_id: node.id,
            node_type: node.type,
            label: node.label,
            status: 'skipped',
            duration_ms: stepMs,
            output_preview: truncatePreview(result.output),
            error_message: '',
          });
          overallStatus = 'skipped';
          break;
        }

        steps.push({
          node_id: node.id,
          node_type: node.type,
          label: node.label,
          status: 'success',
          duration_ms: stepMs,
          output_preview: truncatePreview(result.output),
          error_message: '',
        });
      } catch (err) {
        const stepMs = Date.now() - stepStart;
        const msg = err instanceof Error ? err.message : 'Unexpected step error';
        errorMessage = msg;
        overallStatus = 'error';
        steps.push({
          node_id: node.id,
          node_type: node.type,
          label: node.label,
          status: 'error',
          duration_ms: stepMs,
          output_preview: '',
          error_message: msg,
        });
        break;
      }
    }
  }

  const finishedAt = nowIso();
  const durationMs = Date.now() - startedAtMs;
  const runId = createId('wfrun');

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
    truncatePreview(options.payload, 8000),
    truncatePreview(lastOutput, 8000),
    JSON.stringify(steps),
    errorMessage.slice(0, 800),
    startedAt,
    finishedAt
  );

  // Retain latest 300 runs globally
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

  const row = db.prepare('SELECT * FROM workflow_runs WHERE id = ?').get(runId) as Record<string, unknown>;
  return mapWorkflowRun(row);
}

// ========================
// Automatic Event & Schedule Integration
// ========================
let eventHookRegistered = false;

export function registerWorkflowEventHook(): void {
  if (eventHookRegistered) return;
  eventHookRegistered = true;

  registerStudioEventListener(async (event, data) => {
    const rows = db
      .prepare("SELECT * FROM workflows WHERE enabled = 1 AND trigger_type = 'event'")
      .all() as Record<string, unknown>[];

    const matching = rows
      .map(mapInternalWorkflow)
      .filter((wf) => wf.trigger_config.event === '*' || wf.trigger_config.event === event);

    if (matching.length === 0) return;

    await Promise.allSettled(
      matching.map((wf) =>
        runWorkflow(wf.id, {
          triggerType: 'event',
          triggerEvent: event,
          payload: data,
          depth: 0,
        })
      )
    );
  });
}

let schedulerStarted = false;

export function startWorkflowScheduler(): void {
  registerWorkflowEventHook();
  if (schedulerStarted) return;
  schedulerStarted = true;

  const tick = async () => {
    try {
      const rows = db
        .prepare("SELECT * FROM workflows WHERE enabled = 1 AND trigger_type = 'schedule'")
        .all() as Record<string, unknown>[];

      const nowMs = Date.now();
      for (const r of rows) {
        const wf = mapInternalWorkflow(r);
        const intervalMin = Math.max(Number(wf.trigger_config.interval_minutes ?? 60) || 60, 5);
        const lastMs = wf.last_run_at ? new Date(wf.last_run_at).getTime() : 0;
        if (nowMs - lastMs >= intervalMin * 60 * 1000) {
          void runWorkflow(wf.id, {
            triggerType: 'schedule',
            triggerEvent: `every_${intervalMin}m`,
            payload: { triggered_at: new Date(nowMs).toISOString(), interval_minutes: intervalMin },
            depth: 0,
          }).catch((err) => {
            console.error(`Scheduled workflow "${wf.name}" failed:`, err);
          });
        }
      }
    } catch (err) {
      console.error('Workflow scheduler tick failed:', err);
    }
  };

  setInterval(() => {
    void tick();
  }, 30_000).unref?.();
}

// Per-IP simple sliding window rate limiter for inbound webhook endpoint
const webhookHits = new Map<string, number[]>();

export function checkWorkflowWebhookRateLimit(ip: string): boolean {
  const now = Date.now();
  const windowMs = 60_000;
  const key = ip || 'unknown';
  const hits = (webhookHits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (hits.length >= 60) {
    webhookHits.set(key, hits);
    return false;
  }
  hits.push(now);
  webhookHits.set(key, hits);
  return true;
}
