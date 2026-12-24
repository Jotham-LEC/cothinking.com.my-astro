// The site as a graph: every published page is a node, every wiki link, file
// link or Markdown link from one body to another page an edge. /graph.json and the
// rail's "Linked from" both read it, so they always agree.
import { indexByUrl, isSectionPage, keyOf, type SiteEntry } from './entry.ts';
import { linkedPages } from './links.ts';
import { naturalCompare } from './natural.ts';
import type { SiteConfig } from './site.ts';
import type { LinkIndex } from './linkIndex.ts';

export type GraphNode = { id: string; title: string; url: string; section: string; section_title: string };
export type Graph = { nodes: GraphNode[]; links: { source: string; target: string }[] };

/** Each section's colour token (`graphColour` in site.config.ts), for scripts/graph.ts. */
export const graphColours = (site: SiteConfig): Record<string, number> =>
  Object.fromEntries(
    Object.entries(site.collections).flatMap(([handle, c]) => (c.graphColour ? [[handle, c.graphColour]] : [])),
  );

export function buildGraph(live: SiteEntry[], site: SiteConfig, index: LinkIndex): Graph {
  const urls = indexByUrl(live);
  const links: Graph['links'] = [];
  for (const page of live) {
    const seen = new Set<string>();
    for (const target of linkedPages(page, index, urls)) {
      const id = keyOf(target);
      if (id === keyOf(page) || seen.has(id)) continue;
      seen.add(id);
      links.push({ source: keyOf(page), target: id });
    }
  }
  return {
    nodes: live.map((p) => ({
      id: keyOf(p),
      title: p.title,
      url: p.url,
      section: isSectionPage(p, site) ? p.collection : '',
      section_title: isSectionPage(p, site) ? (site.collections[p.collection]?.title ?? '') : '',
    })),
    links,
  };
}

/** The pages that link to one, by title. */
export function backlinks(graph: Graph, page: SiteEntry): GraphNode[] {
  const id = keyOf(page);
  const sources = new Set(graph.links.filter((l) => l.target === id).map((l) => l.source));
  return graph.nodes.filter((n) => sources.has(n.id)).sort((a, b) => naturalCompare(a.title, b.title));
}
