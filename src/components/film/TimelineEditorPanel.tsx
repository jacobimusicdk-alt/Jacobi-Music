import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Download,
  Film,
  Plus,
  Save,
  Scissors,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  FilmAudioAsset,
  FilmProject,
  FilmStudioCapabilities,
  FilmTimeline,
  FilmVideoJob,
  TimelineAudioItem,
  TimelineClipItem,
  TimelineSubtitleItem,
  TimelineTitleItem,
  TransitionType,
} from '../../types/filmStudio';
import { filmDb } from '../../lib/filmStudioDb';
import { filmStudioApi } from '../../lib/filmStudioApi';

interface TimelineEditorPanelProps {
  project: FilmProject;
  timelines: FilmTimeline[];
  jobs: FilmVideoJob[];
  audioAssets: FilmAudioAsset[];
  capabilities: FilmStudioCapabilities | null;
  token: string;
  onRefresh: () => Promise<void>;
}

function parseArray<T>(raw: string | undefined): T[] {
  if (!raw) return [];
  try {
    const val = JSON.parse(raw);
    return Array.isArray(val) ? (val as T[]) : [];
  } catch {
    return [];
  }
}

export function TimelineEditorPanel({
  project,
  timelines,
  jobs,
  audioAssets,
  capabilities,
  token,
  onRefresh,
}: TimelineEditorPanelProps) {
  const existing = timelines[0] ?? null;
  const [name, setName] = useState(existing?.name || `${project.title} — Master Cut`);
  const [resolution, setResolution] = useState<'1280x720' | '1920x1080'>(
    existing?.resolution || '1280x720'
  );
  const [fps, setFps] = useState(existing?.fps || 24);
  const [clips, setClips] = useState<TimelineClipItem[]>(() => parseArray(existing?.clipsJson));
  const [audioTracks, setAudioTracks] = useState<TimelineAudioItem[]>(() =>
    parseArray(existing?.audioTracksJson)
  );
  const [titles, setTitles] = useState<TimelineTitleItem[]>(() => parseArray(existing?.titlesJson));
  const [subtitles, setSubtitles] = useState<TimelineSubtitleItem[]>(() =>
    parseArray(existing?.subtitlesJson)
  );
  const [previewIdx, setPreviewIdx] = useState(0);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportUrl, setExportUrl] = useState(existing?.exportUrl || '');
  const [error, setError] = useState<string | null>(existing?.exportError || null);
  const [notice, setNotice] = useState<string | null>(null);

  const [newTitleText, setNewTitleText] = useState('');
  const [newSubText, setNewSubText] = useState('');
  const [newSubStart, setNewSubStart] = useState(0);
  const [newSubEnd, setNewSubEnd] = useState(4);

  const availableVideoJobs = useMemo(
    () => jobs.filter((j) => Boolean(j.outputUrl)),
    [jobs]
  );

  const totalDurationSec = useMemo(
    () =>
      clips.reduce((acc, c) => {
        const eff = Math.max(0.5, (c.trimEndSec || c.sourceDurationSec) - (c.trimStartSec || 0));
        return acc + eff;
      }, 0),
    [clips]
  );

  const addVideoClip = (job: FilmVideoJob) => {
    setClips((prev) => [
      ...prev,
      {
        id: `clip_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        jobId: job.id,
        sceneNumber: job.sceneNumber || 0,
        title: `Scene ${job.sceneNumber || '?'} (${job.durationSec}s)`,
        url: job.outputUrl,
        sourceDurationSec: job.durationSec || 5,
        trimStartSec: 0,
        trimEndSec: job.durationSec || 5,
        transition: 'cut',
        volume: 1,
      },
    ]);
  };

  const handleUploadLocalVideo = async (file: File) => {
    setError(null);
    try {
      const res = await filmStudioApi.uploadMedia(file, token);
      if (res.kind !== 'videos') {
        setError('Please upload an MP4, WEBM, or MOV video file.');
        return;
      }
      setClips((prev) => [
        ...prev,
        {
          id: `clip_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          sceneNumber: 0,
          title: file.name.slice(0, 60),
          url: res.url,
          sourceDurationSec: 8,
          trimStartSec: 0,
          trimEndSec: 8,
          transition: 'cut',
          volume: 1,
        },
      ]);
      setNotice(`Uploaded ${file.name} and added to video track.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Video upload failed.');
    }
  };

  const moveClip = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= clips.length) return;
    setClips((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  };

  const addAudioAssetToTimeline = (asset: FilmAudioAsset) => {
    setAudioTracks((prev) => [
      ...prev,
      {
        id: `at_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        assetId: asset.id,
        name: asset.name,
        trackType: asset.category,
        url: asset.url,
        startTimeSec: asset.startTimeSec || 0,
        durationSec: asset.durationSec || 5,
        volume: asset.volume ?? 0.85,
      },
    ]);
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const payload = {
        name: name.trim() || `${project.title} — Master Cut`,
        fps,
        resolution,
        clipsJson: JSON.stringify(clips).slice(0, 60000),
        audioTracksJson: JSON.stringify(audioTracks).slice(0, 40000),
        titlesJson: JSON.stringify(titles).slice(0, 20000),
        subtitlesJson: JSON.stringify(subtitles).slice(0, 20000),
        totalDurationSec: Number(totalDurationSec.toFixed(2)),
        exportStatus: exportUrl ? ('completed' as const) : ('idle' as const),
        exportUrl,
        exportError: '',
      };
      if (existing) {
        await filmDb.updateTimeline(project.id, existing.id, payload);
      } else {
        await filmDb.createTimeline(project.id, payload);
      }
      setNotice('Timeline EDL saved to Firestore and can be resumed anytime.');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save timeline.');
    } finally {
      setSaving(false);
    }
  };

  const handleExport = async () => {
    if (clips.length === 0) {
      setError('Add at least one video clip to the timeline before exporting.');
      return;
    }
    setExporting(true);
    setError(null);
    setNotice(null);
    try {
      const res = await filmStudioApi.exportTimeline(
        {
          name,
          resolution,
          fps,
          clips: clips.map((c) => ({
            url: c.url,
            trimStartSec: c.trimStartSec,
            trimEndSec: c.trimEndSec,
            volume: c.volume,
          })),
          audioTracks: audioTracks
            .filter((a) => a.url.startsWith('/uploads/audio/'))
            .map((a) => ({
              url: a.url,
              startTimeSec: a.startTimeSec,
              volume: a.volume,
            })),
        },
        token
      );
      setExportUrl(res.url);
      setNotice(`FFmpeg rendered MP4 successfully (${(res.bytes / (1024 * 1024)).toFixed(2)} MB).`);
      if (existing) {
        await filmDb.updateTimeline(project.id, existing.id, {
          exportStatus: 'completed',
          exportUrl: res.url,
          exportError: '',
        });
      }
      await onRefresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'FFmpeg export failed.';
      setError(msg);
      if (existing) {
        await filmDb.updateTimeline(project.id, existing.id, {
          exportStatus: 'failed',
          exportError: msg.slice(0, 900),
        });
      }
    } finally {
      setExporting(false);
    }
  };

  const activePreviewClip = clips[previewIdx] ?? clips[0] ?? null;

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-[#111114] border border-white/10 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
              <Scissors className="w-4 h-4 text-[#0EA5E9]" />
              Multi-Track Video Editing Engine
            </h2>
            <p className="text-xs text-[#8E8E93]">
              FFmpeg status:{' '}
              <span className={capabilities?.ffmpegAvailable ? 'text-emerald-300' : 'text-amber-300'}>
                {capabilities?.ffmpegAvailable ? 'Server-side FFmpeg ready' : 'FFmpeg unavailable'}
              </span>{' '}
              · Total runtime: {totalDurationSec.toFixed(1)}s
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#1A1A20] border border-white/10 text-white cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>Upload Clip</span>
              <input
                type="file"
                accept="video/mp4,video/webm,video/quicktime"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleUploadLocalVideo(f);
                }}
              />
            </label>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[#1E1E24] hover:bg-[#2A2A32] border border-white/10 text-white cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              Save EDL
            </button>
            <button
              type="button"
              disabled={exporting || clips.length === 0}
              onClick={() => void handleExport()}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold bg-[#0EA5E9] hover:bg-[#38BDF8] text-[#03131F] disabled:opacity-50 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              {exporting ? 'Rendering MP4...' : 'Export via FFmpeg'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
          />
          <select
            value={resolution}
            onChange={(e) => setResolution(e.target.value as '1280x720' | '1920x1080')}
            className="px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
          >
            <option value="1280x720">720p HD (1280×720)</option>
            <option value="1920x1080">1080p Full HD (1920×1080)</option>
          </select>
          <select
            value={fps}
            onChange={(e) => setFps(Number(e.target.value))}
            className="px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
          >
            <option value={24}>24 fps (Cinema)</option>
            <option value={25}>25 fps (Broadcast PAL)</option>
            <option value={30}>30 fps</option>
          </select>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-500/35 text-xs text-amber-200">{error}</div>
        )}
        {notice && (
          <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-xs text-emerald-200">
            {notice}
          </div>
        )}

        {/* Preview & Final Render */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 bg-black rounded-xl border border-white/10 overflow-hidden aspect-video flex items-center justify-center">
            {activePreviewClip ? (
              <video
                key={activePreviewClip.url}
                src={activePreviewClip.url}
                controls
                onEnded={() => {
                  if (previewIdx < clips.length - 1) setPreviewIdx(previewIdx + 1);
                }}
                className="w-full h-full object-contain"
              />
            ) : (
              <div className="text-center text-xs text-[#6E6E73] flex flex-col items-center gap-2">
                <Film className="w-6 h-6" />
                <span>Add video clips below to preview sequence</span>
              </div>
            )}
          </div>
          <div className="lg:col-span-5 rounded-xl bg-[#09090B] border border-white/8 p-4 space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#C7C7CC]">
              Media Bin ({availableVideoJobs.length} rendered · {audioAssets.length} audio)
            </p>
            <div className="space-y-1.5 max-h-40 overflow-y-auto">
              {availableVideoJobs.map((j) => (
                <button
                  key={j.id}
                  type="button"
                  onClick={() => addVideoClip(j)}
                  className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[#141418] hover:bg-[#1E1E24] text-left text-[11px] text-white cursor-pointer"
                >
                  <span className="truncate">SC {j.sceneNumber} · {j.durationSec}s ({j.resolution})</span>
                  <Plus className="w-3 h-3 text-[#0EA5E9] shrink-0" />
                </button>
              ))}
              {audioAssets.filter((a) => Boolean(a.url)).map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => addAudioAssetToTimeline(a)}
                  className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[#141418] hover:bg-[#1E1E24] text-left text-[11px] text-[#C7C7CC] cursor-pointer"
                >
                  <span className="truncate">[{a.category}] {a.name}</span>
                  <Plus className="w-3 h-3 text-emerald-400 shrink-0" />
                </button>
              ))}
              {availableVideoJobs.length === 0 && audioAssets.filter((a) => a.url).length === 0 && (
                <p className="text-[11px] text-[#6E6E73]">
                  Render clips in Video Queue, upload an MP4 above, or create audio in Sound Studio.
                </p>
              )}
            </div>
            {exportUrl && (
              <div className="pt-2 border-t border-white/8 space-y-1.5">
                <p className="text-[11px] font-semibold text-emerald-300">Latest Export Ready</p>
                <a
                  href={exportUrl}
                  download
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-white underline"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download Rendered MP4
                </a>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Multi-Track Timeline Lanes */}
      <div className="rounded-2xl bg-[#111114] border border-white/10 p-5 space-y-4">
        <div className="space-y-2">
          <p className="font-mono text-[10px] uppercase tracking-widest text-[#0EA5E9]">
            V1 · Video Track ({clips.length} clips)
          </p>
          {clips.length === 0 ? (
            <p className="text-xs text-[#6E6E73]">No video clips placed on V1.</p>
          ) : (
            <div className="flex flex-col gap-2">
              {clips.map((c, idx) => (
                <div
                  key={c.id}
                  onClick={() => setPreviewIdx(idx)}
                  className={`flex flex-wrap items-center gap-2.5 p-2.5 rounded-xl border cursor-pointer ${
                    idx === previewIdx
                      ? 'bg-[#1D1216] border-[#0EA5E9]/60'
                      : 'bg-[#09090B] border-white/8'
                  }`}
                >
                  <span className="font-mono text-[10px] text-[#8E8E93] w-5">{idx + 1}</span>
                  <span className="text-xs font-semibold text-white min-w-[140px] flex-1 truncate">{c.title}</span>
                  <label className="text-[10px] text-[#98989D] flex items-center gap-1">
                    In
                    <input
                      type="number"
                      min={0}
                      step={0.5}
                      value={c.trimStartSec}
                      onChange={(e) =>
                        setClips((prev) =>
                          prev.map((x) =>
                            x.id === c.id ? { ...x, trimStartSec: Math.max(0, Number(e.target.value) || 0) } : x
                          )
                        )
                      }
                      className="w-14 px-1.5 py-1 rounded bg-[#141418] border border-white/10 text-white"
                    />
                  </label>
                  <label className="text-[10px] text-[#98989D] flex items-center gap-1">
                    Out
                    <input
                      type="number"
                      min={0.5}
                      step={0.5}
                      value={c.trimEndSec}
                      onChange={(e) =>
                        setClips((prev) =>
                          prev.map((x) =>
                            x.id === c.id ? { ...x, trimEndSec: Math.max(0.5, Number(e.target.value) || 5) } : x
                          )
                        )
                      }
                      className="w-14 px-1.5 py-1 rounded bg-[#141418] border border-white/10 text-white"
                    />
                  </label>
                  <select
                    value={c.transition}
                    onChange={(e) =>
                      setClips((prev) =>
                        prev.map((x) =>
                          x.id === c.id ? { ...x, transition: e.target.value as TransitionType } : x
                        )
                      )
                    }
                    className="px-2 py-1 rounded bg-[#141418] border border-white/10 text-[10px] text-white"
                  >
                    <option value="cut">Cut</option>
                    <option value="fade">Fade</option>
                    <option value="cross_dissolve">Cross Dissolve</option>
                  </select>
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => moveClip(idx, -1)} className="p-1 text-[#A1A1A6] hover:text-white cursor-pointer">
                      <ArrowLeft className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" onClick={() => moveClip(idx, 1)} className="p-1 text-[#A1A1A6] hover:text-white cursor-pointer">
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setClips((prev) => prev.filter((x) => x.id !== c.id))}
                      className="p-1 text-amber-300 hover:text-amber-200 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-2 pt-3 border-t border-white/8">
          <p className="font-mono text-[10px] uppercase tracking-widest text-emerald-400">
            A1–A3 · Dialogue, Music & SFX Tracks ({audioTracks.length})
          </p>
          {audioTracks.map((a) => (
            <div key={a.id} className="flex flex-wrap items-center gap-3 p-2.5 rounded-xl bg-[#09090B] border border-white/8 text-xs">
              <span className="font-mono text-[10px] uppercase px-2 py-0.5 rounded bg-white/8 text-emerald-300">
                {a.trackType.replace('_', ' ')}
              </span>
              <span className="text-white flex-1 min-w-[120px] truncate">{a.name}</span>
              <label className="text-[10px] text-[#98989D] flex items-center gap-1">
                Start (s)
                <input
                  type="number"
                  min={0}
                  step={0.5}
                  value={a.startTimeSec}
                  onChange={(e) =>
                    setAudioTracks((prev) =>
                      prev.map((x) =>
                        x.id === a.id ? { ...x, startTimeSec: Math.max(0, Number(e.target.value) || 0) } : x
                      )
                    )
                  }
                  className="w-14 px-1.5 py-1 rounded bg-[#141418] border border-white/10 text-white"
                />
              </label>
              <label className="text-[10px] text-[#98989D] flex items-center gap-1">
                Vol
                <input
                  type="range"
                  min={0}
                  max={1.5}
                  step={0.05}
                  value={a.volume}
                  onChange={(e) =>
                    setAudioTracks((prev) =>
                      prev.map((x) => (x.id === a.id ? { ...x, volume: Number(e.target.value) } : x))
                    )
                  }
                  className="w-20"
                />
              </label>
              <button
                type="button"
                onClick={() => setAudioTracks((prev) => prev.filter((x) => x.id !== a.id))}
                className="text-amber-300 hover:text-amber-200 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-white/8">
          <div className="space-y-2">
            <p className="font-mono text-[10px] uppercase tracking-widest text-[#A1A1A6]">Title Cards</p>
            <div className="flex gap-2">
              <input
                value={newTitleText}
                onChange={(e) => setNewTitleText(e.target.value)}
                placeholder="Opening title / lower-third text"
                className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newTitleText.trim()) return;
                  setTitles((p) => [
                    ...p,
                    { id: `ttl_${Date.now()}`, text: newTitleText.trim(), startTimeSec: 0, durationSec: 4, position: 'center' },
                  ]);
                  setNewTitleText('');
                }}
                className="px-3 py-1.5 rounded-lg bg-[#1E1E24] text-xs font-semibold text-white cursor-pointer"
              >
                Add
              </button>
            </div>
            {titles.map((t) => (
              <div key={t.id} className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded bg-[#09090B] border border-white/8">
                <span className="text-white truncate">{t.text}</span>
                <button type="button" onClick={() => setTitles((p) => p.filter((x) => x.id !== t.id))} className="text-amber-300 cursor-pointer">
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>

          <div className="space-y-2">
            <p className="font-mono text-[10px] uppercase tracking-widest text-[#A1A1A6]">Subtitles</p>
            <div className="flex gap-2">
              <input
                value={newSubText}
                onChange={(e) => setNewSubText(e.target.value)}
                placeholder="Subtitle line..."
                className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
              />
              <input
                type="number"
                min={0}
                value={newSubStart}
                onChange={(e) => setNewSubStart(Number(e.target.value) || 0)}
                className="w-12 px-1.5 py-1 rounded bg-[#09090B] border border-white/10 text-xs text-white"
              />
              <input
                type="number"
                min={1}
                value={newSubEnd}
                onChange={(e) => setNewSubEnd(Number(e.target.value) || 4)}
                className="w-12 px-1.5 py-1 rounded bg-[#09090B] border border-white/10 text-xs text-white"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newSubText.trim()) return;
                  setSubtitles((p) => [
                    ...p,
                    { id: `sub_${Date.now()}`, text: newSubText.trim(), startTimeSec: newSubStart, endTimeSec: newSubEnd },
                  ]);
                  setNewSubText('');
                }}
                className="px-3 py-1.5 rounded-lg bg-[#1E1E24] text-xs font-semibold text-white cursor-pointer"
              >
                Add
              </button>
            </div>
            {subtitles.map((s) => (
              <div key={s.id} className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded bg-[#09090B] border border-white/8">
                <span className="text-[#D1D1D6] truncate">
                  {s.startTimeSec}s–{s.endTimeSec}s · {s.text}
                </span>
                <button type="button" onClick={() => setSubtitles((p) => p.filter((x) => x.id !== s.id))} className="text-amber-300 cursor-pointer">
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
