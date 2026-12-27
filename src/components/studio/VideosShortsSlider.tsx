import { useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Play,
  Tv,
  X,
  Youtube,
} from 'lucide-react';
import type { Track } from '../../types/studio';

export interface VideoConceptCard {
  id: string;
  title: string;
  format: 'YouTube Short' | 'Promo Video' | 'Live Clip';
  duration: string;
  thumbnail: string;
  caption: string;
  youtubeUrl?: string;
  actionLabel: string;
  targetRoute?: string;
}

interface VideosShortsSliderProps {
  tracks: Track[];
  onWatchLive: () => void;
  onNavigate: (path: string) => void;
}

const YOUTUBE_SEARCH_URL = 'https://www.youtube.com/results?search_query=Jacobi+Music+TV';

export function VideosShortsSlider({
  tracks,
  onWatchLive,
  onNavigate,
}: VideosShortsSliderProps) {
  const railRef = useRef<HTMLDivElement | null>(null);
  const [activeVideo, setActiveVideo] = useState<VideoConceptCard | null>(null);

  const trackWithYoutube = tracks.find((t) => Boolean(t.youtube_url?.trim()));
  const channelHref = trackWithYoutube?.youtube_url?.trim() || YOUTUBE_SEARCH_URL;

  const videos: VideoConceptCard[] = [
    {
      id: 'short-studio-launch',
      title: 'Welcome to Studio A — 24/7 Live TV',
      format: 'Promo Video',
      duration: '0:45',
      thumbnail: '/assets/aistudio/Maya_Youtube_for_06adae5b.png',
      caption: 'See what plays live on Jacobi Music TV: daily shows, listener-voted charts, and artist spotlights.',
      youtubeUrl: channelHref,
      actionLabel: 'Watch Live TV',
    },
    {
      id: 'short-top100-drop',
      title: 'This Week’s #1 Contender',
      format: 'YouTube Short',
      duration: '0:32',
      thumbnail: '/assets/aistudio/Maya_Cheer_1157e2bd.png',
      caption: 'Vertical highlight reel introducing the fastest-rising song on the Top 100 chart.',
      youtubeUrl: channelHref,
      actionLabel: 'Vote Top 100',
      targetRoute: '/chart',
    },
    {
      id: 'short-bass-groove',
      title: 'Inside the Bassline Session',
      format: 'YouTube Short',
      duration: '0:54',
      thumbnail: '/assets/aistudio/Maya_bass_070dcf36.png',
      caption: 'Quick visual music tip: locking punchy basslines to the kick inside Studio A.',
      youtubeUrl: channelHref,
      actionLabel: 'Open Playbook',
      targetRoute: '/guide',
    },
    {
      id: 'short-drum-pocket',
      title: '60-Second Drum Pocket Tip',
      format: 'YouTube Short',
      duration: '0:59',
      thumbnail: '/assets/aistudio/Maya_drums_68ae5ab3.png',
      caption: 'Fast groove breakdown designed for vertical YouTube Shorts and Reels.',
      youtubeUrl: channelHref,
      actionLabel: 'Open Playbook',
      targetRoute: '/guide',
    },
    {
      id: 'promo-crew-trailer',
      title: 'Jacobi Music TV — Meet the Broadcast',
      format: 'Promo Video',
      duration: '1:20',
      thumbnail: '/assets/crew/crew_table_hero.jpg',
      caption: 'Official promo concept bringing together hosts, live music news, and artist premieres.',
      youtubeUrl: channelHref,
      actionLabel: 'Explore Artists',
      targetRoute: '/artists',
    },
    {
      id: 'short-live-stage',
      title: 'Late Night Live Stage Preview',
      format: 'Live Clip',
      duration: '0:48',
      thumbnail: '/assets/news/news_live_stage.jpg',
      caption: 'High-energy live performance teaser for upcoming premiere nights.',
      youtubeUrl: channelHref,
      actionLabel: 'Watch Live TV',
    },
    {
      id: 'short-beat-laptop',
      title: 'Beat Sketch to Radio Track',
      format: 'YouTube Short',
      duration: '0:41',
      thumbnail: '/assets/aistudio/Maya_Laptop_1b284158.png',
      caption: 'Short behind-the-music clip from rough laptop demo to finished master.',
      youtubeUrl: channelHref,
      actionLabel: 'Read News',
      targetRoute: '/news',
    },
    {
      id: 'promo-studio-nights',
      title: 'Studio Nights Promo Teaser',
      format: 'Promo Video',
      duration: '1:05',
      thumbnail: '/assets/backstage/studio_live.jpg',
      caption: 'Trailer concept for our evening showcase and listener shoutout hour.',
      youtubeUrl: channelHref,
      actionLabel: 'Join Live Chat',
      targetRoute: '/chat',
    },
  ];

  const scrollRail = (dir: -1 | 1) => {
    railRef.current?.scrollBy({ left: dir * 500, behavior: 'smooth' });
  };

  return (
    <>
      <section
        id="videos-shorts"
        className="space-y-3 pb-6 border-b border-white/[0.08]"
        aria-label="Videos and YouTube Shorts"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-medium text-[#38BDF8] leading-none mb-1">
              Video &amp; YouTube Shorts
            </p>
            <h2 className="font-display text-lg sm:text-xl font-bold text-white tracking-tight leading-tight">
              Watch Promos &amp; Shorts
            </h2>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="hidden sm:flex items-center gap-1">
              <button
                type="button"
                onClick={() => scrollRail(-1)}
                aria-label="Scroll videos left"
                className="w-7 h-7 rounded-full bg-white/[0.06] hover:bg-[#0EA5E9] text-[#CBD5E1] hover:text-[#03131F] border border-white/[0.1] hover:border-[#38BDF8] flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollRail(1)}
                aria-label="Scroll videos right"
                className="w-7 h-7 rounded-full bg-white/[0.06] hover:bg-[#0EA5E9] text-[#CBD5E1] hover:text-[#03131F] border border-white/[0.1] hover:border-[#38BDF8] flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <a
              href={channelHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold bg-white/[0.07] hover:bg-[#0EA5E9] text-white hover:text-[#03131F] border border-white/[0.12] hover:border-[#38BDF8] transition-colors whitespace-nowrap"
            >
              <Youtube className="w-3.5 h-3.5 text-[#38BDF8] group-hover:text-current" aria-hidden="true" />
              <span>YouTube Shorts</span>
              <ExternalLink className="w-3 h-3" aria-hidden="true" />
            </a>
          </div>
        </div>

        {/* Visual-first vertical Shorts & Promo video slider */}
        <div
          ref={railRef}
          className="flex gap-3 overflow-x-auto pb-2 snap-x snap-mandatory scroll-smooth"
        >
          {videos.map((vid) => (
            <button
              key={vid.id}
              type="button"
              onClick={() => setActiveVideo(vid)}
              className="snap-start shrink-0 w-[168px] sm:w-[192px] group relative rounded-2xl overflow-hidden bg-[#0B1018] border border-white/[0.08] hover:border-[#38BDF8]/55 transition-all text-left cursor-pointer aspect-[3/4.2]"
            >
              <img
                src={vid.thumbnail}
                alt={vid.title}
                loading="lazy"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.06]"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#05070C]/95 via-[#05070C]/20 to-[#05070C]/35"
              />

              {/* Top quiet format & duration */}
              <div className="absolute top-2.5 inset-x-2.5 flex items-center justify-between gap-1 text-[10px] font-medium">
                <span className="px-2 py-0.5 rounded-full bg-black/65 backdrop-blur-md text-[#7DD3FC]">
                  {vid.format === 'YouTube Short' ? 'Short' : vid.format === 'Promo Video' ? 'Promo' : 'Live'}
                </span>
                <span className="px-1.5 py-0.5 rounded bg-black/65 backdrop-blur-md text-white/90 font-mono tabular-nums">
                  {vid.duration}
                </span>
              </div>

              {/* Center Play Affordance */}
              <div
                aria-hidden="true"
                className="absolute inset-0 flex items-center justify-center"
              >
                <span className="w-11 h-11 rounded-full bg-black/55 group-hover:bg-[#0EA5E9] border border-white/25 group-hover:border-[#7DD3FC] backdrop-blur-md flex items-center justify-center transition-all group-hover:scale-110 shadow-xl">
                  <Play className="w-4 h-4 text-white group-hover:text-[#03131F] fill-current ml-0.5" />
                </span>
              </div>

              {/* Minimal visual bottom caption */}
              <div className="absolute inset-x-3 bottom-3 space-y-0.5">
                <p className="font-display text-xs sm:text-[13px] font-bold text-white leading-snug line-clamp-2 group-hover:text-[#7DD3FC] transition-colors">
                  {vid.title}
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Clean Video Concept & YouTube Shorts CTA Modal */}
      {activeVideo && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeVideo.title}
          onClick={() => setActiveVideo(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-lg rounded-3xl overflow-hidden bg-[#0B1018] border border-white/[0.12] shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setActiveVideo(null)}
              aria-label="Close video preview"
              className="absolute top-3.5 right-3.5 z-20 w-9 h-9 rounded-full bg-black/65 hover:bg-black text-white border border-white/15 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="relative aspect-[16/10] w-full bg-[#05070C] overflow-hidden">
              <img
                src={activeVideo.thumbnail}
                alt={activeVideo.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-top"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#0B1018] via-black/25 to-transparent"
              />
              <div className="absolute bottom-3 left-4 flex items-center gap-2 text-xs font-medium text-[#7DD3FC]">
                <span>{activeVideo.format}</span>
                <span className="text-white/30">·</span>
                <span className="font-mono text-white/85 tabular-nums">{activeVideo.duration}</span>
              </div>
            </div>

            <div className="p-5 sm:p-6 space-y-4">
              <div className="space-y-1.5">
                <h3 className="font-display text-xl font-bold text-white leading-tight">
                  {activeVideo.title}
                </h3>
                <p className="text-sm text-[#94A3B8] leading-relaxed">{activeVideo.caption}</p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    const target = activeVideo.targetRoute;
                    setActiveVideo(null);
                    if (target) onNavigate(target);
                    else onWatchLive();
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold studio-btn-amber cursor-pointer"
                >
                  <Tv className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{activeVideo.actionLabel}</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>

                <a
                  href={activeVideo.youtubeUrl || channelHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold text-white bg-white/[0.07] hover:bg-white/[0.14] border border-white/[0.14] transition-colors"
                >
                  <Youtube className="w-3.5 h-3.5 text-[#38BDF8]" aria-hidden="true" />
                  <span>Open on YouTube</span>
                  <ExternalLink className="w-3 h-3" aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
