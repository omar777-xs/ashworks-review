import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin();

// Security headers on every response (security review, 2026-11-19). No page may be framed by
// another site (clickjacking), the browser never guesses file types, links leak only the origin,
// and the camera, microphone and location stay off. HTTPS is required for two years once seen.
// The full Content-Security-Policy (src/lib/csp.ts) goes on pages only, from src/proxy.ts: on
// every script file it added 360 bytes each and pushed sign-in over the Lighthouse JS budget.
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), browsing-topics=()",
  },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains",
  },
];

const nextConfig: NextConfig = {
  // Dev only: lets phones on the same Wi-Fi open the dev server by its network address.
  allowedDevOrigins: ["192.168.*.*"],
  // Do not say "Next.js" in a header.
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  // Browsers ask for these by habit; without a file they reached the dashboard as a "locale".
  async redirects() {
    return [
      {
        source: "/favicon.ico",
        destination: "/favicon-48.png",
        permanent: true,
      },
      {
        source: "/apple-touch-icon-precomposed.png",
        destination: "/apple-touch-icon.png",
        permanent: true,
      },
    ];
  },
  experimental: {
    // Pages seen in the last 30 s come back at once from the client cache (pages should open at
    // once). Server actions still refresh what they change; another person's edit shows
    // after at most 30 s or a reload.
    staleTimes: { dynamic: 30 },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default withNextIntl(nextConfig);
