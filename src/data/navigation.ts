export type PageRoute =
  | 'home'
  | 'news'
  | 'charts'
  | 'jmtv'
  | 'artists'
  | 'crew'
  | 'deals'
  | 'studio'
  | 'about';

export const SITE_MAP_TREE: {
  id: PageRoute;
  label: string;
  items: { label: string; sub?: string }[];
}[] = [
  {
    id: 'news',
    label: 'News',
    items: [
      { label: 'Latest', sub: 'Latest' },
      { label: 'Breaking', sub: 'Breaking' },
      { label: 'Artist News', sub: 'Artist News' },
      { label: 'Industry', sub: 'Industry' },
      { label: 'Interviews', sub: 'Interviews' },
      { label: 'Releases', sub: 'Releases' },
      { label: 'Live', sub: 'Live' },
      { label: 'In the Studio', sub: 'In the Studio' },
      { label: 'Music Tech', sub: 'Music Tech' },
      { label: 'Inside Jacobi', sub: 'Inside Jacobi' },
    ],
  },
  {
    id: 'charts',
    label: 'Charts',
    items: [
      { label: 'Jacobi Hot 5', sub: 'hot5' },
      { label: 'Chart Candidates', sub: 'candidates' },
      { label: 'New Submissions', sub: 'submissions' },
      { label: 'Voting', sub: 'voting' },
      { label: 'Submit Your Music', sub: 'submit' },
    ],
  },
  {
    id: 'jmtv',
    label: 'JM TV',
    items: [
      { label: 'Latest Episodes', sub: 'latest' },
      { label: 'Live / On Air', sub: 'live' },
      { label: 'Studio Sessions', sub: 'Live Studie' },
      { label: 'Interviews', sub: 'Interviews' },
      { label: 'Live Performances', sub: 'Musikvideoer' },
    ],
  },
  {
    id: 'artists',
    label: 'Artists',
    items: [
      { label: 'Artist Directory', sub: 'directory' },
      { label: 'Featured Artists', sub: 'featured' },
      { label: 'Submit Artist', sub: 'submit' },
    ],
  },
  {
    id: 'crew',
    label: 'Crew',
    items: [
      { label: 'Meet the Hosts' },
      { label: 'Lily Cobi — TV Host', sub: 'host-lily' },
      { label: 'Zara Cobi — Music Host', sub: 'host-zara' },
      { label: 'Maya Cobi — Artist Host', sub: 'host-maya' },
      { label: 'Lukas Milo — Live Host', sub: 'host-lukas' },
      { label: 'Troy Cobi — Music Producer', sub: 'host-troy' },
      { label: 'Kenji Cobi — Studio Producer', sub: 'host-kenji' },
    ],
  },
  {
    id: 'deals',
    label: 'Deals',
    items: [
      { label: 'Music Gear', sub: 'Music Gear' },
      { label: 'Studio Equipment', sub: 'Studio Equipment' },
      { label: 'Plugins', sub: 'Plugins' },
      { label: 'Tickets', sub: 'Tickets' },
      { label: 'Partner Offers', sub: 'Partner Offers' },
    ],
  },
  {
    id: 'studio',
    label: 'Studio',
    items: [
      { label: 'Songwriter Generator', sub: 'generator' },
      { label: 'AI Music Tools', sub: 'tools' },
      { label: 'Creator Resources', sub: 'resources' },
    ],
  },
  {
    id: 'about',
    label: 'About',
    items: [
      { label: 'About Jacobi Music', sub: 'about' },
      { label: 'Jesper Jacobi', sub: 'jesper' },
      { label: 'Contact', sub: 'contact' },
      { label: 'Privacy Policy', sub: 'privacy' },
      { label: 'Terms', sub: 'terms' },
    ],
  },
];
