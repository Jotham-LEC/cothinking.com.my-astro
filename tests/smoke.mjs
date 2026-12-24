// cothinking.com.my's smoke steps (`npm run smoke`, against `astro preview` on
// PREVIEW_URL, else :4332): the rooms (terminal ground, no rail, the drawer
// at every width, with and without JavaScript), the header's one call to action,
// the panels starting open, the wiki's categories and its section-wide graph, the
// series and wiki pager, Copy as Markdown, the Pagefind palette and the 404's suggestions, with
// screenshots of rooms and garden pages in light and dark.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

// The 404 page's own status, and the enquiry action's answers when the smoke test sends the form wrong on purpose
// (Chromium logs a 4xx/5xx fetch as a console error).
const ignoreError = (url, text) =>
  (text.includes('404') && url.includes('/wiki/dmarc')) ||
  (text.includes('Failed to load resource') && url.includes('/contact'));

async function both(page, shots, name) {
  for (const theme of ['light', 'dark']) {
    await page.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme);
    await page.waitForTimeout(100);
    await page.screenshot({ path: `${shots}/${name}-${theme}.png` });
  }
}

async function run({ page, BASE, check, shots }) {
  // A room: the home page.
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  // The general hero, or the website refresh's while its campaign is on (lib/campaign.ts).
  const h1 = (await page.locator('main h1').textContent()) ?? '';
  check('home h1', h1.includes('Websites for Malaysian small businesses') || h1.includes('redesigned for RM'));
  await page.goto(`${BASE}/website-refresh`, { waitUntil: 'networkidle' });
  check('website refresh page', (await page.locator('main h1').textContent())?.includes('Your website, redesigned'));
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  // The header: one call to action, the cost calculator, and search as an icon.
  const header = page.locator('header nav[aria-label="Header"]');
  check(
    'header CTA is the cost calculator',
    (await header.locator('a').last().getAttribute('href')) === '/website-cost-calculator',
  );
  check('header search is an icon', await page.locator('header button[aria-label="Search"]').isVisible());
  check(
    'home is a room',
    await page.evaluate(
      () =>
        document.querySelector('.shell')?.hasAttribute('data-room') && document.body.classList.contains('bg-terminal'),
    ),
  );
  check('a room has no rail', (await page.locator('#rail').count()) === 0);
  check('work tiles', (await page.locator('main ul li img[width="800"]').count()) === 3);
  await both(page, shots, 'home');

  // The drawer opens in a room at a desktop width (lg; the menu button goes at xl).
  await page.setViewportSize({ width: 1100, height: 900 });
  await page.click('button[popovertarget="explorer"]');
  check('room drawer opens at lg', await page.locator('#explorer').evaluate((el) => el.matches(':popover-open')));
  // A room's drawer is the header's links but the call to action (Websites, Work, Prices, and the refresh during its
  // campaign); the rest of the site is in the footer.
  check('room drawer lists the menu', (await page.locator('[data-drawer-menu] a').count()) >= 3);
  await page.screenshot({ path: `${shots}/home-drawer.png` });
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 1440, height: 900 });

  // A case study, a room with a resized screenshot.
  await page.goto(`${BASE}/work/ultimate-circle`, { waitUntil: 'networkidle' });
  check(
    'case study screenshot loads',
    await page.locator('main img[fetchpriority="high"]').evaluate((i) => i.complete && i.naturalWidth > 0),
  );
  await both(page, shots, 'case-study');

  // A garden page: the panels start open, even for a visitor who put them away in reader mode before this site
  // dropped it (with no button to bring them back, a kept choice must not apply).
  await page.goto(`${BASE}/wiki`, { waitUntil: 'networkidle' });
  check(
    'explorer starts open',
    !(await page.evaluate(() => document.documentElement.hasAttribute('data-hide-explorer'))),
  );
  check('explorer column visible', await page.locator('#explorer').isVisible());
  await page.evaluate(() => ['explorer', 'rail'].forEach((p) => localStorage.setItem(`hide-${p}`, 'on')));
  await page.reload({ waitUntil: 'networkidle' });
  check(
    'an old reader-mode choice is ignored',
    !(await page.evaluate(() => document.documentElement.hasAttribute('data-hide-explorer'))) &&
      (await page.locator('#explorer').isVisible()),
  );
  await page.evaluate(() => ['explorer', 'rail'].forEach((p) => localStorage.removeItem(`hide-${p}`)));
  check('wiki categories', (await page.locator('main article h2[id]').count()) === 6);
  await page.locator('#rail').scrollIntoViewIfNeeded();
  await page.waitForTimeout(1000);
  check('wiki graph shown', await page.locator('[data-graph]').isVisible());
  check(
    'wiki graph legend names the wiki',
    (await page.locator('[data-graph] ul li').allTextContents()).some((t) => t.includes('wiki')),
  );
  await both(page, shots, 'wiki');

  // A series' pager, and the byline.
  await page.goto(`${BASE}/wiki/boring-office-part-2-the-keys`, { waitUntil: 'networkidle' });
  check(
    'series pager previous',
    (await page.locator('main a[rel="prev"]').getAttribute('href')) === '/wiki/boring-office-part-1-overview',
  );
  check(
    'series pager next',
    (await page.locator('main a[rel="next"]').getAttribute('href')) === '/wiki/boring-office-part-3-password-managers',
  );
  check('byline', (await page.locator('main a[rel="author"]').textContent())?.trim() === 'Jotham Lim');
  // Past a series' first part, the pager walks on through the wiki in the Explorer's order.
  await page.goto(`${BASE}/wiki/boring-office-part-1-overview`, { waitUntil: 'networkidle' });
  check(
    'wiki pager leaves the series',
    (await page.locator('main a[rel="prev"]').getAttribute('href')) === '/wiki/website-ownership-checklist',
  );
  // Copy as Markdown puts the page's Markdown copy on the clipboard.
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE });
  const copy = page.locator('[data-copy-markdown]');
  check('copy as markdown shown', await copy.isVisible());
  await copy.click();
  await page.waitForFunction(() => document.querySelector('[data-copy-markdown]')?.textContent?.trim() === 'Copied');
  check(
    'copy as markdown copies',
    (await page.evaluate(() => navigator.clipboard.readText())).startsWith(
      '# Setting up IT for a small company, Part 1: The Boring Office',
    ),
  );
  await page.goto(`${BASE}/wiki/boring-office-part-3-password-managers`, { waitUntil: 'networkidle' });
  check(
    'light and dark diagram pair',
    (await page.locator('main img.wiki-logo-light').count()) >= 1 &&
      (await page.locator('main img.wiki-logo-dark').count()) >= 1,
  );
  await both(page, shots, 'wiki-entry');

  // The website cost calculator (its old address redirects): four steps of checkboxes, radio cards, sliders and
  // pills; a dated Wix site on a small budget gets the refresh, the market rate for it in tables, and the enquiry
  // form under the result carries the answers.
  await page.goto(`${BASE}/website-calculator`, { waitUntil: 'networkidle' });
  check('the old calculator address redirects', page.url() === `${BASE}/website-cost-calculator`, page.url());
  const visibleSections = () => page.locator('[data-section]:visible').count();
  check('calculator shows one step', (await visibleSections()) === 1);
  check(
    'calculator marks the step',
    (await page.locator('[data-step-dot="business"]').getAttribute('aria-current')) === 'step',
  );
  const tick = (name, value) => page.click(`label:has(input[name="${name}"][value="${value}"])`);
  const next = () => page.click('[data-calculator-next]');
  await tick('goal', 'presence');
  await tick('goal', 'leads');
  check('goals take more than one answer', (await page.locator('input[name="goal"]:checked').count()) === 2);
  await tick('goal', 'leads');
  check('the follow-up waits for a site', await page.locator('[data-question="keep"]').isHidden());
  await tick('existing', 'builder');
  check('calculator asks about the existing site', await page.locator('[data-question="keep"]').isVisible());
  await page.fill('input[name="site"]', 'kedai-abc.com.my');
  await tick('keep', 'refresh');
  await next();
  check('calculator moves to step 2', await page.locator('[data-section="site"]').isVisible());
  await page.locator('input[name="pages"]').fill('5');
  check(
    'the pages slider says its value',
    (await page.locator('[data-question="pages"] [data-range-output]').textContent())?.trim() === '5 pages' &&
      (await page.locator('input[name="pages"]').getAttribute('aria-valuetext')) === '5 pages',
  );
  await tick('shop', 'none');
  await page.click('[data-calculator-back]');
  check('calculator goes back', await page.locator('[data-section="business"]').isVisible());
  await next();
  await next();
  await tick('editors', 'developer');
  await tick('roles', 'me');
  await tick('hosting', 'managed');
  await next();
  await page.locator('input[name="budget"]').fill('1000');
  check(
    'the budget slider says its value',
    (await page.locator('[data-question="budget"] [data-range-output]').textContent())?.trim() === 'RM1,000',
  );
  await tick('timing', 'month');
  check(
    'the last step offers the result',
    (await page.locator('[data-calculator-next]').textContent())?.trim() === 'See my result',
  );
  await next();
  await page.waitForTimeout(400);
  check('calculator result shown', await page.locator('[data-calculator-result]').isVisible());
  check(
    'calculator offers the refresh',
    (await page.locator('[data-r="offer-title"]').textContent()) === 'Website refresh',
  );
  check(
    'calculator fills the enquiry form',
    (await page.locator('[data-quote-form] input[name="answers"]').inputValue()).includes('Result: A static site') &&
      (await page.locator('[data-quote-form] input[name="website"]').inputValue()) === 'kedai-abc.com.my',
  );
  check(
    'calculator shows the market rate',
    /^RM[\d,]+–[\d,]+$/.test((await page.locator('[data-r="market-build"]').textContent()) ?? '') &&
      (await page.locator('[data-r="market-lines"] tr').count()) >= 5 &&
      (await page.locator('[data-r="market-totals"] tr').count()) === 1,
  );
  check('calculator shows the stack, layer by layer', (await page.locator('[data-r="layers"] tr').count()) >= 3);
  check(
    'calculator compares three options, the best first',
    (await page.locator('[data-r="options"] tr').count()) === 3 &&
      ((await page.locator('[data-r="options"] tr').first().textContent()) ?? '').includes('Best fit'),
  );
  check(
    'calculator says the budget is below the market rate',
    await page.locator('[data-r="below-market"]').isVisible(),
  );
  check(
    'calculator pitches CoThinking below the market rate',
    (await page.locator('[data-r="pitch"]').textContent())?.trim() ===
      'CoThinking builds this for less than the market rate.',
  );
  check('calculator nudges', (await page.locator('[data-r="cta"]').textContent())?.trim() === 'Refresh my site');
  await both(page, shots, 'calculator-result');
  await page.click('[data-calculator-restart]');
  await page.waitForTimeout(300);
  check(
    'calculator starts again',
    (await page.locator('[data-section="business"]').isVisible()) &&
      (await page.locator('input[name="goal"]:checked').count()) === 0,
  );

  // The calculator on a phone: nothing wider than the screen, and the step list fits.
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto(`${BASE}/website-cost-calculator`, { waitUntil: 'networkidle' });
  check(
    'calculator fits a phone',
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
  );
  check(
    'no calculator table needs scrolling sideways on a phone',
    await page.evaluate(() =>
      [...document.querySelectorAll('main table')].every((t) => t.scrollWidth <= t.parentElement.clientWidth + 1),
    ),
  );
  await page.screenshot({ path: `${shots}/calculator-mobile.png`, fullPage: true });
  await page.setViewportSize({ width: 1440, height: 900 });

  // A problem page: the offer under the title.
  await page.goto(`${BASE}/emails-going-to-spam`, { waitUntil: 'networkidle' });
  check('problem offer', await page.locator('#i-can-do-this').isVisible());
  check(
    'enquiry links name the page',
    (await page
      .locator('[aria-labelledby="i-can-do-this"] a[data-enquiry-about]')
      .getAttribute('data-enquiry-about')) === 'Emails going to spam',
  );
  check('the enquiry form', (await page.locator('form[data-quote-form] [name="started"]').inputValue()) !== '');
  check('the WhatsApp button', await page.locator('#enquiry a.button-whatsapp').isVisible());

  // /contact: ?about= reaches the form; then the form against the enquiry action, which astro preview runs in
  // the Worker (Turnstile's test key passes; without a RESEND_API_KEY in .dev.vars nothing is sent).
  await page.goto(`${BASE}/contact?about=a%20test`, { waitUntil: 'networkidle' });
  const form = page.locator('form[data-quote-form]');
  check('contact page form', (await form.locator('[name="about"]').inputValue()) === 'a test');
  await page.screenshot({ path: `${shots}/contact.png`, fullPage: true });
  await form.locator('[name="name"]').fill('Smoke Test');
  await form.locator('[name="email"]').fill('smoke@example.com');
  await form.locator('[name="whatsapp"]').fill('12');
  await form.locator('[data-quote-submit]').click();
  await page.waitForSelector('#quote-whatsapp-error:not([hidden])', { timeout: 8000 }).catch(() => {});
  check(
    'enquiry action: a field’s error under it',
    /WhatsApp number/.test((await page.locator('#quote-whatsapp-error').textContent()) ?? ''),
  );
  check(
    'enquiry action: the field marked invalid',
    (await page.locator('#quote-whatsapp').getAttribute('aria-invalid')) === 'true',
  );
  check(
    'enquiry action: focus on it',
    await page.locator('#quote-whatsapp').evaluate((el) => el === document.activeElement),
  );
  await page.screenshot({ path: `${shots}/contact-field-error.png` });
  await form.locator('[name="whatsapp"]').fill('');
  check('editing a field clears its error', await page.locator('#quote-whatsapp-error').isHidden());
  await page
    .waitForFunction(() => document.querySelector('[name="cf-turnstile-response"]')?.value, null, { timeout: 15000 })
    .catch(() => {});
  check('Turnstile gives the form a token', (await form.locator('[name="cf-turnstile-response"]').inputValue()) !== '');
  await page.waitForTimeout(2600); // past the fill time a bot is caught by
  await form.locator('[data-quote-submit]').click();
  await page.waitForSelector('[data-quote-error]:not([hidden])', { timeout: 10000 }).catch(() => {});
  check(
    'enquiry action: past Turnstile, and says it didn’t send without a Resend key',
    /didn’t send/.test((await form.locator('[data-quote-error]').textContent()) ?? ''),
  );

  // Without JavaScript the form lands on /contact/send, rendered in the Worker: the errors there, what was typed kept.
  const noScript = await page.context().browser().newContext({ javaScriptEnabled: false });
  const plainForm = await noScript.newPage();
  await plainForm.goto(`${BASE}/contact`, { waitUntil: 'load' });
  await plainForm.fill('form[data-quote-form] [name="name"]', 'Smoke Test');
  await plainForm.fill('form[data-quote-form] [name="email"]', 'smoke@example.com');
  await plainForm.fill('form[data-quote-form] [name="whatsapp"]', '12');
  const [posted] = await Promise.all([
    plainForm.waitForResponse((r) => r.url().includes('/contact/send')),
    plainForm.click('form[data-quote-form] [data-quote-submit]'),
  ]);
  await plainForm.waitForLoadState('load');
  check('without JavaScript: /contact/send answers 400', posted.status() === 400, String(posted.status()));
  check(
    'without JavaScript: the error under its field',
    /WhatsApp number/.test((await plainForm.locator('#quote-whatsapp-error').textContent()) ?? ''),
  );
  check(
    'without JavaScript: what was typed is kept',
    (await plainForm.locator('[name="name"]').inputValue()) === 'Smoke Test',
  );
  await plainForm.screenshot({ path: `${shots}/contact/send-no-js.png`, fullPage: true });
  const visit = await plainForm.goto(`${BASE}/contact/send`, { waitUntil: 'load' });
  check(
    'a visit to /contact/send goes to /contact',
    plainForm.url() === `${BASE}/contact`,
    `${visit?.status()} ${plainForm.url()}`,
  );
  await noScript.close();

  // Palette on Pagefind.
  await page.keyboard.press('Control+KeyK');
  await page.waitForSelector('#palette[open]');
  await page.fill('[data-palette-input]', 'dmarc');
  await page
    .waitForFunction(() => document.querySelectorAll('[data-palette-results] .palette-excerpt').length > 0, null, {
      timeout: 8000,
    })
    .catch(() => {});
  check('palette search via Pagefind', (await page.locator('[data-palette-results] li a').count()) > 0);
  await page.keyboard.press('Escape');

  // 404 with suggestions.
  await page.goto(`${BASE}/wiki/dmarc`, { waitUntil: 'networkidle' });
  await page
    .waitForFunction(() => document.querySelectorAll('[data-not-found-suggestions] li').length > 0, null, {
      timeout: 8000,
    })
    .catch(() => {});
  check('404 suggestions', (await page.locator('[data-not-found-suggestions] li').count()) > 0);
  await page.screenshot({ path: `${shots}/404.png` });

  // The drawer on a garden page below lg.
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto(`${BASE}/wiki/speed-to-lead`, { waitUntil: 'networkidle' });
  await page.click('button[popovertarget="explorer"]');
  check('drawer opens on mobile', await page.locator('#explorer').evaluate((el) => el.matches(':popover-open')));
  await page.screenshot({ path: `${shots}/mobile-drawer.png` });
  await page.keyboard.press('Escape');
  check('escape closes the drawer', !(await page.locator('#explorer').evaluate((el) => el.matches(':popover-open'))));

  // Without JavaScript the room's drawer still opens (declarative popover).
  const noJs = await page
    .context()
    .browser()
    .newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 800 } });
  const plain = await noJs.newPage();
  await plain.goto(`${BASE}/`, { waitUntil: 'load' });
  await plain.click('button[popovertarget="explorer"]');
  check(
    'room drawer opens without JavaScript',
    await plain.locator('#explorer').evaluate((el) => el.matches(':popover-open')),
  );
  check('menu links reachable without JavaScript', (await plain.locator('[data-drawer-menu] a').count()) >= 3);
  await noJs.close();
}

// The runner: a browser against the preview. Any console error fails the run. Needs Playwright's browsers:
// `npx playwright install chromium` once.
/**
 * @param {{ base: string, shots: string, run: Function, ignoreError?: (url: string, text: string) => boolean }} options
 */
async function smoke({ base, shots, run, ignoreError = () => false }) {
  fs.mkdirSync(shots, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('console', (m) => {
    if (m.type() === 'error' && !ignoreError(page.url(), m.text())) errors.push(`${page.url()}: ${m.text()}`);
  });
  page.on('pageerror', (e) => errors.push(`${page.url()}: ${e.message}`));
  const results = [];
  const check = (name, ok, detail = '') => {
    results.push(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` (${detail})` : ''}`);
  };

  await run({ page, BASE: base, check, shots });

  await browser.close();
  console.log(results.join('\n'));
  console.log(errors.length ? `\nConsole errors:\n${errors.join('\n')}` : '\nNo console errors.');
  process.exit(results.some((r) => r.startsWith('FAIL')) || errors.length ? 1 : 0);
}

await smoke({
  base: process.env.PREVIEW_URL ?? 'http://localhost:4332',
  shots: fileURLToPath(new URL('../DEV_FILES/screenshots', import.meta.url)),
  run,
  ignoreError,
});
