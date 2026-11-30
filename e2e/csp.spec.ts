import { expect, test, type Page } from "@playwright/test";

// The Content-Security-Policy (src/lib/csp.ts) is report-only for now: these checks make sure the
// pages would still work once it is enforced. Every violation the browser reports fails the test.
const PASSWORD = "Test-Only-Password-1";
const TASK_ONE = "d0000000-0000-4000-8000-000000000001";

async function watchViolations(page: Page) {
  const violations: string[] = [];
  await page.exposeFunction("reportCsp", (line: string) =>
    violations.push(line),
  );
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (e) => {
      const report = (window as unknown as { reportCsp: (l: string) => void })
        .reportCsp;
      report(`${e.effectiveDirective} blocked ${e.blockedURI || "inline"}`);
    });
  });
  return violations;
}

test("pages carry the policy and break none of its rules", async ({ page }) => {
  const violations = await watchViolations(page);

  const response = await page.goto("/ar/login");
  const policy = response?.headers()["content-security-policy-report-only"];
  expect(policy).toContain("script-src 'self' 'unsafe-inline'");
  expect(policy).toContain("object-src 'none'");
  // The sign-in opening (burn worker, chrome shader) has time to load.
  await page.waitForTimeout(4000);

  await page.locator("input[name=email]").fill("owner@test.local");
  await page.locator("input[name=password]").fill(PASSWORD);
  await page.locator("button[type=submit]").click();
  await page.waitForURL(/\/ar$/);
  // A key press opens the live channel (Supabase Realtime over a websocket).
  await page.keyboard.press("Tab");
  await page.waitForTimeout(2000);

  await page.goto("/ar/tasks");
  await page.goto(`/ar/tasks/${TASK_ONE}`);
  await page.waitForTimeout(1000);

  expect(violations).toEqual([]);
});
