import type {
  AudioAssetCategory,
  DirectorShotItem,
  FilmStudioCapabilities,
  ShotType,
  VideoAspectRatio,
  VideoMode,
  VideoResolution,
} from '../types/filmStudio';

async function filmRequest<T>(
  url: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (options.body && !(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errMsg =
      typeof (data as { error?: string }).error === 'string'
        ? (data as { error: string }).error
        : `Request failed (HTTP ${res.status})`;
    const err = new Error(errMsg) as Error & { code?: string; status?: number };
    err.code = (data as { code?: string }).code;
    err.status = res.status;
    throw err;
  }
  return data as T;
}

export interface GeneratedScreenplayResult {
  title: string;
  logline: string;
  structure: string;
  content: string;
  scenes: Array<{
    sceneNumber: number;
    title: string;
    location: string;
    intExt: string;
    timeOfDay: string;
    characterNames: string;
    action: string;
    dialogue: string;
    cameraPosition: string;
    cameraMovement: string;
    lensFraming: string;
    shotType: ShotType;
    lighting: string;
    atmosphere: string;
    soundDesign: string;
    durationSec: number;
  }>;
}

export interface CompiledContinuityResult {
  characterStates: string;
  clothing: string;
  location: string;
  props: string;
  lighting: string;
  timeOfDay: string;
  cameraStyle: string;
  previousEnding: string;
  characterPositions: string;
  storyProgression: string;
  instructions: string;
}

export interface DirectorPlanResult {
  summary: string;
  toneNotes: string;
  continuityChecklist: string;
  shots: DirectorShotItem[];
  estimatedJobs: number;
  estimatedCostUsd: number;
  providerId: string;
  requiresApproval: boolean;
}

export const filmStudioApi = {
  getCapabilities: (token: string) =>
    filmRequest<FilmStudioCapabilities>('/api/film/capabilities', {}, token),

  uploadMedia: (file: File, token: string) => {
    const form = new FormData();
    form.append('file', file);
    return filmRequest<{
      url: string;
      filename: string;
      mimeType: string;
      kind: 'images' | 'audio' | 'videos';
      size: number;
    }>('/api/film/upload', { method: 'POST', body: form }, token);
  },

  generateScreenplay: (
    payload: {
      projectTitle: string;
      genre: string;
      visualStyle: string;
      idea: string;
      targetMinutes: number;
      existingCharacters?: Array<{ name: string; role?: string; personality?: string }>;
      revisionInstruction?: string;
      previousScript?: string;
    },
    token: string
  ) =>
    filmRequest<GeneratedScreenplayResult>(
      '/api/film/screenplay/generate',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  compileContinuity: (
    payload: {
      projectTitle: string;
      visualStyle: string;
      scene: {
        sceneNumber: number;
        title: string;
        location: string;
        intExt: string;
        timeOfDay: string;
        characterNames: string;
        action: string;
        lighting: string;
        atmosphere: string;
        cameraPosition: string;
        lensFraming: string;
        shotType: string;
      };
      previousSceneEnding?: string;
      props?: string;
      characterPositions?: string;
      characters?: Array<{
        name: string;
        facialTraits?: string;
        physicalAppearance?: string;
        clothing?: string;
      }>;
    },
    token: string
  ) =>
    filmRequest<CompiledContinuityResult>(
      '/api/film/continuity/compile',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  createDirectorPlan: (
    payload: {
      projectTitle: string;
      visualStyle: string;
      screenplay: string;
      characters: Array<{
        name: string;
        role?: string;
        clothing?: string;
        facialTraits?: string;
        physicalAppearance?: string;
      }>;
      providerId: string;
      maxShots: number;
    },
    token: string
  ) =>
    filmRequest<DirectorPlanResult>(
      '/api/film/director/plan',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  generateVideoClip: (
    payload: {
      providerId: string;
      prompt: string;
      continuityPrompt?: string;
      mode: VideoMode;
      durationSec: number;
      aspectRatio: VideoAspectRatio;
      resolution: VideoResolution;
      referenceImageUrl?: string;
      approvedByAdmin: boolean;
    },
    token: string
  ) =>
    filmRequest<{
      ok: boolean;
      providerId: string;
      model: string;
      filename: string;
      url: string;
      durationSec: number;
      bytes: number;
    }>('/api/film/video/generate', { method: 'POST', body: JSON.stringify(payload) }, token),

  generateTtsAudio: (
    payload: {
      text: string;
      voice: 'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr';
      style: string;
      model: 'gemini-3.8-flash-lite-tts' | 'gemini-3.8-flash-tts';
      language?: string;
      name?: string;
      category?: AudioAssetCategory;
    },
    token: string
  ) =>
    filmRequest<{
      ok: boolean;
      url: string;
      filename: string;
      mimeType: string;
      voice: string;
      model: string;
      durationSec: number;
    }>('/api/film/audio/tts', { method: 'POST', body: JSON.stringify(payload) }, token),

  exportTimeline: (
    payload: {
      name: string;
      resolution: '1280x720' | '1920x1080';
      fps: number;
      clips: Array<{
        url: string;
        trimStartSec: number;
        trimEndSec: number;
        volume: number;
      }>;
      audioTracks: Array<{
        url: string;
        startTimeSec: number;
        volume: number;
      }>;
    },
    token: string
  ) =>
    filmRequest<{
      ok: boolean;
      url: string;
      filename: string;
      bytes: number;
    }>('/api/film/timeline/export', { method: 'POST', body: JSON.stringify(payload) }, token),
};
