import { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, Disc3, Search } from 'lucide-react';
import type { ArtistWithStats, Host } from '../../types/studio';
import { DEFAULT_STUDIO_SEO, updateClientSeo } from '../../lib/seoClient';
import { studioApi } from '../../lib/studioApi';
import { SiteFooter } from '../SiteFooter';
import { SiteHeader } from '../SiteHeader';
import { PageHero } from '../PageHero';

interface ArtistsPageProps {
  hosts?: Host[];
  onNavigate: (path: string) => void;
  onOpenAdmin: () => void;
}

type RosterFilter = 'all' | 'featured' | 'crew';

function artistMonogram(name: string): string {
  const parts = name
    .replace(/&/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'JM';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function ArtistPortrait({
  artist,
  className = '',
  size = 'card',
}: {
  artist: Pick<ArtistWithStats, 'name' | 'image_url' | 'genre' | 'accent_hex'>;
  className?: string;
  size?: 'hero' | 'card' | 'thumb';
}) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [artist.image_url]);

  if (artist.image_url && !imgFailed) {
    return (
      <img
        src={artist.image_url}
        alt={artist.name}
        loading={size === 'hero' ? 'eager' : 'lazy'}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`w-full h-full object-cover object-top ${className}`}
      />
    );
  }

  const accent = artist.accent_hex || '#0EA5E9';
  return (
    <div
      className={`w-full h-full flex flex-col items-center justify-center p-6 text-center select-none ${className}`}
      style={{
        background: `radial-gradient(circle at 25% 20%, ${accent}2E, transparent 62%), linear-gradient(155deg, #1B1B1F 0%, #0C0C0E 100%)`,
      }}
    >
      <span
        className={`font-display font-bold tracking-tight text-white/90 ${
          size === 'hero' ? 'text-7xl sm:text-8xl' : size === 'thumb' ? 'text-xl' : 'text-5xl'
        }`}
      >
        {artistMonogram(artist.name)}
      </span>
      {size !== 'thumb' && (
        <span className="mt-2 text-xs text-[#A1A1A6] max-w-[180px] truncate">
          {artist.genre || 'Jacobi Music TV'}
        </span>
      )}
    </div>
  );
}

export function ArtistsPage({ hosts = [], onNavigate, onOpenAdmin }: ArtistsPageProps) {
  const [artists, setArtists] = useState<ArtistWithStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<RosterFilter>('all');
  const [genre, setGenre] = useState<string>('All');
  const [query, setQuery] = useState('');

  useEffect(() => {
    updateClientSeo({
      title: 'Artists — Jacobi Music TV',
      description:
        'Explore the recording artists, resident performers, and rising Nordic acts featured on Jacobi Music TV and the Top 100 Chart.',
      type: 'website',
    });
    return () => {
      updateClientSeo(DEFAULT_STUDIO_SEO);
    };
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    studioApi
      .listArtists()
      .then((data) => {
        if (!active) return;
        setArtists(data);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Could not load artists.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const genres = useMemo(() => {
    const set = new Set<string>();
    for (const a of artists) {
      if (a.genre.trim()) set.add(a.genre.trim());
    }
    return ['All', ...Array.from(set).sort()];
  }, [artists]);

  const featuredLead = useMemo(() => {
    if (artists.length === 0) return null;
    return artists.find((a) => a.featured && a.image_url) || artists[0];
  }, [artists]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return artists.filter((a) => {
      if (filter === 'featured' && !a.featured) return false;
      if (filter === 'crew' && !a.linked_host_id) return false;
      if (genre !== 'All' && a.genre.trim() !== genre) return false;
      if (q) {
        const hit =
          a.name.toLowerCase().includes(q) ||
          a.genre.toLowerCase().includes(q) ||
          a.origin.toLowerCase().includes(q) ||
          (a.top_track_title || '').toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [artists, filter, genre, query]);

  const totals = useMemo(() => {
    const tracks = artists.reduce((sum, a) => sum + a.track_count, 0);
    const votes = artists.reduce((sum, a) => sum + a.total_votes, 0);
    const withPhotos = artists.filter((a) => Boolean(a.image_url)).length;
    return { count: artists.length, tracks, votes, withPhotos };
  }, [artists]);

  const artistPortraits = artists.slice(0, 4).map((a) => ({
    id: `artist-${a.id}`,
    name: a.name,
    imageUrl: a.image_url,
    href: `/artists/${encodeURIComponent(a.slug)}`,
  }));

  return (
    <div className="min-h-screen bg-[#05070C] text-[#F5F5F7] flex flex-col">
      <SiteHeader active="artists" onNavigate={onNavigate} />

      <main className="flex-1 w-full flex flex-col">
        <PageHero
          kicker="Jacobi Music Roster"
          title="Artists"
          description="Resident performers, debut voices, and independent acts climbing the weekly Top 100 Chart."
          imageUrl="/assets/backstage/songwriter_session.jpg"
          imageAlt="Acoustic songwriter and recording artists inside Jacobi Music Studio A"
          crewHosts={hosts}
          extraPortraits={artistPortraits}
          portraitsLabel={artists.length > 0 ? `${artists.length} artists & crew` : `${hosts.length} crew`}
          onNavigate={onNavigate}
          actions={
            <button
              type="button"
              onClick={() => onNavigate('/chart')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold studio-btn-amber cursor-pointer whitespace-nowrap"
            >
              <Disc3 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Vote on Top 100</span>
            </button>
          }
        />

        <div className="max-w-[1360px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-10">
        {/* Featured Spotlight */}
        <section className="space-y-6">

          {/* Spotlight Hero Split */}
          {!loading && featuredLead && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch rounded-2xl bg-[#0E0E10] border border-white/[0.08] p-4 sm:p-6">
              <button
                type="button"
                onClick={() => onNavigate(`/artists/${encodeURIComponent(featuredLead.slug)}`)}
                className="lg:col-span-5 aspect-square lg:aspect-auto lg:h-full max-h-[380px] rounded-xl overflow-hidden bg-[#141416] cursor-pointer group"
              >
                <ArtistPortrait
                  artist={featuredLead}
                  size="hero"
                  className="transition-transform duration-500 group-hover:scale-[1.03]"
                />
              </button>

              <div className="lg:col-span-7 flex flex-col justify-between gap-6 py-1">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#98989D]">
                    <span className="font-semibold text-[#0EA5E9]">Featured Artist</span>
                    <span aria-hidden="true">·</span>
                    <span>{featuredLead.genre}</span>
                    {featuredLead.location && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{featuredLead.location}</span>
                      </>
                    )}
                  </div>
                  <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#F5F5F7] tracking-tight">
                    {featuredLead.name}
                  </h2>
                  <p className="text-base text-[#D1D1D6] leading-snug max-w-xl">
                    {featuredLead.tagline}
                  </p>
                  <p className="text-sm text-[#98989D] leading-relaxed max-w-xl">
                    {featuredLead.bio}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-white/[0.08]">
                  <button
                    type="button"
                    onClick={() => onNavigate(`/artists/${encodeURIComponent(featuredLead.slug)}`)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold bg-[#0EA5E9] hover:bg-[#38BDF8] text-[#03131F] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span>Open artist profile</span>
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  {featuredLead.top_track_slug && (
                    <button
                      type="button"
                      onClick={() =>
                        onNavigate(`/track/${encodeURIComponent(featuredLead.top_track_slug!)}`)
                      }
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#1C1C1E] hover:bg-[#2C2C30] border border-white/[0.1] text-[#F5F5F7] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <span>Top track: {featuredLead.top_track_title}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Full-Width Metrics Strip */}
          {!loading && artists.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-4 border-y border-white/[0.08]">
              <div>
                <p className="font-mono text-2xl font-bold tabular-nums text-[#F5F5F7]">
                  {totals.count}
                </p>
                <p className="text-xs text-[#98989D]">Artists in roster</p>
              </div>
              <div>
                <p className="font-mono text-2xl font-bold tabular-nums text-[#F5F5F7]">
                  {totals.tracks}
                </p>
                <p className="text-xs text-[#98989D]">Catalog tracks</p>
              </div>
              <div>
                <p className="font-mono text-2xl font-bold tabular-nums text-[#F5F5F7]">
                  {totals.votes.toLocaleString()}
                </p>
                <p className="text-xs text-[#98989D]">Total chart votes</p>
              </div>
              <div>
                <p className="font-mono text-2xl font-bold tabular-nums text-[#F5F5F7]">
                  {totals.withPhotos}
                </p>
                <p className="text-xs text-[#98989D]">Official press portraits</p>
              </div>
            </div>
          )}
        </section>

        {/* Interactive Filter Bar */}
        <section className="space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#141416] border border-white/[0.08] self-start">
              {(
                [
                  { id: 'all', label: 'All Artists' },
                  { id: 'featured', label: 'Featured' },
                  { id: 'crew', label: 'Studio A Crew' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    filter === tab.id
                      ? 'bg-[#0EA5E9] text-[#03131F]'
                      : 'text-[#A1A1A6] hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative">
                <Search
                  className="w-3.5 h-3.5 text-[#6E6E73] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search artist, genre, track..."
                  aria-label="Search artists"
                  className="w-56 sm:w-64 pl-8 pr-3 py-2 rounded-xl bg-[#141416] border border-white/[0.1] text-xs text-[#F5F5F7] placeholder:text-[#6E6E73] focus:outline-none focus:border-[#0EA5E9]"
                />
              </div>

              <select
                value={genre}
                onChange={(e) => setGenre(e.target.value)}
                aria-label="Filter by genre"
                className="px-3 py-2 rounded-xl bg-[#141416] border border-white/[0.1] text-xs text-[#F5F5F7] focus:outline-none focus:border-[#0EA5E9] cursor-pointer"
              >
                {genres.map((g) => (
                  <option key={g} value={g} className="bg-[#141416] text-[#F5F5F7]">
                    {g === 'All' ? 'All genres' : g}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {Array.from({ length: 6 }).map((_, i) => (
                <div
                  key={i}
                  className="rounded-2xl bg-[#0E0E10] border border-white/[0.06] overflow-hidden animate-pulse"
                >
                  <div className="aspect-square bg-[#1C1C1E]" />
                  <div className="p-4 space-y-2">
                    <div className="h-4 w-2/3 bg-[#1C1C1E] rounded" />
                    <div className="h-3 w-1/2 bg-[#1C1C1E] rounded" />
                  </div>
                </div>
              ))}
            </div>
          ) : error ? (
            <div className="rounded-2xl bg-[#0E0E10] border border-white/[0.08] p-8 text-center space-y-2">
              <p className="text-sm font-semibold text-[#F5F5F7]">Could not load artists</p>
              <p className="text-xs text-[#98989D]">{error}</p>
            </div>
          ) : filtered.length === 0 ? (
            <div className="rounded-2xl bg-[#0E0E10] border border-white/[0.08] p-10 text-center space-y-2">
              <p className="text-sm font-semibold text-[#F5F5F7]">No artists match that filter</p>
              <p className="text-xs text-[#98989D]">
                Try clearing the search query or selecting another genre.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {filtered.map((artist) => (
                <article
                  key={artist.id}
                  className="group rounded-2xl bg-[#0E0E10] border border-white/[0.08] hover:border-white/[0.22] overflow-hidden flex flex-col transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onNavigate(`/artists/${encodeURIComponent(artist.slug)}`)}
                    className="relative aspect-square w-full overflow-hidden bg-[#141416] cursor-pointer text-left"
                  >
                    <ArtistPortrait
                      artist={artist}
                      size="card"
                      className="transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/75 via-black/25 to-transparent pointer-events-none"
                    />
                  </button>

                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div className="space-y-1.5">
                      <p className="text-xs text-[#98989D] truncate">
                        {artist.genre || 'Music'}
                        {artist.origin ? ` · ${artist.origin}` : ''}
                        {artist.best_rank ? ` · Peak #${artist.best_rank}` : ''}
                      </p>
                      <button
                        type="button"
                        onClick={() => onNavigate(`/artists/${encodeURIComponent(artist.slug)}`)}
                        className="font-display text-lg font-bold text-[#F5F5F7] group-hover:text-white tracking-tight text-left cursor-pointer block truncate w-full"
                      >
                        {artist.name}
                      </button>
                      <p className="text-xs text-[#A1A1A6] leading-relaxed line-clamp-2">
                        {artist.tagline || artist.bio}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-white/[0.07] flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono tabular-nums text-[#98989D] truncate">
                        {artist.top_track_title
                          ? `${artist.top_track_title} · ${artist.total_votes} votes`
                          : `${artist.track_count} tracks`}
                      </span>
                      <button
                        type="button"
                        onClick={() => onNavigate(`/artists/${encodeURIComponent(artist.slug)}`)}
                        className="inline-flex items-center gap-1 font-semibold text-[#0EA5E9] hover:text-[#7DD3FC] cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <span>Profile</span>
                        <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
        </div>
      </main>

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
