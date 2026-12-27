/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { AdminConsole } from './components/admin/AdminConsole';
import { BackstageView } from './components/backstage/BackstageView';
import { TopChartView } from './components/chart/TopChartView';
import { TrackDetailView } from './components/chart/TrackDetailView';
import { ArtistProfilePage } from './components/pages/ArtistProfilePage';
import { ArtistsPage } from './components/pages/ArtistsPage';
import { AuthPage } from './components/pages/AuthPage';
import { ChatPage } from './components/pages/ChatPage';
import { CrewPage } from './components/pages/CrewPage';
import { HostProfilePage } from './components/pages/HostProfilePage';
import { NewsPage } from './components/pages/NewsPage';
import { SitemapPage } from './components/pages/SitemapPage';
import { TvGuidePage } from './components/pages/TvGuidePage';
import { OnAirBar } from './components/studio/OnAirBar';
import { StudioView } from './components/studio/StudioView';
import { FilmStudioPage } from './components/film/FilmStudioPage';
import { VideoEditorPage } from './components/editor/VideoEditorPage';
import { useStudioEvents } from './hooks/useStudioEvents';
import { studioApi } from './lib/studioApi';
import type { ReactionBurst, StudioSnapshot } from './types/studio';

type AppRoute =
  | { kind: 'studio' }
  | { kind: 'guide' }
  | { kind: 'news' }
  | { kind: 'chart' }
  | { kind: 'backstage' }
  | { kind: 'artists' }
  | { kind: 'artistProfile'; slug: string }
  | { kind: 'crew' }
  | { kind: 'crewProfile'; slug: string }
  | { kind: 'chat' }
  | { kind: 'sitemap' }
  | { kind: 'signup' }
  | { kind: 'login' }
  | { kind: 'account' }
  | { kind: 'admin' }
  | { kind: 'filmStudio' }
  | { kind: 'videoEditor' }
  | { kind: 'track'; slug: string };

function parseLocationRoute(): AppRoute {
  if (typeof window === 'undefined') return { kind: 'studio' };
  const pathname = window.location.pathname;
  if (pathname.startsWith('/video-editor')) return { kind: 'videoEditor' };
  if (pathname.startsWith('/film-studio')) return { kind: 'filmStudio' };
  if (pathname.startsWith('/admin')) return { kind: 'admin' };
  if (pathname === '/signup' || pathname.startsWith('/signup/')) return { kind: 'signup' };
  if (pathname === '/login' || pathname.startsWith('/login/')) return { kind: 'login' };
  if (pathname === '/account' || pathname.startsWith('/account/')) return { kind: 'account' };
  if (pathname === '/guide' || pathname.startsWith('/guide/')) return { kind: 'guide' };
  if (pathname === '/news' || pathname.startsWith('/news/')) return { kind: 'news' };
  if (pathname === '/chart' || pathname.startsWith('/chart/')) return { kind: 'chart' };
  if (pathname === '/backstage' || pathname.startsWith('/backstage/')) return { kind: 'backstage' };
  const artistProfileMatch = pathname.match(/^\/artists\/([a-z0-9_-]+)\/?$/i);
  if (artistProfileMatch) return { kind: 'artistProfile', slug: artistProfileMatch[1].toLowerCase() };
  if (pathname === '/artists' || pathname.startsWith('/artists/')) return { kind: 'artists' };
  const crewProfileMatch = pathname.match(/^\/crew\/([a-z0-9_-]+)\/?$/i);
  if (crewProfileMatch) return { kind: 'crewProfile', slug: crewProfileMatch[1].toLowerCase() };
  if (pathname === '/crew' || pathname.startsWith('/crew/')) return { kind: 'crew' };
  if (pathname === '/chat' || pathname.startsWith('/chat/')) return { kind: 'chat' };
  if (pathname === '/sitemap' || pathname.startsWith('/sitemap/')) return { kind: 'sitemap' };
  const trackMatch = pathname.match(/^\/track\/([a-z0-9-]+)\/?$/i);
  if (trackMatch) return { kind: 'track', slug: trackMatch[1].toLowerCase() };
  return { kind: 'studio' };
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(() => parseLocationRoute());
  const [snapshot, setSnapshot] = useState<StudioSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);
  const [reactions, setReactions] = useState<ReactionBurst[]>([]);
  const [highlightedPostId, setHighlightedPostId] = useState<string | null>(null);

  const navigatePath = useCallback((rawPath: string) => {
    const nextUrl = rawPath.startsWith('/') ? rawPath : `/${rawPath}`;
    const currentUrl = `${window.location.pathname}${window.location.search}`;
    if (currentUrl !== nextUrl) {
      window.history.pushState({}, '', nextUrl);
    }
    setRoute(parseLocationRoute());
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setRoute(parseLocationRoute());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const loadSnapshot = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await studioApi.getSnapshot();
      setSnapshot(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not connect to the backend server.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSnapshot();
  }, [loadSnapshot]);

  // Real-time Server-Sent Events keeping Studio & Admin instantly synced
  useStudioEvents({
    onConnectionChange: setConnected,
    onSnapshot: (next) => {
      setSnapshot(next);
      setLoading(false);
      setError(null);
    },
    onHostsChanged: (hosts) => {
      setSnapshot((prev) => (prev ? { ...prev, hosts } : prev));
    },
    onShowsChanged: (shows) => {
      setSnapshot((prev) => (prev ? { ...prev, shows } : prev));
    },
    onSegmentsChanged: (segments) => {
      setSnapshot((prev) => (prev ? { ...prev, segments } : prev));
    },
    onTracksChanged: (tracks) => {
      setSnapshot((prev) => (prev ? { ...prev, tracks } : prev));
    },
    onChatMessage: (msg) => {
      setSnapshot((prev) => {
        if (!prev) return prev;
        if (prev.chat_messages.some((m) => m.id === msg.id)) return prev;
        return {
          ...prev,
          chat_messages: [...prev.chat_messages.slice(-59), msg],
        };
      });
    },
    onChatRefresh: (chat_messages) => {
      setSnapshot((prev) => (prev ? { ...prev, chat_messages } : prev));
    },
    onPostsPublished: (posts) => {
      setSnapshot((prev) => (prev ? { ...prev, posts } : prev));
    },
    onPostIncoming: (post) => {
      setSnapshot((prev) => {
        if (!prev) return prev;
        const rest = (prev.posts ?? []).filter((p) => p.id !== post.id);
        return { ...prev, posts: [post, ...rest] };
      });
      setHighlightedPostId(post.id);
      window.setTimeout(() => {
        setHighlightedPostId((current) => (current === post.id ? null : current));
      }, 10_000);
    },
    onLiveStateChanged: (live_state) => {
      setSnapshot((prev) => (prev ? { ...prev, live_state } : prev));
    },
    onReaction: (burst) => {
      setReactions((prev) => [...prev.slice(-12), burst]);
      window.setTimeout(() => {
        setReactions((prev) => prev.filter((r) => r.id !== burst.id));
      }, 2400);
    },
  });

  if (loading && !snapshot) {
    return (
      <div className="min-h-screen bg-[#05070C] flex flex-col items-center justify-center gap-3 p-6 text-center">
        <div className="w-9 h-9 rounded-full border-[3px] border-white/15 border-t-[#0EA5E9] animate-spin" />
        <p className="font-display text-lg font-bold text-[#F5F5F7] tracking-tight">
          Loading Jacobi Music TV...
        </p>
        <p className="text-xs text-[#98989D]">Syncing hosts, shows, and live newsroom.</p>
      </div>
    );
  }

  if (error && !snapshot) {
    return (
      <div className="min-h-screen bg-[#05070C] flex items-center justify-center p-6">
        <div className="max-w-md w-full studio-card rounded-2xl p-7 text-center space-y-4">
          <h1 className="font-display text-xl font-bold text-[#F5F5F7]">
            Studio connection unavailable
          </h1>
          <p className="text-sm text-[#A1A1A6]">{error}</p>
          <button
            type="button"
            onClick={() => void loadSnapshot()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold studio-btn-amber cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Try again</span>
          </button>
        </div>
      </div>
    );
  }

  if (!snapshot) return null;

  if (route.kind === 'videoEditor') {
    return (
      <VideoEditorPage
        onBackToStudio={() => navigatePath('/')}
        onOpenAdmin={() => navigatePath('/admin')}
        onOpenFilmStudio={() => navigatePath('/film-studio')}
      />
    );
  }

  if (route.kind === 'filmStudio') {
    return (
      <FilmStudioPage
        onBackToStudio={() => navigatePath('/')}
        onOpenAdmin={() => navigatePath('/admin')}
      />
    );
  }

  if (route.kind === 'admin') {
    return (
      <AdminConsole
        snapshot={snapshot}
        onBackToStudio={() => navigatePath('/')}
      />
    );
  }

  if (route.kind === 'signup' || route.kind === 'login' || route.kind === 'account') {
    return (
      <AuthPage
        mode={route.kind}
        onNavigate={navigatePath}
        onOpenAdmin={() => navigatePath('/admin')}
      />
    );
  }

  const onAirStrip = (
    <OnAirBar snapshot={snapshot} onWatchLive={() => navigatePath('/')} />
  );

  if (route.kind === 'guide') {
    return (
      <>
        {onAirStrip}
        <TvGuidePage
          snapshot={snapshot}
          onNavigate={navigatePath}
          onOpenAdmin={() => navigatePath('/admin')}
        />
      </>
    );
  }

  if (route.kind === 'news') {
    return (
      <>
        {onAirStrip}
        <NewsPage
          snapshot={snapshot}
          highlightedPostId={highlightedPostId}
          onNavigate={navigatePath}
          onOpenAdmin={() => navigatePath('/admin')}
        />
      </>
    );
  }

  if (route.kind === 'chart') {
    return (
      <>
        {onAirStrip}
        <TopChartView
          hosts={snapshot.hosts}
          tracks={snapshot.tracks}
          onBackToStudio={() => navigatePath('/')}
          onOpenTrack={(slug) => navigatePath(`/track/${slug}`)}
          onOpenAdmin={() => navigatePath('/admin')}
          onOpenBackstage={() => navigatePath('/backstage')}
          onNavigate={navigatePath}
        />
      </>
    );
  }

  if (route.kind === 'backstage') {
    return (
      <>
        {onAirStrip}
        <BackstageView
          snapshot={snapshot}
          onBackToStudio={() => navigatePath('/')}
          onOpenChart={() => navigatePath('/chart')}
          onOpenTrack={(slug) => navigatePath(`/track/${slug}`)}
          onOpenAdmin={() => navigatePath('/admin')}
          onNavigate={navigatePath}
          onScrollToNews={() => navigatePath('/news')}
        />
      </>
    );
  }

  if (route.kind === 'artistProfile') {
    return (
      <>
        {onAirStrip}
        <ArtistProfilePage
          slug={route.slug}
          onNavigate={navigatePath}
          onOpenAdmin={() => navigatePath('/admin')}
        />
      </>
    );
  }

  if (route.kind === 'artists') {
    return (
      <>
        {onAirStrip}
        <ArtistsPage
          hosts={snapshot.hosts}
          onNavigate={navigatePath}
          onOpenAdmin={() => navigatePath('/admin')}
        />
      </>
    );
  }

  if (route.kind === 'crewProfile') {
    return (
      <>
        {onAirStrip}
        <HostProfilePage
          slug={route.slug}
          snapshot={snapshot}
          onNavigate={navigatePath}
          onOpenAdmin={() => navigatePath('/admin')}
        />
      </>
    );
  }

  if (route.kind === 'crew') {
    return (
      <>
        {onAirStrip}
        <CrewPage
          snapshot={snapshot}
          onNavigate={navigatePath}
          onOpenAdmin={() => navigatePath('/admin')}
        />
      </>
    );
  }

  if (route.kind === 'chat') {
    return (
      <>
        {onAirStrip}
        <ChatPage
          snapshot={snapshot}
          onNavigate={navigatePath}
          onOpenTrack={(slug) => navigatePath(`/track/${slug}`)}
          onOpenAdmin={() => navigatePath('/admin')}
        />
      </>
    );
  }

  if (route.kind === 'sitemap') {
    return (
      <>
        {onAirStrip}
        <SitemapPage
          snapshot={snapshot}
          onNavigate={navigatePath}
          onOpenAdmin={() => navigatePath('/admin')}
        />
      </>
    );
  }

  if (route.kind === 'track') {
    return (
      <>
        {onAirStrip}
        <TrackDetailView
          slug={route.slug}
          onBackToChart={() => navigatePath('/chart')}
          onBackToStudio={() => navigatePath('/')}
          onOpenTrack={(slug) => navigatePath(`/track/${slug}`)}
          onOpenAdmin={() => navigatePath('/admin')}
          onOpenBackstage={() => navigatePath('/backstage')}
          onNavigate={navigatePath}
        />
      </>
    );
  }

  return (
    <StudioView
      snapshot={snapshot}
      reactions={reactions}
      highlightedPostId={highlightedPostId}
      connected={connected}
      onNavigate={navigatePath}
      onOpenAdmin={() => navigatePath('/admin')}
      onOpenChart={() => navigatePath('/chart')}
      onOpenBackstage={() => navigatePath('/backstage')}
    />
  );
}
