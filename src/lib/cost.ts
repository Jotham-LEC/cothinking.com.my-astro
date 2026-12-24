// The website cost calculator's market rates: what a Malaysian agency or freelancer typically charges for the site
// the answers describe, as ranges in ringgit before SST. lib/stack.ts `recommend` adds the estimate to its result;
// the page draws it, says CoThinking builds it for less, and prints every rate as a table for readers without
// JavaScript and for search engines (`BUILD`, `RATES`, `LEFT_OUT`).
//
// The ranges come from prices Malaysian providers published in October 2026 (wiki/how-much-does-a-website-cost-in-
// malaysia, names withheld) and quotations seen in 2026, also anonymised: a 5–30 page revamp with AI-written copy
// at RM4,800; SEO with social posts at RM2,500 a month, 12 months minimum; moving a site to a new server with three
// days of fixes at RM450 plus 8% SST. Those quotes left out much of what a site needs to bring in enquiries, so
// `LEFT_OUT` prices it separately. Estimates, not quotes: the page says so.
import type { Answers, StackId } from './stack.ts';

/** A cost as a range, in ringgit. */
export type Range = { low: number; high: number };
export type Line = Range & { item: string };

export type Estimate = {
  /** One-off: the build and what goes with it. */
  build: Line[];
  buildTotal: Range;
  /** Every year after: domain, hosting, upkeep. */
  yearly: Line[];
  yearlyTotal: Range;
  /** Build plus five years of the yearly costs: the number to compare quotes by. */
  fiveYear: Range;
  /** An agency's SEO retainer, often sold beside the site; not in the totals. */
  seo: Line | null;
  /** The budget the visitor chose is below the market rate to build this. */
  belowMarket: boolean;
};

const r = (item: string, low: number, high: number): Line => ({ item, low, high });

/** How many pages the build price covers; each one past it is `RATES.page`. */
export const PAGES_INCLUDED = 10;

/** The build itself, by the platform the calculator chose, up to `PAGES_INCLUDED` pages. */
export const BUILD: Record<StackId, Line> = {
  diy: r('A website builder site, set up for you', 1500, 3500),
  newsletter: r('A newsletter set up, with a home page', 1500, 3500),
  static: r('A small website: design and build', 2000, 4800),
  blast: r('A website your staff edit: design and build', 4800, 9000),
  wordpress: r('A WordPress website: design and build', 4800, 9000),
  'laravel-app': r('A custom web app: logins, bookings, dashboards', 30000, 80000),
  javascript: r('A custom front end, with a CMS', 20000, 50000),
};

/** What each answer adds to the build, one-off. */
export const RATES = {
  copy: r('Copywriting by a person, not AI', 1500, 4000),
  page: r(`Each page past ${PAGES_INCLUDED}`, 100, 250),
  staffContent: r('More kinds of content for staff to edit', 2000, 5000),
  roles: r('Roles and approvals: CMS licence and set-up', 1600, 4000),
  languages: r('Other language versions', 1500, 5000),
  bookings: r('Bookings or appointments', 2000, 8000),
  logins: r('Customer or member logins', 5000, 15000),
  integrations: r('Connecting a CRM, accounting or WhatsApp', 1000, 5000),
  blog: r('A blog or news section', 800, 2000),
  signups: r('Newsletter sign-ups', 300, 1000),
  catalogue: r('A product catalogue: templates and loading products', 1500, 4000),
  checkout: r('An online shop: checkout, payments, stock', 5000, 15000),
  largeShop: r('A large shop: catalogue, subscriptions or custom pricing', 15000, 40000),
  takeover: r('Taking over the current site: content, redirects, broken links', 450, 2500),
  ownServers: r('Set-up on your own servers', 1000, 3000),
} satisfies Record<string, Line>;

/** Hosting each year, by platform: a builder's subscription, almost nothing for static files, a server for an app. */
export const HOSTING: Record<StackId, Line> = {
  diy: r('Website builder subscription', 800, 2000),
  newsletter: r('Hosting for the home page', 0, 500),
  static: r('Hosting', 0, 500),
  blast: r('Hosting', 470, 1500),
  wordpress: r('Hosting', 470, 1500),
  'laravel-app': r('Hosting on a server', 1500, 6000),
  javascript: r('Hosting on a server', 1500, 6000),
};

/** Upkeep each year: updates, backups, security, small changes. A builder or Substack you keep up yourself. */
export const MAINTENANCE: Partial<Record<StackId, Line>> = {
  static: r('Maintenance and small changes', 550, 1500),
  blast: r('Maintenance: updates, backups, small changes', 550, 3000),
  wordpress: r('Maintenance: plugin updates, backups, security', 1500, 6600),
  'laravel-app': r('Maintenance and support', 3000, 12000),
  javascript: r('Maintenance and support', 3000, 12000),
};

export const DOMAIN = r('Domain name', 85, 130);
export const LICENCES = r('Premium theme and plugin licences', 300, 1500);
export const SEO = r('SEO from an agency, a month, often 12 months minimum', 2500, 5000);

/** What each answer adds, in the order the reference table lists them. */
export const ADDITIONS: Line[] = [
  RATES.copy,
  RATES.page,
  RATES.staffContent,
  RATES.roles,
  RATES.languages,
  RATES.bookings,
  RATES.logins,
  RATES.integrations,
  RATES.blog,
  RATES.signups,
  RATES.catalogue,
  RATES.checkout,
  RATES.largeShop,
  RATES.takeover,
  RATES.ownServers,
];

/** Parts of a site that quotes often leave out, and what each costs when it is bought on its own. */
export const LEFT_OUT: Line[] = [
  r('Set-up for Google: Search Console, sitemap, titles and descriptions', 500, 1500),
  r('Visitor and enquiry tracking: Google Analytics and Tag Manager', 500, 1500),
  r('Email set-up so the form’s emails don’t land in spam (SPF, DKIM, DMARC)', 300, 1000),
  r('Training your staff to update the site', 300, 800),
];

export const total = (lines: Line[]): Range => ({
  low: lines.reduce((sum, l) => sum + l.low, 0),
  high: lines.reduce((sum, l) => sum + l.high, 0),
});

/** What the market charges for this platform and these answers. */
export function estimate(stack: StackId, answers: Answers): Estimate {
  const hasSite = answers.existing !== undefined && answers.existing !== 'none';
  const cms = stack === 'blast' || stack === 'wordpress';
  const app = stack === 'laravel-app' || stack === 'javascript';
  // New words: for a new site, or a fresh start; not when the content stays (a refresh, or the platform kept).
  const keepsContent = hasSite && (answers.keep === 'refresh' || answers.keep === 'keep');
  const features = new Set(answers.features ?? []);

  const build: Line[] = [BUILD[stack]];
  if (stack !== 'diy' && stack !== 'newsletter' && !keepsContent) build.push(RATES.copy);
  const extraPages = Math.max(0, (answers.pages ?? 0) - PAGES_INCLUDED);
  if (extraPages && stack !== 'newsletter')
    build.push(r(`${extraPages} more pages`, extraPages * RATES.page.low, extraPages * RATES.page.high));
  if (cms && answers.editors === 'staff') build.push(RATES.staffContent);
  if (answers.roles === 'roles') build.push(RATES.roles);
  if (features.has('languages')) build.push(RATES.languages);
  if (features.has('bookings')) build.push(RATES.bookings);
  // A web app's build already has its logins.
  if (features.has('logins') && !app) build.push(RATES.logins);
  if (features.has('integrations')) build.push(RATES.integrations);
  if (features.has('blog') && stack !== 'newsletter') build.push(RATES.blog);
  if (features.has('signups')) build.push(RATES.signups);
  if (answers.shop === 'whatsapp') build.push(RATES.catalogue);
  if (answers.shop === 'checkout') build.push(RATES.checkout);
  if (answers.shop === 'large') build.push(RATES.largeShop);
  if (hasSite) build.push(RATES.takeover);
  if (answers.hosting === 'own') build.push(RATES.ownServers);

  const yearly: Line[] = [DOMAIN, HOSTING[stack]];
  const upkeep = MAINTENANCE[stack];
  if (upkeep) yearly.push(upkeep);
  if (stack === 'wordpress') yearly.push(LICENCES);

  const buildTotal = total(build);
  const yearlyTotal = total(yearly);
  return {
    build,
    buildTotal,
    yearly,
    yearlyTotal,
    fiveYear: { low: buildTotal.low + 5 * yearlyTotal.low, high: buildTotal.high + 5 * yearlyTotal.high },
    seo: stack === 'newsletter' ? null : SEO,
    // The top of the budget slider means "or more": never below the market.
    belowMarket: answers.budget !== undefined && answers.budget < 30000 && answers.budget < buildTotal.low,
  };
}

/** `RM4,800`, or `RM0` for nothing. */
export const ringgit = (amount: number): string => `RM${amount.toLocaleString('en-US')}`;

/** `RM4,800–9,000`, or `RM4,800` when both ends meet; `Up to RM500` from nothing. */
export function range({ low, high }: Range): string {
  if (low === high) return ringgit(low);
  if (low === 0) return `Up to ${ringgit(high)}`;
  return `${ringgit(low)}–${ringgit(high).slice(2)}`;
}
