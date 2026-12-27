import { useEffect, useState } from 'react';
import {
  ArrowRight,
  CalendarDays,
  Clapperboard,
  Disc3,
  Megaphone,
  MessageSquare,
  Newspaper,
  Radio,
  Wallet,
} from 'lucide-react';
import type { DepartmentId, DepartmentsSummary, Host } from '../../types/studio';
import { studioApi } from '../../lib/studioApi';

interface DepartmentsHubProps {
  hosts: Host[];
  token: string;
  onOpenDepartment: (dept: DepartmentId) => void;
}

interface DeptCardConfig {
  id: DepartmentId;
  title: string;
  description: string;
  icon: typeof Newspaper;
  leadIds: string[];
}

const DEPT_CONFIG: DeptCardConfig[] = [
  {
    id: 'editorial',
    title: 'Editorial & News',
    description: 'News articles, CMS publishing, press releases, and show scripts.',
    icon: Newspaper,
    leadIds: ['host_lily'],
  },
  {
    id: 'music',
    title: 'Music, Chart & A&R',
    description: 'New artists, Top 100 chart voting, catalog tracks, and scouting.',
    icon: Disc3,
    leadIds: ['host_zara', 'host_lukas'],
  },
  {
    id: 'production',
    title: 'Production & Tech',
    description: 'Audio engineering, Studio A live deck, shows, hosts, and 8n8 workflows.',
    icon: Radio,
    leadIds: ['host_troy', 'host_kenji'],
  },
  {
    id: 'video',
    title: 'Video & Visual',
    description: 'TV episodes, Reels, YouTube cuts, thumbnails, and cover art pipeline.',
    icon: Clapperboard,
    leadIds: ['host_maya', 'host_kenji'],
  },
  {
    id: 'marketing',
    title: 'Marketing',
    description: 'Campaign planning, brand growth, and channel publishing workspace.',
    icon: Megaphone,
    leadIds: ['host_kenji', 'host_lily'],
  },
  {
    id: 'calendar',
    title: 'Calendar & Scheduling',
    description: 'Content calendar, broadcast schedule, deadlines, and release dates.',
    icon: CalendarDays,
    leadIds: ['host_lily', 'host_zara'],
  },
  {
    id: 'finance',
    title: 'Finance & Legal',
    description: 'Budget, sponsorships, streaming royalties, rights, and contracts.',
    icon: Wallet,
    leadIds: ['host_lily', 'host_troy'],
  },
  {
    id: 'community',
    title: 'Community & Users',
    description: 'Member accounts, live chat moderation, and listener engagement.',
    icon: MessageSquare,
    leadIds: ['host_maya', 'host_lukas'],
  },
];

export function DepartmentsHub({ hosts, token, onOpenDepartment }: DepartmentsHubProps) {
  const [summary, setSummary] = useState<DepartmentsSummary | null>(null);

  useEffect(() => {
    void studioApi.getDepartmentsSummary(token).then(setSummary).catch(() => {});
  }, [token]);

  const metricFor = (id: DepartmentId): string => {
    if (!summary) return 'Loading...';
    switch (id) {
      case 'editorial':
        return `${summary.editorial.posts_published} live · ${summary.editorial.news_inbox} inbox`;
      case 'music':
        return `${summary.music.tracks_total} tracks · ${summary.music.total_votes} votes`;
      case 'production':
        return `${summary.production.shows_total} shows · ${summary.production.workflows_enabled} workflows`;
      case 'video':
        return `${summary.video.in_production} active · ${summary.video.ready} ready`;
      case 'marketing':
        return `${summary.marketing.campaigns_active} campaigns · ${summary.marketing.scheduled_posts} queued`;
      case 'calendar':
        return `${summary.calendar.upcoming_7d} next 7d · ${summary.calendar.ready} ready`;
      case 'finance':
        return `${Math.round(summary.finance.net_dkk).toLocaleString('da-DK')} kr. · ${summary.finance.legal_total} contracts`;
      case 'community':
        return `${summary.community.users_total} users · ${summary.community.chat_messages_total} messages`;
    }
  };

  return (
    <section className="space-y-3">
      <div>
        <h2 className="font-display text-lg font-bold text-[#1D2C47]">
          Studio Departments (8)
        </h2>
        <p className="text-xs text-[#697586]">
          All 6 Jacobi Music TV team members organized by department. Click any card to open its workspace.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {DEPT_CONFIG.map((dept) => {
          const Icon = dept.icon;
          const assigned = dept.leadIds
            .map((id) => hosts.find((h) => h.id === id))
            .filter((h): h is Host => Boolean(h));

          return (
            <button
              key={dept.id}
              type="button"
              onClick={() => onOpenDepartment(dept.id)}
              className="studio-card rounded-2xl p-4 text-left flex flex-col justify-between gap-3 hover:border-[#B87D20]/60 transition-all cursor-pointer group"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="w-8 h-8 rounded-xl bg-[#ECE5D8] flex items-center justify-center text-[#1D2C47]">
                    <Icon className="w-4 h-4" />
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-[#8B95A5] group-hover:text-[#1D2C47] group-hover:translate-x-0.5 transition-all" />
                </div>
                <div>
                  <h3 className="font-display text-sm font-bold text-[#1D2C47]">
                    {dept.title}
                  </h3>
                  <p className="text-[11px] text-[#697586] leading-relaxed mt-0.5">
                    {dept.description}
                  </p>
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-[#EBE3D4]">
                <p className="text-[11px] font-semibold text-[#1D2C47]">
                  {metricFor(dept.id)}
                </p>
                <div className="flex items-center gap-1.5">
                  <div className="flex -space-x-1.5">
                    {assigned.map((h) => (
                      <img
                        key={h.id}
                        src={h.avatar_url}
                        alt={h.name}
                        title={`${h.name} — ${h.role}`}
                        className="w-6 h-6 rounded-full object-cover object-top border-2 border-[#FAF7F2]"
                      />
                    ))}
                  </div>
                  <span className="text-[11px] text-[#697586] truncate">
                    {assigned.map((h) => h.name.split(' ')[0]).join(', ')}
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
