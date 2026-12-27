import { Radio } from 'lucide-react';
import type { StudioPost } from '../../types/studio';

interface LiveNewsTickerProps {
  posts: StudioPost[];
  highlightedPostId?: string | null;
  onSelectPost: (post: StudioPost) => void;
}

export function LiveNewsTicker({
  posts,
  highlightedPostId,
  onSelectPost,
}: LiveNewsTickerProps) {
  if (posts.length === 0) return null;

  const tickerItems = posts.slice(0, 12);
  // Duplicate items so CSS translate3d(-50%) loops seamlessly
  const loopItems = [...tickerItems, ...tickerItems];

  return (
    <div
      role="region"
      aria-label="Live news ticker"
      className="news-ticker-wrap w-full bg-[#0B1018] border border-white/[0.08] rounded-xl text-white overflow-hidden"
    >
      <div className="flex items-stretch h-9">
        <div className="shrink-0 px-3.5 bg-[#0EA5E9] text-[#03131F] flex items-center gap-1.5 z-10">
          <Radio className="w-3.5 h-3.5" aria-hidden="true" />
          <span className="font-display text-[11px] font-bold tracking-wide whitespace-nowrap">
            Live News
          </span>
        </div>

        <div className="relative flex-1 overflow-hidden flex items-center">
          <div className="animate-news-ticker flex items-center gap-7 whitespace-nowrap will-change-transform px-4">
            {loopItems.map((post, idx) => {
              const isNew = highlightedPostId === post.id;
              return (
                <button
                  key={`${post.id}-${idx}`}
                  type="button"
                  onClick={() => onSelectPost(post)}
                  className="inline-flex items-center gap-2 text-xs hover:text-[#7DD3FC] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span
                    className={`text-[11px] font-semibold ${
                      isNew ? 'text-[#38BDF8]' : 'text-[#94A3B8]'
                    }`}
                  >
                    {isNew ? 'Just in' : post.category}
                  </span>
                  <span className="font-medium text-white/95">{post.title}</span>
                  <span className="text-white/25 pl-3" aria-hidden="true">
                    ·
                  </span>
                </button>
              );
            })}
          </div>
          <div className="pointer-events-none absolute inset-y-0 right-0 w-12 bg-gradient-to-l from-[#0B1018] to-transparent" />
        </div>
      </div>
    </div>
  );
}
