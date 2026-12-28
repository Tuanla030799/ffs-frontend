# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

`AGENTS.md` is the source of truth for repo rules (working agreement, API contract, UI, SEO,
commits, verification). It is imported below; this file only adds commands and the cross-file
architecture that `AGENTS.md` does not spell out. Update `AGENTS.md`, not this file, when a rule
changes.

@AGENTS.md

## Commands

- `npm run dev`: dev server on `http://localhost:3000` (usually already running, reuse it).
- `npm run lint` / `npm run lint:fix`; one file: `npx eslint src/path/File.vue`.
- `npm run typecheck`: `nuxt typecheck` (vue-tsc) over the whole project; it cannot be scoped to
  one file.
- `npm run format:check` / `npm run format`; one file: `npx prettier --check <file>`.
- `npm run build` + `npm run preview`: Node build (Docker target).
- `npm run build:cf` + `npm run preview:cf`: Cloudflare Workers build, run locally on workerd
  with variables from `.dev.vars`.
- There is no test suite or test runner. Verification is lint, typecheck, builds, plus manual
  checks with Playwright/`curl` against the dev server as described in `AGENTS.md`.

## Architecture: how a request flows

- **Route → page → module.** A file in `src/nuxt-pages/` sets meta/SEO and renders a component
  from `src/pages/`, which calls `src/modules/<domain>/api.ts` (objects like `productApi`).
  `src/services/` only holds admin auth and file upload; new domain calls go in a module.
- **`httpClient` (`src/lib/http/httpClient.ts`).** The request interceptor is registered with
  `synchronous: true` and resolves `baseURL`/`timeout` on every request, not at import time:
  - During SSR the default timeout is capped at 5 s (`SSR_API_TIMEOUT_MS`); the browser uses
    `env.apiTimeout`.
  - `src/config/env.ts` reads runtime config, then `process.env`, then the build-time
    `__BUILD_PUBLIC_ENV__` injected by `vite.define` in `nuxt.config.ts`. That last fallback
    keeps Workers from falling back to `/api`, which has no proxy there.
  - During SSR a relative base (`/api`) is made absolute with `useRequestURL().origin`.
  - Query params go through `buildSearchParams` (`src/lib/http/queryParams.ts`).
  - All errors are normalized to `ApiError` (`src/types/http.ts`) with `status` and backend
    `code`.
- **Client-only state.** The Pinia store (token, loading counters) is touched only when
  `import.meta.client`: on the server the response interceptor runs outside setup, and
  `useAppStore()` could pick up another request's Pinia. `src/nuxt-plugins/app.client.ts`
  hydrates theme, access token and admin profile from `localStorage`.
- **Admin auth.**
  - The `admin` middleware runs only on the client and only checks that an access token
    exists.
  - A 401 triggers a single-flight refresh (one shared promise), then the original request is
    retried once.
  - If the refresh fails, the session is cleared and the user is sent to `admin-login` with a
    `redirect` query.
  - Login, refresh and logout URLs never trigger a refresh.
- **Cart.** `useCart` keeps cart and coupon in `localStorage` (`ffs-cart`, `ffs-cart-coupon`).
  Instances stay in sync through the `ffs-cart-updated` window event and the `storage` event, so
  writes must go through the composable.

## Architecture: caching layers

Public HTML can be cached in four places; keep them consistent when adding public routes:

1. `routeRules` in `nuxt.config.ts` send `Cache-Control` headers on public detail routes. On
   Workers with Workers Cache enabled, the edge-cache plugin overrides them for every HTML response.
2. Node builds only: Nitro `swr: 300`. It is off on Workers because Nitro's cache there is
   per-isolate memory. It stores any 200 response, which is one reason a page that failed on a
   backend error is answered 503 (see the shared rules).
3. Workers only: Workers Cache (`cache.enabled` in `wrangler.jsonc`) answers before the Worker
   runs, so a hit costs no CPU.
   - `server/plugins/edge-cache.ts` opts each HTML response in or out with `Cache-Control` and
     `Cloudflare-CDN-Cache-Control`: 1 hour for `/` and `/blogs` (scheduled banners and posts),
     24 hours for other cacheable pages (both with `stale-if-error`), 10 minutes for real 404 pages,
     `no-store` for everything else. Without a `Cache-Control` header Workers Cache keeps a 200 for
     2 hours, so every server route must set one.
   - The Worker cannot read `cache.enabled`: the `WORKERS_CACHE_ENABLED` var in `wrangler.jsonc`
     must be changed together with it.
   - The admin UI purges it after each successful mutation that affects public pages
     (`src/lib/edgeCachePurge.ts`, called from the `httpClient` response interceptor) and from the
     "Xoá cache" button, through `POST /_cache/purge` (`server/routes/_cache/purge.post.ts`), which
     checks the admin token against the backend. The TTLs are only a fallback.
   - The cache key includes the query string and the Worker version, so every ad link (`utm_*`,
     `fbclid`, ...) reaches the Worker. For a query made only of tracking parameters the plugin does
     not render: it calls the Worker itself with the clean URL (`ctx.exports.default.fetch()`), a
     call that goes through Workers Cache, and returns that HTML as `private, no-cache` with
     `x-edge-cache: HIT|MISS` and `x-edge-cache-layer: workers-cache`. Never redirect to strip the
     parameters: GA4 reads them from the address bar.
4. Workers only: the same plugin stores rendered HTML in `caches.default`. A copy counts as fresh
   for 5 minutes and is kept for 3 days as the stale copy served when the backend fails.
   - It serves ad links for 5 minutes after a render, before the loopback call is tried, and is
     the fallback when that call fails: the page is then rendered from the clean URL. When Workers
     Cache is off it also serves clean URLs.
   - The cache key includes the build ID, so a deploy never serves HTML that points at deleted
     chunks.
   - It only works on the custom domain, not on `*.workers.dev`.

Rules shared by layers 3 and 4 (`server/utils/edgeCacheRules.ts`):

- Only GET requests whose path matches `CACHEABLE_PATHS` and has no query string other than
  tracking parameters are cached. New public sections must be added there.
- A 404 is cached for 10 minutes by Workers Cache on any GET path without a query string outside
  `/admin`, `/checkout` and `/order-success` (`isPrivatePath`), but only when it is a real 404: no
  route matched, or the backend answered 404 for the slug (`event.context.ssrNotFound`, set by the
  guard plugin when every `useAsyncData` error is a 404). Backend failures never produce a 404.
- A response is skipped when `event.context.skipEdgeCache` is set.
  `src/nuxt-plugins/edge-cache-guard.server.ts` sets that automatically when any `useAsyncData`
  errored. Pages set it themselves on partial failures they swallow (for example with
  `Promise.allSettled`).
- When a render fails (status 200 with `skipEdgeCache`), the plugin serves the stale copy of
  layer 4 if there is one (`x-edge-cache: STALE`). Otherwise, if the failure is the backend's
  (`event.context.ssrDataError`: the guard plugin sets it for 5xx and timeouts, `HomePage.vue` when
  every call failed), the page is answered 503 `no-store` on every build, so Workers Cache can
  serve its expired entry and nothing stores the error page. Backend 4xx errors keep the 200 error
  page, and a 404 is never replaced by a stale copy.
- The plugin also answers scanner and missing-file paths (`isJunkPath`) with a plain-text 404
  before Nuxt renders its 404 page; this part runs on Node builds too.

Nothing is prerendered: `/about` and `/faq` render their admin-managed content (BE `site_pages`
and `faqs`) on each request like other public pages.
