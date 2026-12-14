/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import { ExternalLink } from 'lucide-react';
import { AdminEditorialModal } from './components/AdminEditorialModal';
import { ArchiveSection } from './components/ArchiveSection';
import { ChartsAndStudioFeed } from './components/ChartsAndStudioFeed';
import { CrewAndUniverseSection } from './components/CrewAndUniverseSection';
import { HitlistSection } from './components/HitlistSection';
import { ActiveBroadcastItem, LiveTvPlayer } from './components/LiveTvPlayer';
import { NewsBlogSection } from './components/NewsBlogSection';
import { SubmitStreamModal } from './components/SubmitStreamModal';
import { TopBar } from './components/TopBar';
import { TvGuideSection } from './components/TvGuideSection';
import {
  ArchiveProgram,
  BlogHost,
  BroadcastChannel,
  ChartTrack,
  IMAGES,
  INITIAL_ARCHIVE_PROGRAMS,
  INITIAL_CHANNELS,
  INITIAL_CHART_TRACKS,
  INITIAL_CHAT_MESSAGES,
  INITIAL_NEWS_ARTICLES,
  JACOBI_LEGAL_LINKS,
  JACOBI_YOUTUBE_URL,
  NewsArticle,
  SCHEDULE_SLOTS,
  StudioMessage,
  calculateChartScore,
  getCurrentIsoWeekId,
} from './data/stationData';
import {
  LiveChartTrackDoc,
  NewChartSubmissionInput,
  SaveNewsArticleInput,
  castOrToggleWeeklyVote,
  deleteNewsArticle,
  isAdminUser,
  recordTrackEngagement,
  runMondayChartRollover,
  saveNewsArticle,
  signInWithGoogle,
  signOutUser,
  submitCommunityTrack,
  subscribeAdminNewsArticles,
  subscribeAuth,
  subscribeChartTracks,
  subscribePublishedNewsArticles,
  subscribeUserWeeklyVotes,
} from './lib/firebase';

const STORAGE_KEYS = {
  watchlist: 'jacobi_tv_watchlist_v1',
  reminders: 'jacobi_tv_reminders_v1',
  customPrograms: 'jacobi_tv_custom_programs_v1',
  messages: 'jacobi_tv_messages_v1',
} as const;

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function channelToBroadcastItem(channel: BroadcastChannel): ActiveBroadcastItem {
  return {
    mode: 'live',
    channelId: channel.id,
    channelNumber: channel.number,
    channelName: channel.name,
    title: channel.currentShow,
    subtitle: channel.artistOrHost,
    genre: channel.genre,
    description: channel.description,
    image: channel.image,
    audioProfile: channel.audioProfile,
    hostAvatars: channel.hostAvatars,
    broadcastFrames: channel.broadcastFrames,
    youtubeId: channel.youtubeId,
    durationMinutes: channel.durationMinutes,
    elapsedSeedPercent: channel.elapsedSeedPercent,
  };
}

function pickCoverForProfile(profile: ChartTrack['audioProfile']): string {
  switch (profile) {
    case 'electronic':
      return IMAGES.electronicNight;
    case 'talk':
      return IMAGES.songwriterSession;
    case 'studio':
      return IMAGES.studioLive;
    default:
      return IMAGES.premiereStage;
  }
}

export default function App() {
  const currentWeekId = useMemo(() => getCurrentIsoWeekId(), []);
  const [channels, setChannels] = useState<BroadcastChannel[]>(INITIAL_CHANNELS);
  const [activeChannelId, setActiveChannelId] = useState<string>(INITIAL_CHANNELS[0].id);
  const [customBroadcast, setCustomBroadcast] = useState<ActiveBroadcastItem | null>(null);
  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [adminModalOpen, setAdminModalOpen] = useState(false);

  // Firebase Auth, Live Hitlist & Host-Blog State
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [liveChartDocs, setLiveChartDocs] = useState<LiveChartTrackDoc[]>([]);
  const [votedTrackIds, setVotedTrackIds] = useState<string[]>([]);
  const [votingTrackId, setVotingTrackId] = useState<string | null>(null);
  const [voteFeedback, setVoteFeedback] = useState<string | null>(null);
  const [livePublishedArticles, setLivePublishedArticles] = useState<NewsArticle[]>([]);
  const [adminArticles, setAdminArticles] = useState<NewsArticle[]>([]);

  const isAdmin = useMemo(() => isAdminUser(user), [user]);

  const [watchlist, setWatchlist] = useState<string[]>(() =>
    readStorage<string[]>(STORAGE_KEYS.watchlist, ['arch-1'])
  );
  const [reminders, setReminders] = useState<string[]>(() =>
    readStorage<string[]>(STORAGE_KEYS.reminders, [])
  );
  const [customPrograms, setCustomPrograms] = useState<ArchiveProgram[]>(() =>
    readStorage<ArchiveProgram[]>(STORAGE_KEYS.customPrograms, [])
  );
  const [messages, setMessages] = useState<StudioMessage[]>(() =>
    readStorage<StudioMessage[]>(STORAGE_KEYS.messages, INITIAL_CHAT_MESSAGES)
  );

  // Subscribe to Firebase Auth state
  useEffect(() => {
    const unsubscribe = subscribeAuth((nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  // Subscribe to live public hitlist tracks in Firestore
  useEffect(() => {
    const unsubscribe = subscribeChartTracks(
      (docs) => setLiveChartDocs(docs),
      () => {
        setVoteFeedback('Live-synkronisering til hitlisten er midlertidigt utilgængelig.');
      }
    );
    return unsubscribe;
  }, []);

  // Subscribe to published host news articles
  useEffect(() => {
    const unsubscribe = subscribePublishedNewsArticles(
      (articles) => setLivePublishedArticles(articles),
      () => {
        // Silently keep initial curated articles visible if offline
      }
    );
    return unsubscribe;
  }, []);

  // Subscribe to all articles (incl. drafts) when verified admin opens editorial tools
  useEffect(() => {
    if (!authReady || !isAdmin) {
      setAdminArticles([]);
      return;
    }
    const unsubscribe = subscribeAdminNewsArticles((articles) => setAdminArticles(articles));
    return unsubscribe;
  }, [authReady, isAdmin]);

  // Subscribe to the signed-in user's weekly votes ({weekId}_{trackId}_{uid})
  const userUid = user?.uid ?? null;
  useEffect(() => {
    if (!authReady || !userUid) {
      setVotedTrackIds([]);
      return;
    }
    const unsubscribe = subscribeUserWeeklyVotes(
      userUid,
      currentWeekId,
      (ids) => setVotedTrackIds(ids),
      () => {
        setVoteFeedback('Kunne ikke hente dine ugestemmer.');
      }
    );
    return unsubscribe;
  }, [authReady, userUid, currentWeekId]);

  useEffect(() => {
    if (!voteFeedback) return;
    const timer = window.setTimeout(() => setVoteFeedback(null), 4500);
    return () => window.clearTimeout(timer);
  }, [voteFeedback]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.watchlist, JSON.stringify(watchlist));
    } catch {
      // ignore storage quota issues
    }
  }, [watchlist]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.reminders, JSON.stringify(reminders));
    } catch {
      // ignore
    }
  }, [reminders]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.customPrograms, JSON.stringify(customPrograms));
    } catch {
      // ignore
    }
  }, [customPrograms]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.messages, JSON.stringify(messages));
    } catch {
      // ignore
    }
  }, [messages]);

  const allPrograms = useMemo(
    () => [...customPrograms, ...INITIAL_ARCHIVE_PROGRAMS],
    [customPrograms]
  );

  const liveDocsById = useMemo(() => {
    const map = new Map<string, LiveChartTrackDoc>();
    for (const d of liveChartDocs) {
      map.set(d.id, d);
    }
    return map;
  }, [liveChartDocs]);

  const liveDocIds = useMemo(() => new Set(liveChartDocs.map((d) => d.id)), [liveChartDocs]);

  const chartTracks: ChartTrack[] = useMemo(() => {
    const curatedIds = new Set(INITIAL_CHART_TRACKS.map((t) => t.id));

    const mergedCurated: ChartTrack[] = INITIAL_CHART_TRACKS.map((track) => {
      const liveDoc = liveDocsById.get(track.id);
      if (!liveDoc) return track;

      const votesThisWeek = track.votesThisWeek + liveDoc.votesThisWeek;
      const weeklyPlays = track.weeklyPlays + liveDoc.weeklyPlays;
      const weeklyOutboundClicks = track.weeklyOutboundClicks + liveDoc.weeklyOutboundClicks;
      const weeklyShares = track.weeklyShares + liveDoc.weeklyShares;
      const score = calculateChartScore(
        votesThisWeek,
        weeklyPlays,
        weeklyOutboundClicks,
        weeklyShares
      );

      return {
        ...track,
        votes: votesThisWeek,
        votesThisWeek,
        weeklyPlays,
        weeklyOutboundClicks,
        weeklyShares,
        score,
        lastWeekRank: liveDoc.lastWeekRank ?? track.lastWeekRank,
        peakRank: liveDoc.peakRank ?? track.peakRank,
        weeksOnChart: Math.max(track.weeksOnChart, liveDoc.weeksOnChart),
        spotifyUrl: liveDoc.spotifyUrl || track.spotifyUrl,
        appleMusicUrl: liveDoc.appleMusicUrl || track.appleMusicUrl,
        youtubeUrl: liveDoc.youtubeUrl || track.youtubeUrl,
        soundcloudUrl: liveDoc.soundcloudUrl || track.soundcloudUrl,
        youtubeId: liveDoc.youtubeId || track.youtubeId,
        spotifyTrackId: liveDoc.spotifyTrackId || track.spotifyTrackId,
      };
    });

    const communityTracks: ChartTrack[] = liveChartDocs
      .filter((docItem) => !curatedIds.has(docItem.id))
      .map((docItem, idx) => {
        const searchQ = encodeURIComponent(`${docItem.artistName} ${docItem.title}`);
        return {
          id: docItem.id,
          slug: docItem.slug,
          rank: INITIAL_CHART_TRACKS.length + idx + 1,
          previousRank: docItem.lastWeekRank ?? INITIAL_CHART_TRACKS.length + idx + 1,
          lastWeekRank: docItem.lastWeekRank,
          weeksOnChart: docItem.weeksOnChart || 1,
          peakRank: docItem.peakRank ?? INITIAL_CHART_TRACKS.length + idx + 1,
          isNewEntry: docItem.lastWeekRank === null,
          isCommunitySubmission: true,
          submittedByName: docItem.submittedByName,
          title: docItem.title,
          artist: docItem.artistName,
          genre: docItem.genre,
          duration: docItem.duration,
          votes: docItem.votesThisWeek,
          votesThisWeek: docItem.votesThisWeek,
          weeklyPlays: docItem.weeklyPlays,
          weeklyOutboundClicks: docItem.weeklyOutboundClicks,
          weeklyShares: docItem.weeklyShares,
          score: docItem.score,
          audioProfile: docItem.audioProfile,
          image:
            docItem.coverUrl ||
            (docItem.youtubeId
              ? `https://img.youtube.com/vi/${docItem.youtubeId}/hqdefault.jpg`
              : pickCoverForProfile(docItem.audioProfile)),
          previewUrl: docItem.previewUrl || undefined,
          spotifyUrl: docItem.spotifyUrl || `https://open.spotify.com/search/${searchQ}`,
          appleMusicUrl:
            docItem.appleMusicUrl || `https://music.apple.com/dk/search?term=${searchQ}`,
          youtubeUrl: docItem.youtubeUrl || `https://www.youtube.com/results?search_query=${searchQ}`,
          soundcloudUrl: docItem.soundcloudUrl || `https://soundcloud.com/search?q=${searchQ}`,
          youtubeId: docItem.youtubeId || undefined,
          spotifyTrackId: docItem.spotifyTrackId || undefined,
        };
      });

    return [...mergedCurated, ...communityTracks];
  }, [liveChartDocs, liveDocsById]);

  const rankedTracks = useMemo(
    () => [...chartTracks].sort((a, b) => b.score - a.score || b.votes - a.votes),
    [chartTracks]
  );

  const allPublishedArticles = useMemo(() => {
    const liveSlugs = new Set(livePublishedArticles.map((a) => a.slug));
    const fallback = INITIAL_NEWS_ARTICLES.filter((a) => !liveSlugs.has(a.slug));
    return [...livePublishedArticles, ...fallback];
  }, [livePublishedArticles]);

  const activeItem: ActiveBroadcastItem = useMemo(() => {
    if (customBroadcast) return customBroadcast;
    const ch = channels.find((c) => c.id === activeChannelId) ?? channels[0];
    return channelToBroadcastItem(ch);
  }, [channels, activeChannelId, customBroadcast]);

  const scrollToPlayer = () => {
    const el = document.getElementById('direkte');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleSelectChannel = (channelId: string) => {
    setActiveChannelId(channelId);
    setCustomBroadcast(null);
  };

  const handleTuneFromGuide = (channelId: string) => {
    setActiveChannelId(channelId);
    setCustomBroadcast(null);
    scrollToPlayer();
  };

  const handlePlayProgram = (program: ArchiveProgram) => {
    const matchingChannel =
      channels.find((c) => c.name === program.channelName) ?? channels[0];
    setCustomBroadcast({
      mode: 'vod',
      channelId: matchingChannel.id,
      channelNumber: matchingChannel.number,
      channelName: program.channelName,
      title: program.title,
      subtitle: `${program.artistOrHost} · ${program.publishedDate}`,
      genre: program.category,
      description: program.synopsis,
      image: program.image,
      audioProfile: program.audioProfile,
      youtubeId: program.youtubeId,
      durationMinutes: 42,
      elapsedSeedPercent: 0,
    });
    scrollToPlayer();
  };

  const handlePlayTrack = (track: ChartTrack) => {
    setCustomBroadcast({
      mode: 'track',
      channelId: 'ch-02',
      channelNumber: '02',
      channelName: 'Ugens Lytterhitliste',
      title: `${track.title} — ${track.artist}`,
      subtitle: `${track.genre} · ${track.score} point i uge ${currentWeekId}`,
      genre: track.genre,
      description: `Streamer fra ugens lytterhitliste på jacobimusic.com (${track.votes} stemmer · ${track.score} point).`,
      image: track.image,
      audioProfile: track.audioProfile,
      youtubeId: track.youtubeId,
      durationMinutes: 4,
      elapsedSeedPercent: 0,
    });
    void recordTrackEngagement(track.id, 'play', liveDocIds.has(track.id), user);
    scrollToPlayer();
  };

  const handleTrackEngagement = (
    track: ChartTrack,
    kind: 'play' | 'outbound' | 'share'
  ) => {
    void recordTrackEngagement(track.id, kind, liveDocIds.has(track.id), user);
  };

  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
      setVoteFeedback(
        `Du er nu logget ind og kan stemme på hitlisten i uge ${currentWeekId} samt indsende sange.`
      );
    } catch {
      setVoteFeedback('Login blev annulleret eller blokeret af browseren.');
    }
  };

  const handleSignOut = async () => {
    try {
      await signOutUser();
      setVoteFeedback('Du er nu logget ud.');
    } catch {
      setVoteFeedback('Kunne ikke logge ud lige nu.');
    }
  };

  const handleVoteTrack = async (track: ChartTrack) => {
    let activeUser = user;
    if (!activeUser) {
      try {
        activeUser = await signInWithGoogle();
      } catch {
        setVoteFeedback('Log ind med Google for at afgive din ugestemme på hitlisten.');
        return;
      }
    }

    setVotingTrackId(track.id);
    try {
      const outcome = await castOrToggleWeeklyVote({
        weekId: currentWeekId,
        track,
        user: activeUser,
      });
      setVoteFeedback(
        outcome === 'unvoted'
          ? `Din stemme på "${track.title}" i ${currentWeekId} er fjernet.`
          : `Tak for din ugestemme på "${track.title}" af ${track.artist} (+10 point).`
      );
    } catch {
      setVoteFeedback('Kunne ikke registrere din stemme lige nu. Prøv igen om et øjeblik.');
    } finally {
      setVotingTrackId(null);
    }
  };

  const handleSubmitChartTrack = async (input: NewChartSubmissionInput) => {
    if (!user) {
      throw new Error('Du skal være logget ind for at indsende en sang.');
    }
    await submitCommunityTrack(input, user, currentWeekId);
    setVoteFeedback(`"${input.title}" af ${input.artist} er nu tilføjet til hitlisten!`);
  };

  const handleSaveNewsArticle = async (input: SaveNewsArticleInput) => {
    await saveNewsArticle(input);
  };

  const handleDeleteNewsArticle = async (articleId: string) => {
    await deleteNewsArticle(articleId);
  };

  const handleRunMondayRollover = async (host: BlogHost, publishImmediately: boolean) => {
    await runMondayChartRollover({
      rankedTracks,
      liveDocIds,
      weekId: currentWeekId,
      host,
      publishImmediately,
    });
  };

  const handleToggleWatchlist = (programId: string) => {
    setWatchlist((prev) =>
      prev.includes(programId) ? prev.filter((id) => id !== programId) : [...prev, programId]
    );
  };

  const handleToggleReminder = (slotId: string) => {
    setReminders((prev) =>
      prev.includes(slotId) ? prev.filter((id) => id !== slotId) : [...prev, slotId]
    );
  };

  const handleSendMessage = (author: string, city: string, text: string, isRequest: boolean) => {
    const time = new Date().toLocaleTimeString('da-DK', {
      hour: '2-digit',
      minute: '2-digit',
    });
    const newMsg: StudioMessage = {
      id: `msg-${Date.now()}`,
      author,
      city,
      time,
      text,
      isRequest,
    };
    setMessages((prev) => [newMsg, ...prev]);
  };

  const handlePublishVideo = (
    program: ArchiveProgram,
    channelId: string,
    playImmediately: boolean
  ) => {
    setCustomPrograms((prev) => [program, ...prev]);
    setChannels((prev) =>
      prev.map((ch) =>
        ch.id === channelId
          ? {
              ...ch,
              currentShow: program.title,
              artistOrHost: program.artistOrHost,
              youtubeId: program.youtubeId,
            }
          : ch
      )
    );
    if (playImmediately) {
      setActiveChannelId(channelId);
      setCustomBroadcast(null);
      scrollToPlayer();
    }
  };

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-100 flex flex-col">
      <TopBar onOpenSubmitModal={() => setSubmitModalOpen(true)} />

      <main className="flex-1">
        <LiveTvPlayer
          channels={channels}
          activeItem={activeItem}
          onSelectChannel={handleSelectChannel}
          onReturnToLive={() => setCustomBroadcast(null)}
        />

        <TvGuideSection
          channels={channels}
          slots={SCHEDULE_SLOTS}
          reminders={reminders}
          onToggleReminder={handleToggleReminder}
          onTuneChannel={handleTuneFromGuide}
        />

        <ArchiveSection
          programs={allPrograms}
          watchlist={watchlist}
          onToggleWatchlist={handleToggleWatchlist}
          onPlayProgram={handlePlayProgram}
        />

        <CrewAndUniverseSection onTuneChannel={handleTuneFromGuide} />

        <HitlistSection
          weekId={currentWeekId}
          tracks={chartTracks}
          votedTrackIds={votedTrackIds}
          votingTrackId={votingTrackId}
          user={user}
          authReady={authReady}
          voteFeedback={voteFeedback}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
          onVoteTrack={handleVoteTrack}
          onTrackEngagement={handleTrackEngagement}
          onPlayOnTv={handlePlayTrack}
          onSubmitTrack={handleSubmitChartTrack}
        />

        <NewsBlogSection
          articles={allPublishedArticles}
          isAdmin={isAdmin}
          onOpenAdminModal={() => setAdminModalOpen(true)}
        />

        <ChartsAndStudioFeed messages={messages} onSendMessage={handleSendMessage} />
      </main>

      <footer className="border-t border-zinc-800/80 bg-[#09090B] py-10">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          <div>
            <p className="font-display text-base font-bold text-white">Jacobi Music TV</p>
            <p className="text-xs text-zinc-500 mt-1">
              Online musik-tv-station · Direkte forbundet med jacobimusic.com
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-zinc-400">
            <a href="#direkte" className="hover:text-white transition-colors">
              Direkte
            </a>
            <a href="#tv-guide" className="hover:text-white transition-colors">
              TV-guide
            </a>
            <a href="#arkiv" className="hover:text-white transition-colors">
              Arkiv
            </a>
            <a href="#vaerter" className="hover:text-white transition-colors">
              Værter
            </a>
            <a href="#hitliste" className="hover:text-white transition-colors">
              Hitliste
            </a>
            <a href="#nyheder" className="hover:text-white transition-colors">
              Nyheder
            </a>
            <span aria-hidden="true" className="text-zinc-700 hidden sm:inline">
              ·
            </span>
            {JACOBI_LEGAL_LINKS.map((item) => (
              <a
                key={item.url}
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-white transition-colors"
              >
                {item.label}
              </a>
            ))}
            <a
              href={JACOBI_YOUTUBE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-zinc-200 hover:text-white transition-colors"
            >
              <span>YouTube @JacobiMusicDK</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
            <a
              href="https://jacobimusic.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-zinc-200 hover:text-white transition-colors"
            >
              <span>jacobimusic.com</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>
      </footer>

      <SubmitStreamModal
        open={submitModalOpen}
        channels={channels}
        onClose={() => setSubmitModalOpen(false)}
        onPublishVideo={handlePublishVideo}
      />

      {isAdmin && (
        <AdminEditorialModal
          open={adminModalOpen}
          weekId={currentWeekId}
          rankedTracks={rankedTracks}
          adminArticles={adminArticles}
          onClose={() => setAdminModalOpen(false)}
          onSaveArticle={handleSaveNewsArticle}
          onDeleteArticle={handleDeleteNewsArticle}
          onRunMondayRollover={handleRunMondayRollover}
        />
      )}
    </div>
  );
}
