// /og.png: the home page's share card, which listings without an entry share too.
import type { APIRoute } from 'astro';
import { garden } from '../lib/load.ts';
import { site } from '../site.config.ts';
import { home } from '../lib/entry.ts';
import { cardFor } from '../lib/share.ts';
import { renderCard } from '../lib/ogCard.ts';

export const GET: APIRoute = async () => {
  const { live } = await garden();
  const page = home(live);
  if (!page) return new Response(null, { status: 404 });
  const png = await renderCard(cardFor(page, site, live));
  return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } });
};
