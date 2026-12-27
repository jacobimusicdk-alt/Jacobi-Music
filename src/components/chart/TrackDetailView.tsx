import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowUp,
  Check,
  ExternalLink,
  LogIn,
  RefreshCw,
  Share2,
  Trophy,
} from 'lucide-react';
import type { TrackDetailResponse } from '../../types/studio';
import { useAuth } from '../../context/AuthContext';
import { formatTrackDuration, updateClientSeo } from '../../lib/seoClient';
import { studioApi } from '../../lib/studioApi';
import { JacobiLogo } from '../JacobiLogo';
import { PlatformLogo } from '../PlatformLogo';
import { SiteFooter } from '../SiteFooter';

interface TrackDetailViewProps {
  slug: string;
  onBackToChart: () => void;
  onBackToStudio: () => void;
  onOpenTrack: (slug: string) => void;
  onOpenAdmin?: () => void;
  onOpenBackstage?: () => void;
  onNavigate?: (path: string) => void;
}

function isSafeExternalUrl(url: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function TrackDetailView({
  slug,
  onBackToChart,
  onBackToStudio,
  onOpenTrack,
  onOpenAdmin,
  onOpenBackstage,
  onNavigate,
}: TrackDetailViewProps) {
  const { user, firebaseUser, token: authToken } = useAuth();
  const [detail, setDetail] = useState<TrackDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [voteError, setVoteError] = useState<string | null>(null);
  const [voting, setVoting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [lyricsCopied, setLyricsCopied] = useState(false);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await studioApi.getTrackDetailBySlug(slug, authToken);
      setDetail(data);
      const rankLabel = data.rank ? `#${data.rank}` : 'Unranked';
      updateClientSeo({
        title: `${data.track.title} — ${data.track.artist} (${rankLabel}) | Jacobi Music TV`,
        description: `${data.track.title} by ${data.track.artist} is currently ${rankLabel} on the Jacobi Music TV Top 100 Chart with ${data.votes} votes.`,
        jsonLd: {
          '@context': 'https://schema.org',
          '@type': 'MusicRecording',
          name: data.track.title,
          url: `${window.location.origin}/track/${data.track.slug}`,
          genre: data.track.genre,
          byArtist: { '@type': 'MusicGroup', name: data.track.artist },
          interactionStatistic: {
            '@type': 'InteractionCounter',
            interactionType: 'https://schema.org/LikeAction',
            userInteractionCount: data.votes,
          },
        },
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Track not found.');
    } finally {
      setLoading(false);
    }
  }, [authToken, slug]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  const handleVote = async () => {
    if (!detail) return;
    setVoteError(null);
    if (!user || !authToken) {
      if (onNavigate) onNavigate('/signup');
      else window.location.assign('/signup');
      return;
    }

    setVoting(true);
    try {
      const freshToken = firebaseUser ? await firebaseUser.getIdToken() : authToken;
      const res = await studioApi.voteTrack(detail.track.id, freshToken);
      setDetail((prev) =>
        prev
          ? {
              ...prev,
              votes: res.track.votes,
              score: res.track.score,
              has_voted: res.action === 'voted',
              track: res.track,
            }
          : prev
      );
    } catch (err) {
      setVoteError(err instanceof Error ? err.message : 'Could not record your vote.');
    } finally {
      setVoting(false);
    }
  };

  const handleShare = async () => {
    const shareUrl = window.location.href;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  };

  const streamLinks = detail
    ? [
        { key: 'spotify' as const, label: 'Spotify', url: detail.track.spotify_url },
        { key: 'apple_music' as const, label: 'Apple Music', url: detail.track.apple_music_url },
        { key: 'youtube' as const, label: 'YouTube', url: detail.track.youtube_url },
        { key: 'soundcloud' as const, label: 'SoundCloud', url: detail.track.soundcloud_url },
      ].filter((l) => isSafeExternalUrl(l.url))
    : [];

  return (
    <div className="min-h-screen bg-[#05070C] text-[#F5F5F7]">
      {/* Sticky Dark Top Bar */}
      <header className="sticky top-0 z-40 h-14 bg-[#0A0A0C]/85 backdrop-blur-xl border-b border-white/[0.08]">
        <div className="max-w-[1200px] mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onBackToChart}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#1C1C1E] hover:bg-[#2C2C30] border border-white/[0.08] text-white cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Top 100</span>
            </button>
            <button
              type="button"
              onClick={onBackToStudio}
              className="hidden sm:inline-flex items-center px-2 py-1 rounded-lg hover:bg-white/[0.06] cursor-pointer"
              aria-label="Jacobi Music Home"
            >
              <JacobiLogo className="h-6" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => void handleShare()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#1C1C1E] hover:bg-[#2C2C30] border border-white/[0.08] text-white cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                <span>Link copied</span>
              </>
            ) : (
              <>
                <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Share</span>
              </>
            )}
          </button>
        </div>
      </header>

      <main className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-8">
        {loading && !detail ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3 text-sm text-[#98989D]">
            <RefreshCw className="w-5 h-5 animate-spin text-[#0EA5E9]" />
            <span>Loading track...</span>
          </div>
        ) : error || !detail ? (
          <div className="rounded-2xl bg-[#141416] border border-white/[0.08] p-12 text-center space-y-4">
            <h1 className="font-display text-2xl font-bold text-white">Track not found</h1>
            <p className="text-sm text-[#98989D]">{error || 'This track could not be loaded.'}</p>
            <button
              type="button"
              onClick={onBackToChart}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold studio-btn-amber cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Top 100</span>
            </button>
          </div>
        ) : (
          <>
            {/* Track Hero */}
            <section className="relative overflow-hidden rounded-3xl bg-[#141416] border border-white/[0.08]">
              {detail.track.cover_url && (
                <div
                  className="absolute inset-0 bg-cover bg-center opacity-25 blur-3xl scale-110 pointer-events-none"
                  style={{ backgroundImage: `url(${detail.track.cover_url})` }}
                  aria-hidden="true"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0C] via-[#0A0A0C]/70 to-transparent pointer-events-none" />

              <div className="relative p-6 sm:p-10 flex flex-col sm:flex-row items-start sm:items-end gap-6 sm:gap-8">
                <div className="w-44 h-44 sm:w-56 sm:h-56 rounded-2xl overflow-hidden bg-[#1C1C1E] border border-white/[0.14] shadow-2xl shrink-0">
                  {detail.track.cover_url ? (
                    <img
                      src={detail.track.cover_url}
                      alt={detail.track.title}
                      className="w-full h-full object-cover object-top"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-[#0EA5E9]/60 to-[#141416]" />
                  )}
                </div>

                <div className="space-y-4 flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                    <span className="inline-flex items-center gap-1.5 text-[#0EA5E9]">
                      <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {detail.rank ? `#${detail.rank} on Top 100` : 'Chart Candidate'}
                      </span>
                    </span>
                    <span className="text-white/25">·</span>
                    <span className="text-[#A1A1A6]">{detail.track.genre}</span>
                    <span className="text-white/25">·</span>
                    <span className="font-mono text-[#A1A1A6] tabular-nums">
                      {formatTrackDuration(detail.track.duration)}
                    </span>
                  </div>

                  <div>
                    <h1 className="font-display text-3xl sm:text-5xl font-bold text-white tracking-tight leading-tight">
                      {detail.track.title}
                    </h1>
                    {onNavigate ? (
                      <button
                        type="button"
                        onClick={() => {
                          const artistSlug = detail.track.artist
                            .toLowerCase()
                            .normalize('NFKD')
                            .replace(/[\u0300-\u036f]/g, '')
                            .replace(/&/g, ' and ')
                            .replace(/[^a-z0-9]+/g, '-')
                            .replace(/^-+|-+$/g, '');
                          onNavigate(`/artists/${encodeURIComponent(artistSlug)}`);
                        }}
                        className="text-lg sm:text-xl text-[#D1D1D6] hover:text-white hover:underline underline-offset-4 decoration-[#0EA5E9] mt-1 font-medium cursor-pointer text-left"
                      >
                        {detail.track.artist}
                      </button>
                    ) : (
                      <p className="text-lg sm:text-xl text-[#D1D1D6] mt-1 font-medium">
                        {detail.track.artist}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button
                      type="button"
                      disabled={voting}
                      onClick={() => void handleVote()}
                      className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
                        detail.has_voted
                          ? 'bg-[#0EA5E9] text-[#03131F] hover:bg-[#0284C7]'
                          : 'bg-white text-black hover:bg-[#E5E5EA]'
                      }`}
                    >
                      {detail.has_voted ? (
                        <Check className="w-4 h-4" aria-hidden="true" />
                      ) : user ? (
                        <ArrowUp className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <LogIn className="w-4 h-4" aria-hidden="true" />
                      )}
                      <span>
                        {detail.has_voted
                          ? `Voted · ${detail.votes}`
                          : user
                            ? `Vote · ${detail.votes}`
                            : 'Sign in to Vote'}
                      </span>
                    </button>

                    {streamLinks.map((link) => (
                      <a
                        key={link.label}
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#1C1C1E] hover:bg-[#2C2C30] border border-white/[0.1] hover:border-white/[0.22] text-white transition-colors"
                      >
                        <PlatformLogo platform={link.key} className="w-4 h-4 shrink-0" />
                        <span>{link.label}</span>
                        <ExternalLink className="w-3 h-3 text-[#8E8E93]" aria-hidden="true" />
                      </a>
                    ))}
                  </div>

                  {voteError && (
                    <p className="text-xs text-[#7DD3FC]">{voteError}</p>
                  )}
                </div>
              </div>
            </section>

            {/* Chart Stats Strip */}
            <section className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {[
                { label: 'Current Rank', value: detail.rank ? `#${detail.rank}` : '—', accent: true },
                { label: 'Last Week', value: detail.prev_rank ? `#${detail.prev_rank}` : 'NEW' },
                { label: 'Peak Rank', value: detail.peak_rank ? `#${detail.peak_rank}` : '—' },
                { label: 'Weeks on Chart', value: `${detail.weeks_on_chart}` },
                { label: 'Verified Votes', value: `${detail.votes}` },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-2xl bg-[#141416] border border-white/[0.08] p-4"
                >
                  <p className="text-[11px] font-semibold text-[#8E8E93]">{stat.label}</p>
                  <p
                    className={`font-display text-2xl sm:text-3xl font-bold mt-1 tabular-nums ${
                      stat.accent ? 'text-[#0EA5E9]' : 'text-white'
                    }`}
                  >
                    {stat.value}
                  </p>
                </div>
              ))}
            </section>

            {/* Lyrics Section */}
            {detail.track.lyrics && detail.track.lyrics.trim().length > 0 && (
              <section className="rounded-2xl bg-[#141416] border border-white/[0.08] overflow-hidden">
                <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg font-bold text-white">Lyrics</h2>
                    <p className="text-xs text-[#98989D] mt-0.5">
                      {detail.track.title} — {detail.track.artist}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(detail.track.lyrics || '');
                        setLyricsCopied(true);
                        window.setTimeout(() => setLyricsCopied(false), 2000);
                      } catch {
                        // Clipboard unavailable
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#1C1C1E] hover:bg-[#2C2C30] border border-white/[0.08] text-white cursor-pointer"
                  >
                    {lyricsCopied ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <span>Copy lyrics</span>
                    )}
                  </button>
                </div>
                <div className="px-5 sm:px-7 py-6 space-y-5 max-w-[68ch]">
                  {detail.track.lyrics
                    .split(/\n{2,}/)
                    .map((stanza) => stanza.trim())
                    .filter(Boolean)
                    .map((stanza, idx) => (
                      <p
                        key={idx}
                        className="text-sm sm:text-[15px] text-[#E5E5EA] leading-relaxed whitespace-pre-line"
                      >
                        {stanza}
                      </p>
                    ))}
                </div>
              </section>
            )}

            {/* Rank History + Related Tracks */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <section className="lg:col-span-7 rounded-2xl bg-[#141416] border border-white/[0.08] overflow-hidden">
                <div className="px-5 py-4 border-b border-white/[0.08]">
                  <h2 className="font-display text-lg font-bold text-white">Weekly Chart History</h2>
                  <p className="text-xs text-[#98989D] mt-0.5">
                    Snapshot of computed rank, previous rank, peak position, and votes by ISO week.
                  </p>
                </div>

                {detail.history.length === 0 ? (
                  <p className="px-5 py-10 text-xs text-[#98989D] text-center">
                    No weekly history snapshots recorded yet.
                  </p>
                ) : (
                  <div className="divide-y divide-white/[0.06]">
                    {detail.history.map((h) => (
                      <div
                        key={h.week_id}
                        className="px-5 py-3 flex items-center justify-between gap-4 text-xs"
                      >
                        <div>
                          <p className="font-mono font-semibold text-white">{h.week_id}</p>
                          <p className="text-[11px] text-[#8E8E93]">
                            Week {h.weeks_on_chart} on chart · Prev {h.prev_rank ? `#${h.prev_rank}` : 'NEW'}
                          </p>
                        </div>
                        <div className="flex items-center gap-5 font-mono tabular-nums">
                          <span className="text-[#98989D]">Peak #{h.peak_rank}</span>
                          <span className="text-[#98989D]">{h.votes_count} votes</span>
                          <span className="font-display text-base font-bold text-[#0EA5E9] w-10 text-right">
                            #{h.rank}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="lg:col-span-5 rounded-2xl bg-[#141416] border border-white/[0.08] overflow-hidden">
                <div className="px-5 py-4 border-b border-white/[0.08]">
                  <h2 className="font-display text-lg font-bold text-white">More on the Chart</h2>
                </div>
                <div className="divide-y divide-white/[0.06]">
                  {detail.related_tracks.map((rel) => (
                    <button
                      key={rel.id}
                      type="button"
                      onClick={() => onOpenTrack(rel.slug)}
                      className="w-full px-5 py-3 flex items-center justify-between gap-3 hover:bg-white/[0.04] text-left transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-lg overflow-hidden bg-[#1C1C1E] shrink-0">
                          {rel.cover_url ? (
                            <img
                              src={rel.cover_url}
                              alt={rel.title}
                              className="w-full h-full object-cover object-top"
                            />
                          ) : (
                            <div className="w-full h-full bg-gradient-to-br from-[#0EA5E9]/60 to-[#141416]" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="font-display text-sm font-semibold text-white truncate">
                            {rel.title}
                          </p>
                          <p className="text-xs text-[#98989D] truncate">{rel.artist}</p>
                        </div>
                      </div>
                      <span className="font-mono text-xs text-[#8E8E93] tabular-nums shrink-0">
                        {rel.votes}
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            </div>
          </>
        )}
      </main>

      <SiteFooter
        onGoHome={onBackToStudio}
        onOpenChart={onBackToChart}
        onOpenBackstage={onOpenBackstage}
        onOpenSitemap={() => (onNavigate ? onNavigate('/sitemap') : window.location.assign('/sitemap'))}
        onSelectNewsCategory={(cat) => {
          const target = cat === 'All' ? '/news' : `/news?category=${encodeURIComponent(cat)}`;
          if (onNavigate) onNavigate(target);
          else window.location.assign(target);
        }}
        onScrollToSection={(sectionId) => {
          if (!onNavigate) {
            onBackToStudio();
            return;
          }
          if (sectionId === 'crew-section') onNavigate('/crew');
          else if (sectionId === 'viewer-panel') onNavigate('/chat');
          else onBackToStudio();
        }}
        onOpenAdmin={onOpenAdmin}
      />
    </div>
  );
}
