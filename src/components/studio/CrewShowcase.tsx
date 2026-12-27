import { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowUpRight, Radio, Volume2, VolumeX } from 'lucide-react';
import type { Host } from '../../types/studio';
import { getCrewPersonality } from '../../data/crewPersonalities';
import { speakAsHost, stopHostSpeech } from '../../utils/hostSpeech';

interface CrewShowcaseProps {
  hosts: Host[];
  focusedHostId?: string | null;
  onFocusHost: (host: Host) => void;
  onOpenProfile?: (slug: string) => void;
}

export function CrewShowcase({
  hosts,
  focusedHostId,
  onFocusHost,
  onOpenProfile,
}: CrewShowcaseProps) {
  const prefersReducedMotion = useReducedMotion();
  const [speakingHostId, setSpeakingHostId] = useState<string | null>(null);

  if (hosts.length === 0) return null;

  const handleVoiceToggle = (host: Host) => {
    if (speakingHostId === host.id) {
      stopHostSpeech();
      setSpeakingHostId(null);
      return;
    }
    const meta = getCrewPersonality(host.id, host.name, host.role, host.bio);
    setSpeakingHostId(host.id);
    speakAsHost(meta.voiceIntro, host, () => {
      setSpeakingHostId((cur) => (cur === host.id ? null : cur));
    });
  };

  return (
    <section id="crew-section" className="scroll-mt-20">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-10">
        {hosts.map((host, idx) => {
          const isSpeaking = speakingHostId === host.id;
          const isFocused = focusedHostId === host.id;
          const profileSlug = host.slug || host.id;

          return (
            <motion.article
              key={host.id}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: 0.25, delay: Math.min(idx * 0.04, 0.18) }}
              className="group flex flex-col gap-3.5"
            >
              {/* Clean Portrait Card */}
              <button
                type="button"
                onClick={() => (onOpenProfile ? onOpenProfile(profileSlug) : onFocusHost(host))}
                className={`relative aspect-[4/3.6] w-full rounded-[22px] overflow-hidden bg-[#141416] text-left transition-all cursor-pointer ${
                  isFocused
                    ? 'ring-2 ring-[#0EA5E9]'
                    : 'ring-1 ring-white/[0.08] group-hover:ring-white/[0.22]'
                }`}
              >
                {host.avatar_url ? (
                  <img
                    src={host.avatar_url}
                    alt={`${host.name} — ${host.role}`}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center font-display text-4xl font-bold text-white bg-gradient-to-br from-[#1C1C1E] to-[#0B0B0D]">
                    {host.name.slice(0, 1)}
                  </div>
                )}

                <div
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/85 via-black/35 to-transparent"
                />

                <div className="absolute bottom-4 left-4 right-4 text-white flex items-end justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="font-display text-lg font-bold leading-tight truncate">
                      {host.name}
                    </h2>
                    <p className="text-xs text-white/75 truncate mt-0.5">
                      {host.role}
                    </p>
                  </div>
                  <ArrowUpRight
                    className="w-4 h-4 text-white/70 shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                    aria-hidden="true"
                  />
                </div>
              </button>

              {/* Calm, Minimal Copy */}
              <div className="flex-1 flex flex-col gap-1.5 px-1">
                {host.show_slot && (
                  <p className="text-xs font-medium text-[#0EA5E9] truncate">
                    {host.show_slot}
                  </p>
                )}

                <p className="text-[13px] text-[#A1A1A6] leading-relaxed line-clamp-2">
                  {host.bio}
                </p>

                {/* Minimal Action Row */}
                <div className="mt-auto pt-3 flex items-center justify-between gap-2 border-t border-white/[0.07]">
                  <button
                    type="button"
                    onClick={() => (onOpenProfile ? onOpenProfile(profileSlug) : onFocusHost(host))}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#F5F5F7] hover:text-[#0EA5E9] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span>View profile</span>
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleVoiceToggle(host)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        isSpeaking
                          ? 'bg-[#0EA5E9] text-[#03131F]'
                          : 'bg-[#1C1C1E] hover:bg-[#2C2C2E] text-[#E5E5EA]'
                      }`}
                      aria-label={
                        isSpeaking ? `Stop ${host.name} voice intro` : `Hear ${host.name} voice intro`
                      }
                    >
                      {isSpeaking ? (
                        <>
                          <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Stop</span>
                        </>
                      ) : (
                        <>
                          <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Voice</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => onFocusHost(host)}
                      className="w-8 h-8 rounded-full bg-[#1C1C1E] hover:bg-[#2C2C2E] text-[#0EA5E9] flex items-center justify-center transition-colors cursor-pointer"
                      title={`Watch ${host.name} live`}
                      aria-label={`Watch ${host.name} live`}
                    >
                      <Radio className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            </motion.article>
          );
        })}
      </div>
    </section>
  );
}
