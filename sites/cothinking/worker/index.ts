// The cothinking Worker's script. wrangler.jsonc runs it only for /api/* (`run_worker_first`); every other
// request is a static asset from dist/, as before, and costs nothing. Its one route is the enquiry form.
// The Resend key is a secret: `wrangler secret put RESEND_API_KEY` (local `wrangler dev` reads .dev.vars).
import { handleEnquiry } from './enquiry.ts';

type Env = { ASSETS: { fetch(request: Request): Promise<Response> }; RESEND_API_KEY?: string };

export default {
  async fetch(request: Request, env: Env, ctx: { waitUntil(promise: Promise<unknown>): void }): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname === '/api/enquiry') return handleEnquiry(request, env, { waitUntil: (p) => ctx.waitUntil(p) });
    return env.ASSETS.fetch(request);
  },
};
