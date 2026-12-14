export type ProgramCategory = 'Live Studie' | 'Interviews' | 'Musikvideoer' | 'Dokumentar';

export interface HostProfile {
  id: string;
  slug: string;
  name: string;
  initials: string;
  avatar: string;
  role: string;
  department?: string;
  channelId: string;
  channelNumber: string;
  channelName: string;
  signatureShow: string;
  bio: string;
  about?: string;
  responsibilities?: string[];
  skills?: string[];
  vision?: string;
  motto?: string;
  instagram?: string;
  youtubeUrl?: string;
  latestRelease?: string;
  gallery?: { src: string; caption: string }[];
  profileUrl: string;
  accentTone: string;
}

export interface SiteLinkItem {
  label: string;
  path: string;
  url: string;
  summary: string;
}

export interface BroadcastChannel {
  id: string;
  number: string;
  name: string;
  shortName: string;
  tagline: string;
  currentShow: string;
  artistOrHost: string;
  genre: string;
  nextShow: string;
  nextTime: string;
  durationMinutes: number;
  elapsedSeedPercent: number;
  image: string;
  audioProfile: 'studio' | 'premiere' | 'electronic' | 'talk';
  description: string;
  siteUrl: string;
  hostAvatars: { name: string; avatar: string }[];
  broadcastFrames?: string[];
  youtubeId?: string;
}

export interface ScheduleSlot {
  id: string;
  channelId: string;
  channelNumber: string;
  channelName: string;
  startTime: string;
  endTime: string;
  title: string;
  host: string;
  category: ProgramCategory;
  isLiveNow?: boolean;
  description: string;
}

export interface ArchiveProgram {
  id: string;
  title: string;
  artistOrHost: string;
  category: ProgramCategory;
  duration: string;
  publishedDate: string;
  channelName: string;
  image: string;
  synopsis: string;
  credits: {
    director: string;
    sound: string;
    studio: string;
  };
  chapters: { time: string; label: string }[];
  audioProfile: 'studio' | 'premiere' | 'electronic' | 'talk';
  siteUrl?: string;
  youtubeId?: string;
  featured?: boolean;
}

export interface ChartTrack {
  id: string;
  slug: string;
  rank: number;
  previousRank: number;
  lastWeekRank: number | null;
  weeksOnChart: number;
  peakRank: number;
  title: string;
  artist: string;
  genre: string;
  duration: string;
  votes: number;
  votesThisWeek: number;
  weeklyPlays: number;
  weeklyOutboundClicks: number;
  weeklyShares: number;
  score: number;
  audioProfile: 'studio' | 'premiere' | 'electronic' | 'talk';
  image: string;
  previewUrl?: string;
  isNewEntry?: boolean;
  isCommunitySubmission?: boolean;
  submittedByName?: string;
  spotifyUrl?: string;
  appleMusicUrl?: string;
  youtubeUrl?: string;
  soundcloudUrl?: string;
  youtubeId?: string;
  spotifyTrackId?: string;
}

export interface BlogHost {
  id: string;
  name: string;
  role: string;
  avatarUrl: string;
  bio: string;
  writingStyle: string;
  isActive: boolean;
}

export interface NewsArticle {
  id: string;
  hostId: string;
  hostName: string;
  hostAvatarUrl: string;
  slug: string;
  title: string;
  excerpt: string;
  contentMarkdown: string;
  coverImageUrl: string;
  category: string;
  status: 'draft' | 'published';
  weekId?: string;
  publishedLabel: string;
  isLiveFirestore?: boolean;
}

export interface StudioMessage {
  id: string;
  author: string;
  city: string;
  time: string;
  text: string;
  isRequest: boolean;
}

export const JACOBI_BASE_URL = 'https://jacobimusic.com';
export const JACOBI_YOUTUBE_URL = 'https://www.youtube.com/@JacobiMusicDK';

export const IMAGES = {
  studioLive: '/src/assets/images/hero_studio_live_1796782546921.jpg',
  premiereStage: '/src/assets/images/channel_premiere_stage_1796782545744.jpg',
  electronicNight: '/src/assets/images/channel_electronic_night_1796782548294.jpg',
  backstageTalk: '/src/assets/images/channel_backstage_talk_1796782548447.jpg',
  songwriterSession: '/src/assets/images/archive_songwriter_session_1796782548764.jpg',
  vinylControlroom: '/src/assets/images/archive_vinyl_controlroom_1796782549857.jpg',
} as const;

export const HOST_AVATARS = {
  lukas: '/assets/aistudio/Bandmate-_profile_9211c775.png',
  kenji: '/assets/aistudio/Kenji-profil_7894753a.png',
  lily: '/assets/aistudio/Lily_-_profile_d3bf9314.png',
  maya: '/assets/aistudio/Maya-profile_6b9d6a0e.png',
  troy: '/assets/aistudio/Troy_-_profil_2293bf7a.png',
  zara: '/assets/aistudio/Zara_-_profile_00e6f51e.png',
} as const;

export const ZARA_GALLERY: { src: string; caption: string }[] = [
  {
    src: '/assets/aistudio/16033fb0-3f15-43af-b662-8e686d910143_d757d7a6.png',
    caption: 'Studie A · Live Broadcast',
  },
  {
    src: '/assets/aistudio/841208ea-336a-4e35-a50e-1e35bf13b09b_68ec4610.png',
    caption: 'Music Analyst · Chart Desk',
  },
  {
    src: '/assets/aistudio/fd38e1cb-0acd-420a-a505-456866bf3d05_3a9e200f.png',
    caption: 'Talent Radar · DAW Session',
  },
  {
    src: '/assets/aistudio/0878986e-99cc-4434-9b8c-ae736df281bd_9a04dc8e.png',
    caption: 'Artist Development · Studio Look',
  },
  {
    src: '/assets/aistudio/WhatsApp_Billede_2025-10-30_kl._13.46.26_2d5de6dc_04739308.jpg',
    caption: 'Jacobi Awards · Gala Night',
  },
  {
    src: '/assets/aistudio/WhatsApp_Billede_2025-10-30_kl._13.35.29_979b15fe_2ed408eb.jpg',
    caption: 'Live Stage · Special Broadcast',
  },
];

export const LUKAS_GALLERY: { src: string; caption: string }[] = [
  {
    src: '/assets/aistudio/Bandmate-_profile_9211c775.png',
    caption: 'JM TV · Studiet',
  },
  {
    src: '/assets/aistudio/1_6a86d6d5.png',
    caption: 'On-Air Mic · Artist Interview',
  },
  {
    src: '/assets/aistudio/3_80f89021.png',
    caption: 'Live Drums · Studio Session',
  },
  {
    src: '/assets/aistudio/2_8dbf6704.png',
    caption: 'JM TV News Desk · Stories',
  },
  {
    src: '/assets/aistudio/4_ed66f18d.png',
    caption: 'Live Jam · Percussion',
  },
  {
    src: '/assets/aistudio/5_96e170db.png',
    caption: 'Backstage Pulse · Live Energy',
  },
];

export const MAYA_GALLERY: { src: string; caption: string }[] = [
  {
    src: '/assets/aistudio/Maya_Youtube_for_06adae5b.png',
    caption: 'ON AIR · JM TV Live Desk',
  },
  {
    src: '/assets/aistudio/Maya_40bae5e0.png',
    caption: 'Velkommen i Studie A',
  },
  {
    src: '/assets/aistudio/Maya_bass_070dcf36.png',
    caption: 'Studio Jam · Elbas',
  },
  {
    src: '/assets/aistudio/Maya_drums_68ae5ab3.png',
    caption: 'Live Session · Trommer',
  },
  {
    src: '/assets/aistudio/Maya_Youtube_f5b4dc3a.png',
    caption: 'ON AIR · YouTube & Socials',
  },
  {
    src: '/assets/aistudio/Maya_Laptop_1b284158.png',
    caption: 'Content Creator · Redaktion',
  },
  {
    src: '/assets/aistudio/Maya23_22ad921f.png',
    caption: 'Bag Mixer-pulten',
  },
  {
    src: '/assets/aistudio/Maya_Cheer_1157e2bd.png',
    caption: 'Fejring i Studiet',
  },
  {
    src: '/assets/aistudio/Maya_Cheer3_22feeb81.png',
    caption: 'Social Fire · Milestone',
  },
];

export const TROY_GALLERY: { src: string; caption: string }[] = [
  {
    src: '/assets/aistudio/Troy_-_profil_2293bf7a.png',
    caption: 'Lead Music Producer · Live Studio',
  },
  {
    src: '/assets/aistudio/2_33b5cfa8.png',
    caption: 'Kontrolrummet · Mixing & Mastering',
  },
  {
    src: '/assets/aistudio/1_b2a9adc9.png',
    caption: 'Tech Specialist · DAW & Workflow',
  },
  {
    src: '/assets/aistudio/4_1c37671b.png',
    caption: 'Promo Studio · Broadcast',
  },
  {
    src: '/assets/aistudio/3_f5b7c93d.png',
    caption: 'Sound Design · Live Guitar',
  },
];

export const HOST_PROFILES: HostProfile[] = [
  {
    id: 'host-kenji',
    slug: 'kenji-cobi',
    name: 'Kenji Cobi',
    initials: 'KC',
    avatar: HOST_AVATARS.kenji,
    role: 'Live Studio & Produktion',
    channelId: 'ch-01',
    channelNumber: '01',
    channelName: 'Jacobi Live Studio',
    signatureShow: 'Aftensession i Studie A',
    bio: 'Styrer live-sessionerne ved mixerpulten i hovedstudiet og sammensætter lydbilledet til direkte tv-optagelser.',
    profileUrl: `${JACOBI_BASE_URL}/hosts/kenji-cobi`,
    accentTone: 'from-zinc-800 via-zinc-900 to-zinc-950',
  },
  {
    id: 'host-lily',
    slug: 'lily-cobi',
    name: 'Lily Cobi',
    initials: 'LC',
    avatar: HOST_AVATARS.lily,
    role: 'Blog, Nyheder & Songwriter Studio',
    channelId: 'ch-01',
    channelNumber: '01',
    channelName: 'Jacobi Live Studio',
    signatureShow: 'Blog Desk & Songwriter Studio',
    bio: 'Formidler de nyeste historier fra bloggen og går tæt på sangskrivningens håndværk og akustiske arrangementer.',
    profileUrl: `${JACOBI_BASE_URL}/hosts/lily-cobi`,
    accentTone: 'from-stone-800 via-zinc-900 to-zinc-950',
  },
  {
    id: 'host-maya',
    slug: 'maya-cobi',
    name: 'Maya Cobi',
    initials: 'MC',
    avatar: HOST_AVATARS.maya,
    role: 'Artist Host & Content Creator',
    department: 'JM TV — On-Air Talent',
    channelId: 'ch-02',
    channelNumber: '02',
    channelName: 'Charts & Talent Radar',
    signatureShow: 'Artist Spotlights & JM TV Reels',
    bio: 'Bringer artister og lyttere tættere sammen gennem nærværende interviews, artist spotlights og historier fra studiet — mellem mikrofonen og kameraet.',
    about:
      'Maya Cobi er Artist Host og Content Creator hos Jacobi Music. Hun bringer artister og lyttere tættere sammen gennem imødekommende interviews, artist spotlights og behind-the-scenes-historier. Maya brænder for den menneskelige side af musikken: inspirationen bag en sang, rejsen som artist og de kreative øjeblikke mellem mikrofonen og kameraet.',
    responsibilities: [
      'Vært for JM TV artist-interviews og spotlights',
      'Content Creator for Reels, live-sessioner og behind-the-scenes-videoer',
      'Community builder på Jacobi Musics sociale medier og YouTube',
      'Bidrager til brandets visuelle identitet og fortælling',
      'Ambassadør for nye og uafhængige kunstnere',
    ],
    skills: [
      'Stærk kameratilstedeværelse og nærværende kommunikation',
      'Kreativ retning og visuel historiefortælling',
      'Social media-produktion (Reels, lives og behind-the-scenes)',
      'Artist-interviews og stærkt community-engagement',
      'Branding og æstetisk sans',
    ],
    vision:
      'At gøre musikstudiet tilgængeligt og levende for alle — afmystificere musikproduktion, fejre indie-artister og samle et stærkt fællesskab omkring Jacobi Musics daglige nyheder og indhold.',
    motto: '“From studio silence to social fire.”',
    youtubeUrl: JACOBI_YOUTUBE_URL,
    gallery: MAYA_GALLERY,
    profileUrl: `${JACOBI_BASE_URL}/hosts/maya-cobi`,
    accentTone: 'from-rose-950/70 via-zinc-900 to-zinc-950',
  },
  {
    id: 'host-zara',
    slug: 'zara-cobi',
    name: 'Zara Cobi',
    initials: 'ZC',
    avatar: HOST_AVATARS.zara,
    role: 'Music Analyst & Talent Scout',
    department: 'Artist Development & Analysis',
    channelId: 'ch-02',
    channelNumber: '02',
    channelName: 'Charts & Talent Radar',
    signatureShow: 'Chart Analysis & Talent Radar',
    bio: 'Specialiseret i hitlisteanalyse og opdagelse af nye talenter. Kombinerer datadrevet indsigt med skarpt øre for kommende hits og markedstrends.',
    about:
      'Zara er en nøglefigur i Jacobi Music-teamet med speciale i musik-hitlisteanalyse og opdagelse af nye talenter. Med et skarpt øre for trends og dyb indsigt i musikbranchen hjælper hun stationen med at være på forkant ved at spotte lovende nye artister og følge hitlistebevægelser tæt. Hendes rolle forener datadrevne analyser med kreativ talent-scouting.',
    responsibilities: [
      'Overvåger globale og regionale musikhitlister for stigende sange og nye artister',
      'Udfører dataanalyser for at forudsige kommende hits og markedstrends',
      'Scouter og vurderer nye kunstnere til udvikling og samarbejde',
      'Samarbejder med marketing- og A&R-teams om lancerings- og promostrategier',
      'Udarbejder rapporter og tv-indslag om hitlistebevægelser og talentindsigter',
    ],
    skills: [
      'Stærk analytisk erfaring og dyb branchekendskab',
      'Skarp kommunikation og netværk på tværs af musikscenen',
      'Passion for at opdage ny musik og løfte kunstneres vækst',
      'Erfaring med musikdataplatforme og analyseværktøjer',
    ],
    vision:
      'At løfte Jacobi Musics katalog med enestående nye talenter og sikre, at platformen forbliver førende inden for nyskabende musikkuratering og kunstnersucces.',
    gallery: ZARA_GALLERY,
    profileUrl: `${JACOBI_BASE_URL}/hosts/zara-cobi`,
    accentTone: 'from-neutral-800 via-zinc-900 to-zinc-950',
  },
  {
    id: 'host-lukas',
    slug: 'lukas-milo',
    name: 'Lukas Milo',
    initials: 'LM',
    avatar: HOST_AVATARS.lukas,
    role: 'Host & Music Artist',
    department: 'JM TV — On-Air Talent',
    channelId: 'ch-04',
    channelNumber: '04',
    channelName: 'JM TV · Pulse & News',
    signatureShow: 'JM TV Interviews & Backstage Pulse',
    bio: 'Musikartist og live-vært på JM TV. Kendt for sin karakteristiske lyd og kreative energi, hvor han forbinder seerne med musik, historier og ægte samtaler om branchen.',
    about:
      'Lukas Milo er musikartist, skaber og on-air vært for Jacobi Music. Kendt for sin markante lyd og kreative energi giver han en frisk og autentisk stemme til JM TV. Som både kunstner og vært skaber Lukas en direkte forbindelse til publikum gennem musik, historier og ærlige samtaler om musikbranchen.',
    responsibilities: [
      'Vært på JM TV-indslag og dybdegående artist-interviews',
      'On-air profil for musiknyheder og historier fra branchen',
      'Musikartist og kreativ bidragsyder på tværs af studiet',
      'Ambassadør for nye talenter og uafhængige kunstnere',
    ],
    skills: [
      'Stærk kameratilstedeværelse og formidlingsevne',
      'Dybt kendskab til musik- og artistkultur',
      'Kreativt mindset med passion for historiefortælling',
      'Evne til at forbinde kunstnere og publikum',
      'Erfaring som aktiv musikskaber og performer',
    ],
    vision:
      'At hjælpe Jacobi Music med at blive en førende stemme inden for musikmedier ved at bringe friske historier, nye talenter og autentiske samtaler til JM TV.',
    motto: '“Music, stories and real conversations — that’s what JM TV is about.”',
    instagram: '@lukasmilomusic',
    latestRelease: 'Zoouida',
    gallery: LUKAS_GALLERY,
    profileUrl: `${JACOBI_BASE_URL}/hosts/lukas-milo`,
    accentTone: 'from-zinc-800 via-neutral-900 to-zinc-950',
  },
  {
    id: 'host-troy',
    slug: 'troy-cobi',
    name: 'Troy Cobi',
    initials: 'TC',
    avatar: HOST_AVATARS.troy,
    role: 'Lead Music Producer & Sound Engineer',
    department: 'Jacobi Media · Tech & Sound Engineering',
    channelId: 'ch-04',
    channelNumber: '04',
    channelName: 'JM TV · Pulse & News',
    signatureShow: 'Kontrolrummet & Tech Workflow',
    bio: 'Teamets tekniske og lydmæssige rygrad. Specialist i musikproduktion, sound design, mixerpult og moderne musikteknologi fra rå idé til kommercielt færdig lyd.',
    about:
      'Troy Cobi er Lead Music Producer, Technology Specialist og Sound Engineer hos Jacobi Media. Som holdets tekniske og soniske rygrad kombinerer han skarp lydteknisk præcision ved mixerpulten med dyb ekspertise i DAWs og ny musikteknologi. Troy former Jacobi Musics polerede, kommercielt stærke lydprofil og forener råt kunstnerisk talent med digital innovation.',
    responsibilities: [
      'Leder studiesessioner med ansvar for optagekvalitet, mix, mastering og den overordnede lydidentitet',
      'Optimerer produktionsworkflowet med DAWs, specialiseret software og den nyeste musikteknologi',
      'Forener skarp, moderne æstetik og gennemslagskraft i både lyd og visuel præsentation',
      'Dækker studieteknologi, lydproduktion og udgivelser på JM TV og i Promo Studio',
    ],
    skills: [
      'Musikproduktion, mix og mastering på højeste professionelle niveau',
      'DAW-workflow, lydteknik og integration af ny musikteknologi',
      'Sound design og live-guitar fra rå indspilning til færdig produktion',
      'Løsningsorienteret studieledelse med stærk kommerciel sans og rock’n’roll-kant',
    ],
    vision:
      'At bygge bro mellem råt musikalsk talent og digital innovation — og vise fremtidens musikproduktion gennem skarp, poleret lyd og banebrydende studieteknologi.',
    gallery: TROY_GALLERY,
    profileUrl: `${JACOBI_BASE_URL}/hosts/troy-cobi`,
    accentTone: 'from-stone-900 via-zinc-900 to-zinc-950',
  },
];

export const JACOBI_SITE_SECTIONS: SiteLinkItem[] = [
  {
    label: 'Nyheder',
    path: '/news',
    url: `${JACOBI_BASE_URL}/news`,
    summary: '53 udgivne nyhedsartikler fra musikscenen og redaktionen.',
  },
  {
    label: 'Blog',
    path: '/blog',
    url: `${JACOBI_BASE_URL}/blog`,
    summary: '26 dybdegående blogindlæg, baggrund og redaktionelle perspektiver.',
  },
  {
    label: 'Hitlister',
    path: '/charts',
    url: `${JACOBI_BASE_URL}/charts`,
    summary: 'Ugens lytterhitliste og de mest spillede numre på platformen.',
  },
  {
    label: 'Backstage Pulse',
    path: '/pulse',
    url: `${JACOBI_BASE_URL}/pulse`,
    summary: 'Fællesskab, tråde og direkte kontakt med crew og fans.',
  },
  {
    label: 'Kunstnere',
    path: '/artists',
    url: `${JACOBI_BASE_URL}/artists`,
    summary: 'Kunstnerprofiler, spotlights og musikalske portrætter.',
  },
  {
    label: 'Udgivelser',
    path: '/releases',
    url: `${JACOBI_BASE_URL}/releases`,
    summary: 'Nye singler, EP’er og albums udvalgt af Jacobi Music.',
  },
  {
    label: 'Live Studio',
    path: '/studio',
    url: `${JACOBI_BASE_URL}/studio`,
    summary: 'Studieoptagelser, sessioner og direkte tv-produktion.',
  },
  {
    label: 'Songwriter Studio',
    path: '/songwriter-studio',
    url: `${JACOBI_BASE_URL}/songwriter-studio`,
    summary: 'Værktøjer og sessioner for sangskrivere og komponister.',
  },
  {
    label: 'Promo Studio',
    path: '/promo-studio',
    url: `${JACOBI_BASE_URL}/promo-studio`,
    summary: 'Kampagner, lanceringer og synlighed for nye udgivelser.',
  },
  {
    label: 'Deals',
    path: '/deals',
    url: `${JACOBI_BASE_URL}/deals`,
    summary: 'Udvalgte studietilbud og fordele til musikskabere.',
  },
];

export const JACOBI_LEGAL_LINKS = [
  { label: 'Om os', url: `${JACOBI_BASE_URL}/about` },
  { label: 'Kontakt', url: `${JACOBI_BASE_URL}/contact` },
  { label: 'Privatlivspolitik', url: `${JACOBI_BASE_URL}/privacy` },
  { label: 'Cookies', url: `${JACOBI_BASE_URL}/cookies` },
];

export const INITIAL_CHANNELS: BroadcastChannel[] = [
  {
    id: 'ch-01',
    number: '01',
    name: 'Jacobi Live Studio',
    shortName: 'Live Studio',
    tagline: 'Intimkoncerter og Songwriter Studio direkte fra hovedstudiet',
    currentShow: 'Aftensession i Studie A med Luna Vale',
    artistOrHost: 'Værter: Kenji Cobi & Lily Cobi',
    genre: 'Live Studio & Soul',
    nextShow: 'Songwriter Studio: Akustisk midnat',
    nextTime: '21:30',
    durationMinutes: 60,
    elapsedSeedPercent: 38,
    image: IMAGES.studioLive,
    audioProfile: 'studio',
    siteUrl: `${JACOBI_BASE_URL}/studio`,
    hostAvatars: [
      { name: 'Kenji Cobi', avatar: HOST_AVATARS.kenji },
      { name: 'Lily Cobi', avatar: HOST_AVATARS.lily },
    ],
    description:
      'Direkte fra Jacobi Live Studio: ufiltrerede live-optrædener, akustiske sessioner og sangskrivning optaget i ét take på flerkamera-tv.',
  },
  {
    id: 'ch-02',
    number: '02',
    name: 'Charts & Talent Radar',
    shortName: 'Charts & Talent',
    tagline: 'Hitlisteanalyse, talent-scouting og ugens nye udgivelser',
    currentShow: 'Chart Analysis & Talent Radar: Kai & The Echo',
    artistOrHost: 'Værter: Zara Cobi & Maya Cobi',
    genre: 'Charts & Artist Development',
    nextShow: 'Ugens Top 20 & Rising Talents',
    nextTime: '21:00',
    durationMinutes: 45,
    elapsedSeedPercent: 64,
    image: '/assets/aistudio/fd38e1cb-0acd-420a-a505-456866bf3d05_3a9e200f.png',
    audioProfile: 'premiere',
    siteUrl: `${JACOBI_BASE_URL}/charts`,
    hostAvatars: [
      { name: 'Zara Cobi', avatar: HOST_AVATARS.zara },
      { name: 'Maya Cobi', avatar: HOST_AVATARS.maya },
    ],
    broadcastFrames: [
      '/assets/aistudio/fd38e1cb-0acd-420a-a505-456866bf3d05_3a9e200f.png',
      '/assets/aistudio/Maya_Youtube_for_06adae5b.png',
      '/assets/aistudio/841208ea-336a-4e35-a50e-1e35bf13b09b_68ec4610.png',
      '/assets/aistudio/Maya_bass_070dcf36.png',
      '/assets/aistudio/16033fb0-3f15-43af-b662-8e686d910143_d757d7a6.png',
      '/assets/aistudio/Maya_drums_68ae5ab3.png',
      '/assets/aistudio/0878986e-99cc-4434-9b8c-ae736df281bd_9a04dc8e.png',
      '/assets/aistudio/Maya_40bae5e0.png',
    ],
    description:
      'Zara Cobi analyserer globale og regionale hitlistebevægelser sammen med Maya Cobi og sætter spot på de stærkeste nye talenter fra /charts og /releases.',
  },
  {
    id: 'ch-03',
    number: '03',
    name: 'Electronic & Late Night',
    shortName: 'Late Night',
    tagline: 'Analog synthesizer-live, nordisk elektronik og nattelyd',
    currentShow: 'Late Night Studio Mix: Modular Live Set',
    artistOrHost: 'Vært: Kenji Cobi · Gæst: Søren K',
    genre: 'Elektronisk & Ambient',
    nextShow: 'Efter Mørkets Frembrud (Live Mix)',
    nextTime: '22:00',
    durationMinutes: 75,
    elapsedSeedPercent: 22,
    image: IMAGES.electronicNight,
    audioProfile: 'electronic',
    siteUrl: `${JACOBI_BASE_URL}/studio`,
    hostAvatars: [{ name: 'Kenji Cobi', avatar: HOST_AVATARS.kenji }],
    description:
      'Hardware-synthesizere, live-mix og sene studieoptagelser sendt uafbrudt ud fra kontrolrummet til natteravnene.',
  },
  {
    id: 'ch-04',
    number: '04',
    name: 'JM TV · Pulse & News',
    shortName: 'JM TV News',
    tagline: 'JM TV-interviews, musiknyheder, Promo Studio og Backstage Pulse',
    currentShow: 'JM TV Live med Lukas Milo: Musik, historier & “Zoouida”',
    artistOrHost: 'Værter: Lukas Milo & Troy Cobi',
    genre: 'JM TV · Interviews & News',
    nextShow: 'Promo Studio: Fra release til publikum',
    nextTime: '21:15',
    durationMinutes: 50,
    elapsedSeedPercent: 51,
    image: IMAGES.backstageTalk,
    audioProfile: 'talk',
    siteUrl: `${JACOBI_BASE_URL}/pulse`,
    hostAvatars: [
      { name: 'Lukas Milo', avatar: HOST_AVATARS.lukas },
      { name: 'Troy Cobi', avatar: HOST_AVATARS.troy },
    ],
    description:
      'Lukas Milo og Troy Cobi står i front for JM TV’s nyheds- og interviewformat med ægte samtaler, uafhængige artister og højdepunkter fra /news og Backstage Pulse.',
  },
];

export const SCHEDULE_SLOTS: ScheduleSlot[] = [
  {
    id: 'sch-1',
    channelId: 'ch-01',
    channelNumber: '01',
    channelName: 'Jacobi Live Studio',
    startTime: '20:00',
    endTime: '21:30',
    title: 'Aftensession i Studie A med Luna Vale',
    host: 'Kenji Cobi & Lily Cobi',
    category: 'Live Studie',
    isLiveNow: true,
    description: 'Seks nye sange fremført live med akustisk ensemble direkte fra hovedstudiet.',
  },
  {
    id: 'sch-2',
    channelId: 'ch-02',
    channelNumber: '02',
    channelName: 'Charts & Talent Radar',
    startTime: '20:15',
    endTime: '21:00',
    title: 'Chart Analysis & Talent Radar: Nye stemmer på vej op',
    host: 'Zara Cobi & Maya Cobi',
    category: 'Musikvideoer',
    isLiveNow: true,
    description: 'Zara Cobi gennemgår ugens hitlistebevægelser, nye signinger og videopremierer fra /charts og /artists.',
  },
  {
    id: 'sch-3',
    channelId: 'ch-03',
    channelNumber: '03',
    channelName: 'Electronic & Late Night',
    startTime: '20:30',
    endTime: '22:00',
    title: 'Late Night Studio Mix: Modular Live Set',
    host: 'Kenji Cobi & Søren K',
    category: 'Live Studie',
    isLiveNow: true,
    description: 'Et sammenhængende 90-minutters live-set bygget op på analoge synths og båndekko.',
  },
  {
    id: 'sch-4',
    channelId: 'ch-04',
    channelNumber: '04',
    channelName: 'JM TV · Pulse & News',
    startTime: '20:15',
    endTime: '21:15',
    title: 'Backstage Pulse: Fremtidens lyd & musikteknologi',
    host: 'Lukas Milo & Troy Cobi',
    category: 'Interviews',
    isLiveNow: true,
    description:
      'Ugens overskrifter fra jacobimusic.com/news og et kig ind i fremtidens DAW-workflow, sound design og moderne musikproduktion.',
  },
  {
    id: 'sch-5',
    channelId: 'ch-02',
    channelNumber: '02',
    channelName: 'Charts & Talent Radar',
    startTime: '21:00',
    endTime: '22:00',
    title: 'Ugens Top 20 & Rising Talents',
    host: 'Zara Cobi',
    category: 'Musikvideoer',
    description: 'De tyve mest afspillede numre på jacobimusic.com/charts samt Zaras bud på næste måneds gennembrud.',
  },
  {
    id: 'sch-6',
    channelId: 'ch-04',
    channelNumber: '04',
    channelName: 'JM TV · Pulse & News',
    startTime: '21:15',
    endTime: '22:15',
    title: 'Kontrolrummet & Promo Studio: Fra mix til udgivelse',
    host: 'Troy Cobi',
    category: 'Dokumentar',
    description:
      'Lead Producer Troy Cobi viser, hvordan professionelt mix, mastering og moderne studieteknologi løfter uafhængige udgivelser.',
  },
  {
    id: 'sch-7',
    channelId: 'ch-01',
    channelNumber: '01',
    channelName: 'Jacobi Live Studio',
    startTime: '21:30',
    endTime: '22:45',
    title: 'Songwriter Studio: Akustisk midnat',
    host: 'Lily Cobi',
    category: 'Live Studie',
    description: 'Nære klaver- og vokaloptagelser med fokus på tekstskrivning og melodibygning.',
  },
  {
    id: 'sch-8',
    channelId: 'ch-03',
    channelNumber: '03',
    channelName: 'Electronic & Late Night',
    startTime: '22:00',
    endTime: '23:30',
    title: 'Efter Mørkets Frembrud (Live Mix)',
    host: 'Kenji Cobi',
    category: 'Live Studie',
    description: 'Ukurateret natte-tv med dyb elektronik, ambient og visuelle studieoptagelser.',
  },
];

export const INITIAL_ARCHIVE_PROGRAMS: ArchiveProgram[] = [
  {
    id: 'arch-1',
    title: 'Luna Vale — Live i Studie A (Fuld session)',
    artistOrHost: 'Luna Vale · Vært: Kenji Cobi',
    category: 'Live Studie',
    duration: '42:18',
    publishedDate: '4. dec. 2026',
    channelName: 'Jacobi Live Studio',
    image: IMAGES.studioLive,
    featured: true,
    audioProfile: 'studio',
    siteUrl: `${JACOBI_BASE_URL}/studio`,
    synopsis:
      'En nærværende aftensession med Luna Vale i vores hovedstudie. Seks udvalgte numre optaget uden overdubs med tre biografkameraer og rørmikrofoner.',
    credits: {
      director: 'Kenji Cobi',
      sound: 'Jacobi Studio A (Neve 8068)',
      studio: 'jacobimusic.com/studio',
    },
    chapters: [
      { time: '00:00', label: 'Introduktion & Lydprøve' },
      { time: '03:12', label: 'Stille Havn (Live)' },
      { time: '14:40', label: 'Samtale med Kenji Cobi' },
      { time: '26:05', label: 'Lys Over Sundet (Live)' },
    ],
  },
  {
    id: 'arch-2',
    title: 'Songwriter Studio: Klaveret som arbejdsbord',
    artistOrHost: 'Mira Lind · Vært: Lily Cobi',
    category: 'Dokumentar',
    duration: '28:45',
    publishedDate: '1. dec. 2026',
    channelName: 'Jacobi Live Studio',
    image: IMAGES.songwriterSession,
    audioProfile: 'talk',
    siteUrl: `${JACOBI_BASE_URL}/songwriter-studio`,
    synopsis:
      'Lily Cobi besøger sangskriveren ved klaveret og følger, hvordan en enkelt akkordprogression og notesbogsskitser bliver til en færdig indspilning.',
    credits: {
      director: 'Lily Cobi',
      sound: 'Kenji Cobi',
      studio: 'Songwriter Studio',
    },
    chapters: [
      { time: '00:00', label: 'De første skitser' },
      { time: '09:30', label: 'Tekst og rytmik' },
      { time: '19:15', label: 'Første indspilning i studiet' },
    ],
  },
  {
    id: 'arch-3',
    title: 'Kontrolrummet: Mixing, Mastering & Musikteknologi',
    artistOrHost: 'Troy Cobi · Lead Music Producer & Sound Engineer',
    category: 'Dokumentar',
    duration: '34:10',
    publishedDate: '28. nov. 2026',
    channelName: 'JM TV · Pulse & News',
    image: IMAGES.vinylControlroom,
    audioProfile: 'talk',
    siteUrl: `${JACOBI_BASE_URL}/hosts/troy-cobi`,
    synopsis:
      'Troy Cobi åbner døren til kontrolrummet og gennemgår hele signalvejen fra rå studieoptagelse til kommercielt færdig master — i samspil mellem analog mixerpult og moderne DAW-teknologi.',
    credits: {
      director: 'Troy Cobi',
      sound: 'Troy Cobi (Lead Sound Engineer)',
      studio: 'Jacobi Media · Kontrolrum B',
    },
    chapters: [
      { time: '00:00', label: 'Signalvejen gennem mixerpulten' },
      { time: '12:20', label: 'DAW-workflow & digital innovation' },
      { time: '25:00', label: 'Mastering og A/B-lyttetest i studiet' },
    ],
  },
  {
    id: 'arch-4',
    title: 'Artist Spotlight med Maya Cobi: Fra studie til social fire',
    artistOrHost: 'Maya Cobi · JM TV On-Air Talent',
    category: 'Interviews',
    duration: '22:15',
    publishedDate: '24. nov. 2026',
    channelName: 'Charts & Talent Radar',
    image: '/assets/aistudio/Maya_Youtube_for_06adae5b.png',
    audioProfile: 'premiere',
    siteUrl: JACOBI_YOUTUBE_URL,
    synopsis:
      'Maya Cobi tager seerne med bag kameraet og mikrofonen hos Jacobi Music – om inspirationen bag nye sange, live-optagelser og hverdagen som indie-artist.',
    credits: {
      director: 'Maya Cobi',
      sound: 'Jacobi Live Mix',
      studio: 'JM TV · @JacobiMusicDK',
    },
    chapters: [
      { time: '00:00', label: 'Velkommen ON AIR i studiet' },
      { time: '07:45', label: 'Bag om nye udgivelser og Reels' },
      { time: '15:30', label: 'Spørgsmål fra YouTube-fællesskabet' },
    ],
  },
  {
    id: 'arch-5',
    title: 'Talent Radar med Zara Cobi: Sådan spotter vi næste års hits',
    artistOrHost: 'Zara Cobi · Artist Development & Analysis',
    category: 'Interviews',
    duration: '36:40',
    publishedDate: '19. nov. 2026',
    channelName: 'Charts & Talent Radar',
    image: '/assets/aistudio/841208ea-336a-4e35-a50e-1e35bf13b09b_68ec4610.png',
    audioProfile: 'premiere',
    siteUrl: `${JACOBI_BASE_URL}/hosts/zara-cobi`,
    synopsis:
      'Zara Cobi åbner maskinrummet bag Jacobi Musics hitlisteanalyser og viser, hvordan dataindsigter og kreativ talent-scouting finder morgendagens gennembrud.',
    credits: {
      director: 'Zara Cobi',
      sound: 'Kenji Cobi',
      studio: 'Artist Development & Analysis',
    },
    chapters: [
      { time: '00:00', label: 'Globale vs. regionale hitlistetrends' },
      { time: '14:20', label: 'Scouting af nye artister til kataloget' },
      { time: '26:10', label: 'Samarbejde med A&R og Promo Studio' },
    ],
  },
  {
    id: 'arch-6',
    title: 'Backstage Pulse Special: Promo Studio i praksis',
    artistOrHost: 'Lukas Milo & Troy Cobi',
    category: 'Interviews',
    duration: '39:25',
    publishedDate: '14. nov. 2026',
    channelName: 'Backstage Pulse & News',
    image: IMAGES.backstageTalk,
    audioProfile: 'talk',
    siteUrl: `${JACOBI_BASE_URL}/promo-studio`,
    synopsis:
      'Lukas Milo og Troy Cobi deler konkrete erfaringer om udgivelsesstrategier, fan-fællesskaber og hvordan musikvideoer skaber momentum på jacobimusic.com.',
    credits: {
      director: 'Lukas Milo',
      sound: 'Troy Cobi',
      studio: 'Promo Studio',
    },
    chapters: [
      { time: '00:00', label: 'At bryde gennem støjen' },
      { time: '15:50', label: 'Live-video som visitkort' },
      { time: '29:10', label: 'Spørgsmål fra Backstage Pulse' },
    ],
  },
];

export function slugify(input: string): string {
  const normalized = input
    .toLowerCase()
    .replace(/æ/g, 'ae')
    .replace(/ø/g, 'oe')
    .replace(/å/g, 'aa')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 140);
  return normalized || 'jacobi-indlaeg';
}

export function getCurrentIsoWeekId(date = new Date()): string {
  const target = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = target.getUTCDay() || 7;
  target.setUTCDate(target.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(target.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((target.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return `${target.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function calculateChartScore(
  votesThisWeek: number,
  weeklyPlays: number,
  weeklyOutboundClicks: number,
  weeklyShares: number
): number {
  return (
    votesThisWeek * 10 +
    weeklyPlays * 2 +
    weeklyOutboundClicks * 3 +
    weeklyShares * 5
  );
}

function buildStreamingUrls(artist: string, title: string) {
  const q = encodeURIComponent(`${artist} ${title}`);
  return {
    spotifyUrl: `https://open.spotify.com/search/${q}`,
    appleMusicUrl: `https://music.apple.com/dk/search?term=${q}`,
    youtubeUrl: `https://www.youtube.com/results?search_query=${q}`,
    soundcloudUrl: `https://soundcloud.com/search?q=${q}`,
  };
}

function makeCuratedTrack(
  raw: Omit<
    ChartTrack,
    | 'slug'
    | 'lastWeekRank'
    | 'votesThisWeek'
    | 'weeklyPlays'
    | 'weeklyOutboundClicks'
    | 'weeklyShares'
    | 'score'
    | 'spotifyUrl'
    | 'appleMusicUrl'
    | 'youtubeUrl'
    | 'soundcloudUrl'
  > & {
    weeklyPlays: number;
    weeklyOutboundClicks: number;
    weeklyShares: number;
  }
): ChartTrack {
  const score = calculateChartScore(
    raw.votes,
    raw.weeklyPlays,
    raw.weeklyOutboundClicks,
    raw.weeklyShares
  );
  return {
    ...raw,
    slug: slugify(`${raw.artist}-${raw.title}`),
    lastWeekRank: raw.isNewEntry ? null : raw.previousRank,
    votesThisWeek: raw.votes,
    score,
    ...buildStreamingUrls(raw.artist, raw.title),
  };
}

export const INITIAL_CHART_TRACKS: ChartTrack[] = [
  makeCuratedTrack({
    id: 'trk-1',
    rank: 1,
    previousRank: 2,
    weeksOnChart: 6,
    peakRank: 1,
    title: 'Zoouida',
    artist: 'Lukas Milo',
    genre: 'JM TV Spotlight',
    duration: '03:42',
    votes: 462,
    weeklyPlays: 184,
    weeklyOutboundClicks: 96,
    weeklyShares: 42,
    audioProfile: 'premiere',
    image: '/assets/aistudio/1_6a86d6d5.png',
  }),
  makeCuratedTrack({
    id: 'trk-2',
    rank: 2,
    previousRank: 1,
    weeksOnChart: 8,
    peakRank: 1,
    title: 'Stille Havn (Studio Session)',
    artist: 'Luna Vale',
    genre: 'Indie Soul',
    duration: '04:12',
    votes: 428,
    weeklyPlays: 162,
    weeklyOutboundClicks: 81,
    weeklyShares: 35,
    audioProfile: 'studio',
    image: IMAGES.studioLive,
  }),
  makeCuratedTrack({
    id: 'trk-3',
    rank: 3,
    previousRank: 5,
    weeksOnChart: 4,
    peakRank: 3,
    title: 'Nordlys',
    artist: 'Kai & The Echo',
    genre: 'Alternativ Pop',
    duration: '03:48',
    votes: 391,
    weeklyPlays: 145,
    weeklyOutboundClicks: 74,
    weeklyShares: 31,
    audioProfile: 'premiere',
    image: IMAGES.premiereStage,
  }),
  makeCuratedTrack({
    id: 'trk-4',
    rank: 4,
    previousRank: 6,
    weeksOnChart: 5,
    peakRank: 4,
    title: 'København 02:14',
    artist: 'Søren K',
    genre: 'Elektronisk',
    duration: '05:26',
    votes: 342,
    weeklyPlays: 129,
    weeklyOutboundClicks: 65,
    weeklyShares: 24,
    audioProfile: 'electronic',
    image: IMAGES.electronicNight,
  }),
  makeCuratedTrack({
    id: 'trk-5',
    rank: 5,
    previousRank: 4,
    weeksOnChart: 7,
    peakRank: 2,
    title: 'Vinterklaver',
    artist: 'Mira Lind',
    genre: 'Nordisk Pop',
    duration: '03:34',
    votes: 318,
    weeklyPlays: 118,
    weeklyOutboundClicks: 59,
    weeklyShares: 22,
    audioProfile: 'talk',
    image: IMAGES.songwriterSession,
  }),
  makeCuratedTrack({
    id: 'trk-6',
    rank: 6,
    previousRank: 9,
    weeksOnChart: 3,
    peakRank: 6,
    title: 'Neon Over Broen',
    artist: 'Nora & The Waves',
    genre: 'Synthpop',
    duration: '03:55',
    votes: 289,
    weeklyPlays: 112,
    weeklyOutboundClicks: 54,
    weeklyShares: 27,
    audioProfile: 'electronic',
    image: '/assets/aistudio/fd38e1cb-0acd-420a-a505-456866bf3d05_3a9e200f.png',
  }),
  makeCuratedTrack({
    id: 'trk-7',
    rank: 7,
    previousRank: 7,
    weeksOnChart: 5,
    peakRank: 5,
    title: 'Efterklang i Studie A',
    artist: 'Viktor Holm',
    genre: 'Indie Rock',
    duration: '04:04',
    votes: 264,
    weeklyPlays: 94,
    weeklyOutboundClicks: 48,
    weeklyShares: 19,
    audioProfile: 'studio',
    image: IMAGES.vinylControlroom,
  }),
  makeCuratedTrack({
    id: 'trk-8',
    rank: 8,
    previousRank: 11,
    weeksOnChart: 2,
    peakRank: 8,
    title: 'Guld & Regn',
    artist: 'Freja Lindholm',
    genre: 'R&B & Neo-Soul',
    duration: '03:29',
    votes: 241,
    weeklyPlays: 88,
    weeklyOutboundClicks: 44,
    weeklyShares: 21,
    audioProfile: 'studio',
    image: '/assets/aistudio/Maya_Youtube_for_06adae5b.png',
  }),
  makeCuratedTrack({
    id: 'trk-9',
    rank: 9,
    previousRank: 8,
    weeksOnChart: 6,
    peakRank: 6,
    title: 'Midnatsfrekvens',
    artist: 'Elias Nord',
    genre: 'Elektronisk',
    duration: '04:48',
    votes: 215,
    weeklyPlays: 76,
    weeklyOutboundClicks: 38,
    weeklyShares: 15,
    audioProfile: 'electronic',
    image: IMAGES.electronicNight,
  }),
  makeCuratedTrack({
    id: 'trk-10',
    rank: 10,
    previousRank: 10,
    weeksOnChart: 1,
    peakRank: 10,
    isNewEntry: true,
    title: 'Sommertid i December',
    artist: 'Klara Sol',
    genre: 'Akustisk',
    duration: '03:18',
    votes: 194,
    weeklyPlays: 72,
    weeklyOutboundClicks: 36,
    weeklyShares: 18,
    audioProfile: 'talk',
    image: IMAGES.songwriterSession,
  }),
  makeCuratedTrack({
    id: 'trk-11',
    rank: 11,
    previousRank: 12,
    weeksOnChart: 3,
    peakRank: 9,
    title: 'Analog Puls (Live Mix)',
    artist: 'Mikkel Storm',
    genre: 'Indie Rock',
    duration: '04:19',
    votes: 176,
    weeklyPlays: 64,
    weeklyOutboundClicks: 31,
    weeklyShares: 12,
    audioProfile: 'premiere',
    image: IMAGES.backstageTalk,
  }),
  makeCuratedTrack({
    id: 'trk-12',
    rank: 12,
    previousRank: 12,
    weeksOnChart: 1,
    peakRank: 12,
    isNewEntry: true,
    title: 'Byens Sidste Tog',
    artist: 'Asta K',
    genre: 'Nordisk Pop',
    duration: '03:41',
    votes: 158,
    weeklyPlays: 58,
    weeklyOutboundClicks: 29,
    weeklyShares: 14,
    audioProfile: 'studio',
    image: IMAGES.premiereStage,
  }),
];

export const INITIAL_BLOG_HOSTS: BlogHost[] = [
  {
    id: 'host-zara',
    name: 'Zara Cobi',
    role: 'Music Analyst & Talent Scout',
    avatarUrl: HOST_AVATARS.zara,
    bio: 'Analyserer ugens hitlistebevægelser, streamingdata og nye gennembrud på den nordiske musikscene.',
    writingStyle: 'Datadrevet, skarp og trendorienteret med blik for kommende hits.',
    isActive: true,
  },
  {
    id: 'host-lily',
    name: 'Lily Cobi',
    role: 'Blog, Nyheder & Songwriter Studio',
    avatarUrl: HOST_AVATARS.lily,
    bio: 'Formidler de nære historier bag sangskrivning, udgivelser og livet i Songwriter Studio.',
    writingStyle: 'Varm, redaktionel og fortællende med fokus på sangskrivningens håndværk.',
    isActive: true,
  },
  {
    id: 'host-maya',
    name: 'Maya Cobi',
    role: 'Artist Host & Content Creator',
    avatarUrl: HOST_AVATARS.maya,
    bio: 'Skriver artist spotlights, behind-the-scenes-reportager og højdepunkter fra @JacobiMusicDK.',
    writingStyle: 'Imødekommende, energisk og menneskenær — fra studie til social fire.',
    isActive: true,
  },
  {
    id: 'host-lukas',
    name: 'Lukas Milo',
    role: 'Host & Music Artist',
    avatarUrl: HOST_AVATARS.lukas,
    bio: 'Deler ærlige perspektiver fra både artist- og værtsstolen på JM TV.',
    writingStyle: 'Autentisk, direkte og samtalepræget med puls fra musikbranchen.',
    isActive: true,
  },
  {
    id: 'host-troy',
    name: 'Troy Cobi',
    role: 'Lead Music Producer & Sound Engineer',
    avatarUrl: HOST_AVATARS.troy,
    bio: 'Går i dybden med mixing, mastering, DAW-workflows og fremtidens lydteknologi.',
    writingStyle: 'Teknisk skarp, løsningsorienteret og fremadskuende med kant.',
    isActive: true,
  },
  {
    id: 'host-kenji',
    name: 'Kenji Cobi',
    role: 'Live Studio & Produktion',
    avatarUrl: HOST_AVATARS.kenji,
    bio: 'Beretter fra live-optagelserne i Studie A og de sene elektroniske sessions.',
    writingStyle: 'Stemningsskabende, præcis og lydnørdet.',
    isActive: true,
  },
];

export const INITIAL_NEWS_ARTICLES: NewsArticle[] = [
  {
    id: 'art-week-recap',
    hostId: 'host-zara',
    hostName: 'Zara Cobi',
    hostAvatarUrl: HOST_AVATARS.zara,
    slug: 'ugens-hitliste-lukas-milo-indtager-foerstepladsen-med-zoouida',
    title: 'Ugens hitliste: Lukas Milo indtager førstepladsen med “Zoouida”',
    excerpt:
      'En stærk uge for nye stemmer på Jacobi Music TV: “Zoouida” overtager tronen, mens Kai & The Echo og Nora & The Waves tager ugens største spring.',
    contentMarkdown: `## Ugens top 3 på Jacobi Music TV

Lytterne har talt i denne uge, og både stemmer, streaming-afspilninger og delinger peger i én retning: **Lukas Milo** sætter sig øverst på hitlisten med **“Zoouida”**.

1. **Lukas Milo — Zoouida** (Ny nr. 1 · +1 op)
2. **Luna Vale — Stille Havn (Studio Session)** (8 uger på listen)
3. **Kai & The Echo — Nordlys** (Ugens højdespringer i Top 3 · +2 op)

## Ugens højdespringere & nye navne

Længere nede på listen ser vi markant fremgang til **Nora & The Waves** med *“Neon Over Broen”* (+3 op) og **Freja Lindholm** med *“Guld & Regn”* (+3 op). Samtidig byder vi velkommen til to helt nye indgange fra **Klara Sol** og **Asta K**.

Husk at du kan stemme én gang pr. sang hver uge — hver mandag nulstilles ugetælleren, og vi udgiver en ny opgørelse her i redaktionen.`,
    coverImageUrl: '/assets/aistudio/841208ea-336a-4e35-a50e-1e35bf13b09b_68ec4610.png',
    category: 'Hitliste',
    status: 'published',
    weekId: getCurrentIsoWeekId(),
    publishedLabel: 'Mandag · Redaktionen',
  },
  {
    id: 'art-troy-tech',
    hostId: 'host-troy',
    hostName: 'Troy Cobi',
    hostAvatarUrl: HOST_AVATARS.troy,
    slug: 'kontrolrummet-saadan-bliver-live-lyd-til-streaming-master',
    title: 'Kontrolrummet: Sådan forvandler vi live-optagelser til klar streaming-lyd',
    excerpt:
      'Troy Cobi åbner døren til signalvejen mellem analog mixerpult, moderne DAW-workflow og den færdige lyd, der rammer både JM TV og streamingtjenesterne.',
    contentMarkdown: `## Fra rå studieoptagelse til færdig master

Når et band træder ind i Studie A, har vi kun ét mål: at bevare nerven fra rummet uden at gå på kompromis med den moderne, polerede lydprofil, som både tv-udsendelser og streamingplatforme kræver.

### Tre principper vi altid arbejder efter
- **Kilden først**: Mikrofonplacering og akustik slår altid plugins i post-produktion.
- **Hybrid signalvej**: Analog varme gennem pulten kombineret med præcis digital dynamikstyring i DAW’en.
- **Ensartet oplevelse**: En live-session skal ramme lige så hårdt på hovedtelefoner på Spotify som gennem tv-højttalerne på JM TV.

Har du spørgsmål til vores studieopsætning, så smid dem i **Backstage Pulse** — vi tager de bedste med i næste udsendelse.`,
    coverImageUrl: IMAGES.vinylControlroom,
    category: 'Studie-nyt',
    status: 'published',
    publishedLabel: '6. dec. 2026',
  },
  {
    id: 'art-maya-spotlight',
    hostId: 'host-maya',
    hostName: 'Maya Cobi',
    hostAvatarUrl: HOST_AVATARS.maya,
    slug: 'bag-kameraet-fra-studio-silence-til-social-fire',
    title: 'Bag kameraet: Fra stilhed i studiet til nye artist-spotlights på JM TV',
    excerpt:
      'Maya Cobi fortæller om de menneskelige øjeblikke mellem mikrofonen og kameraet — og hvordan uafhængige kunstnere kan få deres musik med på hitlisten.',
    contentMarkdown: `## Den menneskelige side af musikken

Det bedste øjeblik under en optagelse sker ofte ti sekunder før, den røde lampe lyser. Det er dér, nerverne slipper, og samtalen om, hvorfor en sang overhovedet blev skrevet, begynder.

### Sådan kommer din sang med på JM TV
1. Brug knappen **Indsend sang til hitlisten** med dine links til Spotify, YouTube, Apple Music eller SoundCloud.
2. Del sangen med dit netværk — både stemmer, afspilninger, streaming-klik og delinger tæller med i ugens samlede hitlistescore.
3. Følg med på **@JacobiMusicDK**, hvor vi løbende udvælger nye indie-artister til live-sessions og Artist Spotlights.`,
    coverImageUrl: '/assets/aistudio/Maya_Youtube_for_06adae5b.png',
    category: 'Artist Spotlight',
    status: 'published',
    publishedLabel: '3. dec. 2026',
  },
];

export const INITIAL_CHAT_MESSAGES: StudioMessage[] = [
  {
    id: 'msg-1',
    author: 'Thomas B.',
    city: 'Aarhus',
    time: '20:18',
    text: 'Fantastisk lyd på Studie A hos Kenji og Lily i aften — akustikken går knivskarpt igennem.',
    isRequest: false,
  },
  {
    id: 'msg-2',
    author: 'Signe K.',
    city: 'København',
    time: '20:22',
    text: 'Hey Maya! Kan I spille "Vinterklaver" med Mira Lind som næste video på CH 02?',
    isRequest: true,
  },
  {
    id: 'msg-3',
    author: 'Mikkel H.',
    city: 'Odense',
    time: '20:27',
    text: 'Zara Cobis hitlisteanalyse på CH 02 rammer plet — fedt at få øje på nye talenter før alle andre.',
    isRequest: false,
  },
  {
    id: 'msg-4',
    author: 'Katrine L.',
    city: 'Aalborg',
    time: '20:31',
    text: 'Musikønske til Backstage Pulse: Flere live-klip fra Songwriter Studio senere i aften.',
    isRequest: true,
  },
];

export function extractYouTubeId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;

  try {
    const url = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
    const host = url.hostname.replace(/^www\./, '');
    if (host === 'youtu.be') {
      const id = url.pathname.split('/').filter(Boolean)[0];
      return id && /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }
    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'music.youtube.com') {
      const v = url.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
      const parts = url.pathname.split('/').filter(Boolean);
      const markerIdx = parts.findIndex((p) => p === 'embed' || p === 'shorts' || p === 'live');
      if (markerIdx !== -1 && parts[markerIdx + 1] && /^[a-zA-Z0-9_-]{11}$/.test(parts[markerIdx + 1])) {
        return parts[markerIdx + 1];
      }
    }
  } catch {
    return null;
  }
  return null;
}

export function extractSpotifyTrackId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  try {
    const url = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
    const host = url.hostname.replace(/^www\./, '');
    if (host === 'open.spotify.com') {
      const parts = url.pathname.split('/').filter(Boolean);
      const trackIdx = parts.findIndex((p) => p === 'track');
      if (trackIdx !== -1 && parts[trackIdx + 1] && /^[a-zA-Z0-9]{22}$/.test(parts[trackIdx + 1])) {
        return parts[trackIdx + 1];
      }
    }
  } catch {
    return null;
  }
  return null;
}
