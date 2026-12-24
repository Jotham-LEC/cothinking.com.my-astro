// The site feed (lib/feed.ts).
import rss from '@astrojs/rss';
import type { APIRoute } from 'astro';
import { garden } from '../lib/load.ts';
import { site } from '../site.config.ts';
import { feedOptions } from '../lib/feed.ts';

export const GET: APIRoute = async () => rss(await feedOptions(site, await garden()));
