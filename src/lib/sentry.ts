// Sentry error reporting (errors only: no tracing, no session replay, nothing about the person).
// It reports only from the production build and only with a real DSN (the CI sets
// NEXT_PUBLIC_SENTRY_DSN=none, so test runs never reach Sentry). The DSN is public by design.
const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

export const sentryOptions = {
  dsn,
  enabled:
    process.env.NODE_ENV === "production" &&
    Boolean(dsn?.startsWith("https://")),
  sendDefaultPii: false,
};
