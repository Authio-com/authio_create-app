import { randomBytes, timingSafeEqual } from "node:crypto";
import {
  createCookie,
  createCookieSessionStorage,
  redirect,
} from "@remix-run/node";
import { JwtVerifier, type AuthioClaims } from "@useauthio/node";

const apiUrl = process.env.AUTHIO_API_URL || "https://identity.authio.com";
const signInUrl = process.env.AUTHIO_SIGN_IN_URL || "https://lobby.authio.com";
const projectId = required("AUTHIO_PROJECT_ID");
const secure = process.env.NODE_ENV === "production";

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Set ${name} in .env`);
  return value;
}

export interface AppSession {
  userId: string;
  sessionId: string;
  orgId: string | null;
  role: string | null;
}

const sessionStorage = createCookieSessionStorage({
  cookie: {
    name: "authio_session",
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secrets: [required("SESSION_SECRET")],
    secure,
    maxAge: 60 * 60 * 8,
  },
});

// Random value for one sign-in. The callback only accepts a sign-in that this
// browser started.
const stateCookie = createCookie("authio_state", {
  httpOnly: true,
  sameSite: "lax",
  path: "/",
  secure,
  maxAge: 60 * 10,
});

// Tokens issued for any other project are refused.
const verifier = new JwtVerifier(apiUrl, apiUrl, "authio", projectId);

async function verify(
  token: string,
): Promise<AuthioClaims<Record<string, unknown>> | null> {
  try {
    return await verifier.verify(token);
  } catch {
    return null;
  }
}

function callbackUrl(request: Request): string {
  const origin = process.env.APP_URL || new URL(request.url).origin;
  return new URL("/auth/callback", origin).toString();
}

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

/** Send the browser to the hosted sign-in page. */
export async function startSignIn(request: Request): Promise<Response> {
  const state = randomBytes(32).toString("hex");
  const target = new URL(signInUrl);
  target.searchParams.set("project_id", projectId);
  target.searchParams.set("redirect_uri", callbackUrl(request));
  target.searchParams.set("client_state_nonce", state);
  target.searchParams.set(
    "next",
    safeRedirectPath(new URL(request.url).searchParams.get("next")),
  );
  return redirect(target.toString(), {
    headers: { "Set-Cookie": await stateCookie.serialize(state) },
  });
}

/** Swap the one-time code for a token and start the app session. */
export async function completeSignIn(request: Request): Promise<Response> {
  const params = new URL(request.url).searchParams;
  const code = params.get("code") ?? "";
  const state = params.get("client_state_nonce") ?? "";
  const expected: unknown = await stateCookie.parse(request.headers.get("Cookie"));

  const headers = new Headers();
  headers.append("Set-Cookie", await stateCookie.serialize("", { maxAge: 0 }));

  if (!code || typeof expected !== "string" || !sameValue(state, expected)) {
    return redirect("/sign-in?failed=1", { headers });
  }

  const token = await exchangeCode(code, state, callbackUrl(request));
  if (!token || !(await verify(token))) {
    return redirect("/sign-in?failed=1", { headers });
  }

  const session = await sessionStorage.getSession();
  session.set("token", token);
  headers.append("Set-Cookie", await sessionStorage.commitSession(session));
  return redirect(safeRedirectPath(params.get("next")), { headers });
}

async function exchangeCode(
  code: string,
  state: string,
  redirectUri: string,
): Promise<string | null> {
  try {
    const res = await fetch(`${apiUrl}/v1/auth/session-handoff/exchange`, {
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/json",
        "x-authio-project": projectId,
      },
      body: JSON.stringify({
        code,
        redirect_uri: redirectUri,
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

async function readToken(request: Request): Promise<string | undefined> {
  const session = await sessionStorage.getSession(request.headers.get("Cookie"));
  return session.get("token") as string | undefined;
}

export async function getSession(request: Request): Promise<AppSession | null> {
  const token = await readToken(request);
  const claims = token ? await verify(token) : null;
  if (!claims) return null;
  return {
    userId: claims.sub,
    sessionId: claims.sid ?? "",
    orgId: claims.act_org || null,
    role: claims.act_role || null,
  };
}

export async function requireSession(request: Request): Promise<AppSession> {
  const session = await getSession(request);
  if (!session) {
    const url = new URL(request.url);
    throw redirect(`/sign-in?next=${encodeURIComponent(url.pathname + url.search)}`);
  }
  return session;
}

export async function signOut(request: Request): Promise<Response> {
  const token = await readToken(request);
  if (token) {
    // End the Authio session too, so the next sign-in asks again.
    await fetch(`${apiUrl}/v1/auth/sign-out`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
        "x-authio-project": projectId,
      },
      body: "{}",
    }).catch(() => undefined);
  }
  const session = await sessionStorage.getSession(request.headers.get("Cookie"));
  return redirect("/", {
    headers: { "Set-Cookie": await sessionStorage.destroySession(session) },
  });
}

function sameValue(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}
