// The website cost calculator's behaviour (pages/website-cost-calculator.astro). Without it the page is a list of the
// questions; with it:
// - one question shows at a time, with a progress bar; choosing an answer moves on, Back goes back, and the
//   follow-up about an existing site is skipped when there is none (lib/stack.ts `questionsFor`);
// - after the last one, the result card shows the stack lib/stack.ts `recommend`s, why, what the market charges for
//   it (lib/cost.ts), line by line, and CoThinking's offer below that rate, whose button leads to the form;
// - the enquiry form below gets the answers, the stack, the market rate and the site's address in its hidden
//   fields, so the lead arrives qualified;
// - each step and the result go to the dataLayer (calculator_start, calculator_step, calculator_result) for GTM.
import { range, type Line } from '@site/lib/cost.ts';
import { type Answers, type QuestionId, questionsFor, recommend, summarise, toolNames } from '@site/lib/stack.ts';
import type { Field } from '@site/lib/enquiry.ts';

type Calculator = {
  form: HTMLFormElement;
  steps: Map<QuestionId, HTMLFieldSetElement>;
  result: HTMLElement;
  /** The question showing, by id; null once the result shows. */
  current: QuestionId | null;
  started: boolean;
};
let calc: Calculator | null = null;

declare global {
  interface Window {
    dataLayer?: Record<string, unknown>[];
  }
}
const track = (event: string, data: Record<string, unknown> = {}): void => {
  window.dataLayer?.push({ event, ...data });
};

function answersOf(form: HTMLFormElement): Answers {
  const data = new FormData(form);
  const answers: Answers = {};
  for (const id of calc!.steps.keys()) {
    const value = data.get(id);
    if (typeof value === 'string' && value) answers[id] = value;
  }
  return answers;
}

const $ = <T extends HTMLElement = HTMLElement>(root: ParentNode, selector: string) => root.querySelector<T>(selector);

/** Shows one question (or none, for the result), and updates the count, the bar and the buttons. */
function show(id: QuestionId | null): void {
  const c = calc!;
  c.current = id;
  const asked = questionsFor(answersOf(c.form));
  const index = id ? asked.findIndex((q) => q.id === id) : asked.length;
  for (const [stepId, fieldset] of c.steps) fieldset.hidden = stepId !== id;
  asked.forEach((q, i) => {
    const number = $(c.steps.get(q.id)!, '[data-step-number]');
    if (number) number.textContent = `${i + 1}.`;
  });
  const count = $(c.form, '[data-calculator-count]');
  if (count) count.textContent = id ? `Question ${index + 1} of ${asked.length}` : 'Done';
  const bar = $(c.form, '[data-calculator-bar]');
  if (bar) bar.style.width = `${Math.round((index / asked.length) * 100)}%`;
  const back = $<HTMLButtonElement>(c.form, '[data-calculator-back]');
  if (back) back.hidden = index === 0;
  const next = $<HTMLButtonElement>(c.form, '[data-calculator-next]');
  if (next) {
    next.hidden = !id;
    next.textContent = index === asked.length - 1 ? 'See my result' : 'Next';
  }
  for (const part of c.form.querySelectorAll<HTMLElement>('[data-calculator-nav], [data-calculator-progress]'))
    part.hidden = !id;
}

function move(by: 1 | -1): void {
  const c = calc!;
  const asked = questionsFor(answersOf(c.form));
  const index = c.current ? asked.findIndex((q) => q.id === c.current) : asked.length;
  const target = index + by;
  if (target < 0) return;
  if (by === 1 && c.current) track('calculator_step', { step: c.current, number: index + 1 });
  if (target >= asked.length) return finish();
  c.result.hidden = true;
  show(asked[target]!.id);
  if (by === -1 || !c.form.contains(document.activeElement) || document.activeElement === document.body)
    c.steps.get(asked[target]!.id)!.scrollIntoView({ block: 'nearest' });
  focusStep(asked[target]!.id);
}

/** Puts focus on the step's chosen answer, else its first, so the keyboard carries on where the eye is. */
function focusStep(id: QuestionId): void {
  const fieldset = calc!.steps.get(id)!;
  const input = $<HTMLInputElement>(fieldset, 'input[type=radio]:checked') ?? $<HTMLInputElement>(fieldset, 'input');
  input?.focus({ preventScroll: true });
}

/** A heading row in the market table: the group, and its total on the right. */
function group(title: string, lines: Line[]): HTMLTableRowElement {
  const tr = document.createElement('tr');
  tr.className = 'border-rule-strong border-b';
  const th = document.createElement('th');
  th.scope = 'rowgroup';
  th.className = 'text-heading pt-4 pb-1.5 font-semibold';
  th.textContent = title;
  const total = document.createElement('td');
  total.className = 'text-heading pt-4 pb-1.5 text-right font-semibold whitespace-nowrap';
  total.textContent = range({
    low: lines.reduce((sum, l) => sum + l.low, 0),
    high: lines.reduce((sum, l) => sum + l.high, 0),
  });
  tr.append(th, total);
  return tr;
}

/** A line of the market table: the item, and its range on the right. */
function row(line: Line): HTMLTableRowElement {
  const tr = document.createElement('tr');
  tr.className = 'border-rule border-b';
  const item = document.createElement('td');
  item.className = 'py-1.5 pr-4';
  item.textContent = line.item;
  const cost = document.createElement('td');
  cost.className = 'py-1.5 text-right whitespace-nowrap';
  cost.textContent = range(line);
  tr.append(item, cost);
  return tr;
}

const set = (root: ParentNode, key: string, text: string): void => {
  const el = $(root, `[data-r="${key}"]`);
  if (el) el.textContent = text;
};

function finish(): void {
  const c = calc!;
  const answers = answersOf(c.form);
  const result = recommend(answers);
  show(null);
  const r = c.result;
  set(r, 'name', result.best.name);
  set(r, 'tools', toolNames(result.best).join(' · or · '));
  set(r, 'summary', result.best.summary);
  const why = $(r, '[data-r="why"]')!;
  why.replaceChildren(
    ...result.why.map((reason) => {
      const li = document.createElement('li');
      li.textContent = reason;
      return li;
    }),
  );
  $(r, '[data-r="why-block"]')!.hidden = result.why.length === 0;

  const market = result.market;
  set(r, 'market-build', range(market.buildTotal));
  set(r, 'market-yearly', range(market.yearlyTotal));
  set(r, 'market-five', range(market.fiveYear));
  $(r, '[data-r="market-lines"]')!.replaceChildren(
    group('To build', market.build),
    ...market.build.map(row),
    group('Each year', market.yearly),
    ...market.yearly.map(row),
  );
  set(
    r,
    'market-seo',
    market.seo ? `Many agencies also sell SEO, at ${range(market.seo)} a month, often for 12 months at least.` : '',
  );
  $(r, '[data-r="below-market"]')!.hidden = !market.belowMarket;

  set(
    r,
    'pitch',
    result.offer.builds
      ? 'CoThinking builds this for less than the market rate.'
      : 'CoThinking’s alternative, for less than the market rate.',
  );
  set(r, 'offer-title', result.offer.title);
  set(r, 'offer-text', result.offer.text);
  set(r, 'cta', result.offer.cta);
  set(r, 'runner', result.runnerUp.name);

  // The enquiry form below: what the calculator learned, so the email arrives with it.
  const site = String(new FormData(c.form).get('site') ?? '').trim();
  const text = summarise(answers, result);
  for (const form of document.querySelectorAll<HTMLFormElement>('[data-quote-form]')) {
    const field = (name: Field) => form.elements.namedItem(name);
    const fill = (name: Field, value: string, onlyIfEmpty = false) => {
      const input = field(name);
      if ((input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement) && !(onlyIfEmpty && input.value))
        input.value = value;
    };
    fill('answers', text);
    fill('stack', result.best.name);
    fill('about', `Website cost calculator: ${result.offer.title}`);
    if (site) fill('website', site, true);
  }

  r.hidden = false;
  r.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  $(r, 'h2')?.focus({ preventScroll: true });
  track('calculator_result', {
    stack: result.best.id,
    offer: result.offer.title,
    budget: answers.budget ?? '',
    fit: result.fit,
    below_market: market.belowMarket,
  });
}

function choose(event: Event): void {
  const input = event.target;
  if (!(input instanceof HTMLInputElement) || input.type !== 'radio') return;
  const c = calc!;
  if (!c.started) {
    c.started = true;
    track('calculator_start');
  }
  // Only a pointer moves on by itself; arrow keys change the choice, and Enter or Next moves on.
  if (c.current === input.name && event.isTrusted && !keyboardChoice) window.setTimeout(() => move(1), 180);
}

/** Set by arrow keys, which change a radio group's choice: those shouldn't move on. */
let keyboardChoice = false;
function keys(event: KeyboardEvent): void {
  keyboardChoice = event.key.startsWith('Arrow');
  if (event.key === 'Enter' && event.target instanceof HTMLInputElement) {
    event.preventDefault();
    move(1);
  }
}

function restart(): void {
  const c = calc!;
  c.form.reset();
  c.result.hidden = true;
  show(questionsFor({})[0]!.id);
  c.form.scrollIntoView({ block: 'start' });
  focusStep(questionsFor({})[0]!.id);
}

export function initCalculator(): void {
  const form = document.querySelector<HTMLFormElement>('[data-calculator]');
  const result = document.querySelector<HTMLElement>('[data-calculator-result]');
  if (!form || !result) return;
  const steps = new Map<QuestionId, HTMLFieldSetElement>();
  for (const fieldset of form.querySelectorAll<HTMLFieldSetElement>('[data-step]'))
    steps.set(fieldset.dataset.step as QuestionId, fieldset);
  calc = { form, steps, result, current: null, started: false };

  const progress = $(form, '[data-calculator-progress]');
  if (progress) progress.hidden = false;
  $(result, 'h2')?.setAttribute('tabindex', '-1');
  show(questionsFor({})[0]!.id);

  form.addEventListener('change', choose);
  form.addEventListener('keydown', keys);
  form.addEventListener('pointerdown', () => (keyboardChoice = false));
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    move(1);
  });
  $(form, '[data-calculator-next]')?.addEventListener('click', () => move(1));
  $(form, '[data-calculator-back]')?.addEventListener('click', () => move(-1));
  $(result, '[data-calculator-restart]')?.addEventListener('click', restart);
}
