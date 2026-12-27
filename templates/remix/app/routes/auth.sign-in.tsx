import type { LoaderFunctionArgs } from "@remix-run/node";
import { startSignIn } from "~/lib/auth.server";

export const loader = ({ request }: LoaderFunctionArgs) => startSignIn(request);
