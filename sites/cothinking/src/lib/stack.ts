// The website calculator's engine (/website-calculator): the questions, the stacks it can recommend, and the
// scoring that picks one. Plain data and pure functions, so the page renders the questions, scripts/calculator.ts
// runs the scoring in the browser, and tests/stack.test.ts checks every combination.
//
// It is a lead-qualifying tool, not an oracle: it only has to point a business owner at a sensible stack, and never
// at tools that don't work together. Every stack is a fixed set of tools (`variants`), checked against `RULES`.
import { prices } from '../site.config.ts';
import { price } from './contact.ts';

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
};

export const STACKS: Record<StackId, Stack> = {
  diy: {
    id: 'diy',
    name: 'A website builder: Squarespace or Wix',
    variants: [['squarespace'], ['wix']],
    summary: 'A hosted builder you edit yourself, for a monthly fee. No developer needed to keep it running.',
    fitsWhen: 'A small budget, an owner happy to edit the site themselves, and no need to move the site later.',
    minBudget: 1,
  },
  newsletter: {
    id: 'newsletter',
    name: 'Substack, with a small website beside it',
    variants: [['substack'], ['astro']],
    summary:
      'Substack sends and hosts the newsletter; a small, fast site on your domain says who you are and links to it.',
    fitsWhen: 'Writing is the business: a newsletter or articles matter more than pages.',
    minBudget: 1,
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
  },
  blast: {
    id: 'blast',
    name: 'BLaST: Statamic on Laravel, with Blade',
    variants: [['statamic', 'laravel', 'blade']],
    summary:
      'A site your staff edit in a control panel as familiar as WordPress, without the plugins: pages, products, articles and forms.',
    fitsWhen: 'Staff will update pages, products or articles themselves, and the site has to bring in enquiries.',
    minBudget: 2,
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
  },
};

/** When two stacks score the same, the first in this order wins: what I would recommend first. */
const PREFERENCE: StackId[] = ['blast', 'static', 'wordpress', 'diy', 'laravel-app', 'javascript', 'newsletter'];

/** A stack's tools, by name, for display: one line per variant. */
export const toolNames = (stack: Stack): string[] => stack.variants.map((v) => v.map((t) => TOOLS[t]).join(' + '));

// --- The questions -----------------------------------------------------------------------------------------------

export type QuestionId = 'goal' | 'existing' | 'keep' | 'editors' | 'roles' | 'shop' | 'hosting' | 'budget' | 'timing';
export type Answers = Partial<Record<QuestionId, string>>;

type Weights = Partial<Record<StackId, number>>;
export type Choice = {
  value: string;
  label: string;
  /** One line under the label: every choice has one, so the cards read alike. */
  hint: string;
  /** Points to each stack. */
  weights?: Weights;
  /** Stacks this answer rules out. */
  excludes?: StackId[];
  /** Why this answer points where it does, shown when it helped pick the result. */
  reason?: string;
};
export type Question = { id: QuestionId; title: string; help?: string; choices: Choice[] };

const UNSURE: Choice = { value: 'unsure', label: 'Not sure', hint: 'Skip it: the other answers decide' };

export const QUESTIONS: Question[] = [
  {
    id: 'goal',
    title: 'What should the website do for your business?',
    choices: [
      {
        value: 'presence',
        label: 'Show who we are',
        hint: 'A professional presence: services, about, contact',
        weights: { static: 3, blast: 2, diy: 2 },
        reason: 'A site that shows who you are needs few moving parts.',
      },
      {
        value: 'leads',
        label: 'Bring in enquiries',
        hint: 'Forms, WhatsApp, quote requests',
        weights: { blast: 3, static: 2, wordpress: 1, diy: 1 },
        reason: 'A site that brings in enquiries needs forms that work and pages Google can read.',
      },
      {
        value: 'sell',
        label: 'Sell online',
        hint: 'Customers pay on the site',
        weights: { wordpress: 3, diy: 1, 'laravel-app': 1 },
        excludes: ['newsletter'],
        reason: 'Selling online needs a checkout, payments and orders.',
      },
      {
        value: 'publish',
        label: 'Publish articles or a newsletter',
        hint: 'A blog, news or an email list',
        weights: { newsletter: 6, blast: 2, static: 1, wordpress: 1 },
        reason: 'Publishing is the point, so the writing tools matter most.',
      },
      {
        value: 'app',
        label: 'Let customers log in, book or manage something',
        hint: 'Bookings, portals, dashboards',
        weights: { 'laravel-app': 8, javascript: 2 },
        excludes: ['diy', 'newsletter', 'static'],
        reason: 'Logins and bookings make it a web app, not only a website.',
      },
      UNSURE,
    ],
  },
  {
    id: 'existing',
    title: 'Do you have a website now?',
    choices: [
      { value: 'none', label: 'No, this is our first', hint: 'Starting from scratch', weights: { diy: 1 } },
      {
        value: 'wordpress',
        label: 'Yes, on WordPress',
        hint: 'Including WooCommerce or Elementor',
        weights: { wordpress: 3 },
        reason: 'You already run WordPress.',
      },
      {
        value: 'builder',
        label: 'Yes, on a website builder',
        hint: 'Wix, Squarespace, Webflow or similar',
        weights: { diy: 2 },
        reason: 'You already use a website builder.',
      },
      {
        value: 'javascript',
        label: 'Yes, in JavaScript',
        hint: 'React, Next.js, Vue or Nuxt',
        weights: { javascript: 3 },
        reason: 'Your site is already built in JavaScript.',
      },
      {
        value: 'laravel',
        label: 'Yes, in PHP',
        hint: 'Laravel or custom PHP',
        weights: { blast: 3, 'laravel-app': 2 },
        reason: 'Your site is already Laravel or PHP, which BLaST builds on.',
      },
      { value: 'unsure', label: 'Yes, but I don’t know what it runs on', hint: 'Give me its address and I’ll look' },
    ],
  },
  {
    id: 'keep',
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
    id: 'editors',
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
    id: 'shop',
    title: 'Do you need e-commerce?',
    choices: [
      { value: 'none', label: 'No', hint: 'Nothing is sold on the site' },
      {
        value: 'whatsapp',
        label: 'A catalogue, with orders elsewhere',
        hint: 'Customers order by WhatsApp, Shopee or Lazada',
        weights: { blast: 2, static: 1, diy: 1 },
        reason: 'A catalogue with links out to WhatsApp or marketplaces needs no checkout.',
      },
      {
        value: 'checkout',
        label: 'A shop with a checkout',
        hint: 'Up to a few hundred products',
        weights: { wordpress: 4, diy: 2 },
        excludes: ['static', 'newsletter'],
        reason: 'A checkout needs a proper shop system: payments, stock and orders.',
      },
      {
        value: 'large',
        label: 'A large or complex shop',
        hint: 'A big catalogue, subscriptions or custom pricing',
        weights: { wordpress: 3, 'laravel-app': 3, diy: -2 },
        excludes: ['static', 'newsletter'],
        reason: 'A large or unusual shop outgrows a website builder.',
      },
      UNSURE,
    ],
  },
  {
    id: 'hosting',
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
    title: 'What is your budget for the build?',
    help: 'A rough band is enough. Running costs come on top.',
    choices: [
      {
        value: '1',
        label: '$ · under RM1,500',
        hint: 'A refresh or a simple start',
        weights: { diy: 3, static: 3, newsletter: 2, blast: -2, 'laravel-app': -4, javascript: -4 },
        reason: 'The budget is tight, so the running cost matters as much as the build.',
      },
      {
        value: '2',
        label: '$$ · RM1,500 to RM5,000',
        hint: 'A small-business website',
        weights: { blast: 3, static: 1, wordpress: 1, 'laravel-app': -2, javascript: -3 },
        reason: 'The budget suits a proper small-business site.',
      },
      {
        value: '3',
        label: '$$$ · RM5,000 to RM15,000',
        hint: 'Written copy, design, more content types',
        weights: { blast: 2, wordpress: 1, 'laravel-app': 1, javascript: 1 },
        reason: 'The budget leaves room for design, copy and custom features.',
      },
      {
        value: '4',
        label: '$$$$ · RM15,000 and up',
        hint: 'The website is your main sales channel',
        weights: { 'laravel-app': 2, javascript: 3, blast: 1, diy: -3 },
        reason: 'The website is your main sales channel, so it is worth building exactly for you.',
      },
      UNSURE,
    ],
  },
  {
    id: 'timing',
    title: 'When do you need it?',
    choices: [
      { value: 'month', label: 'This month', hint: 'It’s urgent' },
      { value: 'quarter', label: 'Within three months', hint: 'Planning ahead' },
      { value: 'exploring', label: 'Just exploring', hint: 'No date yet' },
    ],
  },
];

const QUESTION = Object.fromEntries(QUESTIONS.map((q) => [q.id, q])) as Record<QuestionId, Question>;

/** Whether a question applies, given the answers so far: what to do with a site only when there is one. */
export const asks = (id: QuestionId, answers: Answers): boolean =>
  id !== 'keep' || (answers.existing !== undefined && answers.existing !== 'none');

/** The questions that apply to these answers, in order. */
export const questionsFor = (answers: Answers): Question[] => QUESTIONS.filter((q) => asks(q.id, answers));

const choiceOf = (id: QuestionId, answers: Answers): Choice | undefined =>
  asks(id, answers) ? QUESTION[id].choices.find((c) => c.value === answers[id]) : undefined;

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
 * online shops) the result still names what fits, then asks whether they would rather rebuild on what I do build.
 */
export type Offer = { title: string; price: string; text: string; cta: string };
export type Result = {
  best: Stack;
  runnerUp: Stack;
  /** Up to three reasons, from the answers that pointed at `best`. */
  why: string[];
  offer: Offer;
  /** `stretch`: the budget is below what the needs usually cost. */
  fit: 'good' | 'stretch';
  scores: Record<StackId, number>;
};

/** Scores every stack against the answers and picks the best one that isn't ruled out. */
export function recommend(answers: Answers): Result {
  const scores = Object.fromEntries(PREFERENCE.map((id) => [id, 0])) as Record<StackId, number>;
  const excluded = new Set<StackId>();
  const helped = new Map<string, Weights>();

  for (const q of QUESTIONS) {
    const choice = choiceOf(q.id, answers);
    if (!choice) continue;
    for (const [id, points] of Object.entries(choice.weights ?? {}) as [StackId, number][]) scores[id] += points;
    for (const id of choice.excludes ?? []) excluded.add(id);
    if (choice.reason) helped.set(choice.reason, choice.weights ?? {});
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
  const budget = Number(answers.budget) as Budget;
  const fit = budget >= 1 && budget < best.minBudget ? 'stretch' : 'good';
  return { best, runnerUp, why: why.slice(0, 3), offer: offerFor(best.id, answers), fit, scores };
}

/** What I would do for this stack and these answers, and roughly what it costs. */
export function offerFor(id: StackId, answers: Answers): Offer {
  const hasSite = answers.existing !== undefined && answers.existing !== 'none';
  const quote = 'Get a fixed quote for this';
  const rebuild = 'Rebuild my site';
  // I don't build online shops: a checkout gets an honest answer and the catalogue I do build.
  if ((answers.shop === 'checkout' || answers.shop === 'large') && id !== 'javascript')
    return {
      title: 'Would a catalogue do?',
      price: `RM${price(prices.complete)} for the Complete Website`,
      text: 'I don’t build online shops with a checkout, so for that you need a shop platform and someone who specialises in it. Many Malaysian businesses sell well without one: a product catalogue on Statamic, with orders by WhatsApp, Shopee or Lazada, which your staff update themselves.',
      cta: 'Ask about a catalogue',
    };
  switch (id) {
    case 'static':
      return hasSite
        ? {
            title: 'Website refresh',
            price: 'From RM750, with a year of hosting',
            text: 'I redesign your existing site as a fast static site on Cloudflare, with your current text and photos, in about a week. You keep your domain.',
            cta: 'Refresh my site',
          }
        : {
            title: 'A small static site',
            price: 'Fixed quote, usually under RM2,000',
            text: 'A few fast pages, a contact form and Google set up. Hosting costs next to nothing; changes go through me, or Pages CMS.',
            cta: quote,
          };
    case 'blast': {
      const complete =
        answers.editors === 'staff' ||
        answers.roles === 'roles' ||
        answers.shop === 'whatsapp' ||
        answers.budget === '3';
      const title = complete ? 'Complete Website' : 'Starter Website';
      const cost = complete ? prices.complete : prices.starter;
      const text = complete
        ? `I write the copy and design the site; your staff edit two kinds of content, such as products and case studies.${answers.roles === 'roles' ? ' Roles and approvals need Statamic Pro, a licence of USD 349 for the site.' : ''}`
        : 'Built from your text and photos, with products and articles your staff can edit. Live in about two weeks.';
      // Any site but a Laravel one kept as it is gets rebuilt.
      return hasSite && !(answers.existing === 'laravel' && answers.keep === 'keep')
        ? {
            title: `Looking to rebuild your site? The ${title}`,
            price: `RM${price(cost)} at the launch price`,
            text,
            cta: rebuild,
          }
        : { title, price: `RM${price(cost)} at the launch price`, text, cta: quote };
    }
    case 'wordpress':
      return {
        title: 'Looking to rebuild your site?',
        price: `From RM${price(prices.starter)} on Statamic`,
        text: 'I don’t take on WordPress work. I rebuild WordPress sites on Statamic, which gives your staff the same kind of control panel with a fraction of the plugins, licences and updates. Your pages and content come across.',
        cta: rebuild,
      };
    case 'diy':
      return hasSite
        ? {
            title: 'Looking to rebuild your site?',
            price: 'From RM750, with a year of hosting',
            text: 'A builder is fine if you are happy editing it yourself, and you may not need a developer. If you would rather own a site that is fast and costs almost nothing to host, I rebuild builder sites in Astro: the website refresh.',
            cta: rebuild,
          }
        : {
            title: 'Rather own your site?',
            price: 'Fixed quote, usually under RM2,000',
            text: 'A builder is a fine way to start on your own, and you may not need a developer. If you would rather own a site that is fast and costs almost nothing to host, I build small static sites in Astro.',
            cta: 'Ask about a site I own',
          };
    case 'newsletter':
      return {
        title: 'Newsletter and home page',
        price: 'Fixed quote, often under RM1,500',
        text: 'I set up Substack on your own domain, and a small, fast home page in Astro that leads readers to it.',
        cta: quote,
      };
    case 'laravel-app':
      return {
        title: 'A custom web app',
        price: 'Written proposal after a short call',
        text: 'Logins, bookings or dashboards, built in Laravel, with the website pages in the same app.',
        cta: 'Tell me about the app',
      };
    case 'javascript':
      return {
        title: 'A custom build on your framework',
        price: 'Written proposal after a short call',
        text: 'I work in the Nuxt or Next.js site you have, and move its content into a CMS your team can edit; or rebuild it on Laravel or Astro if that serves you better.',
        cta: quote,
      };
  }
}

/** The answers as plain text, one line each, then the result: what the enquiry email carries. */
export function summarise(answers: Answers, result: Result = recommend(answers)): string {
  const lines = questionsFor(answers).flatMap((q) => {
    const choice = q.choices.find((c) => c.value === answers[q.id]);
    return choice ? [`${q.title} ${choice.label}`] : [];
  });
  return [
    ...lines,
    `Result: ${result.best.name} (then ${result.runnerUp.name})${result.fit === 'stretch' ? ', over budget' : ''}`,
    `Offer: ${result.offer.title}, ${result.offer.price}`,
  ].join('\n');
}
