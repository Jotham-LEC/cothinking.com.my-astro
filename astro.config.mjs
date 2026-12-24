// @ts-check
// The Astro config. Relative paths only: this file is what sets Vite up.
import { fileURLToPath } from 'node:url';
import cloudflare from '@astrojs/cloudflare';
import { defineConfig, envField, fontProviders } from 'astro/config';
import { unified } from '@astrojs/markdown-remark';
import pagefind from 'astro-pagefind';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import { wikiRehypePlugins, wikiRemarkPlugins } from './src/lib/markdown/index.ts';
import { codeBlock } from './src/lib/markdown/shiki-code-block.ts';
import { scanEntries, siteIndex } from './src/lib/scan.ts';
import { sitemapOptions } from './src/lib/sitemap.ts';
import { site } from './src/site.config.ts';

const rootUrl = new URL('.', import.meta.url);

/**
 * One self-hosted face (SIL OFL, assets/fonts/LICENSE.md): Aporetic, subset to Latin.
 * @param {string} file
 * @param {number} weight
 * @param {'normal' | 'italic'} style
 * @returns {{ weight: number, style: 'normal' | 'italic', src: [URL] }}
 */
const font = (file, weight, style) => ({
  weight,
  style,
  src: [new URL(`./src/assets/fonts/${file}.woff2`, import.meta.url)],
});

const LINK_INDEX = 'virtual:link-index';

/**
 * `virtual:link-index`: the link index the Markdown pipeline resolves against, for the routes (the Markdown
 * copies), which cannot import this config: the same `siteIndex` on the same files. src/virtual.d.ts types it.
 * @param {URL} rootUrl
 * @returns {import('vite').Plugin}
 */
const linkIndexModule = (rootUrl) => ({
  name: 'link-index',
  resolveId: (id) => (id === LINK_INDEX ? `\0${LINK_INDEX}` : undefined),
  load(id) {
    if (id !== `\0${LINK_INDEX}`) return;
    const file = (/** @type {string} */ path, /** @type {URL} */ base) =>
      JSON.stringify(fileURLToPath(new URL(path, base)));
    return [
      `import { siteIndex } from ${file('src/lib/scan.ts', rootUrl)};`,
      `import { site } from ${file('src/site.config.ts', rootUrl)};`,
      `export const linkIndex = siteIndex(new URL(${JSON.stringify(rootUrl.href)}), site);`,
    ].join('\n');
  },
});

// The link index (`[[Title]]` and `[text](../wiki/x.md)`), from the content on disk: read once in a build, on
// every render in dev.
const index = siteIndex(rootUrl, site);

export default defineConfig({
  site: site.url,
  trailingSlash: 'never',
  build: { format: 'file' },
  // Two page files for one address (a page in [slug].astro's list that has its own file too) fail the build.
  prerenderConflictBehavior: 'error',
  markdown: {
    processor: unified({
      gfm: true,
      // `--`, `...` and straight quotes stay as typed.
      smartypants: false,
      remarkPlugins: wikiRemarkPlugins({ index, root: fileURLToPath(rootUrl) }),
      rehypePlugins: wikiRehypePlugins({ siteUrl: site.url }),
    }),
    // Shiki in both modes (styles/components.css picks the colour by light-dark()), each block in its chrome.
    syntaxHighlight: { type: 'shiki' },
    shikiConfig: {
      themes: { light: 'gruvbox-light-soft', dark: 'gruvbox-dark-soft' },
      defaultColor: false,
      transformers: [codeBlock()],
    },
  },
  integrations: [sitemap(sitemapOptions(scanEntries(rootUrl, site), site)), pagefind()],
  vite: { plugins: [tailwindcss(), linkIndexModule(rootUrl)] },
  // Aporetic Sans for the shell and headings (400 and 700 with italics, 800 for headings), Aporetic Sans Mono
  // for code; layouts/Layout.astro loads them. Prose is in the system sans (styles/site.css `--font-prose`).
  fonts: [
    {
      provider: fontProviders.local(),
      name: 'Aporetic Sans',
      cssVariable: '--font-aporetic-sans',
      fallbacks: ['ui-sans-serif', 'system-ui', 'sans-serif'],
      options: {
        variants: [
          font('aporetic-sans-regular', 400, 'normal'),
          font('aporetic-sans-italic', 400, 'italic'),
          font('aporetic-sans-bold', 700, 'normal'),
          font('aporetic-sans-bold-italic', 700, 'italic'),
          font('aporetic-sans-extrabold', 800, 'normal'),
        ],
      },
    },
    {
      provider: fontProviders.local(),
      name: 'Aporetic Sans Mono',
      cssVariable: '--font-aporetic-mono',
      fallbacks: ['ui-monospace', 'monospace'],
      options: { variants: [font('aporetic-sans-mono-regular', 400, 'normal')] },
    },
  ],
  // Old addresses (site.config.ts `redirects`): the Cloudflare adapter writes them as 301s in `_redirects`.
  redirects: site.redirects ?? {},
  // The enquiry form is an Astro Action (src/actions), and /contact/send, where it lands without JavaScript, is
  // rendered on request: both run in the Worker. Every other page is still a static file. Prerendering stays
  // on Node (lib reads src/content with node:fs; the share cards use resvg), and images are optimised
  // at build with sharp, as before.
  adapter: cloudflare({ prerenderEnvironment: 'node', imageService: 'compile' }),
  // Astro sessions stay off, so the adapter wires no store (Cloudflare's would provision a KV namespace).
  session: false,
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
