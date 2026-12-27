import { useMemo } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Disc3, Radio, Volume2 } from 'lucide-react';
import type {
  CameraMode,
  Host,
  HostPosition,
  ReactionBurst,
  ScreenMode,
  Segment,
  Track,
} from '../../types/studio';
import { JacobiLogo } from '../JacobiLogo';
import { StudioClock } from './StudioClock';

const STUDIO_BG = '/assets/aistudio/1121_13b6aa37.png';

interface StudioStageProps {
  hosts: Host[];
  activeHost: Host | null;
  activeSegment: Segment | null;
  activeTrack: Track | null;
  cameraMode: CameraMode;
  screenMode: ScreenMode;
  isShowRunning: boolean;
  isSpeaking: boolean;
  beatLevel: number; // 0..1 from real Audio analyser
  lowerThirdHost: Host | null;
  lowerThirdVisible: boolean;
  subtitleText: string;
  bannerMessage: string;
  reactions: ReactionBurst[];
  hostSceneUrl?: string | null;
  hostSceneLabel?: string | null;
  hostSceneAspect?: 'wide' | 'square' | 'portrait' | null;
  hero?: boolean;
  onSelectHost?: (host: Host) => void;
}

const POSITION_COORDS: Record<HostPosition, { left: string; bottom: string; scale: number }> = {
  left: { left: '29%', bottom: '15%', scale: 0.82 },
  center: { left: '49%', bottom: '14%', scale: 0.9 },
  right: { left: '69%', bottom: '15%', scale: 0.82 },
};

const SEGMENT_TYPE_LABELS: Record<Segment['type'], string> = {
  intro: 'Intro',
  track: 'Track',
  interview: 'Interview',
  news: 'News',
  outro: 'Outro',
};

export function StudioStage({
  hosts,
  activeHost,
  activeSegment,
  activeTrack,
  cameraMode,
  screenMode,
  isShowRunning,
  isSpeaking,
  beatLevel,
  lowerThirdHost,
  lowerThirdVisible,
  subtitleText,
  bannerMessage,
  reactions,
  hostSceneUrl,
  hostSceneLabel,
  hostSceneAspect,
  hero = false,
  onSelectHost,
}: StudioStageProps) {
  const prefersReducedMotion = useReducedMotion();

  const onAirHosts = useMemo(() => {
    const active = hosts.filter((h) => h.active);
    const chosen: Host[] = [];
    // Keep up to one host per slot so the stage feels balanced like a real studio
    const slots: HostPosition[] = ['left', 'center', 'right'];
    for (const slot of slots) {
      const candidates = active.filter((h) => h.position === slot);
      if (candidates.length === 0) continue;
      const speakerInSlot = candidates.find((c) => c.id === activeHost?.id);
      chosen.push(speakerInSlot ?? candidates[0]);
    }
    // Guarantee the active speaker is always visible on stage
    if (activeHost && !chosen.some((h) => h.id === activeHost.id)) {
      chosen.push(activeHost);
    }
    return chosen.slice(0, 3);
  }, [hosts, activeHost]);

  const cameraTransform = useMemo(() => {
    if (cameraMode === 'closeup' && activeHost) {
      const pos = activeHost.position;
      const xOffset = pos === 'left' ? '18%' : pos === 'right' ? '-18%' : '1%';
      return { scale: 1.42, x: xOffset, y: '-4%' };
    }
    if (cameraMode === 'twoshot') {
      return { scale: 1.24, x: '2%', y: '-2%' };
    }
    return { scale: 1, x: '0%', y: '0%' };
  }, [cameraMode, activeHost]);

  const spotlightColor = activeHost?.color || '#38BDF8';
  const pulseIntensity = prefersReducedMotion ? 0.35 : 0.3 + beatLevel * 0.65;

  return (
    <div
      className={`relative w-full overflow-hidden bg-[#05070C] select-none [container-type:size] ${
        hero
          ? 'h-[calc(100svh-56px)] min-h-[480px] max-h-[820px] rounded-none border-b border-white/[0.08]'
          : 'h-[260px] sm:h-[360px] lg:h-[420px] xl:h-[450px] rounded-2xl shadow-sm border border-white/[0.08]'
      }`}
    >
      {hostSceneUrl ? (
        <>
          <img
            src={hostSceneUrl}
            alt=""
            aria-hidden="true"
            draggable={false}
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover object-center scale-110 blur-2xl brightness-[0.42] pointer-events-none"
          />
          <motion.img
            key={hostSceneUrl}
            src={hostSceneUrl}
            alt={hostSceneLabel || activeHost?.name || 'Studio host live camera'}
            draggable={false}
            referrerPolicy="no-referrer"
            initial={prefersReducedMotion ? false : { opacity: 0.35, scale: 1.03 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.35, ease: 'easeOut' }}
            className={`absolute inset-0 w-full h-full z-10 ${
              hostSceneAspect === 'wide'
                ? 'object-cover object-top'
                : 'object-contain object-center drop-shadow-[0_12px_32px_rgba(0,0,0,0.65)]'
            }`}
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/35 pointer-events-none z-[15]"
          />
        </>
      ) : (
        <>
          {/* Full-bleed ambient studio backdrop so the hero stays edge-to-edge on wide screens */}
          <img
            src={STUDIO_BG}
            alt=""
            aria-hidden="true"
            draggable={false}
            className="absolute inset-0 w-full h-full object-cover object-center scale-110 blur-md brightness-[0.52] pointer-events-none"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#121214]/82 via-transparent to-[#121214]/82 pointer-events-none"
          />

          {/* Camera Zoom/Pan Rig */}
          <motion.div
            animate={cameraTransform}
        transition={
          prefersReducedMotion
            ? { duration: 0.1 }
            : { type: 'spring', stiffness: 78, damping: 18, mass: 1 }
        }
        className="absolute inset-0 w-full h-full will-change-transform"
      >
        {/* Crisp unclipped 16:9 stage with soft side feathering so hosts, wall screen, and podium always stay visible */}
        <div
          style={{
            width: 'min(100cqw, calc(100cqh * 16 / 9))',
            height: 'min(100cqh, calc(100cqw * 9 / 16))',
            maskImage:
              'linear-gradient(to right, transparent 0%, black 5%, black 95%, transparent 100%)',
            WebkitMaskImage:
              'linear-gradient(to right, transparent 0%, black 5%, black 95%, transparent 100%)',
          }}
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
        >
        {/* Uploaded Studio Scene Background */}
        <img
          src={STUDIO_BG}
          alt="Jacobi Music TV main studio"
          draggable={false}
          className="absolute inset-0 w-full h-full object-cover object-center"
        />

        {/* Beat-Reactive Ceiling Spotlight Beams */}
        <div
          className="absolute inset-0 pointer-events-none transition-opacity duration-150"
          style={{ opacity: isShowRunning ? pulseIntensity : 0.32 }}
        >
          {[
            { left: '28%', rotate: -18 },
            { left: '41%', rotate: -7 },
            { left: '58%', rotate: 7 },
            { left: '71%', rotate: 18 },
          ].map((beam, i) => (
            <div
              key={beam.left}
              style={{
                left: beam.left,
                top: '13%',
                transform: `translateX(-50%) rotate(${beam.rotate}deg) scaleX(${
                  1 + beatLevel * 0.18
                })`,
                transformOrigin: 'top center',
                clipPath: 'polygon(36% 0%, 64% 0%, 100% 100%, 0% 100%)',
                background: `linear-gradient(180deg, ${
                  i % 2 === 0 ? `${spotlightColor}66` : 'rgba(248, 200, 114, 0.52)'
                } 0%, rgba(255,255,255,0.03) 78%, transparent 100%)`,
              }}
              className="absolute w-[18%] h-[70%] blur-[3px] mix-blend-screen transition-transform duration-100"
            />
          ))}
        </div>

        {/* Dynamic Big Wall Screen embedded inside the studio frame */}
        <div
          style={{ left: '29.6%', top: '27.2%', width: '37.2%', height: '35.8%' }}
          className="absolute rounded-[18px] overflow-hidden border border-white/15 bg-[#121F35]/90 backdrop-blur-sm shadow-inner flex items-center justify-center"
        >
          {screenMode === 'logo' && (
            <div className="relative w-full h-full flex flex-col items-center justify-start pt-4 sm:pt-6 lg:pt-8 px-3 sm:px-5 text-center bg-gradient-to-b from-[#0A0C10] via-[#0F141E] to-[#0A0C10]">
              <div
                style={{
                  transform: `scale(${1 + beatLevel * 0.05})`,
                  filter: `drop-shadow(0 0 ${10 + beatLevel * 20}px ${spotlightColor}55)`,
                }}
                className="transition-transform duration-100 flex items-center justify-center w-full"
              >
                <JacobiLogo className="h-7 sm:h-10 lg:h-12" />
              </div>
              {isShowRunning ? (
                <p className="text-[10px] font-mono text-[#FBD38D] mt-1 uppercase tracking-widest">
                  Live from Studio A
                </p>
              ) : (
                <p className="text-[10px] font-mono text-white/45 mt-1 uppercase tracking-widest">
                  Studio Ready
                </p>
              )}
            </div>
          )}

          {screenMode === 'now_playing' && (
            <div className="w-full h-full p-3 sm:p-5 flex items-center gap-3 sm:gap-4 bg-gradient-to-br from-[#121F35] via-[#1B2E4E] to-[#121F35]">
              <div className="w-16 h-16 sm:w-24 sm:h-24 rounded-2xl overflow-hidden bg-[#0F192B] shrink-0 border border-white/20 shadow-lg">
                {activeTrack?.cover_url ? (
                  <img
                    src={activeTrack.cover_url}
                    alt={activeTrack.title}
                    className="w-full h-full object-cover object-top"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <Disc3 className="w-9 h-9 text-[#F2A634] animate-spin" />
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1 text-left">
                <p className="text-[10px] font-mono uppercase tracking-wider text-[#FBD38D]">
                  Now playing
                </p>
                <p className="font-display text-sm sm:text-xl font-bold text-white truncate">
                  {activeTrack?.title || 'Ready for the next track'}
                </p>
                <p className="text-xs sm:text-sm text-[#D6DFEC] truncate">
                  {activeTrack?.artist || 'Jacobi Music Studio'}
                </p>
                {/* Live screen mini-bars */}
                <div className="flex items-end gap-1 h-5 mt-2">
                  {Array.from({ length: 14 }).map((_, i) => {
                    const h = Math.max(
                      18,
                      Math.round(
                        ((Math.sin(i * 0.9 + beatLevel * 12) + 1) * 0.4 + beatLevel * 0.6) * 100
                      )
                    );
                    return (
                      <span
                        key={i}
                        style={{ height: `${h}%`, backgroundColor: i % 3 === 0 ? '#C84B31' : '#F2A634' }}
                        className="flex-1 rounded-t-sm transition-all duration-100"
                      />
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {screenMode === 'visualizer' && (
            <div className="w-full h-full p-5 flex flex-col items-center justify-center gap-3 bg-[#0E182A]">
              <div className="flex items-end justify-center gap-1.5 w-full h-24 sm:h-32">
                {Array.from({ length: 24 }).map((_, i) => {
                  const wave =
                    Math.abs(Math.sin(i * 0.45 + beatLevel * 9)) * 0.55 +
                    beatLevel * 0.55;
                  const pct = Math.max(12, Math.min(100, Math.round(wave * 100)));
                  return (
                    <span
                      key={i}
                      style={{
                        height: `${pct}%`,
                        backgroundColor: i % 4 === 0 ? '#C84B31' : spotlightColor,
                        opacity: 0.72 + beatLevel * 0.28,
                      }}
                      className="flex-1 rounded-t-md transition-all duration-75"
                    />
                  );
                })}
              </div>
              <p className="text-[10px] font-mono uppercase tracking-widest text-[#FBD38D]">
                {activeTrack ? `${activeTrack.title} · ${activeTrack.artist}` : 'Jacobi Sound Engine'}
              </p>
            </div>
          )}

          {screenMode === 'closeup' && activeHost && (
            <div className="relative w-full h-full">
              <img
                src={activeHost.avatar_url}
                alt={activeHost.name}
                className="w-full h-full object-cover object-top"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#121F35]/90 via-transparent to-transparent" />
              <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-white">
                <span className="font-display text-sm sm:text-base font-bold truncate">
                  {activeHost.name}
                </span>
                <span className="text-[10px] font-medium text-[#FBD38D] shrink-0">
                  {activeHost.role}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Illuminated Circular Floor Stage Podium */}
        <div
          style={{
            left: '48.9%',
            top: '71%',
            width: '34%',
            height: '8.5%',
            borderColor: spotlightColor,
            boxShadow: `0 0 ${16 + beatLevel * 32}px ${spotlightColor}aa, inset 0 0 18px ${spotlightColor}55`,
          }}
          className="absolute -translate-x-1/2 -translate-y-1/2 rounded-[50%] border-2 pointer-events-none transition-all duration-150"
        />

        {/* Layered Hosts Positioned Inside the Studio Scene */}
        {onAirHosts.map((host) => {
          const coords = POSITION_COORDS[host.position] ?? POSITION_COORDS.center;
          const isSpeaker = Boolean(activeHost && activeHost.id === host.id);
          const dimOther = isShowRunning && !isSpeaker;

          return (
            <button
              key={host.id}
              type="button"
              onClick={() => onSelectHost?.(host)}
              aria-label={`Focus on ${host.name} (${host.role})`}
              style={{
                left: coords.left,
                bottom: coords.bottom,
                zIndex: isSpeaker ? 15 : 10,
                transform: `translateX(-50%) scale(${
                  coords.scale * (isSpeaker && isShowRunning ? 1.07 : 1)
                })`,
              }}
              className="group absolute w-[15%] sm:w-[14.5%] transition-all duration-500 cursor-pointer focus-visible:outline-none"
            >
              {/* Idle Breathing + Micro-Sway Avatar Wrapper */}
              <motion.div
                animate={
                  prefersReducedMotion
                    ? {}
                    : isSpeaker && isSpeaking
                      ? { y: [0, -5, 0, -3, 0], rotate: [0, -0.8, 0.8, 0] }
                      : { y: [0, -4, 0], rotate: [0, 0.5, 0, -0.5, 0] }
                }
                transition={{
                  duration: isSpeaker && isSpeaking ? 1.6 : 4.2,
                  repeat: Infinity,
                  ease: 'easeInOut',
                }}
                className={`relative transition-all duration-300 ${
                  dimOther ? 'opacity-50 saturate-75 brightness-75' : 'opacity-100'
                }`}
              >
                {/* Grounded Shadow Disk */}
                <div className="w-[78%] h-3 mx-auto rounded-[50%] bg-black/45 blur-[3px] -mb-1.5 relative z-0" />

                {/* Host Portrait Frame with Pixar glow ring */}
                <div
                  style={{
                    borderColor: isSpeaker ? host.color : 'rgba(255,255,255,0.45)',
                    boxShadow: isSpeaker
                      ? `0 12px 28px -8px rgba(0,0,0,0.65), 0 0 ${
                          16 + beatLevel * 20
                        }px ${host.color}99`
                      : '0 10px 22px -10px rgba(0,0,0,0.6)',
                  }}
                  className="relative aspect-[4/5] rounded-t-[44px] rounded-b-[20px] overflow-hidden border-[3px] bg-[#1C2E4A] z-10"
                >
                  {host.avatar_url ? (
                    <img
                      src={host.avatar_url}
                      alt={host.name}
                      draggable={false}
                      className="w-full h-full object-cover object-top"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center font-display text-2xl font-bold text-white">
                      {host.name.slice(0, 1)}
                    </div>
                  )}

                  {/* Subtle natural eye-blink shimmer overlay */}
                  {!prefersReducedMotion && (
                    <motion.div
                      animate={{ opacity: [0, 0, 0, 0.28, 0] }}
                      transition={{
                        duration: 5.4,
                        times: [0, 0.88, 0.92, 0.95, 1],
                        repeat: Infinity,
                        delay: host.position === 'left' ? 1.2 : host.position === 'right' ? 2.8 : 0,
                      }}
                      className="absolute inset-x-0 top-[22%] h-[14%] bg-gradient-to-b from-transparent via-[#152238]/65 to-transparent pointer-events-none"
                    />
                  )}

                  {/* Active Speaking Indicator Bar */}
                  {isSpeaker && isSpeaking && (
                    <div className="absolute top-2 right-2 w-6 h-6 rounded-full bg-[#152238]/85 flex items-center justify-center border border-white/25">
                      <Volume2 className="w-3.5 h-3.5 text-[#F2A634]" aria-hidden="true" />
                    </div>
                  )}
                </div>

                {/* Crisp Stage Nameplate */}
                <div className="mt-1.5 mx-auto inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#152238]/88 backdrop-blur-sm border border-white/20 max-w-full shadow-md">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: host.color }}
                    aria-hidden="true"
                  />
                  <span className="font-display text-[10px] sm:text-xs font-bold text-white truncate">
                    {host.name.split(' ')[0]}
                  </span>
                </div>
              </motion.div>
            </button>
          );
        })}
        </div>
      </motion.div>
        </>
      )}

      {/* Top-Left Broadcast PGM Status Bug */}
      <div className="absolute top-3.5 left-3.5 sm:top-4 sm:left-4 z-30 flex items-center gap-1.5">
        <span
          className={`px-2 py-1 rounded-md font-mono text-[10px] font-bold uppercase tracking-wider ${
            isShowRunning
              ? 'bg-[#0EA5E9] text-[#03131F]'
              : 'bg-black/75 border border-white/15 text-white'
          }`}
        >
          PGM · CH 01
        </span>
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-black/72 backdrop-blur-md border border-white/12 text-white font-mono text-[10px] font-semibold uppercase tracking-wider">
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              isShowRunning ? 'bg-emerald-400 animate-pulse' : 'bg-[#38BDF8]'
            }`}
            aria-hidden="true"
          />
          <span>{isShowRunning ? 'On Air' : 'Standby'}</span>
          {activeSegment && (
            <>
              <span className="text-white/30">·</span>
              <span className="text-white/85">{SEGMENT_TYPE_LABELS[activeSegment.type]}</span>
            </>
          )}
        </div>
      </div>

      {/* Top-Right Breaking Banner or Master Studio Clock */}
      <AnimatePresence mode="wait">
        {bannerMessage.trim() ? (
          <motion.div
            key="banner"
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            className="absolute top-3.5 right-3.5 sm:top-4 sm:right-4 z-30 max-w-[55%] px-3.5 py-1.5 rounded-md bg-[#0EA5E9] text-[#03131F] shadow-lg flex items-center gap-2"
          >
            <Radio className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <p className="text-xs font-semibold truncate">{bannerMessage}</p>
          </motion.div>
        ) : (
          <motion.div
            key="clock"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="hidden sm:flex items-center gap-2 absolute top-4 right-4 z-30 px-2.5 py-1 rounded-md bg-black/72 backdrop-blur-md border border-white/12 text-[11px] text-white/90"
          >
            <StudioClock />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Emoji Reactions */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden z-25">
        <AnimatePresence>
          {reactions.map((burst, idx) => (
            <motion.div
              key={burst.id}
              initial={{ opacity: 0, y: 0, scale: 0.6 }}
              animate={{ opacity: [0, 1, 1, 0], y: -220, scale: [0.6, 1.35, 1.1] }}
              exit={{ opacity: 0 }}
              transition={{ duration: 2.2, ease: 'easeOut' }}
              style={{
                right: `${8 + (idx % 5) * 6}%`,
                bottom: '16%',
              }}
              className="absolute text-3xl sm:text-4xl drop-shadow-md"
            >
              {burst.emoji}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Subtle bottom legibility gradient */}
      <div className="absolute inset-x-0 bottom-0 h-[32%] bg-gradient-to-t from-black/78 via-black/30 to-transparent pointer-events-none z-20" />

      {/* Authentic Dark Broadcast Lower-Third */}
      <AnimatePresence>
        {lowerThirdVisible && lowerThirdHost && (
          <motion.div
            key={`lt-${lowerThirdHost.id}`}
            initial={{ opacity: 0, x: -32 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -32 }}
            transition={{ type: 'spring', stiffness: 185, damping: 24 }}
            className="hidden sm:flex items-center gap-3 absolute left-4 bottom-20 z-30 bg-[#070B12]/92 backdrop-blur-md text-white rounded-md overflow-hidden shadow-2xl border border-white/15 pr-4"
          >
            <div className="w-1.5 self-stretch bg-[#38BDF8] shrink-0" aria-hidden="true" />
            <div className="w-9 h-9 my-1.5 rounded overflow-hidden bg-[#141B26] shrink-0">
              {lowerThirdHost.avatar_url && (
                <img
                  src={lowerThirdHost.avatar_url}
                  alt={lowerThirdHost.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-top"
                />
              )}
            </div>
            <div className="py-1.5">
              <p className="font-display text-sm font-bold leading-tight text-white">
                {lowerThirdHost.name}
              </p>
              <p className="font-mono text-[10px] uppercase tracking-wider text-[#7DD3FC]">
                {lowerThirdHost.role}
                {lowerThirdHost.show_slot ? ` · ${lowerThirdHost.show_slot}` : ''}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom-Right Reactive Audio VU Meter */}
      {(isShowRunning || beatLevel > 0.04) && (
        <div
          aria-hidden="true"
          className="hidden sm:flex items-end gap-0.5 h-6 px-2 py-1 rounded-md bg-black/68 border border-white/10 absolute right-4 bottom-4 z-30"
        >
          {[0.55, 0.9, 1.0, 0.72, 0.45].map((scale, i) => {
            const h = Math.max(18, Math.min(100, Math.round((0.18 + beatLevel * scale) * 100)));
            return (
              <span
                key={i}
                style={{ height: `${h}%` }}
                className={`w-1 rounded-[1px] transition-all duration-75 ${
                  h > 82 ? 'bg-[#38BDF8]' : h > 58 ? 'bg-[#F59E0B]' : 'bg-[#34D399]'
                }`}
              />
            );
          })}
        </div>
      )}

      {/* Speech Bubble / Live Subtitle */}
      <AnimatePresence mode="wait">
        {subtitleText.trim() && (
          <motion.div
            key={subtitleText.slice(0, 24)}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.22 }}
            className="absolute inset-x-3 sm:inset-x-6 bottom-2 sm:bottom-3 z-30 flex justify-center"
          >
            <div className="max-w-2xl w-full rounded-xl bg-black/72 backdrop-blur-md border border-white/15 px-3 py-1.5 sm:px-4 sm:py-2 text-center shadow-lg">
              {activeHost && (
                <p
                  className="text-[10px] sm:text-[11px] font-semibold mb-0.5"
                  style={{ color: activeHost.color }}
                >
                  {activeHost.name} · {activeHost.role}
                </p>
              )}
              <p className="text-[11px] sm:text-xs text-white leading-snug line-clamp-1 sm:line-clamp-2">
                {subtitleText}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
