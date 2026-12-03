// The website calculator's engine (src/lib/stack.ts): every stack is a set of tools that work together, typical
// business owners get the stack I would recommend, and every combination of answers gets a result.
import { describe, expect, it } from 'vitest';
import {
  type Answers,
  compatible,
  QUESTIONS,
  questionsFor,
  recommend,
  STACKS,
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
        goal: 'presence',
        existing: 'builder',
        keep: 'refresh',
        editors: 'developer',
        roles: 'me',
        shop: 'none',
        hosting: 'managed',
        budget: '1',
      },
      'static',
    ],
    [
      'a WordPress site with editors and roles, kept',
      {
        goal: 'leads',
        existing: 'wordpress',
        keep: 'keep',
        editors: 'staff',
        roles: 'roles',
        shop: 'none',
        hosting: 'have',
        budget: '2',
      },
      'wordpress',
    ],
    [
      'a new firm whose staff post products',
      {
        goal: 'leads',
        existing: 'none',
        editors: 'staff',
        roles: 'few',
        shop: 'whatsapp',
        hosting: 'managed',
        budget: '2',
      },
      'blast',
    ],
    [
      'a clinic that takes bookings',
      { goal: 'app', existing: 'none', editors: 'staff', roles: 'roles', shop: 'none', hosting: 'unsure', budget: '3' },
      'laravel-app',
    ],
    [
      'a Next.js site that is the main sales channel',
      {
        goal: 'leads',
        existing: 'javascript',
        keep: 'keep',
        editors: 'staff',
        roles: 'few',
        shop: 'none',
        hosting: 'have',
        budget: '4',
      },
      'javascript',
    ],
    [
      'a writer with a newsletter',
      {
        goal: 'publish',
        existing: 'none',
        editors: 'owner',
        roles: 'me',
        shop: 'none',
        hosting: 'managed',
        budget: '1',
      },
      'newsletter',
    ],
    [
      'a shop with a checkout',
      {
        goal: 'sell',
        existing: 'none',
        editors: 'staff',
        roles: 'few',
        shop: 'checkout',
        hosting: 'unsure',
        budget: '3',
      },
      'wordpress',
    ],
    [
      'an owner who edits it themselves on a tiny budget',
      {
        goal: 'presence',
        existing: 'none',
        editors: 'owner',
        roles: 'me',
        shop: 'none',
        hosting: 'managed',
        budget: '1',
      },
      'diy',
    ],
  ];
  for (const [who, answers, expected] of personas)
    it(`gives ${who} ${expected}`, () => expect(recommend(answers).best.id).toBe(expected));

  it('offers the refresh to an existing site that goes static', () => {
    const result = recommend(personas[0]![1]);
    expect(result.offer).toMatchObject({ title: 'Website refresh', builds: true });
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
      expect(recommend({ goal: 'sell', shop }).offer).toMatchObject({ title: 'Would a catalogue do?' });
    expect(recommend(personas[2]![1]).offer.cta).toBe('Get a fixed quote for this');
  });

  it('never recommends what an answer rules out', () => {
    expect(recommend({ hosting: 'own', budget: '1' }).best.id).not.toMatch(/^(diy|newsletter|static)$/);
    expect(recommend({ shop: 'checkout', editors: 'developer' }).best.id).not.toBe('static');
  });

  it('flags a budget below what the stack usually costs', () => {
    expect(recommend({ goal: 'app', budget: '1' })).toMatchObject({ best: { id: 'laravel-app' }, fit: 'stretch' });
    expect(recommend({ goal: 'presence', budget: '1' }).fit).toBe('good');
  });

  it('scores nothing on when the site is needed, which only qualifies the lead', () => {
    const timing = QUESTIONS.find((q) => q.id === 'timing')!;
    expect(timing.choices.every((c) => !c.weights && !c.excludes)).toBe(true);
  });

  // Every combination of the scored answers (when is left out: it scores nothing), about 230,000.
  it(
    'gives a result, a different runner-up, an offer and a market rate for every combination of answers',
    { timeout: 60_000 },
    () => {
      const [first, ...rest] = QUESTIONS.filter((q) => q.id !== 'timing').map((q) =>
        q.choices.map((c) => [q.id, c.value] as const),
      );
      let combos: Answers[] = first!.map(([k, v]) => ({ [k]: v }));
      for (const choices of rest) combos = combos.flatMap((a) => choices.map(([k, v]) => ({ ...a, [k]: v })));
      expect(combos.length).toBeGreaterThan(100_000);
      for (const answers of combos) {
        const result = recommend(answers);
        const { buildTotal, yearlyTotal } = result.market;
        if (
          result.best.id === result.runnerUp.id ||
          !result.offer.title ||
          buildTotal.low <= 0 ||
          buildTotal.low > buildTotal.high ||
          yearlyTotal.low > yearlyTotal.high
        )
          throw new Error(JSON.stringify(answers));
      }
    },
  );
});

describe('summarise', () => {
  it('lists each question asked, with its answer, then the result', () => {
    const text = summarise({ goal: 'leads', existing: 'none', keep: 'refresh', budget: '2' });
    expect(text).toContain('What should the website do for your business? Bring in enquiries');
    expect(text).not.toContain('What would you like to do with it?');
    expect(text).toMatch(/^Result: BLaST/m);
    expect(text).toMatch(/^Market rate shown: RM[\d,]+–[\d,]+ to build, RM[\d,]+–[\d,]+ a year$/m);
    expect(text).toMatch(/^Offer: /m);
  });
  it('skips the follow-up when there is no site', () => {
    expect(questionsFor({ existing: 'none' }).map((q) => q.id)).not.toContain('keep');
    expect(questionsFor({ existing: 'wordpress' }).map((q) => q.id)).toContain('keep');
  });
});
