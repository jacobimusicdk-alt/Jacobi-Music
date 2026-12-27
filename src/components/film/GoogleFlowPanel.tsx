import { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  ExternalLink,
  Film,
  Image as ImageIcon,
  Loader2,
  Scissors,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import type {
  FilmCharacter,
  FilmFlowClip,
  FilmProject,
  FilmScene,
  FlowClipStatus,
} from '../../types/filmStudio';
import { filmDb } from '../../lib/filmStudioDb';
import { videoEditorApi } from '../../lib/videoEditorApi';
import { editorDb } from '../../lib/videoEditorDb';

interface GoogleFlowPanelProps {
  project: FilmProject;
  scenes: FilmScene[];
  characters: FilmCharacter[];
  flowClips: FilmFlowClip[];
  token: string;
  onRefresh: () => Promise<void>;
}

const GOOGLE_FLOW_URL = 'https://labs.google/fx/tools/flow';

function timestampTag(): string {
  return new Date().toISOString().slice(0, 16).replace('T', ' ');
}

export function GoogleFlowPanel({
  project,
  scenes,
  characters,
  flowClips,
  token,
  onRefresh,
}: GoogleFlowPanelProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [title, setTitle] = useState('');
  const [prompt, setPrompt] = useState('');
  const [flowNotes, setFlowNotes] = useState('');
  const [sceneId, setSceneId] = useState('');
  const [selectedCharIds, setSelectedCharIds] = useState<string[]>([]);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | FlowClipStatus>('all');
  const [busy, setBusy] = useState(false);
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const filteredClips = useMemo(() => {
    return flowClips.filter((c) => statusFilter === 'all' || c.status === statusFilter);
  }, [flowClips, statusFilter]);

  const toggleCharacter = (id: string) => {
    setSelectedCharIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleImportFlowMedia = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingFile) {
      setError('Select a downloaded Google Flow video or reference image to import.');
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const uploaded = await videoEditorApi.uploadMedia(pendingFile, token);
      if (uploaded.kind === 'audio') {
        throw new Error('Google Flow imports accept video (MP4/MOV/WebM) or image (JPG/PNG/WebP) files.');
      }
      const scene = scenes.find((s) => s.id === sceneId);
      const matchedChars = characters.filter((c) => selectedCharIds.includes(c.id));
      const clipTitle = title.trim() || uploaded.originalName || uploaded.filename;
      await filmDb.createFlowClip(project.id, {
        title: clipTitle,
        kind: uploaded.kind,
        url: uploaded.url,
        prompt: prompt.trim(),
        flowNotes: flowNotes.trim(),
        sceneId: scene?.id || '',
        sceneNumber: scene?.sceneNumber || 0,
        characterIds: matchedChars.map((c) => c.id).join(','),
        characterNames: matchedChars.map((c) => c.name).join(', '),
        durationSec: uploaded.durationSec || 5,
        width: uploaded.width || 0,
        height: uploaded.height || 0,
        status: 'imported',
        historyLog: `[${timestampTag()}] Imported ${uploaded.kind} from external Google Flow workflow${
          scene ? ` for Scene ${scene.sceneNumber}` : ''
        }`,
        sentToEditor: false,
      });
      setTitle('');
      setPrompt('');
      setFlowNotes('');
      setPendingFile(null);
      setSelectedCharIds([]);
      if (fileRef.current) fileRef.current.value = '';
      setNotice(`Imported "${clipTitle}" into project Flow library.`);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Flow import failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleStatusChange = async (clip: FilmFlowClip, nextStatus: FlowClipStatus) => {
    setError(null);
    const updatedLog = `${clip.historyLog}\n[${timestampTag()}] Status changed to ${nextStatus.toUpperCase()}`.slice(-3900);
    try {
      await filmDb.updateFlowClip(project.id, clip.id, {
        status: nextStatus,
        historyLog: updatedLog,
      });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update clip status.');
    }
  };

  const handleSendToEditor = async (clip: FilmFlowClip) => {
    setSendingId(clip.id);
    setError(null);
    try {
      await editorDb.createAsset({
        name: `${project.title} — ${clip.title}`.slice(0, 160),
        folder: clip.kind === 'image' ? 'Graphics' : 'Footage',
        kind: clip.kind,
        source: 'ai_film',
        url: clip.url,
        storageUrl: '',
        mimeType: clip.kind === 'image' ? 'image/png' : 'video/mp4',
        durationSec: clip.durationSec || 5,
        width: clip.width || 0,
        height: clip.height || 0,
        sizeBytes: 0,
      });
      const updatedLog = `${clip.historyLog}\n[${timestampTag()}] Sent to Video Editor media library`.slice(-3900);
      await filmDb.updateFlowClip(project.id, clip.id, {
        sentToEditor: true,
        historyLog: updatedLog,
      });
      setNotice(`"${clip.title}" is now available in Video Editor (/video-editor).`);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send clip to Video Editor.');
    } finally {
      setSendingId(null);
    }
  };

  const handleCopyPrompt = (text: string) => {
    void navigator.clipboard?.writeText(text);
    setNotice('Copied original prompt to clipboard.');
  };

  return (
    <div className="space-y-5">
      {/* Honest External Workflow Header */}
      <div className="rounded-2xl bg-[#111114] border border-white/10 p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <h2 className="font-display text-base font-bold text-white">
            Google Flow · External AI Filmmaking Workflow
          </h2>
          <p className="text-xs text-[#98989D] leading-relaxed">
            Google Flow does not provide a public API. Generate scenes inside Google Flow, download your clips or
            reference images, and import them here to track prompts, characters, scene assignments, approvals, and
            send approved footage straight into the Video Editor.
          </p>
        </div>
        <a
          href={GOOGLE_FLOW_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-black hover:bg-[#E5E5EA] text-xs font-semibold whitespace-nowrap shrink-0"
        >
          <span>Open Google Flow</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Import Form */}
        <form
          onSubmit={handleImportFlowMedia}
          className="lg:col-span-5 rounded-2xl bg-[#111114] border border-white/10 p-5 space-y-3 h-fit"
        >
          <h3 className="font-display text-sm font-bold text-white flex items-center gap-2">
            <Upload className="w-4 h-4 text-[#0EA5E9]" />
            Import Downloaded Flow Asset
          </h3>

          <label className="block border border-dashed border-white/20 hover:border-white/40 rounded-xl p-4 text-center cursor-pointer bg-[#09090B]">
            <input
              ref={fileRef}
              type="file"
              accept="video/mp4,video/quicktime,video/webm,image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => setPendingFile(e.target.files?.[0] || null)}
            />
            <p className="text-xs font-semibold text-white">
              {pendingFile ? pendingFile.name : 'Choose Flow video (.mp4/.mov/.webm) or image'}
            </p>
            <p className="text-[11px] text-[#8E8E93] mt-1">
              {pendingFile
                ? `${(pendingFile.size / (1024 * 1024)).toFixed(2)} MB — metadata probed automatically`
                : 'Files are stored safely in server /uploads and probed with ffprobe'}
            </p>
          </label>

          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Clip title (e.g. SC02 Rooftop Rain Take 3)"
            className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
          />

          <select
            value={sceneId}
            onChange={(e) => setSceneId(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
          >
            <option value="">Link to scene (optional)</option>
            {scenes.map((sc) => (
              <option key={sc.id} value={sc.id}>
                Scene {sc.sceneNumber}: {sc.title}
              </option>
            ))}
          </select>

          {characters.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[11px] text-[#98989D]">Associate Characters</p>
              <div className="flex flex-wrap gap-1.5">
                {characters.map((ch) => {
                  const active = selectedCharIds.includes(ch.id);
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => toggleCharacter(ch.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border cursor-pointer ${
                        active
                          ? 'bg-[#0EA5E9] border-[#0EA5E9] text-[#03131F]'
                          : 'bg-[#09090B] border-white/10 text-[#A1A1AA] hover:text-white'
                      }`}
                    >
                      {ch.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <textarea
            rows={3}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Original Google Flow prompt used to generate this clip..."
            className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
          />

          <textarea
            rows={2}
            value={flowNotes}
            onChange={(e) => setFlowNotes(e.target.value)}
            placeholder="Production notes, camera/seed observations, continuity checks..."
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
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#0EA5E9] hover:bg-[#38BDF8] text-[#03131F] text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
            <span>{busy ? 'Importing & probing...' : 'Import Flow Clip to Project'}</span>
          </button>
        </form>

        {/* Flow Clip Library */}
        <div className="lg:col-span-7 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#98989D]">
              Imported Flow Assets ({filteredClips.length})
            </h3>
            <div className="flex flex-wrap gap-1">
              {(['all', 'imported', 'in_review', 'approved', 'rejected'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold uppercase cursor-pointer ${
                    statusFilter === st
                      ? 'bg-white text-black'
                      : 'bg-[#121216] border border-white/10 text-[#98989D] hover:text-white'
                  }`}
                >
                  {st.replace('_', ' ')}
                </button>
              ))}
            </div>
          </div>

          {filteredClips.length === 0 ? (
            <div className="rounded-2xl bg-[#111114] border border-dashed border-white/15 p-10 text-center text-xs text-[#8E8E93]">
              No Google Flow clips imported yet. Download a scene from Flow and import it on the left.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {filteredClips.map((clip) => (
                <div key={clip.id} className="rounded-2xl bg-[#111114] border border-white/10 p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-mono text-[10px] uppercase tracking-wider text-[#0EA5E9] flex items-center gap-1.5">
                        {clip.kind === 'video' ? <Film className="w-3 h-3" /> : <ImageIcon className="w-3 h-3" />}
                        {clip.sceneNumber > 0 ? `SC ${String(clip.sceneNumber).padStart(2, '0')}` : 'Unassigned'} ·{' '}
                        {clip.kind.toUpperCase()} · {clip.durationSec.toFixed(1)}s
                        {clip.width ? ` · ${clip.width}x${clip.height}` : ''}
                      </p>
                      <h4 className="font-display text-sm font-bold text-white truncate">{clip.title}</h4>
                      {clip.characterNames && (
                        <p className="text-[11px] text-[#A1A1AA] mt-0.5">Characters: {clip.characterNames}</p>
                      )}
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded font-mono text-[10px] uppercase shrink-0 ${
                        clip.status === 'approved'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : clip.status === 'rejected'
                            ? 'bg-amber-500/20 text-amber-300'
                            : 'bg-white/10 text-white'
                      }`}
                    >
                      {clip.status.replace('_', ' ')}
                    </span>
                  </div>

                  {clip.kind === 'video' ? (
                    <video src={clip.url} controls className="w-full max-h-64 rounded-xl bg-black border border-white/10" />
                  ) : (
                    <img src={clip.url} alt={clip.title} className="w-full max-h-64 rounded-xl object-contain bg-black border border-white/10" />
                  )}

                  {clip.prompt && (
                    <div className="p-2.5 rounded-lg bg-[#09090B] border border-white/[0.07] space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] uppercase tracking-wider text-[#8E8E93]">Original Flow Prompt</span>
                        <button
                          type="button"
                          onClick={() => handleCopyPrompt(clip.prompt)}
                          className="inline-flex items-center gap-1 text-[10px] text-[#C7C7CC] hover:text-white cursor-pointer"
                        >
                          <Copy className="w-3 h-3" /> Copy
                        </button>
                      </div>
                      <p className="text-xs text-[#D1D1D6] whitespace-pre-wrap">{clip.prompt}</p>
                    </div>
                  )}

                  {clip.flowNotes && <p className="text-[11px] text-[#98989D]">{clip.flowNotes}</p>}

                  {clip.historyLog && (
                    <pre className="text-[10px] font-mono text-[#7C7C85] bg-black/40 border border-white/[0.05] rounded-lg p-2 max-h-20 overflow-y-auto whitespace-pre-wrap">
                      {clip.historyLog}
                    </pre>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/[0.07]">
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleStatusChange(clip, 'approved')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 text-[11px] font-semibold cursor-pointer"
                      >
                        <CheckCircle2 className="w-3 h-3" /> Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleStatusChange(clip, 'in_review')}
                        className="px-2.5 py-1.5 rounded-lg bg-white/8 hover:bg-white/15 text-[#D1D1D6] text-[11px] font-semibold cursor-pointer"
                      >
                        In Review
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleStatusChange(clip, 'rejected')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 text-[11px] font-semibold cursor-pointer"
                      >
                        <XCircle className="w-3 h-3" /> Reject
                      </button>
                      <button
                        type="button"
                        disabled={sendingId === clip.id}
                        onClick={() => void handleSendToEditor(clip)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white text-black hover:bg-[#E5E5EA] text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                      >
                        <Scissors className="w-3 h-3" />
                        {clip.sentToEditor ? 'Sent (Add Again)' : 'Send to Video Editor'}
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => void filmDb.deleteFlowClip(project.id, clip.id).then(onRefresh)}
                      className="text-amber-300 hover:text-amber-200 cursor-pointer"
                      aria-label={`Delete ${clip.title}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
