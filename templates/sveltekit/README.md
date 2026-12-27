# %PROJECT_NAME%

SvelteKit + Authio starter. `hooks.server.ts` verifies the session JWT once per
request and exposes it on `event.locals.session`; `+page.server.ts` files can
gate routes and the `$lib/stores/user` writable carries the session into the
client tree.

## Run

```bash
pnpm install
pnpm dev
```

Then open:

- http://localhost:5173/ — public landing
- http://localhost:5173/sign-in — sign-in
- http://localhost:5173/dashboard — protected; reads `locals.session`
- http://localhost:5173/api/me — JSON endpoint returning the verified session

## Before you sign in

1. Put your project ID in `.env` (`AUTHIO_PROJECT_ID`). It is in the [dashboard](https://dashboard.authio.com).
2. Allow `http://localhost:5173/api/auth/callback` under [Redirect URIs](https://dashboard.authio.com/developer/redirects). Authio only sends people back to addresses you allow.

## How sign-in works

`src/routes/api/auth/sign-in` sends the browser to Authio's hosted sign-in page with a random value kept
in a cookie. Authio sends it back with a one-time code. `src/routes/api/auth/callback` checks the random
value, swaps the code for a token on the server, and stores it in an HTTP-only
cookie.

Access tokens are short-lived. When one runs out, the next protected page goes
through sign-in again, which returns straight away while the Authio session is
still open.

## Env vars

| Variable | Required | Notes |
| --- | --- | --- |
| `AUTHIO_PROJECT_ID` | yes | Tokens for any other project are refused. |
| `AUTHIO_API_URL` | optional | Defaults to `https://identity.authio.com`. |
| `AUTHIO_SIGN_IN_URL` | optional | Hosted sign-in page. Set it for your own sign-in domain. |
| `AUTHIO_SECRET_KEY` | optional | Only to call the management API. |

## Docs

https://docs.authio.com
