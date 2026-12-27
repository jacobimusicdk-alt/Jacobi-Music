import {
  collection,
  deleteDoc,
  doc,
  getDocFromServer,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db } from './firebase';
import type {
  FilmAudioAsset,
  FilmCharacter,
  FilmContinuityLog,
  FilmDirectorPlan,
  FilmFlowClip,
  FilmLocation,
  FilmProject,
  FilmRevision,
  FilmScene,
  FilmScreenplay,
  FilmShot,
  FilmTimeline,
  FilmVideoJob,
} from '../types/filmStudio';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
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

export function newFilmId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 14)
      : Math.random().toString(36).slice(2, 16);
  return `${prefix}_${rand}`;
}

export async function testFilmFirestoreConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

function requireUid(): string {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('Sign in with your verified Google admin account to access the Film Production Studio.');
  }
  return uid;
}

// ---------------- Projects ----------------
export async function listFilmProjects(): Promise<FilmProject[]> {
  const uid = auth.currentUser?.uid;
  if (!uid) return [];
  const path = 'film_projects';
  try {
    const q = query(
      collection(db, path),
      where('ownerUid', '==', uid),
      orderBy('updatedAt', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FilmProject, 'id'>) }));
  } catch (error) {
    // Fallback without orderBy in case composite index is still building
    try {
      const qFallback = query(
        collection(db, path),
        where('ownerUid', '==', uid),
        limit(50)
      );
      const snap = await getDocs(qFallback);
      return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FilmProject, 'id'>) }));
    } catch (inner) {
      handleFirestoreError(inner, OperationType.LIST, path);
    }
  }
}

export async function createFilmProject(
  input: Omit<FilmProject, 'id' | 'ownerUid' | 'createdAt' | 'updatedAt'>
): Promise<FilmProject> {
  const uid = requireUid();
  const id = newFilmId('proj');
  const path = `film_projects/${id}`;
  const docData = {
    title: input.title.trim().slice(0, 160),
    description: (input.description || '').slice(0, 2000),
    genre: (input.genre || 'Drama').slice(0, 60),
    visualStyle: (input.visualStyle || '').slice(0, 400),
    status: input.status,
    budgetUsd: Math.max(0, Number(input.budgetUsd) || 0),
    version: (input.version || 'v1.0').slice(0, 24),
    archived: Boolean(input.archived),
    posterUrl: (input.posterUrl || '').slice(0, 400),
    assetsNote: (input.assetsNote || '').slice(0, 1000),
    historyLog: (input.historyLog || `[${new Date().toISOString().slice(0, 10)}] Project created`).slice(0, 4000),
    ownerUid: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'film_projects', id), docData);
    return { id, ...docData };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateFilmProject(
  id: string,
  patch: Partial<
    Pick<
      FilmProject,
      | 'title'
      | 'description'
      | 'genre'
      | 'visualStyle'
      | 'status'
      | 'budgetUsd'
      | 'version'
      | 'archived'
      | 'posterUrl'
      | 'assetsNote'
      | 'historyLog'
    >
  >
): Promise<void> {
  const path = `film_projects/${id}`;
  try {
    await updateDoc(doc(db, 'film_projects', id), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteFilmProject(id: string): Promise<void> {
  const path = `film_projects/${id}`;
  try {
    await deleteDoc(doc(db, 'film_projects', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------------- Generic Subcollection Helpers ----------------
async function listSub<T extends { id: string }>(
  projectId: string,
  subName: string,
  maxItems = 100
): Promise<T[]> {
  const uid = auth.currentUser?.uid;
  if (!uid) return [];
  const path = `film_projects/${projectId}/${subName}`;
  try {
    const q = query(
      collection(db, path),
      where('ownerUid', '==', uid),
      limit(maxItems)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<T, 'id'>) }) as T);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export const filmDb = {
  // Screenplays & Revisions
  listScreenplays: (projectId: string) => listSub<FilmScreenplay>(projectId, 'screenplays', 30),
  async createScreenplay(
    projectId: string,
    input: Omit<FilmScreenplay, 'id' | 'projectId' | 'ownerUid' | 'createdAt' | 'updatedAt'>
  ): Promise<FilmScreenplay> {
    const uid = requireUid();
    const id = newFilmId('scr');
    const path = `film_projects/${projectId}/screenplays/${id}`;
    const data = {
      ...input,
      projectId,
      ownerUid: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, path), data);
      return { id, ...data };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },
  async updateScreenplay(
    projectId: string,
    screenplayId: string,
    patch: Partial<
      Pick<FilmScreenplay, 'title' | 'logline' | 'structure' | 'content' | 'format' | 'version' | 'status' | 'sceneCount'>
    >
  ): Promise<void> {
    const path = `film_projects/${projectId}/screenplays/${screenplayId}`;
    try {
      await updateDoc(doc(db, path), { ...patch, updatedAt: serverTimestamp() });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },
  async listRevisions(projectId: string, screenplayId: string): Promise<FilmRevision[]> {
    const uid = auth.currentUser?.uid;
    if (!uid) return [];
    const path = `film_projects/${projectId}/screenplays/${screenplayId}/revisions`;
    try {
      const q = query(collection(db, path), where('ownerUid', '==', uid), limit(30));
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<FilmRevision, 'id'>) }))
        .sort((a, b) => b.version - a.version);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },
  async createRevision(
    projectId: string,
    screenplayId: string,
    version: number,
    note: string,
    content: string
  ): Promise<FilmRevision> {
    const uid = requireUid();
    const id = newFilmId('rev');
    const path = `film_projects/${projectId}/screenplays/${screenplayId}/revisions/${id}`;
    const data = {
      projectId,
      version,
      note: note.slice(0, 400),
      content: content.slice(0, 120000),
      ownerUid: uid,
      createdAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, path), data);
      return { id, ...data };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  // Characters
  listCharacters: (projectId: string) => listSub<FilmCharacter>(projectId, 'characters', 60),
  async createCharacter(
    projectId: string,
    input: Omit<FilmCharacter, 'id' | 'projectId' | 'ownerUid' | 'createdAt' | 'updatedAt'>
  ): Promise<FilmCharacter> {
    const uid = requireUid();
    const id = newFilmId('chr');
    const path = `film_projects/${projectId}/characters/${id}`;
    const data = { ...input, projectId, ownerUid: uid, createdAt: serverTimestamp(), updatedAt: serverTimestamp() };
    try {
      await setDoc(doc(db, path), data);
      return { id, ...data };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },
  async updateCharacter(
    projectId: string,
    characterId: string,
    patch: Partial<Omit<FilmCharacter, 'id' | 'projectId' | 'ownerUid' | 'createdAt' | 'updatedAt'>>
  ): Promise<void> {
    const path = `film_projects/${projectId}/characters/${characterId}`;
    try {
      await updateDoc(doc(db, path), { ...patch, updatedAt: serverTimestamp() });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },
  async deleteCharacter(projectId: string, characterId: string): Promise<void> {
    const path = `film_projects/${projectId}/characters/${characterId}`;
    try {
      await deleteDoc(doc(db, path));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  // Scenes
  async listScenes(projectId: string): Promise<FilmScene[]> {
    const rows = await listSub<FilmScene>(projectId, 'scenes', 120);
    return rows.sort((a, b) => a.sceneNumber - b.sceneNumber);
  },
  async createScene(
    projectId: string,
    input: Omit<FilmScene, 'id' | 'projectId' | 'ownerUid' | 'createdAt' | 'updatedAt'>
  ): Promise<FilmScene> {
    const uid = requireUid();
    const id = newFilmId('scn');
    const path = `film_projects/${projectId}/scenes/${id}`;
    const data = { ...input, projectId, ownerUid: uid, createdAt: serverTimestamp(), updatedAt: serverTimestamp() };
    try {
      await setDoc(doc(db, path), data);
      return { id, ...data };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },
  async updateScene(
    projectId: string,
    sceneId: string,
    patch: Partial<Omit<FilmScene, 'id' | 'projectId' | 'ownerUid' | 'createdAt' | 'updatedAt'>>
  ): Promise<void> {
    const path = `film_projects/${projectId}/scenes/${sceneId}`;
    try {
      await updateDoc(doc(db, path), { ...patch, updatedAt: serverTimestamp() });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },
  async deleteScene(projectId: string, sceneId: string): Promise<void> {
    const path = `film_projects/${projectId}/scenes/${sceneId}`;
    try {
      await deleteDoc(doc(db, path));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  // Video Jobs
  listVideoJobs: (projectId: string) => listSub<FilmVideoJob>(projectId, 'video_jobs', 100),
  async createVideoJob(
    projectId: string,
    input: Omit<FilmVideoJob, 'id' | 'projectId' | 'ownerUid' | 'createdAt' | 'updatedAt'>
  ): Promise<FilmVideoJob> {
    const uid = requireUid();
    const id = newFilmId('vjob');
    const path = `film_projects/${projectId}/video_jobs/${id}`;
    const data = { ...input, projectId, ownerUid: uid, createdAt: serverTimestamp(), updatedAt: serverTimestamp() };
    try {
      await setDoc(doc(db, path), data);
      return { id, ...data };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },
  async updateVideoJob(
    projectId: string,
    jobId: string,
    patch: Partial<Omit<FilmVideoJob, 'id' | 'projectId' | 'ownerUid' | 'createdAt' | 'updatedAt'>>
  ): Promise<void> {
    const path = `film_projects/${projectId}/video_jobs/${jobId}`;
    try {
      await updateDoc(doc(db, path), { ...patch, updatedAt: serverTimestamp() });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },
  async deleteVideoJob(projectId: string, jobId: string): Promise<void> {
    const path = `film_projects/${projectId}/video_jobs/${jobId}`;
    try {
      await deleteDoc(doc(db, path));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  // Continuity Logs
  async listContinuityLogs(projectId: string): Promise<FilmContinuityLog[]> {
    const rows = await listSub<FilmContinuityLog>(projectId, 'continuity_logs', 100);
    return rows.sort((a, b) => a.sceneNumber - b.sceneNumber);
  },
  async createContinuityLog(
    projectId: string,
    input: Omit<FilmContinuityLog, 'id' | 'projectId' | 'ownerUid' | 'createdAt' | 'updatedAt'>
  ): Promise<FilmContinuityLog> {
    const uid = requireUid();
    const id = newFilmId('cnt');
    const path = `film_projects/${projectId}/continuity_logs/${id}`;
    const data = { ...input, projectId, ownerUid: uid, createdAt: serverTimestamp(), updatedAt: serverTimestamp() };
    try {
      await setDoc(doc(db, path), data);
      return { id, ...data };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },
  async deleteContinuityLog(projectId: string, logId: string): Promise<void> {
    const path = `film_projects/${projectId}/continuity_logs/${logId}`;
    try {
      await deleteDoc(doc(db, path));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  // Timelines
  listTimelines: (projectId: string) => listSub<FilmTimeline>(projectId, 'timelines', 30),
  async createTimeline(
    projectId: string,
    input: Omit<FilmTimeline, 'id' | 'projectId' | 'ownerUid' | 'createdAt' | 'updatedAt'>
  ): Promise<FilmTimeline> {
    const uid = requireUid();
    const id = newFilmId('tml');
    const path = `film_projects/${projectId}/timelines/${id}`;
    const data = { ...input, projectId, ownerUid: uid, createdAt: serverTimestamp(), updatedAt: serverTimestamp() };
    try {
      await setDoc(doc(db, path), data);
      return { id, ...data };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },
  async updateTimeline(
    projectId: string,
    timelineId: string,
    patch: Partial<Omit<FilmTimeline, 'id' | 'projectId' | 'ownerUid' | 'createdAt' | 'updatedAt'>>
  ): Promise<void> {
    const path = `film_projects/${projectId}/timelines/${timelineId}`;
    try {
      await updateDoc(doc(db, path), { ...patch, updatedAt: serverTimestamp() });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  // Audio Assets
  listAudioAssets: (projectId: string) => listSub<FilmAudioAsset>(projectId, 'audio_assets', 80),
  async createAudioAsset(
    projectId: string,
    input: Omit<FilmAudioAsset, 'id' | 'projectId' | 'ownerUid' | 'createdAt' | 'updatedAt'>
  ): Promise<FilmAudioAsset> {
    const uid = requireUid();
    const id = newFilmId('aud');
    const path = `film_projects/${projectId}/audio_assets/${id}`;
    const data = { ...input, projectId, ownerUid: uid, createdAt: serverTimestamp(), updatedAt: serverTimestamp() };
    try {
      await setDoc(doc(db, path), data);
      return { id, ...data };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },
  async updateAudioAsset(
    projectId: string,
    assetId: string,
    patch: Partial<Omit<FilmAudioAsset, 'id' | 'projectId' | 'ownerUid' | 'createdAt' | 'updatedAt'>>
  ): Promise<void> {
    const path = `film_projects/${projectId}/audio_assets/${assetId}`;
    try {
      await updateDoc(doc(db, path), { ...patch, updatedAt: serverTimestamp() });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },
  async deleteAudioAsset(projectId: string, assetId: string): Promise<void> {
    const path = `film_projects/${projectId}/audio_assets/${assetId}`;
    try {
      await deleteDoc(doc(db, path));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  // Director Plans
  listDirectorPlans: (projectId: string) => listSub<FilmDirectorPlan>(projectId, 'director_plans', 30),
  async createDirectorPlan(
    projectId: string,
    input: Omit<FilmDirectorPlan, 'id' | 'projectId' | 'ownerUid' | 'createdAt' | 'updatedAt'>
  ): Promise<FilmDirectorPlan> {
    const uid = requireUid();
    const id = newFilmId('dir');
    const path = `film_projects/${projectId}/director_plans/${id}`;
    const data = { ...input, projectId, ownerUid: uid, createdAt: serverTimestamp(), updatedAt: serverTimestamp() };
    try {
      await setDoc(doc(db, path), data);
      return { id, ...data };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },
  async updateDirectorPlan(
    projectId: string,
    planId: string,
    patch: Partial<Omit<FilmDirectorPlan, 'id' | 'projectId' | 'ownerUid' | 'createdAt' | 'updatedAt'>>
  ): Promise<void> {
    const path = `film_projects/${projectId}/director_plans/${planId}`;
    try {
      await updateDoc(doc(db, path), { ...patch, updatedAt: serverTimestamp() });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  // Google Flow Clips (External Workflow Imports)
  listFlowClips: (projectId: string) => listSub<FilmFlowClip>(projectId, 'flow_clips', 120),
  async createFlowClip(
    projectId: string,
    input: Omit<FilmFlowClip, 'id' | 'projectId' | 'ownerUid' | 'createdAt' | 'updatedAt'>
  ): Promise<FilmFlowClip> {
    const uid = requireUid();
    const id = newFilmId('flw');
    const path = `film_projects/${projectId}/flow_clips/${id}`;
    const data = {
      title: input.title.trim().slice(0, 160),
      kind: input.kind,
      url: input.url.slice(0, 500),
      prompt: (input.prompt || '').slice(0, 4000),
      flowNotes: (input.flowNotes || '').slice(0, 1500),
      sceneId: (input.sceneId || '').slice(0, 128),
      sceneNumber: Math.max(0, Math.round(Number(input.sceneNumber) || 0)),
      characterIds: (input.characterIds || '').slice(0, 600),
      characterNames: (input.characterNames || '').slice(0, 600),
      durationSec: Math.max(0, Number(input.durationSec) || 0),
      width: Math.max(0, Math.round(Number(input.width) || 0)),
      height: Math.max(0, Math.round(Number(input.height) || 0)),
      status: input.status,
      historyLog: (input.historyLog || `[${new Date().toISOString().slice(0, 16).replace('T', ' ')}] Imported from Google Flow`).slice(0, 4000),
      sentToEditor: Boolean(input.sentToEditor),
      projectId,
      ownerUid: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, path), data);
      return { id, ...data };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },
  async updateFlowClip(
    projectId: string,
    clipId: string,
    patch: Partial<
      Pick<
        FilmFlowClip,
        | 'title'
        | 'prompt'
        | 'flowNotes'
        | 'sceneId'
        | 'sceneNumber'
        | 'characterIds'
        | 'characterNames'
        | 'status'
        | 'historyLog'
        | 'sentToEditor'
      >
    >
  ): Promise<void> {
    const path = `film_projects/${projectId}/flow_clips/${clipId}`;
    try {
      await updateDoc(doc(db, path), { ...patch, updatedAt: serverTimestamp() });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },
  async deleteFlowClip(projectId: string, clipId: string): Promise<void> {
    const path = `film_projects/${projectId}/flow_clips/${clipId}`;
    try {
      await deleteDoc(doc(db, path));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  // Locations
  listLocations: (projectId: string) => listSub<FilmLocation>(projectId, 'locations', 80),
  async createLocation(
    projectId: string,
    input: Omit<FilmLocation, 'id' | 'projectId' | 'ownerUid' | 'createdAt' | 'updatedAt'>
  ): Promise<FilmLocation> {
    const uid = requireUid();
    const id = newFilmId('loc');
    const path = `film_projects/${projectId}/locations/${id}`;
    const data = {
      name: input.name.trim().slice(0, 160),
      intExt: input.intExt,
      timeOfDay: input.timeOfDay,
      description: (input.description || '').slice(0, 2000),
      lightingNotes: (input.lightingNotes || '').slice(0, 800),
      atmosphere: (input.atmosphere || '').slice(0, 800),
      referenceImageUrl: (input.referenceImageUrl || '').slice(0, 400),
      projectId,
      ownerUid: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, path), data);
      return { id, ...data };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },
  async updateLocation(
    projectId: string,
    locationId: string,
    patch: Partial<Omit<FilmLocation, 'id' | 'projectId' | 'ownerUid' | 'createdAt' | 'updatedAt'>>
  ): Promise<void> {
    const path = `film_projects/${projectId}/locations/${locationId}`;
    try {
      await updateDoc(doc(db, path), { ...patch, updatedAt: serverTimestamp() });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },
  async deleteLocation(projectId: string, locationId: string): Promise<void> {
    const path = `film_projects/${projectId}/locations/${locationId}`;
    try {
      await deleteDoc(doc(db, path));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  // Shots
  async listShots(projectId: string): Promise<FilmShot[]> {
    const rows = await listSub<FilmShot>(projectId, 'shots', 150);
    return rows.sort((a, b) => a.sceneNumber - b.sceneNumber || a.shotNumber - b.shotNumber);
  },
  async createShot(
    projectId: string,
    input: Omit<FilmShot, 'id' | 'projectId' | 'ownerUid' | 'createdAt' | 'updatedAt'>
  ): Promise<FilmShot> {
    const uid = requireUid();
    const id = newFilmId('sht');
    const path = `film_projects/${projectId}/shots/${id}`;
    const data = {
      sceneId: (input.sceneId || '').slice(0, 128),
      sceneNumber: Math.max(0, Math.round(Number(input.sceneNumber) || 0)),
      shotNumber: Math.max(1, Math.round(Number(input.shotNumber) || 1)),
      title: input.title.trim().slice(0, 160),
      shotType: input.shotType,
      locationId: (input.locationId || '').slice(0, 128),
      characterNames: (input.characterNames || '').slice(0, 600),
      cameraMovement: (input.cameraMovement || '').slice(0, 300),
      lensFraming: (input.lensFraming || '').slice(0, 300),
      prompt: (input.prompt || '').slice(0, 4000),
      durationSec: Math.max(0.5, Number(input.durationSec) || 5),
      source: input.source,
      clipUrl: (input.clipUrl || '').slice(0, 500),
      status: input.status,
      projectId,
      ownerUid: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, path), data);
      return { id, ...data };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },
  async updateShot(
    projectId: string,
    shotId: string,
    patch: Partial<Omit<FilmShot, 'id' | 'projectId' | 'ownerUid' | 'createdAt' | 'updatedAt'>>
  ): Promise<void> {
    const path = `film_projects/${projectId}/shots/${shotId}`;
    try {
      await updateDoc(doc(db, path), { ...patch, updatedAt: serverTimestamp() });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },
  async deleteShot(projectId: string, shotId: string): Promise<void> {
    const path = `film_projects/${projectId}/shots/${shotId}`;
    try {
      await deleteDoc(doc(db, path));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },
};
