import type { AppRole } from "./supabase/database.types";

export type NavKey =
  | "dashboard"
  | "tasks"
  | "projects"
  | "teams"
  | "clients"
  | "calendar"
  | "approvals"
  | "attendance"
  | "requests"
  | "notifications"
  | "announcements"
  | "settings"
  | "myTasks"
  | "myTeam"
  | "myRequests"
  | "profile";

export type NavItem = {
  key: NavKey;
  href: string;
  icon: string;
  ready: boolean;
};

const staff: NavItem[] = [
  { key: "dashboard", href: "/", icon: "dashboard", ready: true },
  { key: "tasks", href: "/tasks", icon: "tasks", ready: true },
  { key: "projects", href: "/projects", icon: "projects", ready: true },
  { key: "teams", href: "/teams", icon: "teams", ready: true },
  { key: "clients", href: "/clients", icon: "clients", ready: true },
  { key: "calendar", href: "/calendar", icon: "calendar", ready: true },
  { key: "approvals", href: "/approvals", icon: "approvals", ready: true },
  { key: "attendance", href: "/attendance", icon: "attendance", ready: true },
  { key: "requests", href: "/requests", icon: "requests", ready: true },
  {
    key: "notifications",
    href: "/notifications",
    icon: "notifications",
    ready: true,
  },
  {
    key: "announcements",
    href: "/announcements",
    icon: "announcements",
    ready: true,
  },
  { key: "settings", href: "/settings", icon: "settings", ready: true },
];

const employee: NavItem[] = [
  { key: "dashboard", href: "/", icon: "dashboard", ready: true },
  { key: "myTasks", href: "/tasks", icon: "tasks", ready: true },
  { key: "calendar", href: "/calendar", icon: "calendar", ready: true },
  { key: "attendance", href: "/attendance", icon: "attendance", ready: true },
  { key: "myTeam", href: "/team", icon: "teams", ready: true },
  { key: "myRequests", href: "/requests", icon: "requests", ready: true },
  { key: "projects", href: "/projects", icon: "projects", ready: true },
  {
    key: "notifications",
    href: "/notifications",
    icon: "notifications",
    ready: true,
  },
  {
    key: "announcements",
    href: "/announcements",
    icon: "announcements",
    ready: true,
  },
  { key: "profile", href: "/profile", icon: "profile", ready: true },
];

export const navFor = (role: AppRole): NavItem[] =>
  role === "employee" ? employee : staff;
