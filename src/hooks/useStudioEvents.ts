import { useEffect, useRef } from 'react';
import type {
  ChatMessage,
  Host,
  LiveStudioState,
  ReactionBurst,
  Segment,
  Show,
  StudioPost,
  StudioSnapshot,
  Track,
} from '../types/studio';

export interface StudioEventHandlers {
  onSnapshot?: (snapshot: StudioSnapshot) => void;
  onHostsChanged?: (hosts: Host[]) => void;
  onShowsChanged?: (shows: Show[]) => void;
  onSegmentsChanged?: (segments: Segment[]) => void;
  onTracksChanged?: (tracks: Track[]) => void;
  onChatMessage?: (message: ChatMessage) => void;
  onChatRefresh?: (messages: ChatMessage[]) => void;
  onPostsPublished?: (posts: StudioPost[]) => void;
  onPostIncoming?: (post: StudioPost) => void;
  onReaction?: (burst: ReactionBurst) => void;
  onLiveStateChanged?: (state: LiveStudioState) => void;
  onConnectionChange?: (connected: boolean) => void;
}

export function useStudioEvents(handlers: StudioEventHandlers) {
  const ref = useRef(handlers);
  ref.current = handlers;

  useEffect(() => {
    let source: EventSource | null = null;
    let retryTimer: number | null = null;
    let disposed = false;

    const connect = () => {
      if (disposed) return;
      source = new EventSource('/api/events');

      source.onopen = () => {
        ref.current.onConnectionChange?.(true);
      };

      source.onerror = () => {
        ref.current.onConnectionChange?.(false);
        source?.close();
        if (!disposed) {
          retryTimer = window.setTimeout(connect, 2500);
        }
      };

      const safeParse = <T,>(raw: string): T | null => {
        try {
          return JSON.parse(raw) as T;
        } catch {
          return null;
        }
      };

      source.addEventListener('snapshot', (e) => {
        const data = safeParse<StudioSnapshot>((e as MessageEvent).data);
        if (data) ref.current.onSnapshot?.(data);
      });
      source.addEventListener('hosts:changed', (e) => {
        const data = safeParse<Host[]>((e as MessageEvent).data);
        if (data) ref.current.onHostsChanged?.(data);
      });
      source.addEventListener('shows:changed', (e) => {
        const data = safeParse<Show[]>((e as MessageEvent).data);
        if (data) ref.current.onShowsChanged?.(data);
      });
      source.addEventListener('segments:changed', (e) => {
        const data = safeParse<Segment[]>((e as MessageEvent).data);
        if (data) ref.current.onSegmentsChanged?.(data);
      });
      source.addEventListener('tracks:changed', (e) => {
        const data = safeParse<Track[]>((e as MessageEvent).data);
        if (data) ref.current.onTracksChanged?.(data);
      });
      source.addEventListener('chat:message', (e) => {
        const data = safeParse<ChatMessage>((e as MessageEvent).data);
        if (data) ref.current.onChatMessage?.(data);
      });
      source.addEventListener('chat:refresh', (e) => {
        const data = safeParse<ChatMessage[]>((e as MessageEvent).data);
        if (data) ref.current.onChatRefresh?.(data);
      });
      source.addEventListener('posts:published', (e) => {
        const data = safeParse<StudioPost[]>((e as MessageEvent).data);
        if (data) ref.current.onPostsPublished?.(data);
      });
      source.addEventListener('post:incoming', (e) => {
        const data = safeParse<StudioPost>((e as MessageEvent).data);
        if (data) ref.current.onPostIncoming?.(data);
      });
      source.addEventListener('reaction:burst', (e) => {
        const data = safeParse<ReactionBurst>((e as MessageEvent).data);
        if (data) ref.current.onReaction?.(data);
      });
      source.addEventListener('live_state:changed', (e) => {
        const data = safeParse<LiveStudioState>((e as MessageEvent).data);
        if (data) ref.current.onLiveStateChanged?.(data);
      });
    };

    connect();

    return () => {
      disposed = true;
      if (retryTimer !== null) window.clearTimeout(retryTimer);
      source?.close();
    };
  }, []);
}
