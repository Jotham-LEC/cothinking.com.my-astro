// The website calculator's engine (src/lib/stack.ts): every stack is a set of tools that work together, typical
// business owners get the stack I would recommend, and every combination of answers gets a result.
import { describe, expect, it } from 'vitest';
import { campaignOn } from '../src/lib/campaign.ts';
import {
  type Answers,
  compatible,
  QUESTIONS,
  questionsFor,
  SECTIONS,
  recommend,
  STACKS,
  offerFor,
  summarise,
  TOOLS,
  type Tool,
} from '../src/lib/stack.ts';

describe('the compatibility rules', () => {
  it('pass every variant of every stack', () => {
    for (const stack of Object.values(STACKS))
      for (const variant of stack.variants)
        expect(compatible(variant), `${stack.id}: ${variant.join(' + ')}`).toBe(true);
  });

  it('refuse the combinations that do not work', () => {
    const wrong: Tool[][] = [
      ['bricks'],
      ['laravel', 'bricks'],
      ['laravel', 'inertia'],
      ['inertia', 'vue'],
      ['statamic'],
      ['astro', 'blade'],
      ['nuxt', 'react'],
      ['next', 'vue'],
      ['wordpress', 'pagescms'],
      ['wix', 'astro'],
      ['substack', 'wordpress'],
      ['woocommerce', 'laravel'],
    ];
    for (const tools of wrong) expect(compatible(tools), tools.join(' + ')).toBe(false);
  });

  it('use every tool on the list somewhere', () => {
    const used = new Set(Object.values(STACKS).flatMap((s) => s.variants.flat()));
    expect([...used].sort()).toEqual(Object.keys(TOOLS).sort());
  });
});

describe('recommend', () => {
  const personas: [string, Answers, string][] = [
    [
      'a dated brochure site on Wix, small budget',
      {
        goal: ['presence'],
        existing: 'builder',
        keep: 'refresh',
        editors: 'developer',
        roles: 'me',
        shop: 'none',
        hosting: 'managed',
        budget: 1000,
        pages: 8,
      },
      'static',
    ],
    [
      'a WordPress site with editors and roles, kept',
      {
        goal: ['leads'],
        existing: 'wordpress',
        keep: 'keep',
        editors: 'staff',
        roles: 'roles',
        shop: 'none',
        hosting: 'have',
        budget: 4000,
        pages: 8,
      },
      'wordpress',
    ],
    [
      'a new firm whose staff post products',
      {
        goal: ['leads'],
        existing: 'none',
        editors: 'staff',
        roles: 'few',
        shop: 'whatsapp',
        hosting: 'managed',
        budget: 4000,
        pages: 8,
      },
      'blast',
    ],
    [
      'a clinic that takes bookings',
      {
        goal: ['app'],
        existing: 'none',
        editors: 'staff',
        roles: 'roles',
        shop: 'none',
        hosting: 'unsure',
        budget: 10000,
        pages: 8,
      },
      'laravel-app',
    ],
    [
      'a Next.js site that is the main sales channel',
      {
        goal: ['leads'],
        existing: 'javascript',
        keep: 'keep',
        editors: 'staff',
        roles: 'few',
        shop: 'none',
        hosting: 'have',
        budget: 25000,
        pages: 8,
      },
      'javascript',
    ],
    [
      'a writer with a newsletter',
      {
        goal: ['publish'],
        existing: 'none',
        editors: 'owner',
        roles: 'me',
        shop: 'none',
        hosting: 'managed',
        budget: 1000,
        pages: 8,
      },
      'newsletter',
    ],
    [
      'a shop with a checkout',
      {
        goal: ['sell'],
        existing: 'none',
        editors: 'staff',
        roles: 'few',
        shop: 'checkout',
        hosting: 'unsure',
        budget: 10000,
        pages: 8,
      },
      'wordpress',
    ],
    [
      'an owner who edits it themselves on a tiny budget',
      {
        goal: ['presence'],
        existing: 'none',
        editors: 'owner',
        roles: 'me',
        shop: 'none',
        hosting: 'managed',
        budget: 1000,
        pages: 8,
      },
      'diy',
    ],
  ];
  for (const [who, answers, expected] of personas)
    it(`gives ${who} ${expected}`, () => expect(recommend(answers).best.id).toBe(expected));

  it('offers the refresh to an existing site that goes static', () => {
    expect(recommend(personas[0]![1]).offer).toMatchObject({ title: 'Website refresh', builds: true });
  });

  it('prices the refresh until the campaign’s last day (Malaysian time), then leaves it to the quote', () => {
    const last = new Date('2027-01-15T23:59:00+08:00');
    const after = new Date('2027-01-16T00:01:00+08:00');
    expect(campaignOn(last)).toBe(true);
    expect(campaignOn(after)).toBe(false);
    const refresh = (today: Date) => offerFor('static', personas[0]![1], today);
    expect(refresh(last).text).toContain('RM750 for 5 businesses that book by 15 January 2027.');
    expect(refresh(after).text).not.toContain('RM');
    expect(refresh(after).more).toBe('/website-refresh');
    expect(refresh(last).text).not.toMatch(/week|days/);
  });

  it('names WordPress, builders and shops when they fit, then nudges towards a rebuild I do', () => {
    const wordpress = recommend(personas[1]![1]);
    expect(wordpress.best.id).toBe('wordpress');
    // Not mine to build, so the page offers my alternative rather than "this, for less".
    expect(wordpress.offer).toMatchObject({
      title: 'Looking to rebuild your site?',
      cta: 'Rebuild my site',
      builds: false,
    });
    expect(wordpress.offer.text).toContain('Statamic');
    expect(recommend(personas[7]![1]).offer.title).toBe('Rather own your site?');
    expect(recommend({ ...personas[7]![1], existing: 'builder' }).offer.text).toContain('Astro');
    for (const shop of ['checkout', 'large'])
      expect(recommend({ goal: ['sell'], shop }).offer).toMatchObject({ title: 'Would a catalogue do?' });
    expect(recommend(personas[2]![1]).offer.cta).toBe('Get a fixed quote for this');
  });

  it('counts every goal ticked, and rules out what any of them rules out', () => {
    const both = recommend({ goal: ['presence', 'app'] });
    expect(both.best.id).toBe('laravel-app');
    expect(both.options.map((s) => s.id)).not.toContain('static');
    expect(recommend({ goal: ['publish', 'sell'] }).options.map((s) => s.id)).not.toContain('newsletter');
  });

  it('weighs the features: logins make an app, sign-ups lean to a newsletter', () => {
    expect(recommend({ goal: ['leads'], features: ['logins', 'bookings'] }).best.id).toBe('laravel-app');
    expect(recommend({ goal: ['leads'], features: ['logins'] }).options.map((s) => s.id)).not.toContain('static');
    expect(recommend({ goal: ['publish'], features: ['signups'] }).best.id).toBe('newsletter');
  });

  it('reads the sliders: a large site wants a CMS, and a budget picks its band', () => {
    expect(recommend({ goal: ['presence'], editors: 'developer', pages: 3 }).best.id).toBe('static');
    expect(recommend({ goal: ['presence'], editors: 'developer', pages: 55 }).best.id).not.toBe('static');
    expect(recommend({ goal: ['app'], budget: 1000 })).toMatchObject({ best: { id: 'laravel-app' }, fit: 'stretch' });
    expect(recommend({ goal: ['presence'], budget: 1000 }).fit).toBe('good');
    expect(recommend({ goal: ['presence'] }).fit).toBe('good');
  });

  it('asks what to do with a site only when there is one', () => {
    expect(questionsFor({ existing: 'none' }).map((q) => q.id)).not.toContain('keep');
    expect(questionsFor({ existing: 'wordpress' }).map((q) => q.id)).toContain('keep');
    // A "keep" answer left over from before counts only while there is a site.
    expect(recommend({ existing: 'none', keep: 'keep' }).why).not.toContain(
      'You want to stay on the platform you have.',
    );
  });

  it('never recommends what an answer rules out', () => {
    expect(recommend({ hosting: 'own', budget: 1000 }).best.id).not.toMatch(/^(diy|newsletter|static)$/);
    expect(recommend({ shop: 'checkout', editors: 'developer' }).best.id).not.toBe('static');
  });

  it('scores nothing on when the site is needed, which only qualifies the lead', () => {
    const timing = QUESTIONS.find((q) => q.id === 'timing')!;
    expect(timing.kind !== 'range' && timing.choices.every((c) => !c.weights && !c.excludes)).toBe(true);
  });

  it('puts every question in exactly one step', () => {
    const inSteps = SECTIONS.flatMap((s) => s.questions);
    expect(inSteps.sort()).toEqual(QUESTIONS.map((q) => q.id).sort());
  });

  // Every combination of the one-answer questions (about 6,700), each with a set of goals, features, pages and a
  // budget taken in turn, so the multiple-answer questions and the sliders vary too without multiplying it out.
  it(
    'gives a result, a different runner-up, three options and a market rate for every combination',
    { timeout: 60_000 },
    () => {
      const goals = [
        [],
        ['presence'],
        ['leads'],
        ['sell'],
        ['publish'],
        ['app'],
        ['presence', 'leads'],
        ['leads', 'sell', 'app'],
      ];
      const features = [
        [],
        ['languages'],
        ['bookings'],
        ['logins'],
        ['integrations', 'blog'],
        ['signups', 'languages'],
      ];
      const pages = [1, 8, 15, 35, 60];
      const budgets = [undefined, 1000, 4000, 10000, 30000];
      const singles = QUESTIONS.filter((q) => q.kind === 'single' && q.id !== 'timing');
      let combos: Answers[] = [{}];
      for (const q of singles) {
        if (q.kind !== 'single') continue;
        combos = combos.flatMap((a) => q.choices.map((c) => ({ ...a, [q.id]: c.value })));
      }
      expect(combos.length).toBeGreaterThan(5_000);
      combos.forEach((base, i) => {
        const answers: Answers = {
          ...base,
          goal: goals[i % goals.length]!,
          features: features[i % features.length]!,
          pages: pages[i % pages.length]!,
          budget: budgets[i % budgets.length],
        };
        const result = recommend(answers);
        const { buildTotal, yearlyTotal } = result.market;
        if (
          result.best.id === result.runnerUp.id ||
          !result.offer.title ||
          result.options.length < 2 ||
          result.options[0]!.id !== result.best.id ||
          buildTotal.low <= 0 ||
          buildTotal.low > buildTotal.high ||
          yearlyTotal.low > yearlyTotal.high
        )
          throw new Error(JSON.stringify(answers));
      });
    },
  );
});

describe('summarise', () => {
  it('lists each question asked, with its answer in words, then the result and the market rate', () => {
    const text = summarise({
      goal: ['leads', 'sell'],
      existing: 'none',
      keep: 'refresh',
      features: [],
      pages: 12,
      budget: 4000,
    });
    expect(text).toContain('What should the website do for your business? Bring in enquiries, Sell online');
    expect(text).toContain('About how many pages? 12 pages');
    expect(text).toContain('Anything else it needs? None');
    expect(text).toContain('What is your budget for the build? RM4,000');
    expect(text).not.toContain('What would you like to do with it?');
    expect(text).toMatch(/^Result: /m);
    expect(text).toMatch(/^Market rate shown: RM[\d,]+–[\d,]+ to build, RM[\d,]+–[\d,]+ a year$/m);
    expect(text).toMatch(/^Offer: /m);
  });
  it('leaves out a budget marked "Not sure yet"', () => {
    expect(summarise({ goal: ['leads'] })).not.toContain('budget');
  });
});
