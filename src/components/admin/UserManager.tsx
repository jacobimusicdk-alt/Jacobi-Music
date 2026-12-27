import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Ban,
  CheckCircle2,
  RefreshCw,
  Search,
  Shield,
  Trash2,
} from 'lucide-react';
import type { PublicUser, UserRole, UserStatus } from '../../types/studio';
import { ADMIN_EMAIL } from '../../lib/firebase';
import { studioApi } from '../../lib/studioApi';

interface UserManagerProps {
  token: string;
  currentEmail?: string | null;
}

export function UserManager({ token, currentEmail }: UserManagerProps) {
  const [users, setUsers] = useState<PublicUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | UserStatus>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await studioApi.getAdminUsers(token, {
        search,
        role: roleFilter,
        status: statusFilter,
      });
      setUsers(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load users.');
    } finally {
      setLoading(false);
    }
  }, [token, search, roleFilter, statusFilter]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadUsers();
    }, search ? 200 : 0);
    return () => window.clearTimeout(timer);
  }, [loadUsers, search]);

  const handleUpdate = async (
    target: PublicUser,
    patch: { role?: UserRole; status?: UserStatus }
  ) => {
    setError(null);
    setNotice(null);
    setBusyId(target.id);
    try {
      const updated = await studioApi.updateAdminUser(target.id, patch, token);
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
      setNotice(`Updated ${updated.email}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update user.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (target: PublicUser) => {
    setError(null);
    setNotice(null);
    setBusyId(target.id);
    try {
      await studioApi.deleteAdminUser(target.id, token);
      setUsers((prev) => prev.filter((u) => u.id !== target.id));
      setConfirmDeleteId(null);
      setNotice(`Deleted ${target.email}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete user.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-[#1D2C47]">Users &amp; Roles</h2>
          <p className="text-xs text-[#697586]">
            Manage registered listener accounts, assign editor or admin permissions, and moderate access.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadUsers()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#ECE5D8] hover:bg-[#E2D8C7] text-[#1D2C47] cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {error && (
        <div className="rounded-xl bg-[#FCECE8] border border-[#F2C6BA] px-4 py-2.5 text-xs font-medium text-[#B33922] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="rounded-xl bg-[#E8F5EE] border border-[#B8DEC9] px-4 py-2.5 text-xs font-medium text-[#1E6B43] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      <div className="studio-card rounded-2xl p-4 flex flex-col sm:flex-row gap-3">
        <label className="relative flex-1">
          <Search className="w-4 h-4 text-[#697586] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by email or display name..."
            className="w-full rounded-xl bg-white border border-[#D8CEBC] pl-9 pr-3 py-2 text-xs text-[#1D2C47] focus:outline-none focus:border-[#C84B31]"
          />
        </label>
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value as 'all' | UserRole)}
          className="rounded-xl bg-white border border-[#D8CEBC] px-3 py-2 text-xs font-semibold text-[#1D2C47]"
        >
          <option value="all">All roles</option>
          <option value="user">User</option>
          <option value="editor">Editor</option>
          <option value="admin">Admin</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | UserStatus)}
          className="rounded-xl bg-white border border-[#D8CEBC] px-3 py-2 text-xs font-semibold text-[#1D2C47]"
        >
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
        </select>
      </div>

      <div className="studio-card rounded-2xl overflow-hidden">
        {loading && users.length === 0 ? (
          <div className="p-10 text-center text-xs text-[#697586]">Loading users...</div>
        ) : users.length === 0 ? (
          <div className="p-10 text-center text-xs text-[#697586]">
            No users match your filter. New signups from <span className="font-semibold">/signup</span> appear here immediately.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-[#ECE5D8]/70 text-[11px] uppercase tracking-wider text-[#4A586E]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Member</th>
                  <th className="px-4 py-3 font-semibold">Provider</th>
                  <th className="px-4 py-3 font-semibold">Role</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Joined</th>
                  <th className="px-4 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4DAC9] text-xs">
                {users.map((u) => {
                  const isOwner = u.email.toLowerCase() === ADMIN_EMAIL.toLowerCase();
                  const isSelf = Boolean(currentEmail && u.email.toLowerCase() === currentEmail.toLowerCase());
                  const busy = busyId === u.id;
                  return (
                    <tr key={u.id} className="hover:bg-[#FAF7F0]/70">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-[#1D2C47]">{u.display_name}</span>
                          {isOwner && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#1D2C47] text-[#F2A634]">
                              <Shield className="w-2.5 h-2.5" />
                              Owner
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#697586]">{u.email}</p>
                      </td>
                      <td className="px-4 py-3">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white border border-[#D8CEBC] text-[#4A586E] uppercase">
                          {u.auth_provider}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <select
                          aria-label={`Role for ${u.email}`}
                          value={u.role}
                          disabled={busy || isOwner || isSelf}
                          onChange={(e) =>
                            void handleUpdate(u, { role: e.target.value as UserRole })
                          }
                          className="rounded-lg bg-white border border-[#D8CEBC] px-2.5 py-1 text-xs font-semibold text-[#1D2C47] disabled:opacity-60"
                        >
                          <option value="user">User</option>
                          <option value="editor">Editor</option>
                          <option value="admin">Admin</option>
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            u.status === 'active'
                              ? 'bg-[#E8F5EE] text-[#1E6B43]'
                              : 'bg-[#FCECE8] text-[#B33922]'
                          }`}
                        >
                          {u.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-[11px] text-[#697586] whitespace-nowrap">
                        {new Date(u.created_at).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        {isOwner || isSelf ? (
                          <span className="text-[11px] text-[#697586]">Protected</span>
                        ) : confirmDeleteId === u.id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleDelete(u)}
                              className="px-2.5 py-1 rounded-lg bg-[#B33922] text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2.5 py-1 rounded-lg bg-[#ECE5D8] text-[#1D2C47] text-[11px] font-semibold cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                void handleUpdate(u, {
                                  status: u.status === 'active' ? 'suspended' : 'active',
                                })
                              }
                              title={u.status === 'active' ? 'Suspend user' : 'Reactivate user'}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#ECE5D8] hover:bg-[#E2D8C7] text-[#1D2C47] text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                            >
                              <Ban className="w-3 h-3" />
                              <span>{u.status === 'active' ? 'Suspend' : 'Restore'}</span>
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => setConfirmDeleteId(u.id)}
                              aria-label={`Delete ${u.email}`}
                              className="p-1.5 rounded-lg bg-[#FCECE8] hover:bg-[#F7DBD3] text-[#B33922] cursor-pointer disabled:opacity-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
