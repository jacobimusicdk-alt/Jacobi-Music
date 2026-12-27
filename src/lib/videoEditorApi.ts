import type {
  EditorAssetKind,
  EditorCapabilities,
  EditorFps,
  EditorResolution,
  EditorTimelineState,
  ImportableServerMedia,
  ServerRenderJobStatus,
} from '../types/videoEditor';

async function editorRequest<T>(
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
    const msg =
      typeof (data as { error?: string }).error === 'string'
        ? (data as { error: string }).error
        : `Request failed (HTTP ${res.status})`;
    throw new Error(msg);
  }
  return data as T;
}

export interface UploadedEditorMedia {
  url: string;
  filename: string;
  originalName: string;
  kind: EditorAssetKind;
  mimeType: string;
  sizeBytes: number;
  durationSec: number;
  width: number;
  height: number;
  hasAudio: boolean;
}

export const videoEditorApi = {
  getCapabilities: (token: string) =>
    editorRequest<EditorCapabilities>('/api/editor/capabilities', {}, token),

  uploadMedia: (file: File, token: string) => {
    const form = new FormData();
    form.append('file', file);
    return editorRequest<UploadedEditorMedia>(
      '/api/editor/upload',
      { method: 'POST', body: form },
      token
    );
  },

  probeMedia: (url: string, token: string) =>
    editorRequest<{
      url: string;
      kind: EditorAssetKind;
      filename: string;
      sizeBytes: number;
      durationSec: number;
      width: number;
      height: number;
      hasVideo: boolean;
      hasAudio: boolean;
    }>('/api/editor/probe', { method: 'POST', body: JSON.stringify({ url }) }, token),

  listImportableMedia: (token: string) =>
    editorRequest<{ items: ImportableServerMedia[] }>('/api/editor/media/importable', {}, token),

  startRender: (
    payload: {
      projectTitle: string;
      resolution: EditorResolution;
      fps: EditorFps;
      timeline: EditorTimelineState;
    },
    token: string
  ) =>
    editorRequest<ServerRenderJobStatus>(
      '/api/editor/render',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  listRenderJobs: (token: string) =>
    editorRequest<{ jobs: ServerRenderJobStatus[] }>('/api/editor/jobs', {}, token),

  getRenderJob: (jobId: string, token: string) =>
    editorRequest<ServerRenderJobStatus>(`/api/editor/jobs/${encodeURIComponent(jobId)}`, {}, token),

  cancelRenderJob: (jobId: string, token: string) =>
    editorRequest<ServerRenderJobStatus>(
      `/api/editor/jobs/${encodeURIComponent(jobId)}/cancel`,
      { method: 'POST' },
      token
    ),
};
