import crypto from 'node:crypto';
import { db } from './db.ts';
import type {
  ArtistDetailResponse,
  ArtistProfile,
  ArtistWithStats,
  Host,
  HostSocialLinks,
  StudioPost,
  Track,
} from '../src/types/studio.ts';

db.exec(`
  CREATE TABLE IF NOT EXISTS artists (
    id TEXT PRIMARY KEY,
    slug TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    tagline TEXT NOT NULL DEFAULT '',
    genre TEXT NOT NULL DEFAULT '',
    origin TEXT NOT NULL DEFAULT '',
    location TEXT NOT NULL DEFAULT '',
    bio TEXT NOT NULL DEFAULT '',
    full_bio TEXT NOT NULL DEFAULT '',
    image_url TEXT NOT NULL DEFAULT '',
    banner_url TEXT NOT NULL DEFAULT '',
    featured INTEGER NOT NULL DEFAULT 0,
    linked_host_id TEXT,
    booking_email TEXT NOT NULL DEFAULT '',
    label TEXT NOT NULL DEFAULT 'Independent',
    formed_year TEXT NOT NULL DEFAULT '',
    social_links_json TEXT NOT NULL DEFAULT '{}',
    press_highlights_json TEXT NOT NULL DEFAULT '[]',
    accent_hex TEXT NOT NULL DEFAULT '#FA243C',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
`);

export function slugifyArtistName(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80) || 'artist';
}

function safeJsonObject<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string' || !raw.trim()) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

interface SeedArtist {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  genre: string;
  origin: string;
  location: string;
  bio: string;
  full_bio: string;
  image_url: string;
  featured: boolean;
  linked_host_id: string | null;
  booking_email: string;
  label: string;
  formed_year: string;
  social_links: HostSocialLinks;
  press_highlights: string[];
  accent_hex: string;
}

const SEED_ARTISTS: SeedArtist[] = [
  {
    id: 'artist_lukas_milo',
    slug: 'lukas-milo',
    name: 'Lukas Milo',
    tagline: 'Stage-born vocalist and debut hitmaker behind “Zoouida”',
    genre: 'Indie Pop',
    origin: 'Denmark',
    location: 'Copenhagen, Denmark',
    bio: 'Blending infectious pop hooks with live band energy, Lukas Milo fronts both Studio A broadcasts and his solo release run anchored by debut single “Zoouida”.',
    full_bio:
      'Lukas Milo steps between hosting the Studio A microphone and leading his own recording career with effortless warmth. Born from late-night live jams and crisp melodic instincts, his sound bridges modern indie pop with organic drums, percussion, and soaring choruses.\n\nHis debut single “Zoouida” quickly climbed to the top of the Jacobi Music TV Top 100 Chart, backed by acoustic studio sessions and intimate behind-the-console features filmed in Studio A.\n\nWhether introducing rising artists on air or tracking new arrangements with Troy and Kenji, Lukas brings genuine stage energy to everything he releases.',
    image_url: '/assets/aistudio/1_6a86d6d5.png',
    featured: true,
    linked_host_id: 'host_lukas',
    booking_email: 'booking@jacobimusic.dk',
    label: 'Jacobi Music',
    formed_year: '2024',
    social_links: {
      apple_music: 'https://music.apple.com/us/artist/lucas-milo/1852556789',
      youtube: 'https://www.youtube.com/watch?v=4PIQDUCVTUE',
      youtube_music: 'https://music.youtube.com/watch?v=4PIQDUCVTUE',
      deezer: 'https://www.deezer.com/artist/355906552',
      tidal: 'https://listen.tidal.com/track/473469086',
      amazon_music: 'https://music.amazon.com/albums/B0G223Z4JS?trackAsin=B0G2111X3T',
      pandora: 'https://www.pandora.com/TR:180098370',
      instagram: 'https://instagram.com/lukasmilomusic',
    },
    press_highlights: [
      'Debut single “Zoouida” holding #1 on Jacobi Music TV Top 100.',
      'Resident live session host and featured recording artist in Studio A.',
      'Acoustic follow-up version currently in mastering with Troy Cobi.',
    ],
    accent_hex: '#FA243C',
  },
  {
    id: 'artist_kai_echo',
    slug: 'kai-and-the-echo',
    name: 'Kai & The Echo',
    tagline: 'Warm analog synths and nocturnal Copenhagen indie-electronic',
    genre: 'Indie Electronic',
    origin: 'Copenhagen, Denmark',
    location: 'Copenhagen, Denmark',
    bio: 'A two-piece built around vintage analog synthesizers, hushed vocals, and rain-soaked Nordic atmosphere that turns late-night studio takes into widescreen anthems.',
    full_bio:
      'Formed around a shared collection of worn drum machines and analog polysynths, Kai & The Echo record almost everything live in one room with the studio lights dimmed.\n\nTheir breakout single “Northern Lights in Studio A” captures that exact chemistry — shimmering arpeggios rising over tight live kick drums and candid vocal harmonies.\n\nThey have quickly become a listener favorite on the Jacobi Music TV Top 100, bridging intimate bedroom songwriting with festival-ready sound design.',
    image_url: '/assets/artists/kai-and-the-echo.jpg',
    featured: true,
    linked_host_id: null,
    booking_email: 'hello@jacobimusic.dk',
    label: 'Independent',
    formed_year: '2023',
    social_links: {},
    press_highlights: [
      '“Northern Lights in Studio A” reached Top 3 on Jacobi Music TV Top 100.',
      'Recorded live using vintage Juno and MS-style analog synthesizers.',
      'Featured in Jacobi Music’s Nordic Late-Night Broadcast spotlight.',
    ],
    accent_hex: '#3B82F6',
  },
  {
    id: 'artist_luna_vale',
    slug: 'luna-vale',
    name: 'Luna Vale',
    tagline: 'Intimate acoustic storytelling carved from timber and silence',
    genre: 'Indie Folk',
    origin: 'Aarhus, Denmark',
    location: 'Copenhagen, Denmark',
    bio: 'Stripped-back vocals, weathered acoustic guitar, and unhurried lyricism shaped in quiet candlelit rooms across Denmark.',
    full_bio:
      'Luna Vale writes songs that sound close enough to sit beside the microphone. With a single ribbon mic and a well-worn acoustic guitar, she turns fleeting coastal memories into haunting folk melodies.\n\nHer single “Quiet Harbor (Live Take)” was tracked in a single unbroken performance — keeping the subtle room creaks, breaths, and warm wooden resonance intact.\n\nListeners gravitate toward her honesty and restraint, making her one of the most replayed acoustic voices on Jacobi Music TV.',
    image_url: '/assets/artists/luna-vale.jpg',
    featured: true,
    linked_host_id: null,
    booking_email: 'hello@jacobimusic.dk',
    label: 'Independent',
    formed_year: '2022',
    social_links: {},
    press_highlights: [
      '“Quiet Harbor (Live Take)” debuted straight inside the Top 5.',
      'Tracked live to tape in a single room take with no vocal tuning.',
      'Shortlisted for Studio A Unplugged Session Series.',
    ],
    accent_hex: '#D97706',
  },
  {
    id: 'artist_nora_waves',
    slug: 'nora-and-the-waves',
    name: 'Nora & The Waves',
    tagline: 'Twilight dream-pop anchored by melodic basslines and sea air',
    genre: 'Dream Pop',
    origin: 'Odense, Denmark',
    location: 'Copenhagen, Denmark',
    bio: 'Combining warm sunburst bass grooves with reverb-drenched vocals, Nora & The Waves paint cinematic twilight portraits made for evening broadcasts.',
    full_bio:
      'Drawing equal inspiration from Scandinavian coastlines and classic 1980s dream-pop, Nora & The Waves build songs around hypnotic bass melodies and understated guitar textures.\n\n“Evening Glow” became an instant evening rotation staple at Jacobi Music TV — pairing crisp mid-tempo drums with a bittersweet chorus that lingers long after the fade-out.\n\nOn stage, the project shifts seamlessly between delicate solo loops and a full four-piece wall of warm sound.',
    image_url: '/assets/artists/nora-and-the-waves.jpg',
    featured: true,
    linked_host_id: null,
    booking_email: 'hello@jacobimusic.dk',
    label: 'Independent',
    formed_year: '2023',
    social_links: {},
    press_highlights: [
      '“Evening Glow” consistently holds strong listener vote momentum.',
      'Known for melodic Precision-style bass lines driving dream-pop hooks.',
      'Featured in Jacobi Music TV Twilight Rotation.',
    ],
    accent_hex: '#0EA5E9',
  },
  {
    id: 'artist_kenji_cobi',
    slug: 'kenji-cobi',
    name: 'Kenji Cobi',
    tagline: 'Minimalist nocturnal grooves from the Studio A console',
    genre: 'Lo-Fi / Electronic',
    origin: 'Tokyo / Copenhagen',
    location: 'Copenhagen, Denmark',
    bio: 'Studio Producer and Creative Director at Jacobi Music TV, crafting atmospheric late-night instrumentals and tactile guitar-led productions.',
    full_bio:
      'Kenji Cobi approaches songwriting the same way he approaches visual direction: deliberate space, warm texture, and emotional restraint. His tracks balance dusty drum grooves, sunlit guitar chords, and analog tape saturation.\n\n“Midnight Console” emerged after a quiet wrap session in Studio A — a moody instrumental tribute to the blinking meters and glowing faders left running past midnight.',
    image_url: '/assets/aistudio/Kenji-profil_7894753a.png',
    featured: false,
    linked_host_id: 'host_kenji',
    booking_email: 'studio@jacobimusic.dk',
    label: 'Jacobi Music',
    formed_year: '2024',
    social_links: { youtube: 'https://youtube.com/@JacobiMusicDK' },
    press_highlights: [
      'Producer and Creative Director for Jacobi Music TV Studio A.',
      '“Midnight Console” featured across late-night TV bumpers and Top 100.',
    ],
    accent_hex: '#10B981',
  },
  {
    id: 'artist_zara_cobi',
    slug: 'zara-cobi',
    name: 'Zara Cobi',
    tagline: 'Velvet-textured alt-pop driven by a tastemaker’s ear',
    genre: 'Alt-Pop',
    origin: 'Copenhagen, Denmark',
    location: 'Copenhagen, Denmark',
    bio: 'Music Host and Talent Scout stepping behind the vocal mic with “Velvet Static” — sleek melodies laced with crisp underground rhythm.',
    full_bio:
      'As Jacobi Music TV’s resident discovery voice, Zara Cobi spends every week analyzing rising hooks and global chart trends. Her own single “Velvet Static” folds all of that sharp intuition into three minutes of effortlessly cool alt-pop.',
    image_url: '/assets/aistudio/Zara_-_profile_00e6f51e.png',
    featured: false,
    linked_host_id: 'host_zara',
    booking_email: 'studio@jacobimusic.dk',
    label: 'Jacobi Music',
    formed_year: '2024',
    social_links: { youtube: 'https://youtube.com/@JacobiMusicDK' },
    press_highlights: [
      'Hosts the weekly Top 100 countdown and artist scouting spotlight.',
      '“Velvet Static” blends glossy vocal phrasing with raw synth static.',
    ],
    accent_hex: '#EC4899',
  },
  {
    id: 'artist_troy_cobi',
    slug: 'troy-cobi',
    name: 'Troy Cobi',
    tagline: 'Guitar-driven analog warmth engineered to broadcast perfection',
    genre: 'Indie Rock / Instrumental',
    origin: 'Copenhagen, Denmark',
    location: 'Copenhagen, Denmark',
    bio: 'Lead Sound Engineer and Producer bringing custom electric guitar tones and precision mixing to his signature solo track “Gold Fader”.',
    full_bio:
      'Troy Cobi is the sonic architect inside Studio A’s control room. On “Gold Fader”, he steps in front of the glass to pair gritty electric guitar phrases with punchy console compression and shimmering reverb tails.',
    image_url: '/assets/aistudio/Troy_-_profil_2293bf7a.png',
    featured: false,
    linked_host_id: 'host_troy',
    booking_email: 'studio@jacobimusic.dk',
    label: 'Jacobi Music',
    formed_year: '2024',
    social_links: { youtube: 'https://youtube.com/@JacobiMusicDK' },
    press_highlights: [
      'Chief Mixing & Mastering Engineer for Jacobi Music TV.',
      '“Gold Fader” showcases live custom-guitar tracking in Studio A.',
    ],
    accent_hex: '#F59E0B',
  },
  {
    id: 'artist_maya_cobi',
    slug: 'maya-cobi',
    name: 'Maya Cobi',
    tagline: 'Rhythm-first grooves between bass guitar, drums, and live TV',
    genre: 'Groove / Alt-Pop',
    origin: 'Copenhagen, Denmark',
    location: 'Copenhagen, Denmark',
    bio: 'Multi-instrumentalist host behind “Studio Silence”, layering tight basslines, crisp pocket drums, and playful melodic hooks.',
    full_bio:
      'When Maya Cobi is not interviewing breakout guests at the Studio A desk, she can usually be found behind the bass amp or drum kit. “Studio Silence” captures that infectious rehearsal-room spark.',
    image_url: '/assets/aistudio/Maya-profile_6b9d6a0e.png',
    featured: false,
    linked_host_id: 'host_maya',
    booking_email: 'studio@jacobimusic.dk',
    label: 'Jacobi Music',
    formed_year: '2024',
    social_links: { youtube: 'https://youtube.com/@JacobiMusicDK' },
    press_highlights: [
      'Artist Host & Content Creator across Jacobi Music TV live streams.',
      'Multi-instrumentalist performing both bass and drums in studio sessions.',
    ],
    accent_hex: '#8B5CF6',
  },
  {
    id: 'artist_lily_cobi',
    slug: 'lily-cobi',
    name: 'Lily Cobi',
    tagline: 'High-energy pop hooks inspired by the rush of live television',
    genre: 'Pop / Nu-Jazz',
    origin: 'Copenhagen, Denmark',
    location: 'Copenhagen, Denmark',
    bio: 'TV Host and Chief Content Strategist trading the anchor tablet for sax riffs and upbeat hooks on “Headline Rush”.',
    full_bio:
      'Known for her razor-sharp broadcast presence, Lily Cobi pours the adrenaline of counting down to air into “Headline Rush” — bright brass accents, crisp tempo, and undeniable confidence.',
    image_url: '/assets/aistudio/Lily_-_profile_d3bf9314.png',
    featured: false,
    linked_host_id: 'host_lily',
    booking_email: 'studio@jacobimusic.dk',
    label: 'Jacobi Music',
    formed_year: '2024',
    social_links: { youtube: 'https://youtube.com/@JacobiMusicDK' },
    press_highlights: [
      'Leads flagship TV-style segments and interviews on Jacobi Music TV.',
      '“Headline Rush” pairs saxophone grooves with sharp modern pop polish.',
    ],
    accent_hex: '#F43F5E',
  },
  {
    id: 'artist_soren_keys',
    slug: 'soren-and-the-keys',
    name: 'Soren & The Keys',
    tagline: 'Warm Rhodes chords meeting crisp Copenhagen electronic pulse',
    genre: 'Nu-Jazz / Electronic',
    origin: 'Copenhagen, Denmark',
    location: 'Copenhagen, Denmark',
    bio: 'Centered around a road-worn vintage electric piano, Soren & The Keys blend modern jazz harmony with understated club rhythms.',
    full_bio:
      'Soren & The Keys grew out of midnight jam sessions in Nørrebro basements, where harmonic improvisation met drum-machine precision.\n\n“Harbor Pulse” locks onto a buoyant Rhodes riff before opening into cinematic synth pads and subtle brushed percussion — ideal for both focused headphone listening and late-evening live radio.',
    image_url: '/assets/artists/soren-and-the-keys.jpg',
    featured: true,
    linked_host_id: null,
    booking_email: 'hello@jacobimusic.dk',
    label: 'Independent',
    formed_year: '2021',
    social_links: {},
    press_highlights: [
      '“Harbor Pulse” climbed steadily into the Top 10 listener rankings.',
      'Built around live Fender Rhodes electric piano and reel-to-reel tape.',
    ],
    accent_hex: '#EAB308',
  },
  {
    id: 'artist_milo_park',
    slug: 'milo-park',
    name: 'Milo Park',
    tagline: 'Silky Korean-Danish alt-R&B soaked in warm copper tones',
    genre: 'Alt-R&B',
    origin: 'Seoul / Copenhagen',
    location: 'Copenhagen, Denmark',
    bio: 'Intimate falsetto storytelling and minimalist late-night grooves that feel effortless, vulnerable, and razor sharp.',
    full_bio:
      'Milo Park writes between two cities and lets both shape his sound: sleek rhythmic restraint paired with warm Scandinavian melancholy.\n\nOn “Copper Rain”, close-mic’d vocals glide over muted electric guitar and soft sub-bass, turning a quiet studio booth into a cinematic world of its own.',
    image_url: '/assets/artists/milo-park.jpg',
    featured: true,
    linked_host_id: null,
    booking_email: 'hello@jacobimusic.dk',
    label: 'Independent',
    formed_year: '2023',
    social_links: {},
    press_highlights: [
      '“Copper Rain” praised for its close-mic vocal intimacy and groove.',
      'Active rotation pick on Jacobi Music TV evening R&B blocks.',
    ],
    accent_hex: '#EA580C',
  },
  {
    id: 'artist_vesper_north',
    slug: 'vesper-north',
    name: 'Vesper North',
    tagline: 'Nocturnal modular synth-pop from the quiet side of broadcast',
    genre: 'Synth-Pop',
    origin: 'Malmö / Copenhagen',
    location: 'Copenhagen, Denmark',
    bio: 'Patch-cable melodies, deadpan vocal charm, and slow-burning bass pulses built for the moment the On Air lamp clicks off.',
    full_bio:
      'Vesper North treats modular synthesizers like diary pages — patching shimmering textures that evolve gently rather than rushing for the drop.\n\n“After On Air” captures the stillness of a radio station at 2 AM, layering glowing amber synth tones over a steady hypnotic pulse.',
    image_url: '/assets/artists/vesper-north.jpg',
    featured: false,
    linked_host_id: null,
    booking_email: 'hello@jacobimusic.dk',
    label: 'Independent',
    formed_year: '2022',
    social_links: {},
    press_highlights: [
      '“After On Air” built around live modular analog synth patches.',
      'Consistent listener favorite in late-night electronic rotation.',
    ],
    accent_hex: '#6366F1',
  },
  {
    id: 'artist_astrid_lin',
    slug: 'astrid-lin',
    name: 'Astrid Lin',
    tagline: 'Crisp Nordic chamber-pop framed by airy vocal harmonies',
    genre: 'Indie Pop',
    origin: 'Aalborg, Denmark',
    location: 'Copenhagen, Denmark',
    bio: 'Delicate piano phrases and soaring choruses driven by crisp, crystalline production on “Glass Microphones”.',
    full_bio:
      'Astrid Lin fuses classical piano training with modern pop phrasing, building songs that expand gracefully from whispered verses into luminous full-room refrains.',
    image_url: '',
    featured: false,
    linked_host_id: null,
    booking_email: 'hello@jacobimusic.dk',
    label: 'Independent',
    formed_year: '2024',
    social_links: {},
    press_highlights: [
      'Rising entrant on Jacobi Music TV Top 100 with “Glass Microphones”.',
    ],
    accent_hex: '#14B8A6',
  },
  {
    id: 'artist_koda_freja',
    slug: 'koda-and-freja',
    name: 'Koda & Freja',
    tagline: 'Bright Nordic synth hooks made for late-summer nights',
    genre: 'Electro-Pop',
    origin: 'Copenhagen, Denmark',
    location: 'Copenhagen, Denmark',
    bio: 'A vibrant duo blending punchy drum programming and dual harmonies on their upbeat single “Neon Nordic”.',
    full_bio:
      'Koda & Freja write fearless, bright pop hooks engineered for open windows and crowded club floors, turning everyday Copenhagen stories into kinetic choruses.',
    image_url: '',
    featured: false,
    linked_host_id: null,
    booking_email: 'hello@jacobimusic.dk',
    label: 'Independent',
    formed_year: '2024',
    social_links: {},
    press_highlights: [
      'Debut single “Neon Nordic” climbing weekly listener votes.',
    ],
    accent_hex: '#06B6D4',
  },
  {
    id: 'artist_rasmus_grey',
    slug: 'rasmus-grey',
    name: 'Rasmus Grey',
    tagline: 'Late-night driving grooves across bridges and city rain',
    genre: 'Downtempo / Electronic',
    origin: 'Copenhagen, Denmark',
    location: 'Copenhagen, Denmark',
    bio: 'Atmospheric guitar loops and unhurried breakbeats anchored by the moody single “Copenhagen Drift”.',
    full_bio:
      'Rasmus Grey builds cinematic instrumental landscapes meant for long walks home — blending crisp live hi-hats, muted bass, and distant street ambience.',
    image_url: '',
    featured: false,
    linked_host_id: null,
    booking_email: 'hello@jacobimusic.dk',
    label: 'Independent',
    formed_year: '2023',
    social_links: {},
    press_highlights: [
      '“Copenhagen Drift” featured on Jacobi Music TV nighttime rotation.',
    ],
    accent_hex: '#64748B',
  },
  {
    id: 'artist_clara_sound',
    slug: 'clara-sound',
    name: 'Clara Sound',
    tagline: 'Unfiltered late-take songwriting kept raw from the fourth pass',
    genre: 'Indie Soul',
    origin: 'Roskilde, Denmark',
    location: 'Copenhagen, Denmark',
    bio: 'Warm vocal timbre and subtle groove dynamics immortalized on “Late Take 4”.',
    full_bio:
      'Clara Sound embraces happy studio accidents — leaving the laughter, breaths, and spontaneous harmonies of her favorite fourth take untouched on tape.',
    image_url: '',
    featured: false,
    linked_host_id: null,
    booking_email: 'hello@jacobimusic.dk',
    label: 'Independent',
    formed_year: '2024',
    social_links: {},
    press_highlights: [
      'Single “Late Take 4” entered Top 100 rotation after Studio A discovery.',
    ],
    accent_hex: '#A855F7',
  },
];

function seedArtistsIfEmpty(): void {
  const count = (db.prepare('SELECT COUNT(*) AS c FROM artists').get() as { c: number }).c;
  const now = new Date().toISOString();
  if (count === 0) {
    const insert = db.prepare(`
      INSERT INTO artists (
        id, slug, name, tagline, genre, origin, location, bio, full_bio,
        image_url, banner_url, featured, linked_host_id, booking_email, label,
        formed_year, social_links_json, press_highlights_json, accent_hex, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const updateTrackCover = db.prepare('UPDATE tracks SET cover_url = ? WHERE LOWER(artist) = LOWER(?)');
    const tx = db.transaction(() => {
      for (const a of SEED_ARTISTS) {
        insert.run(
          a.id,
          a.slug,
          a.name,
          a.tagline,
          a.genre,
          a.origin,
          a.location,
          a.bio,
          a.full_bio,
          a.image_url,
          '',
          a.featured ? 1 : 0,
          a.linked_host_id,
          a.booking_email,
          a.label,
          a.formed_year,
          JSON.stringify(a.social_links),
          JSON.stringify(a.press_highlights),
          a.accent_hex,
          now,
          now
        );
        if (a.image_url.startsWith('/assets/artists/')) {
          updateTrackCover.run(a.image_url, a.name);
        }
      }
    });
    tx();
  }
}

seedArtistsIfEmpty();

function mapArtistRow(row: Record<string, unknown>): ArtistProfile {
  return {
    id: String(row.id),
    slug: String(row.slug),
    name: String(row.name),
    tagline: String(row.tagline || ''),
    genre: String(row.genre || ''),
    origin: String(row.origin || ''),
    location: String(row.location || ''),
    bio: String(row.bio || ''),
    full_bio: String(row.full_bio || ''),
    image_url: String(row.image_url || ''),
    banner_url: String(row.banner_url || ''),
    featured: Boolean(Number(row.featured || 0)),
    linked_host_id: row.linked_host_id ? String(row.linked_host_id) : null,
    booking_email: String(row.booking_email || ''),
    label: String(row.label || 'Independent'),
    formed_year: String(row.formed_year || ''),
    social_links: safeJsonObject<HostSocialLinks>(row.social_links_json, {}),
    press_highlights: safeJsonObject<string[]>(row.press_highlights_json, []),
    accent_hex: String(row.accent_hex || '#FA243C'),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

function enrichArtistWithTracks(artist: ArtistProfile, allTracks: Track[]): ArtistWithStats {
  const matched = allTracks
    .filter((t) => t.artist.trim().toLowerCase() === artist.name.trim().toLowerCase())
    .sort((a, b) => (b.votes ?? 0) - (a.votes ?? 0));
  const totalVotes = matched.reduce((sum, t) => sum + Number(t.votes || 0), 0);
  const ranked = matched
    .map((t) => t.rank)
    .filter((r): r is number => typeof r === 'number' && r > 0);
  const topTrack = matched[0] ?? null;

  return {
    ...artist,
    track_count: matched.length,
    total_votes: totalVotes,
    best_rank: ranked.length > 0 ? Math.min(...ranked) : null,
    top_track_title: topTrack ? topTrack.title : null,
    top_track_slug: topTrack ? topTrack.slug : null,
  };
}

function fetchTracksSimple(): Track[] {
  const rows = db.prepare('SELECT * FROM tracks ORDER BY votes DESC, created_at DESC').all() as Record<string, unknown>[];
  return rows.map((r, idx) => ({
    id: String(r.id),
    title: String(r.title),
    artist: String(r.artist),
    slug: String(r.slug || r.id),
    genre: String(r.genre || ''),
    audio_url: String(r.audio_url || ''),
    cover_url: String(r.cover_url || ''),
    duration: Number(r.duration || 0),
    votes: Number(r.votes || 0),
    rank: r.rank !== null && r.rank !== undefined ? Number(r.rank) : idx + 1,
    prev_rank: r.prev_rank !== null && r.prev_rank !== undefined ? Number(r.prev_rank) : null,
    peak_rank: r.peak_rank !== null && r.peak_rank !== undefined ? Number(r.peak_rank) : idx + 1,
    weeks_on_chart: Number(r.weeks_on_chart || 1),
    score: Number(r.score || r.votes || 0),
    spotify_url: String(r.spotify_url || ''),
    apple_music_url: String(r.apple_music_url || ''),
    youtube_url: String(r.youtube_url || ''),
    soundcloud_url: String(r.soundcloud_url || ''),
    lyrics: String(r.lyrics || ''),
    created_at: String(r.created_at || ''),
  }));
}

export function listArtists(opts?: { genre?: string; featured?: boolean; q?: string }): ArtistWithStats[] {
  const rows = db.prepare('SELECT * FROM artists ORDER BY featured DESC, name ASC').all() as Record<string, unknown>[];
  const tracks = fetchTracksSimple();
  let items = rows.map((r) => enrichArtistWithTracks(mapArtistRow(r), tracks));

  if (opts?.featured) {
    items = items.filter((a) => a.featured);
  }
  if (opts?.genre && opts.genre.trim().toLowerCase() !== 'all') {
    const g = opts.genre.trim().toLowerCase();
    items = items.filter((a) => a.genre.toLowerCase().includes(g));
  }
  if (opts?.q && opts.q.trim()) {
    const needle = opts.q.trim().toLowerCase();
    items = items.filter(
      (a) =>
        a.name.toLowerCase().includes(needle) ||
        a.genre.toLowerCase().includes(needle) ||
        a.bio.toLowerCase().includes(needle) ||
        (a.top_track_title || '').toLowerCase().includes(needle)
    );
  }

  return items.sort((a, b) => {
    if (a.featured !== b.featured) return a.featured ? -1 : 1;
    if (b.total_votes !== a.total_votes) return b.total_votes - a.total_votes;
    return a.name.localeCompare(b.name);
  });
}

function mapHostLite(row: Record<string, unknown>): Host {
  return {
    id: String(row.id),
    slug: String(row.slug || row.id),
    name: String(row.name),
    role: String(row.role || ''),
    tagline: String(row.tagline || ''),
    bio: String(row.bio || ''),
    full_bio: String(row.full_bio || ''),
    location: String(row.location || ''),
    hometown: String(row.hometown || ''),
    show_slot: String(row.show_slot || ''),
    specialties: safeJsonObject<string[]>(row.specialties, []),
    favorite_genres: safeJsonObject<string[]>(row.favorite_genres, []),
    fun_facts: safeJsonObject<string[]>(row.fun_facts, []),
    catchphrase: String(row.catchphrase || ''),
    social_links: safeJsonObject<HostSocialLinks>(row.social_links, {}),
    email: String(row.email || ''),
    avatar_url: String(row.avatar_url || ''),
    voice_name: String(row.voice_name || ''),
    voice_pitch: Number(row.voice_pitch || 1),
    voice_rate: Number(row.voice_rate || 1),
    voice_lang: String(row.voice_lang || 'en-US'),
    personality_prompt: String(row.personality_prompt || ''),
    color: String(row.color || '#FA243C'),
    position: (row.position as Host['position']) || 'center',
    active: Boolean(Number(row.active || 0)),
    created_at: String(row.created_at || ''),
    updated_at: String(row.updated_at || ''),
  };
}

export function getArtistDetailBySlug(slugOrId: string): ArtistDetailResponse | null {
  const normalized = slugOrId.trim().toLowerCase();
  const rows = db.prepare('SELECT * FROM artists').all() as Record<string, unknown>[];
  const row = rows.find(
    (r) =>
      String(r.slug).toLowerCase() === normalized ||
      String(r.id).toLowerCase() === normalized ||
      slugifyArtistName(String(r.name)) === normalized
  );
  if (!row) return null;

  const allTracks = fetchTracksSimple();
  const baseArtist = mapArtistRow(row);
  const artist = enrichArtistWithTracks(baseArtist, allTracks);
  const tracks = allTracks.filter(
    (t) => t.artist.trim().toLowerCase() === artist.name.trim().toLowerCase()
  );

  let linked_host: Host | null = null;
  if (artist.linked_host_id) {
    const hRow = db.prepare('SELECT * FROM hosts WHERE id = ?').get(artist.linked_host_id) as Record<string, unknown> | undefined;
    if (hRow) linked_host = mapHostLite(hRow);
  }

  let posts: StudioPost[] = [];
  try {
    const pRows = db
      .prepare("SELECT * FROM posts WHERE status = 'published' AND (LOWER(title) LIKE ? OR LOWER(body) LIKE ? OR LOWER(excerpt) LIKE ? OR (? IS NOT NULL AND host_id = ?)) ORDER BY published_at DESC LIMIT 6")
      .all(
        `%${artist.name.toLowerCase()}%`,
        `%${artist.name.toLowerCase()}%`,
        `%${artist.name.toLowerCase()}%`,
        artist.linked_host_id,
        artist.linked_host_id
      ) as Record<string, unknown>[];
    posts = pRows.map((p) => ({
      id: String(p.id),
      title: String(p.title),
      slug: String(p.slug || p.id),
      excerpt: String(p.excerpt || ''),
      body: String(p.body || ''),
      category: String(p.category || 'Artist') as StudioPost['category'],
      tags: safeJsonObject<string[]>(p.tags_json, []),
      seo_title: String(p.seo_title || ''),
      seo_description: String(p.seo_description || ''),
      seo_keywords: String(p.seo_keywords || ''),
      channels: safeJsonObject<StudioPost['channels']>(p.channels_json, ['web']),
      status: String(p.status || 'published') as StudioPost['status'],
      host_id: p.host_id ? String(p.host_id) : null,
      show_id: p.show_id ? String(p.show_id) : null,
      cover_url: String(p.cover_url || ''),
      external_source: String(p.external_source || ''),
      source_url: p.source_url ? String(p.source_url) : undefined,
      scheduled_for: p.scheduled_for ? String(p.scheduled_for) : null,
      published_at: p.published_at ? String(p.published_at) : null,
      created_at: String(p.created_at || ''),
      updated_at: String(p.updated_at || ''),
    }));
  } catch {
    posts = [];
  }

  const allArtists = rows
    .filter((r) => String(r.id) !== artist.id)
    .map((r) => enrichArtistWithTracks(mapArtistRow(r), allTracks));

  const related_artists = allArtists
    .sort((a, b) => {
      const sameGenreA = a.genre.toLowerCase() === artist.genre.toLowerCase() ? 1 : 0;
      const sameGenreB = b.genre.toLowerCase() === artist.genre.toLowerCase() ? 1 : 0;
      if (sameGenreB !== sameGenreA) return sameGenreB - sameGenreA;
      return b.total_votes - a.total_votes;
    })
    .slice(0, 4);

  return { artist, tracks, linked_host, posts, related_artists };
}

function ensureUniqueSlug(desired: string, excludeId?: string): string {
  const base = slugifyArtistName(desired);
  let candidate = base;
  let suffix = 2;
  while (true) {
    const existing = db
      .prepare('SELECT id FROM artists WHERE slug = ?')
      .get(candidate) as { id: string } | undefined;
    if (!existing || (excludeId && existing.id === excludeId)) return candidate;
    candidate = `${base}-${suffix++}`;
  }
}

export function createArtist(input: {
  name: string;
  slug?: string;
  tagline?: string;
  genre?: string;
  origin?: string;
  location?: string;
  bio?: string;
  full_bio?: string;
  image_url?: string;
  banner_url?: string;
  featured?: boolean;
  linked_host_id?: string | null;
  booking_email?: string;
  label?: string;
  formed_year?: string;
  social_links?: HostSocialLinks;
  press_highlights?: string[];
  accent_hex?: string;
}): ArtistProfile {
  const id = `artist_${crypto.randomUUID()}`;
  const slug = ensureUniqueSlug(input.slug || input.name);
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO artists (
      id, slug, name, tagline, genre, origin, location, bio, full_bio,
      image_url, banner_url, featured, linked_host_id, booking_email, label,
      formed_year, social_links_json, press_highlights_json, accent_hex, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    slug,
    input.name.trim(),
    input.tagline || '',
    input.genre || '',
    input.origin || '',
    input.location || '',
    input.bio || '',
    input.full_bio || '',
    input.image_url || '',
    input.banner_url || '',
    input.featured ? 1 : 0,
    input.linked_host_id || null,
    input.booking_email || '',
    input.label || 'Independent',
    input.formed_year || '',
    JSON.stringify(input.social_links || {}),
    JSON.stringify(input.press_highlights || []),
    input.accent_hex || '#FA243C',
    now,
    now
  );
  return mapArtistRow(db.prepare('SELECT * FROM artists WHERE id = ?').get(id) as Record<string, unknown>);
}

export function updateArtist(
  id: string,
  patch: Partial<{
    name: string;
    slug: string;
    tagline: string;
    genre: string;
    origin: string;
    location: string;
    bio: string;
    full_bio: string;
    image_url: string;
    banner_url: string;
    featured: boolean;
    linked_host_id: string | null;
    booking_email: string;
    label: string;
    formed_year: string;
    social_links: HostSocialLinks;
    press_highlights: string[];
    accent_hex: string;
  }>
): ArtistProfile | null {
  const existing = db.prepare('SELECT * FROM artists WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!existing) return null;
  const cur = mapArtistRow(existing);
  const nextSlug = patch.slug !== undefined ? ensureUniqueSlug(patch.slug || patch.name || cur.name, id) : cur.slug;
  const now = new Date().toISOString();

  db.prepare(`
    UPDATE artists SET
      slug = ?, name = ?, tagline = ?, genre = ?, origin = ?, location = ?,
      bio = ?, full_bio = ?, image_url = ?, banner_url = ?, featured = ?,
      linked_host_id = ?, booking_email = ?, label = ?, formed_year = ?,
      social_links_json = ?, press_highlights_json = ?, accent_hex = ?, updated_at = ?
    WHERE id = ?
  `).run(
    nextSlug,
    patch.name !== undefined ? patch.name.trim() : cur.name,
    patch.tagline ?? cur.tagline,
    patch.genre ?? cur.genre,
    patch.origin ?? cur.origin,
    patch.location ?? cur.location,
    patch.bio ?? cur.bio,
    patch.full_bio ?? cur.full_bio,
    patch.image_url ?? cur.image_url,
    patch.banner_url ?? cur.banner_url,
    patch.featured !== undefined ? (patch.featured ? 1 : 0) : cur.featured ? 1 : 0,
    patch.linked_host_id !== undefined ? patch.linked_host_id : cur.linked_host_id,
    patch.booking_email ?? cur.booking_email,
    patch.label ?? cur.label,
    patch.formed_year ?? cur.formed_year,
    JSON.stringify(patch.social_links ?? cur.social_links),
    JSON.stringify(patch.press_highlights ?? cur.press_highlights),
    patch.accent_hex ?? cur.accent_hex,
    now,
    id
  );
  return mapArtistRow(db.prepare('SELECT * FROM artists WHERE id = ?').get(id) as Record<string, unknown>);
}

export function deleteArtist(id: string): boolean {
  return db.prepare('DELETE FROM artists WHERE id = ?').run(id).changes > 0;
}
