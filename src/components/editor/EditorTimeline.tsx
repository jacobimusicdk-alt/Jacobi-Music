import React, { useMemo, useRef, useState } from 'react';
import {
  Lock,
  Redo2,
  Scissors,
  Trash2,
  Undo2,
  Unlock,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  getClipEffectiveDuration,
  type EditorAssetDoc,
  type EditorAudioClip,
  type EditorTextOverlay,
  type EditorTimelineState,
  type EditorVideoClip,
} from '../../types/videoEditor';
import type { SelectedItem } from './EditorInspector';

type TrackKey = keyof EditorTimelineState['tracks'];

interface EditorTimelineProps {
  timeline: EditorTimelineState;
  currentTime: number;
  totalDuration: number;
  selected: SelectedItem;
  canUndo: boolean;
  canRedo: boolean;
  onSelect: (item: SelectedItem) => void;
  onSeek: (t: number) => void;
  onUndo: () => void;
  onRedo: () => void;
  onSplit: () => void;
  onDelete: () => void;
  onToggleTrackMute: (track: TrackKey) => void;
  onToggleTrackLock: (track: TrackKey) => void;
  onMoveVideoClip: (id: string, newStart: number, commit: boolean) => void;
  onTrimVideoClip: (id: string, edge: 'left' | 'right', deltaSec: number, commit: boolean) => void;
  onMoveAudioClip: (id: string, newStart: number, commit: boolean) => void;
  onTrimAudioClip: (id: string, edge: 'left' | 'right', deltaSec: number, commit: boolean) => void;
  onMoveTextOverlay: (id: string, newStart: number, commit: boolean) => void;
  onTrimTextOverlay: (id: string, edge: 'left' | 'right', deltaSec: number, commit: boolean) => void;
  onDropAssetOnTrack: (asset: EditorAssetDoc, track: TrackKey, startTime: number) => void;
}

const TRACK_DEFS: Array<{ key: TrackKey; label: string; sub: string; height: number; accent: string }> = [
  { key: 'v2', label: 'V2', sub: 'PiP / Layer', height: 42, accent: 'bg-[#2C3A4E] border-[#5B7AA6]/60' },
  { key: 'v1', label: 'V1', sub: 'Main Video', height: 54, accent: 'bg-[#262936] border-[#7F8CA8]/65' },
  { key: 'tx', label: 'TX', sub: 'Titles & FX', height: 36, accent: 'bg-[#3A3022] border-[#B69356]/60' },
  { key: 'a1', label: 'A1', sub: 'Dialogue', height: 38, accent: 'bg-[#1D352E] border-[#4A9E84]/60' },
  { key: 'a2', label: 'A2', sub: 'Music', height: 38, accent: 'bg-[#232F3B] border-[#5E8BB5]/60' },
  { key: 'a3', label: 'A3', sub: 'SFX', height: 36, accent: 'bg-[#33273B] border-[#9673B3]/60' },
];

type DragMode =
  | {
      kind: 'video' | 'audio' | 'text';
      id: string;
      mode: 'move' | 'left' | 'right';
      startX: number;
      origStart: number;
      lastDelta: number;
    }
  | null;

export const EditorTimeline: React.FC<EditorTimelineProps> = ({
  timeline,
  currentTime,
  totalDuration,
  selected,
  canUndo,
  canRedo,
  onSelect,
  onSeek,
  onUndo,
  onRedo,
  onSplit,
  onDelete,
  onToggleTrackMute,
  onToggleTrackLock,
  onMoveVideoClip,
  onTrimVideoClip,
  onMoveAudioClip,
  onTrimAudioClip,
  onMoveTextOverlay,
  onTrimTextOverlay,
  onDropAssetOnTrack,
}) => {
  const [pxPerSec, setPxPerSec] = useState(64);
  const [dragState, setDragState] = useState<DragMode>(null);
  const [dragOverTrack, setDragOverTrack] = useState<TrackKey | null>(null);
  const lanesScrollRef = useRef<HTMLDivElement | null>(null);

  const canvasDuration = Math.max(20, totalDuration + 10);
  const laneWidth = Math.ceil(canvasDuration * pxPerSec);

  const ticks = useMemo(() => {
    const step = pxPerSec >= 110 ? 1 : pxPerSec >= 55 ? 2 : pxPerSec >= 28 ? 5 : 10;
    const arr: number[] = [];
    for (let s = 0; s <= canvasDuration; s += step) {
      arr.push(s);
    }
    return arr;
  }, [canvasDuration, pxPerSec]);

  const timeFromClientX = (clientX: number): number => {
    const el = lanesScrollRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    const x = clientX - rect.left + el.scrollLeft;
    return Math.max(0, Number((x / pxPerSec).toFixed(2)));
  };

  const beginDrag = (
    e: React.PointerEvent,
    kind: 'video' | 'audio' | 'text',
    id: string,
    mode: 'move' | 'left' | 'right',
    origStart: number,
    locked: boolean
  ) => {
    if (locked) return;
    e.stopPropagation();
    onSelect({ kind, id });
    const startX = e.clientX;
    setDragState({ kind, id, mode, startX, origStart, lastDelta: 0 });
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragState) return;
    const deltaSec = (e.clientX - dragState.startX) / pxPerSec;
    const incDelta = deltaSec - dragState.lastDelta;
    if (Math.abs(incDelta) < 0.01) return;

    if (dragState.mode === 'move') {
      const nextStart = Math.max(0, Number((dragState.origStart + deltaSec).toFixed(2)));
      if (dragState.kind === 'video') onMoveVideoClip(dragState.id, nextStart, false);
      else if (dragState.kind === 'audio') onMoveAudioClip(dragState.id, nextStart, false);
      else onMoveTextOverlay(dragState.id, nextStart, false);
    } else if (dragState.kind === 'video') {
      onTrimVideoClip(dragState.id, dragState.mode, incDelta, false);
    } else if (dragState.kind === 'audio') {
      onTrimAudioClip(dragState.id, dragState.mode, incDelta, false);
    } else {
      onTrimTextOverlay(dragState.id, dragState.mode, incDelta, false);
    }
    setDragState({ ...dragState, lastDelta: deltaSec });
  };

  const handlePointerUp = () => {
    if (!dragState) return;
    if (dragState.mode === 'move') {
      const finalStart = Math.max(0, Number((dragState.origStart + dragState.lastDelta).toFixed(2)));
      if (dragState.kind === 'video') onMoveVideoClip(dragState.id, finalStart, true);
      else if (dragState.kind === 'audio') onMoveAudioClip(dragState.id, finalStart, true);
      else onMoveTextOverlay(dragState.id, finalStart, true);
    } else if (dragState.kind === 'video') {
      onTrimVideoClip(dragState.id, dragState.mode, 0, true);
    } else if (dragState.kind === 'audio') {
      onTrimAudioClip(dragState.id, dragState.mode, 0, true);
    } else {
      onTrimTextOverlay(dragState.id, dragState.mode, 0, true);
    }
    setDragState(null);
  };

  const handleDropOnTrack = (e: React.DragEvent, track: TrackKey) => {
    e.preventDefault();
    setDragOverTrack(null);
    if (timeline.tracks[track].locked) return;
    const raw = e.dataTransfer.getData('application/x-jacobi-editor-asset');
    if (!raw) return;
    try {
      const asset = JSON.parse(raw) as EditorAssetDoc;
      const dropTime = timeFromClientX(e.clientX);
      onDropAssetOnTrack(asset, track, dropTime);
    } catch {
      // ignore invalid drag payload
    }
  };

  const renderVideoBlock = (clip: EditorVideoClip, accent: string, locked: boolean) => {
    const effDur = getClipEffectiveDuration(clip);
    const left = clip.startTime * pxPerSec;
    const width = Math.max(18, effDur * pxPerSec);
    const isSel = selected?.kind === 'video' && selected.id === clip.id;
    return (
      <div
        key={clip.id}
        style={{ left: `${left}px`, width: `${width}px` }}
        onPointerDown={(e) => beginDrag(e, 'video', clip.id, 'move', clip.startTime, locked)}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        className={`absolute top-1 bottom-1 rounded border select-none flex items-center px-2 overflow-hidden transition-shadow ${accent} ${
          isSel ? 'ring-2 ring-white shadow-lg z-10' : 'hover:border-white/60'
        } ${locked ? 'opacity-55 cursor-not-allowed' : 'cursor-grab active:cursor-grabbing'}`}
      >
        <div
          onPointerDown={(e) => beginDrag(e, 'video', clip.id, 'left', clip.startTime, locked)}
          className="absolute left-0 top-0 bottom-0 w-2 cursor-ew-resize hover:bg-white/40"
        />
        <div className="min-w-0 flex-1 pointer-events-none">
          <p className="text-[10px] font-semibold text-white truncate">{clip.name}</p>
          <p className="text-[9px] text-white/65 font-mono truncate">
            {effDur.toFixed(1)}s{clip.speed !== 1 ? ` · ${clip.speed}×` : ''}
            {clip.reversed ? ' · REV' : ''}
            {clip.transitionOut !== 'none' ? ` · ${clip.transitionOut}` : ''}
          </p>
        </div>
        <div
          onPointerDown={(e) => beginDrag(e, 'video', clip.id, 'right', clip.startTime, locked)}
          className="absolute right-0 top-0 bottom-0 w-2 cursor-ew-resize hover:bg-white/40"
        />
      </div>
    );
  };

  const renderAudioBlock = (clip: EditorAudioClip, accent: string, locked: boolean) => {
    const dur = Math.max(0.1, clip.trimEnd - clip.trimStart);
    const left = clip.startTime * pxPerSec;
    const width = Math.max(18, dur * pxPerSec);
    const isSel = selected?.kind === 'audio' && selected.id === clip.id;
    return (
      <div
        key={clip.id}
        style={{ left: `${left}px`, width: `${width}px` }}
        onPointerDown={(e) => beginDrag(e, 'audio', clip.id, 'move', clip.startTime, locked)}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        className={`absolute top-1 bottom-1 rounded border select-none flex items-center px-2 overflow-hidden ${accent} ${
          isSel ? 'ring-2 ring-white z-10' : 'hover:border-white/60'
        } ${clip.muted ? 'opacity-45' : ''} ${locked ? 'cursor-not-allowed' : 'cursor-grab active:cursor-grabbing'}`}
      >
        <div
          onPointerDown={(e) => beginDrag(e, 'audio', clip.id, 'left', clip.startTime, locked)}
          className="absolute left-0 top-0 bottom-0 w-2 cursor-ew-resize hover:bg-white/40"
        />
        <span className="text-[10px] font-medium text-white truncate pointer-events-none">
          {clip.name} · {Math.round(clip.volume * 100)}%
        </span>
        <div
          onPointerDown={(e) => beginDrag(e, 'audio', clip.id, 'right', clip.startTime, locked)}
          className="absolute right-0 top-0 bottom-0 w-2 cursor-ew-resize hover:bg-white/40"
        />
      </div>
    );
  };

  const renderTextBlock = (ov: EditorTextOverlay, accent: string, locked: boolean) => {
    const left = ov.startTime * pxPerSec;
    const width = Math.max(20, Math.max(0.5, ov.duration) * pxPerSec);
    const isSel = selected?.kind === 'text' && selected.id === ov.id;
    return (
      <div
        key={ov.id}
        style={{ left: `${left}px`, width: `${width}px` }}
        onPointerDown={(e) => beginDrag(e, 'text', ov.id, 'move', ov.startTime, locked)}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        className={`absolute top-1 bottom-1 rounded border select-none flex items-center px-2 overflow-hidden ${accent} ${
          isSel ? 'ring-2 ring-white z-10' : 'hover:border-white/60'
        } ${locked ? 'cursor-not-allowed' : 'cursor-grab active:cursor-grabbing'}`}
      >
        <div
          onPointerDown={(e) => beginDrag(e, 'text', ov.id, 'left', ov.startTime, locked)}
          className="absolute left-0 top-0 bottom-0 w-2 cursor-ew-resize hover:bg-white/40"
        />
        <span className="text-[10px] font-semibold text-amber-100 truncate pointer-events-none">
          T · {ov.text}
        </span>
        <div
          onPointerDown={(e) => beginDrag(e, 'text', ov.id, 'right', ov.startTime, locked)}
          className="absolute right-0 top-0 bottom-0 w-2 cursor-ew-resize hover:bg-white/40"
        />
      </div>
    );
  };

  return (
    <section className="flex flex-col h-[288px] bg-[#0A0A0D] border-t border-white/[0.1] shrink-0 select-none">
      {/* Timeline Toolbar */}
      <div className="h-9 px-3 bg-[#101014] border-b border-white/[0.08] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={!canUndo}
            onClick={onUndo}
            title="Undo (Ctrl+Z)"
            className="inline-flex items-center gap-1 px-2 py-1 rounded hover:bg-white/10 text-[11px] text-[#D1D1D6] disabled:opacity-35 cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={!canRedo}
            onClick={onRedo}
            title="Redo (Ctrl+Shift+Z)"
            className="inline-flex items-center gap-1 px-2 py-1 rounded hover:bg-white/10 text-[11px] text-[#D1D1D6] disabled:opacity-35 cursor-pointer"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
          <div className="w-px h-4 bg-white/10 mx-1" />
          <button
            type="button"
            disabled={!selected}
            onClick={onSplit}
            title="Split clip at playhead (S)"
            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#1B1B22] hover:bg-[#272731] text-[11px] font-medium text-white disabled:opacity-35 cursor-pointer"
          >
            <Scissors className="w-3 h-3" />
            <span>Split</span>
          </button>
          <button
            type="button"
            disabled={!selected}
            onClick={onDelete}
            title="Delete selected clip (Del)"
            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#1B1B22] hover:bg-amber-500/20 text-[11px] font-medium text-amber-300 disabled:opacity-35 cursor-pointer"
          >
            <Trash2 className="w-3 h-3" />
            <span>Delete</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPxPerSec((z) => Math.max(20, Math.round(z * 0.75)))}
            title="Zoom out timeline"
            className="p-1 rounded hover:bg-white/10 text-[#A1A1AA] hover:text-white cursor-pointer"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <input
            type="range"
            aria-label="Timeline zoom"
            min={20}
            max={180}
            value={pxPerSec}
            onChange={(e) => setPxPerSec(Number(e.target.value))}
            className="w-24 accent-white h-1 bg-[#282830] rounded-lg cursor-pointer"
          />
          <button
            type="button"
            onClick={() => setPxPerSec((z) => Math.min(180, Math.round(z * 1.3)))}
            title="Zoom in timeline"
            className="p-1 rounded hover:bg-white/10 text-[#A1A1AA] hover:text-white cursor-pointer"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <span className="font-mono text-[10px] text-[#7C7C85] w-10 text-right tabular-nums">
            {pxPerSec}px/s
          </span>
        </div>
      </div>

      {/* Track Headers + Scrollable Lanes */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Track Header Column */}
        <div className="w-32 shrink-0 bg-[#0D0D11] border-r border-white/[0.08] flex flex-col">
          <div className="h-6 border-b border-white/[0.08] px-2.5 flex items-center text-[9px] uppercase tracking-wider text-[#63636B] font-semibold">
            Tracks
          </div>
          {TRACK_DEFS.map((t) => {
            const st = timeline.tracks[t.key];
            return (
              <div
                key={t.key}
                style={{ height: `${t.height}px` }}
                className="px-2.5 border-b border-white/[0.05] flex items-center justify-between gap-1 shrink-0"
              >
                <div className="min-w-0">
                  <p className="text-[11px] font-bold text-[#E5E5EA] leading-tight">{t.label}</p>
                  <p className="text-[9px] text-[#6E6E77] truncate">{t.sub}</p>
                </div>
                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onToggleTrackMute(t.key)}
                    title={st.muted ? 'Unmute track' : 'Mute track'}
                    className={`p-1 rounded hover:bg-white/10 cursor-pointer ${
                      st.muted ? 'text-amber-400' : 'text-[#6E6E77] hover:text-white'
                    }`}
                  >
                    {st.muted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleTrackLock(t.key)}
                    title={st.locked ? 'Unlock track' : 'Lock track'}
                    className={`p-1 rounded hover:bg-white/10 cursor-pointer ${
                      st.locked ? 'text-amber-400' : 'text-[#6E6E77] hover:text-white'
                    }`}
                  >
                    {st.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Scrollable Ruler + Track Lanes */}
        <div
          ref={lanesScrollRef}
          className="flex-1 overflow-x-auto overflow-y-hidden relative bg-[#08080A]"
          onClick={(e) => {
            if (e.target === e.currentTarget) onSelect(null);
          }}
        >
          <div style={{ width: `${laneWidth}px` }} className="relative min-w-full">
            {/* Time Ruler */}
            <div
              className="h-6 border-b border-white/[0.1] bg-[#0F0F13] relative cursor-pointer"
              onClick={(e) => onSeek(timeFromClientX(e.clientX))}
            >
              {ticks.map((sec) => (
                <div
                  key={sec}
                  style={{ left: `${sec * pxPerSec}px` }}
                  className="absolute top-0 bottom-0 border-l border-white/15 pl-1 flex items-center"
                >
                  <span className="font-mono text-[9px] text-[#8E8E93] tabular-nums">
                    {sec >= 60 ? `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}` : `${sec}s`}
                  </span>
                </div>
              ))}
            </div>

            {/* Lanes */}
            {TRACK_DEFS.map((t) => {
              const st = timeline.tracks[t.key];
              const isOver = dragOverTrack === t.key;
              return (
                <div
                  key={t.key}
                  style={{ height: `${t.height}px` }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (dragOverTrack !== t.key) setDragOverTrack(t.key);
                  }}
                  onDragLeave={() => {
                    if (dragOverTrack === t.key) setDragOverTrack(null);
                  }}
                  onDrop={(e) => handleDropOnTrack(e, t.key)}
                  onClick={(e) => {
                    if (e.target === e.currentTarget) {
                      onSelect(null);
                      onSeek(timeFromClientX(e.clientX));
                    }
                  }}
                  className={`relative border-b border-white/[0.05] transition-colors ${
                    isOver ? 'bg-white/[0.07]' : st.muted ? 'bg-black/45' : 'bg-[#09090C]'
                  }`}
                >
                  {(t.key === 'v1' || t.key === 'v2') &&
                    timeline.videoClips
                      .filter((c) => c.track === t.key)
                      .map((c) => renderVideoBlock(c, t.accent, st.locked))}

                  {t.key === 'tx' &&
                    timeline.textOverlays.map((ov) => renderTextBlock(ov, t.accent, st.locked))}

                  {(t.key === 'a1' || t.key === 'a2' || t.key === 'a3') &&
                    timeline.audioClips
                      .filter((a) => a.track === t.key)
                      .map((a) => renderAudioBlock(a, t.accent, st.locked))}
                </div>
              );
            })}

            {/* Playhead Indicator */}
            <div
              style={{ left: `${currentTime * pxPerSec}px` }}
              className="absolute top-0 bottom-0 w-px bg-[#0EA5E9] pointer-events-none z-20"
            >
              <div className="w-2.5 h-2.5 -ml-[4.5px] bg-[#0EA5E9] rotate-45 -mt-1 rounded-[1px]" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
