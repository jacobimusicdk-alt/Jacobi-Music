import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  User,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDocFromServer,
  getFirestore,
  increment,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  BlogHost,
  ChartTrack,
  NewsArticle,
  extractSpotifyTrackId,
  extractYouTubeId,
  getCurrentIsoWeekId,
  slugify,
} from '../data/stationData';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const ADMIN_EMAIL = 'jacobimusicdk@gmail.com';

export function isAdminUser(user: User | null): boolean {
  return Boolean(user && user.emailVerified && user.email === ADMIN_EMAIL);
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export function subscribeAuth(callback: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, callback);
}

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export interface LiveChartTrackDoc {
  id: string;
  title: string;
  artistName: string;
  slug: string;
  genre: string;
  duration: string;
  coverUrl?: string;
  previewUrl?: string;
  spotifyUrl?: string;
  youtubeUrl?: string;
  appleMusicUrl?: string;
  soundcloudUrl?: string;
  youtubeId?: string;
  spotifyTrackId?: string;
  currentWeekId: string;
  votesThisWeek: number;
  weeklyPlays: number;
  weeklyOutboundClicks: number;
  weeklyShares: number;
  score: number;
  lastWeekRank: number | null;
  peakRank: number | null;
  weeksOnChart: number;
  isActive: boolean;
  isCommunitySubmission: boolean;
  audioProfile: 'studio' | 'premiere' | 'electronic' | 'talk';
  submittedByUid: string;
  submittedByName: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]+$/;
const DURATION_REGEX = /^[0-9]{1,2}:[0-5][0-9]$/;
const WEEK_ID_REGEX = /^[0-9]{4}-W[0-5][0-9]$/;

function sanitizeText(value: string, maxLength: number, fallback: string): string {
  const cleaned = value.trim().slice(0, maxLength);
  return cleaned.length > 0 ? cleaned : fallback;
}

function sanitizeOptionalHttpsUrl(value?: string): string {
  if (!value) return '';
  const trimmed = value.trim().slice(0, 300);
  if (!trimmed) return '';
  return trimmed.startsWith('https://') ? trimmed : '';
}

function sanitizeOptionalAssetOrHttpsUrl(value?: string): string {
  if (!value) return '';
  const trimmed = value.trim().slice(0, 300);
  if (!trimmed) return '';
  if (trimmed.startsWith('https://') || /^\/[a-zA-Z0-9_\-./]+$/.test(trimmed)) {
    return trimmed;
  }
  return '';
}

function sanitizeOptionalShortId(value: string | null | undefined, maxLen: number): string {
  if (!value) return '';
  const trimmed = value.trim().slice(0, maxLen);
  return VALID_ID_REGEX.test(trimmed) ? trimmed : '';
}

function sanitizeDuration(value?: string): string {
  if (!value) return '03:30';
  const trimmed = value.trim().slice(0, 10);
  return DURATION_REGEX.test(trimmed) ? trimmed : '03:30';
}

function formatTimestampLabel(ts: Timestamp | null | undefined): string {
  if (!ts) return 'Netop udgivet';
  try {
    return ts.toDate().toLocaleDateString('da-DK', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return 'Redaktionen';
  }
}

// ---------------------------------------------------------------------------
// Subscriptions: Chart Tracks & Weekly User Votes
// ---------------------------------------------------------------------------
export function subscribeChartTracks(
  onTracks: (docs: LiveChartTrackDoc[]) => void,
  onError?: (err: Error) => void
): () => void {
  const path = 'chart_tracks';
  const q = query(collection(db, path), where('isActive', '==', true), limit(50));

  return onSnapshot(
    q,
    (snapshot) => {
      const fallbackWeek = getCurrentIsoWeekId();
      const items: LiveChartTrackDoc[] = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        const title = typeof data.title === 'string' ? data.title : 'Ukendt titel';
        const artistName =
          typeof data.artistName === 'string'
            ? data.artistName
            : typeof data.artist === 'string'
            ? data.artist
            : 'Ukendt artist';
        const votesThisWeek =
          typeof data.votesThisWeek === 'number'
            ? data.votesThisWeek
            : typeof data.votes === 'number'
            ? data.votes
            : 0;
        const weeklyPlays = typeof data.weeklyPlays === 'number' ? data.weeklyPlays : 0;
        const weeklyOutboundClicks =
          typeof data.weeklyOutboundClicks === 'number' ? data.weeklyOutboundClicks : 0;
        const weeklyShares = typeof data.weeklyShares === 'number' ? data.weeklyShares : 0;
        const score =
          typeof data.score === 'number'
            ? data.score
            : votesThisWeek * 10 + weeklyPlays * 2 + weeklyOutboundClicks * 3 + weeklyShares * 5;

        return {
          id: docSnap.id,
          title,
          artistName,
          slug: typeof data.slug === 'string' ? data.slug : slugify(`${artistName}-${title}`),
          genre: typeof data.genre === 'string' ? data.genre : 'Indie Pop',
          duration: typeof data.duration === 'string' ? data.duration : '03:30',
          coverUrl: typeof data.coverUrl === 'string' ? data.coverUrl : '',
          previewUrl: typeof data.previewUrl === 'string' ? data.previewUrl : '',
          spotifyUrl: typeof data.spotifyUrl === 'string' ? data.spotifyUrl : '',
          youtubeUrl: typeof data.youtubeUrl === 'string' ? data.youtubeUrl : '',
          appleMusicUrl: typeof data.appleMusicUrl === 'string' ? data.appleMusicUrl : '',
          soundcloudUrl: typeof data.soundcloudUrl === 'string' ? data.soundcloudUrl : '',
          youtubeId: typeof data.youtubeId === 'string' ? data.youtubeId : '',
          spotifyTrackId: typeof data.spotifyTrackId === 'string' ? data.spotifyTrackId : '',
          currentWeekId:
            typeof data.currentWeekId === 'string' && WEEK_ID_REGEX.test(data.currentWeekId)
              ? data.currentWeekId
              : fallbackWeek,
          votesThisWeek,
          weeklyPlays,
          weeklyOutboundClicks,
          weeklyShares,
          score,
          lastWeekRank: typeof data.lastWeekRank === 'number' ? data.lastWeekRank : null,
          peakRank: typeof data.peakRank === 'number' ? data.peakRank : null,
          weeksOnChart: typeof data.weeksOnChart === 'number' ? data.weeksOnChart : 1,
          isActive: data.isActive !== false,
          isCommunitySubmission: Boolean(data.isCommunitySubmission),
          audioProfile:
            data.audioProfile === 'studio' ||
            data.audioProfile === 'premiere' ||
            data.audioProfile === 'electronic' ||
            data.audioProfile === 'talk'
              ? data.audioProfile
              : 'premiere',
          submittedByUid: typeof data.submittedByUid === 'string' ? data.submittedByUid : '',
          submittedByName: typeof data.submittedByName === 'string' ? data.submittedByName : 'Lytter',
          createdAt: data.createdAt instanceof Timestamp ? data.createdAt : undefined,
          updatedAt: data.updatedAt instanceof Timestamp ? data.updatedAt : undefined,
        };
      });
      onTracks(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        }
      }
    }
  );
}

export function subscribeUserWeeklyVotes(
  uid: string,
  weekId: string,
  onVotes: (votedTrackIds: string[]) => void,
  onError?: (err: Error) => void
): () => void {
  const path = 'chart_votes';
  const q = query(collection(db, path), where('userId', '==', uid), limit(100));

  return onSnapshot(
    q,
    (snapshot) => {
      const trackIds = snapshot.docs
        .map((d) => d.data())
        .filter((d) => d.weekId === weekId && typeof d.trackId === 'string')
        .map((d) => d.trackId as string);
      onVotes(trackIds);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        }
      }
    }
  );
}

// ---------------------------------------------------------------------------
// Transaction-based Weekly Voting ({weekId}_{trackId}_{userId})
// ---------------------------------------------------------------------------
export async function castOrToggleWeeklyVote(params: {
  weekId: string;
  track: ChartTrack;
  user: User;
}): Promise<'voted' | 'unvoted'> {
  const { weekId, track, user } = params;
  if (!WEEK_ID_REGEX.test(weekId) || !VALID_ID_REGEX.test(track.id) || !VALID_ID_REGEX.test(user.uid)) {
    throw new Error('Ugyldigt uge-, spor- eller bruger-ID.');
  }

  const voteId = `${weekId}_${track.id}_${user.uid}`;
  const voteRef = doc(db, 'chart_votes', voteId);
  const trackRef = doc(db, 'chart_tracks', track.id);

  try {
    return await runTransaction(db, async (tx) => {
      const [existingVote, existingTrack] = await Promise.all([
        tx.get(voteRef),
        tx.get(trackRef),
      ]);

      if (existingVote.exists()) {
        if (!existingTrack.exists()) {
          throw new Error('Sporet findes ikke længere på hitlisten.');
        }
        tx.delete(voteRef);
        tx.update(trackRef, {
          votesThisWeek: increment(-1),
          score: increment(-10),
          updatedAt: serverTimestamp(),
        });
        return 'unvoted';
      }

      tx.set(voteRef, {
        trackId: track.id,
        userId: user.uid,
        weekId,
        createdAt: serverTimestamp(),
      });

      if (existingTrack.exists()) {
        tx.update(trackRef, {
          votesThisWeek: increment(1),
          score: increment(10),
          currentWeekId: weekId,
          updatedAt: serverTimestamp(),
        });
      } else {
        const displayName = sanitizeText(user.displayName || 'JM TV Lytter', 60, 'JM TV Lytter');
        tx.set(trackRef, {
          title: sanitizeText(track.title, 120, 'Ukendt titel'),
          artistName: sanitizeText(track.artist, 100, 'Ukendt artist'),
          slug: slugify(`${track.artist}-${track.title}`),
          genre: sanitizeText(track.genre, 40, 'Indie Pop'),
          duration: sanitizeDuration(track.duration),
          coverUrl: sanitizeOptionalAssetOrHttpsUrl(track.image),
          previewUrl: sanitizeOptionalHttpsUrl(track.previewUrl),
          spotifyUrl: sanitizeOptionalHttpsUrl(track.spotifyUrl),
          youtubeUrl: sanitizeOptionalHttpsUrl(track.youtubeUrl),
          appleMusicUrl: sanitizeOptionalHttpsUrl(track.appleMusicUrl),
          soundcloudUrl: sanitizeOptionalHttpsUrl(track.soundcloudUrl),
          youtubeId: sanitizeOptionalShortId(track.youtubeId, 20),
          spotifyTrackId: sanitizeOptionalShortId(track.spotifyTrackId, 40),
          currentWeekId: weekId,
          votesThisWeek: 1,
          weeklyPlays: 0,
          weeklyOutboundClicks: 0,
          weeklyShares: 0,
          score: 10,
          lastWeekRank: track.lastWeekRank,
          peakRank: track.peakRank,
          weeksOnChart: track.weeksOnChart,
          isActive: true,
          isCommunitySubmission: false,
          audioProfile: track.audioProfile,
          submittedByUid: user.uid,
          submittedByName: displayName,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      return 'voted';
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `chart_tracks/${track.id}`);
  }
}

// ---------------------------------------------------------------------------
// Verified Engagement Tracking (weeklyPlays / weeklyOutboundClicks / weeklyShares)
// ---------------------------------------------------------------------------
export async function recordTrackEngagement(
  trackId: string,
  kind: 'play' | 'outbound' | 'share',
  existsInDb: boolean,
  user: User | null
): Promise<void> {
  if (!existsInDb || !user || !user.emailVerified || !VALID_ID_REGEX.test(trackId)) {
    return;
  }

  const trackRef = doc(db, 'chart_tracks', trackId);
  const payload =
    kind === 'play'
      ? { weeklyPlays: increment(1), score: increment(2), updatedAt: serverTimestamp() }
      : kind === 'outbound'
      ? { weeklyOutboundClicks: increment(1), score: increment(3), updatedAt: serverTimestamp() }
      : { weeklyShares: increment(1), score: increment(5), updatedAt: serverTimestamp() };

  try {
    await updateDoc(trackRef, payload);
  } catch {
    // Non-blocking engagement telemetry; never interrupt playback/sharing UX
  }
}

// ---------------------------------------------------------------------------
// Community Track Submission
// ---------------------------------------------------------------------------
export interface NewChartSubmissionInput {
  title: string;
  artist: string;
  genre: string;
  duration: string;
  spotifyUrl: string;
  appleMusicUrl: string;
  youtubeUrl: string;
  soundcloudUrl: string;
  audioProfile: 'studio' | 'premiere' | 'electronic' | 'talk';
}

export async function submitCommunityTrack(
  input: NewChartSubmissionInput,
  user: User,
  weekId = getCurrentIsoWeekId()
): Promise<string> {
  const randomSuffix = Math.random().toString(36).slice(2, 8);
  const trackId = `comm_${Date.now()}_${randomSuffix}`;
  const voteId = `${weekId}_${trackId}_${user.uid}`;

  const cleanTitle = sanitizeText(input.title, 120, '');
  const cleanArtist = sanitizeText(input.artist, 100, '');
  if (!cleanTitle || !cleanArtist) {
    throw new Error('Udfyld både sangtitel og artist.');
  }

  const cleanSpotifyUrl = sanitizeOptionalHttpsUrl(input.spotifyUrl);
  const cleanAppleUrl = sanitizeOptionalHttpsUrl(input.appleMusicUrl);
  const cleanYoutubeUrl = sanitizeOptionalHttpsUrl(input.youtubeUrl);
  const cleanSoundcloudUrl = sanitizeOptionalHttpsUrl(input.soundcloudUrl);

  const extractedYoutubeId = sanitizeOptionalShortId(
    cleanYoutubeUrl ? extractYouTubeId(cleanYoutubeUrl) : null,
    20
  );
  const extractedSpotifyId = sanitizeOptionalShortId(
    cleanSpotifyUrl ? extractSpotifyTrackId(cleanSpotifyUrl) : null,
    40
  );

  const displayName = sanitizeText(user.displayName || 'JM TV Lytter', 60, 'JM TV Lytter');

  const trackRef = doc(db, 'chart_tracks', trackId);
  const voteRef = doc(db, 'chart_votes', voteId);
  const batch = writeBatch(db);

  batch.set(trackRef, {
    title: cleanTitle,
    artistName: cleanArtist,
    slug: slugify(`${cleanArtist}-${cleanTitle}`),
    genre: sanitizeText(input.genre, 40, 'Indie Pop'),
    duration: sanitizeDuration(input.duration),
    coverUrl: extractedYoutubeId ? `https://img.youtube.com/vi/${extractedYoutubeId}/hqdefault.jpg` : '',
    previewUrl: '',
    spotifyUrl: cleanSpotifyUrl,
    youtubeUrl: cleanYoutubeUrl,
    appleMusicUrl: cleanAppleUrl,
    soundcloudUrl: cleanSoundcloudUrl,
    youtubeId: extractedYoutubeId,
    spotifyTrackId: extractedSpotifyId,
    currentWeekId: weekId,
    votesThisWeek: 1,
    weeklyPlays: 0,
    weeklyOutboundClicks: 0,
    weeklyShares: 0,
    score: 10,
    lastWeekRank: null,
    peakRank: null,
    weeksOnChart: 1,
    isActive: true,
    isCommunitySubmission: true,
    audioProfile: input.audioProfile,
    submittedByUid: user.uid,
    submittedByName: displayName,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(voteRef, {
    trackId,
    userId: user.uid,
    weekId,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return trackId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `chart_tracks/${trackId}`);
  }
}

// ---------------------------------------------------------------------------
// Host News & Blog Articles (news_articles)
// ---------------------------------------------------------------------------
function mapNewsDoc(id: string, data: Record<string, unknown>): NewsArticle {
  const publishedAt = data.publishedAt instanceof Timestamp ? data.publishedAt : null;
  const createdAt = data.createdAt instanceof Timestamp ? data.createdAt : null;
  return {
    id,
    hostId: typeof data.hostId === 'string' ? data.hostId : 'host-lily',
    hostName: typeof data.hostName === 'string' ? data.hostName : 'Lily Cobi',
    hostAvatarUrl: typeof data.hostAvatarUrl === 'string' ? data.hostAvatarUrl : '',
    slug: typeof data.slug === 'string' ? data.slug : slugify(id),
    title: typeof data.title === 'string' ? data.title : 'Ny artikel',
    excerpt: typeof data.excerpt === 'string' ? data.excerpt : '',
    contentMarkdown: typeof data.contentMarkdown === 'string' ? data.contentMarkdown : '',
    coverImageUrl: typeof data.coverImageUrl === 'string' ? data.coverImageUrl : '',
    category: typeof data.category === 'string' ? data.category : 'Nyheder',
    status: data.status === 'draft' ? 'draft' : 'published',
    weekId: typeof data.weekId === 'string' ? data.weekId : undefined,
    publishedLabel: formatTimestampLabel(publishedAt || createdAt),
    isLiveFirestore: true,
  };
}

export function subscribePublishedNewsArticles(
  onArticles: (articles: NewsArticle[]) => void,
  onError?: (err: Error) => void
): () => void {
  const path = 'news_articles';
  const q = query(collection(db, path), where('status', '==', 'published'), limit(30));

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => ({
          article: mapNewsDoc(d.id, d.data()),
          sortMs:
            d.data().publishedAt instanceof Timestamp
              ? d.data().publishedAt.toMillis()
              : d.data().createdAt instanceof Timestamp
              ? d.data().createdAt.toMillis()
              : 0,
        }))
        .sort((a, b) => b.sortMs - a.sortMs)
        .map((entry) => entry.article);
      onArticles(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        }
      }
    }
  );
}

export function subscribeAdminNewsArticles(
  onArticles: (articles: NewsArticle[]) => void,
  onError?: (err: Error) => void
): () => void {
  const path = 'news_articles';
  const q = query(collection(db, path), limit(50));

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => ({
          article: mapNewsDoc(d.id, d.data()),
          sortMs:
            d.data().updatedAt instanceof Timestamp
              ? d.data().updatedAt.toMillis()
              : 0,
        }))
        .sort((a, b) => b.sortMs - a.sortMs)
        .map((entry) => entry.article);
      onArticles(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        }
      }
    }
  );
}

export interface SaveNewsArticleInput {
  id?: string;
  host: BlogHost;
  title: string;
  excerpt: string;
  contentMarkdown: string;
  coverImageUrl: string;
  category: string;
  status: 'draft' | 'published';
  weekId?: string;
}

export async function saveNewsArticle(input: SaveNewsArticleInput): Promise<string> {
  const cleanTitle = sanitizeText(input.title, 160, '');
  const cleanExcerpt = sanitizeText(input.excerpt, 400, '');
  const cleanContent = sanitizeText(input.contentMarkdown, 20000, '');
  if (!cleanTitle || !cleanExcerpt || !cleanContent) {
    throw new Error('Udfyld titel, manchet og brødtekst.');
  }

  const slug = slugify(cleanTitle);
  const articleId =
    input.id && VALID_ID_REGEX.test(input.id)
      ? input.id
      : `art_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const ref = doc(db, 'news_articles', articleId);
  const cleanWeekId = input.weekId && WEEK_ID_REGEX.test(input.weekId) ? input.weekId : '';

  const baseFields = {
    hostId: input.host.id,
    hostName: sanitizeText(input.host.name, 80, 'Lily Cobi'),
    hostAvatarUrl: sanitizeOptionalAssetOrHttpsUrl(input.host.avatarUrl),
    slug,
    title: cleanTitle,
    excerpt: cleanExcerpt,
    contentMarkdown: cleanContent,
    coverImageUrl: sanitizeOptionalAssetOrHttpsUrl(input.coverImageUrl),
    category: sanitizeText(input.category, 40, 'Nyheder'),
    status: input.status,
    weekId: cleanWeekId,
    publishedAt: input.status === 'published' ? serverTimestamp() : null,
    updatedAt: serverTimestamp(),
  };

  try {
    if (input.id) {
      await updateDoc(ref, baseFields);
    } else {
      await setDoc(ref, {
        ...baseFields,
        createdAt: serverTimestamp(),
      });
    }
    return articleId;
  } catch (error) {
    handleFirestoreError(error, input.id ? OperationType.UPDATE : OperationType.CREATE, `news_articles/${articleId}`);
  }
}

export async function deleteNewsArticle(articleId: string): Promise<void> {
  if (!VALID_ID_REGEX.test(articleId)) return;
  try {
    await deleteDoc(doc(db, 'news_articles', articleId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `news_articles/${articleId}`);
  }
}

// ---------------------------------------------------------------------------
// Admin Monday Rollover + Auto-Generated Weekly Chart Article
// ---------------------------------------------------------------------------
export async function runMondayChartRollover(params: {
  rankedTracks: ChartTrack[];
  liveDocIds: Set<string>;
  weekId: string;
  host: BlogHost;
  publishImmediately: boolean;
}): Promise<string> {
  const { rankedTracks, liveDocIds, weekId, host, publishImmediately } = params;
  const top5 = rankedTracks.slice(0, 5);
  const leader = top5[0];
  const biggestMover = [...rankedTracks].sort((a, b) => {
    const moveA = a.lastWeekRank ? a.lastWeekRank - a.rank : 0;
    const moveB = b.lastWeekRank ? b.lastWeekRank - b.rank : 0;
    return moveB - moveA;
  })[0];

  const batch = writeBatch(db);

  // Update every active Firestore track document with new lastWeekRank, peakRank, weeksOnChart & reset weekly counters
  rankedTracks.forEach((track, idx) => {
    if (!liveDocIds.has(track.id)) return;
    const finalRank = idx + 1;
    const nextPeak = track.peakRank ? Math.min(track.peakRank, finalRank) : finalRank;
    const trackRef = doc(db, 'chart_tracks', track.id);
    batch.update(trackRef, {
      lastWeekRank: finalRank,
      peakRank: nextPeak,
      weeksOnChart: (track.weeksOnChart || 0) + 1,
      votesThisWeek: 0,
      weeklyPlays: 0,
      weeklyOutboundClicks: 0,
      weeklyShares: 0,
      score: 0,
      currentWeekId: weekId,
      updatedAt: serverTimestamp(),
    });
  });

  const topListMd = top5
    .map(
      (t, i) =>
        `${i + 1}. **${t.artist} — ${t.title}** (${t.score} point · ${t.votesThisWeek} stemmer · ${t.weeklyPlays} afspilninger)`
    )
    .join('\n');

  const articleTitle = leader
    ? `Ugens hitliste (${weekId}): ${leader.artist} topper med “${leader.title}”`
    : `Ugens hitliste-opgørelse (${weekId})`;

  const excerpt = leader
    ? `${host.name} gør status efter ugens afstemning: ${leader.artist} tager førstepladsen med “${leader.title}”, mens ugetælleren nulstilles til en ny runde.`
    : `Ugens officielle opgørelse fra Jacobi Music TV’s lytterhitliste.`;

  const moverSection =
    biggestMover && biggestMover.lastWeekRank && biggestMover.lastWeekRank > biggestMover.rank
      ? `\n\n## Ugens højdespringer\n\n**${biggestMover.artist}** tog ugens stærkeste ryk med **“${biggestMover.title}”** (+${biggestMover.lastWeekRank - biggestMover.rank} pladser).`
      : '';

  const contentMarkdown = `## Officiel top 5 for ${weekId}

Mandagens opgørelse er landet! Baseret på lytternes stemmer, streaming-afspilninger, klik til streamingtjenester og delinger ser ugens top 5 sådan ud:

${topListMd}${moverSection}

## Ny afstemningsuge er åben

Alle ugetællere er nulstillet, så du kan igen afgive én stemme pr. sang i den nye uge. Lyt med på streaming-afspilleren og send dine favoritter til tops på **Jacobi Music TV**.`;

  const articleId = `recap_${weekId.replace('-', '_')}_${Date.now()}`;
  const articleRef = doc(db, 'news_articles', articleId);

  batch.set(articleRef, {
    hostId: host.id,
    hostName: sanitizeText(host.name, 80, 'Zara Cobi'),
    hostAvatarUrl: sanitizeOptionalAssetOrHttpsUrl(host.avatarUrl),
    slug: slugify(`${weekId}-${leader ? `${leader.artist}-${leader.title}` : 'hitliste'}`),
    title: sanitizeText(articleTitle, 160, 'Ugens hitliste'),
    excerpt: sanitizeText(excerpt, 400, 'Ugens hitliste-opgørelse.'),
    contentMarkdown: sanitizeText(contentMarkdown, 20000, 'Ugens hitliste.'),
    coverImageUrl: sanitizeOptionalAssetOrHttpsUrl(leader?.image || host.avatarUrl),
    category: 'Hitliste',
    status: publishImmediately ? 'published' : 'draft',
    weekId,
    publishedAt: publishImmediately ? serverTimestamp() : null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return articleId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `news_articles/${articleId}`);
  }
}
