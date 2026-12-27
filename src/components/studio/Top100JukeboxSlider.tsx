import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Check,
  ChevronLeft,
  ChevronRight,
  Disc3,
  Pause,
  Play,
  Search,
  Send,
  ThumbsUp,
} from 'lucide-react';
import type { ChartEntry, Track } from '../../types/studio';
import { useAuth } from '../../context/AuthContext';
import { formatTrackDuration } from '../../lib/seoClient';
import { studioApi } from '../../lib/studioApi';

export interface Top100JukeboxSliderProps {
  entries: ChartEntry[];
  tracksFallback?: Track[];
  votedTrackIds: Set<string>;
  votingTrackId: string | null;
  activeTrackId?: string | null;
  isPlayingAudio?: boolean;
  isSignedIn: boolean;
  voteError?: string | null;
  onPlayTrack: (track: Track) => void;
  onVoteTrack: (track: Track) => void;
  onOpenTrack: (slug: string) => void;
  onOpenChart: () => void;
  onRequireSignIn: () => void;
}

const SLIDE_INTERVAL_MS = 6500;

export function Top100JukeboxSlider({
  entries,
  tracksFallback = [],
  votedTrackIds,
  votingTrackId,
  activeTrackId = null,
  isPlayingAudio = false,
  isSignedIn,
  voteError = null,
  onPlayTrack,
  onVoteTrack,
  onOpenTrack,
  onOpenChart,
  onRequireSignIn,
}: Top100JukeboxSliderProps) {
  const { user } = useAuth();
  const prefersReducedMotion = useReducedMotion();
  const [selectedGenre, setSelectedGenre] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [autoSlide, setAutoSlide] = useState(true);
  const [isHovered, setIsHovered] = useState(false);
  const [authHint, setAuthHint] = useState(false);
  const [shoutoutText, setShoutoutText] = useState('');
  const [shoutoutSending, setShoutoutSending] = useState(false);
  const [shoutoutSent, setShoutoutSent] = useState(false);
  const [progressKey, setProgressKey] = useState(0);
  const stripRef = useRef<HTMLDivElement | null>(null);
  const slotRefs = useRef<Array<HTMLButtonElement | null>>([]);

  // Normalize entries so the jukebox still renders cleanly before /api/chart finishes
  const normalizedEntries = useMemo<ChartEntry[]>(() => {
    if (entries.length > 0) return entries;
    return tracksFallback
      .slice()
      .sort((a, b) => (b.votes || 0) - (a.votes || 0))
      .map((t, idx) => ({
        rank: idx + 1,
        prev_rank: null,
        peak_rank: idx + 1,
        weeks_on_chart: 1,
        movement: null,
        votes: t.votes || 0,
        score: t.score || 0,
        track: t,
      }));
  }, [entries, tracksFallback]);

  const genres = useMemo(() => {
    const counts = new Map<string, number>();
    for (const e of normalizedEntries) {
      const g = e.track.genre?.trim();
      if (g) counts.set(g, (counts.get(g) ?? 0) + 1);
    }
    return [
      'All',
      ...Array.from(counts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([g]) => g),
    ];
  }, [normalizedEntries]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return normalizedEntries.filter((e) => {
      if (selectedGenre !== 'All' && e.track.genre !== selectedGenre) return false;
      if (!q) return true;
      return (
        e.track.title.toLowerCase().includes(q) ||
        e.track.artist.toLowerCase().includes(q) ||
        (e.track.genre || '').toLowerCase().includes(q)
      );
    });
  }, [normalizedEntries, selectedGenre, searchQuery]);

  const totalVotes = useMemo(
    () => normalizedEntries.reduce((sum, e) => sum + (e.votes || 0), 0),
    [normalizedEntries]
  );

  useEffect(() => {
    setActiveIndex(0);
    setProgressKey((k) => k + 1);
  }, [selectedGenre, searchQuery]);

  // Smooth auto-slide to the next song in the jukebox
  useEffect(() => {
    if (!autoSlide || isHovered || prefersReducedMotion || filtered.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % filtered.length);
      setProgressKey((k) => k + 1);
    }, SLIDE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [autoSlide, isHovered, prefersReducedMotion, filtered.length]);

  // Keep bottom selector strip centered on the active track
  useEffect(() => {
    const el = slotRefs.current[activeIndex];
    const rail = stripRef.current;
    if (!el || !rail) return;
    const targetLeft = el.offsetLeft - rail.clientWidth / 2 + el.clientWidth / 2;
    rail.scrollTo({
      left: Math.max(0, targetLeft),
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    });
  }, [activeIndex, prefersReducedMotion]);

  const list = filtered.length > 0 ? filtered : normalizedEntries;
  const safeIndex = list.length > 0 ? Math.min(activeIndex, list.length - 1) : 0;

  // Compute Cover-Flow flanking offsets (-2, -1, 0, +1, +2) before any early return
  const visibleSlots = useMemo(() => {
    if (list.length === 0) return [];
    const wrap = (idx: number) => ((idx % list.length) + list.length) % list.length;
    if (list.length === 1) return [{ offset: 0, entry: list[0], index: 0 }];
    if (list.length === 2) {
      return [
        { offset: -1, entry: list[wrap(safeIndex - 1)], index: wrap(safeIndex - 1) },
        { offset: 0, entry: list[safeIndex], index: safeIndex },
      ];
    }
    const maxOffset = list.length >= 5 ? 2 : 1;
    const slots: Array<{ offset: number; entry: ChartEntry; index: number }> = [];
    for (let offset = -maxOffset; offset <= maxOffset; offset += 1) {
      const idx = wrap(safeIndex + offset);
      slots.push({ offset, entry: list[idx], index: idx });
    }
    return slots;
  }, [list, safeIndex]);

  if (normalizedEntries.length === 0) return null;

  const current = list[safeIndex];
  const hasVotedCurrent = votedTrackIds.has(current.track.id);
  const isVotingCurrent = votingTrackId === current.track.id;
  const isLoadedOnStage = activeTrackId === current.track.id;

  const wrapIndex = (idx: number) => ((idx % list.length) + list.length) % list.length;

  const selectIndex = (idx: number, pauseAuto = true) => {
    if (pauseAuto) setAutoSlide(false);
    setActiveIndex(wrapIndex(idx));
    setProgressKey((k) => k + 1);
    setShoutoutSent(false);
  };

  const step = (dir: -1 | 1) => {
    selectIndex(safeIndex + dir, true);
  };

  const handleVoteClick = (track: Track) => {
    if (!isSignedIn) {
      setAuthHint(true);
      onRequireSignIn();
      return;
    }
    setAuthHint(false);
    onVoteTrack(track);
  };

  const handleSendShoutout = async (e: React.FormEvent) => {
    e.preventDefault();
    const note = shoutoutText.trim();
    if (!note || shoutoutSending) return;
    setShoutoutSending(true);
    try {
      const formatted = `Top 100 #${current.rank} ${current.track.title} — ${note}`;
      await studioApi.postChat(user?.display_name || 'Top 100 Listener', formatted);
      setShoutoutText('');
      setShoutoutSent(true);
      window.setTimeout(() => setShoutoutSent(false), 3000);
    } catch {
      // Keep draft so user can retry
    } finally {
      setShoutoutSending(false);
    }
  };

  return (
    <section
      aria-label="Top 100 Jukebox"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onKeyDown={(e) => {
        if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
        if (e.key === 'ArrowLeft') step(-1);
        if (e.key === 'ArrowRight') step(1);
      }}
      className="jukebox-stage relative rounded-3xl overflow-hidden"
    >
      {/* Dynamic ambient backdrop tint from the currently focused album cover */}
      {current.track.cover_url && (
        <AnimatePresence mode="wait">
          <motion.img
            key={`bg-${current.track.id}`}
            src={current.track.cover_url}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.22 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.6 }}
            className="absolute inset-0 w-full h-full object-cover scale-125 blur-[72px] pointer-events-none select-none"
          />
        </AnimatePresence>
      )}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-b from-[#05070C]/55 via-[#05070C]/35 to-[#05070C]/92 pointer-events-none"
      />

      {/* Top thin light rail */}
      <div
        aria-hidden="true"
        className="relative z-10 h-px w-full bg-gradient-to-r from-transparent via-[#38BDF8]/55 to-transparent"
      />

      <div className="relative z-10 px-4 sm:px-6 pt-4 pb-4 space-y-3.5">
        {/* ── Whisper-Clean Top Bar ── */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <div className="flex items-center gap-2.5">
              <Disc3
                className={`w-4 h-4 text-[#38BDF8] ${
                  isPlayingAudio && isLoadedOnStage ? 'animate-spin' : ''
                }`}
                aria-hidden="true"
              />
              <span className="font-display text-sm sm:text-base font-bold text-white tracking-tight">
                Top 100 Jukebox
              </span>
            </div>

            <span className="font-mono text-[11px] text-[#94A3B8] tabular-nums">
              {String(safeIndex + 1).padStart(2, '0')} / {String(list.length).padStart(2, '0')}
              <span className="mx-2 text-white/20">·</span>
              {totalVotes.toLocaleString()} votes
            </span>

            {/* Minimal underline genre tabs */}
            <nav className="flex items-center gap-3 overflow-x-auto" aria-label="Filter jukebox by genre">
              {genres.map((genre) => {
                const active = selectedGenre === genre;
                return (
                  <button
                    key={genre}
                    type="button"
                    onClick={() => setSelectedGenre(genre)}
                    className={`relative pb-1 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                      active ? 'text-white' : 'text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    {genre}
                    {active && (
                      <motion.span
                        layoutId="jukebox-genre-underline"
                        className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-[#38BDF8]"
                      />
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1 lg:w-52">
              <Search
                className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Find song or artist..."
                aria-label="Search songs in Top 100 jukebox"
                className="w-full pl-8 pr-3 py-1.5 rounded-full bg-white/[0.06] hover:bg-white/[0.09] focus:bg-[#0D131F] border border-white/[0.1] focus:border-[#38BDF8]/60 text-xs text-white placeholder-[#64748B] focus:outline-none transition-colors"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                setAutoSlide((v) => !v);
                setProgressKey((k) => k + 1);
              }}
              aria-pressed={autoSlide}
              title={autoSlide ? 'Pause auto-slide' : 'Resume auto-slide'}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                autoSlide
                  ? 'bg-[#0EA5E9]/15 border-[#38BDF8]/40 text-[#7DD3FC]'
                  : 'bg-white/[0.05] border-white/[0.1] text-[#94A3B8] hover:text-white'
              }`}
            >
              {autoSlide ? (
                <Pause className="w-3 h-3" aria-hidden="true" />
              ) : (
                <Play className="w-3 h-3" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">{autoSlide ? 'Auto' : 'Manual'}</span>
            </button>

            <button
              type="button"
              onClick={onOpenChart}
              className="hidden sm:inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[11px] font-semibold text-[#E2E8F0] hover:text-[#38BDF8] bg-white/[0.05] hover:bg-white/[0.09] border border-white/[0.1] transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>Full Chart</span>
              <ArrowRight className="w-3 h-3" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* ── Centerpiece: Compact Cover-Flow Window ── */}
        <div className="relative py-2">
          {/* Left / Right floating arrow controls */}
          {list.length > 1 && (
            <>
              <button
                type="button"
                onClick={() => step(-1)}
                aria-label="Previous song"
                className="hidden sm:inline-flex absolute left-0 md:left-1 top-1/2 -translate-y-1/2 z-30 items-center justify-center w-9 h-9 rounded-full bg-black/55 hover:bg-[#0EA5E9] text-white hover:text-[#03131F] border border-white/[0.14] hover:border-[#38BDF8] backdrop-blur-md transition-all cursor-pointer shadow-lg"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => step(1)}
                aria-label="Next song"
                className="hidden sm:inline-flex absolute right-0 md:right-1 top-1/2 -translate-y-1/2 z-30 items-center justify-center w-9 h-9 rounded-full bg-black/55 hover:bg-[#0EA5E9] text-white hover:text-[#03131F] border border-white/[0.14] hover:border-[#38BDF8] backdrop-blur-md transition-all cursor-pointer shadow-lg"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </>
          )}

          {/* 3D Perspective Cover-Flow Stage */}
          <div className="jukebox-perspective relative flex items-center justify-center h-[196px] sm:h-[222px] md:h-[240px] overflow-hidden">
            {visibleSlots.map(({ offset, entry, index }) => {
              const abs = Math.abs(offset);
              const isCenter = offset === 0;
              const translateX =
                offset === 0
                  ? '0%'
                  : offset === -1
                    ? '-82%'
                    : offset === 1
                      ? '82%'
                      : offset === -2
                        ? '-148%'
                        : '148%';
              const scale = isCenter ? 1 : abs === 1 ? 0.72 : 0.54;
              const rotateY = offset === 0 ? 0 : offset < 0 ? 22 : -22;
              const opacity = isCenter ? 1 : abs === 1 ? 0.58 : 0.25;
              const zIndex = isCenter ? 20 : abs === 1 ? 10 : 5;

              return (
                <motion.div
                  key={entry.track.id}
                  initial={false}
                  animate={{
                    x: translateX,
                    scale,
                    rotateY,
                    opacity,
                  }}
                  transition={
                    prefersReducedMotion
                      ? { duration: 0 }
                      : { type: 'spring', stiffness: 260, damping: 28, mass: 0.9 }
                  }
                  style={{ zIndex }}
                  className={`absolute flex items-center justify-center ${
                    abs === 2 ? 'hidden lg:flex' : 'flex'
                  }`}
                >
                  {/* Peeking grooved vinyl disc ONLY behind the center spotlight song */}
                  {isCenter && (
                    <motion.div
                      aria-hidden="true"
                      initial={prefersReducedMotion ? false : { x: 0, opacity: 0.6 }}
                      animate={{ x: 40, opacity: 1 }}
                      transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
                      className={`hidden sm:block absolute w-[178px] h-[178px] md:w-[198px] md:h-[198px] rounded-full jukebox-vinyl border border-white/[0.12] shadow-2xl pointer-events-none ${
                        isLoadedOnStage && isPlayingAudio ? 'jukebox-spin-slow' : ''
                      }`}
                    />
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      if (isCenter) {
                        onOpenTrack(entry.track.slug || entry.track.id);
                      } else {
                        selectIndex(index, true);
                      }
                    }}
                    aria-label={
                      isCenter
                        ? `Open ${entry.track.title} by ${entry.track.artist}`
                        : `Focus #${entry.rank} ${entry.track.title}`
                    }
                    className={`relative group rounded-2xl overflow-hidden bg-[#0E1420] cursor-pointer focus:outline-none ${
                      isCenter
                        ? 'w-[172px] h-[172px] sm:w-[192px] sm:h-[192px] md:w-[210px] md:h-[210px] ring-1 ring-white/20 shadow-[0_22px_50px_-14px_rgba(0,0,0,0.92),0_0_40px_-18px_rgba(56,189,248,0.55)]'
                        : 'w-[164px] h-[164px] sm:w-[180px] sm:h-[180px] md:w-[196px] md:h-[196px] ring-1 ring-white/10 shadow-xl'
                    }`}
                  >
                    {entry.track.cover_url ? (
                      <img
                        src={entry.track.cover_url}
                        alt={entry.track.title}
                        referrerPolicy="no-referrer"
                        className={`w-full h-full object-cover object-top transition-transform duration-500 ${
                          isCenter ? 'group-hover:scale-[1.03]' : 'group-hover:scale-[1.05]'
                        }`}
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#0EA5E9]/30 to-[#0B1018]">
                        <Disc3 className="w-12 h-12 text-[#38BDF8]" aria-hidden="true" />
                      </div>
                    )}

                    {/* Subtle glass gradient sheen */}
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-tr from-black/35 via-transparent to-white/[0.08] pointer-events-none"
                    />

                    {/* Crisp Rank Badge */}
                    <span
                      className={`absolute top-3 left-3 px-2.5 py-1 rounded-full backdrop-blur-md font-mono text-xs font-bold tabular-nums shadow-md ${
                        entry.rank === 1
                          ? 'bg-[#F59E0B] text-[#1A1102]'
                          : isCenter
                            ? 'bg-black/70 text-[#7DD3FC] ring-1 ring-[#38BDF8]/40'
                            : 'bg-black/65 text-white/90'
                      }`}
                    >
                      #{String(entry.rank).padStart(2, '0')}
                    </span>

                    {/* Live Movement Pill (Top Right on center sleeve) */}
                    {isCenter && (
                      <span
                        className={`absolute top-3 right-3 inline-flex items-center gap-0.5 px-2.5 py-1 rounded-full backdrop-blur-md font-mono text-[11px] font-bold tabular-nums ${
                          entry.movement === null
                            ? 'bg-[#0EA5E9]/25 text-[#7DD3FC] ring-1 ring-[#38BDF8]/40'
                            : entry.movement > 0
                              ? 'bg-emerald-500/25 text-emerald-300 ring-1 ring-emerald-400/40'
                              : entry.movement < 0
                                ? 'bg-amber-500/25 text-amber-300 ring-1 ring-amber-400/40'
                                : 'bg-black/60 text-[#CBD5E1]'
                        }`}
                      >
                        {entry.movement === null ? (
                          'NEW'
                        ) : entry.movement > 0 ? (
                          <>
                            <ArrowUp className="w-3 h-3" aria-hidden="true" />
                            {entry.movement}
                          </>
                        ) : entry.movement < 0 ? (
                          <>
                            <ArrowDown className="w-3 h-3" aria-hidden="true" />
                            {Math.abs(entry.movement)}
                          </>
                        ) : (
                          '—'
                        )}
                      </span>
                    )}

                    {/* Animated EQ overlay while playing */}
                    {isCenter && isLoadedOnStage && isPlayingAudio && (
                      <div
                        aria-hidden="true"
                        className="absolute bottom-3 right-3 flex items-end gap-0.5 h-5 px-2 py-1 rounded-full bg-black/75 backdrop-blur-md ring-1 ring-[#38BDF8]/40"
                      >
                        {[0, 0.2, 0.38, 0.12].map((delay, i) => (
                          <span
                            key={i}
                            className="w-0.5 h-full bg-[#38BDF8] rounded-full jukebox-eq-bar"
                            style={{ animationDelay: `${delay}s` }}
                          />
                        ))}
                      </div>
                    )}
                  </button>
                </motion.div>
              );
            })}
          </div>

          {/* Glass reflection shadow line beneath the vinyl window */}
          <div
            aria-hidden="true"
            className="mx-auto max-w-md h-px bg-gradient-to-r from-transparent via-[#38BDF8]/35 to-transparent"
          />
        </div>

        {/* ── Focused Single-Song Spotlight Console ── */}
        <div className="max-w-xl mx-auto text-center space-y-2.5">
          <AnimatePresence mode="wait">
            <motion.div
              key={current.track.id}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              className="space-y-0.5"
            >
              <p className="text-[11px] font-mono font-medium text-[#7DD3FC] uppercase tracking-wider">
                {current.track.genre || 'Top 100'}
                <span className="mx-2 text-white/25">·</span>
                Peak #{current.peak_rank}
                <span className="mx-2 text-white/25">·</span>
                {formatTrackDuration(current.track.duration)}
              </p>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-white tracking-tight leading-tight text-balance">
                {current.track.title}
              </h2>
              <p className="text-xs sm:text-sm text-[#CBD5E1]">{current.track.artist}</p>
            </motion.div>
          </AnimatePresence>

          {/* Primary Play + Live Vote Row */}
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => step(-1)}
              aria-label="Previous song"
              className="sm:hidden inline-flex items-center justify-center w-9 h-9 rounded-full bg-white/[0.06] border border-white/[0.12] text-white cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => onPlayTrack(current.track)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold studio-btn-amber cursor-pointer whitespace-nowrap shadow-[0_0_24px_-8px_rgba(14,165,233,0.7)]"
            >
              <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
              <span>{isLoadedOnStage && isPlayingAudio ? 'Now Playing' : 'Play Song'}</span>
            </button>

            <button
              type="button"
              disabled={isVotingCurrent}
              onClick={() => handleVoteClick(current.track)}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold border transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap active:scale-95 ${
                hasVotedCurrent
                  ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300 shadow-[0_0_20px_-8px_rgba(16,185,129,0.6)]'
                  : 'bg-white/[0.07] hover:bg-[#0EA5E9]/20 border-white/[0.16] hover:border-[#38BDF8]/50 text-white'
              }`}
            >
              {hasVotedCurrent ? (
                <Check className="w-4 h-4" aria-hidden="true" />
              ) : (
                <ThumbsUp className="w-4 h-4 text-[#38BDF8]" aria-hidden="true" />
              )}
              <span className="font-mono tabular-nums">
                {hasVotedCurrent ? 'Voted' : 'Vote Up'} · {current.votes}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onOpenTrack(current.track.slug || current.track.id)}
              className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full text-xs font-semibold text-[#CBD5E1] hover:text-white bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.1] transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>Track Page</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => step(1)}
              aria-label="Next song"
              className="sm:hidden inline-flex items-center justify-center w-10 h-10 rounded-full bg-white/[0.06] border border-white/[0.12] text-white cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Slim auto-slide progress track */}
          <div className="mx-auto max-w-xs h-[2px] rounded-full bg-white/[0.08] overflow-hidden">
            {autoSlide && !isHovered && !prefersReducedMotion && list.length > 1 ? (
              <div
                key={progressKey}
                className="h-full w-full bg-gradient-to-r from-[#0EA5E9] to-[#7DD3FC] jukebox-progress-bar"
              />
            ) : (
              <div className="h-full w-0 bg-[#38BDF8]" />
            )}
          </div>

          {/* Write a live shoutout / vote note for the focused track */}
          <form
            onSubmit={handleSendShoutout}
            className="mx-auto max-w-md flex items-center gap-2 rounded-full bg-white/[0.05] border border-white/[0.1] focus-within:border-[#38BDF8]/55 pl-4 pr-1.5 py-1.5 transition-colors"
          >
            <input
              type="text"
              value={shoutoutText}
              onChange={(e) => setShoutoutText(e.target.value)}
              maxLength={180}
              placeholder={
                shoutoutSent
                  ? 'Shoutout sent to Live Chat!'
                  : `Write a shoutout for "${current.track.title}"...`
              }
              aria-label="Write a shoutout for the selected track"
              className="flex-1 min-w-0 bg-transparent text-xs text-white placeholder-[#64748B] focus:outline-none"
            />
            <button
              type="submit"
              disabled={!shoutoutText.trim() || shoutoutSending}
              aria-label="Send shoutout to live chat"
              className={`inline-flex items-center justify-center w-8 h-8 rounded-full transition-colors cursor-pointer disabled:opacity-35 shrink-0 ${
                shoutoutSent
                  ? 'bg-emerald-500 text-[#02190F]'
                  : 'bg-[#0EA5E9] hover:bg-[#38BDF8] text-[#03131F]'
              }`}
            >
              {shoutoutSent ? <Check className="w-3.5 h-3.5" /> : <Send className="w-3.5 h-3.5" />}
            </button>
          </form>

          {(voteError || authHint) && (
            <div className="inline-flex flex-wrap items-center justify-center gap-2 rounded-full bg-amber-500/12 border border-amber-400/35 px-4 py-1.5 text-xs text-amber-200">
              <span>{voteError || 'Sign in with a free account to vote tracks up the Top 100.'}</span>
              {!isSignedIn && (
                <button
                  type="button"
                  onClick={onRequireSignIn}
                  className="font-semibold text-[#7DD3FC] hover:underline cursor-pointer"
                >
                  Sign in
                </button>
              )}
            </div>
          )}
        </div>

        {/* ── Bottom Jukebox Selector Strip ("Rubrikker") ── */}
        <div
          ref={stripRef}
          className="flex items-center gap-2 overflow-x-auto pt-2 pb-1 scroll-smooth snap-x"
        >
          {list.slice(0, 30).map((entry, idx) => {
            const isActive = idx === safeIndex;
            const voted = votedTrackIds.has(entry.track.id);
            return (
              <button
                key={entry.track.id}
                ref={(el) => {
                  slotRefs.current[idx] = el;
                }}
                type="button"
                onClick={() => selectIndex(idx, true)}
                className={`snap-center shrink-0 flex items-center gap-2 pl-1.5 pr-2.5 py-1.5 rounded-xl border transition-all cursor-pointer text-left ${
                  isActive
                    ? 'bg-[#0EA5E9]/16 border-[#38BDF8]/55 shadow-[0_0_16px_-8px_rgba(56,189,248,0.65)]'
                    : 'bg-white/[0.03] hover:bg-white/[0.07] border-white/[0.07] opacity-80 hover:opacity-100'
                }`}
              >
                <span
                  className={`font-mono text-[10px] font-bold tabular-nums w-4 text-center shrink-0 ${
                    entry.rank === 1
                      ? 'text-[#F59E0B]'
                      : isActive
                        ? 'text-[#7DD3FC]'
                        : 'text-[#64748B]'
                  }`}
                >
                  {String(entry.rank).padStart(2, '0')}
                </span>
                <div className="w-7 h-7 rounded-md overflow-hidden bg-[#141B26] shrink-0">
                  {entry.track.cover_url ? (
                    <img
                      src={entry.track.cover_url}
                      alt=""
                      aria-hidden="true"
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-top"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <Disc3 className="w-3 h-3 text-[#64748B]" aria-hidden="true" />
                    </div>
                  )}
                </div>
                <div className="w-24 min-w-0">
                  <p className="text-[11px] font-semibold text-white truncate leading-tight">
                    {entry.track.title}
                  </p>
                  <p className="text-[10px] text-[#94A3B8] truncate">{entry.track.artist}</p>
                </div>
                <span
                  className={`inline-flex items-center gap-0.5 font-mono text-[10px] font-bold tabular-nums shrink-0 ${
                    voted ? 'text-emerald-400' : 'text-[#94A3B8]'
                  }`}
                >
                  {voted ? <Check className="w-2.5 h-2.5" /> : <ArrowUp className="w-2.5 h-2.5 text-[#38BDF8]" />}
                  {entry.votes}
                </span>
              </button>
            );
          })}
        </div>

        {/* Empty search fallback notice */}
        {filtered.length === 0 && searchQuery.trim() && (
          <p className="text-center text-xs text-[#94A3B8]">
            No tracks match “{searchQuery}”. Showing all Top 100 tracks.
          </p>
        )}
      </div>
    </section>
  );
}
