import { readFile, writeFile, mkdir } from "node:fs/promises";
import assert from "node:assert/strict";
import vm from "node:vm";
const base = "https://voyage.pancarneiro.com/";
const catalog = JSON.parse(await readFile("src/catalog.json", "utf8"));
const template = await readFile("dist/index.html", "utf8");
const escape = (value) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
const defaults = /<meta\s+name="description"[^>]*>\s*<title>[^<]*<\/title>/;
assert.match(template, defaults);
const routes = {};
await mkdir("dist/journeys", { recursive: true });
for (const item of [null, ...catalog]) {
  const id = item?.id ?? "voyage";
  assert.match(id, /^[a-z0-9-]+$/);
  const image = "share/" + id + ".jpg";
  const bytes = await readFile("dist/" + image);
  assert(bytes.length < 5_000_000 && bytes.readUInt16BE() === 0xffd8, image);
  const title = item
    ? item.title + " — " + item.composer + " | Voyage"
    : "Voyage — An immersive journey through classical piano";
  const desc = item
    ? "Follow every note of " +
      item.title +
      " through the stars. Choose Intimate, Classic or Concert piano."
    : "Experience " +
      catalog.length +
      " piano pieces as a journey through space. Every star is a note. Every movement follows the music.";
  const alt = item
    ? item.title +
      " · " +
      item.composer +
      " — glowing notes above a piano keyboard in Voyage."
    : "Voyage · Fly through the music. A trail of glowing notes winds between planets above a piano keyboard.";
  if (item) routes[id] = true;
  for (const score of item ? [false, true] : [false]) {
    const url =
      base + (item ? "?journey=" + id + (score ? "&mode=score" : "") : "");
    const meta = {
      "og:type": "website",
      "og:site_name": "Voyage",
      "og:title": title,
      "og:description": desc,
      "og:url": url,
      "og:image": base + image,
      "og:image:type": "image/jpeg",
      "og:image:width": "1200",
      "og:image:height": "627",
      "og:image:alt": alt,
      "twitter:card": "summary_large_image",
      "twitter:title": title,
      "twitter:description": desc,
      "twitter:image": base + image,
      "twitter:image:alt": alt,
    };
    const tags = Object.entries(meta).map(
      ([k, v]) =>
        `<meta ${k.startsWith("og:") ? "property" : "name"}="${k}" content="${escape(v)}" />`,
    );
    const head = [
      `<title>${escape(title)}</title>`,
      `<meta name="description" content="${escape(desc)}" />`,
      ...tags,
    ].join("\n    ");
    const file = item
      ? "journeys/" + id + (score ? ".score" : "") + ".html"
      : "index.html";
    await writeFile(
      "dist/" + file,
      template.replace(defaults, () => head),
    );
  }
}
// CloudFront runs this before cache lookup. The browser keeps its query string.
const code = `function handler(event) {
 var request = event.request;
 if (request.uri !== '/' && request.uri !== '/index.html') return request;
 var q = request.querystring;
 var id = q.journey && q.journey.value;
 var journeys = ${JSON.stringify(routes)};
 if (journeys[id] === true) {
   var score = q.mode && q.mode.value === 'score';
   request.uri = '/journeys/' + id + (score ? '.score' : '') + '.html';
 }
 return request;
}`;
const route = vm.runInNewContext(code + ";handler");
function check(uri, journey, mode, expected) {
  const querystring = {};
  if (journey) querystring.journey = { value: journey };
  if (mode) querystring.mode = { value: mode };
  assert.equal(route({ request: { uri, querystring } }).uri, expected);
}
for (const { id } of catalog) {
  check("/", id, null, "/journeys/" + id + ".html");
  check("/index.html", id, "score", "/journeys/" + id + ".score.html");
}
check("/", null, null, "/");
check("/", "unknown", null, "/");
check("/assets/app.js", catalog[0].id, null, "/assets/app.js");
await writeFile("dist/share-router.js", code);
console.log("Prepared homepage and", catalog.length, "journeys in both modes.");
