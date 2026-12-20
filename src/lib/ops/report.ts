import * as Sentry from "@sentry/nextjs";

/** Log an error and send it to Sentry when SENTRY_DSN / NEXT_PUBLIC_SENTRY_DSN is set (no-op otherwise). */
export function reportError(message: string, context: Record<string, unknown>, err?: unknown): void {
  console.error(message, { ...context, err });
  Sentry.captureException(err ?? new Error(message), { extra: { message, ...context } });
}
