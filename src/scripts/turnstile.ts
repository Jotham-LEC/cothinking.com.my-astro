// Cloudflare Turnstile for the enquiry form (scripts/quote-form.ts), rendered explicitly and late: its script
// and iframe load the first time a visitor moves into the form, not with every page that has one. The widget is
// invisible unless Cloudflare wants a tick (`interaction-only`); it puts its token in the form as
// `cf-turnstile-response`, which the `enquiry` action checks (lib/enquiry.ts `verifyTurnstile`).
// https://developers.cloudflare.com/turnstile/get-started/client-side-rendering/#explicitly-render-the-turnstile-widget

const SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
/** How long a send waits for the token before going without it (the action then says what to do). */
const TOKEN_WAIT_MS = 8000;

type Turnstile = {
  render(container: HTMLElement, options: Record<string, unknown>): string | undefined;
  getResponse(widget: string): string | undefined;
  reset(widget: string): void;
};

declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

/** The script, loaded once for the page. */
let loading: Promise<Turnstile> | null = null;
/** Each container's widget, once rendered. */
const widgets = new WeakMap<HTMLElement, Promise<string | undefined>>();

function load(): Promise<Turnstile> {
  loading ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT;
    script.async = true;
    script.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error('Turnstile is missing')));
    script.onerror = () => {
      loading = null;
      reject(new Error('Turnstile did not load'));
    };
    document.head.append(script);
  });
  return loading;
}

/** Renders the widget in its container (`[data-turnstile]`, which holds the site key), once. */
export function renderWidget(container: HTMLElement): Promise<string | undefined> {
  let widget = widgets.get(container);
  if (!widget) {
    widget = load()
      .then((turnstile) =>
        turnstile.render(container, {
          sitekey: container.dataset.sitekey,
          action: 'enquiry',
          appearance: 'interaction-only',
        }),
      )
      .catch(() => {
        widgets.delete(container);
        return undefined;
      });
    widgets.set(container, widget);
  }
  return widget;
}

/** The widget's token, waiting for it if it is still coming; '' if there is none in time. */
export async function tokenOf(container: HTMLElement): Promise<string> {
  const widget = await renderWidget(container);
  if (!widget || !window.turnstile) return '';
  const until = Date.now() + TOKEN_WAIT_MS;
  for (;;) {
    const token = window.turnstile.getResponse(widget);
    if (token || Date.now() > until) return token ?? '';
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}

/** A token works once: after a send, the widget gets a new one for the next try. */
export async function resetWidget(container: HTMLElement): Promise<void> {
  const widget = await widgets.get(container);
  if (widget && window.turnstile) window.turnstile.reset(widget);
}
