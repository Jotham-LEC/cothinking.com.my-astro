// What a site tells the garden about itself: `src/site.config.ts`
// exports one of these (`satisfies SiteConfig`). Nothing here names a site.

export type NavItem = {
  title?: string;
  /** An entry, as `collection/id` (`pages/essays`); its title is the item's unless `title` is set. */
  entry?: string;
  url?: string;
  children?: NavItem[];
};

type CollectionConfig = {
  title: string;
  /** The `pages` entry the collection hangs under: a section's landing page. Absent for `pages` itself. */
  landing?: string;
  /** Where its pages live: `/<landing>` unless set (`''` puts them at the site's root, as `pages` is). */
  path?: string;
  /** The pages are articles: `og:type` article and a JSON-LD Article node. */
  article?: boolean;
  /**
   * Each page has a Markdown copy at `<address>.md` (routes/[...uri].md.ts), which its Copy as Markdown button and
   * llms.txt link, and, with the site's `editUrl`, an edit link to its file.
   */
  markdown?: boolean;
  /** How listings order the pages: newest first, or by their `order` field. */
  order: 'date' | 'order';
  /**
   * What the section's Explorer folder holds: every page (`all`, the default), only those with a body, or a group per
   * `category` (`categories`, in order).
   */
  explorer?: 'all' | 'with-body' | 'by-category';
  categories?: Record<string, string>;
  /** The landing page's graph holds the whole section, not only its neighbours. */
  graphSection?: boolean;
  /** The graph's colour for the pages: `--site-graph-<n>` (garden/styles/tokens.css); 5 otherwise, as the site's own pages. */
  graphColour?: 1 | 2 | 3 | 4 | 5;
};

export type SiteConfig = {
  name: string;
  url: string;
  /** `en_MY`: Open Graph's locale. */
  locale: string;
  lang: string;
  /** Public paths: the wordmark the header draws (the JSON-LD's `logo`), its dark-mode twin, and the favicon. */
  logo: string;
  logoDark: string;
  favicon: string;
  footerText: string;
  collections: Record<string, CollectionConfig>;
  navigation: { explorer: NavItem[]; header: NavItem[]; footer: NavItem[] };
  /**
   * The repository's editor for the site's folder, ending in `/` (`https://github.com/<owner>/<repo>/edit/main/`):
   * a page of a collection with `markdown` links its file, `src/content/<collection>/<id>.md`, there.
   */
  editUrl?: string;
  /** Old addresses and where they go: Astro writes each as a meta-refresh page (garden/config.mjs). */
  redirects?: Record<string, string>;
  /** Who writes the articles, for the byline: the owner, named as on the other site, whose publisher (a Person) the JSON-LD names by `@id`. Absent when the publisher is the author. */
  author?: { name: string; url: string; bio: string };
  /** The owner's other site: the JSON-LD names it (an Organization's founder, an article's author). */
  otherSite: { name: string; url: string };
  seo: {
    defaultDescription: string;
    /** Who is behind the site, for the JSON-LD: an Organization, founded by the other site's Person. */
    publisher: {
      type: 'Organization';
      name?: string;
      description?: string;
      legalName?: string;
      telephone?: string;
      email?: string;
      address?: { locality?: string; region?: string; country?: string };
      areaServed?: string[];
      contactPoints?: { contactType: string; telephone?: string; email?: string }[];
    };
  };
  marketing: { gtmId?: string };
};

/** The absolute address of a path on a site; the home page is the bare site URL. */
export function absolute(siteUrl: string, path: string): string {
  return siteUrl.replace(/\/$/, '') + (path === '/' ? '' : path);
}

/** Whether an address leaves the site: http(s) on another host. */
export function isExternal(href: string, siteUrl: string): boolean {
  try {
    const url = new URL(href);
    return (url.protocol === 'http:' || url.protocol === 'https:') && url.host !== new URL(siteUrl).host;
  } catch {
    return false;
  }
}

/** An address's path, so a relative and an absolute address to one page match. */
export function pathOf(url: string): string {
  const path = url.startsWith('http') ? new URL(url).pathname : url.split(/[?#]/)[0]!;
  return path.replace(/\/$/, '') || '/';
}

/** A page's share card (og.png.ts, og/[...uri].png.ts): /og.png for the home page, /og/{path}.png for the rest. */
export const cardUrl = (path: string): string => (path === '/' ? '/og.png' : `/og${path}.png`);
