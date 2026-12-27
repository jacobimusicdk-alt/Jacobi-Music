import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import { GoogleGenAI } from '@google/genai';
import express, { type Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { requireAdmin, type AdminRequest } from './auth.ts';
import { getVideoProviderById, listVideoProviderInfos } from './videoProviders.ts';

const execFileAsync = promisify(execFile);

const UPLOADS_ROOT = path.resolve(process.cwd(), 'uploads');
const IMAGES_DIR = path.join(UPLOADS_ROOT, 'images');
const AUDIO_DIR = path.join(UPLOADS_ROOT, 'audio');
const VIDEOS_DIR = path.join(UPLOADS_ROOT, 'videos');

let textClient: GoogleGenAI | null = null;
let audioClient: GoogleGenAI | null = null;

function getTextClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets and try again.'
    );
  }
  if (!textClient) {
    textClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return textClient;
}

function getAudioClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets and try again.'
    );
  }
  if (!audioClient) {
    audioClient = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return audioClient;
}

function resolveSafeUploadFile(rawUrl: string): { path: string; kind: 'images' | 'audio' | 'videos' } | null {
  if (!rawUrl || !rawUrl.startsWith('/uploads/')) return null;
  const match = rawUrl.match(/^\/uploads\/(images|audio|videos)\/([a-zA-Z0-9._-]+)$/);
  if (!match) return null;
  const kind = match[1] as 'images' | 'audio' | 'videos';
  const filename = match[2];
  const baseDir = kind === 'images' ? IMAGES_DIR : kind === 'audio' ? AUDIO_DIR : VIDEOS_DIR;
  const resolved = path.resolve(baseDir, filename);
  if (!resolved.startsWith(baseDir + path.sep) || !fs.existsSync(resolved)) {
    return null;
  }
  return { path: resolved, kind };
}

async function detectFfmpeg(): Promise<{ available: boolean; version: string }> {
  try {
    const { stdout } = await execFileAsync('ffmpeg', ['-version'], { timeout: 5000 });
    const firstLine = (stdout || '').split('\n')[0]?.trim() || 'ffmpeg available';
    return { available: true, version: firstLine.slice(0, 100) };
  } catch {
    return { available: false, version: '' };
  }
}

function parseJsonSafe<T>(raw: string): T | null {
  const cleaned = raw
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    return null;
  }
}

const MIME_TO_EXT: Record<string, { ext: string; kind: 'images' | 'audio' | 'videos' }> = {
  'image/jpeg': { ext: '.jpg', kind: 'images' },
  'image/png': { ext: '.png', kind: 'images' },
  'image/webp': { ext: '.webp', kind: 'images' },
  'audio/mpeg': { ext: '.mp3', kind: 'audio' },
  'audio/mp3': { ext: '.mp3', kind: 'audio' },
  'audio/wav': { ext: '.wav', kind: 'audio' },
  'audio/x-wav': { ext: '.wav', kind: 'audio' },
  'audio/ogg': { ext: '.ogg', kind: 'audio' },
  'audio/webm': { ext: '.webm', kind: 'audio' },
  'video/mp4': { ext: '.mp4', kind: 'videos' },
  'video/webm': { ext: '.webm', kind: 'videos' },
  'video/quicktime': { ext: '.mov', kind: 'videos' },
};

const filmUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, file, cb) => {
      const meta = MIME_TO_EXT[file.mimetype];
      if (!meta) return cb(new Error('Unsupported media MIME type.'), '');
      const dir =
        meta.kind === 'images' ? IMAGES_DIR : meta.kind === 'audio' ? AUDIO_DIR : VIDEOS_DIR;
      fs.mkdirSync(dir, { recursive: true });
      cb(null, dir);
    },
    filename: (_req, file, cb) => {
      const meta = MIME_TO_EXT[file.mimetype];
      const ext = meta?.ext || '.bin';
      cb(null, `film_${Date.now()}_${crypto.randomBytes(5).toString('hex')}${ext}`);
    },
  }),
  limits: { fileSize: 80 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!MIME_TO_EXT[file.mimetype]) {
      cb(new Error('Only JPG/PNG/WEBP images, MP3/WAV/OGG/WEBM audio, and MP4/WEBM/MOV video are allowed.'));
      return;
    }
    cb(null, true);
  },
});

const screenplaySchema = z.object({
  projectTitle: z.string().trim().min(1).max(160),
  genre: z.string().trim().max(80).optional().default('Drama'),
  visualStyle: z.string().trim().max(400).optional().default('Cinematic 35mm'),
  idea: z.string().trim().min(5).max(3000),
  targetMinutes: z.number().min(1).max(120).optional().default(5),
  existingCharacters: z
    .array(z.object({ name: z.string(), role: z.string().optional(), personality: z.string().optional() }))
    .max(25)
    .optional()
    .default([]),
  revisionInstruction: z.string().trim().max(1500).optional().default(''),
  previousScript: z.string().max(40000).optional().default(''),
});

const continuitySchema = z.object({
  projectTitle: z.string().trim().max(160).optional().default('Film Project'),
  visualStyle: z.string().trim().max(400).optional().default(''),
  scene: z.object({
    sceneNumber: z.number().int().min(1).max(10000),
    title: z.string().max(160),
    location: z.string().max(160),
    intExt: z.string().max(20),
    timeOfDay: z.string().max(40),
    characterNames: z.string().max(600),
    action: z.string().max(4000),
    lighting: z.string().max(400),
    atmosphere: z.string().max(400),
    cameraPosition: z.string().max(300),
    lensFraming: z.string().max(300),
    shotType: z.string().max(60),
  }),
  previousSceneEnding: z.string().max(1500).optional().default(''),
  props: z.string().max(1000).optional().default(''),
  characterPositions: z.string().max(1000).optional().default(''),
  characters: z
    .array(
      z.object({
        name: z.string().max(120),
        facialTraits: z.string().max(800).optional(),
        physicalAppearance: z.string().max(800).optional(),
        clothing: z.string().max(800).optional(),
      })
    )
    .max(20)
    .optional()
    .default([]),
});

const directorSchema = z.object({
  projectTitle: z.string().trim().min(1).max(160),
  visualStyle: z.string().trim().max(400).optional().default(''),
  screenplay: z.string().trim().min(10).max(50000),
  characters: z
    .array(
      z.object({
        name: z.string().max(120),
        role: z.string().max(120).optional(),
        clothing: z.string().max(800).optional(),
        facialTraits: z.string().max(800).optional(),
        physicalAppearance: z.string().max(800).optional(),
      })
    )
    .max(25)
    .optional()
    .default([]),
  providerId: z.string().max(80).optional().default('google_omni_veo'),
  maxShots: z.number().int().min(1).max(24).optional().default(6),
});

const videoGenSchema = z.object({
  providerId: z.string().trim().min(1).max(80),
  prompt: z.string().trim().min(3).max(4000),
  continuityPrompt: z.string().max(4000).optional().default(''),
  mode: z.enum(['text_to_video', 'image_to_video', 'reference_image']).optional().default('text_to_video'),
  durationSec: z.number().int().min(2).max(20).optional().default(5),
  aspectRatio: z.enum(['16:9', '9:16']).optional().default('16:9'),
  resolution: z.enum(['360p', '720p', '1080p', '4k']).optional().default('720p'),
  referenceImageUrl: z.string().max(400).optional().default(''),
  approvedByAdmin: z.boolean().optional().default(false),
});

const ttsSchema = z.object({
  text: z.string().trim().min(1).max(2000),
  voice: z.enum(['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr']).optional().default('Kore'),
  style: z.string().trim().max(300).optional().default('Natural cinematic narration'),
  model: z
    .enum(['gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts'])
    .optional()
    .default('gemini-3.8-flash-lite-tts'),
  language: z.string().trim().min(2).max(20).optional().default('en-US'),
  name: z.string().trim().max(120).optional().default('AI Voice-Over'),
});

const timelineExportSchema = z.object({
  name: z.string().trim().min(1).max(140).optional().default('Film Export'),
  resolution: z.enum(['1280x720', '1920x1080']).optional().default('1280x720'),
  fps: z.number().int().min(12).max(60).optional().default(24),
  clips: z
    .array(
      z.object({
        url: z.string().min(1).max(400),
        trimStartSec: z.number().min(0).max(3600).optional().default(0),
        trimEndSec: z.number().min(0).max(3600).optional().default(0),
        volume: z.number().min(0).max(2).optional().default(1),
      })
    )
    .min(1)
    .max(30),
  audioTracks: z
    .array(
      z.object({
        url: z.string().min(1).max(400),
        startTimeSec: z.number().min(0).max(3600).optional().default(0),
        volume: z.number().min(0).max(2).optional().default(0.8),
      })
    )
    .max(12)
    .optional()
    .default([]),
});

export function createFilmStudioRouter(): Router {
  const router = express.Router();

  router.get('/capabilities', requireAdmin, async (_req, res) => {
    const ffmpeg = await detectFfmpeg();
    const providers = listVideoProviderInfos();
    res.json({
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      ffmpegAvailable: ffmpeg.available,
      ffmpegVersion: ffmpeg.version,
      customVideoApiConfigured: Boolean(
        process.env.CUSTOM_VIDEO_API_URL?.trim() && process.env.CUSTOM_VIDEO_API_KEY?.trim()
      ),
      providers,
      ttsVoices: ['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr'],
      ttsModels: [
        {
          id: 'gemini-3.8-flash-lite-tts',
          label: 'Gemini 3.8 Flash Lite TTS',
          description: 'Fast, cost-optimized voice-over & narration (WAV 24kHz).',
        },
        {
          id: 'gemini-3.8-flash-tts',
          label: 'Gemini 3.8 Flash TTS',
          description: 'Expressive character dialogue with vocal cues & acting direction.',
        },
      ],
    });
  });

  router.post('/upload', requireAdmin, (req, res) => {
    filmUpload.single('file')(req, res, (err) => {
      if (err) {
        res.status(400).json({ error: err.message || 'Upload failed.' });
        return;
      }
      const file = req.file;
      if (!file) {
        res.status(400).json({ error: 'No media file attached.' });
        return;
      }
      const meta = MIME_TO_EXT[file.mimetype];
      const kind = meta?.kind || 'images';
      res.json({
        url: `/uploads/${kind}/${file.filename}`,
        filename: file.filename,
        mimeType: file.mimetype,
        kind,
        size: file.size,
      });
    });
  });

  router.post('/screenplay/generate', requireAdmin, async (req, res) => {
    const parsed = screenplaySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid screenplay request.' });
      return;
    }

    try {
      const ai = getTextClient();
      const d = parsed.data;
      const charList =
        d.existingCharacters.length > 0
          ? d.existingCharacters
              .map((c) => `- ${c.name}${c.role ? ` (${c.role})` : ''}${c.personality ? `: ${c.personality}` : ''}`)
              .join('\n')
          : 'Create compelling original characters suited to the story.';

      const systemPrompt = [
        'You are a senior Hollywood/European feature film screenwriter and story editor.',
        'Write professional Fountain/standard formatted screenplay pages (INT./EXT. headings, action blocks, character cues in UPPERCASE, natural dialogue).',
        'Return ONLY strict JSON matching the requested schema.',
      ].join(' ');

      const userPrompt = [
        `Project title: ${d.projectTitle}`,
        `Genre: ${d.genre}`,
        `Visual style: ${d.visualStyle}`,
        `Target runtime: ~${d.targetMinutes} minutes`,
        `Story concept / brief: ${d.idea}`,
        `Characters:\n${charList}`,
        d.revisionInstruction ? `Revision instruction: ${d.revisionInstruction}` : '',
        d.previousScript ? `Previous draft excerpt:\n${d.previousScript.slice(0, 12000)}` : '',
        'Produce: logline, three-act/story structure summary, properly formatted screenplay content, and structured scene breakdown array.',
      ]
        .filter(Boolean)
        .join('\n\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: userPrompt,
        system_instruction: systemPrompt,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              logline: { type: 'string' },
              structure: { type: 'string' },
              content: { type: 'string' },
              scenes: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    sceneNumber: { type: 'integer' },
                    title: { type: 'string' },
                    location: { type: 'string' },
                    intExt: { type: 'string' },
                    timeOfDay: { type: 'string' },
                    characterNames: { type: 'string' },
                    action: { type: 'string' },
                    dialogue: { type: 'string' },
                    cameraPosition: { type: 'string' },
                    cameraMovement: { type: 'string' },
                    lensFraming: { type: 'string' },
                    shotType: { type: 'string' },
                    lighting: { type: 'string' },
                    atmosphere: { type: 'string' },
                    soundDesign: { type: 'string' },
                    durationSec: { type: 'number' },
                  },
                },
              },
            },
            required: ['title', 'logline', 'structure', 'content', 'scenes'],
          },
        },
        generation_config: { thinking_level: 'low' },
        store: false,
      });

      const result = parseJsonSafe<Record<string, unknown>>(interaction.output_text || '');
      if (!result || typeof result.content !== 'string') {
        throw new Error('Screenplay generator returned an unreadable response. Please retry.');
      }
      res.json(result);
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Failed to generate screenplay.',
      });
    }
  });

  router.post('/continuity/compile', requireAdmin, async (req, res) => {
    const parsed = continuitySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid continuity request.' });
      return;
    }

    try {
      const ai = getTextClient();
      const d = parsed.data;
      const charCtx = d.characters
        .map(
          (c) =>
            `${c.name}: face=${c.facialTraits || 'n/a'}; body=${c.physicalAppearance || 'n/a'}; clothing=${c.clothing || 'n/a'}`
        )
        .join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: [
          `Project: ${d.projectTitle} | Visual style: ${d.visualStyle || 'Consistent cinema grade'}`,
          `Scene #${d.scene.sceneNumber}: ${d.scene.title} (${d.scene.intExt}. ${d.scene.location} - ${d.scene.timeOfDay})`,
          `Shot: ${d.scene.shotType} | Camera: ${d.scene.cameraPosition} | Lens: ${d.scene.lensFraming}`,
          `Lighting: ${d.scene.lighting} | Atmosphere: ${d.scene.atmosphere}`,
          `Action: ${d.scene.action}`,
          `Characters in scene: ${d.scene.characterNames}`,
          charCtx ? `Character Bible:\n${charCtx}` : '',
          d.previousSceneEnding ? `Previous scene ending:\n${d.previousSceneEnding}` : '',
          d.props ? `Tracked props: ${d.props}` : '',
          d.characterPositions ? `Blocking / positions: ${d.characterPositions}` : '',
          'Return a strict JSON continuity report and actionable prompt instructions to prepend to AI video generation.',
        ]
          .filter(Boolean)
          .join('\n\n'),
        system_instruction:
          'You are a veteran Hollywood script supervisor and continuity director. Preserve exact clothing, appearance, lighting direction, props, time of day, and screen-direction blocking across cuts.',
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              characterStates: { type: 'string' },
              clothing: { type: 'string' },
              location: { type: 'string' },
              props: { type: 'string' },
              lighting: { type: 'string' },
              timeOfDay: { type: 'string' },
              cameraStyle: { type: 'string' },
              previousEnding: { type: 'string' },
              characterPositions: { type: 'string' },
              storyProgression: { type: 'string' },
              instructions: { type: 'string' },
            },
            required: ['characterStates', 'clothing', 'lighting', 'cameraStyle', 'instructions'],
          },
        },
        generation_config: { thinking_level: 'low' },
        store: false,
      });

      const result = parseJsonSafe<Record<string, unknown>>(interaction.output_text || '');
      if (!result || typeof result.instructions !== 'string') {
        throw new Error('Continuity engine returned an unreadable response.');
      }
      res.json(result);
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Continuity analysis failed.',
      });
    }
  });

  router.post('/director/plan', requireAdmin, async (req, res) => {
    const parsed = directorSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid director request.' });
      return;
    }

    try {
      const ai = getTextClient();
      const d = parsed.data;
      const provider = listVideoProviderInfos().find((p) => p.id === d.providerId) || listVideoProviderInfos()[0];
      const ratePerSec = provider?.estimatedUsdPerSecond ?? 0.15;

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: [
          `Film: ${d.projectTitle}`,
          `Visual Style: ${d.visualStyle || 'Cinematic anamorphic feature film'}`,
          `Target video provider: ${provider?.label || 'Google Veo / Omni Flash'} (clip range ${provider?.minDurationSec ?? 3}-${provider?.maxDurationSec ?? 15}s)`,
          `Maximum shots to plan: ${d.maxShots}`,
          d.characters.length > 0
            ? `Character Bible:\n${d.characters
                .map((c) => `- ${c.name} (${c.role || 'Cast'}): face=${c.facialTraits || ''}; look=${c.physicalAppearance || ''}; clothing=${c.clothing || ''}`)
                .join('\n')}`
            : '',
          `Screenplay:\n${d.screenplay.slice(0, 22000)}`,
          'Create a complete shooting plan: summary, toneNotes, continuityChecklist, and shot list with shotType (wide|medium|close_up|extreme_close_up|tracking|over_the_shoulder|establishing|pov), cameraMovement, lensFraming, lighting, durationSec (within provider limits), cinematicPrompt, continuityInstructions, and charactersInFrame.',
        ]
          .filter(Boolean)
          .join('\n\n'),
        system_instruction:
          'You are an award-winning AI Film Director. You plan every shot with cinematic precision, consistent character references, lighting continuity, and honest duration bounds. Do NOT claim videos are generated yet — this is a production plan awaiting producer approval.',
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              summary: { type: 'string' },
              toneNotes: { type: 'string' },
              continuityChecklist: { type: 'string' },
              shots: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    shotNumber: { type: 'integer' },
                    sceneNumber: { type: 'integer' },
                    title: { type: 'string' },
                    shotType: { type: 'string' },
                    cameraMovement: { type: 'string' },
                    lensFraming: { type: 'string' },
                    lighting: { type: 'string' },
                    durationSec: { type: 'integer' },
                    cinematicPrompt: { type: 'string' },
                    continuityInstructions: { type: 'string' },
                    charactersInFrame: { type: 'array', items: { type: 'string' } },
                  },
                },
              },
            },
            required: ['summary', 'toneNotes', 'continuityChecklist', 'shots'],
          },
        },
        generation_config: { thinking_level: 'low' },
        store: false,
      });

      const result = parseJsonSafe<{
        summary: string;
        toneNotes: string;
        continuityChecklist: string;
        shots: Array<Record<string, unknown>>;
      }>(interaction.output_text || '');

      if (!result || !Array.isArray(result.shots)) {
        throw new Error('AI Director returned an unreadable shot plan.');
      }

      const validShotTypes = new Set([
        'wide',
        'medium',
        'close_up',
        'extreme_close_up',
        'tracking',
        'over_the_shoulder',
        'establishing',
        'pov',
      ]);

      const normalizedShots = result.shots.slice(0, d.maxShots).map((shot, idx) => {
        const dur = Math.max(
          provider?.minDurationSec ?? 3,
          Math.min(provider?.maxDurationSec ?? 15, Number(shot.durationSec) || 5)
        );
        const st = String(shot.shotType || 'medium');
        return {
          shotNumber: idx + 1,
          sceneNumber: Math.max(1, Number(shot.sceneNumber) || 1),
          title: String(shot.title || `Shot ${idx + 1}`).slice(0, 120),
          shotType: validShotTypes.has(st) ? st : 'medium',
          cameraMovement: String(shot.cameraMovement || 'Static tripod').slice(0, 200),
          lensFraming: String(shot.lensFraming || '35mm anamorphic').slice(0, 200),
          lighting: String(shot.lighting || 'Natural cinematic key light').slice(0, 240),
          durationSec: dur,
          cinematicPrompt: String(shot.cinematicPrompt || '').slice(0, 2000),
          continuityInstructions: String(shot.continuityInstructions || '').slice(0, 1500),
          charactersInFrame: Array.isArray(shot.charactersInFrame)
            ? shot.charactersInFrame.map((x) => String(x)).slice(0, 8)
            : [],
          estimatedCostUsd: Number((dur * ratePerSec).toFixed(2)),
        };
      });

      const estimatedCostUsd = Number(
        normalizedShots.reduce((sum, s) => sum + s.estimatedCostUsd, 0).toFixed(2)
      );

      res.json({
        summary: result.summary,
        toneNotes: result.toneNotes,
        continuityChecklist: result.continuityChecklist,
        shots: normalizedShots,
        estimatedJobs: normalizedShots.length,
        estimatedCostUsd,
        providerId: provider?.id || 'google_omni_veo',
        requiresApproval: true,
      });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'AI Director planning failed.',
      });
    }
  });

  router.post('/video/generate', requireAdmin, async (req: AdminRequest, res) => {
    const parsed = videoGenSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid video generation request.' });
      return;
    }

    const d = parsed.data;
    const provider = getVideoProviderById(d.providerId);
    if (!provider) {
      res.status(400).json({ error: `Unknown video provider: ${d.providerId}` });
      return;
    }

    const info = provider.info();
    if (info.requiresPaidKey && !d.approvedByAdmin) {
      res.status(402).json({
        error:
          'Explicit producer approval is required before submitting a paid AI video generation job.',
        code: 'APPROVAL_REQUIRED',
      });
      return;
    }

    if (!info.configured) {
      res.status(503).json({
        error: `${info.label} is not configured on this server. ${info.note}`,
        code: 'PROVIDER_UNCONFIGURED',
      });
      return;
    }

    let refBuffer: Buffer | null = null;
    let refMime: string | null = null;
    if (d.referenceImageUrl && (d.mode === 'image_to_video' || d.mode === 'reference_image')) {
      const localRef = resolveSafeUploadFile(d.referenceImageUrl);
      if (localRef && localRef.kind === 'images') {
        refBuffer = fs.readFileSync(localRef.path);
        refMime = localRef.path.endsWith('.png')
          ? 'image/png'
          : localRef.path.endsWith('.webp')
            ? 'image/webp'
            : 'image/jpeg';
      }
    }

    try {
      const result = await provider.generate(
        {
          providerId: d.providerId,
          prompt: d.prompt,
          continuityPrompt: d.continuityPrompt,
          mode: d.mode,
          durationSec: d.durationSec,
          aspectRatio: d.aspectRatio,
          resolution: d.resolution,
          referenceImageBuffer: refBuffer,
          referenceImageMimeType: refMime,
        },
        VIDEOS_DIR
      );

      res.json({
        ok: true,
        ...result,
      });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Video provider generation failed.',
        code: 'PROVIDER_ERROR',
      });
    }
  });

  router.post('/audio/tts', requireAdmin, async (req, res) => {
    const parsed = ttsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid TTS request.' });
      return;
    }

    const d = parsed.data;
    try {
      const ai = getAudioClient();
      const interaction = await ai.interactions.create({
        model: d.model,
        input: [
          {
            type: 'text',
            text: d.text,
            annotations: [{ type: 'speech_metadata', style: d.style }],
          },
        ],
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [{ language: d.language, voice: d.voice }],
        },
        store: false,
      });

      const audio = interaction.output_audio;
      if (!audio?.data) {
        throw new Error('Speech synthesis returned empty audio data.');
      }

      const wavBuffer = Buffer.from(audio.data, 'base64');
      fs.mkdirSync(AUDIO_DIR, { recursive: true });
      const filename = `film_tts_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.wav`;
      const targetPath = path.resolve(AUDIO_DIR, filename);
      if (!targetPath.startsWith(AUDIO_DIR + path.sep)) {
        throw new Error('Invalid output audio path.');
      }
      fs.writeFileSync(targetPath, wavBuffer);

      // Rough duration estimate from 24kHz 16-bit mono WAV payload size
      const pcmBytes = Math.max(0, wavBuffer.length - 44);
      const durationSec = Number((pcmBytes / (24000 * 2)).toFixed(2));

      res.json({
        ok: true,
        url: `/uploads/audio/${filename}`,
        filename,
        mimeType: 'audio/wav',
        voice: d.voice,
        model: d.model,
        durationSec: Math.max(0.5, durationSec),
      });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'AI dialogue/voice-over synthesis failed.',
      });
    }
  });

  router.post('/timeline/export', requireAdmin, async (req, res) => {
    const parsed = timelineExportSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid timeline export payload.' });
      return;
    }

    const ffmpeg = await detectFfmpeg();
    if (!ffmpeg.available) {
      res.status(503).json({
        error: 'FFmpeg is not installed on the server. Install ffmpeg to render multi-track MP4 exports.',
      });
      return;
    }

    const d = parsed.data;
    const validClips: Array<{ file: string; trimStart: number; trimEnd: number; volume: number }> = [];
    for (const clip of d.clips) {
      const resolved = resolveSafeUploadFile(clip.url);
      if (!resolved || resolved.kind !== 'videos') {
        res.status(400).json({
          error: `Timeline clip must be a local uploaded or generated video under /uploads/videos/. Missing or external: ${clip.url}`,
        });
        return;
      }
      validClips.push({
        file: resolved.path,
        trimStart: clip.trimStartSec,
        trimEnd: clip.trimEndSec,
        volume: clip.volume,
      });
    }

    const validAudio: Array<{ file: string; startTime: number; volume: number }> = [];
    for (const track of d.audioTracks) {
      const resolved = resolveSafeUploadFile(track.url);
      if (resolved && resolved.kind === 'audio') {
        validAudio.push({
          file: resolved.path,
          startTime: track.startTimeSec,
          volume: track.volume,
        });
      }
    }

    const [targetW, targetH] = d.resolution.split('x');
    const tempDir = fs.mkdtempSync(path.join(VIDEOS_DIR, 'tmp_export_'));
    const outFilename = `film_export_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.mp4`;
    const outPath = path.resolve(VIDEOS_DIR, outFilename);

    try {
      if (!outPath.startsWith(VIDEOS_DIR + path.sep)) {
        throw new Error('Invalid export output path.');
      }

      // Normalize each clip segment to identical resolution/fps/audio for lossless concat
      const segmentPaths: string[] = [];
      for (let i = 0; i < validClips.length; i++) {
        const c = validClips[i];
        const segPath = path.join(tempDir, `seg_${i}.mp4`);
        const args: string[] = ['-y'];
        if (c.trimStart > 0) args.push('-ss', c.trimStart.toFixed(2));
        args.push('-i', c.file);
        if (c.trimEnd > c.trimStart && c.trimEnd > 0) {
          args.push('-t', (c.trimEnd - c.trimStart).toFixed(2));
        }
        args.push(
          '-vf',
          `scale=${targetW}:${targetH}:force_original_aspect_ratio=decrease,pad=${targetW}:${targetH}:(ow-iw)/2:(oh-ih)/2,fps=${d.fps},format=yuv420p`,
          '-c:v',
          'libx264',
          '-preset',
          'veryfast',
          '-crf',
          '23',
          '-an',
          segPath
        );
        await execFileAsync('ffmpeg', args, { timeout: 120_000 });
        segmentPaths.push(segPath);
      }

      const concatListPath = path.join(tempDir, 'concat.txt');
      const concatBody = segmentPaths
        .map((p) => `file '${p.replace(/'/g, "'\\''")}'`)
        .join('\n');
      fs.writeFileSync(concatListPath, concatBody, 'utf8');

      const mergedVideoPath = path.join(tempDir, 'merged_video.mp4');
      await execFileAsync(
        'ffmpeg',
        ['-y', '-f', 'concat', '-safe', '0', '-i', concatListPath, '-c', 'copy', mergedVideoPath],
        { timeout: 120_000 }
      );

      if (validAudio.length === 0) {
        fs.copyFileSync(mergedVideoPath, outPath);
      } else {
        const args: string[] = ['-y', '-i', mergedVideoPath];
        for (const a of validAudio) {
          args.push('-i', a.file);
        }
        const filterParts = validAudio.map((a, idx) => {
          const delayMs = Math.max(0, Math.round(a.startTime * 1000));
          return `[${idx + 1}:a]volume=${a.volume.toFixed(2)},adelay=${delayMs}|${delayMs}[a${idx}]`;
        });
        const mixInputs = validAudio.map((_a, idx) => `[a${idx}]`).join('');
        filterParts.push(`${mixInputs}amix=inputs=${validAudio.length}:duration=longest:dropout_transition=2[aout]`);
        args.push(
          '-filter_complex',
          filterParts.join(';'),
          '-map',
          '0:v:0',
          '-map',
          '[aout]',
          '-c:v',
          'copy',
          '-c:a',
          'aac',
          '-b:a',
          '192k',
          '-shortest',
          outPath
        );
        await execFileAsync('ffmpeg', args, { timeout: 120_000 });
      }

      const stat = fs.statSync(outPath);
      res.json({
        ok: true,
        url: `/uploads/videos/${outFilename}`,
        filename: outFilename,
        bytes: stat.size,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'FFmpeg timeline render failed.',
      });
    } finally {
      try {
        fs.rmSync(tempDir, { recursive: true, force: true });
      } catch {
        // Ignore temp cleanup failure
      }
    }
  });

  return router;
}
