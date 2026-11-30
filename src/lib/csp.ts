// Content-Security-Policy (security hardening, 2026-11-22; without a nonce since 2026-11-23).
// Scripts run only from this site, data goes only to Supabase and Sentry, no plugins, no <base>
// tricks, forms post only here. Report-only for now: the browser blocks nothing and reports what it
// would block to Sentry.
//
// Why no nonce: on Vercel, Next did not find the per-request nonce and sent its own scripts
// without it, so a nonce policy would have blocked the whole site (over 1,200 Sentry reports in a
// day). Next's documented alternative is 'self' plus 'unsafe-inline' for its inline scripts. It
// still stops scripts from any other site; React escapes everything the app shows, and no user
// text is ever written as raw HTML. `frame-ancestors` and `upgrade-insecure-requests` are ignored
// in a report-only policy, so they stay out until it is enforced (next.config.ts already sends
// `frame-ancestors 'none'` and HSTS).

const isDev = process.env.NODE_ENV === "development";

function origin(url: string | undefined) {
  try {
    return url ? new URL(url).origin : null;
  } catch {
    return null;
  }
}

/**
 * Sentry's CSP report address, built from the public DSN (https://<key>@<host>/<project>).
 * Reports are on again for a week of real use before the policy is enforced;
 * none in development or when the DSN is off (CI sets it to "none").
 */
function reportUri() {
  const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
  if (isDev || !dsn?.startsWith("https://")) return null;
  try {
    const { username: key, host, pathname } = new URL(dsn);
    const project = pathname.replace(/\//g, "");
    return `https://${host}/api/${project}/security/?sentry_key=${key}`;
  } catch {
    return null;
  }
}

export const CSP_HEADER = "Content-Security-Policy-Report-Only";

export function contentSecurityPolicy() {
  const supabase = origin(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const sentry = origin(process.env.NEXT_PUBLIC_SENTRY_DSN);
  const connect = ["'self'"];
  if (supabase) connect.push(supabase, supabase.replace(/^http/, "ws"));
  if (sentry) connect.push(sentry);
  const report = reportUri();

  return [
    "default-src 'self'",
    // Next's inline bootstrap scripts; React needs eval only in development.
    `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
    // React style props and Next's font and loading styles are inline.
    "style-src 'self' 'unsafe-inline'",
    // Profile photos come from Supabase Storage.
    `img-src 'self' data: blob:${supabase ? ` ${supabase}` : ""}`,
    "font-src 'self'",
    `connect-src ${connect.join(" ")}`,
    // The sign-in burn worker and the push service worker.
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    ...(report ? [`report-uri ${report}`] : []),
  ].join("; ");
}
