"use client";

import { UnreadBubble } from "./live-unread";
import {
  Bell,
  Building2,
  CalendarDays,
  CheckCheck,
  Clock,
  FolderKanban,
  LayoutDashboard,
  LifeBuoy,
  Megaphone,
  ListChecks,
  Settings,
  User,
  Users,
  type LucideIcon,
} from "lucide-react";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

const icons: Record<string, LucideIcon> = {
  dashboard: LayoutDashboard,
  tasks: ListChecks,
  projects: FolderKanban,
  teams: Users,
  clients: Building2,
  calendar: CalendarDays,
  approvals: CheckCheck,
  attendance: Clock,
  requests: LifeBuoy,
  notifications: Bell,
  announcements: Megaphone,
  settings: Settings,
  profile: User,
};

export type SidebarItem = {
  key: string;
  href: string;
  icon: string;
  ready: boolean;
  label: string;
};

export function SidebarNav({
  items,
  soon,
  unread,
}: {
  items: SidebarItem[];
  soon: string;
  unread: number;
}) {
  const pathname = usePathname();

  return (
    <nav className="flex flex-col gap-1">
      {items.map((item) => {
        const Icon = icons[item.icon] ?? LayoutDashboard;
        const active =
          item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
        const base = "flex h-11 items-center gap-3 rounded-xl px-3 text-sm";

        if (!item.ready) {
          return (
            <span
              key={item.key}
              aria-disabled="true"
              className={cn(
                base,
                "text-sidebar-foreground/40 cursor-not-allowed",
              )}
            >
              <Icon className="size-[18px] shrink-0" strokeWidth={1.75} />
              <span className="rail-label min-w-0 flex-1 truncate">
                {item.label}
              </span>
              <span className="rail-label text-[10px]">{soon}</span>
            </span>
          );
        }
        return (
          <Link
            key={item.key}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              base,
              active
                ? "bg-sidebar-accent text-sidebar-accent-foreground border-sidebar-border border font-medium shadow-sm"
                : "text-sidebar-foreground/75 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground",
            )}
          >
            <Icon className="size-[18px] shrink-0" strokeWidth={1.75} />
            <span className="rail-label min-w-0 flex-1 truncate">
              {item.label}
            </span>
            {item.key === "notifications" && (
              <UnreadBubble
                initial={unread}
                className="rail-label bg-primary text-primary-foreground rounded-full px-1.5 text-[10px]"
              />
            )}
          </Link>
        );
      })}
    </nav>
  );
}
