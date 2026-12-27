import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { ArrowUp, ChevronRight, SmilePlus } from 'lucide-react';
import type { ChatMessage, Track } from '../../types/studio';

interface ViewerPanelProps {
  messages: ChatMessage[];
  tracks: Track[];
  onSendChat: (author: string, text: string) => Promise<void>;
  onSendReaction: (emoji: string, author?: string) => Promise<void>;
  onVoteTrack: (trackId: string) => Promise<void>;
  onOpenChart?: () => void;
  onOpenTrack?: (slug: string) => void;
}

type ChatFilter = 'all' | 'listeners' | 'updates';

const REACTION_OPTIONS = [
  { emoji: '🔥', label: 'Fire' },
  { emoji: '❤️', label: 'Love' },
  { emoji: '🎵', label: 'Music' },
  { emoji: '👏', label: 'Applause' },
];

const SYSTEM_AUTHORS = new Set(['Jacobi Newsroom', 'Jacobi Agency', 'Jacobi Studio', 'System']);

function isSystemMessage(msg: ChatMessage): boolean {
  return SYSTEM_AUTHORS.has(msg.author.trim());
}

function cleanMessageText(text: string): string {
  // Strip noisy leading broadcast/newsroom emojis so the feed reads cleanly
  return text.replace(/^(?:[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]\uFE0F?\s*)+/u, '').trim() || text;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'L';
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function formatMessageTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
}

const NAME_STORAGE_KEY = 'jacobi_chat_name';

export function ViewerPanel({
  messages,
  tracks,
  onSendChat,
  onSendReaction,
  onVoteTrack,
  onOpenChart,
  onOpenTrack,
}: ViewerPanelProps) {
  const [author, setAuthor] = useState(() => {
    if (typeof window === 'undefined') return '';
    try {
      return window.localStorage.getItem(NAME_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [text, setText] = useState('');
  const [filter, setFilter] = useState<ChatFilter>('all');
  const [showReactions, setShowReactions] = useState(false);
  const [sending, setSending] = useState(false);
  const [votingId, setVotingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [voteError, setVoteError] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      if (author.trim()) {
        window.localStorage.setItem(NAME_STORAGE_KEY, author.trim());
      }
    } catch {
      // Ignore storage errors
    }
  }, [author]);

  const filteredMessages = useMemo(() => {
    if (filter === 'listeners') return messages.filter((m) => !isSystemMessage(m));
    if (filter === 'updates') return messages.filter((m) => isSystemMessage(m));
    return messages;
  }, [messages, filter]);

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [filteredMessages.length]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanName = author.trim() || 'Listener';
    const cleanText = text.trim();
    if (!cleanText) return;
    setSending(true);
    setError(null);
    try {
      await onSendChat(cleanName, cleanText);
      setText('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send message.');
    } finally {
      setSending(false);
    }
  };

  const handleReaction = async (emoji: string) => {
    setShowReactions(false);
    try {
      await onSendReaction(emoji, author.trim() || undefined);
    } catch {
      // Reaction failures are non-blocking
    }
  };

  const handleVote = async (trackId: string) => {
    setVotingId(trackId);
    setVoteError(null);
    try {
      await onVoteTrack(trackId);
    } catch (err) {
      setVoteError(err instanceof Error ? err.message : 'Sign in with Google to vote.');
    } finally {
      setVotingId(null);
    }
  };

  const sortedTracks = useMemo(
    () => [...tracks].sort((a, b) => b.votes - a.votes).slice(0, 6),
    [tracks]
  );

  return (
    <div className="rounded-[28px] bg-[#111113]/95 backdrop-blur-xl border border-white/[0.1] shadow-[0_24px_80px_-24px_rgba(0,0,0,0.85)] overflow-hidden">
      <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-white/[0.08]">
        {/* Left: Clean Apple-style Live Conversation */}
        <section className="lg:col-span-7 flex flex-col min-w-0 p-6 sm:p-8">
        {/* Subtle header + segmented filter */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
          <h2 className="font-display text-lg font-semibold text-[#F5F5F7] tracking-tight">
            Conversation
          </h2>

          <div
            role="tablist"
            aria-label="Filter messages"
            className="inline-flex items-center p-0.5 rounded-lg bg-[#1C1C1E]"
          >
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'listeners', label: 'Listeners' },
                { id: 'updates', label: 'Updates' },
              ] as Array<{ id: ChatFilter; label: string }>
            ).map((item) => {
              const active = filter === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(item.id)}
                  className={`px-3 py-1 rounded-[7px] text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#2C2C2E] text-white shadow-sm'
                      : 'text-[#8E8E93] hover:text-[#E5E5EA]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Open, uncluttered message stream */}
        <div
          ref={listRef}
          className="max-h-[420px] min-h-[260px] overflow-y-auto divide-y divide-white/[0.06] border-y border-white/[0.08] pr-1"
        >
          {filteredMessages.length === 0 ? (
            <div className="py-16 text-center space-y-1">
              <p className="text-sm font-medium text-[#F5F5F7]">
                {filter === 'listeners'
                  ? 'No listener messages yet'
                  : filter === 'updates'
                    ? 'No station updates yet'
                    : 'Start the conversation'}
              </p>
              <p className="text-xs text-[#8E8E93]">
                Send a note to the studio below.
              </p>
            </div>
          ) : (
            filteredMessages.map((msg) => {
              const system = isSystemMessage(msg);
              const body = system ? cleanMessageText(msg.text) : msg.text;
              const time = formatMessageTime(msg.created_at);
              return (
                <article key={msg.id} className="flex items-start gap-3.5 py-4">
                  <div
                    aria-hidden="true"
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-semibold shrink-0 mt-0.5 ${
                      system
                        ? 'bg-[#0EA5E9]/15 text-[#0EA5E9]'
                        : 'bg-[#1C1C1E] text-[#D1D1D6]'
                    }`}
                  >
                    {getInitials(msg.author)}
                  </div>

                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-baseline gap-2 min-w-0">
                      <span
                        className={`text-[13px] font-semibold truncate ${
                          system ? 'text-[#F5F5F7]' : 'text-[#F5F5F7]'
                        }`}
                      >
                        {msg.author}
                      </span>
                      {system && (
                        <span className="text-[11px] text-[#0EA5E9] shrink-0">
                          Station
                        </span>
                      )}
                      <span className="text-[11px] text-[#6E6E73] tabular-nums shrink-0">
                        {time}
                      </span>
                    </div>
                    <p className="text-[14px] text-[#D1D1D6] leading-relaxed break-words">
                      {body}
                    </p>
                  </div>
                </article>
              );
            })
          )}
        </div>

        {error && (
          <p className="mt-3 text-xs text-[#FF6B7B]">
            {error}
          </p>
        )}

        {/* Unified iMessage / Apple Music style composer */}
        <form onSubmit={handleSubmit} className="mt-4 space-y-2.5">
          {showReactions && (
            <div className="flex items-center gap-1.5 pl-1">
              {REACTION_OPTIONS.map((item) => (
                <button
                  key={item.emoji}
                  type="button"
                  onClick={() => void handleReaction(item.emoji)}
                  aria-label={`Send ${item.label} reaction`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#1C1C1E] hover:bg-[#2C2C2E] text-xs font-medium text-[#E5E5EA] transition-transform active:scale-95 cursor-pointer"
                >
                  <span aria-hidden="true">{item.emoji}</span>
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          )}

          <div className="flex items-center gap-2 rounded-full bg-[#161618] border border-white/[0.1] focus-within:border-white/[0.25] transition-colors pl-2 pr-1.5 py-1.5">
            <button
              type="button"
              onClick={() => setShowReactions((prev) => !prev)}
              aria-label="Send reaction"
              aria-expanded={showReactions}
              className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
                showReactions
                  ? 'bg-[#2C2C2E] text-[#0EA5E9]'
                  : 'text-[#8E8E93] hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              <SmilePlus className="w-4 h-4" aria-hidden="true" />
            </button>

            <input
              type="text"
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              placeholder="Name"
              aria-label="Your name"
              maxLength={40}
              className="w-20 sm:w-28 bg-transparent text-[13px] font-medium text-[#F5F5F7] placeholder:text-[#6E6E73] focus:outline-none border-r border-white/[0.1] pr-2 shrink-0"
            />

            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Message the studio..."
              aria-label="Write a message"
              maxLength={320}
              className="flex-1 min-w-0 bg-transparent text-[13px] text-[#F5F5F7] placeholder:text-[#6E6E73] focus:outline-none px-1"
            />

            <button
              type="submit"
              disabled={sending || !text.trim()}
              aria-label="Send message"
              className="w-8 h-8 rounded-full bg-[#0EA5E9] hover:bg-[#38BDF8] disabled:bg-[#1E293B] disabled:text-[#64748B] text-[#03131F] flex items-center justify-center transition-colors shrink-0 cursor-pointer disabled:cursor-default"
            >
              <ArrowUp className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </form>
      </section>

      {/* Right: Apple Music Top Songs style chart */}
      <aside className="lg:col-span-5 flex flex-col min-w-0 p-6 sm:p-8 bg-white/[0.015]">
        <div className="flex items-center justify-between gap-3 pb-4">
          <h2 className="font-display text-lg font-semibold text-[#F5F5F7] tracking-tight">
            Top Songs
          </h2>
          {onOpenChart && (
            <button
              type="button"
              onClick={onOpenChart}
              className="inline-flex items-center gap-0.5 text-[13px] font-medium text-[#0EA5E9] hover:text-[#FF5C72] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>See All</span>
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {voteError && (
          <p className="mb-3 text-xs text-[#FF6B7B]">
            {voteError}
          </p>
        )}

        <div className="divide-y divide-white/[0.06] border-y border-white/[0.08]">
          {sortedTracks.length === 0 ? (
            <p className="text-sm text-[#8E8E93] py-10 text-center">
              No tracks in the chart yet.
            </p>
          ) : (
            sortedTracks.map((track, idx) => {
              const isVoting = votingId === track.id;
              return (
                <div
                  key={track.id}
                  className="group flex items-center justify-between gap-3 py-2.5 px-2 -mx-2 rounded-xl hover:bg-white/[0.04] transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onOpenTrack?.(track.slug)}
                    className="flex items-center gap-3.5 min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <span className="w-5 text-center text-[13px] font-medium text-[#8E8E93] tabular-nums shrink-0">
                      {idx + 1}
                    </span>

                    <div className="w-12 h-12 rounded-lg bg-[#1C1C1E] overflow-hidden shrink-0">
                      {track.cover_url ? (
                        <img
                          src={track.cover_url}
                          alt={track.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover object-top"
                        />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-br from-[#0EA5E9]/60 to-[#1C1C1E]" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="text-[14px] font-medium text-[#F5F5F7] group-hover:text-white truncate leading-snug">
                        {track.title}
                      </p>
                      <p className="text-[13px] text-[#8E8E93] truncate leading-snug">
                        {track.artist}
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleVote(track.id)}
                    disabled={isVoting}
                    aria-label={`Vote for ${track.title}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-[#1C1C1E] hover:bg-[#0EA5E9] text-[#E2E8F0] hover:text-[#03131F] transition-colors shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="tabular-nums">{track.votes}</span>
                  </button>
                </div>
              );
            })
          )}
        </div>

        <p className="mt-auto pt-4 text-xs text-[#6E6E73]">
          Sign in with Google to vote. One vote per track.
        </p>
      </aside>
      </div>
    </div>
  );
}
