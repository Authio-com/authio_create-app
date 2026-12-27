import type { AuthioServerSession } from "@useauthio/svelte/server";

declare global {
  namespace App {
    interface Locals {
      session: AuthioServerSession | null;
    }
  }
}

export {};
