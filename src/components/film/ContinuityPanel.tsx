import { useState } from 'react';
import { GitCommitHorizontal, Sparkles, Trash2 } from 'lucide-react';
import type {
  FilmCharacter,
  FilmContinuityLog,
  FilmProject,
  FilmScene,
} from '../../types/filmStudio';
import { filmDb } from '../../lib/filmStudioDb';
import { filmStudioApi } from '../../lib/filmStudioApi';

interface ContinuityPanelProps {
  project: FilmProject;
  scenes: FilmScene[];
  characters: FilmCharacter[];
  logs: FilmContinuityLog[];
  initialSceneId?: string;
  token: string;
  onRefresh: () => Promise<void>;
}

export function ContinuityPanel({
  project,
  scenes,
  characters,
  logs,
  initialSceneId,
  token,
  onRefresh,
}: ContinuityPanelProps) {
  const [selectedSceneId, setSelectedSceneId] = useState(initialSceneId || scenes[0]?.id || '');
  const [previousEnding, setPreviousEnding] = useState('');
  const [propsText, setPropsText] = useState('');
  const [positions, setPositions] = useState('');
  const [compiling, setCompiling] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedScene = scenes.find((s) => s.id === selectedSceneId) ?? scenes[0] ?? null;

  const handleCompile = async () => {
    if (!selectedScene) return;
    setCompiling(true);
    setError(null);
    try {
      const charNames = selectedScene.characterNames.toLowerCase();
      const matchedChars = characters.filter(
        (c) => !charNames || charNames.includes(c.name.toLowerCase())
      );
      const prevLog = logs
        .filter((l) => l.sceneNumber < selectedScene.sceneNumber)
        .sort((a, b) => b.sceneNumber - a.sceneNumber)[0];

      const compiled = await filmStudioApi.compileContinuity(
        {
          projectTitle: project.title,
          visualStyle: project.visualStyle,
          scene: {
            sceneNumber: selectedScene.sceneNumber,
            title: selectedScene.title,
            location: selectedScene.location,
            intExt: selectedScene.intExt,
            timeOfDay: selectedScene.timeOfDay,
            characterNames: selectedScene.characterNames,
            action: selectedScene.action,
            lighting: selectedScene.lighting,
            atmosphere: selectedScene.atmosphere,
            cameraPosition: selectedScene.cameraPosition,
            lensFraming: selectedScene.lensFraming,
            shotType: selectedScene.shotType,
          },
          previousSceneEnding: previousEnding.trim() || prevLog?.previousEnding || '',
          props: propsText.trim() || prevLog?.props || '',
          characterPositions: positions.trim() || prevLog?.characterPositions || '',
          characters: matchedChars.map((c) => ({
            name: c.name,
            facialTraits: c.facialTraits,
            physicalAppearance: c.physicalAppearance,
            clothing: c.clothing,
          })),
        },
        token
      );

      await filmDb.createContinuityLog(project.id, {
        sceneId: selectedScene.id,
        sceneNumber: selectedScene.sceneNumber,
        characterStates: String(compiled.characterStates || '').slice(0, 2000),
        clothing: String(compiled.clothing || '').slice(0, 1000),
        location: String(compiled.location || selectedScene.location).slice(0, 300),
        props: String(compiled.props || propsText).slice(0, 1000),
        lighting: String(compiled.lighting || selectedScene.lighting).slice(0, 500),
        timeOfDay: String(compiled.timeOfDay || selectedScene.timeOfDay).slice(0, 60),
        cameraStyle: String(compiled.cameraStyle || selectedScene.lensFraming).slice(0, 500),
        previousEnding: String(compiled.previousEnding || previousEnding).slice(0, 1000),
        characterPositions: String(compiled.characterPositions || positions).slice(0, 1000),
        storyProgression: String(compiled.storyProgression || '').slice(0, 1500),
        instructions: String(compiled.instructions || '').slice(0, 4000),
      });

      await filmDb.updateScene(project.id, selectedScene.id, {
        continuityNotes: String(compiled.instructions || '').slice(0, 2000),
      });

      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to compile continuity report.');
    } finally {
      setCompiling(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-[#111114] border border-white/10 p-5 space-y-3">
        <div>
          <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
            <GitCommitHorizontal className="w-4 h-4 text-[#0EA5E9]" />
            Continuity Engine
          </h2>
          <p className="text-xs text-[#8E8E93]">
            Pulls character appearance, wardrobe, previous scene endings, lighting, props & blocking to auto-generate continuity instructions for every shot.
          </p>
        </div>

        {scenes.length === 0 ? (
          <p className="text-xs text-[#98989D]">Create at least one scene in the Scene Builder first.</p>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <label className="space-y-1 text-xs text-[#98989D]">
                <span>Target Scene</span>
                <select
                  value={selectedScene?.id || ''}
                  onChange={(e) => setSelectedSceneId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-sm text-white"
                >
                  {scenes.map((s) => (
                    <option key={s.id} value={s.id}>
                      SC {String(s.sceneNumber).padStart(2, '0')} — {s.title}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1 text-xs text-[#98989D]">
                <span>Tracked Props</span>
                <input
                  value={propsText}
                  onChange={(e) => setPropsText(e.target.value)}
                  placeholder="e.g. vintage microphone, red guitar strap, rain-soaked lyric sheet"
                  className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
                />
              </label>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <textarea
                rows={2}
                value={previousEnding}
                onChange={(e) => setPreviousEnding(e.target.value)}
                placeholder="Previous scene ending frame / action..."
                className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
              />
              <textarea
                rows={2}
                value={positions}
                onChange={(e) => setPositions(e.target.value)}
                placeholder="Character screen-left/right blocking & eye-lines..."
                className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
              />
            </div>
            {error && (
              <div className="p-3 rounded-lg bg-amber-500/15 border border-amber-500/35 text-xs text-amber-200">{error}</div>
            )}
            <div className="flex justify-end">
              <button
                type="button"
                disabled={compiling || !selectedScene}
                onClick={() => void handleCompile()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#0EA5E9] hover:bg-[#38BDF8] text-[#03131F] disabled:opacity-50 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {compiling ? 'Compiling...' : 'Compile Continuity Instructions'}
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="space-y-3">
        {logs.length === 0 ? (
          <div className="rounded-2xl bg-[#111114] border border-dashed border-white/15 p-8 text-center text-xs text-[#8E8E93]">
            No continuity logs generated yet.
          </div>
        ) : (
          logs.map((log) => (
            <div key={log.id} className="rounded-2xl bg-[#111114] border border-white/10 p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="font-mono text-xs font-semibold text-[#0EA5E9]">
                  SC {String(log.sceneNumber).padStart(2, '0')} · {log.location || 'Location'} · {log.timeOfDay}
                </p>
                <button
                  type="button"
                  onClick={() => void filmDb.deleteContinuityLog(project.id, log.id).then(onRefresh)}
                  className="text-amber-300 hover:text-amber-200 cursor-pointer"
                  aria-label="Delete continuity log"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs text-[#A1A1A6]">
                {log.characterStates && <p><strong className="text-white/85">Characters:</strong> {log.characterStates}</p>}
                {log.clothing && <p><strong className="text-white/85">Wardrobe:</strong> {log.clothing}</p>}
                {log.props && <p><strong className="text-white/85">Props:</strong> {log.props}</p>}
                {log.lighting && <p><strong className="text-white/85">Lighting:</strong> {log.lighting}</p>}
                {log.characterPositions && <p><strong className="text-white/85">Blocking:</strong> {log.characterPositions}</p>}
                {log.cameraStyle && <p><strong className="text-white/85">Camera Style:</strong> {log.cameraStyle}</p>}
              </div>
              <div className="p-3 rounded-xl bg-[#09090B] border border-white/8 text-xs font-mono text-[#E5E5EA] whitespace-pre-wrap">
                {log.instructions}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
