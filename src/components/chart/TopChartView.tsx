import { useCallback, useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  LogIn,
  LogOut,
  Minus,
  RefreshCw,
  Search,
  Sparkles,
  Trophy,
} from 'lucide-react';
import type { ChartEntry, ChartResponse, Host, Track } from '../../types/studio';
import { useAuth } from '../../context/AuthContext';
import { formatTrackDuration, updateClientSeo } from '../../lib/seoClient';
import { studioApi } from '../../lib/studioApi';
import { SiteFooter } from '../SiteFooter';
import { SiteHeader } from '../SiteHeader';
import { PageHero } from '../PageHero';
import { Top100JukeboxSlider } from '../studio/Top100JukeboxSlider';

interface TopChartViewProps {
  hosts?: Host[];
  tracks?: Track[];
  onBackToStudio: () => void;
  onOpenTrack: (slug: string) => void;
  onOpenAdmin: () => void;
  onOpenBackstage?: () => void;
  onNavigate?: (path: string) => void;
  embedded?: boolean;
}

export function TopChartView({
  hosts = [],
  tracks = [],
  onBackToStudio,
  onOpenTrack,
  onOpenAdmin,
  onOpenBackstage,
  onNavigate,
  embedded = false,
}: TopChartViewProps) {
  const { user, firebaseUser, token: authToken, logout } = useAuth();
  const [chart, setChart] = useState<ChartResponse | null>(null);
  const [selectedWeek, setSelectedWeek] = useState<string>('live');
  const [selectedGenre, setSelectedGenre] = useState<string>('All');
  const [search, setSearch] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [voteError, setVoteError] = useState<string | null>(null);
  const [votingTrackId, setVotingTrackId] = useState<string | null>(null);

  const loadChart = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await studioApi.getChart(
        {
          week: selectedWeek,
          genre: selectedGenre,
          search,
          limit: 100,
        },
        authToken
      );
      setChart(data);

      const leader = data.entries[0];
      if (!embedded) {
        updateClientSeo({
          title: `Top 100 Music Chart (${data.week_id}) — Jacobi Music TV`,
          description: leader
            ? `Vote on the Jacobi Music TV Top 100 Chart (${data.week_id}). Currently #1: ${leader.track.title} by ${leader.track.artist}.`
            : `Vote on the official Jacobi Music TV Top 100 Music Chart.`,
          jsonLd: {
            '@context': 'https://schema.org',
            '@type': 'ItemList',
            name: `Jacobi Music TV Top 100 Chart — ${data.week_id}`,
            numberOfItems: data.entries.length,
            itemListElement: data.entries.map((entry) => ({
              '@type': 'ListItem',
              position: entry.rank,
              url: `${window.location.origin}/track/${entry.track.slug}`,
              item: {
                '@type': 'MusicRecording',
                name: entry.track.title,
                byArtist: { '@type': 'MusicGroup', name: entry.track.artist },
                genre: entry.track.genre,
              },
            })),
          },
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load the Top 100 chart.');
    } finally {
      setLoading(false);
    }
  }, [embedded, authToken, search, selectedGenre, selectedWeek]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadChart();
    }, search ? 200 : 0);
    return () => window.clearTimeout(timer);
  }, [loadChart, search]);

  const handleVote = async (entry: ChartEntry) => {
    setVoteError(null);
    if (!user || !authToken) {
      const target = '/signup';
      if (onNavigate) onNavigate(target);
      else window.location.assign(target);
      return;
    }

    setVotingTrackId(entry.track.id);
    try {
      const freshToken = firebaseUser ? await firebaseUser.getIdToken() : authToken;
      const res = await studioApi.voteTrack(entry.track.id, freshToken);
      setChart((prev) => {
        if (!prev) return prev;
        const nextEntries = prev.entries
          .map((item) =>
            item.track.id === entry.track.id
              ? { ...item, votes: res.track.votes, score: res.track.score, track: res.track }
              : item
          )
          .sort((a, b) =>
            selectedWeek === 'live'
              ? b.votes - a.votes || a.track.created_at.localeCompare(b.track.created_at)
              : a.rank - b.rank
          )
          .map((item, idx) =>
            selectedWeek === 'live'
              ? {
                  ...item,
                  rank: idx + 1,
                  peak_rank: Math.min(item.peak_rank, idx + 1),
                  movement: item.prev_rank !== null ? item.prev_rank - (idx + 1) : null,
                }
              : item
          );
        return {
          ...prev,
          entries: nextEntries,
          voted_track_ids: res.voted_track_ids,
        };
      });
    } catch (err) {
      setVoteError(err instanceof Error ? err.message : 'Could not record your vote.');
    } finally {
      setVotingTrackId(null);
    }
  };

  const leader = chart?.entries[0] ?? null;
  const votedSet = new Set(chart?.voted_track_ids ?? []);
  const isHistorical = selectedWeek !== 'live';

  const chartContent = (
    <section id="top-chart-section" className={embedded ? 'pt-8 border-t border-white/[0.1] space-y-6 scroll-mt-20' : 'space-y-6'}>
        {/* Modern High-Tech Jukebox Slider */}
        {chart && chart.entries.length > 0 && (
          <Top100JukeboxSlider
            entries={chart.entries}
            votedTrackIds={votedSet}
            votingTrackId={votingTrackId}
            isSignedIn={Boolean(user && authToken)}
            voteError={voteError}
            onPlayTrack={(track) => onOpenTrack(track.slug || track.id)}
            onVoteTrack={(track) => {
              const matched = chart.entries.find((e) => e.track.id === track.id);
              if (matched) void handleVote(matched);
            }}
            onOpenTrack={onOpenTrack}
            onOpenChart={() => {
              document.getElementById('top-chart-list')?.scrollIntoView({ behavior: 'smooth' });
            }}
            onRequireSignIn={() => {
              const target = '/signup';
              if (onNavigate) onNavigate(target);
              else window.location.assign(target);
            }}
          />
        )}

        {/* Hero Spotlight */}
        <section className="relative overflow-hidden rounded-2xl bg-[#0B1018] border border-white/[0.08]">
          {leader?.track.cover_url && (
            <div
              className="absolute inset-0 bg-cover bg-center opacity-25 blur-3xl scale-110 pointer-events-none"
              style={{ backgroundImage: `url(${leader.track.cover_url})` }}
              aria-hidden="true"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-r from-[#000000]/90 via-[#0A0A0C]/75 to-transparent pointer-events-none" />

          <div className="relative p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                <span className="inline-flex items-center gap-1.5 text-[#0EA5E9]">
                  <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{isHistorical ? `Archive · ${selectedWeek}` : `Live Ranking · ${chart?.week_id || ''}`}</span>
                </span>
                <span className="text-white/25">·</span>
                <span className="text-[#A1A1A6] font-mono tabular-nums">
                  {chart?.total_tracks ?? 0} tracks
                </span>
              </div>

              {embedded ? (
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight leading-tight">
                  Jacobi Music TV Top 100
                </h2>
              ) : (
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight leading-tight">
                  This Week&apos;s #1 Spotlight
                </h2>
              )}
              <p className="text-sm text-[#A1A1A6] leading-relaxed">
                Listener-powered music chart verified with Google Sign-In. Each account gets one vote per track, with weekly rankings calculated for rank, previous rank, peak position, and weeks on chart.
              </p>

              <div className="pt-2 flex flex-wrap items-center gap-3">
                {leader && (
                  <button
                    type="button"
                    onClick={() => onOpenTrack(leader.track.slug)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-white text-black hover:bg-[#E5E5EA] transition-colors cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#0EA5E9]" aria-hidden="true" />
                    <span>#1 {leader.track.title} — {leader.track.artist}</span>
                  </button>
                )}
                {embedded && (
                  user ? (
                    <button
                      type="button"
                      onClick={() => void logout()}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-[#1C1C1E] hover:bg-[#2C2C30] border border-white/[0.1] text-[#F5F5F7] cursor-pointer"
                      title={user.email || 'Signed in'}
                    >
                      <LogOut className="w-3.5 h-3.5 text-[#0EA5E9]" aria-hidden="true" />
                      <span>{user.display_name.split(' ')[0] || 'Account'}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        if (onNavigate) onNavigate('/signup');
                        else window.location.assign('/signup');
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold studio-btn-amber cursor-pointer"
                    >
                      <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Sign in to Vote</span>
                    </button>
                  )
                )}
                {!embedded && !user && (
                  <button
                    type="button"
                    onClick={() => {
                      if (onNavigate) onNavigate('/signup');
                      else window.location.assign('/signup');
                    }}
                    className="text-xs font-semibold text-[#0EA5E9] hover:underline cursor-pointer"
                  >
                    Sign up or sign in to vote
                  </button>
                )}
              </div>
            </div>

            {leader?.track.cover_url && (
              <button
                type="button"
                onClick={() => onOpenTrack(leader.track.slug)}
                className="w-36 h-36 sm:w-44 sm:h-44 rounded-2xl overflow-hidden border border-white/[0.14] shadow-2xl shrink-0 self-start md:self-center cursor-pointer group"
              >
                <img
                  src={leader.track.cover_url}
                  alt={leader.track.title}
                  className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300"
                />
              </button>
            )}
          </div>
        </section>

        {/* Controls Bar: Week Selector + Genre Filter + Search */}
        <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Select chart week"
              value={selectedWeek}
              onChange={(e) => setSelectedWeek(e.target.value)}
              className="studio-input rounded-lg px-3 py-2 text-xs font-semibold cursor-pointer"
            >
              <option value="live">Live ({chart?.current_week_id || 'Current Week'})</option>
              {(chart?.available_weeks ?? []).map((w) => (
                <option key={w.week_id} value={w.week_id}>
                  {w.week_id} · {w.leader_artist ? `#1 ${w.leader_artist}` : `${w.total_tracks} tracks`}
                </option>
              ))}
            </select>

            <div className="flex flex-wrap items-center gap-1.5">
              {['All', ...(chart?.genres ?? [])].map((genre) => {
                const active = selectedGenre === genre;
                return (
                  <button
                    key={genre}
                    type="button"
                    onClick={() => setSelectedGenre(genre)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#0EA5E9] text-[#03131F]'
                        : 'bg-[#141416] text-[#A1A1A6] hover:text-white hover:bg-[#1C1C1E] border border-white/[0.08]'
                    }`}
                  >
                    {genre}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="relative w-full lg:w-64 shrink-0">
            <Search
              className="w-3.5 h-3.5 text-[#8E8E93] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search track or artist..."
              className="w-full studio-input rounded-lg pl-9 pr-3 py-2 text-xs"
            />
          </div>
        </section>

        {voteError && (
          <div className="rounded-xl bg-[#0EA5E9]/15 border border-[#0EA5E9]/35 px-4 py-2.5 text-xs text-[#7DD3FC]">
            {voteError}
          </div>
        )}

        {/* Ranked Track List */}
        <section id="top-chart-list" className="rounded-2xl bg-[#0B1018] border border-white/[0.08] overflow-hidden scroll-mt-20">
          <div className="hidden md:grid grid-cols-[56px_72px_1fr_84px_76px_76px_76px_112px] items-center gap-3 px-4 py-3 border-b border-white/[0.08] text-[11px] font-semibold text-[#8E8E93] uppercase tracking-wider">
            <span className="text-center">#</span>
            <span className="text-center">Move</span>
            <span>Track</span>
            <span className="text-center">Prev</span>
            <span className="text-center">Peak</span>
            <span className="text-center">Weeks</span>
            <span className="text-right">Time</span>
            <span className="text-right pr-1">Vote</span>
          </div>

          {loading && !chart ? (
            <div className="py-16 flex flex-col items-center justify-center gap-3 text-sm text-[#98989D]">
              <RefreshCw className="w-5 h-5 animate-spin text-[#0EA5E9]" />
              <span>Loading Top 100 rankings...</span>
            </div>
          ) : error ? (
            <div className="py-12 px-6 text-center space-y-3">
              <p className="text-sm text-[#7DD3FC]">{error}</p>
              <button
                type="button"
                onClick={() => void loadChart()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold studio-btn-amber cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Retry</span>
              </button>
            </div>
          ) : chart && chart.entries.length === 0 ? (
            <div className="py-14 px-6 text-center text-sm text-[#98989D]">
              No tracks match your current filter.
            </div>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {(chart?.entries ?? []).map((entry) => {
                const hasVoted = votedSet.has(entry.track.id);
                const isVoting = votingTrackId === entry.track.id;

                return (
                  <div
                    key={entry.track.id}
                    className="grid grid-cols-[40px_1fr_auto] md:grid-cols-[56px_72px_1fr_84px_76px_76px_76px_112px] items-center gap-3 px-3 sm:px-4 py-3 hover:bg-white/[0.04] transition-colors"
                  >
                    {/* Rank */}
                    <span
                      className={`font-display text-base sm:text-lg font-bold text-center tabular-nums ${
                        entry.rank === 1 ? 'text-[#0EA5E9]' : 'text-[#F5F5F7]'
                      }`}
                    >
                      {entry.rank}
                    </span>

                    {/* Movement (desktop) */}
                    <div className="hidden md:flex items-center justify-center">
                      {entry.movement === null ? (
                        <span className="text-[11px] font-bold tracking-wider text-[#0EA5E9]">
                          NEW
                        </span>
                      ) : entry.movement > 0 ? (
                        <span className="inline-flex items-center gap-0.5 text-xs font-mono font-semibold text-emerald-400 tabular-nums">
                          <ArrowUp className="w-3 h-3" aria-hidden="true" />
                          {entry.movement}
                        </span>
                      ) : entry.movement < 0 ? (
                        <span className="inline-flex items-center gap-0.5 text-xs font-mono font-semibold text-[#0EA5E9] tabular-nums">
                          <ArrowDown className="w-3 h-3" aria-hidden="true" />
                          {Math.abs(entry.movement)}
                        </span>
                      ) : (
                        <Minus className="w-3.5 h-3.5 text-[#6E6E73]" aria-hidden="true" />
                      )}
                    </div>

                    {/* Track Artwork + Metadata */}
                    <button
                      type="button"
                      onClick={() => onOpenTrack(entry.track.slug)}
                      className="flex items-center gap-3 min-w-0 text-left cursor-pointer group"
                    >
                      <div className="w-11 h-11 rounded-lg overflow-hidden bg-[#1C1C1E] border border-white/[0.08] shrink-0">
                        {entry.track.cover_url ? (
                          <img
                            src={entry.track.cover_url}
                            alt={entry.track.title}
                            className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform"
                          />
                        ) : (
                          <div className="w-full h-full bg-gradient-to-br from-[#0EA5E9]/60 to-[#141416]" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="font-display text-sm font-semibold text-white group-hover:text-[#0EA5E9] transition-colors truncate">
                          {entry.track.title}
                        </p>
                        <p className="text-xs text-[#98989D] truncate">
                          {entry.track.artist}
                          <span className="text-white/25 mx-1.5">·</span>
                          <span>{entry.track.genre}</span>
                        </p>
                      </div>
                    </button>

                    {/* Prev / Peak / Weeks / Duration */}
                    <span className="hidden md:block text-center text-xs font-mono tabular-nums text-[#98989D]">
                      {entry.prev_rank ?? '—'}
                    </span>
                    <span className="hidden md:block text-center text-xs font-mono tabular-nums text-[#F5F5F7]">
                      #{entry.peak_rank}
                    </span>
                    <span className="hidden md:block text-center text-xs font-mono tabular-nums text-[#98989D]">
                      {entry.weeks_on_chart}w
                    </span>
                    <span className="hidden md:block text-right text-xs font-mono tabular-nums text-[#8E8E93]">
                      {formatTrackDuration(entry.track.duration)}
                    </span>

                    {/* Vote Button */}
                    <div className="flex justify-end">
                      <button
                        type="button"
                        disabled={isVoting || isHistorical}
                        onClick={() => void handleVote(entry)}
                        title={
                          isHistorical
                            ? 'Switch to Live view to vote'
                            : hasVoted
                              ? 'Remove your vote'
                              : 'Vote for this track (1 vote per user per track)'
                        }
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
                          hasVoted
                            ? 'bg-[#0EA5E9] text-[#03131F] hover:bg-[#0284C7]'
                            : 'bg-[#1C1C1E] text-[#F5F5F7] hover:bg-[#2C2C30] border border-white/[0.1]'
                        }`}
                      >
                        {hasVoted ? (
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        <span className="font-mono tabular-nums">{entry.votes}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
    </section>
  );

  if (embedded) {
    return chartContent;
  }

  const goTo = onNavigate ?? ((path: string) => {
    if (path === '/') onBackToStudio();
    else if (path === '/backstage' && onOpenBackstage) onOpenBackstage();
    else window.location.assign(path);
  });

  const artistPortraits = (chart?.entries ?? [])
    .slice(0, 3)
    .map((e) => ({
      id: `chart-art-${e.track.id}`,
      name: `${e.track.artist} — #${e.rank}`,
      imageUrl: e.track.cover_url,
      href: `/track/${encodeURIComponent(e.track.slug || e.track.id)}`,
    }));

  const fallbackPortraits =
    artistPortraits.length > 0
      ? artistPortraits
      : tracks.slice(0, 3).map((t) => ({
          id: `trk-${t.id}`,
          name: t.artist,
          imageUrl: t.cover_url,
          href: `/track/${encodeURIComponent(t.slug || t.id)}`,
        }));

  return (
    <div className="min-h-screen bg-[#05070C] text-[#F1F5F9] flex flex-col">
      <SiteHeader active="chart" onNavigate={goTo} />
      <main className="flex-1 w-full flex flex-col">
        <PageHero
          kicker={isHistorical ? `Archive · ${selectedWeek}` : `CH 02 · Top 100 Chart`}
          title="Top 100"
          description={
            leader
              ? `Vote for this week's #1. Currently leading: ${leader.track.title} by ${leader.track.artist}.`
              : 'Listener-powered weekly music countdown curated by our Studio A crew and community.'
          }
          imageUrl="/assets/news/news_synth_night.jpg"
          imageAlt="Live Top 100 music session at Jacobi Music TV"
          crewHosts={hosts}
          extraPortraits={fallbackPortraits}
          portraitsLabel={`${chart?.total_tracks ?? tracks.length} tracks ranked`}
          onNavigate={goTo}
          actions={
            <>
              <button
                type="button"
                onClick={() =>
                  document.getElementById('top-chart-list')?.scrollIntoView({ behavior: 'smooth' })
                }
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold studio-btn-amber cursor-pointer whitespace-nowrap"
              >
                <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Vote Rankings</span>
              </button>
              {leader && (
                <button
                  type="button"
                  onClick={() => onOpenTrack(leader.track.slug)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold bg-black/50 hover:bg-black/70 border border-white/[0.18] text-white backdrop-blur-md transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#38BDF8]" aria-hidden="true" />
                  <span>#1 {leader.track.title}</span>
                </button>
              )}
            </>
          }
        />

        <div className="max-w-[1360px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
          {chartContent}
        </div>
      </main>
      <SiteFooter
        onGoHome={onBackToStudio}
        onOpenChart={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        onOpenBackstage={onOpenBackstage}
        onOpenSitemap={() => goTo('/sitemap')}
        onOpenAdmin={onOpenAdmin}
        onSelectNewsCategory={(cat) =>
          goTo(cat === 'All' ? '/news' : `/news?category=${encodeURIComponent(cat)}`)
        }
        onScrollToSection={(id) => {
          if (id === 'crew-section') goTo('/crew');
          else if (id === 'viewer-panel') goTo('/chat');
          else goTo('/');
        }}
      />
    </div>
  );
}
