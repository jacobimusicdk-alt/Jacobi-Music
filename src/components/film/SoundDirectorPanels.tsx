import { useState } from 'react';
import {
  CheckCircle2,
  Clapperboard,
  Mic,
  Scissors,
  ShieldAlert,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import type {
  AudioAssetCategory,
  DirectorShotItem,
  FilmAudioAsset,
  FilmCharacter,
  FilmDirectorPlan,
  FilmProject,
  FilmScreenplay,
  FilmStudioCapabilities,
} from '../../types/filmStudio';
import { filmDb } from '../../lib/filmStudioDb';
import { filmStudioApi } from '../../lib/filmStudioApi';
import { editorDb } from '../../lib/videoEditorDb';

/* ================= SOUND PRODUCTION STUDIO ================= */

interface SoundStudioPanelProps {
  project: FilmProject;
  assets: FilmAudioAsset[];
  capabilities: FilmStudioCapabilities | null;
  token: string;
  onRefresh: () => Promise<void>;
}

export function SoundStudioPanel({
  project,
  assets,
  capabilities,
  token,
  onRefresh,
}: SoundStudioPanelProps) {
  const [name, setName] = useState('Scene 1 Narration');
  const [category, setCategory] = useState<AudioAssetCategory>('voice_over');
  const [text, setText] = useState('');
  const [voice, setVoice] = useState<'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr'>('Kore');
  const [style, setStyle] = useState('Calm, cinematic film narrator');
  const [ttsModel, setTtsModel] = useState<'gemini-3.8-flash-lite-tts' | 'gemini-3.8-flash-tts'>(
    'gemini-3.8-flash-lite-tts'
  );
  const [licenseNote, setLicenseNote] = useState('Original AI synthesis / licensed studio asset');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleGenerateTts = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await filmStudioApi.generateTtsAudio(
        {
          text: text.trim(),
          voice,
          style: style.trim(),
          model: ttsModel,
          name: name.trim(),
        },
        token
      );
      await filmDb.createAudioAsset(project.id, {
        name: name.trim() || 'AI Voice-Over',
        category,
        source: 'ai_tts',
        url: res.url,
        voice: res.voice,
        transcript: text.trim().slice(0, 2000),
        durationSec: res.durationSec,
        volume: 1,
        startTimeSec: 0,
        licenseNote: licenseNote.trim() || 'Original synthesized audio',
        sceneId: '',
      });
      setText('');
      setNotice(`Generated WAV audio (${res.durationSec}s) and added to Sound Library.`);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'TTS generation failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleUploadAudio = async (file: File) => {
    setBusy(true);
    setError(null);
    try {
      const res = await filmStudioApi.uploadMedia(file, token);
      if (res.kind !== 'audio') {
        setError('Please upload an MP3, WAV, OGG, or WEBM audio file.');
        return;
      }
      await filmDb.createAudioAsset(project.id, {
        name: file.name.slice(0, 120),
        category,
        source: 'upload',
        url: res.url,
        voice: '',
        transcript: '',
        durationSec: 10,
        volume: 0.85,
        startTimeSec: 0,
        licenseNote: licenseNote.trim() || 'Authorized uploaded audio',
        sceneId: '',
      });
      setNotice(`Uploaded ${file.name} into the Sound Library.`);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Audio upload failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-5">
        <form onSubmit={handleGenerateTts} className="rounded-2xl bg-[#111114] border border-white/10 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-white flex items-center gap-2">
              <Mic className="w-4 h-4 text-[#0EA5E9]" />
              Sound Production & AI TTS
            </h2>
            <label className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#1A1A20] border border-white/10 text-[11px] font-semibold text-white cursor-pointer">
              <Upload className="w-3 h-3" />
              <span>Upload Audio</span>
              <input
                type="file"
                accept="audio/mpeg,audio/mp3,audio/wav,audio/ogg,audio/webm"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleUploadAudio(f);
                }}
              />
            </label>
          </div>

          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Asset Name"
            className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
          />

          <div className="grid grid-cols-2 gap-2">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as AudioAssetCategory)}
              className="px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
            >
              <option value="voice_over">Voice-Over</option>
              <option value="dialogue">Dialogue</option>
              <option value="sfx">Sound Effect (SFX)</option>
              <option value="music">Background Music</option>
            </select>
            <select
              value={voice}
              onChange={(e) => setVoice(e.target.value as typeof voice)}
              className="px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
            >
              {(capabilities?.ttsVoices ?? ['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr']).map((v) => (
                <option key={v} value={v}>
                  Voice: {v}
                </option>
              ))}
            </select>
          </div>

          <select
            value={ttsModel}
            onChange={(e) => setTtsModel(e.target.value as typeof ttsModel)}
            className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
          >
            <option value="gemini-3.8-flash-lite-tts">Gemini 3.8 Flash Lite TTS (Narration)</option>
            <option value="gemini-3.8-flash-tts">Gemini 3.8 Flash TTS (Acting/Dialogue)</option>
          </select>

          <input
            value={style}
            onChange={(e) => setStyle(e.target.value)}
            placeholder="Delivery direction (e.g. hushed, urgent, warm radio host)"
            className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
          />

          <textarea
            rows={4}
            required
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Dialogue or voice-over script to synthesize..."
            className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
          />

          <input
            value={licenseNote}
            onChange={(e) => setLicenseNote(e.target.value)}
            placeholder="License / authorization note"
            className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
          />

          {error && (
            <div className="p-2.5 rounded-lg bg-amber-500/15 border border-amber-500/35 text-xs text-amber-200">{error}</div>
          )}
          {notice && (
            <div className="p-2.5 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-xs text-emerald-200">{notice}</div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-lg text-xs font-semibold bg-[#0EA5E9] hover:bg-[#38BDF8] text-[#03131F] disabled:opacity-50 cursor-pointer"
          >
            <Volume2 className="w-3.5 h-3.5" />
            {busy ? 'Synthesizing...' : 'Generate AI Dialogue / Voice-Over'}
          </button>
        </form>
      </div>

      <div className="lg:col-span-7 space-y-3">
        {assets.length === 0 ? (
          <div className="rounded-2xl bg-[#111114] border border-dashed border-white/15 p-8 text-center text-xs text-[#8E8E93]">
            No audio assets yet. Generate AI voice-overs or upload licensed music and SFX.
          </div>
        ) : (
          assets.map((a) => (
            <div key={a.id} className="rounded-2xl bg-[#111114] border border-white/10 p-4 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-wider text-emerald-400">
                    {a.category.replace('_', ' ')} · {a.source} · {a.durationSec}s
                  </p>
                  <h3 className="font-display font-bold text-sm text-white">{a.name}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => void filmDb.deleteAudioAsset(project.id, a.id).then(onRefresh)}
                  className="text-amber-300 hover:text-amber-200 cursor-pointer"
                  aria-label={`Delete ${a.name}`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              {a.url && <audio src={a.url} controls className="w-full h-9" />}
              {a.transcript && <p className="text-xs text-[#A1A1A6] italic">“{a.transcript}”</p>}
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#8E8E93]">
                <span>{a.licenseNote}</span>
                <div className="flex items-center gap-3">
                  {a.url && (
                    <button
                      type="button"
                      onClick={() =>
                        void editorDb
                          .createAsset({
                            name: `${a.name}`.slice(0, 160),
                            folder: a.category === 'music' ? 'Music' : a.category === 'sfx' ? 'SFX' : 'Dialogue',
                            kind: 'audio',
                            source: 'ai_film',
                            url: a.url,
                            storageUrl: '',
                            mimeType: 'audio/mpeg',
                            durationSec: a.durationSec || 5,
                            width: 0,
                            height: 0,
                            sizeBytes: 0,
                          })
                          .then(() => setNotice(`"${a.name}" sent to Video Editor media library (/video-editor).`))
                          .catch((err) => setError(err instanceof Error ? err.message : 'Failed to send audio to editor.'))
                      }
                      className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white text-black hover:bg-[#E5E5EA] text-[10px] font-semibold cursor-pointer"
                    >
                      <Scissors className="w-3 h-3" /> Send to Editor
                    </button>
                  )}
                  <label className="flex items-center gap-1.5">
                    Mix Vol
                    <input
                      type="range"
                      min={0}
                      max={1.5}
                      step={0.05}
                      defaultValue={a.volume}
                      onMouseUp={(e) =>
                        void filmDb.updateAudioAsset(project.id, a.id, {
                          volume: Number((e.target as HTMLInputElement).value),
                        })
                      }
                      className="w-20"
                    />
                  </label>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

/* ================= AI FILM DIRECTOR ================= */

interface AiDirectorPanelProps {
  project: FilmProject;
  screenplays: FilmScreenplay[];
  characters: FilmCharacter[];
  plans: FilmDirectorPlan[];
  capabilities: FilmStudioCapabilities | null;
  token: string;
  onRefresh: () => Promise<void>;
  onJumpToQueue: () => void;
}

export function AiDirectorPanel({
  project,
  screenplays,
  characters,
  plans,
  capabilities,
  token,
  onRefresh,
  onJumpToQueue,
}: AiDirectorPanelProps) {
  const [maxShots, setMaxShots] = useState(6);
  const [providerId, setProviderId] = useState(capabilities?.providers[0]?.id || 'google_omni_veo');
  const [planning, setPlanning] = useState(false);
  const [dispatchingId, setDispatchingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const activeScript = screenplays[0] ?? null;

  const handlePlan = async () => {
    if (!activeScript?.content?.trim()) {
      setError('Write or save a screenplay first so the AI Director can break it down.');
      return;
    }
    setPlanning(true);
    setError(null);
    setNotice(null);
    try {
      const plan = await filmStudioApi.createDirectorPlan(
        {
          projectTitle: project.title,
          visualStyle: project.visualStyle,
          screenplay: activeScript.content,
          characters: characters.map((c) => ({
            name: c.name,
            role: c.role,
            clothing: c.clothing,
            facialTraits: c.facialTraits,
            physicalAppearance: c.physicalAppearance,
          })),
          providerId,
          maxShots,
        },
        token
      );

      await filmDb.createDirectorPlan(project.id, {
        screenplayId: activeScript.id,
        summary: String(plan.summary || '').slice(0, 2000),
        toneNotes: String(plan.toneNotes || '').slice(0, 1500),
        shotsJson: JSON.stringify(plan.shots || []).slice(0, 60000),
        continuityChecklist: String(plan.continuityChecklist || '').slice(0, 3000),
        estimatedJobs: Number(plan.estimatedJobs) || 0,
        estimatedCostUsd: Number(plan.estimatedCostUsd) || 0,
        status: 'awaiting_approval',
        approvalNote: 'Awaiting producer sign-off before queueing video generation jobs.',
      });
      setNotice(
        `Director's Plan created with ${plan.estimatedJobs} shots (est. $${plan.estimatedCostUsd.toFixed(2)}). Review and approve below.`
      );
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI Director planning failed.');
    } finally {
      setPlanning(false);
    }
  };

  const handleApproveAndQueue = async (plan: FilmDirectorPlan) => {
    setDispatchingId(plan.id);
    setError(null);
    setNotice(null);
    try {
      const shots = JSON.parse(plan.shotsJson || '[]') as DirectorShotItem[];
      const provider = capabilities?.providers.find((p) => p.id === providerId);
      for (const shot of shots) {
        await filmDb.createVideoJob(project.id, {
          sceneId: '',
          sceneNumber: shot.sceneNumber || 1,
          provider: providerId,
          model: provider?.model || 'gemini-omni-1.2-flash',
          mode: 'text_to_video',
          prompt: shot.cinematicPrompt.slice(0, 4000),
          continuityPrompt: shot.continuityInstructions.slice(0, 4000),
          referenceImageUrl: '',
          durationSec: Math.max(3, Math.min(15, shot.durationSec || 5)),
          aspectRatio: '16:9',
          resolution: '720p',
          status: 'awaiting_approval',
          attempts: 0,
          errorMessage: '',
          outputUrl: '',
          approved: false,
          estimatedCostUsd: shot.estimatedCostUsd || 0.75,
        });
      }
      await filmDb.updateDirectorPlan(project.id, plan.id, {
        status: 'dispatched',
        approvalNote: `Approved and queued ${shots.length} jobs into Video Queue (each still gated before paid API execution).`,
      });
      setNotice(`Dispatched ${shots.length} shots to Video Queue for final render approval.`);
      await onRefresh();
      onJumpToQueue();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to queue director shots.');
    } finally {
      setDispatchingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-[#111114] border border-white/10 p-5 space-y-3">
        <div>
          <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
            <Clapperboard className="w-4 h-4 text-[#0EA5E9]" />
            AI Film Director
          </h2>
          <p className="text-xs text-[#8E8E93]">
            Reads your screenplay and character bible, builds a complete shot list with cinematic prompts and continuity rules, and requires explicit producer approval before submitting any costly video jobs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={providerId}
            onChange={(e) => setProviderId(e.target.value)}
            className="px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
          >
            {(capabilities?.providers ?? []).map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
          <label className="flex items-center gap-2 text-xs text-[#A1A1A6]">
            <span>Max Shots</span>
            <input
              type="number"
              min={1}
              max={24}
              value={maxShots}
              onChange={(e) => setMaxShots(Math.max(1, Math.min(24, Number(e.target.value) || 6)))}
              className="w-16 px-2 py-1.5 rounded-lg bg-[#09090B] border border-white/10 text-white"
            />
          </label>
          <button
            type="button"
            disabled={planning}
            onClick={() => void handlePlan()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#0EA5E9] hover:bg-[#38BDF8] text-[#03131F] disabled:opacity-50 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {planning ? 'Directing Shot List...' : 'Generate Director Plan'}
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-500/35 text-xs text-amber-200">{error}</div>
        )}
        {notice && (
          <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-xs text-emerald-200">{notice}</div>
        )}
      </div>

      <div className="space-y-4">
        {plans.length === 0 ? (
          <div className="rounded-2xl bg-[#111114] border border-dashed border-white/15 p-8 text-center text-xs text-[#8E8E93]">
            No director plans generated yet.
          </div>
        ) : (
          plans.map((plan) => {
            let shots: DirectorShotItem[] = [];
            try {
              shots = JSON.parse(plan.shotsJson || '[]') as DirectorShotItem[];
            } catch {
              shots = [];
            }
            return (
              <div key={plan.id} className="rounded-2xl bg-[#111114] border border-white/10 p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/8 pb-3">
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-wider text-[#0EA5E9]">
                      {plan.status.replace('_', ' ')} · {plan.estimatedJobs} shots · Est. ${plan.estimatedCostUsd.toFixed(2)}
                    </p>
                    <p className="text-sm font-semibold text-white mt-1">{plan.summary}</p>
                  </div>
                  {plan.status === 'awaiting_approval' && (
                    <button
                      type="button"
                      disabled={dispatchingId === plan.id}
                      onClick={() => void handleApproveAndQueue(plan)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-black cursor-pointer"
                    >
                      <ShieldAlert className="w-3.5 h-3.5" />
                      {dispatchingId === plan.id ? 'Queueing...' : 'Approve & Queue Shots'}
                    </button>
                  )}
                  {plan.status === 'dispatched' && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-300">
                      <CheckCircle2 className="w-4 h-4" />
                      Dispatched
                    </span>
                  )}
                </div>

                {plan.toneNotes && (
                  <p className="text-xs text-[#C7C7CC]">
                    <strong className="text-white">Tone & Visual Direction:</strong> {plan.toneNotes}
                  </p>
                )}
                {plan.continuityChecklist && (
                  <p className="text-xs text-[#A1A1A6] bg-[#09090B] p-3 rounded-xl border border-white/8">
                    <strong className="text-white/90">Continuity Checklist:</strong> {plan.continuityChecklist}
                  </p>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {shots.map((shot) => (
                    <div key={shot.shotNumber} className="rounded-xl bg-[#09090B] border border-white/8 p-3.5 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[10px] text-[#0EA5E9]">
                          SHOT {String(shot.shotNumber).padStart(2, '0')} · SC {shot.sceneNumber} · {shot.durationSec}s
                        </span>
                        <span className="font-mono text-[10px] text-[#8E8E93]">${shot.estimatedCostUsd.toFixed(2)}</span>
                      </div>
                      <p className="font-semibold text-white">{shot.title}</p>
                      <p className="text-[#8E8E93]">
                        {shot.shotType} · {shot.lensFraming} · {shot.cameraMovement}
                      </p>
                      <p className="text-[#D1D1D6]">{shot.cinematicPrompt}</p>
                      {shot.continuityInstructions && (
                        <p className="text-[11px] text-[#98989D] border-t border-white/6 pt-1.5">
                          Continuity: {shot.continuityInstructions}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
