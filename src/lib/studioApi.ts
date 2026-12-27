import type {
  AdminAuditLog,
  AdminOverviewStats,
  AdminStatus,
  CameraMode,
  ChartResponse,
  ChartWeekSummary,
  ChatMessage,
  Host,
  LiveStudioState,
  MarketingCampaign,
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
  PostMatrixStats,
  PostStatus,
  PostSystemOverview,
  PublicUser,
  ScreenMode,
  Segment,
  SegmentType,
  Show,
  SocialHubOverview,
  SocialPlatform,
  SocialPlatformInfo,
  SocialPost,
  StudioPost,
  StudioSnapshot,
  Track,
  TrackDetailResponse,
  UserRole,
  UserStatus,
  WorkflowDefinition,
  WorkflowNode,
  WorkflowRun,
  WorkflowTemplate,
  WorkflowTriggerConfig,
  WorkflowTriggerType,
  YouTubeChannelInfo,
} from '../types/studio';

async function requestJson<T>(
  url: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (options.body && !(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errMsg =
      typeof (data as { error?: string }).error === 'string'
        ? (data as { error: string }).error
        : `Server error (${res.status})`;
    throw new Error(errMsg);
  }
  return data as T;
}

export const studioApi = {
  getSnapshot: () => requestJson<StudioSnapshot>('/api/snapshot'),

  // User Auth (Email/Password Signup + Login + Google Sync) & Admin Backend
  signup: (payload: { email: string; password: string; display_name: string; favorite_genre?: string }) =>
    requestJson<{ token: string; user: PublicUser }>('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  login: (payload: { email: string; password: string }) =>
    requestJson<{ token: string; user: PublicUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  syncGoogleAccount: (firebaseToken: string) =>
    requestJson<{ user: PublicUser | null }>('/api/auth/sync-google', { method: 'POST' }, firebaseToken),
  getMe: (token: string) =>
    requestJson<{ user: PublicUser | null; isAdmin: boolean; authProvider: 'google' | 'email' }>(
      '/api/auth/me',
      {},
      token
    ),
  updateMe: (
    payload: { display_name?: string; bio?: string; favorite_genre?: string },
    token: string
  ) =>
    requestJson<{ user: PublicUser }>(
      '/api/auth/me',
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),
  changePassword: (payload: { current_password: string; new_password: string }, token: string) =>
    requestJson<{ ok: boolean }>(
      '/api/auth/change-password',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),
  logoutAuth: (token: string | null) =>
    requestJson<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }, token),

  // Admin auth & backend management
  getAdminStatus: (token?: string | null) =>
    requestJson<AdminStatus>('/api/admin/status', {}, token),
  logoutAdmin: (token: string | null) =>
    requestJson<{ ok: boolean }>('/api/admin/logout', { method: 'POST' }, token),
  getAdminOverview: (token: string) =>
    requestJson<AdminOverviewStats>('/api/admin/overview', {}, token),
  getAdminAuditLogs: (token: string, limit = 50) =>
    requestJson<AdminAuditLog[]>(`/api/admin/audit-logs?limit=${encodeURIComponent(String(limit))}`, {}, token),
  getAdminUsers: (
    token: string,
    filters: { search?: string; role?: string; status?: string } = {}
  ) => {
    const qs = new URLSearchParams();
    if (filters.search?.trim()) qs.set('search', filters.search.trim());
    if (filters.role && filters.role !== 'all') qs.set('role', filters.role);
    if (filters.status && filters.status !== 'all') qs.set('status', filters.status);
    const q = qs.toString();
    return requestJson<PublicUser[]>(q ? `/api/admin/users?${q}` : '/api/admin/users', {}, token);
  },
  updateAdminUser: (
    id: string,
    payload: { role?: UserRole; status?: UserStatus; display_name?: string },
    token: string
  ) =>
    requestJson<PublicUser>(
      `/api/admin/users/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      token
    ),
  deleteAdminUser: (id: string, token: string) =>
    requestJson<{ ok: boolean }>(
      `/api/admin/users/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      token
    ),

  // Hosts
  createHost: (payload: Partial<Host>, token: string) =>
    requestJson<Host>('/api/hosts', { method: 'POST', body: JSON.stringify(payload) }, token),
  updateHost: (id: string, payload: Partial<Host>, token: string) =>
    requestJson<Host>(`/api/hosts/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }, token),
  deleteHost: (id: string, token: string) =>
    requestJson<{ ok: boolean }>(`/api/hosts/${encodeURIComponent(id)}`, { method: 'DELETE' }, token),

  // Shows
  createShow: (payload: Partial<Show>, token: string) =>
    requestJson<Show>('/api/shows', { method: 'POST', body: JSON.stringify(payload) }, token),
  updateShow: (id: string, payload: Partial<Show>, token: string) =>
    requestJson<Show>(`/api/shows/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }, token),
  deleteShow: (id: string, token: string) =>
    requestJson<{ ok: boolean }>(`/api/shows/${encodeURIComponent(id)}`, { method: 'DELETE' }, token),

  // Segments
  createSegment: (payload: Partial<Segment>, token: string) =>
    requestJson<Segment>('/api/segments', { method: 'POST', body: JSON.stringify(payload) }, token),
  updateSegment: (id: string, payload: Partial<Segment>, token: string) =>
    requestJson<Segment>(`/api/segments/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }, token),
  deleteSegment: (id: string, token: string) =>
    requestJson<{ ok: boolean }>(`/api/segments/${encodeURIComponent(id)}`, { method: 'DELETE' }, token),
  reorderSegments: (showId: string, orderedIds: string[], token: string) =>
    requestJson<Segment[]>(
      '/api/segments/reorder',
      {
        method: 'PUT',
        body: JSON.stringify({ show_id: showId, ordered_ids: orderedIds }),
      },
      token
    ),

  // Tracks
  createTrack: (payload: Partial<Track>, token: string) =>
    requestJson<Track>('/api/tracks', { method: 'POST', body: JSON.stringify(payload) }, token),
  updateTrack: (id: string, payload: Partial<Track>, token: string) =>
    requestJson<Track>(`/api/tracks/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }, token),
  deleteTrack: (id: string, token: string) =>
    requestJson<{ ok: boolean }>(`/api/tracks/${encodeURIComponent(id)}`, { method: 'DELETE' }, token),
  voteTrack: (id: string, token: string) =>
    requestJson<{
      action: 'voted' | 'unvoted';
      vote_id: string;
      track: Track;
      voted_track_ids: string[];
      tracks: Track[];
      segments: Segment[];
    }>(`/api/chart/tracks/${encodeURIComponent(id)}/vote`, { method: 'POST' }, token),

  // Top 100 Music Chart
  getChart: (
    params: { week?: string; genre?: string; search?: string; limit?: number } = {},
    token?: string | null
  ) => {
    const qs = new URLSearchParams();
    if (params.week) qs.set('week', params.week);
    if (params.genre && params.genre !== 'All') qs.set('genre', params.genre);
    if (params.search?.trim()) qs.set('search', params.search.trim());
    if (params.limit) qs.set('limit', String(params.limit));
    const queryStr = qs.toString();
    return requestJson<ChartResponse>(queryStr ? `/api/chart?${queryStr}` : '/api/chart', {}, token);
  },
  getChartWeeks: () => requestJson<ChartWeekSummary[]>('/api/chart/weeks'),
  getTrackDetailBySlug: (slug: string, token?: string | null) =>
    requestJson<TrackDetailResponse>(
      `/api/chart/tracks/${encodeURIComponent(slug)}`,
      {},
      token
    ),
  triggerChartRollover: (token: string, weekId?: string) =>
    requestJson<{ week_id: string; computed_at: string; total_tracks: number; total_votes: number }>(
      '/api/admin/chart/rollover',
      { method: 'POST', body: JSON.stringify(weekId ? { week_id: weekId } : {}) },
      token
    ),

  // Upload
  uploadFile: async (file: File, token: string) => {
    const form = new FormData();
    form.append('file', file);
    return requestJson<{ url: string; kind: 'images' | 'audio'; filename: string }>(
      '/api/upload',
      { method: 'POST', body: form },
      token
    );
  },

  // Gemini AI Script Generator
  generateScript: (
    payload: {
      segment_type: SegmentType;
      host_id: string;
      track_id?: string | null;
      show_title?: string;
      notes?: string;
    },
    token: string
  ) =>
    requestJson<{ script: string }>(
      '/api/generate-script',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  // Live control
  sendLiveControl: (
    payload: {
      action:
        | 'start'
        | 'pause'
        | 'next'
        | 'prev'
        | 'select_show'
        | 'select_segment'
        | 'camera'
        | 'screen'
        | 'trigger_lower_third'
        | 'banner';
      show_id?: string | null;
      segment_id?: string | null;
      camera_mode?: CameraMode;
      screen_mode?: ScreenMode;
      host_id?: string | null;
      banner_message?: string;
    },
    token: string
  ) =>
    requestJson<LiveStudioState>(
      '/api/live-control',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  // Chat & Reactions
  postChat: (author: string, text: string) =>
    requestJson<ChatMessage>('/api/chat', {
      method: 'POST',
      body: JSON.stringify({ author, text }),
    }),
  deleteChat: (id: string, token: string) =>
    requestJson<{ ok: boolean }>(`/api/chat/${encodeURIComponent(id)}`, { method: 'DELETE' }, token),
  sendReaction: (emoji: string, author?: string) =>
    requestJson<{ id: string; emoji: string; ts: number }>('/api/reactions', {
      method: 'POST',
      body: JSON.stringify({ emoji, author }),
    }),

  // Post System (CMS / Posts & News)
  getPosts: (token?: string | null, status?: PostStatus) =>
    requestJson<StudioPost[]>(
      status ? `/api/posts?status=${encodeURIComponent(status)}` : '/api/posts',
      {},
      token
    ),
  createPost: (payload: Partial<StudioPost>, token: string) =>
    requestJson<StudioPost>('/api/posts', { method: 'POST', body: JSON.stringify(payload) }, token),
  updatePost: (id: string, payload: Partial<StudioPost>, token: string) =>
    requestJson<StudioPost>(
      `/api/posts/${encodeURIComponent(id)}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),
  publishPost: (id: string, token: string) =>
    requestJson<StudioPost>(
      `/api/posts/${encodeURIComponent(id)}/publish`,
      { method: 'POST' },
      token
    ),
  deletePost: (id: string, token: string) =>
    requestJson<{ ok: boolean }>(`/api/posts/${encodeURIComponent(id)}`, { method: 'DELETE' }, token),
  generatePostDraft: (
    payload: {
      topic: string;
      category: PostCategory;
      channels: PostChannel[];
      host_id?: string | null;
      show_id?: string | null;
    },
    token: string
  ) =>
    requestJson<{ title: string; excerpt: string; body: string }>(
      '/api/posts/generate',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),
  getPostOverview: (token: string) =>
    requestJson<PostSystemOverview>('/api/posts/overview', {}, token),
  getPostMatrix: (token: string) =>
    requestJson<PostMatrixStats>('/api/posts/matrix', {}, token),
  setupPostMatrix: (token: string) =>
    requestJson<{ created: number; stats: PostMatrixStats }>(
      '/api/posts/setup-matrix',
      { method: 'POST' },
      token
    ),
  schedulePostMatrix: (postsPerDay: number, token: string) =>
    requestJson<{ scheduledCount: number; stats: PostMatrixStats }>(
      '/api/posts/schedule-matrix',
      { method: 'POST', body: JSON.stringify({ posts_per_day: postsPerDay }) },
      token
    ),

  // n8n Automation
  getN8nWebhooks: (token: string) => requestJson<N8nWebhook[]>('/api/n8n/webhooks', {}, token),
  createN8nWebhook: (
    payload: {
      name: string;
      url: string;
      events: N8nEventType[];
      signing_secret?: string;
      enabled?: boolean;
    },
    token: string
  ) =>
    requestJson<N8nWebhook>(
      '/api/n8n/webhooks',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),
  updateN8nWebhook: (
    id: string,
    payload: {
      name?: string;
      url?: string;
      events?: N8nEventType[];
      signing_secret?: string;
      clear_secret?: boolean;
      enabled?: boolean;
    },
    token: string
  ) =>
    requestJson<N8nWebhook>(
      `/api/n8n/webhooks/${encodeURIComponent(id)}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),
  deleteN8nWebhook: (id: string, token: string) =>
    requestJson<{ ok: boolean }>(
      `/api/n8n/webhooks/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      token
    ),
  testN8nWebhook: (id: string, token: string) =>
    requestJson<{ log: N8nDeliveryLog; webhook: N8nWebhook }>(
      `/api/n8n/webhooks/${encodeURIComponent(id)}/test`,
      { method: 'POST' },
      token
    ),
  getN8nLogs: (token: string, limit = 60) =>
    requestJson<N8nDeliveryLog[]>(`/api/n8n/logs?limit=${limit}`, {}, token),
  retryN8nLog: (id: string, token: string) =>
    requestJson<N8nDeliveryLog>(
      `/api/n8n/logs/${encodeURIComponent(id)}/retry`,
      { method: 'POST' },
      token
    ),
  getN8nApiKeys: (token: string) => requestJson<N8nApiKey[]>('/api/n8n/api-keys', {}, token),
  createN8nApiKey: (payload: { name: string; scopes: N8nScope[] }, token: string) =>
    requestJson<{ api_key: N8nApiKey; plaintext_key: string }>(
      '/api/n8n/api-keys',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),
  revokeN8nApiKey: (id: string, token: string) =>
    requestJson<{ ok: boolean }>(
      `/api/n8n/api-keys/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      token
    ),

  // News System (RSS/Atom Aggregator & Editorial Inbox)
  getNewsSources: (token: string) => requestJson<NewsSource[]>('/api/news/sources', {}, token),
  createNewsSource: (
    payload: {
      name: string;
      feed_url: string;
      default_category: PostCategory;
      auto_publish?: boolean;
      enabled?: boolean;
    },
    token: string
  ) =>
    requestJson<NewsSource>(
      '/api/news/sources',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),
  updateNewsSource: (
    id: string,
    payload: {
      name?: string;
      feed_url?: string;
      default_category?: PostCategory;
      auto_publish?: boolean;
      enabled?: boolean;
    },
    token: string
  ) =>
    requestJson<NewsSource>(
      `/api/news/sources/${encodeURIComponent(id)}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),
  deleteNewsSource: (id: string, token: string) =>
    requestJson<{ ok: boolean }>(
      `/api/news/sources/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      token
    ),
  fetchNewsSource: (id: string, token: string) =>
    requestJson<{
      source: NewsSource;
      fetched: number;
      imported: number;
      skipped: number;
      autoPublished: number;
      error?: string;
    }>(`/api/news/sources/${encodeURIComponent(id)}/fetch`, { method: 'POST' }, token),
  syncAllNewsSources: (token: string) =>
    requestJson<{
      results: Array<{
        source: NewsSource;
        fetched: number;
        imported: number;
        skipped: number;
        autoPublished: number;
        error?: string;
      }>;
    }>('/api/news/sync-all', { method: 'POST' }, token),
  getNewsItems: (token: string, status?: NewsItemStatus) =>
    requestJson<NewsItem[]>(
      status ? `/api/news/items?status=${encodeURIComponent(status)}` : '/api/news/items',
      {},
      token
    ),
  publishNewsItem: (
    id: string,
    payload: { title?: string; summary?: string; category?: PostCategory; host_id?: string | null },
    token: string
  ) =>
    requestJson<{ item: NewsItem; post: StudioPost }>(
      `/api/news/items/${encodeURIComponent(id)}/publish`,
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),
  dismissNewsItem: (id: string, token: string) =>
    requestJson<NewsItem>(
      `/api/news/items/${encodeURIComponent(id)}/dismiss`,
      { method: 'POST' },
      token
    ),
  newsItemToSegment: (
    id: string,
    payload: { show_id?: string; host_id?: string | null },
    token: string
  ) =>
    requestJson<Segment>(
      `/api/news/items/${encodeURIComponent(id)}/to-segment`,
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  // Built-in Workflow Automation Engine (Replaces n8n / Make.com)
  getWorkflowTemplates: (token: string) =>
    requestJson<WorkflowTemplate[]>('/api/workflows/templates', {}, token),
  getWorkflows: (token: string) => requestJson<WorkflowDefinition[]>('/api/workflows', {}, token),
  createWorkflow: (
    payload: {
      name: string;
      description?: string;
      enabled?: boolean;
      trigger_type: WorkflowTriggerType;
      trigger_config?: WorkflowTriggerConfig;
      nodes: WorkflowNode[];
    },
    token: string
  ) =>
    requestJson<{ workflow: WorkflowDefinition; webhook_secret?: string }>(
      '/api/workflows',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),
  updateWorkflow: (
    id: string,
    payload: {
      name?: string;
      description?: string;
      enabled?: boolean;
      trigger_type?: WorkflowTriggerType;
      trigger_config?: WorkflowTriggerConfig;
      nodes?: WorkflowNode[];
    },
    token: string
  ) =>
    requestJson<{ workflow: WorkflowDefinition; webhook_secret?: string }>(
      `/api/workflows/${encodeURIComponent(id)}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),
  deleteWorkflow: (id: string, token: string) =>
    requestJson<{ ok: boolean }>(
      `/api/workflows/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      token
    ),
  toggleWorkflow: (id: string, enabled: boolean, token: string) =>
    requestJson<WorkflowDefinition>(
      `/api/workflows/${encodeURIComponent(id)}/toggle`,
      { method: 'POST', body: JSON.stringify({ enabled }) },
      token
    ),
  rotateWorkflowSecret: (id: string, token: string) =>
    requestJson<{ workflow: WorkflowDefinition; webhook_secret: string }>(
      `/api/workflows/${encodeURIComponent(id)}/rotate-secret`,
      { method: 'POST' },
      token
    ),
  runWorkflow: (id: string, payload: Record<string, unknown>, token: string) =>
    requestJson<{ run: WorkflowRun; workflow: WorkflowDefinition }>(
      `/api/workflows/${encodeURIComponent(id)}/run`,
      { method: 'POST', body: JSON.stringify({ payload }) },
      token
    ),
  getWorkflowRuns: (token: string, options?: { workflowId?: string; limit?: number }) => {
    const qs = new URLSearchParams();
    if (options?.workflowId) qs.set('workflow_id', options.workflowId);
    if (options?.limit) qs.set('limit', String(options.limit));
    const q = qs.toString();
    return requestJson<WorkflowRun[]>(q ? `/api/workflow-runs?${q}` : '/api/workflow-runs', {}, token);
  },

  // Native Marketing Bureau & Direct Social Media / YouTube Hub
  getSocialOverview: (token: string) =>
    requestJson<SocialHubOverview>('/api/social/overview', {}, token),
  getSocialPlatforms: (token: string) =>
    requestJson<SocialPlatformInfo[]>('/api/social/platforms', {}, token),
  getSocialOAuthUrl: (platform: SocialPlatform, token: string) =>
    requestJson<{ url: string }>(`/api/social/oauth/${encodeURIComponent(platform)}/url`, {}, token),
  saveSocialToken: (
    platform: SocialPlatform,
    payload: {
      access_token: string;
      refresh_token?: string;
      external_account_id: string;
      account_name: string;
      account_handle?: string;
    },
    token: string
  ) =>
    requestJson<SocialPlatformInfo>(
      `/api/social/platforms/${encodeURIComponent(platform)}/token`,
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),
  disconnectSocialPlatform: (platform: SocialPlatform, token: string) =>
    requestJson<{ ok: boolean }>(
      `/api/social/platforms/${encodeURIComponent(platform)}`,
      { method: 'DELETE' },
      token
    ),
  getYouTubeChannel: (token: string) =>
    requestJson<YouTubeChannelInfo>('/api/social/youtube/channel', {}, token),
  getUploadedVideos: (token: string) =>
    requestJson<Array<{ filename: string; url: string; size_bytes: number; created_at: string }>>(
      '/api/social/videos',
      {},
      token
    ),
  uploadSocialVideo: async (file: File, token: string) => {
    const form = new FormData();
    form.append('file', file);
    return requestJson<{ url: string; filename: string; size_bytes: number }>(
      '/api/social/upload-video',
      { method: 'POST', body: form },
      token
    );
  },
  getMarketingCampaigns: (token: string) =>
    requestJson<MarketingCampaign[]>('/api/social/campaigns', {}, token),
  createMarketingCampaign: (payload: Partial<MarketingCampaign>, token: string) =>
    requestJson<MarketingCampaign>(
      '/api/social/campaigns',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),
  updateMarketingCampaign: (id: string, payload: Partial<MarketingCampaign>, token: string) =>
    requestJson<MarketingCampaign>(
      `/api/social/campaigns/${encodeURIComponent(id)}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),
  deleteMarketingCampaign: (id: string, token: string) =>
    requestJson<{ ok: boolean }>(
      `/api/social/campaigns/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      token
    ),
  getSocialPosts: (
    token: string,
    filters: { status?: string; campaignId?: string; platform?: string } = {}
  ) => {
    const qs = new URLSearchParams();
    if (filters.status && filters.status !== 'all') qs.set('status', filters.status);
    if (filters.campaignId) qs.set('campaign_id', filters.campaignId);
    if (filters.platform && filters.platform !== 'all') qs.set('platform', filters.platform);
    const q = qs.toString();
    return requestJson<SocialPost[]>(q ? `/api/social/posts?${q}` : '/api/social/posts', {}, token);
  },
  createSocialPost: (
    payload: {
      campaign_id?: string | null;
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
      scheduled_for?: string | null;
      publish_now?: boolean;
    },
    token: string
  ) =>
    requestJson<SocialPost>(
      '/api/social/posts',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),
  publishSocialPost: (id: string, token: string, platforms?: SocialPlatform[]) =>
    requestJson<SocialPost>(
      `/api/social/posts/${encodeURIComponent(id)}/publish`,
      { method: 'POST', body: JSON.stringify(platforms ? { platforms } : {}) },
      token
    ),
  deleteSocialPost: (id: string, token: string) =>
    requestJson<{ ok: boolean }>(
      `/api/social/posts/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      token
    ),
  generateSocialCaptions: (
    payload: { topic: string; link_url?: string; tone?: string },
    token: string
  ) =>
    requestJson<{
      hashtags: string[];
      captions: Partial<Record<SocialPlatform, string>>;
      youtube_title: string;
      youtube_description: string;
    }>(
      '/api/social/generate-captions',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  // 8-Department TV Station Operations
  getDepartmentsSummary: (token: string) =>
    requestJson<import('../types/studio').DepartmentsSummary>('/api/departments/summary', {}, token),

  listCalendarItems: (token: string, department?: string) =>
    requestJson<import('../types/studio').CalendarItem[]>(
      department ? `/api/departments/calendar?department=${encodeURIComponent(department)}` : '/api/departments/calendar',
      {},
      token
    ),
  createCalendarItem: (payload: Partial<import('../types/studio').CalendarItem>, token: string) =>
    requestJson<import('../types/studio').CalendarItem>(
      '/api/departments/calendar',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),
  updateCalendarItem: (id: string, payload: Partial<import('../types/studio').CalendarItem>, token: string) =>
    requestJson<import('../types/studio').CalendarItem>(
      `/api/departments/calendar/${encodeURIComponent(id)}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),
  deleteCalendarItem: (id: string, token: string) =>
    requestJson<{ ok: boolean }>(
      `/api/departments/calendar/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      token
    ),

  listVideoProjects: (token: string) =>
    requestJson<import('../types/studio').VideoProject[]>('/api/departments/videos', {}, token),
  createVideoProject: (payload: Partial<import('../types/studio').VideoProject>, token: string) =>
    requestJson<import('../types/studio').VideoProject>(
      '/api/departments/videos',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),
  updateVideoProject: (id: string, payload: Partial<import('../types/studio').VideoProject>, token: string) =>
    requestJson<import('../types/studio').VideoProject>(
      `/api/departments/videos/${encodeURIComponent(id)}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),
  deleteVideoProject: (id: string, token: string) =>
    requestJson<{ ok: boolean }>(
      `/api/departments/videos/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      token
    ),

  listFinanceEntries: (token: string) =>
    requestJson<import('../types/studio').FinanceEntry[]>('/api/departments/finance', {}, token),
  createFinanceEntry: (payload: Partial<import('../types/studio').FinanceEntry>, token: string) =>
    requestJson<import('../types/studio').FinanceEntry>(
      '/api/departments/finance',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),
  updateFinanceEntry: (id: string, payload: Partial<import('../types/studio').FinanceEntry>, token: string) =>
    requestJson<import('../types/studio').FinanceEntry>(
      `/api/departments/finance/${encodeURIComponent(id)}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),
  deleteFinanceEntry: (id: string, token: string) =>
    requestJson<{ ok: boolean }>(
      `/api/departments/finance/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      token
    ),

  listLegalRecords: (token: string) =>
    requestJson<import('../types/studio').LegalRecord[]>('/api/departments/legal', {}, token),
  createLegalRecord: (payload: Partial<import('../types/studio').LegalRecord>, token: string) =>
    requestJson<import('../types/studio').LegalRecord>(
      '/api/departments/legal',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),
  updateLegalRecord: (id: string, payload: Partial<import('../types/studio').LegalRecord>, token: string) =>
    requestJson<import('../types/studio').LegalRecord>(
      `/api/departments/legal/${encodeURIComponent(id)}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),
  deleteLegalRecord: (id: string, token: string) =>
    requestJson<{ ok: boolean }>(
      `/api/departments/legal/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      token
    ),

  // Artist Profiles
  listArtists: (opts?: { genre?: string; featured?: boolean; q?: string }) => {
    const params = new URLSearchParams();
    if (opts?.genre && opts.genre !== 'All') params.set('genre', opts.genre);
    if (opts?.featured) params.set('featured', '1');
    if (opts?.q) params.set('q', opts.q);
    const qs = params.toString();
    return requestJson<import('../types/studio').ArtistWithStats[]>(
      qs ? `/api/artists?${qs}` : '/api/artists'
    );
  },
  getArtistDetail: (slug: string) =>
    requestJson<import('../types/studio').ArtistDetailResponse>(
      `/api/artists/${encodeURIComponent(slug)}`
    ),
  createArtist: (payload: Partial<import('../types/studio').ArtistProfile>, token: string) =>
    requestJson<import('../types/studio').ArtistProfile>(
      '/api/artists',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),
  updateArtist: (
    id: string,
    payload: Partial<import('../types/studio').ArtistProfile>,
    token: string
  ) =>
    requestJson<import('../types/studio').ArtistProfile>(
      `/api/artists/${encodeURIComponent(id)}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),
  deleteArtist: (id: string, token: string) =>
    requestJson<{ ok: boolean }>(
      `/api/artists/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      token
    ),
};
