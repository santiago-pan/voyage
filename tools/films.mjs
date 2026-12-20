// Cinema films for link previews: the share copy in src/film-share.json, checked against
// the film slugs and earlier film links that src/main.tsx serves.
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
const root = new URL("../", import.meta.url);
const app = await readFile(new URL("src/main.tsx", root), "utf8");
function record(name) {
  const block = app.match(
    new RegExp("const " + name + ": Record<string, string> = \\{([^}]*)\\}"),
  );
  assert(block, name + " not found in src/main.tsx");
  return Object.fromEntries(
    [...block[1].matchAll(/"?([a-z0-9-]+)"?\s*:\s*"([a-z0-9-]+)"/g)].map(
      (m) => [m[1], m[2]],
    ),
  );
}
export const films = JSON.parse(
  await readFile(new URL("src/film-share.json", root), "utf8"),
);
// Earlier links that now open another film: old slug → current slug.
export const filmAliases = record("filmAliases");
const slugs = record("filmSlugs");
assert.deepEqual(
  films.map((f) => f.slug).sort(),
  Object.values(slugs).sort(),
  "src/film-share.json must list every film in src/main.tsx",
);
for (const f of films) {
  assert.equal(slugs[f.art], f.slug, f.slug + " art does not match its film");
  assert.match(f.slug, /^[a-z0-9-]+$/);
}
for (const target of Object.values(filmAliases))
  assert(films.some((f) => f.slug === target), target);
