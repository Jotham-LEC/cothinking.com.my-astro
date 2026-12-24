// cothinking.com.my's collections: the base fields every page has, the seo
// block and the loader, then each collection; the enums from site.config.ts.
// A reference names another entry as `collection/id` (the tests' content
// check says when it names no page).
import { defineCollection, type SchemaContext } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { site } from './site.config.ts';

/** The SEO group: a title and description of its own, where it was first published, and whether to index it. */
const seo = z
  .object({
    title: z.string(),
    description: z.string(),
    canonical: z.url(),
    noindex: z.boolean(),
  })
  .partial()
  .strict();

const dated = { date: z.coerce.date() };

/** Every page's fields: title, description, a picture (a file under src/assets, optimised by Astro), dates, draft, seo. */
const base = (image: SchemaContext['image']) => ({
  title: z.string().min(1),
  description: z.string().optional(),
  image: image().optional(),
  updated: z.coerce.date().optional(),
  draft: z.boolean().default(false),
  seo: seo.default({}),
});

const loader = (name: string) => glob({ pattern: '**/*.md', base: `./src/content/${name}` });

const reference = z.string().regex(/^[a-z_]+\/[\w-]+$/);
const ordered = { order: z.number().int() };

/** The site's own pages: each has a file in src/pages (or [slug].astro for the plain ones). */
const pages = defineCollection({
  loader: loader('pages'),
  schema: ({ image }) =>
    z
      .object({
        ...base(image),
        ...ordered,
        related_wiki: z.array(reference).optional(),
      })
      .strict(),
});

/** The problems I fix: the offer (`what_i_do`, a case study), then the how-to. */
const problems = defineCollection({
  loader: loader('problems'),
  schema: ({ image }) =>
    z
      .object({
        ...base(image),
        ...dated,
        ...ordered,
        what_i_do: z.string().optional(),
        case_study: z.array(reference).max(1).optional(),
        case_study_line: z.string().optional(),
      })
      .strict(),
});

/** The wiki: articles by category (each by `order`, then A–Z), some in a series (`series`, `part`). */
const wiki = defineCollection({
  loader: loader('wiki'),
  schema: ({ image }) =>
    z
      .object({
        ...base(image),
        ...dated,
        category: z.enum(Object.keys(site.collections.wiki.categories)).optional(),
        order: z.number().optional(),
        related_pages: z.array(reference).optional(),
        series: z.string().optional(),
        part: z.number().int().optional(),
      })
      .strict(),
});

/** The websites I have built: a tile each, and a case study when there is a write-up. */
const work = defineCollection({
  loader: loader('work'),
  schema: ({ image }) =>
    z
      .object({
        ...base(image),
        ...ordered,
        website: z.url().optional(),
        year: z.number().int().optional(),
        kind: z.string().optional(),
        eyebrow: z.string().optional(),
        quote: z.string().optional(),
        quote_by: z.string().optional(),
        quote_role: z.string().optional(),
        quote_photo: image().optional(),
        stats: z.array(z.object({ value: z.string(), label: z.string() }).strict()).optional(),
      })
      .strict(),
});

export const collections = { pages, problems, wiki, work };
