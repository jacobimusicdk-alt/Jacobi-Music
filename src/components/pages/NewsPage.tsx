import { useEffect, useState } from 'react';
import type { PostCategory, StudioPost, StudioSnapshot } from '../../types/studio';
import { DEFAULT_STUDIO_SEO, updateClientSeo } from '../../lib/seoClient';
import { SiteFooter } from '../SiteFooter';
import { SiteHeader } from '../SiteHeader';
import { PageHero } from '../PageHero';
import { LiveNewsFeed } from '../studio/LiveNewsFeed';

interface NewsPageProps {
  snapshot: StudioSnapshot;
  highlightedPostId: string | null;
  onNavigate: (path: string) => void;
  onOpenAdmin: () => void;
}

const VALID_CATEGORIES = new Set<string>([
  'All',
  'News',
  'Chart',
  'Artist',
  'Broadcast',
  'Studio',
  'Social',
]);

export function NewsPage({
  snapshot,
  highlightedPostId,
  onNavigate,
  onOpenAdmin,
}: NewsPageProps) {
  const [selectedPost, setSelectedPost] = useState<StudioPost | null>(null);
  const [requestedCategory, setRequestedCategory] = useState<{
    category: 'All' | PostCategory;
    nonce: number;
  } | null>(() => {
    if (typeof window === 'undefined') return null;
    const raw = new URLSearchParams(window.location.search).get('category');
    if (raw && VALID_CATEGORIES.has(raw)) {
      return { category: raw as 'All' | PostCategory, nonce: Date.now() };
    }
    return null;
  });

  useEffect(() => {
    updateClientSeo({
      title: 'News — Jacobi Music TV',
      description:
        'Read the latest music news, artist interviews, chart stories, and studio updates on Jacobi Music TV.',
      type: 'website',
    });
    return () => {
      updateClientSeo(DEFAULT_STUDIO_SEO);
    };
  }, []);

  // Keep category synced if URL query changes while already on /news
  useEffect(() => {
    const sync = () => {
      const raw = new URLSearchParams(window.location.search).get('category');
      if (raw && VALID_CATEGORIES.has(raw)) {
        setRequestedCategory({ category: raw as 'All' | PostCategory, nonce: Date.now() });
      }
    };
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);

  return (
    <div className="min-h-screen bg-[#05070C] text-[#F5F5F7] flex flex-col">
      <SiteHeader active="news" onNavigate={onNavigate} />

      <main className="flex-1 w-full flex flex-col">
        <PageHero
          kicker="CH 03 · Newsdesk"
          title="News & Stories"
          description="Artist features, chart moves, live broadcast recaps, and Studio A dispatches in a visual feed."
          imageUrl="/assets/news/news_live_stage.jpg"
          imageAlt="Live music concert coverage by Jacobi Music TV Newsdesk"
          crewHosts={snapshot.hosts}
          portraitsLabel={`${(snapshot.posts ?? []).length} published stories`}
          onNavigate={onNavigate}
        />

        <div className="max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
          <LiveNewsFeed
            posts={snapshot.posts ?? []}
            hosts={snapshot.hosts}
            selectedPost={selectedPost}
            highlightedPostId={highlightedPostId}
            requestedCategory={requestedCategory}
            onSelectPost={setSelectedPost}
            onNavigate={onNavigate}
          />
        </div>
      </main>

      <SiteFooter
        onGoHome={() => onNavigate('/')}
        onOpenChart={() => onNavigate('/chart')}
        onOpenBackstage={() => onNavigate('/backstage')}
        onOpenSitemap={() => onNavigate('/sitemap')}
        onOpenAdmin={onOpenAdmin}
        onSelectNewsCategory={(cat) => {
          const next = cat === 'All' ? '/news' : `/news?category=${encodeURIComponent(cat)}`;
          window.history.replaceState({}, '', next);
          setRequestedCategory({ category: cat, nonce: Date.now() });
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onScrollToSection={(id) => {
          if (id === 'crew-section') onNavigate('/crew');
          else if (id === 'viewer-panel') onNavigate('/chat');
          else onNavigate('/');
        }}
      />
    </div>
  );
}
