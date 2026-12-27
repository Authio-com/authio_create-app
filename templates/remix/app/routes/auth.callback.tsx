import type { LoaderFunctionArgs } from "@remix-run/node";
import { completeSignIn } from "~/lib/auth.server";

export const loader = ({ request }: LoaderFunctionArgs) =>
  completeSignIn(request);
