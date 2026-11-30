"use client";

import { useEffect, useState } from "react";
import { BellOff, BellRing } from "lucide-react";
import { Button } from "@/components/ui/button";
import { browserClient } from "@/lib/browser-write";

type State =
  "checking" | "unsupported" | "install" | "denied" | "off" | "on" | "busy";

const KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

/** The public VAPID key as the bytes PushManager.subscribe wants. */
function keyBytes(base64url: string) {
  const b64 = (base64url + "=".repeat((4 - (base64url.length % 4)) % 4))
    .replace(/-/g, "+")
    .replace(/_/g, "/");
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}

/** iPhone / iPad Safari only allows push for the app added to the home screen. */
function needsInstall() {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
  const standalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return ios && !standalone;
}

async function registration() {
  return navigator.serviceWorker.register("/sw.js");
}

/**
 * Push notifications on this device: every in-app notification also arrives when
 * the site is closed. Each device is turned on or off separately (supabase migration
 * push_notifications; the sending is the Edge Function send-push).
 */
export function PushToggle({
  text,
}: {
  text: {
    title: string;
    on: string;
    off: string;
    statusOn: string;
    statusOff: string;
    unsupported: string;
    install: string;
    denied: string;
    failed: string;
  };
}) {
  const [state, setState] = useState<State>("checking");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    (async () => {
      if (needsInstall()) return setState("install");
      if (
        !("serviceWorker" in navigator) ||
        !("PushManager" in window) ||
        !("Notification" in window) ||
        !KEY
      )
        return setState("unsupported");
      if (Notification.permission === "denied") return setState("denied");
      const sub = await (await registration()).pushManager.getSubscription();
      setState(sub ? "on" : "off");
    })().catch(() => setState("unsupported"));
  }, []);

  const turnOn = async () => {
    setFailed(false);
    setState("busy");
    try {
      if ((await Notification.requestPermission()) !== "granted") {
        setState("denied");
        return;
      }
      const reg = await registration();
      const sub =
        (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: keyBytes(KEY),
        }));
      const json = sub.toJSON();
      const supabase = await browserClient();
      const { error } = await supabase.rpc("save_push_subscription", {
        p_endpoint: sub.endpoint,
        p_p256dh: json.keys?.p256dh ?? "",
        p_auth: json.keys?.auth ?? "",
      });
      if (error) throw error;
      setState("on");
    } catch {
      setFailed(true);
      setState("off");
    }
  };

  const turnOff = async () => {
    setFailed(false);
    setState("busy");
    try {
      const sub = await (await registration()).pushManager.getSubscription();
      if (sub) {
        const supabase = await browserClient();
        await supabase.rpc("remove_push_subscription", {
          p_endpoint: sub.endpoint,
        });
        await sub.unsubscribe();
      }
      setState("off");
    } catch {
      setFailed(true);
      setState("on");
    }
  };

  const note =
    state === "install"
      ? text.install
      : state === "unsupported"
        ? text.unsupported
        : state === "denied"
          ? text.denied
          : state === "on"
            ? text.statusOn
            : state === "off"
              ? text.statusOff
              : "";

  return (
    <section className="bg-card flex flex-col gap-3 rounded-2xl border p-5">
      <h2 className="flex items-center gap-2 font-semibold">
        {state === "on" ? (
          <BellRing aria-hidden className="size-4" />
        ) : (
          <BellOff aria-hidden className="size-4" />
        )}
        {text.title}
      </h2>
      {note && <p className="text-muted-foreground text-sm">{note}</p>}
      {(state === "off" || state === "on" || state === "busy") && (
        <Button
          type="button"
          variant={state === "on" ? "outline" : "chrome"}
          size="pill"
          disabled={state === "busy"}
          onClick={state === "on" ? turnOff : turnOn}
          className="self-start"
        >
          {state === "on" ? text.off : text.on}
        </Button>
      )}
      {failed && (
        <p role="alert" className="text-destructive text-sm">
          {text.failed}
        </p>
      )}
    </section>
  );
}
