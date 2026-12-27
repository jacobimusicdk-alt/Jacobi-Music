import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { auth, db, storage } from './firebase';
import { handleFirestoreError, newFilmId, OperationType } from './filmStudioDb';
import type {
  EditorAssetDoc,
  EditorProjectDoc,
  EditorRenderJobDoc,
} from '../types/videoEditor';

function requireUid(): string {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('Sign in with your verified Google admin account to access Video Editor projects.');
  }
  return uid;
}

export const editorDb = {
  // -------- Projects --------
  async listProjects(): Promise<EditorProjectDoc[]> {
    const uid = auth.currentUser?.uid;
    if (!uid) return [];
    const path = 'editor_projects';
    try {
      const q = query(collection(db, path), where('ownerUid', '==', uid), limit(50));
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<EditorProjectDoc, 'id'>),
      }));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },

  async createProject(
    input: Omit<EditorProjectDoc, 'id' | 'ownerUid' | 'createdAt' | 'updatedAt'>
  ): Promise<EditorProjectDoc> {
    const uid = requireUid();
    const id = newFilmId('edp');
    const path = `editor_projects/${id}`;
    const docData = {
      title: input.title.trim().slice(0, 140),
      description: (input.description || '').slice(0, 1000),
      fps: input.fps,
      resolution: input.resolution,
      aspectRatio: input.aspectRatio,
      timelineJson: input.timelineJson.slice(0, 450000),
      durationSec: Math.max(0, Number(input.durationSec) || 0),
      ownerUid: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'editor_projects', id), docData);
      return { id, ...docData };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  async updateProject(
    id: string,
    patch: Partial<
      Pick<
        EditorProjectDoc,
        'title' | 'description' | 'fps' | 'resolution' | 'aspectRatio' | 'timelineJson' | 'durationSec'
      >
    >
  ): Promise<void> {
    const path = `editor_projects/${id}`;
    try {
      await updateDoc(doc(db, 'editor_projects', id), {
        ...patch,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async deleteProject(id: string): Promise<void> {
    const path = `editor_projects/${id}`;
    try {
      await deleteDoc(doc(db, 'editor_projects', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  // -------- Media Assets --------
  async listAssets(): Promise<EditorAssetDoc[]> {
    const uid = auth.currentUser?.uid;
    if (!uid) return [];
    const path = 'editor_assets';
    try {
      const q = query(collection(db, path), where('ownerUid', '==', uid), limit(150));
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<EditorAssetDoc, 'id'>),
      }));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },

  async createAsset(
    input: Omit<EditorAssetDoc, 'id' | 'ownerUid' | 'createdAt' | 'updatedAt'>
  ): Promise<EditorAssetDoc> {
    const uid = requireUid();
    const id = newFilmId('eda');
    const path = `editor_assets/${id}`;
    const docData = {
      name: input.name.trim().slice(0, 160),
      folder: (input.folder || 'General').trim().slice(0, 60),
      kind: input.kind,
      source: input.source,
      url: input.url.slice(0, 500),
      storageUrl: (input.storageUrl || '').slice(0, 600),
      mimeType: (input.mimeType || '').slice(0, 100),
      durationSec: Math.max(0, Number(input.durationSec) || 0),
      width: Math.max(0, Math.round(Number(input.width) || 0)),
      height: Math.max(0, Math.round(Number(input.height) || 0)),
      sizeBytes: Math.max(0, Math.round(Number(input.sizeBytes) || 0)),
      ownerUid: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'editor_assets', id), docData);
      return { id, ...docData };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  async updateAsset(
    id: string,
    patch: Partial<Pick<EditorAssetDoc, 'name' | 'folder' | 'storageUrl'>>
  ): Promise<void> {
    const path = `editor_assets/${id}`;
    try {
      await updateDoc(doc(db, 'editor_assets', id), {
        ...patch,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async deleteAsset(id: string): Promise<void> {
    const path = `editor_assets/${id}`;
    try {
      await deleteDoc(doc(db, 'editor_assets', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  // -------- Render Jobs History --------
  async listRenderJobs(): Promise<EditorRenderJobDoc[]> {
    const uid = auth.currentUser?.uid;
    if (!uid) return [];
    const path = 'editor_render_jobs';
    try {
      const q = query(collection(db, path), where('ownerUid', '==', uid), limit(40));
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<EditorRenderJobDoc, 'id'>),
      }));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },

  async createRenderJob(
    input: Omit<EditorRenderJobDoc, 'id' | 'ownerUid' | 'createdAt' | 'updatedAt'>
  ): Promise<EditorRenderJobDoc> {
    const uid = requireUid();
    const id = newFilmId('erj');
    const path = `editor_render_jobs/${id}`;
    const docData = {
      ...input,
      errorMessage: (input.errorMessage || '').slice(0, 1000),
      outputUrl: (input.outputUrl || '').slice(0, 500),
      storageUrl: (input.storageUrl || '').slice(0, 600),
      ownerUid: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'editor_render_jobs', id), docData);
      return { id, ...docData };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  async updateRenderJob(
    id: string,
    patch: Partial<
      Pick<
        EditorRenderJobDoc,
        'status' | 'progress' | 'stage' | 'outputUrl' | 'storageUrl' | 'sizeBytes' | 'errorMessage'
      >
    >
  ): Promise<void> {
    const path = `editor_render_jobs/${id}`;
    try {
      await updateDoc(doc(db, 'editor_render_jobs', id), {
        ...patch,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },
};

export async function uploadAssetToFirebaseStorage(
  localUrl: string,
  filename: string
): Promise<string> {
  const uid = requireUid();
  const res = await fetch(localUrl);
  if (!res.ok) {
    throw new Error(`Could not fetch local asset (${res.status}) for cloud backup.`);
  }
  const blob = await res.blob();
  const safeName = filename.replace(/[^a-zA-Z0-9._-]/g, '_');
  const storageRef = ref(storage, `video-editor/${uid}/${Date.now()}_${safeName}`);
  await uploadBytes(storageRef, blob, { contentType: blob.type || undefined });
  return getDownloadURL(storageRef);
}
