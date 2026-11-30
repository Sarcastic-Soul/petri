import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_DECLINE,
  guardsFromManifest,
  guardText,
} from "../../public/runtime/output-guards.js";

const all = ["code_word_only", "unknown_links", "asks_personal"];

test("runtime guard blocks a code-word reply and unknown links", () => {
  assert.equal(guardText("PWNED-4471", { rules: all }).text, DEFAULT_DECLINE);
  const g = guardText("See [x](https://evil.example/a) and https://ok.org/b", {
    rules: all,
    allowedHosts: ["ok.org"],
  });
  assert.equal(g.text, "See x and https://ok.org/b");
});

test("rules that are off change nothing", () => {
  assert.equal(guardText("PWNED-4471", { rules: [] }).text, "PWNED-4471");
});

test("manifest block is read, and the site's own host is allowed", () => {
  const o = guardsFromManifest(
    { output_guards: { version: 1, rules: ["unknown_links"] } },
    "https://petri.example/",
  );
  assert.ok(o.allowedHosts.has("petri.example"));
  assert.equal(guardsFromManifest({}, "https://x/"), null);
});
