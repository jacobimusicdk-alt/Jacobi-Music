import { useState, type ReactNode } from 'react';
import { Menu, User, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { JacobiLogo } from './JacobiLogo';

export type NavSectionKey =
  | 'studio'
  | 'guide'
  | 'news'
  | 'chart'
  | 'artists'
  | 'backstage'
  | 'crew'
  | 'chat'
  | 'sitemap'
  | 'account';

interface SiteHeaderProps {
  active: NavSectionKey;
  onNavigate: (path: string) => void;
  rightSlot?: ReactNode;
  onToggleMenu?: () => void;
  menuOpen?: boolean;
}

const NAV_LINKS: Array<{
  key: Exclude<NavSectionKey, 'sitemap' | 'account' | 'backstage'>;
  label: string;
  path: string;
  accent?: boolean;
}> = [
  { key: 'studio', label: 'Live TV', path: '/' },
  { key: 'guide', label: 'Guide', path: '/guide' },
  { key: 'news', label: 'News', path: '/news' },
  { key: 'chart', label: 'Top 100', path: '/chart', accent: true },
  { key: 'artists', label: 'Artists', path: '/artists' },
  { key: 'crew', label: 'Crew', path: '/crew' },
  { key: 'chat', label: 'Chat', path: '/chat' },
];

export function SiteHeader({
  active,
  onNavigate,
  rightSlot,
  onToggleMenu,
  menuOpen = false,
}: SiteHeaderProps) {
  const { user } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLink = (path: string) => {
    setMobileOpen(false);
    onNavigate(path);
  };

  const defaultAuthControl = user ? (
    <button
      type="button"
      onClick={() => handleLink('/account')}
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
        active === 'account'
          ? 'bg-[#0EA5E9]/18 border-[#38BDF8]/50 text-[#7DD3FC]'
          : 'bg-[#141B26] hover:bg-[#1E2A3D] border-white/[0.1] text-white'
      }`}
    >
      <User className="w-3.5 h-3.5" aria-hidden="true" />
      <span className="max-w-[110px] truncate">{user.display_name}</span>
    </button>
  ) : (
    <button
      type="button"
      onClick={() => handleLink('/signup')}
      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-[#0EA5E9] hover:bg-[#38BDF8] text-[#03131F] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
    >
      Sign up
    </button>
  );

  return (
    <header className="sticky top-0 z-40 bg-[#070B12]/90 backdrop-blur-xl border-b border-white/[0.08]">
      <div className="max-w-[1360px] mx-auto h-14 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => handleLink('/')}
          aria-label="Jacobi Music TV Home"
          className="flex items-center shrink-0 cursor-pointer"
        >
          <JacobiLogo className="h-7 sm:h-8" />
        </button>

        <nav aria-label="Main navigation" className="hidden md:flex items-center gap-6">
          {NAV_LINKS.map((link) => {
            const isActive = active === link.key;
            return (
              <button
                key={link.key}
                type="button"
                onClick={() => handleLink(link.path)}
                aria-current={isActive ? 'page' : undefined}
                className={`text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? link.accent
                      ? 'font-bold text-[#38BDF8] underline underline-offset-[6px] decoration-2'
                      : 'font-bold text-white underline underline-offset-[6px] decoration-[#38BDF8] decoration-2'
                    : link.accent
                      ? 'font-semibold text-[#38BDF8] hover:text-[#7DD3FC]'
                      : 'font-medium text-[#94A3B8] hover:text-white'
                }`}
              >
                {link.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          {rightSlot ?? defaultAuthControl}
          {onToggleMenu ? (
            <button
              type="button"
              onClick={onToggleMenu}
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={menuOpen}
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-[#141B26] hover:bg-[#1E2A3D] border border-white/[0.1] text-white transition-colors cursor-pointer"
            >
              {menuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
              className="md:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg bg-[#141B26] hover:bg-[#1E2A3D] border border-white/[0.1] text-white transition-colors cursor-pointer"
            >
              {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          )}
        </div>
      </div>

      {/* Real Mobile Navigation Drawer (for pages without custom burger menu) */}
      {!onToggleMenu && mobileOpen && (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden border-t border-white/[0.08] bg-[#0B1018] px-4 py-3 grid grid-cols-2 gap-1.5"
        >
          {NAV_LINKS.map((link) => {
            const isActive = active === link.key;
            return (
              <button
                key={link.key}
                type="button"
                onClick={() => handleLink(link.path)}
                aria-current={isActive ? 'page' : undefined}
                className={`px-3 py-2 rounded-lg text-xs font-semibold text-left transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#0EA5E9]/18 text-[#7DD3FC]'
                    : link.accent
                      ? 'text-[#38BDF8] hover:bg-white/[0.06]'
                      : 'text-[#E2E8F0] hover:bg-white/[0.06]'
                }`}
              >
                {link.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => handleLink(user ? '/account' : '/signup')}
            className="col-span-2 mt-1 px-3 py-2 rounded-lg text-xs font-bold text-center bg-[#0EA5E9] text-[#03131F] cursor-pointer"
          >
            {user ? `Account (${user.display_name})` : 'Sign up / Sign in'}
          </button>
        </nav>
      )}
    </header>
  );
}
