import { useState } from 'react';
import {
  ArrowLeft,
  CalendarDays,
  Clapperboard,
  Disc3,
  FileText,
  Film,
  LayoutDashboard,
  LogOut,
  Megaphone,
  MessageSquare,
  Mic2,
  Newspaper,
  Radio,
  Users,
  Wallet,
  Workflow,
} from 'lucide-react';
import type { DepartmentId, StudioSnapshot } from '../../types/studio';
import { useAuth } from '../../context/AuthContext';
import { AdminGate } from './AdminGate';
import { AdminOverview } from './AdminOverview';
import { ArtistManager } from './ArtistManager';
import { AutomationHub } from './AutomationHub';
import { CalendarHub } from './CalendarHub';
import { DepartmentsHub } from './DepartmentsHub';
import { FinanceLegalHub } from './FinanceLegalHub';
import { HostManager } from './HostManager';
import { LiveControlDeck } from './LiveControlDeck';
import { MarketingHub } from './MarketingHub';
import { NewsSystem } from './NewsSystem';
import { PostManager } from './PostManager';
import { ShowBuilder } from './ShowBuilder';
import { TrackLibrary } from './TrackLibrary';
import { UserManager } from './UserManager';
import { VideoHub } from './VideoHub';

interface AdminConsoleProps {
  snapshot: StudioSnapshot;
  onBackToStudio: () => void;
}

type AdminSection = 'overview' | DepartmentId;
type AdminTab =
  | 'overview'
  | 'marketing'
  | 'users'
  | 'live'
  | 'news'
  | 'posts'
  | 'rules'
  | 'shows'
  | 'hosts'
  | 'tracks'
  | 'artists'
  | 'video'
  | 'calendar'
  | 'finance';

function resolveInitialTab(): AdminTab {
  if (typeof window === 'undefined') return 'overview';
  const q = new URLSearchParams(window.location.search).get('tab');
  if (q === 'marketing' || q === 'social' || q === 'youtube') return 'marketing';
  if (q === 'rules' || q === 'automation' || q === 'autopost') return 'rules';
  if (
    q === 'overview' ||
    q === 'users' ||
    q === 'live' ||
    q === 'news' ||
    q === 'posts' ||
    q === 'shows' ||
    q === 'hosts' ||
    q === 'tracks' ||
    q === 'artists' ||
    q === 'video' ||
    q === 'calendar' ||
    q === 'finance'
  ) {
    return q;
  }
  return 'overview';
}

function sectionForTab(t: AdminTab): AdminSection {
  if (t === 'overview') return 'overview';
  if (t === 'news' || t === 'posts') return 'editorial';
  if (t === 'tracks' || t === 'artists') return 'music';
  if (t === 'live' || t === 'shows' || t === 'rules' || t === 'hosts') return 'production';
  if (t === 'video') return 'video';
  if (t === 'marketing') return 'marketing';
  if (t === 'calendar') return 'calendar';
  if (t === 'finance') return 'finance';
  return 'community';
}

const DEFAULT_TAB_BY_DEPT: Record<DepartmentId, AdminTab> = {
  editorial: 'news',
  music: 'tracks',
  production: 'live',
  video: 'video',
  marketing: 'marketing',
  calendar: 'calendar',
  finance: 'finance',
  community: 'users',
};

const DEPARTMENTS_NAV: Array<{ id: AdminSection; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'editorial', label: 'Editorial', icon: Newspaper },
  { id: 'music', label: 'Music & A&R', icon: Disc3 },
  { id: 'production', label: 'Production', icon: Radio },
  { id: 'video', label: 'Video', icon: Clapperboard },
  { id: 'marketing', label: 'Marketing', icon: Megaphone },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'finance', label: 'Finance & Legal', icon: Wallet },
  { id: 'community', label: 'Community', icon: MessageSquare },
];

export function AdminConsole({
  snapshot,
  onBackToStudio,
}: AdminConsoleProps) {
  const { ready, user, token, isAdmin, adminEmail, authError, logout } = useAuth();
  const [tab, setTab] = useState<AdminTab>(resolveInitialTab);
  const activeSection = sectionForTab(tab);

  if (!ready) {
    return (
      <div className="min-h-screen bg-[#F6F2EA] flex items-center justify-center text-sm text-[#4A586E]">
        Verifying control room access...
      </div>
    );
  }

  if (!token || !isAdmin) {
    const isWrongAccount = Boolean(token && !isAdmin);
    return (
      <AdminGate
        signedInEmail={user?.email || null}
        adminEmail={adminEmail}
        isWrongAccount={isWrongAccount && !authError}
        initialError={authError}
        onBackToStudio={onBackToStudio}
      />
    );
  }

  const handleSelectSection = (section: AdminSection) => {
    if (section === 'overview') {
      setTab('overview');
      return;
    }
    setTab(DEFAULT_TAB_BY_DEPT[section]);
  };

  const handleLogout = async () => {
    await logout();
  };

  const subTabs: Array<{ id: AdminTab; label: string; icon: typeof Newspaper }> =
    activeSection === 'editorial'
      ? [
          { id: 'news', label: 'News System', icon: Newspaper },
          { id: 'posts', label: 'Posts & CMS', icon: FileText },
        ]
      : activeSection === 'music'
        ? [
            { id: 'tracks', label: 'Tracks & Upload', icon: Disc3 },
            { id: 'artists', label: 'Artists & Profiles', icon: Mic2 },
          ]
        : activeSection === 'production'
          ? [
              { id: 'live', label: 'Live Control', icon: Radio },
              { id: 'shows', label: 'Shows & AI', icon: Film },
              { id: 'rules', label: '8n8 Workflows', icon: Workflow },
              { id: 'hosts', label: 'Team & Hosts', icon: Users },
            ]
          : [];

  return (
    <div className="admin-theme min-h-screen bg-[#F6F2EA] text-[#1D2C47]">
      <header className="sticky top-0 z-40 border-b border-[#E4DAC9] bg-[#F6F2EA]/94 backdrop-blur-md">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBackToStudio}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#ECE5D8] hover:bg-[#E2D8C7] text-[#1D2C47] cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to studio</span>
            </button>
            <span className="font-display text-lg font-bold text-[#1D2C47] truncate">
              Control Room · Jacobi Music TV
            </span>
          </div>

          <div className="flex items-center gap-3">
            <a
              href="/film-studio"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#1D2C47] hover:bg-[#2A3F64] text-white cursor-pointer whitespace-nowrap"
            >
              <Clapperboard className="w-3.5 h-3.5 text-[#0EA5E9]" />
              <span>AI Film Studio</span>
            </a>
            <a
              href="/video-editor"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#111318] hover:bg-[#232732] text-white cursor-pointer whitespace-nowrap"
            >
              <Film className="w-3.5 h-3.5 text-[#E5E5EA]" />
              <span>Video Editor</span>
            </a>
            {user?.email && (
              <span className="hidden sm:inline text-xs font-medium text-[#697586] truncate max-w-[220px]">
                {user.email}
              </span>
            )}
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-[#4A586E] hover:text-[#1D2C47] hover:bg-[#ECE5D8] cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
        {/* Top Department Navigation */}
        <div className="studio-tab-tray rounded-2xl p-1.5 inline-flex flex-wrap gap-1 w-full lg:w-auto">
          {DEPARTMENTS_NAV.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectSection(item.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-all whitespace-nowrap ${
                  active ? 'studio-tab-active' : 'text-[#4A586E] hover:text-[#1D2C47]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Sub-tool tabs when a department has multiple modules */}
        {subTabs.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 border-b border-[#E4DAC9] pb-3">
            {subTabs.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                    tab === item.id
                      ? 'bg-[#1D2C47] text-white'
                      : 'bg-[#ECE5D8] text-[#4A586E] hover:text-[#1D2C47]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        )}

        {tab === 'overview' && (
          <div className="space-y-8">
            <DepartmentsHub
              hosts={snapshot.hosts}
              token={token}
              onOpenDepartment={(dept) => handleSelectSection(dept)}
            />
            <AdminOverview
              token={token}
              onSelectTab={(nextTab) => setTab(nextTab)}
            />
          </div>
        )}

        {tab === 'calendar' && <CalendarHub hosts={snapshot.hosts} token={token} />}

        {tab === 'video' && <VideoHub hosts={snapshot.hosts} token={token} />}

        {tab === 'finance' && <FinanceLegalHub hosts={snapshot.hosts} token={token} />}

        {tab === 'marketing' && <MarketingHub token={token} />}

        {tab === 'users' && (
          <UserManager token={token} currentEmail={user?.email || null} />
        )}

        {tab === 'live' && (
          <LiveControlDeck
            hosts={snapshot.hosts}
            chatMessages={snapshot.chat_messages}
            liveState={snapshot.live_state}
            token={token}
          />
        )}

        {tab === 'news' && (
          <NewsSystem
            hosts={snapshot.hosts}
            shows={snapshot.shows}
            activeShowId={snapshot.live_state.active_show_id}
            token={token}
          />
        )}

        {tab === 'posts' && (
          <PostManager hosts={snapshot.hosts} shows={snapshot.shows} token={token} />
        )}

        {tab === 'rules' && <AutomationHub token={token} />}

        {tab === 'shows' && (
          <ShowBuilder
            shows={snapshot.shows}
            segments={snapshot.segments}
            hosts={snapshot.hosts}
            tracks={snapshot.tracks}
            token={token}
            onPreviewInStudio={onBackToStudio}
          />
        )}

        {tab === 'hosts' && <HostManager hosts={snapshot.hosts} token={token} />}

        {tab === 'tracks' && <TrackLibrary tracks={snapshot.tracks} token={token} />}

        {tab === 'artists' && <ArtistManager hosts={snapshot.hosts} token={token} />}
      </main>
    </div>
  );
}
