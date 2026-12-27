import type { Host, SegmentType } from '../types/studio';

export type HostSceneCategory = 'On Air' | 'Studio' | 'Music' | 'Celebrate';

export interface HostScene {
  id: string;
  label: string;
  caption: string;
  category: HostSceneCategory;
  src: string;
  aspect: 'square' | 'wide' | 'portrait';
}

export const HOST_STUDIO_SCENES: Record<string, HostScene[]> = {
  host_maya: [
    {
      id: 'maya-on-air-desk',
      label: 'On Air Desk',
      caption: 'Live at the broadcast desk with social feed monitor and studio ring light.',
      category: 'On Air',
      src: '/assets/aistudio/Maya_Youtube_for_06adae5b.png',
      aspect: 'wide',
    },
    {
      id: 'maya-on-air-typing',
      label: 'Live Stream Prep',
      caption: 'Responding to live viewer questions during the broadcast.',
      category: 'On Air',
      src: '/assets/aistudio/Maya_Youtube_f5b4dc3a.png',
      aspect: 'wide',
    },
    {
      id: 'maya-profile',
      label: 'Studio Wave',
      caption: 'Maya welcoming viewers right in front of the Studio A mixing console.',
      category: 'Studio',
      src: '/assets/aistudio/Maya-profile_6b9d6a0e.png',
      aspect: 'square',
    },
    {
      id: 'maya-bass',
      label: 'Bass Session',
      caption: 'Grooving on bass guitar between interviews on the studio floor.',
      category: 'Music',
      src: '/assets/aistudio/Maya_bass_070dcf36.png',
      aspect: 'wide',
    },
    {
      id: 'maya-drums',
      label: 'Drum Take',
      caption: 'Jumping behind the Studio A drum kit for a live rhythm break.',
      category: 'Music',
      src: '/assets/aistudio/Maya_drums_68ae5ab3.png',
      aspect: 'wide',
    },
    {
      id: 'maya-confetti',
      label: 'Celebration Jump',
      caption: 'Big celebration jump with golden confetti when a track hits #1.',
      category: 'Celebrate',
      src: '/assets/aistudio/Maya_Cheer3_22feeb81.png',
      aspect: 'square',
    },
    {
      id: 'maya-cheer',
      label: 'Studio Cheer',
      caption: 'Hyping up the live crowd from the center of Studio A.',
      category: 'Celebrate',
      src: '/assets/aistudio/Maya_Cheer_1157e2bd.png',
      aspect: 'wide',
    },
    {
      id: 'maya-laptop',
      label: 'Show Notes',
      caption: 'Checking rundown notes and artist stories ahead of the next cue.',
      category: 'Studio',
      src: '/assets/aistudio/Maya_Laptop_1b284158.png',
      aspect: 'wide',
    },
    {
      id: 'maya-wave',
      label: 'Wide Hello',
      caption: 'Wide broadcast shot welcoming the live TV audience.',
      category: 'Studio',
      src: '/assets/aistudio/Maya_40bae5e0.png',
      aspect: 'wide',
    },
    {
      id: 'maya-seated',
      label: 'At the Console',
      caption: 'Relaxed seated portrait in the Studio A producer chair.',
      category: 'Studio',
      src: '/assets/aistudio/Maya23_22ad921f.png',
      aspect: 'square',
    },
    {
      id: 'maya-stand',
      label: 'Floor Standby',
      caption: 'Ready on the Studio A floor seconds before the red tally light turns on.',
      category: 'Studio',
      src: '/assets/aistudio/Maya2_c85d691b.png',
      aspect: 'wide',
    },
  ],
  host_zara: [
    {
      id: 'zara-chart-desk',
      label: 'Chart Analysis',
      caption: 'Tracking global waveforms and rising chart momentum from the Studio A console.',
      category: 'On Air',
      src: '/assets/aistudio/fd38e1cb-0acd-420a-a505-456866bf3d05_3a9e200f.png',
      aspect: 'wide',
    },
    {
      id: 'zara-profile',
      label: 'Studio Peace',
      caption: 'Zara welcoming viewers in front of the Studio A mixing console.',
      category: 'Studio',
      src: '/assets/aistudio/Zara_-_profile_00e6f51e.png',
      aspect: 'square',
    },
    {
      id: 'zara-wide-peace',
      label: 'Main Floor Vibe',
      caption: 'Wide broadcast shot ahead of the weekly Jacobi Hot 5 countdown.',
      category: 'On Air',
      src: '/assets/aistudio/16033fb0-3f15-43af-b662-8e686d910143_d757d7a6.png',
      aspect: 'wide',
    },
    {
      id: 'zara-green-suit',
      label: 'Executive Analyst',
      caption: 'Sharp green suit for Artist Development & Analysis strategy sessions.',
      category: 'Studio',
      src: '/assets/aistudio/841208ea-336a-4e35-a50e-1e35bf13b09b_68ec4610.png',
      aspect: 'wide',
    },
    {
      id: 'zara-bold-suit',
      label: 'Tastemaker Statement',
      caption: 'Signature bold patterned suit on the Studio A rug.',
      category: 'Music',
      src: '/assets/aistudio/0878986e-99cc-4434-9b8c-ae736df281bd_9a04dc8e.png',
      aspect: 'wide',
    },
    {
      id: 'zara-awards-neon',
      label: 'Awards Night',
      caption: 'Neon-lit Studio A look celebrating chart winners and breakout debuts.',
      category: 'Celebrate',
      src: '/assets/aistudio/WhatsApp_Billede_2025-10-30_kl._13.35.29_979b15fe_2ed408eb.jpg',
      aspect: 'square',
    },
    {
      id: 'zara-prime-gown',
      label: 'Prime-Time Gala',
      caption: 'Evening broadcast gown for special Jacobi Music TV countdown nights.',
      category: 'Celebrate',
      src: '/assets/aistudio/WhatsApp_Billede_2025-10-30_kl._13.46.26_2d5de6dc_04739308.jpg',
      aspect: 'wide',
    },
    {
      id: 'zara-kitchen',
      label: 'Studio Kitchen Break',
      caption: 'Fun off-air moment whipping up snacks between scouting sessions.',
      category: 'Studio',
      src: '/assets/aistudio/Zara_K_kken_377bf65c.png',
      aspect: 'square',
    },
  ],
  host_troy: [
    {
      id: 'troy-profile',
      label: 'Studio Portrait',
      caption: 'Troy in the control room with his custom painted electric guitar and studio headphones.',
      category: 'Studio',
      src: '/assets/aistudio/Troy_-_profil_2293bf7a.png',
      aspect: 'square',
    },
    {
      id: 'troy-mixing',
      label: 'Mixing & Mastering',
      caption: 'Seated at the mixing console fine-tuning levels, arrangement, and final master clarity.',
      category: 'On Air',
      src: '/assets/aistudio/2_33b5cfa8.png',
      aspect: 'portrait',
    },
    {
      id: 'troy-laptop',
      label: 'Production Tech',
      caption: 'Optimizing the Jacobi Music studio workflow and digital release pipeline from the control room.',
      category: 'Studio',
      src: '/assets/aistudio/1_b2a9adc9.png',
      aspect: 'portrait',
    },
    {
      id: 'troy-guitar',
      label: 'Guitar Session',
      caption: 'Full-frame live session energy with Troy and his signature electric guitar soundwaves.',
      category: 'Music',
      src: '/assets/aistudio/3_f5b7c93d.png',
      aspect: 'portrait',
    },
    {
      id: 'troy-megaphone',
      label: 'Studio Announcement',
      caption: 'Hyping up fresh drops and live studio premieres with megaphone energy.',
      category: 'Celebrate',
      src: '/assets/aistudio/4_1c37671b.png',
      aspect: 'portrait',
    },
  ],
  host_lukas: [
    {
      id: 'lukas-mic',
      label: 'Studio Mic Check',
      caption: 'Lukas behind the vintage chrome microphone hosting artist conversations on JM TV.',
      category: 'On Air',
      src: '/assets/aistudio/1_6a86d6d5.png',
      aspect: 'portrait',
    },
    {
      id: 'lukas-laptop',
      label: 'Release Dashboard',
      caption: 'Checking tracks, cover art, and promo drops including debut single "Zoouida".',
      category: 'Studio',
      src: '/assets/aistudio/2_8dbf6704.png',
      aspect: 'portrait',
    },
    {
      id: 'lukas-drums',
      label: 'Drum Session',
      caption: 'Locked in behind the studio drum kit shaping fresh rhythms and live energy.',
      category: 'Music',
      src: '/assets/aistudio/3_80f89021.png',
      aspect: 'portrait',
    },
    {
      id: 'lukas-tambourine',
      label: 'Tambourine Groove',
      caption: 'Adding live percussion textures during a Studio A acoustic session.',
      category: 'Music',
      src: '/assets/aistudio/4_ed66f18d.png',
      aspect: 'portrait',
    },
    {
      id: 'lukas-rock',
      label: 'Rock On',
      caption: 'Bringing stage-born energy and celebratory vibes to every broadcast.',
      category: 'Celebrate',
      src: '/assets/aistudio/5_96e170db.png',
      aspect: 'portrait',
    },
  ],
  host_kenji: [
    {
      id: 'kenji-profile',
      label: 'Studio Portrait',
      caption: 'Kenji in Studio A bridging modern Japanese-inspired fashion and analog studio craft.',
      category: 'Studio',
      src: '/assets/aistudio/Kenji-profil_7894753a.png',
      aspect: 'square',
    },
    {
      id: 'kenji-guitar',
      label: 'Guitar Session',
      caption: 'Dialing in warm sunburst Stratocaster textures right in front of the console.',
      category: 'Music',
      src: '/assets/aistudio/1_70612e49.png',
      aspect: 'square',
    },
    {
      id: 'kenji-vocal',
      label: 'Vocal Take',
      caption: 'Behind the studio condenser mic guiding tone, phrasing, and emotion.',
      category: 'On Air',
      src: '/assets/aistudio/Kenji__2__9b85f74d.png',
      aspect: 'square',
    },
    {
      id: 'kenji-thumbs-up',
      label: 'Mix Approved',
      caption: 'Giving the quiet nod of approval when a track hits release-ready polish.',
      category: 'Celebrate',
      src: '/assets/aistudio/3_bb39f054.png',
      aspect: 'square',
    },
    {
      id: 'kenji-thinking',
      label: 'Creative Direction',
      caption: 'Mapping out album art, visual storytelling, and campaign aesthetics for Jacobi Music.',
      category: 'Studio',
      src: '/assets/aistudio/4_f8ec089b.png',
      aspect: 'square',
    },
    {
      id: 'kenji-full',
      label: 'Full Studio Look',
      caption: 'Full-length Studio A portrait highlighting Kenji’s functional, minimalist style.',
      category: 'Studio',
      src: '/assets/aistudio/Kenji_e41094bf.png',
      aspect: 'portrait',
    },
  ],
  host_lily: [
    {
      id: 'lily-profile',
      label: 'Editorial Desk',
      caption: 'Lily presenting Jacobi Media stories and headlines on her studio tablet in Studio A.',
      category: 'On Air',
      src: '/assets/aistudio/Lily_-_profile_d3bf9314.png',
      aspect: 'square',
    },
    {
      id: 'lily-laptop',
      label: 'Content Strategy',
      caption: 'Reviewing campaign copy, calendars, and release dashboards behind the scenes.',
      category: 'Studio',
      src: '/assets/aistudio/2_1652493d.png',
      aspect: 'portrait',
    },
    {
      id: 'lily-megaphone',
      label: 'Broadcast Announcement',
      caption: 'Announcing breaking news, live premieres, and headline drops across Studio A.',
      category: 'Celebrate',
      src: '/assets/aistudio/Lily__c34471be.png',
      aspect: 'square',
    },
    {
      id: 'lily-sax',
      label: 'Saxophone Session',
      caption: 'Picking up the tenor sax during a late-night Studio A groove break.',
      category: 'Music',
      src: '/assets/aistudio/1_610b5f2c.png',
      aspect: 'portrait',
    },
    {
      id: 'lily-guitar',
      label: 'Guitar Jam',
      caption: 'Stepping out from the anchor desk with a warm sunburst electric guitar.',
      category: 'Music',
      src: '/assets/aistudio/5_3b7bc5e9.png',
      aspect: 'portrait',
    },
  ],
};

export function getHostScenes(host: Pick<Host, 'id' | 'slug' | 'name'> | null | undefined): HostScene[] {
  if (!host) return [];
  if (HOST_STUDIO_SCENES[host.id]) return HOST_STUDIO_SCENES[host.id];
  const slug = (host.slug || '').toLowerCase();
  const name = host.name.toLowerCase();
  if (slug.includes('maya') || name.includes('maya')) {
    return HOST_STUDIO_SCENES.host_maya;
  }
  if (slug.includes('zara') || name.includes('zara')) {
    return HOST_STUDIO_SCENES.host_zara;
  }
  if (slug.includes('troy') || name.includes('troy')) {
    return HOST_STUDIO_SCENES.host_troy;
  }
  if (slug.includes('lukas') || name.includes('lukas')) {
    return HOST_STUDIO_SCENES.host_lukas;
  }
  if (slug.includes('kenji') || name.includes('kenji')) {
    return HOST_STUDIO_SCENES.host_kenji;
  }
  if (slug.includes('lily') || name.includes('lily')) {
    return HOST_STUDIO_SCENES.host_lily;
  }
  return [];
}

export function getAutoHostScene(
  host: Pick<Host, 'id' | 'slug' | 'name'> | null | undefined,
  opts: {
    segmentType?: SegmentType;
    hasReactions?: boolean;
    isSpeaking?: boolean;
  }
): HostScene | null {
  const scenes = getHostScenes(host);
  if (scenes.length === 0) return null;

  const find = (id: string) => scenes.find((s) => s.id === id) ?? null;
  const isLily =
    host?.id === 'host_lily' ||
    (host?.slug || '').toLowerCase().includes('lily') ||
    (host?.name || '').toLowerCase().includes('lily');

  if (isLily) {
    if (opts.hasReactions) {
      return find('lily-megaphone') ?? find('lily-profile') ?? scenes[0];
    }
    if (opts.segmentType === 'track') {
      return find('lily-sax') ?? find('lily-guitar') ?? scenes[0];
    }
    if (opts.segmentType === 'news') {
      return find('lily-laptop') ?? find('lily-profile') ?? scenes[0];
    }
    if (opts.segmentType === 'interview' || opts.isSpeaking) {
      return find('lily-profile') ?? scenes[0];
    }
    if (opts.segmentType === 'intro' || opts.segmentType === 'outro') {
      return find('lily-megaphone') ?? find('lily-profile') ?? scenes[0];
    }
    return find('lily-profile') ?? scenes[0];
  }

  const isZara =
    host?.id === 'host_zara' ||
    (host?.slug || '').toLowerCase().includes('zara') ||
    (host?.name || '').toLowerCase().includes('zara');

  if (isZara) {
    if (opts.hasReactions) {
      return find('zara-awards-neon') ?? find('zara-prime-gown') ?? scenes[0];
    }
    if (opts.segmentType === 'track') {
      return find('zara-bold-suit') ?? find('zara-wide-peace') ?? scenes[0];
    }
    if (opts.segmentType === 'news' || opts.segmentType === 'interview') {
      return find('zara-green-suit') ?? find('zara-chart-desk') ?? scenes[0];
    }
    if (opts.segmentType === 'intro' || opts.segmentType === 'outro') {
      return find('zara-wide-peace') ?? scenes[0];
    }
    return find('zara-chart-desk') ?? scenes[0];
  }

  const isTroy =
    host?.id === 'host_troy' ||
    (host?.slug || '').toLowerCase().includes('troy') ||
    (host?.name || '').toLowerCase().includes('troy');

  if (isTroy) {
    if (opts.hasReactions) {
      return find('troy-megaphone') ?? find('troy-profile') ?? scenes[0];
    }
    if (opts.segmentType === 'track') {
      return find('troy-guitar') ?? find('troy-profile') ?? scenes[0];
    }
    if (opts.segmentType === 'interview' || opts.segmentType === 'news') {
      return find('troy-mixing') ?? find('troy-laptop') ?? scenes[0];
    }
    if (opts.segmentType === 'intro' || opts.segmentType === 'outro') {
      return find('troy-laptop') ?? find('troy-profile') ?? scenes[0];
    }
    return find('troy-mixing') ?? scenes[0];
  }

  const isLukas =
    host?.id === 'host_lukas' ||
    (host?.slug || '').toLowerCase().includes('lukas') ||
    (host?.name || '').toLowerCase().includes('lukas');

  if (isLukas) {
    if (opts.hasReactions) {
      return find('lukas-rock') ?? find('lukas-mic') ?? scenes[0];
    }
    if (opts.segmentType === 'track') {
      return find('lukas-drums') ?? find('lukas-tambourine') ?? scenes[0];
    }
    if (opts.segmentType === 'news') {
      return find('lukas-laptop') ?? find('lukas-mic') ?? scenes[0];
    }
    if (opts.segmentType === 'interview' || opts.isSpeaking) {
      return find('lukas-mic') ?? scenes[0];
    }
    if (opts.segmentType === 'intro' || opts.segmentType === 'outro') {
      return find('lukas-rock') ?? find('lukas-mic') ?? scenes[0];
    }
    return find('lukas-mic') ?? scenes[0];
  }

  const isKenji =
    host?.id === 'host_kenji' ||
    (host?.slug || '').toLowerCase().includes('kenji') ||
    (host?.name || '').toLowerCase().includes('kenji');

  if (isKenji) {
    if (opts.hasReactions) {
      return find('kenji-thumbs-up') ?? find('kenji-profile') ?? scenes[0];
    }
    if (opts.segmentType === 'track') {
      return find('kenji-guitar') ?? find('kenji-vocal') ?? scenes[0];
    }
    if (opts.segmentType === 'interview' || opts.isSpeaking) {
      return find('kenji-vocal') ?? find('kenji-thinking') ?? scenes[0];
    }
    if (opts.segmentType === 'news') {
      return find('kenji-thinking') ?? find('kenji-profile') ?? scenes[0];
    }
    if (opts.segmentType === 'intro' || opts.segmentType === 'outro') {
      return find('kenji-profile') ?? scenes[0];
    }
    return find('kenji-thinking') ?? scenes[0];
  }

  if (opts.hasReactions) {
    return find('maya-confetti') ?? find('maya-cheer') ?? scenes[0];
  }
  if (opts.segmentType === 'track') {
    return find('maya-bass') ?? find('maya-drums') ?? scenes[0];
  }
  if (opts.segmentType === 'interview' || opts.isSpeaking) {
    return find('maya-on-air-desk') ?? scenes[0];
  }
  if (opts.segmentType === 'news') {
    return find('maya-on-air-typing') ?? find('maya-laptop') ?? scenes[0];
  }
  if (opts.segmentType === 'intro' || opts.segmentType === 'outro') {
    return find('maya-wave') ?? scenes[0];
  }
  return find('maya-on-air-desk') ?? scenes[0];
}
