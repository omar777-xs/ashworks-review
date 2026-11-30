// The only Sentry pieces the browser uses, loaded on demand (instrumentation-client.ts, error.tsx).
// The plain browser SDK (same version @sentry/nextjs ships with), not "@sentry/nextjs": its client
// entry carries replay and tracing too, about 700 KB of script on the sign-in page's first seconds.
export { captureException, getClient, init } from "@sentry/browser";
