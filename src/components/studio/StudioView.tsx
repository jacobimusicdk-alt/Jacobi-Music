import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  ArrowUp,
  CalendarDays,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Disc3,
  ListMusic,
  Maximize2,
  MessageSquare,
  Minimize2,
  Monitor,
  Newspaper,
  Pause,
  Play,
  Radio,
  Repeat,
  Send,
  SlidersHorizontal,
  Trophy,
  Tv,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  ArtistWithStats,
  CameraMode,
  ChartEntry,
  Host,
  PostCategory,
  ReactionBurst,
  ScreenMode,
  Segment,
  StudioSnapshot,
  Track,
} from '../../types/studio';
import { useAuth } from '../../context/AuthContext';
import { getAutoHostScene, getHostScenes } from '../../data/hostMedia';
import { type PageRoute, SITE_MAP_TREE } from '../../data/navigation';
import { updateClientSeo } from '../../lib/seoClient';
import { studioApi } from '../../lib/studioApi';
import { speakAsHost, stopHostSpeech } from '../../utils/hostSpeech';
import { JacobiLogo } from '../JacobiLogo';
import { SiteFooter } from '../SiteFooter';
import { SiteHeader } from '../SiteHeader';
import { resolveSitemapHref } from '../SitemapBoxes';
import {
  FeaturedArticlesSection,
  FeaturedArtistsSection,
  MeetTheHostsFooterBand,
  StationIntroBand,
  StationPromoBento,
} from './HomeShowcaseSections';
import { PlaybookSlider } from './PlaybookSlider';
import { StudioAudioBar } from './StudioAudioBar';
import { StudioClock } from './StudioClock';
import { StudioStage } from './StudioStage';
import { Top100JukeboxSlider } from './Top100JukeboxSlider';
import { type TvChannelId } from './TvChannelBar';
import { TvChannelStage } from './TvChannelStage';
import { TvProgramGuide } from './TvProgramGuide';
import { VideosShortsSlider } from './VideosShortsSlider';

interface StudioViewProps {
  snapshot: StudioSnapshot;
  reactions: ReactionBurst[];
  highlightedPostId: string | null;
  connected: boolean;
  onNavigate: (path: string) => void;
  onOpenAdmin: () => void;
  onOpenChart: () => void;
  onOpenBackstage: () => void;
  onOpenTrack?: (slug: string) => void;
  initialSection?: string | null;
}

const SEGMENT_LABELS: Record<Segment['type'], string> = {
  intro: 'Intro',
  track: 'Track',
  interview: 'Interview',
  news: 'News',
  outro: 'Outro',
};

function readInitialChannel(): TvChannelId {
  if (typeof window === 'undefined') return 'studio';
  const ch = new URLSearchParams(window.location.search).get('ch');
  if (ch === 'chart' || ch === 'newsdesk' || ch === 'backstage' || ch === 'studio') {
    return ch;
  }
  return 'studio';
}

function readInitialShowId(): string | null {
  if (typeof window === 'undefined') return null;
  return new URLSearchParams(window.location.search).get('show');
}

export function StudioView({
  snapshot,
  reactions,
  highlightedPostId,
  connected,
  onNavigate,
  onOpenAdmin,
  onOpenChart,
  onOpenBackstage,
  initialSection,
}: StudioViewProps) {
  const { user, firebaseUser, token: authToken } = useAuth();
  const { hosts, shows, segments, tracks, posts = [], chat_messages = [], live_state } = snapshot;

  const [activeChannel, setActiveChannel] = useState<TvChannelId>(() => readInitialChannel());
  const [localShowId, setLocalShowId] = useState<string | null>(
    () => readInitialShowId() ?? live_state.active_show_id
  );
  const [localSegmentId, setLocalSegmentId] = useState<string | null>(live_state.active_segment_id);
  const [isShowRunning, setIsShowRunning] = useState<boolean>(live_state.is_playing);
  const [loop24x7, setLoop24x7] = useState<boolean>(true);
  const [cameraMode, setCameraMode] = useState<CameraMode>(live_state.camera_mode);
  const [screenMode, setScreenMode] = useState<ScreenMode>(live_state.screen_mode);
  const [ttsEnabled, setTtsEnabled] = useState(true);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [beatLevel, setBeatLevel] = useState(0);
  const [lowerThirdVisible, setLowerThirdVisible] = useState(false);
  const [lowerThirdHostOverride, setLowerThirdHostOverride] = useState<Host | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [spotlightHostOverrideId, setSpotlightHostOverrideId] = useState<string | null>(null);
  const [theaterMode, setTheaterMode] = useState(false);
  const [directorOpen, setDirectorOpen] = useState(false);
  const [railTab, setRailTab] = useState<'upnext' | 'chat'>('upnext');
  const [selectedTrackOverride, setSelectedTrackOverride] = useState<Track | null>(null);
  const [quickChatText, setQuickChatText] = useState('');
  const [quickChatSending, setQuickChatSending] = useState(false);
  const [hostSceneOverrideId, setHostSceneOverrideId] = useState<string | null>(null);
  const [sceneHostId, setSceneHostId] = useState<string | null>(null);

  // Live Top 100 chart entries + interactive voting state
  const [chartEntries, setChartEntries] = useState<ChartEntry[]>([]);
  const [votedTrackIds, setVotedTrackIds] = useState<string[]>([]);
  const [votingTrackId, setVotingTrackId] = useState<string | null>(null);
  const [voteError, setVoteError] = useState<string | null>(null);
  const [featuredArtists, setFeaturedArtists] = useState<ArtistWithStats[]>([]);

  const loadLiveChart = useCallback(async () => {
    try {
      const data = await studioApi.getChart({ week: 'live', limit: 100 }, authToken);
      setChartEntries(data.entries);
      setVotedTrackIds(data.voted_track_ids);
    } catch {
      // Fallback gracefully to snapshot.tracks in Jukebox
    }
  }, [authToken]);

  useEffect(() => {
    void loadLiveChart();
  }, [loadLiveChart, tracks.length]);

  useEffect(() => {
    let active = true;
    studioApi
      .listArtists()
      .then((list) => {
        if (active && Array.isArray(list)) setFeaturedArtists(list);
      })
      .catch(() => {
        // Gracefully hide artist spotlight if unavailable
      });
    return () => {
      active = false;
    };
  }, []);

  const votedSet = useMemo(() => new Set(votedTrackIds), [votedTrackIds]);

  const handleVoteTrack = useCallback(
    async (track: Track) => {
      setVoteError(null);
      if (!user || !authToken) {
        onNavigate('/signup');
        return;
      }
      setVotingTrackId(track.id);
      try {
        const freshToken = firebaseUser ? await firebaseUser.getIdToken() : authToken;
        const res = await studioApi.voteTrack(track.id, freshToken);
        setVotedTrackIds(res.voted_track_ids);
        setChartEntries((prev) =>
          prev
            .map((entry) =>
              entry.track.id === track.id
                ? { ...entry, votes: res.track.votes, score: res.track.score, track: res.track }
                : entry
            )
            .sort((a, b) => b.votes - a.votes || a.track.created_at.localeCompare(b.track.created_at))
            .map((entry, idx) => ({
              ...entry,
              rank: idx + 1,
              peak_rank: Math.min(entry.peak_rank, idx + 1),
              movement: entry.prev_rank !== null ? entry.prev_rank - (idx + 1) : null,
            }))
        );
      } catch (err) {
        setVoteError(err instanceof Error ? err.message : 'Could not record your vote.');
      } finally {
        setVotingTrackId(null);
      }
    },
    [user, authToken, firebaseUser, onNavigate]
  );

  const lastNonceRef = useRef(live_state.lower_third_nonce);
  const ltTimerRef = useRef<number | null>(null);
  const autoAdvanceRef = useRef<number | null>(null);

  useEffect(() => {
    updateClientSeo({
      title: 'Jacobi Music TV — 24/7 Online Music TV Station',
      description:
        'Watch Jacobi Music TV live across Studio A, Top 100 TV, Newsdesk 24/7, and Backstage. Explore the TV program guide, live hosts, and community voting.',
      type: 'website',
    });
  }, []);

  useEffect(() => {
    const requestedShow = readInitialShowId();
    if (requestedShow && shows.some((s) => s.id === requestedShow)) {
      setLocalShowId(requestedShow);
      setActiveChannel('studio');
    }
    const requestedCh = readInitialChannel();
    if (requestedCh) setActiveChannel(requestedCh);
  }, [shows]);

  useEffect(() => {
    setCameraMode(live_state.camera_mode);
  }, [live_state.camera_mode]);

  useEffect(() => {
    if (!initialSection) return;
    const timer = window.setTimeout(() => {
      document.getElementById(initialSection)?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    }, 120);
    return () => window.clearTimeout(timer);
  }, [initialSection]);

  useEffect(() => {
    setScreenMode(live_state.screen_mode);
  }, [live_state.screen_mode]);

  useEffect(() => {
    if (live_state.active_show_id && !readInitialShowId()) {
      setLocalShowId(live_state.active_show_id);
    }
  }, [live_state.active_show_id]);

  useEffect(() => {
    if (live_state.active_segment_id) setLocalSegmentId(live_state.active_segment_id);
  }, [live_state.active_segment_id]);

  useEffect(() => {
    setIsShowRunning(live_state.is_playing);
  }, [live_state.is_playing]);

  useEffect(() => {
    if (live_state.lower_third_nonce !== lastNonceRef.current) {
      lastNonceRef.current = live_state.lower_third_nonce;
      const targetHost =
        hosts.find((h) => h.id === live_state.lower_third_host_id) ?? null;
      if (targetHost) {
        setLowerThirdHostOverride(targetHost);
        setLowerThirdVisible(true);
        if (ltTimerRef.current) window.clearTimeout(ltTimerRef.current);
        ltTimerRef.current = window.setTimeout(() => setLowerThirdVisible(false), 6000);
      }
    }
  }, [live_state.lower_third_nonce, live_state.lower_third_host_id, hosts]);

  const activeShow = useMemo(() => {
    return (
      shows.find((s) => s.id === localShowId) ??
      shows.find((s) => s.status === 'published' || s.status === 'live') ??
      shows[0] ??
      null
    );
  }, [shows, localShowId]);

  const showSegments = useMemo(() => {
    if (!activeShow) return [];
    return segments
      .filter((s) => s.show_id === activeShow.id)
      .sort((a, b) => a.sort_order - b.sort_order);
  }, [segments, activeShow]);

  const activeSegmentIndex = useMemo(() => {
    const idx = showSegments.findIndex((s) => s.id === localSegmentId);
    return idx >= 0 ? idx : 0;
  }, [showSegments, localSegmentId]);

  const activeSegment = showSegments[activeSegmentIndex] ?? null;

  const activeHost = useMemo(() => {
    if (spotlightHostOverrideId) {
      const override = hosts.find((h) => h.id === spotlightHostOverrideId);
      if (override) return override;
    }
    if (activeSegment?.host_id) {
      const found = hosts.find((h) => h.id === activeSegment.host_id);
      if (found) return found;
    }
    return hosts.find((h) => h.active && h.position === 'center') ?? hosts[0] ?? null;
  }, [spotlightHostOverrideId, activeSegment, hosts]);

  const activeTrack = useMemo(() => {
    if (selectedTrackOverride) return selectedTrackOverride;
    if (activeSegment?.track_id) {
      const found = tracks.find((t) => t.id === activeSegment.track_id);
      if (found) return found;
    }
    return tracks[0] ?? null;
  }, [selectedTrackOverride, activeSegment, tracks]);

  const showLowerThirdForHost = useCallback((host: Host | null) => {
    if (!host) return;
    setLowerThirdHostOverride(host);
    setLowerThirdVisible(true);
    if (ltTimerRef.current) window.clearTimeout(ltTimerRef.current);
    ltTimerRef.current = window.setTimeout(() => setLowerThirdVisible(false), 5500);
  }, []);

  const stepSegment = useCallback(
    (dir: -1 | 1) => {
      if (showSegments.length === 0) return;
      setSelectedTrackOverride(null);
      setSpotlightHostOverrideId(null);

      const rawNext = activeSegmentIndex + dir;
      // 24/7 continuous TV broadcast: when reaching the end of a show, seamlessly advance to the next show
      if (loop24x7 && dir === 1 && rawNext >= showSegments.length && shows.length > 1 && activeShow) {
        const currentShowIdx = shows.findIndex((s) => s.id === activeShow.id);
        for (let offset = 1; offset <= shows.length; offset += 1) {
          const candidate = shows[(currentShowIdx + offset) % shows.length];
          const candidateSegs = segments
            .filter((s) => s.show_id === candidate.id)
            .sort((a, b) => a.sort_order - b.sort_order);
          if (candidateSegs.length > 0) {
            setLocalShowId(candidate.id);
            const firstSeg = candidateSegs[0];
            setLocalSegmentId(firstSeg.id);
            if (firstSeg.type === 'track') setScreenMode('now_playing');
            else if (firstSeg.type === 'interview') setScreenMode('closeup');
            showLowerThirdForHost(hosts.find((h) => h.id === firstSeg.host_id) ?? null);
            return;
          }
        }
      }

      const nextIdx = (rawNext + showSegments.length) % showSegments.length;
      const nextSeg = showSegments[nextIdx];
      setLocalSegmentId(nextSeg.id);
      if (nextSeg.type === 'track') {
        setScreenMode('now_playing');
      } else if (nextSeg.type === 'interview') {
        setScreenMode('closeup');
      }
      const nextHost = hosts.find((h) => h.id === nextSeg.host_id) ?? null;
      showLowerThirdForHost(nextHost);
    },
    [showSegments, activeSegmentIndex, loop24x7, shows, activeShow, segments, hosts, showLowerThirdForHost]
  );

  useEffect(() => {
    if (autoAdvanceRef.current) {
      window.clearTimeout(autoAdvanceRef.current);
      autoAdvanceRef.current = null;
    }

    if (!isShowRunning || !activeSegment || activeChannel !== 'studio') {
      stopHostSpeech();
      setIsSpeaking(false);
      return;
    }

    showLowerThirdForHost(activeHost);
    if (activeSegment.type === 'track') {
      setScreenMode('now_playing');
    }

    const advanceAfterMs = Math.max(8, activeSegment.duration || 22) * 1000;

    if (ttsEnabled && activeSegment.script.trim() && activeHost) {
      setIsSpeaking(true);
      speakAsHost(activeSegment.script, activeHost, () => {
        setIsSpeaking(false);
      });
    } else {
      setIsSpeaking(false);
    }

    autoAdvanceRef.current = window.setTimeout(() => {
      stepSegment(1);
    }, advanceAfterMs);

    return () => {
      if (autoAdvanceRef.current) window.clearTimeout(autoAdvanceRef.current);
    };
  }, [isShowRunning, activeSegment?.id, activeChannel, ttsEnabled]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    return () => {
      stopHostSpeech();
      if (ltTimerRef.current) window.clearTimeout(ltTimerRef.current);
      if (autoAdvanceRef.current) window.clearTimeout(autoAdvanceRef.current);
    };
  }, []);

  const handleStartToggle = () => {
    if (!isShowRunning) {
      setActiveChannel('studio');
      setSelectedTrackOverride(null);
      setSpotlightHostOverrideId(null);
      if (!activeSegment && showSegments[0]) {
        setLocalSegmentId(showSegments[0].id);
      }
      setIsShowRunning(true);
      showLowerThirdForHost(activeHost);
    } else {
      setIsShowRunning(false);
      stopHostSpeech();
      setIsSpeaking(false);
    }
  };

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  const scrollToSection = useCallback((id: string) => {
    setMenuOpen(false);
    window.setTimeout(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  }, []);

  const handleSelectShow = useCallback(
    (id: string) => {
      setSelectedTrackOverride(null);
      setSpotlightHostOverrideId(null);
      setLocalShowId(id);
      setActiveChannel('studio');
      const first = segments
        .filter((s) => s.show_id === id)
        .sort((a, b) => a.sort_order - b.sort_order)[0];
      setLocalSegmentId(first?.id ?? null);
      setIsShowRunning(false);
      scrollToSection('studio-stage');
    },
    [segments, scrollToSection]
  );

  const goToNewsCategory = useCallback(
    (category: 'All' | PostCategory) => {
      setMenuOpen(false);
      onNavigate(category === 'All' ? '/news' : `/news?category=${encodeURIComponent(category)}`);
    },
    [onNavigate]
  );

  const handleSitemapSelect = useCallback(
    (route: PageRoute, sub?: string) => {
      setMenuOpen(false);
      if (route === 'crew' && sub?.startsWith('host-')) {
        const slug = sub.replace('host-', '').toLowerCase();
        const matched = hosts.find((h) => h.name.toLowerCase().includes(slug));
        if (matched) {
          onNavigate(`/crew/${encodeURIComponent(matched.slug || matched.id)}`);
          return;
        }
      }
      onNavigate(resolveSitemapHref(route, sub));
    },
    [hosts, onNavigate]
  );

  const topChartTracks = tracks.slice(0, 5);
  const latestPosts = posts.slice(0, 4);
  const recentChat = chat_messages.slice(-14);

  const multiviewPreviews = useMemo(
    () => ({
      studio: '/assets/aistudio/1121_13b6aa37.png',
      chart: topChartTracks[0]?.cover_url || '/assets/backstage/studio_live.jpg',
      newsdesk: latestPosts[0]?.cover_url || '/assets/backstage/vinyl_controlroom.jpg',
      backstage: '/assets/aistudio/Maya_Youtube_for_06adae5b.png',
    }),
    [topChartTracks, latestPosts]
  );

  const hostsWithScenes = useMemo(
    () => hosts.filter((h) => getHostScenes(h).length > 0),
    [hosts]
  );
  const scenePickerHost = useMemo(() => {
    if (sceneHostId) {
      const picked = hostsWithScenes.find((h) => h.id === sceneHostId);
      if (picked) return picked;
    }
    if (activeHost && getHostScenes(activeHost).length > 0) return activeHost;
    return hostsWithScenes[0] ?? null;
  }, [sceneHostId, hostsWithScenes, activeHost]);

  const availableHostScenes = useMemo(
    () => getHostScenes(scenePickerHost),
    [scenePickerHost]
  );

  const activeHostScene = useMemo(() => {
    if (hostSceneOverrideId === 'stage') return null;
    if (hostSceneOverrideId) {
      for (const h of hostsWithScenes) {
        const match = getHostScenes(h).find((s) => s.id === hostSceneOverrideId);
        if (match) return match;
      }
    }
    if (activeHost && getHostScenes(activeHost).length > 0 && isShowRunning) {
      return getAutoHostScene(activeHost, {
        segmentType: activeSegment?.type,
        hasReactions: reactions.length > 0,
        isSpeaking,
      });
    }
    return null;
  }, [hostSceneOverrideId, hostsWithScenes, activeHost, isShowRunning, activeSegment?.type, reactions.length, isSpeaking]);

  const handleSendReaction = useCallback(
    (emoji: string) => {
      void studioApi.sendReaction(emoji, user?.display_name || 'Viewer').catch(() => {});
    },
    [user]
  );

  const handleQuickChatSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      const text = quickChatText.trim();
      if (!text || quickChatSending) return;
      setQuickChatSending(true);
      try {
        await studioApi.postChat(user?.display_name || 'Studio Viewer', text);
        setQuickChatText('');
      } catch {
        // Keep draft if send fails
      } finally {
        setQuickChatSending(false);
      }
    },
    [quickChatText, quickChatSending, user]
  );

  const channelHeadline =
    activeChannel === 'studio'
      ? activeShow?.title || 'Jacobi Music TV'
      : activeChannel === 'chart'
        ? 'Top 100 Countdown'
        : activeChannel === 'newsdesk'
          ? 'Newsdesk 24/7'
          : 'Backstage & Studio A';

  const channelSubline =
    activeChannel === 'studio'
      ? `${activeHost ? `Live host: ${activeHost.name}` : 'Studio A broadcast'}${
          activeSegment ? ` · ${SEGMENT_LABELS[activeSegment.type]}` : ''
        }`
      : activeChannel === 'chart'
        ? 'Play top tracks and vote for this week’s #1'
        : activeChannel === 'newsdesk'
          ? 'Continuous music headlines, releases & interviews'
          : 'Inside Studio A production and on-air crew';

  return (
    <div className="min-h-screen bg-[#05070C] text-[#F1F5F9] overflow-x-hidden">
      <SiteHeader
        active="studio"
        onNavigate={onNavigate}
        menuOpen={menuOpen}
        onToggleMenu={() => setMenuOpen((prev) => !prev)}
        rightSlot={
          <button
            type="button"
            onClick={handleStartToggle}
            className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold studio-btn-amber cursor-pointer whitespace-nowrap"
          >
            {isShowRunning ? (
              <>
                <Pause className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                <span>Pause TV</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                <span>Watch Live</span>
              </>
            )}
          </button>
        }
      />

      {/* Dark Slide-Over Navigation Menu */}
      <AnimatePresence>
        {menuOpen && (
          <div
            className="fixed inset-0 z-50 flex justify-end"
            role="dialog"
            aria-modal="true"
            aria-label="TV station navigation"
          >
            <motion.button
              type="button"
              aria-label="Close menu backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={() => setMenuOpen(false)}
              className="absolute inset-0 bg-black/70 backdrop-blur-sm cursor-pointer"
            />
            <motion.nav
              id="studio-burger-menu"
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 320, damping: 32 }}
              className="relative w-full max-w-lg bg-[#141416] border-l border-white/[0.1] shadow-2xl h-full flex flex-col"
            >
              <div className="h-14 px-5 border-b border-white/[0.08] flex items-center justify-between shrink-0">
                <JacobiLogo className="h-7" />
                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  aria-label="Close menu"
                  className="inline-flex items-center justify-center w-8 h-8 rounded-lg hover:bg-white/[0.08] text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-6">
                <div className="space-y-2">
                  <p className="text-[11px] font-semibold text-[#8E8E93] px-1">Channels &amp; Pages</p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                    {[
                      { path: '/', label: 'Live TV', icon: Tv },
                      { path: '/guide', label: 'TV Guide', icon: CalendarDays },
                      { path: '/news', label: 'Newsdesk', icon: Newspaper },
                      { path: '/chart', label: 'Top 100', icon: Trophy },
                      { path: '/backstage', label: 'Backstage', icon: SlidersHorizontal },
                      { path: '/crew', label: 'Crew', icon: Users },
                      { path: '/chat', label: 'Live Chat', icon: MessageSquare },
                      { action: 'schedule', label: 'Lineup', icon: ListMusic },
                    ].map((item) => {
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.label}
                          type="button"
                          onClick={() => {
                            if ('action' in item) {
                              scrollToSection('tv-program-guide');
                            } else {
                              setMenuOpen(false);
                              onNavigate(item.path);
                            }
                          }}
                          className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-[#F5F5F7] bg-[#1C1C1E] hover:bg-[#2C2C30] transition-colors cursor-pointer text-left"
                        >
                          <Icon className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" aria-hidden="true" />
                          <span className="truncate">{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Full Sitemap inside drawer */}
                <div className="space-y-3 pt-4 border-t border-white/[0.08]">
                  <div className="flex items-center justify-between px-1">
                    <p className="text-[11px] font-semibold text-[#8E8E93]">Station Directory</p>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onNavigate('/sitemap');
                      }}
                      className="text-[11px] font-semibold text-[#38BDF8] hover:underline cursor-pointer"
                    >
                      Open sitemap
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-x-5 gap-y-5">
                    {SITE_MAP_TREE.map((section) => (
                      <div key={section.id} className="space-y-1.5 min-w-0">
                        <button
                          type="button"
                          onClick={() => handleSitemapSelect(section.id)}
                          className="font-display text-sm font-bold text-white hover:text-[#38BDF8] transition-colors text-left cursor-pointer"
                        >
                          {section.label}
                        </button>
                        <ul className="space-y-1">
                          {section.items.map((item) => (
                            <li key={item.label}>
                              <button
                                type="button"
                                onClick={() => handleSitemapSelect(section.id, item.sub)}
                                className="text-xs text-[#98989D] hover:text-white hover:underline underline-offset-4 decoration-[#38BDF8] text-left transition-colors cursor-pointer leading-snug"
                              >
                                {item.label}
                              </button>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>

                {shows.length > 0 && (
                  <div className="space-y-2 pt-4 border-t border-white/[0.08]">
                    <label
                      htmlFor="burger-show-select"
                      className="block text-[11px] font-semibold text-[#8E8E93] px-1"
                    >
                      Tune to Show
                    </label>
                    <select
                      id="burger-show-select"
                      value={activeShow?.id ?? ''}
                      onChange={(e) => {
                        handleSelectShow(e.target.value);
                        setMenuOpen(false);
                      }}
                      className="w-full studio-input rounded-lg px-3 py-2 text-xs font-semibold cursor-pointer"
                    >
                      {shows.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.title}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-4 border-t border-white/[0.08]">
                  <button
                    type="button"
                    onClick={() => {
                      handleStartToggle();
                      setMenuOpen(false);
                    }}
                    className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      isShowRunning ? 'studio-btn-coral' : 'studio-btn-amber'
                    }`}
                  >
                    {isShowRunning ? (
                      <>
                        <Pause className="w-4 h-4 fill-current" aria-hidden="true" />
                        <span>Pause TV</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                        <span>Watch Live</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const next = !ttsEnabled;
                      setTtsEnabled(next);
                      if (!next) {
                        stopHostSpeech();
                        setIsSpeaking(false);
                      }
                    }}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold bg-[#1C1C1E] hover:bg-[#2C2C30] border border-white/[0.1] text-white cursor-pointer transition-colors"
                  >
                    {ttsEnabled ? (
                      <Volume2 className="w-4 h-4 text-[#38BDF8]" aria-hidden="true" />
                    ) : (
                      <VolumeX className="w-4 h-4" aria-hidden="true" />
                    )}
                    <span>{ttsEnabled ? 'Voice: On' : 'Voice: Off'}</span>
                  </button>
                </div>
              </div>

              <div className="px-5 py-3 border-t border-white/[0.08] bg-[#0A0A0C] flex items-center justify-between gap-2 text-xs text-[#98989D] shrink-0">
                <span>{connected ? 'Broadcast connected' : 'Reconnecting...'}</span>
                <span className="font-mono text-[10px] text-[#8E8E93]">Jacobi Music TV</span>
              </div>
            </motion.nav>
          </div>
        )}
      </AnimatePresence>

      <main className="w-full flex flex-col">
        {/* Full-Bleed Live TV Hero — Always First at the Very Top */}
        <section id="studio-stage" className="relative w-full scroll-mt-14 bg-[#05070C]">
          {activeChannel === 'studio' ? (
            <StudioStage
              hero
              hosts={hosts}
              activeHost={activeHost}
              activeSegment={activeSegment}
              activeTrack={activeTrack}
              cameraMode={cameraMode}
              screenMode={screenMode}
              isShowRunning={isShowRunning}
              isSpeaking={isSpeaking}
              beatLevel={beatLevel}
              lowerThirdHost={lowerThirdHostOverride ?? activeHost}
              lowerThirdVisible={lowerThirdVisible}
              subtitleText={
                isShowRunning || activeSegment?.script
                  ? activeSegment?.script || ''
                  : ''
              }
              bannerMessage={
                live_state.banner_message.trim()
                  ? live_state.banner_message
                  : highlightedPostId
                    ? `JUST IN: ${posts.find((p) => p.id === highlightedPostId)?.title || ''}`
                    : ''
              }
              reactions={reactions}
              hostSceneUrl={activeHostScene?.src ?? null}
              hostSceneLabel={activeHostScene?.label ?? null}
              hostSceneAspect={activeHostScene?.aspect ?? null}
              onSelectHost={(host) => {
                setSpotlightHostOverrideId(host.id);
                setHostSceneOverrideId(null);
                showLowerThirdForHost(host);
                setCameraMode('closeup');
              }}
            />
          ) : (
            <div className="h-[calc(100svh-56px)] min-h-[480px] max-h-[820px] flex flex-col justify-center bg-[#05070C] px-4 sm:px-6 lg:px-8">
              <div className="max-w-[1360px] w-full mx-auto">
                <TvChannelStage
                  channel={activeChannel}
                  tracks={tracks}
                  posts={posts}
                  hosts={hosts}
                  onPlayTrack={(track) => {
                    setSelectedTrackOverride(track);
                    setActiveChannel('studio');
                    setScreenMode('now_playing');
                    setIsShowRunning(true);
                  }}
                  onNavigate={onNavigate}
                />
              </div>
            </div>
          )}

          {/* Subtle Bottom Hero Caption Overlay (matches CrewPage hero aesthetic) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-[#05070C]/95 via-[#05070C]/50 to-transparent z-10"
          />
          <div className="absolute inset-x-0 bottom-0 z-20 pointer-events-none">
            <div className="max-w-[1360px] mx-auto px-5 sm:px-8 lg:px-10 pb-5 sm:pb-7 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-1 min-w-0 max-w-2xl">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-mono font-semibold uppercase tracking-wider">
                  <span
                    className={`inline-flex items-center gap-1.5 ${
                      activeChannel === 'studio' && isShowRunning ? 'text-emerald-400' : 'text-[#38BDF8]'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        activeChannel === 'studio' && isShowRunning
                          ? 'bg-emerald-400 animate-pulse'
                          : 'bg-[#38BDF8]'
                      }`}
                      aria-hidden="true"
                    />
                    {activeChannel === 'studio' && isShowRunning
                      ? 'On Air · 24/7'
                      : activeChannel === 'studio'
                        ? 'CH 01 · Studio A'
                        : activeChannel === 'chart'
                          ? 'CH 02 · Live Chart'
                          : activeChannel === 'newsdesk'
                            ? 'CH 03 · 24/7 Feed'
                            : 'CH 04 · Behind the Scenes'}
                  </span>
                  <span className="text-white/25 hidden sm:inline" aria-hidden="true">
                    ·
                  </span>
                  <StudioClock className="hidden sm:inline text-white/75 font-normal" />
                </div>
                <h1 className="font-display text-3xl sm:text-5xl font-bold text-white tracking-tight leading-tight truncate">
                  {channelHeadline}
                </h1>
                <p className="text-xs sm:text-sm text-[#E2E8F0]/90 truncate">
                  {channelSubline}
                </p>
              </div>

              <div className="flex items-center gap-2 pointer-events-auto shrink-0">
                <button
                  type="button"
                  onClick={handleStartToggle}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold studio-btn-amber cursor-pointer whitespace-nowrap"
                >
                  {isShowRunning ? (
                    <>
                      <Pause className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                      <span>Pause TV</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                      <span>Watch Live</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={onOpenChart}
                  className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-black/45 hover:bg-white/[0.14] border border-white/[0.16] text-white backdrop-blur-md cursor-pointer transition-colors whitespace-nowrap"
                >
                  <Trophy className="w-3.5 h-3.5 text-[#38BDF8]" aria-hidden="true" />
                  <span>Vote Top 100</span>
                </button>

                {activeChannel === 'studio' && (
                  <>
                    <button
                      type="button"
                      onClick={() => setLoop24x7((v) => !v)}
                      aria-pressed={loop24x7}
                      title="Automatically continue to the next show 24/7"
                      className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border cursor-pointer transition-colors backdrop-blur-md whitespace-nowrap ${
                        loop24x7
                          ? 'bg-[#0EA5E9]/20 border-[#38BDF8]/50 text-[#7DD3FC]'
                          : 'bg-black/45 border-white/[0.14] text-white/80 hover:text-white'
                      }`}
                    >
                      <Repeat className="w-3.5 h-3.5" aria-hidden="true" />
                      <span className="hidden sm:inline">24/7</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const next = !ttsEnabled;
                        setTtsEnabled(next);
                        if (!next) {
                          stopHostSpeech();
                          setIsSpeaking(false);
                        }
                      }}
                      aria-label={ttsEnabled ? 'Mute host voice' : 'Enable host voice'}
                      className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-black/45 hover:bg-black/65 border border-white/[0.14] text-white backdrop-blur-md cursor-pointer transition-colors"
                    >
                      {ttsEnabled ? (
                        <Volume2 className="w-4 h-4 text-[#38BDF8]" aria-hidden="true" />
                      ) : (
                        <VolumeX className="w-4 h-4 text-white/70" aria-hidden="true" />
                      )}
                    </button>

                    {user?.role === 'admin' && (
                      <button
                        type="button"
                        onClick={() => setDirectorOpen((v) => !v)}
                        aria-expanded={directorOpen}
                        aria-label="Toggle studio cameras"
                        className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border cursor-pointer transition-colors backdrop-blur-md whitespace-nowrap ${
                          directorOpen
                            ? 'bg-[#0EA5E9]/20 border-[#38BDF8]/50 text-[#7DD3FC]'
                            : 'bg-black/45 border-white/[0.14] text-white/80 hover:text-white'
                        }`}
                      >
                        <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                        <span className="hidden md:inline">Cameras</span>
                      </button>
                    )}
                  </>
                )}

                <button
                  type="button"
                  onClick={() => setTheaterMode((v) => !v)}
                  aria-label={theaterMode ? 'Exit theater mode' : 'Enter theater mode'}
                  className="hidden lg:inline-flex items-center justify-center w-9 h-9 rounded-lg bg-black/45 hover:bg-black/65 border border-white/[0.14] text-white/80 hover:text-white backdrop-blur-md transition-colors cursor-pointer"
                >
                  {theaterMode ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Everything Below the Hero */}
        <div className="max-w-[1360px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-5 pb-24 space-y-6">

              {/* Collapsible Studio Camera & Screen Switcher (hidden by default for clean TV view) */}
              <AnimatePresence>
                {directorOpen && activeChannel === 'studio' && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2.5 p-3 rounded-xl bg-[#0E0E10] border border-white/[0.08]">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => stepSegment(-1)}
                          aria-label="Previous segment"
                          className="p-2 rounded-lg bg-[#1C1C1E] hover:bg-[#2C2C30] border border-white/[0.08] text-white cursor-pointer"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => stepSegment(1)}
                          aria-label="Next segment"
                          className="p-2 rounded-lg bg-[#1C1C1E] hover:bg-[#2C2C30] border border-white/[0.08] text-white cursor-pointer"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <div className="studio-tab-tray rounded-lg p-0.5 flex items-center gap-0.5">
                          <Camera className="w-3.5 h-3.5 text-[#8E8E93] mx-1.5" aria-hidden="true" />
                          {(
                            [
                              { id: 'wide', label: 'Wide' },
                              { id: 'closeup', label: 'Close-up' },
                              { id: 'twoshot', label: 'Two-shot' },
                            ] as const
                          ).map((cam) => (
                            <button
                              key={cam.id}
                              type="button"
                              onClick={() => setCameraMode(cam.id)}
                              className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer transition-all ${
                                cameraMode === cam.id
                                  ? 'studio-tab-active'
                                  : 'text-[#98989D] hover:text-white'
                              }`}
                            >
                              {cam.label}
                            </button>
                          ))}
                        </div>

                        <div className="studio-tab-tray rounded-lg p-0.5 flex items-center gap-0.5">
                          <Monitor className="w-3.5 h-3.5 text-[#8E8E93] mx-1.5" aria-hidden="true" />
                          {(
                            [
                              { id: 'logo', label: 'Logo' },
                              { id: 'now_playing', label: 'Now playing' },
                              { id: 'visualizer', label: 'Visualizer' },
                              { id: 'closeup', label: 'Host' },
                            ] as const
                          ).map((scr) => (
                            <button
                              key={scr.id}
                              type="button"
                              onClick={() => setScreenMode(scr.id)}
                              className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer transition-all ${
                                screenMode === scr.id
                                  ? 'studio-tab-active'
                                  : 'text-[#98989D] hover:text-white'
                              }`}
                            >
                              {scr.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {availableHostScenes.length > 0 && (
                      <div className="mt-2 p-3 rounded-xl bg-[#0E0E10] border border-white/[0.08] space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#8E8E93]">
                              Studio Cam
                            </span>
                            <div className="flex items-center gap-1">
                              {hostsWithScenes.map((h) => {
                                const isSel = scenePickerHost?.id === h.id;
                                return (
                                  <button
                                    key={h.id}
                                    type="button"
                                    onClick={() => setSceneHostId(h.id)}
                                    className={`px-2 py-0.5 rounded text-[10px] font-semibold transition-colors cursor-pointer ${
                                      isSel
                                        ? 'bg-[#0EA5E9] text-[#03131F]'
                                        : 'bg-[#1C1C1E] text-[#98989D] hover:text-white'
                                    }`}
                                  >
                                    {h.name.split(' ')[0]}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                          {activeHostScene && (
                            <button
                              type="button"
                              onClick={() => setHostSceneOverrideId('stage')}
                              className="text-[11px] font-semibold text-[#38BDF8] hover:underline cursor-pointer"
                            >
                              Back to main stage
                            </button>
                          )}
                        </div>
                        <div className="flex items-center gap-2 overflow-x-auto pb-1">
                          {availableHostScenes.map((scene) => {
                            const selected = activeHostScene?.id === scene.id;
                            return (
                              <button
                                key={scene.id}
                                type="button"
                                onClick={() => setHostSceneOverrideId(scene.id)}
                                className={`group shrink-0 w-28 rounded-lg overflow-hidden border text-left transition-all cursor-pointer ${
                                  selected
                                    ? 'border-[#38BDF8] ring-1 ring-[#38BDF8]/60'
                                    : 'border-white/[0.1] hover:border-white/[0.25]'
                                }`}
                              >
                                <div className="relative h-14 bg-[#141416] overflow-hidden">
                                  {scene.aspect !== 'wide' && (
                                    <img
                                      src={scene.src}
                                      alt=""
                                      aria-hidden="true"
                                      loading="lazy"
                                      referrerPolicy="no-referrer"
                                      className="absolute inset-0 w-full h-full object-cover scale-110 blur-md opacity-45 pointer-events-none"
                                    />
                                  )}
                                  <img
                                    src={scene.src}
                                    alt={scene.label}
                                    loading="lazy"
                                    referrerPolicy="no-referrer"
                                    className={`relative z-10 w-full h-full ${
                                      scene.aspect === 'wide'
                                        ? 'object-cover object-top'
                                        : 'object-contain object-center'
                                    }`}
                                  />
                                  <div
                                    aria-hidden="true"
                                    className="absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-black/85 to-transparent z-20 pointer-events-none"
                                  />
                                  <span className="absolute bottom-1 left-1.5 right-1.5 text-[10px] font-semibold text-white truncate z-30">
                                    {scene.label}
                                  </span>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>

          {/* 1. Clear Station Orientation, CTAs, Breaking Ticker & Channel Switcher */}
          <StationIntroBand
            posts={posts}
            highlightedPostId={highlightedPostId}
            activeChannel={activeChannel}
            isLiveRunning={isShowRunning}
            multiviewPreviews={multiviewPreviews}
            artistCount={featuredArtists.length}
            postCount={posts.length}
            onSelectChannel={(ch) => {
              setActiveChannel(ch);
              if (ch !== 'studio') {
                stopHostSpeech();
                setIsSpeaking(false);
              }
            }}
            onWatchLive={() => {
              setActiveChannel('studio');
              setIsShowRunning(true);
              scrollToSection('studio-stage');
            }}
            onOpenChart={onOpenChart}
            onOpenArtists={() => onNavigate('/artists')}
            onOpenGuides={() => onNavigate('/guide')}
            onOpenNews={() => onNavigate('/news')}
            onSelectPost={(post) => onNavigate(`/news?story=${encodeURIComponent(post.slug)}`)}
          />

          {/* 2. Videos & YouTube Shorts Concept Slider (Visual-First!) */}
          <VideosShortsSlider
            tracks={tracks}
            onWatchLive={() => {
              setActiveChannel('studio');
              setIsShowRunning(true);
              scrollToSection('studio-stage');
            }}
            onNavigate={onNavigate}
          />

          {/* 3. Image-First Music Articles Slider */}
          <FeaturedArticlesSection
            posts={posts}
            onOpenStory={(slug) => onNavigate(`/news?story=${encodeURIComponent(slug)}`)}
            onOpenAllNews={(category) =>
              onNavigate(
                category
                  ? `/news?category=${encodeURIComponent(category)}`
                  : '/news'
              )
            }
          />

          {/* 4. Image-First Featured Artists Slider */}
          <FeaturedArtistsSection
            artists={featuredArtists}
            onOpenArtist={(slug) => onNavigate(`/artists/${encodeURIComponent(slug)}`)}
            onOpenAllArtists={() => onNavigate('/artists')}
            onOpenChart={onOpenChart}
          />

          {/* 5. Music Playbook — 20 Studio Tips Visual Slider */}
          <PlaybookSlider
            hosts={hosts}
            onOpenFullPlaybook={() => onNavigate('/guide')}
            onOpenHost={(slug) => onNavigate(`/crew/${encodeURIComponent(slug)}`)}
          />

          {/* 6. Interactive Cover-Flow Top 100 Jukebox */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className="text-[11px] font-medium text-[#38BDF8] leading-none mb-1">Listener-Voted Chart</p>
                <h2 className="font-display text-lg sm:text-xl font-bold text-white tracking-tight">
                  Top 100 Jukebox
                </h2>
              </div>
              <p className="text-[11px] sm:text-xs text-[#94A3B8]">
                Browse one record at a time, press play, or vote it up the chart.
              </p>
            </div>

            <Top100JukeboxSlider
              entries={chartEntries}
              tracksFallback={tracks}
              votedTrackIds={votedSet}
              votingTrackId={votingTrackId}
              activeTrackId={activeTrack?.id ?? null}
              isPlayingAudio={isShowRunning || Boolean(selectedTrackOverride)}
              isSignedIn={Boolean(user && authToken)}
              voteError={voteError}
              onPlayTrack={(track) => {
                setSelectedTrackOverride(track);
                setActiveChannel('studio');
                setScreenMode('now_playing');
                setIsShowRunning(true);
                scrollToSection('studio-stage');
              }}
              onVoteTrack={(track) => void handleVoteTrack(track)}
              onOpenTrack={(slug) => onNavigate(`/track/${encodeURIComponent(slug)}`)}
              onOpenChart={onOpenChart}
              onRequireSignIn={() => onNavigate('/signup')}
            />
          </div>

          {/* 5. High-Impact Asymmetric Promo Bento (Free Account, 20 Studio Guides, Backstage) */}
          <StationPromoBento
            isSignedIn={Boolean(user && authToken)}
            onSignUp={() => onNavigate('/signup')}
            onOpenChart={onOpenChart}
            onOpenGuides={() => onNavigate('/guide')}
            onOpenChat={() => onNavigate('/chat')}
            onOpenBackstage={onOpenBackstage}
          />

          {/* 6. Compact Split: Top 100 Hot 5 + Live Studio Rail (Up Next / Chat) */}
          <section className="pt-6 border-t border-white/[0.08] grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            <div className={theaterMode ? 'lg:col-span-12 space-y-3' : 'lg:col-span-6 space-y-3'}>
              <div className="flex items-end justify-between gap-2">
                <div>
                  <p className="text-[11px] font-medium text-[#38BDF8] leading-none mb-1">Live Standings</p>
                  <h2 className="font-display text-lg sm:text-xl font-bold text-white tracking-tight leading-tight">
                    Top 100 Hot 5
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={onOpenChart}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#94A3B8] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>Full chart</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#38BDF8]" aria-hidden="true" />
                </button>
              </div>

              <div className="rounded-2xl bg-[#0B1018] border border-white/[0.08] divide-y divide-white/[0.06] overflow-hidden">
                {topChartTracks.length === 0 ? (
                  <p className="p-6 text-xs text-[#94A3B8] text-center">No tracks yet.</p>
                ) : (
                  (chartEntries.length > 0
                    ? chartEntries.slice(0, 5)
                    : topChartTracks.map((t, i) => ({ rank: i + 1, votes: t.votes || 0, track: t }))
                  ).map((item) => {
                    const trk = item.track;
                    const hasVoted = votedSet.has(trk.id);
                    const isVoting = votingTrackId === trk.id;
                    return (
                      <div
                        key={trk.id}
                        className="px-3.5 py-2 flex items-center gap-2.5 hover:bg-white/[0.03] transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => onNavigate(`/track/${encodeURIComponent(trk.slug || trk.id)}`)}
                          className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                        >
                          <span
                            className={`font-mono text-xs font-bold tabular-nums w-5 shrink-0 ${
                              item.rank === 1 ? 'text-[#F59E0B]' : 'text-[#38BDF8]'
                            }`}
                          >
                            {item.rank}
                          </span>
                          <div className="w-8 h-8 rounded-md overflow-hidden bg-[#141B26] shrink-0">
                            {trk.cover_url ? (
                              <img
                                src={trk.cover_url}
                                alt={trk.title}
                                loading="lazy"
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover object-top"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center">
                                <Disc3 className="w-3.5 h-3.5 text-[#94A3B8]" aria-hidden="true" />
                              </div>
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="font-display text-xs font-bold text-white truncate">
                              {trk.title}
                            </p>
                            <p className="text-[11px] text-[#94A3B8] truncate">{trk.artist}</p>
                          </div>
                        </button>

                        <button
                          type="button"
                          disabled={isVoting}
                          onClick={() => void handleVoteTrack(trk)}
                          title={hasVoted ? 'Remove vote' : 'Vote for this track'}
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-mono font-semibold tabular-nums transition-colors cursor-pointer disabled:opacity-50 shrink-0 ${
                            hasVoted
                              ? 'bg-emerald-500/18 text-emerald-300 border border-emerald-400/40'
                              : 'bg-[#141B26] hover:bg-[#0EA5E9]/20 text-[#E2E8F0] hover:text-[#7DD3FC] border border-white/[0.1]'
                          }`}
                        >
                          {hasVoted ? (
                            <Check className="w-3 h-3" aria-hidden="true" />
                          ) : (
                            <ArrowUp className="w-3 h-3" aria-hidden="true" />
                          )}
                          <span>{item.votes}</span>
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {!theaterMode && (
              <div className="lg:col-span-6 space-y-3 flex flex-col">
                <div className="flex items-end justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-medium text-[#38BDF8] leading-none mb-1">Studio A Desk</p>
                    <h2 className="font-display text-lg sm:text-xl font-bold text-white tracking-tight leading-tight">
                      Live Queue &amp; Chat
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('/chat')}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#94A3B8] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span>Open chat room</span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#38BDF8]" aria-hidden="true" />
                  </button>
                </div>

                <aside
                  aria-label="Live broadcast queue and chat"
                  className="rounded-2xl bg-[#0B1018] border border-white/[0.08] flex flex-col overflow-hidden flex-1 min-h-[240px] max-h-[272px]"
                >
                  <div className="grid grid-cols-2 border-b border-white/[0.08] shrink-0">
                    <button
                      type="button"
                      onClick={() => setRailTab('upnext')}
                      className={`py-3 text-xs font-semibold transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                        railTab === 'upnext'
                          ? 'text-white border-b-2 border-[#38BDF8] bg-white/[0.03]'
                          : 'text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      <ListMusic className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Up Next</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setRailTab('chat')}
                      className={`py-3 text-xs font-semibold transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                        railTab === 'chat'
                          ? 'text-white border-b-2 border-[#38BDF8] bg-white/[0.03]'
                          : 'text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Live Chat</span>
                    </button>
                  </div>

                  {railTab === 'upnext' ? (
                    <div className="flex-1 overflow-y-auto divide-y divide-white/[0.06]">
                      {showSegments.length === 0 ? (
                        <p className="p-5 text-xs text-[#94A3B8] text-center">
                          No segments queued for this show yet.
                        </p>
                      ) : (
                        showSegments.map((seg, idx) => {
                          const host = hosts.find((h) => h.id === seg.host_id);
                          const trk = seg.track_id ? tracks.find((t) => t.id === seg.track_id) : null;
                          const isActive = seg.id === activeSegment?.id;
                          return (
                            <button
                              key={seg.id}
                              type="button"
                              onClick={() => {
                                setActiveChannel('studio');
                                setSelectedTrackOverride(null);
                                setSpotlightHostOverrideId(null);
                                setLocalSegmentId(seg.id);
                                if (seg.type === 'track') setScreenMode('now_playing');
                                showLowerThirdForHost(host ?? null);
                              }}
                              className={`w-full px-3.5 py-2.5 text-left transition-colors cursor-pointer flex items-start gap-2.5 ${
                                isActive ? 'bg-[#38BDF8]/14' : 'hover:bg-white/[0.04]'
                              }`}
                            >
                              <span
                                className={`font-mono text-[10px] font-bold tabular-nums pt-0.5 w-5 shrink-0 ${
                                  isActive ? 'text-[#38BDF8]' : 'text-[#94A3B8]'
                                }`}
                              >
                                {String(idx + 1).padStart(2, '0')}
                              </span>
                              <div className="min-w-0 flex-1">
                                <p
                                  className={`text-xs font-semibold truncate ${
                                    isActive ? 'text-[#7DD3FC]' : 'text-[#F1F5F9]'
                                  }`}
                                >
                                  {trk ? `${trk.title} — ${trk.artist}` : host?.name || 'Studio A'}
                                </p>
                                <p className="text-[11px] text-[#94A3B8] truncate">
                                  {SEGMENT_LABELS[seg.type]} · {seg.duration}s
                                </p>
                              </div>
                            </button>
                          );
                        })
                      )}
                    </div>
                  ) : (
                    <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5">
                      {recentChat.length === 0 ? (
                        <p className="text-xs text-[#94A3B8] text-center py-6">
                          No viewer messages yet. Be the first to say hello!
                        </p>
                      ) : (
                        recentChat.map((msg) => (
                          <div key={msg.id} className="text-xs leading-snug">
                            <span className="font-semibold text-[#38BDF8] mr-1.5">
                              {msg.author}
                            </span>
                            <span className="text-[#E2E8F0]">{msg.text}</span>
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  <div className="p-3 border-t border-white/[0.08] bg-black/35 shrink-0 space-y-2.5">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-[11px] text-[#94A3B8]">Send reaction</span>
                      <div className="flex items-center gap-1">
                        {['🔥', '🎵', '❤️', '👏'].map((emoji) => (
                          <button
                            key={emoji}
                            type="button"
                            onClick={() => handleSendReaction(emoji)}
                            aria-label={`Send ${emoji} reaction to live stage`}
                            className="w-8 h-7 rounded-md bg-[#141B26] hover:bg-[#1E293B] border border-white/[0.08] text-sm transition-transform active:scale-90 cursor-pointer flex items-center justify-center"
                          >
                            {emoji}
                          </button>
                        ))}
                      </div>
                    </div>

                    {railTab === 'upnext' ? (
                      <button
                        type="button"
                        onClick={() => onNavigate('/guide')}
                        className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold bg-[#141B26] hover:bg-[#1E293B] text-white transition-colors cursor-pointer"
                      >
                        <CalendarDays className="w-3.5 h-3.5 text-[#38BDF8]" aria-hidden="true" />
                        <span>Full TV Guide</span>
                      </button>
                    ) : (
                      <form onSubmit={handleQuickChatSubmit} className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={quickChatText}
                          onChange={(e) => setQuickChatText(e.target.value)}
                          placeholder={user ? `Chat as ${user.display_name}...` : 'Send live message...'}
                          maxLength={240}
                          className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-[#141B26] border border-white/[0.1] text-xs text-white placeholder-[#64748B] focus:outline-none focus:border-[#38BDF8]/60"
                        />
                        <button
                          type="submit"
                          disabled={!quickChatText.trim() || quickChatSending}
                          aria-label="Send chat message"
                          className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#0EA5E9] hover:bg-[#38BDF8] disabled:opacity-40 text-[#03131F] transition-colors cursor-pointer shrink-0"
                        >
                          <Send className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </form>
                    )}
                  </div>
                </aside>
              </div>
            )}
          </section>

          {/* 7. Daily TV Program Schedule */}
          <TvProgramGuide
            shows={shows}
            segments={segments}
            hosts={hosts}
            activeShowId={activeShow?.id ?? null}
            isLiveRunning={isShowRunning}
            onSelectShow={handleSelectShow}
            onOpenHost={(slug) => onNavigate(`/crew/${encodeURIComponent(slug)}`)}
            onOpenFullGuide={() => onNavigate('/guide')}
          />

          {/* 8. Meet the Hosts — Moved cleanly to the bottom, right above the footer */}
          <MeetTheHostsFooterBand
            hosts={hosts}
            onOpenCrew={() => onNavigate('/crew')}
            onOpenHost={(slug) => onNavigate(`/crew/${encodeURIComponent(slug)}`)}
            onOpenChat={() => onNavigate('/chat')}
          />

        <StudioAudioBar
          track={activeTrack}
          autoPlay={Boolean((isShowRunning && activeSegment?.type === 'track') || selectedTrackOverride)}
          onBeatLevel={setBeatLevel}
          onPrevSegment={() => stepSegment(-1)}
          onNextSegment={() => stepSegment(1)}
          onOpenQueue={() => {
            setTheaterMode(false);
            setRailTab('upnext');
            scrollToSection('studio-stage');
          }}
        />
        </div>
      </main>

      <SiteFooter
        hasFloatingPlayer
        onGoHome={() => onNavigate('/')}
        onOpenChart={onOpenChart}
        onOpenGuide={() => onNavigate('/guide')}
        onOpenBackstage={onOpenBackstage}
        onOpenSitemap={() => onNavigate('/sitemap')}
        onOpenAdmin={onOpenAdmin}
        onSelectNewsCategory={goToNewsCategory}
        onScrollToSection={(id) => {
          if (id === 'crew-section') onNavigate('/crew');
          else if (id === 'viewer-panel') onNavigate('/chat');
          else if (id === 'live-rundown') scrollToSection('tv-program-guide');
          else scrollToSection(id);
        }}
      />
    </div>
  );
}
