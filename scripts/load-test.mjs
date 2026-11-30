// Load test: many people opening the signed-in pages at once, against the CI
// stack only (a local Supabase built from supabase/seed.sql and `next start`), never the live site.
// Run by .github/workflows/load.yml. Each virtual person signs in as one of the seed accounts, has
// its own browser (device cookie) and opens the main pages in a loop; the script prints how fast
// they answered and fails when more than 1 % of the requests fail.
//
// Env: BASE (default http://127.0.0.1:3000), NEXT_PUBLIC_SUPABASE_URL,
// NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, USERS (virtual people, default 50), DURATION in seconds (default 60),
// PAUSE: seconds each person waits between pages, as "min-max" (default 0: nonstop, a stress test;
// "3-5" is closer to people actually reading a page).
import { randomBytes } from "node:crypto";
import { createServerClient } from "@supabase/ssr";

const BASE = process.env.BASE ?? "http://127.0.0.1:3000";
const USERS = Number(process.env.USERS ?? 50);
const SECONDS = Number(process.env.DURATION ?? 60);
const [PAUSE_MIN, PAUSE_MAX = PAUSE_MIN] = (process.env.PAUSE || "0")
  .split("-")
  .map(Number);
const pause = () =>
  new Promise((done) =>
    setTimeout(
      done,
      (PAUSE_MIN + Math.random() * (PAUSE_MAX - PAUSE_MIN)) * 1000,
    ),
  );
// Seed accounts and their test-only password (supabase/seed.sql).
const ACCOUNTS = ["owner", "admin", "limited", "emp1", "emp2"].map(
  (n) => `${n}@test.local`,
);
const PASSWORD = "Test-Only-Password-1";
const PAGES = ["/ar", "/ar/tasks", "/ar/attendance", "/ar/projects"];

/** Signs one account in the way the site does and returns its session cookies as a header. */
async function sessionCookies(email) {
  let jar = [];
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll: () => jar,
        setAll: (cookies) => {
          jar = cookies.filter((c) => c.value);
        },
      },
    },
  );
  const { error } = await supabase.auth.signInWithPassword({
    email,
    password: PASSWORD,
  });
  if (error) throw new Error(`${email}: ${error.message}`);
  return jar.map((c) => `${c.name}=${c.value}`).join("; ");
}

const sessions = await Promise.all(ACCOUNTS.map(sessionCookies));
const results = []; // { page, ms, status }
const until = Date.now() + SECONDS * 1000;

async function person(i) {
  // Its own browser: a device key of its own (migration device_limit; the CI seed allows many).
  const cookie = `${sessions[i % sessions.length]}; ashworks_device=${randomBytes(32).toString("hex")}`;
  while (Date.now() < until) {
    for (const page of PAGES) {
      const start = performance.now();
      let status = 0;
      try {
        const res = await fetch(BASE + page, {
          headers: { cookie },
          redirect: "manual",
        });
        await res.arrayBuffer();
        status = res.status;
      } catch {
        status = -1;
      }
      results.push({ page, ms: performance.now() - start, status });
      if (PAUSE_MAX > 0) await pause();
    }
  }
}

console.log(
  `${USERS} people at once for ${SECONDS} s, ${PAUSE_MAX > 0 ? `${PAUSE_MIN}-${PAUSE_MAX} s between pages` : "no pause"}, pages: ${PAGES.join(", ")}`,
);
await Promise.all(Array.from({ length: USERS }, (_, i) => person(i)));

const pct = (list, p) =>
  list.length
    ? Math.round(
        [...list].sort((a, b) => a - b)[
          Math.min(list.length - 1, Math.floor((p / 100) * list.length))
        ],
      )
    : 0;
const rows = [...PAGES, "all"].map((page) => {
  const set = results.filter((r) => page === "all" || r.page === page);
  const ms = set.map((r) => r.ms);
  return {
    page,
    requests: set.length,
    failed: set.filter((r) => r.status !== 200).length,
    "median ms": pct(ms, 50),
    "p95 ms": pct(ms, 95),
    "max ms": pct(ms, 100),
  };
});
console.table(rows);
const statuses = {};
for (const r of results) statuses[r.status] = (statuses[r.status] ?? 0) + 1;
console.log("answers by status:", statuses);
console.log(`requests per second: ${(results.length / SECONDS).toFixed(1)}`);

const all = rows.at(-1);
if (all.failed > all.requests * 0.01) {
  console.error(`More than 1 % failed (${all.failed} of ${all.requests}).`);
  process.exit(1);
}
