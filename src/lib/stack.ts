// The website cost calculator's engine (/website-cost-calculator): the questions, the stacks it can recommend, the
// scoring that picks one, and (lib/cost.ts) what the market charges for it. Plain data and pure functions, so the page renders the questions, scripts/calculator.ts
// runs the scoring in the browser, and tests/stack.test.ts checks every combination.
//
// It is a lead-qualifying tool, not an oracle: it only has to point a business owner at a sensible stack, and never
// at tools that don't work together. Every stack is a fixed set of tools (`variants`), checked against `RULES`.
import { campaignEnds, campaignOn, refreshCampaign } from './campaign.ts';
import { estimate, range, ringgit, type Estimate } from './cost.ts';

// --- The tools ---------------------------------------------------------------------------------------------------

/** The tools I build with. A stack only ever combines these. */
export const TOOLS = {
  wordpress: 'WordPress',
  bricks: 'Bricks Builder',
  woocommerce: 'WooCommerce',
  laravel: 'Laravel',
  blade: 'Blade',
  inertia: 'Inertia',
  vue: 'Vue',
  react: 'React',
  nuxt: 'Nuxt',
  next: 'Next.js',
  astro: 'Astro',
  pagescms: 'Pages CMS',
  statamic: 'Statamic',
  substack: 'Substack',
  squarespace: 'Squarespace',
  wix: 'Wix',
} as const;
export type Tool = keyof typeof TOOLS;

/** The tools I build with, grouped, each group with when I use it and where to see it (the calculator's reference). */
export const TOOL_GROUPS: { title: string; tools: Tool[]; text: string; links: { href: string; text: string }[] }[] = [
  {
    title: 'Statamic and Laravel',
    tools: ['statamic', 'laravel', 'blade', 'inertia'],
    text: 'What I build most client sites on: BLaST (Blade, Laravel, Statamic and Tailwind), so staff edit pages, products and articles in a control panel. When the site is really an app, with logins and bookings, Laravel with Inertia.',
    links: [
      { href: '/wiki/blast-stack', text: 'Why I build on BLaST' },
      { href: '/work/ultimate-circle', text: 'Ultimate Circle: a catalogue of about 400 products' },
    ],
  },
  {
    title: 'JavaScript frameworks',
    tools: ['vue', 'nuxt', 'react', 'next'],
    text: 'When your site already runs on one of them, or a part of the site has to behave like an app. Vue with Nuxt, or React with Next.js, never mixed.',
    links: [],
  },
  {
    title: 'Static sites',
    tools: ['astro', 'pagescms'],
    text: 'Fast pages built ahead of time and hosted almost free; Pages CMS edits their text from a browser. This website is built with Astro, and so is the website refresh.',
    links: [],
  },
  {
    title: 'Newsletters',
    tools: ['substack'],
    text: 'When writing is the business: Substack on your own domain, with a small Astro home page that leads readers to it.',
    links: [],
  },
];

/** What each tool needs beside it: every one of `all`, and at least one of `any`. */
export const RULES: Partial<Record<Tool, { all?: Tool[]; any?: Tool[] }>> = {
  bricks: { all: ['wordpress'] },
  woocommerce: { all: ['wordpress'] },
  statamic: { all: ['laravel'] },
  blade: { all: ['laravel'] },
  inertia: { all: ['laravel'], any: ['vue', 'react'] },
  nuxt: { all: ['vue'] },
  next: { all: ['react'] },
  // A git-based CMS: it edits the Markdown of a site built from files.
  pagescms: { any: ['astro', 'nuxt', 'next'] },
};

/** The hosted platforms: each is the whole site, never combined with another tool in one build. */
export const STANDALONE: Tool[] = ['wix', 'squarespace', 'substack'];

/** Whether a set of tools works together, by `RULES` and `STANDALONE`. */
export function compatible(tools: Tool[]): boolean {
  if (tools.some((t) => STANDALONE.includes(t)) && tools.length > 1) return false;
  return tools.every((tool) => {
    const rule = RULES[tool];
    if (!rule) return true;
    return (rule.all ?? []).every((t) => tools.includes(t)) && (!rule.any || rule.any.some((t) => tools.includes(t)));
  });
}

// --- The stacks --------------------------------------------------------------------------------------------------

export type StackId = 'diy' | 'newsletter' | 'static' | 'blast' | 'wordpress' | 'laravel-app' | 'javascript';
export type Budget = 1 | 2 | 3 | 4;

export type Stack = {
  id: StackId;
  name: string;
  /** Each a set of tools that work together; the stack is any one of them. */
  variants: Tool[][];
  /** One line: what it is. */
  summary: string;
  /** When it fits, for the page's "How the calculator decides". */
  fitsWhen: string;
  /** The smallest budget it is realistic on. */
  minBudget: Budget;
  /** What it is made of, layer by layer, for the result's and the page's tech stack tables. */
  layers: Layer[];
};

/** One layer of a stack: what it is for, what does it, and what that means for you. */
export type Layer = { layer: string; tool: string; does: string };

export const STACKS: Record<StackId, Stack> = {
  diy: {
    id: 'diy',
    name: 'A website builder: Squarespace or Wix',
    variants: [['squarespace'], ['wix']],
    summary: 'A hosted builder you edit yourself, for a monthly fee. No developer needed to keep it running.',
    fitsWhen: 'A small budget, an owner happy to edit the site themselves, and no need to move the site later.',
    minBudget: 1,
    layers: [
      { layer: 'Builder', tool: 'Squarespace or Wix', does: 'Pages, design and editing, in one subscription' },
      { layer: 'Hosting', tool: 'Included', does: 'The builder runs the site; it can’t move elsewhere' },
      { layer: 'Forms', tool: 'The builder’s own', does: 'Enquiries arrive by email' },
    ],
  },
  newsletter: {
    id: 'newsletter',
    name: 'Substack, with a small website beside it',
    variants: [['substack'], ['astro']],
    summary:
      'Substack sends and hosts the newsletter; a small, fast site on your domain says who you are and links to it.',
    fitsWhen: 'Writing is the business: a newsletter or articles matter more than pages.',
    minBudget: 1,
    layers: [
      { layer: 'Newsletter', tool: 'Substack', does: 'Writing, sending and the archive, on your own domain' },
      { layer: 'Home page', tool: 'Astro', does: 'A small, fast site that says who you are' },
      { layer: 'Hosting', tool: 'Cloudflare', does: 'Static files, almost free to serve' },
    ],
  },
  static: {
    id: 'static',
    name: 'A static site: Astro, with Pages CMS',
    variants: [['astro', 'pagescms']],
    summary:
      'Plain, fast pages built ahead of time and hosted free on Cloudflare. Text changes go through me, or through Pages CMS.',
    fitsWhen:
      'A brochure site that changes a few times a year, where speed, Google and a near-zero running cost matter most.',
    minBudget: 1,
    layers: [
      { layer: 'Site', tool: 'Astro', does: 'Pages built ahead of time: fast, and little to break' },
      { layer: 'Editing', tool: 'Pages CMS', does: 'Text changes from a browser, or through me' },
      { layer: 'Hosting', tool: 'Cloudflare', does: 'Static files, almost free to serve' },
      { layer: 'Forms', tool: 'A small Worker', does: 'Enquiries emailed to you, spam filtered' },
    ],
  },
  blast: {
    id: 'blast',
    name: 'BLaST: Statamic on Laravel, with Blade',
    variants: [['statamic', 'laravel', 'blade']],
    summary:
      'A site your staff edit in a control panel as familiar as WordPress, without the plugins: pages, products, articles and forms.',
    fitsWhen: 'Staff will update pages, products or articles themselves, and the site has to bring in enquiries.',
    minBudget: 2,
    layers: [
      { layer: 'Content editing (CMS)', tool: 'Statamic', does: 'Your staff edit pages, products and articles' },
      { layer: 'Framework', tool: 'Laravel', does: 'Forms, integrations and anything custom' },
      { layer: 'Templates', tool: 'Blade', does: 'The pages, rendered on the server: fast, and easy for Google' },
      { layer: 'Hosting', tool: 'A managed server', does: 'Updates and backups looked after' },
    ],
  },
  wordpress: {
    id: 'wordpress',
    name: 'WordPress, with Bricks Builder',
    variants: [
      ['wordpress', 'bricks'],
      ['wordpress', 'bricks', 'woocommerce'],
    ],
    summary:
      'The most common CMS: a plugin for almost everything, Bricks Builder for the design, WooCommerce for a shop. Each plugin is one more licence and update.',
    fitsWhen: 'You already run WordPress and want to keep it, or you need an online shop with a checkout.',
    minBudget: 2,
    layers: [
      { layer: 'Content editing (CMS)', tool: 'WordPress', does: 'Pages and posts, with a plugin for almost anything' },
      { layer: 'Design', tool: 'Bricks Builder', does: 'The layouts, edited visually' },
      { layer: 'Shop', tool: 'WooCommerce (if selling)', does: 'Products, checkout, payments and stock' },
      { layer: 'Hosting', tool: 'A WordPress host', does: 'Plugin and core updates to keep up with' },
    ],
  },
  'laravel-app': {
    id: 'laravel-app',
    name: 'A web app: Laravel, with Inertia and Vue or React',
    variants: [
      ['laravel', 'inertia', 'vue'],
      ['laravel', 'inertia', 'react'],
      ['laravel', 'blade'],
    ],
    summary:
      'A custom application: customer logins, bookings, dashboards, quotations, with the website pages built in.',
    fitsWhen: 'Customers or staff log in to do something: book, order, track, approve.',
    minBudget: 3,
    layers: [
      { layer: 'Application', tool: 'Laravel', does: 'Logins, bookings, data and the rules of your business' },
      { layer: 'Interface', tool: 'Inertia with Vue or React', does: 'Screens that respond like an app' },
      { layer: 'Website pages', tool: 'Blade', does: 'The public pages, in the same app' },
      { layer: 'Hosting', tool: 'A server', does: 'With a database, backups and monitoring' },
    ],
  },
  javascript: {
    id: 'javascript',
    name: 'Nuxt (Vue) or Next.js (React), with a CMS',
    variants: [
      ['nuxt', 'vue', 'pagescms'],
      ['next', 'react', 'pagescms'],
      ['nuxt', 'vue', 'statamic', 'laravel'],
      ['next', 'react', 'statamic', 'laravel'],
    ],
    summary:
      'A custom front end on the JavaScript framework your site already uses, with its content in Pages CMS or Statamic.',
    fitsWhen: 'Your site is already JavaScript, and the website is your main sales channel.',
    minBudget: 4,
    layers: [
      { layer: 'Front end', tool: 'Nuxt (Vue) or Next.js (React)', does: 'The site your visitors see' },
      { layer: 'Content editing (CMS)', tool: 'Pages CMS or Statamic', does: 'Your team edits the content' },
      { layer: 'Hosting', tool: 'Cloudflare or a server', does: 'Depends on how much runs on the server' },
    ],
  },
};

/** When two stacks score the same, the first in this order wins: what I would recommend first. */
const PREFERENCE: StackId[] = ['blast', 'static', 'wordpress', 'diy', 'laravel-app', 'javascript', 'newsletter'];

/** A stack's tools, by name, for display: one line per variant. */
export const toolNames = (stack: Stack): string[] => stack.variants.map((v) => v.map((t) => TOOLS[t]).join(' + '));

// --- The questions -----------------------------------------------------------------------------------------------

/** The icons a choice or a section can show (the page maps each name to its SVG, src/assets/icons). */
export type Icon =
  | 'building-storefront'
  | 'inbox-arrow-down'
  | 'shopping-cart'
  | 'newspaper'
  | 'calendar-days'
  | 'user-circle'
  | 'language'
  | 'arrows-right-left'
  | 'envelope'
  | 'squares-2x2'
  | 'window'
  | 'user-group'
  | 'banknotes'
  | 'sparkles'
  | 'credit-card'
  | 'globe-alt'
  | 'code-bracket'
  | 'question-mark-circle'
  | 'archive-box';

/** Questions with one answer (radio cards, or pills when the answers are short). */
export type SingleId = 'existing' | 'keep' | 'shop' | 'editors' | 'roles' | 'hosting' | 'timing';
/** Questions with any number of answers (checkbox cards); none is an answer too. */
export type MultiId = 'goal' | 'features';
/** Questions answered with a slider. */
export type RangeId = 'pages' | 'budget';
export type QuestionId = SingleId | MultiId | RangeId;

/** The answers so far: a value, a set of values, or a number; absent when not given (or "not sure"). */
export type Answers = Partial<Record<SingleId, string> & Record<MultiId, string[]> & Record<RangeId, number>>;

type Weights = Partial<Record<StackId, number>>;
export type Choice = {
  value: string;
  label: string;
  /** One line under the label: every choice has one, so the cards read alike. */
  hint: string;
  icon?: Icon;
  /** Points to each stack. */
  weights?: Weights;
  /** Stacks this answer rules out. */
  excludes?: StackId[];
  /** Why this answer points where it does, shown when it helped pick the result. */
  reason?: string;
};

type Base = { title: string; help?: string };
export type ChoiceQuestion = Base &
  (
    | { id: SingleId; kind: 'single'; layout: 'cards' | 'pills'; choices: Choice[] }
    | { id: MultiId; kind: 'multi'; choices: Choice[] }
  );
export type RangeQuestion = Base & {
  id: RangeId;
  kind: 'range';
  min: number;
  max: number;
  step: number;
  /** Where the slider starts. */
  start: number;
  /** The labels under the slider. */
  ticks: number[];
  /** A value as the page shows it (`RM5,000`, `12 pages`); the top of the slider reads as "or more". */
  format: (value: number) => string;
  /** A tick's label under the slider (`5k`, `60+`). */
  tick: (value: number) => string;
  /** A "Not sure yet" box beside the slider, which leaves the answer out. */
  unsure: boolean;
};
export type Question = ChoiceQuestion | RangeQuestion;

const UNSURE: Choice = {
  value: 'unsure',
  label: 'Not sure',
  hint: 'Skip it: the other answers decide',
  icon: 'question-mark-circle',
};

export const QUESTIONS: Question[] = [
  {
    id: 'goal',
    kind: 'multi',
    title: 'What should the website do for your business?',
    help: 'Tick all that apply.',
    choices: [
      {
        value: 'presence',
        label: 'Show who we are',
        hint: 'A professional presence: services, about, contact',
        icon: 'building-storefront',
        weights: { static: 3, blast: 2, diy: 2 },
        reason: 'A site that shows who you are needs few moving parts.',
      },
      {
        value: 'leads',
        label: 'Bring in enquiries',
        hint: 'Forms, WhatsApp, quote requests',
        icon: 'inbox-arrow-down',
        weights: { blast: 3, static: 2, wordpress: 1, diy: 1 },
        reason: 'A site that brings in enquiries needs forms that work and pages Google can read.',
      },
      {
        value: 'sell',
        label: 'Sell online',
        hint: 'Customers pay on the site',
        icon: 'shopping-cart',
        weights: { wordpress: 3, diy: 1, 'laravel-app': 1 },
        excludes: ['newsletter'],
        reason: 'Selling online needs a checkout, payments and orders.',
      },
      {
        value: 'publish',
        label: 'Publish articles or a newsletter',
        hint: 'A blog, news or an email list',
        icon: 'newspaper',
        weights: { newsletter: 6, blast: 2, static: 1, wordpress: 1 },
        reason: 'Publishing is the point, so the writing tools matter most.',
      },
      {
        value: 'app',
        label: 'Let customers log in, book or manage something',
        hint: 'Bookings, portals, dashboards',
        icon: 'user-circle',
        weights: { 'laravel-app': 8, javascript: 2 },
        excludes: ['diy', 'newsletter', 'static'],
        reason: 'Logins and bookings make it a web app, not only a website.',
      },
    ],
  },
  {
    id: 'existing',
    kind: 'single',
    layout: 'cards',
    title: 'Do you have a website now?',
    choices: [
      {
        value: 'none',
        label: 'No, this is our first',
        hint: 'Starting from scratch',
        icon: 'sparkles',
        weights: { diy: 1 },
      },
      {
        value: 'wordpress',
        label: 'Yes, on WordPress',
        hint: 'Including WooCommerce or Elementor',
        icon: 'globe-alt',
        weights: { wordpress: 3 },
        reason: 'You already run WordPress.',
      },
      {
        value: 'builder',
        label: 'Yes, on a website builder',
        hint: 'Wix, Squarespace, Webflow or similar',
        icon: 'window',
        weights: { diy: 2 },
        reason: 'You already use a website builder.',
      },
      {
        value: 'javascript',
        label: 'Yes, in JavaScript',
        hint: 'React, Next.js, Vue or Nuxt',
        icon: 'code-bracket',
        weights: { javascript: 3 },
        reason: 'Your site is already built in JavaScript.',
      },
      {
        value: 'laravel',
        label: 'Yes, in PHP',
        hint: 'Laravel or custom PHP',
        icon: 'code-bracket',
        weights: { blast: 3, 'laravel-app': 2 },
        reason: 'Your site is already Laravel or PHP, which BLaST builds on.',
      },
      {
        value: 'unsure',
        label: 'Yes, but I don’t know what it runs on',
        hint: 'Give me its address and I’ll look',
        icon: 'question-mark-circle',
      },
    ],
  },
  {
    id: 'keep',
    kind: 'single',
    layout: 'cards',
    title: 'What would you like to do with it?',
    help: 'Its address helps me look before I reply (optional).',
    choices: [
      {
        value: 'refresh',
        label: 'Keep the content, make it look new',
        hint: 'It works; it just looks dated',
        weights: { static: 2 },
        reason: 'The content stays, so the work is a new design, not a new site.',
      },
      {
        value: 'keep',
        label: 'Keep the platform, improve the site',
        hint: 'Stay where you are, fix what doesn’t work',
        weights: {},
        reason: 'You want to stay on the platform you have.',
      },
      {
        value: 'fresh',
        label: 'Start fresh on whatever fits best',
        hint: 'A new site, keeping what’s worth moving over',
        weights: { blast: 1, static: 1 },
        reason: 'Starting fresh leaves every option open.',
      },
      UNSURE,
    ],
  },
  {
    id: 'pages',
    kind: 'range',
    title: 'About how many pages?',
    help: 'Count each service, product range or location that gets a page of its own. A guess is fine.',
    min: 1,
    max: 60,
    step: 1,
    start: 8,
    ticks: [1, 10, 20, 30, 40, 50, 60],
    format: (n) => {
      if (n >= 60) return '60 pages or more';
      return n === 1 ? '1 page' : `${n} pages`;
    },
    tick: (n) => (n >= 60 ? '60+' : String(n)),
    unsure: false,
  },
  {
    id: 'features',
    kind: 'multi',
    title: 'Anything else it needs?',
    help: 'Tick any that apply, or none.',
    choices: [
      {
        value: 'languages',
        label: 'More than one language',
        hint: 'English, Bahasa Malaysia, Chinese',
        icon: 'language',
        weights: { blast: 1, wordpress: 1, diy: -1 },
        reason: 'Several languages need a CMS that keeps each page’s versions together.',
      },
      {
        value: 'bookings',
        label: 'Bookings or appointments',
        hint: 'Customers pick a time online',
        icon: 'calendar-days',
        weights: { 'laravel-app': 4, wordpress: 1 },
        reason: 'Bookings need a calendar that knows what is free.',
      },
      {
        value: 'logins',
        label: 'Customer or member logins',
        hint: 'Accounts, portals, dashboards',
        icon: 'user-circle',
        weights: { 'laravel-app': 6, javascript: 1 },
        excludes: ['diy', 'newsletter', 'static'],
        reason: 'Logins make it a web app, not only a website.',
      },
      {
        value: 'integrations',
        label: 'Connect to a CRM, accounting or WhatsApp',
        hint: 'Leads flow into your systems',
        icon: 'arrows-right-left',
        weights: { blast: 2, 'laravel-app': 2, static: -1 },
        reason: 'Connecting your systems needs code on a server, not only pages.',
      },
      {
        value: 'blog',
        label: 'A blog or news section',
        hint: 'Articles your team publishes',
        icon: 'newspaper',
        weights: { blast: 1, wordpress: 1, newsletter: 1 },
      },
      {
        value: 'signups',
        label: 'Newsletter sign-ups',
        hint: 'Collect emails for a mailing list',
        icon: 'envelope',
        weights: { newsletter: 2 },
      },
    ],
  },
  {
    id: 'shop',
    kind: 'single',
    layout: 'cards',
    title: 'Do you need e-commerce?',
    choices: [
      { value: 'none', label: 'No', hint: 'Nothing is sold on the site', icon: 'building-storefront' },
      {
        value: 'whatsapp',
        label: 'A catalogue, with orders elsewhere',
        hint: 'Customers order by WhatsApp, Shopee or Lazada',
        icon: 'squares-2x2',
        weights: { blast: 2, static: 1, diy: 1 },
        reason: 'A catalogue with links out to WhatsApp or marketplaces needs no checkout.',
      },
      {
        value: 'checkout',
        label: 'A shop with a checkout',
        hint: 'Up to a few hundred products',
        icon: 'credit-card',
        weights: { wordpress: 4, diy: 2 },
        excludes: ['static', 'newsletter'],
        reason: 'A checkout needs a proper shop system: payments, stock and orders.',
      },
      {
        value: 'large',
        label: 'A large or complex shop',
        hint: 'A big catalogue, subscriptions or custom pricing',
        icon: 'archive-box',
        weights: { wordpress: 3, 'laravel-app': 3, diy: -2 },
        excludes: ['static', 'newsletter'],
        reason: 'A large or unusual shop outgrows a website builder.',
      },
      UNSURE,
    ],
  },
  {
    id: 'editors',
    kind: 'single',
    layout: 'cards',
    title: 'Who will update the website, and how often?',
    choices: [
      {
        value: 'developer',
        label: 'Rarely, through a developer',
        hint: 'A few times a year',
        weights: { static: 3, blast: 1 },
        reason: 'It changes rarely, so it needn’t carry an editing system.',
      },
      {
        value: 'owner',
        label: 'Me, now and then',
        hint: 'About once a month',
        weights: { blast: 2, diy: 2, wordpress: 1 },
        reason: 'You will edit it yourself, so it needs screens anyone can use.',
      },
      {
        value: 'staff',
        label: 'Our staff, often',
        hint: 'Every week or more',
        weights: { blast: 3, wordpress: 2, static: -3 },
        reason: 'Staff will update it often, so they need a control panel of their own.',
      },
      UNSURE,
    ],
  },
  {
    id: 'roles',
    kind: 'single',
    layout: 'cards',
    title: 'Do you need granular permissions?',
    help: 'For example, one person drafts, another approves, only the manager publishes.',
    choices: [
      {
        value: 'me',
        label: 'No, one person edits',
        hint: 'Whoever edits also publishes',
        weights: { diy: 1, static: 1 },
      },
      {
        value: 'few',
        label: 'A few editors, the same rights',
        hint: 'Each signs in with an account of their own',
        weights: { blast: 2, wordpress: 1 },
        reason: 'Several people will sign in to edit.',
      },
      {
        value: 'roles',
        label: 'Yes, roles and approvals',
        hint: 'Drafting, approving and publishing are separate',
        weights: { blast: 3, wordpress: 2, 'laravel-app': 1, diy: -3, static: -3, newsletter: -3 },
        reason: 'Roles and approvals need a CMS with real permissions (Statamic Pro, or WordPress).',
      },
      UNSURE,
    ],
  },
  {
    id: 'hosting',
    kind: 'single',
    layout: 'cards',
    title: 'Do you want to manage your own hosting?',
    choices: [
      {
        value: 'managed',
        label: 'No, handle it for me',
        hint: 'Someone else looks after servers, updates and backups',
        weights: { static: 2, diy: 1, blast: 1, newsletter: 1 },
        reason: 'You would rather not look after a server.',
      },
      {
        value: 'have',
        label: 'We have hosting already',
        hint: 'An IT team or a hosting account',
        weights: { wordpress: 1, blast: 1, 'laravel-app': 1 },
        reason: 'You have hosting already, so a self-hosted CMS costs little more.',
      },
      {
        value: 'own',
        label: 'It must run on our own servers',
        hint: 'For policy, data or compliance reasons',
        weights: { blast: 1, wordpress: 1, 'laravel-app': 1 },
        excludes: ['diy', 'newsletter', 'static'],
        reason: 'It has to run on your own servers, which rules out hosted builders.',
      },
      UNSURE,
    ],
  },
  {
    id: 'budget',
    kind: 'range',
    title: 'What is your budget for the build?',
    help: 'A rough figure is enough. Running costs come on top.',
    min: 1000,
    max: 30000,
    step: 500,
    start: 5000,
    ticks: [1000, 5000, 10000, 15000, 20000, 25000, 30000],
    format: (n) => (n >= 30000 ? `${ringgit(30000)} or more` : ringgit(n)),
    tick: (n) => (n >= 30000 ? '30k+' : `${n / 1000}k`),
    unsure: true,
  },
  {
    id: 'timing',
    kind: 'single',
    layout: 'pills',
    title: 'When do you need it?',
    choices: [
      { value: 'month', label: 'This month', hint: 'It’s urgent' },
      { value: 'quarter', label: 'Within three months', hint: 'Planning ahead' },
      { value: 'exploring', label: 'Just exploring', hint: 'No date yet' },
    ],
  },
];

/** The questions in four steps, each a screen of its own. */
export const SECTIONS: { id: string; title: string; summary: string; icon: Icon; questions: QuestionId[] }[] = [
  {
    id: 'business',
    title: 'Your business',
    summary: 'What the site is for, and what you have now.',
    icon: 'building-storefront',
    questions: ['goal', 'existing', 'keep'],
  },
  {
    id: 'site',
    title: 'The website',
    summary: 'How big it is, and what it has to do.',
    icon: 'window',
    questions: ['pages', 'features', 'shop'],
  },
  {
    id: 'running',
    title: 'Running it',
    summary: 'Who updates it, and where it lives.',
    icon: 'user-group',
    questions: ['editors', 'roles', 'hosting'],
  },
  {
    id: 'budget',
    title: 'Budget and timing',
    summary: 'What you would like to spend, and when.',
    icon: 'banknotes',
    questions: ['budget', 'timing'],
  },
];

export const QUESTION = Object.fromEntries(QUESTIONS.map((q) => [q.id, q])) as Record<QuestionId, Question>;

/** Whether a form field's name (or a fieldset's `data-question`) is one of the questions. */
export const isQuestionId = (name: string | undefined): name is QuestionId => name !== undefined && name in QUESTION;

/** Whether a question applies, given the answers so far: what to do with a site only when there is one. */
export const asks = (id: QuestionId, answers: Answers): boolean =>
  id !== 'keep' || (answers.existing !== undefined && answers.existing !== 'none');

/** The questions that apply to these answers, in order. */
export const questionsFor = (answers: Answers): Question[] => QUESTIONS.filter((q) => asks(q.id, answers));

/** The budget as the four bands the scoring and the platforms' `minBudget` use; 0 when not given. */
export function budgetBand(budget: number | undefined): Budget | 0 {
  if (budget === undefined) return 0;
  if (budget <= 1500) return 1;
  if (budget <= 5000) return 2;
  if (budget <= 15000) return 3;
  return 4;
}

/** What a band of budget, and a number of pages, point at: the sliders' part in the scoring. */
const BUDGET_WEIGHTS: Record<Budget, { weights: Weights; reason: string }> = {
  1: {
    weights: { diy: 3, static: 3, newsletter: 2, blast: -2, 'laravel-app': -4, javascript: -4 },
    reason: 'The budget is tight, so the running cost matters as much as the build.',
  },
  2: {
    weights: { blast: 3, static: 1, wordpress: 1, 'laravel-app': -2, javascript: -3 },
    reason: 'The budget suits a proper small-business site.',
  },
  3: {
    weights: { blast: 2, wordpress: 1, 'laravel-app': 1, javascript: 1 },
    reason: 'The budget leaves room for design, copy and custom features.',
  },
  4: {
    weights: { 'laravel-app': 2, javascript: 3, blast: 1, diy: -3 },
    reason: 'The website is your main sales channel, so it is worth building exactly for you.',
  },
};
function pageWeights(pages: number): { weights: Weights; reason?: string } {
  if (pages <= 5) return { weights: { static: 1, diy: 1 } };
  if (pages <= 20) return { weights: {} };
  if (pages <= 40)
    return {
      weights: { blast: 1, wordpress: 1, static: -1 },
      reason: 'With this many pages, a CMS keeps them in order.',
    };
  return {
    weights: { blast: 2, wordpress: 1, static: -2, diy: -2 },
    reason: 'A site this large needs a CMS, not a builder or hand-made pages.',
  };
}

/** Every answer's weights, excludes and reason: the choices picked, and what the sliders point at. */
function scored(answers: Answers): { weights: Weights; excludes: StackId[]; reason?: string }[] {
  const out: { weights: Weights; excludes: StackId[]; reason?: string }[] = [];
  for (const q of questionsFor(answers)) {
    if (q.kind === 'range') {
      const value = answers[q.id];
      if (value === undefined) continue;
      if (q.id === 'pages') out.push({ ...pageWeights(value), excludes: [] });
      const band = q.id === 'budget' ? budgetBand(value) : 0;
      if (band) out.push({ ...BUDGET_WEIGHTS[band], excludes: [] });
      continue;
    }
    const picked = q.kind === 'multi' ? (answers[q.id] ?? []) : [answers[q.id]];
    for (const value of picked) {
      const choice = q.choices.find((c) => c.value === value);
      if (choice) out.push({ weights: choice.weights ?? {}, excludes: choice.excludes ?? [], reason: choice.reason });
    }
  }
  return out;
}

/** An answer as words: the choice's label, the labels joined, or the slider's value; null when not given. */
export function answerText(q: Question, answers: Answers): string | null {
  if (q.kind === 'range') {
    const value = answers[q.id];
    return value === undefined ? null : q.format(value);
  }
  const label = (value: string) => q.choices.find((c) => c.value === value)?.label;
  if (q.kind === 'multi') {
    const labels = (answers[q.id] ?? []).map(label).filter(Boolean);
    return labels.length ? labels.join(', ') : 'None';
  }
  const value = answers[q.id];
  return (value && label(value)) || null;
}

// --- The scoring -------------------------------------------------------------------------------------------------

/** The stack an existing site runs on, for "keep the platform". */
const PLATFORM: Partial<Record<string, StackId>> = {
  wordpress: 'wordpress',
  builder: 'diy',
  javascript: 'javascript',
  laravel: 'blast',
};

/**
 * What I would do, and the result's button (`cta`). For the platforms I don't build (website builders, WordPress,
 * online shops) the result still names what fits, then offers what I would build instead: `builds` is false, so the
 * page says "my alternative" rather than "I build this for less". The price is the reply to the form, below the
 * market rate the result shows. `more` is a page about the offer, linked beside the button (the refresh's).
 */
export type Offer = { title: string; text: string; cta: string; builds: boolean; more?: string };

/** The offer's heading: CoThinking builds the platform that fits, or offers its alternative (`Offer.builds`). */
export const PITCH = {
  builds: 'CoThinking builds this for less than the market rate.',
  alternative: 'CoThinking’s alternative, for less than the market rate.',
};
export type Result = {
  best: Stack;
  runnerUp: Stack;
  /** Up to three reasons, from the answers that pointed at `best`. */
  why: string[];
  offer: Offer;
  /** The best three that aren't ruled out, best first: the result's comparison table. */
  options: Stack[];
  /** What the market charges for `best`, given the answers (lib/cost.ts). */
  market: Estimate;
  /** `stretch`: the budget is below what the needs usually cost. */
  fit: 'good' | 'stretch';
  scores: Record<StackId, number>;
};

/** Scores every stack against the answers and picks the best one that isn't ruled out. */
export function recommend(answers: Answers): Result {
  const scores = Object.fromEntries(PREFERENCE.map((id) => [id, 0])) as Record<StackId, number>;
  const excluded = new Set<StackId>();
  const helped = new Map<string, Weights>();

  for (const answer of scored(answers)) {
    for (const [id, points] of Object.entries(answer.weights) as [StackId, number][]) scores[id] += points;
    for (const id of answer.excludes) excluded.add(id);
    if (answer.reason) helped.set(answer.reason, answer.weights);
  }

  // Keeping the platform counts for the stack the site already runs on; starting fresh, a little against it.
  const platform = PLATFORM[answers.existing ?? ''];
  if (platform && asks('keep', answers)) {
    if (answers.keep === 'keep') {
      scores[platform] += 5;
      helped.set('You want to stay on the platform you have.', { [platform]: 5 });
    }
    if (answers.keep === 'fresh') scores[platform] -= 2;
  }

  const ranked = PREFERENCE.filter((id) => !excluded.has(id)).sort((a, b) => scores[b] - scores[a]);
  const best = STACKS[ranked[0] ?? 'blast'];
  const runnerUp = STACKS[ranked[1] ?? (best.id === 'blast' ? 'static' : 'blast')];
  const why = [...helped].filter(([, weights]) => (weights[best.id] ?? 0) >= 2).map(([reason]) => reason);
  const band = budgetBand(answers.budget);
  const fit = band >= 1 && band < best.minBudget ? 'stretch' : 'good';
  return {
    best,
    runnerUp,
    why: why.slice(0, 3),
    offer: offerFor(best.id, answers),
    options: ranked.slice(0, 3).map((id) => STACKS[id]),
    market: estimate(best.id, answers),
    fit,
    scores,
  };
}

/** The refresh's price while the campaign is on (its places and last day), else nothing: it is quoted. */
const refreshPrice = (today: Date): string =>
  campaignOn(today)
    ? ` ${ringgit(refreshCampaign.price)} for ${refreshCampaign.places} businesses that book by ${campaignEnds()}.`
    : '';

/** What I would do for this stack and these answers. */
export function offerFor(id: StackId, answers: Answers, today: Date = new Date()): Offer {
  const hasSite = answers.existing !== undefined && answers.existing !== 'none';
  const quote = 'Get a fixed quote for this';
  const rebuild = 'Rebuild my site';
  // I don't build online shops: a checkout gets an honest answer and the catalogue I do build.
  if ((answers.shop === 'checkout' || answers.shop === 'large') && id !== 'javascript')
    return {
      title: 'Would a catalogue do?',
      text: 'I don’t build online shops with a checkout, so for that you need a shop platform and someone who specialises in it. Many Malaysian businesses sell well without one: a product catalogue on Statamic, with orders by WhatsApp, Shopee or Lazada, which your staff update themselves.',
      cta: 'Ask about a catalogue',
      builds: false,
    };
  switch (id) {
    case 'static':
      return hasSite
        ? {
            title: 'Website refresh',
            text: `I redesign your existing site as a fast static site: Home, About, Contact, up to three pages for your services, and a blog your team updates in a browser, with your current text and photos and a year of hosting. You keep your domain.${refreshPrice(today)}`,
            cta: 'Refresh my site',
            builds: true,
            more: '/website-refresh',
          }
        : {
            title: 'A small static site',
            text: 'A few fast pages, a contact form and Google set up. Hosting costs next to nothing; changes go through me, or Pages CMS.',
            cta: quote,
            builds: true,
          };
    case 'blast': {
      const complete =
        answers.editors === 'staff' ||
        answers.roles === 'roles' ||
        answers.shop === 'whatsapp' ||
        budgetBand(answers.budget) >= 3;
      const title = complete ? 'Complete Website' : 'Starter Website';
      const text = complete
        ? `I write the copy and design the site; your staff edit two kinds of content, such as products and case studies.${answers.roles === 'roles' ? ' Roles and approvals need Statamic Pro, a licence of USD 349 for the site.' : ''}`
        : 'Built from your text and photos, with products and articles your staff can edit.';
      // Any site but a Laravel one kept as it is gets rebuilt.
      return hasSite && !(answers.existing === 'laravel' && answers.keep === 'keep')
        ? { title: `Looking to rebuild your site? The ${title}`, text, cta: rebuild, builds: true }
        : { title, text, cta: quote, builds: true };
    }
    case 'wordpress':
      return {
        title: 'Looking to rebuild your site?',
        text: 'I don’t take on WordPress work. I rebuild WordPress sites on Statamic, which gives your staff the same kind of control panel with a fraction of the plugins, licences and updates. Your pages and content come across.',
        cta: rebuild,
        builds: false,
      };
    case 'diy':
      return hasSite
        ? {
            title: 'Looking to rebuild your site?',
            text: `A builder is fine if you are happy editing it yourself, and you may not need a developer. If you would rather own a site that is fast and costs almost nothing to host, I rebuild builder sites in Astro: the website refresh.${refreshPrice(today)}`,
            cta: rebuild,
            builds: false,
            more: '/website-refresh',
          }
        : {
            title: 'Rather own your site?',
            text: 'A builder is a fine way to start on your own, and you may not need a developer. If you would rather own a site that is fast and costs almost nothing to host, I build small static sites in Astro.',
            cta: 'Ask about a site I own',
            builds: false,
          };
    case 'newsletter':
      return {
        title: 'Newsletter and home page',
        text: 'I set up Substack on your own domain, and a small, fast home page in Astro that leads readers to it.',
        cta: quote,
        builds: true,
      };
    case 'laravel-app':
      return {
        title: 'A custom web app',
        text: 'Logins, bookings or dashboards, built in Laravel, with the website pages in the same app.',
        cta: 'Tell me about the app',
        builds: true,
      };
    case 'javascript':
      return {
        title: 'A custom build on your framework',
        text: 'I work in the Nuxt or Next.js site you have, and move its content into a CMS your team can edit; or rebuild it on Laravel or Astro if that serves you better.',
        cta: quote,
        builds: true,
      };
  }
}

/** The answers as plain text, one line each, then the result: what the enquiry email carries. */
export function summarise(answers: Answers, result: Result = recommend(answers)): string {
  const lines = questionsFor(answers).flatMap((q) => {
    const text = answerText(q, answers);
    return text ? [`${q.title} ${text}`] : [];
  });
  return [
    ...lines,
    `Result: ${result.best.name} (then ${result.runnerUp.name})${result.fit === 'stretch' ? ', over budget' : ''}`,
    `Market rate shown: ${range(result.market.buildTotal)} to build, ${range(result.market.yearlyTotal)} a year`,
    `Offer: ${result.offer.title}`,
  ].join('\n');
}
