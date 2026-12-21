import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const catalog = JSON.parse(
  await readFile(new URL("../src/catalog.json", import.meta.url)),
);
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--mute-audio"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1140, height: 740 },
  });
  page.setDefaultTimeout(7500);
  const errors = [];
  page.on("pageerror", (e) => {
    errors.push(e.message);
    if (errors.length < 4) console.log(e.stack);
  });
  page.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 200));
  });
  await page.goto(process.env.VOYAGE_URL || "http://127.0.0.1:5187/");
  const button = (name) => page.getByRole("button", { name, exact: true });
  await page.waitForTimeout(1000);
  await page.screenshot({ path: "/tmp/voy-list.png" });
  for (const [tab, count, tag] of [
    ["All journeys", catalog.length, "audio"],
    ["Cinema", 7, "video"],
  ]) {
    if (tag === "audio")
      await page
        .getByRole("link", { name: "View all", exact: true })
        .first()
        .click();
    else await page.getByRole("link", { name: tab, exact: true }).click();
    assert.equal(await page.locator(".card").count(), count);
    await page.locator(".card").first().click();
    if (tag === "audio") await button("Score").click();
    // The first element is playing. A second one may be loading the next track.
    const seen = new Set();
    for (let n = 0; n < count; n++) {
      await page.waitForFunction(
        ([tag, seen]) => {
          const media = document.querySelector(tag);
          return (
            media.currentTime > 0.13 &&
            !media.paused &&
            media.readyState > 1 &&
            !seen.includes(media.src) &&
            (tag === "video"
              ? media.videoWidth > 0
              : document.querySelector(".keys rect"))
          );
        },
        [tag, [...seen]],
      );
      const src = await page
        .locator(tag)
        .first()
        .evaluate((m) => m.src);
      seen.add(src);
      await page
        .locator(tag)
        .first()
        .evaluate((m) => (m.currentTime = m.duration * 0.48));
      await page.waitForTimeout(240);
      console.log(
        src.split("/").pop(),
        await page
          .locator(tag)
          .first()
          .evaluate((m) => Math.round(m.currentTime)),
        await page.locator("[role=status]").count(),
      );
      if (n === 0) {
        await page
          .locator(tag)
          .first()
          .evaluate((m) => (m.currentTime = m.duration - 0.15));
        await page.waitForTimeout(470);
      } else if (n < count - 1) await button("Next").click();
    }
    await button("Close player").click();
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
