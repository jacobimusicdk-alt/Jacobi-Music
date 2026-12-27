import { GoogleGenAI } from '@google/genai';
import type { Host, SegmentType, Track } from '../src/types/studio.ts';

let client: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets (or .env locally) and try again.'
    );
  }
  if (!client) {
    client = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return client;
}

const SEGMENT_LABELS: Record<SegmentType, string> = {
  intro: 'opening show intro',
  track: 'introduction to an upcoming music track',
  interview: 'artist interview or backstage chat',
  news: 'music news update from the studio desk',
  outro: 'closing wrap-up and sign-off to viewers',
};

export interface GenerateScriptParams {
  segmentType: SegmentType;
  host: Host;
  track?: Track | null;
  showTitle?: string;
  notes?: string;
}

export async function generateHostScript(params: GenerateScriptParams): Promise<string> {
  const ai = getGeminiClient();
  const typeLabel = SEGMENT_LABELS[params.segmentType] ?? params.segmentType;

  const trackBlock = params.track
    ? `Track: "${params.track.title}" by ${params.track.artist} (votes: ${params.track.votes}).`
    : 'No specific track is attached to this segment.';

  const notesBlock = params.notes?.trim()
    ? `Extra producer notes: ${params.notes.trim()}`
    : '';

  const systemInstruction = [
    params.host.personality_prompt ||
      `You are ${params.host.name} (${params.host.role}) on Jacobi Music TV.`,
    'Always write in natural, energetic, conversational English suited for live broadcast text-to-speech.',
    'Respond ONLY with the spoken line itself — no quotes, stage directions, emojis, or markdown.',
    'Keep it to 2–4 short, punchy sentences (about 35–65 words).',
  ].join(' ');

  const prompt = [
    `Show: ${params.showTitle || 'Jacobi Music TV'}`,
    `Segment type: ${typeLabel}`,
    `Host: ${params.host.name} — ${params.host.role}`,
    trackBlock,
    notesBlock,
    'Write the host’s exact spoken line for this moment of the broadcast.',
  ]
    .filter(Boolean)
    .join('\n');

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: prompt,
    system_instruction: systemInstruction,
    generation_config: {
      thinking_level: 'low',
    },
    store: false,
  });

  const text = interaction.output_text?.trim();
  if (!text) {
    throw new Error('Gemini returned an empty script. Please try again.');
  }
  return text.replace(/^["'«]+|["'»]+$/g, '').trim();
}

export interface GeneratePostDraftParams {
  topic: string;
  category: string;
  channels: string[];
  host?: Host | null;
  showTitle?: string;
}

export interface GeneratedPostDraft {
  title: string;
  excerpt: string;
  body: string;
}

export async function generatePostDraft(
  params: GeneratePostDraftParams
): Promise<GeneratedPostDraft> {
  const ai = getGeminiClient();

  const hostLine = params.host
    ? `Author/host: ${params.host.name} (${params.host.role}). Tone: ${params.host.personality_prompt || 'warm, engaging, and professional'}.`
    : 'Author: Jacobi Music TV Editorial Desk (warm, music-passionate, and professional).';

  const systemInstruction = [
    'You are the editor for Jacobi Music TV.',
    'Write a crisp English post suitable for both web and social channels.',
    'Return ONLY valid JSON without markdown code fences with fields: "title" (max 90 chars), "excerpt" (1–2 catchy sentences, max 200 chars), and "body" (2–3 short paragraphs, about 70–140 words, plain text with no markdown).',
  ].join(' ');

  const prompt = [
    `Topic/idea: ${params.topic}`,
    `Category: ${params.category}`,
    `Channels: ${params.channels.join(', ') || 'web'}`,
    params.showTitle ? `Related show: ${params.showTitle}` : '',
    hostLine,
    'Generate the JSON object now.',
  ]
    .filter(Boolean)
    .join('\n');

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: prompt,
    system_instruction: systemInstruction,
    generation_config: {
      thinking_level: 'low',
    },
    store: false,
  });

  const raw = interaction.output_text?.trim() ?? '';
  const cleaned = raw
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();

  try {
    const parsed = JSON.parse(cleaned) as Partial<GeneratedPostDraft>;
    if (parsed.title && parsed.body) {
      return {
        title: String(parsed.title).slice(0, 140),
        excerpt: String(parsed.excerpt ?? '').slice(0, 280),
        body: String(parsed.body).slice(0, 6000),
      };
    }
  } catch {
    // Fallback if model returned plain text
  }

  if (!raw) {
    throw new Error('Gemini returned an empty post draft. Please try again.');
  }

  return {
    title: params.topic.slice(0, 120),
    excerpt: raw.slice(0, 180),
    body: raw.slice(0, 6000),
  };
}

export async function generateWorkflowAiText(params: {
  prompt: string;
  systemInstruction?: string;
}): Promise<string> {
  const ai = getGeminiClient();
  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: params.prompt.slice(0, 12000),
    system_instruction:
      params.systemInstruction?.trim() ||
      'You are the built-in automation assistant for Jacobi Music TV. Follow the user prompt precisely and return clean plain text unless JSON is explicitly requested.',
    generation_config: {
      thinking_level: 'low',
    },
    store: false,
  });

  const text = interaction.output_text?.trim();
  if (!text) {
    throw new Error('Gemini returned an empty response for this workflow step.');
  }
  return text.slice(0, 8000);
}

