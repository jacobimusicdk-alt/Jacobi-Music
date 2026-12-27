import crypto from 'node:crypto';
import { db } from './db.ts';
import type {
  CalendarItem,
  CalendarItemStatus,
  CalendarItemType,
  DepartmentId,
  DepartmentsSummary,
  FinanceCategory,
  FinanceEntry,
  FinanceKind,
  FinanceStatus,
  LegalRecord,
  LegalRecordType,
  LegalStatus,
  VideoFormat,
  VideoProject,
  VideoStatus,
} from '../src/types/studio.ts';

db.exec(`
  CREATE TABLE IF NOT EXISTS calendar_items (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    department TEXT NOT NULL CHECK(department IN ('editorial', 'music', 'production', 'video', 'marketing', 'calendar', 'finance', 'community')),
    item_type TEXT NOT NULL CHECK(item_type IN ('broadcast', 'release', 'video', 'campaign', 'deadline', 'meeting')),
    owner_host_id TEXT,
    scheduled_date TEXT NOT NULL,
    scheduled_time TEXT NOT NULL DEFAULT '20:00',
    status TEXT NOT NULL DEFAULT 'planned' CHECK(status IN ('planned', 'in_progress', 'ready', 'published')),
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS video_projects (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    format TEXT NOT NULL CHECK(format IN ('tv_show', 'reel', 'youtube', 'short', 'music_video', 'cover_art')),
    status TEXT NOT NULL DEFAULT 'idea' CHECK(status IN ('idea', 'filming', 'editing', 'review', 'ready', 'published')),
    owner_host_id TEXT,
    due_date TEXT,
    video_url TEXT NOT NULL DEFAULT '',
    thumbnail_url TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS finance_entries (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    kind TEXT NOT NULL CHECK(kind IN ('income', 'expense')),
    category TEXT NOT NULL CHECK(category IN ('sponsorship', 'royalties', 'streaming', 'production', 'marketing', 'software', 'talent', 'other')),
    amount_dkk REAL NOT NULL DEFAULT 0,
    entry_date TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'planned' CHECK(status IN ('planned', 'invoiced', 'paid')),
    counterparty TEXT NOT NULL DEFAULT '',
    owner_host_id TEXT,
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS legal_records (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    record_type TEXT NOT NULL CHECK(record_type IN ('artist_contract', 'master_rights', 'publishing', 'sponsorship', 'talent_release', 'nda')),
    party_name TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft', 'review', 'signed', 'expiring', 'archived')),
    effective_date TEXT,
    expires_date TEXT,
    owner_host_id TEXT,
    summary TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
`);

function addDaysIso(days: number): string {
  const d = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 10);
}

function seedIfEmpty(): void {
  const now = new Date().toISOString();

  const calCount = (db.prepare('SELECT COUNT(*) AS c FROM calendar_items').get() as { c: number }).c;
  if (calCount === 0) {
    const insertCal = db.prepare(`
      INSERT INTO calendar_items (
        id, title, department, item_type, owner_host_id, scheduled_date, scheduled_time, status, notes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const starters: Array<[string, DepartmentId, CalendarItemType, string, string, string, CalendarItemStatus, string]> = [
      [
        'Prime-Time Headlines — Studio A Live',
        'editorial',
        'broadcast',
        'host_lily',
        addDaysIso(0),
        '20:00',
        'ready',
        'Evening news rundown and artist spotlight led by Lily Cobi.',
      ],
      [
        'Top 100 Weekly Chart Rollover',
        'music',
        'broadcast',
        'host_zara',
        addDaysIso(2),
        '19:00',
        'planned',
        'Zara reviews chart momentum, new entries, and rising Nordic tracks.',
      ],
      [
        'Behind the Console: Zoouida Session',
        'video',
        'video',
        'host_maya',
        addDaysIso(3),
        '16:00',
        'in_progress',
        'Short studio reel and YouTube cut featuring Maya and Lukas Milo.',
      ],
      [
        'Zoouida Follow-Up Acoustic Version',
        'music',
        'release',
        'host_lukas',
        addDaysIso(5),
        '00:01',
        'planned',
        'Acoustic follow-up drop mastered by Troy for streaming and JM TV premiere.',
      ],
      [
        'Master Check & Broadcast Loudness Audit',
        'production',
        'deadline',
        'host_troy',
        addDaysIso(1),
        '14:00',
        'in_progress',
        'Verify -14 LUFS loudness across incoming rotation tracks before weekend air.',
      ],
      [
        'Monthly Creative Direction & Cover Art Review',
        'marketing',
        'meeting',
        'host_kenji',
        addDaysIso(4),
        '11:00',
        'planned',
        'Align cover art, stage styling, and video thumbnails across upcoming releases.',
      ],
      [
        'Q1 Sponsor & Royalty Reconciliation',
        'finance',
        'deadline',
        'host_lily',
        addDaysIso(6),
        '15:00',
        'planned',
        'Review production budget, streaming payouts, and active artist agreements.',
      ],
    ];
    for (const row of starters) {
      insertCal.run(`cal_${crypto.randomUUID()}`, row[0], row[1], row[2], row[3], row[4], row[5], row[6], row[7], now, now);
    }
  }

  const videoCount = (db.prepare('SELECT COUNT(*) AS c FROM video_projects').get() as { c: number }).c;
  if (videoCount === 0) {
    const insertVid = db.prepare(`
      INSERT INTO video_projects (
        id, title, format, status, owner_host_id, due_date, video_url, thumbnail_url, notes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const starters: Array<[string, VideoFormat, VideoStatus, string, string, string, string]> = [
      [
        'JM TV Studio A — Episode 01 Premiere',
        'tv_show',
        'ready',
        'host_lily',
        addDaysIso(0),
        '/assets/aistudio/Lily_-_profile_d3bf9314.png',
        'Main flagship studio broadcast with headlines, chart debut, and guest spot.',
      ],
      [
        'Lukas Milo — Zoouida Studio Reel',
        'reel',
        'editing',
        'host_maya',
        addDaysIso(2),
        '/assets/aistudio/1_6a86d6d5.png',
        '60-second vertical clip introducing debut single Zoouida with studio B-roll.',
      ],
      [
        'Inside the Mix with Troy Cobi',
        'youtube',
        'filming',
        'host_troy',
        addDaysIso(4),
        '/assets/aistudio/2_33b5cfa8.png',
        'Deep-dive console breakdown covering arrangement, drum pocket, and final master.',
      ],
      [
        'Zara’s Weekly Chart Radar',
        'short',
        'idea',
        'host_zara',
        addDaysIso(3),
        '/assets/aistudio/fd38e1cb-0acd-420a-a505-456866bf3d05_3a9e200f.png',
        'Fast 45-second breakdown of top 3 movers on Jacobi Music TV Top 100.',
      ],
      [
        'Studio A Broadcast Identity Pack & Cover Art',
        'cover_art',
        'review',
        'host_kenji',
        addDaysIso(1),
        '/assets/aistudio/Kenji-profil_7894753a.png',
        'Unified thumbnails, lower-third frames, and release cover templates.',
      ],
    ];
    for (const row of starters) {
      insertVid.run(`vid_${crypto.randomUUID()}`, row[0], row[1], row[2], row[3], row[4], '', row[5], row[6], now, now);
    }
  }

  const finCount = (db.prepare('SELECT COUNT(*) AS c FROM finance_entries').get() as { c: number }).c;
  if (finCount === 0) {
    const insertFin = db.prepare(`
      INSERT INTO finance_entries (
        id, title, kind, category, amount_dkk, entry_date, status, counterparty, owner_host_id, notes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const starters: Array<[string, FinanceKind, FinanceCategory, number, string, FinanceStatus, string, string, string]> = [
      [
        'Broadcast Hosting & Infrastructure',
        'expense',
        'software',
        2450,
        addDaysIso(-4),
        'paid',
        'Cloud & Media Hosting',
        'host_troy',
        'Monthly online TV streaming, storage, and domain infrastructure.',
      ],
      [
        'Studio A Lighting & Audio Maintenance',
        'expense',
        'production',
        4800,
        addDaysIso(-2),
        'paid',
        'Copenhagen Audio Supply',
        'host_kenji',
        'Microphone cables, acoustic panels, and camera lighting upkeep.',
      ],
      [
        'Streaming Royalties — Debut Catalog',
        'income',
        'streaming',
        6200,
        addDaysIso(5),
        'planned',
        'Digital Distribution',
        'host_zara',
        'Estimated monthly payout across catalog releases including Zoouida.',
      ],
      [
        'Local Music Gear Partner Sponsorship',
        'income',
        'sponsorship',
        12500,
        addDaysIso(7),
        'invoiced',
        'Nordic Sound Partner',
        'host_lily',
        'Featured on-air bumper sponsorship for Studio A evening broadcasts.',
      ],
    ];
    for (const row of starters) {
      insertFin.run(`fin_${crypto.randomUUID()}`, row[0], row[1], row[2], row[3], row[4], row[5], row[6], row[7], row[8], now, now);
    }
  }

  const legalCount = (db.prepare('SELECT COUNT(*) AS c FROM legal_records').get() as { c: number }).c;
  if (legalCount === 0) {
    const insertLeg = db.prepare(`
      INSERT INTO legal_records (
        id, title, record_type, party_name, status, effective_date, expires_date, owner_host_id, summary, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const starters: Array<[string, LegalRecordType, string, LegalStatus, string, string | null, string, string]> = [
      [
        'Lukas Milo — Single Release Agreement (Zoouida)',
        'artist_contract',
        'Lukas Milo / Jacobi Music',
        'signed',
        addDaysIso(-30),
        addDaysIso(335),
        'host_lukas',
        'Digital release rights and streaming distribution agreement for debut single Zoouida.',
      ],
      [
        'Studio A Broadcast Master Clearance Template',
        'master_rights',
        'Jacobi Music TV',
        'review',
        addDaysIso(0),
        null,
        'host_troy',
        'Standard clearance covering live rotation and clip archiving on JM TV.',
      ],
      [
        'Evening Broadcast Sponsorship Terms',
        'sponsorship',
        'Nordic Sound Partner',
        'signed',
        addDaysIso(-10),
        addDaysIso(20),
        'host_lily',
        'On-air sponsor mention schedule and logo placement rights.',
      ],
    ];
    for (const row of starters) {
      insertLeg.run(`leg_${crypto.randomUUID()}`, row[0], row[1], row[2], row[3], row[4], row[5], row[6], row[7], now, now);
    }
  }
}

seedIfEmpty();

function mapCalendarRow(r: Record<string, unknown>): CalendarItem {
  return {
    id: String(r.id),
    title: String(r.title),
    department: String(r.department) as DepartmentId,
    item_type: String(r.item_type) as CalendarItemType,
    owner_host_id: r.owner_host_id ? String(r.owner_host_id) : null,
    scheduled_date: String(r.scheduled_date),
    scheduled_time: String(r.scheduled_time || '20:00'),
    status: String(r.status) as CalendarItemStatus,
    notes: String(r.notes || ''),
    created_at: String(r.created_at),
    updated_at: String(r.updated_at),
  };
}

function mapVideoRow(r: Record<string, unknown>): VideoProject {
  return {
    id: String(r.id),
    title: String(r.title),
    format: String(r.format) as VideoFormat,
    status: String(r.status) as VideoStatus,
    owner_host_id: r.owner_host_id ? String(r.owner_host_id) : null,
    due_date: r.due_date ? String(r.due_date) : null,
    video_url: String(r.video_url || ''),
    thumbnail_url: String(r.thumbnail_url || ''),
    notes: String(r.notes || ''),
    created_at: String(r.created_at),
    updated_at: String(r.updated_at),
  };
}

function mapFinanceRow(r: Record<string, unknown>): FinanceEntry {
  return {
    id: String(r.id),
    title: String(r.title),
    kind: String(r.kind) as FinanceKind,
    category: String(r.category) as FinanceCategory,
    amount_dkk: Number(r.amount_dkk || 0),
    entry_date: String(r.entry_date),
    status: String(r.status) as FinanceStatus,
    counterparty: String(r.counterparty || ''),
    owner_host_id: r.owner_host_id ? String(r.owner_host_id) : null,
    notes: String(r.notes || ''),
    created_at: String(r.created_at),
    updated_at: String(r.updated_at),
  };
}

function mapLegalRow(r: Record<string, unknown>): LegalRecord {
  return {
    id: String(r.id),
    title: String(r.title),
    record_type: String(r.record_type) as LegalRecordType,
    party_name: String(r.party_name || ''),
    status: String(r.status) as LegalStatus,
    effective_date: r.effective_date ? String(r.effective_date) : null,
    expires_date: r.expires_date ? String(r.expires_date) : null,
    owner_host_id: r.owner_host_id ? String(r.owner_host_id) : null,
    summary: String(r.summary || ''),
    created_at: String(r.created_at),
    updated_at: String(r.updated_at),
  };
}

// --- Summary ---
export function getDepartmentsSummary(): DepartmentsSummary {
  const count = (sql: string, ...args: unknown[]): number => {
    try {
      const row = db.prepare(sql).get(...args) as { c?: number } | undefined;
      return Number(row?.c ?? 0);
    } catch {
      return 0;
    }
  };
  const sum = (sql: string, ...args: unknown[]): number => {
    try {
      const row = db.prepare(sql).get(...args) as { s?: number } | undefined;
      return Number(row?.s ?? 0);
    } catch {
      return 0;
    }
  };

  const today = new Date().toISOString().slice(0, 10);
  const weekAhead = addDaysIso(7);
  const thirtyAhead = addDaysIso(30);

  const income = sum("SELECT COALESCE(SUM(amount_dkk), 0) AS s FROM finance_entries WHERE kind = 'income'");
  const expense = sum("SELECT COALESCE(SUM(amount_dkk), 0) AS s FROM finance_entries WHERE kind = 'expense'");

  return {
    editorial: {
      posts_total: count('SELECT COUNT(*) AS c FROM posts'),
      posts_published: count("SELECT COUNT(*) AS c FROM posts WHERE status = 'published'"),
      news_inbox: count("SELECT COUNT(*) AS c FROM news_items WHERE status = 'inbox'"),
    },
    music: {
      tracks_total: count('SELECT COUNT(*) AS c FROM tracks'),
      total_votes: sum('SELECT COALESCE(SUM(votes), 0) AS s FROM tracks'),
    },
    production: {
      shows_total: count('SELECT COUNT(*) AS c FROM shows'),
      segments_total: count('SELECT COUNT(*) AS c FROM segments'),
      workflows_enabled: count('SELECT COUNT(*) AS c FROM workflows WHERE enabled = 1'),
      hosts_total: count('SELECT COUNT(*) AS c FROM hosts'),
    },
    video: {
      total: count('SELECT COUNT(*) AS c FROM video_projects'),
      in_production: count("SELECT COUNT(*) AS c FROM video_projects WHERE status IN ('filming', 'editing', 'review')"),
      ready: count("SELECT COUNT(*) AS c FROM video_projects WHERE status = 'ready'"),
      published: count("SELECT COUNT(*) AS c FROM video_projects WHERE status = 'published'"),
    },
    marketing: {
      campaigns_active: count("SELECT COUNT(*) AS c FROM marketing_campaigns WHERE status = 'active'"),
      scheduled_posts: count("SELECT COUNT(*) AS c FROM social_posts WHERE status = 'scheduled'"),
    },
    calendar: {
      total: count('SELECT COUNT(*) AS c FROM calendar_items'),
      upcoming_7d: count(
        "SELECT COUNT(*) AS c FROM calendar_items WHERE scheduled_date >= ? AND scheduled_date <= ? AND status != 'published'",
        today,
        weekAhead
      ),
      ready: count("SELECT COUNT(*) AS c FROM calendar_items WHERE status = 'ready'"),
    },
    finance: {
      income_dkk: income,
      expense_dkk: expense,
      net_dkk: income - expense,
      legal_total: count('SELECT COUNT(*) AS c FROM legal_records'),
      legal_expiring: count(
        "SELECT COUNT(*) AS c FROM legal_records WHERE status = 'expiring' OR (expires_date IS NOT NULL AND expires_date <= ? AND status = 'signed')",
        thirtyAhead
      ),
    },
    community: {
      users_total: count('SELECT COUNT(*) AS c FROM users'),
      chat_messages_total: count('SELECT COUNT(*) AS c FROM chat_messages'),
    },
  };
}

// --- Calendar CRUD ---
export function listCalendarItems(department?: string): CalendarItem[] {
  const validDepts = ['editorial', 'music', 'production', 'video', 'marketing', 'calendar', 'finance', 'community'];
  const rows =
    department && validDepts.includes(department)
      ? (db
          .prepare('SELECT * FROM calendar_items WHERE department = ? ORDER BY scheduled_date ASC, scheduled_time ASC')
          .all(department) as Record<string, unknown>[])
      : (db
          .prepare('SELECT * FROM calendar_items ORDER BY scheduled_date ASC, scheduled_time ASC')
          .all() as Record<string, unknown>[]);
  return rows.map(mapCalendarRow);
}

export function createCalendarItem(data: {
  title: string;
  department: DepartmentId;
  item_type: CalendarItemType;
  owner_host_id?: string | null;
  scheduled_date: string;
  scheduled_time?: string;
  status?: CalendarItemStatus;
  notes?: string;
}): CalendarItem {
  const id = `cal_${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO calendar_items (
      id, title, department, item_type, owner_host_id, scheduled_date, scheduled_time, status, notes, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    data.title,
    data.department,
    data.item_type,
    data.owner_host_id || null,
    data.scheduled_date,
    data.scheduled_time || '20:00',
    data.status || 'planned',
    data.notes || '',
    now,
    now
  );
  return mapCalendarRow(db.prepare('SELECT * FROM calendar_items WHERE id = ?').get(id) as Record<string, unknown>);
}

export function updateCalendarItem(id: string, patch: Partial<Omit<CalendarItem, 'id' | 'created_at' | 'updated_at'>>): CalendarItem | null {
  const existing = db.prepare('SELECT * FROM calendar_items WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!existing) return null;
  const cur = mapCalendarRow(existing);
  const now = new Date().toISOString();
  db.prepare(`
    UPDATE calendar_items
    SET title = ?, department = ?, item_type = ?, owner_host_id = ?, scheduled_date = ?, scheduled_time = ?, status = ?, notes = ?, updated_at = ?
    WHERE id = ?
  `).run(
    patch.title ?? cur.title,
    patch.department ?? cur.department,
    patch.item_type ?? cur.item_type,
    patch.owner_host_id !== undefined ? patch.owner_host_id : cur.owner_host_id,
    patch.scheduled_date ?? cur.scheduled_date,
    patch.scheduled_time ?? cur.scheduled_time,
    patch.status ?? cur.status,
    patch.notes ?? cur.notes,
    now,
    id
  );
  return mapCalendarRow(db.prepare('SELECT * FROM calendar_items WHERE id = ?').get(id) as Record<string, unknown>);
}

export function deleteCalendarItem(id: string): boolean {
  return db.prepare('DELETE FROM calendar_items WHERE id = ?').run(id).changes > 0;
}

// --- Video Projects CRUD ---
export function listVideoProjects(): VideoProject[] {
  const rows = db
    .prepare(`SELECT * FROM video_projects ORDER BY COALESCE(due_date, '9999-12-31') ASC, updated_at DESC`)
    .all() as Record<string, unknown>[];
  return rows.map(mapVideoRow);
}

export function createVideoProject(data: {
  title: string;
  format: VideoFormat;
  status?: VideoStatus;
  owner_host_id?: string | null;
  due_date?: string | null;
  video_url?: string;
  thumbnail_url?: string;
  notes?: string;
}): VideoProject {
  const id = `vid_${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO video_projects (
      id, title, format, status, owner_host_id, due_date, video_url, thumbnail_url, notes, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    data.title,
    data.format,
    data.status || 'idea',
    data.owner_host_id || null,
    data.due_date || null,
    data.video_url || '',
    data.thumbnail_url || '',
    data.notes || '',
    now,
    now
  );
  return mapVideoRow(db.prepare('SELECT * FROM video_projects WHERE id = ?').get(id) as Record<string, unknown>);
}

export function updateVideoProject(id: string, patch: Partial<Omit<VideoProject, 'id' | 'created_at' | 'updated_at'>>): VideoProject | null {
  const existing = db.prepare('SELECT * FROM video_projects WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!existing) return null;
  const cur = mapVideoRow(existing);
  const now = new Date().toISOString();
  db.prepare(`
    UPDATE video_projects
    SET title = ?, format = ?, status = ?, owner_host_id = ?, due_date = ?, video_url = ?, thumbnail_url = ?, notes = ?, updated_at = ?
    WHERE id = ?
  `).run(
    patch.title ?? cur.title,
    patch.format ?? cur.format,
    patch.status ?? cur.status,
    patch.owner_host_id !== undefined ? patch.owner_host_id : cur.owner_host_id,
    patch.due_date !== undefined ? patch.due_date : cur.due_date,
    patch.video_url ?? cur.video_url,
    patch.thumbnail_url ?? cur.thumbnail_url,
    patch.notes ?? cur.notes,
    now,
    id
  );
  return mapVideoRow(db.prepare('SELECT * FROM video_projects WHERE id = ?').get(id) as Record<string, unknown>);
}

export function deleteVideoProject(id: string): boolean {
  return db.prepare('DELETE FROM video_projects WHERE id = ?').run(id).changes > 0;
}

// --- Finance Entries CRUD ---
export function listFinanceEntries(): FinanceEntry[] {
  const rows = db
    .prepare('SELECT * FROM finance_entries ORDER BY entry_date DESC, created_at DESC')
    .all() as Record<string, unknown>[];
  return rows.map(mapFinanceRow);
}

export function createFinanceEntry(data: {
  title: string;
  kind: FinanceKind;
  category: FinanceCategory;
  amount_dkk: number;
  entry_date: string;
  status?: FinanceStatus;
  counterparty?: string;
  owner_host_id?: string | null;
  notes?: string;
}): FinanceEntry {
  const id = `fin_${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO finance_entries (
      id, title, kind, category, amount_dkk, entry_date, status, counterparty, owner_host_id, notes, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    data.title,
    data.kind,
    data.category,
    Math.max(0, Number(data.amount_dkk || 0)),
    data.entry_date,
    data.status || 'planned',
    data.counterparty || '',
    data.owner_host_id || null,
    data.notes || '',
    now,
    now
  );
  return mapFinanceRow(db.prepare('SELECT * FROM finance_entries WHERE id = ?').get(id) as Record<string, unknown>);
}

export function updateFinanceEntry(id: string, patch: Partial<Omit<FinanceEntry, 'id' | 'created_at' | 'updated_at'>>): FinanceEntry | null {
  const existing = db.prepare('SELECT * FROM finance_entries WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!existing) return null;
  const cur = mapFinanceRow(existing);
  const now = new Date().toISOString();
  db.prepare(`
    UPDATE finance_entries
    SET title = ?, kind = ?, category = ?, amount_dkk = ?, entry_date = ?, status = ?, counterparty = ?, owner_host_id = ?, notes = ?, updated_at = ?
    WHERE id = ?
  `).run(
    patch.title ?? cur.title,
    patch.kind ?? cur.kind,
    patch.category ?? cur.category,
    patch.amount_dkk !== undefined ? Math.max(0, Number(patch.amount_dkk)) : cur.amount_dkk,
    patch.entry_date ?? cur.entry_date,
    patch.status ?? cur.status,
    patch.counterparty ?? cur.counterparty,
    patch.owner_host_id !== undefined ? patch.owner_host_id : cur.owner_host_id,
    patch.notes ?? cur.notes,
    now,
    id
  );
  return mapFinanceRow(db.prepare('SELECT * FROM finance_entries WHERE id = ?').get(id) as Record<string, unknown>);
}

export function deleteFinanceEntry(id: string): boolean {
  return db.prepare('DELETE FROM finance_entries WHERE id = ?').run(id).changes > 0;
}

// --- Legal Records CRUD ---
export function listLegalRecords(): LegalRecord[] {
  const rows = db
    .prepare(`SELECT * FROM legal_records ORDER BY COALESCE(expires_date, '9999-12-31') ASC, updated_at DESC`)
    .all() as Record<string, unknown>[];
  return rows.map(mapLegalRow);
}

export function createLegalRecord(data: {
  title: string;
  record_type: LegalRecordType;
  party_name?: string;
  status?: LegalStatus;
  effective_date?: string | null;
  expires_date?: string | null;
  owner_host_id?: string | null;
  summary?: string;
}): LegalRecord {
  const id = `leg_${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO legal_records (
      id, title, record_type, party_name, status, effective_date, expires_date, owner_host_id, summary, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    data.title,
    data.record_type,
    data.party_name || '',
    data.status || 'draft',
    data.effective_date || null,
    data.expires_date || null,
    data.owner_host_id || null,
    data.summary || '',
    now,
    now
  );
  return mapLegalRow(db.prepare('SELECT * FROM legal_records WHERE id = ?').get(id) as Record<string, unknown>);
}

export function updateLegalRecord(id: string, patch: Partial<Omit<LegalRecord, 'id' | 'created_at' | 'updated_at'>>): LegalRecord | null {
  const existing = db.prepare('SELECT * FROM legal_records WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!existing) return null;
  const cur = mapLegalRow(existing);
  const now = new Date().toISOString();
  db.prepare(`
    UPDATE legal_records
    SET title = ?, record_type = ?, party_name = ?, status = ?, effective_date = ?, expires_date = ?, owner_host_id = ?, summary = ?, updated_at = ?
    WHERE id = ?
  `).run(
    patch.title ?? cur.title,
    patch.record_type ?? cur.record_type,
    patch.party_name ?? cur.party_name,
    patch.status ?? cur.status,
    patch.effective_date !== undefined ? patch.effective_date : cur.effective_date,
    patch.expires_date !== undefined ? patch.expires_date : cur.expires_date,
    patch.owner_host_id !== undefined ? patch.owner_host_id : cur.owner_host_id,
    patch.summary ?? cur.summary,
    now,
    id
  );
  return mapLegalRow(db.prepare('SELECT * FROM legal_records WHERE id = ?').get(id) as Record<string, unknown>);
}

export function deleteLegalRecord(id: string): boolean {
  return db.prepare('DELETE FROM legal_records WHERE id = ?').run(id).changes > 0;
}
