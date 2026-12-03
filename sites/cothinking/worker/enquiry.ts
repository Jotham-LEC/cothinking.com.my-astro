// The enquiry form's back end: what POST /api/enquiry does with a submission. It reads the form, checks it,
// emails it to me through Resend (Reply-To: the visitor), sends the visitor a short confirmation if they gave
// an email, and answers the way the form asked: JSON for the form's script, a redirect to /thanks (or a short
// error page) for a browser without JavaScript.
// Pure apart from `fetcher`, so tests/enquiry.test.ts runs it without a network.
import { contact, whatsappHref } from '../src/lib/contact.ts';

/** The fields the form sends (components/QuoteForm.astro), each cut to its limit. */
export type Enquiry = {
  name: string;
  email: string;
  whatsapp: string;
  website: string;
  message: string;
  about: string;
  page: string;
  /** From the website calculator (/website-calculator): its answers as lines, and the stack it recommended. */
  answers: string;
  stack: string;
  utm: Record<string, string>;
};

export type Outcome = { ok: true; enquiry: Enquiry } | { ok: false; error: string; spam?: boolean };

const LIMITS = {
  name: 100,
  email: 200,
  whatsapp: 30,
  website: 200,
  message: 3000,
  about: 120,
  page: 200,
  answers: 1500,
  stack: 80,
};
const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'] as const;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** Submitted sooner than this after the form loaded (its script sets `started`): a bot. */
export const MIN_FILL_MS = 2500;

/** A field as a single line, trimmed and cut to `max` (no CR or LF, as some end up in email headers). */
const line = (value: FormDataEntryValue | null, max: number): string =>
  String(value ?? '')
    .replace(/[\r\n]+/g, ' ')
    .trim()
    .slice(0, max);

/** A website as an absolute address (`example.com` → `https://example.com`), or '' if it isn't one. */
export function normaliseWebsite(raw: string): string {
  if (!raw) return '';
  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    return url.hostname.includes('.') ? url.href : '';
  } catch {
    return '';
  }
}

/** Checks a submission: the honeypot, the timing, then the fields. */
export function parseEnquiry(form: FormData, now = Date.now()): Outcome {
  if (line(form.get('fax'), 200)) return { ok: false, error: 'Rejected.', spam: true };
  const started = Number(form.get('started'));
  if (started && now - started < MIN_FILL_MS) return { ok: false, error: 'Rejected.', spam: true };

  const message = String(form.get('message') ?? '')
    .trim()
    .slice(0, LIMITS.message);
  const answers = String(form.get('answers') ?? '')
    .replace(/\r\n?/g, '\n')
    .trim()
    .slice(0, LIMITS.answers);
  const enquiry: Enquiry = {
    name: line(form.get('name'), LIMITS.name),
    email: line(form.get('email'), LIMITS.email),
    whatsapp: line(form.get('whatsapp'), LIMITS.whatsapp),
    website: line(form.get('website'), LIMITS.website),
    message,
    about: line(form.get('about'), LIMITS.about),
    page: line(form.get('page'), LIMITS.page),
    answers,
    stack: line(form.get('stack'), LIMITS.stack),
    utm: Object.fromEntries(UTM_KEYS.map((k) => [k, line(form.get(k), 100)]).filter(([, v]) => v)),
  };

  if (!enquiry.name) return { ok: false, error: 'Please tell me your name.' };
  if (!enquiry.email && !enquiry.whatsapp)
    return { ok: false, error: 'Please give me an email address or a WhatsApp number, so I can reply.' };
  if (enquiry.email && !EMAIL.test(enquiry.email))
    return { ok: false, error: 'That email address doesn’t look right. Please check it.' };
  const digits = enquiry.whatsapp.replace(/\D/g, '');
  if (enquiry.whatsapp && (digits.length < 8 || digits.length > 15 || /[^\d\s+()-]/.test(enquiry.whatsapp)))
    return { ok: false, error: 'That WhatsApp number doesn’t look right. Please check it.' };
  if (enquiry.website) {
    const website = normaliseWebsite(enquiry.website);
    if (!website) return { ok: false, error: 'That website address doesn’t look right. Please check it.' };
    enquiry.website = website;
  }
  if (!enquiry.page.startsWith('/')) enquiry.page = '';
  return { ok: true, enquiry };
}

/** The email to me: subject, Reply-To, and a plain-text body with every field. */
export function composeEmail(e: Enquiry, site = 'https://cothink.ing') {
  const host = e.website ? new URL(e.website).hostname : '';
  const rows: [string, string][] = [
    ['Name', e.name],
    ['Email', e.email],
    ['WhatsApp', e.whatsapp ? `${e.whatsapp} (https://wa.me/${toWaNumber(e.whatsapp)})` : ''],
    ['Website', e.website],
    ['About', e.about],
    ['Stack', e.stack],
    ['Sent from', e.page ? `${site}${e.page}` : ''],
    ...Object.entries(e.utm).map(([k, v]): [string, string] => [k, v]),
  ];
  const text = [
    ...rows.filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`),
    ...(e.answers ? ['', 'Website calculator:', e.answers] : []),
    '',
    e.message || '(No message.)',
  ].join('\n');
  return {
    from: 'cothink.ing enquiries <enquiries@cothink.ing>',
    to: [contact.email],
    subject: `Enquiry from ${e.name}${host ? ` (${host})` : ''}${e.stack ? ` · ${e.stack}` : ''}`,
    text,
    ...(e.email ? { reply_to: e.email } : {}),
  };
}

/** The visitor's first name, if it is only letters (so a bot can't put a link or a pitch in a greeting). */
const greetingName = (name: string): string => {
  const first = name.split(/\s+/)[0] ?? '';
  return /^[\p{L}\p{M}'.-]{1,30}$/u.test(first) ? first : '';
};

/**
 * The confirmation to the visitor: fixed words, never what they typed apart from a plain first name, so the
 * form can't be used to send someone else a message. Replies come to me.
 */
export function composeConfirmation(e: Enquiry) {
  const first = greetingName(e.name);
  const text = [
    first ? `Hi ${first},` : 'Hi,',
    '',
    'Thanks for the message! I will reach out within 3 business days.',
    '',
    `If it is urgent, message me on WhatsApp: ${whatsappHref()}`,
    'Or reply to this email.',
    '',
    'Jotham Lim',
    'CoThinking · https://cothink.ing',
    `WhatsApp ${contact.phone}`,
    '',
    '--',
    'You are getting this because this address was entered in the enquiry form on cothink.ing.',
    'If that was not you, ignore this email: you will not hear from me again.',
  ].join('\n');
  return {
    from: 'Jotham Lim (CoThinking) <enquiries@cothink.ing>',
    to: [e.email],
    reply_to: contact.email,
    subject: 'Thanks for your enquiry · CoThinking',
    text,
  };
}

/** A Malaysian number as wa.me wants it: digits only, 60 for a leading 0. */
export const toWaNumber = (raw: string): string => {
  const digits = raw.replace(/\D/g, '');
  return digits.startsWith('0') ? `6${digits}` : digits;
};

type Env = { RESEND_API_KEY?: string };
/** `waitUntil` (the Worker's ctx.waitUntil) lets the confirmation send after the answer; without it, it is awaited. */
type Options = { fetcher?: typeof fetch; now?: number; waitUntil?: (promise: Promise<unknown>) => void };

/** POST /api/enquiry. */
export async function handleEnquiry(request: Request, env: Env, options: Options = {}): Promise<Response> {
  const { fetcher = fetch, now = Date.now(), waitUntil } = options;
  const wantsJson = (request.headers.get('accept') ?? '').includes('application/json');
  const answer = (status: number, error: string | null, back = '/') =>
    wantsJson
      ? Response.json(error ? { ok: false, error } : { ok: true }, { status })
      : error
        ? errorPage(status, error, back)
        : new Response(null, { status: 303, headers: { location: '/thanks' } });

  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405, headers: { allow: 'POST' } });
  const origin = request.headers.get('origin');
  if (origin && new URL(origin).host !== new URL(request.url).host) return answer(403, 'Not allowed.');

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return answer(400, 'The form didn’t arrive. Please try again.');
  }
  const outcome = parseEnquiry(form, now);
  const back = line(form.get('page'), LIMITS.page) || '/';
  // A bot is told it worked, so it learns nothing.
  if (!outcome.ok) return outcome.spam ? answer(200, null) : answer(400, outcome.error, back);

  const key = env.RESEND_API_KEY;
  if (!key) return answer(500, unsent(), back);
  const send = async (email: object, what: string): Promise<boolean> => {
    const response = await fetcher('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify(email),
    });
    if (!response.ok)
      console.error(`Resend answered ${response.status} to the ${what}`, await response.text().catch(() => ''));
    return response.ok;
  };
  if (!(await send(composeEmail(outcome.enquiry, new URL(request.url).origin), 'enquiry')))
    return answer(502, unsent(), back);
  // The visitor's confirmation only after mine has gone, and its failure is only logged: the enquiry reached me.
  if (outcome.enquiry.email) {
    const confirmation = send(composeConfirmation(outcome.enquiry), 'confirmation').catch((error: unknown) => {
      console.error('The confirmation failed', error);
    });
    if (waitUntil) waitUntil(confirmation);
    else await confirmation;
  }
  return answer(200, null);
}

const unsent = () =>
  `Sorry, your message didn’t send. Please email me at ${contact.email} or WhatsApp ${contact.phone}.`;

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** The answer to a browser without JavaScript when something is wrong: the reason, and a way back. */
function errorPage(status: number, error: string, back: string): Response {
  const href = back.startsWith('/') ? back : '/';
  const html = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<meta name="robots" content="noindex"><title>Your message didn’t send · CoThinking</title>
<body style="font:1.1rem/1.6 system-ui,sans-serif;max-width:38rem;margin:4rem auto;padding:0 1rem">
<h1>Your message didn’t send</h1><p>${escapeHtml(error)}</p>
<p><a href="${escapeHtml(href)}#get-in-touch">Go back to the form</a> (your browser may have kept what you typed).</p>`;
  return new Response(html, { status, headers: { 'content-type': 'text/html; charset=utf-8' } });
}
