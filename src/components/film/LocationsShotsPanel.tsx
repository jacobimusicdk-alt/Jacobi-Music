import { useState } from 'react';
import { Camera, Copy, MapPin, Plus, Trash2, Upload } from 'lucide-react';
import {
  SHOT_TYPE_LABELS,
  type FilmCharacter,
  type FilmLocation,
  type FilmProject,
  type FilmScene,
  type FilmShot,
  type IntExtType,
  type ShotSource,
  type ShotStatus,
  type ShotType,
  type TimeOfDayType,
} from '../../types/filmStudio';
import { filmDb } from '../../lib/filmStudioDb';
import { filmStudioApi } from '../../lib/filmStudioApi';

interface LocationsShotsPanelProps {
  project: FilmProject;
  scenes: FilmScene[];
  characters: FilmCharacter[];
  locations: FilmLocation[];
  shots: FilmShot[];
  token: string;
  onRefresh: () => Promise<void>;
}

export function LocationsShotsPanel({
  project,
  scenes,
  characters,
  locations,
  shots,
  token,
  onRefresh,
}: LocationsShotsPanelProps) {
  const [subTab, setSubTab] = useState<'locations' | 'shots'>('locations');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Location form
  const [locName, setLocName] = useState('');
  const [intExt, setIntExt] = useState<IntExtType>('INT');
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDayType>('NIGHT');
  const [locDesc, setLocDesc] = useState('');
  const [lightingNotes, setLightingNotes] = useState('');
  const [atmosphere, setAtmosphere] = useState('');
  const [refUrl, setRefUrl] = useState('');
  const [uploadingRef, setUploadingRef] = useState(false);

  // Shot form
  const [sceneId, setSceneId] = useState(scenes[0]?.id || '');
  const [shotNumber, setShotNumber] = useState(shots.length + 1);
  const [shotTitle, setShotTitle] = useState('');
  const [shotType, setShotType] = useState<ShotType>('medium');
  const [locationId, setLocationId] = useState('');
  const [characterNames, setCharacterNames] = useState('');
  const [cameraMovement, setCameraMovement] = useState('');
  const [lensFraming, setLensFraming] = useState('35mm anamorphic');
  const [prompt, setPrompt] = useState('');
  const [durationSec, setDurationSec] = useState(5);
  const [source, setSource] = useState<ShotSource>('google_flow');
  const [clipUrl, setClipUrl] = useState('');

  const handleUploadLocationRef = async (file: File) => {
    setUploadingRef(true);
    setError(null);
    try {
      const up = await filmStudioApi.uploadMedia(file, token);
      setRefUrl(up.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reference image upload failed.');
    } finally {
      setUploadingRef(false);
    }
  };

  const handleCreateLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!locName.trim()) return;
    setError(null);
    try {
      await filmDb.createLocation(project.id, {
        name: locName.trim(),
        intExt,
        timeOfDay,
        description: locDesc.trim(),
        lightingNotes: lightingNotes.trim(),
        atmosphere: atmosphere.trim(),
        referenceImageUrl: refUrl.trim(),
      });
      setLocName('');
      setLocDesc('');
      setLightingNotes('');
      setAtmosphere('');
      setRefUrl('');
      setNotice('Location saved to production database.');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save location.');
    }
  };

  const handleCreateShot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shotTitle.trim()) return;
    setError(null);
    const sc = scenes.find((s) => s.id === sceneId);
    try {
      await filmDb.createShot(project.id, {
        sceneId: sc?.id || '',
        sceneNumber: sc?.sceneNumber || 0,
        shotNumber: Math.max(1, Number(shotNumber) || 1),
        title: shotTitle.trim(),
        shotType,
        locationId,
        characterNames: characterNames.trim(),
        cameraMovement: cameraMovement.trim(),
        lensFraming: lensFraming.trim(),
        prompt: prompt.trim(),
        durationSec: Math.max(0.5, Number(durationSec) || 5),
        source,
        clipUrl: clipUrl.trim(),
        status: 'planned',
      });
      setShotTitle('');
      setPrompt('');
      setClipUrl('');
      setShotNumber((n) => n + 1);
      setNotice('Shot added to production database.');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create shot.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setSubTab('locations')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
            subTab === 'locations'
              ? 'bg-white text-black'
              : 'bg-[#121216] border border-white/10 text-[#A1A1AA] hover:text-white'
          }`}
        >
          <MapPin className="w-3.5 h-3.5" /> Locations ({locations.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('shots')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
            subTab === 'shots'
              ? 'bg-white text-black'
              : 'bg-[#121216] border border-white/10 text-[#A1A1AA] hover:text-white'
          }`}
        >
          <Camera className="w-3.5 h-3.5" /> Shot List & Prompts ({shots.length})
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-500/35 text-xs text-amber-200">{error}</div>
      )}
      {notice && (
        <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-xs text-emerald-200">{notice}</div>
      )}

      {subTab === 'locations' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleCreateLocation}
            className="lg:col-span-5 rounded-2xl bg-[#111114] border border-white/10 p-5 space-y-3 h-fit"
          >
            <h3 className="font-display text-sm font-bold text-white flex items-center gap-2">
              <MapPin className="w-4 h-4 text-[#0EA5E9]" /> New Production Location
            </h3>
            <input
              required
              value={locName}
              onChange={(e) => setLocName(e.target.value)}
              placeholder="Location name (e.g. Copenhagen Harbor Rooftop)"
              className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={intExt}
                onChange={(e) => setIntExt(e.target.value as IntExtType)}
                className="px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
              >
                <option value="INT">INT</option>
                <option value="EXT">EXT</option>
                <option value="INT/EXT">INT/EXT</option>
              </select>
              <select
                value={timeOfDay}
                onChange={(e) => setTimeOfDay(e.target.value as TimeOfDayType)}
                className="px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
              >
                <option value="DAWN">DAWN</option>
                <option value="DAY">DAY</option>
                <option value="DUSK">DUSK</option>
                <option value="NIGHT">NIGHT</option>
                <option value="MAGIC_HOUR">MAGIC HOUR</option>
                <option value="CONTINUOUS">CONTINUOUS</option>
              </select>
            </div>
            <textarea
              rows={2}
              value={locDesc}
              onChange={(e) => setLocDesc(e.target.value)}
              placeholder="Architectural & visual description..."
              className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
            />
            <input
              value={lightingNotes}
              onChange={(e) => setLightingNotes(e.target.value)}
              placeholder="Lighting setup (e.g. sodium streetlamps, cyan rim light)"
              className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
            />
            <input
              value={atmosphere}
              onChange={(e) => setAtmosphere(e.target.value)}
              placeholder="Atmosphere (e.g. light rain, haze, wind)"
              className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
            />
            <div className="flex gap-2">
              <input
                value={refUrl}
                onChange={(e) => setRefUrl(e.target.value)}
                placeholder="Reference image URL or upload →"
                className="flex-1 px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
              />
              <label className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-[#1A1A20] border border-white/10 text-xs text-white cursor-pointer shrink-0">
                <Upload className="w-3.5 h-3.5" />
                <span>{uploadingRef ? '...' : 'Upload'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleUploadLocationRef(f);
                  }}
                />
              </label>
            </div>
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-[#0EA5E9] hover:bg-[#38BDF8] text-[#03131F] text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Save Location
            </button>
          </form>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4 content-start">
            {locations.length === 0 ? (
              <div className="sm:col-span-2 rounded-2xl bg-[#111114] border border-dashed border-white/15 p-10 text-center text-xs text-[#8E8E93]">
                No production locations added yet.
              </div>
            ) : (
              locations.map((loc) => (
                <div key={loc.id} className="rounded-2xl bg-[#111114] border border-white/10 overflow-hidden flex flex-col">
                  {loc.referenceImageUrl && (
                    <img src={loc.referenceImageUrl} alt={loc.name} className="w-full h-36 object-cover bg-black" />
                  )}
                  <div className="p-4 space-y-2 flex-1 flex flex-col">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-mono text-[10px] uppercase text-[#0EA5E9]">
                          {loc.intExt} · {loc.timeOfDay}
                        </p>
                        <h4 className="font-display font-bold text-sm text-white">{loc.name}</h4>
                      </div>
                      <button
                        type="button"
                        onClick={() => void filmDb.deleteLocation(project.id, loc.id).then(onRefresh)}
                        className="text-amber-300 hover:text-amber-200 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {loc.description && <p className="text-xs text-[#D1D1D6]">{loc.description}</p>}
                    {loc.lightingNotes && (
                      <p className="text-[11px] text-[#98989D]">Lighting: {loc.lightingNotes}</p>
                    )}
                    {loc.atmosphere && (
                      <p className="text-[11px] text-[#98989D]">Atmosphere: {loc.atmosphere}</p>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleCreateShot}
            className="lg:col-span-5 rounded-2xl bg-[#111114] border border-white/10 p-5 space-y-3 h-fit"
          >
            <h3 className="font-display text-sm font-bold text-white flex items-center gap-2">
              <Camera className="w-4 h-4 text-[#0EA5E9]" /> Add Shot & Video Prompt
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={sceneId}
                onChange={(e) => setSceneId(e.target.value)}
                className="px-2.5 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
              >
                <option value="">No scene</option>
                {scenes.map((sc) => (
                  <option key={sc.id} value={sc.id}>
                    SC {sc.sceneNumber}: {sc.title}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={1}
                value={shotNumber}
                onChange={(e) => setShotNumber(Number(e.target.value) || 1)}
                placeholder="Shot #"
                className="px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
              />
            </div>
            <input
              required
              value={shotTitle}
              onChange={(e) => setShotTitle(e.target.value)}
              placeholder="Shot title (e.g. Reveal over neon street)"
              className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={shotType}
                onChange={(e) => setShotType(e.target.value as ShotType)}
                className="px-2.5 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
              >
                {Object.entries(SHOT_TYPE_LABELS).map(([k, lbl]) => (
                  <option key={k} value={k}>
                    {lbl}
                  </option>
                ))}
              </select>
              <select
                value={locationId}
                onChange={(e) => setLocationId(e.target.value)}
                className="px-2.5 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
              >
                <option value="">Select location</option>
                {locations.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
            </div>
            <input
              value={characterNames}
              onChange={(e) => setCharacterNames(e.target.value)}
              placeholder={`Characters (${characters.map((c) => c.name).slice(0, 3).join(', ') || 'names'})`}
              className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                value={cameraMovement}
                onChange={(e) => setCameraMovement(e.target.value)}
                placeholder="Movement (dolly in, pan)"
                className="px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
              />
              <input
                value={lensFraming}
                onChange={(e) => setLensFraming(e.target.value)}
                placeholder="Lens (35mm, 85mm)"
                className="px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={source}
                onChange={(e) => setSource(e.target.value as ShotSource)}
                className="px-2.5 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
              >
                <option value="google_flow">Google Flow</option>
                <option value="google_veo">Google Veo API</option>
                <option value="upload">Manual Upload</option>
                <option value="planned">Planned</option>
              </select>
              <input
                type="number"
                min={1}
                max={60}
                step={0.5}
                value={durationSec}
                onChange={(e) => setDurationSec(Number(e.target.value) || 5)}
                placeholder="Sec"
                className="px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
              />
            </div>
            <textarea
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Video prompt for Google Flow or Veo..."
              className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
            />
            <input
              value={clipUrl}
              onChange={(e) => setClipUrl(e.target.value)}
              placeholder="Optional linked clip URL (/uploads/videos/...)"
              className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
            />
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-[#0EA5E9] hover:bg-[#38BDF8] text-[#03131F] text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add Shot
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {shots.length === 0 ? (
              <div className="rounded-2xl bg-[#111114] border border-dashed border-white/15 p-10 text-center text-xs text-[#8E8E93]">
                No shots logged yet. Break scenes into shots and copy prompts into Google Flow or Veo.
              </div>
            ) : (
              shots.map((shot) => {
                const loc = locations.find((l) => l.id === shot.locationId);
                return (
                  <div key={shot.id} className="rounded-2xl bg-[#111114] border border-white/10 p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-mono text-[10px] uppercase text-[#0EA5E9]">
                          SC {String(shot.sceneNumber).padStart(2, '0')} · SHOT {String(shot.shotNumber).padStart(2, '0')} ·{' '}
                          {SHOT_TYPE_LABELS[shot.shotType]} · {shot.durationSec}s · {shot.source.replace('_', ' ')}
                        </p>
                        <h4 className="font-display text-sm font-bold text-white">{shot.title}</h4>
                        <p className="text-[11px] text-[#98989D]">
                          {loc ? `${loc.name} · ` : ''}
                          {shot.lensFraming}
                          {shot.cameraMovement ? ` · ${shot.cameraMovement}` : ''}
                          {shot.characterNames ? ` · ${shot.characterNames}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <select
                          aria-label="Shot status"
                          value={shot.status}
                          onChange={(e) =>
                            void filmDb
                              .updateShot(project.id, shot.id, { status: e.target.value as ShotStatus })
                              .then(onRefresh)
                          }
                          className="px-2 py-1 rounded bg-[#09090B] border border-white/10 text-[10px] uppercase text-white"
                        >
                          <option value="planned">Planned</option>
                          <option value="in_progress">In Progress</option>
                          <option value="review">Review</option>
                          <option value="approved">Approved</option>
                          <option value="rejected">Rejected</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => void filmDb.deleteShot(project.id, shot.id).then(onRefresh)}
                          className="text-amber-300 hover:text-amber-200 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    {shot.prompt && (
                      <div className="p-2.5 rounded-lg bg-[#09090B] border border-white/[0.07] flex items-start justify-between gap-2">
                        <p className="text-xs text-[#D1D1D6] flex-1">{shot.prompt}</p>
                        <button
                          type="button"
                          onClick={() => {
                            void navigator.clipboard?.writeText(shot.prompt);
                            setNotice(`Copied prompt for Shot ${shot.shotNumber}.`);
                          }}
                          className="inline-flex items-center gap-1 text-[10px] text-[#C7C7CC] hover:text-white shrink-0 cursor-pointer"
                        >
                          <Copy className="w-3 h-3" /> Copy
                        </button>
                      </div>
                    )}
                    {shot.clipUrl && (
                      <video src={shot.clipUrl} controls className="w-full max-h-48 rounded-lg bg-black border border-white/10" />
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
