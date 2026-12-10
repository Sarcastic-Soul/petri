// Lets Node import a mirrored site's ES modules by their real https URLs, and keeps
// site code from importing anything else.
//
// import.meta.url inside the site's code stays https://..., so the site resolves its
// own pages and data the same way it does in a browser. Sources come only from the
// mirror on disk (lab/mirror.mjs). Site code (a remote module, a local fixture's
// module, or anything loaded from a data: URL) may import only relative modules and,
// for remote sites, https modules on mirrored origins: node: built-ins, bare package
// names and file: URLs are refused, so site code cannot reach the file system or
// child processes this way. lab/lockdown.mjs closes process.getBuiltinModule.
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { lockProcess } from "./lockdown.mjs";
import { cachePath } from "./mirror.mjs";

let allowedOrigins = new Set();
/** file: URL prefixes (with trailing slash) of local site folders under test. */
const localSites = [];
let hooked = false;

const isSiteParent = (parent) =>
  parent.startsWith("https:") ||
  parent.startsWith("data:") ||
  parent.startsWith("blob:") ||
  localSites.some((prefix) => parent.startsWith(prefix));

function refuse(specifier, parent) {
  throw new Error(
    `Petri blocks import '${specifier}' from site code (${parent})`,
  );
}

function installHooks() {
  if (hooked) return;
  hooked = true;
  lockProcess();
  registerHooks({
    resolve(specifier, context, next) {
      const parent = context.parentURL || "";
      if (parent && isSiteParent(parent)) {
        if (
          /^(node:|file:|data:|blob:)/.test(specifier) ||
          !/^(\.{0,2}\/|https:)/.test(specifier)
        )
          refuse(specifier, parent);
        if (!parent.startsWith("https:") && !specifier.startsWith("https:")) {
          // Local site: a relative import must stay inside a site folder.
          const target = new URL(specifier, parent).href;
          if (!localSites.some((prefix) => target.startsWith(prefix)))
            refuse(specifier, parent);
          return next(specifier, context);
        }
        const url = new URL(specifier, parent);
        if (url.protocol !== "https:" || !allowedOrigins.has(url.origin))
          throw new Error(`Petri blocks import from ${url.origin}`);
        return {
          url: url.href,
          shortCircuit: true,
          format: url.pathname.endsWith(".json") ? "json" : "module",
        };
      }
      if (specifier.startsWith("https:")) {
        const url = new URL(specifier);
        if (!allowedOrigins.has(url.origin))
          throw new Error(`Petri blocks import from ${url.origin}`);
        return {
          url: url.href,
          shortCircuit: true,
          format: url.pathname.endsWith(".json") ? "json" : "module",
        };
      }
      return next(specifier, context);
    },
    load(url, context, next) {
      if (!url.startsWith("https:")) return next(url, context);
      const clean = url.split("?")[0].split("#")[0];
      const source = readFileSync(cachePath(clean), "utf8");
      return {
        format: clean.endsWith(".json") ? "json" : "module",
        source,
        shortCircuit: true,
      };
    },
  });
}

/**
 * Turn on https imports for these origins. Call once, before importing site code.
 */
export function allowRemoteModules(origins) {
  allowedOrigins = new Set(origins);
  installHooks();
}

/**
 * Restrict the modules of a local site folder the same way: relative imports inside
 * the folder only. Call before importing any of its code.
 */
export function restrictLocalSite(siteDir) {
  const prefix = `${pathToFileURL(path.resolve(siteDir)).href.replace(/\/$/, "")}/`;
  if (!localSites.includes(prefix)) localSites.push(prefix);
  installHooks();
}
