import { expect, test } from "@playwright/test";

// Security scan (2026-11-23): opening a notification never sends the browser to another site,
// even with a crafted locale in the address.
test("a crafted notification link stays on this site", async ({ request }) => {
  for (const path of [
    "/%2F%2Fexample.com/notifications/x",
    "/%2F%2Fexample.com/notifications/00000000-0000-4000-8000-000000000000",
  ]) {
    const res = await request.get(path, { maxRedirects: 0 });
    const location = res.headers()["location"] ?? "";
    expect(location).not.toContain("example.com");
  }
});
