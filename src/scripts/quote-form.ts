// The enquiry form's behaviour (components/QuoteForm.astro). Without it the form still posts, to /contact/send; with it:
// - the visitor's first UTM tags (kept for the session by rememberUtm, which NextStep runs too) and the time the
//   form loaded go into the hidden fields, so the email names the source and the action can spot a bot;
// - a link with data-enquiry-about (a package's button), or ?about= on /contact, says what the enquiry is about;
// - the form goes to the `enquiry` Astro Action in place: a field's error shows under it (and goes when the
//   field is edited), anything else above the button, and success goes to /thanks, the page analytics count
//   as a lead;
// - Turnstile (scripts/turnstile.ts) renders when the visitor first moves into the form, and a send waits for
//   its token.
// Only types come from lib/enquiry.ts: the schema itself stays on the server.
import { actions, isInputError } from 'astro:actions';
import type { Field, FieldErrors } from '@site/lib/enquiry.ts';
import { renderWidget, resetWidget, tokenOf } from './turnstile.ts';

const UTM_KEY = 'cothinking:utm';

/** The form's Turnstile container. */
const turnstileOf = (form: HTMLFormElement) => form.querySelector<HTMLElement>('[data-turnstile]');

/** Keeps the first UTM tags seen this session, so a visitor who clicks on before writing is still credited. */
export function rememberUtm(): void {
  try {
    if (sessionStorage.getItem(UTM_KEY)) return;
    const tags = Object.fromEntries(
      [...new URLSearchParams(location.search)].filter(([k, v]) => k.startsWith('utm_') && v),
    );
    if (Object.keys(tags).length) sessionStorage.setItem(UTM_KEY, JSON.stringify(tags));
  } catch {
    // Storage blocked: the tags on this page's own address still reach the form below.
  }
}

function storedUtm(): Record<string, string> {
  try {
    return JSON.parse(sessionStorage.getItem(UTM_KEY) ?? '{}') as Record<string, string>;
  } catch {
    return {};
  }
}

function setField(form: HTMLFormElement, name: Field, value: string): void {
  const input = form.elements.namedItem(name);
  if (input instanceof HTMLInputElement) input.value = value;
}

/** The general error line above the button (`null` hides it). */
function showError(form: HTMLFormElement, message: string | null): void {
  const error = form.querySelector<HTMLElement>('[data-quote-error]');
  if (!error) return;
  error.textContent = message ?? '';
  error.hidden = !message;
}

/** A field's error under it, and the field marked invalid (`''` clears both). */
function showFieldError(form: HTMLFormElement, name: string, message: string): void {
  const input = form.elements.namedItem(name);
  const line = form.querySelector<HTMLElement>(`#quote-${CSS.escape(name)}-error`);
  if (!(input instanceof HTMLElement) || !line) return;
  line.textContent = message;
  line.hidden = !message;
  if (message) input.setAttribute('aria-invalid', 'true');
  else input.removeAttribute('aria-invalid');
}

/** Every field's error from the action, under its field; the first such field gets the focus. */
function showFieldErrors(form: HTMLFormElement, fields: FieldErrors): void {
  let first: HTMLElement | null = null;
  for (const [name, messages] of Object.entries(fields)) {
    showFieldError(form, name, messages?.[0] ?? '');
    const input = form.elements.namedItem(name);
    if (!first && input instanceof HTMLElement && input.matches('input:not([type="hidden"]), textarea')) first = input;
  }
  first?.focus();
}

function clearErrors(form: HTMLFormElement): void {
  showError(form, null);
  for (const line of form.querySelectorAll<HTMLElement>('[id^="quote-"][id$="-error"]')) {
    line.textContent = '';
    line.hidden = true;
  }
  for (const input of form.querySelectorAll('[aria-invalid]')) input.removeAttribute('aria-invalid');
}

async function send(event: SubmitEvent): Promise<void> {
  const form = event.currentTarget;
  if (!(form instanceof HTMLFormElement)) return;
  event.preventDefault();
  const button = form.querySelector<HTMLButtonElement>('[data-quote-submit]');
  const label = button?.textContent ?? '';
  if (button) {
    button.disabled = true;
    button.textContent = 'Sending…';
  }
  clearErrors(form);
  const turnstile = turnstileOf(form);
  try {
    const data = new FormData(form);
    if (turnstile) data.set('cf-turnstile-response', await tokenOf(turnstile));
    const { error } = await actions.enquiry(data);
    if (!error) {
      location.assign('/thanks');
      return;
    }
    if (isInputError(error)) showFieldErrors(form, error.fields);
    else showError(form, error.message || 'Sorry, your message didn’t send. Please try again, or use WhatsApp.');
  } catch {
    showError(form, 'Your message didn’t send: the connection failed. Please try again, or use WhatsApp.');
  }
  if (turnstile) void resetWidget(turnstile);
  if (button) {
    button.disabled = false;
    button.textContent = label;
  }
}

/** A link that says what the enquiry is about: the form's `about` follows it. */
function followAbout(event: MouseEvent): void {
  const link = (event.target as Element).closest<HTMLElement>('[data-enquiry-about]');
  if (!link) return;
  for (const form of document.querySelectorAll<HTMLFormElement>('[data-quote-form]'))
    setField(form, 'about', link.dataset.enquiryAbout ?? '');
}

/** Moving into the form for the first time: Turnstile renders, so its token is ready by the send. */
function enterForm(event: FocusEvent): void {
  const form = event.currentTarget;
  const turnstile = form instanceof HTMLFormElement ? turnstileOf(form) : null;
  if (turnstile) void renderWidget(turnstile);
}

/** Editing a field takes its error away (and the general one). */
function editField(event: Event): void {
  const form = event.currentTarget;
  const target = event.target;
  if (
    !(form instanceof HTMLFormElement) ||
    !(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement)
  )
    return;
  showError(form, null);
  showFieldError(form, target.name, '');
}

export function initQuoteForms(): void {
  rememberUtm();
  const utm = storedUtm();
  const aboutParam = new URLSearchParams(location.search).get('about');
  for (const form of document.querySelectorAll<HTMLFormElement>('[data-quote-form]')) {
    setField(form, 'started', String(Date.now()));
    for (const [k, v] of Object.entries(utm)) {
      const input = form.elements.namedItem(k);
      if (k.startsWith('utm_') && input instanceof HTMLInputElement) input.value = v;
    }
    if (aboutParam) setField(form, 'about', aboutParam); // the schema cuts it to its limit
    form.addEventListener('submit', send);
    form.addEventListener('input', editField);
    form.addEventListener('focusin', enterForm, { once: true });
  }
  document.addEventListener('click', followAbout);
}
