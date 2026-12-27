import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertCircle,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  FolderKanban,
  KeyRound,
  Link2,
  Megaphone,
  Play,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  Unlink,
  Upload,
  Video,
  Workflow,
  Youtube,
} from 'lucide-react';
import type {
  CampaignStatus,
  MarketingCampaign,
  SocialHubOverview,
  SocialPlatform,
  SocialPlatformInfo,
  SocialPost,
  YouTubeChannelInfo,
} from '../../types/studio';
import { studioApi } from '../../lib/studioApi';
import { AutomationHub } from './AutomationHub';

interface MarketingHubProps {
  token: string;
}

type SubTab = 'flows' | 'composer' | 'queue' | 'youtube' | 'campaigns' | 'channels';

const PLATFORM_OPTIONS: Array<{ id: SocialPlatform; label: string; short: string; color: string }> = [
  { id: 'instagram', label: 'Instagram', short: 'IG', color: 'bg-[#E1306C]/15 text-[#B81D53]' },
  { id: 'facebook', label: 'Facebook', short: 'FB', color: 'bg-[#1877F2]/15 text-[#0F52B3]' },
  { id: 'linkedin', label: 'LinkedIn', short: 'IN', color: 'bg-[#0A66C2]/15 text-[#084C8F]' },
  { id: 'x', label: 'X (Twitter)', short: 'X', color: 'bg-[#1D2C47]/15 text-[#1D2C47]' },
  { id: 'tiktok', label: 'TikTok', short: 'TT', color: 'bg-[#05070C]/10 text-[#111111]' },
  { id: 'youtube', label: 'YouTube', short: 'YT', color: 'bg-[#0EA5E9]/15 text-[#0284C7]' },
];

function getPlatformBadge(id: SocialPlatform) {
  return PLATFORM_OPTIONS.find((p) => p.id === id) || { id, label: id, short: id.slice(0, 2).toUpperCase(), color: 'bg-[#ECE5D8] text-[#1D2C47]' };
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function MarketingHub({ token }: MarketingHubProps) {
  const [subTab, setSubTab] = useState<SubTab>('composer');
  const [overview, setOverview] = useState<SocialHubOverview | null>(null);
  const [posts, setPosts] = useState<SocialPost[]>([]);
  const [campaigns, setCampaigns] = useState<MarketingCampaign[]>([]);
  const [ytChannel, setYtChannel] = useState<YouTubeChannelInfo | null>(null);
  const [videos, setVideos] = useState<
    Array<{ filename: string; url: string; size_bytes: number; created_at: string }>
  >([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [copiedCallback, setCopiedCallback] = useState(false);

  // Composer state
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [platformCaptions, setPlatformCaptions] = useState<Partial<Record<SocialPlatform, string>>>({});
  const [hashtagsInput, setHashtagsInput] = useState('JacobiMusicTV, NewMusic, LiveStudio');
  const [linkUrl, setLinkUrl] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');
  const [mediaType, setMediaType] = useState<'none' | 'image' | 'video'>('none');
  const [selectedPlatforms, setSelectedPlatforms] = useState<SocialPlatform[]>([
    'instagram',
    'facebook',
    'linkedin',
    'x',
  ]);
  const [selectedCampaignId, setSelectedCampaignId] = useState<string>('');
  const [scheduledFor, setScheduledFor] = useState('');
  const [publishing, setPublishing] = useState(false);
  const [adaptingAi, setAdaptingAi] = useState(false);
  const [showPerPlatform, setShowPerPlatform] = useState(false);

  // Queue filter
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [busyPostId, setBusyPostId] = useState<string | null>(null);

  // YouTube Studio state
  const [ytVideoUrl, setYtVideoUrl] = useState('');
  const [ytTitle, setYtTitle] = useState('');
  const [ytDescription, setYtDescription] = useState('');
  const [ytTagsInput, setYtTagsInput] = useState('JacobiMusicTV, Music, Live');
  const [ytPrivacy, setYtPrivacy] = useState<'private' | 'unlisted' | 'public'>('private');
  const [ytCategoryId, setYtCategoryId] = useState('10');
  const [ytUploading, setYtUploading] = useState(false);
  const [ytPublishing, setYtPublishing] = useState(false);

  // Campaign form state
  const [cmpName, setCmpName] = useState('');
  const [cmpObjective, setCmpObjective] = useState('');
  const [cmpStatus, setCmpStatus] = useState<CampaignStatus>('active');
  const [cmpPlatforms, setCmpPlatforms] = useState<SocialPlatform[]>(['instagram', 'facebook', 'youtube']);
  const [cmpNotes, setCmpNotes] = useState('');
  const [cmpSaving, setCmpSaving] = useState(false);

  // OAuth popup & manual token drawer
  const [connectingPlatform, setConnectingPlatform] = useState<SocialPlatform | null>(null);
  const [manualOpenPlatform, setManualOpenPlatform] = useState<SocialPlatform | null>(null);
  const [manualAccountId, setManualAccountId] = useState('');
  const [manualAccountName, setManualAccountName] = useState('');
  const [manualAccountHandle, setManualAccountHandle] = useState('');
  const [manualAccessToken, setManualAccessToken] = useState('');
  const [manualRefreshToken, setManualRefreshToken] = useState('');
  const [manualSaving, setManualSaving] = useState(false);
  const popupRef = useRef<Window | null>(null);
  const popupPollRef = useRef<number | null>(null);

  const callbackUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/auth/social/callback`
      : overview?.callback_url || '';

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ov, postList, cmpList, vidList, yt] = await Promise.all([
        studioApi.getSocialOverview(token),
        studioApi.getSocialPosts(token),
        studioApi.getMarketingCampaigns(token),
        studioApi.getUploadedVideos(token),
        studioApi.getYouTubeChannel(token),
      ]);
      setOverview(ov);
      setPosts(postList);
      setCampaigns(cmpList);
      setVideos(vidList);
      setYtChannel(yt);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load Marketing Hub.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  // Listen for OAuth popup completion messages (strict exact-origin check!)
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (popupRef.current && event.source !== popupRef.current) return;
      const data = event.data as { type?: string; platform?: SocialPlatform; error?: string } | null;
      if (!data || !data.type) return;
      if (data.type === 'SOCIAL_OAUTH_SUCCESS') {
        setConnectingPlatform(null);
        setNotice(`${data.platform ? getPlatformBadge(data.platform).label : 'Account'} connected directly via OAuth.`);
        void loadAll();
      } else if (data.type === 'SOCIAL_OAUTH_ERROR') {
        setConnectingPlatform(null);
        setError(data.error || 'OAuth connection failed.');
      }
    };
    window.addEventListener('message', onMessage);
    return () => {
      window.removeEventListener('message', onMessage);
      if (popupPollRef.current) window.clearInterval(popupPollRef.current);
    };
  }, [loadAll]);

  const togglePlatform = (p: SocialPlatform) => {
    setSelectedPlatforms((prev) =>
      prev.includes(p) ? prev.filter((item) => item !== p) : [...prev, p]
    );
  };

  const handleCopyCallback = async () => {
    try {
      await navigator.clipboard.writeText(callbackUrl);
      setCopiedCallback(true);
      window.setTimeout(() => setCopiedCallback(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleConnectOAuth = async (platform: SocialPlatform) => {
    setError(null);
    setNotice(null);
    setConnectingPlatform(platform);
    try {
      const { url } = await studioApi.getSocialOAuthUrl(platform, token);
      const popup = window.open(url, 'social_oauth_popup', 'width=620,height=720');
      if (!popup) {
        setConnectingPlatform(null);
        setError('Your browser blocked the OAuth popup. Allow popups for this site and try again.');
        return;
      }
      popupRef.current = popup;
      if (popupPollRef.current) window.clearInterval(popupPollRef.current);
      popupPollRef.current = window.setInterval(() => {
        if (popup.closed) {
          if (popupPollRef.current) window.clearInterval(popupPollRef.current);
          popupPollRef.current = null;
          setConnectingPlatform(null);
          void loadAll();
        }
      }, 600);
    } catch (err) {
      setConnectingPlatform(null);
      setError(err instanceof Error ? err.message : 'Could not open OAuth connection.');
    }
  };

  const handleSaveManualToken = async (e: FormEvent) => {
    e.preventDefault();
    if (!manualOpenPlatform) return;
    setError(null);
    setNotice(null);
    setManualSaving(true);
    try {
      const info = await studioApi.saveSocialToken(
        manualOpenPlatform,
        {
          external_account_id: manualAccountId.trim(),
          account_name: manualAccountName.trim(),
          account_handle: manualAccountHandle.trim() || undefined,
          access_token: manualAccessToken.trim(),
          refresh_token: manualRefreshToken.trim() || undefined,
        },
        token
      );
      setNotice(`${info.label} connected directly (token encrypted server-side).`);
      setManualOpenPlatform(null);
      setManualAccountId('');
      setManualAccountName('');
      setManualAccountHandle('');
      setManualAccessToken('');
      setManualRefreshToken('');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save direct token.');
    } finally {
      setManualSaving(false);
    }
  };

  const handleDisconnect = async (platform: SocialPlatform) => {
    setError(null);
    setNotice(null);
    try {
      await studioApi.disconnectSocialPlatform(platform, token);
      setNotice(`Disconnected ${getPlatformBadge(platform).label}.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not disconnect platform.');
    }
  };

  const handleAdaptWithAi = async () => {
    if (!title.trim() && !caption.trim()) {
      setError('Enter a headline or draft caption first.');
      return;
    }
    setError(null);
    setAdaptingAi(true);
    try {
      const res = await studioApi.generateSocialCaptions(
        { topic: `${title.trim()} ${caption.trim()}`.trim(), link_url: linkUrl.trim() || undefined },
        token
      );
      setPlatformCaptions(res.captions);
      if (res.hashtags.length > 0) setHashtagsInput(res.hashtags.join(', '));
      setShowPerPlatform(true);
      setNotice('Generated tailored captions for all 6 platforms.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not generate captions.');
    } finally {
      setAdaptingAi(false);
    }
  };

  const handleUploadComposerMedia = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setNotice(null);
    try {
      if (file.type.startsWith('video/')) {
        const res = await studioApi.uploadSocialVideo(file, token);
        setMediaUrl(res.url);
        setMediaType('video');
        setNotice(`Uploaded video (${formatBytes(res.size_bytes)}).`);
        await loadAll();
      } else {
        const res = await studioApi.uploadFile(file, token);
        setMediaUrl(res.url);
        setMediaType('image');
        setNotice('Uploaded image asset.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    }
  };

  const handleCreatePost = async (publishNow: boolean, asDraft = false) => {
    setError(null);
    setNotice(null);
    if (!title.trim()) {
      setError('Please enter a post title.');
      return;
    }
    if (selectedPlatforms.length === 0) {
      setError('Select at least one social platform.');
      return;
    }
    if (!publishNow && !asDraft && !scheduledFor) {
      setError('Pick a date & time to schedule Autopost, or click Publish Now.');
      return;
    }

    setPublishing(true);
    try {
      const hashtags = hashtagsInput
        .split(',')
        .map((t) => t.replace(/^#/, '').trim())
        .filter(Boolean);

      const created = await studioApi.createSocialPost(
        {
          campaign_id: selectedCampaignId || null,
          title: title.trim(),
          caption: caption.trim(),
          platform_captions: platformCaptions,
          hashtags,
          media_url: mediaUrl.trim(),
          media_type: mediaUrl.trim() ? mediaType : 'none',
          link_url: linkUrl.trim(),
          platforms: selectedPlatforms,
          scheduled_for: !publishNow && !asDraft && scheduledFor ? new Date(scheduledFor).toISOString() : null,
          publish_now: publishNow,
        },
        token
      );

      setTitle('');
      setCaption('');
      setPlatformCaptions({});
      setScheduledFor('');
      setMediaUrl('');
      setMediaType('none');
      setShowPerPlatform(false);
      await loadAll();

      if (publishNow) {
        const pubOk = created.deliveries.filter((d) => d.status === 'published').length;
        const needsConn = created.deliveries.filter((d) => d.status === 'needs_connection').length;
        if (pubOk > 0 && needsConn === 0) {
          setNotice(`Published directly to ${pubOk} platform(s)!`);
        } else {
          setNotice(
            `Dispatched "${created.title}" — ${pubOk} published, ${needsConn} need direct channel connection. Check Queue & History.`
          );
        }
        setSubTab('queue');
      } else if (asDraft) {
        setNotice('Saved draft in Queue & History.');
      } else {
        setNotice('Scheduled in built-in Autopost queue.');
        setSubTab('queue');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save social post.');
    } finally {
      setPublishing(false);
    }
  };

  const handlePublishExisting = async (post: SocialPost, retryPlatforms?: SocialPlatform[]) => {
    setError(null);
    setNotice(null);
    setBusyPostId(post.id);
    try {
      const updated = await studioApi.publishSocialPost(post.id, token, retryPlatforms);
      setPosts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      setNotice(`Dispatched "${updated.title}" (${updated.status}).`);
      void loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Publish failed.');
    } finally {
      setBusyPostId(null);
    }
  };

  const handleDeletePost = async (id: string) => {
    setError(null);
    try {
      await studioApi.deleteSocialPost(id, token);
      setPosts((prev) => prev.filter((p) => p.id !== id));
      void loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete post.');
    }
  };

  const handleYouTubeUploadFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setNotice(null);
    setYtUploading(true);
    try {
      const res = await studioApi.uploadSocialVideo(file, token);
      setYtVideoUrl(res.url);
      if (!ytTitle) {
        setYtTitle(file.name.replace(/\.(mp4|mov|webm)$/i, '').replace(/[_-]+/g, ' '));
      }
      setNotice(`Video ready on server (${formatBytes(res.size_bytes)}).`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Video upload failed.');
    } finally {
      setYtUploading(false);
    }
  };

  const handlePublishYouTube = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (!ytVideoUrl) {
      setError('Upload or select a video file first.');
      return;
    }
    if (!ytTitle.trim()) {
      setError('Enter a YouTube video title.');
      return;
    }
    setYtPublishing(true);
    try {
      const tags = ytTagsInput
        .split(',')
        .map((t) => t.replace(/^#/, '').trim())
        .filter(Boolean);
      const created = await studioApi.createSocialPost(
        {
          title: ytTitle.trim(),
          caption: ytDescription.trim(),
          media_url: ytVideoUrl,
          media_type: 'video',
          platforms: ['youtube'],
          youtube_title: ytTitle.trim(),
          youtube_description: ytDescription.trim(),
          youtube_tags: tags,
          youtube_privacy: ytPrivacy,
          youtube_category_id: ytCategoryId,
          publish_now: true,
        },
        token
      );
      const ytDelivery = created.deliveries.find((d) => d.platform === 'youtube');
      if (ytDelivery?.status === 'published') {
        setNotice(`Uploaded directly to YouTube! ${ytDelivery.remote_url}`);
      } else {
        setNotice(
          ytDelivery?.error_message ||
            'Queued in YouTube upload log. Connect YouTube in Channels to upload directly.'
        );
      }
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'YouTube upload failed.');
    } finally {
      setYtPublishing(false);
    }
  };

  const handleCreateCampaign = async (e: FormEvent) => {
    e.preventDefault();
    if (!cmpName.trim()) return;
    setError(null);
    setCmpSaving(true);
    try {
      await studioApi.createMarketingCampaign(
        {
          name: cmpName.trim(),
          objective: cmpObjective.trim(),
          status: cmpStatus,
          platforms: cmpPlatforms,
          notes: cmpNotes.trim(),
        },
        token
      );
      setCmpName('');
      setCmpObjective('');
      setCmpNotes('');
      setNotice('Campaign created.');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create campaign.');
    } finally {
      setCmpSaving(false);
    }
  };

  const filteredPosts = posts.filter((p) => statusFilter === 'all' || p.status === statusFilter);
  const ytPlatformInfo = overview?.platforms.find((p) => p.platform === 'youtube');

  return (
    <div className="space-y-6">
      {/* Header & Metrics */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#1D2C47]">
            Jacobi Marketing Agency · Built-in 8n8 &amp; Direct Autopost
          </h2>
          <p className="text-xs text-[#697586] mt-0.5">
            Complete in-house marketing agency: visual 8n8 workflows, AI copy packs, campaigns, YouTube Studio, and direct publishing to Instagram, Facebook, LinkedIn, X, TikTok &amp; YouTube.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadAll()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#ECE5D8] hover:bg-[#E2D8C7] text-[#1D2C47] cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {overview && (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="studio-card rounded-2xl p-4">
            <span className="text-[11px] font-semibold text-[#697586]">Connected Channels</span>
            <div className="font-display text-2xl font-bold text-[#1D2C47] mt-1">
              {overview.connected_count} / {overview.total_platforms}
            </div>
          </div>
          <div className="studio-card rounded-2xl p-4">
            <span className="text-[11px] font-semibold text-[#697586]">Autopost Queue</span>
            <div className="font-display text-2xl font-bold text-[#1D2C47] mt-1">
              {overview.queued_posts}
            </div>
          </div>
          <div className="studio-card rounded-2xl p-4">
            <span className="text-[11px] font-semibold text-[#697586]">Published Direct</span>
            <div className="font-display text-2xl font-bold text-[#1E6B43] mt-1">
              {overview.published_deliveries}
            </div>
          </div>
          <div className="studio-card rounded-2xl p-4">
            <span className="text-[11px] font-semibold text-[#697586]">Active Campaigns</span>
            <div className="font-display text-2xl font-bold text-[#C84B31] mt-1">
              {overview.active_campaigns}
            </div>
          </div>
          <div className="studio-card rounded-2xl p-4">
            <span className="text-[11px] font-semibold text-[#697586]">YouTube Uploads</span>
            <div className="font-display text-2xl font-bold text-[#B30000] mt-1">
              {overview.youtube_uploads}
            </div>
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-xl bg-[#FCECE8] border border-[#F2C6BA] px-4 py-2.5 text-xs font-medium text-[#B33922] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="rounded-xl bg-[#E8F5EE] border border-[#B8DEC9] px-4 py-2.5 text-xs font-medium text-[#1E6B43] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-1.5 border-b border-[#E4DAC9] pb-3">
        {(
          [
            { id: 'flows', label: '8n8 Agency Flows', icon: Workflow },
            { id: 'composer', label: 'Autopost Composer', icon: Megaphone },
            { id: 'queue', label: `Queue & History (${posts.length})`, icon: Calendar },
            { id: 'youtube', label: 'YouTube Studio', icon: Youtube },
            { id: 'campaigns', label: `Campaigns (${campaigns.length})`, icon: FolderKanban },
            { id: 'channels', label: 'Channels & OAuth', icon: Link2 },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSubTab(item.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                subTab === item.id
                  ? 'bg-[#1D2C47] text-white'
                  : 'bg-[#ECE5D8] text-[#4A586E] hover:text-[#1D2C47]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* 1. AUTOPOST COMPOSER */}
      {subTab === 'composer' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 studio-card rounded-2xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-base font-bold text-[#1D2C47]">
                Publish or Schedule Directly
              </h3>
              <button
                type="button"
                disabled={adaptingAi}
                onClick={() => void handleAdaptWithAi()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#1D2C47] hover:bg-[#2A3D61] text-[#F2A634] cursor-pointer disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{adaptingAi ? 'Adapting...' : 'Adapt copy per platform'}</span>
              </button>
            </div>

            <div className="space-y-2">
              <span className="text-xs font-semibold text-[#4A586E]">Target Channels</span>
              <div className="flex flex-wrap gap-2">
                {PLATFORM_OPTIONS.map((p) => {
                  const selected = selectedPlatforms.includes(p.id);
                  const info = overview?.platforms.find((x) => x.platform === p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => togglePlatform(p.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                        selected
                          ? 'bg-[#1D2C47] text-white border-[#1D2C47]'
                          : 'bg-white text-[#4A586E] border-[#D8CEBC] hover:border-[#1D2C47]'
                      }`}
                    >
                      <span>{p.label}</span>
                      <span
                        className={`w-2 h-2 rounded-full ${
                          info?.connected ? 'bg-emerald-400' : 'bg-[#D8CEBC]'
                        }`}
                        title={info?.connected ? 'Connected' : 'Not connected yet'}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#4A586E]">Post Title</span>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Friday Night Studio A Live!"
                  className="w-full rounded-xl bg-white border border-[#D8CEBC] px-3.5 py-2 text-sm text-[#1D2C47]"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#4A586E]">Campaign (optional)</span>
                <select
                  value={selectedCampaignId}
                  onChange={(e) => setSelectedCampaignId(e.target.value)}
                  className="w-full rounded-xl bg-white border border-[#D8CEBC] px-3.5 py-2 text-sm text-[#1D2C47]"
                >
                  <option value="">No campaign</option>
                  {campaigns.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#4A586E]">Master Caption</span>
              <textarea
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                rows={4}
                placeholder="Write your announcement once — customize per channel below if needed."
                className="w-full rounded-xl bg-white border border-[#D8CEBC] px-3.5 py-2.5 text-sm text-[#1D2C47] resize-y"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#4A586E]">Hashtags (comma-separated)</span>
                <input
                  type="text"
                  value={hashtagsInput}
                  onChange={(e) => setHashtagsInput(e.target.value)}
                  placeholder="JacobiMusicTV, Top100, Live"
                  className="w-full rounded-xl bg-white border border-[#D8CEBC] px-3.5 py-2 text-xs text-[#1D2C47]"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#4A586E]">Link URL (optional)</span>
                <input
                  type="url"
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full rounded-xl bg-white border border-[#D8CEBC] px-3.5 py-2 text-xs text-[#1D2C47]"
                />
              </label>
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#4A586E]">Media Asset (Image or Video)</span>
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#ECE5D8] hover:bg-[#E2D8C7] text-[#1D2C47] cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload image / video</span>
                  <input
                    type="file"
                    accept="image/*,video/mp4,video/quicktime,video/webm"
                    onChange={(e) => void handleUploadComposerMedia(e)}
                    className="sr-only"
                  />
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  value={mediaUrl}
                  onChange={(e) => setMediaUrl(e.target.value)}
                  placeholder="/uploads/videos/... or https://..."
                  className="sm:col-span-2 rounded-xl bg-white border border-[#D8CEBC] px-3.5 py-2 text-xs text-[#1D2C47]"
                />
                <select
                  value={mediaType}
                  onChange={(e) => setMediaType(e.target.value as 'none' | 'image' | 'video')}
                  className="rounded-xl bg-white border border-[#D8CEBC] px-3 py-2 text-xs font-semibold text-[#1D2C47]"
                >
                  <option value="none">No media</option>
                  <option value="image">Image</option>
                  <option value="video">Video</option>
                </select>
              </div>
            </div>

            <div className="border-t border-[#E4DAC9] pt-4 space-y-3">
              <button
                type="button"
                onClick={() => setShowPerPlatform((v) => !v)}
                className="text-xs font-semibold text-[#C84B31] hover:underline cursor-pointer"
              >
                {showPerPlatform ? 'Hide per-platform captions' : 'Customize captions per platform'}
              </button>
              {showPerPlatform && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {selectedPlatforms.map((p) => (
                    <label key={p} className="block space-y-1">
                      <span className="text-[11px] font-bold text-[#1D2C47]">
                        {getPlatformBadge(p).label} override
                      </span>
                      <textarea
                        rows={2}
                        value={platformCaptions[p] || ''}
                        onChange={(e) =>
                          setPlatformCaptions((prev) => ({ ...prev, [p]: e.target.value }))
                        }
                        placeholder={`Custom text for ${getPlatformBadge(p).label}...`}
                        className="w-full rounded-xl bg-white border border-[#D8CEBC] px-3 py-2 text-xs text-[#1D2C47]"
                      />
                    </label>
                  ))}
                </div>
              )}
            </div>
          </div>

          <aside className="lg:col-span-4 space-y-4">
            <div className="studio-card rounded-2xl p-5 space-y-4">
              <h3 className="font-display text-sm font-bold text-[#1D2C47]">Autopost Dispatch</h3>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#4A586E]">Schedule Time (built-in engine)</span>
                <input
                  type="datetime-local"
                  value={scheduledFor}
                  onChange={(e) => setScheduledFor(e.target.value)}
                  className="w-full rounded-xl bg-white border border-[#D8CEBC] px-3 py-2 text-xs text-[#1D2C47]"
                />
              </label>

              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  disabled={publishing}
                  onClick={() => void handleCreatePost(true)}
                  className="w-full py-2.5 px-4 rounded-xl text-xs font-bold bg-[#C84B31] hover:bg-[#AE3F28] text-white inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{publishing ? 'Publishing...' : 'Publish Now (Direct API)'}</span>
                </button>
                <button
                  type="button"
                  disabled={publishing}
                  onClick={() => void handleCreatePost(false, false)}
                  className="w-full py-2.5 px-4 rounded-xl text-xs font-bold bg-[#1D2C47] hover:bg-[#2A3D61] text-white inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Calendar className="w-3.5 h-3.5" />
                  <span>Schedule Autopost</span>
                </button>
                <button
                  type="button"
                  disabled={publishing}
                  onClick={() => void handleCreatePost(false, true)}
                  className="w-full py-2 px-4 rounded-xl text-xs font-semibold bg-[#ECE5D8] hover:bg-[#E2D8C7] text-[#1D2C47] cursor-pointer disabled:opacity-50"
                >
                  Save as draft
                </button>
              </div>
            </div>

            <div className="studio-card rounded-2xl p-5 space-y-2 text-xs text-[#4A586E]">
              <p className="font-bold text-[#1D2C47]">Direct Engine Status</p>
              <p>
                Built-in scheduler checks every 30 seconds and publishes directly to each platform&apos;s official API with automatic token refresh.
              </p>
              <button
                type="button"
                onClick={() => setSubTab('channels')}
                className="text-xs font-bold text-[#C84B31] hover:underline cursor-pointer"
              >
                Manage connected channels →
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* 2. QUEUE & DELIVERY HISTORY */}
      {subTab === 'queue' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {['all', 'scheduled', 'published', 'partial', 'failed', 'draft'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-bold uppercase cursor-pointer ${
                    statusFilter === st
                      ? 'bg-[#1D2C47] text-white'
                      : 'bg-[#ECE5D8] text-[#4A586E] hover:text-[#1D2C47]'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          {filteredPosts.length === 0 ? (
            <div className="studio-card rounded-2xl p-10 text-center text-xs text-[#697586]">
              No posts in this view yet. Create one in the Autopost Composer or YouTube Studio.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredPosts.map((post) => {
                const failedPlatforms = post.deliveries
                  .filter((d) => d.status === 'failed' || d.status === 'needs_connection')
                  .map((d) => d.platform);
                return (
                  <article key={post.id} className="studio-card rounded-2xl p-5 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-display text-sm font-bold text-[#1D2C47]">
                            {post.title}
                          </h3>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-[#ECE5D8] text-[#1D2C47]">
                            {post.status}
                          </span>
                          {post.scheduled_for && post.status === 'scheduled' && (
                            <span className="text-[11px] text-[#C84B31] font-semibold">
                              Scheduled: {new Date(post.scheduled_for).toLocaleString()}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#4A586E] line-clamp-2">{post.caption}</p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {(post.status === 'draft' || post.status === 'scheduled') && (
                          <button
                            type="button"
                            disabled={busyPostId === post.id}
                            onClick={() => void handlePublishExisting(post)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-[11px] font-bold bg-[#C84B31] text-white cursor-pointer disabled:opacity-50"
                          >
                            <Play className="w-3 h-3" />
                            <span>Publish now</span>
                          </button>
                        )}
                        {failedPlatforms.length > 0 && (
                          <button
                            type="button"
                            disabled={busyPostId === post.id}
                            onClick={() => void handlePublishExisting(post, failedPlatforms)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-[11px] font-bold bg-[#1D2C47] text-white cursor-pointer disabled:opacity-50"
                          >
                            <RefreshCw className="w-3 h-3" />
                            <span>Retry failed</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleDeletePost(post.id)}
                          aria-label={`Delete ${post.title}`}
                          className="p-1.5 rounded-lg bg-[#FCECE8] text-[#B33922] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 pt-2 border-t border-[#E4DAC9]">
                      {post.deliveries.map((d) => {
                        const badge = getPlatformBadge(d.platform);
                        return (
                          <div
                            key={d.id}
                            className="rounded-xl bg-white border border-[#E4DAC9] px-3 py-2 text-[11px] space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className={`px-2 py-0.5 rounded-md font-bold ${badge.color}`}>
                                {badge.label}
                              </span>
                              <span
                                className={`font-bold uppercase text-[10px] ${
                                  d.status === 'published'
                                    ? 'text-[#1E6B43]'
                                    : d.status === 'failed' || d.status === 'needs_connection'
                                      ? 'text-[#B33922]'
                                      : 'text-[#697586]'
                                }`}
                              >
                                {d.status.replace('_', ' ')}
                              </span>
                            </div>
                            {d.error_message && (
                              <p className="text-[10px] text-[#B33922] leading-snug">
                                {d.error_message}
                              </p>
                            )}
                            {d.remote_url && (
                              <a
                                href={d.remote_url}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#0F52B3] hover:underline"
                              >
                                <span>Open live post</span>
                                <ExternalLink className="w-2.5 h-2.5" />
                              </a>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 3. DEDICATED YOUTUBE UPLOAD STUDIO */}
      {subTab === 'youtube' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={(e) => void handlePublishYouTube(e)}
            className="lg:col-span-7 studio-card rounded-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Youtube className="w-5 h-5 text-[#0EA5E9]" />
                <h3 className="font-display text-base font-bold text-[#1D2C47]">
                  Direct YouTube Video &amp; Shorts Uploader
                </h3>
              </div>
              <span
                className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase ${
                  ytPlatformInfo?.connected
                    ? 'bg-[#E8F5EE] text-[#1E6B43]'
                    : 'bg-[#FCECE8] text-[#B33922]'
                }`}
              >
                {ytPlatformInfo?.connected ? 'Channel Connected' : 'Not Connected'}
              </span>
            </div>

            <div className="rounded-xl border border-dashed border-[#C7BCA8] bg-[#FAF7F0] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-[#4A586E]">
                  <p className="font-bold text-[#1D2C47]">1. Upload video file (.mp4, .mov, .webm)</p>
                  <p className="text-[11px]">Max 150 MB. Stored locally before resumable upload to YouTube.</p>
                </div>
                <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[#1D2C47] text-white cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{ytUploading ? 'Uploading...' : 'Select video file'}</span>
                  <input
                    type="file"
                    accept="video/mp4,video/quicktime,video/webm"
                    onChange={(e) => void handleYouTubeUploadFile(e)}
                    disabled={ytUploading}
                    className="sr-only"
                  />
                </label>
              </div>
              {videos.length > 0 && (
                <select
                  value={ytVideoUrl}
                  onChange={(e) => setYtVideoUrl(e.target.value)}
                  className="w-full rounded-xl bg-white border border-[#D8CEBC] px-3 py-2 text-xs text-[#1D2C47]"
                >
                  <option value="">Choose an uploaded video...</option>
                  {videos.map((v) => (
                    <option key={v.filename} value={v.url}>
                      {v.filename} ({formatBytes(v.size_bytes)})
                    </option>
                  ))}
                </select>
              )}
            </div>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#4A586E]">YouTube Title (max 100 chars)</span>
              <input
                type="text"
                maxLength={100}
                value={ytTitle}
                onChange={(e) => setYtTitle(e.target.value)}
                placeholder="Studio A Live Session — Jacobi Music TV"
                required
                className="w-full rounded-xl bg-white border border-[#D8CEBC] px-3.5 py-2 text-sm text-[#1D2C47]"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#4A586E]">Description</span>
              <textarea
                rows={4}
                value={ytDescription}
                onChange={(e) => setYtDescription(e.target.value)}
                placeholder="Add show notes, links, artist credits, and #Shorts if uploading vertical video..."
                className="w-full rounded-xl bg-white border border-[#D8CEBC] px-3.5 py-2 text-sm text-[#1D2C47]"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#4A586E]">Visibility</span>
                <select
                  value={ytPrivacy}
                  onChange={(e) => setYtPrivacy(e.target.value as 'private' | 'unlisted' | 'public')}
                  className="w-full rounded-xl bg-white border border-[#D8CEBC] px-3 py-2 text-xs font-semibold text-[#1D2C47]"
                >
                  <option value="private">Private</option>
                  <option value="unlisted">Unlisted</option>
                  <option value="public">Public</option>
                </select>
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#4A586E]">Category</span>
                <select
                  value={ytCategoryId}
                  onChange={(e) => setYtCategoryId(e.target.value)}
                  className="w-full rounded-xl bg-white border border-[#D8CEBC] px-3 py-2 text-xs font-semibold text-[#1D2C47]"
                >
                  <option value="10">Music</option>
                  <option value="24">Entertainment</option>
                  <option value="22">People &amp; Blogs</option>
                  <option value="25">News &amp; Politics</option>
                </select>
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#4A586E]">Tags</span>
                <input
                  type="text"
                  value={ytTagsInput}
                  onChange={(e) => setYtTagsInput(e.target.value)}
                  className="w-full rounded-xl bg-white border border-[#D8CEBC] px-3 py-2 text-xs text-[#1D2C47]"
                />
              </label>
            </div>

            <div className="flex flex-wrap gap-2 pt-2">
              <button
                type="submit"
                disabled={ytPublishing || !ytVideoUrl}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-bold bg-[#0EA5E9] hover:bg-[#38BDF8] text-[#03131F] cursor-pointer disabled:opacity-50"
              >
                <Video className="w-4 h-4" />
                <span>{ytPublishing ? 'Uploading to YouTube...' : 'Upload directly to YouTube'}</span>
              </button>
              {!ytPlatformInfo?.connected && (
                <button
                  type="button"
                  onClick={() => setSubTab('channels')}
                  className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#ECE5D8] text-[#1D2C47] cursor-pointer"
                >
                  Connect YouTube Channel
                </button>
              )}
            </div>
          </form>

          <aside className="lg:col-span-5 space-y-4">
            <div className="studio-card rounded-2xl p-5 space-y-3">
              <h4 className="font-display text-sm font-bold text-[#1D2C47]">YouTube Channel</h4>
              {ytChannel?.connected ? (
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    {ytChannel.thumbnail_url ? (
                      <img
                        src={ytChannel.thumbnail_url}
                        alt={ytChannel.title}
                        className="w-12 h-12 rounded-full object-cover border border-[#D8CEBC]"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-full bg-[#0EA5E9]/15 flex items-center justify-center text-[#0284C7] font-bold">
                        YT
                      </div>
                    )}
                    <div>
                      <p className="text-sm font-bold text-[#1D2C47]">{ytChannel.title}</p>
                      <p className="text-xs text-[#697586]">{ytChannel.custom_url || ytChannel.channel_id}</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-xl bg-[#FAF7F0] p-2.5">
                      <div className="font-display text-base font-bold text-[#1D2C47]">{ytChannel.subscribers}</div>
                      <div className="text-[10px] text-[#697586]">Subscribers</div>
                    </div>
                    <div className="rounded-xl bg-[#FAF7F0] p-2.5">
                      <div className="font-display text-base font-bold text-[#1D2C47]">{ytChannel.video_count}</div>
                      <div className="text-[10px] text-[#697586]">Videos</div>
                    </div>
                    <div className="rounded-xl bg-[#FAF7F0] p-2.5">
                      <div className="font-display text-base font-bold text-[#1D2C47]">{ytChannel.view_count}</div>
                      <div className="text-[10px] text-[#697586]">Views</div>
                    </div>
                  </div>
                  {ytChannel.error && (
                    <p className="text-[11px] text-[#B33922]">{ytChannel.error}</p>
                  )}
                </div>
              ) : (
                <p className="text-xs text-[#697586] leading-relaxed">
                  Connect your YouTube channel once via OAuth in <strong>Channels &amp; OAuth</strong> to upload full videos and Shorts straight from this studio with no third-party tools.
                </p>
              )}
            </div>

            <div className="studio-card rounded-2xl p-5 space-y-2.5">
              <h4 className="font-display text-sm font-bold text-[#1D2C47]">
                Server Video Library ({videos.length})
              </h4>
              {videos.length === 0 ? (
                <p className="text-xs text-[#697586]">No videos uploaded yet.</p>
              ) : (
                <ul className="divide-y divide-[#E4DAC9] text-xs max-h-56 overflow-y-auto">
                  {videos.map((v) => (
                    <li key={v.filename} className="py-2 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setYtVideoUrl(v.url)}
                        className="text-left font-medium text-[#1D2C47] hover:text-[#C84B31] truncate cursor-pointer"
                      >
                        {v.filename}
                      </button>
                      <span className="text-[10px] text-[#697586] shrink-0">
                        {formatBytes(v.size_bytes)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* 4. MARKETING CAMPAIGNS */}
      {subTab === 'campaigns' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={(e) => void handleCreateCampaign(e)}
            className="lg:col-span-5 studio-card rounded-2xl p-5 space-y-4 h-fit"
          >
            <h3 className="font-display text-sm font-bold text-[#1D2C47] flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-[#C84B31]" />
              <span>New Marketing Campaign</span>
            </h3>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#4A586E]">Campaign Name</span>
              <input
                type="text"
                value={cmpName}
                onChange={(e) => setCmpName(e.target.value)}
                required
                placeholder="Top 100 Week 52 Launch"
                className="w-full rounded-xl bg-white border border-[#D8CEBC] px-3 py-2 text-xs text-[#1D2C47]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#4A586E]">Objective</span>
              <input
                type="text"
                value={cmpObjective}
                onChange={(e) => setCmpObjective(e.target.value)}
                placeholder="Drive listener votes & YouTube subs"
                className="w-full rounded-xl bg-white border border-[#D8CEBC] px-3 py-2 text-xs text-[#1D2C47]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#4A586E]">Status</span>
              <select
                value={cmpStatus}
                onChange={(e) => setCmpStatus(e.target.value as CampaignStatus)}
                className="w-full rounded-xl bg-white border border-[#D8CEBC] px-3 py-2 text-xs font-semibold text-[#1D2C47]"
              >
                <option value="draft">Draft</option>
                <option value="active">Active</option>
                <option value="paused">Paused</option>
                <option value="completed">Completed</option>
              </select>
            </label>
            <div className="flex flex-wrap gap-1.5">
              {PLATFORM_OPTIONS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() =>
                    setCmpPlatforms((prev) =>
                      prev.includes(p.id) ? prev.filter((x) => x !== p.id) : [...prev, p.id]
                    )
                  }
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer ${
                    cmpPlatforms.includes(p.id)
                      ? 'bg-[#1D2C47] text-white'
                      : 'bg-[#ECE5D8] text-[#4A586E]'
                  }`}
                >
                  {p.short}
                </button>
              ))}
            </div>
            <textarea
              rows={2}
              value={cmpNotes}
              onChange={(e) => setCmpNotes(e.target.value)}
              placeholder="Internal agency brief or notes..."
              className="w-full rounded-xl bg-white border border-[#D8CEBC] px-3 py-2 text-xs text-[#1D2C47]"
            />
            <button
              type="submit"
              disabled={cmpSaving}
              className="w-full py-2.5 rounded-xl text-xs font-bold bg-[#1D2C47] text-white cursor-pointer disabled:opacity-50"
            >
              {cmpSaving ? 'Creating...' : 'Create campaign'}
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {campaigns.length === 0 ? (
              <div className="studio-card rounded-2xl p-10 text-center text-xs text-[#697586]">
                No marketing campaigns yet. Create one to organize your cross-platform pushes.
              </div>
            ) : (
              campaigns.map((cmp) => (
                <div key={cmp.id} className="studio-card rounded-2xl p-5 flex items-start justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="font-display text-sm font-bold text-[#1D2C47]">{cmp.name}</h4>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-[#ECE5D8] text-[#1D2C47]">
                        {cmp.status}
                      </span>
                    </div>
                    {cmp.objective && <p className="text-xs text-[#4A586E]">{cmp.objective}</p>}
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {cmp.platforms.map((p) => (
                        <span
                          key={p}
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${getPlatformBadge(p).color}`}
                        >
                          {getPlatformBadge(p).label}
                        </span>
                      ))}
                      <span className="text-[11px] text-[#697586] ml-1">
                        {cmp.post_count ?? 0} posts · {cmp.published_count ?? 0} published
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void studioApi.deleteMarketingCampaign(cmp.id, token).then(loadAll)}
                    className="p-1.5 rounded-lg bg-[#FCECE8] text-[#B33922] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* 5. DIRECT CHANNELS & OAUTH */}
      {subTab === 'channels' && (
        <div className="space-y-5">
          <div className="studio-card rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-bold text-[#1D2C47]">
                Shared OAuth Callback URL (add this in Meta, LinkedIn, X, TikTok &amp; Google Cloud)
              </p>
              <code className="block text-xs bg-[#FAF7F0] border border-[#D8CEBC] px-3 py-1.5 rounded-lg text-[#1D2C47] break-all">
                {callbackUrl}
              </code>
            </div>
            <button
              type="button"
              onClick={() => void handleCopyCallback()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-[#1D2C47] text-white shrink-0 cursor-pointer"
            >
              {copiedCallback ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedCallback ? 'Copied' : 'Copy URL'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {(overview?.platforms || []).map((info: SocialPlatformInfo) => {
              const badge = getPlatformBadge(info.platform);
              return (
                <div key={info.platform} className="studio-card rounded-2xl p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className={`px-2.5 py-1 rounded-lg text-xs font-bold ${badge.color}`}>
                        {info.label}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          info.connected
                            ? 'bg-[#E8F5EE] text-[#1E6B43]'
                            : info.env_configured
                              ? 'bg-[#FFF3DC] text-[#8F5B00]'
                              : 'bg-[#ECE5D8] text-[#697586]'
                        }`}
                      >
                        {info.connected ? 'Connected' : info.env_configured ? 'Ready' : 'Add Secrets'}
                      </span>
                    </div>

                    {info.connected ? (
                      <div className="text-xs text-[#1D2C47] space-y-0.5">
                        <p className="font-bold">{info.account_name}</p>
                        {info.account_handle && <p className="text-[#697586]">{info.account_handle}</p>}
                        <p className="text-[10px] text-[#697586]">
                          ID: {info.external_account_id || '—'} · Mode: {info.auth_mode}
                        </p>
                      </div>
                    ) : (
                      <div className="text-[11px] text-[#697586] space-y-1">
                        <p>Required in Settings → Secrets:</p>
                        <p className="font-mono text-[10px] text-[#1D2C47]">
                          {info.required_env_vars.join(', ')}
                        </p>
                      </div>
                    )}

                    {info.last_error && (
                      <p className="text-[11px] text-[#B33922] leading-snug">{info.last_error}</p>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2 pt-2 border-t border-[#E4DAC9]">
                    {info.connected ? (
                      <button
                        type="button"
                        onClick={() => void handleDisconnect(info.platform)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-[11px] font-semibold bg-[#FCECE8] text-[#B33922] cursor-pointer"
                      >
                        <Unlink className="w-3 h-3" />
                        <span>Disconnect</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={connectingPlatform === info.platform}
                        onClick={() => void handleConnectOAuth(info.platform)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-[11px] font-bold bg-[#1D2C47] text-white cursor-pointer disabled:opacity-50"
                      >
                        <Link2 className="w-3 h-3" />
                        <span>
                          {connectingPlatform === info.platform ? 'Connecting...' : 'Connect OAuth'}
                        </span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setManualOpenPlatform(info.platform);
                        setManualAccountId(info.external_account_id || '');
                        setManualAccountName(info.account_name || `${info.label} Official`);
                        setManualAccountHandle(info.account_handle || '');
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-[11px] font-semibold bg-[#ECE5D8] text-[#1D2C47] cursor-pointer"
                    >
                      <KeyRound className="w-3 h-3" />
                      <span>Direct Token</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {manualOpenPlatform && (
            <form
              onSubmit={(e) => void handleSaveManualToken(e)}
              className="studio-card rounded-2xl p-6 space-y-4 border-2 border-[#1D2C47]/20"
            >
              <div className="flex items-center justify-between gap-2">
                <h4 className="font-display text-sm font-bold text-[#1D2C47]">
                  Direct API Token — {getPlatformBadge(manualOpenPlatform).label} (Encrypted at rest in SQLite)
                </h4>
                <button
                  type="button"
                  onClick={() => setManualOpenPlatform(null)}
                  className="text-xs font-semibold text-[#697586] hover:text-[#1D2C47] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  value={manualAccountName}
                  onChange={(e) => setManualAccountName(e.target.value)}
                  required
                  placeholder="Account / Page Name"
                  className="rounded-xl bg-white border border-[#D8CEBC] px-3 py-2 text-xs text-[#1D2C47]"
                />
                <input
                  type="text"
                  value={manualAccountHandle}
                  onChange={(e) => setManualAccountHandle(e.target.value)}
                  placeholder="@handle (optional)"
                  className="rounded-xl bg-white border border-[#D8CEBC] px-3 py-2 text-xs text-[#1D2C47]"
                />
                <input
                  type="text"
                  value={manualAccountId}
                  onChange={(e) => setManualAccountId(e.target.value)}
                  required
                  placeholder="Page ID / IG User ID / Person URN / Channel ID"
                  className="rounded-xl bg-white border border-[#D8CEBC] px-3 py-2 text-xs text-[#1D2C47]"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="password"
                  value={manualAccessToken}
                  onChange={(e) => setManualAccessToken(e.target.value)}
                  required
                  placeholder="Access Token (encrypted immediately on server)"
                  className="rounded-xl bg-white border border-[#D8CEBC] px-3 py-2 text-xs text-[#1D2C47]"
                />
                <input
                  type="password"
                  value={manualRefreshToken}
                  onChange={(e) => setManualRefreshToken(e.target.value)}
                  placeholder="Refresh Token (optional)"
                  className="rounded-xl bg-white border border-[#D8CEBC] px-3 py-2 text-xs text-[#1D2C47]"
                />
              </div>
              <button
                type="submit"
                disabled={manualSaving}
                className="px-5 py-2 rounded-xl text-xs font-bold bg-[#1D2C47] text-white cursor-pointer disabled:opacity-50"
              >
                {manualSaving ? 'Saving securely...' : 'Save encrypted credentials'}
              </button>
            </form>
          )}
        </div>
      )}

      {subTab === 'flows' && <AutomationHub token={token} />}
    </div>
  );
}
