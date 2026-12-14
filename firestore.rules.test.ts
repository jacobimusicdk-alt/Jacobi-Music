/**
 * Security Rules Specification & Dirty Dozen Verification Matrix
 * for Jacobi Music TV (chart_tracks, chart_votes, blog_hosts, news_articles, admins).
 */

export interface SecurityTestCase {
  id: string;
  name: string;
  collection: 'chart_tracks' | 'chart_votes' | 'blog_hosts' | 'news_articles' | 'admins';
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
    name: 'Inflated score delta during weeklyPlays update (+500 instead of +2)',
    collection: 'chart_tracks',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    rationale: 'Play action strictly requires weeklyPlays + 1 and score + 2.',
  },
  {
    id: 'DD-04',
    name: 'Identity spoofing on chart track submission',
    collection: 'chart_tracks',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'Create enforces submittedByUid == request.auth.uid.',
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
    name: 'Non-admin attempting to publish news article',
    collection: 'news_articles',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'news_articles write operations strictly require isAdmin().',
  },
  {
    id: 'DD-08',
    name: 'Public user reading or listing draft news articles',
    collection: 'news_articles',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    rationale: 'allow list requires existing().status == "published" || isAdmin().',
  },
  {
    id: 'DD-09',
    name: 'Non-admin modifying blog_hosts profiles',
    collection: 'blog_hosts',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    rationale: 'blog_hosts writes strictly require isAdmin().',
  },
  {
    id: 'DD-10',
    name: 'Shadow field injection on chart_tracks or news_articles',
    collection: 'news_articles',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'isValidNewsArticle enforces data.keys().hasOnly([...]).',
  },
  {
    id: 'DD-11',
    name: 'Unverified admin email spoof',
    collection: 'news_articles',
    operation: 'delete',
    expected: 'PERMISSION_DENIED',
    rationale: 'isAdmin() requires request.auth.token.email_verified == true.',
  },
  {
    id: 'DD-12',
    name: 'Client-forged createdAt timestamp or poisoned document ID',
    collection: 'chart_tracks',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    rationale: 'Create enforces isValidId(trackId) and incoming().createdAt == request.time.',
  },
];
