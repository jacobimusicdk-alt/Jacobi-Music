import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Disc3,
  Mail,
  MapPin,
  Radio,
  X,
} from 'lucide-react';
import type { ArtistDetailResponse } from '../../types/studio';
import { getHostScenes } from '../../data/hostMedia';
import { DEFAULT_STUDIO_SEO, updateClientSeo } from '../../lib/seoClient';
import { studioApi } from '../../lib/studioApi';
import { extractSocialHandle, getActiveSocialLinks } from '../../utils/hostSocials';
import { PlatformLogo } from '../PlatformLogo';
import { SiteFooter } from '../SiteFooter';
import { SiteHeader } from '../SiteHeader';
import { ArtistPortrait } from './ArtistsPage';

interface ArtistProfilePageProps {
  slug: string;
  onNavigate: (path: string) => void;
  onOpenAdmin: () => void;
}

type ProfileTab = 'posts' | 'about' | 'music' | 'photos';

interface GalleryPhoto {
  id: string;
  src: string;
  label: string;
  caption: string;
  category: string;
}

function formatDuration(seconds: number): string {
  if (!seconds || seconds <= 0) return '—';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function ArtistProfilePage({
  slug,
  onNavigate,
  onOpenAdmin,
}: ArtistProfilePageProps) {
  const [detail, setDetail] = useState<ArtistDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<ProfileTab>('posts');
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    setTab('posts');
    setLightboxIdx(null);
    studioApi
      .getArtistDetail(slug)
      .then((res) => {
        if (!active) return;
        setDetail(res);
      })
      .catch((err) => {
        if (!active) return;
        setDetail(null);
        setError(err instanceof Error ? err.message : 'Artist profile not found.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  useEffect(() => {
    if (!detail) return;
    const { artist } = detail;
    const socialUrls = getActiveSocialLinks(artist.social_links).map((s) => s.url);
    updateClientSeo({
      title: `${artist.name} — ${artist.genre || 'Artist'} | Jacobi Music TV`,
      description: artist.bio || artist.full_bio.slice(0, 160),
      type: 'profile',
      image: artist.image_url || undefined,
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'MusicGroup',
        name: artist.name,
        ...(artist.genre ? { genre: artist.genre } : {}),
        description: artist.bio,
        ...(artist.image_url ? { image: artist.image_url } : {}),
        ...(socialUrls.length > 0 ? { sameAs: socialUrls } : {}),
      },
    });
    return () => {
      updateClientSeo(DEFAULT_STUDIO_SEO);
    };
  }, [detail]);

  const linkedScenes = useMemo(
    () => (detail?.linked_host ? getHostScenes(detail.linked_host) : []),
    [detail?.linked_host]
  );

  // Build deduplicated photo gallery from portrait, cover, studio scenes, track covers, and post covers
  const photos: GalleryPhoto[] = useMemo(() => {
    if (!detail) return [];
    const seen = new Set<string>();
    const list: GalleryPhoto[] = [];
    const add = (src: string | undefined, id: string, label: string, caption: string, category: string) => {
      const clean = (src || '').trim();
      if (!clean || seen.has(clean)) return;
      seen.add(clean);
      list.push({ id, src: clean, label, caption, category });
    };

    const { artist, tracks, posts } = detail;
    add(artist.image_url, 'portrait', `${artist.name} — Press Portrait`, artist.tagline || artist.bio || artist.name, 'Portrait');
    add(artist.banner_url, 'banner', `${artist.name} — Cover Photo`, `Official cover photo for ${artist.name}.`, 'Cover');

    for (const s of linkedScenes) {
      add(s.src, `scene-${s.id}`, s.label, s.caption, s.category);
    }
    for (const t of tracks) {
      add(t.cover_url, `track-${t.id}`, t.title, `Cover artwork for “${t.title}” by ${artist.name}.`, 'Release');
    }
    for (const p of posts) {
      add(p.cover_url, `post-${p.id}`, p.title, p.excerpt || p.title, p.category || 'News');
    }
    return list;
  }, [detail, linkedScenes]);

  useEffect(() => {
    if (lightboxIdx === null || photos.length === 0) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIdx(null);
      else if (e.key === 'ArrowRight' && photos.length > 1) {
        setLightboxIdx((prev) => ((prev ?? 0) + 1) % photos.length);
      } else if (e.key === 'ArrowLeft' && photos.length > 1) {
        setLightboxIdx((prev) => ((prev ?? 0) - 1 + photos.length) % photos.length);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxIdx, photos.length]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#05070C] text-[#F5F5F7] flex flex-col">
        <SiteHeader active="artists" onNavigate={onNavigate} />
        <main className="flex-1 max-w-[1140px] w-full mx-auto px-4 sm:px-6 lg:px-8 pb-12 animate-pulse">
          <div className="h-56 sm:h-72 rounded-b-2xl bg-[#141416]" />
          <div className="flex items-end gap-5 -mt-14 px-4 sm:px-6">
            <div className="w-32 h-32 sm:w-40 sm:h-40 rounded-full bg-[#1C1C1E] ring-4 ring-[#000000]" />
            <div className="space-y-2 pb-2">
              <div className="h-8 w-52 bg-[#1C1C1E] rounded" />
              <div className="h-4 w-36 bg-[#1C1C1E] rounded" />
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (!detail || error) {
    return (
      <div className="min-h-screen bg-[#05070C] text-[#F5F5F7] flex flex-col">
        <SiteHeader active="artists" onNavigate={onNavigate} />
        <main className="flex-1 max-w-[1140px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-5 text-center">
          <p className="text-xs font-semibold text-[#0EA5E9]">Jacobi Music Roster</p>
          <h1 className="font-display text-3xl font-bold text-[#F5F5F7]">
            Artist profile not found
          </h1>
          <p className="text-sm text-[#98989D] max-w-md mx-auto">
            {error || `We could not find an artist matching “${slug}”.`}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('/artists')}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold bg-[#0EA5E9] text-[#03131F] hover:bg-[#38BDF8] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Back to Artists</span>
          </button>
        </main>
      </div>
    );
  }

  const { artist, tracks, linked_host, posts, related_artists } = detail;
  const socialLinks = getActiveSocialLinks(artist.social_links);
  const paragraphs = (artist.full_bio || artist.bio || '')
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
  const activePhoto =
    lightboxIdx !== null && photos[lightboxIdx] ? photos[lightboxIdx] : null;
  const accent = artist.accent_hex || '#0EA5E9';
  const coverImageSrc =
    artist.banner_url ||
    linkedScenes.find((s) => s.aspect === 'wide')?.src ||
    artist.image_url ||
    '';

  const openLightboxBySrc = (src: string) => {
    const idx = photos.findIndex((p) => p.src === src);
    if (idx >= 0) setLightboxIdx(idx);
  };

  return (
    <div className="min-h-screen bg-[#05070C] text-[#F5F5F7] flex flex-col">
      <SiteHeader active="artists" onNavigate={onNavigate} />

      <main className="flex-1 w-full pb-14">
        {/* Top Facebook-Style Profile Header Shell */}
        <div className="bg-[#0B0B0E] border-b border-white/[0.08]">
          <div className="max-w-[1140px] mx-auto px-0 sm:px-6 lg:px-8">
            {/* Wide Cover Banner */}
            <div
              className="relative w-full h-48 sm:h-64 lg:h-80 sm:rounded-b-2xl overflow-hidden bg-[#141416]"
              style={{
                background: `radial-gradient(circle at 22% 30%, ${accent}38, transparent 62%), linear-gradient(145deg, #1A1A20 0%, #0C0C0F 100%)`,
              }}
            >
              {coverImageSrc && (
                <>
                  {/* Soft ambient fill so square/portrait photos fill wide cover richly without awkward hard crop */}
                  <img
                    src={coverImageSrc}
                    alt=""
                    aria-hidden="true"
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover scale-110 blur-2xl opacity-55 pointer-events-none"
                  />
                  <img
                    src={coverImageSrc}
                    alt={`${artist.name} cover banner`}
                    referrerPolicy="no-referrer"
                    onClick={() => openLightboxBySrc(coverImageSrc)}
                    className={`relative z-10 w-full h-full cursor-pointer ${
                      artist.banner_url || linkedScenes.some((s) => s.aspect === 'wide' && s.src === coverImageSrc)
                        ? 'object-cover object-center'
                        : 'object-contain object-center opacity-90'
                    }`}
                  />
                </>
              )}
              <div
                aria-hidden="true"
                className="absolute inset-0 z-20 bg-gradient-to-t from-black/75 via-black/15 to-black/25 pointer-events-none"
              />

              <button
                type="button"
                onClick={() => onNavigate('/artists')}
                className="absolute top-4 left-4 z-30 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-black/60 hover:bg-black/80 backdrop-blur-md text-white transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>All Artists</span>
              </button>
            </div>

            {/* Overlapping Circular Profile Avatar + Identity Row */}
            <div className="px-4 sm:px-6 pb-4">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 -mt-14 sm:-mt-16 lg:-mt-20 relative z-30">
                <div className="flex flex-col sm:flex-row sm:items-end gap-4 sm:gap-5 min-w-0">
                  <button
                    type="button"
                    onClick={() => {
                      if (artist.image_url) openLightboxBySrc(artist.image_url);
                    }}
                    aria-label={`View ${artist.name} profile photo`}
                    className="w-28 h-28 sm:w-36 sm:h-36 lg:w-40 lg:h-40 rounded-full overflow-hidden ring-4 ring-[#0B0B0E] bg-[#141416] shrink-0 cursor-pointer shadow-2xl"
                  >
                    <ArtistPortrait artist={artist} size="hero" />
                  </button>

                  <div className="pb-1 space-y-1 min-w-0">
                    <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#F5F5F7] tracking-tight truncate">
                      {artist.name}
                    </h1>
                    <p className="text-xs sm:text-sm text-[#A1A1A6] truncate">
                      {artist.genre || 'Recording Artist'}
                      {artist.location ? ` · ${artist.location}` : ''}
                      {` · ${artist.track_count} ${artist.track_count === 1 ? 'track' : 'tracks'}`}
                      {` · ${artist.total_votes.toLocaleString()} votes`}
                    </p>
                  </div>
                </div>

                {/* Right-Aligned Primary Actions */}
                <div className="flex flex-wrap items-center gap-2 pb-1 shrink-0">
                  {artist.top_track_slug && (
                    <button
                      type="button"
                      onClick={() =>
                        onNavigate(`/track/${encodeURIComponent(artist.top_track_slug!)}`)
                      }
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-[#0EA5E9] hover:bg-[#38BDF8] text-[#03131F] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Disc3 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Listen &amp; Vote</span>
                    </button>
                  )}

                  {linked_host && (
                    <button
                      type="button"
                      onClick={() =>
                        onNavigate(`/crew/${encodeURIComponent(linked_host.slug || linked_host.id)}`)
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#1C1C1E] hover:bg-[#2C2C30] border border-white/[0.1] text-[#F5F5F7] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Radio className="w-3.5 h-3.5 text-[#0EA5E9]" aria-hidden="true" />
                      <span>Host Profile</span>
                    </button>
                  )}

                  {artist.booking_email && (
                    <a
                      href={`mailto:${artist.booking_email}`}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#1C1C1E] hover:bg-[#2C2C30] border border-white/[0.1] text-[#F5F5F7] transition-colors whitespace-nowrap"
                    >
                      <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Contact</span>
                    </a>
                  )}
                </div>
              </div>

              {/* Facebook-Style Profile Navigation Tabs */}
              <nav
                aria-label="Artist profile sections"
                className="flex items-center gap-1 sm:gap-2 mt-5 pt-2 border-t border-white/[0.08] overflow-x-auto"
              >
                {(
                  [
                    { id: 'posts', label: 'Overview' },
                    { id: 'about', label: 'About' },
                    { id: 'music', label: `Music (${tracks.length})` },
                    { id: 'photos', label: `Photos (${photos.length})` },
                  ] as const
                ).map((item) => {
                  const isActive = tab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setTab(item.id)}
                      className={`relative px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isActive
                          ? 'text-[#0EA5E9]'
                          : 'text-[#A1A1A6] hover:text-white hover:bg-white/[0.05]'
                      }`}
                    >
                      {item.label}
                      {isActive && (
                        <span className="absolute inset-x-2 bottom-0 h-[3px] rounded-t-full bg-[#0EA5E9]" />
                      )}
                    </button>
                  );
                })}
              </nav>
            </div>
          </div>
        </div>

        {/* Main Tab Content */}
        <div className="max-w-[1140px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-10">
          {tab === 'posts' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Left Facebook-Style Sticky Sidebar */}
              <aside className="lg:col-span-5 space-y-5 lg:sticky lg:top-20">
                {/* Intro Box */}
                <section className="rounded-2xl bg-[#0E0E10] border border-white/[0.08] p-5 space-y-4">
                  <h2 className="font-display text-lg font-bold text-[#F5F5F7]">Intro</h2>
                  {artist.tagline && (
                    <p className="text-sm text-[#D1D1D6] leading-relaxed">{artist.tagline}</p>
                  )}

                  <ul className="space-y-2.5 text-xs sm:text-sm text-[#C7C7CC] pt-2 border-t border-white/[0.07]">
                    {artist.genre && (
                      <li className="flex items-center gap-2.5">
                        <Disc3 className="w-4 h-4 text-[#8E8E93] shrink-0" aria-hidden="true" />
                        <span>{artist.genre}</span>
                      </li>
                    )}
                    {artist.location && (
                      <li className="flex items-center gap-2.5">
                        <MapPin className="w-4 h-4 text-[#8E8E93] shrink-0" aria-hidden="true" />
                        <span>{artist.location}</span>
                      </li>
                    )}
                    {artist.label && (
                      <li className="flex items-center gap-2.5">
                        <Radio className="w-4 h-4 text-[#8E8E93] shrink-0" aria-hidden="true" />
                        <span>
                          {artist.label}
                          {artist.formed_year ? ` · Since ${artist.formed_year}` : ''}
                        </span>
                      </li>
                    )}
                    {artist.best_rank && (
                      <li className="font-mono text-xs tabular-nums text-[#F5F5F7] pt-1">
                        Peak #{artist.best_rank} on Jacobi Music TV Top 100
                      </li>
                    )}
                  </ul>

                  {/* Streaming & Social Logos inside Intro */}
                  {socialLinks.length > 0 && (
                    <div className="pt-3 border-t border-white/[0.07] space-y-2.5">
                      <p className="text-xs font-semibold text-[#8E8E93]">Listen &amp; follow</p>
                      <div className="grid grid-cols-2 gap-2">
                        {socialLinks.map((social) => (
                          <a
                            key={social.key}
                            href={social.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-[#16161A] hover:bg-[#1F1F24] border border-white/[0.08] hover:border-white/[0.2] text-xs font-medium text-[#F5F5F7] transition-colors min-w-0"
                          >
                            <PlatformLogo platform={social.key} className="w-4 h-4 shrink-0" />
                            <span className="truncate">{social.label}</span>
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </section>

                {/* Facebook-Style 3×3 Square Photos Grid Box */}
                {photos.length > 0 && (
                  <section className="rounded-2xl bg-[#0E0E10] border border-white/[0.08] p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2 px-1">
                      <h2 className="font-display text-lg font-bold text-[#F5F5F7]">
                        Photos
                      </h2>
                      <button
                        type="button"
                        onClick={() => setTab('photos')}
                        className="text-xs font-semibold text-[#0EA5E9] hover:underline cursor-pointer"
                      >
                        See all photos ({photos.length})
                      </button>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5 rounded-xl overflow-hidden">
                      {photos.slice(0, 9).map((photo, idx) => (
                        <button
                          key={photo.id}
                          type="button"
                          onClick={() => setLightboxIdx(idx)}
                          aria-label={photo.label}
                          className="group relative aspect-square bg-[#141416] overflow-hidden cursor-pointer"
                        >
                          <img
                            src={photo.src}
                            alt={photo.label}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
                          />
                        </button>
                      ))}
                    </div>
                  </section>
                )}
              </aside>

              {/* Right Main Feed Column */}
              <div className="lg:col-span-7 space-y-5">
                {/* Bio / Featured Story Post */}
                <article className="rounded-2xl bg-[#0E0E10] border border-white/[0.08] p-5 space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full overflow-hidden bg-[#141416] shrink-0">
                      <ArtistPortrait artist={artist} size="thumb" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-display text-sm font-bold text-[#F5F5F7] truncate">
                        {artist.name}
                      </p>
                      <p className="text-xs text-[#8E8E93]">
                        Official artist bio · {artist.genre || 'Jacobi Music TV'}
                      </p>
                    </div>
                  </div>
                  <div className="space-y-3 text-sm sm:text-[15px] text-[#C7C7CC] leading-relaxed">
                    {paragraphs.map((p, idx) => (
                      <p key={idx}>{p}</p>
                    ))}
                  </div>
                </article>

                {/* Releases Feed Card */}
                {tracks.length > 0 && (
                  <section className="rounded-2xl bg-[#0E0E10] border border-white/[0.08] overflow-hidden">
                    <div className="flex items-center justify-between gap-2 px-5 py-4 border-b border-white/[0.07]">
                      <h2 className="font-display text-lg font-bold text-[#F5F5F7]">
                        Releases on Top 100
                      </h2>
                      <button
                        type="button"
                        onClick={() => setTab('music')}
                        className="text-xs font-semibold text-[#0EA5E9] hover:underline cursor-pointer"
                      >
                        See all
                      </button>
                    </div>
                    <div className="divide-y divide-white/[0.07]">
                      {tracks.map((trk) => (
                        <button
                          key={trk.id}
                          type="button"
                          onClick={() => onNavigate(`/track/${encodeURIComponent(trk.slug)}`)}
                          className="w-full flex items-center justify-between gap-4 px-5 py-3.5 hover:bg-white/[0.03] transition-colors cursor-pointer text-left"
                        >
                          <div className="flex items-center gap-3.5 min-w-0">
                            <div className="w-12 h-12 rounded-lg overflow-hidden bg-[#1C1C1E] shrink-0">
                              {trk.cover_url ? (
                                <img
                                  src={trk.cover_url}
                                  alt={trk.title}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover object-top"
                                />
                              ) : (
                                <ArtistPortrait artist={artist} size="thumb" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="font-display text-sm font-bold text-[#F5F5F7] truncate">
                                {trk.title}
                              </p>
                              <p className="text-xs text-[#98989D] truncate">
                                {trk.genre || artist.genre} · {formatDuration(trk.duration)}
                                {trk.rank ? ` · #${trk.rank}` : ''}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2.5 shrink-0">
                            <span className="font-mono text-xs tabular-nums text-[#C7C7CC]">
                              {trk.votes} votes
                            </span>
                            <ArrowUpRight className="w-4 h-4 text-[#0EA5E9]" aria-hidden="true" />
                          </div>
                        </button>
                      ))}
                    </div>
                  </section>
                )}

                {/* Featured Track Lyrics Post */}
                {tracks
                  .filter((t) => t.lyrics && t.lyrics.trim().length > 0)
                  .slice(0, 1)
                  .map((trk) => (
                    <article
                      key={`lyrics-${trk.id}`}
                      className="rounded-2xl bg-[#0E0E10] border border-white/[0.08] p-5 space-y-4"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-full overflow-hidden bg-[#141416] shrink-0">
                            <ArtistPortrait artist={artist} size="thumb" />
                          </div>
                          <div className="min-w-0">
                            <p className="font-display text-sm font-bold text-[#F5F5F7] truncate">
                              Lyrics · {trk.title}
                            </p>
                            <p className="text-xs text-[#8E8E93] truncate">
                              {artist.name} · Official song lyrics
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onNavigate(`/track/${encodeURIComponent(trk.slug)}`)}
                          className="text-xs font-semibold text-[#0EA5E9] hover:underline cursor-pointer shrink-0 whitespace-nowrap"
                        >
                          Open track
                        </button>
                      </div>
                      <div className="space-y-4 pt-2 border-t border-white/[0.07] max-w-[65ch]">
                        {(trk.lyrics || '')
                          .split(/\n{2,}/)
                          .map((stanza) => stanza.trim())
                          .filter(Boolean)
                          .map((stanza, idx) => (
                            <p
                              key={idx}
                              className="text-sm text-[#E5E5EA] leading-relaxed whitespace-pre-line"
                            >
                              {stanza}
                            </p>
                          ))}
                      </div>
                    </article>
                  ))}

                {/* Newsroom Posts Feed */}
                {posts.map((post) => (
                  <article
                    key={post.id}
                    className="rounded-2xl bg-[#0E0E10] border border-white/[0.08] overflow-hidden"
                  >
                    <div className="p-5 space-y-3">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full overflow-hidden bg-[#141416] shrink-0">
                          <ArtistPortrait artist={artist} size="thumb" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-display text-sm font-bold text-[#F5F5F7] truncate">
                            {artist.name}
                          </p>
                          <p className="text-xs text-[#8E8E93]">
                            {post.category} ·{' '}
                            {new Date(post.published_at || post.created_at).toLocaleDateString()}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onNavigate(`/news?story=${encodeURIComponent(post.slug)}`)}
                        className="text-left block w-full cursor-pointer group space-y-1.5"
                      >
                        <h3 className="font-display text-base font-bold text-[#F5F5F7] group-hover:text-white leading-snug">
                          {post.title}
                        </h3>
                        {post.excerpt && (
                          <p className="text-sm text-[#A1A1A6] leading-relaxed line-clamp-3">
                            {post.excerpt}
                          </p>
                        )}
                      </button>
                    </div>
                    {post.cover_url && (
                      <button
                        type="button"
                        onClick={() => onNavigate(`/news?story=${encodeURIComponent(post.slug)}`)}
                        className="block w-full aspect-[16/9] bg-[#141416] overflow-hidden cursor-pointer"
                      >
                        <img
                          src={post.cover_url}
                          alt={post.title}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover object-top"
                        />
                      </button>
                    )}
                  </article>
                ))}
              </div>
            </div>
          )}

          {tab === 'about' && (
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 rounded-2xl bg-[#0E0E10] border border-white/[0.08] p-6 space-y-4">
                <h2 className="font-display text-2xl font-bold text-[#F5F5F7]">
                  About {artist.name}
                </h2>
                <div className="space-y-4 text-sm sm:text-[15px] text-[#C7C7CC] leading-relaxed">
                  {paragraphs.map((p, idx) => (
                    <p key={idx}>{p}</p>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-5 space-y-5">
                <div className="rounded-2xl bg-[#0E0E10] border border-white/[0.08] p-6 space-y-4">
                  <h3 className="font-display text-lg font-bold text-[#F5F5F7]">
                    Highlights &amp; Press
                  </h3>
                  {artist.press_highlights.length > 0 ? (
                    <ul className="divide-y divide-white/[0.07] text-sm text-[#C7C7CC]">
                      {artist.press_highlights.map((item, idx) => (
                        <li key={idx} className="py-2.5 leading-relaxed">
                          {item}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-[#6E6E73]">
                      Press notes can be added inside Admin → Music &amp; A&amp;R → Artists &amp; Profiles.
                    </p>
                  )}
                </div>

                {socialLinks.length > 0 && (
                  <div className="rounded-2xl bg-[#0E0E10] border border-white/[0.08] p-6 space-y-3">
                    <h3 className="font-display text-lg font-bold text-[#F5F5F7]">
                      Streaming &amp; Social Profiles
                    </h3>
                    <div className="flex flex-col gap-2">
                      {socialLinks.map((social) => (
                        <a
                          key={social.key}
                          href={social.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-[#16161A] hover:bg-[#1F1F24] border border-white/[0.08] text-xs font-medium text-[#F5F5F7] transition-colors"
                        >
                          <span className="inline-flex items-center gap-2.5 min-w-0">
                            <PlatformLogo platform={social.key} className="w-4 h-4 shrink-0" />
                            <span className="truncate">{social.label}</span>
                            {['instagram', 'tiktok', 'facebook', 'x', 'linkedin', 'youtube'].includes(social.key) &&
                              !social.url.includes('watch?v=') && (
                                <span className="text-[#8E8E93] font-normal truncate">
                                  {extractSocialHandle(social.url)}
                                </span>
                              )}
                          </span>
                          <ArrowUpRight className="w-3.5 h-3.5 text-[#8E8E93] shrink-0" aria-hidden="true" />
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </section>
          )}

          {tab === 'music' && (
            <div className="space-y-6">
              <section className="rounded-2xl bg-[#0E0E10] border border-white/[0.08] overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 px-6 py-4 border-b border-white/[0.08]">
                  <h2 className="font-display text-xl font-bold text-[#F5F5F7]">
                    Music &amp; Chart History
                  </h2>
                  <button
                    type="button"
                    onClick={() => onNavigate('/chart')}
                    className="text-xs font-semibold text-[#0EA5E9] hover:underline cursor-pointer"
                  >
                    Open full Top 100
                  </button>
                </div>
                {tracks.length === 0 ? (
                  <p className="p-8 text-sm text-[#98989D] text-center">
                    No tracks uploaded for {artist.name} yet.
                  </p>
                ) : (
                  <div className="divide-y divide-white/[0.08]">
                    {tracks.map((trk) => (
                      <button
                        key={trk.id}
                        type="button"
                        onClick={() => onNavigate(`/track/${encodeURIComponent(trk.slug)}`)}
                        className="w-full flex items-center justify-between gap-4 px-6 py-4 hover:bg-white/[0.03] transition-colors cursor-pointer text-left"
                      >
                        <div className="flex items-center gap-4 min-w-0">
                          <div className="w-14 h-14 rounded-xl overflow-hidden bg-[#1C1C1E] shrink-0">
                            {trk.cover_url ? (
                              <img
                                src={trk.cover_url}
                                alt={trk.title}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover object-top"
                              />
                            ) : (
                              <ArtistPortrait artist={artist} size="thumb" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="font-display text-base font-bold text-[#F5F5F7] truncate">
                              {trk.title}
                            </p>
                            <p className="text-xs text-[#98989D] truncate">
                              {trk.genre || artist.genre} · {formatDuration(trk.duration)}
                              {trk.rank ? ` · Rank #${trk.rank}` : ''}
                              {trk.peak_rank ? ` · Peak #${trk.peak_rank}` : ''}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span className="font-mono text-sm tabular-nums text-[#F5F5F7]">
                            {trk.votes} votes
                          </span>
                          <ArrowUpRight className="w-4 h-4 text-[#0EA5E9]" aria-hidden="true" />
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </section>

              {tracks
                .filter((t) => t.lyrics && t.lyrics.trim().length > 0)
                .map((trk) => (
                  <section
                    key={`music-lyrics-${trk.id}`}
                    className="rounded-2xl bg-[#0E0E10] border border-white/[0.08] p-6 space-y-5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
                      <div className="min-w-0">
                        <h3 className="font-display text-xl font-bold text-[#F5F5F7]">
                          Lyrics · {trk.title}
                        </h3>
                        <p className="text-xs text-[#98989D] mt-0.5">
                          {artist.name} · Official song lyrics
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onNavigate(`/track/${encodeURIComponent(trk.slug)}`)}
                        className="text-xs font-semibold text-[#0EA5E9] hover:underline cursor-pointer shrink-0"
                      >
                        Open track page
                      </button>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-5">
                      {(trk.lyrics || '')
                        .split(/\n{2,}/)
                        .map((stanza) => stanza.trim())
                        .filter(Boolean)
                        .map((stanza, idx) => (
                          <p
                            key={idx}
                            className="text-sm text-[#E5E5EA] leading-relaxed whitespace-pre-line max-w-[60ch]"
                          >
                            {stanza}
                          </p>
                        ))}
                    </div>
                  </section>
                ))}
            </div>
          )}

          {tab === 'photos' && (
            <section className="rounded-2xl bg-[#0E0E10] border border-white/[0.08] p-4 sm:p-6 space-y-4">
              <div className="flex items-baseline justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl font-bold text-[#F5F5F7]">
                    Photos
                  </h2>
                  <p className="text-xs text-[#98989D]">
                    {photos.length} {photos.length === 1 ? 'photo' : 'photos'} · Click any tile to open full size
                  </p>
                </div>
              </div>

              {photos.length === 0 ? (
                <div className="py-12 text-center text-sm text-[#98989D]">
                  No photos uploaded for {artist.name} yet.
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                  {photos.map((photo, idx) => (
                    <button
                      key={photo.id}
                      type="button"
                      onClick={() => setLightboxIdx(idx)}
                      className="group relative aspect-square rounded-lg overflow-hidden bg-[#141416] border border-white/[0.06] hover:border-white/[0.25] transition-colors cursor-pointer text-left"
                    >
                      <img
                        src={photo.src}
                        alt={photo.label}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
                      />
                      <div className="absolute inset-x-0 bottom-0 p-2 bg-gradient-to-t from-black/80 via-black/35 to-transparent opacity-0 group-hover:opacity-100 transition-opacity">
                        <p className="text-xs font-semibold text-white truncate">
                          {photo.label}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Related Artists Grid */}
          {related_artists.length > 0 && (
            <section className="space-y-4 pt-6 border-t border-white/[0.08]">
              <h2 className="font-display text-lg font-bold text-[#F5F5F7]">
                More artists on Jacobi Music TV
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {related_artists.map((other) => (
                  <button
                    key={other.id}
                    type="button"
                    onClick={() => onNavigate(`/artists/${encodeURIComponent(other.slug)}`)}
                    className="group text-left rounded-xl bg-[#0E0E10] border border-white/[0.08] hover:border-white/[0.22] overflow-hidden cursor-pointer transition-colors"
                  >
                    <div className="aspect-square overflow-hidden bg-[#141416]">
                      <ArtistPortrait
                        artist={other}
                        size="card"
                        className="transition-transform duration-500 group-hover:scale-[1.03]"
                      />
                    </div>
                    <div className="p-3 min-w-0">
                      <p className="font-display text-sm font-bold text-[#F5F5F7] truncate">
                        {other.name}
                      </p>
                      <p className="text-xs text-[#8E8E93] truncate">{other.genre}</p>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      </main>

      {/* Full-Screen Photo Lightbox */}
      {activePhoto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${artist.name} — ${activePhoto.label}`}
          className="fixed inset-0 z-50 bg-black/94 backdrop-blur-md flex flex-col items-center justify-center p-4 sm:p-8"
          onClick={() => setLightboxIdx(null)}
        >
          <div className="relative max-w-5xl w-full space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="font-mono text-xs text-[#0EA5E9]">
                  {activePhoto.category} · {(lightboxIdx ?? 0) + 1} / {photos.length}
                </p>
                <h3 className="font-display text-lg font-bold text-white truncate">
                  {activePhoto.label}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setLightboxIdx(null)}
                aria-label="Close photo viewer"
                className="w-9 h-9 rounded-lg bg-[#1C1C1E] hover:bg-[#2C2C30] text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="relative rounded-2xl overflow-hidden bg-black border border-white/[0.1]">
              <img
                src={activePhoto.src}
                alt={activePhoto.caption}
                referrerPolicy="no-referrer"
                className="w-full max-h-[72vh] object-contain mx-auto"
              />
              {photos.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxIdx(((lightboxIdx ?? 0) - 1 + photos.length) % photos.length)
                    }
                    aria-label="Previous photo"
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/70 hover:bg-black text-white flex items-center justify-center cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setLightboxIdx(((lightboxIdx ?? 0) + 1) % photos.length)}
                    aria-label="Next photo"
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/70 hover:bg-black text-white flex items-center justify-center cursor-pointer"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}
            </div>
            <p className="text-xs sm:text-sm text-[#A1A1A6] text-center">{activePhoto.caption}</p>
          </div>
        </div>
      )}

      <SiteFooter
        onGoHome={() => onNavigate('/')}
        onOpenChart={() => onNavigate('/chart')}
        onOpenGuide={() => onNavigate('/guide')}
        onOpenBackstage={() => onNavigate('/backstage')}
        onOpenSitemap={() => onNavigate('/sitemap')}
        onOpenAdmin={onOpenAdmin}
        onSelectNewsCategory={(cat) =>
          onNavigate(cat === 'All' ? '/news' : `/news?category=${encodeURIComponent(cat)}`)
        }
        onScrollToSection={(id) => {
          if (id === 'crew-section') onNavigate('/crew');
          else if (id === 'viewer-panel') onNavigate('/chat');
          else onNavigate('/');
        }}
      />
    </div>
  );
}
