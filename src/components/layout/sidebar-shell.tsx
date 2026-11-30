"use client";

import { useState } from "react";
import { Menu } from "lucide-react";
import { GlassPanel } from "@/components/glass";
import { usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/**
 * Phones: a top bar with a slide-in menu. Desktop with a mouse: an icon rail that opens over the
 * page while hovered or focused (`.sidebar-rail` in globals.css). Touch tablets: the full sidebar.
 */
export function SidebarShell({
  children,
  label,
  brand,
  bar,
}: {
  children: React.ReactNode;
  label: string;
  /** Logo, shown in the phone top bar. */
  brand: React.ReactNode;
  /** Actions at the end of the phone top bar (notifications). */
  bar: React.ReactNode;
}) {
  const pathname = usePathname();
  const [openAt, setOpenAt] = useState<string | null>(null);
  const open = openAt === pathname; // changing page closes the menu

  return (
    <>
      <header className="glass glass-bar sticky top-0 z-20 flex items-center gap-3 border-x-0 border-t-0 p-2 md:hidden print:hidden">
        <button
          type="button"
          aria-label={label}
          aria-expanded={open}
          onClick={() => setOpenAt(open ? null : pathname)}
          className="hover:bg-accent grid size-11 place-items-center rounded-xl"
        >
          <Menu className="size-5" />
        </button>
        <span className="me-auto text-sm">{brand}</span>
        {bar}
      </header>
      {open && (
        <div
          className="fixed inset-0 z-30 bg-black/50 md:hidden"
          onClick={() => setOpenAt(null)}
          aria-hidden
        />
      )}
      <aside
        className={cn(
          "sidebar-rail text-sidebar-foreground fixed inset-y-0 start-0 z-40 w-68 shrink-0 p-3 transition-transform md:sticky md:top-0 md:h-dvh md:transition-none print:hidden",
          // Slide off-screen only on phones; on desktop the sidebar is always in place (both directions).
          !open && "max-md:-translate-x-full max-md:rtl:translate-x-full",
        )}
      >
        <GlassPanel
          className="sidebar-panel glass-still h-full"
          inner="flex flex-col gap-5 p-3"
        >
          {children}
        </GlassPanel>
      </aside>
    </>
  );
}
