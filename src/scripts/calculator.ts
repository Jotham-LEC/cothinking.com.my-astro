// The website cost calculator's behaviour (pages/website-cost-calculator.astro). Without it the page is every
// question at once, and the reference tables under them; with it:
// - one step (lib/stack.ts `SECTIONS`) shows at a time, marked in the step list and the bar; Next and Back move,
//   and focus goes to the step's heading, so a screen reader hears where it is;
// - a slider's value is written above it and spoken as words (`aria-valuetext`); the budget's "Not sure yet"
//   leaves it out; what to do with an existing site is asked only when there is one;
// - after the last step, the result shows the stack lib/stack.ts `recommend`s, why, the market rate (lib/cost.ts)
//   as three numbers and a table line by line, the stack's layers, how it compares with the next two, and
//   CoThinking's offer below that rate, whose button leads to the form;
// - the enquiry form below gets the answers, the stack, the market rate and the site's address in its hidden
//   fields, so the lead arrives qualified;
// - each step and the result go to the dataLayer (calculator_start, calculator_step, calculator_result) for GTM.
import { estimate, range, total, type Estimate, type Line } from '../lib/cost.ts';
import type { Field } from '../lib/enquiry.ts';
import {
  type Answers,
  asks,
  isQuestionId,
  PITCH,
  QUESTION,
  QUESTIONS,
  recommend,
  type Result,
  SECTIONS,
  type Stack,
  summarise,
} from '../lib/stack.ts';

type Calculator = {
  form: HTMLFormElement;
  sections: HTMLElement[];
  result: HTMLElement;
  /** The step showing, by index; -1 once the result shows. */
  current: number;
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

const $ = <T extends HTMLElement = HTMLElement>(root: ParentNode, selector: string) => root.querySelector<T>(selector);

/** The answers in the form now: one value, the values ticked, or a slider's number (none when "Not sure yet"). */
function answersOf(form: HTMLFormElement): Answers {
  const data = new FormData(form);
  const answers: Answers = {};
  for (const q of QUESTIONS) {
    if (q.kind === 'multi') answers[q.id] = data.getAll(q.id).map(String);
    else if (q.kind === 'range') {
      if (!data.has(`${q.id}-unsure`) && data.get(q.id) !== null) answers[q.id] = Number(data.get(q.id));
    } else {
      const value = data.get(q.id);
      if (typeof value === 'string' && value) answers[q.id] = value;
    }
  }
  return answers;
}

/** A slider's written value, its spoken value, and whether it counts (the budget's "Not sure yet"). */
function syncRange(box: HTMLElement): void {
  const input = $<HTMLInputElement>(box, '[data-range-input]')!;
  const q = isQuestionId(input.name) ? QUESTION[input.name] : undefined;
  if (q?.kind !== 'range') return;
  const unsure = $<HTMLInputElement>(box, '[data-range-unsure]')?.checked ?? false;
  const text = unsure ? 'Not sure yet' : q.format(Number(input.value));
  input.disabled = unsure;
  input.setAttribute('aria-valuetext', text);
  $(box, '[data-range-output]')!.textContent = text;
}

/** The follow-up about an existing site, shown only when there is one. */
function syncQuestions(): void {
  const answers = answersOf(calc!.form);
  for (const fieldset of calc!.form.querySelectorAll<HTMLElement>('[data-question]')) {
    const id = fieldset.dataset.question;
    if (isQuestionId(id)) fieldset.hidden = !asks(id, answers);
  }
}

/** Shows one step (or none, for the result), and marks the step list, the bar, the count and the buttons. */
function show(index: number, focus = true): void {
  const c = calc!;
  c.current = index;
  c.sections.forEach((section, i) => (section.hidden = i !== index));
  const done = index < 0 ? SECTIONS.length : index;
  for (const [i, dot] of [...document.querySelectorAll<HTMLElement>('[data-step-dot]')].entries()) {
    if (i === index) dot.setAttribute('aria-current', 'step');
    else dot.removeAttribute('aria-current');
    dot.toggleAttribute('data-done', i < done);
  }
  const bar = $(document, '[data-calculator-bar]');
  if (bar) bar.style.width = `${Math.round((done / SECTIONS.length) * 100)}%`;
  const count = $(c.form, '[data-calculator-count]');
  if (count) count.textContent = index < 0 ? 'Done' : `Step ${index + 1} of ${SECTIONS.length}`;
  $(c.form, '[data-calculator-nav]')!.hidden = index < 0;
  $<HTMLButtonElement>(c.form, '[data-calculator-back]')!.hidden = index <= 0;
  $(c.form, '[data-calculator-next]')!.textContent = index === SECTIONS.length - 1 ? 'See my result' : 'Next';
  if (index >= 0 && focus) {
    const heading = $(c.sections[index]!, 'h2');
    heading?.focus({ preventScroll: true });
    c.sections[index]!.scrollIntoView({ block: 'start', behavior: motion() });
  }
}

const motion = (): ScrollBehavior => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');

function move(by: 1 | -1): void {
  const c = calc!;
  const index = c.current < 0 ? SECTIONS.length : c.current;
  if (by === 1 && c.current >= 0) track('calculator_step', { step: SECTIONS[c.current]!.id, number: index + 1 });
  const target = index + by;
  if (target < 0) return;
  if (target >= SECTIONS.length) return finish();
  c.result.hidden = true;
  show(target);
}

// --- The result's tables -----------------------------------------------------------------------------------------

/** An element with a class and text, or children. */
function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  content: string | Node[] = '',
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (typeof content === 'string') node.textContent = content;
  else node.append(...content);
  return node;
}

const cell = 'py-2 pr-4';
const money = 'py-2 text-right tabular-nums sm:whitespace-nowrap';

/** A group's heading row in the cost table, with its subtotal. */
function groupRow(title: string, lines: Line[]): HTMLTableRowElement {
  const th = el('th', 'text-heading pt-5 pb-2 pr-4 font-semibold', title);
  th.scope = 'rowgroup';
  return el('tr', 'border-rule-strong border-b', [
    th,
    el('td', `${money} text-heading pt-5 font-semibold`, range(total(lines))),
  ]);
}

const lineRow = (line: Line): HTMLTableRowElement =>
  el('tr', 'border-rule border-b', [el('td', cell, line.item), el('td', money, range(line))]);

/** A result field's text (`data-r="<key>"`). */
function setText(r: HTMLElement, key: string, text: string): void {
  const node = $(r, `[data-r="${key}"]`);
  if (node) node.textContent = text;
}

/** What the market charges: the totals, the cost line by line, and the agencies' SEO. */
function renderMarket(r: HTMLElement, market: Estimate): void {
  setText(r, 'market-build', range(market.buildTotal));
  setText(r, 'market-yearly', range(market.yearlyTotal));
  setText(r, 'market-five', range(market.fiveYear));
  $(r, '[data-r="market-lines"]')!.replaceChildren(
    groupRow('To build', market.build),
    ...market.build.map(lineRow),
    groupRow('Each year', market.yearly),
    ...market.yearly.map(lineRow),
  );
  $(r, '[data-r="market-totals"]')!.replaceChildren(
    el('tr', 'border-rule-strong border-t-2', [
      el('th', 'text-heading py-3 pr-4 text-left font-semibold', 'Five years: the build, and five years of running it'),
      el('td', `${money} text-heading py-3 font-extrabold`, range(market.fiveYear)),
    ]),
  );
  setText(
    r,
    'market-seo',
    market.seo ? `Many agencies also sell SEO, at ${range(market.seo)} a month, often for 12 months at least.` : '',
  );
}

/** The platform layer by layer. On a phone, what a layer does goes under its tool, and its own column hides. */
function renderLayers(r: HTMLElement, best: Stack): void {
  $(r, '[data-r="layers"]')!.replaceChildren(
    ...best.layers.map((l) =>
      el('tr', 'border-rule border-b align-top', [
        el('td', cell, l.layer),
        el('td', cell, [
          el('span', 'text-heading block font-semibold', l.tool),
          el('span', 'text-muted block sm:hidden', l.does),
        ]),
        el('td', `${cell} hidden sm:table-cell`, l.does),
      ]),
    ),
  );
}

/** The best three platforms at the market rate, the best fit marked. */
function renderOptions(r: HTMLElement, options: Stack[], answers: Answers): void {
  $(r, '[data-r="options"]')!.replaceChildren(
    ...options.map((stack, i) => {
      const m = estimate(stack.id, answers);
      const name = el('th', 'text-heading py-2 pr-4 text-left font-semibold', stack.name);
      name.scope = 'row';
      if (i === 0) name.append(' ', el('span', 'bg-accent text-bg ml-1 rounded-full px-2 py-0.5 text-xs', 'Best fit'));
      return el('tr', `border-rule border-b align-top${i === 0 ? ' bg-accent-soft' : ''}`, [
        name,
        el('td', `${money} pr-4`, range(m.buildTotal)),
        el('td', `${money} hidden pr-4 sm:table-cell`, range(m.yearlyTotal)),
        el('td', money, range(m.fiveYear)),
      ]);
    }),
  );
}

/** CoThinking's offer: the pitch, what it is, the button and the page that says more. */
function renderOffer(r: HTMLElement, result: Result): void {
  $(r, '[data-r="below-market"]')!.hidden = !result.market.belowMarket;
  setText(r, 'pitch', result.offer.builds ? PITCH.builds : PITCH.alternative);
  setText(r, 'offer-title', result.offer.title);
  setText(r, 'offer-text', result.offer.text);
  setText(r, 'cta', result.offer.cta);
  const more = $(r, '[data-r="more"]')!;
  more.hidden = !result.offer.more;
  if (result.offer.more) more.querySelector('a')!.href = result.offer.more;
}

/** The enquiry forms below: what the calculator learned, so the email arrives with it. */
function fillForms(form: HTMLFormElement, answers: Answers, result: Result): void {
  const site = String(new FormData(form).get('site') ?? '').trim();
  const text = summarise(answers, result);
  for (const quote of document.querySelectorAll<HTMLFormElement>('[data-quote-form]')) {
    const fill = (name: Field, value: string, onlyIfEmpty = false) => {
      const input = quote.elements.namedItem(name);
      if ((input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement) && !(onlyIfEmpty && input.value))
        input.value = value;
    };
    fill('answers', text);
    fill('stack', result.best.name);
    fill('about', `Website cost calculator: ${result.offer.title}`);
    if (site) fill('website', site, true);
  }
}

/** The last step: score the answers and show the result. */
function finish(): void {
  const c = calc!;
  const answers = answersOf(c.form);
  const result = recommend(answers);
  show(-1);
  const r = c.result;

  setText(r, 'name', result.best.name);
  setText(r, 'summary', result.best.summary);
  $(r, '[data-r="why"]')!.replaceChildren(...result.why.map((reason) => el('li', '', reason)));
  $(r, '[data-r="why-block"]')!.hidden = result.why.length === 0;
  renderMarket(r, result.market);
  renderLayers(r, result.best);
  renderOptions(r, result.options, answers);
  renderOffer(r, result);
  fillForms(c.form, answers, result);

  r.hidden = false;
  r.scrollIntoView({ behavior: motion(), block: 'start' });
  $(r, 'h2')?.focus({ preventScroll: true });
  track('calculator_result', {
    stack: result.best.id,
    offer: result.offer.title,
    budget: answers.budget ?? '',
    fit: result.fit,
    below_market: result.market.belowMarket,
  });
}

// --- Events ------------------------------------------------------------------------------------------------------

function change(event: Event): void {
  const c = calc!;
  if (!c.started) {
    c.started = true;
    track('calculator_start');
  }
  const target = event.target;
  if (target instanceof HTMLInputElement) {
    const box = target.closest<HTMLElement>('[data-range]');
    if (box) syncRange(box);
    if (target.name === 'existing') syncQuestions();
  }
}

function restart(): void {
  const c = calc!;
  c.form.reset();
  // reset() puts the values back after this tick: sync then.
  window.setTimeout(() => {
    for (const box of c.form.querySelectorAll<HTMLElement>('[data-range]')) syncRange(box);
    syncQuestions();
    c.result.hidden = true;
    show(0);
  });
}

export function initCalculator(): void {
  const form = document.querySelector<HTMLFormElement>('[data-calculator]');
  const result = document.querySelector<HTMLElement>('[data-calculator-result]');
  if (!form || !result) return;
  const sections = [...form.querySelectorAll<HTMLElement>('[data-section]')];
  calc = { form, sections, result, current: 0, started: false };

  for (const box of form.querySelectorAll<HTMLElement>('[data-range]')) syncRange(box);
  syncQuestions();
  show(0, false);

  form.addEventListener('input', change);
  form.addEventListener('change', change);
  // Enter in a field moves on rather than sending the form anywhere.
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    move(1);
  });
  $(form, '[data-calculator-next]')?.addEventListener('click', () => move(1));
  $(form, '[data-calculator-back]')?.addEventListener('click', () => move(-1));
  $(result, '[data-calculator-restart]')?.addEventListener('click', restart);
}
