import { Play } from 'lucide-react';
import type { StudioSnapshot } from '../../types/studio';
import { StudioClock } from './StudioClock';

interface OnAirBarProps {
  snapshot: StudioSnapshot;
  onWatchLive: () => void;
}

export function OnAirBar({ snapshot, onWatchLive }: OnAirBarProps) {
  const { shows, hosts, segments, live_state } = snapshot;

  const activeShow =
    shows.find((s) => s.id === live_state.active_show_id) ??
    shows.find((s) => s.status === 'live' || s.status === 'published') ??
    shows[0] ??
    null;

  const activeSegment = segments.find((s) => s.id === live_state.active_segment_id) ?? null;
  const activeHost =
    (activeSegment?.host_id ? hosts.find((h) => h.id === activeSegment.host_id) : null) ??
    hosts.find((h) => h.active && h.position === 'center') ??
    hosts[0] ??
    null;

  const isOnAir = live_state.is_playing;

  return (
    <div
      role="region"
      aria-label="Live TV studio status"
      className="bg-[#0B0B0E] border-b border-white/[0.08] text-white"
    >
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 h-9 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className={`inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider shrink-0 ${
              isOnAir ? 'text-emerald-300' : 'text-[#94A3B8]'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                isOnAir ? 'bg-emerald-400 animate-pulse' : 'bg-[#38BDF8]'
              }`}
              aria-hidden="true"
            />
            {isOnAir ? 'On Air' : 'Studio A'}
          </span>

          <span className="text-white/20 shrink-0" aria-hidden="true">
            |
          </span>

          <p className="text-xs text-[#E2E8F0] truncate">
            <span className="font-semibold text-white">
              {activeShow?.title || 'Jacobi Music TV'}
            </span>
            {activeHost ? (
              <span className="hidden sm:inline text-[#94A3B8]"> · {activeHost.name}</span>
            ) : null}
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <StudioClock className="hidden md:inline text-[11px] text-[#94A3B8]" />
          <button
            type="button"
            onClick={onWatchLive}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#0EA5E9] hover:bg-[#38BDF8] text-[#03131F] text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap"
          >
            <Play className="w-2.5 h-2.5 fill-current" aria-hidden="true" />
            <span>Watch Live</span>
          </button>
        </div>
      </div>
    </div>
  );
}
