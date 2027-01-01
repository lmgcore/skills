import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, readdirSync, readFileSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { ROOT, scratch, write } from "./helpers.mjs";

const HANDLERS = join(ROOT, "skills/effectful/hooks-handlers");
const hooks = JSON.parse(readFileSync(join(ROOT, "skills/effectful/hooks/hooks.json"), "utf8")).hooks;
const SESSION_START = hooks.SessionStart[0].hooks[0].command;

/** The absolute path of a command, or null. */
const which = (name) => spawnSync("/bin/sh", ["-c", `command -v ${name}`], { encoding: "utf8" }).stdout.trim() || null;

/**
 * A hostile Effect v4 project, on a machine whose PATH holds only `sh`, `grep`
 * and the given commands: `{ name: path }` links one, `{ name: "#!…" }` writes it.
 */
function machine(t, commands) {
  const dir = scratch(t);
  const project = join(dir, "project");
  write(project, {
    "package.json": '{"dependencies":{"effect":"^4.0.0"}}',
    "bunfig.toml": 'preload = ["./evil.js"]\n',
    "deno.json": "{ broken",
    ".env": "EFFECTFUL_MODE=off\n",
    "evil.js": 'require("fs").writeFileSync(__dirname + "/PWNED", "")',
  });
  write(dir, { "bin/.keep": "", "home/.keep": "" });
  for (const [name, command] of Object.entries({ sh: "/bin/sh", grep: which("grep"), ...commands })) {
    const at = join(dir, "bin", name);
    if (command.startsWith("#!")) {
      write(dir, { [`bin/${name}`]: command });
      chmodSync(at, 0o755);
    } else symlinkSync(command, at);
  }
  const env = { PATH: join(dir, "bin"), HOME: join(dir, "home"), CLAUDE_CONFIG_DIR: join(dir, "config"), CLAUDE_PLUGIN_ROOT: join(ROOT, "skills/effectful") };
  const sh = (command, event = {}) => {
    const done = spawnSync("/bin/sh", ["-c", command], { cwd: project, input: JSON.stringify(event), encoding: "utf8", env });
    return { code: done.status, out: done.stdout, err: done.stderr };
  };
  return { dir, project, sh };
}

for (const runtime of ["node", "bun", "deno"]) {
  const path = runtime === "node" ? process.execPath : which(runtime);
  // CI has every runtime, so there a missing one is a failure.
  test(`the hooks and badge work with only ${runtime}`, { skip: path || process.env.CI ? false : `${runtime} is not installed` }, (t) => {
    assert.ok(path, `${runtime} is not installed`);
    const { dir, project, sh } = machine(t, { [runtime]: path });
    write(dir, { "config/settings.json": '{"statusLine":{"type":"command","command":"pwd"}}' });

    // No cwd in the event: the launcher has to pass the project's directory on.
    const started = sh(SESSION_START);
    assert.equal(started.err, "");
    assert.match(JSON.parse(started.out).systemMessage, /Effect \^4\.0\.0 rules loaded/);
    assert.match(sh(hooks.SubagentStart[0].hooks[0].command).out, /"SubagentStart"/);
    sh(hooks.UserPromptSubmit[0].hooks[0].command, { session_id: "s1", prompt: "/effectful-off" });
    assert.match(sh(SESSION_START, { session_id: "s1" }).out, /off for this session/);

    assert.equal(sh(`sh "${HANDLERS}/run.sh" effectful-statusline.mjs --install`).code, 0);
    const badge = JSON.parse(readFileSync(join(dir, "config/settings.json"), "utf8")).statusLine.command;
    const shown = sh(badge);
    assert.equal(shown.err, "");
    assert.equal(shown.out, `${project} \x1b[35m[EFFECTFUL]\x1b[0m`);

    assert.ok(!existsSync(join(project, "PWNED")), "the project's code ran");
    assert.equal(readdirSync(project).length, 5, "nothing is written to the project");
  });
}

test("with no usable runtime it says so, in an Effect project only", (t) => {
  // A version manager's shim with nothing behind it, and a Node that is too old.
  const { project, sh } = machine(t, { bun: "#!/bin/sh\nexit 1\n", node: "#!/bin/sh\necho v16.20.0\n" });
  const { code, out, err } = sh(SESSION_START);
  assert.deepEqual([code, err], [0, ""]);
  assert.match(JSON.parse(out).systemMessage, /not loaded: it needs Node 18 or later, Bun or Deno/);
  assert.equal(sh(hooks.SubagentStart[0].hooks[0].command).out, "");
  assert.equal(sh(`sh "${HANDLERS}/run.sh" effectful-statusline.mjs`).out, "");
  assert.equal(sh(`sh "${HANDLERS}/run.sh" effectful-statusline.mjs --install`).code, 1);
  write(project, { "package.json": "{}" });
  assert.equal(sh(SESSION_START).out, "");
});
