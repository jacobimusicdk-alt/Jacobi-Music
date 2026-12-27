import { useEffect, useState } from 'react';
import { BookOpen, History, Layers, Save, Sparkles } from 'lucide-react';
import type {
  FilmCharacter,
  FilmProject,
  FilmRevision,
  FilmScreenplay,
  IntExtType,
  ShotType,
  TimeOfDayType,
} from '../../types/filmStudio';
import { filmDb } from '../../lib/filmStudioDb';
import { filmStudioApi, type GeneratedScreenplayResult } from '../../lib/filmStudioApi';

interface ScreenplayPanelProps {
  project: FilmProject;
  screenplays: FilmScreenplay[];
  characters: FilmCharacter[];
  token: string;
  onRefresh: () => Promise<void>;
}

const VALID_SHOT_TYPES: ShotType[] = [
  'wide',
  'medium',
  'close_up',
  'extreme_close_up',
  'tracking',
  'over_the_shoulder',
  'establishing',
  'pov',
];

export function ScreenplayPanel({
  project,
  screenplays,
  characters,
  token,
  onRefresh,
}: ScreenplayPanelProps) {
  const [selectedId, setSelectedId] = useState<string>(screenplays[0]?.id ?? '');
  const active = screenplays.find((s) => s.id === selectedId) ?? screenplays[0] ?? null;

  const [idea, setIdea] = useState('');
  const [targetMinutes, setTargetMinutes] = useState(5);
  const [revisionNote, setRevisionNote] = useState('');
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [lastBreakdown, setLastBreakdown] = useState<GeneratedScreenplayResult['scenes']>([]);
  const [revisions, setRevisions] = useState<FilmRevision[]>([]);
  const [viewMode, setViewMode] = useState<'edit' | 'formatted'>('formatted');

  const [draftTitle, setDraftTitle] = useState(active?.title ?? `${project.title} — Screenplay`);
  const [draftLogline, setDraftLogline] = useState(active?.logline ?? '');
  const [draftStructure, setDraftStructure] = useState(active?.structure ?? '');
  const [draftContent, setDraftContent] = useState(active?.content ?? '');

  useEffect(() => {
    if (active) {
      setSelectedId(active.id);
      setDraftTitle(active.title);
      setDraftLogline(active.logline);
      setDraftStructure(active.structure);
      setDraftContent(active.content);
      void filmDb.listRevisions(project.id, active.id).then(setRevisions).catch(() => setRevisions([]));
    } else {
      setRevisions([]);
    }
  }, [active?.id, project.id]);

  const handleGenerate = async () => {
    if (!idea.trim()) {
      setError('Describe your story concept or revision brief first.');
      return;
    }
    setGenerating(true);
    setError(null);
    setNotice(null);
    try {
      const result = await filmStudioApi.generateScreenplay(
        {
          projectTitle: project.title,
          genre: project.genre,
          visualStyle: project.visualStyle,
          idea: idea.trim(),
          targetMinutes,
          existingCharacters: characters.map((c) => ({
            name: c.name,
            role: c.role,
            personality: c.personality,
          })),
          revisionInstruction: active ? revisionNote.trim() : '',
          previousScript: active?.content || '',
        },
        token
      );
      setDraftTitle(result.title || `${project.title} — Screenplay`);
      setDraftLogline(result.logline || '');
      setDraftStructure(result.structure || '');
      setDraftContent(result.content || '');
      setLastBreakdown(Array.isArray(result.scenes) ? result.scenes : []);

      if (!active) {
        const created = await filmDb.createScreenplay(project.id, {
          title: result.title || `${project.title} — Screenplay`,
          logline: result.logline || '',
          structure: result.structure || '',
          content: result.content || '',
          format: 'standard_screenplay',
          version: 1,
          status: 'draft',
          sceneCount: Array.isArray(result.scenes) ? result.scenes.length : 0,
        });
        await filmDb.createRevision(
          project.id,
          created.id,
          1,
          'Initial AI-generated draft',
          result.content || ''
        );
        setSelectedId(created.id);
      } else {
        const nextVer = active.version + 1;
        await filmDb.updateScreenplay(project.id, active.id, {
          title: result.title || active.title,
          logline: result.logline || active.logline,
          structure: result.structure || active.structure,
          content: result.content || '',
          version: nextVer,
          status: 'revised',
          sceneCount: Array.isArray(result.scenes) ? result.scenes.length : active.sceneCount,
        });
        await filmDb.createRevision(
          project.id,
          active.id,
          nextVer,
          revisionNote.trim() || 'AI script revision',
          result.content || ''
        );
      }
      setNotice(`Screenplay generated with ${result.scenes?.length ?? 0} breakdown scenes.`);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Screenplay generation failed.');
    } finally {
      setGenerating(false);
    }
  };

  const handleSaveManual = async () => {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const sceneHeadingCount = (draftContent.match(/^(INT\.|EXT\.|INT\/EXT\.)/gim) || []).length;
      if (!active) {
        const created = await filmDb.createScreenplay(project.id, {
          title: draftTitle.trim() || `${project.title} — Screenplay`,
          logline: draftLogline.trim(),
          structure: draftStructure.trim(),
          content: draftContent,
          format: 'standard_screenplay',
          version: 1,
          status: 'draft',
          sceneCount: sceneHeadingCount,
        });
        await filmDb.createRevision(project.id, created.id, 1, 'Initial draft', draftContent);
        setSelectedId(created.id);
      } else {
        const nextVer = active.version + 1;
        await filmDb.updateScreenplay(project.id, active.id, {
          title: draftTitle.trim() || active.title,
          logline: draftLogline.trim(),
          structure: draftStructure.trim(),
          content: draftContent,
          version: nextVer,
          status: 'revised',
          sceneCount: sceneHeadingCount,
        });
        await filmDb.createRevision(
          project.id,
          active.id,
          nextVer,
          revisionNote.trim() || `Manual save v${nextVer}`,
          draftContent
        );
      }
      setRevisionNote('');
      setNotice('Saved screenplay & recorded immutable version snapshot.');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save screenplay.');
    } finally {
      setSaving(false);
    }
  };

  const handleImportScenes = async () => {
    if (lastBreakdown.length === 0) return;
    setSaving(true);
    setError(null);
    try {
      for (const s of lastBreakdown) {
        const intExt: IntExtType =
          s.intExt === 'EXT' ? 'EXT' : s.intExt === 'INT/EXT' ? 'INT/EXT' : 'INT';
        const tod: TimeOfDayType = ['DAWN', 'DAY', 'DUSK', 'NIGHT', 'MAGIC_HOUR', 'CONTINUOUS'].includes(
          s.timeOfDay
        )
          ? (s.timeOfDay as TimeOfDayType)
          : 'DAY';
        const st: ShotType = VALID_SHOT_TYPES.includes(s.shotType) ? s.shotType : 'medium';
        await filmDb.createScene(project.id, {
          sceneNumber: Math.max(1, Number(s.sceneNumber) || 1),
          title: String(s.title || `Scene ${s.sceneNumber}`).slice(0, 160),
          location: String(s.location || 'Studio Stage').slice(0, 160),
          intExt,
          timeOfDay: tod,
          characterNames: String(s.characterNames || '').slice(0, 600),
          action: String(s.action || '').slice(0, 4000),
          dialogue: String(s.dialogue || '').slice(0, 4000),
          cameraPosition: String(s.cameraPosition || 'Eye-level').slice(0, 300),
          cameraMovement: String(s.cameraMovement || 'Subtle dolly').slice(0, 300),
          lensFraming: String(s.lensFraming || '35mm anamorphic').slice(0, 300),
          shotType: st,
          lighting: String(s.lighting || 'Practical key + soft fill').slice(0, 400),
          atmosphere: String(s.atmosphere || '').slice(0, 400),
          soundDesign: String(s.soundDesign || '').slice(0, 500),
          durationSec: Math.max(1, Number(s.durationSec) || 8),
          continuityNotes: '',
          status: 'planned',
        });
      }
      setNotice(`Imported ${lastBreakdown.length} scenes into the Cinematic Scene Builder.`);
      setLastBreakdown([]);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to import scenes.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-[#111114] border border-white/10 p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#0EA5E9]" />
              AI Screenplay Engine
            </h2>
            <p className="text-xs text-[#8E8E93]">
              Powered by server-side Gemini (`gemini-helium`) with standard Fountain/screenplay formatting & scene breakdown.
            </p>
          </div>
          {active && (
            <span className="font-mono text-[11px] px-2.5 py-1 rounded bg-white/8 text-[#D1D1D6]">
              v{active.version} · {active.sceneCount} scenes
            </span>
          )}
        </div>

        <textarea
          rows={2}
          value={idea}
          onChange={(e) => setIdea(e.target.value)}
          placeholder="Describe your film story concept, dramatic stakes, tone, or key scenes..."
          className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-sm text-white placeholder-[#6E6E73]"
        />

        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-xs text-[#A1A1A6]">
            <span>Runtime (min)</span>
            <input
              type="number"
              min={1}
              max={120}
              value={targetMinutes}
              onChange={(e) => setTargetMinutes(Number(e.target.value) || 5)}
              className="w-20 px-2.5 py-1.5 rounded-lg bg-[#09090B] border border-white/10 text-white"
            />
          </label>
          <input
            value={revisionNote}
            onChange={(e) => setRevisionNote(e.target.value)}
            placeholder="Optional revision note (e.g. tighten Act II dialogue)"
            className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
          />
          <button
            type="button"
            disabled={generating}
            onClick={() => void handleGenerate()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#0EA5E9] hover:bg-[#38BDF8] text-[#03131F] disabled:opacity-50 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {generating ? 'Writing...' : active ? 'Generate Revision' : 'Write Screenplay'}
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-500/35 text-xs text-amber-200">{error}</div>
        )}
        {notice && (
          <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-xs text-emerald-200">
            {notice}
          </div>
        )}

        {lastBreakdown.length > 0 && (
          <div className="pt-2 border-t border-white/8 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-[#C7C7CC] flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-[#0EA5E9]" />
              {lastBreakdown.length} scenes ready to import into the Scene Builder.
            </span>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleImportScenes()}
              className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-white text-black hover:bg-white/90 cursor-pointer"
            >
              Import All Scenes
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-9 rounded-2xl bg-[#111114] border border-white/10 p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/8 pb-3">
            <input
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              className="font-display font-bold text-base text-white bg-transparent border-none focus:outline-none flex-1 min-w-[200px]"
            />
            <div className="flex items-center gap-2">
              <div className="inline-flex rounded-lg bg-[#09090B] border border-white/10 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setViewMode('formatted')}
                  className={`px-2.5 py-1 rounded-md cursor-pointer ${
                    viewMode === 'formatted' ? 'bg-white/15 text-white' : 'text-[#8E8E93]'
                  }`}
                >
                  Script View
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('edit')}
                  className={`px-2.5 py-1 rounded-md cursor-pointer ${
                    viewMode === 'edit' ? 'bg-white/15 text-white' : 'text-[#8E8E93]'
                  }`}
                >
                  Edit Raw
                </button>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSaveManual()}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[#1E1E24] hover:bg-[#2A2A32] border border-white/10 text-white cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                Save Snapshot
              </button>
            </div>
          </div>

          <input
            value={draftLogline}
            onChange={(e) => setDraftLogline(e.target.value)}
            placeholder="Logline..."
            className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-[#E5E5EA]"
          />
          <textarea
            rows={2}
            value={draftStructure}
            onChange={(e) => setDraftStructure(e.target.value)}
            placeholder="Three-act story structure & dramatic arc..."
            className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-[#C7C7CC]"
          />

          {viewMode === 'edit' ? (
            <textarea
              rows={20}
              value={draftContent}
              onChange={(e) => setDraftContent(e.target.value)}
              placeholder={`INT. STUDIO A - NIGHT\n\nWarm tungsten lights illuminate the mixing console.\n\nHOST\nWe go live in sixty seconds.`}
              className="w-full px-4 py-4 rounded-xl bg-[#09090B] border border-white/10 text-sm font-mono text-[#F5F5F7] leading-relaxed"
            />
          ) : (
            <div className="rounded-xl bg-[#FAF8F4] text-[#1C1C1E] p-6 sm:p-10 font-mono text-[13px] leading-relaxed max-h-[560px] overflow-y-auto shadow-inner">
              {draftContent ? (
                draftContent.split('\n').map((line, i) => {
                  const trimmed = line.trim();
                  const isSlug = /^(INT\.|EXT\.|INT\/EXT\.|I\/E\.)/i.test(trimmed);
                  const isChar =
                    trimmed.length > 0 &&
                    trimmed.length < 36 &&
                    trimmed === trimmed.toUpperCase() &&
                    /^[A-Z][A-Z0-9 .\-()'"]+$/.test(trimmed) &&
                    !isSlug;
                  const isParen = trimmed.startsWith('(') && trimmed.endsWith(')');
                  return (
                    <p
                      key={i}
                      className={
                        isSlug
                          ? 'font-bold uppercase tracking-wide mt-5 mb-2 border-b border-black/15 pb-0.5'
                          : isChar
                            ? 'font-bold uppercase mt-3 text-center'
                            : isParen
                              ? 'italic text-center text-[#555]'
                              : 'mb-1.5 whitespace-pre-wrap'
                      }
                    >
                      {line || '\u00A0'}
                    </p>
                  );
                })
              ) : (
                <div className="text-center py-12 text-[#6E6E73] flex flex-col items-center gap-2">
                  <BookOpen className="w-6 h-6" />
                  <p>No screenplay pages yet. Generate a draft above or switch to Edit Raw.</p>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="lg:col-span-3 rounded-2xl bg-[#111114] border border-white/10 p-4 space-y-3 h-fit">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#C7C7CC] flex items-center gap-1.5">
            <History className="w-3.5 h-3.5 text-[#0EA5E9]" />
            Version History
          </h3>
          {revisions.length === 0 ? (
            <p className="text-xs text-[#8E8E93]">No saved revisions yet.</p>
          ) : (
            <div className="space-y-2 max-h-[420px] overflow-y-auto">
              {revisions.map((rev) => (
                <button
                  key={rev.id}
                  type="button"
                  onClick={() => {
                    setDraftContent(rev.content);
                    setNotice(`Loaded revision v${rev.version} into editor (click Save Snapshot to lock).`);
                  }}
                  className="w-full text-left p-2.5 rounded-xl bg-[#09090B] hover:bg-[#19191E] border border-white/8 cursor-pointer"
                >
                  <p className="text-xs font-semibold text-white">Version {rev.version}</p>
                  <p className="text-[11px] text-[#8E8E93] line-clamp-2">{rev.note || 'Saved draft'}</p>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
