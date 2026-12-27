import { ArrowRight, CalendarDays, Clock, Play } from 'lucide-react';
import type { Host, Segment, Show } from '../../types/studio';

interface TvProgramGuideProps {
  shows: Show[];
  segments: Segment[];
  hosts: Host[];
  activeShowId: string | null;
  isLiveRunning: boolean;
  onSelectShow: (showId: string) => void;
  onOpenHost: (slug: string) => void;
  onOpenFullGuide: () => void;
}

function formatTotalDuration(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  if (mins === 0) return `${secs}s`;
  return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
}

const STATUS_LABEL: Record<Show['status'], string> = {
  live: 'On Air',
  published: 'Scheduled',
  draft: 'Upcoming',
  ended: 'Replay',
};

export function TvProgramGuide({
  shows,
  segments,
  hosts,
  activeShowId,
  isLiveRunning,
  onSelectShow,
  onOpenHost,
  onOpenFullGuide,
}: TvProgramGuideProps) {
  const activeHosts = hosts.slice(0, 6);

  return (
    <section
      id="tv-program-guide"
      className="pt-8 border-t border-white/[0.1] space-y-6 scroll-mt-20"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-[#38BDF8]">TV Program Guide</p>
          <h2 className="font-display text-2xl font-bold text-[#F1F5F9] tracking-tight leading-tight">
            Broadcast Schedule &amp; Lineup
          </h2>
          <p className="text-sm text-[#94A3B8] mt-0.5">
            Tune into any show from Studio A or explore each host&apos;s regular broadcast slot.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenFullGuide}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#141B26] hover:bg-[#1E2A3D] border border-white/[0.1] text-white transition-colors cursor-pointer whitespace-nowrap"
        >
          <span>Full TV Guide</span>
          <ArrowRight className="w-3.5 h-3.5 text-[#38BDF8]" aria-hidden="true" />
        </button>
      </div>

      {/* Show Lineup Cards */}
      {shows.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {shows.slice(0, 6).map((show) => {
            const showSegs = segments
              .filter((s) => s.show_id === show.id)
              .sort((a, b) => a.sort_order - b.sort_order);
            const totalDuration = showSegs.reduce((acc, s) => acc + (s.duration || 0), 0);
            const showPreview = showSegs.find((s) => s.script.trim())?.script ?? '';
            const isSelected = show.id === activeShowId;
            const isOnNow = isSelected && isLiveRunning;

            return (
              <button
                key={show.id}
                type="button"
                onClick={() => onSelectShow(show.id)}
                className={`group rounded-2xl p-4 border text-left transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                  isSelected
                    ? 'bg-[#0F1B2B] border-[#38BDF8]/55'
                    : 'bg-[#0B1018] border-white/[0.08] hover:bg-[#111926] hover:border-white/[0.18]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <span
                      className={`text-[10px] font-mono font-semibold uppercase tracking-wider ${
                        isOnNow || show.status === 'live'
                          ? 'text-emerald-400'
                          : isSelected
                            ? 'text-[#7DD3FC]'
                            : 'text-[#94A3B8]'
                      }`}
                    >
                      {isOnNow ? 'On Air Now' : isSelected ? 'Tuned In' : STATUS_LABEL[show.status]}
                    </span>
                    <h3 className="font-display text-base font-bold text-white truncate mt-1">
                      {show.title}
                    </h3>
                  </div>

                  <span
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                      isSelected
                        ? 'bg-[#0EA5E9] text-[#03131F]'
                        : 'bg-[#141B26] text-[#94A3B8] group-hover:text-white'
                    }`}
                  >
                    <Play className="w-3.5 h-3.5 fill-current ml-0.5" aria-hidden="true" />
                  </span>
                </div>

                {showPreview && (
                  <p className="text-xs text-[#94A3B8] line-clamp-2 leading-relaxed">
                    {showPreview}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono tabular-nums text-[#94A3B8] pt-2 border-t border-white/[0.06]">
                  <span className="inline-flex items-center gap-1">
                    <CalendarDays className="w-3 h-3" aria-hidden="true" />
                    {show.date || 'Daily'}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3 h-3" aria-hidden="true" />
                    {showSegs.length} {showSegs.length === 1 ? 'segment' : 'segments'}
                    {totalDuration > 0 ? ` · ${formatTotalDuration(totalDuration)}` : ''}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Daily Host Program Slots */}
      {activeHosts.length > 0 && (
        <div className="rounded-2xl bg-[#0B1018] border border-white/[0.08] overflow-hidden">
          <div className="px-4 sm:px-5 py-3 border-b border-white/[0.08] flex items-center justify-between gap-2">
            <h3 className="font-display text-sm font-bold text-white">Daily Host Lineup</h3>
            <span className="text-[11px] font-mono tabular-nums text-[#94A3B8]">
              {activeHosts.length} shows
            </span>
          </div>

          <div className="divide-y divide-white/[0.06]">
            {activeHosts.map((host, idx) => (
              <button
                key={host.id}
                type="button"
                onClick={() => onOpenHost(host.slug || host.id)}
                className="w-full px-4 sm:px-5 py-3 flex items-center gap-3.5 hover:bg-white/[0.03] transition-colors text-left cursor-pointer"
              >
                <span className="font-mono text-[11px] tabular-nums text-[#94A3B8] w-10 shrink-0">
                  {String(idx + 1).padStart(2, '0')} · TV
                </span>

                <div className="w-9 h-9 rounded-lg overflow-hidden bg-[#141B26] shrink-0 border border-white/[0.1]">
                  {host.avatar_url ? (
                    <img
                      src={host.avatar_url}
                      alt={host.name}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-top"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center font-display text-xs font-bold text-white">
                      {host.name.slice(0, 1)}
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <p className="font-display text-sm font-bold text-white truncate">
                    {host.show_slot || `${host.role} Hour`}
                  </p>
                  <p className="text-xs text-[#94A3B8] truncate">
                    with {host.name} · {host.tagline || host.role}
                  </p>
                </div>

                <span className="hidden sm:inline text-xs font-medium text-[#cbd5e1] whitespace-nowrap shrink-0">
                  {host.active ? 'On roster' : 'Backstage'}
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" aria-hidden="true" />
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
