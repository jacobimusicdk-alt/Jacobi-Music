export type GuideCategory =
  | 'Studio Setup & Gear'
  | 'Recording & Mics'
  | 'Beatmaking & Synths'
  | 'Mixing'
  | 'Mastering & Release';

export type GuideDifficulty = 'Beginner' | 'Intermediate' | 'Advanced';

export interface GuideRetailer {
  label: string;
  url: string;
}

export interface GuideGearItem {
  name: string;
  purpose: string;
  priceRange: string;
  retailers: GuideRetailer[];
}

export interface GuideStep {
  title: string;
  detail: string;
}

export interface GuideSpec {
  label: string;
  value: string;
}

export interface StudioProductionGuide {
  id: string;
  number: string;
  title: string;
  subtitle: string;
  category: GuideCategory;
  difficulty: GuideDifficulty;
  difficultyScore: 1 | 2 | 3 | 4 | 5;
  estimatedTime: string;
  budgetRange: string;
  coverUrl: string;
  aspect: 'aspect-[3/4]' | 'aspect-[4/3]' | 'aspect-[4/5]' | 'aspect-[16/10]';
  mentorHint: string;
  summary: string;
  prerequisites: string[];
  technicalSpecs: GuideSpec[];
  steps: GuideStep[];
  gear: GuideGearItem[];
  studioTip: string;
}

export const GUIDE_CATEGORIES: GuideCategory[] = [
  'Studio Setup & Gear',
  'Recording & Mics',
  'Beatmaking & Synths',
  'Mixing',
  'Mastering & Release',
];

const THOMANN = (q: string): GuideRetailer => ({
  label: 'Thomann',
  url: `https://www.thomann.de/intl/search_dir.html?sw=${encodeURIComponent(q)}`,
});
const FOURSOUND = (q: string): GuideRetailer => ({
  label: '4Sound DK',
  url: `https://www.4sound.dk/search?q=${encodeURIComponent(q)}`,
});
const GEAR4MUSIC = (q: string): GuideRetailer => ({
  label: 'Gear4music DK',
  url: `https://www.gear4music.dk/da/search?str_search_phrase=${encodeURIComponent(q)}`,
});
const BAX = (q: string): GuideRetailer => ({
  label: 'Bax Music',
  url: `https://www.bax-music.com/search?q=${encodeURIComponent(q)}`,
});
const PLUGIN_BOUTIQUE = (q: string): GuideRetailer => ({
  label: 'Plugin Boutique',
  url: `https://www.pluginboutique.com/search?qs=match&q=${encodeURIComponent(q)}`,
});

export const STUDIO_PRODUCTION_GUIDES: StudioProductionGuide[] = [
  // ─── 1. STUDIO SETUP & GEAR ──────────────────────────────────────────────
  {
    id: 'home-studio-signal-chain',
    number: '01',
    title: 'Home Studio Essentials: Build Your First Signal Chain',
    subtitle: 'Everything required to record, monitor, and produce release-ready tracks at home.',
    category: 'Studio Setup & Gear',
    difficulty: 'Beginner',
    difficultyScore: 1,
    estimatedTime: '2 hrs setup',
    budgetRange: '€380 – €750',
    coverUrl: '/assets/aistudio/Maya_Laptop_1b284158.png',
    aspect: 'aspect-[4/3]',
    mentorHint: 'Maya',
    summary:
      'Skip random gear bundles and build a balanced signal chain: clean preamp conversion, accurate closed-back tracking headphones, one versatile large-diaphragm condenser mic, and shielded balanced cables.',
    prerequisites: [
      'A computer with at least 16 GB RAM and 512 GB SSD storage',
      'Quiet room away from street traffic, refrigerators, and fans',
      'A DAW installed (Ableton Live, Logic Pro, FL Studio, or Reaper)',
    ],
    technicalSpecs: [
      { label: 'Sample Rate / Depth', value: '48 kHz / 24-bit' },
      { label: 'Balanced Cable', value: 'XLR / TRS (low noise)' },
      { label: 'Dynamic Range', value: '> 110 dB converter' },
      { label: 'Tracking Buffer', value: '64 – 128 samples' },
    ],
    steps: [
      {
        title: 'Connect Interface via Direct USB',
        detail:
          'Plug your audio interface straight into a motherboard USB port instead of an unpowered hub to prevent clock dropouts, crackles, and ground-loop hum.',
      },
      {
        title: 'Set DAW Project Format to 24-bit / 48 kHz',
        detail:
          '24-bit gives you 144 dB theoretical dynamic range so you can record quietly around -18 dBFS without audible quantization noise, while 48 kHz matches video and TV broadcast standards.',
      },
      {
        title: 'Enable Direct Monitoring During Tracking',
        detail:
          'Use the hardware zero-latency monitor knob on your interface so vocalists hear themselves instantly without distracting DAW processing delay.',
      },
      {
        title: 'Organize Fixed Track Templates',
        detail:
          'Save a default template with Vocal, Double, Ad-lib, Synth, Bass, Drum Bus, and FX Return buses already routed to cut setup time on every session.',
      },
    ],
    gear: [
      {
        name: 'Focusrite Scarlett 2i2 (4th Gen)',
        purpose: '2-in/2-out USB-C audio interface with 69 dB clean preamp gain',
        priceRange: '€179 – €199',
        retailers: [THOMANN('Focusrite Scarlett 2i2 4th Gen'), FOURSOUND('Scarlett 2i2'), GEAR4MUSIC('Focusrite Scarlett 2i2')],
      },
      {
        name: 'Røde NT1 Signature Series',
        purpose: 'Ultra-low-noise (4 dBA) condenser mic for vocals & acoustics',
        priceRange: '€155 – €179',
        retailers: [THOMANN('Rode NT1 Signature'), FOURSOUND('Rode NT1'), BAX('Rode NT1')],
      },
      {
        name: 'Audio-Technica ATH-M40x',
        purpose: 'Neutral closed-back studio headphones for tracking & editing',
        priceRange: '€89 – €109',
        retailers: [THOMANN('ATH-M40x'), FOURSOUND('ATH-M40x'), GEAR4MUSIC('ATH-M40x')],
      },
    ],
    studioTip:
      'Spend your first upgrade budget on room treatment and monitoring before buying another microphone — a €160 mic in a calm room beats a €1,500 mic in a bare echoey bedroom.',
  },
  {
    id: 'room-acoustics-bass-traps',
    number: '02',
    title: 'Room Acoustics & Bass Traps Without Breaking the Bank',
    subtitle: 'Tame flutter echo, muddy low-end buildup, and early reflections in small rooms.',
    category: 'Studio Setup & Gear',
    difficulty: 'Intermediate',
    difficultyScore: 3,
    estimatedTime: '1 weekend build',
    budgetRange: '€180 – €480',
    coverUrl: '/assets/backstage/vinyl_controlroom.jpg',
    aspect: 'aspect-[3/4]',
    mentorHint: 'Troy',
    summary:
      'Small rectangular rooms exaggerate standing waves between 80–250 Hz and bounce early reflections off bare drywall. Broadband porous absorption fixes both imaging and low-end decay faster than thin foam squares.',
    prerequisites: [
      'A measuring tape and small hand mirror for reflection finding',
      'Wall studs located before hanging heavy mineral wool panels',
      'Understanding of the difference between absorption and soundproofing',
    ],
    technicalSpecs: [
      { label: 'Target RT60 Decay', value: '0.25 – 0.35 sec' },
      { label: 'Panel Thickness', value: '100 mm mineral wool' },
      { label: 'Air Gap Behind Panel', value: '50 – 100 mm' },
      { label: 'Corner Bass Traps', value: '150–200 mm diagonal' },
    ],
    steps: [
      {
        title: 'Treat Tri-Corners First for Bass Control',
        detail:
          'Acoustic pressure peaks where walls meet corners. Place thick broadband traps (straddling 45°) vertically in both front corners to absorb energy down toward 80 Hz.',
      },
      {
        title: 'Use the Mirror Trick for First Reflections',
        detail:
          'Sit at your listening chair and have a friend slide a mirror along each side wall. Hang a 10 cm absorber centered on every spot where you can see the tweeter.',
      },
      {
        title: 'Build an Overhead Acoustic Cloud',
        detail:
          'Suspending one 120 × 60 × 10 cm panel horizontally 15 cm below the ceiling above your mix position stops desk-to-ceiling comb filtering immediately.',
      },
      {
        title: 'Add a Rear Diffuser or Bookcase',
        detail:
          'Instead of making the room unnaturally dead, place an uneven filled bookshelf behind your chair to scatter late reflections back smoothly.',
      },
    ],
    gear: [
      {
        name: 't.akustik CBT-37 / Broadband Bass Traps',
        purpose: 'Corner low-frequency absorption sets ready to mount',
        priceRange: '€79 – €159',
        retailers: [THOMANN('bass trap'), GEAR4MUSIC('bass trap'), BAX('bass trap')],
      },
      {
        name: 'GIK Acoustics 244 Bass Trap Panel',
        purpose: 'Pro broadband mineral wool panel with air-gap range limiter',
        priceRange: '€95 – €130 / panel',
        retailers: [THOMANN('broadband absorber'), GEAR4MUSIC('acoustic panel')],
      },
      {
        name: 'MiniDSP UMIK-1 Measurement Mic',
        purpose: 'Calibrated USB mic to plot room decay & EQ curves in REW',
        priceRange: '€99 – €125',
        retailers: [THOMANN('measurement microphone'), GEAR4MUSIC('measurement mic')],
      },
    ],
    studioTip:
      'Skip thin 2.5 cm pyramid foam — it only kills frequencies above 2 kHz, leaving your room sounding dark on top and boomy underneath.',
  },
  {
    id: 'monitor-placement-calibration',
    number: '03',
    title: 'Studio Monitor Placement & Calibration',
    subtitle: 'Dial in the 60° equilateral triangle, 38% room rule, and true stereo phantom center.',
    category: 'Studio Setup & Gear',
    difficulty: 'Intermediate',
    difficultyScore: 3,
    estimatedTime: '60 min',
    budgetRange: '€300 – €900',
    coverUrl: '/assets/news/news_studio_console.jpg',
    aspect: 'aspect-[4/5]',
    mentorHint: 'Kenji',
    summary:
      'Great studio monitors still lie if they sit flat on a resonant wooden desk or pushed unevenly into corners. Proper geometry locks your phantom vocal center and reveals accurate reverb depth.',
    prerequisites: [
      'A pair of active nearfield studio monitors',
      'Heavy decoupled speaker stands or thick isolation pads',
      'A tape measure and phone SPL meter app',
    ],
    technicalSpecs: [
      { label: 'Listening Angle', value: '60° equilateral triangle' },
      { label: 'Tweeter Height', value: 'Aligned with ear level' },
      { label: 'Front-to-Rear Position', value: '38% of room length' },
      { label: 'Reference SPL', value: '75 – 79 dBC (small room)' },
    ],
    steps: [
      {
        title: 'Place Your Head at 38% of Room Length',
        detail:
          'Avoid sitting dead-center (50%), where major room bass nulls cancel out low frequencies. Measure 38% back from the front wall symmetrically between left and right walls.',
      },
      {
        title: 'Form an Exact Equilateral Triangle',
        detail:
          'Keep distance A (left monitor to right monitor) equal to distance B (each monitor to your ears), usually 1.1 m to 1.6 m in compact studios. Aim tweeters just behind your head.',
      },
      {
        title: 'Decouple Monitors From Your Desk',
        detail:
          'Use solid filled stands behind the desk or IsoAcoustics isolators so low mids (120–250 Hz) stop vibrating the tabletop and smearing snare transients.',
      },
      {
        title: 'Level-Match Both Speakers with Pink Noise',
        detail:
          'Play -20 dBFS mono pink noise to Left and Right individually and trim rear input gain until both read identically (e.g., 76 dBC slow) on an SPL meter.',
      },
    ],
    gear: [
      {
        name: 'Yamaha HS5 / HS7 Active Monitors',
        purpose: 'Transparent, unforgiving nearfields trusted in project studios',
        priceRange: '€318 – €418 / pair',
        retailers: [THOMANN('Yamaha HS7'), FOURSOUND('Yamaha HS7'), GEAR4MUSIC('Yamaha HS5')],
      },
      {
        name: 'IsoAcoustics ISO-155 Stands',
        purpose: 'Decoupling isolation stands eliminating desk resonance',
        priceRange: '€99 – €125 / pair',
        retailers: [THOMANN('IsoAcoustics ISO-155'), BAX('IsoAcoustics')],
      },
      {
        name: 'Sonarworks SoundID Reference',
        purpose: 'Room & headphone calibration correction software',
        priceRange: '€249 – €299',
        retailers: [PLUGIN_BOUTIQUE('SoundID Reference'), THOMANN('Sonarworks SoundID')],
      },
    ],
    studioTip:
      'Keep rear boundary switches engaged (-2 dB low shelf) whenever monitors must sit closer than 40 cm to the front wall.',
  },
  {
    id: 'audio-interface-gain-buffer',
    number: '04',
    title: 'Audio Interfaces, Preamp Gain & Buffer Size Explained',
    subtitle: 'Master EIN noise floor, round-trip latency, and Hi-Z instrument inputs.',
    category: 'Studio Setup & Gear',
    difficulty: 'Beginner',
    difficultyScore: 2,
    estimatedTime: '35 min',
    budgetRange: '€150 – €650',
    coverUrl: '/assets/aistudio/1121_13b6aa37.png',
    aspect: 'aspect-[16/10]',
    mentorHint: 'Troy',
    summary:
      'Crackles, hiss, and sluggish vocal monitoring almost always come from buffer mismatches or wrong input impedance — not broken gear. Understanding these three specs makes any interface feel pro.',
    prerequisites: [
      'Audio interface driver installed (ASIO on Windows, CoreAudio on Mac)',
      'Balanced TRS cables connecting monitor outputs',
    ],
    technicalSpecs: [
      { label: 'Tracking Buffer', value: '64 – 128 samples (~4 ms)' },
      { label: 'Mixing Buffer', value: '512 – 1024 samples' },
      { label: 'Target EIN', value: '≤ -128 dBu (A-weighted)' },
      { label: 'Hi-Z Input Impedance', value: '≥ 1 MΩ for guitar/bass' },
    ],
    steps: [
      {
        title: 'Switch Buffer Size Between Tracking and Mixing',
        detail:
          'Lower buffer to 64 or 128 samples while recording live instruments to keep latency under ~8 ms. Raise to 512–1024 samples while mixing so your CPU handles heavy plugins cleanly.',
      },
      {
        title: 'Match Input Mode: Mic vs Line vs Inst (Hi-Z)',
        detail:
          'Condenser mics need XLR with +48V phantom power. Synths use balanced TRS Line inputs. Passive guitars/basses must use Hi-Z Instrument mode to preserve crisp high frequencies.',
      },
      {
        title: 'Know When You Need an Inline Gain Booster',
        detail:
          'Low-sensitivity dynamic mics like the SM7B require ~60 dB clean gain. If your preamp hisses above 85% dial rotation, insert a Cloudlifter or FetHead inline (+25 dB clean gain).',
      },
      {
        title: 'Check DC Coupling & Loopback Features',
        detail:
          'For live streaming or sampling straight from browser audio, loopback routing eliminates messy physical patch cables.',
      },
    ],
    gear: [
      {
        name: 'Universal Audio Volt 276',
        purpose: 'Interface with vintage 610 preamp color & onboard 1176-style comp',
        priceRange: '€279 – €319',
        retailers: [THOMANN('Universal Audio Volt 276'), FOURSOUND('Volt 276'), GEAR4MUSIC('Volt 276')],
      },
      {
        name: 'Cloudlifter CL-1 Mic Activator',
        purpose: '+25 dB ultra-clean phantom-powered gain for dynamic/ribbon mics',
        priceRange: '€155 – €185',
        retailers: [THOMANN('Cloudlifter CL-1'), BAX('Cloudlifter CL-1')],
      },
    ],
    studioTip:
      'Never engage +48V phantom power while plugging or unplugging TRS patch cables or vintage ribbon microphones — always mute monitors and power down safely.',
  },

  // ─── 2. RECORDING & MICS ─────────────────────────────────────────────────
  {
    id: 'recording-studio-vocals',
    number: '05',
    title: 'Recording Studio-Grade Lead Vocals',
    subtitle: 'Distance, angle, plosive control, headroom, and surgical comping workflows.',
    category: 'Recording & Mics',
    difficulty: 'Beginner',
    difficultyScore: 2,
    estimatedTime: '45 min',
    budgetRange: '€180 – €900',
    coverUrl: '/assets/aistudio/Maya_Youtube_for_06adae5b.png',
    aspect: 'aspect-[3/4]',
    mentorHint: 'Maya',
    summary:
      'A tight vocal recording saves hours of mixing rescue work. Learn exact pop-filter spacing, off-axis sibilance taming, and how to capture 5 confident takes for an effortless composite performance.',
    prerequisites: [
      'Sturdy boom mic stand + shock mount',
      'Dual-layer nylon or metal mesh pop filter',
      'Closed-back headphones with low bleed',
    ],
    technicalSpecs: [
      { label: 'Mic Distance', value: '15 – 20 cm (one fist + thumb)' },
      { label: 'Pop Filter Gap', value: '5 – 8 cm in front of capsule' },
      { label: 'Horizontal Angle', value: '10° – 15° off-axis' },
      { label: 'Peak Level In', value: '-12 to -6 dBFS max' },
    ],
    steps: [
      {
        title: 'Position Capsule Slightly Above Nose Level',
        detail:
          'Angling a cardioid condenser slightly downward toward the singer’s mouth opens chest resonance while redirecting nose breath and harsh plosives under the capsule.',
      },
      {
        title: 'Tame Harsh “S” & “T” Sounds Mechanically',
        detail:
          'Ask bright singers to rotate 10–15° off-axis or clip a pencil vertically across the pop filter grille to disperse air blasts before they hit the diaphragm.',
      },
      {
        title: 'Set Gain for the Loudest Chorus Line',
        detail:
          'Soundcheck the biggest belted note — not the whisper intro. Aim for -18 dBFS average and peaks no hotter than -6 dBFS to guarantee zero digital clipping.',
      },
      {
        title: 'Comp Line-by-Line Across 4–6 Takes',
        detail:
          'Record full emotional passes rather than punching one word at a time. Select the strongest phrase from each lane with short 5–10 ms crossfades at zero-crossings.',
      },
    ],
    gear: [
      {
        name: 'Shure SM7B Dynamic Vocal Mic',
        purpose: 'Broadcast classic that rejects room echo in untreated spaces',
        priceRange: '€379 – €419',
        retailers: [THOMANN('Shure SM7B'), FOURSOUND('Shure SM7B'), GEAR4MUSIC('Shure SM7B')],
      },
      {
        name: 'Neumann TLM 102 Condenser',
        purpose: 'Silky high-end detail and quick vocal transient capture',
        priceRange: '€649 – €699',
        retailers: [THOMANN('Neumann TLM 102'), FOURSOUND('Neumann TLM 102')],
      },
      {
        name: 'K&M Popkiller 23956',
        purpose: 'Reliable flexible pop shield that never droops mid-take',
        priceRange: '€24 – €34',
        retailers: [THOMANN('K&M 23956'), BAX('K&M pop filter')],
      },
    ],
    studioTip:
      'Ask singers to slip one headphone cup slightly behind their ear — it immediately improves pitch intonation by blending natural bone-conducted pitch with the mix.',
  },
  {
    id: 'dynamic-condenser-ribbon-mics',
    number: '06',
    title: 'Dynamic vs Condenser vs Ribbon Mics',
    subtitle: 'Understand transducer physics, polar patterns, SPL limits, and proximity effect.',
    category: 'Recording & Mics',
    difficulty: 'Intermediate',
    difficultyScore: 3,
    estimatedTime: '40 min',
    budgetRange: '€100 – €800',
    coverUrl: '/assets/backstage/backstage_talk.jpg',
    aspect: 'aspect-[4/3]',
    mentorHint: 'Lily',
    summary:
      'Every microphone type shapes transients differently. Knowing when to reach for a punchy moving-coil dynamic, fast condenser, or warm figure-8 ribbon removes guesswork before you even press record.',
    prerequisites: [
      'Basic familiarity with XLR connections and +48V phantom power',
    ],
    technicalSpecs: [
      { label: 'Dynamic Sensitivity', value: 'Low (~1–2 mV/Pa), high SPL' },
      { label: 'Condenser Sensitivity', value: 'High (15–35 mV/Pa), fast air' },
      { label: 'Ribbon Pattern', value: 'Figure-8 (90° total null)' },
      { label: 'Proximity Boost', value: '+4 to +8 dB @ < 10 cm' },
    ],
    steps: [
      {
        title: 'Choose Dynamic for Loud Sources & Live Rooms',
        detail:
          'Heavier diaphragms naturally round sharp transients and ignore distant room reflections, making dynamics ideal for rock vocals, snare drums, and cranked guitar cabs.',
      },
      {
        title: 'Choose Condenser for Air, Detail & Intimacy',
        detail:
          'Lightweight electrified capsules track rapid acoustic plucks, airy breath, and silky upper harmonics above 10 kHz — best inside calm or treated spaces.',
      },
      {
        title: 'Exploit the Figure-8 Null of Ribbon Mics',
        detail:
          'A singing guitarist can record both simultaneously by aiming the vocal mic null at the guitar and the guitar ribbon null at the mouth — achieving near-zero bleed.',
      },
      {
        title: 'Use Proximity Effect Intentionally',
        detail:
          'Moving closer than 10 cm boosts lows below 200 Hz dramatically on directional mics. Step back for bright intimate acoustic sources; move in for thin radio voice.',
      },
    ],
    gear: [
      {
        name: 'Shure SM57',
        purpose: 'Indestructible dynamic mic for snares, amps, brass, and cabs',
        priceRange: '€98 – €115',
        retailers: [THOMANN('Shure SM57'), FOURSOUND('Shure SM57'), GEAR4MUSIC('Shure SM57')],
      },
      {
        name: 'sE Electronics X1 R Ribbon',
        purpose: 'Smooth passive ribbon mic for taming harsh cymbals & amps',
        priceRange: '€139 – €169',
        retailers: [THOMANN('sE Electronics X1 R'), BAX('sE X1 R')],
      },
      {
        name: 'AKG C214 Large Condenser',
        purpose: 'Crisp studio condenser with -20 dB pad & 160 Hz HPF',
        priceRange: '€349 – €419',
        retailers: [THOMANN('AKG C214'), FOURSOUND('AKG C214')],
      },
    ],
    studioTip:
      'If a vocal sounds harsh or nasal on a condenser, try switching to a dynamic mic instead of piling on three aggressive de-essers.',
  },
  {
    id: 'miking-acoustic-guitar',
    number: '07',
    title: 'Miking Acoustic Guitar Without Mud or Boom',
    subtitle: 'Sweet-spot placement at the 12th fret, X/Y stereo pairs, and phase coherence.',
    category: 'Recording & Mics',
    difficulty: 'Intermediate',
    difficultyScore: 3,
    estimatedTime: '45 min',
    budgetRange: '€170 – €550',
    coverUrl: '/assets/backstage/songwriter_session.jpg',
    aspect: 'aspect-[4/5]',
    mentorHint: 'Lily',
    summary:
      'Pointing a mic straight at the soundhole traps muddy 180–300 Hz air resonance. Shift toward the 12th fret and blend a secondary body mic using exact 3:1 spacing to get wide, shimmering studio guitar.',
    prerequisites: [
      'Fresh acoustic strings stretched and tuned carefully',
      '1 or 2 small-diaphragm condenser microphones',
    ],
    technicalSpecs: [
      { label: 'Primary Mic Spot', value: '12th fret, 25–30 cm out' },
      { label: 'Angle to Neck', value: '20° toward bridge or nut' },
      { label: 'Stereo Pair Spacing', value: 'X/Y 90° or 3:1 rule' },
      { label: 'HPF Starting Point', value: '80 – 110 Hz (12 dB/oct)' },
    ],
    steps: [
      {
        title: 'Start at the 12th Fret — Never the Soundhole',
        detail:
          'Place a small-diaphragm condenser 25–30 cm away aimed where the neck meets the body. This balances woody body warmth with pick clarity automatically.',
      },
      {
        title: 'Tilt to Dial Brightness vs Warmth',
        detail:
          'Need more sparkle for a dense pop mix? Angle slightly toward the pick/bridge. Too scratchy? Aim gently up the fretboard toward the 7th fret.',
      },
      {
        title: 'Upgrade to Stereo with X/Y or Spaced Pair',
        detail:
          'Cross two matching condensers at 90° over the 12th fret (capsules touching vertically) for guaranteed mono-compatible width with zero comb filtering.',
      },
      {
        title: 'Double-Track Instead of Widening Plugins',
        detail:
          'For huge chorus guitars, record two separate mono takes with slightly different chord inversions or pick gauges and pan hard Left 80% / Right 80%.',
      },
    ],
    gear: [
      {
        name: 'Røde M5 Matched Pair',
        purpose: 'Affordable stereo pair of small-diaphragm condensers',
        priceRange: '€165 – €189 / pair',
        retailers: [THOMANN('Rode M5 MP'), FOURSOUND('Rode M5'), GEAR4MUSIC('Rode M5')],
      },
      {
        name: 'sE Electronics sE8 Matched Pair',
        purpose: 'Low-noise precision SDC pair with -10/-20 dB pads & HPF',
        priceRange: '€439 – €499 / pair',
        retailers: [THOMANN('sE Electronics sE8 pair'), BAX('sE8')],
      },
    ],
    studioTip:
      'Put on headphones and move your mic just 5 cm while the guitarist strums before hitting record — small shifts beat heavy EQ cuts every time.',
  },
  {
    id: 'recording-bass-drum-overheads',
    number: '08',
    title: 'Recording Electric Bass & Tight Drum Overheads',
    subtitle: 'DI + amp phase alignment, Glyn Johns spacing, and snare polarity checks.',
    category: 'Recording & Mics',
    difficulty: 'Advanced',
    difficultyScore: 4,
    estimatedTime: '90 min',
    budgetRange: '€350 – €1,200',
    coverUrl: '/assets/aistudio/Maya_drums_68ae5ab3.png',
    aspect: 'aspect-[4/3]',
    mentorHint: 'Troy',
    summary:
      'Phase cancellation silently hollows out multi-mic drums and DI+amp bass tracks. Measure exact acoustic path lengths and flip polarity purposefully so every transient adds punch instead of fighting.',
    prerequisites: [
      '4-input or 8-input audio interface for drum tracking',
      'Active DI box for splitting bass signal cleanly',
      'Drum kit tuned evenly across lug tension',
    ],
    technicalSpecs: [
      { label: 'OH Distance to Snare', value: 'Equal (e.g. 105 cm both)' },
      { label: 'Snare Bottom Mic', value: 'Invert polarity (Ø 180°)' },
      { label: 'Bass DI + Amp Delay', value: 'Align sample peak in DAW' },
      { label: 'Kick In vs Out', value: 'Check Ø for max sub punch' },
    ],
    steps: [
      {
        title: 'Capture Bass via Active DI + Amp Simultaneously',
        detail:
          'Split the bass into a clean DI (for rock-solid sub 40–100 Hz) and a dynamic/ribbon mic on the cab (for growl 400 Hz–2 kHz).',
      },
      {
        title: 'Zoom In and Align Bass Waveforms Sample-Accurately',
        detail:
          'Because sound travels ~34 cm per ms in air, mic signals arrive slightly behind the DI. Nudge the amp track earlier until initial peaks line up in the same direction.',
      },
      {
        title: 'Set Overhead Equal-Distance Using a String',
        detail:
          'Tie a string at the center of the snare drum and measure exact identical distance to both overhead capsules (e.g., Glyn Johns setup) to lock the snare dead-center.',
      },
      {
        title: 'Invert Polarity on Snare Bottom & Check Mono',
        detail:
          'Flip the phase button (Ø) on your snare bottom track and audition the kit in mono — if low body suddenly doubles, you nailed the alignment.',
      },
    ],
    gear: [
      {
        name: 'Radial J48 Active DI Box',
        purpose: 'Transparent bass & acoustic DI box with pad & ground lift',
        priceRange: '€215 – €249',
        retailers: [THOMANN('Radial J48'), FOURSOUND('Radial J48')],
      },
      {
        name: 'Shure Beta 52A / AKG D112 MkII',
        purpose: 'Punchy dynamic kick drum microphone tuned for low thump',
        priceRange: '€159 – €189',
        retailers: [THOMANN('Shure Beta 52A'), GEAR4MUSIC('AKG D112')],
      },
      {
        name: 'Focusrite Scarlett 18i20 (4th Gen)',
        purpose: '8-preamp rack interface built for full band & drum recording',
        priceRange: '€649 – €699',
        retailers: [THOMANN('Scarlett 18i20'), FOURSOUND('Scarlett 18i20')],
      },
    ],
    studioTip:
      'Always build your drum sound starting from the overheads + kick + snare — close mics should reinforce the picture, not replace the kit’s natural room tone.',
  },

  // ─── 3. BEATMAKING & SYNTHS ──────────────────────────────────────────────
  {
    id: 'drum-programming-human-groove',
    number: '09',
    title: 'Drum Programming & Humanizing Groove',
    subtitle: 'Turn rigid 16-step MIDI loops into breathing beats using velocity, swing, and micro-timing.',
    category: 'Beatmaking & Synths',
    difficulty: 'Beginner',
    difficultyScore: 2,
    estimatedTime: '40 min',
    budgetRange: '€90 – €350',
    coverUrl: '/assets/aistudio/Maya_bass_070dcf36.png',
    aspect: 'aspect-[4/3]',
    mentorHint: 'Kenji',
    summary:
      'Quantized grids sound mechanical because real drummers push, pull, and vary stick energy on every hit. Learn exact velocity arcs, ghost-note volumes, and pocket offsets that make listeners nod instantly.',
    prerequisites: [
      'Any DAW piano roll or drum rack',
      'Optional USB MIDI pad controller',
    ],
    technicalSpecs: [
      { label: 'Hi-Hat Velocity', value: 'Down 100–115 / Up 55–75' },
      { label: 'Ghost Note Level', value: '25 – 42% MIDI velocity' },
      { label: 'Swing Amount', value: '54% – 62% (16th notes)' },
      { label: 'Snare Pocket Offset', value: '+8 to +18 ms laid back' },
    ],
    steps: [
      {
        title: 'Draw Two-Step Velocity Accents on Hi-Hats',
        detail:
          'Never leave every 8th or 16th hat at velocity 100. Accent beats 1, 2, 3, 4 loudly (105+) and pull off-beats down (55–75) for instant forward motion.',
      },
      {
        title: 'Shift Snares Slightly Late for Hip-Hop / R&B Pocket',
        detail:
          'Turn off snap-to-grid and nudge claps/snares 8–16 ms behind the beat while keeping kicks firmly locked on grid for a heavy, confident bounce.',
      },
      {
        title: 'Add Subtle Ghost Notes & Percussion Ear Candy',
        detail:
          'Drop soft rimshots or muted snare hits at 30% velocity right before beat 4, and swap every 4th bar with a slightly different open hat choke.',
      },
      {
        title: 'Layer Kick + Click + Sub Responsibly',
        detail:
          'Shorten the decay tail of your punch kick so it blends cleanly into the sub layer, and verify their initial transient waves do not cancel.',
      },
    ],
    gear: [
      {
        name: 'Akai MPK Mini Mk3',
        purpose: 'Portable 25-key MIDI keyboard with 8 velocity-sensitive MPC pads',
        priceRange: '€89 – €105',
        retailers: [THOMANN('Akai MPK Mini Mk3'), FOURSOUND('Akai MPK Mini'), GEAR4MUSIC('Akai MPK Mini')],
      },
      {
        name: 'Native Instruments Maschine Mikro Mk3',
        purpose: 'Expressive tactile pad controller for live beat finger-drumming',
        priceRange: '€199 – €239',
        retailers: [THOMANN('Maschine Mikro Mk3'), BAX('Maschine Mikro')],
      },
    ],
    studioTip:
      'Try turning off the grid completely and tapping the hi-hat live with your fingers for 4 bars — even imperfect human timing usually grooves harder than 100% quantization.',
  },
  {
    id: 'sub-bass-808-tuning-saturation',
    number: '10',
    title: 'Sub-Bass & 808 Tuning, Glide & Harmonic Saturation',
    subtitle: 'Make deep 35–60 Hz bass hit powerfully on club subs AND tiny smartphone speakers.',
    category: 'Beatmaking & Synths',
    difficulty: 'Intermediate',
    difficultyScore: 3,
    estimatedTime: '45 min',
    budgetRange: '€0 – €190',
    coverUrl: '/assets/news/news_synth_night.jpg',
    aspect: 'aspect-[3/4]',
    mentorHint: 'Kenji',
    summary:
      'Pure sine-wave 808s disappear on laptop and phone speakers because small drivers cannot reproduce frequencies under 100 Hz. Proper tuning, mono management, and upper harmonic saturation solve speaker translation completely.',
    prerequisites: [
      'Spectrum analyzer & tuner plugin inside your DAW',
      'Headphones or sub-capable studio monitors',
    ],
    technicalSpecs: [
      { label: 'Fundamental Range', value: '35 – 65 Hz (D1 – C2)' },
      { label: 'Mono Cutoff', value: 'Everything below 120 Hz' },
      { label: 'Harmonic Audibility', value: '120 – 350 Hz saturation' },
      { label: 'Glide / Portamento', value: '45 – 90 ms (legato)' },
    ],
    steps: [
      {
        title: 'Tune Every 808 Sample to Exact C Before Sequencing',
        detail:
          'Never trust sample filenames. Drop a pitch tuner on your 808, confirm its resting pitch (often F or G instead of C), and adjust the sampler root key so MIDI notes play in key.',
      },
      {
        title: 'Keep Fundamental Sub Strictly Mono',
        detail:
          'Split or utility-collapse stereo width below 120 Hz. Stereo sub waves weaken club PA systems and trigger severe phase cancellation on phones.',
      },
      {
        title: 'Generate Upper Harmonics with Parallel Saturation',
        detail:
          'Duplicate or send your bass to a parallel bus high-passed at 140 Hz, drive it gently with soft tape/tube saturation, and blend softly until the bassline reads clearly on small speakers.',
      },
      {
        title: 'Shape 808 Attack to Leave Room for Kick Click',
        detail:
          'Apply a tiny 5–15 ms fade-in on the 808 amplitude envelope or sidechain it briefly so the kick’s punchy transient owns the first millisecond cleanly.',
      },
    ],
    gear: [
      {
        name: 'FabFilter Saturn 2',
        purpose: 'Multiband tube/tape saturation for surgical bass harmonic warmth',
        priceRange: '€129 – €149',
        retailers: [PLUGIN_BOUTIQUE('FabFilter Saturn 2'), THOMANN('FabFilter Saturn')],
      },
      {
        name: 'SubLab XL (Future Audio Workshop)',
        purpose: 'Dedicated 808 & sub-bass synth with built-in X-Sub harmonic engine',
        priceRange: '€40 – €79',
        retailers: [PLUGIN_BOUTIQUE('SubLab XL')],
      },
    ],
    studioTip:
      'Audit your bassline with a gentle high-pass filter temporarily set at 200 Hz on your master bus — if you can still hum the bass melody, it will translate on any phone.',
  },
  {
    id: 'chord-voicings-song-structure',
    number: '11',
    title: 'Chord Voicings & Song Structure That Hold Listeners',
    subtitle: 'Move past blocky root-position triads using extensions, voice leading, and energy arcs.',
    category: 'Beatmaking & Synths',
    difficulty: 'Beginner',
    difficultyScore: 2,
    estimatedTime: '50 min',
    budgetRange: '€0 – €220',
    coverUrl: '/assets/backstage/songwriter_session.jpg',
    aspect: 'aspect-[4/3]',
    mentorHint: 'Maya',
    summary:
      'Two songs using the exact same chord progression can feel totally different depending on voicing spread and arrangement tension. Learn simple inversions, suspended chords, and the 8-bar variation rule.',
    prerequisites: [
      'Basic awareness of major/minor keys on a piano roll',
    ],
    technicalSpecs: [
      { label: 'Low Interval Limit', value: 'Avoid thirds below C3' },
      { label: 'Tension Rule', value: 'Change layer every 8 bars' },
      { label: 'Pop Intro Length', value: '4 – 8 sec to hook/vocal' },
      { label: 'Chorus Lift Trick', value: 'Widen stereo + add octave' },
    ],
    steps: [
      {
        title: 'Invert Notes So Top Voices Move Minimally',
        detail:
          'Instead of jumping blocky triads up and down the keyboard, invert the closest chord tones so shared notes stay anchored — creating silky professional voice leading instantly.',
      },
      {
        title: 'Keep Left-Hand Intervals Wide Below C3',
        detail:
          'Tight thirds and dense clusters sound muddy below C3. Play clean single roots or open fifths in the bass register and stack 7th/9th color tones higher up.',
      },
      {
        title: 'Build Contrast Before the Chorus Drops',
        detail:
          'Mute the kick/sub and narrow stereo instruments 1–2 beats before the chorus. When everything returns wide and full on Beat 1, the perceived loudness jumps without touching volume.',
      },
      {
        title: 'Apply the 8-Bar Ear-Candy Rule',
        detail:
          'Introduce or remove one subtle cue every 8 bars (filtered pad, shaker, reverse vocal swell, drum fill) so the arrangement feels alive start to finish.',
      },
    ],
    gear: [
      {
        name: 'Novation Launchkey 49 Mk4',
        purpose: 'Full-size expressive synth controller with scale & chord modes',
        priceRange: '€215 – €249',
        retailers: [THOMANN('Launchkey 49 Mk4'), FOURSOUND('Launchkey 49'), GEAR4MUSIC('Launchkey 49')],
      },
      {
        name: 'Scaler 2 / 3 Chord Plugin',
        purpose: 'Explore voice-leading inversions, extensions & modulations',
        priceRange: '€49 – €69',
        retailers: [PLUGIN_BOUTIQUE('Scaler')],
      },
    ],
    studioTip:
      'Write the chorus melody first with only piano or acoustic guitar + vocal — if the song hits emotionally stripped down, production will amplify it tenfold.',
  },
  {
    id: 'subtractive-synth-sound-design',
    number: '12',
    title: 'Subtractive Synthesis: Design Signature Sounds From Scratch',
    subtitle: 'Shape saws, pulse waves, resonant filters, ADSR envelopes, and analog pitch drift.',
    category: 'Beatmaking & Synths',
    difficulty: 'Intermediate',
    difficultyScore: 3,
    estimatedTime: '55 min',
    budgetRange: '€0 – €200',
    coverUrl: '/assets/news/news_synth_night.jpg',
    aspect: 'aspect-[4/5]',
    mentorHint: 'Kenji',
    summary:
      'Preset browsing wastes momentum when you cannot tweak a sound to fit your track’s pocket. Master the 5 classic blocks of subtractive synthesis so you can craft plucks, lush pads, and fat leads in 60 seconds.',
    prerequisites: [
      'Any built-in synth (Ableton Analog/Drift, Logic ES2, Vital, or Serum)',
    ],
    technicalSpecs: [
      { label: 'Classic Pad Attack', value: '400 – 1200 ms' },
      { label: 'Pluck Filter Decay', value: '120 – 280 ms (sustain 0%)' },
      { label: 'Low-Pass Slope', value: '12 dB (silky) / 24 dB (fat)' },
      { label: 'Analog Drift Depth', value: '3 – 12 cents slow LFO' },
    ],
    steps: [
      {
        title: 'Pick the Right Harmonic Waveform',
        detail:
          'Start with a Sawtooth (all harmonics) for bright pads and brassy leads, Square/Pulse (odd harmonics) for hollow bass and retro keys, or Triangle/Sine for clean sub foundations.',
      },
      {
        title: 'Carve Movement with the Low-Pass Filter Envelope',
        detail:
          'Route a snappy second envelope (0 ms attack, 180 ms decay, 0 sustain) to filter cutoff frequency. That quick downward frequency sweep is the secret behind punchy modern plucks.',
      },
      {
        title: 'Add Micro Pitch Drift for Analog Warmth',
        detail:
          'Send a very slow free-running LFO (0.3 Hz) to fine pitch at ±5 cents. Subtle tuning wobble immediately softens sterile digital oscillators.',
      },
      {
        title: 'Control Unison Voices & Stereo Spread',
        detail:
          '5–7 detuned unison voices widen leads dramatically, while keeping bass synths at 1–2 tightly centered voices preserves punch and headroom.',
      },
    ],
    gear: [
      {
        name: 'Xfer Serum / Serum 2',
        purpose: 'Industry-standard wavetable & subtractive synth workstation',
        priceRange: '€179 – €195',
        retailers: [PLUGIN_BOUTIQUE('Serum')],
      },
      {
        name: 'Arturia MicroFreak Hardware Synth',
        purpose: 'Compact hybrid digital oscillator + real analog filter synth',
        priceRange: '€299 – €349',
        retailers: [THOMANN('Arturia MicroFreak'), FOURSOUND('MicroFreak'), BAX('MicroFreak')],
      },
    ],
    studioTip:
      'High-pass lush wide synth pads gently around 180–250 Hz during playback so they float gracefully over your kick and bass without muddying the mix.',
  },

  // ─── 4. MIXING ───────────────────────────────────────────────────────────
  {
    id: 'gain-staging-headroom',
    number: '13',
    title: 'Gain Staging & Headroom Before Any Plugin',
    subtitle: 'Calibrate tracks to -18 dBFS RMS (0 VU) so compressors and analog emulations shine.',
    category: 'Mixing',
    difficulty: 'Beginner',
    difficultyScore: 1,
    estimatedTime: '30 min',
    budgetRange: '€0 (Free tools)',
    coverUrl: '/assets/news/news_studio_console.jpg',
    aspect: 'aspect-[16/10]',
    mentorHint: 'Troy',
    summary:
      'Mixing with every fader slammed near 0 dBFS causes plugin saturation overload and forces constant master-fader rescue. Proper gain staging takes 5 minutes and makes every subsequent EQ and compressor react smoothly.',
    prerequisites: [
      'A completed song arrangement with all stems exported or recorded',
      'Basic VU meter plugin (many free options available)',
    ],
    technicalSpecs: [
      { label: 'Digital Calibration', value: '-18 dBFS RMS ≈ 0 VU' },
      { label: 'Individual Peak Max', value: '-10 to -6 dBFS' },
      { label: 'Mix Bus Peak Pre-Master', value: '-6 to -3 dBFS' },
      { label: 'Fader Sweet Spot', value: 'Near 0 dB unity resolution' },
    ],
    steps: [
      {
        title: 'Use Clip Gain First, Not Channel Faders',
        detail:
          'Select overly loud audio regions or snare hits and normalize their clip gain downward before they even reach insert plugin slot #1.',
      },
      {
        title: 'Match Every Track Around -18 dBFS Average',
        detail:
          'Insert a free VU meter at the start of key channels and adjust input trim so steady signals hover near 0 VU (-18 dBFS RMS). Fast drums may peak higher around -8 dBFS.',
      },
      {
        title: 'Volume-Match Every Plugin Bypass',
        detail:
          'Human ears always prefer louder sound. Compensate output gain on every EQ, saturator, and compressor so toggling Bypass checks actual tone improvement — not volume.',
      },
      {
        title: 'Leave -6 dBFS Headroom on the Master Bus',
        detail:
          'Keeping the stereo master peaking around -6 dBFS ensures your final mastering limiter works gently instead of fighting digital inter-sample clipping.',
      },
    ],
    gear: [
      {
        name: 'Klanghelm VUMT Deluxe',
        purpose: 'Precision analog-style VU, PPM & RMS calibration meter',
        priceRange: '€22 – €28',
        retailers: [PLUGIN_BOUTIQUE('VU meter')],
      },
      {
        name: 'Youlean Loudness Meter (Pro/Free)',
        purpose: 'Accurate LUFS & True Peak loudness metering on master bus',
        priceRange: '€0 – €47',
        retailers: [PLUGIN_BOUTIQUE('loudness meter')],
      },
    ],
    studioTip:
      'Pull all faders to infinity and build your rough balance in 5 minutes strictly using volume + pan before touching a single EQ plugin.',
  },
  {
    id: 'subtractive-dynamic-eq',
    number: '14',
    title: 'Subtractive & Dynamic EQ: Carve Space for Every Element',
    subtitle: 'Fix frequency masking, muddy low-mids, and harsh resonances surgically.',
    category: 'Mixing',
    difficulty: 'Intermediate',
    difficultyScore: 3,
    estimatedTime: '50 min',
    budgetRange: '€0 – €179',
    coverUrl: '/assets/aistudio/1121_13b6aa37.png',
    aspect: 'aspect-[3/4]',
    mentorHint: 'Troy',
    summary:
      'Instead of boosting five tracks to be heard, cut overlapping mud out of the competing element. Dynamic EQ takes this further by only dipping harsh frequencies during loud notes while keeping quiet phrases rich.',
    prerequisites: [
      'A balanced rough static mix',
      'Parametric EQ with spectrum analyzer',
    ],
    technicalSpecs: [
      { label: 'Mud Zone (cut gently)', value: '220 – 450 Hz' },
      { label: 'Vocal Presence Core', value: '1.8 – 4.0 kHz' },
      { label: 'Harshness Sweep', value: '2.8 – 5.5 kHz (narrow Q 5)' },
      { label: 'Dynamic Dip Amount', value: '-1.5 to -4.0 dB max' },
    ],
    steps: [
      {
        title: 'Clean Unused Sub-Energy with Gentle High-Pass',
        detail:
          'Roll off rumble under 80–100 Hz on vocals, acoustics, snares, and pads so kick and sub-bass breathe effortlessly in the bottom octaves.',
      },
      {
        title: 'Cut Competing Midrange to Unmask Lead Vocals',
        detail:
          'If guitars or keys bury your singer, dip them softly by -2 to -3 dB around 1.5–3 kHz (ideally on the Mid channel only using M/S EQ) instead of endlessly boosting vocal highs.',
      },
      {
        title: 'Use Dynamic Bands for Problem Resonances',
        detail:
          'Set a narrow bell on whistling vocal frequencies (e.g., 3.4 kHz) in Dynamic mode so it only compresses when the singer belts — preserving natural warmth during soft verses.',
      },
      {
        title: 'Listen In Context — Never Solo Forever',
        detail:
          'A guitar that sounds thin soloed often locks perfectly inside a full rock or pop mix. Always make final EQ trims with the whole band playing.',
      },
    ],
    gear: [
      {
        name: 'FabFilter Pro-Q 3 / Pro-Q 4',
        purpose: 'Gold-standard dynamic, Mid/Side, and spectral masking EQ',
        priceRange: '€169 – €179',
        retailers: [PLUGIN_BOUTIQUE('FabFilter Pro-Q'), THOMANN('FabFilter Pro-Q')],
      },
      {
        name: 'Tokyo Dawn TDR Nova (Free / GE)',
        purpose: 'Transparent 4-band parallel dynamic EQ for tight budgets',
        priceRange: '€0 – €50',
        retailers: [PLUGIN_BOUTIQUE('TDR Nova')],
      },
    ],
    studioTip:
      'If you find yourself boosting more than +4 dB with a sharp EQ band, pause — the issue is almost always arrangement crowding or a bad recording take.',
  },
  {
    id: 'compression-mastery',
    number: '15',
    title: 'Compression Mastery: VCA, FET & Opto Serial Chains',
    subtitle: 'Dial attack, release, ratio, and BPM-synced pumping with surgical control.',
    category: 'Mixing',
    difficulty: 'Intermediate',
    difficultyScore: 4,
    estimatedTime: '60 min',
    budgetRange: '€0 – €200',
    coverUrl: '/assets/backstage/vinyl_controlroom.jpg',
    aspect: 'aspect-[4/3]',
    mentorHint: 'Kenji',
    summary:
      'Compression controls both dynamic range and punch energy. Learn why studios pair a fast 1176 FET catching sharp peaks with a smooth optical LA-2A leveling emotion — plus the exact BPM formula for release timing.',
    prerequisites: [
      'Stock compressor plus optional FET/Opto plugin emulations',
      'Confidence hearing transient attack snap',
    ],
    technicalSpecs: [
      { label: 'Vocal Serial Chain', value: 'FET (3 dB) → Opto (3 dB)' },
      { label: 'Punchy Drum Bus', value: '30 ms Atk / Auto Rel (4:1)' },
      { label: 'BPM Quarter-Note ms', value: '60,000 ÷ Song BPM' },
      { label: 'Parallel NY Crush', value: '10:1+, 10–15 dB GR blended' },
    ],
    steps: [
      {
        title: 'Choose Attack Based on Transient Intent',
        detail:
          'Fast attack (0.2–3 ms) pins sharp vocal spikes back and softens close snare cracks. Slow attack (20–40 ms) lets the initial wooden stick snap pass through for maximum punch.',
      },
      {
        title: 'Calculate Release Time From Your Song Tempo',
        detail:
          'Divide 60,000 by BPM to find a quarter note in ms (e.g., 120 BPM = 500 ms; eighth note = 250 ms). Setting release near an eighth or sixteenth lets gain recover musically on the beat.',
      },
      {
        title: 'Pair Two Gentle Compressors Instead of One Heavy Unit',
        detail:
          'On lead vocals, let an 1176-style FET shave 2–3 dB off loud consonants fast, then feed it into an optical LA-2A doing 2–3 dB smooth leveling for thick radio intimacy.',
      },
      {
        title: 'Add Parallel Compression for Energy Without Flattening',
        detail:
          'Send your drum bus to an aux track smashed by 10–15 dB GR (high ratio, fast attack) and tuck it gently underneath the dynamic dry drums until energy blooms.',
      },
    ],
    gear: [
      {
        name: 'Universal Audio 1176 / Teletronix LA-2A Collection',
        purpose: 'Iconic studio serial vocal & drum compression plugins',
        priceRange: '€99 – €199',
        retailers: [PLUGIN_BOUTIQUE('LA-2A'), PLUGIN_BOUTIQUE('1176')],
      },
      {
        name: 'SSL Bus Compressor 2',
        purpose: 'Classic 4:1 VCA mix-bus & drum-bus glue compressor',
        priceRange: '€179 – €199',
        retailers: [PLUGIN_BOUTIQUE('SSL Bus Compressor')],
      },
    ],
    studioTip:
      'Close your eyes when adjusting Attack and Release — watch the meter last. Your ears will instantly feel when the groove starts breathing with the snare.',
  },
  {
    id: 'reverb-delay-stereo-width',
    number: '16',
    title: 'Reverb, Delay & Stereo Width Without Washing Out Your Mix',
    subtitle: 'Use the Abbey Road EQ trick, pre-delay timing, and mono checks for 3D depth.',
    category: 'Mixing',
    difficulty: 'Intermediate',
    difficultyScore: 3,
    estimatedTime: '45 min',
    budgetRange: '€0 – €100',
    coverUrl: '/assets/backstage/studio_live.jpg',
    aspect: 'aspect-[4/5]',
    mentorHint: 'Maya',
    summary:
      'Sloppy reverb turns crisp mixes into blurry soup. Placing filtered delays and short rooms on dedicated FX return buses gives vocals Hollywood size while keeping lyrics razor clear upfront.',
    prerequisites: [
      'Ability to create Aux / Return Send tracks in your DAW',
    ],
    technicalSpecs: [
      { label: 'Abbey Road HPF / LPF', value: 'Cut < 550 Hz & > 8 kHz' },
      { label: 'Vocal Pre-Delay', value: '20 – 45 ms gap' },
      { label: 'Sync Delay Favorite', value: '1/8 dotted or 1/4 note' },
      { label: 'Slapback Rock Vocal', value: '85 – 120 ms, 1 repeat' },
    ],
    steps: [
      {
        title: 'Route Reverbs & Delays Strictly on Send Buses',
        detail:
          'Keep FX return tracks 100% Wet. Sharing one short Room bus and one Plate bus across multiple tracks glues the whole band inside the same believable physical space.',
      },
      {
        title: 'Apply the Abbey Road Reverb EQ Trick',
        detail:
          'Insert an EQ directly before or after your reverb return: high-pass at 500–600 Hz to clear low-mid mud and low-pass around 7–9 kHz to keep sibilance dry and forward.',
      },
      {
        title: 'Dial Pre-Delay to Separate Dry Vocal From Tail',
        detail:
          'Adding 25–45 ms of pre-delay lets the singer’s initial consonant hit right in front of the listener’s face before the lush reverb hall blooms cleanly behind them.',
      },
      {
        title: 'Sidechain Reverb Returns to the Lead Vocal',
        detail:
          'Duck the reverb bus by 2–4 dB whenever the singer is actively singing, letting tails swell dramatically inside natural breath gaps between lines.',
      },
    ],
    gear: [
      {
        name: 'Valhalla VintageVerb',
        purpose: 'Iconic 70s/80s studio plates, rooms & lush concert halls',
        priceRange: '€45 – €50',
        retailers: [PLUGIN_BOUTIQUE('Valhalla'), THOMANN('reverb plugin')],
      },
      {
        name: 'Soundtoys EchoBoy',
        purpose: 'Musical tape, analog & ping-pong stereo delay engine',
        priceRange: '€99 – €179',
        retailers: [PLUGIN_BOUTIQUE('EchoBoy')],
      },
    ],
    studioTip:
      'Turn your reverb down until you think you barely hear it — then mute the return. If the track suddenly feels dry and lifeless, you hit the exact sweet spot.',
  },

  // ─── 5. MASTERING & RELEASE ──────────────────────────────────────────────
  {
    id: 'mastering-chain-order',
    number: '17',
    title: 'Mastering Chain Order & Reference Track Matching',
    subtitle: 'Final tonal polish, gentle bus glue, soft clipping, and gain-matched A/B checks.',
    category: 'Mastering & Release',
    difficulty: 'Advanced',
    difficultyScore: 4,
    estimatedTime: '60 min',
    budgetRange: '€99 – €350',
    coverUrl: '/assets/news/news_vinyl_deck.jpg',
    aspect: 'aspect-[4/3]',
    mentorHint: 'Troy',
    summary:
      'Mastering is subtle micro-surgery — never dramatic rescue. Follow a clean signal path from corrective EQ to gentle glue, saturation/soft clipping, stereo balance, and transparent limiting while referencing pro tracks at equal volume.',
    prerequisites: [
      'A finalized stereo mixdown WAV peaking around -6 dBFS',
      '2–3 commercial reference tracks in the same genre',
    ],
    technicalSpecs: [
      { label: 'Corrective EQ Moves', value: '±0.5 to ±1.5 dB max' },
      { label: 'Glue Compression GR', value: '0.8 – 1.8 dB peak' },
      { label: 'Soft Clip Trim', value: '1 – 2 dB transient peaks' },
      { label: 'Limiter Ceiling', value: '-1.0 dBTP (True Peak)' },
    ],
    steps: [
      {
        title: 'Place Reference Tracks at Matched LUFS Loudness',
        detail:
          'Never compare a -16 LUFS mix against a loud -8 LUFS retail master. Turn the reference track down to match your mix loudness so tonal differences stand out honestly.',
      },
      {
        title: 'Use Subtle Mid/Side EQ Polish',
        detail:
          'Clean extreme sub rumble under 25–30 Hz on the Side channel (keeps vinyl and clubs focused) and add a gentle +0.5 dB air shelf above 12 kHz if the master sounds veiled.',
      },
      {
        title: 'Shave Fast Peaks With a Soft Clipper Before Limiting',
        detail:
          'Letting a soft clipper catch 1–1.5 dB of ultra-fast snare peaks keeps your final brickwall limiter sounding cleaner, punchier, and noticeably louder without pumping.',
      },
      {
        title: 'Rest Ears 24 Hours Before Printing Final Master',
        detail:
          'Check your print across headphones, studio monitors, car stereo, and phone speaker at low volume — tonal flaws jump out immediately at whisper loudness.',
      },
    ],
    gear: [
      {
        name: 'iZotope Ozone Elements / Standard',
        purpose: 'Complete mastering EQ, imager, dynamics & maximizer suite',
        priceRange: '€55 – €199',
        retailers: [PLUGIN_BOUTIQUE('iZotope Ozone'), THOMANN('iZotope Ozone')],
      },
      {
        name: 'FabFilter Pro-L 2',
        purpose: 'Transparent oversampled True Peak mastering limiter',
        priceRange: '€169 – €179',
        retailers: [PLUGIN_BOUTIQUE('FabFilter Pro-L 2'), THOMANN('FabFilter Pro-L 2')],
      },
    ],
    studioTip:
      'If a mastering adjustment exceeds 2–3 dB, open the mix session and solve it there — great masters preserve 95% of the mix engineer’s emotion.',
  },
  {
    id: 'lufs-true-peak-streaming',
    number: '18',
    title: 'LUFS, True Peak & Streaming Normalization Explained',
    subtitle: 'Hit competitive loudness for Spotify, Apple Music, and YouTube without crushing punch.',
    category: 'Mastering & Release',
    difficulty: 'Intermediate',
    difficultyScore: 3,
    estimatedTime: '35 min',
    budgetRange: '€0 – €50',
    coverUrl: '/assets/aistudio/Maya_Youtube_for_06adae5b.png',
    aspect: 'aspect-[4/5]',
    mentorHint: 'Maya',
    summary:
      'Streaming platforms measure integrated loudness in LUFS and automatically turn overly loud masters down. Understanding True Peak ceilings prevents nasty AAC/MP3 distortion after upload.',
    prerequisites: [
      'A loudness meter capable of Integrated LUFS and dBTP readings',
    ],
    technicalSpecs: [
      { label: 'Spotify Target', value: '-14 LUFS integrated' },
      { label: 'Apple Music Target', value: '-16 LUFS integrated' },
      { label: 'Modern Pop/EDM Real', value: '-10 to -8.5 LUFS (clean)' },
      { label: 'Safe True Peak Limit', value: '-1.0 dBTP (or -1.5 dBTP)' },
    ],
    steps: [
      {
        title: 'Target Musical Dynamics Over Blind Numbers',
        detail:
          'You do NOT have to force club EDM to -14 LUFS — aim for clean, competitive energy (-9 to -11 LUFS short-term chorus) that preserves punch when normalized down.',
      },
      {
        title: 'Enable 4× Oversampling & True Peak Limiting',
        detail:
          'Digital samples sit between analog waveform peaks. Enabling True Peak (-1.0 dBTP) stops lossy encoders (Spotify Ogg, Apple AAC) from clipping during transcoding.',
      },
      {
        title: 'Measure Short-Term Chorus vs Integrated Song LUFS',
        detail:
          'Long ambient intros skew Integrated LUFS artificially quiet. Watch Short-Term LUFS during the loudest chorus drop to judge real perceived volume.',
      },
      {
        title: 'Check Loudness Penalty Preview Before Release',
        detail:
          'Audition your master with automatic gain compensation enabled so you hear exactly how it stacks against other artists on a streaming playlist.',
      },
    ],
    gear: [
      {
        name: 'Youlean Loudness Meter 2 Pro',
        purpose: 'Export PDF loudness reports & verify platform presets',
        priceRange: '€0 – €47',
        retailers: [PLUGIN_BOUTIQUE('Youlean')],
      },
      {
        name: 'Mastering The Mix LEVELS',
        purpose: 'Instant visual check for headroom, stereo field & True Peaks',
        priceRange: '€59 – €69',
        retailers: [PLUGIN_BOUTIQUE('Mastering The Mix LEVELS')],
      },
    ],
    studioTip:
      'Acoustic ballads sound twice as emotional at -13 LUFS with wide dynamic contrast than squashed flat to -7 LUFS.',
  },
  {
    id: 'sidechain-kick-bass-phase',
    number: '19',
    title: 'Sidechain Compression & Kick-Bass Sub Ducking',
    subtitle: 'Carve effortless club punch using lookahead, multiband sub ducking, and envelope shapers.',
    category: 'Mastering & Release',
    difficulty: 'Advanced',
    difficultyScore: 4,
    estimatedTime: '45 min',
    budgetRange: '€0 – €90',
    coverUrl: '/assets/aistudio/Maya_bass_070dcf36.png',
    aspect: 'aspect-[4/3]',
    mentorHint: 'Kenji',
    summary:
      'Kick and sub-bass share the exact same 45–95 Hz turf. Classic full-band compressor pumping works great for house music, while surgical multiband sub ducking (<120 Hz) keeps hip-hop and pop basses massive yet crystal clear.',
    prerequisites: [
      'A track where kick and bass overlap rhythmically',
      'Sidechain-capable EQ, compressor, or volume-shaper plugin',
    ],
    technicalSpecs: [
      { label: 'Multiband Split', value: 'Below 110 – 130 Hz only' },
      { label: 'Ducking Depth', value: '-3 to -6 dB (tight pop/hip-hop)' },
      { label: 'Attack / Lookahead', value: '1 – 4 ms lookahead' },
      { label: 'Recovery Release', value: '60 – 140 ms (match kick tail)' },
    ],
    steps: [
      {
        title: 'Choose Sub-Only Ducking for Invisible Tightness',
        detail:
          'Insert a dynamic EQ on your Bass triggered externally by the Kick drum. Duck ONLY the bass frequencies between 45–110 Hz so upper bass grit stays steady and solid.',
      },
      {
        title: 'Match Release Duration to the Actual Kick Decay',
        detail:
          'Measure how long the kick fundamental rings (often 80–160 ms). Set ducking recovery right after that tail ends so there is never an awkward energy gap between hits.',
      },
      {
        title: 'Switch to MIDI-Triggered Volume Shapers for EDM',
        detail:
          'Volume-shaping plugins (ShaperBox / LFO Tool) draw pixel-exact silence curves with zero compressor distortion or threshold lag — ideal for 4-on-the-floor drops.',
      },
      {
        title: 'Double-Check Mono Correlation & Sub Peaks',
        detail:
          'Watch your master peak meter while muting and unmuting the sidechain — clean ducking typically reclaims 1.5–3 dB of free headroom instantly.',
      },
    ],
    gear: [
      {
        name: 'Cableguys ShaperBox 3 (VolumeShaper)',
        purpose: 'Frame-accurate visual sidechain ducking triggered by audio or MIDI',
        priceRange: '€39 – €99',
        retailers: [PLUGIN_BOUTIQUE('ShaperBox')],
      },
      {
        name: 'Trackspacer 2.5 (Wavesfactory)',
        purpose: '32-band dynamic spectral ducking triggered by kick or vocal',
        priceRange: '€59 – €69',
        retailers: [PLUGIN_BOUTIQUE('Trackspacer')],
      },
    ],
    studioTip:
      'Use Trackspacer subtly (8–14%) on thick instrumental buses triggered by the lead vocal — it carves microscopic space only for the exact syllables the singer hits.',
  },
  {
    id: 'exporting-stems-release-prep',
    number: '20',
    title: 'Exporting Stems, Mixdown Checklists & Distribution Prep',
    subtitle: 'Print clean 24-bit WAV masters, TPDF dither, TV/sync stems, and release metadata.',
    category: 'Mastering & Release',
    difficulty: 'Beginner',
    difficultyScore: 2,
    estimatedTime: '30 min',
    budgetRange: '€0 – €25/yr distributor',
    coverUrl: '/assets/news/news_live_stage.jpg',
    aspect: 'aspect-[16/10]',
    mentorHint: 'Lily',
    summary:
      'Never finish a studio session with only one MP3 bounce. Archiving clean masters, performance instrumentals, acapellas, and TV mixes future-proofs your track for sync licensing, live shows, and remixes.',
    prerequisites: [
      'Approved final master session with clear start/end markers',
      'Clean 3000 × 3000 px JPG/PNG cover artwork',
    ],
    technicalSpecs: [
      { label: 'Streaming Master', value: 'WAV 24-bit / 48 kHz' },
      { label: 'CD / Legacy WAV', value: '16-bit / 44.1 kHz + TPDF dither' },
      { label: 'Artwork Format', value: '3000 × 3000 px RGB (no text blur)' },
      { label: 'Tail Buffer', value: '1–2 sec silence past reverb fade' },
    ],
    steps: [
      {
        title: 'Export the 4 Essential Release Deliverables',
        detail:
          'Always bounce: (1) Full Master, (2) Instrumental (live shows & sync), (3) Performance Mix (lead muted, backing vocals kept), and (4) Acapella.',
      },
      {
        title: 'Add Only 1 Pass of Dither When Dropping Bit Depth',
        detail:
          'Keep digital archives at 24-bit with NO dither. Only enable triangular (TPDF) dither once during the very final export step down to 16-bit WAV.',
      },
      {
        title: 'Confirm Zero Clipped Tails or Cutoff Breaths',
        detail:
          'Place the end locator 2 full seconds after the final reverb echo fades to absolute silence, and listen through the entire exported WAV file top-to-bottom without multitasking.',
      },
      {
        title: 'Log BPM, Key, Credits & ISRC Codes',
        detail:
          'Store exact BPM, musical key, songwriter splits, producer credits, and assigned ISRC code in a simple text sheet inside your release folder before uploading to distributors.',
      },
    ],
    gear: [
      {
        name: 'Samsung T7 Shield Portable SSD (1 TB)',
        purpose: 'Fast rugged backup drive for stems, DAW sessions & sample libraries',
        priceRange: '€99 – €129',
        retailers: [THOMANN('external SSD'), BAX('SSD')],
      },
      {
        name: 'Beyerdynamic DT 770 Pro (80 Ohm)',
        purpose: 'Reliable final QC check headphones for hearing ticks, clicks & fade noise',
        priceRange: '€135 – €155',
        retailers: [THOMANN('DT 770 Pro 80'), FOURSOUND('DT 770 Pro'), GEAR4MUSIC('DT 770 Pro')],
      },
    ],
    studioTip:
      'Follow the 3-2-1 backup rule for every finished project: 3 copies, 2 different drives, and 1 copy synced off-site in cloud storage.',
  },
];
