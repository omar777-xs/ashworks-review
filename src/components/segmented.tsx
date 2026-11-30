import type { ComponentProps, ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

type Item = {
  key: string;
  href: ComponentProps<typeof Link>["href"];
  label: ReactNode;
  active: boolean;
};

/** A row of pill links (filters, tabs) kept in the URL, so a view can be shared and reloaded. */
export function Segmented({ label, items }: { label: string; items: Item[] }) {
  return (
    <nav
      aria-label={label}
      className="bg-muted/60 flex w-fit max-w-full [scrollbar-width:none] gap-1 overflow-x-auto rounded-full border p-1"
    >
      {items.map((i) => (
        <Link
          key={i.key}
          href={i.href}
          aria-current={i.active ? "page" : undefined}
          className={cn(
            "flex h-8 shrink-0 items-center rounded-full px-3.5 text-xs font-medium whitespace-nowrap transition-colors",
            i.active
              ? "bg-foreground/12 text-foreground"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {i.label}
        </Link>
      ))}
    </nav>
  );
}
