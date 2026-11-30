import { sentryOptions } from "@/lib/sentry";

// Browser errors (see src/lib/sentry.ts). The Sentry code (src/lib/sentry-client.ts) loads only once the page is
// idle (or after 3 s at most, since an animated page may never report idle), so it adds nothing to
// the first load; an error in that first moment is not reported. Outside production nothing loads.
if (sentryOptions.enabled) {
  const load = () =>
    void import("@/lib/sentry-client").then((Sentry) =>
      Sentry.init(sentryOptions),
    );
  if (typeof window.requestIdleCallback === "function")
    window.requestIdleCallback(load, { timeout: 3000 });
  else window.setTimeout(load, 2000);
}
