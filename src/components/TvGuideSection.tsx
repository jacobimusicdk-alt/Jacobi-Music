import { useState } from 'react';
import { Bell, BellRing, Play } from 'lucide-react';
import { BroadcastChannel, ScheduleSlot } from '../data/stationData';

interface TvGuideSectionProps {
  channels: BroadcastChannel[];
  slots: ScheduleSlot[];
  reminders: string[];
  onToggleReminder: (slotId: string) => void;
  onTuneChannel: (channelId: string) => void;
}

export function TvGuideSection({
  channels,
  slots,
  reminders,
  onToggleReminder,
  onTuneChannel,
}: TvGuideSectionProps) {
  const [selectedChannel, setSelectedChannel] = useState<string>('all');

  const filteredSlots =
    selectedChannel === 'all'
      ? slots
      : slots.filter((slot) => slot.channelId === selectedChannel);

  return (
    <section id="tv-guide" className="py-12 lg:py-16 border-b border-zinc-800/80">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
          <div>
            <p className="text-xs font-medium text-zinc-400 mb-1.5">
              Dagens sendeflade · Central European Time
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
              TV-guide for i aften
            </h2>
          </div>

          {/* Interactive Channel Filter Segmented Control */}
          <div
            role="tablist"
            aria-label="Filtrer TV-guide efter kanal"
            className="flex items-center gap-1 p-1 bg-[#121215] border border-zinc-800/80 rounded-xl overflow-x-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={selectedChannel === 'all'}
              onClick={() => setSelectedChannel('all')}
              className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedChannel === 'all'
                  ? 'bg-zinc-100 text-zinc-950'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Alle kanaler
            </button>
            {channels.map((ch) => (
              <button
                key={ch.id}
                type="button"
                role="tab"
                aria-selected={selectedChannel === ch.id}
                onClick={() => setSelectedChannel(ch.id)}
                className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedChannel === ch.id
                    ? 'bg-zinc-100 text-zinc-950'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                CH {ch.number} · {ch.shortName}
              </button>
            ))}
          </div>
        </div>

        {/* Clean Tabular Broadcast Schedule Rows */}
        <div className="bg-[#121215] border border-zinc-800/80 rounded-2xl divide-y divide-zinc-800/80">
          {filteredSlots.map((slot) => {
            const hasReminder = reminders.includes(slot.id);

            return (
              <div
                key={slot.id}
                className="p-4 sm:p-5 lg:px-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-zinc-900/50 transition-colors"
              >
                <div className="flex flex-col sm:flex-row sm:items-baseline gap-2 sm:gap-6 min-w-0 flex-1">
                  {/* Time & Channel Column */}
                  <div className="flex items-center gap-3 sm:w-48 shrink-0">
                    <span className="font-mono text-sm font-medium text-white tabular-nums whitespace-nowrap">
                      {slot.startTime} – {slot.endTime}
                    </span>
                    <span aria-hidden="true" className="text-zinc-700">
                      /
                    </span>
                    <span className="font-mono text-xs text-zinc-400 tabular-nums whitespace-nowrap">
                      CH {slot.channelNumber}
                    </span>
                  </div>

                  {/* Program Details */}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-zinc-400 mb-1">
                      <span className={slot.isLiveNow ? 'text-[#E11D48] font-semibold' : ''}>
                        {slot.isLiveNow ? 'Sendes direkte nu' : slot.channelName}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{slot.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{slot.host}</span>
                    </div>
                    <h3 className="font-display text-base sm:text-lg font-bold text-white leading-snug">
                      {slot.title}
                    </h3>
                    <p className="text-sm text-zinc-400 mt-1 line-clamp-2 max-w-2xl">
                      {slot.description}
                    </p>
                  </div>
                </div>

                {/* Row Action */}
                <div className="flex items-center gap-3 shrink-0">
                  {slot.isLiveNow ? (
                    <button
                      type="button"
                      onClick={() => onTuneChannel(slot.channelId)}
                      className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#E11D48] hover:bg-[#BE123C] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                      <span>Se direkte</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onToggleReminder(slot.id)}
                      aria-pressed={hasReminder}
                      className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D48] ${
                        hasReminder
                          ? 'bg-zinc-100 text-zinc-950 border-zinc-100'
                          : 'bg-zinc-900 text-zinc-300 border-zinc-800 hover:text-white hover:border-zinc-700'
                      }`}
                    >
                      {hasReminder ? (
                        <>
                          <BellRing className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Påmindelse sat</span>
                        </>
                      ) : (
                        <>
                          <Bell className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Sæt påmindelse</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
