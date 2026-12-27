import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Disc3,
  FileText,
  Film,
  Megaphone,
  MessageSquare,
  Newspaper,
  RefreshCw,
  ShieldCheck,
  UserPlus,
  Users,
  Workflow,
} from 'lucide-react';
import type { AdminOverviewStats } from '../../types/studio';
import { studioApi } from '../../lib/studioApi';

interface AdminOverviewProps {
  token: string;
  onSelectTab: (tab: 'marketing' | 'users' | 'posts' | 'news' | 'shows' | 'hosts' | 'tracks' | 'rules' | 'live') => void;
}

export function AdminOverview({ token, onSelectTab }: AdminOverviewProps) {
  const [stats, setStats] = useState<AdminOverviewStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await studioApi.getAdminOverview(token);
      setStats(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load backend overview.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading && !stats) {
    return (
      <div className="studio-card rounded-2xl p-10 flex items-center justify-center gap-2 text-sm text-[#4A586E]">
        <RefreshCw className="w-4 h-4 animate-spin" />
        <span>Loading backend metrics...</span>
      </div>
    );
  }

  if (error || !stats) {
    return (
      <div className="studio-card rounded-2xl p-8 text-center space-y-3">
        <p className="text-sm text-[#B33922]">{error || 'Overview unavailable.'}</p>
        <button
          type="button"
          onClick={() => void load()}
          className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#1D2C47] text-white cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }

  const metricCards = [
    {
      label: 'Registered Members',
      value: stats.users.total,
      sub: `${stats.users.new_last_7d} new in 7 days · ${stats.users.suspended} suspended`,
      icon: UserPlus,
      tab: 'users' as const,
    },
    {
      label: 'News & Posts',
      value: stats.content.posts_total,
      sub: `${stats.content.posts_published} live · ${stats.content.posts_scheduled} queued · ${stats.content.posts_drafts} drafts`,
      icon: FileText,
      tab: 'posts' as const,
    },
    {
      label: 'News Inbox',
      value: stats.content.news_inbox_count,
      sub: 'Pending external stories',
      icon: Newspaper,
      tab: 'news' as const,
    },
    {
      label: 'Top 100 Tracks',
      value: stats.content.tracks_total,
      sub: `${stats.content.shows_total} shows · ${stats.content.hosts_total} hosts`,
      icon: Disc3,
      tab: 'tracks' as const,
    },
    {
      label: 'Chat Messages',
      value: stats.content.chat_messages_total,
      sub: 'Public live viewer feed',
      icon: MessageSquare,
      tab: 'live' as const,
    },
    {
      label: '8n8 Workflows',
      value: stats.content.workflow_runs_total,
      sub: 'Built-in agency automation runs',
      icon: Workflow,
      tab: 'rules' as const,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-[#1D2C47]">Backend Overview</h2>
          <p className="text-xs text-[#697586]">
            Live database metrics, recent member signups, and administrator audit trail.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#ECE5D8] hover:bg-[#E2D8C7] text-[#1D2C47] cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {metricCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={() => onSelectTab(card.tab)}
              className="studio-card rounded-2xl p-5 text-left hover:border-[#C84B31]/40 transition-colors cursor-pointer space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#697586]">{card.label}</span>
                <Icon className="w-4 h-4 text-[#C84B31]" />
              </div>
              <div className="font-display text-3xl font-bold text-[#1D2C47]">{card.value}</div>
              <p className="text-[11px] text-[#697586]">{card.sub}</p>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-5 studio-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-[#1D2C47]" />
              <h3 className="font-display text-sm font-bold text-[#1D2C47]">Recent Members</h3>
            </div>
            <button
              type="button"
              onClick={() => onSelectTab('users')}
              className="text-xs font-semibold text-[#C84B31] hover:underline cursor-pointer"
            >
              Manage all
            </button>
          </div>

          <div className="flex flex-wrap gap-2 text-[11px] text-[#4A586E]">
            <span className="px-2.5 py-1 rounded-lg bg-[#ECE5D8]">
              Email: <strong>{stats.users.email_users}</strong>
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-[#ECE5D8]">
              Google: <strong>{stats.users.google_users}</strong>
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-[#ECE5D8]">
              Admins: <strong>{stats.users.admins}</strong>
            </span>
          </div>

          {stats.recent_users.length === 0 ? (
            <p className="text-xs text-[#697586] py-6 text-center">No registered members yet.</p>
          ) : (
            <ul className="divide-y divide-[#E4DAC9]">
              {stats.recent_users.map((u) => (
                <li key={u.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#1D2C47] truncate">{u.display_name}</p>
                    <p className="text-[11px] text-[#697586] truncate">{u.email}</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#ECE5D8] text-[#1D2C47] uppercase">
                      {u.role}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-white border border-[#E4DAC9] text-[#4A586E]">
                      {u.auth_provider}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <div className="pt-2 border-t border-[#E4DAC9] grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => onSelectTab('marketing')}
              className="inline-flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold bg-[#1D2C47] hover:bg-[#27395B] text-[#F2A634] cursor-pointer"
            >
              <Megaphone className="w-3.5 h-3.5" />
              <span>Marketing</span>
            </button>
            <button
              type="button"
              onClick={() => onSelectTab('shows')}
              className="inline-flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold bg-[#ECE5D8] hover:bg-[#E2D8C7] text-[#1D2C47] cursor-pointer"
            >
              <Film className="w-3.5 h-3.5" />
              <span>Shows</span>
            </button>
            <button
              type="button"
              onClick={() => onSelectTab('hosts')}
              className="inline-flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold bg-[#ECE5D8] hover:bg-[#E2D8C7] text-[#1D2C47] cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Hosts</span>
            </button>
          </div>
        </section>

        <section className="lg:col-span-7 studio-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-[#C84B31]" />
            <h3 className="font-display text-sm font-bold text-[#1D2C47]">Recent Backend Activity</h3>
          </div>

          {stats.recent_audit_logs.length === 0 ? (
            <p className="text-xs text-[#697586] py-6 text-center">
              No activity logged yet. Signups and admin actions appear here automatically.
            </p>
          ) : (
            <div className="divide-y divide-[#E4DAC9] max-h-[360px] overflow-y-auto pr-1">
              {stats.recent_audit_logs.map((log) => (
                <div key={log.id} className="py-2.5 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#1D2C47]">{log.summary}</p>
                    <p className="text-[11px] text-[#697586] mt-0.5">
                      {log.action} · by {log.actor_email}
                    </p>
                  </div>
                  <span className="text-[10px] text-[#697586] whitespace-nowrap shrink-0">
                    {new Date(log.created_at).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
