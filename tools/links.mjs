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
  const page = await browser.newPage();
  const base = process.env.VOYAGE_URL || "http://127.0.0.1:5187/";
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  page.setDefaultTimeout(12000);
  const button = (name) => page.getByRole("button", { name, exact: true });
  const link = (name) => page.getByRole("link", { name, exact: true });
  const path = () => new URL(page.url()).search;
  const dialog = page.getByRole("dialog");
  await page.goto(base + "?page=journeys");
  await page.locator(".card").first().waitFor();
  const hrefs = async () =>
    page.locator(".card").evaluateAll((cards) => cards.map((c) => c.href));
  const songs = await hrefs();
  assert.equal(new Set(songs).size, catalog.length);
  await page.locator(".card").first().click();
  await button("Score").click();
  assert.equal(path(), "?journey=moonlight-sonata-1&mode=score");
  await page.waitForURL(/mode=score/);
  const score = page.url();
  await button("Next").click();
  await page.waitForURL(/journey=clair-de-lune&mode=score/);
  await page.goBack();
  await dialog.waitFor({ state: "hidden" });
  assert.equal(path(), "?page=journeys");
  await page.goForward();
  await page.locator(".keys rect").first().waitFor();
  await button("Close player").click();
  await page.waitForURL(/page=journeys/);
  await link("Search").click();
  await page.locator("input").fill("Frédéric Chopin");
  await page.waitForURL(
    (url) => url.searchParams.get("search") === "Frédéric Chopin",
  );
  const search = page.url();
  await page.reload();
  await page.locator(".card").first().waitFor();
  // His journeys and the film Deep Sky.
  assert.equal(
    await page.locator(".card").count(),
    catalog.filter((item) => item.composer === "Frédéric Chopin").length + 1,
  );
  await page.locator(".card").first().click();
  await button("Close player").click();
  await page.waitForURL(search);
  await link("Cinema").click();
  await page.waitForURL(/page=cinema/);
  const movies = await hrefs();
  assert.equal(new Set(movies).size, 8);
  assert(movies.includes(base + "?film=daybreak-passage"));
  assert(movies.includes(base + "?film=the-shoreless-sea"));
  assert(movies.includes(base + "?film=kilonova"));
  assert(movies.includes(base + "?film=infall"));
  assert(movies.includes(base + "?film=deep-sky"));
  assert(movies.includes(base + "?film=ground-in-c-minor-eclipse"));
  for (const target of [...movies, score]) {
    await page.goto(target);
    await dialog.waitFor();
    await page.reload();
    await dialog.waitFor();
    if (target === score) await page.locator(".keys rect").first().waitFor();
    else await page.locator("video").waitFor();
    if (target.endsWith("?film=daybreak-passage")) {
      assert.match(await page.locator(".now").innerText(), /Electronic mix/);
      assert.equal(await page.locator(".pianist").count(), 0);
      const src = await page.locator("video").getAttribute("src");
      assert(src.endsWith("/films/daybreak-passage.mp4"));
    }
    if (target.endsWith("?film=the-shoreless-sea")) {
      assert.match(await page.locator(".now").innerText(), /The Shoreless Sea/);
      assert.equal(await page.locator(".pianist").count(), 0);
      const src = await page.locator("video").getAttribute("src");
      assert(src.endsWith("/films/the-shoreless-sea.mp4"));
    }
    if (target.endsWith("?film=kilonova")) {
      assert.match(await page.locator(".now").innerText(), /Cinematic mix/);
      assert.equal(await page.locator(".pianist").count(), 0);
      const src = await page.locator("video").getAttribute("src");
      assert(src.endsWith("/films/kilonova.mp4"));
      // The film is shorter than the solo recording.
      assert.match(await page.locator("body").innerText(), /4:58/);
    }
    if (target.endsWith("?film=infall")) {
      assert.equal(await page.locator(".pianist").count(), 0);
      const src = await page.locator("video").getAttribute("src");
      assert(src.endsWith("/films/infall.mp4"));
      assert.match(await page.locator("body").innerText(), /7:40/);
    }
    assert.equal(page.url(), target);
    await button("Close player").click();
    await dialog.waitFor({ state: "hidden" });
    assert.equal(path(), target === score ? "?page=journeys" : "?page=cinema");
  }
  // Deep Sky plays Chopin. Its earlier Clair de Lune link opens it too.
  await page.goto(base + "?film=clair-de-lune-deep-sky");
  await dialog.waitFor();
  assert.match(await page.locator(".now").innerText(), /Nocturne[^]*Deep Sky/);
  assert(
    (await page.locator("video").getAttribute("src")).endsWith(
      "/films/deep-sky.mp4",
    ),
  );
  // The earlier Ring Pass links open The Shoreless Sea.
  for (const old of ["ring-pass", "ring-pass-ii"]) {
    await page.goto(base + "?film=until-the-sun-touches-the-sea-" + old);
    await dialog.waitFor();
    assert.match(await page.locator(".now").innerText(), /The Shoreless Sea/);
    assert(
      (await page.locator("video").getAttribute("src")).endsWith(
        "/films/the-shoreless-sea.mp4",
      ),
    );
  }
  await page.goto(base + "?page=quiet-classics");
  await page.locator(".card").first().waitFor();
  const quiet = await hrefs();
  assert.equal(new Set(quiet).size, 10);
  assert(quiet.every((url) => songs.includes(url)));
  await page.locator(".card").first().click();
  await button("Next").click();
  await page.waitForURL(quiet[1]);
  await button("Close player").click();
  await page.waitForURL(base + "?page=quiet-classics");
  await page.goto(base + "?journey=missing");
  await link("Play journey").waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "Verified library URLs, Score, films, search, refresh, history and invalid links.",
  );
} finally {
  await browser.close();
}
