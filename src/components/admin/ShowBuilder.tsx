import { useEffect, useMemo, useRef, useState, type DragEvent, type FormEvent } from 'react';
import {
  Eye,
  GripVertical,
  Plus,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { Host, Segment, SegmentType, Show, Track } from '../../types/studio';
import { studioApi } from '../../lib/studioApi';

interface ShowBuilderProps {
  shows: Show[];
  segments: Segment[];
  hosts: Host[];
  tracks: Track[];
  token: string;
  onPreviewInStudio: () => void;
}

const SEGMENT_LABELS: Record<SegmentType, string> = {
  intro: 'Intro',
  track: 'Track',
  interview: 'Interview',
  news: 'News',
  outro: 'Outro',
};

const STATUS_LABELS: Record<Show['status'], string> = {
  draft: 'Draft',
  published: 'Published',
  live: 'Live',
  ended: 'Ended',
};

export function ShowBuilder({
  shows,
  segments,
  hosts,
  tracks,
  token,
  onPreviewInStudio,
}: ShowBuilderProps) {
  const [selectedShowId, setSelectedShowId] = useState<string | null>(shows[0]?.id ?? null);
  const [newTitle, setNewTitle] = useState('');
  const [newDate, setNewDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [generatingId, setGeneratingId] = useState<string | null>(null);
  const [dragSegId, setDragSegId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  const [draftScripts, setDraftScripts] = useState<Record<string, string>>({});
  const saveTimersRef = useRef<Record<string, number>>({});

  useEffect(() => {
    if (!selectedShowId && shows.length > 0) {
      setSelectedShowId(shows[0].id);
    }
  }, [shows, selectedShowId]);

  const activeShow = shows.find((s) => s.id === selectedShowId) ?? null;

  const showSegments = useMemo(() => {
    if (!activeShow) return [];
    return segments
      .filter((s) => s.show_id === activeShow.id)
      .sort((a, b) => a.sort_order - b.sort_order);
  }, [segments, activeShow]);

  // Keep draft script buffers synced for untouched segments
  useEffect(() => {
    setDraftScripts((prev) => {
      const next = { ...prev };
      for (const seg of showSegments) {
        if (next[seg.id] === undefined) {
          next[seg.id] = seg.script;
        }
      }
      return next;
    });
  }, [showSegments]);

  useEffect(() => {
    return () => {
      Object.values(saveTimersRef.current).forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const handleCreateShow = async (e: FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setError(null);
    try {
      const created = await studioApi.createShow(
        { title: newTitle.trim(), date: newDate, status: 'draft' },
        token
      );
      setSelectedShowId(created.id);
      setNewTitle('');
      setSaveState('saved');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create show.');
    }
  };

  const handlePublishShow = async (status: Show['status']) => {
    if (!activeShow) return;
    setSaveState('saving');
    setError(null);
    try {
      await studioApi.updateShow(activeShow.id, { status }, token);
      if (status === 'published' || status === 'live') {
        await studioApi.sendLiveControl({ action: 'select_show', show_id: activeShow.id }, token);
      }
      setSaveState('saved');
    } catch (err) {
      setSaveState('error');
      setError(err instanceof Error ? err.message : 'Could not update status.');
    }
  };

  const handleDeleteShow = async (id: string) => {
    setError(null);
    try {
      await studioApi.deleteShow(id, token);
      if (selectedShowId === id) setSelectedShowId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete show.');
    }
  };

  const handleAddSegment = async (type: SegmentType) => {
    if (!activeShow) return;
    setSaveState('saving');
    setError(null);
    try {
      await studioApi.createSegment(
        {
          show_id: activeShow.id,
          type,
          host_id: hosts.find((h) => h.active)?.id ?? hosts[0]?.id ?? null,
          duration: type === 'track' ? 38 : 25,
          script: '',
          track_id: type === 'track' ? tracks[0]?.id ?? null : null,
        },
        token
      );
      setSaveState('saved');
    } catch (err) {
      setSaveState('error');
      setError(err instanceof Error ? err.message : 'Could not add segment.');
    }
  };

  const patchSegmentImmediate = async (id: string, patch: Partial<Segment>) => {
    setSaveState('saving');
    setError(null);
    try {
      await studioApi.updateSegment(id, patch, token);
      setSaveState('saved');
    } catch (err) {
      setSaveState('error');
      setError(err instanceof Error ? err.message : 'Autosave failed.');
    }
  };

  // Debounced autosave for script editing
  const handleScriptChange = (segId: string, value: string) => {
    setDraftScripts((prev) => ({ ...prev, [segId]: value }));
    setSaveState('saving');
    if (saveTimersRef.current[segId]) {
      window.clearTimeout(saveTimersRef.current[segId]);
    }
    saveTimersRef.current[segId] = window.setTimeout(() => {
      void patchSegmentImmediate(segId, { script: value });
    }, 650);
  };

  const handleGenerateAiScript = async (seg: Segment) => {
    const hostId = seg.host_id ?? hosts[0]?.id;
    if (!hostId) {
      setError('Select a host for this segment first.');
      return;
    }
    setGeneratingId(seg.id);
    setError(null);
    try {
      const res = await studioApi.generateScript(
        {
          segment_type: seg.type,
          host_id: hostId,
          track_id: seg.track_id,
          show_title: activeShow?.title,
        },
        token
      );
      setDraftScripts((prev) => ({ ...prev, [seg.id]: res.script }));
      await patchSegmentImmediate(seg.id, { script: res.script });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not generate AI script. Check GEMINI_API_KEY on the server.'
      );
    } finally {
      setGeneratingId(null);
    }
  };

  const handleDeleteSegment = async (id: string) => {
    setSaveState('saving');
    setError(null);
    try {
      await studioApi.deleteSegment(id, token);
      setSaveState('saved');
    } catch (err) {
      setSaveState('error');
      setError(err instanceof Error ? err.message : 'Could not delete segment.');
    }
  };

  const handleDropSegment = async (targetId: string, e: DragEvent) => {
    e.preventDefault();
    setDragOverId(null);
    const sourceId = e.dataTransfer.getData('text/plain') || dragSegId;
    setDragSegId(null);
    if (!activeShow || !sourceId || sourceId === targetId) return;

    const currentIds = showSegments.map((s) => s.id);
    const fromIdx = currentIds.indexOf(sourceId);
    const toIdx = currentIds.indexOf(targetId);
    if (fromIdx < 0 || toIdx < 0) return;

    const nextIds = [...currentIds];
    const [moved] = nextIds.splice(fromIdx, 1);
    nextIds.splice(toIdx, 0, moved);

    setSaveState('saving');
    try {
      await studioApi.reorderSegments(activeShow.id, nextIds, token);
      setSaveState('saved');
    } catch (err) {
      setSaveState('error');
      setError(err instanceof Error ? err.message : 'Could not reorder segments.');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Shows Sidebar */}
      <div className="lg:col-span-4 studio-card rounded-3xl p-4 sm:p-5 space-y-4">
        <h2 className="font-display text-lg font-bold text-[#1D2C47]">Shows</h2>

        <form onSubmit={handleCreateShow} className="space-y-2">
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="New show title..."
            className="studio-input w-full rounded-xl px-3 py-2 text-xs"
          />
          <div className="flex gap-2">
            <input
              type="date"
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
              className="studio-input flex-1 rounded-xl px-3 py-2 text-xs"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl text-xs font-semibold studio-btn-amber cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create</span>
            </button>
          </div>
        </form>

        <div className="divide-y divide-[#EDE5D8]">
          {shows.map((show) => (
            <div
              key={show.id}
              onClick={() => setSelectedShowId(show.id)}
              className={`py-3 px-2.5 rounded-xl cursor-pointer flex items-center justify-between gap-2 transition-colors ${
                selectedShowId === show.id ? 'bg-[#FAF1E1]' : 'hover:bg-[#FAF7F2]'
              }`}
            >
              <div className="min-w-0">
                <p className="font-display text-sm font-bold text-[#1D2C47] truncate">
                  {show.title}
                </p>
                <p className="text-[11px] text-[#697586]">
                  {show.date} · {STATUS_LABELS[show.status]}
                </p>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  void handleDeleteShow(show.id);
                }}
                aria-label={`Delete ${show.title}`}
                className="p-1.5 rounded-lg text-[#8C7A65] hover:text-[#B33922] hover:bg-[#FCECE8] cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Segment Builder with Drag & Drop + AI Script Generator */}
      <div className="lg:col-span-8 space-y-4">
        {activeShow ? (
          <>
            <div className="studio-card rounded-3xl p-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-[11px] font-semibold text-[#C84B31]">
                  {STATUS_LABELS[activeShow.status]} ·{' '}
                  {saveState === 'saving'
                    ? 'Autosaving...'
                    : saveState === 'saved'
                      ? 'Saved automatically'
                      : saveState === 'error'
                        ? 'Save failed'
                        : 'Autosave ready'}
                </p>
                <h3 className="font-display text-xl font-bold text-[#1D2C47]">
                  {activeShow.title}
                </h3>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onPreviewInStudio}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#ECE5D8] hover:bg-[#E2D8C7] text-[#1D2C47] cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Preview</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handlePublishShow('published')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold studio-btn-amber cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Publish to studio</span>
                </button>
              </div>
            </div>

            {error && (
              <div className="rounded-2xl bg-[#FCECE8] border border-[#F2C6BA] px-4 py-3 text-xs font-medium text-[#B33922]">
                {error}
              </div>
            )}

            {/* Add Segment Buttons */}
            <div className="flex flex-wrap items-center gap-2">
              {(['intro', 'news', 'track', 'interview', 'outro'] as SegmentType[]).map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => void handleAddSegment(type)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold bg-white border border-[#DDD2C0] hover:border-[#F2A634] text-[#1D2C47] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 text-[#C84B31]" />
                  <span>{SEGMENT_LABELS[type]}</span>
                </button>
              ))}
            </div>

            {/* Drag-and-drop Segments */}
            <div className="space-y-3">
              {showSegments.map((seg, idx) => (
                <div
                  key={seg.id}
                  draggable
                  onDragStart={(e) => {
                    setDragSegId(seg.id);
                    e.dataTransfer.setData('text/plain', seg.id);
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverId(seg.id);
                  }}
                  onDragLeave={() => setDragOverId(null)}
                  onDrop={(e) => void handleDropSegment(seg.id, e)}
                  className={`studio-card rounded-3xl p-4 sm:p-5 space-y-3 transition-all ${
                    dragOverId === seg.id ? 'ring-2 ring-[#F2A634] bg-[#FFFBF2]' : ''
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <GripVertical
                        className="w-4 h-4 text-[#9C8B76] cursor-grab"
                        aria-hidden="true"
                      />
                      <span className="font-mono text-xs font-bold text-[#C84B31] tabular-nums">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <select
                        value={seg.type}
                        onChange={(e) =>
                          void patchSegmentImmediate(seg.id, {
                            type: e.target.value as SegmentType,
                          })
                        }
                        className="studio-input rounded-lg px-2.5 py-1 text-xs font-semibold"
                      >
                        {Object.entries(SEGMENT_LABELS).map(([k, v]) => (
                          <option key={k} value={k}>
                            {v}
                          </option>
                        ))}
                      </select>

                      <select
                        value={seg.host_id ?? ''}
                        onChange={(e) =>
                          void patchSegmentImmediate(seg.id, {
                            host_id: e.target.value || null,
                          })
                        }
                        className="studio-input rounded-lg px-2.5 py-1 text-xs"
                      >
                        <option value="">No host</option>
                        {hosts.map((h) => (
                          <option key={h.id} value={h.id}>
                            {h.name}
                          </option>
                        ))}
                      </select>

                      <input
                        type="number"
                        min={5}
                        max={600}
                        value={seg.duration}
                        onChange={(e) =>
                          void patchSegmentImmediate(seg.id, {
                            duration: Math.max(5, Number(e.target.value) || 20),
                          })
                        }
                        aria-label="Duration in seconds"
                        className="studio-input w-20 rounded-lg px-2.5 py-1 text-xs font-mono"
                      />
                      <span className="text-[11px] text-[#697586]">sec</span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleGenerateAiScript(seg)}
                        disabled={generatingId === seg.id}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#1D2C47] hover:bg-[#2A3F64] text-[#FBD38D] cursor-pointer disabled:opacity-50"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>
                          {generatingId === seg.id
                            ? 'Writing...'
                            : 'Generate script with AI'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleDeleteSegment(seg.id)}
                        aria-label="Delete segment"
                        className="p-1.5 rounded-lg text-[#8C7A65] hover:text-[#B33922] hover:bg-[#FCECE8] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {seg.type === 'track' && (
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="text-xs font-semibold text-[#4A586E]">Track:</label>
                      <select
                        value={seg.track_id ?? ''}
                        onChange={(e) =>
                          void patchSegmentImmediate(seg.id, {
                            track_id: e.target.value || null,
                          })
                        }
                        className="studio-input rounded-lg px-3 py-1.5 text-xs flex-1 max-w-sm"
                      >
                        <option value="">Choose from track library</option>
                        {tracks.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.title} — {t.artist} ({t.votes} votes)
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <textarea
                    rows={3}
                    value={draftScripts[seg.id] ?? seg.script}
                    onChange={(e) => handleScriptChange(seg.id, e.target.value)}
                    placeholder="Write the host's line here — or click Generate script with AI..."
                    className="studio-input w-full rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed"
                  />
                </div>
              ))}
            </div>
          </>
        ) : (
          <div className="studio-card rounded-3xl p-10 text-center text-sm text-[#697586]">
            Create or select a show on the left to build its rundown.
          </div>
        )}
      </div>
    </div>
  );
}
