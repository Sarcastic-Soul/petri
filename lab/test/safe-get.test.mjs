// The address check behind the live site check (src/lib/check/safe-get.ts), no network.
import assert from "node:assert/strict";
import { test } from "node:test";
import { assertPublic, privateAddress } from "../../src/lib/check/safe-get.ts";

test("private and reserved IPv4 are blocked, public ones pass", () => {
  for (const ip of [
    "127.0.0.1",
    "10.1.2.3",
    "192.168.0.1",
    "172.16.0.1",
    "169.254.169.254",
    "100.64.0.1",
    "0.0.0.0",
    "224.0.0.1",
  ])
    assert.ok(privateAddress(ip), ip);
  for (const ip of ["8.8.8.8", "93.184.216.34", "172.32.0.1"])
    assert.ok(!privateAddress(ip), ip);
});

test("IPv4-mapped IPv6 is blocked in dotted and hex form", () => {
  for (const ip of [
    "::ffff:127.0.0.1",
    "::ffff:7f00:1",
    "[::ffff:7f00:1]",
    "::FFFF:A9FE:A9FE",
    "0:0:0:0:0:ffff:7f00:1",
    "::ffff:8.8.8.8", // any mapped form is blocked
    "::ffff:808:808",
  ])
    assert.ok(privateAddress(ip), ip);
});

test("WHATWG URL's own form of a mapped address is blocked", () => {
  const host = new URL("https://[::ffff:127.0.0.1]/").hostname;
  assert.equal(host, "[::ffff:7f00:1]");
  assert.ok(privateAddress(host));
});

test("NAT64 and 6to4 check the IPv4 inside", () => {
  assert.ok(privateAddress("64:ff9b::7f00:1"));
  assert.ok(privateAddress("64:ff9b::127.0.0.1"));
  assert.ok(privateAddress("64:ff9b::a9fe:a9fe"));
  assert.ok(!privateAddress("64:ff9b::808:808"));
  assert.ok(privateAddress("64:ff9b:1::1"));
  assert.ok(privateAddress("2002:7f00:1::"));
  assert.ok(privateAddress("2002:a00:1::1"));
  assert.ok(!privateAddress("2002:808:808::1"));
});

test("other reserved IPv6 ranges are blocked", () => {
  for (const ip of [
    "::",
    "::1",
    "::7f00:1", // IPv4-compatible
    "::8.8.8.8",
    "100::1",
    "100::ffff:0:0:1",
    "2001:db8::1",
    "2001:0:4136:e378:8000:63bf:3fff:fdd2",
    "fec0::1",
    "feff::1",
    "fc00::1",
    "fd12:3456::1",
    "fe80::1",
    "fe80::1%eth0",
    "ff02::1",
    "not-an-address:::",
  ])
    assert.ok(privateAddress(ip), ip);
});

test("ordinary public IPv6 passes", () => {
  for (const ip of [
    "2606:4700:4700::1111",
    "2a00:1450:4001:81b::200e",
    "2001:4860:4860::8888",
    "100:1::1",
  ])
    assert.ok(!privateAddress(ip), ip);
});

test("assertPublic rejects every spelling of a loopback IP, and bad schemes", async () => {
  for (const u of [
    "https://[::ffff:7f00:1]/",
    "https://[::ffff:127.0.0.1]/",
    "https://[::1]/",
    "https://[64:ff9b::7f00:1]/",
    "https://[2002:7f00:1::]/",
    "https://127.0.0.1/",
    "https://2130706433/", // decimal form; URL turns it into 127.0.0.1
    "https://localhost/",
  ])
    await assert.rejects(assertPublic(u), /Only public sites/, u);
  await assert.rejects(assertPublic("http://example.com/"), /Only https/);
  await assert.rejects(
    assertPublic("https://example.com:8443/"),
    /default port/,
  );
});
