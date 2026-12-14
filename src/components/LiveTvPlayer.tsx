import { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Subtitles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { BroadcastChannel } from '../data/stationData';
import { AudioProfile, studioAudio } from '../utils/studioAudio';
import { BroadcastImage } from './BroadcastImage';

export interface ActiveBroadcastItem {
  mode: 'live' | 'vod' | 'track';
  channelId: string;
  channelNumber: string;
  channelName: string;
  title: string;
  subtitle: string;
  genre: string;
  description: string;
  image: string;
  audioProfile: AudioProfile;
  hostAvatars?: { name: string; avatar: string }[];
  broadcastFrames?: string[];
  youtubeId?: string;
  durationMinutes: number;
  elapsedSeedPercent: number;
}

interface LiveTvPlayerProps {
  channels: BroadcastChannel[];
  activeItem: ActiveBroadcastItem;
  onSelectChannel: (channelId: string) => void;
  onReturnToLive: () => void;
}

function formatTimecode(totalSeconds: number): string {
  const hrs = Math.floor(totalSeconds / 3600) % 24;
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  return [hrs, mins, secs].map((n) => String(n).padStart(2, '0')).join(':');
}

export function LiveTvPlayer({
  channels,
  activeItem,
  onSelectChannel,
  onReturnToLive,
}: LiveTvPlayerProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(0.7);
  const [cinemaMode, setCinemaMode] = useState(false);
  const [showOverlayInfo, setShowOverlayInfo] = useState(true);
  const [isTuning, setIsTuning] = useState(false);
  const [frameIndex, setFrameIndex] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(() =>
    Math.round((activeItem.durationMinutes * 60 * activeItem.elapsedSeedPercent) / 100)
  );
  const [clockText, setClockText] = useState(() =>
    new Date().toLocaleTimeString('da-DK', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  );

  const playerContainerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const prevKeyRef = useRef(`${activeItem.mode}:${activeItem.channelId}:${activeItem.title}`);

  // Update Danish live wall clock every second
  useEffect(() => {
    const id = window.setInterval(() => {
      setClockText(
        new Date().toLocaleTimeString('da-DK', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      );
      setElapsedSeconds((prev) => {
        const maxSecs = activeItem.durationMinutes * 60;
        return prev + 1 >= maxSecs ? 0 : prev + 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeItem.durationMinutes]);

  // Cycle studio camera frames when a channel has multiple widescreen stills
  useEffect(() => {
    setFrameIndex(0);
  }, [activeItem.channelId, activeItem.title]);

  useEffect(() => {
    const frames = activeItem.broadcastFrames;
    if (!frames || frames.length <= 1 || !isPlaying || activeItem.youtubeId) return;
    const id = window.setInterval(() => {
      setFrameIndex((prev) => (prev + 1) % frames.length);
    }, 9000);
    return () => window.clearInterval(id);
  }, [activeItem.broadcastFrames, isPlaying, activeItem.youtubeId]);

  // Brief channel tuning transition when switching streams
  useEffect(() => {
    const currentKey = `${activeItem.mode}:${activeItem.channelId}:${activeItem.title}`;
    if (prevKeyRef.current !== currentKey) {
      prevKeyRef.current = currentKey;
      setIsTuning(true);
      setElapsedSeconds(
        activeItem.mode === 'live'
          ? Math.round((activeItem.durationMinutes * 60 * activeItem.elapsedSeedPercent) / 100)
          : 0
      );
      const timer = window.setTimeout(() => setIsTuning(false), 260);

      // If user already started TV audio and switches to a non-YouTube feed, switch audio profile seamlessly
      if (isPlaying && !activeItem.youtubeId) {
        studioAudio.start(activeItem.audioProfile);
      } else if (activeItem.youtubeId) {
        studioAudio.stop();
      }

      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [activeItem, isPlaying]);

  // Sync studio audio volume/mute
  useEffect(() => {
    studioAudio.setVolume(volume);
  }, [volume]);

  useEffect(() => {
    studioAudio.setMuted(isMuted);
  }, [isMuted]);

  // Clean up audio on unmount
  useEffect(() => {
    return () => {
      studioAudio.stop();
    };
  }, []);

  // Real-time audio spectrum bars rendered on canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const freqData = new Uint8Array(new ArrayBuffer(32));
    let phase = 0;

    const draw = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const hasLiveAudio = isPlaying && !activeItem.youtubeId && studioAudio.getFrequencyData(freqData);
      const bars = 24;
      const gap = 3;
      const barWidth = (w - gap * (bars - 1)) / bars;

      phase += 0.06;

      for (let i = 0; i < bars; i++) {
        let norm = 0.08;
        if (hasLiveAudio && !isMuted) {
          norm = Math.max(0.1, freqData[i] / 255);
        } else if (isPlaying && !isMuted) {
          norm = 0.16 + Math.abs(Math.sin(phase + i * 0.45)) * 0.45;
        }
        const barHeight = Math.max(3, Math.round(norm * h));
        const x = i * (barWidth + gap);
        const y = h - barHeight;

        ctx.fillStyle = i < 4 && norm > 0.55 ? '#E11D48' : 'rgba(244, 244, 245, 0.78)';
        ctx.fillRect(x, y, barWidth, barHeight);
      }

      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(rafId);
  }, [isPlaying, isMuted, activeItem.youtubeId]);

  const togglePlayback = () => {
    if (activeItem.youtubeId) {
      setIsPlaying((prev) => !prev);
      return;
    }
    if (isPlaying) {
      studioAudio.stop();
      setIsPlaying(false);
    } else {
      studioAudio.start(activeItem.audioProfile);
      setIsPlaying(true);
    }
  };

  const handleZap = (direction: -1 | 1) => {
    const idx = channels.findIndex((c) => c.id === activeItem.channelId);
    const currentIdx = idx === -1 ? 0 : idx;
    const nextIdx = (currentIdx + direction + channels.length) % channels.length;
    onSelectChannel(channels[nextIdx].id);
  };

  const handleFullscreen = () => {
    const el = playerContainerRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else if (el.requestFullscreen) {
      void el.requestFullscreen();
    }
  };

  const progressPercent = Math.min(
    100,
    Math.round((elapsedSeconds / Math.max(1, activeItem.durationMinutes * 60)) * 100)
  );

  return (
    <section id="direkte" className="pt-6 pb-12 lg:pt-8 lg:pb-16">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8">
        {/* Editorial intro line above the broadcast stage */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
          <div>
            <p className="text-xs font-medium text-zinc-400 mb-1.5">
              jacobimusic.com · Online Musik-TV · København
            </p>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.65rem] font-bold tracking-tight text-white leading-[1.1]">
              Direkte musik-tv fra studiet
            </h1>
          </div>
          <div className="flex items-center gap-4 text-sm text-zinc-400">
            <span className="font-mono tabular-nums text-zinc-300">
              Kl. {clockText}
            </span>
            <span aria-hidden="true" className="text-zinc-700">
              ·
            </span>
            <a
              href="https://jacobimusic.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-zinc-300 hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              <span>Besøg jacobimusic.com</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>

        {/* Main Broadcast Split Grid: Player + 4-Channel Live Rail */}
        <div
          className={`grid grid-cols-1 gap-6 items-stretch ${
            cinemaMode ? 'lg:grid-cols-1' : 'lg:grid-cols-12'
          }`}
        >
          {/* Left / Primary: Broadcast TV Stage */}
          <div
            ref={playerContainerRef}
            className={`${
              cinemaMode ? 'lg:col-span-1' : 'lg:col-span-8 xl:col-span-9'
            } flex flex-col bg-[#121215] border border-zinc-800/80 rounded-2xl overflow-hidden`}
          >
            {/* 16:9 Screen Surface */}
            <div className="relative aspect-video w-full bg-black overflow-hidden select-none">
              {activeItem.youtubeId ? (
                <iframe
                  title={activeItem.title}
                  src={`https://www.youtube.com/embed/${activeItem.youtubeId}?autoplay=1&rel=0&modestbranding=1`}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                  className="w-full h-full border-0"
                />
              ) : (
                <>
                  <BroadcastImage
                    src={
                      activeItem.broadcastFrames && activeItem.broadcastFrames.length > 0
                        ? activeItem.broadcastFrames[frameIndex % activeItem.broadcastFrames.length]
                        : activeItem.image
                    }
                    alt={activeItem.title}
                    title={activeItem.title}
                    className={`w-full h-full object-cover object-top transition-opacity duration-500 ${
                      isPlaying ? 'animate-broadcast-pan opacity-95' : 'opacity-85'
                    }`}
                  />

                  {/* Measured contrast scrim for broadcast legibility */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-black/45 pointer-events-none" />

                  {/* Channel Tuning Blackout Flash */}
                  {isTuning && (
                    <div className="absolute inset-0 bg-[#09090B] flex items-center justify-center z-20">
                      <span className="font-mono text-sm tracking-widest text-zinc-400">
                        STILLER IND PÅ CH {activeItem.channelNumber}
                      </span>
                    </div>
                  )}

                  {/* Top Broadcast Bug (Channel watermark + Live cue only when active) */}
                  <div className="absolute top-4 left-4 right-4 flex items-center justify-between gap-4 z-10">
                    <div className="flex items-center gap-3 bg-black/65 backdrop-blur-sm px-3 py-1.5 rounded-lg border border-white/10">
                      <span className="font-mono text-xs font-medium text-white tabular-nums">
                        CH {activeItem.channelNumber}
                      </span>
                      <span aria-hidden="true" className="text-zinc-500">
                        ·
                      </span>
                      <span className="text-xs font-medium text-zinc-200 whitespace-nowrap">
                        {activeItem.mode === 'live' ? 'DIREKTE' : 'ARKIV'}
                      </span>
                      {activeItem.mode === 'live' && isPlaying && (
                        <span
                          aria-label="Sender live nu"
                          className="w-2 h-2 rounded-full bg-[#E11D48] shrink-0"
                        />
                      )}
                    </div>

                    <div className="hidden sm:flex items-center gap-3 bg-black/65 backdrop-blur-sm px-3 py-1.5 rounded-lg border border-white/10">
                      <canvas
                        ref={canvasRef}
                        width={116}
                        height={18}
                        aria-label="Lydniveau fra studiet"
                        className="block"
                      />
                      <span className="font-mono text-xs text-zinc-300 tabular-nums">
                        {formatTimecode(elapsedSeconds)}
                      </span>
                    </div>
                  </div>

                  {/* Center Play Prompt when paused */}
                  {!isPlaying && !isTuning && (
                    <div className="absolute inset-0 flex items-center justify-center z-10">
                      <button
                        type="button"
                        onClick={togglePlayback}
                        aria-label="Start TV-udsendelse med lyd"
                        className="group flex items-center gap-3 px-6 py-3.5 bg-[#E11D48] hover:bg-[#BE123C] text-white font-semibold rounded-xl shadow-xl transition-transform duration-150 hover:scale-[1.02] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                      >
                        <Play className="w-5 h-5 fill-current" aria-hidden="true" />
                        <span className="whitespace-nowrap">Tænd for udsendelsen</span>
                      </button>
                    </div>
                  )}

                  {/* Authentic Broadcast Lower-Third Overlay */}
                  {showOverlayInfo && (
                    <div className="absolute bottom-4 left-4 right-4 z-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                      <div className="flex items-end gap-3.5 max-w-2xl">
                        {activeItem.hostAvatars && activeItem.hostAvatars.length > 0 && (
                          <div className="hidden sm:flex items-center -space-x-2 shrink-0 pb-0.5">
                            {activeItem.hostAvatars.map((host) => (
                              <div
                                key={host.name}
                                className="w-11 h-11 rounded-full overflow-hidden border-2 border-[#09090B] bg-zinc-900"
                              >
                                <BroadcastImage
                                  src={host.avatar}
                                  alt={host.name}
                                  title={host.name}
                                  className="w-full h-full object-cover object-top"
                                />
                              </div>
                            ))}
                          </div>
                        )}
                        <div>
                          <div className="flex items-center gap-2 text-xs text-zinc-300 mb-1">
                            <span>{activeItem.channelName}</span>
                            <span aria-hidden="true">·</span>
                            <span>{activeItem.genre}</span>
                          </div>
                          <h2 className="font-display text-xl sm:text-2xl lg:text-3xl font-bold text-white leading-tight">
                            {activeItem.title}
                          </h2>
                          <p className="text-sm text-zinc-300 mt-1">{activeItem.subtitle}</p>
                        </div>
                      </div>

                      {activeItem.mode !== 'live' && (
                        <button
                          type="button"
                          onClick={onReturnToLive}
                          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-zinc-900/90 hover:bg-zinc-800 border border-zinc-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Tilbage til direkte</span>
                        </button>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Broadcast Progress Rail */}
            <div className="h-1 w-full bg-zinc-800 relative">
              <div
                className="h-full bg-[#E11D48] transition-all duration-500"
                style={{ width: `${activeItem.youtubeId ? 100 : progressPercent}%` }}
              />
            </div>

            {/* Control Deck Bar */}
            <div className="px-4 sm:px-5 py-3.5 bg-[#121215] flex flex-wrap items-center justify-between gap-4 border-t border-zinc-800/60">
              <div className="flex items-center gap-2 sm:gap-3">
                {!activeItem.youtubeId && (
                  <button
                    type="button"
                    onClick={togglePlayback}
                    aria-label={isPlaying ? 'Sæt udsendelse på pause' : 'Afspil udsendelse'}
                    className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white border border-zinc-800 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D48]"
                  >
                    {isPlaying ? (
                      <Pause className="w-4 h-4 fill-current" />
                    ) : (
                      <Play className="w-4 h-4 fill-current" />
                    )}
                  </button>
                )}

                {/* Channel Zapper */}
                <div className="inline-flex items-center bg-zinc-900 border border-zinc-800 rounded-lg p-0.5">
                  <button
                    type="button"
                    onClick={() => handleZap(-1)}
                    aria-label="Forrige kanal"
                    className="inline-flex items-center justify-center w-9 h-9 text-zinc-300 hover:text-white hover:bg-zinc-800 rounded-md transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="px-2.5 font-mono text-xs font-medium text-zinc-200 tabular-nums whitespace-nowrap">
                    CH {activeItem.channelNumber}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleZap(1)}
                    aria-label="Næste kanal"
                    className="inline-flex items-center justify-center w-9 h-9 text-zinc-300 hover:text-white hover:bg-zinc-800 rounded-md transition-colors cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                {/* Volume Controls (Studio Audio mode) */}
                {!activeItem.youtubeId && (
                  <div className="flex items-center gap-2 ml-1">
                    <button
                      type="button"
                      onClick={() => setIsMuted((prev) => !prev)}
                      aria-label={isMuted ? 'Slå lyd til' : 'Slå lyd fra'}
                      className="inline-flex items-center justify-center w-10 h-10 rounded-lg text-zinc-300 hover:text-white hover:bg-zinc-900 transition-colors cursor-pointer"
                    >
                      {isMuted || volume === 0 ? (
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
                      value={isMuted ? 0 : volume}
                      onChange={(e) => {
                        const next = Number(e.target.value);
                        setVolume(next);
                        if (next > 0 && isMuted) setIsMuted(false);
                      }}
                      aria-label="Lydstyrke"
                      className="hidden sm:block w-24 accent-[#E11D48] cursor-pointer"
                    />
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2">
                {activeItem.mode !== 'live' && activeItem.youtubeId && (
                  <button
                    type="button"
                    onClick={onReturnToLive}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-zinc-200 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Radio className="w-3.5 h-3.5 text-[#E11D48]" aria-hidden="true" />
                    <span>Tilbage til live</span>
                  </button>
                )}

                {!activeItem.youtubeId && (
                  <button
                    type="button"
                    onClick={() => setShowOverlayInfo((prev) => !prev)}
                    aria-pressed={showOverlayInfo}
                    title="Vis eller skjul programgrafik"
                    className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      showOverlayInfo
                        ? 'bg-zinc-800 text-white border-zinc-700'
                        : 'bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-white'
                    }`}
                  >
                    <Subtitles className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Programgrafik</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setCinemaMode((prev) => !prev)}
                  aria-pressed={cinemaMode}
                  className="hidden lg:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-zinc-300 hover:text-white bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {cinemaMode ? (
                    <>
                      <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Vis kanalliste</span>
                    </>
                  ) : (
                    <>
                      <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Biograftilstand</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleFullscreen}
                  aria-label="Fuld skærm"
                  className="inline-flex items-center justify-center w-10 h-10 text-zinc-300 hover:text-white bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-lg transition-colors cursor-pointer"
                >
                  <Maximize2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Active Program Description Footer inside Player Card */}
            <div className="px-4 sm:px-5 py-4 border-t border-zinc-800/70 bg-[#0F0F12]">
              <p className="text-sm text-zinc-400 leading-relaxed max-w-3xl">
                {activeItem.description}
              </p>
            </div>
          </div>

          {/* Right: 4-Channel Live Broadcast Switcher Rail */}
          <aside
            aria-label="Direkte TV-kanaler"
            className={`${
              cinemaMode ? 'lg:col-span-1' : 'lg:col-span-4 xl:col-span-3'
            } flex flex-col bg-[#121215] border border-zinc-800/80 rounded-2xl p-4 sm:p-5`}
          >
            <div className="flex items-center justify-between pb-3.5 mb-3.5 border-b border-zinc-800/80">
              <h2 className="font-display text-base font-bold text-white">Direkte kanaler</h2>
              <span className="font-mono text-xs text-zinc-400 tabular-nums">
                {channels.length} kanaler
              </span>
            </div>

            <div
              className={`grid gap-3 flex-1 ${
                cinemaMode ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4' : 'grid-cols-1'
              }`}
            >
              {channels.map((channel) => {
                const isSelected =
                  activeItem.mode === 'live' && activeItem.channelId === channel.id;

                return (
                  <button
                    key={channel.id}
                    type="button"
                    onClick={() => onSelectChannel(channel.id)}
                    aria-current={isSelected ? 'true' : undefined}
                    className={`group text-left rounded-xl p-3.5 border transition-colors cursor-pointer flex flex-col justify-between focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D48] ${
                      isSelected
                        ? 'bg-zinc-900 border-[#E11D48]/70'
                        : 'bg-[#0C0C0F] border-zinc-800/80 hover:border-zinc-700 hover:bg-zinc-900/70'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs mb-2">
                        <span
                          className={`font-mono font-medium tabular-nums ${
                            isSelected ? 'text-[#E11D48]' : 'text-zinc-400'
                          }`}
                        >
                          CH {channel.number}
                        </span>
                        <div className="flex items-center -space-x-1.5">
                          {channel.hostAvatars.map((host) => (
                            <div
                              key={host.name}
                              className="w-7 h-7 rounded-full overflow-hidden border border-zinc-800 bg-zinc-950"
                            >
                              <BroadcastImage
                                src={host.avatar}
                                alt={host.name}
                                title={host.name}
                                className="w-full h-full object-cover object-top"
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                      <h3 className="font-display text-sm font-bold text-white leading-snug line-clamp-1">
                        {channel.name}
                      </h3>
                      <p className="text-xs text-zinc-300 mt-1 line-clamp-2 leading-relaxed">
                        {channel.currentShow}
                      </p>
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-zinc-800/70 flex items-center justify-between text-xs text-zinc-500">
                      <span className="truncate pr-2">Næste: {channel.nextShow}</span>
                      <span className="font-mono tabular-nums shrink-0">{channel.nextTime}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>
        </div>

        {/* Full-Width Station Facts Strip Below Hero Split */}
        <div className="mt-6 grid grid-cols-2 lg:grid-cols-4 gap-4 border-t border-b border-zinc-800/80 py-5">
          <div>
            <p className="text-xs text-zinc-500">Sendeflade</p>
            <p className="font-display text-lg font-bold text-white mt-0.5 tabular-nums">
              4 direkte kanaler
            </p>
          </div>
          <div>
            <p className="text-xs text-zinc-500">Hovedstudie</p>
            <p className="font-display text-lg font-bold text-white mt-0.5">
              Jacobi Studie A · DK
            </p>
          </div>
          <div>
            <p className="text-xs text-zinc-500">Format & Lyd</p>
            <p className="font-display text-lg font-bold text-white mt-0.5">
              Live-tv & YouTube-strøm
            </p>
          </div>
          <div>
            <p className="text-xs text-zinc-500">Redaktion & Musik</p>
            <p className="font-display text-lg font-bold text-white mt-0.5">
              jacobimusic.com
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
