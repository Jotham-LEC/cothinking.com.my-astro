// .pages.yml (Pages CMS) in step with the sites: a collection for each of a
// site's, at its folder; a field for every front-matter key a page uses (Pages
// CMS would otherwise hide it); a select's choices the site config's own.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parse } from 'yaml';
import { describe, expect, it } from 'vitest';
import { scanRaw } from '../lib/scan.ts';
import type { SiteConfig } from '../lib/site.ts';

type Field = {
  name: string;
  type?: string;
  component?: string;
  fields?: Field[];
  options?: { values?: (string | { value: string })[]; media?: string };
};
type Item = { name: string; type: string; path?: string; items?: Item[]; fields?: Field[] };
type Config = {
  components: Record<string, Omit<Field, 'name'>>;
  content: Item[];
  media: { name: string; input: string }[];
};

const repo = path.resolve(__dirname, '../../..');
const config = parse(fs.readFileSync(path.join(repo, '.pages.yml'), 'utf8')) as Config;
const collections = config.content.flatMap((i) => (i.type === 'group' ? (i.items ?? []) : [i]));
/** A field with its component's definition under it. */
const resolve = (f: Field): Field => (f.component ? { ...config.components[f.component], ...f } : f);
const values = (f: Field) => (f.options?.values ?? []).map((v) => (typeof v === 'string' ? v : v.value));

const sitesDir = path.join(repo, 'sites');
const names = fs.readdirSync(sitesDir).filter((n) => fs.existsSync(path.join(sitesDir, n, 'src/site.config.ts')));

describe.each(names)('.pages.yml for %s', async (name) => {
  const root = path.join(sitesDir, name);
  const mod = (await import(pathToFileURL(path.join(root, 'src/site.config.ts')).href)) as {
    site: SiteConfig;
    outlets?: Record<string, string>;
  };
  const raws = scanRaw(root);
  const at = (collection: string) => collections.find((c) => c.path === `sites/${name}/src/content/${collection}`);

  it('has a collection for each of the site’s, and nothing else under it', () => {
    const folders = fs.readdirSync(path.join(root, 'src/content')).sort();
    expect(Object.keys(mod.site.collections).sort()).toEqual(folders);
    for (const c of folders) expect(at(c), c).toBeDefined();
    const ours = collections.filter((c) => c.path?.startsWith(`sites/${name}/`)).length;
    expect(ours).toBe(folders.length);
  });

  it('has a media library at the site’s src/assets/media, which its pictures use', () => {
    const lib = config.media.find((m) => m.input === `sites/${name}/src/assets/media`);
    expect(lib).toBeDefined();
    for (const c of collections.filter((c) => c.path?.startsWith(`sites/${name}/`)))
      for (const f of (c.fields ?? []).map(resolve).filter((f) => f.type === 'image'))
        expect(f.options?.media, `${c.name}.${f.name}`).toBe(lib!.name);
  });

  it('describes every front-matter key a page uses', () => {
    const missing = new Set<string>();
    const walk = (data: Record<string, unknown>, fields: Field[], where: string) => {
      for (const [key, value] of Object.entries(data)) {
        const f = fields.map(resolve).find((f) => f.name === key);
        if (!f) missing.add(`${where}.${key}`);
        else if (f.fields) {
          const items = Array.isArray(value) ? value : [value];
          for (const item of items)
            if (item && typeof item === 'object') walk(item as Record<string, unknown>, f.fields, `${where}.${key}`);
        }
      }
    };
    for (const r of raws) walk(r.data, at(r.collection)?.fields ?? [], r.collection);
    expect([...missing].sort()).toEqual([]);
  });

  it('offers the site config’s choices, and every one a page uses', () => {
    for (const [collection, c] of Object.entries(mod.site.collections)) {
      const fields = (at(collection)?.fields ?? []).map(resolve);
      const choices: Record<string, string[] | undefined> = {
        category: c.categories && Object.keys(c.categories),
        type: c.types && Object.keys(c.types),
        outlet: mod.outlets && Object.keys(mod.outlets),
      };
      for (const f of fields.filter((f) => f.type === 'select')) {
        const expected = choices[f.name];
        if (expected) expect(values(f), `${collection}.${f.name}`).toEqual(expected);
        for (const r of raws.filter((r) => r.collection === collection && r.data[f.name] !== undefined))
          expect(values(f), `${r.collection}/${r.id}.${f.name}`).toContain(r.data[f.name]);
      }
    }
  });
});
