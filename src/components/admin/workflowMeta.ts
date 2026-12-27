import type { N8nEventType, WorkflowNodeType, WorkflowTriggerType } from '../../types/studio';

export type NodeCategory = 'marketing' | 'logic' | 'ai' | 'studio' | 'external';

export interface NodeCatalogEntry {
  type: WorkflowNodeType;
  label: string;
  shortDesc: string;
  category: NodeCategory;
  defaultConfig: Record<string, unknown>;
}

export const TRIGGER_EVENTS: { id: N8nEventType | 'news.imported'; label: string; sample: Record<string, unknown> }[] = [
  {
    id: 'post.published',
    label: 'Post published',
    sample: {
      post: {
        id: 'post_demo',
        title: 'Studio A announces Friday night indie showcase',
        excerpt: 'Live sets from three rising Copenhagen artists starting at 20:00.',
        category: 'News',
        slug: 'studio-a-friday-showcase',
      },
    },
  },
  {
    id: 'post.created',
    label: 'Post created (draft)',
    sample: {
      post: { id: 'post_demo', title: 'New backstage recap draft', excerpt: 'Quick notes from soundcheck.', category: 'Studio' },
    },
  },
  {
    id: 'post.scheduled',
    label: 'Post scheduled',
    sample: {
      post: { id: 'post_demo', title: 'Tomorrow morning playlist drop', excerpt: 'Scheduled for 09:00.', category: 'Chart' },
    },
  },
  {
    id: 'news.imported',
    label: 'New RSS news imported',
    sample: {
      source_name: 'Music News Wire',
      imported: 3,
      fetched: 10,
      latest_title: 'New festival lineup announced for summer',
    },
  },
  {
    id: 'track.voted',
    label: 'Track voted on chart',
    sample: {
      action: 'voted',
      track: {
        id: 'track_demo',
        title: 'Midnight Horizon',
        artist: 'Lukas Milo',
        genre: 'Indie Pop',
        votes: 14,
      },
    },
  },
  {
    id: 'show.live',
    label: 'Show goes LIVE',
    sample: {
      show: { id: 'show_demo', title: 'Jacobi Late Night Live', status: 'live' },
    },
  },
  {
    id: 'show.published',
    label: 'Show published',
    sample: {
      show: { id: 'show_demo', title: 'Weekend Chart Countdown', status: 'published' },
    },
  },
  {
    id: 'chat.message',
    label: 'Viewer chat message',
    sample: {
      message: { id: 'chat_demo', author: 'MayaFan', text: 'Love this track!' },
    },
  },
  {
    id: '*',
    label: 'Any studio event (*)',
    sample: { event: 'system.test', message: 'Test event payload' },
  },
];

export const TRIGGER_TYPES: { id: WorkflowTriggerType; label: string; desc: string }[] = [
  { id: 'event', label: 'Studio Event', desc: 'Runs instantly when a post, vote, show, or chat event fires' },
  { id: 'schedule', label: 'Schedule', desc: 'Runs automatically on a built-in repeating timer' },
  { id: 'webhook', label: 'Webhook URL', desc: 'Receives JSON directly from any external app with secret auth' },
  { id: 'manual', label: 'Manual', desc: 'Run anytime with one click from this Control Room' },
];

export const ACTION_NODE_CATALOG: NodeCatalogEntry[] = [
  {
    type: 'action_host_spotlight',
    label: 'Host Profile Spotlight',
    shortDesc: 'Pull or rotate a Studio A host profile & /crew link',
    category: 'marketing',
    defaultConfig: { mode: 'rotate', host_slug: '' },
  },
  {
    type: 'action_create_campaign',
    label: 'Create Agency Campaign',
    shortDesc: 'Create a tracked campaign inside Marketing Agency',
    category: 'marketing',
    defaultConfig: {
      name: 'Campaign: {{post.title}}',
      objective: 'Promote the latest Jacobi Music TV highlight across social channels.',
      status: 'active',
      platforms: ['instagram', 'facebook', 'linkedin', 'x', 'tiktok', 'youtube'],
    },
  },
  {
    type: 'action_ai_agency_pack',
    label: 'AI Social Copy Pack',
    shortDesc: 'Write tailored captions for IG, FB, LI, X, TikTok & YouTube',
    category: 'marketing',
    defaultConfig: {
      topic: '{{post.title}} — {{post.excerpt}}',
      tone: 'Energetic, modern music television editorial',
      link_url: '/news',
    },
  },
  {
    type: 'action_social_publish',
    label: 'Social & YouTube Publish',
    shortDesc: 'Draft, schedule, or publish directly to connected channels',
    category: 'marketing',
    defaultConfig: {
      mode: 'draft',
      schedule_delay_minutes: 30,
      title: '{{post.title}}',
      caption: '{{last.caption}}',
      link_url: '',
      media_url: '',
      platforms: ['instagram', 'facebook', 'linkedin', 'x', 'tiktok'],
      hashtags: 'JacobiMusicTV, StudioA, NewMusic',
    },
  },
  {
    type: 'condition',
    label: 'Condition (If)',
    shortDesc: 'Stop flow unless a field matches your rule',
    category: 'logic',
    defaultConfig: { field: 'post.category', operator: 'equals', value: 'News' },
  },
  {
    type: 'template',
    label: 'Format Text',
    shortDesc: 'Build reusable text using {{variables}}',
    category: 'logic',
    defaultConfig: { output_template: 'Update: {{post.title}} — {{post.excerpt}}' },
  },
  {
    type: 'delay',
    label: 'Wait (Delay)',
    shortDesc: 'Pause 1–10 seconds before the next step',
    category: 'logic',
    defaultConfig: { seconds: 2 },
  },
  {
    type: 'ai_transform',
    label: 'Gemini AI Step',
    shortDesc: 'Summarize, rewrite, or generate copy with built-in AI',
    category: 'ai',
    defaultConfig: {
      system_instruction: 'You are the music editor for Jacobi Music TV. Keep answers concise and punchy in English.',
      prompt: 'Write a 2-sentence social caption for: {{post.title}}\n{{post.excerpt}}',
    },
  },
  {
    type: 'action_fetch_news',
    label: 'Fetch RSS News',
    shortDesc: 'Sync enabled RSS/Atom feeds into the Newsroom',
    category: 'studio',
    defaultConfig: { source_id: '' },
  },
  {
    type: 'action_create_post',
    label: 'Create Studio Post',
    shortDesc: 'Save a draft or published post in the CMS',
    category: 'studio',
    defaultConfig: {
      title: '{{last.text}}',
      excerpt: '{{last.text}}',
      body: '{{last.text}}',
      category: 'News',
      channels: ['web'],
      status: 'draft',
    },
  },
  {
    type: 'action_live_banner',
    label: 'Set Live Banner',
    shortDesc: 'Push text to the on-air studio ticker immediately',
    category: 'studio',
    defaultConfig: { message: '🔥 {{track.artist}} — {{track.title}} ({{track.votes}} votes)' },
  },
  {
    type: 'action_live_control',
    label: 'Live Studio Control',
    shortDesc: 'Switch camera angle, LED wall screen, or playback',
    category: 'studio',
    defaultConfig: { action: 'screen', screen_mode: 'visualizer' },
  },
  {
    type: 'action_add_segment',
    label: 'Add Show Segment',
    shortDesc: 'Queue a news/outro script in the active show rundown',
    category: 'studio',
    defaultConfig: {
      segment_type: 'news',
      script: 'Studio update: {{post.title}}. {{post.excerpt}}',
      duration: 26,
    },
  },
  {
    type: 'action_send_chat',
    label: 'Post to Live Chat',
    shortDesc: 'Send an automated studio announcement to viewers',
    category: 'studio',
    defaultConfig: { author: 'Jacobi Studio', text: '🎵 {{post.title}}' },
  },
  {
    type: 'action_chart_rollover',
    label: 'Run Chart Rollover',
    shortDesc: 'Recalculate Top 100 rankings & peak positions',
    category: 'studio',
    defaultConfig: {},
  },
  {
    type: 'action_http_request',
    label: 'HTTP Request',
    shortDesc: 'Call Discord, Slack, Telegram, or any external HTTPS API',
    category: 'external',
    defaultConfig: {
      method: 'POST',
      url: '',
      body_template: '{"content":"{{post.title}}"}',
      custom_header_name: '',
      custom_header_value: '',
    },
  },
];

export function getNodeMeta(type: WorkflowNodeType): NodeCatalogEntry {
  return (
    ACTION_NODE_CATALOG.find((item) => item.type === type) ?? {
      type,
      label: type,
      shortDesc: 'Workflow step',
      category: 'logic',
      defaultConfig: {},
    }
  );
}

export function getCategoryStyles(category: NodeCategory): {
  bg: string;
  border: string;
  badge: string;
  iconText: string;
} {
  switch (category) {
    case 'marketing':
      return {
        bg: 'bg-[#FEF6E7]',
        border: 'border-[#F0CF95]',
        badge: 'bg-[#C84B31] text-white',
        iconText: 'text-[#B33922]',
      };
    case 'ai':
      return {
        bg: 'bg-[#FFF5F6]',
        border: 'border-[#F2C2CA]',
        badge: 'bg-[#0EA5E9] text-[#03131F]',
        iconText: 'text-[#C81E32]',
      };
    case 'studio':
      return {
        bg: 'bg-[#F0FAF4]',
        border: 'border-[#B9E2CC]',
        badge: 'bg-[#1E6B45] text-white',
        iconText: 'text-[#1E6B45]',
      };
    case 'logic':
      return {
        bg: 'bg-[#F2F4FF]',
        border: 'border-[#C7CFF2]',
        badge: 'bg-[#364FC7] text-white',
        iconText: 'text-[#364FC7]',
      };
    case 'external':
      return {
        bg: 'bg-[#F2F5FA]',
        border: 'border-[#C2CDE0]',
        badge: 'bg-[#1D2C47] text-white',
        iconText: 'text-[#1D2C47]',
      };
  }
}

export const VARIABLE_CHIPS = [
  '{{last.text}}',
  '{{post.title}}',
  '{{post.excerpt}}',
  '{{post.category}}',
  '{{track.title}}',
  '{{track.artist}}',
  '{{track.votes}}',
  '{{show.title}}',
  '{{payload.title}}',
  '{{payload.body}}',
  '{{last.total_imported}}',
  '{{last.latest_title}}',
  '{{last.caption}}',
  '{{host.name}}',
  '{{host.role}}',
  '{{host.profile_url}}',
  '{{host.avatar_url}}',
  '{{campaign_id}}',
];
