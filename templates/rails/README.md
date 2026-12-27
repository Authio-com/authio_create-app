# %PROJECT_NAME%

Rails 7.1 + Authio starter. Controllers use the `authio` gem to verify session
JWTs against Authio's JWKS, and `authenticate_authio!` gates protected actions.

## Run

```bash
bundle install
bin/rails server
```

Then open:

- http://localhost:3000/ — public landing
- http://localhost:3000/auth/sign-in — sign-in
- http://localhost:3000/dashboard — protected; `authenticate_authio!` enforces auth
- http://localhost:3000/api/me — JSON returning the verified session

## Before you sign in

1. Put your project ID in `.env` (`AUTHIO_PROJECT_ID`). It is in the [dashboard](https://dashboard.authio.com).
2. Allow `http://localhost:3000/auth/callback` under [Redirect URIs](https://dashboard.authio.com/developer/redirects). Authio only sends people back to addresses you allow.

## How sign-in works

`SessionsController#start` sends the browser to Authio's hosted sign-in page with a random value kept
in a cookie. Authio sends it back with a one-time code. `SessionsController#callback` checks the random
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
| `SECRET_KEY_BASE` | yes | Generated for you in `.env`. Use another in production: `rails secret`. |

## Requirements

- Ruby 3.2+
- Bundler 2.x

## Docs

https://docs.authio.com
