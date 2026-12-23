# cothinking.com.my

The source of [cothinking.com.my](https://cothinking.com.my): an
[Astro](https://astro.build) site, the business site of CoThinking. `garden/`
is the layer under it (Explorer, wiki links, backlinks, graph, search);
`src/` is the site: its pages, the website cost calculator and the enquiry
form.

## Quick start

You need Node 22.23.4 or newer (what Astro 7.4 requires; CI uses 24) and npm.

```sh
npm install
npm run dev          # http://localhost:4322
```

The enquiry form reads its secrets from `.dev.vars` (git ignores it); see
"Deploy" in `AGENTS.md`.

## Write a page

A page is a Markdown file in `src/content/<collection>/`, named with
lower-case letters, digits and dashes: that name is its address. For a wiki
page:

```md
---
title: What is DMARC?
date: 2026-10-22
category: email-and-security
description: One line, for search results and the share card.
---

## The short answer

Link the site's other pages by title: [[Speed to lead: why the first reply decides the deal]],
or by their file, which Emacs follows with C-c C-o: [Speed to lead](speed-to-lead.md).
```

Pictures go under `src/assets/media/` and are referenced with a relative
path; Astro resizes and optimises them. `draft: true` keeps a page out of the
build.

## Check, build, deploy

```sh
npm run check        # types
npm test             # the code, and every page's links and references
npm run build        # the site into dist/
npm run preview      # the build at :4332
```

There is no manual deploy: every push to `main` checks, builds, tests and
deploys the site to Cloudflare (`.github/workflows/deploy.yml`).

## Where to go next

`AGENTS.md` is the map: how a page is built, what the garden is, the
recipes for a new page, collection, behaviour or form, and how to verify a
change.
