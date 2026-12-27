import React, { useMemo, useRef, useState } from 'react';
import {
  Cloud,
  Film,
  Folder,
  FolderPlus,
  Image as ImageIcon,
  Layers,
  Loader2,
  Music,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Type,
  Upload,
  X,
} from 'lucide-react';
import { videoEditorApi } from '../../lib/videoEditorApi';
import { editorDb, uploadAssetToFirebaseStorage } from '../../lib/videoEditorDb';
import type {
  EditorAssetDoc,
  EditorAssetKind,
  EditorOverlayKind,
  ImportableServerMedia,
} from '../../types/videoEditor';

interface EditorMediaLibraryProps {
  token: string;
  assets: EditorAssetDoc[];
  onAssetsChanged: () => void;
  onAddVideoToTrack: (asset: EditorAssetDoc, track: 'v1' | 'v2') => void;
  onAddAudioToTrack: (asset: EditorAssetDoc, track: 'a1' | 'a2' | 'a3') => void;
  onAddTextOverlay: (kind: EditorOverlayKind) => void;
  onError: (msg: string) => void;
  onNotice: (msg: string) => void;
}

const DEFAULT_FOLDERS = ['All', 'General', 'Footage', 'B-Roll', 'Dialogue', 'Music', 'SFX', 'Graphics'];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const EditorMediaLibrary: React.FC<EditorMediaLibraryProps> = ({
  token,
  assets,
  onAssetsChanged,
  onAddVideoToTrack,
  onAddAudioToTrack,
  onAddTextOverlay,
  onError,
  onNotice,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [activeTab, setActiveTab] = useState<'media' | 'titles'>('media');
  const [folder, setFolder] = useState<string>('All');
  const [customFolders, setCustomFolders] = useState<string[]>([]);
  const [newFolderName, setNewFolderName] = useState('');
  const [showFolderInput, setShowFolderInput] = useState(false);
  const [kindFilter, setKindFilter] = useState<'all' | EditorAssetKind>('all');
  const [search, setSearch] = useState('');
  const [uploading, setUploading] = useState(false);
  const [backingUpId, setBackingUpId] = useState<string | null>(null);
  const [previewAsset, setPreviewAsset] = useState<EditorAssetDoc | null>(null);

  const [showImportModal, setShowImportModal] = useState(false);
  const [importables, setImportables] = useState<ImportableServerMedia[]>([]);
  const [loadingImportables, setLoadingImportables] = useState(false);
  const [importingUrl, setImportingUrl] = useState<string | null>(null);

  const allFolders = useMemo(() => {
    const set = new Set([...DEFAULT_FOLDERS, ...customFolders]);
    for (const a of assets) {
      if (a.folder) set.add(a.folder);
    }
    return Array.from(set);
  }, [assets, customFolders]);

  const filteredAssets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return assets.filter((a) => {
      if (folder !== 'All' && a.folder !== folder) return false;
      if (kindFilter !== 'all' && a.kind !== kindFilter) return false;
      if (q && !a.name.toLowerCase().includes(q) && !a.folder.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [assets, folder, kindFilter, search]);

  const handleUploadFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      const targetFolder = folder === 'All' ? 'General' : folder;
      for (const file of Array.from(files)) {
        const uploaded = await videoEditorApi.uploadMedia(file, token);
        await editorDb.createAsset({
          name: uploaded.originalName || uploaded.filename,
          folder: targetFolder,
          kind: uploaded.kind,
          source: 'upload',
          url: uploaded.url,
          storageUrl: '',
          mimeType: uploaded.mimeType,
          durationSec: uploaded.durationSec,
          width: uploaded.width,
          height: uploaded.height,
          sizeBytes: uploaded.sizeBytes,
        });
      }
      onAssetsChanged();
      onNotice(`Uploaded ${files.length} file${files.length > 1 ? 's' : ''} to ${targetFolder}.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const openImportModal = async () => {
    setShowImportModal(true);
    setLoadingImportables(true);
    try {
      const res = await videoEditorApi.listImportableMedia(token);
      setImportables(res.items);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not list server media.');
    } finally {
      setLoadingImportables(false);
    }
  };

  const handleImportServerFile = async (item: ImportableServerMedia) => {
    setImportingUrl(item.url);
    try {
      const probed = await videoEditorApi.probeMedia(item.url, token);
      await editorDb.createAsset({
        name: item.filename,
        folder: folder === 'All' ? (item.kind === 'audio' ? 'Music' : 'Footage') : folder,
        kind: item.kind,
        source: item.filename.includes('veo') || item.filename.includes('film') ? 'ai_film' : 'library',
        url: item.url,
        storageUrl: '',
        mimeType: '',
        durationSec: probed.durationSec,
        width: probed.width,
        height: probed.height,
        sizeBytes: probed.sizeBytes,
      });
      onAssetsChanged();
      onNotice(`Imported "${item.filename}" into media library.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Import failed.');
    } finally {
      setImportingUrl(null);
    }
  };

  const handleCloudBackup = async (asset: EditorAssetDoc) => {
    setBackingUpId(asset.id);
    try {
      const url = await uploadAssetToFirebaseStorage(asset.url, asset.name);
      await editorDb.updateAsset(asset.id, { storageUrl: url });
      onAssetsChanged();
      onNotice(`Backed up "${asset.name}" to Firebase Storage.`);
    } catch (err) {
      onError(
        err instanceof Error
          ? err.message
          : 'Firebase Storage backup failed. Ensure Firebase Storage rules permit admin uploads.'
      );
    } finally {
      setBackingUpId(null);
    }
  };

  const handleDeleteAsset = async (asset: EditorAssetDoc) => {
    try {
      await editorDb.deleteAsset(asset.id);
      if (previewAsset?.id === asset.id) setPreviewAsset(null);
      onAssetsChanged();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not delete asset.');
    }
  };

  const handleCreateFolder = () => {
    const clean = newFolderName.trim().slice(0, 40);
    if (!clean) return;
    setCustomFolders((prev) => (prev.includes(clean) ? prev : [...prev, clean]));
    setFolder(clean);
    setNewFolderName('');
    setShowFolderInput(false);
  };

  return (
    <aside className="flex flex-col h-full bg-[#0C0C0F] border-r border-white/[0.08] min-h-0">
      {/* Mode Switch */}
      <div className="flex items-center border-b border-white/[0.08] px-2 pt-2 gap-1 shrink-0">
        <button
          type="button"
          onClick={() => setActiveTab('media')}
          className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 text-[11px] font-semibold uppercase tracking-wider rounded-t-md border-b-2 transition-colors cursor-pointer ${
            activeTab === 'media'
              ? 'text-white border-white bg-white/[0.04]'
              : 'text-[#7C7C85] border-transparent hover:text-[#D1D1D6]'
          }`}
        >
          <Film className="w-3.5 h-3.5" />
          Media
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('titles')}
          className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 text-[11px] font-semibold uppercase tracking-wider rounded-t-md border-b-2 transition-colors cursor-pointer ${
            activeTab === 'titles'
              ? 'text-white border-white bg-white/[0.04]'
              : 'text-[#7C7C85] border-transparent hover:text-[#D1D1D6]'
          }`}
        >
          <Type className="w-3.5 h-3.5" />
          Titles & FX
        </button>
      </div>

      {activeTab === 'titles' ? (
        <div className="p-3 space-y-2.5 overflow-y-auto flex-1 min-h-0">
          <p className="text-[11px] text-[#8E8E93] leading-relaxed">
            Add real FFmpeg-rendered titles, lower thirds, subtitles, and scrolling credits directly onto the TX track.
          </p>
          {(
            [
              { kind: 'title', label: 'Center Title', desc: 'Bold display heading with fade in/out' },
              { kind: 'lower_third', label: 'Lower Third', desc: 'Broadcast name & role caption' },
              { kind: 'subtitle', label: 'Subtitle Caption', desc: 'Clean boxed caption near bottom' },
              { kind: 'opening_credits', label: 'Opening Credits', desc: 'Cinematic slide-up credit card' },
              { kind: 'end_credits', label: 'End Credits Roll', desc: 'Smooth vertical scrolling credits' },
            ] as Array<{ kind: EditorOverlayKind; label: string; desc: string }>
          ).map((preset) => (
            <button
              key={preset.kind}
              type="button"
              onClick={() => onAddTextOverlay(preset.kind)}
              className="w-full text-left p-3 rounded-lg bg-[#141418] hover:bg-[#1C1C22] border border-white/[0.08] hover:border-white/20 transition-colors cursor-pointer group"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-white">{preset.label}</span>
                <Plus className="w-3.5 h-3.5 text-[#8E8E93] group-hover:text-white" />
              </div>
              <p className="text-[11px] text-[#8E8E93] mt-1">{preset.desc}</p>
            </button>
          ))}
        </div>
      ) : (
        <>
          {/* Upload & Import Actions */}
          <div className="p-2.5 border-b border-white/[0.06] space-y-2 shrink-0">
            <input
              ref={fileRef}
              type="file"
              multiple
              accept="video/mp4,video/quicktime,video/webm,video/x-matroska,image/jpeg,image/png,image/webp,audio/mpeg,audio/wav,audio/mp4,audio/aac,audio/ogg,audio/webm"
              className="hidden"
              onChange={(e) => void handleUploadFiles(e.target.files)}
            />
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-md bg-white text-black hover:bg-[#E5E5EA] text-[11px] font-semibold cursor-pointer disabled:opacity-50"
              >
                {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                <span>Upload</span>
              </button>
              <button
                type="button"
                onClick={() => void openImportModal()}
                className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-md bg-[#1B1B20] hover:bg-[#26262D] border border-white/[0.1] text-[#E5E5EA] text-[11px] font-semibold cursor-pointer"
              >
                <Layers className="w-3.5 h-3.5" />
                <span>AI / Server</span>
              </button>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#63636B] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search media..."
                className="w-full pl-8 pr-2.5 py-1.5 rounded-md bg-[#141418] border border-white/[0.08] text-xs text-white placeholder:text-[#63636B] focus:outline-none focus:border-white/25"
              />
            </div>

            <div className="flex items-center justify-between gap-1">
              <div className="flex gap-1">
                {(['all', 'video', 'image', 'audio'] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setKindFilter(k)}
                    className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wide cursor-pointer ${
                      kindFilter === k
                        ? 'bg-white text-black'
                        : 'bg-[#17171C] text-[#8E8E93] hover:text-white'
                    }`}
                  >
                    {k}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setShowFolderInput((v) => !v)}
                title="New folder"
                className="p-1 rounded hover:bg-white/[0.08] text-[#8E8E93] hover:text-white cursor-pointer"
              >
                <FolderPlus className="w-3.5 h-3.5" />
              </button>
            </div>

            {showFolderInput && (
              <div className="flex gap-1">
                <input
                  type="text"
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleCreateFolder();
                  }}
                  placeholder="Folder name..."
                  className="flex-1 px-2 py-1 rounded bg-[#141418] border border-white/15 text-[11px] text-white"
                />
                <button
                  type="button"
                  onClick={handleCreateFolder}
                  className="px-2 py-1 rounded bg-white text-black text-[11px] font-semibold cursor-pointer"
                >
                  Add
                </button>
              </div>
            )}

            {/* Folder strip */}
            <div className="flex gap-1 overflow-x-auto pb-0.5 no-scrollbar">
              {allFolders.map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFolder(f)}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[10px] font-medium whitespace-nowrap cursor-pointer shrink-0 ${
                    folder === f
                      ? 'bg-[#282830] text-white border border-white/15'
                      : 'text-[#8E8E93] hover:text-white hover:bg-white/[0.05] border border-transparent'
                  }`}
                >
                  <Folder className="w-2.5 h-2.5" />
                  {f}
                </button>
              ))}
            </div>
          </div>

          {/* Asset Grid / List */}
          <div className="flex-1 overflow-y-auto p-2.5 space-y-2 min-h-0">
            {filteredAssets.length === 0 ? (
              <div className="h-40 flex flex-col items-center justify-center text-center px-4 border border-dashed border-white/[0.08] rounded-lg">
                <Film className="w-6 h-6 text-[#48484F] mb-2" />
                <p className="text-xs font-medium text-[#A1A1AA]">No media assets here</p>
                <p className="text-[11px] text-[#63636B] mt-1">
                  Upload video, images, or audio — or import clips from AI Film Studio.
                </p>
              </div>
            ) : (
              filteredAssets.map((asset) => {
                const Icon =
                  asset.kind === 'video' ? Film : asset.kind === 'image' ? ImageIcon : Music;
                return (
                  <div
                    key={asset.id}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData(
                        'application/x-jacobi-editor-asset',
                        JSON.stringify(asset)
                      );
                      e.dataTransfer.effectAllowed = 'copy';
                    }}
                    className="group rounded-lg bg-[#141418] border border-white/[0.07] hover:border-white/20 p-2 space-y-2 cursor-grab active:cursor-grabbing"
                  >
                    <div
                      className="flex items-start gap-2.5"
                      onClick={() => setPreviewAsset(asset)}
                    >
                      <div className="w-12 h-9 rounded bg-black border border-white/[0.08] overflow-hidden flex items-center justify-center shrink-0">
                        {asset.kind === 'image' ? (
                          <img src={asset.url} alt={asset.name} className="w-full h-full object-cover" />
                        ) : (
                          <Icon className="w-4 h-4 text-[#8E8E93]" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-semibold text-white truncate" title={asset.name}>
                          {asset.name}
                        </p>
                        <p className="text-[10px] text-[#8E8E93] tabular-nums">
                          {asset.kind.toUpperCase()} · {asset.durationSec.toFixed(1)}s
                          {asset.width ? ` · ${asset.width}x${asset.height}` : ''} · {formatBytes(asset.sizeBytes)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-1 pt-0.5">
                      <div className="flex items-center gap-1 flex-wrap">
                        {asset.kind === 'audio' ? (
                          <>
                            <button
                              type="button"
                              onClick={() => onAddAudioToTrack(asset, 'a1')}
                              className="px-1.5 py-0.5 rounded bg-[#23232A] hover:bg-white hover:text-black text-[10px] font-semibold text-[#D1D1D6] cursor-pointer"
                            >
                              + A1 Vox
                            </button>
                            <button
                              type="button"
                              onClick={() => onAddAudioToTrack(asset, 'a2')}
                              className="px-1.5 py-0.5 rounded bg-[#23232A] hover:bg-white hover:text-black text-[10px] font-semibold text-[#D1D1D6] cursor-pointer"
                            >
                              + A2 Mus
                            </button>
                            <button
                              type="button"
                              onClick={() => onAddAudioToTrack(asset, 'a3')}
                              className="px-1.5 py-0.5 rounded bg-[#23232A] hover:bg-white hover:text-black text-[10px] font-semibold text-[#D1D1D6] cursor-pointer"
                            >
                              + A3 SFX
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => onAddVideoToTrack(asset, 'v1')}
                              className="px-1.5 py-0.5 rounded bg-[#23232A] hover:bg-white hover:text-black text-[10px] font-semibold text-[#D1D1D6] cursor-pointer"
                            >
                              + V1
                            </button>
                            <button
                              type="button"
                              onClick={() => onAddVideoToTrack(asset, 'v2')}
                              className="px-1.5 py-0.5 rounded bg-[#23232A] hover:bg-white hover:text-black text-[10px] font-semibold text-[#D1D1D6] cursor-pointer"
                            >
                              + V2 PiP
                            </button>
                          </>
                        )}
                      </div>

                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          disabled={backingUpId === asset.id}
                          onClick={() => void handleCloudBackup(asset)}
                          title={asset.storageUrl ? 'Synced to Firebase Storage' : 'Back up to Firebase Storage'}
                          className={`p-1 rounded hover:bg-white/10 cursor-pointer ${
                            asset.storageUrl ? 'text-emerald-400' : 'text-[#6E6E77] hover:text-white'
                          }`}
                        >
                          {backingUpId === asset.id ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Cloud className="w-3 h-3" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteAsset(asset)}
                          title="Remove from library"
                          className="p-1 rounded hover:bg-white/10 text-[#6E6E77] hover:text-amber-400 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </>
      )}

      {/* Asset Preview Modal */}
      {previewAsset && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-2xl bg-[#111115] border border-white/15 rounded-xl overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white truncate">{previewAsset.name}</p>
                <p className="text-[11px] text-[#8E8E93]">
                  {previewAsset.folder} · {previewAsset.durationSec.toFixed(2)}s · {formatBytes(previewAsset.sizeBytes)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewAsset(null)}
                className="p-1.5 rounded-lg hover:bg-white/10 text-[#A1A1AA] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 bg-black flex items-center justify-center min-h-[240px]">
              {previewAsset.kind === 'video' ? (
                <video src={previewAsset.url} controls className="max-h-[380px] w-full rounded" />
              ) : previewAsset.kind === 'image' ? (
                <img src={previewAsset.url} alt={previewAsset.name} className="max-h-[380px] rounded object-contain" />
              ) : (
                <audio src={previewAsset.url} controls className="w-full max-w-md" />
              )}
            </div>
          </div>
        </div>
      )}

      {/* Import from Server / AI Film Studio Modal */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-xl bg-[#111115] border border-white/15 rounded-xl overflow-hidden flex flex-col max-h-[80vh]">
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
              <div>
                <p className="text-sm font-semibold text-white">Import Server & AI Film Assets</p>
                <p className="text-[11px] text-[#8E8E93]">
                  Reuse generated clips, audio, and uploaded media from /uploads
                </p>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => void openImportModal()}
                  className="p-1.5 rounded-lg hover:bg-white/10 text-[#A1A1AA] hover:text-white cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingImportables ? 'animate-spin' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={() => setShowImportModal(false)}
                  className="p-1.5 rounded-lg hover:bg-white/10 text-[#A1A1AA] hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="p-3 overflow-y-auto space-y-1.5">
              {loadingImportables ? (
                <div className="py-12 flex items-center justify-center text-xs text-[#8E8E93] gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Scanning server storage...
                </div>
              ) : importables.length === 0 ? (
                <p className="py-10 text-center text-xs text-[#8E8E93]">
                  No media files found in /uploads yet. Upload a clip or generate one in AI Film Studio.
                </p>
              ) : (
                importables.map((item) => {
                  const alreadyIn = assets.some((a) => a.url === item.url);
                  return (
                    <div
                      key={item.url}
                      className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-[#17171C] border border-white/[0.07]"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-white truncate">{item.filename}</p>
                        <p className="text-[10px] text-[#8E8E93]">
                          {item.kind.toUpperCase()} · {formatBytes(item.sizeBytes)}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={importingUrl === item.url || alreadyIn}
                        onClick={() => void handleImportServerFile(item)}
                        className="px-2.5 py-1 rounded bg-white text-black text-[11px] font-semibold cursor-pointer disabled:opacity-40 shrink-0"
                      >
                        {alreadyIn ? 'Imported' : importingUrl === item.url ? 'Importing...' : 'Import'}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </aside>
  );
};
