# %PROJECT_NAME%

React 18 + Vite + Authio SPA starter. Pure client-side — no BFF required.

## Run

```bash
pnpm install
pnpm dev
```

Open http://localhost:5173/ — the app uses `<AuthioProvider>` from `@useauthio/react`, with `<SignedIn>` / `<SignedOut>` gates and a sign-in button.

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

- `src/main.tsx` wraps the app in `<AuthioProvider apiUrl projectId />`. The provider parses the access JWT's `exp` claim and silently refreshes ~60s before expiry by POSTing `/v1/auth/refresh` with `credentials: include`.
- `src/App.tsx` demonstrates the full SDK surface:
  - `<SignedIn>` / `<SignedOut>` declarative gates,
  - `useAuthio()` for `{ user, status, signOut, accessToken }`.
- Tokens are kept in memory, not in web storage. Reloading the page asks for sign-in again, which returns straight away while the Authio session is open.

## Custom auth domains

The default sign-in URL is the platform Lobby (`https://lobby.authio.com/`).
For a branded auth host, set `VITE_AUTHIO_SIGN_IN_URL` in `.env` (see
`.env.example`). DNS: CNAME your vanity hostname to `cname.authiodns.com` —
see https://docs.authio.com/guides/custom-domains.

## When to use this vs `@useauthio/nextjs`

| Use this (`@useauthio/react`) when... | Use `@useauthio/nextjs` when... |
|---|---|
| You have a pure SPA hitting auth-core via CORS | You have a Next.js BFF (RSC, middleware) |
| You can't run server-side cookies | You want HttpOnly cookies + RSC `auth()` helper |
| Bundle size matters more than zero-flash auth | First-paint auth state matters |

## Next steps

- Add more protected routes by checking `useAuthio().status`, as `Dashboard` does.
- Deploy to Vercel / Cloudflare Pages / Netlify. Add env vars in your host.
- Read the docs: https://docs.authio.com/sdks/react
