import { useEffect } from 'react';
import { ArrowUpRight, Globe, Radio } from 'lucide-react';
import type { StudioSnapshot } from '../../types/studio';
import { DEFAULT_STUDIO_SEO, updateClientSeo } from '../../lib/seoClient';
import { SiteFooter } from '../SiteFooter';
import { SiteHeader } from '../SiteHeader';
import { SitemapBoxes } from '../SitemapBoxes';

interface SitemapPageProps {
  snapshot: StudioSnapshot;
  onNavigate: (path: string) => void;
  onOpenAdmin: () => void;
}

export function SitemapPage({ snapshot, onNavigate, onOpenAdmin }: SitemapPageProps) {
  useEffect(() => {
    updateClientSeo({
      title: 'Sitemap — Jacobi Music TV',
      description:
        'Browse every public page and section of Jacobi Music TV organized cleanly into 8 boxes.',
      type: 'website',
    });
    return () => {
      updateClientSeo(DEFAULT_STUDIO_SEO);
    };
  }, []);

  return (
    <div className="min-h-screen bg-[#05070C] text-[#F5F5F7] flex flex-col">
      <SiteHeader active="sitemap" onNavigate={onNavigate} />

      <main className="flex-1 max-w-[1360px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-10">
        <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 pb-6 border-b border-white/[0.1]">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-semibold text-[#0EA5E9]">Site Directory</p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#F5F5F7] tracking-tight">
              Jacobi Music TV Sitemap
            </h1>
            <p className="text-sm text-[#98989D] leading-relaxed">
              Every section has its own dedicated page — browse the 8 boxes below to jump straight to News, Top 100 Chart, Backstage, Hosts &amp; Crew, or Live Chat.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold studio-btn-amber cursor-pointer"
            >
              <Radio className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Watch Live</span>
            </button>
            <a
              href="/sitemap.xml"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#1C1C1E] hover:bg-[#2C2C30] border border-white/[0.1] text-[#F5F5F7] transition-colors"
            >
              <Globe className="w-3.5 h-3.5 text-[#0EA5E9]" aria-hidden="true" />
              <span>XML Sitemap</span>
              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          </div>
        </section>

        <SitemapBoxes
          onNavigate={onNavigate}
          heading="All 8 Sections"
          subheading="Cleanly separated pages so the studio homepage stays fast and easy to navigate."
          publishedPostCount={(snapshot.posts ?? []).length}
          hostCount={snapshot.hosts.length}
          trackCount={snapshot.tracks.length}
        />
      </main>

      <SiteFooter
        onGoHome={() => onNavigate('/')}
        onOpenChart={() => onNavigate('/chart')}
        onOpenBackstage={() => onNavigate('/backstage')}
        onOpenSitemap={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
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
