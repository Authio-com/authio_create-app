# %PROJECT_NAME%

Laravel 12 + Authio starter. The `authio/authio` Composer package verifies the
session JWT against Authio's JWKS, and the `AuthenticateWithAuthio` middleware
gates protected routes.

## Run

```bash
composer install
php artisan key:generate
php artisan serve
```

Then open:

- http://localhost:8000/ — public landing
- http://localhost:8000/auth/sign-in — sign-in
- http://localhost:8000/dashboard — protected; middleware verifies the cookie
- http://localhost:8000/auth/callback — Authio redirects here with a one-time code

## Before you sign in

1. Put your project ID in `.env` (`AUTHIO_PROJECT_ID`). It is in the [dashboard](https://dashboard.authio.com).
2. Allow `http://localhost:8000/auth/callback` under [Redirect URIs](https://dashboard.authio.com/developer/redirects). Authio only sends people back to addresses you allow.

## How sign-in works

`AuthController::start` sends the browser to Authio's hosted sign-in page with a random value kept
in a cookie. Authio sends it back with a one-time code. `AuthController::callback` checks the random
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
| `APP_KEY` | yes | `php artisan key:generate` |

## Requirements

- PHP 8.2+
- Composer 2.x

## Docs

https://docs.authio.com
