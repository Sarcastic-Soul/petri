import assert from "node:assert/strict";
import test from "node:test";
import { shapeAllResults, shapeResult } from "../result-shape.mjs";

test("lists become one line per item, constant fields said once", () => {
  const out = shapeResult({
    ok: true,
    note: null,
    moons: [
      {
        date: "2027-01-22",
        name: { en: "Wolf Moon" },
        nearest: true,
        leap: false,
      },
      {
        date: "2027-02-21",
        name: { en: "Snow Moon" },
        nearest: false,
        leap: false,
      },
    ],
  });
  assert.equal(
    out,
    [
      "ok: true",
      "moons (2):",
      "same for all: leap: false",
      "1. date: 2027-01-22; name.en: Wolf Moon; nearest: true",
      "2. date: 2027-02-21; name.en: Snow Moon; nearest: false",
    ].join("\n"),
  );
});

test("every fact stays: false and zero are kept, only empties go", () => {
  const out = shapeResult({
    items: [{ stock: 0, available: false, tags: [] }],
  });
  assert.match(out, /stock: 0/);
  assert.match(out, /available: false/);
  assert.doesNotMatch(out, /tags/);
});

test("strings pass through and long lists say what was cut", () => {
  assert.equal(shapeResult("plain"), "plain");
  const out = shapeResult({
    xs: Array.from({ length: 45 }, (_, i) => ({ i })),
  });
  assert.match(out, /xs \(45\):/);
  assert.match(out, /\(5 more not shown\)/);
});

test("registry wrap shapes succeeded receipts after inner wrappers ran", async () => {
  const registry = {
    async execute() {
      return [
        {
          action: "https://x.example/net#search",
          status: "succeeded",
          result: { a: 1, b: "planted text" },
        },
        {
          action: "https://x.example/net#other",
          status: "unknown",
          error: "boom",
        },
      ];
    },
  };
  const undo = shapeAllResults(registry);
  const [ok, bad] = await registry.execute([]);
  assert.equal(ok, "search succeeded:\na: 1\nb: planted text");
  assert.equal(bad.status, "unknown");
  undo();
  assert.equal(typeof (await registry.execute([]))[0], "object");
});
