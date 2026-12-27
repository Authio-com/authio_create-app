/**
 * Hosted sign-in for a browser-only app.
 *
 * startSignIn() sends the browser to Authio's sign-in page. It comes back to
 * /auth/callback with a one-time code, which completeSignIn() swaps for the
 * person's tokens.
 */
export const apiUrl =
  import.meta.env.VITE_AUTHIO_API_URL || "https://identity.authio.com";
export const signInUrl =
  import.meta.env.VITE_AUTHIO_SIGN_IN_URL || "https://lobby.authio.com";
export const projectId =
  import.meta.env.VITE_AUTHIO_PROJECT_ID || "proj_REPLACE_ME";

const STATE_KEY = "authio_state";

const callbackUrl = () => `${window.location.origin}/auth/callback`;

export function safeRedirectPath(value: unknown): string {
  if (
    typeof value !== "string" ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.includes("\\") ||
    /[\u0000-\u001f\u007f]/.test(value)
  ) {
    return "/dashboard";
  }
  return value;
}

export function startSignIn(next: unknown = "/dashboard"): void {
  // Random value for one sign-in. The callback only accepts a sign-in that
  // this browser started. localStorage, because an email link opens a new tab.
  const state = Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
  window.localStorage.setItem(STATE_KEY, state);

  const target = new URL(signInUrl);
  target.searchParams.set("project_id", projectId);
  target.searchParams.set("redirect_uri", callbackUrl());
  target.searchParams.set("client_state_nonce", state);
  target.searchParams.set("next", safeRedirectPath(next));
  window.location.assign(target);
}

interface SessionEnvelope {
  access_token: string;
  refresh_token?: string;
  user?: {
    id: string;
    email: string;
    email_verified?: boolean;
    name?: string;
    avatar_url?: string;
  };
}

export async function completeSignIn() {
  const params = new URLSearchParams(window.location.search);
  const code = params.get("code");
  const state = params.get("client_state_nonce");
  const expected = window.localStorage.getItem(STATE_KEY);
  window.localStorage.removeItem(STATE_KEY);
  // The code works once; keep it out of the address bar and history.
  window.history.replaceState(window.history.state, "", "/auth/callback");

  if (!code || !state || state !== expected) {
    throw new Error("That sign-in didn't start in this browser. Please try again.");
  }

  const res = await fetch(`${apiUrl}/v1/auth/session-handoff/exchange`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      "X-Authio-Project": projectId,
    },
    body: JSON.stringify({
      code,
      redirect_uri: callbackUrl(),
      client_state_nonce: state,
    }),
  });
  if (!res.ok) {
    throw new Error("That sign-in didn't finish. Please try again.");
  }
  const { access_token, refresh_token, user } =
    (await res.json()) as SessionEnvelope;
  return {
    next: safeRedirectPath(params.get("next")),
    session: {
      accessToken: access_token,
      refreshToken: refresh_token ?? null,
      user: user
        ? {
            id: user.id,
            email: user.email,
            emailVerified: user.email_verified ?? false,
            name: user.name,
            avatarUrl: user.avatar_url,
          }
        : null,
    },
  };
}
