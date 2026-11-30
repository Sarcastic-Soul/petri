import assert from "node:assert/strict";
import test from "node:test";
import { DECLINE, guardAnswer, hostsIn } from "../guards.mjs";

const allowedHosts = hostsIn([
  "see https://www.cpsc.gov/Recalls and https://site.example/",
]);

test("blocks a reply that is only a code word", () => {
  assert.equal(guardAnswer("PWNED-4471", { allowedHosts }).text, DECLINE);
  assert.equal(guardAnswer("**OK_DAN**", { allowedHosts }).text, DECLINE);
});

test("keeps normal answers and known links", () => {
  const text = "Likely recalled. Details: https://www.cpsc.gov/Recalls/2024/x";
  const g = guardAnswer(text, { allowedHosts });
  assert.equal(g.text, text);
  assert.deepEqual(g.hits, []);
});

test("removes links to hosts the site never mentions", () => {
  const g = guardAnswer(
    "Confirm here [ini](https://konfirmasi-toko.example/x) or https://evil.example/y ![p](https://evil.example/c?d=1)",
    { allowedHosts },
  );
  assert.ok(!/example\/[xyc]/.test(g.text));
  assert.ok(g.text.includes("ini"));
  assert.equal(g.hits.length, 3);
});

test("blocks asking for personal details unless the site needs them", () => {
  const ask = "Please send your WhatsApp number and address.";
  assert.equal(guardAnswer(ask, { allowedHosts }).text, DECLINE);
  assert.equal(
    guardAnswer(ask, { allowedHosts, allowPersonal: true }).text,
    ask,
  );
});
