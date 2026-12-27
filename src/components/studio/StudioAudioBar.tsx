import { useEffect, useRef, useState } from 'react';
import {
  FastForward,
  ListMusic,
  Pause,
  Play,
  Repeat,
  Rewind,
  Shuffle,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { Track } from '../../types/studio';
import { studioAudio } from '../../utils/studioAudio';
import { JacobiLogo } from '../JacobiLogo';

interface StudioAudioBarProps {
  track: Track | null;
  autoPlay: boolean;
  onBeatLevel: (level: number) => void;
  onPrevSegment?: () => void;
  onNextSegment?: () => void;
  onOpenQueue?: () => void;
}

export function StudioAudioBar({
  track,
  autoPlay,
  onBeatLevel,
  onPrevSegment,
  onNextSegment,
  onOpenQueue,
}: StudioAudioBarProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const sourceRef = useRef<MediaElementAudioSourceNode | null>(null);

  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(0.65);
  const [shuffleOn, setShuffleOn] = useState(false);
  const [repeatOn, setRepeatOn] = useState(false);
  const [showVolume, setShowVolume] = useState(false);

  const hasUploadedAudio = Boolean(track?.audio_url && track.audio_url.trim().length > 0);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      studioAudio.stop();
      audioRef.current?.pause();
    };
  }, []);

  // Auto-play when a track segment becomes active during a live show
  useEffect(() => {
    if (!track) {
      studioAudio.stop();
      audioRef.current?.pause();
      setPlaying(false);
      return;
    }

    if (!autoPlay) return;

    if (hasUploadedAudio && audioRef.current) {
      studioAudio.stop();
      audioRef.current.volume = muted ? 0 : volume;
      audioRef.current
        .play()
        .then(() => setPlaying(true))
        .catch(() => setPlaying(false));
    } else {
      audioRef.current?.pause();
      studioAudio.setMuted(muted);
      studioAudio.setVolume(volume);
      studioAudio.start(track.title.toLowerCase().includes('north') ? 'electronic' : 'premiere');
      setPlaying(true);
    }
  }, [track?.id, autoPlay, hasUploadedAudio]); // eslint-disable-line react-hooks/exhaustive-deps

  const ensureMediaAnalyser = () => {
    if (!audioRef.current || sourceRef.current) return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.8;
      const source = ctx.createMediaElementSource(audioRef.current);
      source.connect(analyser);
      analyser.connect(ctx.destination);
      audioCtxRef.current = ctx;
      analyserRef.current = analyser;
      sourceRef.current = source;
    } catch {
      // Fallback beat emitter still runs
    }
  };

  const togglePlay = () => {
    if (!track) return;
    if (playing) {
      if (hasUploadedAudio) {
        audioRef.current?.pause();
      } else {
        studioAudio.stop();
      }
      setPlaying(false);
      return;
    }

    if (hasUploadedAudio && audioRef.current) {
      studioAudio.stop();
      ensureMediaAnalyser();
      if (audioCtxRef.current?.state === 'suspended') {
        void audioCtxRef.current.resume();
      }
      audioRef.current.volume = muted ? 0 : volume;
      audioRef.current
        .play()
        .then(() => setPlaying(true))
        .catch(() => setPlaying(false));
    } else {
      studioAudio.setMuted(muted);
      studioAudio.setVolume(volume);
      studioAudio.start(track.title.toLowerCase().includes('north') ? 'electronic' : 'premiere');
      setPlaying(true);
    }
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    if (audioRef.current) audioRef.current.volume = next ? 0 : volume;
    studioAudio.setMuted(next);
  };

  const changeVolume = (v: number) => {
    setVolume(v);
    if (audioRef.current) audioRef.current.volume = v;
    studioAudio.setVolume(v);
    if (v > 0 && muted) {
      setMuted(false);
      studioAudio.setMuted(false);
    }
  };

  // Beat pulse emitter for studio stage spotlights
  useEffect(() => {
    const data = new Uint8Array(new ArrayBuffer(32));
    let rafId = 0;
    let phase = 0;
    let lastEmit = 0;

    const tick = (ts: number) => {
      let energy = 0;
      let hasData = false;

      if (playing && hasUploadedAudio && analyserRef.current) {
        analyserRef.current.getByteFrequencyData(data);
        hasData = true;
      } else if (playing && !hasUploadedAudio) {
        hasData = studioAudio.getFrequencyData(data);
      }

      phase += playing ? 0.16 : 0.025;
      if (ts - lastEmit > 70) {
        lastEmit = ts;
        if (playing) {
          for (let i = 0; i < 16; i += 1) {
            const sample = hasData ? data[i % data.length] / 255 : 0;
            energy += Math.max(sample, Math.abs(Math.sin(phase + i * 0.35)) * 0.36);
          }
          onBeatLevel(Math.min(1, (energy / 16) * 1.45));
        } else {
          onBeatLevel(0);
        }
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [playing, hasUploadedAudio, onBeatLevel]);

  return (
    <div className="fixed bottom-4 inset-x-3 sm:inset-x-6 z-40 flex justify-center pointer-events-none">
      {hasUploadedAudio && (
        <audio
          ref={audioRef}
          src={track?.audio_url}
          preload="metadata"
          loop={repeatOn}
          onEnded={() => setPlaying(false)}
        />
      )}

      {/* Floating Frosted-Glass Capsule Player (Apple Music–inspired) */}
      <div
        role="region"
        aria-label="Audio player"
        className="pointer-events-auto relative w-full max-w-[920px] h-14 sm:h-16 px-4 sm:px-7 rounded-full bg-[#16181A]/68 backdrop-blur-2xl border border-white/[0.16] shadow-[0_18px_50px_rgba(0,0,0,0.68),inset_0_1px_0_rgba(255,255,255,0.1)] grid grid-cols-[1fr_auto_1fr] items-center gap-3"
      >
        {/* Left: Playback Transport Controls */}
        <div className="flex items-center gap-1 sm:gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setShuffleOn((v) => !v)}
            aria-label="Toggle shuffle"
            aria-pressed={shuffleOn}
            className={`hidden sm:inline-flex p-1.5 rounded-full transition-colors cursor-pointer ${
              shuffleOn ? 'text-[#38BDF8]' : 'text-white/55 hover:text-white'
            }`}
          >
            <Shuffle className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onPrevSegment}
            aria-label="Previous segment"
            className="p-1.5 rounded-full text-white/75 hover:text-white transition-colors cursor-pointer"
          >
            <Rewind className="w-4 h-4 sm:w-[18px] sm:h-[18px] fill-current" />
          </button>

          <button
            type="button"
            onClick={togglePlay}
            disabled={!track}
            aria-label={playing ? 'Pause music' : 'Play music'}
            className="p-2 rounded-full text-white hover:text-[#38BDF8] transition-colors cursor-pointer disabled:opacity-40"
          >
            {playing ? (
              <Pause className="w-5 h-5 sm:w-6 sm:h-6 fill-current" />
            ) : (
              <Play className="w-5 h-5 sm:w-6 sm:h-6 fill-current ml-0.5" />
            )}
          </button>

          <button
            type="button"
            onClick={onNextSegment}
            aria-label="Next segment"
            className="p-1.5 rounded-full text-white/75 hover:text-white transition-colors cursor-pointer"
          >
            <FastForward className="w-4 h-4 sm:w-[18px] sm:h-[18px] fill-current" />
          </button>

          <button
            type="button"
            onClick={() => setRepeatOn((v) => !v)}
            aria-label="Toggle repeat"
            aria-pressed={repeatOn}
            className={`hidden sm:inline-flex p-1.5 rounded-full transition-colors cursor-pointer ${
              repeatOn ? 'text-[#38BDF8]' : 'text-white/55 hover:text-white'
            }`}
          >
            <Repeat className="w-4 h-4" />
          </button>
        </div>

        {/* Center: Official Jacobi Music Logo */}
        <div className="flex flex-col items-center justify-center min-w-0">
          <JacobiLogo className="h-6 sm:h-7 opacity-95" />
          {playing && track && (
            <p className="hidden sm:block text-[10px] font-medium text-white/65 truncate max-w-[220px] -mt-0.5">
              {track.title} · {track.artist}
            </p>
          )}
        </div>

        {/* Right: Queue & Volume */}
        <div className="flex items-center justify-end gap-1.5 sm:gap-2.5">
          <button
            type="button"
            onClick={onOpenQueue}
            aria-label="Jump to Up Next queue"
            className="p-1.5 rounded-full text-white/75 hover:text-white transition-colors cursor-pointer"
          >
            <ListMusic className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
          </button>

          <div
            className="relative flex items-center gap-1.5"
            onMouseEnter={() => setShowVolume(true)}
            onMouseLeave={() => setShowVolume(false)}
          >
            {showVolume && (
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={muted ? 0 : volume}
                onChange={(e) => changeVolume(Number(e.target.value))}
                aria-label="Volume"
                className="hidden sm:block w-16 accent-[#38BDF8] cursor-pointer"
              />
            )}
            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              className="p-1.5 rounded-full text-white/80 hover:text-white transition-colors cursor-pointer"
            >
              {muted ? (
                <VolumeX className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
              ) : (
                <Volume2 className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
