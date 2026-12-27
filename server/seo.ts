import type { Request } from 'express';
import { getChartSnapshot, getTrackDetailBySlug } from './chart.ts';
import { getAllHosts, getAllPosts, getHostBySlug, getPostBySlug } from './db.ts';

interface SeoPayload {
  title: string;
  description: string;
  keywords?: string;
  canonicalUrl: string;
  ogType: 'website' | 'music.song' | 'article' | 'profile';
  ogImage?: string;
  jsonLd?: Record<string, unknown>;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function serializeJsonLd(data: Record<string, unknown>): string {
  // Neutralize script-closing sequences and Unicode line separators
  return JSON.stringify(data)
    .replaceAll('<', '\\u003c')
    .replaceAll('>', '\\u003e')
    .replaceAll('&', '\\u0026')
    .replaceAll('\u2028', '\\u2028')
    .replaceAll('\u2029', '\\u2029');
}

function formatIsoDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds || 180));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `PT${mins}M${secs}S`;
}

export function getBaseOrigin(req: Request): string {
  const configured = process.env.APP_URL?.trim();
  if (configured) {
    try {
      return new URL(configured).origin;
    } catch {
      // fall through
    }
  }
  const proto = req.protocol === 'https' || req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http';
  const host = String(req.headers['x-forwarded-host'] || req.get('host') || 'localhost:3000').split(',')[0].trim();
  return `${proto}://${host}`;
}

function toAbsoluteUrl(origin: string, maybeRelative: string): string {
  if (!maybeRelative) return '';
  if (maybeRelative.startsWith('http://') || maybeRelative.startsWith('https://')) {
    return maybeRelative;
  }
  if (maybeRelative.startsWith('/')) return `${origin}${maybeRelative}`;
  return '';
}

export function buildSeoPayloadForRequest(req: Request): SeoPayload {
  const origin = getBaseOrigin(req);
  const pathname = req.path || '/';

  // Deep-linked News article SEO (?story=<slug> or /news/<slug>)
  const newsMatch = pathname.match(/^\/news\/([a-z0-9-]+)\/?$/i);
  const storySlug =
    newsMatch?.[1]?.toLowerCase() ||
    (typeof req.query.story === 'string' ? req.query.story.trim().toLowerCase() : '');

  if (storySlug) {
    const post = getPostBySlug(storySlug);
    if (post && post.status === 'published') {
      const title = post.seo_title || `${post.title} | Jacobi Music TV`;
      const description =
        post.seo_description ||
        post.excerpt ||
        `Read "${post.title}" in the Jacobi Music TV Newsroom.`;
      const keywords = post.seo_keywords || [post.category, ...post.tags, 'Jacobi Music TV'].join(', ');
      const canonicalUrl = `${origin}/news?story=${encodeURIComponent(post.slug)}`;
      const coverAbs = post.cover_url ? toAbsoluteUrl(origin, post.cover_url) : undefined;

      return {
        title,
        description,
        keywords,
        canonicalUrl,
        ogType: 'article',
        ogImage: coverAbs,
        jsonLd: {
          '@context': 'https://schema.org',
          '@type': 'NewsArticle',
          headline: post.title,
          description,
          articleSection: post.category,
          keywords: post.tags.join(', '),
          datePublished: post.published_at || post.created_at,
          dateModified: post.updated_at,
          mainEntityOfPage: canonicalUrl,
          ...(coverAbs ? { image: [coverAbs] } : {}),
          publisher: {
            '@type': 'Organization',
            name: 'Jacobi Music TV',
          },
        },
      };
    }
  }

  if (pathname === '/guide' || pathname === '/guide/') {
    return {
      title: 'TV Guide & Broadcast Schedule — Jacobi Music TV',
      description:
        'Explore all Jacobi Music TV live channels, show rundowns, and daily host broadcast schedules.',
      canonicalUrl: `${origin}/guide`,
      ogType: 'website',
    };
  }

  if (pathname === '/news' || pathname === '/news/') {
    return {
      title: 'News — Jacobi Music TV',
      description:
        'Read the latest music news, artist features, chart updates, and studio stories on Jacobi Music TV.',
      canonicalUrl: `${origin}/news`,
      ogType: 'website',
    };
  }

  if (pathname === '/backstage' || pathname === '/backstage/') {
    return {
      title: 'Backstage — Inside Studio A | Jacobi Music TV',
      description:
        'Go behind the scenes inside Studio A with our production cue sheet, control room photos, and songwriter room sessions.',
      canonicalUrl: `${origin}/backstage`,
      ogType: 'website',
    };
  }

  if (pathname === '/crew' || pathname === '/crew/') {
    const hosts = getAllHosts();
    return {
      title: 'Hosts & Studio Crew — Jacobi Music TV',
      description: `Meet the ${hosts.length} hosts and producers behind Jacobi Music TV live broadcasts.`,
      canonicalUrl: `${origin}/crew`,
      ogType: 'website',
    };
  }

  const crewProfileMatch = pathname.match(/^\/crew\/([a-z0-9_-]+)\/?$/i);
  if (crewProfileMatch) {
    const host = getHostBySlug(crewProfileMatch[1]);
    if (host) {
      const sameAs = Object.values(host.social_links || {}).filter(
        (v): v is string => typeof v === 'string' && v.trim().length > 0
      );
      const imageUrl = host.avatar_url
        ? host.avatar_url.startsWith('http')
          ? host.avatar_url
          : `${origin}${host.avatar_url}`
        : undefined;
      return {
        title: `${host.name} — ${host.role} | Jacobi Music TV`,
        description: host.bio || host.full_bio.slice(0, 160) || `${host.name} at Jacobi Music TV.`,
        canonicalUrl: `${origin}/crew/${encodeURIComponent(host.slug)}`,
        ogType: 'profile',
        ogImage: imageUrl,
        jsonLd: {
          '@context': 'https://schema.org',
          '@type': 'Person',
          name: host.name,
          jobTitle: host.role,
          description: host.bio,
          url: `${origin}/crew/${encodeURIComponent(host.slug)}`,
          ...(imageUrl ? { image: imageUrl } : {}),
          worksFor: { '@type': 'Organization', name: 'Jacobi Music TV', url: origin },
          ...(sameAs.length > 0 ? { sameAs } : {}),
        },
      };
    }
  }

  if (pathname === '/chat' || pathname === '/chat/') {
    return {
      title: 'Live Viewer Chat & Voting — Jacobi Music TV',
      description:
        'Join the Jacobi Music TV community chat, react live, and vote for Top 100 tracks.',
      canonicalUrl: `${origin}/chat`,
      ogType: 'website',
    };
  }

  if (pathname === '/sitemap' || pathname === '/sitemap/') {
    return {
      title: 'Sitemap — Jacobi Music TV',
      description:
        'Explore every page and section of Jacobi Music TV organized cleanly into 8 boxes.',
      canonicalUrl: `${origin}/sitemap`,
      ogType: 'website',
    };
  }

  if (pathname === '/signup' || pathname === '/signup/') {
    return {
      title: 'Create Account — Jacobi Music TV',
      description:
        'Sign up for a free Jacobi Music TV account to vote on the Top 100 chart and manage your profile.',
      canonicalUrl: `${origin}/signup`,
      ogType: 'website',
    };
  }

  if (pathname === '/login' || pathname === '/login/') {
    return {
      title: 'Sign In — Jacobi Music TV',
      description:
        'Sign in to your Jacobi Music TV member account to vote on tracks and join the community.',
      canonicalUrl: `${origin}/login`,
      ogType: 'website',
    };
  }

  if (pathname === '/account' || pathname === '/account/') {
    return {
      title: 'My Account — Jacobi Music TV',
      description: 'Manage your Jacobi Music TV member profile and password settings.',
      canonicalUrl: `${origin}/account`,
      ogType: 'website',
    };
  }

  if (pathname === '/chart' || pathname === '/chart/') {
    const chart = getChartSnapshot({ limit: 100 });
    const topLeader = chart.entries[0];
    const description = topLeader
      ? `Vote on the Jacobi Music TV Top 100 Chart (${chart.week_id}). Currently #1: ${topLeader.track.title} by ${topLeader.track.artist}. Weekly rankings, peak positions, and live listener votes.`
      : `Vote on the official Jacobi Music TV Top 100 Music Chart. Weekly rankings, peak positions, and live listener votes.`;

    const itemList = {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: `Jacobi Music TV Top 100 Chart — ${chart.week_id}`,
      description,
      url: `${origin}/chart`,
      itemListOrder: 'https://schema.org/ItemListOrderAscending',
      numberOfItems: chart.entries.length,
      itemListElement: chart.entries.map((entry) => ({
        '@type': 'ListItem',
        position: entry.rank,
        url: `${origin}/track/${entry.track.slug}`,
        item: {
          '@type': 'MusicRecording',
          name: entry.track.title,
          url: `${origin}/track/${entry.track.slug}`,
          genre: entry.track.genre,
          duration: formatIsoDuration(entry.track.duration),
          ...(entry.track.cover_url ? { image: toAbsoluteUrl(origin, entry.track.cover_url) } : {}),
          byArtist: {
            '@type': 'MusicGroup',
            name: entry.track.artist,
          },
          interactionStatistic: {
            '@type': 'InteractionCounter',
            interactionType: 'https://schema.org/LikeAction',
            userInteractionCount: entry.votes,
          },
        },
      })),
    };

    return {
      title: `Top 100 Music Chart (${chart.week_id}) — Jacobi Music TV`,
      description,
      canonicalUrl: `${origin}/chart`,
      ogType: 'website',
      ogImage: topLeader?.track.cover_url
        ? toAbsoluteUrl(origin, topLeader.track.cover_url)
        : undefined,
      jsonLd: itemList,
    };
  }

  const trackMatch = pathname.match(/^\/track\/([a-z0-9-]+)\/?$/i);
  if (trackMatch) {
    const slug = trackMatch[1].toLowerCase();
    const detail = getTrackDetailBySlug(slug);
    if (detail) {
      const rankLabel = detail.rank ? `#${detail.rank}` : 'Unranked';
      const peakLabel = detail.peak_rank ? `#${detail.peak_rank}` : '—';
      const description = `${detail.track.title} by ${detail.track.artist} — Currently ${rankLabel} (Peak ${peakLabel}, ${detail.weeks_on_chart} ${detail.weeks_on_chart === 1 ? 'week' : 'weeks'} on chart, ${detail.votes} votes) on the Jacobi Music TV Top 100.`;
      const coverAbs = detail.track.cover_url ? toAbsoluteUrl(origin, detail.track.cover_url) : undefined;

      const musicRecording = {
        '@context': 'https://schema.org',
        '@type': 'MusicRecording',
        name: detail.track.title,
        url: `${origin}/track/${detail.track.slug}`,
        genre: detail.track.genre,
        duration: formatIsoDuration(detail.track.duration),
        ...(coverAbs ? { image: coverAbs } : {}),
        byArtist: {
          '@type': 'MusicGroup',
          name: detail.track.artist,
        },
        inPlaylist: {
          '@type': 'MusicPlaylist',
          name: `Jacobi Music TV Top 100 Chart — ${detail.current_week_id}`,
          url: `${origin}/chart`,
        },
        interactionStatistic: {
          '@type': 'InteractionCounter',
          interactionType: 'https://schema.org/LikeAction',
          userInteractionCount: detail.votes,
        },
      };

      return {
        title: `${detail.track.title} — ${detail.track.artist} (${rankLabel}) | Jacobi Music TV`,
        description,
        canonicalUrl: `${origin}/track/${detail.track.slug}`,
        ogType: 'music.song',
        ogImage: coverAbs,
        jsonLd: musicRecording,
      };
    }
  }

  return {
    title: 'Jacobi Music TV — 24/7 Online Music TV Station',
    description:
      'Watch Jacobi Music TV live across Studio A, Top 100 TV, Newsdesk 24/7, and Backstage. Browse the TV guide, meet the hosts, and vote on the Top 100 chart.',
    keywords:
      'Jacobi Music TV, online music TV station, live TV studio, TV guide, Top 100 chart, music news, Copenhagen music, backstage',
    canonicalUrl: `${origin}${pathname === '/' ? '' : pathname}`,
    ogType: 'website',
  };
}

export function injectSeoIntoHtml(html: string, req: Request): string {
  const seo = buildSeoPayloadForRequest(req);
  const safeTitle = escapeHtml(seo.title);
  const safeDesc = escapeHtml(seo.description);
  const safeCanonical = escapeHtml(seo.canonicalUrl);
  const safeOgType = escapeHtml(seo.ogType);

  let nextHtml = html;

  nextHtml = nextHtml.replace(/<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`);
  nextHtml = nextHtml.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="description" content="${safeDesc}" />`
  );
  if (seo.keywords) {
    const safeKw = escapeHtml(seo.keywords);
    if (/<meta\s+name="keywords"/i.test(nextHtml)) {
      nextHtml = nextHtml.replace(
        /<meta\s+name="keywords"\s+content="[^"]*"\s*\/?>/i,
        `<meta name="keywords" content="${safeKw}" />`
      );
    }
  }
  nextHtml = nextHtml.replace(
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:title" content="${safeTitle}" />`
  );
  nextHtml = nextHtml.replace(
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:description" content="${safeDesc}" />`
  );
  nextHtml = nextHtml.replace(
    /<meta\s+property="og:type"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:type" content="${safeOgType}" />`
  );
  nextHtml = nextHtml.replace(
    /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:title" content="${safeTitle}" />`
  );
  nextHtml = nextHtml.replace(
    /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:description" content="${safeDesc}" />`
  );

  const extraHeadTags: string[] = [
    `<link rel="canonical" href="${safeCanonical}" />`,
    `<meta property="og:url" content="${safeCanonical}" />`,
  ];

  if (seo.ogImage) {
    const safeImg = escapeHtml(seo.ogImage);
    extraHeadTags.push(`<meta property="og:image" content="${safeImg}" />`);
    extraHeadTags.push(`<meta name="twitter:image" content="${safeImg}" />`);
  }

  if (seo.jsonLd) {
    if (/<script[^>]*type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/i.test(nextHtml)) {
      nextHtml = nextHtml.replace(
        /<script[^>]*type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/i,
        `<script id="ssr-json-ld" type="application/ld+json">${serializeJsonLd(seo.jsonLd)}</script>`
      );
    } else {
      extraHeadTags.push(
        `<script id="ssr-json-ld" type="application/ld+json">${serializeJsonLd(seo.jsonLd)}</script>`
      );
    }
  }

  return nextHtml.replace('</head>', `    ${extraHeadTags.join('\n    ')}\n  </head>`);
}

export function buildSitemapXml(req: Request): string {
  const origin = getBaseOrigin(req);
  const posts = getAllPosts({ status: 'published', limit: 200 });
  const chart = getChartSnapshot({ limit: 100 });

  const urls: Array<{ loc: string; lastmod?: string; priority: string }> = [
    { loc: `${origin}/`, priority: '1.0' },
    { loc: `${origin}/guide`, priority: '0.9' },
    { loc: `${origin}/news`, priority: '0.9' },
    { loc: `${origin}/chart`, priority: '0.9' },
    { loc: `${origin}/backstage`, priority: '0.8' },
    { loc: `${origin}/crew`, priority: '0.7' },
    { loc: `${origin}/chat`, priority: '0.7' },
    { loc: `${origin}/sitemap`, priority: '0.6' },
  ];

  for (const host of getAllHosts()) {
    urls.push({
      loc: `${origin}/crew/${encodeURIComponent(host.slug)}`,
      lastmod: (host.updated_at || host.created_at).slice(0, 10),
      priority: '0.7',
    });
  }

  for (const post of posts) {
    urls.push({
      loc: `${origin}/news?story=${encodeURIComponent(post.slug)}`,
      lastmod: (post.updated_at || post.published_at || post.created_at).slice(0, 10),
      priority: '0.8',
    });
  }

  for (const entry of chart.entries) {
    urls.push({
      loc: `${origin}/track/${encodeURIComponent(entry.track.slug)}`,
      priority: '0.7',
    });
  }

  const rows = urls
    .map(
      (u) =>
        `  <url>\n    <loc>${escapeHtml(u.loc)}</loc>${
          u.lastmod ? `\n    <lastmod>${escapeHtml(u.lastmod)}</lastmod>` : ''
        }\n    <priority>${u.priority}</priority>\n  </url>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${rows}\n</urlset>`;
}
