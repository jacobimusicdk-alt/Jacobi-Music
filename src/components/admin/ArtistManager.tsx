import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ExternalLink,
  Plus,
  Search,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import type { ArtistWithStats, Host, HostSocialLinks } from '../../types/studio';
import { studioApi } from '../../lib/studioApi';
import { HOST_SOCIAL_PLATFORMS } from '../../utils/hostSocials';
import { PlatformLogo } from '../PlatformLogo';

interface ArtistManagerProps {
  hosts: Host[];
  token: string;
}

interface ArtistFormState {
  name: string;
  slug: string;
  tagline: string;
  genre: string;
  origin: string;
  location: string;
  label: string;
  formed_year: string;
  booking_email: string;
  image_url: string;
  banner_url: string;
  featured: boolean;
  linked_host_id: string;
  bio: string;
  full_bio: string;
  press_highlights_text: string;
  accent_hex: string;
  social_links: HostSocialLinks;
}

const EMPTY_FORM: ArtistFormState = {
  name: '',
  slug: '',
  tagline: '',
  genre: '',
  origin: 'Denmark',
  location: 'Copenhagen, Denmark',
  label: 'Independent',
  formed_year: new Date().getFullYear().toString(),
  booking_email: 'hello@jacobimusic.dk',
  image_url: '',
  banner_url: '',
  featured: false,
  linked_host_id: '',
  bio: '',
  full_bio: '',
  press_highlights_text: '',
  accent_hex: '#0EA5E9',
  social_links: {},
};

function toForm(a: ArtistWithStats): ArtistFormState {
  return {
    name: a.name,
    slug: a.slug,
    tagline: a.tagline,
    genre: a.genre,
    origin: a.origin,
    location: a.location,
    label: a.label,
    formed_year: a.formed_year,
    booking_email: a.booking_email,
    image_url: a.image_url,
    banner_url: a.banner_url || '',
    featured: a.featured,
    linked_host_id: a.linked_host_id || '',
    bio: a.bio,
    full_bio: a.full_bio,
    press_highlights_text: (a.press_highlights || []).join('\n'),
    accent_hex: a.accent_hex || '#0EA5E9',
    social_links: { ...(a.social_links || {}) },
  };
}

export function ArtistManager({ hosts, token }: ArtistManagerProps) {
  const [artists, setArtists] = useState<ArtistWithStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [form, setForm] = useState<ArtistFormState>(EMPTY_FORM);
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const loadArtists = useCallback(async (keepId?: string | null) => {
    setLoading(true);
    setError(null);
    try {
      const list = await studioApi.listArtists();
      setArtists(list);
      const targetId = keepId !== undefined ? keepId : selectedId;
      if (targetId) {
        const hit = list.find((a) => a.id === targetId);
        if (hit) {
          setSelectedId(hit.id);
          setForm(toForm(hit));
          return;
        }
      }
      if (list.length > 0 && keepId === undefined && !selectedId) {
        setSelectedId(list[0].id);
        setForm(toForm(list[0]));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load artists.');
    } finally {
      setLoading(false);
    }
  }, [selectedId]);

  useEffect(() => {
    void loadArtists(undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return artists;
    return artists.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        a.genre.toLowerCase().includes(q) ||
        (a.top_track_title || '').toLowerCase().includes(q)
    );
  }, [artists, search]);

  const handleSelect = (a: ArtistWithStats) => {
    setSelectedId(a.id);
    setForm(toForm(a));
    setFeedback(null);
    setError(null);
  };

  const handleNew = () => {
    setSelectedId(null);
    setForm(EMPTY_FORM);
    setFeedback(null);
    setError(null);
  };

  const handleUploadImage = async (file: File) => {
    setUploading(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await studioApi.uploadFile(file, token);
      setForm((prev) => ({ ...prev, image_url: res.url }));
      setFeedback('Image uploaded. Click Save profile to publish it live.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setError('Artist name is required.');
      return;
    }
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      const payload = {
        name: form.name.trim(),
        slug: form.slug.trim() || undefined,
        tagline: form.tagline.trim(),
        genre: form.genre.trim(),
        origin: form.origin.trim(),
        location: form.location.trim(),
        label: form.label.trim() || 'Independent',
        formed_year: form.formed_year.trim(),
        booking_email: form.booking_email.trim(),
        image_url: form.image_url.trim(),
        banner_url: form.banner_url.trim(),
        featured: form.featured,
        linked_host_id: form.linked_host_id || null,
        bio: form.bio.trim(),
        full_bio: form.full_bio.trim(),
        press_highlights: form.press_highlights_text
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean),
        accent_hex: form.accent_hex || '#0EA5E9',
        social_links: form.social_links,
      };
      if (selectedId) {
        const updated = await studioApi.updateArtist(selectedId, payload, token);
        setFeedback(`Saved "${updated.name}" live.`);
        await loadArtists(updated.id);
      } else {
        const created = await studioApi.createArtist(payload, token);
        setFeedback(`Created "${created.name}".`);
        await loadArtists(created.id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save artist profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedId) return;
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      await studioApi.deleteArtist(selectedId, token);
      setSelectedId(null);
      setForm(EMPTY_FORM);
      setFeedback('Artist profile deleted.');
      await loadArtists(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete artist profile.');
    } finally {
      setSaving(false);
    }
  };

  const activeArtist = artists.find((a) => a.id === selectedId) || null;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#1D2C47]">
            Artists &amp; Profiles
          </h2>
          <p className="text-sm text-[#4A586E]">
            Manage press portraits, bios, booking contacts, and public /artists profiles.
          </p>
        </div>

        <button
          type="button"
          onClick={handleNew}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[#1D2C47] hover:bg-[#2A3D5E] text-white cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New artist</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Roster List */}
        <aside className="lg:col-span-4 studio-card rounded-2xl p-4 space-y-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#697586] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search artists..."
              className="w-full pl-8 pr-3 py-2 rounded-xl bg-[#F6F2EA] border border-[#E4DAC9] text-xs text-[#1D2C47] placeholder:text-[#697586] focus:outline-none focus:border-[#1D2C47]"
            />
          </div>

          <div className="max-h-[640px] overflow-y-auto divide-y divide-[#ECE5D8]">
            {loading ? (
              <p className="text-xs text-[#697586] py-6 text-center">Loading artists...</p>
            ) : filtered.length === 0 ? (
              <p className="text-xs text-[#697586] py-6 text-center">No artists found.</p>
            ) : (
              filtered.map((a) => {
                const isSelected = a.id === selectedId;
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => handleSelect(a)}
                    className={`w-full flex items-center gap-3 p-2.5 text-left transition-colors cursor-pointer rounded-xl ${
                      isSelected ? 'bg-[#ECE5D8]' : 'hover:bg-[#F6F2EA]'
                    }`}
                  >
                    <div className="w-11 h-11 rounded-lg overflow-hidden bg-[#1D2C47] text-white flex items-center justify-center shrink-0 font-display text-sm font-bold">
                      {a.image_url ? (
                        <img
                          src={a.image_url}
                          alt={a.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover object-top"
                        />
                      ) : (
                        <span>{a.name.slice(0, 2).toUpperCase()}</span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <p className="text-sm font-bold text-[#1D2C47] truncate">{a.name}</p>
                        {a.featured && (
                          <Star className="w-3 h-3 text-[#C2410C] shrink-0 fill-[#C2410C]" />
                        )}
                      </div>
                      <p className="text-xs text-[#697586] truncate">
                        {a.genre || 'Music'} · {a.total_votes} votes
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Editor Form */}
        <form onSubmit={handleSave} className="lg:col-span-8 studio-card rounded-2xl p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E4DAC9]">
            <h3 className="font-display text-lg font-bold text-[#1D2C47]">
              {selectedId ? `Edit · ${form.name || 'Artist'}` : 'Create new artist profile'}
            </h3>
            {activeArtist && (
              <a
                href={`/artists/${encodeURIComponent(activeArtist.slug)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D2C47] hover:underline"
              >
                <span>View live profile</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>

          {error && (
            <div className="rounded-xl bg-[#FEE2E2] border border-[#FCA5A5] px-3.5 py-2.5 text-xs font-medium text-[#38BDF8]">
              {error}
            </div>
          )}
          {feedback && (
            <div className="rounded-xl bg-[#DCFCE7] border border-[#86EFAC] px-3.5 py-2.5 text-xs font-medium text-[#166534]">
              {feedback}
            </div>
          )}

          {/* Portrait + Upload */}
          <div className="flex flex-col sm:flex-row gap-4 items-start">
            <div className="w-28 h-28 rounded-xl overflow-hidden bg-[#1D2C47] text-white flex items-center justify-center shrink-0 font-display text-3xl font-bold">
              {form.image_url ? (
                <img
                  src={form.image_url}
                  alt={form.name || 'Artist preview'}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-top"
                />
              ) : (
                <span>{(form.name || 'JM').slice(0, 2).toUpperCase()}</span>
              )}
            </div>

            <div className="flex-1 w-full space-y-2">
              <label className="block text-xs font-semibold text-[#4A586E]">
                Press portrait image
              </label>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={form.image_url}
                  onChange={(e) => setForm((p) => ({ ...p, image_url: e.target.value }))}
                  placeholder="/assets/artists/artist.jpg or upload"
                  className="flex-1 min-w-[200px] px-3 py-2 rounded-xl bg-[#F6F2EA] border border-[#E4DAC9] text-xs text-[#1D2C47]"
                />
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleUploadImage(f);
                  }}
                />
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => fileRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#ECE5D8] hover:bg-[#E2D8C7] text-xs font-semibold text-[#1D2C47] cursor-pointer disabled:opacity-50"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploading ? 'Uploading...' : 'Upload photo'}</span>
                </button>
              </div>
              <label className="block text-xs font-semibold text-[#4A586E] pt-1">
                Cover banner image (optional)
                <input
                  type="text"
                  value={form.banner_url}
                  onChange={(e) => setForm((p) => ({ ...p, banner_url: e.target.value }))}
                  placeholder="Optional wide banner URL (defaults to artist photo)"
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-[#F6F2EA] border border-[#E4DAC9] text-xs font-normal text-[#1D2C47]"
                />
              </label>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#1D2C47] pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.featured}
                  onChange={(e) => setForm((p) => ({ ...p, featured: e.target.checked }))}
                />
                <span>Feature this artist in the /artists spotlight</span>
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 text-xs font-semibold text-[#4A586E]">
              <span>Artist name</span>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[#F6F2EA] border border-[#E4DAC9] text-sm font-normal text-[#1D2C47]"
              />
            </label>
            <label className="space-y-1 text-xs font-semibold text-[#4A586E]">
              <span>URL slug</span>
              <input
                type="text"
                value={form.slug}
                onChange={(e) => setForm((p) => ({ ...p, slug: e.target.value }))}
                placeholder="auto-generated from name"
                className="w-full px-3 py-2 rounded-xl bg-[#F6F2EA] border border-[#E4DAC9] text-sm font-normal text-[#1D2C47]"
              />
            </label>
            <label className="sm:col-span-2 space-y-1 text-xs font-semibold text-[#4A586E]">
              <span>Tagline</span>
              <input
                type="text"
                value={form.tagline}
                onChange={(e) => setForm((p) => ({ ...p, tagline: e.target.value }))}
                placeholder="Short editorial one-liner"
                className="w-full px-3 py-2 rounded-xl bg-[#F6F2EA] border border-[#E4DAC9] text-sm font-normal text-[#1D2C47]"
              />
            </label>
            <label className="space-y-1 text-xs font-semibold text-[#4A586E]">
              <span>Genre</span>
              <input
                type="text"
                value={form.genre}
                onChange={(e) => setForm((p) => ({ ...p, genre: e.target.value }))}
                placeholder="Indie Pop, Dream Pop..."
                className="w-full px-3 py-2 rounded-xl bg-[#F6F2EA] border border-[#E4DAC9] text-sm font-normal text-[#1D2C47]"
              />
            </label>
            <label className="space-y-1 text-xs font-semibold text-[#4A586E]">
              <span>Label</span>
              <input
                type="text"
                value={form.label}
                onChange={(e) => setForm((p) => ({ ...p, label: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[#F6F2EA] border border-[#E4DAC9] text-sm font-normal text-[#1D2C47]"
              />
            </label>
            <label className="space-y-1 text-xs font-semibold text-[#4A586E]">
              <span>Origin</span>
              <input
                type="text"
                value={form.origin}
                onChange={(e) => setForm((p) => ({ ...p, origin: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[#F6F2EA] border border-[#E4DAC9] text-sm font-normal text-[#1D2C47]"
              />
            </label>
            <label className="space-y-1 text-xs font-semibold text-[#4A586E]">
              <span>Current location</span>
              <input
                type="text"
                value={form.location}
                onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[#F6F2EA] border border-[#E4DAC9] text-sm font-normal text-[#1D2C47]"
              />
            </label>
            <label className="space-y-1 text-xs font-semibold text-[#4A586E]">
              <span>Active since</span>
              <input
                type="text"
                value={form.formed_year}
                onChange={(e) => setForm((p) => ({ ...p, formed_year: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[#F6F2EA] border border-[#E4DAC9] text-sm font-normal text-[#1D2C47]"
              />
            </label>
            <label className="space-y-1 text-xs font-semibold text-[#4A586E]">
              <span>Booking / press email</span>
              <input
                type="email"
                value={form.booking_email}
                onChange={(e) => setForm((p) => ({ ...p, booking_email: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[#F6F2EA] border border-[#E4DAC9] text-sm font-normal text-[#1D2C47]"
              />
            </label>
            <label className="space-y-1 text-xs font-semibold text-[#4A586E]">
              <span>Link to Studio A host (optional)</span>
              <select
                value={form.linked_host_id}
                onChange={(e) => setForm((p) => ({ ...p, linked_host_id: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[#F6F2EA] border border-[#E4DAC9] text-sm font-normal text-[#1D2C47]"
              >
                <option value="">Independent artist (no host link)</option>
                {hosts.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name} ({h.role})
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-xs font-semibold text-[#4A586E]">
              <span>Accent color (monogram fallback)</span>
              <input
                type="color"
                value={form.accent_hex}
                onChange={(e) => setForm((p) => ({ ...p, accent_hex: e.target.value }))}
                className="w-full h-10 px-1 py-1 rounded-xl bg-[#F6F2EA] border border-[#E4DAC9] cursor-pointer"
              />
            </label>
          </div>

          <div className="space-y-3">
            <label className="block space-y-1 text-xs font-semibold text-[#4A586E]">
              <span>Short intro bio</span>
              <textarea
                rows={2}
                value={form.bio}
                onChange={(e) => setForm((p) => ({ ...p, bio: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[#F6F2EA] border border-[#E4DAC9] text-sm font-normal text-[#1D2C47]"
              />
            </label>
            <label className="block space-y-1 text-xs font-semibold text-[#4A586E]">
              <span>Full artist story</span>
              <textarea
                rows={5}
                value={form.full_bio}
                onChange={(e) => setForm((p) => ({ ...p, full_bio: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl bg-[#F6F2EA] border border-[#E4DAC9] text-sm font-normal text-[#1D2C47]"
              />
            </label>
            <label className="block space-y-1 text-xs font-semibold text-[#4A586E]">
              <span>Press highlights (one per line)</span>
              <textarea
                rows={3}
                value={form.press_highlights_text}
                onChange={(e) =>
                  setForm((p) => ({ ...p, press_highlights_text: e.target.value }))
                }
                className="w-full px-3 py-2 rounded-xl bg-[#F6F2EA] border border-[#E4DAC9] text-sm font-normal text-[#1D2C47]"
              />
            </label>
          </div>

          <div className="space-y-3 pt-2 border-t border-[#E4DAC9]">
            <p className="text-xs font-bold text-[#1D2C47]">Streaming &amp; social profiles</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {HOST_SOCIAL_PLATFORMS.map((platform) => (
                <label
                  key={platform.key}
                  className="space-y-1 text-xs font-semibold text-[#4A586E]"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <PlatformLogo platform={platform.key} className="w-3.5 h-3.5 shrink-0" />
                    <span>{platform.label}</span>
                  </span>
                  <input
                    type="text"
                    value={form.social_links[platform.key] || ''}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        social_links: { ...p.social_links, [platform.key]: e.target.value },
                      }))
                    }
                    placeholder={platform.placeholder}
                    className="w-full px-3 py-2 rounded-xl bg-[#F6F2EA] border border-[#E4DAC9] text-xs font-normal text-[#1D2C47]"
                  />
                </label>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#E4DAC9]">
            {selectedId ? (
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleDelete()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-[#38BDF8] hover:bg-[#FEE2E2] cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>
            ) : (
              <span />
            )}

            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-[#1D2C47] hover:bg-[#2A3D5E] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Saving...' : selectedId ? 'Save profile' : 'Create artist'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
