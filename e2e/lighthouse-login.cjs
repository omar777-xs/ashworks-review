// Runs before Lighthouse measures each page: signs in as the seed owner once,
// so the dashboard and tasks are measured as a signed-in person sees them.
module.exports = async (browser, context) => {
  if (context.url.endsWith("/login")) return;
  const page = await browser.newPage();
  await page.goto("http://127.0.0.1:3000/ar");
  if (page.url().includes("/login")) {
    await page.type("input[name=email]", "owner@test.local");
    await page.type("input[name=password]", "Test-Only-Password-1");
    // The sign-in page opens under a sheet that burns away (login/intro.tsx); a click before it is
    // gone would land on the sheet.
    await page.waitForSelector(".burn-sheet", { hidden: true, timeout: 15000 });
    await Promise.all([
      page.waitForNavigation(),
      page.click("button[type=submit]"),
    ]);
  }
  await page.close();
};
