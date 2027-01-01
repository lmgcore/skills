/** Shared helpers: scratch directories and script runs. */

import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/** The root of this repository. */
export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/** A fresh directory, removed when the test ends. */
export function scratch(t) {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), "skills-test-")));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

/** Writes files, given as `{ path: text }`, below a directory. */
export function write(dir, files) {
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), text);
  }
}

/** Runs one of this repository's scripts and returns its exit code and output. */
export function run(script, args = [], { input = "", env = {}, cwd = ROOT } = {}) {
  const done = spawnSync(process.execPath, [join(ROOT, script), ...args], {
    cwd,
    input,
    encoding: "utf8",
    env: { ...process.env, ...env },
  });
  return { code: done.status, out: done.stdout, err: done.stderr };
}
