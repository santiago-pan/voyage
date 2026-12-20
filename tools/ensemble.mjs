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
  // Changing interpretation must follow the same passage and leave the piano alone.
  await page.goto(base + "?journey=the-light-you-left-on&mode=score");
  await page.locator(".keys rect").first().waitFor({ state: "attached" });
  const audio = page.locator("audio").first();
  const playerName = async () => (await label.innerText()).split(" · ")[1];
  const members = [...pianists.values()];
  const first = await playerName();
  const [second, third] = members.filter((n) => n !== first);
  const preference = () =>
    page.evaluate(() => localStorage.getItem("voyage:favoritePianist"));
  const waitForTake = async (name) => {
    await page.waitForFunction(
      (name) =>
        document.querySelector(".pianist").textContent.includes(name) &&
        document.querySelectorAll("audio").length === 1,
      name,
      { timeout: 8000 },
    );
    const prefix = [...pianists].find(([, v]) => name === v)[0];
    const id = await page.evaluate(() =>
      new URL(location.href).searchParams.get("journey"),
    );
    assert((await source()).endsWith("/piano/" + prefix + id + ".flac"));
  };
  if (!(await audio.evaluate((m) => m.paused))) await button("Pause").click();
  await button("Concert").click();
  await page.getByLabel("Playback speed").selectOption("1.25");
  await audio.evaluate((m) => (m.currentTime = 94.35));
  await page.waitForFunction(() => !document.querySelector("audio").seeking);
  await label.click();
  assert.equal(
    await button("Surprise me").getAttribute("aria-pressed"),
    "true",
  );
  await button(second).click();
  await button("Play this piece").click();
  await waitForTake(second);
  const pos = await audio.evaluate((m) => [
    m.paused,
    m.currentTime,
    m.playbackRate,
  ]);
  assert(pos[0] && Math.abs(pos[1] - 94.35) < 0.14 && pos[2] === 1.25);
  assert.equal(await preference(), null);
  await button("Close profile").click();
  await button("Play").click();
  await page.waitForFunction(
    () => document.querySelector("audio").currentTime > 94.65,
  );
  await label.click();
  await button(third).click();
  const start = await audio.evaluate((m) => [m.currentTime, performance.now()]);
  await button("Make my favorite").click();
  await waitForTake(third);
  const end = await audio.evaluate((m) => [
    m.currentTime,
    performance.now(),
    m.paused,
    m.playbackRate,
    m.volume,
  ]);
  assert(!end[2] && end[3] === 1.25 && end[4] === 0.8);
  assert(Math.abs(end[0] - start[0] - (end[1] - start[1]) * 0.00125) < 0.35);
  assert.equal(
    await preference(),
    [...pianists].find(([, v]) => v === third)[0].slice(0, -1) || "adrian",
  );
  await button("Close profile").click();
  assert.equal(await button("Concert").getAttribute("aria-pressed"), "true");
  await button("Next").click();
  await waitForTake(third);
  await page.reload();
  await waitForTake(third);
  await label.click();
  await button(second).click();
  await button("Play this piece").click();
  await waitForTake(second);
  await button("Close profile").click();
  await button("Next").click();
  await waitForTake(third);
  await label.click();
  await button("Surprise me").click();
  await page.waitForFunction(
    () => !localStorage.getItem("voyage:favoritePianist"),
    null,
    { timeout: 8000 },
  );
  assert.notEqual(await playerName(), third);
  await button("Close profile").click();
  // If both encodings fail, leave the original take and preference intact.
  await label.click();
  const prior = await source();
  const oldName = await playerName();
  const alternative = members.find((n) => n !== oldName);
  await button(alternative).click();
  const unavailable = "**/*.{flac,m4a}";
  await page.route(unavailable, (route) => route.abort());
  await button("Make my favorite").click();
  await page
    .getByText("Couldn’t switch pianists. Please try again.")
    .waitFor({ timeout: 8000 });
  assert.equal(await source(), prior);
  assert.equal(await preference(), null);
  assert.equal(await playerName(), oldName);
  await page.unroute(unavailable);
  await button("Close profile").click();
  await page.route("**/*.flac", (route) => route.abort());
  await page.goto(base + "?journey=clair-de-lune");
  await page.waitForFunction(() =>
    document.querySelector("audio")?.src.endsWith(".m4a"),
  );
  const name = await label.innerText();
  const prefix = [...pianists].find(([, v]) => name.endsWith(v))[0];
  assert((await source()).endsWith(`/audio/${prefix}clair-de-lune.m4a`));
  await label.click();
  const other = members.find((n) => !name.endsWith(n));
  await button(other).click();
  await button("Play this piece").click();
  await page.waitForFunction(
    (n) => document.querySelector(".pianist").textContent.includes(n),
    other,
    { timeout: 8000 },
  );
  assert((await source()).endsWith(".m4a"));
  await button("Close profile").click();
  await page.goto(base + "?film=moonlight-sonata-planetary");
  await page.locator("video").waitFor();
  assert.equal(await label.count(), 0);
  assert.deepEqual(errors, []);
  console.log(
    "Verified profiles, mid-song pianist changes, favorites, Surprise me, recovery, queue, piano sounds, fallback and Cinema.",
  );
} finally {
  await browser.close();
}
