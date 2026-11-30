import { expect, test, type Page } from "@playwright/test";

// Month report, audit log and recurring tasks. People and data come from supabase/seed.sql
// (local CI database only). These tests touch only data that e2e/app.spec.ts does not check:
// the name of limited@test.local and the repeat of the sensitive "Secret Task".
const PASSWORD = "Test-Only-Password-1";
const LIMITED = "a0000000-0000-4000-8000-000000000003";
const TASK_ONE = "d0000000-0000-4000-8000-000000000001";
const SECRET_TASK = "d0000000-0000-4000-8000-000000000003";

async function signIn(page: Page, email: string) {
  await page.goto("/ar/login");
  await page.locator("input[name=email]").fill(email);
  await page.locator("input[name=password]").fill(PASSWORD);
  await page.locator("button[type=submit]").click();
  await page.waitForURL(/\/ar$/);
}

test("the owner downloads the month report as a CSV file", async ({ page }) => {
  await signIn(page, "owner@test.local");
  await page.goto("/ar/attendance");
  await expect(page.getByRole("button", { name: "تقرير الشهر" })).toBeVisible();

  const res = await page.request.get("/ar/attendance/report");
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("text/csv");
  const body = await res.body();
  // UTF-8 byte order mark, so Excel shows the Arabic.
  expect([...body.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
  const csv = body.toString("utf8").slice(1);
  expect(csv.startsWith("الاسم,")).toBe(true);
  expect(csv).toContain("Test Employee 1");
  expect(csv).toContain("owner@test.local");
});

test("the report for one person lists each day with check-in and check-out", async ({
  page,
}) => {
  await signIn(page, "owner@test.local");
  // emp1 has a day yesterday in the seed (the database's UTC date); ask for that day's month.
  const day = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
  const res = await page.request.get(
    `/ar/attendance/report?month=${day.slice(0, 7)}&person=a0000000-0000-4000-8000-000000000004`,
  );
  expect(res.status()).toBe(200);
  const csv = (await res.body()).toString("utf8").slice(1);
  expect(csv).toContain("Test Employee 1");
  expect(csv).not.toContain("owner@test.local");
  expect(csv).toContain("التاريخ,الحالة,حضور,انصراف");
  expect(csv).toContain(day);
});

test("an owner opens one person's days on Attendance", async ({ page }) => {
  // The seed's day for emp1 is yesterday (the database's UTC date).
  const month = new Date(Date.now() - 864e5).toISOString().slice(0, 7);
  await signIn(page, "owner@test.local");
  await page.goto(`/ar/attendance?month=${month}`);
  await page.getByRole("link", { name: "Test Employee 1" }).first().click();
  await expect(
    page.getByRole("heading", { name: "Test Employee 1 · الشهر ده" }),
  ).toBeVisible();
  await expect(page.getByRole("columnheader", { name: "حضور" })).toBeVisible();
  await expect(page.getByRole("link", { name: "← كل الناس" })).toBeVisible();
});

test("an employee asking for someone's days still sees only their own month", async ({
  page,
}) => {
  // emp1, not emp2: e2e/app.spec.ts gives emp2 a temporary password.
  const owner = "a0000000-0000-4000-8000-000000000001";
  await signIn(page, "emp1@test.local");
  await page.goto(`/ar/attendance?person=${owner}`);
  await expect(page.getByRole("heading", { name: "شهري" })).toBeVisible();
});

test("an employee gets neither the report link nor the report", async ({
  page,
}) => {
  await signIn(page, "emp1@test.local");
  await page.goto("/ar/attendance");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("button", { name: "تقرير الشهر" })).toHaveCount(
    0,
  );

  const res = await page.request.get("/ar/attendance/report");
  expect(res.status()).toBe(403);
});

test("renaming a person shows up in the owners' log", async ({ page }) => {
  await signIn(page, "owner@test.local");
  await page.goto("/ar/settings");
  const id = page.locator(`input[name=id][value="${LIMITED}"]`).first();
  const row = page.locator("li", { has: id });
  await row.locator(":scope > details > summary").click();
  const form = row.locator("form", {
    has: page.locator("input[name=full_name]"),
  });
  await form.locator("input[name=full_name]").fill("Limited Renamed");
  await form.locator("button[type=submit]").click();
  await expect(row.locator("p").first()).toContainText("Limited Renamed");

  await page.getByRole("link", { name: "السجل", exact: true }).click();
  await expect(page).toHaveURL(/\/ar\/settings\?section=log$/);
  await expect(
    page.getByRole("heading", { name: "السجل", exact: true }),
  ).toBeVisible();
  const entry = page.locator("main li", { hasText: "Limited Renamed" }).first();
  await expect(entry).toContainText("Test Owner");
  await expect(entry).toContainText("غيّر اسم");
  await expect(entry).toContainText("Test Limited");
});

test("an admin cannot open the log", async ({ page }) => {
  await signIn(page, "admin@test.local");
  await page.goto("/ar/settings?section=log");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "السجل", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: "السجل", exact: true }),
  ).toHaveCount(0);
  await expect(page.locator("main")).not.toContainText("غيّر اسم");
});

test("the owner makes a task repeat every month", async ({ page }) => {
  await signIn(page, "owner@test.local");
  await page.goto(`/ar/tasks/${SECRET_TASK}/edit`);
  const form = page.locator("main form", {
    has: page.locator("select[name=repeat]"),
  });
  await form.locator("select[name=repeat]").selectOption("monthly");
  await form.locator("button[type=submit]").click();
  await page.waitForURL(new RegExp(`/ar/tasks/${SECRET_TASK}$`));

  const repeat = page
    .locator("dt", { hasText: "التكرار" })
    .locator("xpath=following-sibling::dd[1]");
  await expect(repeat).toContainText("كل شهر · النسخة الجاية");
});

test("an employee cannot open the task form with the repeat field", async ({
  page,
}) => {
  // emp1, not emp2: app.spec.ts gives emp2 a temporary password.
  await signIn(page, "emp1@test.local");
  await page.goto(`/ar/tasks/${TASK_ONE}/edit`);
  await expect(page).toHaveURL(/\/ar\/tasks$/);
  await expect(page.locator("select[name=repeat]")).toHaveCount(0);
});
