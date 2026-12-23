// The site's Astro Actions: the server code the pages call (https://docs.astro.build/en/guides/actions/).
// One so far, `enquiry`: the enquiry form (components/QuoteForm.astro). Its script calls it in place
// (scripts/quote-form.ts); without JavaScript the form posts to /contact/send, which calls it with
// Astro.callAction. Astro checks the fields against the schema first (an input error, by field, never
// reaches the handler) and refuses a POST from another site (`security.checkOrigin`).
import { ActionError, defineAction } from 'astro:actions';
import { RESEND_API_KEY, TURNSTILE_SECRET_KEY } from 'astro:env/server';
import { enquirySchema, isSpam, sendEnquiry, unsent, unverified, verifyTurnstile } from '@site/lib/enquiry.ts';

export const server = {
  enquiry: defineAction({
    accept: 'form',
    input: enquirySchema,
    handler: async ({ enquiry, honeypot, started, turnstileToken }, ctx) => {
      // A bot is told it worked, so it learns nothing; nothing is checked with Turnstile or sent.
      if (isSpam({ honeypot, started }, Date.now())) return { sent: true };
      if (!TURNSTILE_SECRET_KEY || !RESEND_API_KEY) {
        console.error('The enquiry form is missing a secret: TURNSTILE_SECRET_KEY or RESEND_API_KEY');
        throw new ActionError({ code: 'INTERNAL_SERVER_ERROR', message: unsent() });
      }
      if (!(await verifyTurnstile(turnstileToken, TURNSTILE_SECRET_KEY, ctx.clientAddress)))
        throw new ActionError({ code: 'FORBIDDEN', message: unverified() });
      const sent = await sendEnquiry(enquiry, {
        key: RESEND_API_KEY,
        origin: ctx.url.origin,
        waitUntil: (promise) => ctx.locals.cfContext.waitUntil(promise),
      });
      if (!sent) throw new ActionError({ code: 'BAD_GATEWAY', message: unsent() });
      return { sent: true };
    },
  }),
};
