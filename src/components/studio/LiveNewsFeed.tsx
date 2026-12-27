import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Clock,
  ExternalLink,
  Hash,
  Link2,
  Newspaper,
  Search,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { Host, PostCategory, StudioPost } from '../../types/studio';
import { DEFAULT_STUDIO_SEO, updateClientSeo } from '../../lib/seoClient';
import { speakAsHost, stopHostSpeech } from '../../utils/hostSpeech';

interface LiveNewsFeedProps {
  posts: StudioPost[];
  hosts: Host[];
  selectedPost: StudioPost | null;
  highlightedPostId: string | null;
  requestedCategory?: { category: 'All' | PostCategory; nonce: number } | null;
  onSelectPost: (post: StudioPost | null) => void;
  onNavigate?: (path: string) => void;
}

const FILTER_CATEGORIES: Array<'All' | PostCategory> = [
  'All',
  'News',
  'Chart',
  'Artist',
  'Broadcast',
  'Studio',
  'Social',
];

const CHANNEL_LABELS: Record<string, string> = {
  web: 'Web',
  instagram: 'Instagram',
  tiktok: 'TikTok',
  youtube: 'YouTube',
  newsletter: 'Newsletter',
  discord: 'Discord',
};

interface SideBannerItem {
  id: string;
  kicker: string;
  title: string;
  description: string;
  cta: string;
  href: string;
  image: string;
}

const DEFAULT_SIDE_BANNERS: SideBannerItem[] = [
  {
    id: 'top-100',
    kicker: 'Top 100 Chart',
    title: 'Vote this week’s Top 100',
    description: 'Back your favorite independent artists and shape the weekly countdown.',
    cta: 'Open Top 100',
    href: '/chart',
    image: '/assets/news/news_vinyl_deck.jpg',
  },
  {
    id: 'artists',
    kicker: 'Artists',
    title: 'Explore artist profiles',
    description: 'Photos, bios, verified streaming links, and official lyrics in one place.',
    cta: 'Browse Artists',
    href: '/artists',
    image: '/assets/news/news_live_stage.jpg',
  },
  {
    id: 'tv-guide',
    kicker: 'Broadcast',
    title: 'On air at Studio A',
    description: 'Check upcoming shows, studio sessions, and live hosts on the TV guide.',
    cta: 'View TV Guide',
    href: '/guide',
    image: '/assets/backstage/studio_live.jpg',
  },
];

function formatRelativeTime(iso: string | null): string {
  if (!iso) return 'Just now';
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return 'Just now';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function estimateReadMinutes(post: StudioPost): number {
  const words = `${post.title} ${post.excerpt} ${post.body}`
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

function isExternalUrl(url: string): boolean {
  return /^https?:\/\//i.test(url);
}

function isSafeLink(url: string): boolean {
  return url.startsWith('/') || /^https?:\/\//i.test(url);
}

export function LiveNewsFeed({
  posts,
  hosts,
  selectedPost,
  highlightedPostId,
  requestedCategory,
  onSelectPost,
  onNavigate,
}: LiveNewsFeedProps) {
  const prefersReducedMotion = useReducedMotion();
  const [category, setCategory] = useState<'All' | PostCategory>('All');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [readingId, setReadingId] = useState<string | null>(null);
  const [copiedSlug, setCopiedSlug] = useState(false);
  const [, setClockTick] = useState(0);

  useEffect(() => {
    if (!requestedCategory) return;
    setCategory(requestedCategory.category);
    setSelectedTag(null);
  }, [requestedCategory]);

  useEffect(() => {
    const id = window.setInterval(() => setClockTick((n) => n + 1), 60_000);
    return () => window.clearInterval(id);
  }, []);

  // Deep-link support: open /news?story=<slug> on load
  useEffect(() => {
    if (selectedPost || posts.length === 0 || typeof window === 'undefined') return;
    const slug = new URLSearchParams(window.location.search).get('story')?.trim().toLowerCase();
    if (!slug) return;
    const match = posts.find((p) => p.slug.toLowerCase() === slug);
    if (match) {
      onSelectPost(match);
    }
  }, [posts, selectedPost, onSelectPost]);

  const closeModal = useCallback(() => {
    stopHostSpeech();
    setReadingId(null);
    onSelectPost(null);
    if (typeof window !== 'undefined' && window.location.search.includes('story=')) {
      const params = new URLSearchParams(window.location.search);
      params.delete('story');
      const qs = params.toString();
      window.history.replaceState(
        {},
        '',
        qs ? `${window.location.pathname}?${qs}` : window.location.pathname
      );
    }
    updateClientSeo(DEFAULT_STUDIO_SEO);
  }, [onSelectPost]);

  // Update <head> SEO metadata silently when reading an article
  useEffect(() => {
    if (typeof window === 'undefined' || !selectedPost) return;

    const params = new URLSearchParams(window.location.search);
    params.set('story', selectedPost.slug);
    window.history.replaceState({}, '', `${window.location.pathname}?${params.toString()}`);

    const articleUrl = `${window.location.origin}/news?story=${encodeURIComponent(selectedPost.slug)}`;
    const absImage = selectedPost.cover_url
      ? selectedPost.cover_url.startsWith('http')
        ? selectedPost.cover_url
        : `${window.location.origin}${selectedPost.cover_url}`
      : undefined;

    const seoDesc =
      selectedPost.seo_description ||
      selectedPost.excerpt ||
      `Read "${selectedPost.title}" on Jacobi Music TV.`;

    updateClientSeo({
      title: selectedPost.seo_title || `${selectedPost.title} | Jacobi Music TV`,
      description: seoDesc,
      keywords:
        selectedPost.seo_keywords ||
        [selectedPost.category.toLowerCase(), ...(selectedPost.tags ?? []), 'jacobi-music-tv'].join(
          ', '
        ),
      url: articleUrl,
      image: absImage,
      type: 'article',
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'NewsArticle',
        headline: selectedPost.title,
        description: seoDesc,
        articleSection: selectedPost.category,
        keywords: (selectedPost.tags ?? []).join(', '),
        datePublished: selectedPost.published_at || selectedPost.created_at,
        dateModified: selectedPost.updated_at,
        mainEntityOfPage: articleUrl,
        ...(absImage ? { image: [absImage] } : {}),
        publisher: {
          '@type': 'Organization',
          name: 'Jacobi Music TV',
        },
      },
    });

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeModal();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedPost, closeModal]);

  const sortedPosts = useMemo(() => {
    return [...posts].sort((a, b) => {
      const ta = new Date(a.published_at || a.created_at).getTime();
      const tb = new Date(b.published_at || b.created_at).getTime();
      return tb - ta;
    });
  }, [posts]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { All: sortedPosts.length };
    for (const p of sortedPosts) {
      counts[p.category] = (counts[p.category] ?? 0) + 1;
    }
    return counts;
  }, [sortedPosts]);

  const allTags = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of sortedPosts) {
      for (const tag of p.tags ?? []) {
        map.set(tag, (map.get(tag) ?? 0) + 1);
      }
    }
    return Array.from(map.entries())
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
  }, [sortedPosts]);

  const filteredPosts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sortedPosts.filter((post) => {
      if (category !== 'All' && post.category !== category) return false;
      if (selectedTag && !(post.tags ?? []).includes(selectedTag)) return false;
      if (!q) return true;
      return (
        post.title.toLowerCase().includes(q) ||
        post.excerpt.toLowerCase().includes(q) ||
        post.body.toLowerCase().includes(q) ||
        post.category.toLowerCase().includes(q) ||
        (post.tags ?? []).some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [sortedPosts, category, selectedTag, query]);

  const pillarCounts = useMemo(() => {
    let newsChart = 0;
    let artistBroadcast = 0;
    let socialStudio = 0;
    for (const p of sortedPosts) {
      if (p.category === 'News' || p.category === 'Chart') newsChart += 1;
      else if (p.category === 'Artist' || p.category === 'Broadcast') artistBroadcast += 1;
      else socialStudio += 1;
    }
    return { newsChart, artistBroadcast, socialStudio };
  }, [sortedPosts]);

  const latestPost =
    category === 'All' && !selectedTag && !query.trim() ? filteredPosts[0] ?? null : null;
  const gridPosts = latestPost ? filteredPosts.slice(1) : filteredPosts;

  const customFeedBannerPost = useMemo(() => {
    return (
      filteredPosts.find(
        (p) => (p.side_banner_url && p.side_banner_url.trim()) || (p.side_banner_title && p.side_banner_title.trim())
      ) ?? null
    );
  }, [filteredPosts]);

  const customFeedSideTextPost = useMemo(() => {
    return (
      filteredPosts.find(
        (p) => (p.side_text && p.side_text.trim()) || (p.side_title && p.side_title.trim())
      ) ?? null
    );
  }, [filteredPosts]);

  const getHost = (id: string | null) =>
    id ? hosts.find((h) => h.id === id) ?? null : null;

  const handleToggleTag = (tag: string) => {
    setSelectedTag((prev) => (prev === tag ? null : tag));
  };

  const handleNavigateLink = (href: string) => {
    if (!href || !isSafeLink(href)) return;
    if (isExternalUrl(href)) {
      window.open(href, '_blank', 'noopener,noreferrer');
      return;
    }
    if (onNavigate) {
      onNavigate(href);
    } else {
      window.location.href = href;
    }
  };

  const handleToggleReadAloud = (post: StudioPost) => {
    if (readingId === post.id) {
      stopHostSpeech();
      setReadingId(null);
      return;
    }
    const host = getHost(post.host_id) ?? hosts[0] ?? {
      voice_name: '',
      voice_pitch: 1,
      voice_rate: 1,
      voice_lang: 'en-US',
    };
    setReadingId(post.id);
    speakAsHost(`${post.title}. ${post.excerpt || post.body.slice(0, 260)}`, host, () => {
      setReadingId(null);
    });
  };

  const handleCopyArticleUrl = async (slug: string) => {
    try {
      const url = `${window.location.origin}/news?story=${encodeURIComponent(slug)}`;
      await navigator.clipboard.writeText(url);
      setCopiedSlug(true);
      window.setTimeout(() => setCopiedSlug(false), 2000);
    } catch {
      // Clipboard may be restricted
    }
  };

  const renderBannerCard = (banner: SideBannerItem, compact = false) => {
    const external = isExternalUrl(banner.href);
    return (
      <article
        key={banner.id}
        className="group relative rounded-2xl overflow-hidden bg-[#141416] border border-white/[0.09] hover:border-white/[0.22] transition-colors"
      >
        <div className={`relative ${compact ? 'aspect-[16/10]' : 'aspect-[4/3]'} bg-[#0A0A0C] overflow-hidden`}>
          <img
            src={banner.image}
            alt={banner.title}
            loading="lazy"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.03]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/45 to-black/15" />
          <div className="absolute inset-x-0 bottom-0 p-4 space-y-1.5">
            <p className="text-[11px] font-semibold text-[#0EA5E9]">{banner.kicker}</p>
            <h3 className="font-display text-base font-bold text-white leading-snug text-balance">
              {banner.title}
            </h3>
            {banner.description && (
              <p className="text-xs text-[#D1D1D6] leading-relaxed line-clamp-2">
                {banner.description}
              </p>
            )}
            <div className="pt-1">
              {external ? (
                <a
                  href={banner.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-white hover:text-[#0EA5E9] transition-colors whitespace-nowrap"
                >
                  <span>{banner.cta}</span>
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => handleNavigateLink(banner.href)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-white hover:text-[#0EA5E9] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>{banner.cta}</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </div>
      </article>
    );
  };

  const MASONRY_ASPECTS = [
    'aspect-[3/4]',
    'aspect-[4/3]',
    'aspect-[4/5]',
    'aspect-[16/10]',
    'aspect-[3/4]',
    'aspect-square',
  ];

  const promoPins: SideBannerItem[] = customFeedBannerPost
    ? [
        {
          id: `custom-${customFeedBannerPost.id}`,
          kicker: customFeedBannerPost.category,
          title: customFeedBannerPost.side_banner_title || customFeedBannerPost.title,
          description: customFeedBannerPost.excerpt || '',
          cta: customFeedBannerPost.side_banner_cta || 'Open story',
          href:
            customFeedBannerPost.side_banner_link ||
            `/news?story=${encodeURIComponent(customFeedBannerPost.slug)}`,
          image:
            customFeedBannerPost.side_banner_url ||
            customFeedBannerPost.cover_url ||
            '/assets/news/news_studio_console.jpg',
        },
        ...DEFAULT_SIDE_BANNERS,
      ]
    : DEFAULT_SIDE_BANNERS;

  return (
    <section id="live-news-feed" className="space-y-6">
      {/* Clean Single-Row Filter & Search Bar */}
      <div className="space-y-4 pb-5 border-b border-white/[0.08]">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Post categories">
            {FILTER_CATEGORIES.map((cat) => {
              const count = categoryCounts[cat] ?? 0;
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setCategory(cat)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors tabular-nums whitespace-nowrap ${
                    active
                      ? 'bg-[#0EA5E9] text-[#03131F]'
                      : 'bg-[#0B1018] text-[#94A3B8] hover:text-white border border-white/[0.08]'
                  }`}
                >
                  <span>{cat}</span>
                  <span className={active ? 'text-[#03131F]/70 font-mono text-[10px]' : 'text-[#64748B] font-mono text-[10px]'}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3 w-full lg:w-auto">
            <div className="relative flex-1 lg:w-64">
              <Search
                className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="live-news-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search stories..."
                aria-label="Search news articles"
                className="studio-input w-full rounded-lg pl-8 pr-3 py-2 text-xs"
              />
            </div>
            <span className="text-xs font-mono text-[#94A3B8] tabular-nums whitespace-nowrap hidden sm:inline">
              {filteredPosts.length} {filteredPosts.length === 1 ? 'post' : 'posts'}
            </span>
          </div>
        </div>

        {/* Quiet Inline Tag Strip */}
        {allTags.length > 0 && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs">
            <span className="inline-flex items-center gap-1 text-[#64748B] font-medium">
              <Hash className="w-3 h-3 text-[#38BDF8]" aria-hidden="true" />
              <span>Tags</span>
            </span>
            {allTags.slice(0, 12).map((t) => {
              const active = selectedTag === t.tag;
              return (
                <button
                  key={t.tag}
                  type="button"
                  onClick={() => handleToggleTag(t.tag)}
                  className={`transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'text-[#38BDF8] font-semibold underline underline-offset-4'
                      : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  #{t.tag}
                </button>
              );
            })}
            {selectedTag && (
              <button
                type="button"
                onClick={() => setSelectedTag(null)}
                className="inline-flex items-center gap-1 text-[#38BDF8] hover:underline cursor-pointer font-semibold"
              >
                <span>Clear</span>
                <X className="w-3 h-3" aria-hidden="true" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Pinterest-Style Masonry Post Wall */}
      {filteredPosts.length === 0 ? (
        <div className="rounded-2xl bg-[#0B1018] border border-white/[0.08] px-6 py-16 text-center space-y-2">
          <Newspaper className="w-8 h-8 text-[#64748B] mx-auto" aria-hidden="true" />
          <p className="font-display text-base font-semibold text-white">
            No matching stories
          </p>
          <p className="text-xs text-[#94A3B8]">
            Try clearing your search or tag filter to see all published posts.
          </p>
        </div>
      ) : (
        <div className="columns-1 sm:columns-2 lg:columns-3 xl:columns-4 gap-4">
          {filteredPosts.map((post, idx) => {
            const host = getHost(post.host_id);
            const isHighlighted = highlightedPostId === post.id;
            const isReading = readingId === post.id;
            const isLead = latestPost?.id === post.id;
            const aspectClass = isLead
              ? 'aspect-[3/4]'
              : MASONRY_ASPECTS[idx % MASONRY_ASPECTS.length];

            const pinCard = (
              <article
                key={post.id}
                onClick={() => onSelectPost(post)}
                className={`break-inside-avoid mb-4 group rounded-2xl overflow-hidden bg-[#0B1018] border transition-all cursor-pointer flex flex-col ${
                  isHighlighted
                    ? 'border-[#38BDF8] ring-2 ring-[#38BDF8]/30'
                    : isLead
                      ? 'border-[#38BDF8]/40 hover:border-[#38BDF8]/70'
                      : 'border-white/[0.08] hover:border-[#38BDF8]/40'
                }`}
              >
                <div className={`relative w-full ${aspectClass} bg-[#141B26] overflow-hidden`}>
                  {post.cover_url ? (
                    <img
                      src={post.cover_url}
                      alt={post.title}
                      loading={idx < 4 ? 'eager' : 'lazy'}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.04]"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[#38BDF8]">
                      <Newspaper className="w-8 h-8" aria-hidden="true" />
                    </div>
                  )}
                  <div
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/80 via-black/25 to-transparent"
                  />
                  <span className="absolute top-3 left-3 px-2 py-0.5 rounded-md bg-black/60 backdrop-blur-md text-[10px] font-semibold text-[#7DD3FC]">
                    {isHighlighted ? 'Just In' : isLead ? `Featured · ${post.category}` : post.category}
                  </span>
                </div>

                <div className="p-4 space-y-2.5">
                  <div className="flex items-center gap-1.5 text-[11px] text-[#94A3B8] tabular-nums">
                    <Clock className="w-3 h-3 text-[#64748B]" aria-hidden="true" />
                    <span>{formatRelativeTime(post.published_at || post.created_at)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{estimateReadMinutes(post)} min read</span>
                  </div>

                  <h3 className="font-display text-base font-bold text-white leading-snug group-hover:text-[#38BDF8] transition-colors line-clamp-3">
                    {post.title}
                  </h3>

                  {post.excerpt && (
                    <p className="text-xs text-[#94A3B8] leading-relaxed line-clamp-3">
                      {post.excerpt}
                    </p>
                  )}

                  <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {host?.avatar_url && (
                        <img
                          src={host.avatar_url}
                          alt={host.name}
                          referrerPolicy="no-referrer"
                          className="w-6 h-6 rounded-full object-cover object-top shrink-0 ring-1 ring-white/15"
                        />
                      )}
                      <span className="text-[11px] font-medium text-[#CBD5E1] truncate">
                        {host ? host.name : 'Jacobi News Desk'}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleToggleReadAloud(post);
                      }}
                      aria-label={isReading ? 'Stop reading aloud' : 'Listen to story'}
                      className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-[#141B26] hover:bg-[#0EA5E9] text-[#94A3B8] hover:text-[#03131F] transition-colors cursor-pointer shrink-0"
                    >
                      {isReading ? (
                        <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>
              </article>
            );

            // Blend station promo pins naturally into the Pinterest wall
            const promoIndex =
              idx === 2 ? 0 : idx === 6 ? 1 : idx === 10 ? 2 : -1;
            const promo = promoIndex >= 0 ? promoPins[promoIndex] : null;

            return promo ? (
              <div key={`wrap-${post.id}`}>
                {pinCard}
                <div className="break-inside-avoid mb-4">{renderBannerCard(promo)}</div>
              </div>
            ) : (
              pinCard
            );
          })}

          {/* Ensure promo pins still appear when there are fewer posts */}
          {filteredPosts.length <= 2 &&
            promoPins.slice(0, 2).map((b) => (
              <div key={`tail-${b.id}`} className="break-inside-avoid mb-4">
                {renderBannerCard(b)}
              </div>
            ))}
        </div>
      )}

      {/* Quiet Newsroom Mix Footer Note */}
      {customFeedSideTextPost && (
        <div className="rounded-2xl bg-[#0B1018] border border-white/[0.08] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <p className="text-xs font-semibold text-[#38BDF8]">
              {customFeedSideTextPost.side_title || 'From the Desk'}
            </p>
            <p className="text-sm text-[#CBD5E1] leading-relaxed">
              {customFeedSideTextPost.side_text}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onSelectPost(customFeedSideTextPost)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold studio-btn-amber cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <span>Read note</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
      <span className="sr-only">
        {pillarCounts.newsChart} news and chart stories, {pillarCounts.artistBroadcast} artist and broadcast stories, {pillarCounts.socialStudio} social and studio stories
      </span>

      {/* 25 × 50 × 25 Story Reader Modal */}
      <AnimatePresence>
        {selectedPost && (() => {
          const host = getHost(selectedPost.host_id);
          const isReading = readingId === selectedPost.id;
          const related = sortedPosts
            .filter((p) => p.id !== selectedPost.id)
            .sort((a, b) => {
              const aSame = a.category === selectedPost.category ? 1 : 0;
              const bSame = b.category === selectedPost.category ? 1 : 0;
              return bSame - aSame;
            })
            .slice(0, 3);
          const customBanner =
            (selectedPost.side_banner_url && selectedPost.side_banner_url.trim()) ||
            (selectedPost.side_banner_title && selectedPost.side_banner_title.trim())
              ? {
                  id: `post-banner-${selectedPost.id}`,
                  kicker: 'Featured Banner',
                  title: selectedPost.side_banner_title || selectedPost.title,
                  description: selectedPost.excerpt || '',
                  cta: selectedPost.side_banner_cta || 'Learn more',
                  href: selectedPost.side_banner_link || '/chart',
                  image:
                    selectedPost.side_banner_url ||
                    selectedPost.cover_url ||
                    '/assets/news/news_studio_console.jpg',
                }
              : DEFAULT_SIDE_BANNERS[0];

          return (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={closeModal}
              className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-5"
            >
              <motion.div
                role="dialog"
                aria-modal="true"
                aria-labelledby="story-reader-title"
                initial={prefersReducedMotion ? false : { opacity: 0, y: 18, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={prefersReducedMotion ? undefined : { opacity: 0, y: 12, scale: 0.98 }}
                transition={{ duration: 0.2 }}
                onClick={(e) => e.stopPropagation()}
                className="relative max-w-[1360px] w-full max-h-[90vh] overflow-y-auto bg-[#0C0C0E] text-[#F5F5F7] rounded-2xl shadow-2xl border border-white/[0.12] p-4 sm:p-6"
              >
                <div className="flex items-center justify-between gap-3 pb-4 mb-5 border-b border-white/[0.08]">
                  <p className="text-xs font-semibold text-[#98989D]">
                    <span className="text-[#0EA5E9]">25 × 50 × 25</span>
                    <span aria-hidden="true"> · </span>
                    <span>{selectedPost.category}</span>
                  </p>
                  <button
                    type="button"
                    onClick={closeModal}
                    aria-label="Close story"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1A1A1E] hover:bg-[#0EA5E9] text-xs font-semibold text-white cursor-pointer transition-colors border border-white/[0.1]"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Close</span>
                  </button>
                </div>

                {/* 25 × 50 × 25 Reader Columns */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  {/* LEFT 25% — Text on the side */}
                  <aside className="lg:col-span-3 space-y-5 order-2 lg:order-1">
                    <div className="rounded-xl bg-[#141416] border border-white/[0.08] p-4 space-y-2.5">
                      <p className="text-xs font-semibold text-[#0EA5E9]">
                        {selectedPost.side_title || 'Key Notes'}
                      </p>
                      <p className="text-sm text-[#D1D1D6] leading-relaxed whitespace-pre-line">
                        {selectedPost.side_text ||
                          selectedPost.excerpt ||
                          'Published by the Jacobi Music TV Newsroom.'}
                      </p>
                    </div>

                    <div className="rounded-xl bg-[#141416] border border-white/[0.08] p-4 space-y-3">
                      <div className="flex items-center gap-3">
                        {host && (
                          <div className="w-10 h-10 rounded-full overflow-hidden bg-[#05070C] border border-white/15 shrink-0">
                            {host.avatar_url && (
                              <img
                                src={host.avatar_url}
                                alt={host.name}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover object-top"
                              />
                            )}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#F5F5F7] truncate">
                            {host ? host.name : 'Jacobi News Desk'}
                          </p>
                          <p className="text-xs text-[#98989D] truncate">
                            {host ? host.role : 'Editorial Team'}
                          </p>
                        </div>
                      </div>
                      <div className="pt-2.5 border-t border-white/[0.08] space-y-1.5 text-xs text-[#98989D] tabular-nums">
                        <p>
                          {new Date(
                            selectedPost.published_at || selectedPost.created_at
                          ).toLocaleString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </p>
                        <p>{estimateReadMinutes(selectedPost)} min read</p>
                        <p>
                          {selectedPost.channels.map((c) => CHANNEL_LABELS[c] || c).join(' · ')}
                        </p>
                      </div>
                    </div>

                    {selectedPost.tags?.length > 0 && (
                      <div className="rounded-xl bg-[#141416] border border-white/[0.08] p-4 space-y-2">
                        <p className="text-xs font-semibold text-[#8E8E93]">Tags</p>
                        <div className="flex flex-wrap gap-x-3 gap-y-1.5 text-xs">
                          {selectedPost.tags.map((tag) => (
                            <button
                              key={tag}
                              type="button"
                              onClick={() => {
                                setCategory('All');
                                setSelectedTag(tag);
                                closeModal();
                              }}
                              className="text-[#D1D1D6] hover:text-[#0EA5E9] transition-colors cursor-pointer"
                            >
                              #{tag}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </aside>

                  {/* CENTER 50% — Full Story */}
                  <article className="lg:col-span-6 space-y-5 order-1 lg:order-2 min-w-0">
                    {selectedPost.cover_url && (
                      <div className="relative aspect-[16/9] rounded-2xl overflow-hidden bg-[#141416]">
                        <img
                          src={selectedPost.cover_url}
                          alt={selectedPost.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover object-top"
                        />
                      </div>
                    )}

                    <div className="space-y-3">
                      <h2
                        id="story-reader-title"
                        className="font-display text-2xl sm:text-4xl font-bold text-[#F5F5F7] leading-tight tracking-tight text-balance"
                      >
                        {selectedPost.title}
                      </h2>

                      {selectedPost.excerpt && (
                        <p className="text-base text-[#D1D1D6] font-medium leading-relaxed max-w-[65ch]">
                          {selectedPost.excerpt}
                        </p>
                      )}
                    </div>

                    <div className="space-y-4 pt-4 border-t border-white/[0.1] text-[15px] text-[#E5E5EA] leading-relaxed max-w-[65ch]">
                      {(selectedPost.body || selectedPost.excerpt)
                        .split(/\n{2,}/)
                        .filter(Boolean)
                        .map((paragraph, idx) => (
                          <p key={idx}>{paragraph}</p>
                        ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-5 border-t border-white/[0.1]">
                      <button
                        type="button"
                        onClick={() => void handleCopyArticleUrl(selectedPost.slug)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#1C1C1E] hover:bg-[#2C2C30] border border-white/[0.1] text-[#F5F5F7] cursor-pointer transition-colors"
                      >
                        {copiedSlug ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Share</span>
                          </>
                        )}
                      </button>

                      {selectedPost.source_url && isExternalUrl(selectedPost.source_url) && (
                        <a
                          href={selectedPost.source_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#1C1C1E] hover:bg-[#2C2C30] border border-white/[0.1] text-[#F5F5F7] transition-colors"
                        >
                          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Source</span>
                        </a>
                      )}

                      <button
                        type="button"
                        onClick={() => handleToggleReadAloud(selectedPost)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold studio-btn-amber cursor-pointer"
                      >
                        {isReading ? (
                          <>
                            <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Stop</span>
                          </>
                        ) : (
                          <>
                            <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Read aloud</span>
                          </>
                        )}
                      </button>
                    </div>
                  </article>

                  {/* RIGHT 25% — Banner on the side + Related Stories */}
                  <aside className="lg:col-span-3 space-y-5 order-3">
                    {renderBannerCard(customBanner, true)}

                    {related.length > 0 && (
                      <div className="rounded-xl bg-[#141416] border border-white/[0.08] p-4 space-y-3">
                        <p className="text-xs font-semibold text-[#8E8E93]">More stories</p>
                        <div className="divide-y divide-white/[0.07]">
                          {related.map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => onSelectPost(item)}
                              className="w-full py-2.5 first:pt-0 last:pb-0 text-left space-y-0.5 cursor-pointer group"
                            >
                              <p className="text-[11px] font-semibold text-[#0EA5E9]">
                                {item.category}
                              </p>
                              <p className="text-xs font-semibold text-[#F5F5F7] leading-snug group-hover:text-white line-clamp-2">
                                {item.title}
                              </p>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </aside>
                </div>
              </motion.div>
            </motion.div>
          );
        })()}
      </AnimatePresence>
    </section>
  );
}
