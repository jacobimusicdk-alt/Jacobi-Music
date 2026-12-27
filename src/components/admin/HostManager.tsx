import { useEffect, useState, type DragEvent, type FormEvent } from 'react';
import { ExternalLink, Link2, Plus, Trash2, Upload, Volume2 } from 'lucide-react';
import type { Host, HostPosition, HostSocialLinks } from '../../types/studio';
import { studioApi } from '../../lib/studioApi';
import { getAvailableVoices, speakAsHost } from '../../utils/hostSpeech';
import { HOST_SOCIAL_PLATFORMS, slugifyClient } from '../../utils/hostSocials';
import { PlatformLogo } from '../PlatformLogo';

interface HostManagerProps {
  hosts: Host[];
  token: string;
}

const STUDIO_BG = '/assets/aistudio/1121_13b6aa37.png';
const POSITION_LABELS: Record<HostPosition, string> = {
  left: 'Left',
  center: 'Center',
  right: 'Right',
};

interface HostFormState {
  slug: string;
  name: string;
  role: string;
  tagline: string;
  bio: string;
  full_bio: string;
  location: string;
  hometown: string;
  show_slot: string;
  specialtiesText: string;
  genresText: string;
  funFactsText: string;
  catchphrase: string;
  email: string;
  social_links: HostSocialLinks;
  avatar_url: string;
  voice_name: string;
  voice_pitch: number;
  voice_rate: number;
  voice_lang: string;
  personality_prompt: string;
  color: string;
  position: HostPosition;
  active: boolean;
}

const EMPTY_FORM: HostFormState = {
  slug: '',
  name: '',
  role: 'TV Host',
  tagline: '',
  bio: '',
  full_bio: '',
  location: 'Copenhagen · Studio A',
  hometown: '',
  show_slot: '',
  specialtiesText: '',
  genresText: '',
  funFactsText: '',
  catchphrase: '',
  email: '',
  social_links: {},
  avatar_url: '',
  voice_name: '',
  voice_pitch: 1.0,
  voice_rate: 1.0,
  voice_lang: 'en-US',
  personality_prompt: '',
  color: '#F2A634',
  position: 'center',
  active: true,
};

function splitCommaList(value: string): string[] {
  return value
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean);
}

function splitLinesList(value: string): string[] {
  return value
    .split('\n')
    .map((v) => v.trim())
    .filter(Boolean);
}

function countSocialLinks(links?: HostSocialLinks): number {
  if (!links) return 0;
  return Object.values(links).filter((v) => typeof v === 'string' && v.trim().length > 0).length;
}

export function HostManager({ hosts, token }: HostManagerProps) {
  const [selectedId, setSelectedId] = useState<string | null>(hosts[0]?.id ?? null);
  const [form, setForm] = useState<HostFormState>(EMPTY_FORM);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragHostId, setDragHostId] = useState<string | null>(null);
  const [dragOverPos, setDragOverPos] = useState<HostPosition | null>(null);

  useEffect(() => {
    const loadVoices = () => setVoices(getAvailableVoices());
    loadVoices();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
      return () => window.speechSynthesis.removeEventListener?.('voiceschanged', loadVoices);
    }
  }, []);

  useEffect(() => {
    const target = hosts.find((h) => h.id === selectedId);
    if (target) {
      setForm({
        slug: target.slug || slugifyClient(target.name),
        name: target.name,
        role: target.role,
        tagline: target.tagline || '',
        bio: target.bio || '',
        full_bio: target.full_bio || '',
        location: target.location || '',
        hometown: target.hometown || '',
        show_slot: target.show_slot || '',
        specialtiesText: (target.specialties || []).join(', '),
        genresText: (target.favorite_genres || []).join(', '),
        funFactsText: (target.fun_facts || []).join('\n'),
        catchphrase: target.catchphrase || '',
        email: target.email || '',
        social_links: { ...(target.social_links || {}) },
        avatar_url: target.avatar_url || '',
        voice_name: target.voice_name || '',
        voice_pitch: target.voice_pitch,
        voice_rate: target.voice_rate,
        voice_lang: target.voice_lang || 'en-US',
        personality_prompt: target.personality_prompt || '',
        color: target.color || '#F2A634',
        position: target.position,
        active: target.active,
      });
    }
  }, [selectedId, hosts]);

  const handleNew = () => {
    setSelectedId(null);
    setForm(EMPTY_FORM);
    setError(null);
    setFeedback(null);
  };

  const handleUploadAvatar = async (file: File) => {
    setUploading(true);
    setError(null);
    try {
      const res = await studioApi.uploadFile(file, token);
      setForm((prev) => ({ ...prev, avatar_url: res.url }));
      setFeedback('Image uploaded. Remember to save the host profile.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not upload image.');
    } finally {
      setUploading(false);
    }
  };

  const handleSocialChange = (key: keyof HostSocialLinks, value: string) => {
    setForm((prev) => ({
      ...prev,
      social_links: {
        ...prev.social_links,
        [key]: value,
      },
    }));
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      const cleanedSocial: HostSocialLinks = {};
      for (const platform of HOST_SOCIAL_PLATFORMS) {
        const val = (form.social_links[platform.key] ?? '').trim();
        if (val) cleanedSocial[platform.key] = val;
      }

      const payload: Partial<Host> = {
        slug: slugifyClient(form.slug || form.name),
        name: form.name.trim(),
        role: form.role.trim(),
        tagline: form.tagline.trim(),
        bio: form.bio.trim(),
        full_bio: form.full_bio.trim(),
        location: form.location.trim(),
        hometown: form.hometown.trim(),
        show_slot: form.show_slot.trim(),
        specialties: splitCommaList(form.specialtiesText),
        favorite_genres: splitCommaList(form.genresText),
        fun_facts: splitLinesList(form.funFactsText),
        catchphrase: form.catchphrase.trim(),
        email: form.email.trim(),
        social_links: cleanedSocial,
        avatar_url: form.avatar_url.trim(),
        voice_name: form.voice_name,
        voice_pitch: form.voice_pitch,
        voice_rate: form.voice_rate,
        voice_lang: form.voice_lang,
        personality_prompt: form.personality_prompt.trim(),
        color: form.color,
        position: form.position,
        active: form.active,
      };

      if (selectedId) {
        await studioApi.updateHost(selectedId, payload, token);
        setFeedback('Host profile and social links saved live.');
      } else {
        const created = await studioApi.createHost(payload, token);
        setSelectedId(created.id);
        setFeedback('New host profile created.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save host profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setError(null);
    try {
      await studioApi.deleteHost(id, token);
      if (selectedId === id) handleNew();
      setFeedback('Host deleted.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete host.');
    }
  };

  const handleDropPosition = async (pos: HostPosition, e: DragEvent) => {
    e.preventDefault();
    setDragOverPos(null);
    const id = e.dataTransfer.getData('text/plain') || dragHostId;
    setDragHostId(null);
    if (!id) return;
    try {
      await studioApi.updateHost(id, { position: pos, active: true }, token);
      setFeedback(`Host moved to ${POSITION_LABELS[pos]} in the studio.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not move host.');
    }
  };

  const liveSlug = slugifyClient(form.slug || form.name);

  return (
    <div className="space-y-6">
      {/* Interactive Drag-and-Drop Studio Positioning Map */}
      <div className="studio-card rounded-3xl p-5 space-y-3">
        <div>
          <p className="text-[11px] font-semibold text-[#C84B31]">Stage layout</p>
          <h2 className="font-display text-lg font-bold text-[#1D2C47]">
            Place hosts in the studio
          </h2>
          <p className="text-xs text-[#697586]">
            Drag a host into Left, Center, or Right — updates go live immediately.
          </p>
        </div>

        <div className="relative rounded-2xl overflow-hidden border border-[#DFD3C0] aspect-[21/7] min-h-[160px] bg-[#152238]">
          <img
            src={STUDIO_BG}
            alt="Studio stage overview"
            className="absolute inset-0 w-full h-full object-cover object-center opacity-55"
          />
          <div className="relative z-10 grid grid-cols-3 h-full gap-3 p-3 sm:p-4">
            {(['left', 'center', 'right'] as HostPosition[]).map((pos) => {
              const zoneHosts = hosts.filter((h) => h.position === pos);
              const isOver = dragOverPos === pos;
              return (
                <div
                  key={pos}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverPos(pos);
                  }}
                  onDragLeave={() => setDragOverPos(null)}
                  onDrop={(e) => void handleDropPosition(pos, e)}
                  className={`rounded-2xl border-2 border-dashed p-2.5 flex flex-col gap-2 transition-colors backdrop-blur-sm ${
                    isOver
                      ? 'border-[#F2A634] bg-[#F2A634]/25'
                      : 'border-white/35 bg-[#152238]/55'
                  }`}
                >
                  <span className="text-[11px] font-bold text-[#FBD38D] text-center">
                    {POSITION_LABELS[pos]}
                  </span>
                  <div className="flex flex-wrap gap-1.5 justify-center">
                    {zoneHosts.map((h) => (
                      <div
                        key={h.id}
                        draggable
                        onDragStart={(e) => {
                          setDragHostId(h.id);
                          e.dataTransfer.setData('text/plain', h.id);
                        }}
                        onClick={() => setSelectedId(h.id)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-semibold cursor-grab active:cursor-grabbing border ${
                          h.active
                            ? 'bg-white text-[#1D2C47] border-white'
                            : 'bg-white/25 text-white border-white/30'
                        }`}
                      >
                        <span className="truncate max-w-[90px]">{h.name.split(' ')[0]}</span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Host List + Profile Editor Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-4 studio-card rounded-3xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold text-[#1D2C47]">
              Host Profiles ({hosts.length})
            </h3>
            <button
              type="button"
              onClick={handleNew}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold studio-btn-amber cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New host</span>
            </button>
          </div>

          <div className="divide-y divide-[#EDE5D8]">
            {hosts.map((host) => {
              const linkCount = countSocialLinks(host.social_links);
              return (
                <button
                  key={host.id}
                  type="button"
                  onClick={() => setSelectedId(host.id)}
                  className={`w-full py-3 px-2.5 rounded-xl text-left flex items-center gap-3 transition-colors cursor-pointer ${
                    selectedId === host.id ? 'bg-[#FAF1E1]' : 'hover:bg-[#FAF7F2]'
                  }`}
                >
                  <div
                    className="w-11 h-11 rounded-xl overflow-hidden bg-[#ECE5D8] shrink-0 border-2"
                    style={{ borderColor: host.color }}
                  >
                    {host.avatar_url && (
                      <img
                        src={host.avatar_url}
                        alt={host.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover object-top"
                      />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-sm font-bold text-[#1D2C47] truncate">
                      {host.name}
                    </p>
                    <p className="text-[11px] text-[#697586] truncate">
                      {host.role} · {POSITION_LABELS[host.position]}
                      {!host.active ? ' · Backstage' : ''}
                    </p>
                    <p className="text-[10px] text-[#8A7E6E] truncate">
                      {linkCount > 0 ? `${linkCount} social link${linkCount === 1 ? '' : 's'}` : 'No social links yet'}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <form
          onSubmit={handleSave}
          className="lg:col-span-8 studio-card rounded-3xl p-5 sm:p-6 space-y-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EDE5D8]">
            <div>
              <h3 className="font-display text-lg font-bold text-[#1D2C47]">
                {selectedId ? `Edit profile · ${form.name || 'Host'}` : 'Create new host profile'}
              </h3>
              {liveSlug && (
                <p className="text-[11px] text-[#697586] font-mono">
                  Public URL: /crew/{liveSlug}
                </p>
              )}
            </div>
            <div className="flex items-center gap-2">
              {selectedId && liveSlug && (
                <a
                  href={`/crew/${encodeURIComponent(liveSlug)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#ECE5D8] hover:bg-[#E2D8C7] text-[#1D2C47]"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>View live profile</span>
                </a>
              )}
              {selectedId && (
                <button
                  type="button"
                  onClick={() => void handleDelete(selectedId)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold text-[#B33922] bg-[#FCECE8] hover:bg-[#F7DCD5] cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </button>
              )}
            </div>
          </div>

          {error && (
            <p className="text-xs text-[#B33922] bg-[#FCECE8] border border-[#F2C6BA] rounded-xl px-3 py-2">
              {error}
            </p>
          )}
          {feedback && (
            <p className="text-xs text-[#1E6B45] bg-[#E7F6EE] border border-[#B9E2CC] rounded-xl px-3 py-2">
              {feedback}
            </p>
          )}

          {/* Section 1: Identity & Story */}
          <div className="space-y-4">
            <h4 className="font-display text-sm font-bold text-[#1D2C47]">
              Identity &amp; Who They Are
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#1D2C47]">Name</label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                  className="studio-input w-full rounded-xl px-3 py-2 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#1D2C47]">Role</label>
                <input
                  type="text"
                  required
                  value={form.role}
                  onChange={(e) => setForm((p) => ({ ...p, role: e.target.value }))}
                  className="studio-input w-full rounded-xl px-3 py-2 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#1D2C47]">Tagline / Archetype</label>
                <input
                  type="text"
                  value={form.tagline}
                  onChange={(e) => setForm((p) => ({ ...p, tagline: e.target.value }))}
                  placeholder="e.g. The Warm Prime-Time Anchor"
                  className="studio-input w-full rounded-xl px-3 py-2 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#1D2C47]">Profile URL Slug</label>
                <input
                  type="text"
                  value={form.slug}
                  onChange={(e) => setForm((p) => ({ ...p, slug: e.target.value }))}
                  placeholder="lily-cobi"
                  className="studio-input w-full rounded-xl px-3 py-2 text-sm font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#1D2C47]">Show Slot / Schedule</label>
                <input
                  type="text"
                  value={form.show_slot}
                  onChange={(e) => setForm((p) => ({ ...p, show_slot: e.target.value }))}
                  placeholder="Mon–Fri 20:00 CET"
                  className="studio-input w-full rounded-xl px-3 py-2 text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#1D2C47]">Studio Location</label>
                <input
                  type="text"
                  value={form.location}
                  onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))}
                  placeholder="Copenhagen · Studio A"
                  className="studio-input w-full rounded-xl px-3 py-2 text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#1D2C47]">Hometown / Background</label>
                <input
                  type="text"
                  value={form.hometown}
                  onChange={(e) => setForm((p) => ({ ...p, hometown: e.target.value }))}
                  placeholder="Aarhus, Denmark"
                  className="studio-input w-full rounded-xl px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#1D2C47]">
                Short Bio (shown on cards &amp; SEO)
              </label>
              <textarea
                rows={2}
                value={form.bio}
                onChange={(e) => setForm((p) => ({ ...p, bio: e.target.value }))}
                className="studio-input w-full rounded-xl px-3 py-2 text-sm"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#1D2C47]">
                Full Profile Story (blank line creates a new paragraph)
              </label>
              <textarea
                rows={5}
                value={form.full_bio}
                onChange={(e) => setForm((p) => ({ ...p, full_bio: e.target.value }))}
                placeholder="Tell viewers who this host is, their musical journey, and what they bring to Studio A..."
                className="studio-input w-full rounded-xl px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#1D2C47]">Signature Catchphrase</label>
                <input
                  type="text"
                  value={form.catchphrase}
                  onChange={(e) => setForm((p) => ({ ...p, catchphrase: e.target.value }))}
                  placeholder="Keep your volume up..."
                  className="studio-input w-full rounded-xl px-3 py-2 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#1D2C47]">
                  Public Booking / Press Email (optional)
                </label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                  placeholder="host@jacobimusictv.com"
                  className="studio-input w-full rounded-xl px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#1D2C47]">
                  Specialties (comma-separated)
                </label>
                <input
                  type="text"
                  value={form.specialtiesText}
                  onChange={(e) => setForm((p) => ({ ...p, specialtiesText: e.target.value }))}
                  placeholder="Breaking News, Interviews, Chart Analysis"
                  className="studio-input w-full rounded-xl px-3 py-2 text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#1D2C47]">
                  Favorite Genres (comma-separated)
                </label>
                <input
                  type="text"
                  value={form.genresText}
                  onChange={(e) => setForm((p) => ({ ...p, genresText: e.target.value }))}
                  placeholder="Indie Pop, Neo-Soul, Alternative"
                  className="studio-input w-full rounded-xl px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#1D2C47]">
                Fun Facts &amp; Studio Notes (one per line)
              </label>
              <textarea
                rows={3}
                value={form.funFactsText}
                onChange={(e) => setForm((p) => ({ ...p, funFactsText: e.target.value }))}
                placeholder={'Collects vintage broadcast microphones.\nNever goes live without reviewing cue sheets twice.'}
                className="studio-input w-full rounded-xl px-3 py-2 text-xs"
              />
            </div>
          </div>

          {/* Section 2: Social Media Links */}
          <div className="rounded-2xl bg-[#FAF7F2] border border-[#E4DAC9] p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Link2 className="w-4 h-4 text-[#C84B31]" />
              <div>
                <h4 className="font-display text-sm font-bold text-[#1D2C47]">
                  Social Media &amp; Music Links
                </h4>
                <p className="text-[11px] text-[#697586]">
                  Only filled-in links appear on the public host profile (use full https:// URLs).
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {HOST_SOCIAL_PLATFORMS.map((platform) => (
                <label key={platform.key} className="space-y-1 block">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#1D2C47]">
                    <PlatformLogo platform={platform.key} className="w-3.5 h-3.5 shrink-0" />
                    <span>{platform.label}</span>
                  </span>
                  <input
                    type="url"
                    value={form.social_links[platform.key] ?? ''}
                    onChange={(e) => handleSocialChange(platform.key, e.target.value)}
                    placeholder={platform.placeholder}
                    className={`studio-input w-full rounded-xl px-3 py-2 text-xs bg-white ${
                      platform.key === 'linkedin' ? 'border-[#0A66C2]/50 focus:border-[#0A66C2]' : ''
                    }`}
                  />
                </label>
              ))}
            </div>
          </div>

          {/* Section 3: Photo, Appearance & AI Script Voice */}
          <div className="space-y-4 pt-2 border-t border-[#EDE5D8]">
            <h4 className="font-display text-sm font-bold text-[#1D2C47]">
              Portrait, Stage &amp; Script Settings
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
              <div className="space-y-1 sm:col-span-2">
                <label className="text-xs font-semibold text-[#1D2C47]">Photo / Avatar URL</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={form.avatar_url}
                    onChange={(e) => setForm((p) => ({ ...p, avatar_url: e.target.value }))}
                    placeholder="/assets/..."
                    className="studio-input flex-1 rounded-xl px-3 py-2 text-xs"
                  />
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-[#ECE5D8] hover:bg-[#E2D8C7] text-[#1D2C47] cursor-pointer whitespace-nowrap">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploading ? 'Uploading...' : 'Upload'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleUploadAvatar(f);
                      }}
                    />
                  </label>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="space-y-1 flex-1">
                  <label className="text-xs font-semibold text-[#1D2C47] block">Color</label>
                  <input
                    type="color"
                    value={form.color}
                    onChange={(e) => setForm((p) => ({ ...p, color: e.target.value }))}
                    className="w-full h-9 rounded-xl border border-[#DDD2C0] bg-white cursor-pointer"
                  />
                </div>
                <div className="space-y-1 flex-1">
                  <label className="text-xs font-semibold text-[#1D2C47] block">Position</label>
                  <select
                    value={form.position}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, position: e.target.value as HostPosition }))
                    }
                    className="studio-input w-full rounded-xl px-2 py-2 text-xs"
                  >
                    <option value="left">Left</option>
                    <option value="center">Center</option>
                    <option value="right">Right</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#1D2C47]">
                Personality prompt (for AI show scripts)
              </label>
              <textarea
                rows={3}
                value={form.personality_prompt}
                onChange={(e) => setForm((p) => ({ ...p, personality_prompt: e.target.value }))}
                placeholder="Describe the host's tone, style, and interests..."
                className="studio-input w-full rounded-xl px-3 py-2 text-sm"
              />
            </div>

            {/* Voice Settings */}
            <div className="rounded-2xl bg-[#FAF7F2] border border-[#E4DAC9] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-[#1D2C47]">Voice settings (Web Speech)</p>
                <button
                  type="button"
                  onClick={() =>
                    speakAsHost(
                      `Hi! I'm ${form.name || 'your host'} and I'm a ${form.role} on Jacobi Music TV.`,
                      form
                    )
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-[#DDD2C0] text-[11px] font-semibold text-[#1D2C47] cursor-pointer"
                >
                  <Volume2 className="w-3 h-3" />
                  <span>Test voice</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select
                  value={form.voice_name}
                  onChange={(e) => setForm((p) => ({ ...p, voice_name: e.target.value }))}
                  className="studio-input rounded-xl px-3 py-2 text-xs"
                >
                  <option value="">Automatic English voice</option>
                  {voices.map((v) => (
                    <option key={v.name} value={v.name}>
                      {v.name} ({v.lang})
                    </option>
                  ))}
                </select>

                <label className="text-xs text-[#4A586E] flex flex-col gap-1">
                  <span>Pitch: {form.voice_pitch.toFixed(2)}</span>
                  <input
                    type="range"
                    min={0.6}
                    max={1.6}
                    step={0.02}
                    value={form.voice_pitch}
                    onChange={(e) => setForm((p) => ({ ...p, voice_pitch: Number(e.target.value) }))}
                    className="accent-[#F2A634]"
                  />
                </label>

                <label className="text-xs text-[#4A586E] flex flex-col gap-1">
                  <span>Rate: {form.voice_rate.toFixed(2)}</span>
                  <input
                    type="range"
                    min={0.75}
                    max={1.35}
                    step={0.02}
                    value={form.voice_rate}
                    onChange={(e) => setForm((p) => ({ ...p, voice_rate: Number(e.target.value) }))}
                    className="accent-[#F2A634]"
                  />
                </label>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#1D2C47] cursor-pointer">
              <input
                type="checkbox"
                checked={form.active}
                onChange={(e) => setForm((p) => ({ ...p, active: e.target.checked }))}
                className="w-4 h-4 accent-[#C84B31]"
              />
              <span>Active on stage in the studio</span>
            </label>

            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 rounded-xl text-xs font-bold studio-btn-amber cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Saving...' : selectedId ? 'Save profile' : 'Create host'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
