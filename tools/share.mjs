import { readFile, writeFile, mkdir } from "node:fs/promises";
import assert from "node:assert/strict";
import vm from "node:vm";
import { films, filmAliases } from "./films.mjs";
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
// Each Cinema film gets its own preview: a title and line about the feeling of the film.
await mkdir("dist/cinema", { recursive: true });
const filmRoutes = {};
for (const film of films) {
  const image = "share/film-" + film.slug + ".jpg";
  const bytes = await readFile("dist/" + image);
  assert(bytes.length < 5_000_000 && bytes.readUInt16BE() === 0xffd8, image);
  const alt = film.scene + " · " + film.line + ". " + film.song + " in Voyage.";
  const meta = {
    "og:type": "video.other",
    "og:site_name": "Voyage",
    "og:title": film.title,
    "og:description": film.description,
    "og:url": base + "?film=" + film.slug,
    "og:image": base + image,
    "og:image:type": "image/jpeg",
    "og:image:width": "1200",
    "og:image:height": "627",
    "og:image:alt": alt,
    "twitter:card": "summary_large_image",
    "twitter:title": film.title,
    "twitter:description": film.description,
    "twitter:image": base + image,
    "twitter:image:alt": alt,
  };
  const tags = Object.entries(meta).map(
    ([k, v]) =>
      `<meta ${k.startsWith("og:") ? "property" : "name"}="${k}" content="${escape(v)}" />`,
  );
  const head = [
    `<title>${escape(film.scene + " · Voyage")}</title>`,
    `<meta name="description" content="${escape(film.description)}" />`,
    ...tags,
  ].join("\n    ");
  await writeFile(
    "dist/cinema/" + film.slug + ".html",
    template.replace(defaults, () => head),
  );
  filmRoutes[film.slug] = film.slug;
}
for (const [old, slug] of Object.entries(filmAliases)) filmRoutes[old] = slug;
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
   return request;
 }
 var films = ${JSON.stringify(filmRoutes)};
 var film = q.film && q.film.value;
 if (film && Object.prototype.hasOwnProperty.call(films, film)) request.uri = '/cinema/' + films[film] + '.html';
 return request;
}`;
const route = vm.runInNewContext(code + ";handler");
function check(uri, journey, mode, expected, film) {
  const querystring = {};
  if (journey) querystring.journey = { value: journey };
  if (mode) querystring.mode = { value: mode };
  if (film) querystring.film = { value: film };
  assert.equal(route({ request: { uri, querystring } }).uri, expected);
}
for (const { id } of catalog) {
  check("/", id, null, "/journeys/" + id + ".html");
  check("/index.html", id, "score", "/journeys/" + id + ".score.html");
}
for (const [film, slug] of Object.entries(filmRoutes)) {
  check("/", null, null, "/cinema/" + slug + ".html", film);
  check("/index.html", null, null, "/cinema/" + slug + ".html", film);
}
check("/", null, null, "/", "unknown");
check("/", null, null, "/", "constructor");
check("/", null, null, "/");
check("/", "unknown", null, "/");
check("/assets/app.js", catalog[0].id, null, "/assets/app.js");
await writeFile("dist/share-router.js", code);
// Search engines find each journey and film here. Score mode and earlier film
// links open the same pieces, so they stay out.
const pages = [
  "",
  ...catalog.map(({ id }) => "?journey=" + id),
  ...films.map(({ slug }) => "?film=" + slug),
];
await writeFile(
  "dist/sitemap.xml",
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.map((page) => `  <url><loc>${escape(base + page)}</loc></url>`).join("\n")}
</urlset>
`,
);
await writeFile(
  "dist/robots.txt",
  `User-agent: *
Disallow:

Sitemap: ${base}sitemap.xml
`,
);
console.log(
  "Prepared homepage,",
  catalog.length,
  "journeys in both modes and",
  films.length,
  "films.",
);
