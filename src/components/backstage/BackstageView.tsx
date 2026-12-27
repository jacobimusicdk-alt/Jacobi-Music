import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  ArrowUpRight,
  Clock,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { PostCategory, Segment, StudioPost, StudioSnapshot } from '../../types/studio';
import { getCrewPersonality } from '../../data/crewPersonalities';
import { updateClientSeo } from '../../lib/seoClient';
import { speakAsHost, stopHostSpeech } from '../../utils/hostSpeech';
import { SiteFooter } from '../SiteFooter';
import { SiteHeader } from '../SiteHeader';
import { PageHero } from '../PageHero';

interface BackstageViewProps {
  snapshot: StudioSnapshot;
  onBackToStudio: () => void;
  onOpenChart: () => void;
  onOpenTrack: (slug: string) => void;
  onOpenAdmin: () => void;
  onNavigate?: (path: string) => void;
  embedded?: boolean;
  onScrollToNews?: () => void;
}

interface StudioRoom {
  id: string;
  title: string;
  subtitle: string;
  image: string;
  description: string;
  details: string[];
}

const STUDIO_ROOMS: StudioRoom[] = [
  {
    id: 'control-room',
    title: 'Control Room',
    subtitle: 'Analog console & broadcast mix',
    image: '/assets/backstage/vinyl_controlroom.jpg',
    description:
      'Every live broadcast passes through our control room desk. Ribbon mics, gentle bus compression, and vinyl warm-up references give Jacobi Music TV its unmistakable close-up tone before the red light flips on.',
    details: ['Hybrid analog mix bus', 'Live camera tally switching', 'Vinyl reference deck'],
  },
  {
    id: 'songwriter-room',
    title: 'Songwriter Room',
    subtitle: 'Acoustic takes & artist prep',
    image: '/assets/backstage/songwriter_session.jpg',
    description:
      'Before artists step onto the main stage, they unwind and rehearse inside the songwriter room. Most of our unplugged moments, candid interviews, and spontaneous lyric notes start right here.',
    details: ['Close-mic acoustic setup', 'Pre-show lyric prep', 'Intimate session recordings'],
  },
  {
    id: 'broadcast-stage',
    title: 'Studio A Stage',
    subtitle: 'Multi-cam live television floor',
    image: '/assets/backstage/studio_live.jpg',
    description:
      'Built for warm lighting and patient framing rather than harsh strobes, Studio A connects our six hosts directly with listeners around the world through live camera angles and real-time rundowns.',
    details: ['Three camera setups', 'Warm amber stage lighting', 'Real-time cue sheet'],
  },
];

const SEGMENT_LABELS: Record<Segment['type'], string> = {
  intro: 'Intro',
  track: 'Track',
  interview: 'Interview',
  news: 'News',
  outro: 'Outro',
};

const BACKSTAGE_CATEGORIES: Array<'All' | PostCategory> = [
  'All',
  'Studio',
  'Artist',
  'Broadcast',
  'Social',
];

function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

function formatShortDate(iso: string | null): string {
  if (!iso) return 'Recent';
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return 'Recent';
  return new Date(ts).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export function BackstageView({
  snapshot,
  onBackToStudio,
  onOpenChart,
  onOpenTrack,
  onOpenAdmin,
  onNavigate,
  embedded = false,
  onScrollToNews,
}: BackstageViewProps) {
  const prefersReducedMotion = useReducedMotion();
  const { hosts, shows, segments, tracks, posts = [], live_state } = snapshot;

  const [categoryFilter, setCategoryFilter] = useState<'All' | PostCategory>('All');
  const [selectedPost, setSelectedPost] = useState<StudioPost | null>(null);
  const [selectedRoom, setSelectedRoom] = useState<StudioRoom | null>(null);
  const [speakingHostId, setSpeakingHostId] = useState<string | null>(null);
  const [readingPostId, setReadingPostId] = useState<string | null>(null);

  useEffect(() => {
    if (embedded) return;
    updateClientSeo({
      title: 'Backstage — Inside Studio A | Jacobi Music TV',
      description:
        'Go behind the glass at Jacobi Music TV. Explore the live rundown cue sheet, Studio A rooms, backstage dispatches, and meet the six hosts and producers.',
    });
  }, [embedded]);

  useEffect(() => {
    return () => {
      stopHostSpeech();
    };
  }, []);

  useEffect(() => {
    if (!selectedPost && !selectedRoom) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stopHostSpeech();
        setReadingPostId(null);
        setSelectedPost(null);
        setSelectedRoom(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedPost, selectedRoom]);

  const activeShow = useMemo(() => {
    if (live_state.active_show_id) {
      const match = shows.find((s) => s.id === live_state.active_show_id);
      if (match) return match;
    }
    return shows[0] ?? null;
  }, [live_state.active_show_id, shows]);

  const activeSegments = useMemo(() => {
    if (!activeShow) return [];
    return segments
      .filter((s) => s.show_id === activeShow.id)
      .sort((a, b) => a.sort_order - b.sort_order);
  }, [activeShow, segments]);

  const totalRundownSeconds = useMemo(
    () => activeSegments.reduce((sum, seg) => sum + (seg.duration || 0), 0),
    [activeSegments]
  );

  const backstagePosts = useMemo(() => {
    const allowed = new Set<PostCategory>(['Studio', 'Artist', 'Broadcast', 'Social']);
    return [...posts]
      .filter((p) => allowed.has(p.category))
      .sort((a, b) => {
        const ta = new Date(a.published_at || a.created_at).getTime();
        const tb = new Date(b.published_at || b.created_at).getTime();
        return tb - ta;
      });
  }, [posts]);

  const filteredPosts = useMemo(() => {
    if (categoryFilter === 'All') return backstagePosts;
    return backstagePosts.filter((p) => p.category === categoryFilter);
  }, [backstagePosts, categoryFilter]);

  const getHost = (hostId: string | null) =>
    hostId ? hosts.find((h) => h.id === hostId) ?? null : null;

  const getTrack = (trackId: string | null) =>
    trackId ? tracks.find((t) => t.id === trackId) ?? null : null;

  const scrollToSection = (sectionId: string) => {
    document.getElementById(sectionId)?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    });
  };

  const handleToggleHostVoice = (hostId: string) => {
    if (speakingHostId === hostId) {
      stopHostSpeech();
      setSpeakingHostId(null);
      return;
    }
    const host = hosts.find((h) => h.id === hostId);
    if (!host) return;
    const meta = getCrewPersonality(host.id, host.name, host.role, host.bio);
    setReadingPostId(null);
    setSpeakingHostId(host.id);
    speakAsHost(meta.voiceIntro, host, () => {
      setSpeakingHostId((cur) => (cur === host.id ? null : cur));
    });
  };

  const handleToggleReadStory = (post: StudioPost) => {
    if (readingPostId === post.id) {
      stopHostSpeech();
      setReadingPostId(null);
      return;
    }
    const host = getHost(post.host_id) ?? hosts[0] ?? {
      voice_name: '',
      voice_pitch: 1,
      voice_rate: 1,
      voice_lang: 'en-US',
    };
    setSpeakingHostId(null);
    setReadingPostId(post.id);
    speakAsHost(`${post.title}. ${post.excerpt || post.body.slice(0, 260)}`, host, () => {
      setReadingPostId((cur) => (cur === post.id ? null : cur));
    });
  };

  const WrapperTag = embedded ? 'section' : 'div';
  const InnerTag = embedded ? 'div' : 'main';

  return (
    <WrapperTag
      id={embedded ? 'backstage-section' : undefined}
      className={
        embedded
          ? 'pt-8 border-t border-white/[0.1] scroll-mt-20 space-y-12'
          : 'min-h-screen bg-[#05070C] text-[#F5F5F7]'
      }
    >
      {/* Shared Unified Header */}
      {!embedded && (
        <SiteHeader
          active="backstage"
          onNavigate={
            onNavigate ??
            ((path: string) => {
              if (path === '/') onBackToStudio();
              else if (path === '/chart') onOpenChart();
              else window.location.assign(path);
            })
          }
        />
      )}

      {/* Full-Bleed Hero on standalone /backstage */}
      {!embedded && (
        <PageHero
          kicker="CH 04 · Backstage"
          title="Backstage"
          description="Step behind the glass before the red light turns on — cue sheets, studio rooms, and crew dispatches."
          imageUrl="/assets/backstage/vinyl_controlroom.jpg"
          imageAlt="Jacobi Music TV control room and vinyl desk"
          crewHosts={hosts}
          portraitsLabel={`${hosts.length} crew members`}
          onNavigate={onNavigate}
          actions={
            <>
              <button
                type="button"
                onClick={() => scrollToSection('backstage-rundown')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold studio-btn-amber cursor-pointer whitespace-nowrap"
              >
                <span>View cue sheet</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('backstage-stories')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold bg-black/50 hover:bg-black/70 border border-white/[0.18] text-white backdrop-blur-md cursor-pointer transition-colors whitespace-nowrap"
              >
                <span>Backstage stories</span>
              </button>
            </>
          }
        />
      )}

      <InnerTag
        className={
          embedded
            ? 'space-y-12'
            : 'max-w-[1360px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-14'
        }
      >
        {/* Embedded-only inline header */}
        {embedded && (
          <section className="relative rounded-2xl overflow-hidden bg-[#141416] border border-white/[0.08] min-h-[300px] flex items-end">
            <img
              src="/assets/backstage/vinyl_controlroom.jpg"
              alt="Control room inside Jacobi Music Studio A"
              className="absolute inset-0 w-full h-full object-cover object-center"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-black via-black/65 to-black/20"
            />
            <div className="relative z-10 p-6 sm:p-10 max-w-2xl space-y-3">
              <p className="text-xs font-semibold text-[#38BDF8]">Backstage · Studio A</p>
              <h2 className="font-display text-2xl sm:text-4xl font-bold text-[#F5F5F7] tracking-tight leading-[1.08] text-balance">
                Behind the glass before the red light turns on
              </h2>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => scrollToSection('backstage-rundown')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs font-semibold studio-btn-amber cursor-pointer"
                >
                  <span>View cue sheet</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (onScrollToNews) onScrollToNews();
                    else scrollToSection('backstage-stories');
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs font-semibold bg-[#1C1C1E]/90 hover:bg-[#2C2C30] border border-white/[0.14] text-white cursor-pointer transition-colors"
                >
                  <span>Backstage stories</span>
                </button>
              </div>
            </div>
          </section>
        )}

        {/* Quiet Production Summary Row */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4 border-y border-white/[0.08] py-6">
          <div>
            <p className="text-xs text-[#8E8E93]">Studio Crew</p>
            <p className="font-display text-2xl sm:text-3xl font-bold text-[#F5F5F7] tabular-nums mt-1">
              {hosts.length}
            </p>
            <p className="text-xs text-[#98989D] mt-0.5">Hosts &amp; producers</p>
          </div>
          <div>
            <p className="text-xs text-[#8E8E93]">Active Rundown</p>
            <p className="font-display text-2xl sm:text-3xl font-bold text-[#F5F5F7] tabular-nums mt-1">
              {activeSegments.length}
            </p>
            <p className="text-xs text-[#98989D] mt-0.5 tabular-nums">
              {formatDuration(totalRundownSeconds)} total runtime
            </p>
          </div>
          <div>
            <p className="text-xs text-[#8E8E93]">Backstage Stories</p>
            <p className="font-display text-2xl sm:text-3xl font-bold text-[#F5F5F7] tabular-nums mt-1">
              {backstagePosts.length}
            </p>
            <p className="text-xs text-[#98989D] mt-0.5">Studio, artist &amp; show logs</p>
          </div>
          <div>
            <p className="text-xs text-[#8E8E93]">Rotation Catalog</p>
            <p className="font-display text-2xl sm:text-3xl font-bold text-[#F5F5F7] tabular-nums mt-1">
              {tracks.length}
            </p>
            <p className="text-xs text-[#98989D] mt-0.5">Active tracks in studio</p>
          </div>
        </section>

        {/* Live Show Cue Sheet / Teleprompter Scripts */}
        <section id="backstage-rundown" className="space-y-5 scroll-mt-20">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-[#0EA5E9]">Production Desk</p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F5F5F7] tracking-tight">
                Live Rundown &amp; Cue Sheet
              </h2>
              <p className="text-sm text-[#98989D] mt-1">
                {activeShow
                  ? `${activeShow.title} · ${activeShow.date}`
                  : 'No active show loaded yet.'}
              </p>
            </div>
            <button
              type="button"
              onClick={onBackToStudio}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0EA5E9] hover:text-[#7DD3FC] transition-colors cursor-pointer self-start sm:self-auto"
            >
              <span>Watch live studio</span>
              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          {activeSegments.length === 0 ? (
            <div className="rounded-2xl bg-[#141416] border border-white/[0.08] px-6 py-10 text-center text-sm text-[#98989D]">
              Cue sheet segments added in Admin Console will appear here automatically.
            </div>
          ) : (
            <div className="rounded-2xl bg-[#141416] border border-white/[0.08] divide-y divide-white/[0.06] overflow-hidden">
              {activeSegments.map((seg, idx) => {
                const host = getHost(seg.host_id);
                const trk = getTrack(seg.track_id);
                const isLiveNow = live_state.active_segment_id === seg.id;
                return (
                  <div
                    key={seg.id}
                    className={`p-4 sm:p-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-start transition-colors ${
                      isLiveNow ? 'bg-[#0EA5E9]/[0.08]' : 'hover:bg-white/[0.02]'
                    }`}
                  >
                    <div className="md:col-span-3 flex items-center gap-3 min-w-0">
                      <span
                        className={`font-mono text-sm font-bold tabular-nums w-7 shrink-0 ${
                          isLiveNow ? 'text-[#0EA5E9]' : 'text-[#8E8E93]'
                        }`}
                      >
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#F5F5F7] flex items-center gap-2">
                          <span>{SEGMENT_LABELS[seg.type]}</span>
                          {isLiveNow && (
                            <span className="text-[11px] font-semibold text-[#0EA5E9]">
                              · On air
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-[#98989D] truncate mt-0.5 tabular-nums">
                          {formatDuration(seg.duration)}
                          {host ? ` · ${host.name}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="md:col-span-6 space-y-1 min-w-0">
                      {trk ? (
                        <button
                          type="button"
                          onClick={() => onOpenTrack(trk.slug)}
                          className="text-sm font-semibold text-[#F5F5F7] hover:text-[#0EA5E9] transition-colors text-left cursor-pointer"
                        >
                          {trk.title} — {trk.artist}
                        </button>
                      ) : (
                        <p className="text-sm font-semibold text-[#F5F5F7]">
                          {host ? `${host.name} at the desk` : 'Studio cue'}
                        </p>
                      )}
                      {seg.script && (
                        <p className="text-xs text-[#A1A1A6] leading-relaxed">
                          “{seg.script}”
                        </p>
                      )}
                    </div>

                    <div className="md:col-span-3 flex items-center md:justify-end gap-2.5">
                      {host && (
                        <>
                          <div className="w-8 h-8 rounded-full overflow-hidden bg-[#05070C] border border-white/15 shrink-0">
                            {host.avatar_url && (
                              <img
                                src={host.avatar_url}
                                alt={host.name}
                                className="w-full h-full object-cover object-top"
                              />
                            )}
                          </div>
                          <span className="text-xs text-[#D1D1D6] truncate">{host.role}</span>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Inside the Rooms Gallery */}
        <section className="space-y-5">
          <div>
            <p className="text-xs font-semibold text-[#0EA5E9]">Studio Spaces</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F5F5F7] tracking-tight">
              Inside the Rooms
            </h2>
            <p className="text-sm text-[#98989D] mt-1">
              Click any room to see how audio, framing, and live preparation come together.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {STUDIO_ROOMS.map((room, idx) => (
              <motion.button
                key={room.id}
                type="button"
                initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.25, delay: idx * 0.05 }}
                onClick={() => setSelectedRoom(room)}
                className="group text-left flex flex-col gap-3 cursor-pointer"
              >
                <div className="relative aspect-[16/10] rounded-2xl overflow-hidden bg-[#141416] border border-white/[0.08] group-hover:border-white/[0.2] transition-colors">
                  <img
                    src={room.image}
                    alt={room.title}
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                </div>
                <div className="space-y-1 px-0.5">
                  <p className="text-xs text-[#98989D]">{room.subtitle}</p>
                  <h3 className="font-display text-lg font-bold text-[#F5F5F7] group-hover:text-[#0EA5E9] transition-colors">
                    {room.title}
                  </h3>
                  <p className="text-xs text-[#98989D] leading-relaxed line-clamp-2">
                    {room.description}
                  </p>
                </div>
              </motion.button>
            ))}
          </div>
        </section>

        {/* Backstage & Studio Dispatches (standalone only — unified page renders LiveNewsFeed above) */}
        {!embedded && (
        <>
        <section id="backstage-stories" className="space-y-5 scroll-mt-20">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-[#0EA5E9]">Dispatches</p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F5F5F7] tracking-tight">
                Backstage Stories
              </h2>
              <p className="text-sm text-[#98989D] mt-1">
                {filteredPosts.length} published {filteredPosts.length === 1 ? 'story' : 'stories'} from
                behind the desk, interviews, and rehearsals.
              </p>
            </div>

            <div className="studio-tab-tray rounded-lg p-0.5 flex items-center gap-0.5 overflow-x-auto">
              {BACKSTAGE_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap cursor-pointer transition-all ${
                    categoryFilter === cat
                      ? 'studio-tab-active'
                      : 'text-[#98989D] hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {filteredPosts.length === 0 ? (
            <div className="rounded-2xl bg-[#141416] border border-white/[0.08] px-6 py-10 text-center text-sm text-[#98989D]">
              No backstage stories found in this category yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-5 gap-y-7">
              {filteredPosts.map((post) => {
                const host = getHost(post.host_id);
                return (
                  <article
                    key={post.id}
                    onClick={() => setSelectedPost(post)}
                    className="group flex flex-col gap-2.5 cursor-pointer"
                  >
                    <div className="relative aspect-[16/10] rounded-xl overflow-hidden bg-[#141416] border border-white/[0.08] group-hover:border-white/[0.2] transition-colors">
                      {post.cover_url ? (
                        <img
                          src={post.cover_url}
                          alt={post.title}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-br from-[#0EA5E9]/25 to-[#141416]" />
                      )}
                    </div>
                    <div className="space-y-1 px-0.5">
                      <div className="flex items-center gap-2 text-[11px] text-[#98989D]">
                        <span className="font-semibold text-[#0EA5E9]">{post.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Clock className="w-3 h-3" aria-hidden="true" />
                          {formatShortDate(post.published_at || post.created_at)}
                        </span>
                        {host && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="truncate">{host.name}</span>
                          </>
                        )}
                      </div>
                      <h3 className="font-display text-base font-bold text-[#F5F5F7] leading-snug line-clamp-2 group-hover:text-[#0EA5E9] transition-colors">
                        {post.title}
                      </h3>
                      {post.excerpt && (
                        <p className="text-xs text-[#98989D] leading-relaxed line-clamp-2">
                          {post.excerpt}
                        </p>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Crew Directory with Voice Intros */}
        <section className="pt-8 border-t border-white/[0.08] space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-[#0EA5E9]">The Team</p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F5F5F7] tracking-tight">
                Meet the Backstage Crew
              </h2>
              <p className="text-sm text-[#98989D] mt-1">
                Listen to each host introduce their role inside Studio A.
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums text-[#8E8E93]">
              {hosts.length} crew members
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-5 gap-y-7">
            {hosts.map((host) => {
              const meta = getCrewPersonality(host.id, host.name, host.role, host.bio);
              const isSpeaking = speakingHostId === host.id;
              return (
                <article
                  key={host.id}
                  className="flex flex-col gap-3 rounded-2xl bg-[#141416] border border-white/[0.08] p-4"
                >
                  <div className="flex items-center gap-3.5">
                    <div className="w-14 h-14 rounded-xl overflow-hidden bg-[#05070C] border border-white/[0.1] shrink-0">
                      {host.avatar_url && (
                        <img
                          src={host.avatar_url}
                          alt={host.name}
                          className="w-full h-full object-cover object-top"
                        />
                      )}
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-display text-base font-bold text-[#F5F5F7] truncate">
                        {host.name}
                      </h3>
                      <p className="text-xs text-[#98989D] truncate">{host.role}</p>
                      <p className="text-[11px] text-[#0EA5E9] mt-0.5 truncate">{meta.archetype}</p>
                    </div>
                  </div>
                  <p className="text-xs text-[#A1A1A6] leading-relaxed">{host.bio}</p>
                  <p className="text-[11px] text-[#8E8E93]">{meta.traits.join(' · ')}</p>
                  <div className="mt-auto pt-2 flex items-center justify-between gap-2 border-t border-white/[0.06]">
                    <p className="text-[11px] italic text-[#D1D1D6] truncate">
                      “{meta.catchphrase}”
                    </p>
                    <button
                      type="button"
                      onClick={() => handleToggleHostVoice(host.id)}
                      className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        isSpeaking
                          ? 'bg-[#0EA5E9] text-[#03131F]'
                          : 'bg-[#1C1C1E] hover:bg-[#2C2C30] border border-white/[0.1] text-[#F5F5F7]'
                      }`}
                    >
                      {isSpeaking ? (
                        <>
                          <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Stop</span>
                        </>
                      ) : (
                        <>
                          <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Voice</span>
                        </>
                      )}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
        </>
        )}
      </InnerTag>

      {!embedded && (
        <SiteFooter
          onGoHome={onBackToStudio}
          onOpenChart={onOpenChart}
          onOpenBackstage={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          onOpenSitemap={() => (onNavigate ? onNavigate('/sitemap') : window.location.assign('/sitemap'))}
          onOpenAdmin={onOpenAdmin}
          onSelectNewsCategory={(cat) => {
            const path = cat === 'All' ? '/news' : `/news?category=${encodeURIComponent(cat)}`;
            if (onNavigate) onNavigate(path);
            else window.location.assign(path);
          }}
          onScrollToSection={(id) => {
            const go = onNavigate ?? ((p: string) => window.location.assign(p));
            if (id === 'crew-section') go('/crew');
            else if (id === 'viewer-panel') go('/chat');
            else go('/');
          }}
        />
      )}

      {/* Room Detail Lightbox */}
      <AnimatePresence>
        {selectedRoom && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedRoom(null)}
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="room-modal-title"
              initial={prefersReducedMotion ? false : { opacity: 0, y: 16, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, y: 12, scale: 0.98 }}
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-2xl w-full rounded-2xl overflow-hidden bg-[#141416] border border-white/[0.12] shadow-2xl"
            >
              <button
                type="button"
                onClick={() => setSelectedRoom(null)}
                aria-label="Close room details"
                className="absolute top-3.5 right-3.5 z-10 w-9 h-9 rounded-full bg-black/70 text-white hover:bg-[#0EA5E9] flex items-center justify-center cursor-pointer transition-colors border border-white/15"
              >
                <X className="w-4 h-4" />
              </button>
              <div className="aspect-[16/9] bg-[#0A0A0C]">
                <img
                  src={selectedRoom.image}
                  alt={selectedRoom.title}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-6 space-y-3">
                <p className="text-xs font-semibold text-[#0EA5E9]">{selectedRoom.subtitle}</p>
                <h3
                  id="room-modal-title"
                  className="font-display text-2xl font-bold text-[#F5F5F7]"
                >
                  {selectedRoom.title}
                </h3>
                <p className="text-sm text-[#D1D1D6] leading-relaxed">
                  {selectedRoom.description}
                </p>
                <p className="text-xs text-[#98989D] pt-2 border-t border-white/[0.08]">
                  {selectedRoom.details.join(' · ')}
                </p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Backstage Story Reader Modal */}
      <AnimatePresence>
        {selectedPost && (() => {
          const host = getHost(selectedPost.host_id);
          const isReading = readingPostId === selectedPost.id;
          return (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => {
                stopHostSpeech();
                setReadingPostId(null);
                setSelectedPost(null);
              }}
              className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
            >
              <motion.div
                role="dialog"
                aria-modal="true"
                aria-labelledby="backstage-story-title"
                initial={prefersReducedMotion ? false : { opacity: 0, y: 16, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={prefersReducedMotion ? undefined : { opacity: 0, y: 12, scale: 0.98 }}
                onClick={(e) => e.stopPropagation()}
                className="relative max-w-2xl w-full max-h-[88vh] overflow-y-auto bg-[#141416] text-[#F5F5F7] rounded-2xl border border-white/[0.12] shadow-2xl"
              >
                <button
                  type="button"
                  onClick={() => {
                    stopHostSpeech();
                    setReadingPostId(null);
                    setSelectedPost(null);
                  }}
                  aria-label="Close story"
                  className="absolute top-3.5 right-3.5 z-10 w-9 h-9 rounded-full bg-black/70 text-white hover:bg-[#0EA5E9] flex items-center justify-center cursor-pointer transition-colors border border-white/15"
                >
                  <X className="w-4 h-4" />
                </button>

                {selectedPost.cover_url && (
                  <div className="aspect-[16/8] bg-[#0A0A0C]">
                    <img
                      src={selectedPost.cover_url}
                      alt={selectedPost.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-top"
                    />
                  </div>
                )}

                <div className="p-6 sm:p-8 space-y-4">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#98989D]">
                    <span className="font-semibold text-[#0EA5E9]">{selectedPost.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatShortDate(selectedPost.published_at || selectedPost.created_at)}</span>
                    {host && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{host.name}</span>
                      </>
                    )}
                  </div>
                  <h3
                    id="backstage-story-title"
                    className="font-display text-2xl sm:text-3xl font-bold text-[#F5F5F7] leading-tight"
                  >
                    {selectedPost.title}
                  </h3>
                  {selectedPost.excerpt && (
                    <p className="text-base text-[#D1D1D6] font-medium leading-relaxed">
                      {selectedPost.excerpt}
                    </p>
                  )}
                  <div className="space-y-3 pt-3 border-t border-white/[0.1] text-sm text-[#E5E5EA] leading-relaxed">
                    {(selectedPost.body || selectedPost.excerpt)
                      .split(/\n{2,}/)
                      .filter(Boolean)
                      .map((paragraph, idx) => (
                        <p key={idx}>{paragraph}</p>
                      ))}
                  </div>
                  <div className="flex justify-end pt-4 border-t border-white/[0.1]">
                    <button
                      type="button"
                      onClick={() => handleToggleReadStory(selectedPost)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold studio-btn-amber cursor-pointer"
                    >
                      {isReading ? (
                        <>
                          <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Stop audio</span>
                        </>
                      ) : (
                        <>
                          <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Read aloud</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          );
        })()}
      </AnimatePresence>
    </WrapperTag>
  );
}
