import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Briefcase,
  Check,
  ChevronLeft,
  ChevronRight,
  Link2,
  Mail,
  MapPin,
  Radio,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { Host, StudioSnapshot } from '../../types/studio';
import { getCrewPersonality } from '../../data/crewPersonalities';
import { getHostScenes, type HostScene, type HostSceneCategory } from '../../data/hostMedia';
import { DEFAULT_STUDIO_SEO, updateClientSeo } from '../../lib/seoClient';
import { speakAsHost, stopHostSpeech } from '../../utils/hostSpeech';
import { extractSocialHandle, getActiveSocialLinks } from '../../utils/hostSocials';
import { PlatformLogo } from '../PlatformLogo';
import { SiteFooter } from '../SiteFooter';
import { SiteHeader } from '../SiteHeader';

interface HostProfilePageProps {
  slug: string;
  snapshot: StudioSnapshot;
  onNavigate: (path: string) => void;
  onOpenAdmin: () => void;
}

const DEFAULT_LINKEDIN_COVER = '/assets/crew/crew_table_hero.jpg';

export function HostProfilePage({
  slug,
  snapshot,
  onNavigate,
  onOpenAdmin,
}: HostProfilePageProps) {
  const [speaking, setSpeaking] = useState(false);
  const [sceneCategory, setSceneCategory] = useState<'All' | HostSceneCategory>('All');
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [bannerOverrideUrl, setBannerOverrideUrl] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const host: Host | null = useMemo(() => {
    const normalized = slug.trim().toLowerCase();
    return (
      snapshot.hosts.find(
        (h) =>
          (h.slug || '').toLowerCase() === normalized ||
          h.id.toLowerCase() === normalized ||
          h.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') === normalized
      ) ?? null
    );
  }, [snapshot.hosts, slug]);

  const hostPosts = useMemo(() => {
    if (!host) return [];
    return (snapshot.posts ?? [])
      .filter((p) => p.status === 'published' && p.host_id === host.id)
      .slice(0, 6);
  }, [snapshot.posts, host]);

  const otherHosts = useMemo(
    () => (host ? snapshot.hosts.filter((h) => h.id !== host.id) : snapshot.hosts),
    [snapshot.hosts, host]
  );

  useEffect(() => {
    setSceneCategory('All');
    setLightboxIdx(null);
    setBannerOverrideUrl(null);
    setCopiedUrl(false);
    return () => {
      stopHostSpeech();
    };
  }, [slug]);

  useEffect(() => {
    if (lightboxIdx === null || !host) return;
    const all = getHostScenes(host);
    const list = sceneCategory === 'All' ? all : all.filter((s) => s.category === sceneCategory);
    if (list.length === 0) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxIdx(null);
      } else if (e.key === 'ArrowRight' && list.length > 1) {
        setLightboxIdx((prev) => ((prev ?? 0) + 1) % list.length);
      } else if (e.key === 'ArrowLeft' && list.length > 1) {
        setLightboxIdx((prev) => ((prev ?? 0) - 1 + list.length) % list.length);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxIdx, host, sceneCategory]);

  useEffect(() => {
    if (!host) {
      updateClientSeo({
        title: 'Crew Profile Not Found — Jacobi Music TV',
        description: 'Explore our Studio A hosts and crew members at Jacobi Music TV.',
        type: 'website',
      });
      return;
    }
    const socialUrls = getActiveSocialLinks(host.social_links).map((s) => s.url);
    updateClientSeo({
      title: `${host.name} — ${host.role} | Jacobi Music TV`,
      description: host.bio || host.full_bio.slice(0, 160),
      type: 'profile',
      image: host.avatar_url || undefined,
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'Person',
        name: host.name,
        jobTitle: host.role,
        description: host.bio,
        ...(host.avatar_url ? { image: host.avatar_url } : {}),
        ...(socialUrls.length > 0 ? { sameAs: socialUrls } : {}),
        worksFor: { '@type': 'Organization', name: 'Jacobi Music TV' },
      },
    });
    return () => {
      updateClientSeo(DEFAULT_STUDIO_SEO);
    };
  }, [host]);

  if (!host) {
    return (
      <div className="min-h-screen bg-[#05070C] text-[#F5F5F7] flex flex-col">
        <SiteHeader active="crew" onNavigate={onNavigate} />
        <main className="flex-1 max-w-[1160px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-5 text-center">
          <p className="text-xs font-semibold text-[#0EA5E9]">Studio A Crew</p>
          <h1 className="font-display text-3xl font-bold text-[#F5F5F7]">Crew profile not found</h1>
          <p className="text-sm text-[#98989D] max-w-md mx-auto">
            We couldn’t find a crew member matching “{slug}”. Browse the full Jacobi Music TV team below.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('/crew')}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-semibold bg-[#0EA5E9] text-[#03131F] hover:bg-[#38BDF8] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Back to Hosts &amp; Crew</span>
          </button>
        </main>
      </div>
    );
  }

  const meta = getCrewPersonality(host.id, host.name, host.role, host.bio);
  const firstName = host.name.split(' ')[0] || host.name;
  const headline = host.tagline || meta.archetype || host.role;
  const catchphrase = host.catchphrase || meta.catchphrase;
  const specialties =
    host.specialties && host.specialties.length > 0 ? host.specialties : meta.traits;
  const genres = host.favorite_genres || [];
  const funFacts = host.fun_facts || [];
  const socialLinks = getActiveSocialLinks(host.social_links);
  const linkedinLink = socialLinks.find((s) => s.key === 'linkedin') ?? null;
  const otherSocialLinks = socialLinks.filter((s) => s.key !== 'linkedin');
  const storyParagraphs = (host.full_bio || host.bio || '')
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
  const hostScenes: HostScene[] = getHostScenes(host);
  const filteredScenes =
    sceneCategory === 'All'
      ? hostScenes
      : hostScenes.filter((s) => s.category === sceneCategory);
  const activeBannerImage = bannerOverrideUrl || DEFAULT_LINKEDIN_COVER;
  const activeLightboxScene =
    lightboxIdx !== null && filteredScenes[lightboxIdx] ? filteredScenes[lightboxIdx] : null;
  const profilePath = `/crew/${host.slug || host.id}`;

  const handleToggleVoice = () => {
    if (speaking) {
      stopHostSpeech();
      setSpeaking(false);
      return;
    }
    setSpeaking(true);
    speakAsHost(meta.voiceIntro, host, () => setSpeaking(false));
  };

  const handleCopyProfileUrl = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${profilePath}`);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      // Clipboard may be restricted
    }
  };

  return (
    <div className="min-h-screen bg-[#05070C] text-[#F5F5F7] flex flex-col">
      <SiteHeader active="crew" onNavigate={onNavigate} />

      <main className="flex-1 max-w-[1200px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* Quiet breadcrumb */}
        <div>
          <button
            type="button"
            onClick={() => onNavigate('/crew')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8E8E93] hover:text-[#F5F5F7] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Hosts &amp; Crew</span>
          </button>
        </div>

        {/* LinkedIn-Style 2-Column Profile Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Primary Left Column (~67%) */}
          <div className="lg:col-span-8 space-y-5 min-w-0">
            {/* 1. Profile Header Card */}
            <section className="rounded-2xl bg-[#111113] border border-white/[0.09] overflow-hidden">
              {/* Cover Banner */}
              <div className="relative h-44 sm:h-56 w-full bg-[#1C1C1E] overflow-hidden">
                <img
                  src={activeBannerImage}
                  alt="Jacobi Music TV Studio A"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-center"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#111113] via-black/20 to-black/10"
                />
              </div>

              <div className="px-5 sm:px-7 pb-6">
                {/* Overlapping Circular Avatar + Company Mark */}
                <div className="flex items-end justify-between gap-4 -mt-14 sm:-mt-20 mb-4 relative z-10">
                  <div className="w-28 h-28 sm:w-36 sm:h-36 rounded-full overflow-hidden bg-[#1C1C1E] ring-4 ring-[#111113] shadow-xl shrink-0">
                    {host.avatar_url ? (
                      <img
                        src={host.avatar_url}
                        alt={`${host.name} — ${host.role}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover object-top"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center font-display text-4xl font-bold text-white">
                        {host.name.slice(0, 1)}
                      </div>
                    )}
                  </div>

                  <div className="hidden sm:flex items-center gap-2.5 pb-1.5 text-right">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#F5F5F7]">Jacobi Music TV</p>
                      <p className="text-[11px] text-[#8E8E93]">Studio A · Copenhagen</p>
                    </div>
                    <div className="w-9 h-9 rounded-lg bg-[#1C1C1E] border border-white/[0.08] flex items-center justify-center font-display text-xs font-bold text-white shrink-0">
                      JM
                    </div>
                  </div>
                </div>

                {/* Identity */}
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F5F5F7] tracking-tight">
                      {host.name}
                    </h1>
                    {linkedinLink && (
                      <a
                        href={linkedinLink.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`${host.name} on LinkedIn`}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#70B5F9] hover:text-[#98CCFF] transition-colors"
                      >
                        <PlatformLogo platform="linkedin" className="w-4 h-4 shrink-0" />
                        <span>LinkedIn</span>
                      </a>
                    )}
                  </div>

                  <p className="text-sm sm:text-base text-[#E5E5EA] leading-snug">
                    {headline}
                  </p>

                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 pt-0.5 text-xs text-[#8E8E93]">
                    {host.location && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{host.location}</span>
                      </span>
                    )}
                    {host.hometown && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>From {host.hometown}</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span>{host.active ? 'On-air host' : 'Backstage & Production'}</span>
                    {host.show_slot && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#0EA5E9] font-medium">{host.show_slot}</span>
                      </>
                    )}
                  </div>
                </div>

                {/* LinkedIn-Style Action Bar */}
                <div className="flex flex-wrap items-center gap-2.5 pt-5">
                  {linkedinLink ? (
                    <a
                      href={linkedinLink.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-5 py-2 rounded-full text-xs font-semibold bg-[#0A66C2] hover:bg-[#004182] text-white transition-colors whitespace-nowrap"
                    >
                      <PlatformLogo platform="linkedin" className="w-3.5 h-3.5 shrink-0" />
                      <span>Connect on LinkedIn</span>
                      <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onNavigate('/')}
                      className="inline-flex items-center gap-2 px-5 py-2 rounded-full text-xs font-semibold bg-[#0A66C2] hover:bg-[#004182] text-white transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Radio className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Watch Studio Live</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleToggleVoice}
                    className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      speaking
                        ? 'bg-[#0EA5E9] text-[#03131F]'
                        : 'bg-[#F5F5F7] text-[#000000] hover:bg-white'
                    }`}
                  >
                    {speaking ? (
                      <>
                        <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Stop intro</span>
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Voice intro</span>
                      </>
                    )}
                  </button>

                  {linkedinLink && (
                    <button
                      type="button"
                      onClick={() => onNavigate('/')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-[#1C1C1E] hover:bg-[#2C2C2E] border border-white/[0.12] text-[#F5F5F7] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Radio className="w-3.5 h-3.5 text-[#0EA5E9]" aria-hidden="true" />
                      <span>Watch Live</span>
                    </button>
                  )}

                  {host.email && (
                    <a
                      href={`mailto:${host.email}`}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-[#1C1C1E] hover:bg-[#2C2C2E] border border-white/[0.12] text-[#F5F5F7] transition-colors whitespace-nowrap"
                    >
                      <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Email</span>
                    </a>
                  )}
                </div>
              </div>
            </section>

            {/* 2. About Card */}
            <section className="rounded-2xl bg-[#111113] border border-white/[0.09] p-5 sm:p-7 space-y-4">
              <h2 className="font-display text-xl font-bold text-[#F5F5F7] tracking-tight">
                About
              </h2>
              <div className="space-y-4 text-sm sm:text-[15px] text-[#C7C7CC] leading-relaxed max-w-[68ch]">
                {storyParagraphs.map((paragraph, idx) => {
                  const lines = paragraph.split('\n').map((l) => l.trim()).filter(Boolean);
                  if (lines.length >= 2 && lines[0].length <= 42 && !lines[0].endsWith('.')) {
                    return (
                      <div key={idx} className="space-y-1.5">
                        <h3 className="font-display text-sm font-bold text-[#F5F5F7] pt-1">
                          {lines[0]}
                        </h3>
                        <div className="space-y-2">
                          {lines.slice(1).map((line, lineIdx) => (
                            <p key={lineIdx}>{line}</p>
                          ))}
                        </div>
                      </div>
                    );
                  }
                  return <p key={idx}>{paragraph}</p>;
                })}
              </div>
              {catchphrase && (
                <p className="pt-3 border-t border-white/[0.07] text-sm italic text-[#E5E5EA]">
                  “{catchphrase}”
                </p>
              )}
            </section>

            {/* 3. Experience Card */}
            <section className="rounded-2xl bg-[#111113] border border-white/[0.09] p-5 sm:p-7 space-y-4">
              <h2 className="font-display text-xl font-bold text-[#F5F5F7] tracking-tight">
                Experience
              </h2>
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-xl bg-[#1C1C1E] border border-white/[0.08] flex items-center justify-center shrink-0">
                  <Briefcase className="w-5 h-5 text-[#0EA5E9]" aria-hidden="true" />
                </div>
                <div className="min-w-0 space-y-1">
                  <h3 className="font-display text-base font-bold text-[#F5F5F7] leading-snug">
                    {host.role}
                  </h3>
                  <p className="text-sm text-[#D1D1D6]">
                    Jacobi Music TV · Full-time
                  </p>
                  <p className="text-xs text-[#8E8E93]">
                    {host.show_slot ? `${host.show_slot} · ` : ''}
                    {host.location || 'Studio A · Copenhagen'}
                  </p>
                  {host.bio && (
                    <p className="text-sm text-[#A1A1A6] leading-relaxed pt-2 max-w-[65ch]">
                      {host.bio}
                    </p>
                  )}
                </div>
              </div>
            </section>

            {/* 4. Skills & Music Focus */}
            {(specialties.length > 0 || genres.length > 0) && (
              <section className="rounded-2xl bg-[#111113] border border-white/[0.09] p-5 sm:p-7 space-y-5">
                <h2 className="font-display text-xl font-bold text-[#F5F5F7] tracking-tight">
                  Skills &amp; Focus
                </h2>

                {specialties.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold text-[#8E8E93]">Core specialties</p>
                    <p className="text-sm text-[#F5F5F7] leading-relaxed">
                      {specialties.join(' · ')}
                    </p>
                  </div>
                )}

                {genres.length > 0 && (
                  <div className="space-y-1.5 pt-4 border-t border-white/[0.07]">
                    <p className="text-xs font-semibold text-[#8E8E93]">Music focus</p>
                    <p className="text-sm text-[#F5F5F7] leading-relaxed">
                      {genres.join(' · ')}
                    </p>
                  </div>
                )}
              </section>
            )}

            {/* 5. Featured Studio Scenes / Media */}
            {hostScenes.length > 0 && (
              <section className="rounded-2xl bg-[#111113] border border-white/[0.09] p-5 sm:p-7 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-xl font-bold text-[#F5F5F7] tracking-tight">
                      Featured Media
                    </h2>
                    <p className="text-xs text-[#8E8E93] mt-0.5">
                      Click any image to view full size or set as cover banner.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1 p-0.5 rounded-lg bg-[#1C1C1E]">
                    {(['All', 'On Air', 'Studio', 'Music', 'Celebrate'] as const).map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => {
                          setSceneCategory(cat);
                          setLightboxIdx(null);
                        }}
                        className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          sceneCategory === cat
                            ? 'bg-[#2C2C2E] text-white'
                            : 'text-[#8E8E93] hover:text-white'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {filteredScenes.map((scene, idx) => {
                    const isBanner = activeBannerImage === scene.src;
                    return (
                      <article
                        key={scene.id}
                        className={`group rounded-xl overflow-hidden bg-[#1C1C1E] border transition-colors ${
                          isBanner
                            ? 'border-[#0A66C2]'
                            : 'border-white/[0.06] hover:border-white/[0.22]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setLightboxIdx(idx)}
                          className="relative block w-full aspect-[4/3] bg-[#0B0B0D] overflow-hidden cursor-pointer text-left"
                        >
                          <img
                            src={scene.src}
                            alt={`${host.name} — ${scene.label}`}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.03]"
                          />
                        </button>
                        <div className="p-2.5 flex items-center justify-between gap-2">
                          <p className="text-xs font-medium text-[#E5E5EA] truncate">
                            {scene.label}
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              setBannerOverrideUrl(scene.src);
                              window.scrollTo({ top: 0, behavior: 'smooth' });
                            }}
                            className="text-[11px] font-medium text-[#70B5F9] hover:text-white transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                          >
                            {isBanner ? 'Cover' : 'Use cover'}
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            )}

            {/* 6. Activity / Newsroom Articles */}
            {hostPosts.length > 0 && (
              <section className="rounded-2xl bg-[#111113] border border-white/[0.09] p-5 sm:p-7 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-xl font-bold text-[#F5F5F7] tracking-tight">
                    Activity
                  </h2>
                  <button
                    type="button"
                    onClick={() => onNavigate('/news')}
                    className="text-xs font-semibold text-[#70B5F9] hover:underline cursor-pointer"
                  >
                    See all posts
                  </button>
                </div>

                <div className="divide-y divide-white/[0.07]">
                  {hostPosts.map((post) => (
                    <button
                      key={post.id}
                      type="button"
                      onClick={() => onNavigate(`/news?story=${encodeURIComponent(post.slug)}`)}
                      className="w-full py-3.5 first:pt-0 last:pb-0 flex items-center gap-4 text-left cursor-pointer group"
                    >
                      <div className="w-20 h-14 rounded-lg overflow-hidden bg-[#1C1C1E] shrink-0">
                        {post.cover_url ? (
                          <img
                            src={post.cover_url}
                            alt={post.title}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[10px] text-[#6E6E73]">
                            News
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <p className="text-xs text-[#8E8E93]">
                          {post.category} ·{' '}
                          {new Date(post.published_at || post.created_at).toLocaleDateString()}
                        </p>
                        <h3 className="text-sm font-semibold text-[#F5F5F7] group-hover:text-white leading-snug line-clamp-2">
                          {post.title}
                        </h3>
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            )}
          </div>

          {/* Right Sidebar (~33%) */}
          <aside className="lg:col-span-4 space-y-5 min-w-0 lg:sticky lg:top-20">
            {/* Public Profile URL & Contact / LinkedIn */}
            <section className="rounded-2xl bg-[#111113] border border-white/[0.09] p-5 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="font-display text-sm font-bold text-[#F5F5F7]">
                    Public profile &amp; contact
                  </h2>
                  <p className="text-xs text-[#8E8E93] truncate mt-0.5">
                    jacobimusictv{profilePath}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopyProfileUrl()}
                  aria-label="Copy profile link"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#1C1C1E] hover:bg-[#2C2C2E] text-xs font-medium text-[#E5E5EA] transition-colors cursor-pointer shrink-0"
                >
                  {copiedUrl ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>

              <div className="pt-3 border-t border-white/[0.08] space-y-2">
                {linkedinLink ? (
                  <a
                    href={linkedinLink.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-[#0A66C2]/15 hover:bg-[#0A66C2]/25 border border-[#0A66C2]/35 text-xs font-semibold text-[#E5E5EA] transition-colors"
                  >
                    <span className="inline-flex items-center gap-2.5 min-w-0">
                      <PlatformLogo platform="linkedin" className="w-4 h-4 shrink-0" />
                      <span className="truncate">LinkedIn</span>
                      <span className="text-[#98CCFF] font-normal truncate">
                        {extractSocialHandle(linkedinLink.url)}
                      </span>
                    </span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-[#98CCFF] shrink-0" aria-hidden="true" />
                  </a>
                ) : (
                  <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-[#18181B] border border-white/[0.07] text-xs text-[#8E8E93]">
                    <PlatformLogo platform="linkedin" className="w-4 h-4 shrink-0 opacity-60" />
                    <span>No LinkedIn link added yet</span>
                  </div>
                )}

                {host.email && (
                  <a
                    href={`mailto:${host.email}`}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-[#18181B] hover:bg-[#222226] border border-white/[0.07] text-xs font-medium text-[#E5E5EA] transition-colors"
                  >
                    <span className="inline-flex items-center gap-2.5 min-w-0">
                      <Mail className="w-4 h-4 text-[#8E8E93] shrink-0" aria-hidden="true" />
                      <span className="truncate">{host.email}</span>
                    </span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-[#8E8E93] shrink-0" aria-hidden="true" />
                  </a>
                )}

                {otherSocialLinks.map((social) => (
                  <a
                    key={social.key}
                    href={social.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-[#18181B] hover:bg-[#222226] border border-white/[0.07] text-xs font-medium text-[#E5E5EA] transition-colors"
                  >
                    <span className="inline-flex items-center gap-2.5 min-w-0">
                      <PlatformLogo platform={social.key} className="w-4 h-4 shrink-0" />
                      <span className="truncate">{social.label}</span>
                      {['instagram', 'tiktok', 'facebook', 'x', 'youtube'].includes(social.key) &&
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
            </section>

            {/* Studio Notes & Fun Facts */}
            {funFacts.length > 0 && (
              <section className="rounded-2xl bg-[#111113] border border-white/[0.09] p-5 space-y-3">
                <h2 className="font-display text-sm font-bold text-[#F5F5F7]">
                  Quick facts
                </h2>
                <ul className="divide-y divide-white/[0.06] text-xs text-[#C7C7CC]">
                  {funFacts.map((fact, idx) => (
                    <li key={idx} className="py-2.5 first:pt-0 last:pb-0 leading-relaxed">
                      {fact}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* People Also Viewed (LinkedIn Classic Sidebar) */}
            {otherHosts.length > 0 && (
              <section className="rounded-2xl bg-[#111113] border border-white/[0.09] p-5 space-y-3">
                <h2 className="font-display text-sm font-bold text-[#F5F5F7]">
                  More on Studio A
                </h2>
                <div className="divide-y divide-white/[0.06]">
                  {otherHosts.map((other) => (
                    <button
                      key={other.id}
                      type="button"
                      onClick={() => onNavigate(`/crew/${encodeURIComponent(other.slug || other.id)}`)}
                      className="w-full py-3 first:pt-0 last:pb-0 flex items-center gap-3 text-left cursor-pointer group"
                    >
                      <div className="w-11 h-11 rounded-full overflow-hidden bg-[#1C1C1E] shrink-0">
                        {other.avatar_url ? (
                          <img
                            src={other.avatar_url}
                            alt={other.name}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover object-top"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center font-display text-sm font-bold text-white">
                            {other.name.slice(0, 1)}
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-[#F5F5F7] group-hover:text-white truncate">
                          {other.name}
                        </p>
                        <p className="text-xs text-[#8E8E93] truncate">{other.role}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            )}
          </aside>
        </div>
      </main>

      {/* Full-Screen Scene Lightbox */}
      {activeLightboxScene && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${host.name} — ${activeLightboxScene.label}`}
          className="fixed inset-0 z-50 bg-black/92 backdrop-blur-md flex flex-col items-center justify-center p-4 sm:p-8"
          onClick={() => setLightboxIdx(null)}
        >
          <div
            className="relative max-w-5xl w-full space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="font-mono text-xs text-[#0EA5E9]">
                  {activeLightboxScene.category} · {(lightboxIdx ?? 0) + 1} / {filteredScenes.length}
                </p>
                <h3 className="font-display text-lg font-bold text-white truncate">
                  {activeLightboxScene.label}
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setLightboxIdx(null)}
                aria-label="Close gallery viewer"
                className="w-9 h-9 rounded-full bg-[#1C1C1E] hover:bg-[#2C2C30] text-white flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="relative rounded-2xl overflow-hidden bg-[#0E0E10] border border-white/[0.1]">
              <img
                src={activeLightboxScene.src}
                alt={activeLightboxScene.caption}
                referrerPolicy="no-referrer"
                className="w-full max-h-[70vh] object-contain mx-auto bg-black"
              />
              {filteredScenes.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxIdx(
                        ((lightboxIdx ?? 0) - 1 + filteredScenes.length) % filteredScenes.length
                      )
                    }
                    aria-label="Previous scene"
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/70 hover:bg-black text-white flex items-center justify-center cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxIdx(((lightboxIdx ?? 0) + 1) % filteredScenes.length)
                    }
                    aria-label="Next scene"
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/70 hover:bg-black text-white flex items-center justify-center cursor-pointer"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}
            </div>

            <p className="text-xs sm:text-sm text-[#A1A1A6] text-center">
              {activeLightboxScene.caption}
            </p>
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
