"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { sentryOptions } from "@/lib/sentry";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations("Common");
  // Report what broke the page (production only; see src/lib/sentry.ts). Sentry is loaded on
  // demand, and started here if the page broke before its idle-time start.
  useEffect(() => {
    if (!sentryOptions.enabled) return;
    void import("@/lib/sentry-client").then((Sentry) => {
      if (!Sentry.getClient()) Sentry.init(sentryOptions);
      Sentry.captureException(error);
    });
  }, [error]);
  return (
    <div role="alert" className="flex flex-col items-start gap-3">
      <h1 className="text-2xl font-semibold">{t("errorTitle")}</h1>
      <p className="text-muted-foreground text-sm">{t("errorHint")}</p>
      <Button onClick={reset}>{t("retry")}</Button>
    </div>
  );
}
