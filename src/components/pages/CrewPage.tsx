import { useEffect } from 'react';
import type { StudioSnapshot } from '../../types/studio';
import { DEFAULT_STUDIO_SEO, updateClientSeo } from '../../lib/seoClient';
import { SiteFooter } from '../SiteFooter';
import { SiteHeader } from '../SiteHeader';
import { PageHero } from '../PageHero';
import { CrewShowcase } from '../studio/CrewShowcase';

interface CrewPageProps {
  snapshot: StudioSnapshot;
  onNavigate: (path: string) => void;
  onOpenAdmin: () => void;
}

export function CrewPage({ snapshot, onNavigate, onOpenAdmin }: CrewPageProps) {
  useEffect(() => {
    updateClientSeo({
      title: 'Hosts & Crew — Jacobi Music TV',
      description:
        'Meet the hosts, music curators, and producers behind Jacobi Music TV live broadcasts in Studio A.',
      type: 'website',
    });
    return () => {
      updateClientSeo(DEFAULT_STUDIO_SEO);
    };
  }, []);

  return (
    <div className="min-h-screen bg-[#05070C] text-[#F5F5F7] flex flex-col">
      <SiteHeader active="crew" onNavigate={onNavigate} />

      <main className="flex-1 w-full flex flex-col">
        <PageHero
          kicker="Studio A"
          title="Hosts & Crew"
          description="Six creators working side by side across live broadcasts, music curation, and production."
          imageUrl="/assets/crew/crew_table_hero.jpg"
          imageAlt="The six Jacobi Music TV hosts and producers collaborating around the Studio A table"
          crewHosts={snapshot.hosts}
          portraitsLabel={`${snapshot.hosts.length} crew members`}
          onNavigate={onNavigate}
        />

        <div className="max-w-[1360px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
          <CrewShowcase
            hosts={snapshot.hosts}
            focusedHostId={null}
            onFocusHost={() => onNavigate('/')}
            onOpenProfile={(slug) => onNavigate(`/crew/${encodeURIComponent(slug)}`)}
          />
        </div>
      </main>

      <SiteFooter
        onGoHome={() => onNavigate('/')}
        onOpenChart={() => onNavigate('/chart')}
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
