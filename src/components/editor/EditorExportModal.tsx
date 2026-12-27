import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Cloud,
  Download,
  Film,
  Loader2,
  StopCircle,
  X,
} from 'lucide-react';
import { videoEditorApi } from '../../lib/videoEditorApi';
import { editorDb, uploadAssetToFirebaseStorage } from '../../lib/videoEditorDb';
import type {
  EditorCapabilities,
  EditorFps,
  EditorRenderJobDoc,
  EditorResolution,
  EditorTimelineState,
  ServerRenderJobStatus,
} from '../../types/videoEditor';

interface EditorExportModalProps {
  open: boolean;
  token: string;
  projectId: string | null;
  projectTitle: string;
  timeline: EditorTimelineState;
  defaultResolution: EditorResolution;
  defaultFps: EditorFps;
  capabilities: EditorCapabilities | null;
  onClose: () => void;
  onExportComplete: () => void;
}

function formatBytes(bytes: number): string {
  if (!bytes) return '';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const EditorExportModal: React.FC<EditorExportModalProps> = ({
  open,
  token,
  projectId,
  projectTitle,
  timeline,
  defaultResolution,
  defaultFps,
  capabilities,
  onClose,
  onExportComplete,
}) => {
  const [resolution, setResolution] = useState<EditorResolution>(defaultResolution);
  const [fps, setFps] = useState<EditorFps>(defaultFps);
  const [activeJob, setActiveJob] = useState<ServerRenderJobStatus | null>(null);
  const [activeDocId, setActiveDocId] = useState<string | null>(null);
  const [history, setHistory] = useState<EditorRenderJobDoc[]>([]);
  const [starting, setStarting] = useState(false);
  const [uploadingCloud, setUploadingCloud] = useState(false);
  const [cloudUrl, setCloudUrl] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setResolution(defaultResolution);
    setFps(defaultFps);
    setError(null);
    void editorDb
      .listRenderJobs()
      .then((rows) => {
        setHistory(rows.sort((a, b) => (b.serverJobId || '').localeCompare(a.serverJobId || '')));
      })
      .catch(() => {});
  }, [open, defaultResolution, defaultFps]);

  // Poll live FFmpeg render job progress
  useEffect(() => {
    if (!activeJob) return;
    if (activeJob.status !== 'queued' && activeJob.status !== 'rendering') return;

    const timer = window.setInterval(async () => {
      try {
        const updated = await videoEditorApi.getRenderJob(activeJob.id, token);
        setActiveJob(updated);
        if (activeDocId) {
          await editorDb
            .updateRenderJob(activeDocId, {
              status: updated.status,
              progress: updated.progress,
              stage: updated.stage,
              outputUrl: updated.outputUrl,
              sizeBytes: updated.sizeBytes,
              errorMessage: updated.errorMessage,
            })
            .catch(() => {});
        }
        if (updated.status === 'completed') {
          onExportComplete();
          void editorDb.listRenderJobs().then(setHistory).catch(() => {});
        } else if (updated.status === 'failed') {
          setError(updated.errorMessage || 'Render failed.');
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Lost connection to render worker.');
      }
    }, 900);

    return () => window.clearInterval(timer);
  }, [activeJob, activeDocId, token, onExportComplete]);

  if (!open) return null;

  const handleStartExport = async () => {
    setError(null);
    setCloudUrl('');
    if (
      timeline.videoClips.length === 0 &&
      timeline.audioClips.length === 0 &&
      timeline.textOverlays.length === 0
    ) {
      setError('Timeline is empty. Add at least one clip before exporting.');
      return;
    }

    setStarting(true);
    try {
      const serverJob = await videoEditorApi.startRender(
        {
          projectTitle: projectTitle || 'Jacobi Export',
          resolution,
          fps,
          timeline,
        },
        token
      );
      setActiveJob(serverJob);
      try {
        const doc = await editorDb.createRenderJob({
          projectId: projectId || 'unsaved',
          projectTitle: projectTitle || 'Jacobi Export',
          serverJobId: serverJob.id,
          status: serverJob.status,
          progress: serverJob.progress,
          stage: serverJob.stage,
          resolution,
          fps,
          outputUrl: '',
          storageUrl: '',
          sizeBytes: 0,
          errorMessage: '',
        });
        setActiveDocId(doc.id);
      } catch {
        setActiveDocId(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start render job.');
    } finally {
      setStarting(false);
    }
  };

  const handleCancel = async () => {
    if (!activeJob) return;
    try {
      const updated = await videoEditorApi.cancelRenderJob(activeJob.id, token);
      setActiveJob(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Cancel failed.');
    }
  };

  const handleUploadRenderedToFirebase = async () => {
    if (!activeJob?.outputUrl) return;
    setUploadingCloud(true);
    setError(null);
    try {
      const filename = activeJob.outputUrl.split('/').pop() || 'export.mp4';
      const url = await uploadAssetToFirebaseStorage(activeJob.outputUrl, filename);
      setCloudUrl(url);
      if (activeDocId) {
        await editorDb.updateRenderJob(activeDocId, { storageUrl: url }).catch(() => {});
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Firebase Storage upload failed.');
    } finally {
      setUploadingCloud(false);
    }
  };

  const isRendering = activeJob?.status === 'queued' || activeJob?.status === 'rendering';

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-2xl bg-[#101014] border border-white/15 rounded-xl overflow-hidden flex flex-col max-h-[88vh]">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
          <div className="flex items-center gap-2">
            <Film className="w-4 h-4 text-white" />
            <div>
              <h2 className="text-sm font-semibold text-white">Export Video · H.264 MP4</h2>
              <p className="text-[11px] text-[#8E8E93]">
                {capabilities?.ffmpegAvailable
                  ? `Server FFmpeg ready · libx264 + AAC`
                  : 'Checking server encoder...'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/10 text-[#A1A1AA] hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5">
          {/* Format Settings */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-[11px] font-medium text-[#A1A1AA]">Resolution</span>
              <select
                disabled={isRendering}
                value={resolution}
                onChange={(e) => setResolution(e.target.value as EditorResolution)}
                className="w-full px-3 py-2 rounded-lg bg-[#17171D] border border-white/10 text-xs text-white"
              >
                <option value="1280x720">HD 720p · 1280×720</option>
                <option value="1920x1080">Full HD 1080p · 1920×1080</option>
                <option value="3840x2160">4K UHD · 3840×2160</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-[11px] font-medium text-[#A1A1AA]">Frame Rate</span>
              <select
                disabled={isRendering}
                value={fps}
                onChange={(e) => setFps(Number(e.target.value) as EditorFps)}
                className="w-full px-3 py-2 rounded-lg bg-[#17171D] border border-white/10 text-xs text-white"
              >
                <option value={24}>24 FPS</option>
                <option value={25}>25 FPS</option>
                <option value={30}>30 FPS</option>
                <option value={60}>60 FPS</option>
              </select>
            </label>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-start gap-2 text-xs text-amber-200">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
              <span className="break-words">{error}</span>
            </div>
          )}

          {/* Active Render Status */}
          {activeJob && (
            <div className="p-4 rounded-xl bg-[#15151B] border border-white/10 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  {isRendering ? (
                    <Loader2 className="w-4 h-4 text-white animate-spin" />
                  ) : activeJob.status === 'completed' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-amber-400" />
                  )}
                  <span className="text-xs font-semibold text-white">{activeJob.stage}</span>
                </div>
                <span className="font-mono text-xs text-[#D1D1D6] tabular-nums">
                  {activeJob.progress}%
                </span>
              </div>

              <div className="w-full h-2 rounded-full bg-black overflow-hidden border border-white/[0.06]">
                <div
                  className={`h-full transition-all duration-300 ${
                    activeJob.status === 'completed'
                      ? 'bg-emerald-400'
                      : activeJob.status === 'failed'
                        ? 'bg-amber-500'
                        : 'bg-white'
                  }`}
                  style={{ width: `${activeJob.progress}%` }}
                />
              </div>

              {activeJob.status === 'completed' && activeJob.outputUrl && (
                <div className="space-y-3 pt-1">
                  <video
                    src={activeJob.outputUrl}
                    controls
                    className="w-full max-h-60 rounded-lg bg-black border border-white/10"
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={activeJob.outputUrl}
                      download
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white text-black hover:bg-[#E5E5EA] text-xs font-semibold"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download MP4 ({formatBytes(activeJob.sizeBytes)})
                    </a>
                    <button
                      type="button"
                      disabled={uploadingCloud}
                      onClick={() => void handleUploadRenderedToFirebase()}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#202028] hover:bg-[#2A2A35] border border-white/10 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
                    >
                      {uploadingCloud ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Cloud className="w-3.5 h-3.5" />
                      )}
                      {cloudUrl ? 'Saved to Firebase Storage' : 'Save to Firebase Storage'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-2">
            {isRendering ? (
              <button
                type="button"
                onClick={() => void handleCancel()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-xs font-semibold text-amber-200 cursor-pointer"
              >
                <StopCircle className="w-3.5 h-3.5" />
                Cancel Render
              </button>
            ) : (
              <button
                type="button"
                disabled={starting || !capabilities?.ffmpegAvailable}
                onClick={() => void handleStartExport()}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-white text-black hover:bg-[#E5E5EA] text-xs font-semibold cursor-pointer disabled:opacity-40"
              >
                {starting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Film className="w-3.5 h-3.5" />}
                Start FFmpeg Export
              </button>
            )}
          </div>

          {/* Export History */}
          {history.length > 0 && (
            <div className="space-y-2 pt-3 border-t border-white/[0.08]">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8E8E93]">
                Recent Render Jobs
              </p>
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {history.slice(0, 8).map((job) => (
                  <div
                    key={job.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#15151B] border border-white/[0.06] text-xs"
                  >
                    <div className="min-w-0">
                      <p className="text-white font-medium truncate">{job.projectTitle}</p>
                      <p className="text-[10px] text-[#8E8E93]">
                        {job.resolution} · {job.fps} FPS · {job.status.toUpperCase()}
                      </p>
                    </div>
                    {job.outputUrl && job.status === 'completed' && (
                      <a
                        href={job.outputUrl}
                        download
                        className="text-[11px] font-semibold text-white hover:underline shrink-0"
                      >
                        MP4
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
