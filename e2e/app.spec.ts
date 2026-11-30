import { expect, test, type Page } from "@playwright/test";

// People and data come from supabase/seed.sql (local CI database only).
const PASSWORD = "Test-Only-Password-1";
const CLIENT_ID = "c0000000-0000-4000-8000-000000000001";
const TASK_ONE = "d0000000-0000-4000-8000-000000000001";

async function signIn(page: Page, email: string) {
  await page.goto("/ar/login");
  await page.locator("input[name=email]").fill(email);
  await page.locator("input[name=password]").fill(PASSWORD);
  await page.locator("button[type=submit]").click();
  await page.waitForURL(/\/ar$/);
}

test("the owner signs in and sees the dashboard", async ({ page }) => {
  await signIn(page, "owner@test.local");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Test Owner",
  );
});

test("the attendance card opens every day waiting for approval", async ({
  page,
}) => {
  await signIn(page, "owner@test.local");
  await page.locator('main a[href="/ar/attendance?pending=1"]').click();
  await expect(page).toHaveURL(/\/ar\/attendance\?pending=1$/);
  await expect(page.getByRole("heading", { level: 2 }).first()).toHaveText(
    "مستنية موافقة (1)",
  );
});

test("approving a task gives the assignee its points", async ({
  browser,
  page,
}) => {
  await signIn(page, "owner@test.local");
  await page.goto(`/ar/tasks/${TASK_ONE}`);
  await page.getByRole("button", { name: "اعتماد" }).click();
  await expect(page.getByRole("button", { name: "اعتماد" })).toHaveCount(0);

  const employee = await browser.newPage();
  await signIn(employee, "emp1@test.local");
  await employee.goto("/ar/profile");
  await expect(employee.locator("main")).toContainText(/مجموع النقط\s*1\b/);
  await employee.close();
});

test("a complaint reaches the owner without the author's name", async ({
  browser,
  page,
}) => {
  await signIn(page, "emp1@test.local");
  await page.goto("/ar/requests");
  await page.locator("select[name=kind]").selectOption("complaint");
  await page.locator("main form input[name=title]").fill("E2E complaint");
  await page.locator("main form textarea[name=body]").fill("From the test.");
  await page.locator("main form button[type=submit]").click();
  await expect(page.locator("main")).toContainText("E2E complaint");

  const owner = await browser.newPage();
  await signIn(owner, "owner@test.local");
  await owner.goto("/ar/requests");
  const row = owner.locator("main a", { hasText: "E2E complaint" });
  await expect(row).toContainText("مجهول");
  await expect(row).not.toContainText("Test Employee 1");
  await owner.close();
});

test("an employee sees the client brief but not the contact details or settings", async ({
  page,
}) => {
  await signIn(page, "emp1@test.local");
  await page.goto(`/ar/clients/${CLIENT_ID}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Test Client",
  );
  await expect(page.locator("main")).not.toContainText("+20 100 000 0000");
  await expect(page.locator("main")).not.toContainText("Internal note");

  await page.goto("/ar/clients");
  await expect(page).toHaveURL(/\/ar\/projects$/);
  await page.goto("/ar/settings");
  await expect(page).not.toHaveURL(/settings/);
});

test("adding an account with a used email shows the error", async ({
  page,
}) => {
  await signIn(page, "owner@test.local");
  await page.goto("/ar/settings");
  // "Add account" opens its form in place; it is the only form with an email field.
  const add = page.locator("details", {
    has: page.locator("input[name=email]"),
  });
  await add.locator(":scope > summary").click();
  const form = add.locator("form");
  await form.locator("input[name=full_name]").fill("Duplicate");
  await form.locator("input[name=email]").fill("emp2@test.local");
  await form.locator("input[name=password]").fill("Long-Enough-1");
  await form.locator("button[type=submit]").click();
  await expect(form.getByRole("alert")).toHaveText(
    "الإيميل ده مستخدم في حساب تاني.",
  );
});

test("an owner sets a temporary password and the person signs in with it", async ({
  browser,
  page,
}) => {
  await signIn(page, "owner@test.local");
  await page.goto("/ar/settings");
  // The row of emp2: "…" opens the editor, which holds the temporary-password block.
  const emp2 = page.locator(
    'input[name=id][value="a0000000-0000-4000-8000-000000000005"]',
  );
  const row = page.locator("li", { has: emp2 });
  await row.locator(":scope > details > summary").click();
  const block = row.locator("details details", { has: emp2 });
  await block.locator("summary").click();
  await block.locator("input[name=password]").fill("Temporary-Pass-1");
  await block.locator("button[type=submit]").click();
  await expect(block.getByRole("status")).toBeVisible();

  const person = await browser.newPage();
  await person.goto("/ar/login");
  await person.locator("input[name=email]").fill("emp2@test.local");
  await person.locator("input[name=password]").fill("Temporary-Pass-1");
  await person.locator("button[type=submit]").click();
  await person.waitForURL(/\/ar$/);
  // A temporary password: the site stays closed until the person chooses their own.
  await expect(person.getByRole("heading", { level: 1 })).toHaveText(
    "أهلاً بيك في ASHWORKS",
  );
  await person.locator("input[name=current]").fill("Temporary-Pass-1");
  await person.locator("input[name=password]").fill("Own-Password-22");
  await person.locator("input[name=confirm]").fill("Own-Password-22");
  await person.getByRole("button", { name: "تغيير الباسورد" }).click();
  await expect(person.locator("main h1")).toContainText("Test Employee 2");
  await person.close();
});

test("my team shows teammates, their open tasks and no sensitive work", async ({
  page,
}) => {
  await signIn(page, "emp1@test.local");
  await page.goto("/ar/team");
  await expect(page.getByRole("heading", { level: 2 })).toHaveText("Test Team");
  const teammate = page.locator("article", { hasText: "Test Employee 2" });
  await expect(teammate).toContainText("Task Two");
  await expect(teammate).not.toContainText("Secret Task");
});
