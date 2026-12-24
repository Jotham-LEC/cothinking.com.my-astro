// The work collection's helpers: whose work an entry is, and its pull quote.
import type { CollectionEntry } from 'astro:content';

type Work = CollectionEntry<'work'>;

/** Work for a CoThinking client (its `kind` says so), not in-house work from before. */
export const isClientWork = (work: Work): boolean => work.data.kind?.startsWith('CoThinking client') ?? false;

/** The first work entry with a testimonial, as a pull quote. */
export const testimonialOf = (work: Work[]) =>
  work.find((c) => typeof c.data.quote === 'string' && c.data.quote !== '') ?? null;
