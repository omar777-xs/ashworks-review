import { expect, test, type Page } from "@playwright/test";

// Profile photos (migration first_login_avatars) on the local CI database and storage only.
// emp2 is left alone: app.spec.ts gives emp2 a temporary password.
const PASSWORD = "Test-Only-Password-1";
// A tiny valid PNG: the browser crops and shrinks it to 512 px WebP before upload.
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

async function signIn(page: Page, email: string) {
  await page.goto("/ar/login");
  await page.locator("input[name=email]").fill(email);
  await page.locator("input[name=password]").fill(PASSWORD);
  await page.locator("button[type=submit]").click();
  await page.waitForURL(/\/ar$/);
}

test("a person uploads, opens and removes their profile photo", async ({
  page,
  request,
}) => {
  await signIn(page, "emp1@test.local");
  await page.goto("/ar/profile");
  // The file input reacts only once the page has hydrated; picking a file earlier is lost.
  await page.waitForLoadState("networkidle");

  await page
    .locator("input[type=file]")
    .setInputFiles({ name: "me.png", mimeType: "image/png", buffer: PNG });

  // The sidebar and the profile header now show the photo instead of the initial.
  const photo = page.locator('img[src*="/storage/v1/object/public/avatars/"]');
  await expect(photo.first()).toBeVisible({ timeout: 15_000 });
  const src = await photo.first().getAttribute("src");
  expect(src).toMatch(/\/avatars\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.(webp|jpg)$/);
  const file = await request.get(src!);
  expect(file.status()).toBe(200);

  // Tapping the profile photo opens it larger, like WhatsApp.
  await page.getByRole("button", { name: "افتح صورتي" }).click();
  await expect(page.locator("#my-photo img")).toBeVisible();
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "شيل الصورة" }).click();
  await expect(photo).toHaveCount(0);
});
