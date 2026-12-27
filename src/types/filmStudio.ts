export type FilmProjectStatus =
  | 'development'
  | 'pre_production'
  | 'production'
  | 'post_production'
  | 'completed'
  | 'archived';

export type ScreenplayFormat = 'fountain' | 'standard_screenplay';
export type ScreenplayStatus = 'draft' | 'revised' | 'locked';

export type IntExtType = 'INT' | 'EXT' | 'INT/EXT';
export type TimeOfDayType =
  | 'DAWN'
  | 'DAY'
  | 'DUSK'
  | 'NIGHT'
  | 'MAGIC_HOUR'
  | 'CONTINUOUS';

export type ShotType =
  | 'wide'
  | 'medium'
  | 'close_up'
  | 'extreme_close_up'
  | 'tracking'
  | 'over_the_shoulder'
  | 'establishing'
  | 'pov';

export type FilmSceneStatus = 'planned' | 'ready' | 'generating' | 'approved';

export type VideoMode = 'text_to_video' | 'image_to_video' | 'reference_image';
export type VideoAspectRatio = '16:9' | '9:16';
export type VideoResolution = '360p' | '720p' | '1080p' | '4k';
export type VideoJobStatus =
  | 'awaiting_approval'
  | 'queued'
  | 'running'
  | 'completed'
  | 'failed'
  | 'approved'
  | 'rejected';

export type AudioAssetCategory = 'voice_over' | 'dialogue' | 'sfx' | 'music';
export type AudioAssetSource = 'ai_tts' | 'upload' | 'library';

export type DirectorPlanStatus =
  | 'awaiting_approval'
  | 'approved'
  | 'rejected'
  | 'dispatched';

export type TimelineExportStatus = 'idle' | 'exporting' | 'completed' | 'failed';
export type TransitionType = 'cut' | 'fade' | 'cross_dissolve';

export interface FilmProject {
  id: string;
  title: string;
  description: string;
  genre: string;
  visualStyle: string;
  status: FilmProjectStatus;
  budgetUsd: number;
  version: string;
  archived: boolean;
  posterUrl?: string;
  assetsNote?: string;
  historyLog?: string;
  ownerUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FilmScreenplay {
  id: string;
  projectId: string;
  title: string;
  logline: string;
  structure: string;
  content: string;
  format: ScreenplayFormat;
  version: number;
  status: ScreenplayStatus;
  sceneCount: number;
  ownerUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FilmRevision {
  id: string;
  projectId: string;
  version: number;
  note: string;
  content: string;
  ownerUid: string;
  createdAt?: unknown;
}

export interface FilmCharacter {
  id: string;
  projectId: string;
  name: string;
  role: string;
  referencePhotoUrl: string;
  facialTraits: string;
  physicalAppearance: string;
  clothing: string;
  personality: string;
  voiceProfile: string;
  dialogueStyle: string;
  relationships: string;
  characterArc: string;
  sceneHistory: string;
  ownerUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FilmScene {
  id: string;
  projectId: string;
  sceneNumber: number;
  title: string;
  location: string;
  intExt: IntExtType;
  timeOfDay: TimeOfDayType;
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
  continuityNotes: string;
  status: FilmSceneStatus;
  ownerUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FilmVideoJob {
  id: string;
  projectId: string;
  sceneId: string;
  sceneNumber: number;
  provider: string;
  model: string;
  mode: VideoMode;
  prompt: string;
  continuityPrompt: string;
  referenceImageUrl: string;
  durationSec: number;
  aspectRatio: VideoAspectRatio;
  resolution: VideoResolution;
  status: VideoJobStatus;
  attempts: number;
  errorMessage: string;
  outputUrl: string;
  approved: boolean;
  estimatedCostUsd: number;
  ownerUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FilmContinuityLog {
  id: string;
  projectId: string;
  sceneId: string;
  sceneNumber: number;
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
  ownerUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TimelineClipItem {
  id: string;
  jobId?: string;
  sceneNumber: number;
  title: string;
  url: string;
  sourceDurationSec: number;
  trimStartSec: number;
  trimEndSec: number;
  transition: TransitionType;
  volume: number;
}

export interface TimelineAudioItem {
  id: string;
  assetId?: string;
  name: string;
  trackType: AudioAssetCategory;
  url: string;
  startTimeSec: number;
  durationSec: number;
  volume: number;
}

export interface TimelineTitleItem {
  id: string;
  text: string;
  startTimeSec: number;
  durationSec: number;
  position: 'center' | 'lower_third' | 'top';
}

export interface TimelineSubtitleItem {
  id: string;
  text: string;
  startTimeSec: number;
  endTimeSec: number;
}

export interface FilmTimeline {
  id: string;
  projectId: string;
  name: string;
  fps: number;
  resolution: '1280x720' | '1920x1080';
  clipsJson: string;
  audioTracksJson: string;
  titlesJson: string;
  subtitlesJson: string;
  totalDurationSec: number;
  exportStatus: TimelineExportStatus;
  exportUrl: string;
  exportError: string;
  ownerUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FilmAudioAsset {
  id: string;
  projectId: string;
  name: string;
  category: AudioAssetCategory;
  source: AudioAssetSource;
  url: string;
  voice: string;
  transcript: string;
  durationSec: number;
  volume: number;
  startTimeSec: number;
  licenseNote: string;
  sceneId: string;
  ownerUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DirectorShotItem {
  shotNumber: number;
  sceneNumber: number;
  title: string;
  shotType: ShotType;
  cameraMovement: string;
  lensFraming: string;
  lighting: string;
  durationSec: number;
  cinematicPrompt: string;
  continuityInstructions: string;
  charactersInFrame: string[];
  estimatedCostUsd: number;
}

export interface FilmDirectorPlan {
  id: string;
  projectId: string;
  screenplayId: string;
  summary: string;
  toneNotes: string;
  shotsJson: string;
  continuityChecklist: string;
  estimatedJobs: number;
  estimatedCostUsd: number;
  status: DirectorPlanStatus;
  approvalNote: string;
  ownerUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface VideoProviderInfo {
  id: string;
  label: string;
  model: string;
  configured: boolean;
  requiresPaidKey: boolean;
  modes: VideoMode[];
  minDurationSec: number;
  maxDurationSec: number;
  aspectRatios: VideoAspectRatio[];
  resolutions: VideoResolution[];
  supportsReferenceImage: boolean;
  estimatedUsdPerSecond: number;
  note: string;
}

export interface FilmStudioCapabilities {
  geminiConfigured: boolean;
  ffmpegAvailable: boolean;
  ffmpegVersion: string;
  customVideoApiConfigured: boolean;
  providers: VideoProviderInfo[];
  ttsVoices: string[];
  ttsModels: Array<{ id: string; label: string; description: string }>;
}

export const SHOT_TYPE_LABELS: Record<ShotType, string> = {
  wide: 'Wide Shot',
  medium: 'Medium Shot',
  close_up: 'Close-Up',
  extreme_close_up: 'Extreme Close-Up',
  tracking: 'Tracking Shot',
  over_the_shoulder: 'Over-the-Shoulder',
  establishing: 'Establishing Shot',
  pov: 'Point-of-View',
};

export type FlowClipKind = 'video' | 'image';
export type FlowClipStatus = 'imported' | 'in_review' | 'approved' | 'rejected';

export interface FilmFlowClip {
  id: string;
  projectId: string;
  title: string;
  kind: FlowClipKind;
  url: string;
  prompt: string;
  flowNotes: string;
  sceneId: string;
  sceneNumber: number;
  characterIds: string;
  characterNames: string;
  durationSec: number;
  width: number;
  height: number;
  status: FlowClipStatus;
  historyLog: string;
  sentToEditor: boolean;
  ownerUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FilmLocation {
  id: string;
  projectId: string;
  name: string;
  intExt: IntExtType;
  timeOfDay: TimeOfDayType;
  description: string;
  lightingNotes: string;
  atmosphere: string;
  referenceImageUrl: string;
  ownerUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type ShotSource = 'planned' | 'google_flow' | 'google_veo' | 'upload';
export type ShotStatus = 'planned' | 'in_progress' | 'review' | 'approved' | 'rejected';

export interface FilmShot {
  id: string;
  projectId: string;
  sceneId: string;
  sceneNumber: number;
  shotNumber: number;
  title: string;
  shotType: ShotType;
  locationId: string;
  characterNames: string;
  cameraMovement: string;
  lensFraming: string;
  prompt: string;
  durationSec: number;
  source: ShotSource;
  clipUrl: string;
  status: ShotStatus;
  ownerUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

