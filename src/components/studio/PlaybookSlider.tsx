import { useMemo, useRef, useState } from 'react';
import { ArrowRight, BookOpen, ChevronLeft, ChevronRight } from 'lucide-react';
import type { Host } from '../../types/studio';
import {
  GUIDE_CATEGORIES,
  STUDIO_PRODUCTION_GUIDES as STUDIO_GUIDES,
  type GuideCategory,
  type StudioProductionGuide,
} from '../../data/studioGuides';
import { StudioGuideModal } from './StudioGuideModal';

interface PlaybookSliderProps {
  hosts: Host[];
  onOpenFullPlaybook: () => void;
  onOpenHost: (slug: string) => void;
}

export function PlaybookSlider({
  hosts,
  onOpenFullPlaybook,
  onOpenHost,
}: PlaybookSliderProps) {
  const [selectedCategory, setSelectedCategory] = useState<'All' | GuideCategory>('All');
  const [activeGuide, setActiveGuide] = useState<StudioProductionGuide | null>(null);
  const railRef = useRef<HTMLDivElement | null>(null);

  const visibleGuides = useMemo(() => {
    if (selectedCategory === 'All') return STUDIO_GUIDES;
    return STUDIO_GUIDES.filter((g) => g.category === selectedCategory);
  }, [selectedCategory]);

  const activeIndex = activeGuide
    ? visibleGuides.findIndex((g) => g.id === activeGuide.id)
    : -1;

  const activeMentor = useMemo(() => {
    if (!activeGuide) return null;
    const hint = activeGuide.mentorHint.toLowerCase();
    return (
      hosts.find(
        (h) =>
          h.name.toLowerCase().includes(hint) ||
          (h.slug || '').toLowerCase().includes(hint)
      ) ?? null
    );
  }, [activeGuide, hosts]);

  const scrollRail = (dir: -1 | 1) => {
    railRef.current?.scrollBy({ left: dir * 500, behavior: 'smooth' });
  };

  return (
    <>
      <section
        id="music-playbook"
        className="space-y-3 pb-6 border-b border-white/[0.08]"
        aria-label="Music Playbook and Studio Tips"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 min-w-0">
            <div>
              <p className="text-[11px] font-medium text-[#38BDF8] leading-none mb-1">
                Learn &amp; Create
              </p>
              <h2 className="font-display text-lg sm:text-xl font-bold text-white tracking-tight leading-tight">
                Music Playbook
              </h2>
            </div>

            <div className="flex items-center gap-1 overflow-x-auto" role="tablist" aria-label="Filter playbook tips">
              {(['All', ...GUIDE_CATEGORIES] as const).map((cat) => {
                const active = selectedCategory === cat;
                const shortLabel =
                  cat === 'Studio Setup & Gear'
                    ? 'Gear'
                    : cat === 'Recording & Mics'
                      ? 'Recording'
                      : cat === 'Beatmaking & Synths'
                        ? 'Beats'
                        : cat === 'Mastering & Release'
                          ? 'Mastering'
                          : cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setSelectedCategory(cat);
                      railRef.current?.scrollTo({ left: 0, behavior: 'smooth' });
                    }}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#0EA5E9] text-[#03131F]'
                        : 'bg-white/[0.05] text-[#CBD5E1] hover:bg-white/[0.1] hover:text-white'
                    }`}
                  >
                    {shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="hidden sm:flex items-center gap-1">
              <button
                type="button"
                onClick={() => scrollRail(-1)}
                aria-label="Scroll playbook left"
                className="w-7 h-7 rounded-full bg-white/[0.06] hover:bg-[#0EA5E9] text-[#CBD5E1] hover:text-[#03131F] border border-white/[0.1] hover:border-[#38BDF8] flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollRail(1)}
                aria-label="Scroll playbook right"
                className="w-7 h-7 rounded-full bg-white/[0.06] hover:bg-[#0EA5E9] text-[#CBD5E1] hover:text-[#03131F] border border-white/[0.1] hover:border-[#38BDF8] flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={onOpenFullPlaybook}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#7DD3FC] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
              <span>All {STUDIO_GUIDES.length} tips</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Visual image-first Playbook cards */}
        <div
          ref={railRef}
          className="flex gap-3 overflow-x-auto pb-2 snap-x snap-mandatory scroll-smooth"
        >
          {visibleGuides.map((guide) => (
            <button
              key={guide.id}
              type="button"
              onClick={() => setActiveGuide(guide)}
              className="snap-start shrink-0 w-[200px] sm:w-[220px] group relative rounded-2xl overflow-hidden bg-[#0B1018] border border-white/[0.07] hover:border-[#38BDF8]/50 transition-all text-left cursor-pointer aspect-[4/3]"
            >
              <img
                src={guide.coverUrl}
                alt={guide.title}
                loading="lazy"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.06]"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#05070C]/95 via-[#05070C]/35 to-[#05070C]/25"
              />

              <div className="absolute top-2.5 inset-x-2.5 flex items-center justify-between text-[10px] font-medium">
                <span className="font-mono font-bold text-[#7DD3FC] bg-black/65 backdrop-blur-md px-1.5 py-0.5 rounded tabular-nums">
                  {guide.number}
                </span>
                <span className="text-white/90 bg-black/60 backdrop-blur-md px-1.5 py-0.5 rounded">
                  {guide.difficulty}
                </span>
              </div>

              <div className="absolute inset-x-3 bottom-2.5 space-y-0.5">
                <h3 className="font-display text-xs sm:text-[13px] font-bold text-white leading-snug line-clamp-2 group-hover:text-[#7DD3FC] transition-colors">
                  {guide.title}
                </h3>
                <p className="text-[10px] text-white/75 truncate">
                  {guide.estimatedTime} · {guide.budgetRange}
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {activeGuide && (
        <StudioGuideModal
          guide={activeGuide}
          mentor={activeMentor}
          hasPrev={activeIndex > 0}
          hasNext={activeIndex >= 0 && activeIndex < visibleGuides.length - 1}
          onClose={() => setActiveGuide(null)}
          onPrev={() => {
            if (activeIndex > 0) setActiveGuide(visibleGuides[activeIndex - 1]);
          }}
          onNext={() => {
            if (activeIndex >= 0 && activeIndex < visibleGuides.length - 1) {
              setActiveGuide(visibleGuides[activeIndex + 1]);
            }
          }}
          onOpenHost={(slug) => {
            setActiveGuide(null);
            onOpenHost(slug);
          }}
        />
      )}
    </>
  );
}
