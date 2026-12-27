import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  Copy,
  FileText,
  ImagePlus,
  LayoutGrid,
  Plus,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  Host,
  PostCategory,
  PostChannel,
  PostMatrixPillarId,
  PostMatrixStats,
  PostStatus,
  Show,
  StudioPost,
} from '../../types/studio';
import { studioApi } from '../../lib/studioApi';

interface PostManagerProps {
  hosts: Host[];
  shows: Show[];
  token: string;
}

const CATEGORIES: PostCategory[] = [
  'News',
  'Broadcast',
  'Artist',
  'Chart',
  'Social',
  'Studio',
];

const CHANNELS: { id: PostChannel; label: string }[] = [
  { id: 'web', label: 'Web' },
  { id: 'instagram', label: 'Instagram' },
  { id: 'tiktok', label: 'TikTok' },
  { id: 'youtube', label: 'YouTube' },
  { id: 'newsletter', label: 'Newsletter' },
  { id: 'discord', label: 'Discord' },
];

const STATUS_META: Record<PostStatus, { label: string; className: string }> = {
  draft: { label: 'Draft', className: 'bg-[#ECE5D8] text-[#4A586E]' },
  scheduled: { label: 'Scheduled', className: 'bg-[#FEF3DD] text-[#9A630A]' },
  published: { label: 'Published', className: 'bg-[#E7F6EE] text-[#1E6B45]' },
  archived: { label: 'Archived', className: 'bg-[#F0EFEA] text-[#697586]' },
};

function isoToLocalInput(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function localInputToIso(value: string): string | null {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

export function PostManager({ hosts, shows, token }: PostManagerProps) {
  const [posts, setPosts] = useState<StudioPost[]>([]);
  const [matrix, setMatrix] = useState<PostMatrixStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<'all' | PostStatus>('all');
  const [filterPillar, setFilterPillar] = useState<'all' | PostMatrixPillarId>('all');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [matrixBusy, setMatrixBusy] = useState(false);

  const [title, setTitle] = useState('');
  const [excerpt, setExcerpt] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState<PostCategory>('News');
  const [channels, setChannels] = useState<PostChannel[]>(['web']);
  const [status, setStatus] = useState<PostStatus>('draft');
  const [hostId, setHostId] = useState<string>(hosts[0]?.id ?? '');
  const [showId, setShowId] = useState<string>('');
  const [coverUrl, setCoverUrl] = useState('');
  const [sideTitle, setSideTitle] = useState('');
  const [sideText, setSideText] = useState('');
  const [sideBannerUrl, setSideBannerUrl] = useState('');
  const [sideBannerTitle, setSideBannerTitle] = useState('');
  const [sideBannerCta, setSideBannerCta] = useState('');
  const [sideBannerLink, setSideBannerLink] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [seoTitle, setSeoTitle] = useState('');
  const [seoDescription, setSeoDescription] = useState('');
  const [seoKeywords, setSeoKeywords] = useState('');
  const [scheduledLocal, setScheduledLocal] = useState('');
  const [aiTopic, setAiTopic] = useState('');

  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadingSideBanner, setUploadingSideBanner] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadPosts = async () => {
    setLoading(true);
    setError(null);
    try {
      const [data, matrixData] = await Promise.all([
        studioApi.getPosts(token),
        studioApi.getPostMatrix(token),
      ]);
      setPosts(data);
      setMatrix(matrixData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load posts.');
    } finally {
      setLoading(false);
    }
  };

  const handleSetupMatrix = async () => {
    setMatrixBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await studioApi.setupPostMatrix(token);
      setMatrix(res.stats);
      const data = await studioApi.getPosts(token);
      setPosts(data);
      setFeedback(
        res.created > 0
          ? `Added ${res.created} posts to complete your 25 × 50 × 25 matrix (${res.stats.total} / 100).`
          : 'Your 25 × 50 × 25 matrix is already full (100 posts ready).'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not set up the 25 × 50 × 25 matrix.');
    } finally {
      setMatrixBusy(false);
    }
  };

  const handleScheduleMatrix = async () => {
    setMatrixBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await studioApi.schedulePostMatrix(2, token);
      setMatrix(res.stats);
      const data = await studioApi.getPosts(token);
      setPosts(data);
      setFeedback(
        res.scheduledCount > 0
          ? `Scheduled ${res.scheduledCount} drafts in balanced 1:2:1 rotation (2 posts/day).`
          : 'No drafts left to schedule.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not schedule matrix drafts.');
    } finally {
      setMatrixBusy(false);
    }
  };

  useEffect(() => {
    void loadPosts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const populateEditor = (post: StudioPost | null) => {
    setError(null);
    setFeedback(null);
    if (!post) {
      setSelectedId(null);
      setTitle('');
      setExcerpt('');
      setBody('');
      setCategory('News');
      setChannels(['web']);
      setStatus('draft');
      setHostId(hosts[0]?.id ?? '');
      setShowId('');
      setCoverUrl('');
      setSideTitle('');
      setSideText('');
      setSideBannerUrl('');
      setSideBannerTitle('');
      setSideBannerCta('');
      setSideBannerLink('');
      setTagsInput('');
      setSeoTitle('');
      setSeoDescription('');
      setSeoKeywords('');
      setScheduledLocal('');
      setAiTopic('');
      return;
    }
    setSelectedId(post.id);
    setTitle(post.title);
    setExcerpt(post.excerpt);
    setBody(post.body);
    setCategory(post.category);
    setChannels(post.channels.length > 0 ? post.channels : ['web']);
    setStatus(post.status);
    setHostId(post.host_id ?? '');
    setShowId(post.show_id ?? '');
    setCoverUrl(post.cover_url);
    setSideTitle(post.side_title ?? '');
    setSideText(post.side_text ?? '');
    setSideBannerUrl(post.side_banner_url ?? '');
    setSideBannerTitle(post.side_banner_title ?? '');
    setSideBannerCta(post.side_banner_cta ?? '');
    setSideBannerLink(post.side_banner_link ?? '');
    setTagsInput((post.tags ?? []).join(', '));
    setSeoTitle(post.seo_title ?? '');
    setSeoDescription(post.seo_description ?? '');
    setSeoKeywords(post.seo_keywords ?? '');
    setScheduledLocal(isoToLocalInput(post.scheduled_for));
  };

  const filteredPosts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return posts.filter((p) => {
      if (filterStatus !== 'all' && p.status !== filterStatus) return false;
      if (filterPillar === 'news_chart' && p.category !== 'News' && p.category !== 'Chart') return false;
      if (filterPillar === 'artist_broadcast' && p.category !== 'Artist' && p.category !== 'Broadcast') return false;
      if (filterPillar === 'social_studio' && p.category !== 'Social' && p.category !== 'Studio') return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.excerpt.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        (p.tags ?? []).some((t) => t.toLowerCase().includes(q)) ||
        (p.seo_keywords ?? '').toLowerCase().includes(q)
      );
    });
  }, [posts, filterStatus, filterPillar, search]);

  const toggleChannel = (ch: PostChannel) => {
    setChannels((prev) => {
      if (prev.includes(ch)) {
        return prev.length === 1 ? prev : prev.filter((c) => c !== ch);
      }
      return [...prev, ch];
    });
  };

  const handleCoverUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const res = await studioApi.uploadFile(file, token);
      setCoverUrl(res.url);
      setFeedback('Cover image uploaded.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSideBannerUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingSideBanner(true);
    setError(null);
    try {
      const res = await studioApi.uploadFile(file, token);
      setSideBannerUrl(res.url);
      setFeedback('Side banner uploaded.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Side banner upload failed.');
    } finally {
      setUploadingSideBanner(false);
      e.target.value = '';
    }
  };

  const handleGenerateAi = async () => {
    const topic = aiTopic.trim() || title.trim();
    if (topic.length < 3) {
      setError('Enter a topic or title (at least 3 characters) before generating with AI.');
      return;
    }
    setGenerating(true);
    setError(null);
    setFeedback(null);
    try {
      const draft = await studioApi.generatePostDraft(
        {
          topic,
          category,
          channels,
          host_id: hostId || null,
          show_id: showId || null,
        },
        token
      );
      setTitle(draft.title);
      setExcerpt(draft.excerpt);
      setBody(draft.body);
      setFeedback('AI draft inserted. Review and save or publish.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI generation failed.');
    } finally {
      setGenerating(false);
    }
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Enter a title for the post.');
      return;
    }
    if (status === 'scheduled' && !scheduledLocal) {
      setError('Select a date and time for scheduled publishing.');
      return;
    }
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      const parsedTags = tagsInput
        .split(',')
        .map((t) => t.trim().toLowerCase().replace(/^#+/, '').replace(/\s+/g, '-'))
        .filter((t) => t.length >= 2);
      const payload = {
        title: title.trim(),
        excerpt: excerpt.trim(),
        body: body.trim(),
        category,
        tags: parsedTags,
        seo_title: seoTitle.trim(),
        seo_description: seoDescription.trim(),
        seo_keywords: seoKeywords.trim(),
        channels,
        status,
        host_id: hostId || null,
        show_id: showId || null,
        cover_url: coverUrl.trim(),
        side_title: sideTitle.trim(),
        side_text: sideText.trim(),
        side_banner_url: sideBannerUrl.trim(),
        side_banner_title: sideBannerTitle.trim(),
        side_banner_cta: sideBannerCta.trim(),
        side_banner_link: sideBannerLink.trim(),
        scheduled_for: status === 'scheduled' ? localInputToIso(scheduledLocal) : null,
      };
      if (selectedId) {
        const updated = await studioApi.updatePost(selectedId, payload, token);
        setPosts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
        populateEditor(updated);
        setFeedback('Post updated — active automation workflows have been notified.');
      } else {
        const created = await studioApi.createPost(payload, token);
        setPosts((prev) => [created, ...prev]);
        populateEditor(created);
        setFeedback('New post saved to the database.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save post.');
    } finally {
      setSaving(false);
    }
  };

  const handlePublishNow = async (post: StudioPost) => {
    setError(null);
    setFeedback(null);
    try {
      const published = await studioApi.publishPost(post.id, token);
      setPosts((prev) => prev.map((p) => (p.id === published.id ? published : p)));
      if (selectedId === published.id) populateEditor(published);
      setFeedback(`"${published.title}" published and dispatched to active automation workflows.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not publish post.');
    }
  };

  const handleDuplicate = async (post: StudioPost) => {
    setError(null);
    try {
      const copy = await studioApi.createPost(
        {
          title: `${post.title} (Copy)`,
          excerpt: post.excerpt,
          body: post.body,
          category: post.category,
          tags: post.tags,
          seo_title: post.seo_title,
          seo_description: post.seo_description,
          seo_keywords: post.seo_keywords,
          channels: post.channels,
          status: 'draft',
          host_id: post.host_id,
          show_id: post.show_id,
          cover_url: post.cover_url,
          side_title: post.side_title ?? '',
          side_text: post.side_text ?? '',
          side_banner_url: post.side_banner_url ?? '',
          side_banner_title: post.side_banner_title ?? '',
          side_banner_cta: post.side_banner_cta ?? '',
          side_banner_link: post.side_banner_link ?? '',
          scheduled_for: null,
        },
        token
      );
      setPosts((prev) => [copy, ...prev]);
      populateEditor(copy);
      setFeedback('Duplicate created as draft.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not duplicate post.');
    }
  };

  const handleDelete = async (post: StudioPost) => {
    setError(null);
    try {
      await studioApi.deletePost(post.id, token);
      setPosts((prev) => prev.filter((p) => p.id !== post.id));
      if (selectedId === post.id) populateEditor(null);
      setFeedback('Post deleted.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete post.');
    }
  };

  const counts = useMemo(() => {
    return {
      all: posts.length,
      draft: posts.filter((p) => p.status === 'draft').length,
      scheduled: posts.filter((p) => p.status === 'scheduled').length,
      published: posts.filter((p) => p.status === 'published').length,
      archived: posts.filter((p) => p.status === 'archived').length,
    };
  }, [posts]);

  return (
    <div className="space-y-5">
      {error && (
        <p className="text-xs text-[#B33922] bg-[#FCECE8] border border-[#F2C6BA] rounded-xl px-4 py-2.5">
          {error}
        </p>
      )}
      {feedback && (
        <p className="text-xs text-[#1E6B45] bg-[#E7F6EE] border border-[#B9E2CC] rounded-xl px-4 py-2.5 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </p>
      )}

      {/* 25 × 50 × 25 Post Matrix Dashboard */}
      {matrix && (
        <div className="studio-card rounded-3xl p-5 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-2xl bg-[#1D2C47] text-[#F2A634] flex items-center justify-center shrink-0">
                <LayoutGrid className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-[#1D2C47]">
                  25 × 50 × 25 Post System ({matrix.total} / {matrix.target})
                </h2>
                <p className="text-xs text-[#697586]">
                  Balanced 100-post rotation: 25 News &amp; Chart · 50 Artists &amp; Broadcast · 25 Social &amp; Studio.
                  {' '}<span className="font-semibold text-[#1E6B45]">{matrix.published} live</span> ·{' '}
                  <span className="font-semibold text-[#9A630A]">{matrix.scheduled} scheduled</span> ·{' '}
                  <span>{matrix.draft} drafts</span>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleSetupMatrix()}
                disabled={matrixBusy}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold studio-btn-amber cursor-pointer disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{matrixBusy ? 'Working...' : 'Fill 25×50×25'}</span>
              </button>
              <button
                type="button"
                onClick={() => void handleScheduleMatrix()}
                disabled={matrixBusy || matrix.draft === 0}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-[#1D2C47] text-white hover:bg-[#27395B] cursor-pointer disabled:opacity-40"
              >
                <CalendarClock className="w-3.5 h-3.5" />
                <span>Auto-schedule drafts (2/day)</span>
              </button>
              {filterPillar !== 'all' && (
                <button
                  type="button"
                  onClick={() => setFilterPillar('all')}
                  className="px-3 py-2 rounded-xl text-xs font-semibold bg-[#ECE5D8] text-[#1D2C47] cursor-pointer"
                >
                  Show all pillars
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {matrix.pillars.map((pillar) => {
              const active = filterPillar === pillar.id;
              const barColor =
                pillar.id === 'news_chart'
                  ? 'bg-[#C84B31]'
                  : pillar.id === 'artist_broadcast'
                    ? 'bg-[#1D2C47]'
                    : 'bg-[#1E6B45]';
              return (
                <button
                  key={pillar.id}
                  type="button"
                  onClick={() => setFilterPillar(active ? 'all' : pillar.id)}
                  className={`text-left rounded-2xl p-4 border-2 transition-all cursor-pointer space-y-2 ${
                    active
                      ? 'bg-[#FFFDF9] border-[#F2A634] shadow-sm'
                      : 'bg-[#FAF7F2] border-[#E4DAC9] hover:border-[#CFC1AC]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#1D2C47]">{pillar.label}</span>
                    <span className="text-xs font-mono font-bold text-[#1D2C47]">
                      {pillar.count} / {pillar.target}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#E4DAC9] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${barColor}`}
                      style={{ width: `${Math.min(100, pillar.percent)}%` }}
                    />
                  </div>
                  <p className="text-[10px] text-[#697586] leading-snug">{pillar.description}</p>
                  <div className="flex items-center gap-2 text-[10px] font-semibold text-[#4A586E]">
                    <span>{pillar.published} live</span>
                    <span>·</span>
                    <span>{pillar.scheduled} sched.</span>
                    <span>·</span>
                    <span>{pillar.draft} draft</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Post List */}
        <div className="xl:col-span-5 studio-card rounded-3xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#C84B31]" />
              <h2 className="font-display text-lg font-bold text-[#1D2C47]">
                Posts &amp; News
              </h2>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => void loadPosts()}
                title="Refresh list"
                className="p-2 rounded-xl bg-[#ECE5D8] hover:bg-[#E2D8C7] text-[#1D2C47] cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => populateEditor(null)}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold studio-btn-amber cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New post</span>
              </button>
            </div>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#8C7A65] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search posts..."
              className="studio-input w-full rounded-xl pl-8 pr-3 py-2 text-xs"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'all', label: `All (${counts.all})` },
                { id: 'draft', label: `Drafts (${counts.draft})` },
                { id: 'scheduled', label: `Scheduled (${counts.scheduled})` },
                { id: 'published', label: `Published (${counts.published})` },
                { id: 'archived', label: `Archived (${counts.archived})` },
              ] as { id: 'all' | PostStatus; label: string }[]
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilterStatus(f.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                  filterStatus === f.id
                    ? 'bg-[#1D2C47] text-white'
                    : 'bg-[#F5EFE4] text-[#4A586E] hover:bg-[#ECE5D8]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {loading ? (
            <p className="text-xs text-[#697586] py-6 text-center">Loading posts...</p>
          ) : filteredPosts.length === 0 ? (
            <p className="text-xs text-[#697586] py-6 text-center">
              No posts match your filter.
            </p>
          ) : (
            <div className="space-y-2.5 max-h-[620px] overflow-y-auto pr-1">
              {filteredPosts.map((post) => {
                const isSelected = selectedId === post.id;
                const host = hosts.find((h) => h.id === post.host_id);
                const meta = STATUS_META[post.status];
                return (
                  <div
                    key={post.id}
                    onClick={() => populateEditor(post)}
                    className={`rounded-2xl p-3.5 border cursor-pointer transition-all space-y-2 ${
                      isSelected
                        ? 'bg-[#FFFDF9] border-[#F2A634] shadow-sm'
                        : 'bg-[#FAF7F2] border-[#E4DAC9] hover:border-[#CFC1AC]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-bold text-[#1D2C47] leading-snug line-clamp-2">
                        {post.title}
                      </p>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-md shrink-0 ${meta.className}`}
                      >
                        {meta.label}
                      </span>
                    </div>

                    {post.excerpt && (
                      <p className="text-[11px] text-[#697586] line-clamp-2">{post.excerpt}</p>
                    )}

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-[#697586]">
                        <span className="font-semibold text-[#C84B31]">{post.category}</span>
                        {host && <span>· {host.name}</span>}
                        {(post.external_source === 'n8n' || post.external_source === 'workflow') && (
                          <span className="px-1.5 py-0.5 rounded bg-[#E8EEF9] text-[#1D2C47] font-bold">
                            {post.external_source === 'workflow' ? 'Auto' : 'Hook'}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                        {post.status !== 'published' && (
                          <button
                            type="button"
                            onClick={() => void handlePublishNow(post)}
                            title="Publish now"
                            className="p-1.5 rounded-lg bg-[#E7F6EE] text-[#1E6B45] hover:bg-[#D4EEDF] cursor-pointer"
                          >
                            <Send className="w-3 h-3" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleDuplicate(post)}
                          title="Duplicate"
                          className="p-1.5 rounded-lg bg-[#ECE5D8] text-[#4A586E] hover:text-[#1D2C47] cursor-pointer"
                        >
                          <Copy className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(post)}
                          title="Delete"
                          className="p-1.5 rounded-lg text-[#8C7A65] hover:text-[#B33922] hover:bg-[#FCECE8] cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Post Editor */}
        <form onSubmit={handleSave} className="xl:col-span-7 studio-card rounded-3xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-[#1D2C47]">
                {selectedId ? 'Edit post' : 'Create new post'}
              </h2>
              <p className="text-[11px] text-[#697586]">
                Scheduled posts publish automatically and trigger built-in automation workflows.
              </p>
            </div>
            {selectedId && (
              <span className="text-[10px] font-mono text-[#697586] bg-[#FAF7F2] border border-[#E4DAC9] px-2.5 py-1 rounded-lg">
                {selectedId}
              </span>
            )}
          </div>

          {/* AI Draft Bar */}
          <div className="rounded-2xl bg-[#FAF5E9] border border-[#EDD5A6] p-3.5 flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={aiTopic}
              onChange={(e) => setAiTopic(e.target.value)}
              placeholder="Post idea (e.g. Live studio session with Lukas Milo tonight at 8 PM)..."
              className="studio-input flex-1 rounded-xl px-3 py-2 text-xs bg-white"
            />
            <button
              type="button"
              onClick={() => void handleGenerateAi()}
              disabled={generating}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[#1D2C47] hover:bg-[#27395B] text-white cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#F2A634]" />
              <span>{generating ? 'Writing...' : 'Generate with AI'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2 space-y-1">
              <label className="text-xs font-semibold text-[#1D2C47]">Title</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                maxLength={160}
                placeholder="Write a catchy headline..."
                className="studio-input w-full rounded-xl px-3.5 py-2 text-sm"
              />
            </div>

            <div className="sm:col-span-2 space-y-1">
              <label className="text-xs font-semibold text-[#1D2C47]">Excerpt / summary</label>
              <textarea
                value={excerpt}
                onChange={(e) => setExcerpt(e.target.value)}
                rows={2}
                maxLength={400}
                placeholder="Short summary for homepage and social channels..."
                className="studio-input w-full rounded-xl px-3.5 py-2 text-xs"
              />
            </div>

            <div className="sm:col-span-2 space-y-1">
              <label className="text-xs font-semibold text-[#1D2C47]">Body</label>
              <textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                rows={6}
                maxLength={20000}
                placeholder="Write the full post or article here..."
                className="studio-input w-full rounded-xl px-3.5 py-2 text-sm leading-relaxed"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#1D2C47]">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as PostCategory)}
                className="studio-input w-full rounded-xl px-3 py-2 text-xs"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#1D2C47]">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as PostStatus)}
                className="studio-input w-full rounded-xl px-3 py-2 text-xs"
              >
                <option value="draft">Draft</option>
                <option value="scheduled">Scheduled (auto-publish)</option>
                <option value="published">Published now</option>
                <option value="archived">Archived</option>
              </select>
            </div>

            {status === 'scheduled' && (
              <div className="sm:col-span-2 space-y-1">
                <label className="text-xs font-semibold text-[#1D2C47] inline-flex items-center gap-1.5">
                  <CalendarClock className="w-3.5 h-3.5 text-[#9A630A]" />
                  <span>Auto-publish on</span>
                </label>
                <input
                  type="datetime-local"
                  value={scheduledLocal}
                  onChange={(e) => setScheduledLocal(e.target.value)}
                  required
                  className="studio-input w-full rounded-xl px-3 py-2 text-xs"
                />
              </div>
            )}

            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#1D2C47]">Host / author</label>
              <select
                value={hostId}
                onChange={(e) => setHostId(e.target.value)}
                className="studio-input w-full rounded-xl px-3 py-2 text-xs"
              >
                <option value="">Editorial Desk</option>
                {hosts.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name} ({h.role})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#1D2C47]">Related show</label>
              <select
                value={showId}
                onChange={(e) => setShowId(e.target.value)}
                className="studio-input w-full rounded-xl px-3 py-2 text-xs"
              >
                <option value="">None</option>
                {shows.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2 space-y-1">
              <label className="text-xs font-semibold text-[#1D2C47]">Tags (comma-separated)</label>
              <input
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="music-news, vinyl, live-session, copenhagen"
                className="studio-input w-full rounded-xl px-3.5 py-2 text-xs"
              />
            </div>

            <div className="sm:col-span-2 rounded-xl border border-[#E4DAC9] bg-[#FAF6EF] p-3.5 space-y-2.5">
              <p className="text-xs font-semibold text-[#1D2C47]">SEO Metadata</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <label className="font-semibold text-[#4A586E]">SEO Title</label>
                    <span className="font-mono text-[#697586]">{seoTitle.length}/60</span>
                  </div>
                  <input
                    type="text"
                    value={seoTitle}
                    onChange={(e) => setSeoTitle(e.target.value)}
                    maxLength={90}
                    placeholder="Auto-generated if left empty"
                    className="studio-input w-full rounded-lg px-3 py-1.5 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-[#4A586E]">SEO Keywords</label>
                  <input
                    type="text"
                    value={seoKeywords}
                    onChange={(e) => setSeoKeywords(e.target.value)}
                    maxLength={300}
                    placeholder="music-news, top-100, jacobi-music-tv"
                    className="studio-input w-full rounded-lg px-3 py-1.5 text-xs"
                  />
                </div>
                <div className="sm:col-span-2 space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <label className="font-semibold text-[#4A586E]">Meta Description</label>
                    <span className="font-mono text-[#697586]">{seoDescription.length}/160</span>
                  </div>
                  <textarea
                    value={seoDescription}
                    onChange={(e) => setSeoDescription(e.target.value)}
                    rows={2}
                    maxLength={200}
                    placeholder="Auto-generated from excerpt if left empty (120–160 chars)"
                    className="studio-input w-full rounded-lg px-3 py-1.5 text-xs"
                  />
                </div>
              </div>
            </div>

            <div className="sm:col-span-2 space-y-1.5">
              <label className="text-xs font-semibold text-[#1D2C47]">Cover image</label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={coverUrl}
                  onChange={(e) => setCoverUrl(e.target.value)}
                  placeholder="/assets/... or https://..."
                  className="studio-input flex-1 rounded-xl px-3 py-2 text-xs"
                />
                <label className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#ECE5D8] hover:bg-[#E2D8C7] text-[#1D2C47] cursor-pointer whitespace-nowrap">
                  <ImagePlus className="w-3.5 h-3.5" />
                  <span>{uploading ? 'Uploading...' : 'Upload image'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    onChange={(e) => void handleCoverUpload(e)}
                    className="hidden"
                  />
                </label>
              </div>
              {coverUrl && (
                <img
                  src={coverUrl}
                  alt="Cover preview"
                  className="mt-2 h-28 w-full max-w-xs object-cover rounded-xl border border-[#E4DAC9]"
                />
              )}
            </div>

            <div className="sm:col-span-2 rounded-xl border border-[#E4DAC9] bg-[#FAF6EF] p-3.5 space-y-3">
              <div>
                <p className="text-xs font-semibold text-[#1D2C47]">
                  25 × 50 × 25 Side Columns
                </p>
                <p className="text-[11px] text-[#697586]">
                  Optional left text (25%) and right banner (25%) displayed beside the main story (50%). Leave blank to use automatic station notes &amp; banners.
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="space-y-2">
                  <p className="text-[11px] font-bold text-[#4A586E]">Left 25% — Text on the side</p>
                  <input
                    type="text"
                    value={sideTitle}
                    onChange={(e) => setSideTitle(e.target.value)}
                    maxLength={120}
                    placeholder="Side heading (e.g. Key takeaways)"
                    className="studio-input w-full rounded-lg px-3 py-1.5 text-xs bg-white"
                  />
                  <textarea
                    value={sideText}
                    onChange={(e) => setSideText(e.target.value)}
                    rows={4}
                    maxLength={2000}
                    placeholder="Short editorial notes, facts, credits, or context shown in the left 25% column..."
                    className="studio-input w-full rounded-lg px-3 py-1.5 text-xs bg-white leading-relaxed"
                  />
                </div>
                <div className="space-y-2">
                  <p className="text-[11px] font-bold text-[#4A586E]">Right 25% — Banner on the side</p>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={sideBannerUrl}
                      onChange={(e) => setSideBannerUrl(e.target.value)}
                      placeholder="/assets/... or https://..."
                      className="studio-input flex-1 rounded-lg px-3 py-1.5 text-xs bg-white"
                    />
                    <label className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-[#ECE5D8] hover:bg-[#E2D8C7] text-[#1D2C47] cursor-pointer whitespace-nowrap">
                      <ImagePlus className="w-3.5 h-3.5" />
                      <span>{uploadingSideBanner ? '...' : 'Upload'}</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif"
                        onChange={(e) => void handleSideBannerUpload(e)}
                        className="hidden"
                      />
                    </label>
                  </div>
                  <input
                    type="text"
                    value={sideBannerTitle}
                    onChange={(e) => setSideBannerTitle(e.target.value)}
                    maxLength={120}
                    placeholder="Banner headline (e.g. Vote Top 100)"
                    className="studio-input w-full rounded-lg px-3 py-1.5 text-xs bg-white"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={sideBannerCta}
                      onChange={(e) => setSideBannerCta(e.target.value)}
                      maxLength={60}
                      placeholder="Button label"
                      className="studio-input w-full rounded-lg px-3 py-1.5 text-xs bg-white"
                    />
                    <input
                      type="text"
                      value={sideBannerLink}
                      onChange={(e) => setSideBannerLink(e.target.value)}
                      placeholder="/chart or https://..."
                      className="studio-input w-full rounded-lg px-3 py-1.5 text-xs bg-white"
                    />
                  </div>
                  {sideBannerUrl && (
                    <img
                      src={sideBannerUrl}
                      alt="Side banner preview"
                      className="h-20 w-full object-cover rounded-lg border border-[#E4DAC9]"
                    />
                  )}
                </div>
              </div>
            </div>

            <div className="sm:col-span-2 space-y-1.5">
              <label className="text-xs font-semibold text-[#1D2C47]">Distribution channels</label>
              <div className="flex flex-wrap gap-2">
                {CHANNELS.map((ch) => {
                  const active = channels.includes(ch.id);
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => toggleChannel(ch.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#1D2C47] text-white'
                          : 'bg-[#FAF7F2] border border-[#DDD2C0] text-[#4A586E]'
                      }`}
                    >
                      {ch.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#EDE5D8]">
            <button
              type="button"
              onClick={() => populateEditor(null)}
              className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#ECE5D8] hover:bg-[#E2D8C7] text-[#1D2C47] cursor-pointer"
            >
              Clear form
            </button>
            <div className="flex flex-wrap gap-2">
              {selectedId && status !== 'published' && (
                <button
                  type="button"
                  onClick={() => {
                    const current = posts.find((p) => p.id === selectedId);
                    if (current) void handlePublishNow(current);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-[#1E6B45] hover:bg-[#195939] text-white cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Publish now</span>
                </button>
              )}
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2.5 rounded-xl text-xs font-bold studio-btn-amber cursor-pointer disabled:opacity-50"
              >
                {saving ? 'Saving...' : selectedId ? 'Save changes' : 'Create post'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
