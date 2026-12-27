import { useEffect, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Disc3,
  Newspaper,
  Play,
  SlidersHorizontal,
  Trophy,
} from 'lucide-react';
import type { Host, StudioPost, Track } from '../../types/studio';
import type { TvChannelId } from './TvChannelBar';

interface TvChannelStageProps {
  channel: Exclude<TvChannelId, 'studio'>;
  tracks: Track[];
  posts: StudioPost[];
  hosts: Host[];
  onPlayTrack: (track: Track) => void;
  onNavigate: (path: string) => void;
}

const STUDIO_BG = '/assets/aistudio/1121_13b6aa37.png';

export function TvChannelStage({
  channel,
  tracks,
  posts,
  hosts,
  onPlayTrack,
  onNavigate,
}: TvChannelStageProps) {
  const [featuredPostIdx, setFeaturedPostIdx] = useState(0);
  const [featuredTrackIdx, setFeaturedTrackIdx] = useState(0);

  const topTracks = tracks.slice(0, 10);
  const latestPosts = posts.slice(0, 8);
  const backstagePosts = posts.filter((p) => p.category === 'Studio' || p.category === 'Broadcast');
  const stageBackstagePosts = backstagePosts.length > 0 ? backstagePosts : latestPosts;

  useEffect(() => {
    setFeaturedPostIdx(0);
    setFeaturedTrackIdx(0);
  }, [channel]);

  if (channel === 'chart') {
    const active = topTracks[featuredTrackIdx] ?? null;

    return (
      <div className="relative w-full h-[290px] sm:h-[360px] lg:h-[420px] xl:h-[450px] rounded-2xl overflow-hidden bg-[#0E0E12] border border-white/[0.08] select-none flex flex-col justify-between p-5 sm:p-7">
        {/* Soft blurred cover backdrop */}
        {active?.cover_url ? (
          <img
            src={active.cover_url}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover scale-110 blur-2xl opacity-35 pointer-events-none"
          />
        ) : null}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-black/92 via-black/65 to-black/50 pointer-events-none"
        />

        {/* Channel bug */}
        <div className="relative z-10 flex items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2 text-[11px] font-mono font-semibold text-white">
            <span className="px-2 py-0.5 rounded bg-[#0EA5E9] text-[#03131F] uppercase tracking-wider">
              CH 02
            </span>
            <span className="text-white/90 uppercase tracking-wider">Top 100 Countdown</span>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('/chart')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-white/90 hover:text-[#38BDF8] transition-colors cursor-pointer"
          >
            <span>Open full chart</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        {/* Center showcase */}
        {active ? (
          <div className="relative z-10 flex flex-col sm:flex-row sm:items-end justify-between gap-5 my-auto py-3">
            <div className="flex items-center gap-4 sm:gap-6 min-w-0">
              <div className="w-24 h-24 sm:w-36 sm:h-36 rounded-2xl overflow-hidden bg-[#18181B] border border-white/15 shrink-0 shadow-2xl">
                {active.cover_url ? (
                  <img
                    src={active.cover_url}
                    alt={active.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-top"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <Disc3 className="w-10 h-10 text-[#38BDF8]" aria-hidden="true" />
                  </div>
                )}
              </div>

              <div className="min-w-0">
                <p className="font-mono text-xs sm:text-sm font-bold text-[#38BDF8] tabular-nums">
                  #{featuredTrackIdx + 1} This Week · {active.genre}
                </p>
                <h2 className="font-display text-2xl sm:text-4xl font-bold text-white tracking-tight truncate mt-1">
                  {active.title}
                </h2>
                <p className="text-sm sm:text-base text-white/75 truncate mt-0.5">
                  {active.artist}
                </p>

                <div className="flex flex-wrap items-center gap-2.5 mt-4">
                  <button
                    type="button"
                    onClick={() => onPlayTrack(active)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold bg-[#0EA5E9] hover:bg-[#38BDF8] text-[#03131F] transition-colors cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                    <span>Play track</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate(`/track/${encodeURIComponent(active.slug || active.id)}`)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-white/10 hover:bg-white/18 text-white transition-colors cursor-pointer"
                  >
                    <span>Track &amp; vote</span>
                  </button>
                </div>
              </div>
            </div>

            {topTracks.length > 1 && (
              <div className="hidden md:flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    setFeaturedTrackIdx((i) => (i - 1 + topTracks.length) % topTracks.length)
                  }
                  aria-label="Previous chart track"
                  className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setFeaturedTrackIdx((i) => (i + 1) % topTracks.length)}
                  aria-label="Next chart track"
                  className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="relative z-10 my-auto text-center space-y-2">
            <Trophy className="w-10 h-10 text-[#38BDF8] mx-auto" aria-hidden="true" />
            <p className="font-display text-xl font-bold text-white">Top 100 Countdown</p>
            <p className="text-xs text-white/70">No tracks loaded yet.</p>
          </div>
        )}

        {/* Quick rank strip */}
        {topTracks.length > 0 && (
          <div className="relative z-10 flex items-center gap-2 overflow-x-auto pb-0.5">
            {topTracks.slice(0, 6).map((trk, idx) => (
              <button
                key={trk.id}
                type="button"
                onClick={() => setFeaturedTrackIdx(idx)}
                className={`px-3 py-1.5 rounded-lg text-left transition-colors shrink-0 cursor-pointer border ${
                  idx === featuredTrackIdx
                    ? 'bg-white/16 border-white/30 text-white'
                    : 'bg-black/45 border-white/10 text-white/70 hover:text-white hover:bg-white/10'
                }`}
              >
                <span className="font-mono text-[10px] font-bold text-[#38BDF8] mr-1.5">
                  #{idx + 1}
                </span>
                <span className="text-xs font-medium">{trk.title}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (channel === 'newsdesk') {
    const active = latestPosts[featuredPostIdx] ?? null;

    return (
      <div className="relative w-full h-[290px] sm:h-[360px] lg:h-[420px] xl:h-[450px] rounded-2xl overflow-hidden bg-[#0E0E12] border border-white/[0.08] select-none flex flex-col justify-between p-5 sm:p-7">
        {active?.cover_url ? (
          <img
            src={active.cover_url}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover object-center opacity-40 pointer-events-none"
          />
        ) : (
          <img
            src={STUDIO_BG}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover opacity-25 blur-sm pointer-events-none"
          />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-black/94 via-black/68 to-black/45 pointer-events-none"
        />

        <div className="relative z-10 flex items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2 text-[11px] font-mono font-semibold text-white">
            <span className="px-2 py-0.5 rounded bg-[#0EA5E9] text-[#03131F] uppercase tracking-wider">
              CH 03
            </span>
            <span className="text-white/90 uppercase tracking-wider">Newsdesk 24/7</span>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('/news')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-white/90 hover:text-[#38BDF8] transition-colors cursor-pointer"
          >
            <span>All stories</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        {active ? (
          <div className="relative z-10 max-w-2xl space-y-3 my-auto py-3">
            <p className="font-mono text-xs font-bold uppercase tracking-wider text-[#38BDF8]">
              {active.category}
            </p>
            <h2 className="font-display text-2xl sm:text-4xl font-bold text-white tracking-tight leading-tight line-clamp-2">
              {active.title}
            </h2>
            {active.excerpt && (
              <p className="text-xs sm:text-sm text-white/80 leading-relaxed line-clamp-2 sm:line-clamp-3">
                {active.excerpt}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => onNavigate(`/news?story=${encodeURIComponent(active.slug)}`)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold bg-[#0EA5E9] hover:bg-[#38BDF8] text-[#03131F] transition-colors cursor-pointer"
              >
                <Newspaper className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Read full story</span>
              </button>
              {latestPosts.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setFeaturedPostIdx((i) => (i - 1 + latestPosts.length) % latestPosts.length)
                    }
                    aria-label="Previous headline"
                    className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setFeaturedPostIdx((i) => (i + 1) % latestPosts.length)}
                    aria-label="Next headline"
                    className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>
          </div>
        ) : (
          <div className="relative z-10 my-auto text-center space-y-2">
            <Newspaper className="w-10 h-10 text-[#38BDF8] mx-auto" aria-hidden="true" />
            <p className="font-display text-xl font-bold text-white">Newsdesk 24/7</p>
            <p className="text-xs text-white/70">No published stories yet.</p>
          </div>
        )}

        {latestPosts.length > 0 && (
          <div className="relative z-10 flex items-center gap-2 overflow-x-auto pb-0.5">
            {latestPosts.slice(0, 5).map((post, idx) => (
              <button
                key={post.id}
                type="button"
                onClick={() => setFeaturedPostIdx(idx)}
                className={`px-3 py-1.5 rounded-lg text-left transition-colors shrink-0 max-w-[220px] truncate cursor-pointer border text-xs ${
                  idx === featuredPostIdx
                    ? 'bg-white/16 border-white/30 text-white font-semibold'
                    : 'bg-black/45 border-white/10 text-white/70 hover:text-white hover:bg-white/10'
                }`}
              >
                {post.title}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  // CH 04 · Backstage TV
  const spotlightPost = stageBackstagePosts[0] ?? null;

  return (
    <div className="relative w-full h-[290px] sm:h-[360px] lg:h-[420px] xl:h-[450px] rounded-2xl overflow-hidden bg-[#0E0E12] border border-white/[0.08] select-none flex flex-col justify-between p-5 sm:p-7">
      <img
        src="/assets/aistudio/Maya_Youtube_for_06adae5b.png"
        alt="Maya Cobi live at the Studio A desk"
        aria-hidden="true"
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover object-top opacity-60 pointer-events-none"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-r from-black/92 via-black/68 to-black/35 pointer-events-none"
      />

      <div className="relative z-10 flex items-center justify-between gap-3">
        <div className="inline-flex items-center gap-2 text-[11px] font-mono font-semibold text-white">
          <span className="px-2 py-0.5 rounded bg-[#0EA5E9] text-[#03131F] uppercase tracking-wider">
            CH 04
          </span>
          <span className="text-white/90 uppercase tracking-wider">Backstage &amp; Studio A</span>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('/backstage')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-white/90 hover:text-[#38BDF8] transition-colors cursor-pointer"
        >
          <span>Enter Backstage</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      <div className="relative z-10 max-w-2xl space-y-3 my-auto py-3">
        <p className="font-mono text-xs font-bold uppercase tracking-wider text-[#38BDF8]">
          Inside the Control Room
        </p>
        <h2 className="font-display text-2xl sm:text-4xl font-bold text-white tracking-tight leading-tight">
          {spotlightPost ? spotlightPost.title : 'Behind the Scenes at Studio A'}
        </h2>
        <p className="text-xs sm:text-sm text-white/80 leading-relaxed line-clamp-2 sm:line-clamp-3">
          {spotlightPost?.excerpt ||
            'Step inside the production desk, meet the producers shaping every broadcast, and explore upcoming music sessions.'}
        </p>

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => onNavigate('/backstage')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold bg-[#0EA5E9] hover:bg-[#38BDF8] text-[#03131F] transition-colors cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Open Backstage</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/crew')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-white/10 hover:bg-white/18 text-white transition-colors cursor-pointer"
          >
            <span>Meet the crew</span>
          </button>
        </div>
      </div>

      <div className="relative z-10 flex items-center gap-3 overflow-x-auto pb-0.5">
        {hosts.slice(0, 6).map((host) => (
          <button
            key={host.id}
            type="button"
            onClick={() => onNavigate(`/crew/${encodeURIComponent(host.slug || host.id)}`)}
            className="inline-flex items-center gap-2 pr-3 pl-1 py-1 rounded-lg bg-black/55 hover:bg-white/14 border border-white/10 text-white transition-colors shrink-0 cursor-pointer"
          >
            {host.avatar_url ? (
              <img
                src={host.avatar_url}
                alt={host.name}
                referrerPolicy="no-referrer"
                className="w-6 h-6 rounded object-cover object-top"
              />
            ) : (
              <span className="w-6 h-6 rounded bg-[#1C1C1E] flex items-center justify-center text-[10px] font-bold">
                {host.name.slice(0, 1)}
              </span>
            )}
            <span className="text-xs font-medium whitespace-nowrap">{host.name}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
