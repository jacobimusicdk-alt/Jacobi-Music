import {
  createId,
  db,
  ensureUniquePostSlug,
  getAllHosts,
  getAllPosts,
  getAllShows,
  getAllTracks,
} from './db.ts';
import type {
  PostCategory,
  PostChannel,
  PostMatrixPillar,
  PostMatrixPillarId,
  PostMatrixStats,
  StudioPost,
} from '../src/types/studio.ts';

interface PillarSpec {
  id: PostMatrixPillarId;
  label: string;
  description: string;
  categories: PostCategory[];
  target: number;
}

export const MATRIX_PILLARS: PillarSpec[] = [
  {
    id: 'news_chart',
    label: 'News & Chart',
    description: '25% authority — Top 100 movers, breaking releases & industry flashes',
    categories: ['News', 'Chart'],
    target: 25,
  },
  {
    id: 'artist_broadcast',
    label: 'Artists & Broadcast',
    description: '50% editorial value — spotlights, sessions, show promos & host picks',
    categories: ['Artist', 'Broadcast'],
    target: 50,
  },
  {
    id: 'social_studio',
    label: 'Social & Studio',
    description: '25% community — polls, Q&As, listener shoutouts & behind-the-scenes',
    categories: ['Social', 'Studio'],
    target: 25,
  },
];

function nowIso(): string {
  return new Date().toISOString();
}

export function getPostMatrixStats(): PostMatrixStats {
  const allPosts = getAllPosts({ limit: 500 });
  const pillars: PostMatrixPillar[] = MATRIX_PILLARS.map((spec) => {
    const matching = allPosts.filter((p) => spec.categories.includes(p.category));
    const published = matching.filter((p) => p.status === 'published').length;
    const scheduled = matching.filter((p) => p.status === 'scheduled').length;
    const draft = matching.filter((p) => p.status === 'draft').length;
    return {
      id: spec.id,
      label: spec.label,
      description: spec.description,
      categories: spec.categories,
      target: spec.target,
      count: matching.length,
      published,
      scheduled,
      draft,
      percent: Math.round((matching.length / spec.target) * 100),
    };
  });

  const relevant = allPosts.filter((p) => p.status !== 'archived');
  return {
    total: relevant.length,
    target: 100,
    published: relevant.filter((p) => p.status === 'published').length,
    scheduled: relevant.filter((p) => p.status === 'scheduled').length,
    draft: relevant.filter((p) => p.status === 'draft').length,
    pillars,
  };
}

interface GeneratedPostSeed {
  title: string;
  excerpt: string;
  body: string;
  category: PostCategory;
  channels: PostChannel[];
  hostId: string | null;
  showId: string | null;
  coverUrl: string;
}

function buildNewsChartSeeds(
  tracks: ReturnType<typeof getAllTracks>,
  hosts: ReturnType<typeof getAllHosts>,
  showId: string | null
): GeneratedPostSeed[] {
  const templates: Array<{ cat: PostCategory; channels: PostChannel[]; title: (a: string, t: string, g: string, n: number) => string; excerpt: (a: string, t: string, g: string) => string; body: (a: string, t: string, g: string) => string }> = [
    {
      cat: 'Chart',
      channels: ['web', 'instagram', 'discord'],
      title: (a, t, _g, n) => `Top 100 Mover #${n}: "${t}" by ${a}`,
      excerpt: (a, t, g) => `${a}'s ${g} single "${t}" is climbing fast in listener votes this week.`,
      body: (a, t, g) =>
        `"${t}" by ${a} keeps building momentum on the Jacobi Music TV Top 100. Fans in the ${g} lane have pushed it into a spotlight slot for tonight's live rundown.\n\nCast your vote on the Chart page to keep it rising before the weekly rollover.`,
    },
    {
      cat: 'News',
      channels: ['web', 'newsletter', 'discord'],
      title: (a, t, g) => `Industry Pulse: Why ${g} listeners are discovering ${a}`,
      excerpt: (a, t, g) => `From late-night radio spins to live sessions, "${t}" captures the new ${g} wave.`,
      body: (a, t, g) =>
        `Independent ${g} releases are seeing stronger replay rates this quarter, and ${a} is right at the center of the conversation with "${t}".\n\nOur newsroom is tracking how live studio premieres translate directly into chart momentum.`,
    },
    {
      cat: 'Chart',
      channels: ['web', 'tiktok', 'instagram'],
      title: (_a, t, g, n) => `Genre Watch (${g}): ${t} leads round ${n}`,
      excerpt: (a, t, g) => `Inside the numbers behind "${t}" by ${a} in the ${g} rankings.`,
      body: (a, t, g) =>
        `Every verified listener gets one vote per track, making the ${g} leaderboard a pure snapshot of fan passion. "${t}" by ${a} continues to hold strong attention across sessions.\n\nCheck the full Top 100 breakdown and open the track page for its week-by-week history.`,
    },
    {
      cat: 'News',
      channels: ['web', 'instagram'],
      title: (a, t) => `Release Radar: Fresh spin alert for "${t}"`,
      excerpt: (a, t, g) => `Studio A adds ${a}'s ${g} cut "${t}" to the headline rotation.`,
      body: (a, t, g) =>
        `Fresh out of the release queue: "${t}" from ${a} brings crisp ${g} production tailored for our live broadcast wall.\n\nTune in during the evening show for full host commentary and live viewer chat.`,
    },
  ];

  const seeds: GeneratedPostSeed[] = [];
  for (let i = 0; i < 28; i++) {
    const tr = tracks[i % Math.max(tracks.length, 1)];
    const host = hosts[i % Math.max(hosts.length, 1)];
    const tpl = templates[i % templates.length];
    const artist = tr?.artist ?? 'Studio Artist';
    const title = tr?.title ?? `Session Track ${i + 1}`;
    const genre = tr?.genre ?? 'Indie Pop';
    seeds.push({
      title: tpl.title(artist, title, genre, i + 1),
      excerpt: tpl.excerpt(artist, title, genre),
      body: tpl.body(artist, title, genre),
      category: tpl.cat,
      channels: tpl.channels,
      hostId: host?.id ?? null,
      showId,
      coverUrl: tr?.cover_url ?? '',
    });
  }
  return seeds;
}

function buildArtistBroadcastSeeds(
  tracks: ReturnType<typeof getAllTracks>,
  hosts: ReturnType<typeof getAllHosts>,
  showId: string | null,
  showTitle: string
): GeneratedPostSeed[] {
  const angles: Array<{
    cat: PostCategory;
    channels: PostChannel[];
    title: (a: string, t: string, h: string, n: number) => string;
    excerpt: (a: string, t: string, h: string, g: string) => string;
    body: (a: string, t: string, h: string, g: string, st: string) => string;
  }> = [
    {
      cat: 'Artist',
      channels: ['web', 'instagram', 'youtube'],
      title: (a, t) => `Artist Spotlight: ${a} on making "${t}"`,
      excerpt: (a, t, _h, g) => `Inside the songwriting, textures, and late-night takes behind ${a}'s ${g} standout "${t}".`,
      body: (a, t, h, g) =>
        `${h} sits down with the story behind "${t}" — exploring how ${a} shaped the groove, vocal phrasing, and dynamic build that defines this ${g} release.\n\nListen to the full track in the studio player and tell us your favorite moment in live chat.`,
    },
    {
      cat: 'Broadcast',
      channels: ['web', 'youtube', 'discord'],
      title: (a, t, h) => `On-Air Replay: ${h} introduces "${t}" by ${a}`,
      excerpt: (a, t, h) => `Revisit one of the standout segments from ${h} featuring ${a}'s "${t}".`,
      body: (a, t, h, g, st) =>
        `Featured during ${st}, ${h} queued up "${t}" by ${a} with a full on-air breakdown of what makes its ${g} arrangement shine on studio monitors.\n\nCatch the next live broadcast straight from Studio A.`,
    },
    {
      cat: 'Artist',
      channels: ['web', 'tiktok', 'instagram'],
      title: (a, _t, _h, n) => `Studio Session #${n}: ${a} uncut`,
      excerpt: (a, t, _h, g) => `Raw live-room energy from ${a} showcasing the heart of "${t}" (${g}).`,
      body: (a, t, h, g) =>
        `Stripped back to the essentials, ${a} proves why "${t}" hits just as hard with minimal layers. Hosted by ${h}, this ${g} session highlights pure musicianship.\n\nShare this clip with a friend who loves discovering real studio performances.`,
    },
    {
      cat: 'Broadcast',
      channels: ['web', 'newsletter', 'instagram'],
      title: (_a, t, h, n) => `Show Rundown #${n}: Tonight's pick is "${t}"`,
      excerpt: (a, t, h) => `${h} builds the evening arc around "${t}" by ${a}.`,
      body: (a, t, h, g, st) =>
        `Every episode of ${st} tells a musical story from opening intro to closing sign-off. For this rundown, ${h} places "${t}" by ${a} as the centerpiece ${g} moment.\n\nJoin live and drop your track requests in chat.`,
    },
    {
      cat: 'Artist',
      channels: ['web', 'instagram'],
      title: (a, t) => `First Listen Notes: Decoding "${t}"`,
      excerpt: (a, t, _h, g) => `Three production details you might have missed in ${a}'s ${g} gem "${t}".`,
      body: (a, t, h, g) =>
        `From subtle stereo ambience to the transition into the chorus, "${t}" rewards repeat listens. ${h} breaks down three sonic highlights from ${a}'s ${g} catalog.\n\nHead to the track page to check its current Top 100 rank.`,
    },
  ];

  const seeds: GeneratedPostSeed[] = [];
  for (let i = 0; i < 55; i++) {
    const tr = tracks[i % Math.max(tracks.length, 1)];
    const host = hosts[(i + 1) % Math.max(hosts.length, 1)];
    const angle = angles[i % angles.length];
    const artist = tr?.artist ?? 'Jacobi Artist';
    const title = tr?.title ?? `Live Session ${i + 1}`;
    const genre = tr?.genre ?? 'Pop';
    const hostName = host?.name ?? 'Studio Host';
    seeds.push({
      title: angle.title(artist, title, hostName, i + 1),
      excerpt: angle.excerpt(artist, title, hostName, genre),
      body: angle.body(artist, title, hostName, genre, showTitle),
      category: angle.cat,
      channels: angle.channels,
      hostId: host?.id ?? null,
      showId,
      coverUrl: tr?.cover_url ?? '',
    });
  }
  return seeds;
}

function buildSocialStudioSeeds(
  tracks: ReturnType<typeof getAllTracks>,
  hosts: ReturnType<typeof getAllHosts>,
  showId: string | null
): GeneratedPostSeed[] {
  const formats: Array<{
    cat: PostCategory;
    channels: PostChannel[];
    title: (a: string, t: string, h: string, n: number) => string;
    excerpt: (a: string, t: string, h: string) => string;
    body: (a: string, t: string, h: string) => string;
  }> = [
    {
      cat: 'Social',
      channels: ['web', 'instagram', 'tiktok', 'discord'],
      title: (a, t, _h, n) => `Listener Poll #${n}: Should "${t}" headline Friday?`,
      excerpt: (a, t) => `Vote yes or drop another request for ${a}'s "${t}" in the live chat!`,
      body: (a, t, h) =>
        `${h} wants the studio community to decide! Should we open Friday's evening broadcast with "${t}" by ${a}, or save it for the peak chart slot?\n\nDrop your vote in live chat or on the Top 100 chart page.`,
    },
    {
      cat: 'Studio',
      channels: ['web', 'instagram'],
      title: (_a, _t, h, n) => `Inside Studio A #${n}: Soundcheck with ${h}`,
      excerpt: (_a, t, h) => `Quick desk check and lighting prep with ${h} before rolling "${t}".`,
      body: (a, t, h) =>
        `Ten minutes to air: faders checked, LED wall synced, and ${h} is rehearsing the intro into "${t}" by ${a}.\n\nThat's the magic of live virtual television — fast, warm, and built around real music.`,
    },
    {
      cat: 'Social',
      channels: ['web', 'discord', 'tiktok'],
      title: (_a, t, _h, n) => `Fan Shoutout #${n}: Top reactions to "${t}"`,
      excerpt: (a, t) => `Thank you to everyone cheering for ${a}'s "${t}" in live chat!`,
      body: (a, t, h) =>
        `The live reactions kept rolling in while "${t}" by ${a} spun on air. ${h} collected the best community vibes to kick off our next show.\n\nKeep reacting during the stream — you might spot your shoutout on the feed.`,
    },
    {
      cat: 'Studio',
      channels: ['web', 'newsletter', 'discord'],
      title: (_a, _t, h, n) => `Crew Note #${n}: ${h}'s 3-track warm-up list`,
      excerpt: (a, t, h) => `${h} shares what's playing in the headphones before going live — starting with "${t}".`,
      body: (a, t, h) =>
        `Before every broadcast, the crew shares a quick energy reset. Today ${h} kicks off the room with "${t}" by ${a} for instant focus and warmth.\n\nWhat track gets you ready for the weekend? Tell us in chat.`,
    },
  ];

  const seeds: GeneratedPostSeed[] = [];
  for (let i = 0; i < 28; i++) {
    const tr = tracks[(i + 2) % Math.max(tracks.length, 1)];
    const host = hosts[(i + 3) % Math.max(hosts.length, 1)];
    const fmt = formats[i % formats.length];
    const artist = tr?.artist ?? 'Jacobi Crew';
    const title = tr?.title ?? `Studio Mix ${i + 1}`;
    const hostName = host?.name ?? 'Studio Crew';
    seeds.push({
      title: fmt.title(artist, title, hostName, i + 1),
      excerpt: fmt.excerpt(artist, title, hostName),
      body: fmt.body(artist, title, hostName),
      category: fmt.cat,
      channels: fmt.channels,
      hostId: host?.id ?? null,
      showId,
      coverUrl: tr?.cover_url ?? '',
    });
  }
  return seeds;
}

export function setupPostMatrix255025(): { created: number; stats: PostMatrixStats } {
  const tracks = getAllTracks();
  const hosts = getAllHosts();
  const shows = getAllShows();
  const showId = shows[0]?.id ?? null;
  const showTitle = shows[0]?.title ?? 'Jacobi Music TV';

  const currentStats = getPostMatrixStats();
  const existingTitles = new Set(
    getAllPosts({ limit: 500 }).map((p) => p.title.trim().toLowerCase())
  );

  const pools: Record<PostMatrixPillarId, GeneratedPostSeed[]> = {
    news_chart: buildNewsChartSeeds(tracks, hosts, showId),
    artist_broadcast: buildArtistBroadcastSeeds(tracks, hosts, showId, showTitle),
    social_studio: buildSocialStudioSeeds(tracks, hosts, showId),
  };

  const insertStmt = db.prepare(`
    INSERT INTO posts (
      id, title, slug, excerpt, body, category, channels, status,
      host_id, show_id, cover_url, external_source, source_url, scheduled_for, published_at,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'matrix_25_50_25', '', ?, NULL, ?, ?)
  `);

  const ts = nowIso();
  const baseScheduleMs = Date.now() + 3 * 60 * 60 * 1000; // Start scheduling 3h from now
  let created = 0;

  const tx = db.transaction(() => {
    // Track how many scheduled slots we assign across the pillars (first 24 become scheduled, rest draft)
    let scheduledCounter = 0;

    for (const pillar of currentStats.pillars) {
      const needed = Math.max(0, pillar.target - pillar.count);
      if (needed === 0) continue;

      const candidates = pools[pillar.id];
      let addedForPillar = 0;

      for (let i = 0; i < candidates.length && addedForPillar < needed; i++) {
        const seed = candidates[i];
        const key = seed.title.trim().toLowerCase();
        if (existingTitles.has(key)) continue;
        existingTitles.add(key);

        // Stagger initial batch as scheduled posts (8 per pillar = 24 scheduled total)
        const shouldSchedule = scheduledCounter < 24 && addedForPillar < 8;
        const status = shouldSchedule ? 'scheduled' : 'draft';
        const scheduledFor = shouldSchedule
          ? new Date(baseScheduleMs + scheduledCounter * 6 * 60 * 60 * 1000).toISOString()
          : null;
        if (shouldSchedule) scheduledCounter += 1;

        const id = createId('post');
        const slug = ensureUniquePostSlug(seed.title);

        insertStmt.run(
          id,
          seed.title.slice(0, 160),
          slug,
          seed.excerpt.slice(0, 400),
          seed.body.slice(0, 20000),
          seed.category,
          JSON.stringify(seed.channels),
          status,
          seed.hostId,
          seed.showId,
          seed.coverUrl,
          scheduledFor,
          ts,
          ts
        );

        addedForPillar += 1;
        created += 1;
      }
    }
  });

  tx();

  return { created, stats: getPostMatrixStats() };
}

/**
 * Schedules all draft posts into a balanced 1:2:1 (25% / 50% / 25%) publishing cadence.
 */
export function scheduleMatrixDrafts(options?: { postsPerDay?: number }): {
  scheduledCount: number;
  stats: PostMatrixStats;
} {
  const postsPerDay = Math.min(Math.max(Number(options?.postsPerDay ?? 2) || 2, 1), 6);
  const intervalHours = Math.max(2, Math.floor(24 / postsPerDay));

  const drafts = getAllPosts({ status: 'draft', limit: 300 });
  const nc = drafts.filter((p) => p.category === 'News' || p.category === 'Chart');
  const ab = drafts.filter((p) => p.category === 'Artist' || p.category === 'Broadcast');
  const ss = drafts.filter((p) => p.category === 'Social' || p.category === 'Studio');

  // Rotate strictly in 25 / 50 / 25 order: 1 News/Chart, 2 Artist/Broadcast, 1 Social/Studio
  const ordered: StudioPost[] = [];
  let guard = 0;
  while ((nc.length > 0 || ab.length > 0 || ss.length > 0) && guard < 400) {
    guard += 1;
    if (nc.length > 0) ordered.push(nc.shift()!);
    if (ab.length > 0) ordered.push(ab.shift()!);
    if (ab.length > 0) ordered.push(ab.shift()!);
    if (ss.length > 0) ordered.push(ss.shift()!);
  }

  const updateStmt = db.prepare(
    "UPDATE posts SET status = 'scheduled', scheduled_for = ?, updated_at = ? WHERE id = ? AND status = 'draft'"
  );

  // Start after the latest currently scheduled post (or 2h from now)
  const latestRow = db
    .prepare("SELECT MAX(scheduled_for) AS latest FROM posts WHERE status = 'scheduled'")
    .get() as { latest: string | null };
  const latestMs = latestRow?.latest ? new Date(latestRow.latest).getTime() : 0;
  const startMs = Math.max(Date.now() + 2 * 60 * 60 * 1000, latestMs + intervalHours * 60 * 60 * 1000);
  const ts = nowIso();

  let scheduledCount = 0;
  const tx = db.transaction(() => {
    ordered.forEach((post, idx) => {
      const slotIso = new Date(startMs + idx * intervalHours * 60 * 60 * 1000).toISOString();
      const info = updateStmt.run(slotIso, ts, post.id);
      if (info.changes > 0) scheduledCount += 1;
    });
  });

  tx();

  return { scheduledCount, stats: getPostMatrixStats() };
}
