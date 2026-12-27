/**
 * Security Rules Specification & Dirty Dozen Verification Matrix
 * for Jacobi Music TV (chart_tracks, chart_votes, pulse_messages, blog_hosts, news_articles, admins).
 */

export interface SecurityTestCase {
  id: string;
  name: string;
  collection:
    | 'chart_tracks'
    | 'chart_votes'
    | 'pulse_messages'
    | 'blog_hosts'
    | 'news_articles'
    | 'admins';
  operation: 'create' | 'update' | 'delete' | 'get' | 'list';
  expected: 'PERMISSION_DENIED' | 'ALLOWED';
  rationale: string;
}

export const DIRTY_DOZEN_SECURITY_CASES: SecurityTestCase[] = [
  {
    id: 'DD-01',
    name: 'Vote or score stuffing on chart_tracks creation',
    collection: 'chart_tracks',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'Create restricts votesThisWeek to 0 or 1 (with atomic vote doc) and exact score.',
  },
  {
    id: 'DD-02',
    name: 'Orphaned weekly vote increment without atomic chart_votes doc',
    collection: 'chart_tracks',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    rationale: 'Vote action requires existsAfter(chart_votes/{weekId}_{trackId}_{uid}).',
  },
  {
    id: 'DD-03',
    name: 'Inflated score delta during weeklyPlays update',
    collection: 'chart_tracks',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    rationale: 'Play action strictly requires weeklyPlays + 1 and score + 2.',
  },
  {
    id: 'DD-04',
    name: 'Non-admin archiving track or modifying streaming URLs',
    collection: 'chart_tracks',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    rationale: 'Metadata editing and archiving require isAdmin().',
  },
  {
    id: 'DD-05',
    name: 'Non-deterministic weekly vote ID bypassing weekly anti-fraud guard',
    collection: 'chart_votes',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'Create enforces voteId == weekId + "_" + trackId + "_" + request.auth.uid.',
  },
  {
    id: 'DD-06',
    name: 'Cross-user vote listing in chart_votes',
    collection: 'chart_votes',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    rationale: 'allow list requires isSignedIn() && existing().userId == request.auth.uid.',
  },
  {
    id: 'DD-07',
    name: 'Backstage Pulse authorUid spoofing',
    collection: 'pulse_messages',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'isValidPulseMessage enforces authorUid == request.auth.uid.',
  },
  {
    id: 'DD-08',
    name: 'Non-admin deleting another user Backstage Pulse message',
    collection: 'pulse_messages',
    operation: 'delete',
    expected: 'PERMISSION_DENIED',
    rationale: 'allow delete requires authorUid == request.auth.uid || isAdmin().',
  },
  {
    id: 'DD-09',
    name: 'Non-admin marking song request as played',
    collection: 'pulse_messages',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    rationale: 'Updating pulse_messages.status requires isAdmin().',
  },
  {
    id: 'DD-10',
    name: 'Non-admin publishing news article or reading drafts',
    collection: 'news_articles',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'news_articles writes and draft reads strictly require isAdmin().',
  },
  {
    id: 'DD-11',
    name: 'Shadow field injection or oversized message text',
    collection: 'pulse_messages',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'hasOnly([...]) and text.size() <= 400 reject ghost/oversized fields.',
  },
  {
    id: 'DD-12',
    name: 'Unverified admin email spoof or forged createdAt timestamp',
    collection: 'chart_tracks',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'isAdmin() requires email_verified == true; create checks createdAt == request.time.',
  },
];
