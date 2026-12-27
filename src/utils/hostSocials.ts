import type { HostSocialLinks } from '../types/studio';

export interface SocialPlatformMeta {
  key: keyof HostSocialLinks;
  label: string;
  placeholder: string;
}

export const HOST_SOCIAL_PLATFORMS: SocialPlatformMeta[] = [
  { key: 'spotify', label: 'Spotify', placeholder: 'https://open.spotify.com/artist/...' },
  { key: 'apple_music', label: 'Apple Music', placeholder: 'https://music.apple.com/artist/...' },
  { key: 'youtube', label: 'YouTube', placeholder: 'https://youtube.com/@channel' },
  { key: 'youtube_music', label: 'YouTube Music', placeholder: 'https://music.youtube.com/watch?v=...' },
  { key: 'deezer', label: 'Deezer', placeholder: 'https://www.deezer.com/artist/...' },
  { key: 'tidal', label: 'TIDAL', placeholder: 'https://listen.tidal.com/track/...' },
  { key: 'amazon_music', label: 'Amazon Music', placeholder: 'https://music.amazon.com/albums/...' },
  { key: 'pandora', label: 'Pandora', placeholder: 'https://www.pandora.com/...' },
  { key: 'soundcloud', label: 'SoundCloud', placeholder: 'https://soundcloud.com/username' },
  { key: 'instagram', label: 'Instagram', placeholder: 'https://instagram.com/username' },
  { key: 'tiktok', label: 'TikTok', placeholder: 'https://tiktok.com/@username' },
  { key: 'facebook', label: 'Facebook', placeholder: 'https://facebook.com/pagename' },
  { key: 'x', label: 'X / Twitter', placeholder: 'https://x.com/username' },
  { key: 'linkedin', label: 'LinkedIn', placeholder: 'https://linkedin.com/in/username' },
  { key: 'website', label: 'Website', placeholder: 'https://example.com' },
];

export function getActiveSocialLinks(
  links?: HostSocialLinks | null
): Array<{ key: keyof HostSocialLinks; label: string; url: string }> {
  if (!links) return [];
  const list: Array<{ key: keyof HostSocialLinks; label: string; url: string }> = [];
  for (const platform of HOST_SOCIAL_PLATFORMS) {
    const raw = (links[platform.key] ?? '').trim();
    if (!raw) continue;
    try {
      const parsed = new URL(raw);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        list.push({ key: platform.key, label: platform.label, url: parsed.toString() });
      }
    } catch {
      // Skip invalid URLs
    }
  }
  return list;
}

export function extractSocialHandle(url: string): string {
  try {
    const parsed = new URL(url);
    const cleanedPath = parsed.pathname.replace(/\/+$/, '');
    if (cleanedPath && cleanedPath !== '/') {
      const last = cleanedPath.split('/').filter(Boolean).pop() || '';
      return last.length <= 28 ? last : parsed.hostname.replace(/^www\./, '');
    }
    return parsed.hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

export function slugifyClient(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}
