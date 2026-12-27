import { useEffect } from 'react';
import type { StudioSnapshot } from '../../types/studio';
import { auth, signInWithGoogle } from '../../lib/firebase';
import { DEFAULT_STUDIO_SEO, updateClientSeo } from '../../lib/seoClient';
import { studioApi } from '../../lib/studioApi';
import { SiteFooter } from '../SiteFooter';
import { SiteHeader } from '../SiteHeader';
import { PageHero } from '../PageHero';
import { ViewerPanel } from '../studio/ViewerPanel';

interface ChatPageProps {
  snapshot: StudioSnapshot;
  onNavigate: (path: string) => void;
  onOpenTrack: (slug: string) => void;
  onOpenAdmin: () => void;
}

export function ChatPage({
  snapshot,
  onNavigate,
  onOpenTrack,
  onOpenAdmin,
}: ChatPageProps) {
  useEffect(() => {
    updateClientSeo({
      title: 'Live Chat & Top Songs — Jacobi Music TV',
      description:
        'Join the live listener chat, react during broadcasts, and vote for Top 100 tracks on Jacobi Music TV.',
      type: 'website',
    });
    return () => {
      updateClientSeo(DEFAULT_STUDIO_SEO);
    };
  }, []);

  return (
    <div className="min-h-screen bg-[#05070C] text-[#F5F5F7] flex flex-col">
      <SiteHeader active="chat" onNavigate={onNavigate} />

      <main className="flex-1 w-full flex flex-col">
        <PageHero
          kicker="Community · Studio A"
          title="Live Chat"
          description="Join the conversation with listeners, hosts, and artists during live broadcasts."
          imageUrl="/assets/backstage/backstage_talk.jpg"
          imageAlt="Hosts and artists talking live at Jacobi Music TV"
          crewHosts={snapshot.hosts}
          portraitsLabel={`${snapshot.hosts.length} hosts online`}
          onNavigate={onNavigate}
        />

        <div className="max-w-[1360px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
          <ViewerPanel
            messages={snapshot.chat_messages}
            tracks={snapshot.tracks}
            onSendChat={async (author, text) => {
              await studioApi.postChat(author, text);
            }}
            onSendReaction={async (emoji, author) => {
              await studioApi.sendReaction(emoji, author);
            }}
            onVoteTrack={async (trackId) => {
              let currentUser = auth.currentUser;
              if (!currentUser) {
                currentUser = await signInWithGoogle();
              }
              const token = await currentUser.getIdToken();
              await studioApi.voteTrack(trackId, token);
            }}
            onOpenChart={() => onNavigate('/chart')}
            onOpenTrack={onOpenTrack}
          />
        </div>
      </main>

      <SiteFooter
        onGoHome={() => onNavigate('/')}
        onOpenChart={() => onNavigate('/chart')}
        onOpenBackstage={() => onNavigate('/backstage')}
        onOpenSitemap={() => onNavigate('/sitemap')}
        onOpenAdmin={onOpenAdmin}
        onSelectNewsCategory={(cat) =>
          onNavigate(cat === 'All' ? '/news' : `/news?category=${encodeURIComponent(cat)}`)
        }
        onScrollToSection={(id) => {
          if (id === 'crew-section') onNavigate('/crew');
          else if (id === 'viewer-panel') onNavigate('/chat');
          else onNavigate('/');
        }}
      />
    </div>
  );
}
