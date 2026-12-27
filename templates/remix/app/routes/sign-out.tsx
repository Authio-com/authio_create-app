import { redirect, type ActionFunctionArgs } from "@remix-run/node";
import { signOut } from "~/lib/auth.server";

export const action = ({ request }: ActionFunctionArgs) => signOut(request);

export const loader = () => redirect("/");
