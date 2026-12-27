import React, { useEffect, useMemo, useRef } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  buildCssFilterForEffects,
  formatTimecode,
  getClipEffectiveDuration,
  type EditorAspectRatio,
  type EditorFps,
  type EditorTextOverlay,
  type EditorTimelineState,
  type EditorVideoClip,
} from '../../types/videoEditor';

interface EditorPreviewMonitorProps {
  timeline: EditorTimelineState;
  currentTime: number;
  totalDuration: number;
  fps: EditorFps;
  aspectRatio: EditorAspectRatio;
  isPlaying: boolean;
  masterMuted: boolean;
  previewRate: number;
  onTogglePlay: () => void;
  onSeek: (t: number) => void;
  onToggleMute: () => void;
  onChangeRate: (r: number) => void;
}

function computeClipEnvelopeOpacity(clip: EditorVideoClip, localTime: number, effDur: number): number {
  let op = clip.transform.opacity ?? 1;
  if (clip.fadeIn > 0.02 && localTime < clip.fadeIn) {
    op *= Math.max(0, localTime / clip.fadeIn);
  }
  if (clip.fadeOut > 0.02 && localTime > effDur - clip.fadeOut) {
    op *= Math.max(0, (effDur - localTime) / clip.fadeOut);
  }
  return Math.max(0, Math.min(1, op));
}

function computeClipMediaTime(clip: EditorVideoClip, timelineTime: number): number {
  const local = Math.max(0, timelineTime - clip.startTime);
  const effDur = getClipEffectiveDuration(clip);
  const clampedLocal = Math.min(effDur, local);
  const speed = clip.speed > 0 ? clip.speed : 1;
  const rawOffset = clampedLocal * speed;
  if (clip.reversed) {
    return Math.max(clip.trimStart, clip.trimEnd - rawOffset);
  }
  return Math.min(clip.trimEnd, clip.trimStart + rawOffset);
}

function computeClipVisualStyle(clip: EditorVideoClip, localTime: number, effDur: number): React.CSSProperties {
  const tf = clip.transform;
  const filter = buildCssFilterForEffects(clip.effects);
  const clipPath = `inset(${tf.cropTop}% ${tf.cropRight}% ${tf.cropBottom}% ${tf.cropLeft}%)`;
  const opacity = computeClipEnvelopeOpacity(clip, localTime, effDur);
  return {
    filter,
    clipPath,
    opacity,
    transform: `scale(${tf.zoom}) rotate(${tf.rotation}deg)`,
    transformOrigin: 'center center',
  };
}

function computePipBoxStyle(clip: EditorVideoClip): React.CSSProperties {
  const scale = Math.max(0.15, Math.min(1, clip.transform.pipScale || 0.32));
  const pct = `${Math.round(scale * 100)}%`;
  const base: React.CSSProperties = {
    position: 'absolute',
    width: pct,
    aspectRatio: '16 / 9',
    overflow: 'hidden',
    borderRadius: '4px',
  };
  const pos = clip.transform.pipPosition;
  if (pos === 'top_left') return { ...base, top: '3%', left: '2.5%' };
  if (pos === 'top_right') return { ...base, top: '3%', right: '2.5%' };
  if (pos === 'bottom_left') return { ...base, bottom: '3%', left: '2.5%' };
  if (pos === 'center') return { ...base, top: '50%', left: '50%', transform: 'translate(-50%, -50%)' };
  if (pos === 'custom') return { ...base, top: `${clip.transform.pipY}%`, left: `${clip.transform.pipX}%` };
  return { ...base, bottom: '3%', right: '2.5%' };
}

function computeTextOverlayStyle(
  ov: EditorTextOverlay,
  currentTime: number
): React.CSSProperties {
  const local = currentTime - ov.startTime;
  const dur = Math.max(0.5, ov.duration);
  let opacity = 1;
  let translateY = 0;

  if (ov.animation === 'fade') {
    const fd = Math.min(0.6, dur * 0.3);
    if (local < fd) opacity = Math.max(0, local / fd);
    else if (local > dur - fd) opacity = Math.max(0, (dur - local) / fd);
  } else if (ov.animation === 'slide_up') {
    if (local < 0.5) translateY = (1 - local / 0.5) * 28;
  } else if (ov.animation === 'credits_scroll') {
    const pct = Math.min(1, Math.max(0, local / dur));
    translateY = 180 - pct * 360;
  }

  const fontFamily =
    ov.font === 'serif'
      ? 'Georgia, serif'
      : ov.font === 'mono'
        ? '"JetBrains Mono", monospace'
        : 'system-ui, -apple-system, sans-serif';

  return {
    fontFamily,
    color: ov.color || '#FFFFFF',
    opacity,
    transform: `translateY(${translateY}px)`,
    backgroundColor: ov.bgBox ? `rgba(0,0,0,${Math.max(0.05, Math.min(1, ov.bgOpacity ?? 0.65))})` : 'transparent',
    padding: ov.bgBox ? '0.45em 0.85em' : '0',
    borderRadius: ov.bgBox ? '6px' : '0',
    fontSize: `${Math.max(12, Math.round((ov.fontSize || 42) * 0.56))}px`,
    lineHeight: 1.2,
  };
}

export const EditorPreviewMonitor: React.FC<EditorPreviewMonitorProps> = ({
  timeline,
  currentTime,
  totalDuration,
  fps,
  aspectRatio,
  isPlaying,
  masterMuted,
  previewRate,
  onTogglePlay,
  onSeek,
  onToggleMute,
  onChangeRate,
}) => {
  const v1Ref = useRef<HTMLVideoElement | null>(null);
  const v2Ref = useRef<HTMLVideoElement | null>(null);
  const audioRefs = useRef<Map<string, HTMLAudioElement>>(new Map());

  const activeV1 = useMemo(() => {
    if (timeline.tracks.v1.muted) return null;
    return (
      timeline.videoClips.find((c) => {
        if (c.track !== 'v1') return false;
        const end = c.startTime + getClipEffectiveDuration(c);
        return currentTime >= c.startTime && currentTime < end;
      }) || null
    );
  }, [timeline.videoClips, timeline.tracks.v1.muted, currentTime]);

  const activeV2 = useMemo(() => {
    if (timeline.tracks.v2.muted) return null;
    return (
      timeline.videoClips.find((c) => {
        if (c.track !== 'v2') return false;
        const end = c.startTime + getClipEffectiveDuration(c);
        return currentTime >= c.startTime && currentTime < end;
      }) || null
    );
  }, [timeline.videoClips, timeline.tracks.v2.muted, currentTime]);

  const activeTexts = useMemo(() => {
    if (timeline.tracks.tx.muted) return [];
    return timeline.textOverlays.filter(
      (t) => currentTime >= t.startTime && currentTime < t.startTime + Math.max(0.5, t.duration)
    );
  }, [timeline.textOverlays, timeline.tracks.tx.muted, currentTime]);

  // Synchronize HTML5 video elements to timeline playhead
  useEffect(() => {
    const syncVideo = (el: HTMLVideoElement | null, clip: EditorVideoClip | null) => {
      if (!el || !clip || clip.kind !== 'video') return;
      const targetTime = computeClipMediaTime(clip, currentTime);
      const drift = Math.abs(el.currentTime - targetTime);
      if (clip.reversed || !isPlaying || drift > 0.22) {
        try {
          el.currentTime = targetTime;
        } catch {
          // media not loaded yet
        }
      }
      el.volume = Math.max(0, Math.min(1, clip.volume));
      el.muted = masterMuted || clip.muted || clip.reversed;
      el.playbackRate = Math.max(0.25, Math.min(4, clip.speed * previewRate));
      if (isPlaying && !clip.reversed) {
        if (el.paused) void el.play().catch(() => {});
      } else {
        if (!el.paused) el.pause();
      }
    };

    syncVideo(v1Ref.current, activeV1);
    syncVideo(v2Ref.current, activeV2);
  }, [activeV1, activeV2, currentTime, isPlaying, masterMuted, previewRate]);

  // Synchronize multi-track audio clips (A1, A2, A3)
  useEffect(() => {
    for (const clip of timeline.audioClips) {
      const el = audioRefs.current.get(clip.id);
      if (!el) continue;
      const dur = Math.max(0.1, clip.trimEnd - clip.trimStart);
      const end = clip.startTime + dur;
      const inRange = currentTime >= clip.startTime && currentTime < end;
      const trackMuted = timeline.tracks[clip.track].muted;
      if (!inRange || clip.muted || trackMuted || masterMuted) {
        if (!el.paused) el.pause();
        el.muted = true;
        continue;
      }
      const local = currentTime - clip.startTime;
      let env = 1;
      if (clip.fadeIn > 0.02 && local < clip.fadeIn) env *= Math.max(0, local / clip.fadeIn);
      if (clip.fadeOut > 0.02 && local > dur - clip.fadeOut) env *= Math.max(0, (dur - local) / clip.fadeOut);
      el.muted = false;
      el.volume = Math.max(0, Math.min(1, clip.volume * env));
      el.playbackRate = Math.max(0.25, Math.min(4, previewRate));
      const targetTime = clip.trimStart + local;
      if (!isPlaying || Math.abs(el.currentTime - targetTime) > 0.25) {
        try {
          el.currentTime = targetTime;
        } catch {
          // ignore before ready
        }
      }
      if (isPlaying) {
        if (el.paused) void el.play().catch(() => {});
      } else if (!el.paused) {
        el.pause();
      }
    }
  }, [timeline.audioClips, timeline.tracks, currentTime, isPlaying, masterMuted, previewRate]);

  const aspectClass =
    aspectRatio === '9:16' ? 'aspect-[9/16] h-full max-h-[420px]' : aspectRatio === '1:1' ? 'aspect-square h-full max-h-[420px]' : 'aspect-video w-full max-w-4xl';

  const frameStep = 1 / fps;

  return (
    <section className="flex flex-col flex-1 min-h-0 bg-[#050507]">
      {/* Monitor Stage */}
      <div className="flex-1 min-h-0 flex items-center justify-center p-4 overflow-hidden">
        <div
          className={`relative bg-black rounded-md border border-white/[0.1] overflow-hidden shadow-[0_24px_80px_rgba(0,0,0,0.8)] ${aspectClass}`}
        >
          {/* V1 Base Layer */}
          {activeV1 ? (
            activeV1.kind === 'video' ? (
              <video
                ref={v1Ref}
                key={activeV1.id}
                src={activeV1.url}
                playsInline
                preload="auto"
                className="w-full h-full object-contain bg-black"
                style={computeClipVisualStyle(
                  activeV1,
                  currentTime - activeV1.startTime,
                  getClipEffectiveDuration(activeV1)
                )}
              />
            ) : (
              <img
                src={activeV1.url}
                alt={activeV1.name}
                className="w-full h-full object-contain bg-black"
                style={computeClipVisualStyle(
                  activeV1,
                  currentTime - activeV1.startTime,
                  getClipEffectiveDuration(activeV1)
                )}
              />
            )
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center text-[#45454D] select-none">
              <p className="text-[11px] font-mono uppercase tracking-[0.22em]">Program Monitor</p>
              <p className="text-[11px] mt-1 text-[#5B5B64]">
                {timeline.videoClips.length === 0
                  ? 'Drop or add media to V1 to begin editing'
                  : 'Black frame at current playhead'}
              </p>
            </div>
          )}

          {/* V2 PiP Overlay Layer */}
          {activeV2 && (
            <div style={computePipBoxStyle(activeV2)} className="shadow-xl ring-1 ring-white/15">
              {activeV2.kind === 'video' ? (
                <video
                  ref={v2Ref}
                  key={activeV2.id}
                  src={activeV2.url}
                  playsInline
                  preload="auto"
                  className="w-full h-full object-cover"
                  style={computeClipVisualStyle(
                    activeV2,
                    currentTime - activeV2.startTime,
                    getClipEffectiveDuration(activeV2)
                  )}
                />
              ) : (
                <img
                  src={activeV2.url}
                  alt={activeV2.name}
                  className="w-full h-full object-cover"
                  style={computeClipVisualStyle(
                    activeV2,
                    currentTime - activeV2.startTime,
                    getClipEffectiveDuration(activeV2)
                  )}
                />
              )}
            </div>
          )}

          {/* Active Text / Graphics Overlays */}
          {activeTexts.map((ov) => {
            const posClass =
              ov.position === 'top'
                ? 'top-[8%] left-1/2 -translate-x-1/2 text-center'
                : ov.position === 'bottom'
                  ? 'bottom-[9%] left-1/2 -translate-x-1/2 text-center'
                  : ov.position === 'lower_third'
                    ? 'bottom-[12%] left-[5.5%] text-left'
                    : 'top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-center';
            return (
              <div
                key={ov.id}
                className={`absolute max-w-[88%] pointer-events-none font-bold ${posClass}`}
                style={computeTextOverlayStyle(ov, currentTime)}
              >
                <div className="whitespace-pre-line">{ov.text}</div>
                {ov.subtext && (
                  <div className="text-[0.6em] font-medium opacity-90 mt-0.5 whitespace-pre-line">
                    {ov.subtext}
                  </div>
                )}
              </div>
            );
          })}

          {/* Hidden Audio Elements for A1/A2/A3 */}
          <div className="hidden" aria-hidden="true">
            {timeline.audioClips.map((ac) => (
              <audio
                key={ac.id}
                src={ac.url}
                preload="auto"
                ref={(el) => {
                  if (el) audioRefs.current.set(ac.id, el);
                  else audioRefs.current.delete(ac.id);
                }}
              />
            ))}
          </div>

          {/* Subtle Monitor Corner Timecode */}
          <div className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded bg-black/65 border border-white/10 font-mono text-[10px] text-[#D1D1D6] tabular-nums">
            {aspectRatio} · {fps} FPS
          </div>
        </div>
      </div>

      {/* Transport Bar */}
      <div className="h-12 px-4 bg-[#0B0B0E] border-t border-white/[0.08] flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <span className="font-mono text-sm font-semibold text-white tabular-nums tracking-wide">
            {formatTimecode(currentTime, fps)}
          </span>
          <span className="text-[#45454D] text-xs">/</span>
          <span className="font-mono text-xs text-[#8E8E93] tabular-nums">
            {formatTimecode(totalDuration, fps)}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onSeek(0)}
            title="Jump to start"
            className="p-1.5 rounded hover:bg-white/10 text-[#C7C7CC] hover:text-white cursor-pointer"
          >
            <SkipBack className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onSeek(Math.max(0, currentTime - frameStep))}
            title="Previous frame (←)"
            className="p-1.5 rounded hover:bg-white/10 text-[#C7C7CC] hover:text-white cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onTogglePlay}
            title="Play / Pause (Space)"
            className="w-8 h-8 rounded-full bg-white text-black hover:bg-[#E5E5EA] flex items-center justify-center cursor-pointer mx-1"
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
          </button>
          <button
            type="button"
            onClick={() => onSeek(Math.min(Math.max(totalDuration, 1), currentTime + frameStep))}
            title="Next frame (→)"
            className="p-1.5 rounded hover:bg-white/10 text-[#C7C7CC] hover:text-white cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onSeek(totalDuration)}
            title="Jump to end"
            className="p-1.5 rounded hover:bg-white/10 text-[#C7C7CC] hover:text-white cursor-pointer"
          >
            <SkipForward className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <select
            aria-label="Preview playback speed"
            value={previewRate}
            onChange={(e) => onChangeRate(Number(e.target.value))}
            className="px-2 py-1 rounded bg-[#16161B] border border-white/[0.1] text-[11px] font-mono text-[#E5E5EA]"
          >
            <option value={0.5}>0.5×</option>
            <option value={1}>1×</option>
            <option value={1.5}>1.5×</option>
            <option value={2}>2×</option>
          </select>
          <button
            type="button"
            onClick={onToggleMute}
            title="Mute preview audio"
            className="p-1.5 rounded hover:bg-white/10 text-[#C7C7CC] hover:text-white cursor-pointer"
          >
            {masterMuted ? <VolumeX className="w-4 h-4 text-amber-400" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </section>
  );
};
