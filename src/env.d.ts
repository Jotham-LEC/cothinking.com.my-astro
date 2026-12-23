// The Cloudflare adapter's `Astro.locals`: `cfContext`, the Worker's ExecutionContext (for `waitUntil`).
/// <reference types="@astrojs/cloudflare/types.d.ts" />

// The part of the Workers runtime's ExecutionContext the site uses. Not `wrangler types`: its runtime types are
// global and clash with the DOM's, which the pages' scripts need; the secrets are typed by astro:env instead.
interface ExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
}
