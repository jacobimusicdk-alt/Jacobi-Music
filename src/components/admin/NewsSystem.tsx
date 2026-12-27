import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Newspaper,
  Plus,
  Radio,
  RefreshCw,
  Rss,
  Search,
  Send,
  Trash2,
  XCircle,
} from 'lucide-react';
import type {
  Host,
  NewsItem,
  NewsItemStatus,
  NewsSource,
  PostCategory,
  Show,
} from '../../types/studio';
import { studioApi } from '../../lib/studioApi';

interface NewsSystemProps {
  hosts: Host[];
  shows: Show[];
  activeShowId: string | null;
  token: string;
}

const CATEGORIES: PostCategory[] = [
  'News',
  'Broadcast',
  'Artist',
  'Chart',
  'Studio',
  'Social',
];

const STATUS_STYLES: Record<NewsItemStatus, { label: string; className: string }> = {
  inbox: { label: 'Inbox', className: 'bg-[#FEF3DD] text-[#9A630A]' },
  published: { label: 'Published', className: 'bg-[#E7F6EE] text-[#1E6B45]' },
  dismissed: { label: 'Dismissed', className: 'bg-[#F0EFEA] text-[#697586]' },
};

export function NewsSystem({ hosts, shows, activeShowId, token }: NewsSystemProps) {
  const [subTab, setSubTab] = useState<'inbox' | 'sources'>('inbox');
  const [sources, setSources] = useState<NewsSource[]>([]);
  const [items, setItems] = useState<NewsItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncingAll, setSyncingAll] = useState(false);
  const [fetchingId, setFetchingId] = useState<string | null>(null);
  const [busyItemId, setBusyItemId] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<'all' | NewsItemStatus>('inbox');
  const [search, setSearch] = useState('');
  const [selectedHostId, setSelectedHostId] = useState<string>(
    hosts.find((h) => h.active)?.id ?? hosts[0]?.id ?? ''
  );
  const [targetShowId, setTargetShowId] = useState<string>(activeShowId ?? shows[0]?.id ?? '');

  // Add Source Form
  const [newName, setNewName] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [newCategory, setNewCategory] = useState<PostCategory>('News');
  const [newAutoPublish, setNewAutoPublish] = useState(false);
  const [addingSource, setAddingSource] = useState(false);

  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadAll = async () => {
    setLoading(true);
    setError(null);
    try {
      const [srcRes, itemRes] = await Promise.all([
        studioApi.getNewsSources(token),
        studioApi.getNewsItems(token),
      ]);
      setSources(srcRes);
      setItems(itemRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load newsroom data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const handleSyncAll = async () => {
    setSyncingAll(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await studioApi.syncAllNewsSources(token);
      const totalImported = res.results.reduce((sum, r) => sum + r.imported, 0);
      const totalAuto = res.results.reduce((sum, r) => sum + r.autoPublished, 0);
      const errorCount = res.results.filter((r) => Boolean(r.error)).length;
      setFeedback(
        `Synced ${res.results.length} sources — ${totalImported} new stories imported` +
          (totalAuto > 0 ? `, ${totalAuto} auto-published live` : '') +
          (errorCount > 0 ? ` (${errorCount} source error${errorCount > 1 ? 's' : ''}).` : '.')
      );
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not sync news sources.');
    } finally {
      setSyncingAll(false);
    }
  };

  const handleFetchSource = async (source: NewsSource) => {
    setFetchingId(source.id);
    setError(null);
    setFeedback(null);
    try {
      const res = await studioApi.fetchNewsSource(source.id, token);
      if (res.error) {
        setError(`${source.name}: ${res.error}`);
      } else {
        setFeedback(
          `${source.name}: ${res.imported} new stories imported (${res.skipped} already synced)` +
            (res.autoPublished > 0 ? `, ${res.autoPublished} published live.` : '.')
        );
      }
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not fetch source.');
    } finally {
      setFetchingId(null);
    }
  };

  const handleAddSource = async (e: FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newUrl.trim()) return;
    setAddingSource(true);
    setError(null);
    setFeedback(null);
    try {
      const created = await studioApi.createNewsSource(
        {
          name: newName.trim(),
          feed_url: newUrl.trim(),
          default_category: newCategory,
          auto_publish: newAutoPublish,
          enabled: true,
        },
        token
      );
      setSources((prev) => [created, ...prev]);
      setNewName('');
      setNewUrl('');
      setNewCategory('News');
      setNewAutoPublish(false);
      setFeedback(`Added "${created.name}". Click "Fetch now" to pull incoming stories.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add news source.');
    } finally {
      setAddingSource(false);
    }
  };

  const handleToggleSource = async (
    source: NewsSource,
    patch: { enabled?: boolean; auto_publish?: boolean }
  ) => {
    setError(null);
    try {
      const updated = await studioApi.updateNewsSource(source.id, patch, token);
      setSources((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update source.');
    }
  };

  const handleDeleteSource = async (source: NewsSource) => {
    setError(null);
    try {
      await studioApi.deleteNewsSource(source.id, token);
      setSources((prev) => prev.filter((s) => s.id !== source.id));
      setFeedback(`Removed "${source.name}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove source.');
    }
  };

  const handlePublishItem = async (item: NewsItem) => {
    setBusyItemId(item.id);
    setError(null);
    setFeedback(null);
    try {
      const res = await studioApi.publishNewsItem(
        item.id,
        { host_id: selectedHostId || null },
        token
      );
      setItems((prev) => prev.map((i) => (i.id === res.item.id ? res.item : i)));
      setFeedback(`"${res.post.title}" published to the Live News Feed and sent to active automations.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not publish news item.');
    } finally {
      setBusyItemId(null);
    }
  };

  const handleDismissItem = async (item: NewsItem) => {
    setBusyItemId(item.id);
    setError(null);
    try {
      const updated = await studioApi.dismissNewsItem(item.id, token);
      setItems((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not dismiss item.');
    } finally {
      setBusyItemId(null);
    }
  };

  const handleToSegment = async (item: NewsItem) => {
    setBusyItemId(item.id);
    setError(null);
    setFeedback(null);
    try {
      await studioApi.newsItemToSegment(
        item.id,
        {
          show_id: targetShowId || undefined,
          host_id: selectedHostId || null,
        },
        token
      );
      setFeedback(`Added "${item.title}" as a News segment in the show rundown.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add news segment.');
    } finally {
      setBusyItemId(null);
    }
  };

  const counts = useMemo(
    () => ({
      sources: sources.length,
      inbox: items.filter((i) => i.status === 'inbox').length,
      published: items.filter((i) => i.status === 'published').length,
      total: items.length,
    }),
    [sources, items]
  );

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (filterStatus !== 'all' && item.status !== filterStatus) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.source_name.toLowerCase().includes(q)
      );
    });
  }, [items, filterStatus, search]);

  return (
    <div className="space-y-5">
      {/* Top Bar & Sub-Tabs */}
      <div className="studio-card rounded-3xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold text-[#C84B31] uppercase tracking-wider">
            Editorial aggregation
          </p>
          <h2 className="font-display text-xl font-bold text-[#1D2C47]">
            News System &amp; RSS Inbox
          </h2>
          <p className="text-xs text-[#697586] mt-0.5">
            Pull music news automatically every 15 minutes, review in your inbox, publish straight
            to the Live Feed, or drop any story into the show rundown.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="studio-tab-tray rounded-xl p-1 inline-flex gap-1">
            <button
              type="button"
              onClick={() => setSubTab('inbox')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                subTab === 'inbox' ? 'studio-tab-active' : 'text-[#4A586E]'
              }`}
            >
              <Newspaper className="w-3.5 h-3.5" />
              <span>Inbox ({counts.inbox})</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('sources')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                subTab === 'sources' ? 'studio-tab-active' : 'text-[#4A586E]'
              }`}
            >
              <Rss className="w-3.5 h-3.5" />
              <span>Sources ({counts.sources})</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => void handleSyncAll()}
            disabled={syncingAll}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold studio-btn-amber cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncingAll ? 'animate-spin' : ''}`} />
            <span>{syncingAll ? 'Syncing...' : 'Sync all sources'}</span>
          </button>
        </div>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Active feeds', value: sources.filter((s) => s.enabled).length },
          { label: 'Waiting in inbox', value: counts.inbox },
          { label: 'Published live', value: counts.published },
          { label: 'Total fetched', value: counts.total },
        ].map((stat) => (
          <div key={stat.label} className="studio-card rounded-2xl px-4 py-3.5">
            <p className="text-[11px] font-medium text-[#697586]">{stat.label}</p>
            <p className="font-display text-2xl font-bold text-[#1D2C47] tabular-nums mt-0.5">
              {stat.value}
            </p>
          </div>
        ))}
      </div>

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

      {/* SUB-TAB 1: NEWS INBOX */}
      {subTab === 'inbox' && (
        <div className="studio-card rounded-3xl p-5 space-y-4">
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'inbox', label: `Inbox (${counts.inbox})` },
                  { id: 'published', label: `Published (${counts.published})` },
                  { id: 'dismissed', label: 'Dismissed' },
                  { id: 'all', label: `All (${counts.total})` },
                ] as { id: 'all' | NewsItemStatus; label: string }[]
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilterStatus(f.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                    filterStatus === f.id
                      ? 'bg-[#1D2C47] text-white'
                      : 'bg-[#F5EFE4] text-[#4A586E] hover:bg-[#ECE5D8]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#8C7A65] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search incoming news..."
                  className="studio-input rounded-xl pl-8 pr-3 py-1.5 text-xs w-52"
                />
              </div>

              <select
                value={selectedHostId}
                onChange={(e) => setSelectedHostId(e.target.value)}
                aria-label="Assign host"
                className="studio-input rounded-xl px-2.5 py-1.5 text-xs"
              >
                <option value="">Studio Desk</option>
                {hosts.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name}
                  </option>
                ))}
              </select>

              {shows.length > 0 && (
                <select
                  value={targetShowId}
                  onChange={(e) => setTargetShowId(e.target.value)}
                  aria-label="Target show for rundown"
                  className="studio-input rounded-xl px-2.5 py-1.5 text-xs max-w-[200px]"
                >
                  {shows.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          {loading ? (
            <p className="text-xs text-[#697586] py-8 text-center">Loading newsroom inbox...</p>
          ) : filteredItems.length === 0 ? (
            <div className="rounded-2xl bg-[#FAF7F2] border border-[#E4DAC9] px-6 py-10 text-center space-y-2">
              <Rss className="w-7 h-7 text-[#9C8B76] mx-auto" />
              <p className="font-display text-base font-bold text-[#1D2C47]">
                No incoming stories here yet
              </p>
              <p className="text-xs text-[#697586] max-w-md mx-auto">
                Click <strong>Sync all sources</strong> above to pull fresh music headlines from
                your connected RSS/Atom feeds.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredItems.map((item) => {
                const meta = STATUS_STYLES[item.status];
                const isBusy = busyItemId === item.id;
                return (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-[#E4DAC9] bg-[#FAF7F2] p-4 flex flex-col md:flex-row gap-4"
                  >
                    {item.image_url && (
                      <div className="w-full md:w-36 h-24 rounded-xl overflow-hidden bg-[#152238] shrink-0">
                        <img
                          src={item.image_url}
                          alt={item.title}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}

                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <span className="font-semibold text-[#C84B31]">{item.category}</span>
                        <span className="text-[#4A586E] font-medium">{item.source_name}</span>
                        <span className="text-[#7C8798] font-mono">
                          {new Date(item.published_at || item.fetched_at).toLocaleString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${meta.className}`}>
                          {meta.label}
                        </span>
                      </div>

                      <h3 className="font-display text-base font-bold text-[#1D2C47] leading-snug">
                        {item.title}
                      </h3>

                      {item.summary && (
                        <p className="text-xs text-[#4A586E] line-clamp-2 leading-relaxed">
                          {item.summary}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-2 pt-2">
                        {item.status !== 'published' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handlePublishItem(item)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold studio-btn-amber cursor-pointer disabled:opacity-50"
                          >
                            <Send className="w-3 h-3" />
                            <span>Publish to Live Feed</span>
                          </button>
                        )}

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleToSegment(item)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#1D2C47] hover:bg-[#2A3F64] text-white cursor-pointer disabled:opacity-50"
                        >
                          <Radio className="w-3 h-3 text-[#F2A634]" />
                          <span>Add to rundown</span>
                        </button>

                        {item.link && (
                          <a
                            href={item.link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-white border border-[#DDD2C0] text-[#1D2C47] hover:border-[#C8A27A]"
                          >
                            <ExternalLink className="w-3 h-3" />
                            <span>Source</span>
                          </a>
                        )}

                        {item.status === 'inbox' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleDismissItem(item)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-[#697586] hover:text-[#B33922] hover:bg-[#FCECE8] cursor-pointer"
                          >
                            <XCircle className="w-3 h-3" />
                            <span>Dismiss</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 2: SOURCES & AUTOMATION */}
      {subTab === 'sources' && (
        <div className="space-y-5">
          <form onSubmit={handleAddSource} className="studio-card rounded-3xl p-5 space-y-4">
            <div>
              <h3 className="font-display text-lg font-bold text-[#1D2C47]">
                Add RSS / Atom news source
              </h3>
              <p className="text-xs text-[#697586]">
                Only safe public HTTPS/HTTP feeds are accepted. Duplicate stories are automatically
                skipped.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Source name (e.g. Rolling Stone)"
                className="md:col-span-3 studio-input rounded-xl px-3 py-2 text-xs"
              />
              <input
                type="url"
                required
                value={newUrl}
                onChange={(e) => setNewUrl(e.target.value)}
                placeholder="https://example.com/feed.xml"
                className="md:col-span-5 studio-input rounded-xl px-3 py-2 text-xs"
              />
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as PostCategory)}
                className="md:col-span-2 studio-input rounded-xl px-3 py-2 text-xs"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                disabled={addingSource}
                className="md:col-span-2 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold studio-btn-amber cursor-pointer disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{addingSource ? 'Adding...' : 'Add source'}</span>
              </button>
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-medium text-[#1D2C47] cursor-pointer">
              <input
                type="checkbox"
                checked={newAutoPublish}
                onChange={(e) => setNewAutoPublish(e.target.checked)}
                className="w-4 h-4 accent-[#C84B31]"
              />
              <span>Auto-publish incoming stories directly to the Live News Feed &amp; automations</span>
            </label>
          </form>

          <div className="studio-card rounded-3xl p-5 divide-y divide-[#EDE5D8]">
            {sources.length === 0 ? (
              <p className="text-xs text-[#697586] py-6 text-center">
                No RSS/Atom sources configured yet.
              </p>
            ) : (
              sources.map((src) => (
                <div
                  key={src.id}
                  className="py-4 first:pt-0 last:pb-0 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-display text-sm font-bold text-[#1D2C47]">{src.name}</p>
                      <span className="text-[10px] font-semibold text-[#C84B31]">
                        {src.default_category}
                      </span>
                      {src.last_status === 'ok' && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-[#E7F6EE] text-[#1E6B45]">
                          OK
                        </span>
                      )}
                      {src.last_error && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-[#FCECE8] text-[#B33922]">
                          {src.last_status || 'Error'}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] font-mono text-[#697586] truncate">{src.feed_url}</p>
                    <p className="text-[11px] text-[#7C8798]">
                      {src.items_imported} imported
                      {src.last_fetched_at
                        ? ` · Last checked ${new Date(src.last_fetched_at).toLocaleTimeString('en-US', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}`
                        : ' · Not fetched yet'}
                      {src.last_error ? ` · ${src.last_error}` : ''}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#4A586E] bg-[#FAF7F2] border border-[#E4DAC9] px-2.5 py-1.5 rounded-xl cursor-pointer">
                      <input
                        type="checkbox"
                        checked={src.auto_publish}
                        onChange={(e) =>
                          void handleToggleSource(src, { auto_publish: e.target.checked })
                        }
                        className="accent-[#C84B31]"
                      />
                      <span>Auto-publish</span>
                    </label>

                    <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#4A586E] bg-[#FAF7F2] border border-[#E4DAC9] px-2.5 py-1.5 rounded-xl cursor-pointer">
                      <input
                        type="checkbox"
                        checked={src.enabled}
                        onChange={(e) =>
                          void handleToggleSource(src, { enabled: e.target.checked })
                        }
                        className="accent-[#1D2C47]"
                      />
                      <span>Enabled</span>
                    </label>

                    <button
                      type="button"
                      disabled={fetchingId === src.id}
                      onClick={() => void handleFetchSource(src)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#1D2C47] hover:bg-[#2A3F64] text-white cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3 h-3 ${fetchingId === src.id ? 'animate-spin' : ''}`} />
                      <span>{fetchingId === src.id ? 'Fetching...' : 'Fetch now'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleDeleteSource(src)}
                      aria-label={`Remove ${src.name}`}
                      className="p-2 rounded-xl text-[#8C7A65] hover:text-[#B33922] hover:bg-[#FCECE8] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
