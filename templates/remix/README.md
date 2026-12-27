# %PROJECT_NAME%

Remix + Authio starter. Loaders gate auth (`requireSession`); session JWT is
stored in a Remix `createCookieSessionStorage` HTTP-only cookie and verified
against the Authio JWKS via `@useauthio/node`.

## Run

```bash
pnpm install
pnpm dev
```

Then open:

- http://localhost:3000/ — public landing
- http://localhost:3000/sign-in — sign-in
- http://localhost:3000/dashboard — protected; loader throws redirect if no session
- http://localhost:3000/api/me — JSON loader returning the verified session

## Before you sign in

1. Put your project ID in `.env` (`AUTHIO_PROJECT_ID`). It is in the [dashboard](https://dashboard.authio.com).
2. Allow `http://localhost:3000/auth/callback` under [Redirect URIs](https://dashboard.authio.com/developer/redirects). Authio only sends people back to addresses you allow.

## How sign-in works

`app/lib/auth.server.ts` sends the browser to Authio's hosted sign-in page with a random value kept
in a cookie. Authio sends it back with a one-time code. `app/routes/auth.callback.tsx` checks the random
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
| `SESSION_SECRET` | yes | Signs the session cookie. Generated for you in `.env`. |
| `APP_URL` | when deployed | Your public address, such as `https://app.example.com`. |

## Docs

https://docs.authio.com
