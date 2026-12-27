import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';
import type {
  VideoAspectRatio,
  VideoMode,
  VideoProviderInfo,
  VideoResolution,
} from '../src/types/filmStudio.ts';

export interface VideoGenerationRequest {
  providerId: string;
  prompt: string;
  continuityPrompt?: string;
  mode: VideoMode;
  durationSec: number;
  aspectRatio: VideoAspectRatio;
  resolution: VideoResolution;
  referenceImageBuffer?: Buffer | null;
  referenceImageMimeType?: string | null;
}

export interface VideoGenerationResult {
  providerId: string;
  model: string;
  filename: string;
  url: string;
  durationSec: number;
  bytes: number;
}

export interface VideoGenerationProvider {
  info: () => VideoProviderInfo;
  generate: (
    req: VideoGenerationRequest,
    videosDir: string
  ) => Promise<VideoGenerationResult>;
}

let mediaBetaClient: GoogleGenAI | null = null;

function getMediaBetaClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. Add a paid Gemini API key in Settings > Secrets to render video clips.'
    );
  }
  if (!mediaBetaClient) {
    mediaBetaClient = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        timeout: 300_000,
        headers: { 'User-Agent': 'aistudio-build' },
      },
    });
  }
  return mediaBetaClient;
}

function clampDuration(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(val)));
}

const googleOmniVeoProvider: VideoGenerationProvider = {
  info: () => ({
    id: 'google_omni_veo',
    label: 'Google Veo / Omni Flash',
    model: 'gemini-omni-1.2-flash',
    configured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    requiresPaidKey: true,
    modes: ['text_to_video', 'image_to_video', 'reference_image'],
    minDurationSec: 3,
    maxDurationSec: 15,
    aspectRatios: ['16:9', '9:16'],
    resolutions: ['360p', '720p', '1080p', '4k'],
    supportsReferenceImage: true,
    estimatedUsdPerSecond: 0.15,
    note: 'Requires a paid Gemini API key via v1beta Interactions API (3–15s clips). Never fakes output.',
  }),
  async generate(req, videosDir) {
    const ai = getMediaBetaClient();
    const durationSec = clampDuration(req.durationSec, 3, 15);
    const fullPrompt = [
      req.prompt.trim(),
      req.continuityPrompt?.trim()
        ? `CONTINUITY REQUIREMENTS:\n${req.continuityPrompt.trim()}`
        : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    const input:
      | string
      | Array<
          | { type: 'text'; text: string }
          | { type: 'image'; mime_type: string; data: string }
        > =
      req.referenceImageBuffer &&
      req.referenceImageMimeType &&
      (req.mode === 'image_to_video' || req.mode === 'reference_image')
        ? [
            {
              type: 'image',
              mime_type: req.referenceImageMimeType,
              data: req.referenceImageBuffer.toString('base64'),
            },
            { type: 'text', text: fullPrompt },
          ]
        : fullPrompt;

    const interaction = await ai.interactions.create(
      {
        model: 'gemini-omni-1.2-flash',
        input,
        background: false,
        store: false,
        stream: false,
        response_format: {
          type: 'video',
          aspect_ratio: req.aspectRatio,
          duration: `${durationSec}s`,
          resolution: req.resolution,
        },
      },
      { timeout: 300_000 }
    );

    const videoPart = interaction.output_video;
    let videoBuffer: Buffer;
    if (videoPart?.data) {
      videoBuffer = Buffer.from(videoPart.data, 'base64');
    } else if (videoPart?.uri) {
      const parsedUri = new URL(videoPart.uri);
      if (
        parsedUri.protocol !== 'https:' ||
        parsedUri.hostname !== 'generativelanguage.googleapis.com'
      ) {
        throw new Error(`Unexpected video output host: ${parsedUri.origin}`);
      }
      const upstream = await fetch(parsedUri, {
        headers: { 'x-goog-api-key': process.env.GEMINI_API_KEY?.trim() ?? '' },
      });
      if (!upstream.ok) {
        throw new Error(`Video download failed: HTTP ${upstream.status}`);
      }
      videoBuffer = Buffer.from(await upstream.arrayBuffer());
    } else {
      throw new Error(
        `No video output returned by provider (status: ${interaction.status ?? 'unknown'})`
      );
    }

    const filename = `film_veo_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.mp4`;
    const targetPath = path.resolve(videosDir, filename);
    if (!targetPath.startsWith(path.resolve(videosDir) + path.sep)) {
      throw new Error('Invalid output video destination path.');
    }
    fs.writeFileSync(targetPath, videoBuffer);

    return {
      providerId: 'google_omni_veo',
      model: 'gemini-omni-1.2-flash',
      filename,
      url: `/uploads/videos/${filename}`,
      durationSec,
      bytes: videoBuffer.length,
    };
  },
};

function isPrivateOrUnsafeHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return (
    lower === 'localhost' ||
    lower === '127.0.0.1' ||
    lower === '::1' ||
    lower === '0.0.0.0' ||
    lower.endsWith('.local') ||
    lower.startsWith('10.') ||
    lower.startsWith('192.168.') ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(lower) ||
    lower.startsWith('169.254.')
  );
}

const customApiProvider: VideoGenerationProvider = {
  info: () => {
    const endpoint = process.env.CUSTOM_VIDEO_API_URL?.trim() || '';
    const key = process.env.CUSTOM_VIDEO_API_KEY?.trim() || '';
    return {
      id: 'custom_video_api',
      label: 'Custom Video Provider API',
      model: process.env.CUSTOM_VIDEO_MODEL?.trim() || 'external-video-v1',
      configured: Boolean(endpoint && key),
      requiresPaidKey: true,
      modes: ['text_to_video', 'image_to_video'],
      minDurationSec: 2,
      maxDurationSec: 20,
      aspectRatios: ['16:9', '9:16'],
      resolutions: ['720p', '1080p'],
      supportsReferenceImage: true,
      estimatedUsdPerSecond: 0.12,
      note: endpoint
        ? 'Uses server-side CUSTOM_VIDEO_API_URL and CUSTOM_VIDEO_API_KEY environment variables.'
        : 'Not configured. Set CUSTOM_VIDEO_API_URL and CUSTOM_VIDEO_API_KEY on the server to connect a compatible external video API.',
    };
  },
  async generate(req, videosDir) {
    const endpoint = process.env.CUSTOM_VIDEO_API_URL?.trim() || '';
    const apiKey = process.env.CUSTOM_VIDEO_API_KEY?.trim() || '';
    if (!endpoint || !apiKey) {
      throw new Error(
        'Custom Video Provider API is not configured. Set CUSTOM_VIDEO_API_URL and CUSTOM_VIDEO_API_KEY on the server.'
      );
    }

    const parsed = new URL(endpoint);
    if (parsed.protocol !== 'https:' || isPrivateOrUnsafeHost(parsed.hostname)) {
      throw new Error('CUSTOM_VIDEO_API_URL must be a public https:// endpoint.');
    }

    const response = await fetch(parsed, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: process.env.CUSTOM_VIDEO_MODEL?.trim() || 'external-video-v1',
        prompt: req.continuityPrompt
          ? `${req.prompt}\n\n${req.continuityPrompt}`
          : req.prompt,
        mode: req.mode,
        duration_sec: req.durationSec,
        aspect_ratio: req.aspectRatio,
        resolution: req.resolution,
        reference_image_base64: req.referenceImageBuffer?.toString('base64') || undefined,
        reference_image_mime: req.referenceImageMimeType || undefined,
      }),
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      throw new Error(
        `Custom video provider failed (HTTP ${response.status})${detail ? `: ${detail.slice(0, 240)}` : ''}`
      );
    }

    const contentType = response.headers.get('content-type') || '';
    let videoBuffer: Buffer;
    if (contentType.includes('video/')) {
      videoBuffer = Buffer.from(await response.arrayBuffer());
    } else {
      const data = (await response.json()) as { video_base64?: string };
      if (!data.video_base64) {
        throw new Error('Custom video provider did not return video bytes or video_base64.');
      }
      videoBuffer = Buffer.from(data.video_base64, 'base64');
    }

    const filename = `film_custom_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.mp4`;
    const targetPath = path.resolve(videosDir, filename);
    if (!targetPath.startsWith(path.resolve(videosDir) + path.sep)) {
      throw new Error('Invalid output video destination path.');
    }
    fs.writeFileSync(targetPath, videoBuffer);

    return {
      providerId: 'custom_video_api',
      model: process.env.CUSTOM_VIDEO_MODEL?.trim() || 'external-video-v1',
      filename,
      url: `/uploads/videos/${filename}`,
      durationSec: req.durationSec,
      bytes: videoBuffer.length,
    };
  },
};

export const VIDEO_PROVIDERS: VideoGenerationProvider[] = [
  googleOmniVeoProvider,
  customApiProvider,
];

export function getVideoProviderById(id: string): VideoGenerationProvider | undefined {
  return VIDEO_PROVIDERS.find((p) => p.info().id === id);
}

export function listVideoProviderInfos(): VideoProviderInfo[] {
  return VIDEO_PROVIDERS.map((p) => p.info());
}
