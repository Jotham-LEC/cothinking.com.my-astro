// The enquiry form's behaviour (components/QuoteForm.astro). Without it the form still posts and the Worker
// redirects; with it:
// - the visitor's first UTM tags (kept for the session by rememberUtm, which NextStep runs too) and the time the
//   form loaded go into the hidden fields, so the email names the source and the Worker can spot a bot;
// - a link with data-enquiry-about (a package's button), or ?about= on /contact, says what the enquiry is about;
// - the form sends in place: an error shows above the button until the visitor edits a field, and success goes
//   to /thanks, the page analytics count as a lead.

const UTM_KEY = 'cothinking:utm';
const UTM_FIELDS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];

/** Keeps the first UTM tags seen this session, so a visitor who clicks on before writing is still credited. */
export function rememberUtm(): void {
  try {
    if (sessionStorage.getItem(UTM_KEY)) return;
    const params = new URLSearchParams(location.search);
    const tags = Object.fromEntries(UTM_FIELDS.map((k) => [k, params.get(k) ?? '']).filter(([, v]) => v));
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

function setField(form: HTMLFormElement, name: string, value: string): void {
  const input = form.elements.namedItem(name);
  if (input instanceof HTMLInputElement) input.value = value;
}

function showError(form: HTMLFormElement, message: string | null): void {
  const error = form.querySelector<HTMLElement>('[data-quote-error]');
  if (!error) return;
  error.textContent = message ?? '';
  error.hidden = !message;
}

async function send(event: SubmitEvent): Promise<void> {
  const form = event.currentTarget as HTMLFormElement;
  event.preventDefault();
  const button = form.querySelector<HTMLButtonElement>('[data-quote-submit]');
  const label = button?.textContent ?? '';
  if (button) {
    button.disabled = true;
    button.textContent = 'Sending…';
  }
  showError(form, null);
  try {
    const response = await fetch(form.action, {
      method: 'POST',
      body: new FormData(form),
      headers: { accept: 'application/json' },
    });
    const result = (await response.json().catch(() => ({}))) as { ok?: boolean; error?: string };
    if (response.ok && result.ok) {
      location.assign('/thanks');
      return;
    }
    showError(form, result.error ?? 'Sorry, your message didn’t send. Please try again, or use WhatsApp.');
  } catch {
    showError(form, 'Your message didn’t send: the connection failed. Please try again, or use WhatsApp.');
  }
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

export function initQuoteForms(): void {
  rememberUtm();
  const utm = storedUtm();
  const aboutParam = new URLSearchParams(location.search).get('about');
  for (const form of document.querySelectorAll<HTMLFormElement>('[data-quote-form]')) {
    setField(form, 'started', String(Date.now()));
    for (const [k, v] of Object.entries(utm)) setField(form, k, v);
    if (aboutParam) setField(form, 'about', aboutParam.slice(0, 120));
    form.addEventListener('submit', send);
    form.addEventListener('input', () => showError(form, null));
  }
  document.addEventListener('click', followAbout);
}
