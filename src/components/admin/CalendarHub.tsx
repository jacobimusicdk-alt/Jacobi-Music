import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  Clock,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import type {
  CalendarItem,
  CalendarItemStatus,
  CalendarItemType,
  DepartmentId,
  Host,
} from '../../types/studio';
import { studioApi } from '../../lib/studioApi';

interface CalendarHubProps {
  hosts: Host[];
  token: string;
}

const DEPT_LABELS: Record<DepartmentId, string> = {
  editorial: 'Editorial & News',
  music: 'Music & A&R',
  production: 'Production & Tech',
  video: 'Video & Visual',
  marketing: 'Marketing',
  calendar: 'Calendar',
  finance: 'Finance & Legal',
  community: 'Community',
};

const TYPE_LABELS: Record<CalendarItemType, string> = {
  broadcast: 'Broadcast',
  release: 'Release',
  video: 'Video',
  campaign: 'Campaign',
  deadline: 'Deadline',
  meeting: 'Meeting',
};

const STATUS_STYLE: Record<CalendarItemStatus, string> = {
  planned: 'bg-[#ECE5D8] text-[#4A586E]',
  in_progress: 'bg-[#FFF3DC] text-[#A25C08]',
  ready: 'bg-[#E3F4EB] text-[#176846]',
  published: 'bg-[#1D2C47] text-white',
};

const NEXT_STATUS: Record<CalendarItemStatus, CalendarItemStatus> = {
  planned: 'in_progress',
  in_progress: 'ready',
  ready: 'published',
  published: 'planned',
};

export function CalendarHub({ hosts, token }: CalendarHubProps) {
  const [items, setItems] = useState<CalendarItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterDept, setFilterDept] = useState<'all' | DepartmentId>('all');
  const [showForm, setShowForm] = useState(false);

  const [title, setTitle] = useState('');
  const [department, setDepartment] = useState<DepartmentId>('editorial');
  const [itemType, setItemType] = useState<CalendarItemType>('broadcast');
  const [ownerHostId, setOwnerHostId] = useState<string>(hosts[0]?.id || '');
  const [scheduledDate, setScheduledDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [scheduledTime, setScheduledTime] = useState('20:00');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await studioApi.listCalendarItems(token);
      setItems(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load calendar.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(
    () => (filterDept === 'all' ? items : items.filter((i) => i.department === filterDept)),
    [items, filterDept]
  );

  const hostById = useMemo(() => {
    const map = new Map<string, Host>();
    hosts.forEach((h) => map.set(h.id, h));
    return map;
  }, [hosts]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    setError(null);
    try {
      const created = await studioApi.createCalendarItem(
        {
          title: title.trim(),
          department,
          item_type: itemType,
          owner_host_id: ownerHostId || null,
          scheduled_date: scheduledDate,
          scheduled_time: scheduledTime || '20:00',
          status: 'planned',
          notes: notes.trim(),
        },
        token
      );
      setItems((prev) =>
        [...prev, created].sort((a, b) =>
          `${a.scheduled_date} ${a.scheduled_time}`.localeCompare(`${b.scheduled_date} ${b.scheduled_time}`)
        )
      );
      setTitle('');
      setNotes('');
      setShowForm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add calendar item.');
    } finally {
      setSaving(false);
    }
  };

  const handleCycleStatus = async (item: CalendarItem) => {
    try {
      const updated = await studioApi.updateCalendarItem(
        item.id,
        { status: NEXT_STATUS[item.status] },
        token
      );
      setItems((prev) => prev.map((x) => (x.id === item.id ? updated : x)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update status.');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await studioApi.deleteCalendarItem(id, token);
      setItems((prev) => prev.filter((x) => x.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete item.');
    }
  };

  const today = new Date().toISOString().slice(0, 10);
  const readyCount = items.filter((i) => i.status === 'ready').length;
  const upcomingCount = items.filter((i) => i.scheduled_date >= today && i.status !== 'published').length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-[#1D2C47]">
            Calendar &amp; Scheduling
          </h2>
          <p className="text-xs text-[#697586]">
            Broadcast schedule, releases, deadlines, and editorial planning across all 6 team members.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-[#ECE5D8] hover:bg-[#E2D8C7] text-[#1D2C47] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[#1D2C47] hover:bg-[#2B3E60] text-white cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Entry</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="studio-card rounded-2xl p-4">
          <p className="text-[11px] font-semibold text-[#697586] uppercase tracking-wider">Total Scheduled</p>
          <p className="font-display text-2xl font-bold text-[#1D2C47] mt-1">{items.length}</p>
        </div>
        <div className="studio-card rounded-2xl p-4">
          <p className="text-[11px] font-semibold text-[#697586] uppercase tracking-wider">Upcoming Open</p>
          <p className="font-display text-2xl font-bold text-[#1D2C47] mt-1">{upcomingCount}</p>
        </div>
        <div className="studio-card rounded-2xl p-4">
          <p className="text-[11px] font-semibold text-[#697586] uppercase tracking-wider">Ready to Air</p>
          <p className="font-display text-2xl font-bold text-[#176846] mt-1">{readyCount}</p>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-[#E5B8B0] bg-[#FDF1EE] px-4 py-2.5 text-xs text-[#A32A14]">
          {error}
        </div>
      )}

      {showForm && (
        <form onSubmit={handleCreate} className="studio-card rounded-2xl p-5 space-y-4">
          <h3 className="font-display text-sm font-bold text-[#1D2C47]">Add Schedule Item</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <input
              type="text"
              required
              placeholder="Title (e.g. Friday Chart Live)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="px-3 py-2 rounded-xl border border-[#DDD2C0] bg-white text-sm text-[#1D2C47] sm:col-span-2 lg:col-span-1"
            />
            <select
              value={department}
              onChange={(e) => setDepartment(e.target.value as DepartmentId)}
              className="px-3 py-2 rounded-xl border border-[#DDD2C0] bg-white text-sm text-[#1D2C47]"
            >
              {(Object.keys(DEPT_LABELS) as DepartmentId[]).map((id) => (
                <option key={id} value={id}>{DEPT_LABELS[id]}</option>
              ))}
            </select>
            <select
              value={itemType}
              onChange={(e) => setItemType(e.target.value as CalendarItemType)}
              className="px-3 py-2 rounded-xl border border-[#DDD2C0] bg-white text-sm text-[#1D2C47]"
            >
              {(Object.keys(TYPE_LABELS) as CalendarItemType[]).map((id) => (
                <option key={id} value={id}>{TYPE_LABELS[id]}</option>
              ))}
            </select>
            <select
              value={ownerHostId}
              onChange={(e) => setOwnerHostId(e.target.value)}
              className="px-3 py-2 rounded-xl border border-[#DDD2C0] bg-white text-sm text-[#1D2C47]"
            >
              <option value="">Unassigned</option>
              {hosts.map((h) => (
                <option key={h.id} value={h.id}>{h.name}</option>
              ))}
            </select>
            <input
              type="date"
              required
              value={scheduledDate}
              onChange={(e) => setScheduledDate(e.target.value)}
              className="px-3 py-2 rounded-xl border border-[#DDD2C0] bg-white text-sm text-[#1D2C47]"
            />
            <input
              type="time"
              value={scheduledTime}
              onChange={(e) => setScheduledTime(e.target.value)}
              className="px-3 py-2 rounded-xl border border-[#DDD2C0] bg-white text-sm text-[#1D2C47]"
            />
          </div>
          <textarea
            rows={2}
            placeholder="Notes, deliverables, or show rundown cues..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-[#DDD2C0] bg-white text-sm text-[#1D2C47]"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#ECE5D8] text-[#1D2C47] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#1D2C47] text-white cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Item'}
            </button>
          </div>
        </form>
      )}

      <div className="flex flex-wrap gap-1.5">
        {(['all', 'editorial', 'music', 'production', 'video', 'marketing', 'finance', 'community'] as const).map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => setFilterDept(d)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
              filterDept === d
                ? 'bg-[#1D2C47] text-white'
                : 'bg-[#ECE5D8] text-[#4A586E] hover:text-[#1D2C47]'
            }`}
          >
            {d === 'all' ? 'All Departments' : DEPT_LABELS[d]}
          </button>
        ))}
      </div>

      <div className="studio-card rounded-2xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#697586]">
            No scheduled items in this view yet.
          </div>
        ) : (
          <div className="divide-y divide-[#EBE3D4]">
            {filtered.map((item) => {
              const owner = item.owner_host_id ? hostById.get(item.owner_host_id) : undefined;
              return (
                <div key={item.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#FAF7F2]">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                      <span className="inline-flex items-center gap-1 text-[#4A586E]">
                        <CalendarDays className="w-3.5 h-3.5" />
                        {item.scheduled_date}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[#697586]">
                        <Clock className="w-3.5 h-3.5" />
                        {item.scheduled_time}
                      </span>
                      <span className="text-[#B87D20]">{DEPT_LABELS[item.department]}</span>
                      <span className="text-[#8B95A5]">· {TYPE_LABELS[item.item_type]}</span>
                    </div>
                    <h3 className="font-display text-sm font-bold text-[#1D2C47]">{item.title}</h3>
                    {item.notes && <p className="text-xs text-[#697586] line-clamp-2">{item.notes}</p>}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {owner && (
                      <div className="flex items-center gap-1.5 mr-1">
                        {owner.avatar_url && (
                          <img
                            src={owner.avatar_url}
                            alt={owner.name}
                            className="w-6 h-6 rounded-full object-cover object-top border border-[#DDD2C0]"
                          />
                        )}
                        <span className="text-xs font-medium text-[#4A586E] hidden md:inline">
                          {owner.name.split(' ')[0]}
                        </span>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleCycleStatus(item)}
                      title="Click to advance status"
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer capitalize ${STATUS_STYLE[item.status]}`}
                    >
                      <CheckCircle2 className="w-3 h-3" />
                      <span>{item.status.replace('_', ' ')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(item.id)}
                      aria-label={`Delete ${item.title}`}
                      className="p-1.5 rounded-lg text-[#697586] hover:text-[#A32A14] hover:bg-[#FDF1EE] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
