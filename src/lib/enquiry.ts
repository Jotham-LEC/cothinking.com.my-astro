// The enquiry form, written once: its fields and their rules (the schema the Astro Action checks a submission
// against, src/actions/index.ts), the two emails a submission becomes, and the checks around it (the honeypot,
// the fill time, Turnstile). The form (components/QuoteForm.astro) and its script (scripts/quote-form.ts) take
// the field names, limits and types from here, so the browser and the server can't drift apart.
// Pure apart from the `fetcher` the network calls are given, so tests/enquiry.test.ts runs it without a network.
import { z } from 'astro/zod';
import { contact, whatsappHref } from './contact.ts';

/** Each field's longest value: the form's `maxlength`, the schema's limit. */
export const LIMITS = {
  name: 100,
  email: 200,
  whatsapp: 30,
  website: 200,
  message: 3000,
  about: 120,
  page: 200,
  answers: 1500,
  stack: 80,
  utm: 100,
} as const;

/** The visitor's first UTM tags (scripts/quote-form.ts keeps them for the session), sent as hidden fields. */
export const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'] as const;

/** Submitted sooner than this after the form loaded (its script sets `started`): a bot. */
export const MIN_FILL_MS = 2500;

/** What the visitor reads when a field is wrong (under the field, or above the button). */
const MESSAGES = {
  name: 'Please tell me your name.',
  nameLong: `Please keep your name under ${LIMITS.name} characters.`,
  email: 'Please give me your email address, so I can reply.',
  emailBad: 'That email address doesn’t look right. Please check it.',
  whatsapp: 'That WhatsApp number doesn’t look right. Please check it.',
  website: 'That website address doesn’t look right. Please check it.',
  message: `Please keep the message under ${LIMITS.message} characters.`,
};

/** A field as a single line, trimmed (no CR or LF, as some end up in email headers). */
const oneLine = (value: string): string => value.replace(/[\r\n]+/g, ' ').trim();

/** A field the page fills in (hidden): cut to its limit rather than refused, as the visitor can't fix it. */
const filled = (max: number) =>
  z
    .string()
    .transform((v) => oneLine(v).slice(0, max))
    .optional();

/** 8 to 15 digits, written with only spaces, +, brackets and dashes around them. */
const isWhatsapp = (value: string): boolean => {
  const digits = value.replace(/\D/g, '');
  return digits.length >= 8 && digits.length <= 15 && !/[^\d\s+()-]/.test(value);
};

/** A website as an absolute address (`example.com` → `https://example.com/`), or '' if it isn't one. */
export function normaliseWebsite(raw: string): string {
  if (!raw) return '';
  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    return url.hostname.includes('.') ? url.href : '';
  } catch {
    return '';
  }
}

/**
 * The form's fields and their rules. Astro hands an empty field to the schema as `undefined` when it is
 * `.optional()` and as `null` otherwise, so the two required fields say what is missing as their type error.
 * The transform at the end gives the action what it works with: the enquiry, and the three spam signals.
 */
export const enquirySchema = z
  .object({
    name: z
      .string({ error: MESSAGES.name })
      .transform(oneLine)
      .pipe(z.string().min(1, MESSAGES.name).max(LIMITS.name, MESSAGES.nameLong)),
    email: z
      .string({ error: MESSAGES.email })
      .transform(oneLine)
      .pipe(z.email(MESSAGES.emailBad).max(LIMITS.email, MESSAGES.emailBad)),
    whatsapp: z
      .string()
      .transform(oneLine)
      .pipe(z.string().max(LIMITS.whatsapp, MESSAGES.whatsapp).refine(isWhatsapp, MESSAGES.whatsapp))
      .optional(),
    website: z
      .string()
      .transform(oneLine)
      .pipe(z.string().max(LIMITS.website, MESSAGES.website))
      .transform((value, ctx) => {
        const url = normaliseWebsite(value);
        if (!url) ctx.issues.push({ code: 'custom', message: MESSAGES.website, input: value });
        return url;
      })
      .optional(),
    message: z
      .string()
      .transform((v) => v.trim())
      .pipe(z.string().max(LIMITS.message, MESSAGES.message))
      .optional(),
    // Filled in by the page: what the enquiry is about, where it was sent from, the website cost calculator's
    // answers (as lines) and the stack it recommended, and the UTM tags.
    about: filled(LIMITS.about),
    page: z
      .string()
      .transform((v) => oneLine(v).slice(0, LIMITS.page))
      .transform((v) => (v.startsWith('/') ? v : ''))
      .optional(),
    answers: z
      .string()
      .transform((v) => v.replace(/\r\n?/g, '\n').trim().slice(0, LIMITS.answers))
      .optional(),
    stack: filled(LIMITS.stack),
    utm_source: filled(LIMITS.utm),
    utm_medium: filled(LIMITS.utm),
    utm_campaign: filled(LIMITS.utm),
    utm_content: filled(LIMITS.utm),
    utm_term: filled(LIMITS.utm),
    // The spam signals: when the form loaded (ms, set by its script), the honeypot no person sees, and the
    // token Turnstile's widget puts in the form.
    started: z.string().optional(),
    fax: z.string().optional(),
    'cf-turnstile-response': z.string().optional(),
  })
  .transform((s) => ({
    enquiry: {
      name: s.name,
      email: s.email,
      whatsapp: s.whatsapp ?? '',
      website: s.website ?? '',
      message: s.message ?? '',
      about: s.about ?? '',
      page: s.page ?? '',
      answers: s.answers ?? '',
      stack: s.stack ?? '',
      utm: Object.fromEntries(UTM_KEYS.map((k) => [k, s[k] ?? '']).filter(([, v]) => v)) as Record<string, string>,
    },
    honeypot: s.fax ?? '',
    started: Number(s.started) || 0,
    turnstileToken: s['cf-turnstile-response'] ?? '',
  }));

/** A checked submission: the enquiry, and its spam signals. */
export type Submission = z.output<typeof enquirySchema>;
/** The enquiry as the emails use it: every field a string, '' when not given. */
export type Enquiry = Submission['enquiry'];
/** A form field's name. */
export type Field = keyof z.input<typeof enquirySchema>;
/** What was typed, by field (to put back in the form), and what is wrong, by field. */
export type FieldValues = Partial<Record<Field, string>>;
export type FieldErrors = Partial<Record<Field, string[]>>;

/** The honeypot filled in, or the form sent sooner than a person could fill it in. */
export const isSpam = (s: Pick<Submission, 'honeypot' | 'started'>, now: number): boolean =>
  s.honeypot !== '' || (s.started > 0 && now - s.started < MIN_FILL_MS);

/** The answer when the enquiry couldn't be sent: the other ways to reach me. */
export const unsent = (): string =>
  `Sorry, your message didn’t send. Please email me at ${contact.email} or WhatsApp ${contact.phone}.`;

/** The answer when Turnstile didn't pass (or couldn't run, as without JavaScript). */
export const unverified = (): string =>
  `Sorry, I couldn’t check that you’re not a robot. Please try again, or email me at ${contact.email} or WhatsApp ${contact.phone}.`;

export const TURNSTILE_VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const turnstileAnswer = z.object({ success: z.boolean() });

/** Asks Turnstile whether the widget's token is good (once: a token can't be used twice). */
export async function verifyTurnstile(
  token: string,
  secret: string,
  ip: string | null,
  fetcher: typeof fetch = fetch,
): Promise<boolean> {
  if (!token) return false;
  const body = new URLSearchParams({ secret, response: token });
  if (ip) body.set('remoteip', ip);
  try {
    const response = await fetcher(TURNSTILE_VERIFY_URL, { method: 'POST', body });
    const answer = turnstileAnswer.safeParse(await response.json());
    return answer.success && answer.data.success;
  } catch {
    return false;
  }
}

/** An email as Resend's API takes it. */
export type Email = { from: string; to: string[]; subject: string; text: string; reply_to: string };

/** The email to me: subject, Reply-To (the visitor), and a plain-text body with every field. `origin` is the site the form was sent from. */
export function composeEmail(e: Enquiry, origin: string): Email {
  const host = e.website ? new URL(e.website).hostname : '';
  const rows: [string, string][] = [
    ['Name', e.name],
    ['Email', e.email],
    ['WhatsApp', e.whatsapp ? `${e.whatsapp} (https://wa.me/${toWaNumber(e.whatsapp)})` : ''],
    ['Website', e.website],
    ['About', e.about],
    ['Stack', e.stack],
    ['Sent from', e.page ? `${origin}${e.page}` : ''],
    ...Object.entries(e.utm),
  ];
  const text = [
    ...rows.filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`),
    ...(e.answers ? ['', 'Website cost calculator:', e.answers] : []),
    '',
    e.message || '(No message.)',
  ].join('\n');
  return {
    from: 'cothinking.com.my enquiries <enquiries@cothinking.com.my>',
    to: [contact.email],
    subject: `Enquiry from ${e.name}${host ? ` (${host})` : ''}${e.stack ? ` · ${e.stack}` : ''}`,
    text,
    reply_to: e.email,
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
export function composeConfirmation(e: Enquiry): Email {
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
    'CoThinking · https://cothinking.com.my',
    `WhatsApp ${contact.phone}`,
    '',
    '--',
    'You are getting this because this address was entered in the enquiry form on cothinking.com.my.',
    'If that was not you, ignore this email: you will not hear from me again.',
  ].join('\n');
  return {
    from: 'Jotham Lim (CoThinking) <enquiries@cothinking.com.my>',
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

type SendOptions = {
  /** The Resend API key. */
  key: string;
  /** The site's origin, for the "Sent from" line. */
  origin: string;
  fetcher?: typeof fetch;
  /** The Worker's `waitUntil`: the confirmation sends after the answer. Without it, it is awaited. */
  waitUntil?: (promise: Promise<unknown>) => void;
};

/**
 * Emails the enquiry to me through Resend, then the visitor's confirmation, only once mine has gone (its
 * failure is only logged: the enquiry reached me). False when mine didn't go.
 */
export async function sendEnquiry(
  e: Enquiry,
  { key, origin, fetcher = fetch, waitUntil }: SendOptions,
): Promise<boolean> {
  const send = async (email: Email, what: string): Promise<boolean> => {
    const response = await fetcher('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify(email),
    });
    if (!response.ok)
      console.error(`Resend answered ${response.status} to the ${what}`, await response.text().catch(() => ''));
    return response.ok;
  };
  if (!(await send(composeEmail(e, origin), 'enquiry'))) return false;
  const confirmation = send(composeConfirmation(e), 'confirmation').catch((error: unknown) => {
    console.error('The confirmation failed', error);
  });
  if (waitUntil) waitUntil(confirmation);
  else await confirmation;
  return true;
}
