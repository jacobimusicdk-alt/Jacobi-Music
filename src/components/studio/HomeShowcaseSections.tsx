import { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Disc3,
  MessageSquare,
  Newspaper,
  Play,
  Trophy,
  Tv,
  Users,
} from 'lucide-react';
import type { ArtistWithStats, Host, StudioPost } from '../../types/studio';
import { LiveNewsTicker } from './LiveNewsTicker';
import { TvChannelBar, type TvChannelId } from './TvChannelBar';

/* ── Shared Sleek Horizontal Slider Shell ── */

function SliderControls({
  onPrev,
  onNext,
  label,
}: {
  onPrev: () => void;
  onNext: () => void;
  label: string;
}) {
  return (
    <div className="hidden sm:flex items-center gap-1 shrink-0" aria-label={`${label} slider controls`}>
      <button
        type="button"
        onClick={onPrev}
        aria-label={`Scroll ${label} left`}
        className="w-7 h-7 rounded-full bg-white/[0.06] hover:bg-[#0EA5E9] text-[#CBD5E1] hover:text-[#03131F] border border-white/[0.1] hover:border-[#38BDF8] flex items-center justify-center transition-colors cursor-pointer"
      >
        <ChevronLeft className="w-4 h-4" />
      </button>
      <button
        type="button"
        onClick={onNext}
        aria-label={`Scroll ${label} right`}
        className="w-7 h-7 rounded-full bg-white/[0.06] hover:bg-[#0EA5E9] text-[#CBD5E1] hover:text-[#03131F] border border-white/[0.1] hover:border-[#38BDF8] flex items-center justify-center transition-colors cursor-pointer"
      >
        <ChevronRight className="w-4 h-4" />
      </button>
    </div>
  );
}

/* ── 1. Compact Station Intro + Primary CTAs + Channel Strip ── */

interface StationIntroProps {
  posts: StudioPost[];
  highlightedPostId: string | null;
  activeChannel: TvChannelId;
  isLiveRunning: boolean;
  multiviewPreviews: {
    studio: string;
    chart: string;
    newsdesk: string;
    backstage: string;
  };
  artistCount: number;
  postCount: number;
  onSelectChannel: (ch: TvChannelId) => void;
  onWatchLive: () => void;
  onOpenChart: () => void;
  onOpenArtists: () => void;
  onOpenGuides: () => void;
  onOpenNews: () => void;
  onSelectPost: (post: StudioPost) => void;
}

export function StationIntroBand({
  posts,
  highlightedPostId,
  activeChannel,
  isLiveRunning,
  multiviewPreviews,
  artistCount,
  postCount,
  onSelectChannel,
  onWatchLive,
  onOpenChart,
  onOpenArtists,
  onOpenGuides,
  onOpenNews,
  onSelectPost,
}: StationIntroProps) {
  return (
    <section
      aria-label="About Jacobi Music TV"
      className="space-y-4 pb-6 border-b border-white/[0.08]"
    >
      <LiveNewsTicker
        posts={posts}
        highlightedPostId={highlightedPostId}
        onSelectPost={onSelectPost}
      />

      {/* Compact single-glance headline + primary CTAs (image-first, zero fluff) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h2 className="font-display text-lg sm:text-xl font-bold text-white tracking-tight text-balance">
          Music TV · Videos &amp; Shorts · Artists · Playbook
        </h2>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onWatchLive}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold studio-btn-amber cursor-pointer whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
            <span>{isLiveRunning ? 'Back to Live' : 'Watch Live'}</span>
          </button>
          <button
            type="button"
            onClick={onOpenChart}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold text-white bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.12] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Trophy className="w-3.5 h-3.5 text-[#38BDF8]" aria-hidden="true" />
            <span>Vote Top 100</span>
          </button>
        </div>
      </div>

      {/* Visual-first category image strip: instant clarity in 2 seconds */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {[
          {
            label: 'Live Broadcast',
            meta: '24/7 TV',
            img: '/assets/backstage/studio_live.jpg',
            onClick: onWatchLive,
          },
          {
            label: 'Shorts & Promos',
            meta: 'Watch video',
            img: '/assets/aistudio/Maya_Youtube_for_06adae5b.png',
            onClick: () =>
              document.getElementById('videos-shorts')?.scrollIntoView({ behavior: 'smooth' }),
          },
          {
            label: 'Music News',
            meta: postCount > 0 ? `${postCount} stories` : 'Articles',
            img: '/assets/news/news_studio_console.jpg',
            onClick: onOpenNews,
          },
          {
            label: 'Artists',
            meta: artistCount > 0 ? `${artistCount} artists` : 'Roster',
            img: '/assets/news/news_live_stage.jpg',
            onClick: onOpenArtists,
          },
          {
            label: 'Music Playbook',
            meta: '20 studio tips',
            img: '/assets/backstage/songwriter_session.jpg',
            onClick: onOpenGuides,
          },
          {
            label: 'Top 100',
            meta: 'Vote now',
            img: '/assets/news/news_vinyl_deck.jpg',
            onClick: onOpenChart,
          },
        ].map((tile) => (
          <button
            key={tile.label}
            type="button"
            onClick={tile.onClick}
            className="group relative aspect-[16/10] rounded-xl overflow-hidden bg-[#0B1018] border border-white/[0.08] hover:border-[#38BDF8]/50 transition-all text-left cursor-pointer"
          >
            <img
              src={tile.img}
              alt={tile.label}
              loading="lazy"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.06]"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-[#05070C]/92 via-[#05070C]/35 to-transparent"
            />
            <div className="absolute inset-x-2.5 bottom-2">
              <p className="font-display text-xs font-bold text-white leading-tight truncate group-hover:text-[#7DD3FC] transition-colors">
                {tile.label}
              </p>
              <p className="text-[10px] text-white/75 truncate">{tile.meta}</p>
            </div>
          </button>
        ))}
      </div>

      {/* Compact live channel bar */}
      <div className="space-y-1.5">
        <p className="text-[11px] font-medium text-[#94A3B8] flex items-center gap-1.5">
          <Tv className="w-3 h-3 text-[#38BDF8]" aria-hidden="true" />
          <span>Switch Channel</span>
        </p>
        <TvChannelBar
          activeChannel={activeChannel}
          isLiveRunning={isLiveRunning}
          previews={multiviewPreviews}
          onSelectChannel={onSelectChannel}
        />
      </div>
    </section>
  );
}

/* ── 2. Compact Horizontal Articles / Posts Slider ── */

interface FeaturedArticlesProps {
  posts: StudioPost[];
  onOpenStory: (slug: string) => void;
  onOpenAllNews: (category?: string) => void;
}

function formatShortDate(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function FeaturedArticlesSection({
  posts,
  onOpenStory,
  onOpenAllNews,
}: FeaturedArticlesProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const railRef = useRef<HTMLDivElement | null>(null);

  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of posts) {
      const cat = p.category?.trim();
      if (cat) counts.set(cat, (counts.get(cat) ?? 0) + 1);
    }
    return [
      'All',
      ...Array.from(counts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 4)
        .map(([cat]) => cat),
    ];
  }, [posts]);

  const visiblePosts = useMemo(() => {
    const pool =
      selectedCategory === 'All'
        ? posts
        : posts.filter((p) => p.category === selectedCategory);
    return pool.slice(0, 12);
  }, [posts, selectedCategory]);

  const scrollRail = (dir: -1 | 1) => {
    railRef.current?.scrollBy({ left: dir * 520, behavior: 'smooth' });
  };

  return (
    <section id="featured-articles" className="space-y-3 pb-6 border-b border-white/[0.08]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 min-w-0">
          <div>
            <p className="text-[11px] font-medium text-[#38BDF8] leading-none mb-1">Newsdesk</p>
            <h2 className="font-display text-lg sm:text-xl font-bold text-white tracking-tight leading-tight">
              Latest Music Stories
            </h2>
          </div>

          {categories.length > 1 && (
            <div className="flex items-center gap-1 overflow-x-auto" role="tablist" aria-label="Filter articles">
              {categories.map((cat) => {
                const active = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setSelectedCategory(cat);
                      railRef.current?.scrollTo({ left: 0, behavior: 'smooth' });
                    }}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#0EA5E9] text-[#03131F]'
                        : 'bg-white/[0.05] text-[#CBD5E1] hover:bg-white/[0.1] hover:text-white'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <SliderControls label="articles" onPrev={() => scrollRail(-1)} onNext={() => scrollRail(1)} />
          <button
            type="button"
            onClick={() => onOpenAllNews(selectedCategory !== 'All' ? selectedCategory : undefined)}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#7DD3FC] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>All {posts.length}</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {visiblePosts.length === 0 ? (
        <p className="py-6 text-xs text-[#94A3B8] text-center">No articles published yet.</p>
      ) : (
        <div
          ref={railRef}
          className="flex gap-3 overflow-x-auto pb-2 snap-x snap-mandatory scroll-smooth"
        >
          {visiblePosts.map((post) => {
            const dateLabel = formatShortDate(post.published_at || post.created_at);
            return (
              <button
                key={post.id}
                type="button"
                onClick={() => onOpenStory(post.slug)}
                className="snap-start shrink-0 w-[216px] sm:w-[238px] group relative rounded-2xl overflow-hidden bg-[#0B1018] border border-white/[0.07] hover:border-[#38BDF8]/45 transition-all text-left cursor-pointer aspect-[4/3]"
              >
                {post.cover_url ? (
                  <img
                    src={post.cover_url}
                    alt={post.title}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.06]"
                  />
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center bg-[#141B26]">
                    <Newspaper className="w-6 h-6 text-[#64748B]" aria-hidden="true" />
                  </div>
                )}
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#05070C]/95 via-[#05070C]/35 to-transparent"
                />

                <div className="absolute inset-x-3 bottom-3 space-y-1">
                  <div className="flex items-center gap-1.5 text-[10px] text-[#7DD3FC]">
                    <span className="font-medium truncate">{post.category}</span>
                    {dateLabel && (
                      <>
                        <span className="text-white/30" aria-hidden="true">·</span>
                        <span className="text-white/75 tabular-nums shrink-0">{dateLabel}</span>
                      </>
                    )}
                  </div>
                  <h3 className="font-display text-xs sm:text-[13px] font-bold text-white group-hover:text-[#7DD3FC] transition-colors leading-snug line-clamp-2">
                    {post.title}
                  </h3>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}

/* ── 3. Compact Horizontal Featured Artists Slider ── */

interface FeaturedArtistsProps {
  artists: ArtistWithStats[];
  onOpenArtist: (slug: string) => void;
  onOpenAllArtists: () => void;
  onOpenChart: () => void;
}

export function FeaturedArtistsSection({
  artists,
  onOpenArtist,
  onOpenAllArtists,
  onOpenChart,
}: FeaturedArtistsProps) {
  const railRef = useRef<HTMLDivElement | null>(null);

  if (artists.length === 0) return null;

  const sorted = [...artists].sort((a, b) => {
    if (a.featured !== b.featured) return a.featured ? -1 : 1;
    return (b.total_votes || 0) - (a.total_votes || 0);
  });

  const scrollRail = (dir: -1 | 1) => {
    railRef.current?.scrollBy({ left: dir * 520, behavior: 'smooth' });
  };

  return (
    <section id="featured-artists" className="space-y-3 pb-6 border-b border-white/[0.08]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-medium text-[#38BDF8] leading-none mb-1">Artist Spotlight</p>
          <h2 className="font-display text-lg sm:text-xl font-bold text-white tracking-tight leading-tight">
            Featured Artists
          </h2>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <SliderControls label="artists" onPrev={() => scrollRail(-1)} onNext={() => scrollRail(1)} />
          <button
            type="button"
            onClick={onOpenChart}
            className="hidden sm:inline-flex items-center gap-1 text-xs font-medium text-[#94A3B8] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>Vote Top 100</span>
          </button>
          <button
            type="button"
            onClick={onOpenAllArtists}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#7DD3FC] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>All {artists.length}</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div
        ref={railRef}
        className="flex gap-3 overflow-x-auto pb-2 snap-x snap-mandatory scroll-smooth"
      >
        {sorted.map((artist) => (
          <button
            key={artist.id}
            type="button"
            onClick={() => onOpenArtist(artist.slug)}
            className="snap-start shrink-0 w-[148px] sm:w-[164px] group rounded-xl overflow-hidden bg-[#0B1018] border border-white/[0.07] hover:border-[#38BDF8]/40 transition-all text-left flex flex-col cursor-pointer"
          >
            <div className="relative aspect-square w-full bg-[#141B26] overflow-hidden">
              {artist.image_url ? (
                <img
                  src={artist.image_url}
                  alt={artist.name}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.05]"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#0EA5E9]/20 to-[#0B1018]">
                  <Disc3 className="w-7 h-7 text-[#64748B]" aria-hidden="true" />
                </div>
              )}
              <div
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-[#0B1018]/90 to-transparent"
              />
              {artist.best_rank && (
                <span className="absolute top-2 left-2 font-mono text-[10px] font-bold tabular-nums px-1.5 py-0.5 rounded bg-black/70 text-[#7DD3FC]">
                  #{artist.best_rank}
                </span>
              )}
            </div>

            <div className="p-2.5 space-y-0.5">
              <h3 className="font-display text-xs font-bold text-white group-hover:text-[#7DD3FC] transition-colors truncate">
                {artist.name}
              </h3>
              <p className="text-[10px] text-[#94A3B8] truncate">{artist.genre}</p>
              <p className="text-[10px] text-[#64748B] tabular-nums truncate">
                {artist.total_votes} votes
              </p>
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}

/* ── 4. Compact 3-Card Promo Strip ── */

interface StationPromoProps {
  isSignedIn: boolean;
  onSignUp: () => void;
  onOpenChart: () => void;
  onOpenGuides: () => void;
  onOpenChat: () => void;
  onOpenBackstage: () => void;
}

export function StationPromoBento({
  isSignedIn,
  onSignUp,
  onOpenChart,
  onOpenGuides,
  onOpenChat,
  onOpenBackstage,
}: StationPromoProps) {
  return (
    <section
      aria-label="Explore and join Jacobi Music TV"
      className="pb-6 border-b border-white/[0.08]"
    >
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <button
          type="button"
          onClick={isSignedIn ? onOpenChart : onSignUp}
          className="group relative rounded-2xl overflow-hidden bg-[#0B1018] border border-white/[0.08] hover:border-[#38BDF8]/45 transition-all p-5 text-left cursor-pointer min-h-[132px] flex flex-col justify-between"
        >
          <img
            src="/assets/backstage/studio_live.jpg"
            alt=""
            aria-hidden="true"
            loading="lazy"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover opacity-30 group-hover:opacity-40 transition-opacity pointer-events-none"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-tr from-[#05070C]/95 via-[#05070C]/75 to-[#05070C]/40 pointer-events-none"
          />
          <div className="relative z-10 space-y-1">
            <p className="text-[11px] font-medium text-[#7DD3FC]">Free Listener Club</p>
            <h3 className="font-display text-base font-bold text-white leading-snug">
              Vote in the Weekly Top 100
            </h3>
            <p className="text-[11px] text-[#CBD5E1] line-clamp-2">
              Free account to vote tracks, drop live shoutouts, and follow artists.
            </p>
          </div>
          <span className="relative z-10 inline-flex items-center gap-1 pt-3 text-[11px] font-semibold text-[#7DD3FC] group-hover:text-white transition-colors">
            <span>{isSignedIn ? 'Open Top 100' : 'Create Free Account'}</span>
            <ArrowRight className="w-3 h-3" aria-hidden="true" />
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenGuides}
          className="group relative rounded-2xl overflow-hidden bg-[#0B1018] border border-white/[0.08] hover:border-[#38BDF8]/45 transition-all p-5 text-left cursor-pointer min-h-[132px] flex flex-col justify-between"
        >
          <img
            src="/assets/news/news_studio_console.jpg"
            alt=""
            aria-hidden="true"
            loading="lazy"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover opacity-28 group-hover:opacity-38 transition-opacity pointer-events-none"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-tr from-[#05070C]/95 via-[#05070C]/75 to-[#05070C]/40 pointer-events-none"
          />
          <div className="relative z-10 space-y-1">
            <p className="text-[11px] font-medium text-[#7DD3FC]">Music Production</p>
            <h3 className="font-display text-base font-bold text-white leading-snug">
              20 Technical Studio Guides
            </h3>
            <p className="text-[11px] text-[#CBD5E1] line-clamp-2">
              Gear, microphones, synths, mixing, and mastering with shop links.
            </p>
          </div>
          <span className="relative z-10 inline-flex items-center gap-1 pt-3 text-[11px] font-semibold text-[#7DD3FC] group-hover:text-white transition-colors">
            <span>Browse Guides</span>
            <ArrowRight className="w-3 h-3" aria-hidden="true" />
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenBackstage}
          className="group relative rounded-2xl overflow-hidden bg-[#0B1018] border border-white/[0.08] hover:border-[#38BDF8]/45 transition-all p-5 text-left cursor-pointer min-h-[132px] flex flex-col justify-between"
        >
          <img
            src="/assets/backstage/vinyl_controlroom.jpg"
            alt=""
            aria-hidden="true"
            loading="lazy"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover opacity-28 group-hover:opacity-38 transition-opacity pointer-events-none"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-tr from-[#05070C]/95 via-[#05070C]/75 to-[#05070C]/40 pointer-events-none"
          />
          <div className="relative z-10 space-y-1">
            <p className="text-[11px] font-medium text-[#7DD3FC]">Studio A</p>
            <h3 className="font-display text-base font-bold text-white leading-snug">
              Go Backstage &amp; Join Chat
            </h3>
            <p className="text-[11px] text-[#CBD5E1] line-clamp-2">
              See how broadcasts are made or message the studio live.
            </p>
          </div>
          <div className="relative z-10 flex items-center justify-between pt-3">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#7DD3FC] group-hover:text-white transition-colors">
              <span>Open Backstage</span>
              <ArrowRight className="w-3 h-3" aria-hidden="true" />
            </span>
            <span
              role="link"
              tabIndex={0}
              onClick={(e) => {
                e.stopPropagation();
                onOpenChat();
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.stopPropagation();
                  onOpenChat();
                }
              }}
              className="inline-flex items-center gap-1 text-[11px] text-[#CBD5E1] hover:text-white"
            >
              <MessageSquare className="w-3 h-3 text-[#38BDF8]" aria-hidden="true" />
              <span>Chat</span>
            </span>
          </div>
        </button>
      </div>
    </section>
  );
}

/* ── 5. Compact Meet the Hosts Slider — Above the Footer ── */

interface MeetTheHostsFooterProps {
  hosts: Host[];
  onOpenCrew: () => void;
  onOpenHost: (slug: string) => void;
  onOpenChat: () => void;
}

export function MeetTheHostsFooterBand({
  hosts,
  onOpenCrew,
  onOpenHost,
  onOpenChat,
}: MeetTheHostsFooterProps) {
  const railRef = useRef<HTMLDivElement | null>(null);

  if (hosts.length === 0) return null;

  const scrollRail = (dir: -1 | 1) => {
    railRef.current?.scrollBy({ left: dir * 360, behavior: 'smooth' });
  };

  return (
    <section
      id="meet-the-hosts"
      className="pt-6 border-t border-white/[0.08] space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-medium text-[#38BDF8] leading-none mb-1">On-Air Crew</p>
          <h2 className="font-display text-lg sm:text-xl font-bold text-white tracking-tight leading-tight">
            Meet the Hosts
          </h2>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <SliderControls label="hosts" onPrev={() => scrollRail(-1)} onNext={() => scrollRail(1)} />
          <button
            type="button"
            onClick={onOpenChat}
            className="hidden sm:inline-flex items-center gap-1 text-xs font-medium text-[#94A3B8] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            <MessageSquare className="w-3 h-3 text-[#38BDF8]" aria-hidden="true" />
            <span>Message</span>
          </button>
          <button
            type="button"
            onClick={onOpenCrew}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#7DD3FC] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>All crew</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div
        ref={railRef}
        className="flex gap-2.5 overflow-x-auto pb-1 snap-x snap-mandatory scroll-smooth lg:grid lg:grid-cols-6 lg:overflow-visible"
      >
        {hosts.slice(0, 6).map((host) => (
          <button
            key={host.id}
            type="button"
            onClick={() => onOpenHost(host.slug || host.id)}
            className="snap-start shrink-0 w-[132px] lg:w-auto group rounded-xl overflow-hidden bg-[#0B1018] border border-white/[0.07] hover:border-[#38BDF8]/40 transition-all text-left cursor-pointer"
          >
            <div className="relative aspect-[4/4.1] bg-[#141B26] overflow-hidden">
              {host.avatar_url ? (
                <img
                  src={host.avatar_url}
                  alt={host.name}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.04]"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center font-display text-2xl font-bold text-white">
                  {host.name.slice(0, 1)}
                </div>
              )}
              <div
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#05070C]/92 via-[#05070C]/45 to-transparent"
              />
              <div className="absolute bottom-2 left-2.5 right-2.5">
                <p className="font-display text-xs font-bold text-white truncate leading-tight">
                  {host.name}
                </p>
                <p className="text-[10px] text-white/75 truncate">{host.role}</p>
              </div>
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}
