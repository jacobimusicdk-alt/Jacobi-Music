import { useState } from 'react';
import { Archive, ArchiveRestore, FolderKanban, Plus, Save, Trash2 } from 'lucide-react';
import type { FilmProject, FilmProjectStatus } from '../../types/filmStudio';
import { createFilmProject, deleteFilmProject, updateFilmProject } from '../../lib/filmStudioDb';

interface FilmProjectsPanelProps {
  projects: FilmProject[];
  activeProject: FilmProject | null;
  onSelectProject: (project: FilmProject) => void;
  onRefresh: () => Promise<void>;
}

const STATUS_OPTIONS: Array<{ value: FilmProjectStatus; label: string }> = [
  { value: 'development', label: 'Development' },
  { value: 'pre_production', label: 'Pre-Production' },
  { value: 'production', label: 'Production' },
  { value: 'post_production', label: 'Post-Production' },
  { value: 'completed', label: 'Completed' },
  { value: 'archived', label: 'Archived' },
];

export function FilmProjectsPanel({
  projects,
  activeProject,
  onSelectProject,
  onRefresh,
}: FilmProjectsPanelProps) {
  const [showCreate, setShowCreate] = useState(projects.length === 0);
  const [showArchived, setShowArchived] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [genre, setGenre] = useState('Music Drama');
  const [visualStyle, setVisualStyle] = useState('Anamorphic 35mm, moody tungsten & neon highlights, shallow depth of field');
  const [budgetUsd, setBudgetUsd] = useState('2500');
  const [version, setVersion] = useState('v1.0');
  const [assetsNote, setAssetsNote] = useState('');

  // Editable draft for active project
  const [editTitle, setEditTitle] = useState(activeProject?.title ?? '');
  const [editDesc, setEditDesc] = useState(activeProject?.description ?? '');
  const [editGenre, setEditGenre] = useState(activeProject?.genre ?? '');
  const [editStyle, setEditStyle] = useState(activeProject?.visualStyle ?? '');
  const [editStatus, setEditStatus] = useState<FilmProjectStatus>(activeProject?.status ?? 'development');
  const [editBudget, setEditBudget] = useState(String(activeProject?.budgetUsd ?? 0));
  const [editVersion, setEditVersion] = useState(activeProject?.version ?? 'v1.0');
  const [editAssets, setEditAssets] = useState(activeProject?.assetsNote ?? '');
  const [historyEntry, setHistoryEntry] = useState('');
  const [syncedId, setSyncedId] = useState(activeProject?.id ?? '');

  if (activeProject && activeProject.id !== syncedId) {
    setSyncedId(activeProject.id);
    setEditTitle(activeProject.title);
    setEditDesc(activeProject.description);
    setEditGenre(activeProject.genre);
    setEditStyle(activeProject.visualStyle);
    setEditStatus(activeProject.status);
    setEditBudget(String(activeProject.budgetUsd));
    setEditVersion(activeProject.version);
    setEditAssets(activeProject.assetsNote || '');
  }

  const visibleProjects = projects.filter((p) => (showArchived ? p.archived : !p.archived));

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const created = await createFilmProject({
        title: title.trim(),
        description: description.trim(),
        genre: genre.trim() || 'Drama',
        visualStyle: visualStyle.trim(),
        status: 'development',
        budgetUsd: Math.max(0, Number(budgetUsd) || 0),
        version: version.trim() || 'v1.0',
        archived: false,
        assetsNote: assetsNote.trim(),
        historyLog: `[${new Date().toISOString().slice(0, 10)}] Production created (${version.trim() || 'v1.0'})`,
      });
      await onRefresh();
      onSelectProject(created);
      setTitle('');
      setDescription('');
      setAssetsNote('');
      setShowCreate(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create project.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveActive = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProject) return;
    setBusy(true);
    setError(null);
    try {
      const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
      const nextLog = historyEntry.trim()
        ? `[${stamp}] ${historyEntry.trim()}\n${activeProject.historyLog || ''}`.slice(0, 4000)
        : (activeProject.historyLog || '').slice(0, 4000);
      await updateFilmProject(activeProject.id, {
        title: editTitle.trim() || activeProject.title,
        description: editDesc.trim(),
        genre: editGenre.trim() || 'Drama',
        visualStyle: editStyle.trim(),
        status: editStatus,
        budgetUsd: Math.max(0, Number(editBudget) || 0),
        version: editVersion.trim() || 'v1.0',
        assetsNote: editAssets.trim(),
        historyLog: nextLog,
      });
      setHistoryEntry('');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update project.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleArchive = async (proj: FilmProject) => {
    setBusy(true);
    setError(null);
    try {
      const nextArchived = !proj.archived;
      await updateFilmProject(proj.id, {
        archived: nextArchived,
        status: nextArchived ? 'archived' : 'development',
      });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update archive state.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (proj: FilmProject) => {
    setBusy(true);
    setError(null);
    try {
      await deleteFilmProject(proj.id);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete project.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
              <FolderKanban className="w-4 h-4 text-[#0EA5E9]" />
              Productions ({visibleProjects.length})
            </h2>
            <p className="text-xs text-[#8E8E93]">Manage active and archived film productions in Firestore.</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowArchived((v) => !v)}
              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[#1A1A1E] border border-white/10 text-[#C7C7CC] hover:text-white cursor-pointer"
            >
              {showArchived ? 'Show Active' : 'Archive'}
            </button>
            <button
              type="button"
              onClick={() => setShowCreate((v) => !v)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#0EA5E9] hover:bg-[#38BDF8] text-[#03131F] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              New
            </button>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-500/35 text-xs text-amber-200">
            {error}
          </div>
        )}

        {showCreate && (
          <form onSubmit={handleCreate} className="rounded-2xl bg-[#111114] border border-white/10 p-4 space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#0EA5E9]">
              Create Film Project
            </p>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Film Title (e.g. Midnight Signal)"
              className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-sm text-white placeholder-[#6E6E73]"
            />
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Logline / production overview..."
              rows={2}
              className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white placeholder-[#6E6E73]"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                value={genre}
                onChange={(e) => setGenre(e.target.value)}
                placeholder="Genre"
                className="px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
              />
              <input
                value={version}
                onChange={(e) => setVersion(e.target.value)}
                placeholder="Version (v1.0)"
                className="px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
              />
            </div>
            <input
              value={visualStyle}
              onChange={(e) => setVisualStyle(e.target.value)}
              placeholder="Visual Style (lenses, palette, grade)"
              className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                min="0"
                step="50"
                value={budgetUsd}
                onChange={(e) => setBudgetUsd(e.target.value)}
                placeholder="Budget (USD)"
                className="px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
              />
              <input
                value={assetsNote}
                onChange={(e) => setAssetsNote(e.target.value)}
                placeholder="Assets / locations note"
                className="px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="px-3 py-1.5 rounded-lg text-xs text-[#98989D] hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-[#0EA5E9] hover:bg-[#38BDF8] text-[#03131F] disabled:opacity-50 cursor-pointer"
              >
                {busy ? 'Creating...' : 'Create Project'}
              </button>
            </div>
          </form>
        )}

        <div className="space-y-2">
          {visibleProjects.length === 0 ? (
            <div className="rounded-2xl bg-[#111114] border border-dashed border-white/15 p-6 text-center text-xs text-[#8E8E93]">
              {showArchived
                ? 'No archived productions.'
                : 'No film projects yet. Create your first production above.'}
            </div>
          ) : (
            visibleProjects.map((proj) => {
              const selected = activeProject?.id === proj.id;
              return (
                <div
                  key={proj.id}
                  onClick={() => onSelectProject(proj)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') onSelectProject(proj);
                  }}
                  className={`rounded-2xl p-4 border transition-all cursor-pointer ${
                    selected
                      ? 'bg-[#171216] border-[#0EA5E9]/65'
                      : 'bg-[#111114] border-white/8 hover:border-white/20'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-display font-bold text-sm text-white truncate">
                        {proj.title}
                      </p>
                      <p className="text-[11px] text-[#98989D] mt-0.5 truncate">
                        {proj.genre} · {proj.version} · ${Number(proj.budgetUsd || 0).toLocaleString()}
                      </p>
                    </div>
                    <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded bg-white/8 text-[#D1D1D6] shrink-0">
                      {proj.status.replace('_', ' ')}
                    </span>
                  </div>
                  {proj.description && (
                    <p className="text-xs text-[#A1A1A6] mt-2 line-clamp-2">{proj.description}</p>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      <div className="lg:col-span-7">
        {!activeProject ? (
          <div className="rounded-2xl bg-[#111114] border border-white/8 p-10 text-center text-sm text-[#8E8E93]">
            Select or create a film production to manage metadata, budget, assets, version history, and archival state.
          </div>
        ) : (
          <form onSubmit={handleSaveActive} className="rounded-2xl bg-[#111114] border border-white/10 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/8 pb-3">
              <div>
                <p className="text-[10px] font-mono uppercase tracking-widest text-[#0EA5E9]">
                  Active Production · {activeProject.id}
                </p>
                <h3 className="font-display text-lg font-bold text-white">{activeProject.title}</h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleToggleArchive(activeProject)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#1A1A1E] border border-white/10 text-[#C7C7CC] hover:text-white cursor-pointer"
                >
                  {activeProject.archived ? (
                    <ArchiveRestore className="w-3.5 h-3.5" />
                  ) : (
                    <Archive className="w-3.5 h-3.5" />
                  )}
                  {activeProject.archived ? 'Restore' : 'Archive'}
                </button>
                <button
                  type="button"
                  onClick={() => void handleDelete(activeProject)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-amber-500/10 border border-amber-500/30 text-amber-300 hover:bg-amber-500/20 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1 text-xs text-[#98989D]">
                <span>Title</span>
                <input
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-sm text-white"
                />
              </label>
              <label className="space-y-1 text-xs text-[#98989D]">
                <span>Status</span>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as FilmProjectStatus)}
                  className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-sm text-white"
                >
                  {STATUS_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1 text-xs text-[#98989D]">
                <span>Genre</span>
                <input
                  value={editGenre}
                  onChange={(e) => setEditGenre(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-sm text-white"
                />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1 text-xs text-[#98989D]">
                  <span>Budget (USD)</span>
                  <input
                    type="number"
                    min="0"
                    value={editBudget}
                    onChange={(e) => setEditBudget(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-sm text-white"
                  />
                </label>
                <label className="space-y-1 text-xs text-[#98989D]">
                  <span>Version</span>
                  <input
                    value={editVersion}
                    onChange={(e) => setEditVersion(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-sm text-white"
                  />
                </label>
              </div>
            </div>

            <label className="block space-y-1 text-xs text-[#98989D]">
              <span>Description / Synopsis</span>
              <textarea
                rows={3}
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-sm text-white"
              />
            </label>

            <label className="block space-y-1 text-xs text-[#98989D]">
              <span>Visual Style Bible</span>
              <input
                value={editStyle}
                onChange={(e) => setEditStyle(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-sm text-white"
              />
            </label>

            <label className="block space-y-1 text-xs text-[#98989D]">
              <span>Production Assets & Notes</span>
              <textarea
                rows={2}
                value={editAssets}
                onChange={(e) => setEditAssets(e.target.value)}
                placeholder="Camera package, licensed locations, wardrobe refs, music clearances..."
                className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
              />
            </label>

            <div className="space-y-1.5 pt-2 border-t border-white/8">
              <label className="block text-xs text-[#98989D]">Append Production History Note</label>
              <input
                value={historyEntry}
                onChange={(e) => setHistoryEntry(e.target.value)}
                placeholder="e.g. Locked Act I script and approved location lighting chart"
                className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
              />
              {activeProject.historyLog && (
                <pre className="mt-2 p-3 rounded-xl bg-[#09090B] border border-white/8 text-[11px] font-mono text-[#A1A1A6] whitespace-pre-wrap max-h-40 overflow-y-auto">
                  {activeProject.historyLog}
                </pre>
              )}
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg text-xs font-semibold bg-[#0EA5E9] hover:bg-[#38BDF8] text-[#03131F] disabled:opacity-50 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                {busy ? 'Saving...' : 'Save Production'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
