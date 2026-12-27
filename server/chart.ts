import type {
  ChartEntry,
  ChartResponse,
  ChartWeekSummary,
  Track,
  TrackDetailResponse,
  TrackRankHistoryItem,
} from '../src/types/studio.ts';
import {
  db,
  getAllSegments,
  getAllTracks,
  getIsoWeekId,
  getLiveState,
  getTrackById,
  reorderTrackSegmentsByVotes,
} from './db.ts';
import { broadcastEvent } from './sse.ts';

// ---------------------------------------------------------------------------
// In-Memory Sliding Window Rate Limiter (per userId & per IP)
// ---------------------------------------------------------------------------
const USER_RATE_LIMIT = 20; // max vote toggles per minute per user
const IP_RATE_LIMIT = 40; // max vote toggles per minute per IP
const WINDOW_MS = 60_000;

const userBuckets = new Map<string, number[]>();
const ipBuckets = new Map<string, number[]>();

function pruneAndRecord(map: Map<string, number[]>, key: string, maxRequests: number): boolean {
  const now = Date.now();
  const existing = map.get(key) ?? [];
  const active = existing.filter((ts) => now - ts < WINDOW_MS);
  if (active.length >= maxRequests) {
    map.set(key, active);
    return false;
  }
  active.push(now);
  map.set(key, active);
  return true;
}

export function checkVoteRateLimit(userId: string, ip: string): { ok: boolean; retryAfterSec?: number } {
  // Opportunistic cleanup to keep memory bounded
  if (userBuckets.size > 5000) {
    const now = Date.now();
    for (const [k, list] of userBuckets) {
      if (list.every((ts) => now - ts >= WINDOW_MS)) userBuckets.delete(k);
    }
  }
  if (ipBuckets.size > 5000) {
    const now = Date.now();
    for (const [k, list] of ipBuckets) {
      if (list.every((ts) => now - ts >= WINDOW_MS)) ipBuckets.delete(k);
    }
  }

  if (!pruneAndRecord(userBuckets, userId, USER_RATE_LIMIT)) {
    return { ok: false, retryAfterSec: 60 };
  }
  if (ip && !pruneAndRecord(ipBuckets, ip, IP_RATE_LIMIT)) {
    return { ok: false, retryAfterSec: 60 };
  }
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
export function getAvailableChartWeeks(): ChartWeekSummary[] {
  const rows = db
    .prepare('SELECT * FROM chart_weeks ORDER BY week_id DESC LIMIT 52')
    .all() as Record<string, unknown>[];
  return rows.map((r) => ({
    week_id: String(r.week_id),
    computed_at: String(r.computed_at),
    total_tracks: Number(r.total_tracks ?? 0),
    total_votes: Number(r.total_votes ?? 0),
    leader_title: String(r.leader_title ?? ''),
    leader_artist: String(r.leader_artist ?? ''),
    source:
      r.source === 'scheduled' || r.source === 'seeded' ? r.source : 'manual',
  }));
}

export function getVotedTrackIdsForUser(userId: string | null | undefined): string[] {
  if (!userId) return [];
  const rows = db
    .prepare('SELECT track_id FROM track_votes WHERE user_id = ?')
    .all(userId) as Array<{ track_id: string }>;
  return rows.map((r) => r.track_id);
}

export function getTrackBySlug(slug: string): Track | null {
  const all = getAllTracks();
  return all.find((t) => t.slug === slug) ?? null;
}

// ---------------------------------------------------------------------------
// Server-Validated Atomic Vote (composite key: {userId}_{trackId})
// ---------------------------------------------------------------------------
export interface VoteResult {
  action: 'voted' | 'unvoted';
  vote_id: string;
  track: Track;
  voted_track_ids: string[];
  tracks: Track[];
}

export function castOrToggleTrackVote(params: {
  userId: string;
  trackId: string;
}): VoteResult | null {
  const { userId, trackId } = params;
  const track = getTrackById(trackId);
  if (!track) return null;

  const voteId = `${userId}_${trackId}`;
  const weekId = getIsoWeekId(new Date());
  const ts = new Date().toISOString();

  const tx = db.transaction((): 'voted' | 'unvoted' => {
    const existingVote = db
      .prepare('SELECT id FROM track_votes WHERE id = ? OR (user_id = ? AND track_id = ?)')
      .get(voteId, userId, trackId) as { id: string } | undefined;

    if (existingVote) {
      db.prepare('DELETE FROM track_votes WHERE id = ?').run(existingVote.id);
      db.prepare(`
        UPDATE tracks
        SET votes = CASE WHEN votes > 0 THEN votes - 1 ELSE 0 END,
            score = (CASE WHEN votes > 0 THEN votes - 1 ELSE 0 END) * 10
        WHERE id = ?
      `).run(trackId);
      return 'unvoted';
    }

    db.prepare(`
      INSERT INTO track_votes (id, user_id, track_id, week_id, created_at)
      VALUES (?, ?, ?, ?, ?)
    `).run(voteId, userId, trackId, weekId, ts);

    db.prepare(`
      UPDATE tracks
      SET votes = votes + 1,
          score = (votes + 1) * 10
      WHERE id = ?
    `).run(trackId);

    return 'voted';
  });

  const action = tx();

  // Keep live studio rundown & SSE subscribers synced
  const live = getLiveState();
  if (live.active_show_id) {
    reorderTrackSegmentsByVotes(live.active_show_id);
  }
  const tracks = getAllTracks();
  const segments = getAllSegments();
  const updatedTrack = getTrackById(trackId)!;

  broadcastEvent('tracks:changed', tracks);
  broadcastEvent('segments:changed', segments);
  broadcastEvent('vote:updated', {
    track_id: trackId,
    votes: updatedTrack.votes,
    action,
  });

  return {
    action,
    vote_id: voteId,
    track: updatedTrack,
    voted_track_ids: getVotedTrackIdsForUser(userId),
    tracks,
  };
}

// ---------------------------------------------------------------------------
// Chart Queries (Live Top 100 or Historical ISO Week)
// ---------------------------------------------------------------------------
export function getChartSnapshot(options?: {
  week?: string;
  genre?: string;
  search?: string;
  limit?: number;
  viewerUid?: string | null;
}): ChartResponse {
  const currentWeekId = getIsoWeekId(new Date());
  const availableWeeks = getAvailableChartWeeks();
  const requestedWeek = options?.week?.trim() || 'live';
  const safeLimit = Math.min(Math.max(Number(options?.limit) || 100, 1), 100);
  const genreFilter = options?.genre?.trim() || '';
  const searchQuery = options?.search?.trim().toLowerCase() || '';

  const allTracks = getAllTracks();
  const genreSet = new Set<string>();
  for (const t of allTracks) {
    if (t.genre) genreSet.add(t.genre);
  }
  const genres = Array.from(genreSet).sort((a, b) => a.localeCompare(b));
  const trackMap = new Map<string, Track>(allTracks.map((t) => [t.id, t]));

  let entries: ChartEntry[] = [];
  let effectiveWeekId = currentWeekId;
  let computedAt: string | null = null;

  const isHistorical =
    requestedWeek !== 'live' &&
    /^[0-9]{4}-W[0-5][0-9]$/.test(requestedWeek) &&
    availableWeeks.some((w) => w.week_id === requestedWeek);

  if (isHistorical) {
    effectiveWeekId = requestedWeek;
    const weekMeta = availableWeeks.find((w) => w.week_id === requestedWeek);
    computedAt = weekMeta?.computed_at ?? null;

    const rows = db
      .prepare('SELECT * FROM chart_week_entries WHERE week_id = ? ORDER BY rank ASC')
      .all(requestedWeek) as Record<string, unknown>[];

    entries = rows
      .map((r): ChartEntry | null => {
        const track = trackMap.get(String(r.track_id));
        if (!track) return null;
        const rank = Number(r.rank);
        const prevRank =
          r.prev_rank === null || r.prev_rank === undefined ? null : Number(r.prev_rank);
        const peakRank = Number(r.peak_rank ?? rank);
        const weeksOnChart = Number(r.weeks_on_chart ?? 1);
        const votes = Number(r.votes_count ?? track.votes);
        const score = Number(r.score ?? votes * 10);
        return {
          rank,
          prev_rank: prevRank,
          peak_rank: peakRank,
          weeks_on_chart: weeksOnChart,
          votes,
          score,
          movement: prevRank !== null ? prevRank - rank : null,
          track,
        };
      })
      .filter((e): e is ChartEntry => e !== null);
  } else {
    // Live ranking directly computed from authoritative tracks table
    const rankedTracks = [...allTracks].sort(
      (a, b) => b.votes - a.votes || b.score - a.score || a.created_at.localeCompare(b.created_at)
    );
    computedAt = availableWeeks.find((w) => w.week_id === currentWeekId)?.computed_at ?? null;
    entries = rankedTracks.map((track, idx) => {
      const rank = idx + 1;
      const prevRank = track.prev_rank;
      const peakRank = track.peak_rank ? Math.min(track.peak_rank, rank) : rank;
      return {
        rank,
        prev_rank: prevRank,
        peak_rank: peakRank,
        weeks_on_chart: Math.max(1, track.weeks_on_chart || 1),
        votes: track.votes,
        score: track.votes * 10,
        movement: prevRank !== null ? prevRank - rank : null,
        track,
      };
    });
  }

  const totalTracks = entries.length;

  if (genreFilter && genreFilter.toLowerCase() !== 'all') {
    entries = entries.filter((e) => e.track.genre.toLowerCase() === genreFilter.toLowerCase());
  }

  if (searchQuery) {
    entries = entries.filter(
      (e) =>
        e.track.title.toLowerCase().includes(searchQuery) ||
        e.track.artist.toLowerCase().includes(searchQuery) ||
        e.track.genre.toLowerCase().includes(searchQuery)
    );
  }

  return {
    week_id: effectiveWeekId,
    current_week_id: currentWeekId,
    computed_at: computedAt,
    total_tracks: totalTracks,
    genres,
    available_weeks: availableWeeks,
    entries: entries.slice(0, safeLimit),
    voted_track_ids: getVotedTrackIdsForUser(options?.viewerUid),
  };
}

export function getTrackDetailBySlug(
  slug: string,
  viewerUid?: string | null
): TrackDetailResponse | null {
  const track = getTrackBySlug(slug);
  if (!track) return null;

  const liveChart = getChartSnapshot({ limit: 100, viewerUid });
  const liveEntry = liveChart.entries.find((e) => e.track.id === track.id) ?? null;

  const historyRows = db
    .prepare(
      'SELECT * FROM chart_week_entries WHERE track_id = ? ORDER BY week_id DESC LIMIT 24'
    )
    .all(track.id) as Record<string, unknown>[];

  const history: TrackRankHistoryItem[] = historyRows.map((r) => ({
    week_id: String(r.week_id),
    rank: Number(r.rank),
    prev_rank: r.prev_rank === null || r.prev_rank === undefined ? null : Number(r.prev_rank),
    peak_rank: Number(r.peak_rank ?? r.rank),
    weeks_on_chart: Number(r.weeks_on_chart ?? 1),
    votes_count: Number(r.votes_count ?? 0),
    score: Number(r.score ?? 0),
    computed_at: String(r.computed_at),
  }));

  const relatedTracks = liveChart.entries
    .filter((e) => e.track.id !== track.id)
    .sort((a, b) => {
      const sameGenreA = a.track.genre === track.genre ? 1 : 0;
      const sameGenreB = b.track.genre === track.genre ? 1 : 0;
      return sameGenreB - sameGenreA || a.rank - b.rank;
    })
    .slice(0, 5)
    .map((e) => e.track);

  return {
    track,
    current_week_id: liveChart.current_week_id,
    rank: liveEntry?.rank ?? track.rank,
    prev_rank: liveEntry?.prev_rank ?? track.prev_rank,
    peak_rank: liveEntry?.peak_rank ?? track.peak_rank,
    weeks_on_chart: liveEntry?.weeks_on_chart ?? track.weeks_on_chart,
    votes: track.votes,
    score: track.votes * 10,
    has_voted: liveChart.voted_track_ids.includes(track.id),
    history,
    related_tracks: relatedTracks,
  };
}

// ---------------------------------------------------------------------------
// Weekly Chart Rollover Engine (Computes rank / prev_rank / peak_rank / weeks_on_chart)
// ---------------------------------------------------------------------------
export function computeWeeklyChartRollover(options?: {
  targetWeekId?: string;
  source?: 'scheduled' | 'manual';
}): { week_id: string; computed_at: string; total_tracks: number; total_votes: number } {
  const weekId = options?.targetWeekId || getIsoWeekId(new Date());
  const source = options?.source ?? 'manual';
  const ts = new Date().toISOString();

  const result = db.transaction(() => {
    const ordered = db
      .prepare('SELECT * FROM tracks ORDER BY votes DESC, score DESC, created_at ASC')
      .all() as Record<string, unknown>[];

    const totalVotes = ordered.reduce((sum, r) => sum + Number(r.votes ?? 0), 0);
    const leaderTitle = ordered[0] ? String(ordered[0].title) : '';
    const leaderArtist = ordered[0] ? String(ordered[0].artist) : '';

    // Check whether this exact week was already rolled over so re-runs stay idempotent
    const existingWeek = db
      .prepare('SELECT week_id FROM chart_weeks WHERE week_id = ?')
      .get(weekId) as { week_id: string } | undefined;

    db.prepare(`
      INSERT INTO chart_weeks (
        week_id, computed_at, total_tracks, total_votes, leader_title, leader_artist, source
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(week_id) DO UPDATE SET
        computed_at = excluded.computed_at,
        total_tracks = excluded.total_tracks,
        total_votes = excluded.total_votes,
        leader_title = excluded.leader_title,
        leader_artist = excluded.leader_artist,
        source = excluded.source
    `).run(weekId, ts, ordered.length, totalVotes, leaderTitle, leaderArtist, source);

    const updateTrack = db.prepare(`
      UPDATE tracks
      SET rank = ?, prev_rank = ?, peak_rank = ?, weeks_on_chart = ?, score = ?
      WHERE id = ?
    `);
    const upsertEntry = db.prepare(`
      INSERT INTO chart_week_entries (
        week_id, track_id, rank, prev_rank, peak_rank, weeks_on_chart, votes_count, score, computed_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(week_id, track_id) DO UPDATE SET
        rank = excluded.rank,
        prev_rank = excluded.prev_rank,
        peak_rank = excluded.peak_rank,
        weeks_on_chart = excluded.weeks_on_chart,
        votes_count = excluded.votes_count,
        score = excluded.score,
        computed_at = excluded.computed_at
    `);

    ordered.forEach((r, idx) => {
      const id = String(r.id);
      const newRank = idx + 1;
      const oldRank = r.rank === null || r.rank === undefined ? null : Number(r.rank);
      const oldPrevRank =
        r.prev_rank === null || r.prev_rank === undefined ? null : Number(r.prev_rank);
      const prevRank = existingWeek ? oldPrevRank : oldRank;
      const oldPeak = r.peak_rank === null || r.peak_rank === undefined ? newRank : Number(r.peak_rank);
      const peakRank = Math.min(oldPeak, newRank);
      const oldWeeks = Math.max(0, Number(r.weeks_on_chart ?? 0));
      const weeksOnChart = existingWeek ? Math.max(1, oldWeeks) : oldWeeks + 1;
      const votes = Number(r.votes ?? 0);
      const score = votes * 10;

      updateTrack.run(newRank, prevRank, peakRank, weeksOnChart, score, id);
      upsertEntry.run(weekId, id, newRank, prevRank, peakRank, weeksOnChart, votes, score, ts);
    });

    return {
      week_id: weekId,
      computed_at: ts,
      total_tracks: ordered.length,
      total_votes: totalVotes,
    };
  })();

  broadcastEvent('tracks:changed', getAllTracks());
  return result;
}

// ---------------------------------------------------------------------------
// Automatic Weekly Scheduler (runs Monday 02:00 UTC if not yet computed)
// ---------------------------------------------------------------------------
let schedulerStarted = false;

export function startWeeklyChartScheduler(): void {
  if (schedulerStarted) return;
  schedulerStarted = true;

  const tick = () => {
    try {
      const now = new Date();
      const dayUtc = now.getUTCDay(); // 1 = Monday
      const hourUtc = now.getUTCHours();
      if (dayUtc !== 1 || hourUtc < 2) return;

      const currentWeek = getIsoWeekId(now);
      const existing = db
        .prepare("SELECT week_id FROM chart_weeks WHERE week_id = ? AND source = 'scheduled'")
        .get(currentWeek);
      if (existing) return;

      const summary = computeWeeklyChartRollover({ targetWeekId: currentWeek, source: 'scheduled' });
      console.log(
        `[chart] Weekly rollover complete for ${summary.week_id} (${summary.total_tracks} tracks, ${summary.total_votes} votes)`
      );
    } catch (err) {
      console.error('[chart] Weekly rollover scheduler error:', err);
    }
  };

  // Check every 30 minutes
  const timer = setInterval(tick, 30 * 60 * 1000);
  timer.unref?.();
}
