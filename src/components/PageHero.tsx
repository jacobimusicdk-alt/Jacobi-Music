import type { ReactNode } from 'react';
import type { Host } from '../types/studio';

export interface HeroPortrait {
  id: string;
  name: string;
  imageUrl?: string | null;
  href?: string;
}

interface PageHeroProps {
  kicker: string;
  title: string;
  description: string;
  imageUrl: string;
  imageAlt: string;
  objectPosition?: 'center' | 'top' | 'bottom';
  meta?: string;
  crewHosts?: Host[];
  extraPortraits?: HeroPortrait[];
  portraitsLabel?: string;
  onNavigate?: (path: string) => void;
  actions?: ReactNode;
  rightSlot?: ReactNode;
}

export function PageHero({
  kicker,
  title,
  description,
  imageUrl,
  imageAlt,
  objectPosition = 'center',
  meta,
  crewHosts,
  extraPortraits,
  portraitsLabel,
  onNavigate,
  actions,
  rightSlot,
}: PageHeroProps) {
  const portraits: HeroPortrait[] = [
    ...(extraPortraits ?? []),
    ...(crewHosts ?? []).slice(0, 6).map((h) => ({
      id: `host-${h.id}`,
      name: h.name,
      imageUrl: h.avatar_url,
      href: `/crew/${encodeURIComponent(h.slug || h.id)}`,
    })),
  ].slice(0, 7);

  const posClass =
    objectPosition === 'top'
      ? 'object-top'
      : objectPosition === 'bottom'
        ? 'object-bottom'
        : 'object-center';

  return (
    <section className="relative w-full h-[calc(100svh-104px)] min-h-[480px] max-h-[840px] overflow-hidden bg-[#05070C]">
      <img
        src={imageUrl}
        alt={imageAlt}
        referrerPolicy="no-referrer"
        className={`w-full h-full object-cover ${posClass}`}
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-black/92 via-black/30 to-black/15"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-r from-black/55 via-transparent to-transparent"
      />

      <div className="absolute inset-x-0 bottom-0">
        <div className="max-w-[1360px] mx-auto px-5 sm:px-8 lg:px-10 pb-8 sm:pb-12 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-semibold text-[#38BDF8]">{kicker}</p>
            <h1 className="font-display text-4xl sm:text-6xl font-bold text-white tracking-tight text-balance leading-[1.03]">
              {title}
            </h1>
            <p className="text-sm sm:text-base text-[#E2E8F0] leading-relaxed max-w-xl">
              {description}
            </p>
            {actions && <div className="pt-2 flex flex-wrap items-center gap-2.5">{actions}</div>}
          </div>

          <div className="flex flex-col md:items-end gap-3 shrink-0">
            {rightSlot}

            {portraits.length > 0 && (
              <div className="flex items-center gap-3">
                <div className="flex -space-x-2.5">
                  {portraits.map((p) => {
                    const inner = p.imageUrl ? (
                      <img
                        src={p.imageUrl}
                        alt={p.name}
                        title={p.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover object-top"
                      />
                    ) : (
                      <span className="text-[11px] font-bold text-white">
                        {p.name.slice(0, 1).toUpperCase()}
                      </span>
                    );

                    if (p.href && onNavigate) {
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => onNavigate(p.href!)}
                          title={p.name}
                          aria-label={p.name}
                          className="w-9 h-9 rounded-full overflow-hidden bg-[#141B26] ring-2 ring-[#05070C] hover:ring-[#38BDF8] hover:-translate-y-0.5 transition-all cursor-pointer flex items-center justify-center shrink-0"
                        >
                          {inner}
                        </button>
                      );
                    }

                    return (
                      <div
                        key={p.id}
                        title={p.name}
                        className="w-9 h-9 rounded-full overflow-hidden bg-[#141B26] ring-2 ring-[#05070C] flex items-center justify-center shrink-0"
                      >
                        {inner}
                      </div>
                    );
                  })}
                </div>
                {(portraitsLabel || meta) && (
                  <p className="text-xs font-medium text-white/80 whitespace-nowrap tabular-nums">
                    {portraitsLabel || meta}
                  </p>
                )}
              </div>
            )}

            {portraits.length === 0 && meta && (
              <p className="text-xs font-medium text-white/75 tabular-nums whitespace-nowrap">
                {meta}
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
