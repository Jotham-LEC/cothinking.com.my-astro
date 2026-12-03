// The enquiry form's back end (worker/enquiry.ts): what it accepts, what it sends to Resend, and how it answers.
import { describe, expect, it } from 'vitest';
import {
  composeConfirmation,
  composeEmail,
  handleEnquiry,
  MIN_FILL_MS,
  normaliseWebsite,
  parseEnquiry,
  toWaNumber,
} from '../worker/enquiry.ts';

const NOW = 1_800_000_000_000;
const form = (fields: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  return f;
};
const valid = { name: 'Aisyah', email: 'aisyah@example.com', website: 'kedai.my', page: '/websites', message: 'Hi' };

describe('parseEnquiry', () => {
  it('accepts a name and an email or a WhatsApp number, and normalises the website', () => {
    const outcome = parseEnquiry(form({ ...valid, utm_source: 'outreach', utm_content: 'kedai-abc' }), NOW);
    expect(outcome).toMatchObject({
      ok: true,
      enquiry: {
        name: 'Aisyah',
        website: 'https://kedai.my/',
        utm: { utm_source: 'outreach', utm_content: 'kedai-abc' },
      },
    });
    expect(parseEnquiry(form({ name: 'Ali', whatsapp: '017-642 1337' }), NOW).ok).toBe(true);
  });

  it('asks for what is missing or wrong', () => {
    expect(parseEnquiry(form({ email: 'a@b.co' }), NOW)).toMatchObject({ ok: false, error: /name/ });
    expect(parseEnquiry(form({ name: 'Ali' }), NOW)).toMatchObject({ ok: false, error: /email address or a WhatsApp/ });
    expect(parseEnquiry(form({ name: 'Ali', email: 'nope' }), NOW)).toMatchObject({ ok: false, error: /email/ });
    expect(parseEnquiry(form({ name: 'Ali', whatsapp: '12' }), NOW)).toMatchObject({ ok: false, error: /WhatsApp/ });
    expect(parseEnquiry(form({ ...valid, website: 'not a site' }), NOW)).toMatchObject({ ok: false, error: /website/ });
  });

  it('flags the honeypot and a form sent too fast as spam', () => {
    expect(parseEnquiry(form({ ...valid, fax: 'x' }), NOW)).toMatchObject({ ok: false, spam: true });
    expect(parseEnquiry(form({ ...valid, started: String(NOW - 500) }), NOW)).toMatchObject({ spam: true });
    expect(parseEnquiry(form({ ...valid, started: String(NOW - MIN_FILL_MS - 1) }), NOW).ok).toBe(true);
  });

  it('keeps line breaks out of the fields that reach headers, and drops a page that is not a path', () => {
    const outcome = parseEnquiry(form({ ...valid, name: 'Ali\r\nBcc: x@y.z', page: 'https://evil.example' }), NOW);
    expect(outcome.ok && outcome.enquiry.name).toBe('Ali Bcc: x@y.z');
    expect(outcome.ok && outcome.enquiry.page).toBe('');
  });
});

describe('composeEmail', () => {
  it('names the visitor and their site, replies to them, and lists every field', () => {
    const outcome = parseEnquiry(
      form({ ...valid, whatsapp: '012-345 6789', utm_campaign: '2026-12-website-refresh' }),
      NOW,
    );
    if (!outcome.ok) throw new Error('expected a valid enquiry');
    const email = composeEmail(outcome.enquiry);
    expect(email).toMatchObject({ to: ['jotham@cothink.ing'], reply_to: 'aisyah@example.com' });
    expect(email.subject).toBe('Enquiry from Aisyah (kedai.my)');
    expect(email.text).toContain('WhatsApp: 012-345 6789 (https://wa.me/60123456789)');
    expect(email.text).toContain('Sent from: https://cothink.ing/websites');
    expect(email.text).toContain('utm_campaign: 2026-12-website-refresh');
    expect(email.text.endsWith('\n\nHi')).toBe(true);
  });

  it('carries the website calculator’s answers and stack, the answers cut to their limit', () => {
    const answers = 'What should the website do for your business? Bring in enquiries\r\nResult: BLaST';
    const outcome = parseEnquiry(form({ ...valid, answers, stack: 'BLaST: Statamic on Laravel, with Blade' }), NOW);
    if (!outcome.ok) throw new Error('expected a valid enquiry');
    const email = composeEmail(outcome.enquiry);
    expect(email.subject).toBe('Enquiry from Aisyah (kedai.my) · BLaST: Statamic on Laravel, with Blade');
    expect(email.text).toContain('Stack: BLaST: Statamic on Laravel, with Blade');
    expect(email.text).toContain(
      '\n\nWebsite calculator:\nWhat should the website do for your business? Bring in enquiries\nResult: BLaST\n\nHi',
    );
    const long = parseEnquiry(form({ ...valid, answers: 'x'.repeat(5000), stack: 'y'.repeat(500) }), NOW);
    expect(long.ok && long.enquiry.answers.length).toBe(1500);
    expect(long.ok && long.enquiry.stack.length).toBe(80);
  });
});

describe('composeConfirmation', () => {
  const enquiry = (name: string) => {
    const outcome = parseEnquiry(form({ ...valid, name, message: 'Buy now at spam.example' }), NOW);
    if (!outcome.ok) throw new Error('expected a valid enquiry');
    return composeConfirmation(outcome.enquiry);
  };

  it('thanks the visitor by first name, and replies come to me', () => {
    const email = enquiry('Aisyah Rahman');
    expect(email).toMatchObject({ to: ['aisyah@example.com'], reply_to: 'jotham@cothink.ing' });
    expect(email.text.startsWith('Hi Aisyah,\n')).toBe(true);
    expect(email.text).toContain('within 3 business days');
  });

  it('never repeats what was typed, apart from a plain first name', () => {
    const email = enquiry('http://spam.example/win');
    expect(email.text.startsWith('Hi,\n')).toBe(true);
    expect(email.text).not.toContain('spam.example');
    expect(email.text).not.toContain('kedai.my');
  });
});

describe('handleEnquiry', () => {
  const post = (fields: Record<string, string>, headers: Record<string, string> = {}) =>
    new Request('https://cothink.ing/api/enquiry', { method: 'POST', body: form(fields), headers });
  const resend = (status: number) => {
    const calls: RequestInit[] = [];
    const fetcher = (async (_url: string, init: RequestInit) => {
      calls.push(init);
      return new Response('{}', { status });
    }) as unknown as typeof fetch;
    return { calls, fetcher };
  };
  const env = { RESEND_API_KEY: 're_test' };

  it('sends to Resend and redirects a plain form to /thanks', async () => {
    const { calls, fetcher } = resend(200);
    const response = await handleEnquiry(post(valid), env, { fetcher, now: NOW });
    expect(response.status).toBe(303);
    expect(response.headers.get('location')).toBe('/thanks');
    expect(calls).toHaveLength(2);
    expect(new Headers(calls[0]!.headers).get('authorization')).toBe('Bearer re_test');
    expect(JSON.parse(String(calls[0]!.body)).to).toEqual(['jotham@cothink.ing']);
    expect(JSON.parse(String(calls[1]!.body)).to).toEqual(['aisyah@example.com']);
  });

  it('sends no confirmation without an email, and none when mine failed', async () => {
    const noEmail = resend(200);
    const { email: _, ...withoutEmail } = valid;
    await handleEnquiry(post({ ...withoutEmail, whatsapp: '012-345 6789' }), env, {
      fetcher: noEmail.fetcher,
      now: NOW,
    });
    expect(noEmail.calls).toHaveLength(1);
    const failed = resend(500);
    await handleEnquiry(post(valid), env, { fetcher: failed.fetcher, now: NOW });
    expect(failed.calls).toHaveLength(1);
  });

  it('hands the confirmation to waitUntil, so the visitor isn’t kept waiting', async () => {
    const { calls, fetcher } = resend(200);
    const pending: Promise<unknown>[] = [];
    const response = await handleEnquiry(post(valid), env, { fetcher, now: NOW, waitUntil: (p) => pending.push(p) });
    expect(response.status).toBe(303);
    expect(pending).toHaveLength(1);
    await Promise.all(pending);
    expect(calls).toHaveLength(2);
  });

  it('answers the script in JSON', async () => {
    const { fetcher } = resend(200);
    const ok = await handleEnquiry(post(valid, { accept: 'application/json' }), env, { fetcher, now: NOW });
    expect(await ok.json()).toEqual({ ok: true });
    const bad = await handleEnquiry(post({ name: 'Ali' }, { accept: 'application/json' }), env, { fetcher, now: NOW });
    expect(bad.status).toBe(400);
    expect((await bad.json()).error).toMatch(/WhatsApp/);
  });

  it('shows a plain form an error page with a way back', async () => {
    const response = await handleEnquiry(post({ name: 'Ali', page: '/websites' }), env, { now: NOW });
    expect(response.status).toBe(400);
    expect(await response.text()).toContain('href="/websites#get-in-touch"');
  });

  it('tells a bot it worked without sending anything', async () => {
    const { calls, fetcher } = resend(200);
    const response = await handleEnquiry(post({ ...valid, fax: 'x' }), env, { fetcher, now: NOW });
    expect(response.status).toBe(303);
    expect(calls).toHaveLength(0);
  });

  it('gives the email and the number when Resend fails or the key is missing', async () => {
    const failed = await handleEnquiry(post(valid, { accept: 'application/json' }), env, {
      fetcher: resend(500).fetcher,
      now: NOW,
    });
    expect(failed.status).toBe(502);
    expect((await failed.json()).error).toContain('jotham@cothink.ing');
    const noKey = await handleEnquiry(post(valid, { accept: 'application/json' }), {}, { now: NOW });
    expect(noKey.status).toBe(500);
  });

  it('refuses another site’s form and anything but POST', async () => {
    const foreign = await handleEnquiry(post(valid, { origin: 'https://evil.example' }), env, { now: NOW });
    expect(foreign.status).toBe(403);
    const get = await handleEnquiry(new Request('https://cothink.ing/api/enquiry'), env);
    expect(get.status).toBe(405);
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
