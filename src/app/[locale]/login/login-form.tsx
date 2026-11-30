"use client";

import {
  useState,
  useSyncExternalStore,
  useTransition,
  type FormEvent,
} from "react";
import { useRouter } from "next/navigation";
import { Lock, Mail } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { PasswordInput } from "@/components/password-input";

// The Supabase client loads only when the person starts typing, so it stays out of the first load.
const loadClient = () => import("@/lib/supabase/client");
// The address does not change while the sign-in page is open: nothing to subscribe to.
const noSubscribe = () => () => {};

const field =
  "border-input bg-background/40 placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/40 h-12 w-full rounded-xl border ps-11 text-start text-base outline-none focus-visible:ring-3";
const icon =
  "text-muted-foreground pointer-events-none absolute start-4 top-1/2 z-10 size-4 -translate-y-1/2";

/**
 * Signs in from the browser, not through the server (security scan, 2026-11-23): Supabase limits
 * sign-in attempts per address, and through the server every attempt came from Vercel's address,
 * so someone guessing passwords could lock everyone out. Now each person's own address counts.
 */
export function LoginForm() {
  const t = useTranslations("Login");
  const locale = useLocale();
  const router = useRouter();
  const [error, setError] = useState(false);
  const [pending, start] = useTransition();
  // ?device: the account already uses its two devices (set by the app layout). Read in the
  // browser only, so the page itself stays static.
  const deviceBlocked = useSyncExternalStore(
    noSubscribe,
    () => new URLSearchParams(location.search).has("device"),
    () => false,
  );

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    if (!email || !password) return;
    setError(false);
    start(async () => {
      try {
        const { createClient } = await loadClient();
        const { error: failed } = await createClient().auth.signInWithPassword({
          email,
          password,
        });
        if (failed) {
          setError(true);
          return;
        }
        router.replace(`/${locale}`);
      } catch {
        setError(true);
      }
    });
  }

  return (
    <form
      onSubmit={submit}
      onFocus={() => void loadClient()}
      className="flex w-full flex-col gap-3"
    >
      <label className="relative block">
        <span className="sr-only">{t("email")}</span>
        <Mail className={icon} aria-hidden />
        {/* Emails and passwords stay left-to-right, also on the Arabic page. */}
        <input
          name="email"
          type="email"
          autoComplete="email"
          dir="ltr"
          required
          placeholder={t("email")}
          className={`${field} pe-4`}
        />
      </label>
      <label className="relative block">
        <span className="sr-only">{t("password")}</span>
        <Lock className={icon} aria-hidden />
        <PasswordInput
          name="password"
          autoComplete="current-password"
          required
          placeholder={t("password")}
          className={field}
        />
      </label>
      {error && (
        <p role="alert" className="text-destructive text-sm">
          {t("error")}
        </p>
      )}
      {deviceBlocked && !error && (
        <p role="alert" className="text-destructive text-sm">
          {t("deviceBlocked")}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="chrome-fill mt-2 h-12 rounded-full text-base font-semibold transition-[filter] hover:brightness-110 active:brightness-95 disabled:opacity-60"
      >
        {pending ? t("submitting") : t("submit")}
      </button>
    </form>
  );
}
