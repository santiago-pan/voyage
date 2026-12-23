import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--mute-audio"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1250, height: 800 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(18000);
  const url = process.env.VOYAGE_URL || "http://127.0.0.1:5187/";
  await page.goto(url + "?page=originals");
  await page.locator(".card").first().waitFor();
  assert.equal(await page.locator(".card").count(), 10);
  await page.waitForFunction(() =>
    [...document.images].every((i) => i.naturalWidth),
  );
  await page.screenshot({ path: "/tmp/originals-home.png" });
  for (const [id, t] of [
    ["perihelion", 145],
    ["the-light-you-left-on", 127],
    ["the-shape-of-absence", 99],
    ["where-the-river-meets-the-sky", 150],
    ["until-the-sun-touches-the-sea", 200],
    ["the-space-between-heartbeats", 138],
    ["a-billion-years-to-reach-you", 150],
    ["after-the-last-light", 230],
    ["you-were-here-before-me", 126],
  ]) {
    await page.locator('a.card[href*="' + id + '"]').click();
    await page.waitForFunction(
      () =>
        document.querySelector("audio")?.currentTime > 0.18 &&
        document.querySelector("canvas")?.width > 300,
    );
    await page.locator("audio").evaluate((m, t) => (m.currentTime = t), t);
    await page.waitForTimeout(720);
    assert.equal(await page.locator(".stage output").count(), 0);
    await page.screenshot({ path: "/tmp/" + id + ".png" });
    await page.getByRole("button", { name: "Score", exact: true }).click();
    await page.locator(".keys rect").first().waitFor();
    assert.ok((await page.locator(".keys rect").count()) > 80);
    console.log(
      page.url(),
      await page.locator("audio").evaluate((m) => [m.currentTime, m.duration]),
    );
    await page.getByRole("button", { name: "Close player" }).click();
    await page.waitForURL(/page=originals/);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
