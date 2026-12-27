import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Clapperboard,
  ExternalLink,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import type { Host, VideoFormat, VideoProject, VideoStatus } from '../../types/studio';
import { studioApi } from '../../lib/studioApi';

interface VideoHubProps {
  hosts: Host[];
  token: string;
}

const FORMAT_LABELS: Record<VideoFormat, string> = {
  tv_show: 'TV Show',
  reel: 'Reel',
  youtube: 'YouTube',
  short: 'Short',
  music_video: 'Music Video',
  cover_art: 'Cover Art',
};

const STATUS_ORDER: VideoStatus[] = ['idea', 'filming', 'editing', 'review', 'ready', 'published'];

const STATUS_STYLE: Record<VideoStatus, string> = {
  idea: 'bg-[#ECE5D8] text-[#4A586E]',
  filming: 'bg-[#FCE8E6] text-[#B33922]',
  editing: 'bg-[#FFF3DC] text-[#A25C08]',
  review: 'bg-[#E8F0FE] text-[#1E40AF]',
  ready: 'bg-[#E3F4EB] text-[#176846]',
  published: 'bg-[#1D2C47] text-white',
};

export function VideoHub({ hosts, token }: VideoHubProps) {
  const [projects, setProjects] = useState<VideoProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<'all' | VideoStatus>('all');
  const [showForm, setShowForm] = useState(false);

  const [title, setTitle] = useState('');
  const [format, setFormat] = useState<VideoFormat>('youtube');
  const [ownerHostId, setOwnerHostId] = useState<string>(hosts.find((h) => h.id === 'host_maya')?.id || hosts[0]?.id || '');
  const [dueDate, setDueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [thumbnailUrl, setThumbnailUrl] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setProjects(await studioApi.listVideoProjects(token));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load video projects.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const hostById = useMemo(() => {
    const m = new Map<string, Host>();
    hosts.forEach((h) => m.set(h.id, h));
    return m;
  }, [hosts]);

  const filtered = useMemo(
    () => (filterStatus === 'all' ? projects : projects.filter((p) => p.status === filterStatus)),
    [projects, filterStatus]
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    setError(null);
    try {
      const created = await studioApi.createVideoProject(
        {
          title: title.trim(),
          format,
          status: 'idea',
          owner_host_id: ownerHostId || null,
          due_date: dueDate || null,
          thumbnail_url: thumbnailUrl.trim(),
          video_url: videoUrl.trim(),
          notes: notes.trim(),
        },
        token
      );
      setProjects((prev) => [created, ...prev]);
      setTitle('');
      setThumbnailUrl('');
      setVideoUrl('');
      setNotes('');
      setShowForm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create video project.');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (project: VideoProject, next: VideoStatus) => {
    try {
      const updated = await studioApi.updateVideoProject(project.id, { status: next }, token);
      setProjects((prev) => prev.map((x) => (x.id === project.id ? updated : x)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update status.');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await studioApi.deleteVideoProject(id, token);
      setProjects((prev) => prev.filter((x) => x.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete project.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-[#1D2C47]">
            Video &amp; Visual Studio
          </h2>
          <p className="text-xs text-[#697586]">
            Track TV shows, Reels, YouTube episodes, Shorts, music videos, thumbnails, and cover art.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-[#ECE5D8] hover:bg-[#E2D8C7] text-[#1D2C47] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[#1D2C47] hover:bg-[#2B3E60] text-white cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Video / Visual</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-[#E5B8B0] bg-[#FDF1EE] px-4 py-2.5 text-xs text-[#A32A14]">
          {error}
        </div>
      )}

      {showForm && (
        <form onSubmit={handleCreate} className="studio-card rounded-2xl p-5 space-y-4">
          <h3 className="font-display text-sm font-bold text-[#1D2C47]">New Production Item</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              type="text"
              required
              placeholder="Project title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="px-3 py-2 rounded-xl border border-[#DDD2C0] bg-white text-sm text-[#1D2C47] sm:col-span-2"
            />
            <select
              value={format}
              onChange={(e) => setFormat(e.target.value as VideoFormat)}
              className="px-3 py-2 rounded-xl border border-[#DDD2C0] bg-white text-sm text-[#1D2C47]"
            >
              {(Object.keys(FORMAT_LABELS) as VideoFormat[]).map((f) => (
                <option key={f} value={f}>{FORMAT_LABELS[f]}</option>
              ))}
            </select>
            <select
              value={ownerHostId}
              onChange={(e) => setOwnerHostId(e.target.value)}
              className="px-3 py-2 rounded-xl border border-[#DDD2C0] bg-white text-sm text-[#1D2C47]"
            >
              <option value="">Unassigned</option>
              {hosts.map((h) => (
                <option key={h.id} value={h.id}>{h.name}</option>
              ))}
            </select>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="px-3 py-2 rounded-xl border border-[#DDD2C0] bg-white text-sm text-[#1D2C47]"
            />
            <input
              type="text"
              placeholder="Thumbnail URL (optional)"
              value={thumbnailUrl}
              onChange={(e) => setThumbnailUrl(e.target.value)}
              className="px-3 py-2 rounded-xl border border-[#DDD2C0] bg-white text-sm text-[#1D2C47]"
            />
            <input
              type="text"
              placeholder="Video URL / draft link (optional)"
              value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)}
              className="px-3 py-2 rounded-xl border border-[#DDD2C0] bg-white text-sm text-[#1D2C47] sm:col-span-2"
            />
          </div>
          <textarea
            rows={2}
            placeholder="Creative brief, shot list, or thumbnail direction..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-[#DDD2C0] bg-white text-sm text-[#1D2C47]"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#ECE5D8] text-[#1D2C47] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#1D2C47] text-white cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Add Project'}
            </button>
          </div>
        </form>
      )}

      <div className="flex flex-wrap gap-1.5">
        {(['all', ...STATUS_ORDER] as const).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setFilterStatus(s)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold capitalize cursor-pointer ${
              filterStatus === s ? 'bg-[#1D2C47] text-white' : 'bg-[#ECE5D8] text-[#4A586E] hover:text-[#1D2C47]'
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((project) => {
          const owner = project.owner_host_id ? hostById.get(project.owner_host_id) : undefined;
          return (
            <article key={project.id} className="studio-card rounded-2xl overflow-hidden flex flex-col">
              <div className="relative aspect-[16/9] bg-[#ECE5D8] overflow-hidden">
                {project.thumbnail_url ? (
                  <>
                    <img
                      src={project.thumbnail_url}
                      alt=""
                      aria-hidden="true"
                      className="absolute inset-0 w-full h-full object-cover scale-110 blur-xl opacity-40"
                    />
                    <img
                      src={project.thumbnail_url}
                      alt={project.title}
                      className="relative z-10 w-full h-full object-contain"
                    />
                  </>
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-[#697586]">
                    <Clapperboard className="w-8 h-8" />
                  </div>
                )}
              </div>

              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-[#B87D20]">
                      {FORMAT_LABELS[project.format]}
                    </span>
                    {project.due_date && (
                      <span className="text-[11px] text-[#697586]">Due {project.due_date}</span>
                    )}
                  </div>
                  <h3 className="font-display text-sm font-bold text-[#1D2C47] leading-snug">
                    {project.title}
                  </h3>
                  {project.notes && (
                    <p className="text-xs text-[#697586] line-clamp-2">{project.notes}</p>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#EBE3D4]">
                  <div className="flex items-center gap-2 min-w-0">
                    <select
                      value={project.status}
                      onChange={(e) => void handleStatusChange(project, e.target.value as VideoStatus)}
                      className={`px-2 py-1 rounded-lg text-[11px] font-semibold capitalize cursor-pointer border-0 ${STATUS_STYLE[project.status]}`}
                    >
                      {STATUS_ORDER.map((s) => (
                        <option key={s} value={s} className="bg-white text-[#1D2C47]">{s}</option>
                      ))}
                    </select>
                    {owner && (
                      <span className="text-[11px] text-[#697586] truncate">
                        {owner.name.split(' ')[0]}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    {project.video_url && (
                      <a
                        href={project.video_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-1.5 rounded-lg text-[#4A586E] hover:bg-[#ECE5D8]"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleDelete(project.id)}
                      aria-label={`Delete ${project.title}`}
                      className="p-1.5 rounded-lg text-[#697586] hover:text-[#A32A14] hover:bg-[#FDF1EE] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
