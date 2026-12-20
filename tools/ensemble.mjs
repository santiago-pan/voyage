import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import { chromium } from "playwright";

const pianists = new Map([
  ["", "Adrian Vale"],
  ["elodie/", "Élodie Laurent"],
  ["luna/", "Luna Moretti"],
  ["viktor/", "Viktor Solberg"],
]);
const json = async (path) => JSON.parse(await readFile(path, "utf8"));
const catalog = await json("src/catalog.json");
for (const { id } of catalog) {
  const { notes } = await json(`src/tracks/${id}.json`);
  for (const prefix of pianists.keys()) {
    for (const path of [
      `piano/${prefix}${id}.flac`,
      `audio/${prefix}${id}.m4a`,
    ])
      assert((await stat("public/" + path)).size > 1024, path);
    if (!prefix) continue;
    const edits = await json(
      `src/performances/${prefix.slice(0, -1)}-${id}.json`,
    );
    assert(edits.length > 0);
    for (const [index, t, p, d, v, end] of edits) {
      assert.equal(notes[index][1], p);
      assert(
        Math.abs(t - notes[index][0]) < 0.09 &&
          d > 0 &&
          v > 0 &&
          v <= 127 &&
          end >= t,
      );
    }
  }
}

const browser = await chromium.launch({
  channel: "chrome",
  args: ["--mute-audio"],
});
try {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const base = process.env.VOYAGE_URL || "http://127.0.0.1:5187/";
  const button = (name) => page.getByRole("button", { name, exact: true });
  const label = page.locator(".now .pianist");
  const source = () => page.locator("audio").evaluate((m) => m.src);
  await page.goto(base + "?journey=moonlight-sonata-1&mode=score");
  await page.locator(".keys rect").first().waitFor({ state: "attached" });
  let last = "";
  for (let i = 0; i < 5; i++) {
    const song = await page.evaluate(() =>
      new URL(location.href).searchParams.get("journey"),
    );
    const name = await label.innerText();
    assert.notEqual(name, last);
    last = name;
    const prefix = [...pianists].find(([, v]) => name.endsWith(v))[0];
    const url = await source();
    assert(url.endsWith(`/piano/${prefix}${song}.flac`), url);
    if (i === 0) {
      if (await page.locator("audio").evaluate((m) => m.paused))
        await button("Play").click();
      await page.waitForFunction(
        () => document.querySelector("audio").currentTime > 0.1,
      );
      const before = await page.locator("audio").evaluate((m) => m.currentTime);
      await label.click();
      const profile = page.locator("dialog.profile");
      await profile.waitFor();
      assert(name.endsWith(await profile.locator("h2").innerText()));
      for (const member of pianists.values()) {
        await button(member).click();
        assert.equal(await profile.locator("h2").innerText(), member);
        await profile
          .getByRole("img", { name: "Portrait of " + member })
          .evaluate((img) => img.decode());
        assert((await profile.locator("p").innerText()).length > 80);
      }
      await page.keyboard.press("Escape");
      await profile.waitFor({ state: "hidden" });
      assert(await label.evaluate((el) => document.activeElement === el));
      assert(
        await page
          .locator("audio")
          .evaluate((m, t) => !m.paused && m.currentTime > t, before),
      );
      await page.keyboard.press("Space");
      await profile.waitFor();
      await button("Close profile").click();
      assert.equal(await source(), url);
      await button("Immerse").click();
      await button("Classic").click();
      await button("Score").click();
      await page.locator("audio").evaluate((m) => (m.currentTime = 20));
      assert.equal(await source(), url);
      assert.equal(await label.innerText(), name);
      for (const width of [320, 1440]) {
        await page.setViewportSize({ width, height: 800 });
        assert(await label.evaluate((el) => el.scrollWidth <= el.clientWidth));
        await label.click();
        await profile.waitFor();
        assert(
          await profile.evaluate((el) => el.scrollWidth <= el.clientWidth),
        );
        await button("Close profile").click();
      }
    }
    await button("Next").click();
  }
  await page.route("**/*.flac", (route) => route.abort());
  await page.goto(base + "?journey=clair-de-lune");
  await page.waitForFunction(() =>
    document.querySelector("audio")?.src.endsWith(".m4a"),
  );
  const name = await label.innerText();
  const prefix = [...pianists].find(([, v]) => name.endsWith(v))[0];
  assert((await source()).endsWith(`/audio/${prefix}clair-de-lune.m4a`));
  await page.goto(base + "?film=moonlight-sonata-planetary");
  await page.locator("video").waitFor();
  assert.equal(await label.count(), 0);
  assert.deepEqual(errors, []);
  console.log(
    "Verified ensemble assets, pianist credits, queue, piano switching, fallback and Cinema.",
  );
} finally {
  await browser.close();
}
