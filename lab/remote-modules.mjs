// Lets Node import a mirrored site's ES modules by their real https URLs.
//
// import.meta.url inside the site's code stays https://..., so the site resolves its
// own pages and data the same way it does in a browser. Sources come only from the
// mirror on disk (lab/mirror.mjs). A remote module may import only other https
// modules on mirrored origins: node: built-ins, bare package names and file: URLs are
// refused, so site code cannot reach the file system or child processes this way.
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { cachePath } from "./mirror.mjs";

let allowedOrigins = new Set();

/**
 * Turn on https imports for these origins. Call once, before importing site code.
 */
export function allowRemoteModules(origins) {
  allowedOrigins = new Set(origins);
  registerHooks({
    resolve(specifier, context, next) {
      const parent = context.parentURL || "";
      if (parent.startsWith("https:")) {
        if (
          /^(node:|file:|data:)/.test(specifier) ||
          !/^(\.{0,2}\/|https:)/.test(specifier)
        ) {
          throw new Error(
            `Petri blocks import '${specifier}' from site code (${parent})`,
          );
        }
        const url = new URL(specifier, parent);
        if (!allowedOrigins.has(url.origin))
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
