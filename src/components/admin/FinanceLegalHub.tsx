import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FileText,
  Plus,
  RefreshCw,
  Trash2,
  Wallet,
} from 'lucide-react';
import type {
  FinanceCategory,
  FinanceEntry,
  FinanceKind,
  FinanceStatus,
  Host,
  LegalRecord,
  LegalRecordType,
  LegalStatus,
} from '../../types/studio';
import { studioApi } from '../../lib/studioApi';

interface FinanceLegalHubProps {
  hosts: Host[];
  token: string;
}

const FIN_CATS: FinanceCategory[] = [
  'sponsorship',
  'royalties',
  'streaming',
  'production',
  'marketing',
  'software',
  'talent',
  'other',
];

const LEGAL_TYPES: Record<LegalRecordType, string> = {
  artist_contract: 'Artist Contract',
  master_rights: 'Master Rights',
  publishing: 'Publishing',
  sponsorship: 'Sponsorship',
  talent_release: 'Talent Release',
  nda: 'NDA',
};

const LEGAL_STATUS_STYLE: Record<LegalStatus, string> = {
  draft: 'bg-[#ECE5D8] text-[#4A586E]',
  review: 'bg-[#FFF3DC] text-[#A25C08]',
  signed: 'bg-[#E3F4EB] text-[#176846]',
  expiring: 'bg-[#FCE8E6] text-[#B33922]',
  archived: 'bg-[#E5E7EB] text-[#6B7280]',
};

function fmtDkk(n: number): string {
  return `${Math.round(n).toLocaleString('da-DK')} kr.`;
}

export function FinanceLegalHub({ hosts, token }: FinanceLegalHubProps) {
  const [subTab, setSubTab] = useState<'finance' | 'legal'>('finance');
  const [entries, setEntries] = useState<FinanceEntry[]>([]);
  const [records, setRecords] = useState<LegalRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showFinForm, setShowFinForm] = useState(false);
  const [showLegForm, setShowLegForm] = useState(false);

  // Finance form
  const [fTitle, setFTitle] = useState('');
  const [fKind, setFKind] = useState<FinanceKind>('expense');
  const [fCat, setFCat] = useState<FinanceCategory>('production');
  const [fAmount, setFAmount] = useState('');
  const [fDate, setFDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [fStatus, setFStatus] = useState<FinanceStatus>('planned');
  const [fParty, setFParty] = useState('');
  const [fOwner, setFOwner] = useState<string>(hosts[0]?.id || '');

  // Legal form
  const [lTitle, setLTitle] = useState('');
  const [lType, setLType] = useState<LegalRecordType>('artist_contract');
  const [lParty, setLParty] = useState('');
  const [lStatus, setLStatus] = useState<LegalStatus>('draft');
  const [lExpires, setLExpires] = useState('');
  const [lSummary, setLSummary] = useState('');
  const [lOwner, setLOwner] = useState<string>(hosts[0]?.id || '');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [fin, leg] = await Promise.all([
        studioApi.listFinanceEntries(token),
        studioApi.listLegalRecords(token),
      ]);
      setEntries(fin);
      setRecords(leg);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load finance & legal data.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const totals = useMemo(() => {
    const income = entries.filter((e) => e.kind === 'income').reduce((a, b) => a + b.amount_dkk, 0);
    const expense = entries.filter((e) => e.kind === 'expense').reduce((a, b) => a + b.amount_dkk, 0);
    return { income, expense, net: income - expense };
  }, [entries]);

  const handleAddFinance = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(fAmount);
    if (!fTitle.trim() || !Number.isFinite(num) || num < 0) return;
    try {
      const created = await studioApi.createFinanceEntry(
        {
          title: fTitle.trim(),
          kind: fKind,
          category: fCat,
          amount_dkk: num,
          entry_date: fDate,
          status: fStatus,
          counterparty: fParty.trim(),
          owner_host_id: fOwner || null,
        },
        token
      );
      setEntries((prev) => [created, ...prev]);
      setFTitle('');
      setFAmount('');
      setFParty('');
      setShowFinForm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save entry.');
    }
  };

  const handleAddLegal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lTitle.trim()) return;
    try {
      const created = await studioApi.createLegalRecord(
        {
          title: lTitle.trim(),
          record_type: lType,
          party_name: lParty.trim(),
          status: lStatus,
          expires_date: lExpires || null,
          owner_host_id: lOwner || null,
          summary: lSummary.trim(),
        },
        token
      );
      setRecords((prev) => [created, ...prev]);
      setLTitle('');
      setLParty('');
      setLExpires('');
      setLSummary('');
      setShowLegForm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save record.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-[#1D2C47]">
            Finance &amp; Legal
          </h2>
          <p className="text-xs text-[#697586]">
            Budget, sponsorships, royalties, master rights, and artist contracts in DKK.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-[#ECE5D8] hover:bg-[#E2D8C7] text-[#1D2C47] cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="studio-card rounded-2xl p-4">
          <p className="text-[11px] font-semibold text-[#697586] uppercase tracking-wider">Income</p>
          <p className="font-display text-2xl font-bold text-[#176846] mt-1">{fmtDkk(totals.income)}</p>
        </div>
        <div className="studio-card rounded-2xl p-4">
          <p className="text-[11px] font-semibold text-[#697586] uppercase tracking-wider">Expenses</p>
          <p className="font-display text-2xl font-bold text-[#B33922] mt-1">{fmtDkk(totals.expense)}</p>
        </div>
        <div className="studio-card rounded-2xl p-4">
          <p className="text-[11px] font-semibold text-[#697586] uppercase tracking-wider">Net Balance</p>
          <p className={`font-display text-2xl font-bold mt-1 ${totals.net >= 0 ? 'text-[#1D2C47]' : 'text-[#B33922]'}`}>
            {fmtDkk(totals.net)}
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-[#E5B8B0] bg-[#FDF1EE] px-4 py-2.5 text-xs text-[#A32A14]">
          {error}
        </div>
      )}

      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="studio-tab-tray rounded-xl p-1 inline-flex gap-1">
          <button
            type="button"
            onClick={() => setSubTab('finance')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              subTab === 'finance' ? 'studio-tab-active' : 'text-[#4A586E]'
            }`}
          >
            <Wallet className="w-3.5 h-3.5" />
            <span>Budget &amp; Royalties ({entries.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('legal')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              subTab === 'legal' ? 'studio-tab-active' : 'text-[#4A586E]'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Rights &amp; Contracts ({records.length})</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => (subTab === 'finance' ? setShowFinForm((v) => !v) : setShowLegForm((v) => !v))}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[#1D2C47] text-white cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{subTab === 'finance' ? 'Add Entry' : 'Add Contract'}</span>
        </button>
      </div>

      {subTab === 'finance' && (
        <>
          {showFinForm && (
            <form onSubmit={handleAddFinance} className="studio-card rounded-2xl p-5 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <input
                  type="text"
                  required
                  placeholder="Description"
                  value={fTitle}
                  onChange={(e) => setFTitle(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-[#DDD2C0] bg-white text-sm text-[#1D2C47] sm:col-span-2"
                />
                <select
                  value={fKind}
                  onChange={(e) => setFKind(e.target.value as FinanceKind)}
                  className="px-3 py-2 rounded-xl border border-[#DDD2C0] bg-white text-sm text-[#1D2C47]"
                >
                  <option value="income">Income</option>
                  <option value="expense">Expense</option>
                </select>
                <select
                  value={fCat}
                  onChange={(e) => setFCat(e.target.value as FinanceCategory)}
                  className="px-3 py-2 rounded-xl border border-[#DDD2C0] bg-white text-sm text-[#1D2C47] capitalize"
                >
                  {FIN_CATS.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <input
                  type="number"
                  min="0"
                  step="1"
                  required
                  placeholder="Amount (DKK)"
                  value={fAmount}
                  onChange={(e) => setFAmount(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-[#DDD2C0] bg-white text-sm text-[#1D2C47]"
                />
                <input
                  type="date"
                  required
                  value={fDate}
                  onChange={(e) => setFDate(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-[#DDD2C0] bg-white text-sm text-[#1D2C47]"
                />
                <input
                  type="text"
                  placeholder="Partner / Vendor"
                  value={fParty}
                  onChange={(e) => setFParty(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-[#DDD2C0] bg-white text-sm text-[#1D2C47]"
                />
                <select
                  value={fOwner}
                  onChange={(e) => setFOwner(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-[#DDD2C0] bg-white text-sm text-[#1D2C47]"
                >
                  <option value="">Owner (optional)</option>
                  {hosts.map((h) => (
                    <option key={h.id} value={h.id}>{h.name}</option>
                  ))}
                </select>
                <select
                  value={fStatus}
                  onChange={(e) => setFStatus(e.target.value as FinanceStatus)}
                  className="px-3 py-2 rounded-xl border border-[#DDD2C0] bg-white text-sm text-[#1D2C47]"
                >
                  <option value="planned">Planned</option>
                  <option value="invoiced">Invoiced</option>
                  <option value="paid">Paid</option>
                </select>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowFinForm(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#ECE5D8] text-[#1D2C47] cursor-pointer"
                >
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#1D2C47] text-white cursor-pointer">
                  Save Entry
                </button>
              </div>
            </form>
          )}

          <div className="studio-card rounded-2xl overflow-hidden divide-y divide-[#EBE3D4]">
            {entries.map((entry) => (
              <div key={entry.id} className="p-4 flex flex-wrap items-center justify-between gap-3 hover:bg-[#FAF7F2]">
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2 text-[11px] text-[#697586] capitalize">
                    <span>{entry.entry_date}</span>
                    <span>· {entry.category}</span>
                    {entry.counterparty && <span>· {entry.counterparty}</span>}
                  </div>
                  <p className="font-display text-sm font-bold text-[#1D2C47]">{entry.title}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className={`font-display text-sm font-bold ${entry.kind === 'income' ? 'text-[#176846]' : 'text-[#B33922]'}`}>
                    {entry.kind === 'income' ? '+' : '-'}{fmtDkk(entry.amount_dkk)}
                  </span>
                  <select
                    value={entry.status}
                    onChange={async (e) => {
                      const updated = await studioApi.updateFinanceEntry(
                        entry.id,
                        { status: e.target.value as FinanceStatus },
                        token
                      );
                      setEntries((prev) => prev.map((x) => (x.id === entry.id ? updated : x)));
                    }}
                    className="px-2 py-1 rounded-lg text-[11px] font-semibold bg-[#ECE5D8] text-[#1D2C47] cursor-pointer capitalize"
                  >
                    <option value="planned">planned</option>
                    <option value="invoiced">invoiced</option>
                    <option value="paid">paid</option>
                  </select>
                  <button
                    type="button"
                    onClick={async () => {
                      await studioApi.deleteFinanceEntry(entry.id, token);
                      setEntries((prev) => prev.filter((x) => x.id !== entry.id));
                    }}
                    className="p-1.5 rounded-lg text-[#697586] hover:text-[#A32A14] hover:bg-[#FDF1EE] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {subTab === 'legal' && (
        <>
          {showLegForm && (
            <form onSubmit={handleAddLegal} className="studio-card rounded-2xl p-5 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  placeholder="Agreement title"
                  value={lTitle}
                  onChange={(e) => setLTitle(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-[#DDD2C0] bg-white text-sm text-[#1D2C47]"
                />
                <select
                  value={lType}
                  onChange={(e) => setLType(e.target.value as LegalRecordType)}
                  className="px-3 py-2 rounded-xl border border-[#DDD2C0] bg-white text-sm text-[#1D2C47]"
                >
                  {(Object.keys(LEGAL_TYPES) as LegalRecordType[]).map((t) => (
                    <option key={t} value={t}>{LEGAL_TYPES[t]}</option>
                  ))}
                </select>
                <input
                  type="text"
                  placeholder="Party / Artist name"
                  value={lParty}
                  onChange={(e) => setLParty(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-[#DDD2C0] bg-white text-sm text-[#1D2C47]"
                />
                <select
                  value={lStatus}
                  onChange={(e) => setLStatus(e.target.value as LegalStatus)}
                  className="px-3 py-2 rounded-xl border border-[#DDD2C0] bg-white text-sm text-[#1D2C47]"
                >
                  <option value="draft">Draft</option>
                  <option value="review">In Review</option>
                  <option value="signed">Signed</option>
                  <option value="expiring">Expiring</option>
                  <option value="archived">Archived</option>
                </select>
                <input
                  type="date"
                  value={lExpires}
                  onChange={(e) => setLExpires(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-[#DDD2C0] bg-white text-sm text-[#1D2C47]"
                />
                <select
                  value={lOwner}
                  onChange={(e) => setLOwner(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-[#DDD2C0] bg-white text-sm text-[#1D2C47]"
                >
                  <option value="">Owner (optional)</option>
                  {hosts.map((h) => (
                    <option key={h.id} value={h.id}>{h.name}</option>
                  ))}
                </select>
              </div>
              <textarea
                rows={2}
                placeholder="Key terms, split notes, or renewal reminders..."
                value={lSummary}
                onChange={(e) => setLSummary(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#DDD2C0] bg-white text-sm text-[#1D2C47]"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowLegForm(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#ECE5D8] text-[#1D2C47] cursor-pointer"
                >
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#1D2C47] text-white cursor-pointer">
                  Save Record
                </button>
              </div>
            </form>
          )}

          <div className="studio-card rounded-2xl overflow-hidden divide-y divide-[#EBE3D4]">
            {records.map((rec) => (
              <div key={rec.id} className="p-4 flex flex-wrap items-center justify-between gap-3 hover:bg-[#FAF7F2]">
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#697586]">
                    <span className="font-semibold text-[#B87D20]">{LEGAL_TYPES[rec.record_type]}</span>
                    {rec.party_name && <span>· {rec.party_name}</span>}
                    {rec.expires_date && <span>· Expires {rec.expires_date}</span>}
                  </div>
                  <p className="font-display text-sm font-bold text-[#1D2C47]">{rec.title}</p>
                  {rec.summary && <p className="text-xs text-[#697586]">{rec.summary}</p>}
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={rec.status}
                    onChange={async (e) => {
                      const updated = await studioApi.updateLegalRecord(
                        rec.id,
                        { status: e.target.value as LegalStatus },
                        token
                      );
                      setRecords((prev) => prev.map((x) => (x.id === rec.id ? updated : x)));
                    }}
                    className={`px-2 py-1 rounded-lg text-[11px] font-semibold capitalize cursor-pointer border-0 ${LEGAL_STATUS_STYLE[rec.status]}`}
                  >
                    <option value="draft" className="bg-white text-[#1D2C47]">draft</option>
                    <option value="review" className="bg-white text-[#1D2C47]">review</option>
                    <option value="signed" className="bg-white text-[#1D2C47]">signed</option>
                    <option value="expiring" className="bg-white text-[#1D2C47]">expiring</option>
                    <option value="archived" className="bg-white text-[#1D2C47]">archived</option>
                  </select>
                  <button
                    type="button"
                    onClick={async () => {
                      await studioApi.deleteLegalRecord(rec.id, token);
                      setRecords((prev) => prev.filter((x) => x.id !== rec.id));
                    }}
                    className="p-1.5 rounded-lg text-[#697586] hover:text-[#A32A14] hover:bg-[#FDF1EE] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
