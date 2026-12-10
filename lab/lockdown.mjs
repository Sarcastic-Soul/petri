// Takes the ways out of the sandbox away from third-party site code.
//
// The Node permission model (lab/safe-node.sh) is the hard wall: no .env files, no
// child processes, no addons. This file closes the doors that still open inside the
// process, so a hostile site module cannot even try:
//   - process.getBuiltinModule('fs' | 'https' | 'child_process' ...) hands out any
//     built-in without going through the import hooks,
//   - process.binding / _linkedBinding / dlopen reach native code,
//   - process.loadEnvFile reads an env file into process.env,
//   - process.report.getReport() lists every environment variable,
//   - WebSocket is a network channel that bypasses the wrapped fetch.
// Lab code imports its built-ins with static `import ... from "node:..."`, which does
// not use any of these, so it keeps working.
//
// Call lockProcess() before the first site module loads. It is safe to call twice.

const blocked = (name) =>
  function petriBlocked() {
    throw new Error(`Petri sandbox: ${name} is not available to site code`);
  };

const LOCKED_FUNCTIONS = [
  "getBuiltinModule",
  "binding",
  "_linkedBinding",
  "dlopen",
  "loadEnvFile",
  "openStdin",
  "_debugProcess",
  "_debugEnd",
  "_startProfilerIdleNotifier",
];

function lock(target, key, value) {
  Object.defineProperty(target, key, {
    value,
    writable: false,
    configurable: false,
    enumerable: false,
  });
}

let locked = false;

/**
 * Replace the process-level escape hatches with functions that throw.
 */
export function lockProcess() {
  if (locked) return;
  locked = true;
  for (const key of LOCKED_FUNCTIONS) {
    if (key in process) lock(process, key, blocked(`process.${key}`));
  }
  // process.report.getReport() includes process.env; writeReport writes a file.
  if ("report" in process) {
    const report = Object.freeze({
      getReport: blocked("process.report.getReport"),
      writeReport: blocked("process.report.writeReport"),
    });
    lock(process, "report", report);
  }
  // WebSocket (and EventSource, if enabled) open sockets without going through fetch.
  for (const name of ["WebSocket", "EventSource"]) {
    if (name in globalThis) lock(globalThis, name, blocked(name));
  }
  // CommonJS leftovers: none of these should exist in an ES module process.
  for (const name of [
    "require",
    "module",
    "exports",
    "__filename",
    "__dirname",
  ]) {
    if (name in globalThis) delete globalThis[name];
  }
}
