// The index behind a page's links to other pages: each published page's
// path by its lower-cased title (what `[[Title]]` names) and by its file
// (`collection/id`, what a relative link such as `[text](../essays/x.md)`
// names, the one Emacs follows). Titles are unique (check.ts enforces it).
// A page on another site is linked by its full address, as any other link.
import path from 'node:path';
import { keyOf, type SiteEntry } from './entry.ts';

export type LinkIndex = {
  /** Lower-cased title → path. */
  titles: Record<string, string>;
  /** `collection/id` → path. */
  files: Record<string, string>;
};

export const normaliseTitle = (title: string): string => title.replace(/\\$/, '').trim().toLowerCase();

/** The site's published pages. */
export function linkIndex(entries: SiteEntry[]): LinkIndex {
  const index: LinkIndex = { titles: {}, files: {} };
  for (const e of entries)
    if (!e.draft) {
      index.titles[normaliseTitle(e.title)] = e.url;
      index.files[keyOf(e)] = e.url;
    }
  return index;
}

export function resolveTitle(index: LinkIndex, title: string): string | null {
  return index.titles[normaliseTitle(title)] ?? null;
}

/** Whether a link's address names a Markdown file by a relative path (`x.md`, `../essays/x.md#part`). */
export const isFileLink = (url: string): boolean =>
  !/^[a-z][a-z0-9+.-]*:/i.test(url) && !url.startsWith('/') && /\.md(#|$)/.test(url);

/** The content file a relative link names, from the page that holds it: `key` is null when it is no page's file. */
type FileTarget = { key: string | null; hash: string };

/**
 * Where a relative `.md` link leads, from the file that holds it (`from`, as `src/content/essays/x.md`, relative to
 * the site's folder): a page's file (`src/content/<collection>/<id>.md`) or not. A `#fragment` is kept as `hash`.
 */
export function fileTarget(from: string, url: string): FileTarget {
  const at = url.indexOf('#');
  const file = decodeURI(at === -1 ? url : url.slice(0, at));
  const hash = at === -1 ? '' : url.slice(at);
  const to = path.posix.normalize(path.posix.join(path.posix.dirname(from), file));
  const page = /^src\/content\/([^/]+)\/([^/]+)\.md$/.exec(to);
  return { key: page ? `${page[1]}/${page[2]}` : null, hash };
}

/** A relative link's address: the page's, with its fragment; null when it names no published page. */
export function resolveFile(index: LinkIndex, target: FileTarget): string | null {
  const url = target.key === null ? undefined : index.files[target.key];
  return url ? url + target.hash : null;
}
