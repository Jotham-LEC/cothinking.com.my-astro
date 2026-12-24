// The site: its config and content, scanned off the disk, pass
// the content check (src/lib/check.ts) and hold together: a home page, a
// landing page per section, the Explorer's folders, a graph with a node per
// page. When it is built, every published page has its file in dist/client.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { check } from '../src/lib/check.ts';
import { indexByUrl, published, toSiteEntry, makeUrlOf } from '../src/lib/entry.ts';
import { explorerRows } from '../src/lib/explorer.ts';
import { buildGraph } from '../src/lib/graph.ts';
import { scanRaw } from '../src/lib/scan.ts';
import type { SiteConfig } from '../src/lib/site.ts';
import { site as siteConfig } from '../src/site.config.ts';
import { linkIndex } from '../src/lib/linkIndex.ts';

const root = path.resolve(__dirname, '..');
const site: SiteConfig = siteConfig;

describe('the site', () => {
  const raws = scanRaw(root);
  const entries = raws.map((r) => toSiteEntry(r, site));
  const live = published(entries);
  const dist = path.join(root, 'dist/client');

  it('passes the content check', () => {
    expect(check({ root, site, raws })).toEqual([]);
  });
  it('has a home page and a landing page for every section', () => {
    const urls = indexByUrl(live);
    expect(urls.get('/')?.collection).toBe('pages');
    for (const [collection, c] of Object.entries(site.collections))
      if (c.landing) expect(urls.get(makeUrlOf(site)('pages', c.landing))?.id, collection).toBe(c.landing);
  });
  it('lists in [slug].astro OWN exactly the pages with a view of their own', () => {
    const slug = fs.readFileSync(path.join(root, 'src/pages/[slug].astro'), 'utf8');
    const own = [...(/const OWN = \[([^\]]*)\]/.exec(slug)?.[1] ?? '').matchAll(/'([a-z0-9-]+)'/g)].map((m) => m[1]);
    const hasView = (id: string) =>
      ['index.astro', `${id}.astro`, `${id}/index.astro`]
        .slice(id === 'home' ? 0 : 1)
        .some((file) => fs.existsSync(path.join(root, 'src/pages', file)));
    const pages = live.filter((e) => e.collection === 'pages').map((e) => e.id);
    expect(own.sort()).toEqual(pages.filter(hasView).sort());
  });
  it('gives every address to one entry', () => {
    const seen = new Map<string, string>();
    for (const e of entries) {
      expect(seen.get(e.url), e.url).toBeUndefined();
      seen.set(e.url, e.id);
    }
  });
  it('builds the Explorer with a folder per section and a graph with a node per page', () => {
    const rows = explorerRows(live, site);
    const folders = rows.filter((r) => r.kind === 'folder');
    expect(folders.length).toBeGreaterThan(0);
    for (const folder of folders) expect(folder.children.length, folder.title).toBeGreaterThan(0);
    const index = linkIndex(live);
    const graph = buildGraph(live, site, index);
    expect(graph.nodes.length).toBe(live.length);
    expect(graph.links.length).toBeGreaterThan(0);
    expect(graph.links.some((l) => l.source === l.target)).toBe(false);
  });
  it.skipIf(!fs.existsSync(dist))('builds a page for every published entry, where makeUrlOf says', () => {
    const missing = live
      .map((e) => (e.url === '/' ? 'index.html' : `${e.url.slice(1)}.html`))
      .filter((file) => !fs.existsSync(path.join(dist, file)));
    expect(missing).toEqual([]);
  });
});
