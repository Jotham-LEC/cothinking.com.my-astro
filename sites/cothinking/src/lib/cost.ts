// The website cost calculator's market rates: what a Malaysian agency or freelancer typically charges for the site
// the answers describe, as ranges in ringgit before SST. lib/stack.ts `recommend` adds the estimate to its result;
// the page draws it, and says CoThinking builds it for less.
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

/** The build itself, by the platform the calculator chose. */
const BUILD: Record<StackId, Line> = {
  diy: r('A website builder site, set up for you', 1500, 3500),
  newsletter: r('A newsletter set up, with a home page', 1500, 3500),
  static: r('A small website: design and build', 2000, 4800),
  blast: r('A website your staff edit: design and build', 4800, 9000),
  wordpress: r('A WordPress website: design and build', 4800, 9000),
  'laravel-app': r('A custom web app: logins, bookings, dashboards', 30000, 80000),
  javascript: r('A custom front end, with a CMS', 20000, 50000),
};

/** Hosting each year, by platform: a builder's subscription, almost nothing for static files, a server for an app. */
const HOSTING: Record<StackId, Line> = {
  diy: r('Website builder subscription', 800, 2000),
  newsletter: r('Hosting for the home page', 0, 500),
  static: r('Hosting', 0, 500),
  blast: r('Hosting', 470, 1500),
  wordpress: r('Hosting', 470, 1500),
  'laravel-app': r('Hosting on a server', 1500, 6000),
  javascript: r('Hosting on a server', 1500, 6000),
};

/** Upkeep each year: updates, backups, security, small changes. A builder or Substack you keep up yourself. */
const MAINTENANCE: Partial<Record<StackId, Line>> = {
  static: r('Maintenance and small changes', 550, 1500),
  blast: r('Maintenance: updates, backups, small changes', 550, 3000),
  wordpress: r('Maintenance: plugin updates, backups, security', 1500, 6600),
  'laravel-app': r('Maintenance and support', 3000, 12000),
  javascript: r('Maintenance and support', 3000, 12000),
};

/** The top of each budget band (lib/stack.ts `budget` question). */
const BUDGET_MAX: Record<string, number> = { '1': 1500, '2': 5000, '3': 15000, '4': Infinity };

/** Parts of a site that quotes often leave out, and what each costs when it is bought on its own. */
export const LEFT_OUT: Line[] = [
  r('Set-up for Google: Search Console, sitemap, titles and descriptions', 500, 1500),
  r('Visitor and enquiry tracking: Google Analytics and Tag Manager', 500, 1500),
  r('Email set-up so the form’s emails don’t land in spam (SPF, DKIM, DMARC)', 300, 1000),
  r('Training your staff to update the site', 300, 800),
];

const total = (lines: Line[]): Range => ({
  low: lines.reduce((sum, l) => sum + l.low, 0),
  high: lines.reduce((sum, l) => sum + l.high, 0),
});

/** What the market charges for this platform and these answers. */
export function estimate(stack: StackId, answers: Answers): Estimate {
  const hasSite = answers.existing !== undefined && answers.existing !== 'none';
  const cms = stack === 'blast' || stack === 'wordpress';
  // New words: for a new site, or a fresh start; not when the content stays (a refresh, or the platform kept).
  const keepsContent = hasSite && (answers.keep === 'refresh' || answers.keep === 'keep');
  const written = stack !== 'diy' && stack !== 'newsletter' && !keepsContent;

  const build: Line[] = [BUILD[stack]];
  if (written) build.push(r('Copywriting by a person, not AI', 1500, 4000));
  if (cms && answers.editors === 'staff') build.push(r('More kinds of content for staff to edit', 2000, 5000));
  if (answers.roles === 'roles') build.push(r('Roles and approvals: CMS licence and set-up', 1600, 4000));
  if (answers.shop === 'whatsapp') build.push(r('A product catalogue: templates and loading products', 1500, 4000));
  if (answers.shop === 'checkout') build.push(r('An online shop: checkout, payments, stock', 5000, 15000));
  if (answers.shop === 'large') build.push(r('A large shop: catalogue, subscriptions or custom pricing', 15000, 40000));
  if (hasSite) build.push(r('Taking over the current site: content, redirects, broken links', 450, 2500));
  if (answers.hosting === 'own') build.push(r('Set-up on your own servers', 1000, 3000));

  const yearly: Line[] = [r('Domain name', 85, 130), HOSTING[stack]];
  const upkeep = MAINTENANCE[stack];
  if (upkeep) yearly.push(upkeep);
  if (stack === 'wordpress') yearly.push(r('Premium theme and plugin licences', 300, 1500));

  const buildTotal = total(build);
  const yearlyTotal = total(yearly);
  return {
    build,
    buildTotal,
    yearly,
    yearlyTotal,
    fiveYear: { low: buildTotal.low + 5 * yearlyTotal.low, high: buildTotal.high + 5 * yearlyTotal.high },
    seo: stack === 'newsletter' ? null : r('SEO from an agency, often 12 months minimum (a month)', 2500, 5000),
    belowMarket: answers.budget !== undefined && (BUDGET_MAX[answers.budget] ?? Infinity) < buildTotal.low,
  };
}

/** `RM4,800`, or `RM0` for nothing. */
export const ringgit = (amount: number): string => `RM${amount.toLocaleString('en-US')}`;

/** `RM4,800–9,000`, or `RM4,800` when both ends meet; `Up to RM500` from nothing. */
export function range({ low, high }: Range): string {
  if (low === high) return ringgit(low);
  if (low === 0) return `Up to ${ringgit(high)}`;
  return `${ringgit(low)}–${high.toLocaleString('en-US')}`;
}
