import { useEffect } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  ExternalLink,
  Lightbulb,
  ShoppingBag,
  SlidersHorizontal,
  Wallet,
  X,
} from 'lucide-react';
import type { Host } from '../../types/studio';
import type { StudioProductionGuide } from '../../data/studioGuides';

interface StudioGuideModalProps {
  guide: StudioProductionGuide;
  mentor: Host | null;
  hasPrev: boolean;
  hasNext: boolean;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  onOpenHost: (slug: string) => void;
}

const DIFFICULTY_STYLE = {
  Beginner: 'text-emerald-300 bg-emerald-500/15 border-emerald-400/35',
  Intermediate: 'text-[#7DD3FC] bg-[#0EA5E9]/15 border-[#38BDF8]/35',
  Advanced: 'text-amber-300 bg-amber-500/15 border-amber-400/35',
} as const;

export function StudioGuideModal({
  guide,
  mentor,
  hasPrev,
  hasNext,
  onClose,
  onPrev,
  onNext,
  onOpenHost,
}: StudioGuideModalProps) {
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft' && hasPrev) onPrev();
      if (e.key === 'ArrowRight' && hasNext) onNext();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [hasNext, hasPrev, onClose, onNext, onPrev]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="studio-guide-modal-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-4xl max-h-[92svh] rounded-2xl bg-[#070B12] border border-white/[0.12] shadow-2xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Bar */}
        <div className="shrink-0 h-14 px-5 border-b border-white/[0.08] bg-[#05070C]/95 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="font-mono text-xs font-bold text-[#38BDF8] tabular-nums shrink-0">
              GUIDE {guide.number} / 20
            </span>
            <span className="text-white/20 hidden sm:inline">·</span>
            <span className="text-xs text-[#94A3B8] truncate hidden sm:inline">
              {guide.category}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              disabled={!hasPrev}
              onClick={onPrev}
              aria-label="Previous guide"
              className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#141B26] hover:bg-[#1E2A3D] disabled:opacity-35 text-white border border-white/[0.1] cursor-pointer disabled:cursor-not-allowed transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={!hasNext}
              onClick={onNext}
              aria-label="Next guide"
              className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#141B26] hover:bg-[#1E2A3D] disabled:opacity-35 text-white border border-white/[0.1] cursor-pointer disabled:cursor-not-allowed transition-colors"
            >
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close guide"
              className="ml-1 inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#141B26] hover:bg-[#0EA5E9] hover:text-[#03131F] text-white border border-white/[0.1] cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto">
          {/* Header Visual Banner */}
          <div className="relative h-56 sm:h-72 w-full bg-[#0B1018] overflow-hidden">
            <img
              src={guide.coverUrl}
              alt={guide.title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-top"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-[#070B12] via-[#070B12]/55 to-black/20"
            />

            <div className="absolute inset-x-0 bottom-0 p-5 sm:p-8 space-y-2.5">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md border ${
                    DIFFICULTY_STYLE[guide.difficulty]
                  }`}
                >
                  <span>{guide.difficulty}</span>
                  <span className="font-mono tabular-nums opacity-85">
                    {guide.difficultyScore}/5
                  </span>
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-black/60 backdrop-blur-md text-[#E2E8F0] border border-white/[0.1]">
                  <Clock className="w-3 h-3 text-[#38BDF8]" aria-hidden="true" />
                  {guide.estimatedTime}
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-black/60 backdrop-blur-md text-[#E2E8F0] border border-white/[0.1] tabular-nums">
                  <Wallet className="w-3 h-3 text-[#38BDF8]" aria-hidden="true" />
                  {guide.budgetRange}
                </span>
              </div>

              <h2
                id="studio-guide-modal-title"
                className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight leading-tight text-balance"
              >
                {guide.title}
              </h2>
              <p className="text-xs sm:text-sm text-[#CBD5E1] max-w-2xl leading-relaxed">
                {guide.subtitle}
              </p>
            </div>
          </div>

          <div className="p-5 sm:p-8 space-y-8">
            {/* Overview + Mentor */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
              <div className="md:col-span-8 space-y-3">
                <p className="text-sm text-[#E2E8F0] leading-relaxed">{guide.summary}</p>
                {/* Difficulty visual bar */}
                <div className="flex items-center gap-2 pt-1">
                  <span className="text-[11px] font-mono uppercase tracking-wider text-[#64748B]">
                    Difficulty
                  </span>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((lvl) => (
                      <span
                        key={lvl}
                        className={`w-5 h-1.5 rounded-full ${
                          lvl <= guide.difficultyScore ? 'bg-[#38BDF8]' : 'bg-white/[0.1]'
                        }`}
                      />
                    ))}
                  </div>
                  <span className="text-xs text-[#94A3B8] tabular-nums">
                    {guide.difficulty} ({guide.difficultyScore} / 5)
                  </span>
                </div>
              </div>

              {mentor && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenHost(mentor.slug || mentor.id);
                  }}
                  className="md:col-span-4 w-full rounded-xl p-3 bg-[#0B1018] hover:bg-[#141B26] border border-white/[0.08] hover:border-[#38BDF8]/40 transition-colors flex items-center gap-3 text-left cursor-pointer"
                >
                  <div className="w-11 h-11 rounded-lg overflow-hidden bg-[#141B26] shrink-0 border border-white/[0.1]">
                    {mentor.avatar_url ? (
                      <img
                        src={mentor.avatar_url}
                        alt={mentor.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover object-top"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center font-display font-bold text-white">
                        {mentor.name.slice(0, 1)}
                      </div>
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#38BDF8]">
                      Studio Mentor
                    </p>
                    <p className="font-display text-sm font-bold text-white truncate">
                      {mentor.name}
                    </p>
                    <p className="text-[11px] text-[#94A3B8] truncate">{mentor.role}</p>
                  </div>
                </button>
              )}
            </div>

            {/* Technical Specs Grid */}
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-[#38BDF8]" aria-hidden="true" />
                <h3 className="font-display text-base font-bold text-white">
                  Key Technical Parameters
                </h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {guide.technicalSpecs.map((spec) => (
                  <div
                    key={spec.label}
                    className="rounded-xl p-3.5 bg-[#0B1018] border border-white/[0.08] space-y-1"
                  >
                    <p className="text-[10px] font-mono uppercase tracking-wider text-[#64748B]">
                      {spec.label}
                    </p>
                    <p className="font-mono text-xs sm:text-sm font-semibold text-[#7DD3FC] tabular-nums">
                      {spec.value}
                    </p>
                  </div>
                ))}
              </div>
            </section>

            {/* Prerequisites */}
            <section className="rounded-xl p-5 bg-[#0B1018] border border-white/[0.08] space-y-3">
              <h3 className="font-display text-sm font-bold text-white">
                What You Need Before Starting
              </h3>
              <ul className="space-y-2">
                {guide.prerequisites.map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-xs sm:text-sm text-[#CBD5E1]">
                    <CheckCircle2
                      className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>

            {/* Step-by-Step Technical Walkthrough */}
            <section className="space-y-3">
              <h3 className="font-display text-lg font-bold text-white">
                Step-by-Step Studio Walkthrough
              </h3>
              <div className="space-y-3">
                {guide.steps.map((step, idx) => (
                  <div
                    key={step.title}
                    className="rounded-xl p-4 sm:p-5 bg-[#0B1018] border border-white/[0.08] flex items-start gap-4"
                  >
                    <span className="font-mono text-sm font-bold text-[#38BDF8] tabular-nums pt-0.5 shrink-0 w-7">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <div className="space-y-1 min-w-0">
                      <h4 className="font-display text-sm sm:text-base font-bold text-white">
                        {step.title}
                      </h4>
                      <p className="text-xs sm:text-sm text-[#94A3B8] leading-relaxed">
                        {step.detail}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Gear & Where to Buy */}
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShoppingBag className="w-4 h-4 text-[#38BDF8]" aria-hidden="true" />
                  <h3 className="font-display text-lg font-bold text-white">
                    Recommended Gear &amp; Where to Buy
                  </h3>
                </div>
                <span className="text-[11px] font-mono text-[#64748B] hidden sm:inline">
                  Approx. EUR street prices
                </span>
              </div>

              <div className="space-y-3">
                {guide.gear.map((item) => (
                  <div
                    key={item.name}
                    className="rounded-xl p-4 bg-[#0B1018] border border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                        <p className="font-display text-sm font-bold text-white">{item.name}</p>
                        <span className="font-mono text-xs font-semibold text-[#7DD3FC] tabular-nums">
                          {item.priceRange}
                        </span>
                      </div>
                      <p className="text-xs text-[#94A3B8]">{item.purpose}</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      {item.retailers.map((shop) => (
                        <a
                          key={shop.label}
                          href={shop.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-[11px] font-semibold bg-[#141B26] hover:bg-[#0EA5E9] text-[#E2E8F0] hover:text-[#03131F] border border-white/[0.1] hover:border-[#38BDF8] transition-colors whitespace-nowrap"
                        >
                          <span>{shop.label}</span>
                          <ExternalLink className="w-3 h-3" aria-hidden="true" />
                        </a>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Studio A Pro Tip */}
            <section className="rounded-xl p-5 bg-[#0EA5E9]/[0.08] border border-[#38BDF8]/30 flex items-start gap-3.5">
              <Lightbulb className="w-5 h-5 text-[#38BDF8] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <p className="text-[11px] font-mono font-semibold uppercase tracking-wider text-[#38BDF8]">
                  Studio A Pro Tip
                </p>
                <p className="text-sm text-[#E2E8F0] leading-relaxed">{guide.studioTip}</p>
              </div>
            </section>
          </div>
        </div>

        {/* Footer Next / Prev Controls */}
        <div className="shrink-0 px-5 py-3.5 border-t border-white/[0.08] bg-[#05070C] flex items-center justify-between gap-3">
          <button
            type="button"
            disabled={!hasPrev}
            onClick={onPrev}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#141B26] hover:bg-[#1E2A3D] disabled:opacity-35 text-white border border-white/[0.1] cursor-pointer disabled:cursor-not-allowed transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Previous guide</span>
          </button>
          <button
            type="button"
            disabled={!hasNext}
            onClick={onNext}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold studio-btn-amber disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed transition-colors"
          >
            <span>Next guide</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
