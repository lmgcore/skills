/**
 * Effect detection shared by the activation hook and the status-line badge.
 * Plain Node, no dependencies. Never throws for a missing or malformed file.
 */

import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

/** A parsed JSON file, or null. */
function json(path) {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return null;
  }
}

/** Prerelease tags Effect publishes. Any other suffix is dropped from a label. */
const PRERELEASE = String.raw`(?:-(?:alpha|beta|rc|next)(?:\.\d{1,6})?)?`;
const VERSION = new RegExp(String.raw`^(\d{1,6}\.\d{1,6}\.\d{1,6}${PRERELEASE})(?![\w.])`);
const RANGE = new RegExp(
  String.raw`^(?:(?:[~^]|[<>]=?|=)?\d{1,6}(?:\.(?:\d{1,6}|[x*])){0,2}${PRERELEASE}|\|\||-)$`,
);

/**
 * What the hooks may say about a version. The label goes into the model's
 * context and the terminal, and a cloned project's package.json is untrusted,
 * so only text that is a version or a semver range is ever repeated.
 * @param {string} raw
 * @param {"installed" | "declared"} source
 */
function describe(raw, source) {
  const unknown = { major: null, label: "(version not recognized)" };
  if (source === "installed") {
    const version = VERSION.exec(raw)?.[1];
    return version ? { major: Number.parseInt(version, 10), label: version } : unknown;
  }
  const parts = raw.trim().split(" ");
  const first = /\d+/.exec(raw);
  if (first === null || parts.length > 8 || !parts.every((part) => RANGE.test(part))) return unknown;
  return { major: Number.parseInt(first[0], 10), label: parts.join(" ") };
}

/** The `effect` dependency range a manifest declares, or null. */
function declared(manifest) {
  const pkg = json(manifest);
  if (!pkg) return null;
  for (const field of ["dependencies", "devDependencies", "peerDependencies"]) {
    const range = pkg[field]?.effect;
    if (typeof range === "string") return range;
  }
  return null;
}

/** Workspace manifests one and two levels below a root, skipping node_modules. */
function workspaceManifests(root) {
  const out = [];
  const children = (dir) => {
    try {
      return readdirSync(dir, { withFileTypes: true }).filter(
        (d) => d.isDirectory() && d.name !== "node_modules" && !d.name.startsWith("."),
      );
    } catch {
      return [];
    }
  };
  for (const a of children(root)) {
    const one = join(root, a.name, "package.json");
    if (existsSync(one)) out.push(one);
    for (const b of children(join(root, a.name))) {
      const two = join(root, a.name, b.name, "package.json");
      if (existsSync(two)) out.push(two);
    }
  }
  return out;
}

/**
 * Finds the Effect version a project uses: the installed one when it can,
 * otherwise the declared range. Walks up from the session's directory.
 * @returns {{ major: number | null, label: string } | null}
 */
export function detectEffect(cwd) {
  let dir = resolve(cwd);
  let declaredRange = null;
  let topManifestDir = null;
  for (let i = 0; i < 32; i++) {
    const installed = json(join(dir, "node_modules", "effect", "package.json"));
    if (installed && typeof installed.version === "string") {
      return describe(installed.version, "installed");
    }
    const manifest = join(dir, "package.json");
    if (existsSync(manifest)) {
      declaredRange ??= declared(manifest);
      topManifestDir = dir;
    }
    if (existsSync(join(dir, ".git"))) break;
    const parent = dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  // A monorepo whose packages declare effect without hoisting it to the root.
  if (declaredRange === null && topManifestDir !== null) {
    for (const manifest of workspaceManifests(topManifestDir)) {
      declaredRange = declared(manifest);
      if (declaredRange) break;
    }
  }
  return declaredRange === null ? null : describe(declaredRange, "declared");
}
