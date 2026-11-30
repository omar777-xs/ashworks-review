"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { useTranslations } from "next-intl";
import { inputClass } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** Password field with an eye button that shows or hides what was typed. Passwords stay left-to-right. */
export function PasswordInput({
  className,
  ...props
}: Omit<React.ComponentProps<"input">, "type">) {
  const t = useTranslations("Common");
  const [shown, setShown] = useState(false);
  return (
    <div className="relative w-full">
      <input
        {...props}
        type={shown ? "text" : "password"}
        dir="ltr"
        className={cn(className ?? inputClass, "pe-11")}
      />
      <button
        type="button"
        onClick={() => setShown((s) => !s)}
        aria-label={shown ? t("hidePassword") : t("showPassword")}
        aria-pressed={shown}
        className="text-muted-foreground hover:text-foreground absolute end-1 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-lg"
      >
        {shown ? (
          <EyeOff className="size-4" aria-hidden />
        ) : (
          <Eye className="size-4" aria-hidden />
        )}
      </button>
    </div>
  );
}
