import { NextResponse, type NextRequest } from "next/server";
import { getTranslations } from "next-intl/server";
import { getAccess } from "@/lib/access";
import { ok } from "@/lib/db";
import { createClient } from "@/lib/supabase/server";
import {
  STATUSES,
  cairoInstant,
  isMonth,
  monthRange,
  time,
  today,
} from "../constants";
import { UUID } from "../../tasks/constants";

/** One CSV cell: quoted when needed; text is never read by Excel as a formula (numbers stay numbers). */
const cell = (v: string | number) => {
  let s = String(v);
  if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
};

/**
 * Owners only: the month per person (attendance by status, excused days, days still waiting,
 * deductions, points) as a CSV file that Excel opens directly (UTF-8 with a BOM, so Arabic shows).
 * With ?person=<id>: only that person, then each day with its check-in and check-out times.
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ locale: string }> },
) {
  const [{ locale }, access] = await Promise.all([params, getAccess()]);
  if (access?.role !== "owner")
    return new NextResponse("Forbidden", { status: 403 });

  const asked = req.nextUrl.searchParams.get("month");
  const month = isMonth(asked) ? asked : today().slice(0, 7);
  const { from, to } = monthRange(month);
  const askedPerson = req.nextUrl.searchParams.get("person") ?? "";
  const person = UUID.test(askedPerson) ? askedPerson : null;
  const supabase = await createClient();
  const [t, people, att, ded, pts] = await Promise.all([
    getTranslations({ locale, namespace: "Attendance" }),
    supabase
      .from("profiles")
      .select("id, full_name, email, is_active")
      .order("full_name")
      .limit(500),
    supabase
      .from("attendance")
      .select(
        "profile_id, work_date, check_in, check_out, status, excused, approved_at",
      )
      .gte("work_date", from)
      .lt("work_date", to)
      .order("work_date")
      .limit(5000),
    supabase
      .from("deductions")
      .select("profile_id, amount")
      .gte("work_date", from)
      .lt("work_date", to)
      .limit(2000),
    supabase
      .from("score_events")
      .select("profile_id, points")
      .gte("created_at", cairoInstant(from, "00:00"))
      .lt("created_at", cairoInstant(to, "00:00"))
      .limit(10000),
  ]);

  type Totals = Record<string, number>;
  const byPerson = new Map<string, Totals>();
  const add = (id: string, key: string, n = 1) => {
    const row = byPerson.get(id) ?? {};
    row[key] = (row[key] ?? 0) + n;
    byPerson.set(id, row);
  };
  const days = ok(att).data ?? [];
  for (const a of days) {
    add(a.profile_id, a.status);
    if (a.excused) add(a.profile_id, "excused");
    if (!a.approved_at) add(a.profile_id, "waiting");
  }
  for (const d of ok(ded).data ?? [])
    add(d.profile_id, "deductions", Number(d.amount));
  for (const p of ok(pts).data ?? [])
    add(p.profile_id, "points", Number(p.points));

  const head = [
    t("report.name"),
    t("report.email"),
    ...STATUSES.map((s) => t(`statuses.${s}`)),
    t("excused"),
    t("waiting"),
    t("deductions"),
    t("report.points"),
  ];
  // Everyone active, plus anyone who left but still has something this month.
  const lines = (ok(people).data ?? [])
    .filter((p) =>
      person ? p.id === person : p.is_active || byPerson.has(p.id),
    )
    .map((p) => {
      const r = byPerson.get(p.id) ?? {};
      const round = (n = 0) => Math.round(n * 100) / 100;
      return [
        p.full_name || "—",
        p.email ?? "",
        ...STATUSES.map((s) => r[s] ?? 0),
        r.excused ?? 0,
        r.waiting ?? 0,
        round(r.deductions),
        round(r.points),
      ];
    });
  const table: (string | number)[][] = [head, ...lines];
  if (person) {
    // A blank line, then one row per day.
    table.push(
      [],
      [t("date"), t("status"), t("in"), t("out"), t("excused"), t("waiting")],
      ...days
        .filter((d) => d.profile_id === person)
        .map((d) => [
          d.work_date,
          t(`statuses.${d.status}`),
          time(d.check_in, locale),
          time(d.check_out, locale),
          d.excused ? t("report.yes") : "",
          d.approved_at ? "" : t("report.yes"),
        ]),
    );
  }
  const csv = table.map((line) => line.map(cell).join(",")).join("\r\n");

  return new NextResponse(`﻿${csv}\r\n`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="ashworks-${month}${person ? "-person" : ""}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
