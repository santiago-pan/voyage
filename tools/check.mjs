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
    viewport: { width: 1440, height: 940 },
  });
  page.setDefaultTimeout(5200);
  const errors = [];
  page.on("pageerror", (e) => {
    errors.push(e.message);
    if (errors.length < 4) console.log(e.stack);
  });
  page.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 120));
  });
  await page.goto("http://127.0.0.1:5187/");
  const wait = (ms) => page.waitForTimeout(ms);
  const shot = async (n) => {
    await wait(800);
    await page.screenshot({ path: "/tmp/voy-" + n + ".png" });
  };
  const button = (name) => page.getByRole("button", { name, exact: true });
  await shot("desktop");
  await page.setViewportSize({ width: 390, height: 844 });
  await shot("phone");
  await page.getByRole("link", { name: "Play journey", exact: true }).click();
  await page.waitForFunction(
    () => document.querySelector("audio")?.currentTime > 0.25,
  );
  await button("Score").click();
  await shot("score");
  console.log("keys", await page.locator(".keys rect").count());
  await button("Pause").click();
  await button("Play").click();
  await button("Next").click();
  await wait(800);
  await button("Close player").click();
  await page.getByRole("link", { name: "Cinema", exact: true }).click();
  await page.locator(".card").first().click();
  await page.waitForFunction(
    () => document.querySelector("video")?.currentTime > 0.25,
  );
  await page.setViewportSize({ width: 1280, height: 800 });
  await shot("film");
  await button("Close player").click();
  await page.getByRole("link", { name: "Search", exact: true }).click();
  await page.locator("input").fill("chopin");
  assert.deepEqual(
    (await page.locator("article strong").allTextContents()).sort(),
    // Cinema films appear under their scene. Deep Sky plays a Chopin nocturne.
    catalog
      .filter((item) => item.composer === "Frédéric Chopin")
      .map((item) => item.title)
      .concat("Deep Sky")
      .sort(),
  );
  await page.locator(".save").first().click();
  await page.getByRole("link", { name: "Saved", exact: true }).click();
  assert.equal(await page.locator("article").count(), 1);
  assert.equal(errors.length, 0);
} finally {
  await browser.close();
}
