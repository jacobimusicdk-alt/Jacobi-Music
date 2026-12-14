import { FormEvent, useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowUp,
  ArrowUpRight,
  Check,
  ExternalLink,
  Headphones,
  Loader2,
  LogIn,
  LogOut,
  Music2,
  Pause,
  Play,
  Plus,
  Search,
  Share2,
  SkipBack,
  SkipForward,
  Tv,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { ChartTrack, JACOBI_BASE_URL } from '../data/stationData';
import type { NewChartSubmissionInput } from '../lib/firebase';
import { studioAudio } from '../utils/studioAudio';
import { BroadcastImage } from './BroadcastImage';

interface HitlistSectionProps {
  weekId: string;
  tracks: ChartTrack[];
  votedTrackIds: string[];
  votingTrackId: string | null;
  user: User | null;
  authReady: boolean;
  voteFeedback: string | null;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onVoteTrack: (track: ChartTrack) => Promise<void>;
  onTrackEngagement: (track: ChartTrack, kind: 'play' | 'outbound' | 'share') => void;
  onPlayOnTv: (track: ChartTrack) => void;
  onSubmitTrack: (input: NewChartSubmissionInput) => Promise<void>;
}

type GenreTab =
  | 'Alle'
  | 'Pop & Indie'
  | 'Soul & R&B'
  | 'Elektronisk'
  | 'Akustisk & Rock'
  | 'Indsendte';

type SortOption = 'score' | 'votes' | 'movers' | 'weeks';

const GENRE_TABS: GenreTab[] = [
  'Alle',
  'Pop & Indie',
  'Soul & R&B',
  'Elektronisk',
  'Akustisk & Rock',
  'Indsendte',
];

const SUBMISSION_GENRES = [
  'Alternativ Pop',
  'Nordisk Pop',
  'Indie Soul',
  'R&B & Neo-Soul',
  'Elektronisk',
  'Synthpop',
  'Indie Rock',
  'Akustisk',
  'JM TV Spotlight',
];

function matchesGenreTab(track: ChartTrack, tab: GenreTab): boolean {
  if (tab === 'Alle') return true;
  if (tab === 'Indsendte') return Boolean(track.isCommunitySubmission);
  const g = track.genre.toLowerCase();
  if (tab === 'Pop & Indie') {
    return g.includes('pop') || g.includes('spotlight') || g.includes('indie pop');
  }
  if (tab === 'Soul & R&B') {
    return g.includes('soul') || g.includes('r&b');
  }
  if (tab === 'Elektronisk') {
    return g.includes('elektronisk') || g.includes('synth') || g.includes('lo-fi');
  }
  if (tab === 'Akustisk & Rock') {
    return g.includes('akustisk') || g.includes('rock');
  }
  return true;
}

function getMovementInfo(track: ChartTrack, liveRank: number): {
  label: string;
  tone: string;
  delta: number;
} {
  if (track.isCommunitySubmission || track.isNewEntry || track.lastWeekRank === null) {
    return { label: 'Ny', tone: 'text-[#E11D48]', delta: 0 };
  }
  const delta = track.lastWeekRank - liveRank;
  if (delta > 0) {
    return { label: `+${delta} op`, tone: 'text-emerald-400', delta };
  }
  if (delta < 0) {
    return { label: `${delta} ned`, tone: 'text-zinc-500', delta };
  }
  return { label: 'Uændret', tone: 'text-zinc-500', delta: 0 };
}

function StreamingLinksBar({
  track,
  onOutboundClick,
  compact = false,
}: {
  track: ChartTrack;
  onOutboundClick?: (track: ChartTrack) => void;
  compact?: boolean;
}) {
  const links = [
    { label: 'Spotify', url: track.spotifyUrl },
    { label: 'Apple Music', url: track.appleMusicUrl },
    { label: 'YouTube', url: track.youtubeUrl },
    { label: 'SoundCloud', url: track.soundcloudUrl },
  ].filter((item): item is { label: string; url: string } => Boolean(item.url));

  if (links.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      {links.map((item) => (
        <a
          key={item.label}
          href={item.url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => onOutboundClick?.(track)}
          className={`inline-flex items-center gap-1 text-zinc-400 hover:text-white transition-colors whitespace-nowrap ${
            compact ? 'text-[11px]' : 'text-xs'
          }`}
        >
          <span>{item.label}</span>
          <ExternalLink className="w-3 h-3 opacity-70" aria-hidden="true" />
        </a>
      ))}
    </div>
  );
}

export function HitlistSection({
  weekId,
  tracks,
  votedTrackIds,
  votingTrackId,
  user,
  authReady,
  voteFeedback,
  onSignIn,
  onSignOut,
  onVoteTrack,
  onTrackEngagement,
  onPlayOnTv,
  onSubmitTrack,
}: HitlistSectionProps) {
  const [genreTab, setGenreTab] = useState<GenreTab>('Alle');
  const [sortBy, setSortBy] = useState<SortOption>('score');
  const [searchQuery, setSearchQuery] = useState('');
  const [submitOpen, setSubmitOpen] = useState(false);
  const [sharedTrackId, setSharedTrackId] = useState<string | null>(null);

  // Streaming deck state
  const [activeStreamId, setActiveStreamId] = useState<string | null>(null);
  const [isStreamingAudio, setIsStreamingAudio] = useState(false);
  const [streamMuted, setStreamMuted] = useState(false);
  const [streamVolume, setStreamVolume] = useState(0.65);

  // Submission modal form state
  const [subTitle, setSubTitle] = useState('');
  const [subArtist, setSubArtist] = useState('');
  const [subGenre, setSubGenre] = useState('Alternativ Pop');
  const [subDuration, setSubDuration] = useState('03:30');
  const [subSpotify, setSubSpotify] = useState('');
  const [subApple, setSubApple] = useState('');
  const [subYoutube, setSubYoutube] = useState('');
  const [subSoundcloud, setSubSoundcloud] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Ranked master list (sorted by weighted weekly score desc, then votes desc)
  const rankedTracks = useMemo(() => {
    return [...tracks]
      .sort((a, b) => b.score - a.score || b.votes - a.votes || a.rank - b.rank)
      .map((track, idx) => ({
        ...track,
        liveRank: idx + 1,
      }));
  }, [tracks]);

  const totalVotes = useMemo(
    () => rankedTracks.reduce((sum, t) => sum + t.votes, 0),
    [rankedTracks]
  );

  const maxScore = rankedTracks[0]?.score || 1;
  const podiumTracks = rankedTracks.slice(0, 3);

  const filteredTracks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const base = rankedTracks.filter((track) => {
      if (!matchesGenreTab(track, genreTab)) return false;
      if (!q) return true;
      return (
        track.title.toLowerCase().includes(q) ||
        track.artist.toLowerCase().includes(q) ||
        track.genre.toLowerCase().includes(q)
      );
    });

    if (sortBy === 'votes') {
      return [...base].sort((a, b) => b.votes - a.votes || b.score - a.score);
    }
    if (sortBy === 'movers') {
      return [...base].sort((a, b) => {
        const deltaA =
          a.isNewEntry || a.isCommunitySubmission || a.lastWeekRank === null
            ? 100
            : a.lastWeekRank - a.liveRank;
        const deltaB =
          b.isNewEntry || b.isCommunitySubmission || b.lastWeekRank === null
            ? 100
            : b.lastWeekRank - b.liveRank;
        return deltaB - deltaA || b.score - a.score;
      });
    }
    if (sortBy === 'weeks') {
      return [...base].sort((a, b) => b.weeksOnChart - a.weeksOnChart || b.score - a.score);
    }
    return base;
  }, [rankedTracks, genreTab, searchQuery, sortBy]);

  const activeStreamTrack = useMemo(() => {
    if (!activeStreamId) return rankedTracks[0] ?? null;
    return rankedTracks.find((t) => t.id === activeStreamId) ?? rankedTracks[0] ?? null;
  }, [activeStreamId, rankedTracks]);

  const hasExternalEmbed = Boolean(
    activeStreamTrack?.spotifyTrackId || activeStreamTrack?.youtubeId
  );

  useEffect(() => {
    if (!submitOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSubmitOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [submitOpen]);

  useEffect(() => {
    if (!activeStreamTrack || hasExternalEmbed) {
      if (isStreamingAudio) {
        studioAudio.stop();
        setIsStreamingAudio(false);
      }
      return;
    }
    if (isStreamingAudio) {
      studioAudio.setProfile(activeStreamTrack.audioProfile);
    }
  }, [activeStreamTrack, hasExternalEmbed, isStreamingAudio]);

  useEffect(() => {
    return () => {
      studioAudio.stop();
    };
  }, []);

  const handleShareTrack = async (track: ChartTrack) => {
    const shareUrl = `${window.location.origin}${window.location.pathname}#hitliste-${track.slug}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch {
      // ignore clipboard errors in restricted iframes
    }
    setSharedTrackId(track.id);
    onTrackEngagement(track, 'share');
    window.setTimeout(() => setSharedTrackId(null), 2200);
  };

  const handleSelectStreamTrack = (track: ChartTrack) => {
    const isSame = activeStreamTrack?.id === track.id;
    const trackHasEmbed = Boolean(track.spotifyTrackId || track.youtubeId);

    setActiveStreamId(track.id);

    if (trackHasEmbed) {
      studioAudio.stop();
      setIsStreamingAudio(false);
      onTrackEngagement(track, 'play');
      return;
    }

    if (isSame && isStreamingAudio) {
      studioAudio.stop();
      setIsStreamingAudio(false);
    } else {
      studioAudio.setVolume(streamVolume);
      studioAudio.setMuted(streamMuted);
      studioAudio.start(track.audioProfile);
      setIsStreamingAudio(true);
      onTrackEngagement(track, 'play');
    }
  };

  const handleStepStream = (direction: -1 | 1) => {
    if (!activeStreamTrack || rankedTracks.length === 0) return;
    const idx = rankedTracks.findIndex((t) => t.id === activeStreamTrack.id);
    const nextIdx = (idx + direction + rankedTracks.length) % rankedTracks.length;
    const nextTrack = rankedTracks[nextIdx];
    setActiveStreamId(nextTrack.id);
    if (nextTrack.spotifyTrackId || nextTrack.youtubeId) {
      studioAudio.stop();
      setIsStreamingAudio(false);
    } else if (isStreamingAudio) {
      studioAudio.start(nextTrack.audioProfile);
    }
  };

  const handleTogglePlayPause = () => {
    if (!activeStreamTrack || hasExternalEmbed) return;
    if (isStreamingAudio) {
      studioAudio.stop();
      setIsStreamingAudio(false);
    } else {
      studioAudio.setVolume(streamVolume);
      studioAudio.setMuted(streamMuted);
      studioAudio.start(activeStreamTrack.audioProfile);
      setIsStreamingAudio(true);
    }
  };

  const handleToggleMute = () => {
    const next = !streamMuted;
    setStreamMuted(next);
    studioAudio.setMuted(next);
  };

  const handleVolumeChange = (value: number) => {
    setStreamVolume(value);
    studioAudio.setVolume(value);
    if (value > 0 && streamMuted) {
      setStreamMuted(false);
      studioAudio.setMuted(false);
    }
  };

  const handleSubmissionForm = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    if (!subTitle.trim() || !subArtist.trim()) {
      setSubmitError('Indtast både sangtitel og artistnavn.');
      return;
    }
    const urls = [subSpotify, subApple, subYoutube, subSoundcloud].filter((u) => u.trim().length > 0);
    for (const u of urls) {
      if (!u.trim().startsWith('https://')) {
        setSubmitError('Alle streaming-links skal starte med https://');
        return;
      }
    }

    const profileMap: Record<string, 'studio' | 'premiere' | 'electronic' | 'talk'> = {
      'Alternativ Pop': 'premiere',
      'Nordisk Pop': 'premiere',
      'JM TV Spotlight': 'premiere',
      'Indie Soul': 'studio',
      'R&B & Neo-Soul': 'studio',
      'Indie Rock': 'studio',
      Elektronisk: 'electronic',
      Synthpop: 'electronic',
      Akustisk: 'talk',
    };

    setSubmitting(true);
    try {
      await onSubmitTrack({
        title: subTitle.trim(),
        artist: subArtist.trim(),
        genre: subGenre,
        duration: subDuration.trim() || '03:30',
        spotifyUrl: subSpotify.trim(),
        appleMusicUrl: subApple.trim(),
        youtubeUrl: subYoutube.trim(),
        soundcloudUrl: subSoundcloud.trim(),
        audioProfile: profileMap[subGenre] ?? 'premiere',
      });
      setSubTitle('');
      setSubArtist('');
      setSubSpotify('');
      setSubApple('');
      setSubYoutube('');
      setSubSoundcloud('');
      setSubmitOpen(false);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Kunne ikke indsende sangen. Prøv igen.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section id="hitliste" className="py-12 lg:py-16 border-b border-zinc-800/80">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Section Header + Live Account & Submit Controls */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div>
            <p className="text-xs font-medium text-zinc-400 mb-1.5">
              Lytterafstemning & Streaming · Uge {weekId} · jacobimusic.com/charts
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
              Ugens store lytterhitliste
            </h2>
            <p className="text-sm text-zinc-400 mt-2 max-w-2xl leading-relaxed">
              Stem én gang pr. sang om ugen — både stemmer, afspilninger, streaming-klik og
              delinger tæller med i ugens samlede hitlistescore.
            </p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-400 mt-3 font-mono tabular-nums">
              <span>{rankedTracks.length} sange på listen</span>
              <span aria-hidden="true">·</span>
              <span>{totalVotes.toLocaleString('da-DK')} stemmer i uge {weekId}</span>
              {user && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-zinc-200">
                    Du har stemt på {votedTrackIds.length}{' '}
                    {votedTrackIds.length === 1 ? 'sang' : 'sange'} i denne uge
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {authReady && (
              user ? (
                <div className="inline-flex items-center gap-2.5 px-3.5 py-2 bg-[#121215] border border-zinc-800 rounded-xl text-xs">
                  <span className="text-zinc-300 font-medium truncate max-w-[150px]">
                    {user.displayName || 'Logget ind'}
                  </span>
                  <span aria-hidden="true" className="text-zinc-700">
                    ·
                  </span>
                  <button
                    type="button"
                    onClick={() => void onSignOut()}
                    className="inline-flex items-center gap-1 text-zinc-400 hover:text-white transition-colors cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Log ud</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => void onSignIn()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-zinc-100 bg-[#121215] hover:bg-zinc-900 border border-zinc-700 rounded-xl transition-colors whitespace-nowrap cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Log ind med Google for at stemme</span>
                </button>
              )
            )}

            <button
              type="button"
              onClick={() => setSubmitOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#E11D48] hover:bg-[#BE123C] rounded-xl transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Indsend sang til hitlisten</span>
            </button>

            <a
              href={`${JACOBI_BASE_URL}/charts`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-medium text-zinc-400 hover:text-white transition-colors whitespace-nowrap"
            >
              <span>jacobimusic.com/charts</span>
              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>

        {voteFeedback && (
          <div
            role="status"
            className="px-4 py-3 bg-[#121215] border border-zinc-700 rounded-xl text-xs text-zinc-200 flex items-center justify-between gap-3"
          >
            <span>{voteFeedback}</span>
          </div>
        )}

        {/* Docked Streaming Player Deck */}
        {activeStreamTrack && (
          <div className="bg-[#121215] border border-zinc-800/90 rounded-2xl p-5 sm:p-6">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
              {/* Now Streaming Track Identity */}
              <div className="flex items-center gap-4 min-w-0">
                <div className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden bg-black shrink-0 border border-zinc-800">
                  <BroadcastImage
                    src={activeStreamTrack.image}
                    alt={activeStreamTrack.title}
                    title={activeStreamTrack.title}
                    className="w-full h-full object-cover object-top"
                  />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs text-zinc-400 mb-1">
                    <Headphones className="w-3.5 h-3.5 text-[#E11D48]" aria-hidden="true" />
                    <span className="font-mono uppercase tracking-wider text-zinc-300">
                      Lyt & Stream · Nr. {String(activeStreamTrack.liveRank).padStart(2, '0')}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{activeStreamTrack.genre}</span>
                  </div>
                  <h3 className="font-display text-lg sm:text-xl font-bold text-white truncate">
                    {activeStreamTrack.title}
                  </h3>
                  <p className="text-sm text-zinc-400 truncate mt-0.5">
                    {activeStreamTrack.artist} · {activeStreamTrack.duration} ·{' '}
                    <span className="font-mono tabular-nums text-zinc-300">
                      {activeStreamTrack.votes} stemmer
                    </span>
                  </p>
                </div>
              </div>

              {/* Playback Controls + Send to TV */}
              <div className="flex flex-wrap items-center gap-3">
                <div className="inline-flex items-center gap-1.5 bg-[#09090B] border border-zinc-800 rounded-xl p-1.5">
                  <button
                    type="button"
                    onClick={() => handleStepStream(-1)}
                    aria-label="Forrige sang på hitlisten"
                    className="p-2 text-zinc-400 hover:text-white rounded-lg transition-colors cursor-pointer"
                  >
                    <SkipBack className="w-4 h-4" />
                  </button>

                  {!hasExternalEmbed && (
                    <button
                      type="button"
                      onClick={handleTogglePlayPause}
                      aria-label={isStreamingAudio ? 'Pause lydstream' : 'Afspil lydstream'}
                      className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#E11D48] hover:bg-[#BE123C] rounded-lg transition-colors cursor-pointer"
                    >
                      {isStreamingAudio ? (
                        <>
                          <Pause className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                          <span>Pause stream</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                          <span>Afspil lyd</span>
                        </>
                      )}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleStepStream(1)}
                    aria-label="Næste sang på hitlisten"
                    className="p-2 text-zinc-400 hover:text-white rounded-lg transition-colors cursor-pointer"
                  >
                    <SkipForward className="w-4 h-4" />
                  </button>
                </div>

                {!hasExternalEmbed && (
                  <div className="hidden sm:inline-flex items-center gap-2 px-3 py-2 bg-[#09090B] border border-zinc-800 rounded-xl">
                    <button
                      type="button"
                      onClick={handleToggleMute}
                      aria-label={streamMuted ? 'Slå lyd til' : 'Slå lyd fra'}
                      className="text-zinc-400 hover:text-white transition-colors cursor-pointer"
                    >
                      {streamMuted || streamVolume === 0 ? (
                        <VolumeX className="w-4 h-4" />
                      ) : (
                        <Volume2 className="w-4 h-4" />
                      )}
                    </button>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={streamMuted ? 0 : streamVolume}
                      onChange={(e) => handleVolumeChange(Number(e.target.value))}
                      aria-label="Lydstyrke for hitliste-afspiller"
                      className="w-20 accent-[#E11D48] cursor-pointer"
                    />
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    if (isStreamingAudio) {
                      studioAudio.stop();
                      setIsStreamingAudio(false);
                    }
                    onPlayOnTv(activeStreamTrack);
                  }}
                  className="inline-flex items-center gap-2 px-3.5 py-2.5 text-xs font-medium text-zinc-200 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-xl transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Tv className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Send til TV-skærm</span>
                </button>
              </div>
            </div>

            {/* Embedded Spotify / YouTube Streamer when Track has Real Embed ID */}
            {activeStreamTrack.spotifyTrackId && (
              <div className="mt-4 pt-4 border-t border-zinc-800/80">
                <iframe
                  title={`Spotify afspiller: ${activeStreamTrack.title}`}
                  src={`https://open.spotify.com/embed/track/${activeStreamTrack.spotifyTrackId}?utm_source=generator&theme=0`}
                  width="100%"
                  height="152"
                  allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                  loading="lazy"
                  className="rounded-xl border border-zinc-800 bg-black"
                />
              </div>
            )}

            {!activeStreamTrack.spotifyTrackId && activeStreamTrack.youtubeId && (
              <div className="mt-4 pt-4 border-t border-zinc-800/80">
                <div className="aspect-video max-w-2xl rounded-xl overflow-hidden border border-zinc-800 bg-black">
                  <iframe
                    title={`YouTube afspiller: ${activeStreamTrack.title}`}
                    src={`https://www.youtube.com/embed/${activeStreamTrack.youtubeId}?rel=0`}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    className="w-full h-full"
                  />
                </div>
              </div>
            )}

            {/* Direct Streaming Platform Strip */}
            <div className="mt-4 pt-4 border-t border-zinc-800/80 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-zinc-500">
                Score: <strong className="font-mono text-zinc-200">{activeStreamTrack.score} pt</strong> ·
                Åbn direkte på streaming:
              </span>
              <div className="flex flex-wrap items-center gap-4">
                <StreamingLinksBar
                  track={activeStreamTrack}
                  onOutboundClick={(t) => onTrackEngagement(t, 'outbound')}
                />
                <button
                  type="button"
                  onClick={() => void handleShareTrack(activeStreamTrack)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-300 hover:text-white transition-colors cursor-pointer"
                >
                  {sharedTrackId === activeStreamTrack.id ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Link kopieret</span>
                    </>
                  ) : (
                    <>
                      <Share2 className="w-3.5 h-3.5" />
                      <span>Del sang</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Top 3 Podium Spotlight */}
        {podiumTracks.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {podiumTracks.map((track) => {
              const voted = votedTrackIds.includes(track.id);
              const isBusy = votingTrackId === track.id;
              const isCurrent = activeStreamTrack?.id === track.id;
              const movement = getMovementInfo(track, track.liveRank);
              const sharePercent = Math.max(8, Math.round((track.score / maxScore) * 100));

              return (
                <article
                  key={track.id}
                  className={`bg-[#121215] border rounded-2xl overflow-hidden flex flex-col justify-between transition-colors ${
                    track.liveRank === 1
                      ? 'border-zinc-700'
                      : 'border-zinc-800/80 hover:border-zinc-700'
                  }`}
                >
                  <div className="p-5 space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-baseline gap-2.5">
                        <span
                          className={`font-mono text-2xl font-bold tabular-nums ${
                            track.liveRank === 1 ? 'text-[#E11D48]' : 'text-zinc-300'
                          }`}
                        >
                          #{String(track.liveRank).padStart(2, '0')}
                        </span>
                        <span className="text-xs font-medium text-zinc-400">
                          {track.liveRank === 1 ? 'Ugens nr. 1' : `Top 3 · ${track.weeksOnChart} uger`}
                        </span>
                      </div>
                      <span className={`font-mono text-xs tabular-nums ${movement.tone}`}>
                        {movement.label}
                      </span>
                    </div>

                    <div className="flex items-center gap-4">
                      <button
                        type="button"
                        onClick={() => handleSelectStreamTrack(track)}
                        aria-label={`Lyt til ${track.title} af ${track.artist}`}
                        className="relative w-16 h-16 rounded-xl overflow-hidden bg-black shrink-0 group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D48]"
                      >
                        <BroadcastImage
                          src={track.image}
                          alt={track.title}
                          title={track.title}
                          className="w-full h-full object-cover object-top"
                        />
                        <div
                          className={`absolute inset-0 bg-black/50 flex items-center justify-center transition-opacity ${
                            isCurrent && isStreamingAudio
                              ? 'opacity-100'
                              : 'opacity-0 group-hover:opacity-100'
                          }`}
                        >
                          {isCurrent && isStreamingAudio ? (
                            <Pause className="w-5 h-5 text-white fill-current" />
                          ) : (
                            <Play className="w-5 h-5 text-white fill-current" />
                          )}
                        </div>
                      </button>

                      <div className="min-w-0">
                        <h3 className="font-display text-lg font-bold text-white truncate">
                          {track.title}
                        </h3>
                        <p className="text-sm text-zinc-300 truncate">{track.artist}</p>
                        <p className="text-xs text-zinc-500 mt-0.5 truncate font-mono tabular-nums">
                          {track.score} pt · {track.genre}
                        </p>
                      </div>
                    </div>

                    {/* Score Share Bar */}
                    <div>
                      <div className="h-1.5 w-full bg-zinc-900 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#E11D48] rounded-full transition-all duration-300"
                          style={{ width: `${sharePercent}%` }}
                        />
                      </div>
                    </div>

                    <StreamingLinksBar
                      track={track}
                      onOutboundClick={(t) => onTrackEngagement(t, 'outbound')}
                      compact
                    />
                  </div>

                  <div className="px-5 py-3.5 border-t border-zinc-800/80 flex items-center justify-between gap-3 bg-[#09090B]/40">
                    <button
                      type="button"
                      onClick={() => handleSelectStreamTrack(track)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-200 hover:text-white transition-colors cursor-pointer"
                    >
                      {isCurrent && isStreamingAudio ? (
                        <>
                          <Pause className="w-3.5 h-3.5 text-[#E11D48] fill-current" />
                          <span>Afspiller</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span>Lyt nu</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void onVoteTrack(track)}
                      aria-pressed={voted}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60 ${
                        voted
                          ? 'bg-[#E11D48] text-white border-[#E11D48]'
                          : 'bg-zinc-900 text-zinc-100 border-zinc-700 hover:border-zinc-500'
                      }`}
                    >
                      {isBusy ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      <span>{voted ? 'Stemt' : 'Stem'}</span>
                      <span className="font-mono tabular-nums">({track.votes})</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Filter, Search & Sort Controls */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-1 p-1 bg-[#121215] border border-zinc-800/80 rounded-xl w-fit max-w-full overflow-x-auto">
            {GENRE_TABS.map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setGenreTab(tab)}
                className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  genreTab === tab
                    ? 'bg-zinc-100 text-zinc-950'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative sm:w-64">
              <Search
                className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Søg sang eller artist..."
                aria-label="Søg på hitlisten"
                className="w-full pl-10 pr-4 py-2 text-xs bg-[#121215] border border-zinc-800 rounded-xl text-white placeholder:text-zinc-500 focus:outline-none focus:border-zinc-500 transition-colors"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-[#121215] border border-zinc-800/80 rounded-xl w-fit">
              {(
                [
                  { id: 'score', label: 'Hitliste-score' },
                  { id: 'votes', label: 'Flest stemmer' },
                  { id: 'movers', label: 'Højdespringere' },
                  { id: 'weeks', label: 'Flest uger' },
                ] as const
              ).map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setSortBy(option.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    sortBy === option.id
                      ? 'bg-zinc-800 text-white'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Full Interactive Hitlist Table */}
        <div className="bg-[#121215] border border-zinc-800/80 rounded-2xl overflow-hidden">
          {filteredTracks.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <p className="text-base font-medium text-white">Ingen sange matcher din filtrering</p>
              <p className="text-sm text-zinc-400">
                Prøv en anden genre, nulstil søgningen, eller indsend en ny sang til hitlisten.
              </p>
              <button
                type="button"
                onClick={() => {
                  setGenreTab('Alle');
                  setSearchQuery('');
                  setSortBy('score');
                }}
                className="px-4 py-2 text-xs font-medium text-white bg-zinc-800 hover:bg-zinc-700 rounded-lg transition-colors cursor-pointer"
              >
                Vis hele hitlisten
              </button>
            </div>
          ) : (
            <div className="divide-y divide-zinc-800/80">
              {filteredTracks.map((track) => {
                const voted = votedTrackIds.includes(track.id);
                const isBusy = votingTrackId === track.id;
                const isCurrent = activeStreamTrack?.id === track.id;
                const movement = getMovementInfo(track, track.liveRank);
                const barWidth = Math.max(6, Math.round((track.score / maxScore) * 100));

                return (
                  <div
                    key={track.id}
                    className={`p-4 sm:px-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 transition-colors ${
                      isCurrent ? 'bg-zinc-900/70' : 'hover:bg-zinc-900/40'
                    }`}
                  >
                    {/* Left: Rank + Cover + Track Metadata */}
                    <div className="flex items-center gap-4 min-w-0 flex-1">
                      <div className="w-12 shrink-0 text-right">
                        <div
                          className={`font-mono text-xl font-bold tabular-nums leading-none ${
                            track.liveRank <= 3 ? 'text-white' : 'text-zinc-400'
                          }`}
                        >
                          {String(track.liveRank).padStart(2, '0')}
                        </div>
                        <div className={`font-mono text-[11px] mt-1 tabular-nums ${movement.tone}`}>
                          {movement.label}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleSelectStreamTrack(track)}
                        aria-label={`Afspil ${track.title} af ${track.artist}`}
                        className="relative w-14 h-14 rounded-xl overflow-hidden bg-black shrink-0 group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D48]"
                      >
                        <BroadcastImage
                          src={track.image}
                          alt={track.title}
                          title={track.title}
                          className="w-full h-full object-cover object-top"
                        />
                        <div
                          className={`absolute inset-0 bg-black/50 flex items-center justify-center transition-opacity ${
                            isCurrent && isStreamingAudio
                              ? 'opacity-100'
                              : 'opacity-0 group-hover:opacity-100'
                          }`}
                        >
                          {isCurrent && isStreamingAudio ? (
                            <Pause className="w-4 h-4 text-white fill-current" />
                          ) : (
                            <Play className="w-4 h-4 text-white fill-current" />
                          )}
                        </div>
                      </button>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <h3 className="font-display text-base font-bold text-white truncate">
                            {track.title}
                          </h3>
                          {track.isCommunitySubmission && track.submittedByName && (
                            <span className="text-[11px] text-zinc-400">
                              · Indsendt af {track.submittedByName}
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-zinc-400 mt-0.5">
                          <span className="text-zinc-200 font-medium">{track.artist}</span>
                          <span aria-hidden="true">·</span>
                          <span>{track.genre}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums text-zinc-300">
                            {track.score} pt
                          </span>
                          <span aria-hidden="true" className="hidden sm:inline">
                            ·
                          </span>
                          <span className="hidden sm:inline font-mono tabular-nums text-zinc-500">
                            {track.weeksOnChart} {track.weeksOnChart === 1 ? 'uge' : 'uger'} · Peak #
                            {Math.min(track.peakRank, track.liveRank)}
                          </span>
                        </div>

                        {/* Subtle Score Momentum Bar */}
                        <div className="mt-2 flex items-center gap-3 max-w-xs">
                          <div className="h-1 flex-1 bg-zinc-900 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-zinc-500 rounded-full transition-all duration-300"
                              style={{ width: `${barWidth}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Right: Direct Streaming Platforms + Share + Play + Live Vote */}
                    <div className="flex flex-wrap items-center justify-between lg:justify-end gap-4 pl-16 lg:pl-0 shrink-0">
                      <StreamingLinksBar
                        track={track}
                        onOutboundClick={(t) => onTrackEngagement(t, 'outbound')}
                        compact
                      />

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleShareTrack(track)}
                          aria-label={`Del ${track.title}`}
                          title="Kopiér link til sangen"
                          className="inline-flex items-center justify-center p-2 text-zinc-400 hover:text-white bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-lg transition-colors cursor-pointer"
                        >
                          {sharedTrackId === track.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <Share2 className="w-3.5 h-3.5" />
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleSelectStreamTrack(track)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-zinc-200 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                        >
                          {isCurrent && isStreamingAudio ? (
                            <>
                              <Pause className="w-3.5 h-3.5 text-[#E11D48] fill-current" />
                              <span>Pause</span>
                            </>
                          ) : (
                            <>
                              <Play className="w-3.5 h-3.5 fill-current" />
                              <span>Lyt</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void onVoteTrack(track)}
                          aria-pressed={voted}
                          className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60 ${
                            voted
                              ? 'bg-[#E11D48] text-white border-[#E11D48]'
                              : 'bg-zinc-900 text-zinc-100 border-zinc-700 hover:border-zinc-500'
                          }`}
                        >
                          {isBusy ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                          ) : (
                            <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                          <span>{voted ? 'Stemt' : 'Stem'}</span>
                          <span className="font-mono tabular-nums">{track.votes}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Submit Track to Hitlist Modal */}
      {submitOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="submit-track-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-sm"
          onClick={() => setSubmitOpen(false)}
        >
          <div
            className="w-full max-w-xl max-h-[90vh] overflow-y-auto bg-[#121215] border border-zinc-800 rounded-2xl shadow-2xl p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-zinc-400 mb-1">
                  Jacobi Music TV · Lytterhitlisten
                </p>
                <h3 id="submit-track-title" className="font-display text-2xl font-bold text-white">
                  Indsend sang til hitlisten
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSubmitOpen(false)}
                aria-label="Luk vindue"
                className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-zinc-900 text-zinc-300 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {!user ? (
              <div className="p-6 bg-[#09090B] border border-zinc-800 rounded-xl text-center space-y-4">
                <Music2 className="w-8 h-8 text-[#E11D48] mx-auto" aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold text-white">
                    Log ind for at indsende din sang
                  </p>
                  <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                    Indsendte sange gemmes live på hitlisten med din første stemme, så alle lyttere
                    kan streame og stemme på dem.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void onSignIn()}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-[#E11D48] hover:bg-[#BE123C] rounded-xl transition-colors cursor-pointer"
                >
                  <LogIn className="w-4 h-4" aria-hidden="true" />
                  <span>Log ind med Google</span>
                </button>
              </div>
            ) : (
              <form onSubmit={(e) => void handleSubmissionForm(e)} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="sub-title" className="block text-xs font-medium text-zinc-300 mb-1.5">
                      Sangtitel *
                    </label>
                    <input
                      id="sub-title"
                      type="text"
                      required
                      maxLength={120}
                      value={subTitle}
                      onChange={(e) => setSubTitle(e.target.value)}
                      placeholder="F.eks. Zoouida"
                      className="w-full px-3.5 py-2.5 text-sm bg-[#09090B] border border-zinc-800 rounded-xl text-white placeholder:text-zinc-500 focus:outline-none focus:border-zinc-500"
                    />
                  </div>
                  <div>
                    <label htmlFor="sub-artist" className="block text-xs font-medium text-zinc-300 mb-1.5">
                      Artist / Band *
                    </label>
                    <input
                      id="sub-artist"
                      type="text"
                      required
                      maxLength={100}
                      value={subArtist}
                      onChange={(e) => setSubArtist(e.target.value)}
                      placeholder="F.eks. Lukas Milo"
                      className="w-full px-3.5 py-2.5 text-sm bg-[#09090B] border border-zinc-800 rounded-xl text-white placeholder:text-zinc-500 focus:outline-none focus:border-zinc-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="sub-genre" className="block text-xs font-medium text-zinc-300 mb-1.5">
                      Genre
                    </label>
                    <select
                      id="sub-genre"
                      value={subGenre}
                      onChange={(e) => setSubGenre(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-[#09090B] border border-zinc-800 rounded-xl text-white focus:outline-none focus:border-zinc-500"
                    >
                      {SUBMISSION_GENRES.map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="sub-duration" className="block text-xs font-medium text-zinc-300 mb-1.5">
                      Varighed (mm:ss)
                    </label>
                    <input
                      id="sub-duration"
                      type="text"
                      maxLength={10}
                      value={subDuration}
                      onChange={(e) => setSubDuration(e.target.value)}
                      placeholder="03:30"
                      className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#09090B] border border-zinc-800 rounded-xl text-white placeholder:text-zinc-500 focus:outline-none focus:border-zinc-500"
                    />
                  </div>
                </div>

                <div className="pt-2 border-t border-zinc-800 space-y-3">
                  <p className="text-xs font-medium text-zinc-300">
                    Streaming-links (indsæt Spotify- eller YouTube-link for indlejret afspiller)
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="url"
                      maxLength={300}
                      value={subSpotify}
                      onChange={(e) => setSubSpotify(e.target.value)}
                      placeholder="https://open.spotify.com/track/..."
                      aria-label="Spotify link"
                      className="w-full px-3.5 py-2 text-xs bg-[#09090B] border border-zinc-800 rounded-xl text-white placeholder:text-zinc-500 focus:outline-none focus:border-zinc-500"
                    />
                    <input
                      type="url"
                      maxLength={300}
                      value={subYoutube}
                      onChange={(e) => setSubYoutube(e.target.value)}
                      placeholder="https://www.youtube.com/watch?v=..."
                      aria-label="YouTube link"
                      className="w-full px-3.5 py-2 text-xs bg-[#09090B] border border-zinc-800 rounded-xl text-white placeholder:text-zinc-500 focus:outline-none focus:border-zinc-500"
                    />
                    <input
                      type="url"
                      maxLength={300}
                      value={subApple}
                      onChange={(e) => setSubApple(e.target.value)}
                      placeholder="https://music.apple.com/..."
                      aria-label="Apple Music link"
                      className="w-full px-3.5 py-2 text-xs bg-[#09090B] border border-zinc-800 rounded-xl text-white placeholder:text-zinc-500 focus:outline-none focus:border-zinc-500"
                    />
                    <input
                      type="url"
                      maxLength={300}
                      value={subSoundcloud}
                      onChange={(e) => setSubSoundcloud(e.target.value)}
                      placeholder="https://soundcloud.com/..."
                      aria-label="SoundCloud link"
                      className="w-full px-3.5 py-2 text-xs bg-[#09090B] border border-zinc-800 rounded-xl text-white placeholder:text-zinc-500 focus:outline-none focus:border-zinc-500"
                    />
                  </div>
                </div>

                {submitError && (
                  <p className="text-xs text-[#E11D48] font-medium">{submitError}</p>
                )}

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setSubmitOpen(false)}
                    className="px-4 py-2.5 text-xs font-medium text-zinc-300 hover:text-white transition-colors cursor-pointer"
                  >
                    Annuller
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-[#E11D48] hover:bg-[#BE123C] rounded-xl transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Udgiv på hitlisten</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
