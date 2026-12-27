import React, { useState } from 'react';
import {
  Copy,
  Merge,
  RotateCcw,
  Scissors,
  Sliders,
  Trash2,
  Type,
  Volume2,
  Wand2,
} from 'lucide-react';
import {
  DEFAULT_CLIP_TRANSFORM,
  DEFAULT_COLOR_EFFECTS,
  getClipEffectiveDuration,
  type EditorAspectRatio,
  type EditorAudioClip,
  type EditorFontKey,
  type EditorFps,
  type EditorOverlayKind,
  type EditorResolution,
  type EditorTextAnimation,
  type EditorTextOverlay,
  type EditorTextPosition,
  type EditorTransitionType,
  type EditorVideoClip,
  type PipPositionPreset,
} from '../../types/videoEditor';

export type SelectedItem =
  | { kind: 'video'; id: string }
  | { kind: 'audio'; id: string }
  | { kind: 'text'; id: string }
  | null;

interface EditorInspectorProps {
  selected: SelectedItem;
  videoClip: EditorVideoClip | null;
  audioClip: EditorAudioClip | null;
  textOverlay: EditorTextOverlay | null;
  resolution: EditorResolution;
  fps: EditorFps;
  aspectRatio: EditorAspectRatio;
  onChangeResolution: (r: EditorResolution) => void;
  onChangeFps: (f: EditorFps) => void;
  onChangeAspectRatio: (a: EditorAspectRatio) => void;
  onUpdateVideo: (id: string, patch: Partial<EditorVideoClip>) => void;
  onUpdateAudio: (id: string, patch: Partial<EditorAudioClip>) => void;
  onUpdateText: (id: string, patch: Partial<EditorTextOverlay>) => void;
  onSplitSelected: () => void;
  onMergeSelected: () => void;
  onDuplicateSelected: () => void;
  onDeleteSelected: () => void;
}

const SliderRow: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  onChange: (v: number) => void;
}> = ({ label, value, min, max, step, unit = '', onChange }) => (
  <label className="block space-y-1">
    <div className="flex items-center justify-between text-[11px]">
      <span className="text-[#A1A1AA]">{label}</span>
      <span className="font-mono text-[#E5E5EA] tabular-nums">
        {value.toFixed(step < 0.1 ? 2 : step < 1 ? 1 : 0)}
        {unit}
      </span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="w-full accent-white h-1 bg-[#282830] rounded-lg cursor-pointer"
    />
  </label>
);

export const EditorInspector: React.FC<EditorInspectorProps> = ({
  videoClip,
  audioClip,
  textOverlay,
  resolution,
  fps,
  aspectRatio,
  onChangeResolution,
  onChangeFps,
  onChangeAspectRatio,
  onUpdateVideo,
  onUpdateAudio,
  onUpdateText,
  onSplitSelected,
  onMergeSelected,
  onDuplicateSelected,
  onDeleteSelected,
}) => {
  const [videoTab, setVideoTab] = useState<'edit' | 'transform' | 'color'>('edit');

  return (
    <aside className="flex flex-col h-full bg-[#0C0C0F] border-l border-white/[0.08] min-h-0">
      <div className="px-3.5 py-2.5 border-b border-white/[0.08] flex items-center justify-between shrink-0">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#D1D1D6] flex items-center gap-1.5">
          {videoClip ? (
            <>
              <Sliders className="w-3.5 h-3.5" /> Video Clip
            </>
          ) : audioClip ? (
            <>
              <Volume2 className="w-3.5 h-3.5" /> Audio Clip
            </>
          ) : textOverlay ? (
            <>
              <Type className="w-3.5 h-3.5" /> Text & Graphics
            </>
          ) : (
            <>
              <Wand2 className="w-3.5 h-3.5" /> Sequence Settings
            </>
          )}
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-3.5 space-y-4 min-h-0">
        {!videoClip && !audioClip && !textOverlay && (
          <div className="space-y-4">
            <p className="text-xs text-[#8E8E93] leading-relaxed">
              Select a clip on the timeline to trim, color grade, animate, or mix audio.
            </p>
            <div className="space-y-3 pt-2 border-t border-white/[0.07]">
              <label className="block space-y-1">
                <span className="text-[11px] text-[#A1A1AA]">Output Resolution</span>
                <select
                  value={resolution}
                  onChange={(e) => onChangeResolution(e.target.value as EditorResolution)}
                  className="w-full px-2.5 py-1.5 rounded-md bg-[#141418] border border-white/[0.1] text-xs text-white"
                >
                  <option value="1280x720">HD 720p (1280×720)</option>
                  <option value="1920x1080">Full HD 1080p (1920×1080)</option>
                  <option value="3840x2160">4K UHD (3840×2160)</option>
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] text-[#A1A1AA]">Frame Rate</span>
                <select
                  value={fps}
                  onChange={(e) => onChangeFps(Number(e.target.value) as EditorFps)}
                  className="w-full px-2.5 py-1.5 rounded-md bg-[#141418] border border-white/[0.1] text-xs text-white"
                >
                  <option value={24}>24 FPS (Cinema)</option>
                  <option value={25}>25 FPS (PAL Broadcast)</option>
                  <option value={30}>30 FPS (Standard)</option>
                  <option value={60}>60 FPS (High Motion)</option>
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] text-[#A1A1AA]">Preview Canvas Aspect</span>
                <select
                  value={aspectRatio}
                  onChange={(e) => onChangeAspectRatio(e.target.value as EditorAspectRatio)}
                  className="w-full px-2.5 py-1.5 rounded-md bg-[#141418] border border-white/[0.1] text-xs text-white"
                >
                  <option value="16:9">16:9 Widescreen</option>
                  <option value="9:16">9:16 Vertical</option>
                  <option value="1:1">1:1 Square</option>
                </select>
              </label>
            </div>
          </div>
        )}

        {/* VIDEO CLIP INSPECTOR */}
        {videoClip && (
          <>
            <div className="space-y-2">
              <p className="text-xs font-semibold text-white truncate" title={videoClip.name}>
                {videoClip.name}
              </p>
              <div className="grid grid-cols-4 gap-1">
                <button
                  type="button"
                  onClick={onSplitSelected}
                  title="Split at playhead (S)"
                  className="flex flex-col items-center gap-1 py-1.5 rounded bg-[#16161C] hover:bg-[#23232C] border border-white/[0.08] text-[10px] text-[#E5E5EA] cursor-pointer"
                >
                  <Scissors className="w-3.5 h-3.5" />
                  Split
                </button>
                <button
                  type="button"
                  onClick={onMergeSelected}
                  title="Merge with next clip on same track"
                  className="flex flex-col items-center gap-1 py-1.5 rounded bg-[#16161C] hover:bg-[#23232C] border border-white/[0.08] text-[10px] text-[#E5E5EA] cursor-pointer"
                >
                  <Merge className="w-3.5 h-3.5" />
                  Merge
                </button>
                <button
                  type="button"
                  onClick={onDuplicateSelected}
                  title="Duplicate clip"
                  className="flex flex-col items-center gap-1 py-1.5 rounded bg-[#16161C] hover:bg-[#23232C] border border-white/[0.08] text-[10px] text-[#E5E5EA] cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Dup
                </button>
                <button
                  type="button"
                  onClick={onDeleteSelected}
                  title="Delete clip"
                  className="flex flex-col items-center gap-1 py-1.5 rounded bg-[#16161C] hover:bg-amber-500/20 border border-white/[0.08] text-[10px] text-amber-400 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Del
                </button>
              </div>
            </div>

            {/* Video Sub-tabs */}
            <div className="grid grid-cols-3 gap-1 bg-[#141418] p-1 rounded-md border border-white/[0.07]">
              {(['edit', 'transform', 'color'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setVideoTab(t)}
                  className={`py-1 rounded text-[10px] font-semibold uppercase tracking-wide cursor-pointer ${
                    videoTab === t ? 'bg-white text-black' : 'text-[#8E8E93] hover:text-white'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            {videoTab === 'edit' && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <label className="space-y-1">
                    <span className="text-[10px] text-[#A1A1AA]">Track Layer</span>
                    <select
                      value={videoClip.track}
                      onChange={(e) =>
                        onUpdateVideo(videoClip.id, { track: e.target.value as 'v1' | 'v2' })
                      }
                      className="w-full px-2 py-1.5 rounded bg-[#141418] border border-white/[0.1] text-xs text-white"
                    >
                      <option value="v1">V1 Main</option>
                      <option value="v2">V2 PiP Overlay</option>
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="text-[10px] text-[#A1A1AA]">Start (sec)</span>
                    <input
                      type="number"
                      step={0.1}
                      min={0}
                      value={Number(videoClip.startTime.toFixed(2))}
                      onChange={(e) =>
                        onUpdateVideo(videoClip.id, { startTime: Math.max(0, Number(e.target.value) || 0) })
                      }
                      className="w-full px-2 py-1.5 rounded bg-[#141418] border border-white/[0.1] text-xs text-white font-mono"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <label className="space-y-1">
                    <span className="text-[10px] text-[#A1A1AA]">Trim In (sec)</span>
                    <input
                      type="number"
                      step={0.1}
                      min={0}
                      max={Math.max(0, videoClip.trimEnd - 0.1)}
                      value={Number(videoClip.trimStart.toFixed(2))}
                      onChange={(e) =>
                        onUpdateVideo(videoClip.id, {
                          trimStart: Math.max(0, Math.min(videoClip.trimEnd - 0.1, Number(e.target.value) || 0)),
                        })
                      }
                      className="w-full px-2 py-1.5 rounded bg-[#141418] border border-white/[0.1] text-xs text-white font-mono"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[10px] text-[#A1A1AA]">Trim Out (sec)</span>
                    <input
                      type="number"
                      step={0.1}
                      min={videoClip.trimStart + 0.1}
                      max={videoClip.kind === 'image' ? 120 : videoClip.sourceDuration || 120}
                      value={Number(videoClip.trimEnd.toFixed(2))}
                      onChange={(e) =>
                        onUpdateVideo(videoClip.id, {
                          trimEnd: Math.max(videoClip.trimStart + 0.1, Number(e.target.value) || 0.2),
                        })
                      }
                      className="w-full px-2 py-1.5 rounded bg-[#141418] border border-white/[0.1] text-xs text-white font-mono"
                    />
                  </label>
                </div>

                <p className="text-[10px] text-[#8E8E93] font-mono">
                  Output Duration: {getClipEffectiveDuration(videoClip).toFixed(2)}s
                </p>

                {videoClip.kind === 'video' && (
                  <>
                    <SliderRow
                      label="Playback Speed"
                      value={videoClip.speed}
                      min={0.25}
                      max={4}
                      step={0.05}
                      unit="×"
                      onChange={(v) => onUpdateVideo(videoClip.id, { speed: v })}
                    />
                    <label className="flex items-center justify-between px-2.5 py-2 rounded bg-[#141418] border border-white/[0.08] text-xs text-[#E5E5EA] cursor-pointer">
                      <span>Reverse Playback</span>
                      <input
                        type="checkbox"
                        checked={videoClip.reversed}
                        onChange={(e) => onUpdateVideo(videoClip.id, { reversed: e.target.checked })}
                        className="accent-white"
                      />
                    </label>
                    <SliderRow
                      label="Clip Audio Volume"
                      value={videoClip.volume}
                      min={0}
                      max={2}
                      step={0.05}
                      unit="×"
                      onChange={(v) => onUpdateVideo(videoClip.id, { volume: v })}
                    />
                    <label className="flex items-center justify-between px-2.5 py-2 rounded bg-[#141418] border border-white/[0.08] text-xs text-[#E5E5EA] cursor-pointer">
                      <span>Mute Embedded Audio</span>
                      <input
                        type="checkbox"
                        checked={videoClip.muted}
                        onChange={(e) => onUpdateVideo(videoClip.id, { muted: e.target.checked })}
                        className="accent-white"
                      />
                    </label>
                  </>
                )}

                <div className="pt-2 border-t border-white/[0.07] space-y-3">
                  <SliderRow
                    label="Fade In"
                    value={videoClip.fadeIn}
                    min={0}
                    max={5}
                    step={0.1}
                    unit="s"
                    onChange={(v) => onUpdateVideo(videoClip.id, { fadeIn: v })}
                  />
                  <SliderRow
                    label="Fade Out"
                    value={videoClip.fadeOut}
                    min={0}
                    max={5}
                    step={0.1}
                    unit="s"
                    onChange={(v) => onUpdateVideo(videoClip.id, { fadeOut: v })}
                  />
                  {videoClip.track === 'v1' && (
                    <>
                      <label className="block space-y-1">
                        <span className="text-[11px] text-[#A1A1AA]">Transition Out (to next clip)</span>
                        <select
                          value={videoClip.transitionOut}
                          onChange={(e) =>
                            onUpdateVideo(videoClip.id, {
                              transitionOut: e.target.value as EditorTransitionType,
                            })
                          }
                          className="w-full px-2 py-1.5 rounded bg-[#141418] border border-white/[0.1] text-xs text-white"
                        >
                          <option value="none">None (Hard Cut)</option>
                          <option value="fade">Crossfade</option>
                          <option value="dissolve">Dissolve</option>
                          <option value="fadeblack">Dip to Black</option>
                          <option value="wipeleft">Wipe Left</option>
                          <option value="wiperight">Wipe Right</option>
                          <option value="slideleft">Slide Left</option>
                        </select>
                      </label>
                      {videoClip.transitionOut !== 'none' && (
                        <SliderRow
                          label="Transition Duration"
                          value={videoClip.transitionDuration}
                          min={0.1}
                          max={2.5}
                          step={0.1}
                          unit="s"
                          onChange={(v) => onUpdateVideo(videoClip.id, { transitionDuration: v })}
                        />
                      )}
                    </>
                  )}
                </div>
              </div>
            )}

            {videoTab === 'transform' && (
              <div className="space-y-3">
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateVideo(videoClip.id, { transform: { ...DEFAULT_CLIP_TRANSFORM } })
                    }
                    className="inline-flex items-center gap-1 text-[10px] text-[#8E8E93] hover:text-white cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" /> Reset Transform
                  </button>
                </div>
                <SliderRow
                  label="Zoom / Scale"
                  value={videoClip.transform.zoom}
                  min={1}
                  max={2.5}
                  step={0.02}
                  unit="×"
                  onChange={(v) =>
                    onUpdateVideo(videoClip.id, { transform: { ...videoClip.transform, zoom: v } })
                  }
                />
                <SliderRow
                  label="Rotation"
                  value={videoClip.transform.rotation}
                  min={-180}
                  max={180}
                  step={1}
                  unit="°"
                  onChange={(v) =>
                    onUpdateVideo(videoClip.id, { transform: { ...videoClip.transform, rotation: v } })
                  }
                />
                <SliderRow
                  label="Opacity"
                  value={videoClip.transform.opacity}
                  min={0.05}
                  max={1}
                  step={0.02}
                  onChange={(v) =>
                    onUpdateVideo(videoClip.id, { transform: { ...videoClip.transform, opacity: v } })
                  }
                />
                <div className="pt-2 border-t border-white/[0.07] space-y-2.5">
                  <p className="text-[10px] uppercase tracking-wider text-[#8E8E93] font-semibold">Crop</p>
                  <SliderRow
                    label="Top"
                    value={videoClip.transform.cropTop}
                    min={0}
                    max={35}
                    step={1}
                    unit="%"
                    onChange={(v) =>
                      onUpdateVideo(videoClip.id, { transform: { ...videoClip.transform, cropTop: v } })
                    }
                  />
                  <SliderRow
                    label="Bottom"
                    value={videoClip.transform.cropBottom}
                    min={0}
                    max={35}
                    step={1}
                    unit="%"
                    onChange={(v) =>
                      onUpdateVideo(videoClip.id, { transform: { ...videoClip.transform, cropBottom: v } })
                    }
                  />
                  <SliderRow
                    label="Left"
                    value={videoClip.transform.cropLeft}
                    min={0}
                    max={35}
                    step={1}
                    unit="%"
                    onChange={(v) =>
                      onUpdateVideo(videoClip.id, { transform: { ...videoClip.transform, cropLeft: v } })
                    }
                  />
                  <SliderRow
                    label="Right"
                    value={videoClip.transform.cropRight}
                    min={0}
                    max={35}
                    step={1}
                    unit="%"
                    onChange={(v) =>
                      onUpdateVideo(videoClip.id, { transform: { ...videoClip.transform, cropRight: v } })
                    }
                  />
                </div>

                {videoClip.track === 'v2' && (
                  <div className="pt-2 border-t border-white/[0.07] space-y-2.5">
                    <p className="text-[10px] uppercase tracking-wider text-[#8E8E93] font-semibold">
                      Picture-in-Picture (V2)
                    </p>
                    <SliderRow
                      label="PiP Size"
                      value={videoClip.transform.pipScale}
                      min={0.15}
                      max={1}
                      step={0.01}
                      unit="×"
                      onChange={(v) =>
                        onUpdateVideo(videoClip.id, { transform: { ...videoClip.transform, pipScale: v } })
                      }
                    />
                    <label className="block space-y-1">
                      <span className="text-[11px] text-[#A1A1AA]">Position</span>
                      <select
                        value={videoClip.transform.pipPosition}
                        onChange={(e) =>
                          onUpdateVideo(videoClip.id, {
                            transform: {
                              ...videoClip.transform,
                              pipPosition: e.target.value as PipPositionPreset,
                            },
                          })
                        }
                        className="w-full px-2 py-1.5 rounded bg-[#141418] border border-white/[0.1] text-xs text-white"
                      >
                        <option value="bottom_right">Bottom Right</option>
                        <option value="bottom_left">Bottom Left</option>
                        <option value="top_right">Top Right</option>
                        <option value="top_left">Top Left</option>
                        <option value="center">Center</option>
                        <option value="custom">Custom Coordinates</option>
                      </select>
                    </label>
                    {videoClip.transform.pipPosition === 'custom' && (
                      <>
                        <SliderRow
                          label="Custom X"
                          value={videoClip.transform.pipX}
                          min={0}
                          max={90}
                          step={1}
                          unit="%"
                          onChange={(v) =>
                            onUpdateVideo(videoClip.id, { transform: { ...videoClip.transform, pipX: v } })
                          }
                        />
                        <SliderRow
                          label="Custom Y"
                          value={videoClip.transform.pipY}
                          min={0}
                          max={90}
                          step={1}
                          unit="%"
                          onChange={(v) =>
                            onUpdateVideo(videoClip.id, { transform: { ...videoClip.transform, pipY: v } })
                          }
                        />
                      </>
                    )}
                  </div>
                )}
              </div>
            )}

            {videoTab === 'color' && (
              <div className="space-y-3">
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateVideo(videoClip.id, { effects: { ...DEFAULT_COLOR_EFFECTS } })
                    }
                    className="inline-flex items-center gap-1 text-[10px] text-[#8E8E93] hover:text-white cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" /> Reset Color & FX
                  </button>
                </div>
                <SliderRow
                  label="Brightness"
                  value={videoClip.effects.brightness}
                  min={-0.5}
                  max={0.5}
                  step={0.02}
                  onChange={(v) =>
                    onUpdateVideo(videoClip.id, { effects: { ...videoClip.effects, brightness: v } })
                  }
                />
                <SliderRow
                  label="Contrast"
                  value={videoClip.effects.contrast}
                  min={0.5}
                  max={2.0}
                  step={0.02}
                  onChange={(v) =>
                    onUpdateVideo(videoClip.id, { effects: { ...videoClip.effects, contrast: v } })
                  }
                />
                <SliderRow
                  label="Saturation"
                  value={videoClip.effects.saturation}
                  min={0}
                  max={3}
                  step={0.05}
                  onChange={(v) =>
                    onUpdateVideo(videoClip.id, { effects: { ...videoClip.effects, saturation: v } })
                  }
                />
                <SliderRow
                  label="Exposure"
                  value={videoClip.effects.exposure}
                  min={-1}
                  max={1}
                  step={0.05}
                  onChange={(v) =>
                    onUpdateVideo(videoClip.id, { effects: { ...videoClip.effects, exposure: v } })
                  }
                />
                <SliderRow
                  label="White Balance"
                  value={videoClip.effects.temperature}
                  min={3000}
                  max={10000}
                  step={100}
                  unit="K"
                  onChange={(v) =>
                    onUpdateVideo(videoClip.id, { effects: { ...videoClip.effects, temperature: v } })
                  }
                />
                <div className="pt-2 border-t border-white/[0.07] space-y-2.5">
                  <p className="text-[10px] uppercase tracking-wider text-[#8E8E93] font-semibold">
                    Color Grading (Midtones)
                  </p>
                  <SliderRow
                    label="Red Balance"
                    value={videoClip.effects.gradeR}
                    min={-0.4}
                    max={0.4}
                    step={0.02}
                    onChange={(v) =>
                      onUpdateVideo(videoClip.id, { effects: { ...videoClip.effects, gradeR: v } })
                    }
                  />
                  <SliderRow
                    label="Green Balance"
                    value={videoClip.effects.gradeG}
                    min={-0.4}
                    max={0.4}
                    step={0.02}
                    onChange={(v) =>
                      onUpdateVideo(videoClip.id, { effects: { ...videoClip.effects, gradeG: v } })
                    }
                  />
                  <SliderRow
                    label="Blue Balance"
                    value={videoClip.effects.gradeB}
                    min={-0.4}
                    max={0.4}
                    step={0.02}
                    onChange={(v) =>
                      onUpdateVideo(videoClip.id, { effects: { ...videoClip.effects, gradeB: v } })
                    }
                  />
                </div>
                <div className="pt-2 border-t border-white/[0.07] space-y-2.5">
                  <p className="text-[10px] uppercase tracking-wider text-[#8E8E93] font-semibold">
                    Lens & Detail
                  </p>
                  <SliderRow
                    label="Blur"
                    value={videoClip.effects.blur}
                    min={0}
                    max={10}
                    step={0.5}
                    onChange={(v) =>
                      onUpdateVideo(videoClip.id, { effects: { ...videoClip.effects, blur: v } })
                    }
                  />
                  <SliderRow
                    label="Sharpen"
                    value={videoClip.effects.sharpen}
                    min={0}
                    max={3}
                    step={0.1}
                    onChange={(v) =>
                      onUpdateVideo(videoClip.id, { effects: { ...videoClip.effects, sharpen: v } })
                    }
                  />
                </div>
              </div>
            )}
          </>
        )}

        {/* AUDIO CLIP INSPECTOR */}
        {audioClip && (
          <div className="space-y-3">
            <p className="text-xs font-semibold text-white truncate">{audioClip.name}</p>
            <div className="grid grid-cols-3 gap-1">
              <button
                type="button"
                onClick={onSplitSelected}
                className="flex flex-col items-center gap-1 py-1.5 rounded bg-[#16161C] hover:bg-[#23232C] border border-white/[0.08] text-[10px] text-[#E5E5EA] cursor-pointer"
              >
                <Scissors className="w-3.5 h-3.5" /> Split
              </button>
              <button
                type="button"
                onClick={onDuplicateSelected}
                className="flex flex-col items-center gap-1 py-1.5 rounded bg-[#16161C] hover:bg-[#23232C] border border-white/[0.08] text-[10px] text-[#E5E5EA] cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" /> Dup
              </button>
              <button
                type="button"
                onClick={onDeleteSelected}
                className="flex flex-col items-center gap-1 py-1.5 rounded bg-[#16161C] hover:bg-amber-500/20 border border-white/[0.08] text-[10px] text-amber-400 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" /> Del
              </button>
            </div>
            <label className="block space-y-1">
              <span className="text-[10px] text-[#A1A1AA]">Audio Track</span>
              <select
                value={audioClip.track}
                onChange={(e) =>
                  onUpdateAudio(audioClip.id, { track: e.target.value as 'a1' | 'a2' | 'a3' })
                }
                className="w-full px-2 py-1.5 rounded bg-[#141418] border border-white/[0.1] text-xs text-white"
              >
                <option value="a1">A1 Dialogue</option>
                <option value="a2">A2 Music</option>
                <option value="a3">A3 SFX</option>
              </select>
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="text-[10px] text-[#A1A1AA]">Start (sec)</span>
                <input
                  type="number"
                  step={0.1}
                  min={0}
                  value={Number(audioClip.startTime.toFixed(2))}
                  onChange={(e) =>
                    onUpdateAudio(audioClip.id, { startTime: Math.max(0, Number(e.target.value) || 0) })
                  }
                  className="w-full px-2 py-1.5 rounded bg-[#141418] border border-white/[0.1] text-xs text-white font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10px] text-[#A1A1AA]">Trim In</span>
                <input
                  type="number"
                  step={0.1}
                  min={0}
                  value={Number(audioClip.trimStart.toFixed(2))}
                  onChange={(e) =>
                    onUpdateAudio(audioClip.id, {
                      trimStart: Math.max(0, Math.min(audioClip.trimEnd - 0.1, Number(e.target.value) || 0)),
                    })
                  }
                  className="w-full px-2 py-1.5 rounded bg-[#141418] border border-white/[0.1] text-xs text-white font-mono"
                />
              </label>
            </div>
            <label className="block space-y-1">
              <span className="text-[10px] text-[#A1A1AA]">Trim Out (sec)</span>
              <input
                type="number"
                step={0.1}
                min={audioClip.trimStart + 0.1}
                max={audioClip.sourceDuration || 3600}
                value={Number(audioClip.trimEnd.toFixed(2))}
                onChange={(e) =>
                  onUpdateAudio(audioClip.id, {
                    trimEnd: Math.max(audioClip.trimStart + 0.1, Number(e.target.value) || 0.2),
                  })
                }
                className="w-full px-2 py-1.5 rounded bg-[#141418] border border-white/[0.1] text-xs text-white font-mono"
              />
            </label>
            <SliderRow
              label="Volume"
              value={audioClip.volume}
              min={0}
              max={2}
              step={0.05}
              unit="×"
              onChange={(v) => onUpdateAudio(audioClip.id, { volume: v })}
            />
            <SliderRow
              label="Audio Fade In"
              value={audioClip.fadeIn}
              min={0}
              max={6}
              step={0.1}
              unit="s"
              onChange={(v) => onUpdateAudio(audioClip.id, { fadeIn: v })}
            />
            <SliderRow
              label="Audio Fade Out"
              value={audioClip.fadeOut}
              min={0}
              max={6}
              step={0.1}
              unit="s"
              onChange={(v) => onUpdateAudio(audioClip.id, { fadeOut: v })}
            />
            <label className="flex items-center justify-between px-2.5 py-2 rounded bg-[#141418] border border-white/[0.08] text-xs text-[#E5E5EA] cursor-pointer">
              <span>Mute Clip</span>
              <input
                type="checkbox"
                checked={audioClip.muted}
                onChange={(e) => onUpdateAudio(audioClip.id, { muted: e.target.checked })}
                className="accent-white"
              />
            </label>
          </div>
        )}

        {/* TEXT OVERLAY INSPECTOR */}
        {textOverlay && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={onDuplicateSelected}
                className="flex items-center justify-center gap-1 py-1.5 rounded bg-[#16161C] hover:bg-[#23232C] border border-white/[0.08] text-[10px] text-[#E5E5EA] cursor-pointer"
              >
                <Copy className="w-3 h-3" /> Duplicate
              </button>
              <button
                type="button"
                onClick={onDeleteSelected}
                className="flex items-center justify-center gap-1 py-1.5 rounded bg-[#16161C] hover:bg-amber-500/20 border border-white/[0.08] text-[10px] text-amber-400 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" /> Delete
              </button>
            </div>

            <label className="block space-y-1">
              <span className="text-[10px] text-[#A1A1AA]">Graphic Type</span>
              <select
                value={textOverlay.kind}
                onChange={(e) =>
                  onUpdateText(textOverlay.id, { kind: e.target.value as EditorOverlayKind })
                }
                className="w-full px-2 py-1.5 rounded bg-[#141418] border border-white/[0.1] text-xs text-white"
              >
                <option value="title">Title</option>
                <option value="lower_third">Lower Third</option>
                <option value="subtitle">Subtitle</option>
                <option value="opening_credits">Opening Credits</option>
                <option value="end_credits">End Credits</option>
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-[10px] text-[#A1A1AA]">Primary Text</span>
              <textarea
                rows={2}
                value={textOverlay.text}
                onChange={(e) => onUpdateText(textOverlay.id, { text: e.target.value })}
                className="w-full px-2 py-1.5 rounded bg-[#141418] border border-white/[0.1] text-xs text-white"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-[10px] text-[#A1A1AA]">Subtext (optional)</span>
              <input
                type="text"
                value={textOverlay.subtext || ''}
                onChange={(e) => onUpdateText(textOverlay.id, { subtext: e.target.value })}
                className="w-full px-2 py-1.5 rounded bg-[#141418] border border-white/[0.1] text-xs text-white"
              />
            </label>

            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="text-[10px] text-[#A1A1AA]">Start (sec)</span>
                <input
                  type="number"
                  step={0.1}
                  min={0}
                  value={Number(textOverlay.startTime.toFixed(2))}
                  onChange={(e) =>
                    onUpdateText(textOverlay.id, { startTime: Math.max(0, Number(e.target.value) || 0) })
                  }
                  className="w-full px-2 py-1.5 rounded bg-[#141418] border border-white/[0.1] text-xs text-white font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10px] text-[#A1A1AA]">Duration (sec)</span>
                <input
                  type="number"
                  step={0.5}
                  min={0.5}
                  max={120}
                  value={Number(textOverlay.duration.toFixed(2))}
                  onChange={(e) =>
                    onUpdateText(textOverlay.id, { duration: Math.max(0.5, Number(e.target.value) || 2) })
                  }
                  className="w-full px-2 py-1.5 rounded bg-[#141418] border border-white/[0.1] text-xs text-white font-mono"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="text-[10px] text-[#A1A1AA]">Font</span>
                <select
                  value={textOverlay.font}
                  onChange={(e) => onUpdateText(textOverlay.id, { font: e.target.value as EditorFontKey })}
                  className="w-full px-2 py-1.5 rounded bg-[#141418] border border-white/[0.1] text-xs text-white"
                >
                  <option value="sans">Sans Bold</option>
                  <option value="serif">Serif Bold</option>
                  <option value="mono">Mono Bold</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-[10px] text-[#A1A1AA]">Text Color</span>
                <input
                  type="color"
                  value={textOverlay.color}
                  onChange={(e) => onUpdateText(textOverlay.id, { color: e.target.value })}
                  className="w-full h-8 rounded bg-[#141418] border border-white/[0.1] cursor-pointer"
                />
              </label>
            </div>

            <SliderRow
              label="Font Size (720p base)"
              value={textOverlay.fontSize}
              min={16}
              max={110}
              step={2}
              unit="px"
              onChange={(v) => onUpdateText(textOverlay.id, { fontSize: v })}
            />

            <label className="block space-y-1">
              <span className="text-[10px] text-[#A1A1AA]">Position</span>
              <select
                value={textOverlay.position}
                onChange={(e) =>
                  onUpdateText(textOverlay.id, { position: e.target.value as EditorTextPosition })
                }
                className="w-full px-2 py-1.5 rounded bg-[#141418] border border-white/[0.1] text-xs text-white"
              >
                <option value="center">Center</option>
                <option value="top">Top</option>
                <option value="bottom">Bottom</option>
                <option value="lower_third">Lower Third (Left)</option>
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-[10px] text-[#A1A1AA]">Animation</span>
              <select
                value={textOverlay.animation}
                onChange={(e) =>
                  onUpdateText(textOverlay.id, { animation: e.target.value as EditorTextAnimation })
                }
                className="w-full px-2 py-1.5 rounded bg-[#141418] border border-white/[0.1] text-xs text-white"
              >
                <option value="none">Static</option>
                <option value="fade">Fade In & Out</option>
                <option value="slide_up">Slide Up</option>
                <option value="credits_scroll">Credits Roll Scroll</option>
              </select>
            </label>

            <label className="flex items-center justify-between px-2.5 py-2 rounded bg-[#141418] border border-white/[0.08] text-xs text-[#E5E5EA] cursor-pointer">
              <span>Background Box</span>
              <input
                type="checkbox"
                checked={textOverlay.bgBox}
                onChange={(e) => onUpdateText(textOverlay.id, { bgBox: e.target.checked })}
                className="accent-white"
              />
            </label>
            {textOverlay.bgBox && (
              <SliderRow
                label="Box Opacity"
                value={textOverlay.bgOpacity}
                min={0.1}
                max={1}
                step={0.05}
                onChange={(v) => onUpdateText(textOverlay.id, { bgOpacity: v })}
              />
            )}
          </div>
        )}
      </div>
    </aside>
  );
};
