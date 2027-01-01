import assert from "node:assert/strict";
import { chmodSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { run, scratch, write } from "./helpers.mjs";

/** Runs the installer with a stand-in `claude` that prints `message` and fails. */
function install(t, message, args = []) {
  const dir = scratch(t);
  write(dir, { claude: `#!/bin/sh\necho '${message}' >&2\nexit 1\n` });
  chmodSync(join(dir, "claude"), 0o755);
  return run("bin/install.mjs", ["--yes", "--no-badge", ...args], { env: { PATH: `${dir}:/usr/bin:/bin` } });
}

test("a failed install is never reported as done", (t) => {
  const result = install(t, 'Plugin "effectful" not found in marketplace "limitless-skills"');
  assert.equal(result.code, 1);
  assert.match(result.out, /✘/);
});

test("steps that are already done are not failures", (t) => {
  assert.equal(install(t, "already installed").code, 0);
  assert.equal(install(t, 'Plugin "x" not found in installed plugins', ["--uninstall"]).code, 0);
});

test("without Claude Code it runs a pinned skills CLI", () => {
  const { out } = run("bin/install.mjs", ["--dry-run"], { env: { PATH: "/usr/bin:/bin" } });
  assert.match(out, /npx --yes skills@\d+\.\d+\.\d+ add lmgcore\/skills --skill effectful --global --yes/);
});

test("with Bun and no npx it runs the skills CLI with bunx", (t) => {
  const dir = scratch(t);
  write(dir, { bunx: "#!/bin/sh\n" });
  chmodSync(join(dir, "bunx"), 0o755);
  symlinkSync("/bin/sh", join(dir, "sh"));
  assert.match(run("bin/install.mjs", ["--dry-run"], { env: { PATH: dir } }).out, /^ +bunx skills@\d+\.\d+\.\d+ add /m);
});

test("a full uninstall also removes skills that are no longer shipped", () => {
  const { out } = run("bin/install.mjs", ["--uninstall", "--dry-run"], { env: { PATH: "/usr/bin:/bin" } });
  assert.match(out, /remove --skill effectful --global --yes/);
  assert.match(out, /remove --skill build-crew --global --yes/);
  assert.doesNotMatch(run("bin/install.mjs", ["--dry-run"]).out, /build-crew/);
});

test("rejects unknown options and skills", () => {
  assert.equal(run("bin/install.mjs", ["--nope"]).code, 1);
  assert.equal(run("bin/install.mjs", ["--skills", "nope", "--dry-run"]).code, 1);
  assert.equal(run("bin/install.mjs", ["--source", "--all", "--dry-run"]).code, 1);
});
