import { ArrowUp } from 'lucide-react';
import type { PostCategory } from '../types/studio';
import { JacobiLogo } from './JacobiLogo';

const NEWS_CATEGORIES: PostCategory[] = [
  'News',
  'Chart',
  'Artist',
  'Broadcast',
  'Studio',
  'Social',
];

interface SiteFooterProps {
  onGoHome: () => void;
  onOpenChart: () => void;
  onOpenGuide?: () => void;
  onOpenBackstage?: () => void;
  onOpenSitemap?: () => void;
  onOpenAdmin?: () => void;
  onSelectNewsCategory?: (category: 'All' | PostCategory) => void;
  onScrollToSection?: (sectionId: string) => void;
  hasFloatingPlayer?: boolean;
}

export function SiteFooter({
  onGoHome,
  onOpenChart,
  onOpenGuide,
  onOpenBackstage,
  onOpenSitemap,
  onOpenAdmin,
  onSelectNewsCategory,
  onScrollToSection,
  hasFloatingPlayer = false,
}: SiteFooterProps) {
  const year = new Date().getFullYear();

  const handleNewsCategory = (category: 'All' | PostCategory) => {
    if (onSelectNewsCategory) {
      onSelectNewsCategory(category);
      return;
    }
    onGoHome();
  };

  const handleSection = (sectionId: string) => {
    if (onScrollToSection) {
      onScrollToSection(sectionId);
      return;
    }
    onGoHome();
  };

  const handleBackToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer
      className={`w-full border-t border-white/[0.08] bg-[#070B12] text-[#98989D] ${
        hasFloatingPlayer ? 'pb-28' : 'pb-10'
      }`}
    >
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-12 space-y-10">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-10 lg:gap-8">
          {/* Brand column */}
          <div className="lg:col-span-5 space-y-4">
            <button
              type="button"
              onClick={onGoHome}
              aria-label="Jacobi Music TV home"
              className="inline-flex items-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] rounded-md"
            >
              <JacobiLogo className="h-7" />
            </button>
            <p className="text-sm text-[#98989D] leading-relaxed max-w-sm">
              Live virtual music television, curated newsroom stories, and the
              community-voted Top 100 chart straight from Studio A.
            </p>
          </div>

          {/* Explore column */}
          <div className="lg:col-span-2 space-y-3">
            <h3 className="text-xs font-semibold text-[#F5F5F7]">Explore</h3>
            <ul className="space-y-2 text-sm">
              <li>
                <button
                  type="button"
                  onClick={() => handleSection('studio-stage')}
                  className="hover:text-white hover:underline underline-offset-4 decoration-[#38BDF8] transition-colors cursor-pointer"
                >
                  Live TV
                </button>
              </li>
              {onOpenGuide && (
                <li>
                  <button
                    type="button"
                    onClick={onOpenGuide}
                    className="hover:text-white hover:underline underline-offset-4 decoration-[#38BDF8] transition-colors cursor-pointer"
                  >
                    TV Guide
                  </button>
                </li>
              )}
              <li>
                <button
                  type="button"
                  onClick={onOpenChart}
                  className="hover:text-white hover:underline underline-offset-4 decoration-[#38BDF8] transition-colors cursor-pointer"
                >
                  Top 100 Chart
                </button>
              </li>
              {onOpenBackstage && (
                <li>
                  <button
                    type="button"
                    onClick={onOpenBackstage}
                    className="hover:text-white hover:underline underline-offset-4 decoration-[#38BDF8] transition-colors cursor-pointer"
                  >
                    Backstage
                  </button>
                </li>
              )}
              <li>
                <button
                  type="button"
                  onClick={() => handleNewsCategory('All')}
                  className="hover:text-white hover:underline underline-offset-4 decoration-[#38BDF8] transition-colors cursor-pointer"
                >
                  Radio &amp; News
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => handleSection('crew-section')}
                  className="hover:text-white hover:underline underline-offset-4 decoration-[#38BDF8] transition-colors cursor-pointer"
                >
                  Hosts &amp; Crew
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => handleSection('viewer-panel')}
                  className="hover:text-white hover:underline underline-offset-4 decoration-[#38BDF8] transition-colors cursor-pointer"
                >
                  Live Chat
                </button>
              </li>
            </ul>
          </div>

          {/* Newsroom column */}
          <div className="lg:col-span-3 space-y-3">
            <h3 className="text-xs font-semibold text-[#F5F5F7]">Newsroom</h3>
            <ul className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
              {NEWS_CATEGORIES.map((category) => (
                <li key={category}>
                  <button
                    type="button"
                    onClick={() => handleNewsCategory(category)}
                    className="hover:text-white hover:underline underline-offset-4 decoration-[#38BDF8] transition-colors cursor-pointer"
                  >
                    {category}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Station column */}
          <div className="lg:col-span-2 space-y-3">
            <h3 className="text-xs font-semibold text-[#F5F5F7]">Station</h3>
            <ul className="space-y-2 text-sm">
              <li>
                <button
                  type="button"
                  onClick={() => handleSection('live-rundown')}
                  className="hover:text-white hover:underline underline-offset-4 decoration-[#38BDF8] transition-colors cursor-pointer"
                >
                  Up Next Queue
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => {
                    if (window.location.pathname !== '/signup') {
                      window.history.pushState({}, '', '/signup');
                      window.dispatchEvent(new PopStateEvent('popstate'));
                    }
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="hover:text-white hover:underline underline-offset-4 decoration-[#38BDF8] transition-colors cursor-pointer"
                >
                  Sign Up / Account
                </button>
              </li>
              {onOpenSitemap && (
                <li>
                  <button
                    type="button"
                    onClick={onOpenSitemap}
                    className="hover:text-white hover:underline underline-offset-4 decoration-[#38BDF8] transition-colors cursor-pointer"
                  >
                    Sitemap
                  </button>
                </li>
              )}
              {onOpenAdmin && (
                <li>
                  <button
                    type="button"
                    onClick={onOpenAdmin}
                    className="hover:text-white hover:underline underline-offset-4 decoration-[#38BDF8] transition-colors cursor-pointer"
                  >
                    Admin Console
                  </button>
                </li>
              )}
              <li>
                <button
                  type="button"
                  onClick={handleBackToTop}
                  className="inline-flex items-center gap-1.5 hover:text-white hover:underline underline-offset-4 decoration-[#38BDF8] transition-colors cursor-pointer"
                >
                  <span>Back to top</span>
                  <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </li>
            </ul>
          </div>
        </div>

        {/* Legal / quiet bottom bar */}
        <div className="pt-6 border-t border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#8E8E93]">
          <p>&copy; {year} Jacobi Music TV. All rights reserved.</p>
          <p className="flex items-center gap-2">
            <span>Studio A</span>
            <span aria-hidden="true">&middot;</span>
            <span>Denmark</span>
          </p>
        </div>
      </div>
    </footer>
  );
}
