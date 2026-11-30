import type { LucideIcon } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";

/**
 * The client's file links as pill buttons (strategy plan, branding, Drive) on the client and
 * project pages. Links that are not set are left out.
 */
export function ClientLinks({
  links,
  size = "pill",
}: {
  links: { href: string | null | undefined; label: string; icon: LucideIcon }[];
  size?: "pill" | "pill-sm";
}) {
  return links
    .filter((l) => l.href)
    .map((l) => (
      <a
        key={l.label}
        href={l.href!}
        target="_blank"
        rel="noopener noreferrer"
        className={buttonVariants({ variant: "outline", size })}
      >
        <l.icon aria-hidden />
        {l.label}
      </a>
    ));
}
