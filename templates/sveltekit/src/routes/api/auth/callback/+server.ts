import { redirect, type RequestHandler } from "@sveltejs/kit";
import {
  exchangeCode,
  safeRedirectPath,
  SESSION_COOKIE,
  STATE_COOKIE,
  verifyToken,
} from "$lib/server/authio";

const COOKIE_MAX_AGE = 60 * 60 * 8;

export const GET: RequestHandler = async ({ url, cookies }) => {
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("client_state_nonce");
  const expected = cookies.get(STATE_COOKIE);
  cookies.delete(STATE_COOKIE, { path: "/" });

  if (!code || !state || !expected || state !== expected) {
    throw redirect(303, "/sign-in?failed=1");
  }

  const token = await exchangeCode(url.origin, code, state);
  if (!token || !(await verifyToken(token))) {
    throw redirect(303, "/sign-in?failed=1");
  }

  cookies.set(SESSION_COOKIE, token, {
    path: "/",
    httpOnly: true,
    secure: url.protocol === "https:",
    sameSite: "lax",
    maxAge: COOKIE_MAX_AGE,
  });
  throw redirect(303, safeRedirectPath(url.searchParams.get("next")));
};
