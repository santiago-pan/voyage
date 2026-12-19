import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--mute-audio"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(20000);
  await page.goto(process.env.VOYAGE_URL || "http://127.0.0.1:5187/");
  const button = (name) => page.getByRole("button", { name, exact: true });
  await page.locator(".card").first().click();
  await page.waitForFunction(
    () =>
      document.querySelector("audio")?.currentTime > 0 &&
      document.querySelector("canvas")?.width > 300,
  );
  await button("Pause").click();
  await page.locator("audio").evaluate((m) => {
    m.currentTime = 29.4;
  });
  await page.waitForFunction(() => !document.querySelector("audio").seeking);
  for (const mode of ["Immerse", "Score"]) {
    await button(mode).click();
    await page.waitForTimeout(500);
    assert.equal(await page.locator(".stage output").count(), 0);
    const canvas = page.locator("canvas");
    const before = await canvas.evaluate((c) => c.toDataURL());
    await page.mouse.move(70, 220);
    await page.mouse.move(1100, 480, { steps: 10 });
    await page.waitForTimeout(450);
    assert.ok(
      await canvas.evaluate((c, url) => url === c.toDataURL(), before),
      mode + " camera moved",
    );
    await page.screenshot({ path: "/tmp/voyage-" + mode + ".png" });
    console.log(mode, "camera steady at 0:29");
  }
  await button("Play").click();
  await page.waitForFunction(
    () => document.querySelector("audio").currentTime > 29.7,
  );
  await button("Close player").click();
  await page.getByRole("link", { name: "Cinema", exact: true }).click();
  await page.locator(".card").first().click();
  await page.waitForFunction(
    () => document.querySelector("video")?.currentTime > 0.15,
  );
  console.log("Film playing");
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
