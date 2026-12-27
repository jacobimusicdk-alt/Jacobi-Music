export interface ClientSeoParams {
  title: string;
  description: string;
  keywords?: string;
  url?: string;
  image?: string;
  type?: 'website' | 'article' | 'profile';
  jsonLd?: Record<string, unknown> | null;
}

export const DEFAULT_STUDIO_SEO: ClientSeoParams = {
  title: 'Jacobi Music TV — 24/7 Online Music TV Station',
  description:
    'Watch Jacobi Music TV live across Studio A, Top 100 TV, Newsdesk 24/7, and Backstage. Browse the TV guide, meet the hosts, and vote on the Top 100 chart.',
  keywords:
    'Jacobi Music TV, online music TV station, live TV studio, TV guide, Top 100 chart, music news, Copenhagen music, backstage',
  type: 'website',
};

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href: string) {
  let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

export function updateClientSeo(params: ClientSeoParams) {
  if (typeof document === 'undefined') return;
  const resolvedUrl =
    params.url ||
    (typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : '');

  document.title = params.title;
  upsertMeta('name', 'description', params.description);
  if (params.keywords) {
    upsertMeta('name', 'keywords', params.keywords);
  }
  upsertMeta('property', 'og:type', params.type || 'website');
  upsertMeta('property', 'og:title', params.title);
  upsertMeta('property', 'og:description', params.description);
  upsertMeta('property', 'og:site_name', 'Jacobi Music TV');
  if (resolvedUrl) {
    upsertMeta('property', 'og:url', resolvedUrl);
    upsertCanonical(resolvedUrl);
  }
  if (params.image) {
    upsertMeta('property', 'og:image', params.image);
    upsertMeta('name', 'twitter:image', params.image);
  }
  upsertMeta('name', 'twitter:card', 'summary_large_image');
  upsertMeta('name', 'twitter:title', params.title);
  upsertMeta('name', 'twitter:description', params.description);

  const existing = document.getElementById('ssr-json-ld');
  if (!params.jsonLd) {
    existing?.remove();
    return;
  }

  const json = JSON.stringify(params.jsonLd);
  if (existing) {
    existing.textContent = json;
  } else {
    const script = document.createElement('script');
    script.id = 'ssr-json-ld';
    script.type = 'application/ld+json';
    script.textContent = json;
    document.head.appendChild(script);
  }
}

export function formatTrackDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds || 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}
