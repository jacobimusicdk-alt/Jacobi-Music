import { execFile, spawn, type ChildProcess } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import express, { type Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { requireAdmin, type AdminRequest } from './auth.ts';
import type {
  EditorCapabilities,
  EditorFontKey,
  EditorFps,
  EditorResolution,
  EditorTimelineState,
  EditorTransitionType,
  EditorVideoClip,
  ImportableServerMedia,
  ServerRenderJobStatus,
} from '../src/types/videoEditor.ts';

const execFileAsync = promisify(execFile);

const UPLOADS_ROOT = path.resolve(process.cwd(), 'uploads');
const IMAGES_DIR = path.join(UPLOADS_ROOT, 'images');
const AUDIO_DIR = path.join(UPLOADS_ROOT, 'audio');
const VIDEOS_DIR = path.join(UPLOADS_ROOT, 'videos');

for (const dir of [IMAGES_DIR, AUDIO_DIR, VIDEOS_DIR]) {
  fs.mkdirSync(dir, { recursive: true });
}

const FONT_PATHS: Record<EditorFontKey, string> = {
  sans: '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
  serif: '/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf',
  mono: '/usr/share/fonts/truetype/jetbrains-mono/JetBrainsMono-Bold.ttf',
};

const FALLBACK_FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf';

function resolveFontFile(key: EditorFontKey): string {
  const candidate = FONT_PATHS[key];
  if (candidate && fs.existsSync(candidate)) return candidate;
  if (fs.existsSync(FALLBACK_FONT)) return FALLBACK_FONT;
  return FONT_PATHS.sans;
}

const ALLOWED_VIDEO_MIMES: Record<string, string> = {
  'video/mp4': '.mp4',
  'video/quicktime': '.mov',
  'video/webm': '.webm',
  'video/x-matroska': '.mkv',
};

const ALLOWED_IMAGE_MIMES: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const ALLOWED_AUDIO_MIMES: Record<string, string> = {
  'audio/mpeg': '.mp3',
  'audio/mp3': '.mp3',
  'audio/wav': '.wav',
  'audio/x-wav': '.wav',
  'audio/wave': '.wav',
  'audio/mp4': '.m4a',
  'audio/x-m4a': '.m4a',
  'audio/aac': '.aac',
  'audio/ogg': '.ogg',
  'audio/webm': '.webm',
};

const ALLOWED_XFADE_TYPES: ReadonlySet<EditorTransitionType> = new Set([
  'fade',
  'dissolve',
  'wipeleft',
  'wiperight',
  'slideleft',
  'fadeblack',
]);

function resolveSafeUploadPath(
  rawUrl: string
): { filePath: string; kind: 'video' | 'image' | 'audio'; filename: string } | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const match = rawUrl.match(/^\/uploads\/(images|audio|videos)\/([a-zA-Z0-9._-]+)$/);
  if (!match) return null;
  const dirName = match[1];
  const filename = match[2];
  const baseDir =
    dirName === 'images' ? IMAGES_DIR : dirName === 'audio' ? AUDIO_DIR : VIDEOS_DIR;
  const resolved = path.resolve(baseDir, filename);
  if (!resolved.startsWith(baseDir + path.sep) || !fs.existsSync(resolved)) {
    return null;
  }
  const kind = dirName === 'images' ? 'image' : dirName === 'audio' ? 'audio' : 'video';
  return { filePath: resolved, kind, filename };
}

function escapeFilterValue(value: string): string {
  return value.replace(/\\/g, '/').replace(/:/g, '\\:').replace(/'/g, "\\'");
}

function buildAtempoChain(rawSpeed: number): string[] {
  let s = Math.max(0.25, Math.min(4, rawSpeed));
  const filters: string[] = [];
  while (s < 0.5 - 1e-6) {
    filters.push('atempo=0.5');
    s /= 0.5;
  }
  while (s > 2.0 + 1e-6) {
    filters.push('atempo=2.0');
    s /= 2.0;
  }
  if (Math.abs(s - 1.0) > 0.005) {
    filters.push(`atempo=${s.toFixed(4)}`);
  }
  return filters;
}

function clamp(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, n));
}

function makeEven(n: number): number {
  const rounded = Math.round(n);
  return Math.max(2, rounded % 2 === 0 ? rounded : rounded - 1);
}

function sanitizeHexColor(raw: string): string {
  if (/^#[0-9a-fA-F]{6}$/.test(raw)) return raw;
  return '#FFFFFF';
}

function parseResolution(res: EditorResolution): { width: number; height: number } {
  if (res === '3840x2160') return { width: 3840, height: 2160 };
  if (res === '1920x1080') return { width: 1920, height: 1080 };
  return { width: 1280, height: 720 };
}

function getClipEffDur(clip: { trimStart: number; trimEnd: number; speed?: number }): number {
  const raw = Math.max(0.1, clip.trimEnd - clip.trimStart);
  const spd = clamp(clip.speed ?? 1, 0.25, 4);
  return raw / spd;
}

export interface ProbedMedia {
  durationSec: number;
  width: number;
  height: number;
  hasVideo: boolean;
  hasAudio: boolean;
  codecVideo: string;
  codecAudio: string;
}

export async function probeMediaFile(filePath: string): Promise<ProbedMedia> {
  const { stdout } = await execFileAsync(
    'ffprobe',
    [
      '-v',
      'error',
      '-print_format',
      'json',
      '-show_format',
      '-show_streams',
      filePath,
    ],
    { timeout: 10000 }
  );
  const parsed = JSON.parse(stdout || '{}') as {
    format?: { duration?: string };
    streams?: Array<{
      codec_type?: string;
      codec_name?: string;
      width?: number;
      height?: number;
      duration?: string;
    }>;
  };
  const streams = parsed.streams || [];
  const vStream = streams.find((s) => s.codec_type === 'video');
  const aStream = streams.find((s) => s.codec_type === 'audio');
  const rawDur = Number(parsed.format?.duration || vStream?.duration || aStream?.duration || 0);
  return {
    durationSec: Number.isFinite(rawDur) && rawDur > 0 ? Number(rawDur.toFixed(3)) : 0,
    width: Number(vStream?.width || 0),
    height: Number(vStream?.height || 0),
    hasVideo: Boolean(vStream),
    hasAudio: Boolean(aStream),
    codecVideo: vStream?.codec_name || '',
    codecAudio: aStream?.codec_name || '',
  };
}

let cachedCaps: { at: number; data: Omit<EditorCapabilities, 'activeJobs'> } | null = null;

async function detectCapabilities(): Promise<Omit<EditorCapabilities, 'activeJobs'>> {
  if (cachedCaps && Date.now() - cachedCaps.at < 60_000) {
    return cachedCaps.data;
  }
  let ffmpegAvailable = false;
  let ffmpegVersion = '';
  let ffprobeAvailable = false;
  let h264Available = false;
  let aacAvailable = false;

  try {
    const { stdout } = await execFileAsync('ffmpeg', ['-version'], { timeout: 5000 });
    ffmpegAvailable = true;
    ffmpegVersion = (stdout.split('\n')[0] || '').trim().slice(0, 100);
  } catch {
    ffmpegAvailable = false;
  }
  try {
    await execFileAsync('ffprobe', ['-version'], { timeout: 5000 });
    ffprobeAvailable = true;
  } catch {
    ffprobeAvailable = false;
  }
  if (ffmpegAvailable) {
    try {
      const { stdout } = await execFileAsync('ffmpeg', ['-encoders'], { timeout: 5000 });
      h264Available = /\blibx264\b/.test(stdout);
      aacAvailable = /\baac\b/.test(stdout);
    } catch {
      h264Available = false;
      aacAvailable = false;
    }
  }

  let bucket = '';
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { storageBucket?: string };
      bucket = cfg.storageBucket || '';
    }
  } catch {
    bucket = '';
  }

  const data: Omit<EditorCapabilities, 'activeJobs'> = {
    ffmpegAvailable,
    ffmpegVersion,
    ffprobeAvailable,
    h264Available,
    aacAvailable,
    fontsAvailable: {
      sans: fs.existsSync(FONT_PATHS.sans),
      serif: fs.existsSync(FONT_PATHS.serif),
      mono: fs.existsSync(FONT_PATHS.mono),
    },
    supportedResolutions: ['1280x720', '1920x1080', '3840x2160'],
    supportedFps: [24, 25, 30, 60],
    firebaseStorageBucket: bucket,
  };
  cachedCaps = { at: Date.now(), data };
  return data;
}

function parseTimecodeToSeconds(raw: string): number {
  const match = raw.match(/(\d+):(\d+):(\d+(?:\.\d+)?)/);
  if (!match) return 0;
  return Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]);
}

function computePipCoords(
  clip: EditorVideoClip,
  canvasW: number,
  canvasH: number,
  pipW: number,
  pipH: number
): { x: string; y: string } {
  const margin = Math.max(16, Math.round(canvasW * 0.025));
  const pos = clip.transform?.pipPosition || 'bottom_right';
  if (pos === 'top_left') return { x: String(margin), y: String(margin) };
  if (pos === 'top_right') return { x: `${canvasW - pipW - margin}`, y: String(margin) };
  if (pos === 'bottom_left') return { x: String(margin), y: `${canvasH - pipH - margin}` };
  if (pos === 'center') {
    return {
      x: `(${canvasW}-w)/2`,
      y: `(${canvasH}-h)/2`,
    };
  }
  if (pos === 'custom') {
    const px = Math.round(clamp(clip.transform.pipX ?? 60, 0, 100) / 100 * canvasW);
    const py = Math.round(clamp(clip.transform.pipY ?? 60, 0, 100) / 100 * canvasH);
    return { x: String(Math.max(0, Math.min(canvasW - 16, px))), y: String(Math.max(0, Math.min(canvasH - 16, py))) };
  }
  return { x: `${canvasW - pipW - margin}`, y: `${canvasH - pipH - margin}` };
}

function buildVideoFxFilters(
  clip: EditorVideoClip,
  targetW: number,
  targetH: number,
  fps: number,
  effDur: number,
  isPip: boolean
): string[] {
  const filters: string[] = [];
  const tf = clip.transform;
  const fx = clip.effects;

  const cropT = clamp(tf?.cropTop ?? 0, 0, 35) / 100;
  const cropB = clamp(tf?.cropBottom ?? 0, 0, 35) / 100;
  const cropL = clamp(tf?.cropLeft ?? 0, 0, 35) / 100;
  const cropR = clamp(tf?.cropRight ?? 0, 0, 35) / 100;
  if (cropT + cropB > 0.005 || cropL + cropR > 0.005) {
    const wFrac = Math.max(0.2, 1 - cropL - cropR).toFixed(4);
    const hFrac = Math.max(0.2, 1 - cropT - cropB).toFixed(4);
    filters.push(`crop=trunc(iw*${wFrac}/2)*2:trunc(ih*${hFrac}/2)*2:iw*${cropL.toFixed(4)}:ih*${cropT.toFixed(4)}`);
  }

  const rotDeg = clamp(tf?.rotation ?? 0, -180, 180);
  if (Math.abs(rotDeg) >= 0.5) {
    const rad = ((rotDeg * Math.PI) / 180).toFixed(5);
    filters.push(`rotate=${rad}:fillcolor=black`);
  }

  const zoom = clamp(tf?.zoom ?? 1, 1, 2.5);
  if (isPip) {
    const pipScale = clamp(tf?.pipScale ?? 0.32, 0.15, 1);
    const pipW = makeEven(targetW * pipScale);
    const pipH = makeEven(targetH * pipScale);
    if (zoom > 1.01) {
      const zw = makeEven(pipW * zoom);
      const zh = makeEven(pipH * zoom);
      filters.push(`scale=${zw}:${zh}:force_original_aspect_ratio=increase,crop=${pipW}:${pipH}`);
    } else {
      filters.push(`scale=${pipW}:${pipH}:force_original_aspect_ratio=decrease,pad=${pipW}:${pipH}:(ow-iw)/2:(oh-ih)/2:black@0`);
    }
  } else {
    const zw = makeEven(targetW * zoom);
    const zh = makeEven(targetH * zoom);
    if (zoom > 1.01) {
      filters.push(`scale=${zw}:${zh}:force_original_aspect_ratio=increase,crop=${targetW}:${targetH}`);
    } else {
      filters.push(
        `scale=${targetW}:${targetH}:force_original_aspect_ratio=decrease,pad=${targetW}:${targetH}:(ow-iw)/2:(oh-ih)/2:black`
      );
    }
  }

  // Color & tone grading
  const bright = clamp(fx?.brightness ?? 0, -0.5, 0.5);
  const contrast = clamp(fx?.contrast ?? 1, 0.4, 2.2);
  const sat = clamp(fx?.saturation ?? 1, 0, 3);
  const exp = clamp(fx?.exposure ?? 0, -1, 1);
  const gamma = clamp(Math.pow(2, exp * 0.6), 0.35, 2.8);
  if (
    Math.abs(bright) > 0.005 ||
    Math.abs(contrast - 1) > 0.005 ||
    Math.abs(sat - 1) > 0.005 ||
    Math.abs(gamma - 1) > 0.005
  ) {
    filters.push(
      `eq=brightness=${bright.toFixed(3)}:contrast=${contrast.toFixed(3)}:saturation=${sat.toFixed(3)}:gamma=${gamma.toFixed(3)}`
    );
  }

  const temp = clamp(fx?.temperature ?? 6500, 3000, 10000);
  if (Math.abs(temp - 6500) >= 80) {
    filters.push(`colortemperature=temperature=${Math.round(temp)}`);
  }

  const gR = clamp(fx?.gradeR ?? 0, -0.4, 0.4);
  const gG = clamp(fx?.gradeG ?? 0, -0.4, 0.4);
  const gB = clamp(fx?.gradeB ?? 0, -0.4, 0.4);
  if (Math.abs(gR) > 0.01 || Math.abs(gG) > 0.01 || Math.abs(gB) > 0.01) {
    filters.push(`colorbalance=rm=${gR.toFixed(3)}:gm=${gG.toFixed(3)}:bm=${gB.toFixed(3)}`);
  }

  const blurVal = clamp(fx?.blur ?? 0, 0, 10);
  if (blurVal >= 0.3) {
    const radius = Math.max(1, Math.min(12, Math.round(blurVal * 1.1)));
    filters.push(`boxblur=${radius}:1`);
  }

  const sharpVal = clamp(fx?.sharpen ?? 0, 0, 3);
  if (sharpVal >= 0.1) {
    filters.push(`unsharp=5:5:${(sharpVal * 0.85).toFixed(2)}:5:5:0.0`);
  }

  filters.push(`fps=${fps}`, 'setsar=1', `settb=1/${fps}`);

  const fadeIn = clamp(clip.fadeIn ?? 0, 0, Math.min(10, effDur * 0.49));
  const fadeOut = clamp(clip.fadeOut ?? 0, 0, Math.min(10, effDur * 0.49));
  if (fadeIn >= 0.05) {
    filters.push(`fade=t=in:st=0:d=${fadeIn.toFixed(3)}`);
  }
  if (fadeOut >= 0.05) {
    const st = Math.max(0, effDur - fadeOut);
    filters.push(`fade=t=out:st=${st.toFixed(3)}:d=${fadeOut.toFixed(3)}`);
  }

  const opacity = clamp(tf?.opacity ?? 1, 0.05, 1);
  if (isPip && opacity < 0.99) {
    filters.push(`format=yuva420p,colorchannelmixer=aa=${opacity.toFixed(3)}`);
  } else {
    filters.push('format=yuv420p');
  }

  return filters;
}

export interface RenderExecutionOptions {
  timeline: EditorTimelineState;
  resolution: EditorResolution;
  fps: EditorFps;
  outputPath: string;
  onProgress?: (progress: number, stage: string) => void;
  onSpawn?: (proc: ChildProcess) => void;
  isCancelled?: () => boolean;
}

export async function renderEditorTimelineToFile(
  opts: RenderExecutionOptions
): Promise<{ sizeBytes: number; durationSec: number }> {
  const { width, height } = parseResolution(opts.resolution);
  const fps = opts.fps;
  const tl = opts.timeline;
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'jacobi-nle-'));

  try {
    opts.onProgress?.(4, 'Inspecting media assets');

    const v1Clips = tl.tracks.v1.muted
      ? []
      : [...tl.videoClips.filter((c) => c.track === 'v1')].sort((a, b) => a.startTime - b.startTime);
    const v2Clips = tl.tracks.v2.muted
      ? []
      : [...tl.videoClips.filter((c) => c.track === 'v2')].sort((a, b) => a.startTime - b.startTime);
    const textOverlays = tl.tracks.tx.muted ? [] : [...tl.textOverlays];
    const audioClips = tl.audioClips.filter((a) => !a.muted && !tl.tracks[a.track].muted);

    // Probe all unique local media files referenced by clips
    const probeMap = new Map<string, ProbedMedia>();
    const pathMap = new Map<string, string>();
    const allMediaUrls = new Set<string>();
    for (const c of [...v1Clips, ...v2Clips]) allMediaUrls.add(c.url);
    for (const a of audioClips) allMediaUrls.add(a.url);

    for (const url of allMediaUrls) {
      const safe = resolveSafeUploadPath(url);
      if (!safe) {
        throw new Error(`Media file not found or outside uploads directory: ${url}`);
      }
      pathMap.set(url, safe.filePath);
      const probed = await probeMediaFile(safe.filePath);
      probeMap.set(url, probed);
    }

    if (opts.isCancelled?.()) {
      throw new Error('Render cancelled.');
    }

    const inputArgs: string[] = [];
    let nextInputIdx = 0;

    const addInput = (argsForOne: string[]): number => {
      const idx = nextInputIdx;
      nextInputIdx += 1;
      inputArgs.push(...argsForOne);
      return idx;
    };

    // We add a separate input per clip so independent trim/loop/seek never collides
    const filterParts: string[] = [];
    const audioMixLabels: string[] = [];
    let labelCounter = 0;
    const nextLbl = (prefix: string) => `${prefix}${labelCounter++}`;

    // Build V1 sequential segments (including black gaps where needed)
    const v1Segments: Array<{
      label: string;
      dur: number;
      transitionOut: EditorTransitionType;
      transitionDuration: number;
    }> = [];

    let cursor = 0;
    for (const clip of v1Clips) {
      const filePath = pathMap.get(clip.url)!;
      const probed = probeMap.get(clip.url)!;
      const speed = clamp(clip.speed ?? 1, 0.25, 4);
      const trimStart = clamp(clip.trimStart, 0, Math.max(0, (probed.durationSec || clip.sourceDuration || 10) - 0.05));
      const trimEndRaw =
        clip.kind === 'image'
          ? Math.max(trimStart + 0.2, clip.trimEnd)
          : Math.min(probed.durationSec || clip.sourceDuration || clip.trimEnd, Math.max(trimStart + 0.1, clip.trimEnd));
      const rawClipDur = Math.max(0.1, trimEndRaw - trimStart);
      const effDur = rawClipDur / speed;

      // Insert black gap if clip starts after current cursor
      if (clip.startTime - cursor > 0.05) {
        const gapDur = Number((clip.startTime - cursor).toFixed(3));
        const gapLbl = nextLbl('gap');
        filterParts.push(
          `color=c=black:s=${width}x${height}:d=${gapDur}:r=${fps},setsar=1,settb=1/${fps},format=yuv420p[${gapLbl}]`
        );
        v1Segments.push({ label: gapLbl, dur: gapDur, transitionOut: 'none', transitionDuration: 0 });
        cursor += gapDur;
      }

      const prevSeg = v1Segments[v1Segments.length - 1];
      let clipTimelineStart = cursor;
      if (
        prevSeg &&
        prevSeg.transitionOut !== 'none' &&
        ALLOWED_XFADE_TYPES.has(prevSeg.transitionOut) &&
        cursor > 0.25 &&
        effDur > 0.25
      ) {
        const overlap = Math.max(0.1, Math.min(prevSeg.transitionDuration, cursor * 0.4, effDur * 0.4));
        clipTimelineStart = Math.max(0.05, cursor - overlap);
      }

      const inpIdx =
        clip.kind === 'image'
          ? addInput(['-loop', '1', '-t', rawClipDur.toFixed(3), '-i', filePath])
          : addInput(['-ss', trimStart.toFixed(3), '-t', rawClipDur.toFixed(3), '-i', filePath]);

      const segLbl = nextLbl('v1s');
      const vFilters: string[] = [];
      if (clip.kind === 'video' && clip.reversed) {
        vFilters.push('reverse');
      }
      if (clip.kind === 'video' && Math.abs(speed - 1) > 0.005) {
        vFilters.push(`setpts=(PTS-STARTPTS)/${speed.toFixed(4)}`);
      } else {
        vFilters.push('setpts=PTS-STARTPTS');
      }
      vFilters.push(...buildVideoFxFilters(clip, width, height, fps, effDur, false));
      filterParts.push(`[${inpIdx}:v]${vFilters.join(',')}[${segLbl}]`);

      // Keep embedded audio if video clip has audio and is not muted
      if (clip.kind === 'video' && probed.hasAudio && !clip.muted && clip.volume > 0.005) {
        const aLbl = nextLbl('v1a');
        const delayMs = Math.max(0, Math.round(clipTimelineStart * 1000));
        const aFilters: string[] = ['asetpts=PTS-STARTPTS'];
        if (clip.reversed) aFilters.push('areverse');
        aFilters.push(...buildAtempoChain(speed));
        const fi = clamp(clip.fadeIn ?? 0, 0, effDur * 0.49);
        const fo = clamp(clip.fadeOut ?? 0, 0, effDur * 0.49);
        if (fi >= 0.05) aFilters.push(`afade=t=in:st=0:d=${fi.toFixed(3)}`);
        if (fo >= 0.05) aFilters.push(`afade=t=out:st=${Math.max(0, effDur - fo).toFixed(3)}:d=${fo.toFixed(3)}`);
        aFilters.push(`volume=${clamp(clip.volume, 0, 2).toFixed(3)}`);
        aFilters.push('aformat=sample_rates=48000:channel_layouts=stereo');
        if (delayMs > 0) aFilters.push(`adelay=${delayMs}|${delayMs}`);
        filterParts.push(`[${inpIdx}:a]${aFilters.join(',')}[${aLbl}]`);
        audioMixLabels.push(`[${aLbl}]`);
      }

      const transType = ALLOWED_XFADE_TYPES.has(clip.transitionOut) ? clip.transitionOut : 'none';
      const transDur = clamp(clip.transitionDuration ?? 0.5, 0.1, 2.5);
      v1Segments.push({ label: segLbl, dur: effDur, transitionOut: transType, transitionDuration: transDur });
      cursor = clipTimelineStart + effDur;
    }

    // Calculate max end across V2, text, and audio so output covers entire timeline
    let maxEnd = cursor;
    for (const c of v2Clips) {
      maxEnd = Math.max(maxEnd, c.startTime + getClipEffDur(c));
    }
    for (const t of textOverlays) {
      maxEnd = Math.max(maxEnd, t.startTime + Math.max(0.5, t.duration));
    }
    for (const a of audioClips) {
      maxEnd = Math.max(maxEnd, a.startTime + Math.max(0.1, a.trimEnd - a.trimStart));
    }
    if (maxEnd < 0.5) {
      throw new Error('Timeline is empty. Add at least one video, image, audio, or text clip before exporting.');
    }

    // Pad tail if audio/V2/text extends beyond V1
    if (v1Segments.length === 0) {
      const baseLbl = nextLbl('base');
      filterParts.push(
        `color=c=black:s=${width}x${height}:d=${maxEnd.toFixed(3)}:r=${fps},setsar=1,settb=1/${fps},format=yuv420p[${baseLbl}]`
      );
      v1Segments.push({ label: baseLbl, dur: maxEnd, transitionOut: 'none', transitionDuration: 0 });
    } else if (maxEnd - cursor > 0.1) {
      const tailDur = Number((maxEnd - cursor).toFixed(3));
      const tailLbl = nextLbl('tail');
      filterParts.push(
        `color=c=black:s=${width}x${height}:d=${tailDur}:r=${fps},setsar=1,settb=1/${fps},format=yuv420p[${tailLbl}]`
      );
      v1Segments.push({ label: tailLbl, dur: tailDur, transitionOut: 'none', transitionDuration: 0 });
    }

    // Compose V1 segments sequentially using xfade when transitions exist, otherwise concat pair
    let currentVLabel = v1Segments[0].label;
    let totalVideoDur = v1Segments[0].dur;
    for (let i = 1; i < v1Segments.length; i += 1) {
      const prev = v1Segments[i - 1];
      const next = v1Segments[i];
      const outLbl = nextLbl('vcomp');
      const useXfade =
        prev.transitionOut !== 'none' &&
        ALLOWED_XFADE_TYPES.has(prev.transitionOut) &&
        totalVideoDur > 0.25 &&
        next.dur > 0.25;
      if (useXfade) {
        const d = Math.max(0.1, Math.min(prev.transitionDuration, totalVideoDur * 0.4, next.dur * 0.4));
        const offset = Math.max(0.05, totalVideoDur - d);
        filterParts.push(
          `[${currentVLabel}][${next.label}]xfade=transition=${prev.transitionOut}:duration=${d.toFixed(3)}:offset=${offset.toFixed(3)}[${outLbl}]`
        );
        totalVideoDur = offset + next.dur;
      } else {
        filterParts.push(`[${currentVLabel}][${next.label}]concat=n=2:v=1:a=0[${outLbl}]`);
        totalVideoDur += next.dur;
      }
      currentVLabel = outLbl;
    }

    // Overlay V2 Picture-in-Picture clips
    for (const clip of v2Clips) {
      const filePath = pathMap.get(clip.url)!;
      const probed = probeMap.get(clip.url)!;
      const speed = clamp(clip.speed ?? 1, 0.25, 4);
      const trimStart = clamp(clip.trimStart, 0, Math.max(0, (probed.durationSec || clip.sourceDuration || 10) - 0.05));
      const trimEndRaw =
        clip.kind === 'image'
          ? Math.max(trimStart + 0.2, clip.trimEnd)
          : Math.min(probed.durationSec || clip.sourceDuration || clip.trimEnd, Math.max(trimStart + 0.1, clip.trimEnd));
      const rawClipDur = Math.max(0.1, trimEndRaw - trimStart);
      const effDur = rawClipDur / speed;
      const startSec = clamp(clip.startTime, 0, Math.max(0, totalVideoDur));
      const endSec = startSec + effDur;

      const inpIdx =
        clip.kind === 'image'
          ? addInput(['-loop', '1', '-t', rawClipDur.toFixed(3), '-i', filePath])
          : addInput(['-ss', trimStart.toFixed(3), '-t', rawClipDur.toFixed(3), '-i', filePath]);

      const pipLbl = nextLbl('v2pip');
      const vFilters: string[] = [];
      if (clip.kind === 'video' && clip.reversed) vFilters.push('reverse');
      if (clip.kind === 'video' && Math.abs(speed - 1) > 0.005) {
        vFilters.push(`setpts=(PTS-STARTPTS)/${speed.toFixed(4)}`);
      } else {
        vFilters.push('setpts=PTS-STARTPTS');
      }
      vFilters.push(...buildVideoFxFilters(clip, width, height, fps, effDur, true));
      vFilters.push(`setpts=PTS+${startSec.toFixed(3)}/TB`);
      filterParts.push(`[${inpIdx}:v]${vFilters.join(',')}[${pipLbl}]`);

      const pipScale = clamp(clip.transform?.pipScale ?? 0.32, 0.15, 1);
      const pipW = makeEven(width * pipScale);
      const pipH = makeEven(height * pipScale);
      const { x, y } = computePipCoords(clip, width, height, pipW, pipH);
      const ovLbl = nextLbl('ov');
      filterParts.push(
        `[${currentVLabel}][${pipLbl}]overlay=x=${x}:y=${y}:enable='between(t,${startSec.toFixed(3)},${endSec.toFixed(3)})':eof_action=pass[${ovLbl}]`
      );
      currentVLabel = ovLbl;

      if (clip.kind === 'video' && probed.hasAudio && !clip.muted && clip.volume > 0.005) {
        const aLbl = nextLbl('v2a');
        const delayMs = Math.max(0, Math.round(startSec * 1000));
        const aFilters: string[] = ['asetpts=PTS-STARTPTS'];
        if (clip.reversed) aFilters.push('areverse');
        aFilters.push(...buildAtempoChain(speed));
        aFilters.push(`volume=${clamp(clip.volume, 0, 2).toFixed(3)}`);
        aFilters.push('aformat=sample_rates=48000:channel_layouts=stereo');
        if (delayMs > 0) aFilters.push(`adelay=${delayMs}|${delayMs}`);
        filterParts.push(`[${inpIdx}:a]${aFilters.join(',')}[${aLbl}]`);
        audioMixLabels.push(`[${aLbl}]`);
      }
    }

    // Apply Text & Graphics Overlays via safe temp textfile=
    const drawTextFilters: string[] = [];
    const scaleFactor = height / 720;
    for (let i = 0; i < textOverlays.length; i += 1) {
      const ov = textOverlays[i];
      const textContent = ov.subtext?.trim() ? `${ov.text}\n${ov.subtext.trim()}` : ov.text;
      if (!textContent.trim()) continue;
      const txtPath = path.join(tmpDir, `overlay_${i}.txt`);
      fs.writeFileSync(txtPath, textContent, 'utf8');

      const fontFile = resolveFontFile(ov.font);
      const fontSize = Math.max(16, Math.round(clamp(ov.fontSize || 42, 16, 120) * scaleFactor));
      const color = sanitizeHexColor(ov.color || '#FFFFFF');
      const st = clamp(ov.startTime, 0, Math.max(0, totalVideoDur));
      const dur = clamp(ov.duration || 4, 0.5, 120);
      const en = Math.min(totalVideoDur + 0.1, st + dur);

      let baseX = '(w-text_w)/2';
      let baseY = '(h-text_h)/2';
      if (ov.position === 'top') {
        baseY = `${Math.round(height * 0.08)}`;
      } else if (ov.position === 'bottom') {
        baseY = `h-text_h-${Math.round(height * 0.09)}`;
      } else if (ov.position === 'lower_third') {
        baseX = `${Math.round(width * 0.055)}`;
        baseY = `h-text_h-${Math.round(height * 0.12)}`;
      }

      let yExpr = baseY;
      let alphaExpr = '1';
      if (ov.animation === 'fade') {
        const fd = Math.min(0.6, dur * 0.3);
        alphaExpr = `'if(lt(t,${(st + fd).toFixed(2)}),(t-${st.toFixed(2)})/${fd.toFixed(2)},if(gt(t,${(en - fd).toFixed(2)}),(${en.toFixed(2)}-t)/${fd.toFixed(2)},1))'`;
      } else if (ov.animation === 'slide_up') {
        const slidePx = Math.round(48 * scaleFactor);
        yExpr = `'${baseY}+if(lt(t,${(st + 0.5).toFixed(2)}),(1-(t-${st.toFixed(2)})/0.5)*${slidePx},0)'`;
      } else if (ov.animation === 'credits_scroll') {
        yExpr = `'h-(t-${st.toFixed(2)})*((h+text_h)/${dur.toFixed(2)})'`;
      }

      const optsList = [
        `fontfile=${escapeFilterValue(fontFile)}`,
        `textfile=${escapeFilterValue(txtPath)}`,
        `reload=0`,
        `fontsize=${fontSize}`,
        `fontcolor=${color}`,
        `x=${baseX}`,
        `y=${yExpr}`,
        `alpha=${alphaExpr}`,
        `line_spacing=${Math.round(8 * scaleFactor)}`,
        `enable='between(t,${st.toFixed(3)},${en.toFixed(3)})'`,
      ];

      if (ov.bgBox) {
        const bgOp = clamp(ov.bgOpacity ?? 0.65, 0.05, 1).toFixed(2);
        optsList.push(`box=1`, `boxcolor=black@${bgOp}`, `boxborderw=${Math.round(14 * scaleFactor)}`);
      }
      drawTextFilters.push(`drawtext=${optsList.join(':')}`);
    }

    if (drawTextFilters.length > 0) {
      const txtOutLbl = nextLbl('vtxt');
      filterParts.push(`[${currentVLabel}]${drawTextFilters.join(',')}[${txtOutLbl}]`);
      currentVLabel = txtOutLbl;
    }

    // Add Audio Track clips (a1 Dialogue, a2 Music, a3 SFX)
    for (const ac of audioClips) {
      const filePath = pathMap.get(ac.url)!;
      const probed = probeMap.get(ac.url)!;
      if (!probed.hasAudio) continue;
      const trimStart = clamp(ac.trimStart, 0, Math.max(0, (probed.durationSec || ac.sourceDuration || 10) - 0.05));
      const trimEnd = Math.min(probed.durationSec || ac.sourceDuration || ac.trimEnd, Math.max(trimStart + 0.1, ac.trimEnd));
      const dur = Math.max(0.1, trimEnd - trimStart);
      const delayMs = Math.max(0, Math.round(clamp(ac.startTime, 0, maxEnd) * 1000));
      const inpIdx = addInput(['-ss', trimStart.toFixed(3), '-t', dur.toFixed(3), '-i', filePath]);

      const aLbl = nextLbl('aud');
      const aFilters: string[] = ['asetpts=PTS-STARTPTS'];
      const fi = clamp(ac.fadeIn ?? 0, 0, dur * 0.49);
      const fo = clamp(ac.fadeOut ?? 0, 0, dur * 0.49);
      if (fi >= 0.05) aFilters.push(`afade=t=in:st=0:d=${fi.toFixed(3)}`);
      if (fo >= 0.05) aFilters.push(`afade=t=out:st=${Math.max(0, dur - fo).toFixed(3)}:d=${fo.toFixed(3)}`);
      aFilters.push(`volume=${clamp(ac.volume, 0, 2).toFixed(3)}`);
      aFilters.push('aformat=sample_rates=48000:channel_layouts=stereo');
      if (delayMs > 0) aFilters.push(`adelay=${delayMs}|${delayMs}`);
      filterParts.push(`[${inpIdx}:a]${aFilters.join(',')}[${aLbl}]`);
      audioMixLabels.push(`[${aLbl}]`);
    }

    // Build final mixed audio track anchored by silent base of exact duration
    const silentLbl = nextLbl('sil');
    const finalAudioLbl = nextLbl('aout');
    filterParts.push(`anullsrc=r=48000:cl=stereo:d=${totalVideoDur.toFixed(3)}[${silentLbl}]`);
    if (audioMixLabels.length > 0) {
      const totalInputs = audioMixLabels.length + 1;
      const gainBoost = Math.min(totalInputs, 6).toFixed(2);
      filterParts.push(
        `[${silentLbl}]${audioMixLabels.join('')}amix=inputs=${totalInputs}:duration=first:dropout_transition=0,volume=${gainBoost},alimiter=limit=0.95[${finalAudioLbl}]`
      );
    } else {
      filterParts.push(`[${silentLbl}]acopy[${finalAudioLbl}]`);
    }

    const filterComplexPath = path.join(tmpDir, 'filters.txt');
    fs.writeFileSync(filterComplexPath, filterParts.join(';\n'), 'utf8');

    const ffmpegArgs = [
      '-y',
      ...inputArgs,
      '-filter_complex_script',
      filterComplexPath,
      '-map',
      `[${currentVLabel}]`,
      '-map',
      `[${finalAudioLbl}]`,
      '-c:v',
      'libx264',
      '-preset',
      opts.resolution === '3840x2160' ? 'medium' : 'veryfast',
      '-crf',
      '21',
      '-pix_fmt',
      'yuv420p',
      '-r',
      String(fps),
      '-c:a',
      'aac',
      '-b:a',
      '192k',
      '-movflags',
      '+faststart',
      '-shortest',
      opts.outputPath,
    ];

    opts.onProgress?.(10, 'Encoding H.264 / AAC video');

    await new Promise<void>((resolve, reject) => {
      const proc = spawn('ffmpeg', ffmpegArgs, {
        shell: false,
        stdio: ['ignore', 'ignore', 'pipe'],
      });
      opts.onSpawn?.(proc);

      let stderrTail = '';
      proc.stderr.on('data', (chunk: Buffer) => {
        const text = chunk.toString('utf8');
        stderrTail = (stderrTail + text).slice(-2400);
        const timeMatch = text.match(/time=(\d+:\d+:\d+(?:\.\d+)?)/);
        if (timeMatch && totalVideoDur > 0) {
          const cur = parseTimecodeToSeconds(timeMatch[1]);
          const pct = Math.min(98, Math.max(10, Math.round(10 + (cur / totalVideoDur) * 88)));
          opts.onProgress?.(pct, 'Rendering frames');
        }
      });

      proc.on('error', (err) => {
        reject(new Error(`Failed to launch FFmpeg: ${err.message}`));
      });

      proc.on('close', (code, signal) => {
        if (opts.isCancelled?.() || signal === 'SIGTERM') {
          reject(new Error('Render cancelled.'));
          return;
        }
        if (code !== 0) {
          const cleanErr = stderrTail.trim().split('\n').slice(-4).join(' | ');
          reject(new Error(`FFmpeg render failed (exit ${code}): ${cleanErr || 'Unknown error'}`));
          return;
        }
        resolve();
      });
    });

    const stats = fs.statSync(opts.outputPath);
    opts.onProgress?.(100, 'Completed');
    return { sizeBytes: stats.size, durationSec: Number(totalVideoDur.toFixed(2)) };
  } finally {
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch {
      // ignore temp cleanup errors
    }
  }
}

// ---------------- In-Memory Render Job Queue ----------------
interface TrackedJob {
  data: ServerRenderJobStatus;
  proc: ChildProcess | null;
  cancelled: boolean;
  outputPath: string;
}

const renderJobs = new Map<string, TrackedJob>();

const editorUploadStorage = multer.diskStorage({
  destination: (_req, file, cb) => {
    if (ALLOWED_VIDEO_MIMES[file.mimetype]) {
      cb(null, VIDEOS_DIR);
    } else if (ALLOWED_IMAGE_MIMES[file.mimetype]) {
      cb(null, IMAGES_DIR);
    } else {
      cb(null, AUDIO_DIR);
    }
  },
  filename: (_req, file, cb) => {
    const ext =
      ALLOWED_VIDEO_MIMES[file.mimetype] ||
      ALLOWED_IMAGE_MIMES[file.mimetype] ||
      ALLOWED_AUDIO_MIMES[file.mimetype] ||
      '.bin';
    const base = `nle-${Date.now()}-${crypto.randomBytes(5).toString('hex')}${ext}`;
    cb(null, base);
  },
});

const editorUpload = multer({
  storage: editorUploadStorage,
  limits: { fileSize: 150 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (
      ALLOWED_VIDEO_MIMES[file.mimetype] ||
      ALLOWED_IMAGE_MIMES[file.mimetype] ||
      ALLOWED_AUDIO_MIMES[file.mimetype]
    ) {
      cb(null, true);
    } else {
      cb(new Error('Unsupported file format. Upload MP4/MOV/WebM/MKV, JPG/PNG/WebP, or MP3/WAV/M4A/AAC/OGG.'));
    }
  },
});

const colorEffectsSchema = z.object({
  brightness: z.number().min(-0.5).max(0.5),
  contrast: z.number().min(0.4).max(2.2),
  saturation: z.number().min(0).max(3),
  exposure: z.number().min(-1).max(1),
  temperature: z.number().min(3000).max(10000),
  gradeR: z.number().min(-0.4).max(0.4),
  gradeG: z.number().min(-0.4).max(0.4),
  gradeB: z.number().min(-0.4).max(0.4),
  blur: z.number().min(0).max(10),
  sharpen: z.number().min(0).max(3),
});

const transformSchema = z.object({
  zoom: z.number().min(1).max(2.5),
  rotation: z.number().min(-180).max(180),
  cropTop: z.number().min(0).max(35),
  cropBottom: z.number().min(0).max(35),
  cropLeft: z.number().min(0).max(35),
  cropRight: z.number().min(0).max(35),
  pipScale: z.number().min(0.15).max(1),
  pipPosition: z.enum(['top_left', 'top_right', 'bottom_left', 'bottom_right', 'center', 'custom']),
  pipX: z.number().min(0).max(100),
  pipY: z.number().min(0).max(100),
  opacity: z.number().min(0).max(1),
});

const videoClipSchema = z.object({
  id: z.string().min(1).max(80),
  assetId: z.string().max(80).optional(),
  track: z.enum(['v1', 'v2']),
  kind: z.enum(['video', 'image']),
  name: z.string().max(180),
  url: z.string().regex(/^\/uploads\/(images|videos)\/[a-zA-Z0-9._-]+$/),
  startTime: z.number().min(0).max(3600),
  sourceDuration: z.number().min(0).max(3600),
  trimStart: z.number().min(0).max(3600),
  trimEnd: z.number().min(0.1).max(3600),
  speed: z.number().min(0.25).max(4),
  reversed: z.boolean(),
  volume: z.number().min(0).max(2),
  muted: z.boolean(),
  fadeIn: z.number().min(0).max(20),
  fadeOut: z.number().min(0).max(20),
  transitionOut: z.enum(['none', 'fade', 'dissolve', 'wipeleft', 'wiperight', 'slideleft', 'fadeblack']),
  transitionDuration: z.number().min(0.1).max(3),
  transform: transformSchema,
  effects: colorEffectsSchema,
});

const audioClipSchema = z.object({
  id: z.string().min(1).max(80),
  assetId: z.string().max(80).optional(),
  track: z.enum(['a1', 'a2', 'a3']),
  name: z.string().max(180),
  url: z.string().regex(/^\/uploads\/(audio|videos)\/[a-zA-Z0-9._-]+$/),
  startTime: z.number().min(0).max(3600),
  sourceDuration: z.number().min(0).max(3600),
  trimStart: z.number().min(0).max(3600),
  trimEnd: z.number().min(0.1).max(3600),
  volume: z.number().min(0).max(2),
  muted: z.boolean(),
  fadeIn: z.number().min(0).max(20),
  fadeOut: z.number().min(0).max(20),
});

const textOverlaySchema = z.object({
  id: z.string().min(1).max(80),
  kind: z.enum(['title', 'lower_third', 'subtitle', 'opening_credits', 'end_credits']),
  text: z.string().max(400),
  subtext: z.string().max(300).optional(),
  startTime: z.number().min(0).max(3600),
  duration: z.number().min(0.5).max(300),
  font: z.enum(['sans', 'serif', 'mono']),
  fontSize: z.number().min(16).max(120),
  color: z.string().max(12),
  bgBox: z.boolean(),
  bgOpacity: z.number().min(0).max(1),
  position: z.enum(['center', 'top', 'bottom', 'lower_third']),
  animation: z.enum(['none', 'fade', 'slide_up', 'credits_scroll']),
});

const trackStateSchema = z.object({ muted: z.boolean(), locked: z.boolean() });

const renderRequestSchema = z.object({
  projectTitle: z.string().trim().min(1).max(140),
  resolution: z.enum(['1280x720', '1920x1080', '3840x2160']),
  fps: z.union([z.literal(24), z.literal(25), z.literal(30), z.literal(60)]),
  timeline: z.object({
    videoClips: z.array(videoClipSchema).max(60),
    audioClips: z.array(audioClipSchema).max(60),
    textOverlays: z.array(textOverlaySchema).max(60),
    tracks: z.object({
      v1: trackStateSchema,
      v2: trackStateSchema,
      tx: trackStateSchema,
      a1: trackStateSchema,
      a2: trackStateSchema,
      a3: trackStateSchema,
    }),
  }),
});

export function createVideoEditorRouter(): Router {
  const router = express.Router();

  router.get('/capabilities', requireAdmin, async (_req: AdminRequest, res) => {
    try {
      const caps = await detectCapabilities();
      const activeJobs = Array.from(renderJobs.values()).filter(
        (j) => j.data.status === 'queued' || j.data.status === 'rendering'
      ).length;
      res.json({ ...caps, activeJobs });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Capability probe failed.' });
    }
  });

  router.post(
    '/upload',
    requireAdmin,
    (req, res, next) => {
      editorUpload.single('file')(req, res, (err: unknown) => {
        if (err) {
          res.status(400).json({ error: err instanceof Error ? err.message : 'Upload failed.' });
          return;
        }
        next();
      });
    },
    async (req: AdminRequest, res) => {
      const file = req.file;
      if (!file) {
        res.status(400).json({ error: 'No media file provided.' });
        return;
      }
      const isVideo = Boolean(ALLOWED_VIDEO_MIMES[file.mimetype]);
      const isImage = Boolean(ALLOWED_IMAGE_MIMES[file.mimetype]);
      const dir = isVideo ? 'videos' : isImage ? 'images' : 'audio';
      const kind = isVideo ? 'video' : isImage ? 'image' : 'audio';
      const url = `/uploads/${dir}/${file.filename}`;

      let probed: ProbedMedia = {
        durationSec: isImage ? 5 : 0,
        width: 0,
        height: 0,
        hasVideo: isVideo || isImage,
        hasAudio: !isImage && !isVideo,
        codecVideo: '',
        codecAudio: '',
      };
      try {
        const result = await probeMediaFile(file.path);
        probed = {
          ...result,
          durationSec: isImage ? 5 : result.durationSec || 5,
        };
      } catch {
        // Keep defaults if ffprobe cannot inspect unusual image metadata
      }

      res.status(201).json({
        url,
        filename: file.filename,
        originalName: file.originalname,
        kind,
        mimeType: file.mimetype,
        sizeBytes: file.size,
        durationSec: probed.durationSec,
        width: probed.width,
        height: probed.height,
        hasAudio: probed.hasAudio,
      });
    }
  );

  router.post('/probe', requireAdmin, async (req: AdminRequest, res) => {
    const parsed = z.object({ url: z.string().min(1).max(300) }).safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Valid media URL is required.' });
      return;
    }
    const safe = resolveSafeUploadPath(parsed.data.url);
    if (!safe) {
      res.status(404).json({ error: 'Media file not found.' });
      return;
    }
    try {
      const stats = fs.statSync(safe.filePath);
      const probed = await probeMediaFile(safe.filePath);
      res.json({
        url: parsed.data.url,
        kind: safe.kind,
        filename: safe.filename,
        sizeBytes: stats.size,
        ...probed,
        durationSec: safe.kind === 'image' ? 5 : probed.durationSec || 5,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Probe failed.' });
    }
  });

  router.get('/media/importable', requireAdmin, (_req: AdminRequest, res) => {
    const items: ImportableServerMedia[] = [];
    const dirs: Array<{ dir: string; route: string; kind: 'video' | 'image' | 'audio' }> = [
      { dir: VIDEOS_DIR, route: 'videos', kind: 'video' },
      { dir: IMAGES_DIR, route: 'images', kind: 'image' },
      { dir: AUDIO_DIR, route: 'audio', kind: 'audio' },
    ];
    for (const d of dirs) {
      if (!fs.existsSync(d.dir)) continue;
      const files = fs.readdirSync(d.dir);
      for (const f of files) {
        if (!/^[a-zA-Z0-9._-]+$/.test(f)) continue;
        const full = path.join(d.dir, f);
        try {
          const st = fs.statSync(full);
          if (!st.isFile()) continue;
          items.push({
            url: `/uploads/${d.route}/${f}`,
            filename: f,
            kind: d.kind,
            sizeBytes: st.size,
            modifiedAt: st.mtime.toISOString(),
          });
        } catch {
          // ignore unreadable entries
        }
      }
    }
    items.sort((a, b) => b.modifiedAt.localeCompare(a.modifiedAt));
    res.json({ items: items.slice(0, 120) });
  });

  router.post('/render', requireAdmin, async (req: AdminRequest, res) => {
    const parsed = renderRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid render payload.' });
      return;
    }

    const caps = await detectCapabilities();
    if (!caps.ffmpegAvailable || !caps.h264Available) {
      res.status(503).json({ error: 'FFmpeg with libx264 encoder is unavailable on this server.' });
      return;
    }

    const activeCount = Array.from(renderJobs.values()).filter(
      (j) => j.data.status === 'queued' || j.data.status === 'rendering'
    ).length;
    if (activeCount >= 2) {
      res.status(429).json({ error: 'Two render jobs are already active. Please wait for one to finish.' });
      return;
    }

    const jobId = `ren_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const safeSlug = parsed.data.projectTitle
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 32) || 'export';
    const outFilename = `nle-export-${safeSlug}-${Date.now()}.mp4`;
    const outputPath = path.join(VIDEOS_DIR, outFilename);
    const outputUrl = `/uploads/videos/${outFilename}`;

    const jobData: ServerRenderJobStatus = {
      id: jobId,
      projectTitle: parsed.data.projectTitle,
      status: 'queued',
      progress: 2,
      stage: 'Queued for rendering',
      resolution: parsed.data.resolution,
      fps: parsed.data.fps,
      outputUrl: '',
      sizeBytes: 0,
      errorMessage: '',
      startedAt: new Date().toISOString(),
      finishedAt: null,
    };

    const tracked: TrackedJob = {
      data: jobData,
      proc: null,
      cancelled: false,
      outputPath,
    };
    renderJobs.set(jobId, tracked);

    // Prune oldest completed jobs above 25 entries
    if (renderJobs.size > 25) {
      const oldest = Array.from(renderJobs.entries()).find(
        ([, j]) => j.data.status !== 'queued' && j.data.status !== 'rendering'
      );
      if (oldest) renderJobs.delete(oldest[0]);
    }

    res.status(202).json(jobData);

    // Run FFmpeg asynchronously in background worker
    void (async () => {
      tracked.data.status = 'rendering';
      tracked.data.stage = 'Preparing timeline graph';
      try {
        const result = await renderEditorTimelineToFile({
          timeline: parsed.data.timeline as EditorTimelineState,
          resolution: parsed.data.resolution,
          fps: parsed.data.fps,
          outputPath,
          isCancelled: () => tracked.cancelled,
          onSpawn: (proc) => {
            tracked.proc = proc;
          },
          onProgress: (pct, stage) => {
            tracked.data.progress = pct;
            tracked.data.stage = stage;
          },
        });
        if (tracked.cancelled) {
          tracked.data.status = 'cancelled';
          tracked.data.stage = 'Cancelled by user';
          try {
            if (fs.existsSync(outputPath)) fs.unlinkSync(outputPath);
          } catch {
            // ignore
          }
        } else {
          tracked.data.status = 'completed';
          tracked.data.progress = 100;
          tracked.data.stage = 'Ready to download';
          tracked.data.outputUrl = outputUrl;
          tracked.data.sizeBytes = result.sizeBytes;
        }
      } catch (err) {
        if (tracked.cancelled) {
          tracked.data.status = 'cancelled';
          tracked.data.stage = 'Cancelled by user';
        } else {
          tracked.data.status = 'failed';
          tracked.data.stage = 'Render failed';
          tracked.data.errorMessage = err instanceof Error ? err.message : 'Unknown render error.';
        }
        try {
          if (fs.existsSync(outputPath)) fs.unlinkSync(outputPath);
        } catch {
          // ignore
        }
      } finally {
        tracked.proc = null;
        tracked.data.finishedAt = new Date().toISOString();
      }
    })();
  });

  router.get('/jobs', requireAdmin, (_req: AdminRequest, res) => {
    const jobs = Array.from(renderJobs.values())
      .map((j) => j.data)
      .sort((a, b) => b.startedAt.localeCompare(a.startedAt));
    res.json({ jobs });
  });

  router.get('/jobs/:id', requireAdmin, (req: AdminRequest, res) => {
    const job = renderJobs.get(String(req.params.id));
    if (!job) {
      res.status(404).json({ error: 'Render job not found.' });
      return;
    }
    res.json(job.data);
  });

  router.post('/jobs/:id/cancel', requireAdmin, (req: AdminRequest, res) => {
    const job = renderJobs.get(String(req.params.id));
    if (!job) {
      res.status(404).json({ error: 'Render job not found.' });
      return;
    }
    if (job.data.status !== 'queued' && job.data.status !== 'rendering') {
      res.json(job.data);
      return;
    }
    job.cancelled = true;
    job.data.status = 'cancelled';
    job.data.stage = 'Cancelling...';
    if (job.proc && !job.proc.killed) {
      try {
        job.proc.kill('SIGTERM');
      } catch {
        // ignore
      }
    }
    res.json(job.data);
  });

  return router;
}
