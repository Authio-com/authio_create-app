# %PROJECT_NAME%

Vue 3 + Vite + Authio SPA starter. Pure client-side — no BFF required.

## Run

```bash
pnpm install
pnpm dev
```

Open http://localhost:5173/ — the app installs the Authio plugin globally, registers a `vue-router` `beforeEach` guard, and demonstrates `<SignedIn>` / `<SignedOut>` gates plus a sign-in button.

## Before you sign in

1. Put your project ID in `.env` (`VITE_AUTHIO_PROJECT_ID`). It is in the [dashboard](https://dashboard.authio.com).
2. Allow `http://localhost:5173/auth/callback` under [Redirect URIs](https://dashboard.authio.com/developer/redirects). Authio only sends people back to addresses you allow.
3. Allow `http://localhost:5173` under [Allowed origins](https://dashboard.authio.com/developer/origins), so the browser may call Authio.

## How sign-in works

`src/authio.ts` sends the browser to Authio's hosted sign-in page with a random
value it remembers. Authio sends it back to `/auth/callback` with a one-time
code, which is swapped for the person's tokens. All the sign-in methods you
turned on in the dashboard work without changing the app.

## What this scaffold does

- `src/main.ts` calls `app.use(createAuthio({ apiUrl, projectId }))` to install the Authio plugin, then wires `createAuthioRouterGuard({ signInPath: "/sign-in" })` into `router.beforeEach`. Routes with `meta: { requiresAuth: true }` redirect unauthenticated users with `?next=...`.
- `src/App.vue` uses `useAuthio()` for `{ user, status, signOut }` and shows a "signed in as ..." bar via `<SignedIn>`.
- `src/views/Dashboard.vue` is a protected route — the router guard redirects you away if you visit it while unauthenticated.

## Custom auth domains

For a branded auth host, configure your vanity hostname DNS (CNAME to
`cname.authiodns.com`) in the dashboard, then point your sign-in flow at that
URL. See https://docs.authio.com/guides/custom-domains.

## When to use this vs `@useauthio/nextjs`

| Use this (`@useauthio/vue`) when... | Use `@useauthio/nextjs` when... |
|---|---|
| You have a pure Vite + Vue 3 SPA | Your stack is Next.js (React + RSC) |
| You're on Nuxt 3 (use the experimental `@useauthio/vue/nuxt` module) | You want HttpOnly cookies + RSC `auth()` helper |

## Next steps

- Add more protected routes by setting `meta: { requiresAuth: true }`.
- Deploy to Vercel / Cloudflare Pages / Netlify.
- Read the docs: https://docs.authio.com/sdks/vue
