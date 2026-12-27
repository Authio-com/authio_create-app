import { env } from "$env/dynamic/private";
import { verifySessionCookie } from "@useauthio/svelte/server";

export const SESSION_COOKIE = "authio_session";
export const STATE_COOKIE = "authio_state";

const apiUrl = () => env.AUTHIO_API_URL || "https://identity.authio.com";
const signInUrl = () => env.AUTHIO_SIGN_IN_URL || "https://lobby.authio.com";

function projectId(): string {
  if (!env.AUTHIO_PROJECT_ID) throw new Error("Set AUTHIO_PROJECT_ID in .env");
  return env.AUTHIO_PROJECT_ID;
}

const callbackUrl = (origin: string) => `${origin}/api/auth/callback`;

/** Tokens issued for any other project are refused. */
export const verifyToken = (token: string) =>
  verifySessionCookie(token, { apiUrl: apiUrl(), projectId: projectId() });

export function safeRedirectPath(value: string | null): string {
  if (
    !value ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.includes("\\") ||
    /[\u0000-\u001f\u007f]/.test(value)
  ) {
    return "/dashboard";
  }
  return value;
}

/** The hosted sign-in page for this app. */
export function hostedSignInUrl(origin: string, state: string, next: string): string {
  const target = new URL(signInUrl());
  target.searchParams.set("project_id", projectId());
  target.searchParams.set("redirect_uri", callbackUrl(origin));
  target.searchParams.set("client_state_nonce", state);
  target.searchParams.set("next", next);
  return target.toString();
}

/** Swap the one-time code for an access token. Null if it was refused. */
export async function exchangeCode(
  origin: string,
  code: string,
  state: string,
): Promise<string | null> {
  try {
    const res = await fetch(`${apiUrl()}/v1/auth/session-handoff/exchange`, {
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/json",
        "x-authio-project": projectId(),
      },
      body: JSON.stringify({
        code,
        redirect_uri: callbackUrl(origin),
        client_state_nonce: state,
      }),
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { access_token?: string };
    return body.access_token ?? null;
  } catch {
    return null;
  }
}

/** End the Authio session too, so the next sign-in asks again. */
export async function revokeSession(token: string): Promise<void> {
  await fetch(`${apiUrl()}/v1/auth/sign-out`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
      "x-authio-project": projectId(),
    },
    body: "{}",
  }).catch(() => undefined);
}
