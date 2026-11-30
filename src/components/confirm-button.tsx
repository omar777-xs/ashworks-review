"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

/** Destructive submit button that asks first; `message` replaces the usual question. */
export function ConfirmButton({
  message,
  ...props
}: React.ComponentProps<typeof Button> & { message?: string }) {
  const t = useTranslations("Common");
  return (
    <Button
      type="submit"
      variant="destructive"
      {...props}
      onClick={(e) => {
        if (!confirm(message ?? t("confirmDelete"))) e.preventDefault();
      }}
    />
  );
}
