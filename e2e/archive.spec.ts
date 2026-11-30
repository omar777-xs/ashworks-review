import { expect, test, type Page } from "@playwright/test";

// Project archive (migration project_archive): links delivered on a task, the task story, the
// project page, the month archive and a task type added from the task form. People and data come
// from supabase/seed.sql (local CI database only).
const PASSWORD = "Test-Only-Password-1";
const TASK_ONE = "d0000000-0000-4000-8000-000000000001";
const PROJECT_ONE = "b0000000-0000-4000-8000-000000000001";
const LABEL = "E2E تصوير";
const URL = "https://drive.google.com/e2e-archive";

async function signIn(page: Page, email: string) {
  await page.goto("/ar/login");
  await page.locator("input[name=email]").fill(email);
  await page.locator("input[name=password]").fill(PASSWORD);
  await page.locator("button[type=submit]").click();
  await page.waitForURL(/\/ar$/);
}

test("an assignee delivers a named link; it shows in the story, the project page and the month archive", async ({
  page,
  browser,
}) => {
  await signIn(page, "emp1@test.local");
  await page.goto(`/ar/tasks/${TASK_ONE}`);
  const links = page.locator("#links");
  await links.locator("summary").click();
  await links.locator("input[name=label]").fill(LABEL);
  await links.locator("input[name=url]").fill(URL);
  await links.getByRole("button", { name: "حفظ" }).click();
  await expect(links.getByRole("link", { name: URL })).toBeVisible();
  // The story names the link.
  await expect(page.locator("main")).toContainText(`لينك «${LABEL}»`);

  const owner = await browser.newPage();
  await signIn(owner, "owner@test.local");
  await owner.goto(`/ar/projects/${PROJECT_ONE}`);
  await expect(owner.getByRole("heading", { level: 1 })).toContainText(
    "Project One",
  );
  await expect(owner.getByRole("link", { name: LABEL })).toBeVisible();

  // Seed projects start today, so this month's archive lists Project One.
  const month = new Date()
    .toLocaleDateString("en-CA", { timeZone: "Africa/Cairo" })
    .slice(0, 7);
  await owner.goto(`/ar/projects?month=${month}`);
  await expect(owner.locator("main")).toContainText("Project One");
  await owner.close();
});

test("a manager adds a task type with its points from the task form", async ({
  page,
}) => {
  await signIn(page, "owner@test.local");
  await page.goto("/ar/tasks/new");
  await page.getByRole("button", { name: "نوع جديد" }).click();
  await page.getByLabel("اسم النوع").fill("E2E نوع");
  await page.getByLabel("النقط").fill("2");
  await page.getByRole("button", { name: "ضيف" }).click();
  await expect(page.locator("#task_type_id option:checked")).toContainText(
    "E2E نوع",
  );
});
