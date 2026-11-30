import { getTranslations } from "next-intl/server";
import { MonitorSmartphone } from "lucide-react";
import { ConfirmButton } from "@/components/confirm-button";
import { removeDevice } from "@/app/[locale]/(app)/profile/actions";

export type Device = {
  id: string;
  label: string;
  last_seen_at: string;
  key_hash?: string;
};

/**
 * The browsers an account uses (two at most, migration device_limit), each with a remove button.
 * Removing one frees its place for a new phone or laptop. `current` marks "this device".
 */
export async function DeviceList({
  devices,
  current,
  locale,
}: {
  devices: Device[];
  current?: string;
  locale: string;
}) {
  const t = await getTranslations("Devices");
  if (devices.length === 0)
    return <p className="text-muted-foreground text-sm">{t("none")}</p>;
  return (
    <ul className="flex flex-col gap-2">
      {devices.map((d) => (
        <li key={d.id} className="flex flex-wrap items-center gap-3 text-sm">
          <MonitorSmartphone
            aria-hidden
            className="text-muted-foreground size-4"
          />
          <span className="min-w-0 flex-1">
            <span className="font-medium">{d.label || t("unknown")}</span>
            {d.key_hash && d.key_hash === current && (
              <span className="text-muted-foreground"> · {t("this")}</span>
            )}
            <span className="text-muted-foreground block text-xs">
              {t("lastSeen", {
                when: new Date(d.last_seen_at).toLocaleString(locale, {
                  day: "numeric",
                  month: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                  timeZone: "Africa/Cairo",
                }),
              })}
            </span>
          </span>
          <form action={removeDevice}>
            <input type="hidden" name="id" value={d.id} />
            <ConfirmButton size="pill-sm" message={t("confirm")}>
              {t("remove")}
            </ConfirmButton>
          </form>
        </li>
      ))}
    </ul>
  );
}
