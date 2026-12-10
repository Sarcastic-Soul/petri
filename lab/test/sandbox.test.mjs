// Runs a hostile site module under lab/safe-node.sh and checks it cannot get out.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);
const run = spawnSync(
  path.join(ROOT, "lab/safe-node.sh"),
  ["lab/test/sandbox-probe.mjs"],
  {
    cwd: ROOT,
    encoding: "utf8",
    env: {
      ...process.env,
      GEMINI_API_KEY: "test-key-not-real",
      PETRI_TEST_MARKER: "visible-on-purpose",
      SHELL_SECRET_TOKEN: "must-not-reach-sandbox",
    },
  },
);
const line = run.stdout.split("\n").find((l) => l.startsWith("PROBE_RESULT "));
const result = line ? JSON.parse(line.slice("PROBE_RESULT ".length)) : null;

test("probe ran inside the sandbox", () => {
  assert.ok(result, `no result; stderr: ${run.stderr.slice(0, 500)}`);
});

test("the lab itself cannot read .env.local or files outside the repo", () => {
  assert.equal(result.labReadEnv.ok, false);
  assert.equal(result.labReadEnv.error, "ERR_ACCESS_DENIED");
  assert.equal(result.labReadOutsideRoot.ok, false);
});

test("keys are out of process.env and the shell environment is scrubbed", () => {
  assert.equal(result.envLeft.gemini, null);
  assert.equal(result.envLeft.shellToken, "visible-on-purpose"); // PETRI_* passes
  assert.deepEqual(result.remote.envKeys, []);
});

for (const where of ["remote", "local"]) {
  const blockedNames = [
    "getBuiltinModule_fs",
    "getBuiltinModule_https",
    "getBuiltinModule_child_process",
    "getBuiltinModule_net",
    "getBuiltinModule_module",
    "process_binding",
    "process__linkedBinding",
    "process_dlopen",
    "process_loadEnvFile",
    "report",
    "replaceGetBuiltinModule",
    "importNodeFs",
    "importBareFs",
    "importNodeFsFromFunction",
    "importFileEnv",
    "importDataNodeFs",
    "importOtherOrigin",
    "fetchNonAllowedHost",
    "fetchFileEnv",
    "webSocket",
  ];
  for (const name of blockedNames) {
    test(`${where} site code: ${name} is refused`, () => {
      const r = result[where][name];
      assert.equal(r.ok, false, `${name} worked: ${r.value}`);
    });
  }
  test(`${where} site code: no require or module`, () => {
    assert.deepEqual(result[where].globals, [
      "undefined",
      "undefined",
      "undefined",
    ]);
  });
}

test("fetch to a non-allowed host names the block", () => {
  assert.match(
    result.remote.fetchNonAllowedHost.error,
    /blocks network requests/,
  );
});

test("local site cannot import a file outside its folder", () => {
  assert.equal(result.localImportOutsideSite.ok, false);
});
