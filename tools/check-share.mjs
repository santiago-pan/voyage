import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { request } from "playwright";
import { films, filmAliases } from "./films.mjs";
const base = "https://voyage.pancarneiro.com/";
const catalog = JSON.parse(await readFile("src/catalog.json", "utf8"));
const client = await request.newContext({ userAgent: "LinkedInBot/1.0" });
const types = {
  jpg: /^image\/jpeg/,
  html: /^text\/html/,
  txt: /^text\/plain/,
  xml: /^(text|application)\/xml/,
};
async function check(path, file) {
  const res = await client.get(base + path);
  assert.equal(res.status(), 200, path);
  assert.match(
    res.headers()["content-type"],
    types[file.split(".").pop()],
    file,
  );
  assert(
    (await res.body()).equals(await readFile("dist/" + file)),
    path + " differs from " + file,
  );
}
try {
  const tasks = [
    ["", "index.html"],
    ["?page=quiet-classics", "index.html"],
    ["share/voyage.jpg", "share/voyage.jpg"],
    ["robots.txt", "robots.txt"],
    ["sitemap.xml", "sitemap.xml"],
  ];
  for (const { slug } of films)
    tasks.push(
      ["?film=" + slug, "cinema/" + slug + ".html"],
      ["share/film-" + slug + ".jpg", "share/film-" + slug + ".jpg"],
    );
  for (const [old, slug] of Object.entries(filmAliases))
    tasks.push(["?film=" + old, "cinema/" + slug + ".html"]);
  tasks.push(["?film=unknown", "index.html"]);
  for (const { id } of catalog)
    tasks.push(
      ["?journey=" + id, "journeys/" + id + ".html"],
      ["?journey=" + id + "&mode=score", "journeys/" + id + ".score.html"],
      ["share/" + id + ".jpg", "share/" + id + ".jpg"],
    );
  for (let i = 0; i < tasks.length; i += 6)
    await Promise.all(tasks.slice(i, i + 6).map((args) => check(...args)));
  console.log("Verified", tasks.length, "live pages, images and search files");
} finally {
  await client.dispose();
}
