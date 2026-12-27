import { useState } from 'react';
import { Camera, Clapperboard, Plus, Trash2, Video } from 'lucide-react';
import {
  SHOT_TYPE_LABELS,
  type FilmCharacter,
  type FilmProject,
  type FilmScene,
  type IntExtType,
  type ShotType,
  type TimeOfDayType,
} from '../../types/filmStudio';
import { filmDb } from '../../lib/filmStudioDb';

interface ScenesPanelProps {
  project: FilmProject;
  scenes: FilmScene[];
  characters: FilmCharacter[];
  onRefresh: () => Promise<void>;
  onSendToContinuity: (scene: FilmScene) => void;
  onSendToVideoQueue: (scene: FilmScene) => void;
}

const SHOT_TYPES = Object.keys(SHOT_TYPE_LABELS) as ShotType[];
const TIMES: TimeOfDayType[] = ['DAWN', 'DAY', 'DUSK', 'NIGHT', 'MAGIC_HOUR', 'CONTINUOUS'];

export function ScenesPanel({
  project,
  scenes,
  characters,
  onRefresh,
  onSendToContinuity,
  onSendToVideoQueue,
}: ScenesPanelProps) {
  const nextNum = scenes.length > 0 ? Math.max(...scenes.map((s) => s.sceneNumber)) + 1 : 1;
  const [editingId, setEditingId] = useState<string | null>(null);
  const [sceneNumber, setSceneNumber] = useState(nextNum);
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [intExt, setIntExt] = useState<IntExtType>('INT');
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDayType>('NIGHT');
  const [characterNames, setCharacterNames] = useState('');
  const [action, setAction] = useState('');
  const [dialogue, setDialogue] = useState('');
  const [cameraPosition, setCameraPosition] = useState('Eye-level, locked off');
  const [cameraMovement, setCameraMovement] = useState('Slow push-in dolly');
  const [lensFraming, setLensFraming] = useState('35mm anamorphic, f/2.0');
  const [shotType, setShotType] = useState<ShotType>('medium');
  const [lighting, setLighting] = useState('Warm tungsten key with cool cyan rim light');
  const [atmosphere, setAtmosphere] = useState('Subtle haze, cinematic film grain');
  const [soundDesign, setSoundDesign] = useState('Ambient studio hum, distant rain');
  const [durationSec, setDurationSec] = useState(8);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const resetForm = () => {
    setEditingId(null);
    setSceneNumber(scenes.length > 0 ? Math.max(...scenes.map((s) => s.sceneNumber)) + 1 : 1);
    setTitle('');
    setLocation('');
    setIntExt('INT');
    setTimeOfDay('NIGHT');
    setCharacterNames('');
    setAction('');
    setDialogue('');
    setDurationSec(8);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const payload = {
        sceneNumber: Math.max(1, Number(sceneNumber) || 1),
        title: title.trim(),
        location: location.trim(),
        intExt,
        timeOfDay,
        characterNames: characterNames.trim(),
        action: action.trim(),
        dialogue: dialogue.trim(),
        cameraPosition: cameraPosition.trim(),
        cameraMovement: cameraMovement.trim(),
        lensFraming: lensFraming.trim(),
        shotType,
        lighting: lighting.trim(),
        atmosphere: atmosphere.trim(),
        soundDesign: soundDesign.trim(),
        durationSec: Math.max(1, Number(durationSec) || 8),
        continuityNotes: '',
        status: 'planned' as const,
      };
      if (editingId) {
        await filmDb.updateScene(project.id, editingId, payload);
      } else {
        await filmDb.createScene(project.id, payload);
      }
      await onRefresh();
      resetForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save scene.');
    } finally {
      setBusy(false);
    }
  };

  const startEdit = (s: FilmScene) => {
    setEditingId(s.id);
    setSceneNumber(s.sceneNumber);
    setTitle(s.title);
    setLocation(s.location);
    setIntExt(s.intExt);
    setTimeOfDay(s.timeOfDay);
    setCharacterNames(s.characterNames);
    setAction(s.action);
    setDialogue(s.dialogue);
    setCameraPosition(s.cameraPosition);
    setCameraMovement(s.cameraMovement);
    setLensFraming(s.lensFraming);
    setShotType(s.shotType);
    setLighting(s.lighting);
    setAtmosphere(s.atmosphere);
    setSoundDesign(s.soundDesign);
    setDurationSec(s.durationSec);
  };

  const appendChar = (name: string) => {
    const existing = characterNames
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean);
    if (!existing.includes(name)) {
      setCharacterNames([...existing, name].join(', '));
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-5">
        <form onSubmit={handleSave} className="rounded-2xl bg-[#111114] border border-white/10 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-white flex items-center gap-2">
              <Camera className="w-4 h-4 text-[#0EA5E9]" />
              {editingId ? `Edit Scene #${sceneNumber}` : 'New Cinematic Scene'}
            </h2>
            {editingId && (
              <button type="button" onClick={resetForm} className="text-xs text-[#98989D] hover:text-white cursor-pointer">
                Cancel
              </button>
            )}
          </div>

          {error && (
            <div className="p-2.5 rounded-lg bg-amber-500/15 border border-amber-500/35 text-xs text-amber-200">{error}</div>
          )}

          <div className="grid grid-cols-4 gap-2">
            <input
              type="number"
              min={1}
              value={sceneNumber}
              onChange={(e) => setSceneNumber(Number(e.target.value) || 1)}
              className="px-2.5 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
              placeholder="#"
            />
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Scene Title"
              className="col-span-3 px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <select
              value={intExt}
              onChange={(e) => setIntExt(e.target.value as IntExtType)}
              className="px-2.5 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
            >
              <option value="INT">INT.</option>
              <option value="EXT">EXT.</option>
              <option value="INT/EXT">INT/EXT.</option>
            </select>
            <input
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Location"
              className="px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
            />
            <select
              value={timeOfDay}
              onChange={(e) => setTimeOfDay(e.target.value as TimeOfDayType)}
              className="px-2.5 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
            >
              {TIMES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <input
              value={characterNames}
              onChange={(e) => setCharacterNames(e.target.value)}
              placeholder="Characters in scene (comma-separated)"
              className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
            />
            {characters.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {characters.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => appendChar(c.name)}
                    className="px-2 py-0.5 rounded bg-white/8 hover:bg-white/15 text-[10px] text-[#D1D1D6] cursor-pointer"
                  >
                    + {c.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1 text-[11px] text-[#98989D]">
              <span>Shot Type</span>
              <select
                value={shotType}
                onChange={(e) => setShotType(e.target.value as ShotType)}
                className="w-full px-2.5 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
              >
                {SHOT_TYPES.map((st) => (
                  <option key={st} value={st}>
                    {SHOT_TYPE_LABELS[st]}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-[11px] text-[#98989D]">
              <span>Duration (sec)</span>
              <input
                type="number"
                min={1}
                max={3600}
                value={durationSec}
                onChange={(e) => setDurationSec(Number(e.target.value) || 8)}
                className="w-full px-2.5 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
              />
            </label>
          </div>

          <input
            value={cameraPosition}
            onChange={(e) => setCameraPosition(e.target.value)}
            placeholder="Camera position"
            className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              value={cameraMovement}
              onChange={(e) => setCameraMovement(e.target.value)}
              placeholder="Camera movement"
              className="px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
            />
            <input
              value={lensFraming}
              onChange={(e) => setLensFraming(e.target.value)}
              placeholder="Lens & framing"
              className="px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input
              value={lighting}
              onChange={(e) => setLighting(e.target.value)}
              placeholder="Lighting"
              className="px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
            />
            <input
              value={atmosphere}
              onChange={(e) => setAtmosphere(e.target.value)}
              placeholder="Atmosphere"
              className="px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
            />
          </div>
          <input
            value={soundDesign}
            onChange={(e) => setSoundDesign(e.target.value)}
            placeholder="Sound design cues"
            className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
          />
          <textarea
            rows={2}
            value={action}
            onChange={(e) => setAction(e.target.value)}
            placeholder="Action description..."
            className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
          />
          <textarea
            rows={2}
            value={dialogue}
            onChange={(e) => setDialogue(e.target.value)}
            placeholder="Key dialogue..."
            className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
          />

          <button
            type="submit"
            disabled={busy}
            className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-lg text-xs font-semibold bg-[#0EA5E9] hover:bg-[#38BDF8] text-[#03131F] disabled:opacity-50 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            {busy ? 'Saving...' : editingId ? 'Update Scene' : 'Add Scene to Breakdown'}
          </button>
        </form>
      </div>

      <div className="lg:col-span-7 space-y-3">
        {scenes.length === 0 ? (
          <div className="rounded-2xl bg-[#111114] border border-dashed border-white/15 p-10 text-center text-xs text-[#8E8E93]">
            No scenes planned yet. Create a scene sheet or import directly from the Screenplay Engine.
          </div>
        ) : (
          scenes.map((s) => (
            <div key={s.id} className="rounded-2xl bg-[#111114] border border-white/10 p-4 space-y-2.5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-wider text-[#0EA5E9]">
                    SC {String(s.sceneNumber).padStart(2, '0')} · {s.intExt}. {s.location || 'TBD'} · {s.timeOfDay} · {s.durationSec}s
                  </p>
                  <h3 className="font-display font-bold text-base text-white">{s.title}</h3>
                </div>
                <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-white/8 text-[#D1D1D6]">
                  {SHOT_TYPE_LABELS[s.shotType]}
                </span>
              </div>

              {s.action && <p className="text-xs text-[#C7C7CC]">{s.action}</p>}
              {s.dialogue && (
                <p className="text-xs font-mono text-[#A1A1A6] bg-[#09090B] rounded-lg px-3 py-2 border border-white/6">
                  {s.dialogue}
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] text-[#8E8E93]">
                <span><strong className="text-white/75">Lens:</strong> {s.lensFraming || '—'}</span>
                <span><strong className="text-white/75">Move:</strong> {s.cameraMovement || '—'}</span>
                <span><strong className="text-white/75">Light:</strong> {s.lighting || '—'}</span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/8">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onSendToContinuity(s)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-[#1A1A20] hover:bg-[#26262F] text-white cursor-pointer"
                  >
                    <Clapperboard className="w-3 h-3 text-[#0EA5E9]" />
                    Continuity
                  </button>
                  <button
                    type="button"
                    onClick={() => onSendToVideoQueue(s)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-[#0EA5E9]/20 hover:bg-[#0EA5E9]/30 text-[#7DD3FC] cursor-pointer"
                  >
                    <Video className="w-3 h-3" />
                    Prep Video Job
                  </button>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => startEdit(s)}
                    className="text-xs font-semibold text-[#C7C7CC] hover:text-white cursor-pointer"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => void filmDb.deleteScene(project.id, s.id).then(onRefresh)}
                    className="text-amber-300 hover:text-amber-200 cursor-pointer"
                    aria-label={`Delete scene ${s.sceneNumber}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
