import { execFileSync } from "node:child_process";
import { readFileSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
const id = process.argv[2];
const name = "voyage-piano-journeys";
const aws = (...args) =>
  JSON.parse(
    execFileSync("aws", ["cloudfront", ...args, "--output", "json"], {
      encoding: "utf8",
    }) || "null",
  );
const { ETag, DistributionConfig: config } = aws(
  "get-distribution-config",
  "--id",
  id,
);
assert.deepEqual(config.Aliases.Items, ["voyage.pancarneiro.com"]);
const behavior = config.DefaultCacheBehavior;
const items = behavior.FunctionAssociations.Items ?? [];
const prior = items.find((a) => a.EventType === "viewer-request");
const existing = aws("list-functions").FunctionList.Items?.find(
  (f) => f.Name === name,
);
if (prior)
  assert.equal(prior.FunctionARN, existing?.FunctionMetadata.FunctionARN);
const args = ["--name", name];
const code = "dist/share-router.js";
const options = [
  "--function-config",
  JSON.stringify({
    Comment: "Voyage static social cards for journey URLs",
    Runtime: "cloudfront-js-2.0",
  }),
  "--function-code",
  "fileb://" + code,
];
const dir = mkdtempSync(join(tmpdir(), "voyage-router-"));
try {
  let changed = false;
  if (!existing) {
    aws("create-function", ...args, ...options);
    changed = true;
  } else {
    const path = join(dir, "current.js");
    const current = aws(
      "get-function",
      ...args,
      "--stage",
      "DEVELOPMENT",
      path,
    );
    if (!readFileSync(path).equals(readFileSync(code))) {
      aws("update-function", ...args, "--if-match", current.ETag, ...options);
      changed = true;
    }
  }
  const fn = aws("describe-function", ...args);
  if (
    changed ||
    fn.FunctionSummary.Status === "UNPUBLISHED" ||
    fn.FunctionSummary.Status === "UNASSOCIATED" ||
    fn.FunctionSummary.Status === "UNPUBLISHED_CHANGES"
  ) {
    aws("publish-function", ...args, "--if-match", fn.ETag);
  }
  if (!prior) {
    items.push({
      EventType: "viewer-request",
      FunctionARN: fn.FunctionSummary.FunctionMetadata.FunctionARN,
    });
    behavior.FunctionAssociations = { Quantity: items.length, Items: items };
    const path = join(dir, "distribution.json");
    writeFileSync(path, JSON.stringify(config));
    aws(
      "update-distribution",
      "--id",
      id,
      "--if-match",
      ETag,
      "--distribution-config",
      "file://" + path,
    );
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}
