import * as Sentry from "@sentry/nextjs";
import { sentryOptions } from "@/lib/sentry";

// Errors on the server: pages, server actions and the proxy (see src/lib/sentry.ts).
export function register() {
  Sentry.init(sentryOptions);
}

export const onRequestError = Sentry.captureRequestError;
