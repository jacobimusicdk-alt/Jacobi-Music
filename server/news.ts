import crypto from 'node:crypto';
import {
  createId,
  db,
  ensureUniquePostSlug,
  getAllNewsSources,
  getAllPosts,
  getNewsItemById,
  getNewsSourceById,
  getPostById,
} from './db.ts';
import { dispatchN8nEvent, validateOutboundWebhookUrl } from './n8n.ts';
import { broadcastEvent } from './sse.ts';
import type { NewsItem, NewsSource, StudioPost } from '../src/types/studio.ts';

const MAX_FEED_BYTES = 2 * 1024 * 1024;
const MAX_ITEMS_PER_SYNC = 25;

interface ParsedFeedEntry {
  externalId: string;
  title: string;
  link: string;
  summary: string;
  imageUrl: string;
  publishedAt: string;
}

function decodeXmlEntities(input: string): string {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex: string) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&#(\d+);/g, (_m, dec: string) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, ' ');
}

function stripHtmlToText(input: string, maxLen = 600): string {
  const decoded = decodeXmlEntities(input);
  const noScripts = decoded
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ');
  const plain = noScripts
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return plain.length > maxLen ? `${plain.slice(0, maxLen - 1).trim()}…` : plain;
}

function sanitizeHttpUrl(raw: string): string {
  const trimmed = decodeXmlEntities(raw).trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.toString() : '';
  } catch {
    return '';
  }
}

function extractTagContent(block: string, tagName: string): string {
  const regex = new RegExp(`<${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tagName}>`, 'i');
  const match = block.match(regex);
  return match ? match[1] : '';
}

function extractAttr(tagHtml: string, attrName: string): string {
  const regex = new RegExp(`${attrName}\\s*=\\s*["']([^"']+)["']`, 'i');
  const match = tagHtml.match(regex);
  return match ? match[1] : '';
}

function extractImageFromBlock(block: string): string {
  const mediaMatch = block.match(/<(?:media:content|media:thumbnail|enclosure)\b[^>]*>/i);
  if (mediaMatch) {
    const typeAttr = extractAttr(mediaMatch[0], 'type');
    const urlAttr = extractAttr(mediaMatch[0], 'url');
    if (urlAttr && (!typeAttr || typeAttr.startsWith('image/'))) {
      const safe = sanitizeHttpUrl(urlAttr);
      if (safe) return safe;
    }
  }
  const imgTag = decodeXmlEntities(block).match(/<img\b[^>]*src=["']([^"']+)["']/i);
  if (imgTag?.[1]) {
    return sanitizeHttpUrl(imgTag[1]);
  }
  return '';
}

function parseDateIso(raw: string): string {
  const cleaned = decodeXmlEntities(raw).trim();
  if (!cleaned) return new Date().toISOString();
  const parsed = new Date(cleaned);
  return Number.isNaN(parsed.getTime()) ? new Date().toISOString() : parsed.toISOString();
}

export function parseFeedXml(xml: string, sourceId: string): ParsedFeedEntry[] {
  const entries: ParsedFeedEntry[] = [];
  const rssItems = xml.match(/<item\b[\s\S]*?<\/item>/gi) ?? [];

  if (rssItems.length > 0) {
    for (const block of rssItems.slice(0, MAX_ITEMS_PER_SYNC)) {
      const rawTitle = extractTagContent(block, 'title');
      const title = stripHtmlToText(rawTitle, 160);
      if (!title) continue;

      const link = sanitizeHttpUrl(extractTagContent(block, 'link'));
      const guid = stripHtmlToText(extractTagContent(block, 'guid'), 260);
      const rawSummary =
        extractTagContent(block, 'description') || extractTagContent(block, 'content:encoded');
      const summary = stripHtmlToText(rawSummary, 600);
      const pubDate = parseDateIso(
        extractTagContent(block, 'pubDate') || extractTagContent(block, 'dc:date')
      );
      const imageUrl = extractImageFromBlock(block);

      const dedupeKey = crypto
        .createHash('sha256')
        .update(`${sourceId}:${guid || link || title}`)
        .digest('hex')
        .slice(0, 32);

      entries.push({
        externalId: dedupeKey,
        title,
        link,
        summary,
        imageUrl,
        publishedAt: pubDate,
      });
    }
    return entries;
  }

  // Fallback: Atom <entry> format
  const atomEntries = xml.match(/<entry\b[\s\S]*?<\/entry>/gi) ?? [];
  for (const block of atomEntries.slice(0, MAX_ITEMS_PER_SYNC)) {
    const title = stripHtmlToText(extractTagContent(block, 'title'), 160);
    if (!title) continue;

    let link = '';
    const linkMatch = block.match(/<link\b[^>]*rel=["']alternate["'][^>]*>/i) || block.match(/<link\b[^>]*>/i);
    if (linkMatch) {
      link = sanitizeHttpUrl(extractAttr(linkMatch[0], 'href'));
    }
    const idRaw = stripHtmlToText(extractTagContent(block, 'id'), 260);
    const rawSummary = extractTagContent(block, 'summary') || extractTagContent(block, 'content');
    const summary = stripHtmlToText(rawSummary, 600);
    const publishedAt = parseDateIso(
      extractTagContent(block, 'published') || extractTagContent(block, 'updated')
    );
    const imageUrl = extractImageFromBlock(block);

    const dedupeKey = crypto
      .createHash('sha256')
      .update(`${sourceId}:${idRaw || link || title}`)
      .digest('hex')
      .slice(0, 32);

    entries.push({
      externalId: dedupeKey,
      title,
      link,
      summary,
      imageUrl,
      publishedAt,
    });
  }

  return entries;
}

export function publishNewsItemToFeed(
  itemId: string,
  overrides?: { title?: string; summary?: string; category?: NewsItem['category']; host_id?: string | null }
): { item: NewsItem; post: StudioPost } | null {
  const existing = getNewsItemById(itemId);
  if (!existing) return null;

  if (existing.published_post_id) {
    const existingPost = getPostById(existing.published_post_id);
    if (existingPost) {
      return { item: existing, post: existingPost };
    }
  }

  const ts = new Date().toISOString();
  const title = (overrides?.title ?? existing.title).trim().slice(0, 160);
  const summary = (overrides?.summary ?? existing.summary).trim();
  const category = overrides?.category ?? existing.category;
  const hostId = overrides?.host_id ?? null;
  const postId = createId('post');
  const slug = ensureUniquePostSlug(title);
  const body = summary
    ? `${summary}\n\nReported via ${existing.source_name}.`
    : `Incoming story reported via ${existing.source_name}.`;

  db.prepare(`
    INSERT INTO posts (
      id, title, slug, excerpt, body, category, channels, status,
      host_id, show_id, cover_url, external_source, source_url, scheduled_for, published_at,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 'published', ?, NULL, ?, ?, ?, NULL, ?, ?, ?)
  `).run(
    postId,
    title,
    slug,
    summary.slice(0, 380),
    body,
    category,
    JSON.stringify(['web']),
    hostId,
    existing.image_url,
    existing.source_name,
    existing.link,
    existing.published_at || ts,
    ts,
    ts
  );

  db.prepare(
    "UPDATE news_items SET status = 'published', published_post_id = ? WHERE id = ?"
  ).run(postId, existing.id);

  const post = getPostById(postId)!;
  const item = getNewsItemById(existing.id)!;

  broadcastEvent('posts:published', getAllPosts({ status: 'published', limit: 200 }));
  broadcastEvent('post:incoming', post);
  void dispatchN8nEvent('post.published', { post, trigger: 'news_system' });

  return { item, post };
}

export interface SyncResult {
  source: NewsSource;
  fetched: number;
  imported: number;
  skipped: number;
  autoPublished: number;
  error?: string;
}

export async function fetchNewsSource(sourceId: string): Promise<SyncResult | null> {
  const source = getNewsSourceById(sourceId);
  if (!source) return null;

  const ts = new Date().toISOString();
  const check = await validateOutboundWebhookUrl(source.feed_url);
  if (!check.ok) {
    db.prepare(
      'UPDATE news_sources SET last_fetched_at = ?, last_status = ?, last_error = ?, updated_at = ? WHERE id = ?'
    ).run(ts, 'blocked', check.error, ts, source.id);
    return {
      source: getNewsSourceById(source.id)!,
      fetched: 0,
      imported: 0,
      skipped: 0,
      autoPublished: 0,
      error: check.error,
    };
  }

  let xml = '';
  try {
    const res = await fetch(check.url.toString(), {
      method: 'GET',
      headers: {
        Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.1',
        'User-Agent': 'JacobiMusicTV-Newsroom/1.0',
      },
      redirect: 'error',
      signal: AbortSignal.timeout(10_000),
    });

    if (!res.ok) {
      const msg = `Feed returned HTTP ${res.status}`;
      db.prepare(
        'UPDATE news_sources SET last_fetched_at = ?, last_status = ?, last_error = ?, updated_at = ? WHERE id = ?'
      ).run(ts, `HTTP ${res.status}`, msg, ts, source.id);
      return {
        source: getNewsSourceById(source.id)!,
        fetched: 0,
        imported: 0,
        skipped: 0,
        autoPublished: 0,
        error: msg,
      };
    }

    const buf = await res.arrayBuffer();
    if (buf.byteLength > MAX_FEED_BYTES) {
      const msg = 'Feed response exceeded the 2 MB safety limit.';
      db.prepare(
        'UPDATE news_sources SET last_fetched_at = ?, last_status = ?, last_error = ?, updated_at = ? WHERE id = ?'
      ).run(ts, 'too_large', msg, ts, source.id);
      return {
        source: getNewsSourceById(source.id)!,
        fetched: 0,
        imported: 0,
        skipped: 0,
        autoPublished: 0,
        error: msg,
      };
    }
    xml = new TextDecoder('utf-8').decode(buf);
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : 'Network error while fetching the RSS/Atom feed.';
    db.prepare(
      'UPDATE news_sources SET last_fetched_at = ?, last_status = ?, last_error = ?, updated_at = ? WHERE id = ?'
    ).run(ts, 'error', msg, ts, source.id);
    return {
      source: getNewsSourceById(source.id)!,
      fetched: 0,
      imported: 0,
      skipped: 0,
      autoPublished: 0,
      error: msg,
    };
  }

  const entries = parseFeedXml(xml, source.id);
  const insertItem = db.prepare(`
    INSERT OR IGNORE INTO news_items (
      id, source_id, source_name, external_id, title, link, summary,
      image_url, category, status, published_post_id, published_at, fetched_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'inbox', NULL, ?, ?)
  `);

  let imported = 0;
  let skipped = 0;
  const newItemIds: string[] = [];

  for (const entry of entries) {
    const id = createId('news');
    const info = insertItem.run(
      id,
      source.id,
      source.name,
      entry.externalId,
      entry.title,
      entry.link,
      entry.summary,
      entry.imageUrl,
      source.default_category,
      entry.publishedAt,
      ts
    );
    if (info.changes > 0) {
      imported += 1;
      newItemIds.push(id);
    } else {
      skipped += 1;
    }
  }

  let autoPublished = 0;
  if (source.auto_publish && newItemIds.length > 0) {
    // Auto-publish up to the 5 newest imported items per sync so we don't flood the ticker on first pull
    for (const itemId of newItemIds.slice(0, 5)) {
      const published = publishNewsItemToFeed(itemId);
      if (published) autoPublished += 1;
    }
  }

  db.prepare(`
    UPDATE news_sources
    SET last_fetched_at = ?,
        last_status = 'ok',
        last_error = '',
        items_imported = items_imported + ?,
        updated_at = ?
    WHERE id = ?
  `).run(ts, imported, ts, source.id);

  if (imported > 0) {
    void dispatchN8nEvent('news.imported', {
      source_id: source.id,
      source_name: source.name,
      imported,
      fetched: entries.length,
      latest_title: entries[0]?.title ?? '',
    });
  }

  return {
    source: getNewsSourceById(source.id)!,
    fetched: entries.length,
    imported,
    skipped,
    autoPublished,
  };
}

export async function fetchAllEnabledNewsSources(): Promise<SyncResult[]> {
  const sources = getAllNewsSources().filter((s) => s.enabled);
  const results: SyncResult[] = [];
  for (const source of sources) {
    const result = await fetchNewsSource(source.id);
    if (result) results.push(result);
  }
  return results;
}

let newsSchedulerStarted = false;

export function startNewsScheduler(): void {
  if (newsSchedulerStarted) return;
  newsSchedulerStarted = true;

  // Poll enabled RSS/Atom sources every 15 minutes
  setInterval(() => {
    void fetchAllEnabledNewsSources().catch((err) => {
      console.error('News scheduler tick failed:', err);
    });
  }, 15 * 60 * 1000).unref?.();
}
