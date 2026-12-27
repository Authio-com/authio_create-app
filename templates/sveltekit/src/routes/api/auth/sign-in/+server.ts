import { redirect, type RequestHandler } from "@sveltejs/kit";
import { hostedSignInUrl, safeRedirectPath, STATE_COOKIE } from "$lib/server/authio";

export const GET: RequestHandler = ({ url, cookies }) => {
  // Random value for one sign-in. The callback only accepts a sign-in that
  // this browser started.
  const state = `${crypto.randomUUID()}${crypto.randomUUID()}`;
  cookies.set(STATE_COOKIE, state, {
    path: "/",
    httpOnly: true,
    secure: url.protocol === "https:",
    sameSite: "lax",
    maxAge: 60 * 60,
  });
  throw redirect(
    303,
    hostedSignInUrl(url.origin, state, safeRedirectPath(url.searchParams.get("next"))),
  );
};
