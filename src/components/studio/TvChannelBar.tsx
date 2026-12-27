import { Newspaper, Radio, SlidersHorizontal, Trophy } from 'lucide-react';

export type TvChannelId = 'studio' | 'chart' | 'newsdesk' | 'backstage';

export interface TvChannelMeta {
  id: TvChannelId;
  number: string;
  name: string;
  shortDesc: string;
}

export const TV_CHANNELS: TvChannelMeta[] = [
  {
    id: 'studio',
    number: 'CH 01',
    name: 'Studio A Live',
    shortDesc: 'Main broadcast stage',
  },
  {
    id: 'chart',
    number: 'CH 02',
    name: 'Top 100 TV',
    shortDesc: 'Weekly countdown',
  },
  {
    id: 'newsdesk',
    number: 'CH 03',
    name: 'Newsdesk 24/7',
    shortDesc: 'Headlines & interviews',
  },
  {
    id: 'backstage',
    number: 'CH 04',
    name: 'Backstage',
    shortDesc: 'Control room & crew',
  },
];

interface TvChannelBarProps {
  activeChannel: TvChannelId;
  isLiveRunning: boolean;
  previews?: Partial<Record<TvChannelId, string>>;
  onSelectChannel: (channel: TvChannelId) => void;
}

const CHANNEL_ICONS: Record<TvChannelId, typeof Radio> = {
  studio: Radio,
  chart: Trophy,
  newsdesk: Newspaper,
  backstage: SlidersHorizontal,
};

const DEFAULT_PREVIEWS: Record<TvChannelId, string> = {
  studio: '/assets/aistudio/1121_13b6aa37.png',
  chart: '/assets/backstage/studio_live.jpg',
  newsdesk: '/assets/backstage/vinyl_controlroom.jpg',
  backstage: '/assets/backstage/songwriter_session.jpg',
};

export function TvChannelBar({
  activeChannel,
  isLiveRunning,
  previews,
  onSelectChannel,
}: TvChannelBarProps) {
  return (
    <section aria-label="Studio multiview monitors" className="space-y-2">
      <div className="flex items-center justify-between gap-2 px-0.5">
        <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-[#8E8E93]">
          Multiview · 4 Studio Feeds
        </p>
        <p className="font-mono text-[10px] text-[#6E6E73] hidden sm:block">
          Select a monitor to switch Program (PGM)
        </p>
      </div>

      <div
        role="tablist"
        aria-label="Live TV studio channels"
        className="grid grid-cols-2 lg:grid-cols-4 gap-2.5"
      >
        {TV_CHANNELS.map((ch) => {
          const Icon = CHANNEL_ICONS[ch.id];
          const isSelected = activeChannel === ch.id;
          const showOnAir = ch.id === 'studio' && isLiveRunning;
          const imgSrc = previews?.[ch.id] || DEFAULT_PREVIEWS[ch.id];

          return (
            <button
              key={ch.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => onSelectChannel(ch.id)}
              className={`group relative rounded-xl overflow-hidden border text-left transition-all cursor-pointer min-w-0 bg-[#0B1018] ${
                isSelected
                  ? 'border-[#38BDF8] ring-1 ring-[#38BDF8]/55 shadow-[0_0_24px_-10px_rgba(14,165,233,0.6)]'
                  : 'border-white/[0.1] hover:border-white/[0.25]'
              }`}
            >
              {/* Miniature broadcast preview screen */}
              <div className="relative h-16 sm:h-20 overflow-hidden bg-[#111824]">
                <img
                  src={imgSrc}
                  alt={ch.name}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className={`w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-[1.04] ${
                    isSelected ? 'brightness-90' : 'brightness-[0.65] group-hover:brightness-[0.82]'
                  }`}
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-black/92 via-black/35 to-black/45"
                />

                {/* Top tally row */}
                <div className="absolute top-1.5 left-2 right-2 flex items-center justify-between gap-1.5">
                  <span
                    className={`font-mono text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded ${
                      isSelected
                        ? 'bg-[#0EA5E9] text-[#03131F]'
                        : 'bg-black/70 text-white/80'
                    }`}
                  >
                    {isSelected ? 'PGM' : 'PVW'} · {ch.number}
                  </span>

                  {showOnAir ? (
                    <span className="inline-flex items-center gap-1 font-mono text-[9px] font-bold uppercase tracking-wider text-emerald-300 bg-black/75 px-1.5 py-0.5 rounded">
                      <span
                        className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"
                        aria-hidden="true"
                      />
                      Live
                    </span>
                  ) : (
                    <Icon className="w-3 h-3 text-white/75" aria-hidden="true" />
                  )}
                </div>

                {/* Bottom monitor label */}
                <div className="absolute bottom-1.5 left-2 right-2 min-w-0">
                  <p className="font-display text-xs sm:text-[13px] font-bold text-white leading-tight truncate">
                    {ch.name}
                  </p>
                  <p className="text-[10px] text-white/70 truncate leading-tight">
                    {ch.shortDesc}
                  </p>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
