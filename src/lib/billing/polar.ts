import "server-only";
import { createPolar } from "@polar-sh/sdk/2026-10";

/** Polar API version pinned to 2026-10 (see DECISIONS.md). Sandbox unless POLAR_ENVIRONMENT=production. */
export function polarEnvironment(): "sandbox" | "production" {
  return process.env.POLAR_ENVIRONMENT === "production" ? "production" : "sandbox";
}

let client: ReturnType<typeof createPolar> | null = null;
export function polar() {
  const accessToken = process.env.POLAR_ACCESS_TOKEN;
  if (!accessToken) throw new Error("Missing POLAR_ACCESS_TOKEN");
  client ??= createPolar({ accessToken, environment: polarEnvironment(), eventQueue: null });
  return client;
}
