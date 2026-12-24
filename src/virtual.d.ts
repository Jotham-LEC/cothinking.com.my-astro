// The modules astro.config.mjs makes up for Vite.
declare module 'virtual:link-index' {
  /** The link index the Markdown pipeline resolves against: the site's published pages (lib/scan.ts `siteIndex`). */
  export const linkIndex: () => import('./lib/linkIndex.ts').LinkIndex;
}
