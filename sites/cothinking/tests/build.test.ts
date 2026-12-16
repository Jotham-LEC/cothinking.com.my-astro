// cothinking.com.my's built site (sites/cothinking/dist/client/, the static half of the adapter's build, from `npm run build -w sites/cothinking`):
// what only shows once Astro has put the pages together. Skipped, loudly, when there is no build.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { builtDir } from '../../../scripts/dist.mjs';
import { estimate, LEFT_OUT, RATES, range } from '../src/lib/cost.ts';
import { QUESTIONS, SECTIONS, STACKS } from '../src/lib/stack.ts';

const dist = builtDir(path.resolve(__dirname, '..'));
const built = fs.existsSync(path.join(dist, 'index.html'));
if (!built)
  console.warn(
    'sites/cothinking/dist is missing: run `npm run build -w sites/cothinking`; its build tests are skipped.',
  );
const read = (file: string) => fs.readFileSync(path.join(dist, file), 'utf8');

describe.skipIf(!built)('the cothinking.com.my build', () => {
  it("prints the site's own Google Tag Manager container", () => {
    const home = read('index.html');
    expect(home).toContain('"GTM-K59BBZ9S"');
    expect(home).toContain('ns.html?id=GTM-K59BBZ9S');
  });
  it('draws the rooms on the terminal ground, without the rail or the status line', () => {
    // The sales pages too: a buyer sees the offer, not the wiki's columns.
    for (const room of [
      'index.html',
      'privacy.html',
      'work/ultimate-circle.html',
      'websites.html',
      'how-i-work.html',
      'work.html',
      'website-refresh.html',
      'terms.html',
    ]) {
      const html = read(room);
      expect(html).toMatch(/<body[^>]*class="[^"]*bg-terminal/);
      expect(html).toContain('<div class="shell" data-room>');
      expect(html).not.toContain('id="rail"');
    }
    expect(read('wiki/speed-to-lead.html')).toContain('<div class="shell">');
  });
  it('resizes the work tiles to 800 × 450 and the testimonial photo to 96px', () => {
    const tiles = [...read('work.html').matchAll(/<img src="(\/_astro\/[^"]+\.webp)"[^>]*width="800" height="450"/g)];
    expect(tiles.length).toBe(8);
    const photo = /<img src="(\/_astro\/js-baskets-of-joy-heart-of-joy-hamper[^"]+)"/.exec(read('index.html'))![1]!;
    expect(fs.existsSync(path.join(dist, photo))).toBe(true);
  });
  it('writes each wiki page as Markdown, with its links as full addresses, and llms.txt links the copies', () => {
    const pages = fs.readdirSync(path.join(dist, 'wiki')).filter((f) => f.endsWith('.html'));
    expect(pages.length).toBeGreaterThan(20);
    for (const page of pages) expect(fs.existsSync(path.join(dist, 'wiki', page.replace(/\.html$/, '.md')))).toBe(true);
    const md = read('wiki/what-is-dmarc.md');
    expect(md).toMatch(/^# What is DMARC\?\n\n> /);
    expect(md).toContain('See [Why are our emails going to spam?](https://cothinking.com.my/wiki/why-emails-go-to-spam).');
    expect(md).toContain('[business email compromise](https://cothinking.com.my/wiki/business-email-compromise-malaysia)');
    expect(md).not.toContain('[[');
    expect(read('wiki/blast-stack.md')).toMatch(
      /!\[[^\]]*\]\(https:\/\/cothinking\.com\.my\/_astro\/01-blueprint\.[^)]+\.webp\)/,
    );
    expect(read('llms.txt')).toContain('(https://cothinking.com.my/wiki/what-is-dmarc.md)');
    const html = read('wiki/what-is-dmarc.html');
    expect(html).toContain('data-copy-markdown="/wiki/what-is-dmarc.md"');
    expect(html).toContain(
      'href="https://github.com/Jotham-LEC/cothinking-astro/edit/main/sites/cothinking/src/content/wiki/what-is-dmarc.md"',
    );
  });
  it('writes the old addresses as 301s in _redirects (the adapter’s, not meta-refresh pages)', () => {
    const lines = read('_redirects')
      .trim()
      .split('\n')
      .map((l) => l.trim().split(/\s+/));
    expect(lines).toHaveLength(12);
    expect(lines).toContainEqual(['/articles', '/wiki', '301']);
    expect(lines).toContainEqual(['/wiki/what-is-geo', '/wiki/appearing-in-google-and-ai-search', '301']);
    expect(fs.existsSync(path.join(dist, 'articles.html'))).toBe(false);
  });
  it('keeps /contact a static page, and /contact/send (the form without JavaScript) in the Worker only', () => {
    const contact = read('contact.html');
    expect(contact).toContain('action="/contact/send#get-in-touch"');
    // Turnstile's container, with the test key outside CI; its script loads only when the form is used.
    expect(contact).toMatch(/<div data-turnstile data-sitekey="[^"]+"><\/div>/);
    expect(contact).not.toContain('challenges.cloudflare.com');
    expect(contact).toMatch(/aria-describedby="quote-email-error"/);
    expect(fs.existsSync(path.join(dist, 'contact', 'send.html'))).toBe(false);
    const worker = JSON.parse(fs.readFileSync(path.resolve(dist, '../server/wrangler.json'), 'utf8'));
    expect(worker.assets).toMatchObject({ directory: '../client', not_found_handling: '404-page' });
    expect(worker.routes).toEqual([
      { pattern: 'cothinking.com.my', custom_domain: true },
      { pattern: 'cothink.ing', custom_domain: true },
    ]);
    // Sessions are off: no KV namespace for Cloudflare to provision.
    expect(worker.kv_namespaces ?? []).toEqual([]);
  });
  it('prints every question of the website cost calculator as its kind asks, and the form for its answers', () => {
    const html = read('website-cost-calculator.html').replaceAll('&#39;', "'").replaceAll('&amp;', '&');
    expect(html).toContain('<div class="shell" data-room>');
    for (const s of SECTIONS) expect(html).toContain(`data-section="${s.id}"`);
    for (const q of QUESTIONS) {
      expect(html).toContain(q.title);
      if (q.kind === 'range') {
        expect(html).toMatch(new RegExp(`type="range" name="${q.id}" min="${q.min}" max="${q.max}"`));
        continue;
      }
      const type = q.kind === 'multi' ? 'checkbox' : 'radio';
      for (const c of q.choices) expect(html).toContain(`type="${type}" name="${q.id}" value="${c.value}"`);
    }
    expect(html).toContain('name="budget-unsure"');
    expect(html).toContain('name="answers"');
    expect(html).toContain('name="stack"');
  });
  it('prints every market rate and every platform’s layers as tables, for readers without JavaScript and crawlers', () => {
    const html = read('website-cost-calculator.html').replaceAll('&#39;', "'").replaceAll('&amp;', '&');
    for (const s of Object.values(STACKS)) {
      expect(html).toContain(s.name);
      expect(html).toContain(range(estimate(s.id, {}).buildTotal));
      for (const l of s.layers) expect(html).toContain(l.does.replaceAll('’', '’'));
    }
    for (const l of [...Object.values(RATES), ...LEFT_OUT]) expect(html).toContain(l.item);
    expect(html).toContain('id="market-rates"');
    const ld = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)].map((m) =>
      JSON.parse(m[1]!),
    );
    expect(ld.some((d) => d['@type'] === 'WebApplication' && d.offers?.price === '0')).toBe(true);
    expect(read('wiki/which-website-platform-should-my-business-use.md')).toContain(
      '(https://cothinking.com.my/website-cost-calculator)',
    );
    expect(read('_redirects')).toMatch(/^\/website-calculator\s+\/website-cost-calculator\s+301$/m);
  });
});
