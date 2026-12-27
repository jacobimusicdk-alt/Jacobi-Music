import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Film,
  Play,
  RotateCcw,
  Scissors,
  ShieldAlert,
  Trash2,
  XCircle,
} from 'lucide-react';
import type {
  FilmProject,
  FilmScene,
  FilmStudioCapabilities,
  FilmVideoJob,
  VideoAspectRatio,
  VideoMode,
  VideoResolution,
} from '../../types/filmStudio';
import { filmDb } from '../../lib/filmStudioDb';
import { filmStudioApi } from '../../lib/filmStudioApi';
import { editorDb } from '../../lib/videoEditorDb';

interface VideoQueuePanelProps {
  project: FilmProject;
  scenes: FilmScene[];
  jobs: FilmVideoJob[];
  capabilities: FilmStudioCapabilities | null;
  initialSceneId?: string;
  token: string;
  onRefresh: () => Promise<void>;
}

export function VideoQueuePanel({
  project,
  scenes,
  jobs,
  capabilities,
  initialSceneId,
  token,
  onRefresh,
}: VideoQueuePanelProps) {
  const providers = capabilities?.providers ?? [];
  const [providerId, setProviderId] = useState(providers[0]?.id || 'google_omni_veo');
  const activeProvider = providers.find((p) => p.id === providerId) ?? providers[0] ?? null;

  const initialScene = scenes.find((s) => s.id === initialSceneId) ?? scenes[0] ?? null;
  const [sceneId, setSceneId] = useState(initialScene?.id || '');
  const [mode, setMode] = useState<VideoMode>('text_to_video');
  const [prompt, setPrompt] = useState(
    initialScene
      ? `${initialScene.intExt}. ${initialScene.location} (${initialScene.timeOfDay}). ${initialScene.action}. Shot: ${initialScene.shotType}, ${initialScene.lensFraming}, ${initialScene.cameraMovement}. Lighting: ${initialScene.lighting}.`
      : ''
  );
  const [continuityPrompt, setContinuityPrompt] = useState(initialScene?.continuityNotes || '');
  const [referenceImageUrl, setReferenceImageUrl] = useState('');
  const [durationSec, setDurationSec] = useState(5);
  const [aspectRatio, setAspectRatio] = useState<VideoAspectRatio>('16:9');
  const [resolution, setResolution] = useState<VideoResolution>('720p');

  const [pendingApprovalJob, setPendingApprovalJob] = useState<FilmVideoJob | null>(null);
  const [runningId, setRunningId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const estimatedCost = Number(
    (durationSec * (activeProvider?.estimatedUsdPerSecond ?? 0.15)).toFixed(2)
  );

  const handleQueueJob = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;
    setError(null);
    setNotice(null);
    const sc = scenes.find((s) => s.id === sceneId);
    try {
      await filmDb.createVideoJob(project.id, {
        sceneId: sc?.id || '',
        sceneNumber: sc?.sceneNumber || 0,
        provider: providerId,
        model: activeProvider?.model || 'gemini-omni-1.2-flash',
        mode,
        prompt: prompt.trim(),
        continuityPrompt: continuityPrompt.trim(),
        referenceImageUrl: referenceImageUrl.trim(),
        durationSec,
        aspectRatio,
        resolution,
        status: 'awaiting_approval',
        attempts: 0,
        errorMessage: '',
        outputUrl: '',
        approved: false,
        estimatedCostUsd: estimatedCost,
      });
      setNotice('Job added to queue awaiting explicit producer approval before paid generation.');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to queue job.');
    }
  };

  const handleExecuteApprovedJob = async (job: FilmVideoJob) => {
    setPendingApprovalJob(null);
    setRunningId(job.id);
    setError(null);
    setNotice(null);
    try {
      await filmDb.updateVideoJob(project.id, job.id, {
        status: 'running',
        attempts: job.attempts + 1,
        errorMessage: '',
      });
      await onRefresh();

      const res = await filmStudioApi.generateVideoClip(
        {
          providerId: job.provider,
          prompt: job.prompt,
          continuityPrompt: job.continuityPrompt,
          mode: job.mode,
          durationSec: job.durationSec,
          aspectRatio: job.aspectRatio,
          resolution: job.resolution,
          referenceImageUrl: job.referenceImageUrl,
          approvedByAdmin: true,
        },
        token
      );

      await filmDb.updateVideoJob(project.id, job.id, {
        status: 'completed',
        outputUrl: res.url,
        errorMessage: '',
      });
      setNotice(`Real clip rendered and stored at ${res.url}`);
      await onRefresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Video provider call failed.';
      await filmDb.updateVideoJob(project.id, job.id, {
        status: 'failed',
        errorMessage: msg.slice(0, 1100),
      });
      setError(msg);
      await onRefresh();
    } finally {
      setRunningId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-[#111114] border border-white/10 p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
              <Film className="w-4 h-4 text-[#0EA5E9]" />
              AI Video Generation Engine
            </h2>
            <p className="text-xs text-[#8E8E93]">
              Real modular provider pipeline (Google Veo / Omni Flash & custom APIs). Jobs require explicit approval and never fake generated clips.
            </p>
          </div>
          {activeProvider && (
            <div className="text-right text-[11px] font-mono">
              <span
                className={
                  activeProvider.configured ? 'text-emerald-300' : 'text-amber-300'
                }
              >
                {activeProvider.configured ? 'Provider Key Present' : 'Unconfigured'}
              </span>
              <p className="text-[#8E8E93]">
                {activeProvider.minDurationSec}–{activeProvider.maxDurationSec}s · ~${activeProvider.estimatedUsdPerSecond}/s
              </p>
            </div>
          )}
        </div>

        <form onSubmit={handleQueueJob} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            <label className="space-y-1 text-[11px] text-[#98989D]">
              <span>Provider</span>
              <select
                value={providerId}
                onChange={(e) => setProviderId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
              >
                {providers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label} ({p.model})
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-[11px] text-[#98989D]">
              <span>Linked Scene</span>
              <select
                value={sceneId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSceneId(id);
                  const sc = scenes.find((x) => x.id === id);
                  if (sc) {
                    setPrompt(
                      `${sc.intExt}. ${sc.location} (${sc.timeOfDay}). ${sc.action}. Shot: ${sc.shotType}, ${sc.lensFraming}, ${sc.cameraMovement}. Lighting: ${sc.lighting}.`
                    );
                    setContinuityPrompt(sc.continuityNotes || '');
                  }
                }}
                className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
              >
                <option value="">Standalone Shot</option>
                {scenes.map((s) => (
                  <option key={s.id} value={s.id}>
                    SC {String(s.sceneNumber).padStart(2, '0')} — {s.title}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-[11px] text-[#98989D]">
              <span>Mode</span>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value as VideoMode)}
                className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
              >
                <option value="text_to_video">Text-to-Video</option>
                <option value="image_to_video">Image-to-Video</option>
                <option value="reference_image">Reference Image</option>
              </select>
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              <label className="space-y-1 text-[11px] text-[#98989D]">
                <span>Sec</span>
                <input
                  type="number"
                  min={activeProvider?.minDurationSec ?? 3}
                  max={activeProvider?.maxDurationSec ?? 15}
                  value={durationSec}
                  onChange={(e) => setDurationSec(Number(e.target.value) || 5)}
                  className="w-full px-2 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
                />
              </label>
              <label className="space-y-1 text-[11px] text-[#98989D]">
                <span>Ratio</span>
                <select
                  value={aspectRatio}
                  onChange={(e) => setAspectRatio(e.target.value as VideoAspectRatio)}
                  className="w-full px-1.5 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
                >
                  <option value="16:9">16:9</option>
                  <option value="9:16">9:16</option>
                </select>
              </label>
              <label className="space-y-1 text-[11px] text-[#98989D]">
                <span>Res</span>
                <select
                  value={resolution}
                  onChange={(e) => setResolution(e.target.value as VideoResolution)}
                  className="w-full px-1.5 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
                >
                  <option value="720p">720p</option>
                  <option value="1080p">1080p</option>
                  <option value="4k">4k</option>
                  <option value="360p">360p</option>
                </select>
              </label>
            </div>
          </div>

          <textarea
            rows={3}
            required
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Cinematic shot prompt: camera, lens, subject action, lighting, atmosphere..."
            className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            <input
              value={continuityPrompt}
              onChange={(e) => setContinuityPrompt(e.target.value)}
              placeholder="Continuity instructions (auto-populated from Continuity Engine)"
              className="px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
            />
            <input
              value={referenceImageUrl}
              onChange={(e) => setReferenceImageUrl(e.target.value)}
              placeholder="Optional reference image path (/uploads/images/...)"
              className="px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
            />
          </div>

          {activeProvider?.note && (
            <p className="text-[11px] text-[#98989D] flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              {activeProvider.note}
            </p>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-500/35 text-xs text-amber-200">{error}</div>
          )}
          {notice && (
            <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-xs text-emerald-200">
              {notice}
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-1">
            <span className="text-xs font-mono text-[#A1A1A6]">
              Est. cost per render: <strong className="text-white">${estimatedCost.toFixed(2)}</strong>
            </span>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#0EA5E9] hover:bg-[#38BDF8] text-[#03131F] cursor-pointer"
            >
              Add to Approval Queue
            </button>
          </div>
        </form>
      </div>

      {/* Explicit Approval Modal */}
      {pendingApprovalJob && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-2xl bg-[#141418] border border-amber-400/40 p-6 space-y-4 shadow-2xl">
            <div className="flex items-start gap-3">
              <ShieldAlert className="w-6 h-6 text-amber-400 shrink-0" />
              <div>
                <h3 className="font-display font-bold text-white text-base">
                  Approve Paid Video Generation
                </h3>
                <p className="text-xs text-[#A1A1A6] mt-1">
                  This sends a real render request to <strong>{pendingApprovalJob.provider}</strong> ({pendingApprovalJob.model}) for a{' '}
                  <strong>{pendingApprovalJob.durationSec}s</strong> {pendingApprovalJob.resolution} clip. Estimated cost:{' '}
                  <strong>${pendingApprovalJob.estimatedCostUsd.toFixed(2)}</strong>.
                </p>
              </div>
            </div>
            <p className="text-[11px] font-mono bg-[#09090B] p-3 rounded-lg border border-white/8 text-[#D1D1D6] line-clamp-4">
              {pendingApprovalJob.prompt}
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingApprovalJob(null)}
                className="px-3.5 py-2 rounded-lg text-xs text-[#A1A1A6] hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleExecuteApprovedJob(pendingApprovalJob)}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#0EA5E9] hover:bg-[#38BDF8] text-[#03131F] cursor-pointer"
              >
                Approve & Render Now
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {jobs.length === 0 ? (
          <div className="md:col-span-2 rounded-2xl bg-[#111114] border border-dashed border-white/15 p-8 text-center text-xs text-[#8E8E93]">
            No video jobs queued yet.
          </div>
        ) : (
          jobs.map((job) => (
            <div key={job.id} className="rounded-2xl bg-[#111114] border border-white/10 p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-wider text-[#0EA5E9]">
                    SC {String(job.sceneNumber || 0).padStart(2, '0')} · {job.model} · {job.durationSec}s · {job.resolution}
                  </p>
                  <p className="text-xs text-[#8E8E93]">
                    Attempts: {job.attempts} · Est. ${job.estimatedCostUsd.toFixed(2)}
                  </p>
                </div>
                <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-white/8 text-white">
                  {runningId === job.id ? 'running' : job.status.replace('_', ' ')}
                </span>
              </div>

              <p className="text-xs text-[#D1D1D6] line-clamp-3">{job.prompt}</p>

              {job.outputUrl && (
                <video
                  src={job.outputUrl}
                  controls
                  className="w-full rounded-xl bg-black aspect-video border border-white/10"
                />
              )}

              {job.errorMessage && (
                <div className="p-2.5 rounded-lg bg-amber-500/12 border border-amber-500/30 text-[11px] text-amber-200">
                  {job.errorMessage}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/8">
                <div className="flex flex-wrap gap-2">
                  {(job.status === 'awaiting_approval' || job.status === 'failed' || job.status === 'rejected') && (
                    <button
                      type="button"
                      disabled={runningId === job.id}
                      onClick={() => setPendingApprovalJob(job)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-[#0EA5E9] hover:bg-[#38BDF8] text-[#03131F] cursor-pointer"
                    >
                      {job.status === 'failed' ? <RotateCcw className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                      {job.status === 'failed' ? 'Retry' : 'Approve & Run'}
                    </button>
                  )}
                  {job.outputUrl && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          void filmDb
                            .updateVideoJob(project.id, job.id, { approved: true, status: 'approved' })
                            .then(onRefresh)
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-emerald-500/20 text-emerald-200 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        Approve Clip
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void filmDb
                            .updateVideoJob(project.id, job.id, { approved: false, status: 'rejected' })
                            .then(onRefresh)
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-white/8 text-[#C7C7CC] cursor-pointer"
                      >
                        <XCircle className="w-3 h-3" />
                        Reject
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void editorDb
                            .createAsset({
                              name: `${project.title} SC${String(job.sceneNumber || 0).padStart(2, '0')} (${job.model})`.slice(0, 160),
                              folder: 'Footage',
                              kind: 'video',
                              source: 'ai_film',
                              url: job.outputUrl,
                              storageUrl: '',
                              mimeType: 'video/mp4',
                              durationSec: job.durationSec || 5,
                              width: 0,
                              height: 0,
                              sizeBytes: 0,
                            })
                            .then(() => setNotice('Clip sent to Video Editor media library (/video-editor).'))
                            .catch((err) => setError(err instanceof Error ? err.message : 'Failed to send to Video Editor.'))
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-white text-black hover:bg-[#E5E5EA] cursor-pointer"
                      >
                        <Scissors className="w-3 h-3" />
                        Send to Editor
                      </button>
                    </>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => void filmDb.deleteVideoJob(project.id, job.id).then(onRefresh)}
                  className="text-amber-300 hover:text-amber-200 cursor-pointer"
                  aria-label="Delete job"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
