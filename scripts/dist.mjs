// Where a site's built pages are: dist/client for a site built with an adapter (cothinking.com.my: Astro puts the
// static files there and the Worker in dist/server), else dist/ (jothamlim.com). The build tests and
// snapshot.mjs read the site from here.
import fs from 'node:fs';
import path from 'node:path';

/** @param {string} siteRoot the site's folder (the repository's root) @returns {string} */
export function builtDir(siteRoot) {
  const dist = path.join(siteRoot, 'dist');
  const client = path.join(dist, 'client');
  return fs.existsSync(client) ? client : dist;
}
