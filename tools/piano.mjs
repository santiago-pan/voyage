import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const catalog = JSON.parse(
  await readFile(new URL("../src/catalog.json", import.meta.url)),
);
const base = process.env.VOYAGE_URL || "http://127.0.0.1:5187/";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--mute-audio"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1180, height: 720 },
  });
  page.setDefaultTimeout(30000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const button = (name) => page.getByRole("button", { name, exact: true });
  const sounds = page.getByRole("group", { name: "Piano sound" });
  await page.addInitScript(() => {
    const split = AudioContext.prototype.createChannelSplitter;
    const gain = AudioContext.prototype.createGain;
    AudioContext.prototype.createChannelSplitter = function (count) {
      const result = split.call(this, count);
      window.faders = [];
      window.probes = Array.from({ length: count }, (_, i) => {
        const meter = this.createAnalyser();
        result.connect(meter, i);
        return meter;
      });
      return result;
    };
    AudioContext.prototype.createGain = function () {
      const node = gain.call(this);
      window.faders.push(node);
      return node;
    };
  });
  await page.goto(base + "?page=journeys");
  await page.locator("a.card").first().click();
  const visited = new Set();
  let selected = 0;
  const labels = ["Intimate", "Classic", "Concert"];
  const recordedPairs = ["Classic", "Concert", "Intimate"];
  assert.deepEqual(await sounds.getByRole("button").allTextContents(), labels);
  for (let i = 0; i < catalog.length; i++) {
    await page.waitForFunction(() => {
      const audio = document.querySelector("audio");
      return (
        audio?.currentTime > 0 &&
        !audio.paused &&
        audio.src.endsWith(".flac") &&
        audio.src !== window.lastURL
      );
    });
    const id = await page.evaluate(() => {
      const m = document.querySelector("audio");
      window.lastURL = m.src;
      m.currentTime = m.duration * 0.37;
      return new URL(location.href).searchParams.get("journey");
    });
    assert.deepEqual(
      await page.evaluate(() => window.faders.map((node) => node.gain.value)),
      recordedPairs.map((name) => Number(name === labels[selected])),
    );
    assert(!visited.has(id));
    visited.add(id);
    assert.equal(
      await button(labels[selected]).getAttribute("aria-pressed"),
      "true",
    );
    await page.waitForFunction(() => {
      const a = document.querySelector("audio");
      if (
        a.seeking ||
        a.currentTime <= a.duration * 0.37 ||
        window.probes?.length !== 6
      )
        return false;
      const frame = new Float32Array(2048);
      return window.probes.every((probe) => {
        probe.getFloatTimeDomainData(frame);
        return frame.some((n) => Math.abs(n) > 1e-5);
      });
    });
    await page.evaluate(() => {
      const audio = document.querySelector("audio");
      window.interruptions = [];
      for (const event of ["seeking", "pause", "waiting", "loadstart"])
        audio.addEventListener(event, () => window.interruptions.push(event));
    });
    for (let j = 0; j < 3; j++) {
      selected = (selected + (i % 2 ? 2 : 1)) % 3;
      if (j === 0) await button(labels[selected]).click();
      else await page.keyboard.press(String(selected + 1));
      await page.waitForFunction(
        (k) =>
          window.faders.length === 3 &&
          window.faders.every(
            (node, index) =>
              Math.abs(node.gain.value - Number(index === k)) < 0.015,
          ),
        recordedPairs.indexOf(labels[selected]),
      );
    }
    assert.deepEqual(await page.evaluate(() => window.interruptions), []);
    console.log("Passed", id);
    if (i === 0) {
      await button("Score").click();
      await button("Pause").click();
      await page.keyboard.press("2");
      selected = 1;
      await button("Play").click();
      await page
        .locator("audio")
        .evaluate((m) => (m.currentTime = m.duration - 0.15));
    } else if (i < catalog.length - 1) await button("Next").click();
  }
  assert.deepEqual(visited, new Set(catalog.map((s) => s.id)));
  await page.reload();
  await button(labels[selected]).waitFor();
  assert.equal(
    await button(labels[selected]).getAttribute("aria-pressed"),
    "true",
  );
  await page.goto(base + "?film=clair-de-lune-deep-sky");
  await page.locator("video").waitFor();
  assert.equal(await sounds.count(), 0);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
