// The entries read off the disk, for what runs outside Astro's collections:
// garden/config.mjs (the link index, the sitemap), the Markdown copies
// (routes/[...uri].md.ts) and the tests. Each `src/content/<collection>/<id>.md` is parsed with Astro's own
// front-matter reader, so the ids match the glob loader's. The index is
// read once per `astro build`, and again on every render in `astro dev`, so
// a renamed page shows without a restart.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseFrontmatter } from '@astrojs/markdown-remark';
import { published, toSiteEntry, type RawEntry, type SiteEntry } from './entry.ts';
import type { SiteConfig } from './site.ts';
import { linkIndex, type LinkIndex } from './linkIndex.ts';

/** A site folder's `src/content`, every collection in it, as the front matter and body of each file. */
export function scanRaw(root: URL | string): RawEntry[] {
  const dir = path.join(typeof root === 'string' ? root : fileURLToPath(root), 'src/content');
  const raws: RawEntry[] = [];
  for (const collection of fs.readdirSync(dir).sort()) {
    const folder = path.join(dir, collection);
    if (!fs.statSync(folder).isDirectory()) continue;
    for (const file of fs.readdirSync(folder).sort()) {
      if (!file.endsWith('.md')) continue;
      const { frontmatter, content } = parseFrontmatter(fs.readFileSync(path.join(folder, file), 'utf8'));
      raws.push({ collection, id: file.slice(0, -3), data: frontmatter, body: content });
    }
  }
  return raws;
}

/** The same, as SiteEntries. */
export const scanEntries = (root: URL | string, site: SiteConfig): SiteEntry[] =>
  scanRaw(root).map((raw) => toSiteEntry(raw, site));

/** The link index of a site's folder (`root`): read once in a build, and on every call in dev. */
export function siteIndex(root: URL | string, site: SiteConfig): () => LinkIndex {
  const scan = () => linkIndex(published(scanEntries(root, site)));
  let cached: LinkIndex | null = null;
  return () => {
    if (process.env.NODE_ENV !== 'production') return scan();
    cached ??= scan();
    return cached;
  };
}
