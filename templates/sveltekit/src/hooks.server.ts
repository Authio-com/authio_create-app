import type { Handle } from "@sveltejs/kit";
import { redirect } from "@sveltejs/kit";
import { SESSION_COOKIE, verifyToken } from "$lib/server/authio";

const PROTECTED_PREFIXES = ["/dashboard"];

export const handle: Handle = async ({ event, resolve }) => {
  const token = event.cookies.get(SESSION_COOKIE);
  event.locals.session = token ? await verifyToken(token) : null;

  if (isProtected(event.url.pathname) && !event.locals.session) {
    throw redirect(
      303,
      `/sign-in?next=${encodeURIComponent(event.url.pathname + event.url.search)}`,
    );
  }

  return resolve(event);
};

function isProtected(pathname: string): boolean {
  return PROTECTED_PREFIXES.some((p) => pathname.startsWith(p));
}
