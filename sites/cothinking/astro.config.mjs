// @ts-check
// Relative paths, not @garden/@site: this file is what sets Vite up, so the
// tsconfig aliases do not exist yet when it loads.
import cloudflare from '@astrojs/cloudflare';
import { envField } from 'astro/config';
import { gardenConfig } from '../../packages/garden/config.mjs';
import { site as otherSite } from '../jothamlim/src/site.config.ts';
import { site } from './src/site.config.ts';

export default gardenConfig({
  root: new URL('.', import.meta.url),
  site,
  otherSite,
  // The enquiry form is an Astro Action (src/actions), and /contact/send, where it lands without JavaScript, is
  // rendered on request: both run in the Worker. Every other page is still a static file. Prerendering stays
  // on Node (the garden reads src/content with node:fs; the share cards use resvg), and images are optimised
  // at build with sharp, as before.
  adapter: cloudflare({ prerenderEnvironment: 'node', imageService: 'compile' }),
  env: {
    schema: {
      // Turnstile's site key is public, written into the page at build. CI builds with the real one (the
      // repository variable TURNSTILE_SITE_KEY); anywhere else it is Cloudflare's test key, which always passes.
      TURNSTILE_SITE_KEY: envField.string({
        context: 'client',
        access: 'public',
        min: 1,
        default: '1x00000000000000000000AA',
      }),
      // Worker secrets (`wrangler secret put`; locally .dev.vars). Optional here so a missing one is the
      // action's "didn't send" answer, with my email and number, not a crash.
      TURNSTILE_SECRET_KEY: envField.string({ context: 'server', access: 'secret', optional: true }),
      RESEND_API_KEY: envField.string({ context: 'server', access: 'secret', optional: true }),
    },
  },
});
