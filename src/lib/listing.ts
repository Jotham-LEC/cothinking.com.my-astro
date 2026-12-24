// A collection's published entries, as Astro's entries: what every view lists and
// every route builds. An ordered collection's go by their `order`, as the tree has them.
import { getCollection, type CollectionEntry, type CollectionKey } from 'astro:content';

type Ordered = 'pages' | 'problems' | 'work';

export async function published<C extends CollectionKey>(collection: C): Promise<CollectionEntry<C>[]> {
  return getCollection(collection, (e: CollectionEntry<CollectionKey>) => !e.data.draft);
}

export async function inOrder<C extends Ordered>(collection: C): Promise<CollectionEntry<C>[]> {
  return (await published(collection)).sort((a, b) => a.data.order - b.data.order);
}
