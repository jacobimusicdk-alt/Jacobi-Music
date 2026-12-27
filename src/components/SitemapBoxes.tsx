import {
  ArrowUpRight,
  Compass,
  Mic2,
  Newspaper,
  Radio,
  Sparkles,
  Tag,
  Trophy,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { SITE_MAP_TREE, type PageRoute } from '../data/navigation';

interface SitemapBoxesProps {
  onNavigate: (path: string) => void;
  heading?: string;
  subheading?: string;
  showPageLink?: boolean;
  publishedPostCount?: number;
  hostCount?: number;
  trackCount?: number;
}

const BOX_META: Record<PageRoute, { icon: LucideIcon; description: string; basePath: string }> = {
  home: {
    icon: Radio,
    description: 'Watch Studio A live with hosts and director controls.',
    basePath: '/',
  },
  news: {
    icon: Newspaper,
    description: 'Latest music headlines, interviews, releases, and studio stories.',
    basePath: '/news',
  },
  charts: {
    icon: Trophy,
    description: 'Weekly Top 100 rankings, history, and listener voting.',
    basePath: '/chart',
  },
  jmtv: {
    icon: Radio,
    description: 'Live broadcasts, backstage sessions, and studio shows.',
    basePath: '/backstage',
  },
  artists: {
    icon: Mic2,
    description: 'Featured artists, spotlights, press photos, and profiles.',
    basePath: '/artists',
  },
  crew: {
    icon: Users,
    description: 'Meet the 6 hosts and producers behind every show.',
    basePath: '/crew',
  },
  deals: {
    icon: Tag,
    description: 'Community updates, gear notes, and partner offers.',
    basePath: '/news?category=Social',
  },
  studio: {
    icon: Sparkles,
    description: 'Explore Studio A rooms, live sessions, and creator resources.',
    basePath: '/backstage',
  },
  about: {
    icon: Compass,
    description: 'Jacobi Music TV universe, live chat, and studio info.',
    basePath: '/chat',
  },
};

export function resolveSitemapHref(route: PageRoute, sub?: string): string {
  if (route === 'news') {
    if (sub === 'Artist News') return '/news?category=Artist';
    if (sub === 'In the Studio' || sub === 'Music Tech') return '/news?category=Studio';
    if (sub === 'Live') return '/news?category=Broadcast';
    if (sub === 'Latest' || !sub) return '/news';
    return '/news?category=News';
  }
  if (route === 'charts') {
    if (sub === 'submissions' || sub === 'submit') return '/chat';
    return '/chart';
  }
  if (route === 'jmtv') {
    if (sub === 'live' || sub === 'latest') return '/';
    return '/backstage';
  }
  if (route === 'artists') {
    if (sub === 'submit') return '/chat';
    return '/artists';
  }
  if (route === 'crew') {
    return '/crew';
  }
  if (route === 'deals') {
    return '/news?category=Social';
  }
  if (route === 'studio') {
    if (sub === 'resources') return '/crew';
    return '/backstage';
  }
  if (route === 'about') {
    if (sub === 'contact') return '/chat';
    return '/backstage';
  }
  return '/';
}

export function SitemapBoxes({
  onNavigate,
  heading = 'Sitemap',
  subheading = 'Jump straight to every section — each area opens on its own clean page.',
  showPageLink = false,
  publishedPostCount,
  hostCount,
  trackCount,
}: SitemapBoxesProps) {
  const getBadgeCount = (id: PageRoute): string | null => {
    if (id === 'news' && typeof publishedPostCount === 'number') return `${publishedPostCount} posts`;
    if (id === 'charts' && typeof trackCount === 'number') return `${trackCount} tracks`;
    if (id === 'crew' && typeof hostCount === 'number') return `${hostCount} hosts`;
    return null;
  };

  return (
    <section className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-[#0EA5E9]">Directory</p>
          <h2 className="font-display text-2xl font-bold text-[#F5F5F7] tracking-tight">
            {heading}
          </h2>
          <p className="text-sm text-[#98989D]">{subheading}</p>
        </div>

        {showPageLink && (
          <button
            type="button"
            onClick={() => onNavigate('/sitemap')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0EA5E9] hover:text-[#7DD3FC] cursor-pointer whitespace-nowrap self-start sm:self-auto"
          >
            <span>Open full sitemap</span>
            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {SITE_MAP_TREE.map((box) => {
          const meta = BOX_META[box.id];
          const Icon = meta.icon;
          const badge = getBadgeCount(box.id);

          return (
            <article
              key={box.id}
              className="rounded-2xl bg-[#141416] border border-white/[0.08] hover:border-white/[0.18] p-5 flex flex-col gap-3.5 transition-colors"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onNavigate(resolveSitemapHref(box.id))}
                    className="inline-flex items-center gap-2 font-display text-base font-bold text-[#F5F5F7] hover:text-[#0EA5E9] transition-colors cursor-pointer text-left"
                  >
                    <Icon className="w-4 h-4 text-[#0EA5E9] shrink-0" aria-hidden="true" />
                    <span>{box.label}</span>
                  </button>
                  {badge && (
                    <span className="text-[10px] font-mono tabular-nums text-[#8E8E93] shrink-0">
                      {badge}
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#98989D] leading-relaxed">{meta.description}</p>
              </div>

              <ul className="space-y-1.5 pt-2.5 border-t border-white/[0.07] mt-auto">
                {box.items.map((item) => (
                  <li key={item.label}>
                    <button
                      type="button"
                      onClick={() => onNavigate(resolveSitemapHref(box.id, item.sub))}
                      className="w-full flex items-center justify-between gap-2 text-xs text-[#C7C7CC] hover:text-white hover:underline underline-offset-4 decoration-[#0EA5E9] transition-colors cursor-pointer text-left py-0.5"
                    >
                      <span className="truncate">{item.label}</span>
                      <ArrowUpRight className="w-3 h-3 text-[#636366] shrink-0" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            </article>
          );
        })}
      </div>
    </section>
  );
}
