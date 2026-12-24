// The enquiry form's rules and emails (src/lib/enquiry.ts): what the `enquiry` Astro Action accepts, what it
// sends to Resend, and its checks (spam, Turnstile). The action's own wiring (src/actions/index.ts), Astro's
// parsing of the form and its origin check run in the Worker: the smoke test sends the real form there.
import { describe, expect, it } from 'vitest';
import {
  composeConfirmation,
  composeEmail,
  enquirySchema,
  isSpam,
  MIN_FILL_MS,
  normaliseWebsite,
  sendEnquiry,
  toWaNumber,
  TURNSTILE_VERIFY_URL,
  verifyTurnstile,
  type Enquiry,
} from '../src/lib/enquiry.ts';

const NOW = 1_800_000_000_000;
const REQUIRED = ['name', 'email'];
/**
 * A form as Astro hands it to the schema (actions/runtime/server.js `formDataToObject`): an empty or missing
 * field is `undefined` when the schema says `.optional()`, `null` when it is required.
 */
const astroForm = (fields: Record<string, string>) => {
  const out: Record<string, string | null | undefined> = {};
  for (const key of new Set([...REQUIRED, ...Object.keys(fields)]))
    out[key] = fields[key] ? fields[key] : REQUIRED.includes(key) ? null : undefined;
  return out;
};
const parse = (fields: Record<string, string>) => enquirySchema.safeParse(astroForm(fields));
const fieldErrors = (fields: Record<string, string>) => {
  const result = parse(fields);
  if (result.success) throw new Error('expected errors');
  return Object.fromEntries(result.error.issues.map((i) => [String(i.path[0]), i.message]));
};
const enquiryOf = (fields: Record<string, string>): Enquiry => {
  const result = parse(fields);
  if (!result.success) throw new Error(`expected a valid enquiry: ${result.error.message}`);
  return result.data.enquiry;
};
const valid = { name: 'Aisyah', email: 'aisyah@example.com', website: 'kedai.my', page: '/websites', message: 'Hi' };

describe('enquirySchema', () => {
  it('accepts a name and an email, normalises the website, and gathers the UTM tags', () => {
    const result = parse({ ...valid, utm_source: 'outreach', utm_content: 'kedai-abc' });
    expect(result.success && result.data.enquiry).toMatchObject({
      name: 'Aisyah',
      email: 'aisyah@example.com',
      whatsapp: '',
      website: 'https://kedai.my/',
      utm: { utm_source: 'outreach', utm_content: 'kedai-abc' },
    });
    expect(parse({ name: 'Ali', email: 'ali@example.com', whatsapp: '017-642 1337' }).success).toBe(true);
  });

  it('says what is missing or wrong, under each field', () => {
    expect(fieldErrors({ email: 'a@b.co' })).toEqual({ name: 'Please tell me your name.' });
    expect(fieldErrors({ name: 'Ali' })).toEqual({ email: 'Please give me your email address, so I can reply.' });
    expect(fieldErrors({ name: 'Ali', whatsapp: '017-642 1337' })).toHaveProperty('email');
    expect(fieldErrors({ name: 'Ali', email: 'nope' })).toEqual({ email: expect.stringMatching(/email address/) });
    expect(fieldErrors({ ...valid, whatsapp: '12' })).toEqual({ whatsapp: expect.stringMatching(/WhatsApp/) });
    expect(fieldErrors({ ...valid, whatsapp: 'call me' })).toEqual({ whatsapp: expect.stringMatching(/WhatsApp/) });
    expect(fieldErrors({ ...valid, website: 'not a site' })).toEqual({ website: expect.stringMatching(/website/) });
    // Every wrong field at once, not the first only.
    expect(Object.keys(fieldErrors({ whatsapp: '12', website: 'nope' })).sort()).toEqual([
      'email',
      'name',
      'website',
      'whatsapp',
    ]);
  });

  it('refuses what is too long to type, and cuts what the page filled in', () => {
    expect(fieldErrors({ ...valid, name: 'x'.repeat(101) })).toHaveProperty('name');
    expect(fieldErrors({ ...valid, message: 'x'.repeat(3001) })).toHaveProperty('message');
    const long = enquiryOf({ ...valid, answers: 'x'.repeat(5000), stack: 'y'.repeat(500), about: 'z'.repeat(500) });
    expect([long.answers.length, long.stack.length, long.about.length]).toEqual([1500, 80, 120]);
  });

  it('keeps line breaks out of the fields that reach headers, and drops a page that is not a path', () => {
    const e = enquiryOf({ ...valid, name: 'Ali\r\nBcc: x@y.z', page: 'https://evil.example' });
    expect(e.name).toBe('Ali Bcc: x@y.z');
    expect(e.page).toBe('');
  });

  it('hands over the spam signals', () => {
    const result = parse({ ...valid, fax: 'x', started: String(NOW), 'cf-turnstile-response': 'token' });
    expect(result.success && result.data).toMatchObject({ honeypot: 'x', started: NOW, turnstileToken: 'token' });
    const plain = parse(valid);
    expect(plain.success && plain.data).toMatchObject({ honeypot: '', started: 0, turnstileToken: '' });
  });
});

describe('isSpam', () => {
  it('flags the honeypot and a form sent too fast, and not a form without a time (no JavaScript)', () => {
    expect(isSpam({ honeypot: 'x', started: 0 }, NOW)).toBe(true);
    expect(isSpam({ honeypot: '', started: NOW - 500 }, NOW)).toBe(true);
    expect(isSpam({ honeypot: '', started: NOW - MIN_FILL_MS - 1 }, NOW)).toBe(false);
    expect(isSpam({ honeypot: '', started: 0 }, NOW)).toBe(false);
  });
});

describe('verifyTurnstile', () => {
  const siteverify = (answer: unknown, status = 200) => {
    const calls: { url: string; body: URLSearchParams }[] = [];
    const fetcher = (async (url: string, init: RequestInit) => {
      calls.push({ url, body: init.body as URLSearchParams });
      return new Response(JSON.stringify(answer), { status });
    }) as unknown as typeof fetch;
    return { calls, fetcher };
  };

  it('asks Cloudflare with the secret, the token and the visitor’s address', async () => {
    const { calls, fetcher } = siteverify({ success: true });
    expect(await verifyTurnstile('token', 'secret', '203.0.113.9', fetcher)).toBe(true);
    expect(calls[0]!.url).toBe(TURNSTILE_VERIFY_URL);
    expect(Object.fromEntries(calls[0]!.body)).toEqual({
      secret: 'secret',
      response: 'token',
      remoteip: '203.0.113.9',
    });
  });

  it('fails without a token, on a failed check, an odd answer or no network', async () => {
    const { calls, fetcher } = siteverify({ success: true });
    expect(await verifyTurnstile('', 'secret', null, fetcher)).toBe(false);
    expect(calls).toHaveLength(0);
    expect(await verifyTurnstile('t', 's', null, siteverify({ success: false }).fetcher)).toBe(false);
    expect(await verifyTurnstile('t', 's', null, siteverify({ nope: 1 }).fetcher)).toBe(false);
    const offline = (async () => {
      throw new Error('offline');
    }) as unknown as typeof fetch;
    expect(await verifyTurnstile('t', 's', null, offline)).toBe(false);
  });
});

const ORIGIN = 'https://cothinking.com.my';

describe('composeEmail', () => {
  it('names the visitor and their site, replies to them, and lists every field', () => {
    const email = composeEmail(
      enquiryOf({ ...valid, whatsapp: '012-345 6789', utm_campaign: '2026-12-website-refresh' }),
      ORIGIN,
    );
    expect(email).toMatchObject({ to: ['jotham@cothinking.com.my'], reply_to: 'aisyah@example.com' });
    expect(email.subject).toBe('Enquiry from Aisyah (kedai.my)');
    expect(email.text).toContain('WhatsApp: 012-345 6789 (https://wa.me/60123456789)');
    expect(email.text).toContain('Sent from: https://cothinking.com.my/websites');
    expect(email.text).toContain('utm_campaign: 2026-12-website-refresh');
    expect(email.text.endsWith('\n\nHi')).toBe(true);
  });

  it('carries the website calculator’s answers and stack', () => {
    const answers = 'What should the website do for your business? Bring in enquiries\r\nResult: BLaST';
    const email = composeEmail(
      enquiryOf({ ...valid, answers, stack: 'BLaST: Statamic on Laravel, with Blade' }),
      ORIGIN,
    );
    expect(email.subject).toBe('Enquiry from Aisyah (kedai.my) · BLaST: Statamic on Laravel, with Blade');
    expect(email.text).toContain('Stack: BLaST: Statamic on Laravel, with Blade');
    expect(email.text).toContain(
      '\n\nWebsite cost calculator:\nWhat should the website do for your business? Bring in enquiries\nResult: BLaST\n\nHi',
    );
  });
});

describe('composeConfirmation', () => {
  const confirmation = (name: string) =>
    composeConfirmation(enquiryOf({ ...valid, name, message: 'Buy now at spam.example' }));

  it('thanks the visitor by first name, and replies come to me', () => {
    const email = confirmation('Aisyah Rahman');
    expect(email).toMatchObject({ to: ['aisyah@example.com'], reply_to: 'jotham@cothinking.com.my' });
    expect(email.text.startsWith('Hi Aisyah,\n')).toBe(true);
    expect(email.text).toContain('within 3 business days');
  });

  it('never repeats what was typed, apart from a plain first name', () => {
    const email = confirmation('http://spam.example/win');
    expect(email.text.startsWith('Hi,\n')).toBe(true);
    expect(email.text).not.toContain('spam.example');
    expect(email.text).not.toContain('kedai.my');
  });
});

describe('sendEnquiry', () => {
  const resend = (status: number) => {
    const calls: RequestInit[] = [];
    const fetcher = (async (_url: string, init: RequestInit) => {
      calls.push(init);
      return new Response('{}', { status });
    }) as unknown as typeof fetch;
    return { calls, fetcher };
  };
  const options = { key: 're_test', origin: 'https://cothinking.com.my' };

  it('sends mine to Resend, then the visitor’s confirmation', async () => {
    const { calls, fetcher } = resend(200);
    expect(await sendEnquiry(enquiryOf(valid), { ...options, fetcher })).toBe(true);
    expect(calls).toHaveLength(2);
    expect(new Headers(calls[0]!.headers).get('authorization')).toBe('Bearer re_test');
    expect(JSON.parse(String(calls[0]!.body)).to).toEqual(['jotham@cothinking.com.my']);
    expect(JSON.parse(String(calls[1]!.body)).to).toEqual(['aisyah@example.com']);
  });

  it('sends no confirmation when mine failed, and says so', async () => {
    const { calls, fetcher } = resend(500);
    expect(await sendEnquiry(enquiryOf(valid), { ...options, fetcher })).toBe(false);
    expect(calls).toHaveLength(1);
  });

  it('hands the confirmation to waitUntil, so the visitor isn’t kept waiting', async () => {
    const { calls, fetcher } = resend(200);
    const pending: Promise<unknown>[] = [];
    await sendEnquiry(enquiryOf(valid), { ...options, fetcher, waitUntil: (p: Promise<unknown>) => pending.push(p) });
    expect(pending).toHaveLength(1);
    await Promise.all(pending);
    expect(calls).toHaveLength(2);
  });
});

describe('helpers', () => {
  it('normalises websites and WhatsApp numbers', () => {
    expect(normaliseWebsite('https://Example.com/a')).toBe('https://example.com/a');
    expect(normaliseWebsite('localhost')).toBe('');
    expect(toWaNumber('+60 17-642 1337')).toBe('60176421337');
    expect(toWaNumber('017-642 1337')).toBe('60176421337');
  });
});
