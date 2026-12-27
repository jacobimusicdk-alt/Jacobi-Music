import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  ChevronDown,
  ChevronUp,
  Clock,
  Newspaper,
  Play,
  Radio,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Trophy,
  Wallet,
} from 'lucide-react';
import type { Host, Segment, Show, StudioSnapshot } from '../../types/studio';
import {
  GUIDE_CATEGORIES,
  STUDIO_PRODUCTION_GUIDES,
  type GuideCategory,
  type GuideDifficulty,
  type StudioProductionGuide,
} from '../../data/studioGuides';
import { updateClientSeo } from '../../lib/seoClient';
import { SiteFooter } from '../SiteFooter';
import { SiteHeader } from '../SiteHeader';
import { PageHero } from '../PageHero';
import { StudioGuideModal } from '../studio/StudioGuideModal';
import { TV_CHANNELS, type TvChannelId } from '../studio/TvChannelBar';

interface TvGuidePageProps {
  snapshot: StudioSnapshot;
  onNavigate: (path: string) => void;
  onOpenAdmin: () => void;
}

const SEGMENT_LABELS: Record<Segment['type'], string> = {
  intro: 'Intro',
  track: 'Music',
  interview: 'Interview',
  news: 'News',
  outro: 'Outro',
};

const CHANNEL_ICON: Record<TvChannelId, typeof Radio> = {
  studio: Radio,
  chart: Trophy,
  newsdesk: Newspaper,
  backstage: SlidersHorizontal,
};

const CHANNEL_MEDIA: Record<TvChannelId, string> = {
  studio: '/assets/aistudio/1121_13b6aa37.png',
  chart: '/assets/news/news_synth_night.jpg',
  newsdesk: '/assets/news/news_studio_console.jpg',
  backstage: '/assets/backstage/vinyl_controlroom.jpg',
};

const SHOW_MEDIA_FALLBACKS = [
  '/assets/backstage/studio_live.jpg',
  '/assets/aistudio/Maya_Youtube_for_06adae5b.png',
  '/assets/backstage/songwriter_session.jpg',
  '/assets/news/news_live_stage.jpg',
  '/assets/backstage/backstage_talk.jpg',
];

const PIN_ASPECTS = [
  'aspect-[4/5]',
  'aspect-[4/3]',
  'aspect-[3/4]',
  'aspect-[16/10]',
];

const SHOW_STATUS: Record<Show['status'], string> = {
  live: 'On Air',
  published: 'Scheduled',
  draft: 'Upcoming',
  ended: 'Replay',
};

const DIFFICULTY_BADGE: Record<GuideDifficulty, string> = {
  Beginner: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/35',
  Intermediate: 'bg-[#0EA5E9]/20 text-[#7DD3FC] border-[#38BDF8]/35',
  Advanced: 'bg-amber-500/20 text-amber-300 border-amber-400/35',
};

function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  if (mins === 0) return `${secs}s`;
  return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
}

function findMentor(guide: StudioProductionGuide, hosts: Host[]): Host | null {
  const q = guide.mentorHint.toLowerCase();
  return (
    hosts.find((h) => h.name.toLowerCase().includes(q)) ??
    hosts[Number(guide.number) % Math.max(1, hosts.length)] ??
    null
  );
}

type GuideFilter = 'all' | 'studio-guides' | 'channels' | 'shows' | 'hosts';

export function TvGuidePage({ snapshot, onNavigate, onOpenAdmin }: TvGuidePageProps) {
  const { shows, segments, hosts, tracks, live_state } = snapshot;
  const [filter, setFilter] = useState<GuideFilter>('all');
  const [topicFilter, setTopicFilter] = useState<'All' | GuideCategory>('All');
  const [difficultyFilter, setDifficultyFilter] = useState<'All' | GuideDifficulty>('All');
  const [guideSearch, setGuideSearch] = useState('');
  const [activeGuideId, setActiveGuideId] = useState<string | null>(null);
  const [expandedShowId, setExpandedShowId] = useState<string | null>(
    () => live_state.active_show_id ?? shows[0]?.id ?? null
  );

  useEffect(() => {
    updateClientSeo({
      title: 'TV & Studio Music Production Guide — Jacobi Music TV',
      description:
        'Explore 20 technical studio music production guides with gear lists, retailer links, difficulty ratings, plus all Jacobi Music TV live channels, show rundowns, and crew.',
      type: 'website',
    });
  }, []);

  const hostById = useMemo(() => new Map(hosts.map((h) => [h.id, h])), [hosts]);
  const trackById = useMemo(() => new Map(tracks.map((t) => [t.id, t])), [tracks]);

  const filteredGuides = useMemo(() => {
    const q = guideSearch.trim().toLowerCase();
    return STUDIO_PRODUCTION_GUIDES.filter((g) => {
      if (topicFilter !== 'All' && g.category !== topicFilter) return false;
      if (difficultyFilter !== 'All' && g.difficulty !== difficultyFilter) return false;
      if (!q) return true;
      const inGear = g.gear.some(
        (item) =>
          item.name.toLowerCase().includes(q) ||
          item.purpose.toLowerCase().includes(q) ||
          item.retailers.some((r) => r.label.toLowerCase().includes(q))
      );
      const inSpecs = g.technicalSpecs.some(
        (s) => s.label.toLowerCase().includes(q) || s.value.toLowerCase().includes(q)
      );
      return (
        g.title.toLowerCase().includes(q) ||
        g.subtitle.toLowerCase().includes(q) ||
        g.category.toLowerCase().includes(q) ||
        g.summary.toLowerCase().includes(q) ||
        inGear ||
        inSpecs
      );
    });
  }, [topicFilter, difficultyFilter, guideSearch]);

  const activeGuideIndex = useMemo(
    () => filteredGuides.findIndex((g) => g.id === activeGuideId),
    [filteredGuides, activeGuideId]
  );

  const activeGuide =
    activeGuideIndex >= 0
      ? filteredGuides[activeGuideIndex]
      : STUDIO_PRODUCTION_GUIDES.find((g) => g.id === activeGuideId) ?? null;

  const activeMentor = useMemo(
    () => (activeGuide ? findMentor(activeGuide, hosts) : null),
    [activeGuide, hosts]
  );

  return (
    <div className="min-h-screen bg-[#05070C] text-[#F5F5F7] flex flex-col">
      <SiteHeader active="guide" onNavigate={onNavigate} />

      <main className="flex-1 w-full flex flex-col">
        {/* Full-Bleed Hero Featuring ALL Jacobi Music TV Members Together */}
        <PageHero
          kicker="Jacobi Music TV · Studio A Guide"
          title="Studio & TV Guide"
          description="20 technical guides on how to build a studio, record, mix, and master music — alongside all live channels, shows, and our entire crew."
          imageUrl="/assets/crew/crew_table_hero.jpg"
          imageAlt="All six members of Jacobi Music TV gathered around the Studio A mixing table"
          crewHosts={hosts}
          portraitsLabel={`${hosts.length} members · ${STUDIO_PRODUCTION_GUIDES.length} studio guides`}
          onNavigate={onNavigate}
          actions={
            <>
              <button
                type="button"
                onClick={() => {
                  setFilter('studio-guides');
                  document.getElementById('studio-guides-board')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold studio-btn-amber cursor-pointer whitespace-nowrap"
              >
                <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Explore 20 Studio Guides</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/?ch=studio')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold bg-black/50 hover:bg-black/70 border border-white/[0.18] text-white backdrop-blur-md transition-colors cursor-pointer whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5 fill-current text-[#38BDF8]" aria-hidden="true" />
                <span>Watch Live TV</span>
              </button>
            </>
          }
        />

        {/* Pinterest-Style Masonry Guide Board */}
        <div className="max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-12">
          {/* Clean Single-Row Section Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-white/[0.08]">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: 'Everything' },
                  { id: 'studio-guides', label: `Studio Guides (${STUDIO_PRODUCTION_GUIDES.length})` },
                  { id: 'channels', label: `Channels (${TV_CHANNELS.length})` },
                  { id: 'shows', label: `Shows (${shows.length})` },
                  { id: 'hosts', label: `All Members (${hosts.length})` },
                ] as const
              ).map((item) => {
                const active = filter === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setFilter(item.id)}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#0EA5E9] text-[#03131F]'
                        : 'bg-[#0B1018] text-[#94A3B8] hover:text-white border border-white/[0.08]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => onNavigate('/crew')}
              className="text-xs font-semibold text-[#38BDF8] hover:text-[#7DD3FC] transition-colors cursor-pointer whitespace-nowrap"
            >
              Crew profiles &rarr;
            </button>
          </div>

          {/* ── 20 Technical Studio Music Production Guides (Pinterest Masonry) ── */}
          {(filter === 'all' || filter === 'studio-guides') && (
            <section id="studio-guides-board" className="space-y-6 scroll-mt-20">
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
                <div className="space-y-1 max-w-2xl">
                  <p className="text-xs font-semibold text-[#38BDF8]">
                    Studio A Academy · Technical Handbook
                  </p>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
                    20 Studio Music Production Guides
                  </h2>
                  <p className="text-xs sm:text-sm text-[#94A3B8] leading-relaxed">
                    Click any guide for exact technical parameters (EQ, compression, LUFS, mic angles), difficulty ratings, prerequisites, recommended gear, and direct links to music stores.
                  </p>
                </div>

                {/* Live Guide Search */}
                <div className="relative w-full lg:w-72 shrink-0">
                  <Search
                    className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={guideSearch}
                    onChange={(e) => setGuideSearch(e.target.value)}
                    placeholder="Search topic, gear, SM7B, LUFS..."
                    aria-label="Search studio production guides"
                    className="studio-input w-full rounded-lg pl-8 pr-3 py-2 text-xs"
                  />
                </div>
              </div>

              {/* Topic & Difficulty Controls */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(['All', ...GUIDE_CATEGORIES] as const).map((cat) => {
                    const active = topicFilter === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setTopicFilter(cat)}
                        className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-[#141B26] text-[#7DD3FC] border border-[#38BDF8]/50'
                            : 'bg-[#0B1018] text-[#94A3B8] hover:text-white border border-white/[0.06]'
                        }`}
                      >
                        {cat === 'All' ? `All Topics (${STUDIO_PRODUCTION_GUIDES.length})` : cat}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {(['All', 'Beginner', 'Intermediate', 'Advanced'] as const).map((lvl) => {
                    const active = difficultyFilter === lvl;
                    return (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setDifficultyFilter(lvl)}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-[#0EA5E9] text-[#03131F]'
                            : 'bg-[#0B1018] text-[#94A3B8] hover:text-white border border-white/[0.06]'
                        }`}
                      >
                        {lvl === 'All' ? 'All Levels' : lvl}
                      </button>
                    );
                  })}
                </div>
              </div>

              {filteredGuides.length === 0 ? (
                <div className="rounded-2xl bg-[#0B1018] border border-white/[0.08] p-10 text-center space-y-2">
                  <p className="text-sm font-semibold text-white">No studio guides match that filter</p>
                  <button
                    type="button"
                    onClick={() => {
                      setTopicFilter('All');
                      setDifficultyFilter('All');
                      setGuideSearch('');
                    }}
                    className="text-xs font-semibold text-[#38BDF8] hover:underline cursor-pointer"
                  >
                    Reset filters
                  </button>
                </div>
              ) : (
                <div className="columns-1 sm:columns-2 lg:columns-3 xl:columns-4 gap-4">
                  {filteredGuides.map((guide) => {
                    const mentor = findMentor(guide, hosts);
                    return (
                      <article
                        key={guide.id}
                        onClick={() => setActiveGuideId(guide.id)}
                        className="break-inside-avoid mb-4 group rounded-2xl overflow-hidden bg-[#0B1018] border border-white/[0.08] hover:border-[#38BDF8]/55 transition-all cursor-pointer flex flex-col"
                      >
                        <div className={`relative w-full ${guide.aspect} bg-[#141B26] overflow-hidden`}>
                          <img
                            src={guide.coverUrl}
                            alt={guide.title}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.04]"
                          />
                          <div
                            aria-hidden="true"
                            className="absolute inset-0 bg-gradient-to-t from-black/92 via-black/30 to-black/10"
                          />
                          <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                            <span className="px-2 py-0.5 rounded-md bg-black/65 backdrop-blur-md font-mono text-[10px] font-bold text-[#7DD3FC] tabular-nums">
                              #{guide.number}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-md border backdrop-blur-md text-[10px] font-semibold ${
                                DIFFICULTY_BADGE[guide.difficulty]
                              }`}
                            >
                              {guide.difficulty} · {guide.difficultyScore}/5
                            </span>
                          </div>
                          <div className="absolute inset-x-0 bottom-0 p-4 space-y-1">
                            <p className="text-[10px] font-semibold text-[#38BDF8] uppercase tracking-wider">
                              {guide.category}
                            </p>
                            <h3 className="font-display text-base font-bold text-white leading-snug group-hover:text-[#7DD3FC] transition-colors">
                              {guide.title}
                            </h3>
                          </div>
                        </div>

                        <div className="p-4 space-y-3">
                          <p className="text-xs text-[#94A3B8] leading-relaxed line-clamp-2">
                            {guide.subtitle}
                          </p>

                          {/* Quick Technical Preview */}
                          <div className="grid grid-cols-2 gap-1.5">
                            {guide.technicalSpecs.slice(0, 2).map((spec) => (
                              <div
                                key={spec.label}
                                className="rounded-lg bg-[#05070C] border border-white/[0.06] px-2.5 py-1.5 min-w-0"
                              >
                                <p className="text-[9px] font-mono uppercase tracking-wider text-[#64748B] truncate">
                                  {spec.label}
                                </p>
                                <p className="text-[11px] font-mono font-semibold text-[#CBD5E1] truncate">
                                  {spec.value}
                                </p>
                              </div>
                            ))}
                          </div>

                          {/* Budget + Gear Store indicator */}
                          <div className="flex items-center justify-between gap-2 text-[11px] text-[#94A3B8] tabular-nums">
                            <span className="inline-flex items-center gap-1 truncate">
                              <Wallet className="w-3 h-3 text-[#38BDF8] shrink-0" aria-hidden="true" />
                              {guide.budgetRange}
                            </span>
                            <span className="inline-flex items-center gap-1 shrink-0 text-[#CBD5E1]">
                              <ShoppingBag className="w-3 h-3 text-[#38BDF8]" aria-hidden="true" />
                              {guide.gear.length} gear picks
                            </span>
                          </div>

                          {/* Bottom Mentor + Open */}
                          <div className="pt-2.5 border-t border-white/[0.06] flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              {mentor?.avatar_url && (
                                <img
                                  src={mentor.avatar_url}
                                  alt={mentor.name}
                                  referrerPolicy="no-referrer"
                                  className="w-5 h-5 rounded-full object-cover object-top ring-1 ring-white/15 shrink-0"
                                />
                              )}
                              <span className="text-[11px] text-[#CBD5E1] truncate">
                                {guide.estimatedTime}
                              </span>
                            </div>
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#38BDF8] shrink-0">
                              <span>Read</span>
                              <ArrowRight
                                className="w-3 h-3 group-hover:translate-x-0.5 transition-transform"
                                aria-hidden="true"
                              />
                            </span>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* ── Full Team Group Photo + Individual Members Board ── */}
          {(filter === 'all' || filter === 'hosts') && hosts.length > 0 && (
            <section className="space-y-5 pt-4 border-t border-white/[0.08]">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-[#38BDF8]">Studio A Team</p>
                  <h2 className="font-display text-2xl font-bold text-white tracking-tight">
                    All Members of Jacobi Music TV
                  </h2>
                </div>
                <span className="text-xs font-mono tabular-nums text-[#94A3B8]">
                  {hosts.length} crew &amp; mentors
                </span>
              </div>

              {/* Group Photo Spotlight */}
              <div className="relative rounded-2xl overflow-hidden bg-[#0B1018] border border-white/[0.08] aspect-[16/9] sm:aspect-[21/9]">
                <img
                  src="/assets/crew/crew_table_hero.jpg"
                  alt="Group portrait of all Jacobi Music TV members collaborating in Studio A"
                  loading="lazy"
                  className="w-full h-full object-cover object-center"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent"
                />
                <div className="absolute inset-x-0 bottom-0 p-5 sm:p-8 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                  <div className="space-y-1 max-w-xl">
                    <p className="text-xs font-semibold text-[#38BDF8]">Full Crew · Studio A</p>
                    <p className="font-display text-lg sm:text-2xl font-bold text-white leading-snug">
                      Six producers, engineers, and hosts building every broadcast &amp; studio guide together
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('/crew')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-black/55 hover:bg-[#0EA5E9] hover:text-[#03131F] border border-white/[0.18] text-white backdrop-blur-md transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto"
                  >
                    <span>Meet the crew</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Individual Member Cards — Pinterest Portrait Masonry */}
              <div className="columns-1 sm:columns-2 lg:columns-3 xl:columns-6 gap-4">
                {hosts.map((host, idx) => {
                  const aspect = idx % 2 === 0 ? 'aspect-[3/4]' : 'aspect-[4/4.5]';
                  return (
                    <button
                      key={host.id}
                      type="button"
                      onClick={() => onNavigate(`/crew/${encodeURIComponent(host.slug || host.id)}`)}
                      className="break-inside-avoid mb-4 w-full group rounded-2xl overflow-hidden bg-[#0B1018] border border-white/[0.08] hover:border-[#38BDF8]/45 transition-all text-left flex flex-col cursor-pointer"
                    >
                      <div className={`relative w-full ${aspect} bg-[#141B26] overflow-hidden`}>
                        {host.avatar_url ? (
                          <img
                            src={host.avatar_url}
                            alt={host.name}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.04]"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center font-display text-4xl font-bold text-white">
                            {host.name.slice(0, 1)}
                          </div>
                        )}
                        <div
                          aria-hidden="true"
                          className="absolute inset-0 bg-gradient-to-t from-black/92 via-black/25 to-transparent"
                        />
                        <div className="absolute inset-x-0 bottom-0 p-3.5 space-y-0.5">
                          <p className="text-[10px] font-semibold text-[#38BDF8] truncate">
                            {host.show_slot || host.role}
                          </p>
                          <p className="font-display text-sm font-bold text-white leading-tight truncate">
                            {host.name}
                          </p>
                          <p className="text-[11px] text-[#CBD5E1] line-clamp-1">
                            {host.tagline || host.role}
                          </p>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Live Channels Pinterest Row */}
          {(filter === 'all' || filter === 'channels') && (
            <section className="space-y-4 pt-4 border-t border-white/[0.08]">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="font-display text-xl font-bold text-white tracking-tight">
                  Live Channels
                </h2>
                <span className="text-xs font-mono tabular-nums text-[#94A3B8]">
                  {TV_CHANNELS.length} streaming 24/7
                </span>
              </div>

              <div className="columns-1 sm:columns-2 lg:columns-4 gap-4">
                {TV_CHANNELS.map((ch, idx) => {
                  const Icon = CHANNEL_ICON[ch.id];
                  const isStudioLive = ch.id === 'studio' && live_state.is_playing;
                  const aspect = idx % 2 === 0 ? 'aspect-[4/5]' : 'aspect-[4/3]';

                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => onNavigate(`/?ch=${encodeURIComponent(ch.id)}`)}
                      className="break-inside-avoid mb-4 w-full group rounded-2xl overflow-hidden bg-[#0B1018] border border-white/[0.08] hover:border-[#38BDF8]/50 transition-all text-left flex flex-col cursor-pointer"
                    >
                      <div className={`relative w-full ${aspect} overflow-hidden bg-[#141B26]`}>
                        <img
                          src={CHANNEL_MEDIA[ch.id]}
                          alt={ch.name}
                          loading="lazy"
                          className="w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-[1.04]"
                        />
                        <div
                          aria-hidden="true"
                          className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-black/15"
                        />
                        <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                          <span className="px-2 py-0.5 rounded-md bg-black/60 backdrop-blur-md font-mono text-[10px] font-semibold text-[#7DD3FC] tabular-nums">
                            CH {ch.number}
                          </span>
                          <div className="w-8 h-8 rounded-lg bg-black/60 backdrop-blur-md group-hover:bg-[#0EA5E9] flex items-center justify-center text-white group-hover:text-[#03131F] transition-colors">
                            <Icon className="w-4 h-4" aria-hidden="true" />
                          </div>
                        </div>
                        <div className="absolute inset-x-0 bottom-0 p-4 space-y-1">
                          <h3 className="font-display text-lg font-bold text-white leading-tight">
                            {ch.name}
                          </h3>
                          <p className="text-xs text-[#CBD5E1] line-clamp-2">{ch.shortDesc}</p>
                        </div>
                      </div>
                      <div className="px-4 py-3 flex items-center justify-between text-xs font-semibold text-[#E2E8F0]">
                        <span className={isStudioLive ? 'text-emerald-400' : ''}>
                          {isStudioLive ? 'On Air Now' : 'Watch channel'}
                        </span>
                        <ArrowRight
                          className="w-3.5 h-3.5 text-[#38BDF8] group-hover:translate-x-0.5 transition-transform"
                          aria-hidden="true"
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Studio A Shows & Rundowns — Pinterest Masonry */}
          {(filter === 'all' || filter === 'shows') && (
            <section className="space-y-4 pt-4 border-t border-white/[0.08]">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="font-display text-xl font-bold text-white tracking-tight">
                  Shows &amp; Episode Rundowns
                </h2>
                <span className="text-xs font-mono tabular-nums text-[#94A3B8]">
                  {shows.length} {shows.length === 1 ? 'show' : 'shows'}
                </span>
              </div>

              {shows.length === 0 ? (
                <div className="rounded-2xl bg-[#0B1018] border border-white/[0.08] p-8 text-center text-sm text-[#94A3B8]">
                  No shows scheduled yet.
                </div>
              ) : (
                <div className="columns-1 sm:columns-2 lg:columns-3 gap-4">
                  {shows.map((show, idx) => {
                    const showSegs = segments
                      .filter((s) => s.show_id === show.id)
                      .sort((a, b) => a.sort_order - b.sort_order);
                    const totalSec = showSegs.reduce((sum, s) => sum + (s.duration || 0), 0);
                    const showPreview = showSegs.find((s) => s.script.trim())?.script ?? '';
                    const firstTrackCover = showSegs
                      .map((s) => (s.track_id ? trackById.get(s.track_id)?.cover_url : null))
                      .find(Boolean);
                    const coverSrc =
                      firstTrackCover || SHOW_MEDIA_FALLBACKS[idx % SHOW_MEDIA_FALLBACKS.length];
                    const isExpanded = expandedShowId === show.id;
                    const isCurrent = show.id === live_state.active_show_id;
                    const aspect = PIN_ASPECTS[idx % PIN_ASPECTS.length];

                    return (
                      <article
                        key={show.id}
                        className={`break-inside-avoid mb-4 rounded-2xl border overflow-hidden transition-colors bg-[#0B1018] ${
                          isCurrent ? 'border-[#38BDF8]/50' : 'border-white/[0.08]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setExpandedShowId(isExpanded ? null : show.id)}
                          className={`relative w-full ${aspect} overflow-hidden bg-[#141B26] block cursor-pointer group text-left`}
                        >
                          <img
                            src={coverSrc}
                            alt={show.title}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.04]"
                          />
                          <div
                            aria-hidden="true"
                            className="absolute inset-0 bg-gradient-to-t from-black/92 via-black/30 to-black/10"
                          />
                          <span
                            className={`absolute top-3 left-3 px-2 py-0.5 rounded-md backdrop-blur-md text-[10px] font-mono font-semibold uppercase tracking-wider ${
                              isCurrent && live_state.is_playing
                                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/35'
                                : 'bg-black/60 text-[#7DD3FC]'
                            }`}
                          >
                            {isCurrent && live_state.is_playing
                              ? 'On Air Now'
                              : SHOW_STATUS[show.status]}
                          </span>
                          <div className="absolute inset-x-0 bottom-0 p-4 space-y-1">
                            <h3 className="font-display text-lg font-bold text-white leading-snug">
                              {show.title}
                            </h3>
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono text-[#CBD5E1] tabular-nums">
                              <span className="inline-flex items-center gap-1">
                                <CalendarDays className="w-3 h-3 text-[#38BDF8]" aria-hidden="true" />
                                {show.date || 'Daily'}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Clock className="w-3 h-3 text-[#38BDF8]" aria-hidden="true" />
                                {showSegs.length} seg · {formatDuration(totalSec)}
                              </span>
                            </div>
                          </div>
                        </button>

                        <div className="p-4 space-y-3">
                          {showPreview && (
                            <p className="text-xs text-[#94A3B8] leading-relaxed line-clamp-3">
                              {showPreview}
                            </p>
                          )}

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onNavigate(`/?show=${encodeURIComponent(show.id)}`)}
                              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold studio-btn-amber cursor-pointer whitespace-nowrap"
                            >
                              <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                              <span>Tune in</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setExpandedShowId(isExpanded ? null : show.id)}
                              aria-label={isExpanded ? 'Collapse rundown' : 'Expand rundown'}
                              className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-[#141B26] hover:bg-[#1E2A3D] border border-white/[0.1] text-xs font-semibold text-[#E2E8F0] cursor-pointer whitespace-nowrap"
                            >
                              <span>Rundown</span>
                              {isExpanded ? (
                                <ChevronUp className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        </div>

                        {isExpanded && showSegs.length > 0 && (
                          <div className="border-t border-white/[0.08] divide-y divide-white/[0.06] bg-black/30 max-h-80 overflow-y-auto">
                            {showSegs.map((seg, segIdx) => {
                              const host = seg.host_id ? hostById.get(seg.host_id) : null;
                              const track = seg.track_id ? trackById.get(seg.track_id) : null;
                              return (
                                <div
                                  key={seg.id}
                                  className="px-4 py-2.5 flex items-start gap-2.5 text-xs"
                                >
                                  <span className="font-mono text-[10px] text-[#64748B] tabular-nums pt-0.5 w-5 shrink-0">
                                    {String(segIdx + 1).padStart(2, '0')}
                                  </span>
                                  <div className="min-w-0 flex-1">
                                    <p className="font-semibold text-white truncate">
                                      {track
                                        ? `${track.title} — ${track.artist}`
                                        : host?.name || 'Studio A Segment'}
                                    </p>
                                    <p className="text-[11px] text-[#94A3B8] truncate">
                                      {SEGMENT_LABELS[seg.type]}
                                      {host ? ` · ${host.name}` : ''} · {seg.duration}s
                                    </p>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          )}
        </div>
      </main>

      {/* Interactive Guide Reader Modal */}
      {activeGuide && (
        <StudioGuideModal
          guide={activeGuide}
          mentor={activeMentor}
          hasPrev={activeGuideIndex > 0}
          hasNext={activeGuideIndex >= 0 && activeGuideIndex < filteredGuides.length - 1}
          onClose={() => setActiveGuideId(null)}
          onPrev={() => {
            if (activeGuideIndex > 0) {
              setActiveGuideId(filteredGuides[activeGuideIndex - 1].id);
            }
          }}
          onNext={() => {
            if (activeGuideIndex >= 0 && activeGuideIndex < filteredGuides.length - 1) {
              setActiveGuideId(filteredGuides[activeGuideIndex + 1].id);
            }
          }}
          onOpenHost={(slug) => onNavigate(`/crew/${encodeURIComponent(slug)}`)}
        />
      )}

      <SiteFooter
        onGoHome={() => onNavigate('/')}
        onOpenChart={() => onNavigate('/chart')}
        onOpenGuide={() => onNavigate('/guide')}
        onOpenBackstage={() => onNavigate('/backstage')}
        onOpenSitemap={() => onNavigate('/sitemap')}
        onOpenAdmin={onOpenAdmin}
        onSelectNewsCategory={(cat) =>
          onNavigate(cat === 'All' ? '/news' : `/news?category=${encodeURIComponent(cat)}`)
        }
        onScrollToSection={(id) => {
          if (id === 'crew-section') onNavigate('/crew');
          else if (id === 'viewer-panel') onNavigate('/chat');
          else onNavigate('/');
        }}
      />
    </div>
  );
}
