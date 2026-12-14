import { FormEvent, useEffect, useState } from 'react';
import {
  CalendarClock,
  Eye,
  FileText,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  BlogHost,
  ChartTrack,
  IMAGES,
  INITIAL_BLOG_HOSTS,
  NewsArticle,
  slugify,
} from '../data/stationData';
import type { SaveNewsArticleInput } from '../lib/firebase';
import { SafeMarkdownView } from './NewsBlogSection';

interface AdminEditorialModalProps {
  open: boolean;
  weekId: string;
  rankedTracks: ChartTrack[];
  adminArticles: NewsArticle[];
  onClose: () => void;
  onSaveArticle: (input: SaveNewsArticleInput) => Promise<void>;
  onDeleteArticle: (articleId: string) => Promise<void>;
  onRunMondayRollover: (host: BlogHost, publishImmediately: boolean) => Promise<void>;
}

const ARTICLE_CATEGORIES = ['Hitliste', 'Studie-nyt', 'Artist Spotlight', 'Nyheder'] as const;

const COVER_PRESETS = [
  { label: 'Studie A Live', url: IMAGES.studioLive },
  { label: 'Kontrolrummet', url: IMAGES.vinylControlroom },
  { label: 'Zara Chart Desk', url: '/assets/aistudio/841208ea-336a-4e35-a50e-1e35bf13b09b_68ec4610.png' },
  { label: 'Maya ON AIR', url: '/assets/aistudio/Maya_Youtube_for_06adae5b.png' },
  { label: 'Premiere Stage', url: IMAGES.premiereStage },
  { label: 'Backstage Talk', url: IMAGES.backstageTalk },
];

export function AdminEditorialModal({
  open,
  weekId,
  rankedTracks,
  adminArticles,
  onClose,
  onSaveArticle,
  onDeleteArticle,
  onRunMondayRollover,
}: AdminEditorialModalProps) {
  const [activeTab, setActiveTab] = useState<'articles' | 'rollover'>('articles');

  // Article Editor State
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [hostId, setHostId] = useState<string>(INITIAL_BLOG_HOSTS[0].id);
  const [title, setTitle] = useState('');
  const [excerpt, setExcerpt] = useState('');
  const [contentMarkdown, setContentMarkdown] = useState('');
  const [category, setCategory] = useState<string>('Nyheder');
  const [coverImageUrl, setCoverImageUrl] = useState<string>(COVER_PRESETS[0].url);
  const [previewMode, setPreviewMode] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Rollover State
  const [rolloverHostId, setRolloverHostId] = useState<string>('host-zara');
  const [publishRolloverImmediately, setPublishRolloverImmediately] = useState(true);
  const [runningRollover, setRunningRollover] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const selectedHost =
    INITIAL_BLOG_HOSTS.find((h) => h.id === hostId) ?? INITIAL_BLOG_HOSTS[0];
  const selectedRolloverHost =
    INITIAL_BLOG_HOSTS.find((h) => h.id === rolloverHostId) ?? INITIAL_BLOG_HOSTS[0];

  const resetEditor = () => {
    setEditingId(undefined);
    setHostId(INITIAL_BLOG_HOSTS[0].id);
    setTitle('');
    setExcerpt('');
    setContentMarkdown('');
    setCategory('Nyheder');
    setCoverImageUrl(COVER_PRESETS[0].url);
    setPreviewMode(false);
    setErrorMsg(null);
  };

  const loadArticleForEdit = (article: NewsArticle) => {
    setEditingId(article.id);
    setHostId(article.hostId);
    setTitle(article.title);
    setExcerpt(article.excerpt);
    setContentMarkdown(article.contentMarkdown);
    setCategory(article.category);
    setCoverImageUrl(article.coverImageUrl || COVER_PRESETS[0].url);
    setPreviewMode(false);
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const handleSave = async (status: 'draft' | 'published', e?: FormEvent) => {
    if (e) e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!title.trim() || !excerpt.trim() || !contentMarkdown.trim()) {
      setErrorMsg('Udfyld titel, manchet og artikeltekst før du gemmer.');
      return;
    }

    setSaving(true);
    try {
      await onSaveArticle({
        id: editingId,
        host: selectedHost,
        title: title.trim(),
        excerpt: excerpt.trim(),
        contentMarkdown: contentMarkdown.trim(),
        coverImageUrl: coverImageUrl.trim(),
        category,
        status,
      });
      setSuccessMsg(
        status === 'published'
          ? 'Artiklen er nu udgivet live på Jacobi Music TV.'
          : 'Kladden er gemt i Firestore.'
      );
      resetEditor();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Kunne ikke gemme artiklen.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (articleId: string) => {
    setErrorMsg(null);
    try {
      await onDeleteArticle(articleId);
      if (editingId === articleId) resetEditor();
      setSuccessMsg('Artiklen er slettet.');
    } catch {
      setErrorMsg('Kunne ikke slette artiklen.');
    }
  };

  const handleTriggerRollover = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setRunningRollover(true);
    try {
      await onRunMondayRollover(selectedRolloverHost, publishRolloverImmediately);
      setSuccessMsg(
        publishRolloverImmediately
          ? `Mandags-opdatering gennemført for ${weekId} — placeringer opdateret og ny hitliste-artikel udgivet af ${selectedRolloverHost.name}.`
          : `Mandags-opdatering gennemført for ${weekId} — kladde oprettet af ${selectedRolloverHost.name}.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Kunne ikke gennemføre mandags-opdatering.');
    } finally {
      setRunningRollover(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-editorial-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/85 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl max-h-[92vh] overflow-y-auto bg-[#121215] border border-zinc-800 rounded-2xl shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-6 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#E11D48] mb-1">
              Admin Redaktion · Firestore Live
            </p>
            <h3 id="admin-editorial-title" className="font-display text-2xl font-bold text-white">
              Host-artikler & mandags-opdatering
            </h3>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1 p-1 bg-[#09090B] border border-zinc-800 rounded-xl">
              <button
                type="button"
                onClick={() => setActiveTab('articles')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                  activeTab === 'articles'
                    ? 'bg-zinc-100 text-zinc-950'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Host-artikler ({adminArticles.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('rollover')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                  activeTab === 'rollover'
                    ? 'bg-zinc-100 text-zinc-950'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <CalendarClock className="w-3.5 h-3.5" />
                <span>Mandags-kørsel</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Luk redaktion"
              className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-zinc-900 text-zinc-300 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-5">
          {errorMsg && (
            <div className="px-4 py-3 bg-[#E11D48]/10 border border-[#E11D48]/40 rounded-xl text-xs text-rose-200">
              {errorMsg}
            </div>
          )}
          {successMsg && (
            <div className="px-4 py-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-xs text-emerald-200">
              {successMsg}
            </div>
          )}

          {activeTab === 'articles' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left Sidebar: Existing Firestore Articles */}
              <div className="lg:col-span-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-display text-sm font-bold text-white">
                    Artikler i Firestore
                  </h4>
                  <button
                    type="button"
                    onClick={resetEditor}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#E11D48] hover:text-rose-400 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Ny artikel</span>
                  </button>
                </div>

                {adminArticles.length === 0 ? (
                  <p className="text-xs text-zinc-500 bg-[#09090B] border border-zinc-800 rounded-xl p-4">
                    Ingen artikler gemt i Firestore endnu. Opret din første host-artikel til højre
                    eller kør en mandags-opdatering.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-[460px] overflow-y-auto pr-1">
                    {adminArticles.map((art) => (
                      <div
                        key={art.id}
                        className={`p-3 rounded-xl border transition-colors ${
                          editingId === art.id
                            ? 'bg-zinc-900 border-zinc-600'
                            : 'bg-[#09090B] border-zinc-800/80 hover:border-zinc-700'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => loadArticleForEdit(art)}
                            className="text-left min-w-0 flex-1 cursor-pointer"
                          >
                            <p className="text-xs font-semibold text-white line-clamp-2">
                              {art.title}
                            </p>
                            <p className="text-[11px] text-zinc-400 mt-1">
                              {art.hostName} ·{' '}
                              <span
                                className={
                                  art.status === 'published'
                                    ? 'text-emerald-400'
                                    : 'text-amber-400'
                                }
                              >
                                {art.status === 'published' ? 'Udgivet' : 'Kladde'}
                              </span>
                            </p>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDelete(art.id)}
                            aria-label={`Slet ${art.title}`}
                            className="p-1.5 text-zinc-500 hover:text-[#E11D48] transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Right: Article Editor */}
              <form
                onSubmit={(e) => void handleSave('published', e)}
                className="lg:col-span-8 space-y-4"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="ed-host" className="block text-xs font-medium text-zinc-300 mb-1.5">
                      Vært (forfatter)
                    </label>
                    <select
                      id="ed-host"
                      value={hostId}
                      onChange={(e) => setHostId(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-[#09090B] border border-zinc-800 rounded-xl text-white focus:outline-none focus:border-zinc-500"
                    >
                      {INITIAL_BLOG_HOSTS.map((h) => (
                        <option key={h.id} value={h.id}>
                          {h.name} — {h.role}
                        </option>
                      ))}
                    </select>
                    <p className="text-[11px] text-zinc-500 mt-1">{selectedHost.writingStyle}</p>
                  </div>

                  <div>
                    <label htmlFor="ed-cat" className="block text-xs font-medium text-zinc-300 mb-1.5">
                      Kategori
                    </label>
                    <select
                      id="ed-cat"
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-[#09090B] border border-zinc-800 rounded-xl text-white focus:outline-none focus:border-zinc-500"
                    >
                      {ARTICLE_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="ed-title" className="block text-xs font-medium text-zinc-300 mb-1.5">
                    Overskrift *
                  </label>
                  <input
                    id="ed-title"
                    type="text"
                    required
                    maxLength={160}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="F.eks. Ugens hitliste: Nye nordiske stemmer overtager toppen"
                    className="w-full px-3.5 py-2.5 text-sm bg-[#09090B] border border-zinc-800 rounded-xl text-white placeholder:text-zinc-500 focus:outline-none focus:border-zinc-500"
                  />
                  {title.trim() && (
                    <p className="text-[11px] font-mono text-zinc-500 mt-1">
                      URL-slug: /news/{slugify(title)}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="ed-excerpt" className="block text-xs font-medium text-zinc-300 mb-1.5">
                    Manchet / Resumé *
                  </label>
                  <textarea
                    id="ed-excerpt"
                    rows={2}
                    required
                    maxLength={400}
                    value={excerpt}
                    onChange={(e) => setExcerpt(e.target.value)}
                    placeholder="Kort introduktion der vises på forsiden..."
                    className="w-full px-3.5 py-2 text-sm bg-[#09090B] border border-zinc-800 rounded-xl text-white placeholder:text-zinc-500 focus:outline-none focus:border-zinc-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                    Coverbillede
                  </label>
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {COVER_PRESETS.map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => setCoverImageUrl(preset.url)}
                        className={`px-2.5 py-1 text-[11px] rounded-lg border transition-colors cursor-pointer ${
                          coverImageUrl === preset.url
                            ? 'bg-zinc-100 text-zinc-950 border-zinc-100'
                            : 'bg-[#09090B] text-zinc-400 border-zinc-800 hover:text-white'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    maxLength={300}
                    value={coverImageUrl}
                    onChange={(e) => setCoverImageUrl(e.target.value)}
                    placeholder="https://... eller /assets/..."
                    aria-label="Coverbillede URL"
                    className="w-full px-3.5 py-2 text-xs font-mono bg-[#09090B] border border-zinc-800 rounded-xl text-white placeholder:text-zinc-500 focus:outline-none focus:border-zinc-500"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="ed-md" className="text-xs font-medium text-zinc-300">
                      Brødtekst (Markdown: ## overskrift, **fed**, - punktliste) *
                    </label>
                    <button
                      type="button"
                      onClick={() => setPreviewMode((p) => !p)}
                      className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-white cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>{previewMode ? 'Redigér' : 'Forhåndsvisning'}</span>
                    </button>
                  </div>

                  {previewMode ? (
                    <div className="min-h-[180px] p-4 bg-[#09090B] border border-zinc-800 rounded-xl">
                      <SafeMarkdownView content={contentMarkdown || '*Ingen tekst endnu...*'} />
                    </div>
                  ) : (
                    <textarea
                      id="ed-md"
                      rows={7}
                      required
                      maxLength={20000}
                      value={contentMarkdown}
                      onChange={(e) => setContentMarkdown(e.target.value)}
                      placeholder="## Overskrift&#10;&#10;Skriv artiklen her..."
                      className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#09090B] border border-zinc-800 rounded-xl text-white placeholder:text-zinc-500 focus:outline-none focus:border-zinc-500"
                    />
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSave('draft')}
                    className="px-4 py-2.5 text-xs font-semibold text-zinc-200 bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 rounded-xl transition-colors cursor-pointer disabled:opacity-60"
                  >
                    Gem som kladde
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-[#E11D48] hover:bg-[#BE123C] rounded-xl transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>{editingId ? 'Opdatér & udgiv' : 'Udgiv artikel'}</span>
                  </button>
                </div>
              </form>
            </div>
          ) : (
            /* Tab 2: Monday Rollover & Auto-Article Generator */
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 space-y-4">
                <div className="bg-[#09090B] border border-zinc-800 rounded-xl p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="font-display text-base font-bold text-white">
                      Aktuel top 5 ({weekId})
                    </h4>
                    <span className="font-mono text-xs text-zinc-400">
                      Score = Stemmer×10 + Afspilninger×2 + Klik×3 + Delinger×5
                    </span>
                  </div>

                  <div className="divide-y divide-zinc-800/80">
                    {rankedTracks.slice(0, 5).map((t, idx) => (
                      <div key={t.id} className="py-2.5 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="font-mono text-sm font-bold text-[#E11D48] w-6">
                            #{String(idx + 1).padStart(2, '0')}
                          </span>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-white truncate">{t.title}</p>
                            <p className="text-xs text-zinc-400 truncate">{t.artist}</p>
                          </div>
                        </div>
                        <div className="text-right font-mono text-xs text-zinc-300 shrink-0 tabular-nums">
                          <div>{t.score} pt</div>
                          <div className="text-[11px] text-zinc-500">
                            {t.votesThisWeek} st · {t.weeklyPlays} afsp
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="lg:col-span-5 bg-[#09090B] border border-zinc-800 rounded-xl p-5 flex flex-col justify-between gap-5">
                <div className="space-y-4">
                  <div>
                    <h4 className="font-display text-base font-bold text-white">
                      Afslut uge & generér ugens artikel
                    </h4>
                    <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                      Opdaterer <code className="text-zinc-300">lastWeekRank</code>,{' '}
                      <code className="text-zinc-300">peakRank</code> og{' '}
                      <code className="text-zinc-300">weeksOnChart</code>, nulstiller ugetællerne på
                      aktive Firestore-numre og opretter automatisk en hitliste-artikel.
                    </p>
                  </div>

                  <div>
                    <label htmlFor="rollover-host" className="block text-xs font-medium text-zinc-300 mb-1.5">
                      Vælg vært som afsender
                    </label>
                    <select
                      id="rollover-host"
                      value={rolloverHostId}
                      onChange={(e) => setRolloverHostId(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-[#121215] border border-zinc-800 rounded-xl text-white focus:outline-none focus:border-zinc-500"
                    >
                      {INITIAL_BLOG_HOSTS.map((h) => (
                        <option key={h.id} value={h.id}>
                          {h.name} — {h.role}
                        </option>
                      ))}
                    </select>
                  </div>

                  <label className="inline-flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={publishRolloverImmediately}
                      onChange={(e) => setPublishRolloverImmediately(e.target.checked)}
                      className="rounded border-zinc-700 bg-zinc-900 accent-[#E11D48]"
                    />
                    <span>Udgiv artiklen med det samme (ellers gemmes som kladde)</span>
                  </label>
                </div>

                <button
                  type="button"
                  disabled={runningRollover}
                  onClick={() => void handleTriggerRollover()}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-xs font-semibold text-white bg-[#E11D48] hover:bg-[#BE123C] rounded-xl transition-colors cursor-pointer disabled:opacity-60"
                >
                  {runningRollover ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Sparkles className="w-4 h-4" />
                  )}
                  <span>Kør mandags-opdatering for {weekId}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
