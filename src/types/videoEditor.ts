export type EditorResolution = '1280x720' | '1920x1080' | '3840x2160';
export type EditorFps = 24 | 25 | 30 | 60;
export type EditorAspectRatio = '16:9' | '9:16' | '1:1';
export type EditorAssetKind = 'video' | 'image' | 'audio';
export type EditorAssetSource = 'upload' | 'firebase_storage' | 'ai_film' | 'library';

export type EditorTransitionType =
  | 'none'
  | 'fade'
  | 'dissolve'
  | 'wipeleft'
  | 'wiperight'
  | 'slideleft'
  | 'fadeblack';

export type EditorOverlayKind =
  | 'title'
  | 'lower_third'
  | 'subtitle'
  | 'opening_credits'
  | 'end_credits';

export type EditorTextAnimation = 'none' | 'fade' | 'slide_up' | 'credits_scroll';
export type EditorTextPosition = 'center' | 'top' | 'bottom' | 'lower_third';
export type EditorFontKey = 'sans' | 'serif' | 'mono';

export type PipPositionPreset =
  | 'top_left'
  | 'top_right'
  | 'bottom_left'
  | 'bottom_right'
  | 'center'
  | 'custom';

export interface ClipColorEffects {
  brightness: number; // -0.5 to 0.5 (0 = neutral)
  contrast: number; // 0.5 to 2.0 (1 = neutral)
  saturation: number; // 0 to 3.0 (1 = neutral)
  exposure: number; // -1 to 1 (mapped to gamma)
  temperature: number; // 3000 to 10000 Kelvin (6500 = neutral)
  gradeR: number; // -0.4 to 0.4 midtone shift
  gradeG: number; // -0.4 to 0.4
  gradeB: number; // -0.4 to 0.4
  blur: number; // 0 to 10
  sharpen: number; // 0 to 3
}

export interface ClipTransform {
  zoom: number; // 1.0 to 2.5
  rotation: number; // degrees -180 to 180
  cropTop: number; // 0 to 35%
  cropBottom: number;
  cropLeft: number;
  cropRight: number;
  pipScale: number; // 0.15 to 1.0 (for V2 layer)
  pipPosition: PipPositionPreset;
  pipX: number; // 0 to 100% (when custom)
  pipY: number; // 0 to 100% (when custom)
  opacity: number; // 0 to 1
}

export interface EditorVideoClip {
  id: string;
  assetId?: string;
  track: 'v1' | 'v2';
  kind: 'video' | 'image';
  name: string;
  url: string;
  startTime: number; // placement on timeline (seconds)
  sourceDuration: number; // original media duration
  trimStart: number; // in-point within source media
  trimEnd: number; // out-point within source media
  speed: number; // 0.25 to 4
  reversed: boolean;
  volume: number; // 0 to 2
  muted: boolean;
  fadeIn: number; // seconds
  fadeOut: number; // seconds
  transitionOut: EditorTransitionType;
  transitionDuration: number; // seconds
  transform: ClipTransform;
  effects: ClipColorEffects;
}

export interface EditorAudioClip {
  id: string;
  assetId?: string;
  track: 'a1' | 'a2' | 'a3'; // a1=Dialogue, a2=Music, a3=SFX
  name: string;
  url: string;
  startTime: number;
  sourceDuration: number;
  trimStart: number;
  trimEnd: number;
  volume: number; // 0 to 2
  muted: boolean;
  fadeIn: number;
  fadeOut: number;
}

export interface EditorTextOverlay {
  id: string;
  kind: EditorOverlayKind;
  text: string;
  subtext?: string;
  startTime: number;
  duration: number;
  font: EditorFontKey;
  fontSize: number; // px relative to 720p height
  color: string; // hex #FFFFFF
  bgBox: boolean;
  bgOpacity: number; // 0 to 1
  position: EditorTextPosition;
  animation: EditorTextAnimation;
}

export interface EditorTrackState {
  muted: boolean;
  locked: boolean;
}

export interface EditorTimelineState {
  videoClips: EditorVideoClip[];
  audioClips: EditorAudioClip[];
  textOverlays: EditorTextOverlay[];
  tracks: {
    v1: EditorTrackState;
    v2: EditorTrackState;
    tx: EditorTrackState;
    a1: EditorTrackState;
    a2: EditorTrackState;
    a3: EditorTrackState;
  };
}

export interface EditorProjectDoc {
  id: string;
  title: string;
  description: string;
  fps: EditorFps;
  resolution: EditorResolution;
  aspectRatio: EditorAspectRatio;
  timelineJson: string;
  durationSec: number;
  ownerUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface EditorAssetDoc {
  id: string;
  name: string;
  folder: string;
  kind: EditorAssetKind;
  source: EditorAssetSource;
  url: string;
  storageUrl: string;
  mimeType: string;
  durationSec: number;
  width: number;
  height: number;
  sizeBytes: number;
  ownerUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type RenderJobStatus = 'queued' | 'rendering' | 'completed' | 'failed' | 'cancelled';

export interface EditorRenderJobDoc {
  id: string;
  projectId: string;
  projectTitle: string;
  serverJobId: string;
  status: RenderJobStatus;
  progress: number;
  stage: string;
  resolution: EditorResolution;
  fps: EditorFps;
  outputUrl: string;
  storageUrl: string;
  sizeBytes: number;
  errorMessage: string;
  ownerUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface EditorCapabilities {
  ffmpegAvailable: boolean;
  ffmpegVersion: string;
  ffprobeAvailable: boolean;
  h264Available: boolean;
  aacAvailable: boolean;
  fontsAvailable: Record<EditorFontKey, boolean>;
  supportedResolutions: EditorResolution[];
  supportedFps: EditorFps[];
  firebaseStorageBucket: string;
  activeJobs: number;
}

export interface ServerRenderJobStatus {
  id: string;
  projectTitle: string;
  status: RenderJobStatus;
  progress: number;
  stage: string;
  resolution: EditorResolution;
  fps: EditorFps;
  outputUrl: string;
  sizeBytes: number;
  errorMessage: string;
  startedAt: string;
  finishedAt: string | null;
}

export interface ImportableServerMedia {
  url: string;
  filename: string;
  kind: EditorAssetKind;
  sizeBytes: number;
  modifiedAt: string;
}

export const DEFAULT_COLOR_EFFECTS: ClipColorEffects = {
  brightness: 0,
  contrast: 1,
  saturation: 1,
  exposure: 0,
  temperature: 6500,
  gradeR: 0,
  gradeG: 0,
  gradeB: 0,
  blur: 0,
  sharpen: 0,
};

export const DEFAULT_CLIP_TRANSFORM: ClipTransform = {
  zoom: 1,
  rotation: 0,
  cropTop: 0,
  cropBottom: 0,
  cropLeft: 0,
  cropRight: 0,
  pipScale: 0.32,
  pipPosition: 'bottom_right',
  pipX: 65,
  pipY: 60,
  opacity: 1,
};

export function createEmptyTimeline(): EditorTimelineState {
  return {
    videoClips: [],
    audioClips: [],
    textOverlays: [],
    tracks: {
      v1: { muted: false, locked: false },
      v2: { muted: false, locked: false },
      tx: { muted: false, locked: false },
      a1: { muted: false, locked: false },
      a2: { muted: false, locked: false },
      a3: { muted: false, locked: false },
    },
  };
}

export function getClipEffectiveDuration(clip: {
  trimStart: number;
  trimEnd: number;
  speed?: number;
}): number {
  const raw = Math.max(0.1, clip.trimEnd - clip.trimStart);
  const spd = clip.speed && clip.speed > 0 ? clip.speed : 1;
  return raw / spd;
}

export function computeTimelineDuration(tl: EditorTimelineState): number {
  let maxEnd = 0;
  for (const c of tl.videoClips) {
    const end = c.startTime + getClipEffectiveDuration(c);
    if (end > maxEnd) maxEnd = end;
  }
  for (const a of tl.audioClips) {
    const end = a.startTime + Math.max(0.1, a.trimEnd - a.trimStart);
    if (end > maxEnd) maxEnd = end;
  }
  for (const t of tl.textOverlays) {
    const end = t.startTime + Math.max(0.5, t.duration);
    if (end > maxEnd) maxEnd = end;
  }
  return Number(maxEnd.toFixed(2));
}

export function formatTimecode(seconds: number, fps = 30): string {
  const s = Math.max(0, seconds);
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = Math.floor(s % 60);
  const frames = Math.floor((s - Math.floor(s)) * fps) % fps;
  return [
    String(hrs).padStart(2, '0'),
    String(mins).padStart(2, '0'),
    String(secs).padStart(2, '0'),
    String(frames).padStart(2, '0'),
  ].join(':');
}

export function buildCssFilterForEffects(fx: ClipColorEffects): string {
  const brightness = Math.max(0.2, Math.min(2.2, 1 + fx.brightness + fx.exposure * 0.45));
  const contrast = Math.max(0.4, Math.min(2.5, fx.contrast));
  const saturate = Math.max(0, Math.min(3, fx.saturation));
  // Subtle visual approximation of Kelvin white balance
  const warmShift = (6500 - fx.temperature) / 3500; // positive = warmer
  const sepia = Math.max(0, Math.min(0.45, warmShift * 0.35 + fx.gradeR * 0.25));
  const hue = Math.max(-30, Math.min(30, -warmShift * 10 + (fx.gradeB - fx.gradeR) * 35 + fx.gradeG * 20));
  const blur = Math.max(0, fx.blur * 0.8);
  const parts = [
    `brightness(${brightness.toFixed(3)})`,
    `contrast(${contrast.toFixed(3)})`,
    `saturate(${saturate.toFixed(3)})`,
  ];
  if (sepia > 0.005) parts.push(`sepia(${sepia.toFixed(3)})`);
  if (Math.abs(hue) > 0.4) parts.push(`hue-rotate(${hue.toFixed(1)}deg)`);
  if (blur > 0.05) parts.push(`blur(${blur.toFixed(1)}px)`);
  return parts.join(' ');
}
