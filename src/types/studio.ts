export type HostPosition = 'left' | 'center' | 'right';
export type ShowStatus = 'draft' | 'published' | 'live' | 'ended';
export type SegmentType = 'intro' | 'track' | 'interview' | 'news' | 'outro';
export type CameraMode = 'wide' | 'closeup' | 'twoshot';
export type ScreenMode = 'logo' | 'now_playing' | 'visualizer' | 'closeup';

export interface HostSocialLinks {
  spotify?: string;
  apple_music?: string;
  youtube?: string;
  youtube_music?: string;
  deezer?: string;
  tidal?: string;
  amazon_music?: string;
  pandora?: string;
  soundcloud?: string;
  instagram?: string;
  facebook?: string;
  tiktok?: string;
  x?: string;
  linkedin?: string;
  website?: string;
}

export interface Host {
  id: string;
  slug: string;
  name: string;
  role: string;
  tagline: string;
  bio: string;
  full_bio: string;
  location: string;
  hometown: string;
  show_slot: string;
  specialties: string[];
  favorite_genres: string[];
  fun_facts: string[];
  catchphrase: string;
  social_links: HostSocialLinks;
  email: string;
  avatar_url: string;
  voice_name: string;
  voice_pitch: number;
  voice_rate: number;
  voice_lang: string;
  personality_prompt: string;
  color: string;
  position: HostPosition;
  active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Show {
  id: string;
  title: string;
  date: string;
  status: ShowStatus;
  created_at: string;
  updated_at: string;
}

export interface Track {
  id: string;
  title: string;
  artist: string;
  slug: string;
  genre: string;
  audio_url: string;
  cover_url: string;
  duration: number;
  votes: number;
  rank: number | null;
  prev_rank: number | null;
  peak_rank: number | null;
  weeks_on_chart: number;
  score: number;
  spotify_url: string;
  apple_music_url: string;
  youtube_url: string;
  soundcloud_url: string;
  lyrics?: string;
  created_at: string;
}

export interface ChartEntry {
  rank: number;
  prev_rank: number | null;
  peak_rank: number;
  weeks_on_chart: number;
  votes: number;
  score: number;
  movement: number | null; // positive = moved up, negative = moved down, null = NEW
  track: Track;
}

export interface ChartWeekSummary {
  week_id: string;
  computed_at: string;
  total_tracks: number;
  total_votes: number;
  leader_title: string;
  leader_artist: string;
  source: 'seeded' | 'scheduled' | 'manual';
}

export interface ChartResponse {
  week_id: string;
  current_week_id: string;
  computed_at: string | null;
  total_tracks: number;
  genres: string[];
  available_weeks: ChartWeekSummary[];
  entries: ChartEntry[];
  voted_track_ids: string[];
}

export interface TrackRankHistoryItem {
  week_id: string;
  rank: number;
  prev_rank: number | null;
  peak_rank: number;
  weeks_on_chart: number;
  votes_count: number;
  score: number;
  computed_at: string;
}

export interface TrackDetailResponse {
  track: Track;
  current_week_id: string;
  rank: number | null;
  prev_rank: number | null;
  peak_rank: number | null;
  weeks_on_chart: number;
  votes: number;
  score: number;
  has_voted: boolean;
  history: TrackRankHistoryItem[];
  related_tracks: Track[];
}

export interface Segment {
  id: string;
  show_id: string;
  sort_order: number;
  type: SegmentType;
  host_id: string | null;
  script: string;
  duration: number;
  track_id: string | null;
  track_url: string;
  created_at: string;
  updated_at: string;
}

export interface ChatMessage {
  id: string;
  author: string;
  text: string;
  created_at: string;
}

export interface ReactionBurst {
  id: string;
  emoji: string;
  author?: string;
  ts: number;
}

export interface LiveStudioState {
  active_show_id: string | null;
  active_segment_id: string | null;
  is_playing: boolean;
  camera_mode: CameraMode;
  screen_mode: ScreenMode;
  lower_third_host_id: string | null;
  lower_third_nonce: number;
  banner_message: string;
  banner_updated_at: string;
  updated_at: string;
}

export interface StudioSnapshot {
  hosts: Host[];
  shows: Show[];
  segments: Segment[];
  tracks: Track[];
  chat_messages: ChatMessage[];
  posts: StudioPost[];
  live_state: LiveStudioState;
}

export type UserRole = 'user' | 'editor' | 'admin';
export type UserStatus = 'active' | 'suspended';
export type AuthProviderType = 'email' | 'google';

export interface PublicUser {
  id: string;
  email: string;
  display_name: string;
  auth_provider: AuthProviderType;
  avatar_url: string;
  role: UserRole;
  status: UserStatus;
  bio: string;
  favorite_genre: string;
  created_at: string;
  updated_at: string;
  last_login_at: string;
}

export interface AdminAuditLog {
  id: string;
  actor_email: string;
  actor_uid: string;
  action: string;
  target_type: string;
  target_id: string;
  summary: string;
  created_at: string;
}

export interface AdminOverviewStats {
  users: {
    total: number;
    active: number;
    suspended: number;
    admins: number;
    editors: number;
    google_users: number;
    email_users: number;
    new_last_7d: number;
  };
  content: {
    posts_total: number;
    posts_published: number;
    posts_scheduled: number;
    posts_drafts: number;
    tracks_total: number;
    shows_total: number;
    hosts_total: number;
    chat_messages_total: number;
    news_inbox_count: number;
    workflow_runs_total: number;
  };
  recent_users: PublicUser[];
  recent_audit_logs: AdminAuditLog[];
}

export interface AdminStatus {
  authMode: 'google' | 'email' | 'hybrid';
  authenticated: boolean;
  isAdmin: boolean;
  email: string | null;
  adminEmail: string;
  role?: UserRole;
  user?: PublicUser | null;
}

export type PostStatus = 'draft' | 'scheduled' | 'published' | 'archived';
export type PostCategory = 'News' | 'Broadcast' | 'Artist' | 'Chart' | 'Social' | 'Studio';
export type PostChannel = 'web' | 'instagram' | 'tiktok' | 'youtube' | 'newsletter' | 'discord';

export interface StudioPost {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  body: string;
  category: PostCategory;
  tags: string[];
  seo_title: string;
  seo_description: string;
  seo_keywords: string;
  channels: PostChannel[];
  status: PostStatus;
  host_id: string | null;
  show_id: string | null;
  cover_url: string;
  side_title?: string;
  side_text?: string;
  side_banner_url?: string;
  side_banner_title?: string;
  side_banner_cta?: string;
  side_banner_link?: string;
  external_source: string;
  source_url?: string;
  scheduled_for: string | null;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

export type PostMatrixPillarId = 'news_chart' | 'artist_broadcast' | 'social_studio';

export interface PostMatrixPillar {
  id: PostMatrixPillarId;
  label: string;
  description: string;
  categories: PostCategory[];
  target: number;
  count: number;
  published: number;
  scheduled: number;
  draft: number;
  percent: number;
}

export interface PostMatrixStats {
  total: number;
  target: number;
  published: number;
  scheduled: number;
  draft: number;
  pillars: PostMatrixPillar[];
}

export interface PostSchedulePreviewItem {
  id: string;
  title: string;
  slug: string;
  category: PostCategory;
  tags: string[];
  host_id: string | null;
  channels: PostChannel[];
  scheduled_for: string;
  cover_url: string;
}

export interface PostSystemOverview {
  stats: PostMatrixStats;
  upcoming: PostSchedulePreviewItem[];
  categories: Array<{ category: PostCategory; total: number; published: number; scheduled: number }>;
  tags: Array<{ tag: string; count: number }>;
}

export type NewsItemStatus = 'inbox' | 'published' | 'dismissed';

export interface NewsSource {
  id: string;
  name: string;
  feed_url: string;
  default_category: PostCategory;
  auto_publish: boolean;
  enabled: boolean;
  last_fetched_at: string | null;
  last_status: string | null;
  last_error: string;
  items_imported: number;
  created_at: string;
  updated_at: string;
}

export interface NewsItem {
  id: string;
  source_id: string | null;
  source_name: string;
  external_id: string;
  title: string;
  link: string;
  summary: string;
  image_url: string;
  category: PostCategory;
  status: NewsItemStatus;
  published_post_id: string | null;
  published_at: string | null;
  fetched_at: string;
}

export type N8nEventType =
  | '*'
  | 'post.created'
  | 'post.updated'
  | 'post.scheduled'
  | 'post.published'
  | 'post.deleted'
  | 'show.published'
  | 'show.live'
  | 'track.voted'
  | 'chat.message'
  | 'system.test';

export type N8nScope = 'posts:read' | 'posts:write' | 'live:control' | 'shows:read';

export interface N8nWebhook {
  id: string;
  name: string;
  url: string;
  events: N8nEventType[];
  has_secret: boolean;
  enabled: boolean;
  last_status: number | null;
  last_triggered_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface N8nDeliveryLog {
  id: string;
  webhook_id: string | null;
  webhook_name: string;
  event: string;
  direction: 'outbound' | 'inbound';
  target_url: string;
  status_code: number | null;
  ok: boolean;
  duration_ms: number;
  payload_json: string;
  response_preview: string;
  error_message: string;
  created_at: string;
}

export interface N8nApiKey {
  id: string;
  name: string;
  key_prefix: string;
  scopes: N8nScope[];
  last_used_at: string | null;
  revoked: boolean;
  created_at: string;
}

// ========================
// Built-in Workflow Automation (Replaces n8n / Make.com)
// ========================
export type WorkflowTriggerType = 'event' | 'schedule' | 'webhook' | 'manual';

export type WorkflowNodeType =
  | 'trigger_event'
  | 'trigger_schedule'
  | 'trigger_webhook'
  | 'trigger_manual'
  | 'condition'
  | 'template'
  | 'delay'
  | 'ai_transform'
  | 'action_create_post'
  | 'action_live_banner'
  | 'action_live_control'
  | 'action_add_segment'
  | 'action_fetch_news'
  | 'action_http_request'
  | 'action_chart_rollover'
  | 'action_send_chat'
  | 'action_host_spotlight'
  | 'action_create_campaign'
  | 'action_ai_agency_pack'
  | 'action_social_publish';

export interface WorkflowNode {
  id: string;
  type: WorkflowNodeType;
  label: string;
  config: Record<string, unknown>;
}

export interface WorkflowTriggerConfig {
  event?: N8nEventType | 'news.imported';
  interval_minutes?: number;
  webhook_slug?: string;
}

export interface WorkflowDefinition {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
  trigger_type: WorkflowTriggerType;
  trigger_config: WorkflowTriggerConfig;
  has_webhook_secret: boolean;
  webhook_secret_preview: string;
  nodes: WorkflowNode[];
  run_count: number;
  last_run_at: string | null;
  last_status: 'success' | 'error' | 'skipped' | null;
  created_at: string;
  updated_at: string;
}

export interface WorkflowStepTrace {
  node_id: string;
  node_type: WorkflowNodeType;
  label: string;
  status: 'success' | 'error' | 'skipped';
  duration_ms: number;
  output_preview: string;
  error_message: string;
}

export interface WorkflowRun {
  id: string;
  workflow_id: string;
  workflow_name: string;
  trigger_type: WorkflowTriggerType;
  trigger_event: string;
  status: 'success' | 'error' | 'skipped';
  duration_ms: number;
  input_json: string;
  output_json: string;
  steps: WorkflowStepTrace[];
  error_message: string;
  started_at: string;
  finished_at: string;
}

export interface WorkflowTemplate {
  id: string;
  name: string;
  description: string;
  category: 'Marketing Agency' | 'Newsroom' | 'Live Studio' | 'Social' | 'Charts' | 'AI';
  trigger_type: WorkflowTriggerType;
  trigger_config: WorkflowTriggerConfig;
  nodes: WorkflowNode[];
}

// ========================
// Native Marketing Bureau & Direct Social Media Hub (No Make/n8n/Zapier/Buffer)
// ========================
export type SocialPlatform = 'instagram' | 'facebook' | 'linkedin' | 'x' | 'tiktok' | 'youtube';

export type SocialPostStatus =
  | 'draft'
  | 'scheduled'
  | 'publishing'
  | 'published'
  | 'partial'
  | 'failed';

export type SocialDeliveryStatus =
  | 'queued'
  | 'publishing'
  | 'published'
  | 'failed'
  | 'needs_connection';

export type CampaignStatus = 'draft' | 'active' | 'paused' | 'completed';

export interface SocialPlatformInfo {
  platform: SocialPlatform;
  label: string;
  max_caption_length: number;
  supports_video: boolean;
  supports_image: boolean;
  env_configured: boolean;
  required_env_vars: string[];
  connected: boolean;
  account_name: string;
  account_handle: string;
  external_account_id: string;
  auth_mode: 'oauth' | 'manual_token' | null;
  token_expires_at: string | null;
  last_verified_at: string | null;
  last_error: string;
  scopes: string;
  updated_at: string | null;
  has_refresh_token: boolean;
}

export interface MarketingCampaign {
  id: string;
  name: string;
  objective: string;
  status: CampaignStatus;
  platforms: SocialPlatform[];
  start_date: string | null;
  end_date: string | null;
  notes: string;
  post_count?: number;
  published_count?: number;
  created_at: string;
  updated_at: string;
}

export interface SocialDelivery {
  id: string;
  social_post_id: string;
  platform: SocialPlatform;
  status: SocialDeliveryStatus;
  remote_post_id: string;
  remote_url: string;
  http_status: number | null;
  error_message: string;
  attempt_count: number;
  published_at: string | null;
  updated_at: string;
}

export interface SocialPost {
  id: string;
  campaign_id: string | null;
  source_post_id: string | null;
  title: string;
  caption: string;
  platform_captions: Partial<Record<SocialPlatform, string>>;
  hashtags: string[];
  media_url: string;
  media_type: 'none' | 'image' | 'video';
  link_url: string;
  platforms: SocialPlatform[];
  youtube_title: string;
  youtube_description: string;
  youtube_tags: string[];
  youtube_privacy: 'public' | 'unlisted' | 'private';
  youtube_category_id: string;
  status: SocialPostStatus;
  scheduled_for: string | null;
  published_at: string | null;
  deliveries: SocialDelivery[];
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface YouTubeChannelInfo {
  connected: boolean;
  channel_id: string;
  title: string;
  custom_url: string;
  thumbnail_url: string;
  subscribers: string;
  video_count: string;
  view_count: string;
  error?: string;
}

export interface SocialHubOverview {
  callback_url: string;
  connected_count: number;
  total_platforms: number;
  queued_posts: number;
  published_deliveries: number;
  failed_deliveries: number;
  active_campaigns: number;
  youtube_uploads: number;
  platforms: SocialPlatformInfo[];
}

// ========================
// 8-Department Online TV Station Operations
// ========================
export type DepartmentId =
  | 'editorial'
  | 'music'
  | 'production'
  | 'video'
  | 'marketing'
  | 'calendar'
  | 'finance'
  | 'community';

export type CalendarItemType =
  | 'broadcast'
  | 'release'
  | 'video'
  | 'campaign'
  | 'deadline'
  | 'meeting';

export type CalendarItemStatus = 'planned' | 'in_progress' | 'ready' | 'published';

export interface CalendarItem {
  id: string;
  title: string;
  department: DepartmentId;
  item_type: CalendarItemType;
  owner_host_id: string | null;
  scheduled_date: string;
  scheduled_time: string;
  status: CalendarItemStatus;
  notes: string;
  created_at: string;
  updated_at: string;
}

export type VideoFormat = 'tv_show' | 'reel' | 'youtube' | 'short' | 'music_video' | 'cover_art';
export type VideoStatus = 'idea' | 'filming' | 'editing' | 'review' | 'ready' | 'published';

export interface VideoProject {
  id: string;
  title: string;
  format: VideoFormat;
  status: VideoStatus;
  owner_host_id: string | null;
  due_date: string | null;
  video_url: string;
  thumbnail_url: string;
  notes: string;
  created_at: string;
  updated_at: string;
}

export type FinanceKind = 'income' | 'expense';
export type FinanceCategory =
  | 'sponsorship'
  | 'royalties'
  | 'streaming'
  | 'production'
  | 'marketing'
  | 'software'
  | 'talent'
  | 'other';
export type FinanceStatus = 'planned' | 'invoiced' | 'paid';

export interface FinanceEntry {
  id: string;
  title: string;
  kind: FinanceKind;
  category: FinanceCategory;
  amount_dkk: number;
  entry_date: string;
  status: FinanceStatus;
  counterparty: string;
  owner_host_id: string | null;
  notes: string;
  created_at: string;
  updated_at: string;
}

export type LegalRecordType =
  | 'artist_contract'
  | 'master_rights'
  | 'publishing'
  | 'sponsorship'
  | 'talent_release'
  | 'nda';
export type LegalStatus = 'draft' | 'review' | 'signed' | 'expiring' | 'archived';

export interface LegalRecord {
  id: string;
  title: string;
  record_type: LegalRecordType;
  party_name: string;
  status: LegalStatus;
  effective_date: string | null;
  expires_date: string | null;
  owner_host_id: string | null;
  summary: string;
  created_at: string;
  updated_at: string;
}

export interface DepartmentsSummary {
  editorial: { posts_total: number; posts_published: number; news_inbox: number };
  music: { tracks_total: number; total_votes: number };
  production: { shows_total: number; segments_total: number; workflows_enabled: number; hosts_total: number };
  video: { total: number; in_production: number; ready: number; published: number };
  marketing: { campaigns_active: number; scheduled_posts: number };
  calendar: { total: number; upcoming_7d: number; ready: number };
  finance: {
    income_dkk: number;
    expense_dkk: number;
    net_dkk: number;
    legal_total: number;
    legal_expiring: number;
  };
  community: { users_total: number; chat_messages_total: number };
}

// ========================
// ARTIST PROFILES
// ========================
export interface ArtistProfile {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  genre: string;
  origin: string;
  location: string;
  bio: string;
  full_bio: string;
  image_url: string;
  banner_url: string;
  featured: boolean;
  linked_host_id: string | null;
  booking_email: string;
  label: string;
  formed_year: string;
  social_links: HostSocialLinks;
  press_highlights: string[];
  accent_hex: string;
  created_at: string;
  updated_at: string;
}

export interface ArtistWithStats extends ArtistProfile {
  track_count: number;
  total_votes: number;
  best_rank: number | null;
  top_track_title: string | null;
  top_track_slug: string | null;
}

export interface ArtistDetailResponse {
  artist: ArtistWithStats;
  tracks: Track[];
  linked_host: Host | null;
  posts: StudioPost[];
  related_artists: ArtistWithStats[];
}
