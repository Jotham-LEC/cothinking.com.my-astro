# jothamlim.com and cothinking.com.my (Astro)

Two Astro 7 sites in one npm workspace: the owner's digital gardens,
Markdown content collections with a garden layer on top (Explorer, `[[wiki
links]]`, backlinks, graph, ⌘K search, feeds, sitemap, JSON-LD, share cards).
Content is Markdown edited by hand or in Pages CMS (`.pages.yml`, which
commits to the repo like anyone else), reviewed with `astro preview`,
served by two Cloudflare Workers. Every page is prerendered and served as a
static asset; the only server code is cothinking.com.my's enquiry form, an Astro
Action (`src/actions`) and `/contact/send`, the one page rendered on request,
through `@astrojs/cloudflare` (jothamlim.com has no adapter). Everything else
is what Astro ships; the custom parts are listed under "What is custom".

## Map

```
package.json           workspaces: packages/garden, sites/*; root scripts run both sites
.pages.yml             Pages CMS: both sites' collections and fields, the body a Markdown code editor (tests/pages-cms.test.ts keeps it in step)
packages/garden/       @cothinking/garden: the shared code and its runtime dependencies (no site's name in it)
  config.mjs           gardenConfig({ root, site, otherSite, adapter?, env? }): the Astro config both sites use
  content.ts           the schema pieces: base(image), dated, loader (content.config.ts imports it as @garden/content.ts)
  lib/                 the garden layer, plain TypeScript (tests cover it): see "How a page is built"
  lib/markdown/        the remark/rehype plugins and the Shiki transformer
  routes/              the routes every site has (404, feed, graph, llms, robots, share cards, Markdown copies), injected by config.mjs
  components/          23 .astro components; layouts/Layout.astro is the shell
  scripts/             one TypeScript module per client behaviour, each imported by the component that owns the markup
  styles/              tokens.css (the only colours), shell.css (the grid and its states), components.css, site.css
  assets/              fonts (woff2 for the pages, ttf for the cards), icons (SVG components), portrait.jpg (the header, the share cards, cothinking.com.my's About me)
  tests/               markdown, garden (the lib on a made-up site), sites (both real sites), tokens, pages-cms
sites/<site>/          one Astro root each: jothamlim, cothinking
  astro.config.mjs     gardenConfig(...) with the site's config and the other site's
  src/site.config.ts   the site: name, URL, collections, navigation, redirects, author, SEO, GTM (`satisfies SiteConfig`)
  src/content.config.ts  the collections' schemas (zod, strict)
  src/content/<collection>/<id>.md   the pages
  src/assets/          the pictures the views draw with <Image> (cothinking.com.my's hero), icons, and media/: the pictures the content embeds (Astro optimises them all)
  public/              what is served as is: PDFs and their previews, the SVG diagram pairs, favicons, logos, _headers, and jothamlim's /media/profile-400.jpg (a stable URL for the JSON-LD and the home page)
  src/pages/           the site's own routes: one file per view, [slug].astro for the plain pages (the shared ones are injected)
  src/components/      the site's own views (cothinking's calculator/: a question as its kind asks, and the icon map); src/styles/site.css imports the garden's and adds its @source folders
  src/lib/             the site's own helpers on Astro entries (jothamlim: listing.ts, the archives' order, and projects.ts, the AI labels; cothinking: problems and work in order, related (reference fields), contact (the email and phone, written once), stack (the website cost calculator's questions in four steps, single, multiple or slider, its stacks with their layers, and the scoring), cost (the market rates it shows, and the page prints as tables for crawlers: build, what each need adds, yearly, five years, what quotes leave out), enquiry (the enquiry form's schema, emails and checks), campaign (the website refresh's scope and its limited-time price, places and last day: /website-refresh, the home hero, the header link and the calculator read it))
  src/actions/         cothinking only: the Astro Actions (index.ts: `enquiry`, the form's back end; see Deploy)
  tests/               build.test.ts (reads the build: dist/, or dist/client with an adapter), smoke.mjs (Playwright against the preview); cothinking: enquiry.test.ts
scripts/               snapshot.mjs and diff-snapshot.mjs: compare two builds page by page; dist.mjs: where a build's pages are; note.mjs: `npm run note "Text"`
```

## How a page is built

`sites/jothamlim/src/pages/essays/[slug].astro` gets the entry with Astro's
`getCollection`/`render` and hands it to `<Entry entry={entry}>`
(`garden/components/Entry.astro`: breadcrumbs, title, outline, body, pager,
rail), which renders inside `layouts/Layout.astro` (the shell) with the head
from `lib/seo.ts`.

- **The garden's model** is `lib/entry.ts`: every content entry becomes a
  `SiteEntry` (address, title, dates, body, the opening paragraphs, and the
  fields the garden reads, `null` where a site has none) through `toSiteEntry`.
  `lib/load.ts` `garden()` loads them once per build: `live` (published),
  `siteEntryOf(astroEntry)`, `explorer`, `graph`, `htmlOf()`. `SiteEntry` stays
  inside `lib/` and the garden's components: **a site's view works on Astro
  entries** (`CollectionEntry<'x'>`, `entry.data.*`; any collection's is
  `AstroEntry`, `lib/load.ts`), gets an address from
  `urlOf(entry)` (`lib/load.ts`), and hands the entry to `<Entry entry>` or
  `<Layout entry>`, which look up the rest; no site view awaits `garden()`
  (a site's feed endpoint does, to hand it to `lib/feed.ts`).
  `descriptionOf(entry)` (`lib/entry.ts`) is what a page is about everywhere:
  the head, the share card, llms.txt and listing cards. A view gets it with
  `describeEntry(entry)` (`lib/load.ts`), the one bridge from an Astro entry to
  its SiteEntry, since the opening paragraphs exist only there; for order it
  sorts on `entry.data` (`order`, the title with `naturalCompare`).
- **The site's config is imported, never passed.** A site's views import
  `site` from `@site/site.config.ts` (with its literal types); the garden's
  components and routes import `site` from `lib/load.ts` (the same object,
  typed `SiteConfig`); `lib/` functions take it as a parameter.
- **A site tells the garden two things**, the only `@site` imports the
  garden makes: `src/site.config.ts` (the config) and `src/styles/site.css`.
  `garden()` loads every collection the config lists. `lib/site.ts` types the
  config; a collection's `landing` makes it a section under that page, `path`
  says where its pages live (`/<landing>` unless set), `article`,
  `feed`, `order`, `explorer` (`all`, `with-body`, `by-year`,
  `by-category`, `by-type`), `categories`, `types` (a collection with types
  is a stream of posts: paged by date, no "last updated"), `markdown` (each
  page also as `<address>.md`, with a Copy as Markdown button, llms.txt's
  link, and an edit link when the site sets `editUrl`), `graphSection`
  and `graphColour` say the rest. A `by-category` collection's pages go by
  `order`, then A–Z, within each category, and the pager walks them in that
  order (a series by `part`, then on). The garden names one collection, `pages`
  (the plain pages: `pages/home` is `/`, a landing page is a `pages` entry,
  the palette lists them first); every other one is the config's.
- **Addresses** come from `makeUrlOf(site)` (`lib/entry.ts`): `pages/home` is
  `/`, a page is `/<id>`, any other entry `<path>/<id>`. It is pure, so the
  Astro config and the tests use it too. `[[wiki links]]` and links to a
  page's file (`[text](../essays/x.md)`, the kind Emacs's markdown-mode
  follows; the other site's as `../../../../<folder>/src/content/…`) resolve
  against the link index (`lib/linkIndex.ts` `linkIndex`: lower-cased title and
  `collection/id` → path on this site, full address on the other;
  `fileTarget` reads a link's path from the page's own file) scanned off both
  sites' `src/content` with Astro's own front-matter reader (`lib/scan.ts`
  `lazyIndex`): once per build, on every render in `astro dev`. `garden()`
  builds the graph from this site's own index; the content check builds its
  own from the raw files. The sitemap lists what `inSitemap` (`seo.ts`)
  allows, as llms.txt does.
- **The Markdown pipeline** (`lib/markdown/index.ts`, in `config.mjs`): remark
  `wiki-links`, `file-links` (a link to a page's `.md` file → its address),
  `directives` (remark-directive's `:::tabs`, `:::cards` and `:::steps` made
  their markup; any other directive put back as the text it was); rehype `external-links`, `clean-heading-ids` (GitHub-style, emoji
  cleaned; Astro keeps them), `callouts`, `task-lists` (a task item's checkbox labelled with its text), `excerpt` (the first paragraphs, for
  descriptions), `heading-anchors` (the icon is CSS). Astro does the rest:
  GFM, Shiki in both themes inside the chrome `shiki-code-block.ts` draws, raw
  HTML, images, `headings`.
- **Panels and dialogs** are the platform's: the Explorer is
  `<aside id="explorer" popover>` (a drawer the header's `popovertarget`
  button opens, light-dismissed, no JS needed; the sticky column from lg
  outside a room: `styles/shell.css`); the palette and keys card are
  `<dialog closedby="any">`, opened with `showModal()`, which puts an open
  drawer away. Reader mode is `<html data-hide-explorer data-hide-rail>`
  (a site can turn it off, and the search box down to an icon, with
  `site.config.ts` `headerTools`; cothinking.com.my does). The header's last
  `navigation.header` link is its one filled call to action (cothinking.com.my:
  the website cost calculator); a WhatsApp link would be a green one. A
  room is `.shell[data-room]` (its whole `<main>` is in the search index, as
  no `<Entry>` marks it); the status line's mode is CSS (READER from
  `html[data-hide-explorer]`, SEARCH from `body:has(#palette[open])`).
- **Aliases and processor.** `@site/*` and `@garden/*` come from each
  site's `tsconfig.json` `paths` (`@site/*` → that site's `src/*`,
  `@garden/*` → `packages/garden/*`), which Astro turns into Vite aliases
  (https://docs.astro.build/en/guides/imports/#aliases). So one garden file
  imports whichever site is being built, and `content.config.ts` can import
  `@garden/content.ts` and `site.css` can `@import '@garden/styles/site.css'`.
  The aliases exist once Vite is set up, so the files that set it up use
  relative paths: `astro.config.mjs` (to `config.mjs` and both
  `site.config.ts`) and what `site.config.ts` imports (cothinking's
  `lib/contact.ts`). The workspace package `@cothinking/garden` is a
  dependency of each site only so that npm installs its dependencies;
  nothing imports it by that name. `config.mjs` sets `markdown.processor: unified()`
  instead of Astro 7's default Sätteri, because the plugins above are remark
  and rehype plugins.
- **Never use `Astro.url`** for a page's address: `build.format: 'file'`
  makes it `/x.html`. Pass `path`.

| Behaviour | Script | Owned by |
| --- | --- | --- |
| theme toggle, reader mode | `theme.ts`, `reader.ts` | Header |
| folders, scroll, focus on open | `explorer.ts` | Explorer |
| ⌘K search (Pagefind) | `palette.ts`, `pagefind.ts` | Palette (NotFound uses pagefind too) |
| vim keys, `?`, Ctrl+K hint | `keys.ts` | Keys |
| progress bar, scroll position | `progress.ts` | Statusline |
| scroll spy | `outline.ts` | Outline |
| hover previews, zoom, heading links, code copy, tabs | `popovers.ts`, `zoom.ts`, `heading-links.ts`, `code-copy.ts`, `tabs.ts` | Prose |
| Copy as Markdown | `copy-markdown.ts` | PageHeader |
| the enquiry form (cothinking): the action in place, field errors, UTM tags, Turnstile late | `quote-form.ts`, `turnstile.ts` | QuoteForm |
| the local graph (d3-force) | `graph.ts` | Rail, so d3 ships only on rail pages |

Styles: `tokens.css` is the only file with a colour (`light-dark()` values;
the toggle sets `<html data-theme>`); `site.css` hands them to Tailwind v4
utilities; `shell.css` is the grid, the drawer, reader mode, the status
line's mode and `.light-only`/`.dark-only`; `components.css` styles markup no
component writes (plugins' output, raw HTML in content, what the scripts
build). The share cards read their four colours off `tokens.css`
(`lib/cardColours.ts`; `tests/tokens.test.ts` guards the lines' shape).

### Injected routes

`config.mjs` adds these to every site (Astro's `injectRoute`, from an inline
integration), so a site's `src/pages/` holds only its own views. Each reads
`garden()`, so `@site` is the site being built.

| Address | File (`packages/garden/routes/`) | What |
| --- | --- | --- |
| `/404` | `404.astro` | the 404 page (`components/NotFound.astro`), which `wrangler.jsonc` serves for a missing page |
| `/feed.xml` | `feed.xml.ts` | the site feed, every dated collection (`lib/feed.ts`); a section's feed is the site's own file |
| `/graph.json` | `graph.json.ts` | the pages and links the rail's graph draws (`lib/graph.ts`) |
| `/llms.txt` | `llms.txt.ts` | the site for language models (`lib/textFiles.ts`) |
| `/<path>.md` | `[...uri].md.ts` | a page of a `markdown` collection as Markdown, its links full addresses (`lib/markdownCopy.ts`), resolved against the pipeline's link index (`virtual:garden/link-index`, from `config.mjs`) |
| `/og.png` | `og.png.ts` | the home page's share card (`lib/ogCard.ts`) |
| `/og/<path>.png` | `og/[...uri].png.ts` | every other page's share card |
| `/robots.txt` | `robots.txt.ts` | the base file: every crawler allowed, and the sitemap (`lib/textFiles.ts`); which bots to turn away is the zone's, not the repo's (cothinking.com.my's Cloudflare managed robots.txt puts its AI-training block in front of it) |

## Recipes

- **A page**: `src/content/<collection>/<id>.md` (`[a-z0-9-]` only) with
  `title`, `date` on a dated collection, optional `description`, `image`
  (a file under `src/assets/media`, referenced relatively), `updated`,
  `draft: true`, `seo` (`title`, `description`, `canonical`, `og_type`
  (only `profile`, on a person's home page), `noindex`; a noindex page is left out of the sitemap and llms.txt). Headings start at `##` (the check fails otherwise); `[[Title]]` links a page on
  either site, and so does `[text](../<collection>/<id>.md)` by its file (the
  one `C-c C-o` follows in Emacs; the other site's by its path into that site,
  `../../../../<folder>/src/content/…`), and the check fails on one that names
  no published page; `> [!NOTE] Title` is a callout; `:::tabs` (a
  `::tab[Label]` before each panel), `:::cards` (around a list) and
  `:::steps` (around an ordered list) are the content components (a fence
  holding another takes one more colon: `::::steps`), and a page's `.md`
  copy drops their fences; raw HTML is allowed
  (`<img class="wiki-logo-light">`/`-dark` pairs, `<figure class="wiki-pdf">`,
  `<a class="button">`).
- **A note** (jothamlim): a page in `src/content/notes/`, its id its date
  and minute (`2025-01-16-1314.md`; never only digits, which `/notes/2`
  takes), `type: photo` when it shows a picture or video (else `text`, the
  default); pictures under `src/assets/media/notes/`, a video under
  `public/media/notes/` as a raw `<video>`.
- **A project** (jothamlim, the portfolio): a page in
  `src/content/projects/` with `category` (`site.config.ts`
  `collections.projects.categories`, also `/projects`'s sections), and where
  they apply `order` within it, `role` (what the owner did), `client`, `ai`
  (`assisted` or `none`, printed as such) and `image` (its card and share
  image; wanted in campaigns, websites and videos, which are picture cards).
  Open with what it is and who it was for; the technical detail goes under
  "How it works". The Writing section and the Ultimate Circle card are
  written in `src/pages/projects/index.astro`.
- **A page with its own view**: a file in `src/pages/` that `getEntry`s the
  landing entry, and its id in `[slug].astro`'s `OWN` list (a page in both
  places fails the build: `prerenderConflictBehavior`).
- **A front-matter field**: the collection's schema in `content.config.ts`;
  views read `entry.data.<field>`; and its field in `.pages.yml` (a choice
  from `site.config.ts` listed there too: the test says when it is not). A
  field the garden should read on every site goes into `SiteEntry` and
  `toSiteEntry`.
- **A collection**: a schema in `content.config.ts`, its collection in
  `.pages.yml`, its entry in
  `site.config.ts` `collections` (with a `path` if its pages should not sit
  under the landing page), a landing page and its `explorer` item, a
  page file for its route (`src/pages/<landing>/[slug].astro`), and the
  landing's own view (`src/pages/<landing>/index.astro`) with its id in
  `[slug].astro`'s `OWN` list. For a section feed, `feed: true` (the
  `<link rel="alternate">` to `/<collection>/feed.xml`, by the collection's
  name, not its `path`) and the endpoint itself,
  `src/pages/<collection>/feed.xml.ts` (copy jothamlim's essays one: an
  endpoint, not a view, so it passes `await garden()` to `feedOptions`). Its graph colour is `graphColour`, 1 to 5, the
  `--site-graph-<n>` tokens in `styles/tokens.css` (5 is the site's own
  pages); a sixth would be a token there, its `--color-graph-6` line in
  `styles/site.css` and its class in `scripts/graph.ts` `COLOURS`.
- **A behaviour**: a `scripts/<name>.ts` exporting `init<Name>()`, imported
  by a `<script>` in the component that owns the markup. `init<Name>()`
  only finds the markup and binds the listeners; the handlers are
  module-level functions, over one small state object where they share
  one (`palette.ts` `Palette`, `popovers.ts` `Previews`, `keys.ts` `Keys`,
  `graph.ts` `Pointer`, `outline.ts` `Outline`), or over the element
  (`explorer.ts`). Talk to another
  component through the platform (`showModal()`, `hidePopover()`).
- **A form** (cothinking): an Astro Action in `src/actions/index.ts`
  (`accept: 'form'`), its zod schema with the field names, limits,
  messages and types in `src/lib/<form>.ts` (pure: tests import it; the
  component and its script take `LIMITS` and `type Field` from it, the
  script only types, so zod stays on the server). The script calls
  `actions.<name>(formData)` and puts `isInputError(error)`'s `fields`
  under their fields; without JavaScript the form posts to a page with
  `export const prerender = false` that calls `Astro.callAction` and draws
  the form again with its values and errors (`/contact/send`), listed in
  `wrangler.jsonc` `run_worker_first`. Secrets go in `astro.config.mjs`
  `env.schema` (read from `astro:env/server`), then `wrangler secret put`
  and `.dev.vars`.
- **A site**: `sites/<name>/` with `astro.config.mjs`, `tsconfig.json`,
  `wrangler.jsonc`, `package.json`, `src/site.config.ts`,
  `src/content.config.ts`, `src/styles/site.css`, `src/pages/`, and a
  `pages` collection with a `home` entry (the garden's one named
  collection: `/`); name it in
  the other site's `site.config.ts` `otherSite` (`folder` is its folder
  under `sites/`) and import its config as `otherSite` in the other site's
  `astro.config.mjs`. Give it a dev and a
  preview port in the root `package.json` `dev` and `preview` scripts, and
  the preview port as `PREVIEW_URL`'s default in its `tests/smoke.mjs`.

## Commands

```sh
npm run check         # both sites: astro sync, astro check (0 errors expected)
npm test              # vitest: the markdown pipeline, the lib, both sites' content, navigation and redirects (check.ts), tokens, and dist/ when built
npm run build         # both sites, each into sites/<site>/dist
npm run build:force   # the same, with Astro's content cache cleared: after changing a Markdown plugin (see Verify)
npm run dev           # both sites' astro dev in the background: jothamlim :4321, cothinking :4322
npm run preview       # both sites' last build: jothamlim :4331, cothinking :4332 (in workerd, the form and /contact/send with it)
npm run stop          # stops every dev and preview server
npm run format        # prettier
npm run note "Text"   # a new jothamlim note, named for the local minute; prints its path
npm run <dev|build|preview|check|smoke> -w sites/<site>   # one site
```

## Verify

`npm run check && npm test && npm run build:force`, then `npm run preview` and
`npm run smoke -w sites/<site>` (Playwright against the preview). Install its
Chromium once, matching the `playwright` pin in `package.json`, with
`npx playwright install chromium`. For a refactor:
`node scripts/snapshot.mjs <site> before.json`, change, build,
`node scripts/snapshot.mjs <site> after.json`, then
`node scripts/diff-snapshot.mjs before.json after.json --allow allow.txt`
(`<url-glob> <field>` lines, the fields including `head` (every `<meta>`),
`jsonld` and `body` (the text of `<main>`); `files`, `feeds`, `graph`,
`llms`… whole).

Two Astro behaviours to know: rendered Markdown is cached until the file or
the config changes, so after changing a plugin run `npm run build:force`
(`npm run build -- --force` does not work: npm keeps the flag; deploys always
force); and a page's `[[wiki link]]` to a renamed page refreshes in dev
when that page is next saved (or on restart), as its render is cached too.

## Deploy

Each site is a Worker (`wrangler.jsonc`: `not_found_handling: "404-page"`,
`html_handling: "drop-trailing-slash"`), a Custom Domain at jothamlim.com
and cothinking.com.my, both in the owner's account (`account_id`). jothamlim.com's
is static assets only (`dist/`). cothinking.com.my's is built by
`@astrojs/cloudflare` (`astro.config.mjs`: `prerenderEnvironment: 'node'`,
`imageService: 'compile'`; `config.mjs` turns sessions off, so no KV): the
pages in `dist/client` are assets, served first and free, and the script in
`dist/server` (`main: "@astrojs/cloudflare/entrypoints/server"`; the build
writes the full config to `dist/server/wrangler.json`) runs only for
`run_worker_first: ["/contact/send", "/_actions/*"]` (listed because a form the
browser posts itself, a navigation, is otherwise answered by the assets with
a 405). The adapter writes the `redirects` as 301s in `_redirects`. The
enquiry form (`components/QuoteForm.astro`, on `<Enquiry>` and `/contact`)
calls the `enquiry` action (`src/actions/index.ts`, its rules in
`src/lib/enquiry.ts`): Astro checks the fields against the schema (errors by
field) and the origin; the handler drops spam silently (a honeypot, the fill
time), checks Turnstile's token (`siteverify`; the widget renders when the
visitor first moves into the form, `scripts/turnstile.ts`), and emails the
enquiry to the owner through Resend, from `enquiries@cothinking.com.my` with the
visitor as Reply-To, then a confirmation to the visitor (fixed words, sent
in `locals.cfContext.waitUntil` after the answer, so the form can't relay a
message to a stranger); the script then goes to `/thanks`. Without
JavaScript the form posts to `/contact/send`, which calls the action with
`Astro.callAction` and redirects to `/thanks` or draws the contact page
again with the form refilled (Turnstile needs JavaScript, so there the
visitor is pointed to email and WhatsApp). Secrets: the Worker secrets
`RESEND_API_KEY` and `TURNSTILE_SECRET_KEY` (`wrangler secret put`; deploys
keep them; `astro dev` and `astro preview` read `.dev.vars`, which git
ignores: the Turnstile test secret `1x0000000000000000000000000000000AA`
passes), typed by `astro:env`; the public `TURNSTILE_SITE_KEY` is written
in at build, from the repository variable of that name in CI and
Cloudflare's test key anywhere else. **Every push to `main` deploys both**
(`.github/workflows/deploy.yml`: check, a forced build, the garden's tests
(after the build, so the test that every entry has its page in the build
runs), the site's build tests, then `wrangler deploy`, with the repository
secret `CLOUDFLARE_API_TOKEN`, a token scoped to Workers Scripts and the two
zones, and for cothinking.com.my the variable `TURNSTILE_SITE_KEY`, without which
a deploy stops; pull requests only build). CI is the only way to deploy: there is no
manual deploy script; to ship, merge to `main`. `public/_headers` caches `/_astro/*` a year (pages are revalidated) and
sets the security headers on every response (HSTS without subdomains,
`nosniff`, a referrer policy, `SAMEORIGIN` framing, a same-origin opener
policy, a permissions policy, and a CSP that leaves scripts alone:
`frame-ancestors`, `base-uri`, `object-src`, `upgrade-insecure-requests`).

## Glossary

| Term | Meaning |
| --- | --- |
| **SiteEntry** | The garden's own shape for any entry of either site: address, title, dates, body, opening paragraphs and the fields the garden reads (`lib/entry.ts`). |
| **AstroEntry** | `CollectionEntry<CollectionKey>`: an entry as Astro returns it, from any collection of the site being built; what a site's views hold and hand to `<Entry>`/`<Layout>` (`lib/load.ts`). |
| **`garden()`** | The one thing a component awaits: the published entries, the Explorer and the graph, built once per build (`lib/load.ts`). |
| **`live`** | `garden().live`: the published entries (no `draft: true`), the ones a reader can see. |
| **Landing page** | The `pages` entry a section hangs under (`/essays` for the essays); a collection's `landing` in `site.config.ts` names it. |
| **Section** | A collection with a landing page: its pages are children in breadcrumbs, the Explorer and the graph. |
| **Room** | A full-width page with no Explorer column and no rail (`<Layout room>`): every cothinking.com.my page that sells (home, Websites, How I work, Work, the website refresh, the calculator, contact), its plain pages (privacy, terms) and case studies; the wiki and the problems keep the shell. |
| **Rail** | The right-hand column about the current page: graph, outline, "Linked from" (`components/Rail.astro`). |
| **Explorer** | The site as one tree on the left, from `navigation.explorer` plus each section's pages (`lib/explorer.ts`). |
| **Link index** | Lower-cased title and `collection/id` → address over both sites' published pages: what `[[Title]]` and `[text](x.md)` resolve against (`lib/linkIndex.ts`). |
| **`OWN`** | The list in a site's `src/pages/[slug].astro` of the `pages` entries with a view of their own file (the home page, the landings); `[slug].astro` builds the rest. |

## What is custom, and deviations

Custom: `lib/*` (the garden layer), the Markdown plugins, the scripts, the
satori share cards, the smoke tests, the snapshot scripts. Native: content
collections, `render()`, `getStaticPaths`/`paginate`, endpoints, `redirects`
(jothamlim.com: meta-refresh pages, status 200, by the owner's choice;
cothinking.com.my: 301s in `_redirects`, the adapter's, accepted by the owner on
2026-12-03), Astro Actions, `astro:env`, the fonts API, `<Image>`, Shiki,
`@astrojs/sitemap`, `@astrojs/rss`, `@astrojs/cloudflare`, Pagefind
(`astro-pagefind`), Tailwind through Vite, popovers and dialogs.

Deviations from the old Laravel sites: `/notes/2` instead of `?page=2`;
heading ids are GitHub-style; `og:image` is a satori card or the entry's own
optimised image; feeds carry the page's HTML; no PDF redirects; the search is
Pagefind; the sitemap is `/sitemap-index.xml`; the 404's host, path and
suggestions are filled in by the browser; an image's title is not a caption.
