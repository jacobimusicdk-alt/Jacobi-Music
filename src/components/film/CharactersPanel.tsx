import { useState } from 'react';
import { Plus, Trash2, Upload, UserSquare2 } from 'lucide-react';
import type { FilmCharacter, FilmProject } from '../../types/filmStudio';
import { filmDb } from '../../lib/filmStudioDb';
import { filmStudioApi } from '../../lib/filmStudioApi';

interface CharactersPanelProps {
  project: FilmProject;
  characters: FilmCharacter[];
  token: string;
  onRefresh: () => Promise<void>;
}

const EMPTY_CHAR = {
  name: '',
  role: '',
  referencePhotoUrl: '',
  facialTraits: '',
  physicalAppearance: '',
  clothing: '',
  personality: '',
  voiceProfile: '',
  dialogueStyle: '',
  relationships: '',
  characterArc: '',
  sceneHistory: '',
};

export function CharactersPanel({
  project,
  characters,
  token,
  onRefresh,
}: CharactersPanelProps) {
  const [form, setForm] = useState(EMPTY_CHAR);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleUploadPhoto = async (file: File) => {
    setUploading(true);
    setError(null);
    try {
      const res = await filmStudioApi.uploadMedia(file, token);
      setForm((prev) => ({ ...prev, referencePhotoUrl: res.url }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reference upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    setBusy(true);
    setError(null);
    try {
      if (editingId) {
        await filmDb.updateCharacter(project.id, editingId, form);
      } else {
        await filmDb.createCharacter(project.id, form);
      }
      setForm(EMPTY_CHAR);
      setEditingId(null);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save character.');
    } finally {
      setBusy(false);
    }
  };

  const handleEdit = (c: FilmCharacter) => {
    setEditingId(c.id);
    setForm({
      name: c.name,
      role: c.role,
      referencePhotoUrl: c.referencePhotoUrl,
      facialTraits: c.facialTraits,
      physicalAppearance: c.physicalAppearance,
      clothing: c.clothing,
      personality: c.personality,
      voiceProfile: c.voiceProfile,
      dialogueStyle: c.dialogueStyle,
      relationships: c.relationships,
      characterArc: c.characterArc,
      sceneHistory: c.sceneHistory,
    });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-5">
        <form onSubmit={handleSubmit} className="rounded-2xl bg-[#111114] border border-white/10 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-white flex items-center gap-2">
              <UserSquare2 className="w-4 h-4 text-[#0EA5E9]" />
              {editingId ? 'Edit Character Bible' : 'Add Character'}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setForm(EMPTY_CHAR);
                }}
                className="text-xs text-[#98989D] hover:text-white cursor-pointer"
              >
                Cancel
              </button>
            )}
          </div>

          {error && (
            <div className="p-2.5 rounded-lg bg-amber-500/15 border border-amber-500/35 text-xs text-amber-200">
              {error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Character Name"
              className="px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
            />
            <input
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
              placeholder="Role (Lead, Antagonist...)"
              className="px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
            />
          </div>

          <div className="flex items-center gap-2">
            <input
              value={form.referencePhotoUrl}
              onChange={(e) => setForm({ ...form, referencePhotoUrl: e.target.value })}
              placeholder="Reference photo URL (/uploads/images/... or https://)"
              className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
            />
            <label className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-[#1A1A20] border border-white/10 text-xs font-semibold text-white cursor-pointer shrink-0">
              <Upload className="w-3.5 h-3.5" />
              <span>{uploading ? '...' : 'Upload'}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleUploadPhoto(f);
                }}
              />
            </label>
          </div>

          <textarea
            rows={2}
            value={form.facialTraits}
            onChange={(e) => setForm({ ...form, facialTraits: e.target.value })}
            placeholder="Facial characteristics (eyes, hair, marks, expression)"
            className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
          />
          <textarea
            rows={2}
            value={form.physicalAppearance}
            onChange={(e) => setForm({ ...form, physicalAppearance: e.target.value })}
            placeholder="Physical appearance (age, build, posture)"
            className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
          />
          <textarea
            rows={2}
            value={form.clothing}
            onChange={(e) => setForm({ ...form, clothing: e.target.value })}
            placeholder="Wardrobe / clothing continuity details"
            className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              value={form.voiceProfile}
              onChange={(e) => setForm({ ...form, voiceProfile: e.target.value })}
              placeholder="Voice profile (e.g. Kore / warm alto)"
              className="px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
            />
            <input
              value={form.dialogueStyle}
              onChange={(e) => setForm({ ...form, dialogueStyle: e.target.value })}
              placeholder="Dialogue style (clipped, poetic...)"
              className="px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
            />
          </div>
          <textarea
            rows={2}
            value={form.personality}
            onChange={(e) => setForm({ ...form, personality: e.target.value })}
            placeholder="Personality & motivations"
            className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
          />
          <input
            value={form.relationships}
            onChange={(e) => setForm({ ...form, relationships: e.target.value })}
            placeholder="Relationships with other characters"
            className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
          />
          <input
            value={form.characterArc}
            onChange={(e) => setForm({ ...form, characterArc: e.target.value })}
            placeholder="Character development arc"
            className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
          />
          <input
            value={form.sceneHistory}
            onChange={(e) => setForm({ ...form, sceneHistory: e.target.value })}
            placeholder="Scene appearances (e.g. Sc. 1, 3, 5)"
            className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-white"
          />

          <button
            type="submit"
            disabled={busy}
            className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-lg text-xs font-semibold bg-[#0EA5E9] hover:bg-[#38BDF8] text-[#03131F] disabled:opacity-50 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            {busy ? 'Saving...' : editingId ? 'Update Character' : 'Save to Character Bible'}
          </button>
        </form>
      </div>

      <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4 content-start">
        {characters.length === 0 ? (
          <div className="sm:col-span-2 rounded-2xl bg-[#111114] border border-dashed border-white/15 p-8 text-center text-xs text-[#8E8E93]">
            No characters yet. Add your cast to keep facial traits, clothing, and voice profiles consistent across every shot.
          </div>
        ) : (
          characters.map((c) => (
            <div key={c.id} className="rounded-2xl bg-[#111114] border border-white/10 overflow-hidden flex flex-col">
              <div className="h-44 bg-[#18181D] relative overflow-hidden">
                {c.referencePhotoUrl ? (
                  <img
                    src={c.referencePhotoUrl}
                    alt={c.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-top"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-3xl font-display font-bold text-white/25">
                    {c.name.slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/90 to-transparent" />
                <div className="absolute bottom-2.5 left-3 right-3">
                  <p className="font-display font-bold text-white text-base leading-tight">{c.name}</p>
                  <p className="text-[11px] text-[#0EA5E9] font-medium">{c.role || 'Cast'}</p>
                </div>
              </div>
              <div className="p-3.5 text-xs text-[#A1A1A6] space-y-1.5 flex-1">
                {c.clothing && <p><strong className="text-white/85">Wardrobe:</strong> {c.clothing}</p>}
                {c.facialTraits && <p><strong className="text-white/85">Look:</strong> {c.facialTraits}</p>}
                {c.voiceProfile && <p><strong className="text-white/85">Voice:</strong> {c.voiceProfile}</p>}
                {c.sceneHistory && <p><strong className="text-white/85">Scenes:</strong> {c.sceneHistory}</p>}
              </div>
              <div className="px-3.5 py-2.5 border-t border-white/8 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => handleEdit(c)}
                  className="text-xs font-semibold text-white hover:text-[#0EA5E9] cursor-pointer"
                >
                  Edit Bible
                </button>
                <button
                  type="button"
                  onClick={() => void filmDb.deleteCharacter(project.id, c.id).then(onRefresh)}
                  className="text-amber-300 hover:text-amber-200 cursor-pointer"
                  aria-label={`Delete ${c.name}`}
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
