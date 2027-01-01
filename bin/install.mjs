#!/usr/bin/env node
/**
 * One-command installer for this repository's skills.
 *
 *   npx github:lmgcore/skills             # show the plan, press Enter to install
 *   npx github:lmgcore/skills --yes       # install without asking
 *   npx github:lmgcore/skills --dry-run   # print the commands, change nothing
 *   npx github:lmgcore/skills --uninstall # remove what it installed
 *
 * `bunx` in place of `npx` runs it on Bun, with no Node needed.
 *
 * Options: --skills effectful (default: all) · --no-badge · --source <owner/repo or path>
 *
 * With Claude Code on the PATH it installs the skills as Claude Code plugins
 * from this repository's marketplace (for your user, so every project gets
 * them) and adds the [EFFECTFUL] status-line badge. Without Claude Code it
 * installs them globally with the skills CLI, for the agents that CLI finds.
 * It only ever runs the commands it prints first.
 */

import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const MARKETPLACE = "limitless-skills";
const ALL = ["effectful"];
/** Skills this repository no longer ships. A full uninstall still removes them. */
const RETIRED = ["build-crew"];

function parseArgs(argv) {
  const opts = { yes: false, dryRun: false, uninstall: false, badge: true, skills: ALL, source: "lmgcore/skills" };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--yes" || a === "-y") opts.yes = true;
    else if (a === "--dry-run") opts.dryRun = true;
    else if (a === "--uninstall") opts.uninstall = true;
    else if (a === "--no-badge") opts.badge = false;
    else if (a === "--skills") opts.skills = (argv[++i] ?? "").split(",").map((s) => s.trim()).filter(Boolean);
    else if (a === "--source") opts.source = argv[++i] ?? opts.source;
    else if (a === "--help" || a === "-h") opts.help = true;
    else throw new Error(`unknown option ${a} (see --help)`);
  }
  const unknown = opts.skills.filter((s) => !ALL.includes(s));
  if (unknown.length || !opts.skills.length) throw new Error(`--skills takes a comma list of: ${ALL.join(", ")}`);
  if (!opts.source || opts.source.startsWith("-")) throw new Error("--source takes an owner/repo or a path");
  return opts;
}

/** Whether a command exists on the PATH. */
const has = (cmd) => spawnSync("sh", ["-c", `command -v ${cmd}`], { stdio: "ignore" }).status === 0;

/** The skills CLI, pinned, so a run never fetches a release nobody has reviewed. */
const skillsCli = () => [...(has("npx") || !has("bunx") ? ["npx", "--yes"] : ["bunx"]), "skills@1.11.0"];

/** The steps, as [label, argv] pairs: printed first, then run in order. */
function plan(opts) {
  const badge = ["sh", join(ROOT, "skills", "effectful", "hooks-handlers", "run.sh"), "effectful-statusline.mjs"];
  const withBadge = opts.badge && opts.skills.includes("effectful");
  const full = opts.skills.length === ALL.length;
  const removed = full ? [...opts.skills, ...RETIRED] : opts.skills;
  if (has("claude")) {
    const steps = opts.uninstall
      ? [
          ...(withBadge ? [["Remove the [EFFECTFUL] status-line badge", [...badge, "--uninstall"]]] : []),
          ...removed.map((s) => [`Uninstall the ${s} plugin`, ["claude", "plugin", "uninstall", `${s}@${MARKETPLACE}`]]),
          ...(full ? [["Remove the marketplace", ["claude", "plugin", "marketplace", "remove", MARKETPLACE]]] : []),
        ]
      : [
          ["Add the marketplace", ["claude", "plugin", "marketplace", "add", opts.source]],
          ...opts.skills.map((s) => [`Install the ${s} plugin for your user`, ["claude", "plugin", "install", `${s}@${MARKETPLACE}`]]),
          ...(withBadge ? [["Add the [EFFECTFUL] badge to your status line (keeps any you have)", [...badge, "--install"]]] : []),
        ];
    return { agent: "Claude Code", steps };
  }
  const flags = (...skills) => ["--skill", ...skills, "--global", "--yes"];
  const cli = skillsCli();
  const steps = opts.uninstall
    ? // One step each: the CLI refuses a list when it knows none of its names.
      removed.map((s) => [`Remove the ${s} skill`, [...cli, "remove", ...flags(s)]])
    : [["Install the skills globally for the agents the skills CLI finds", [...cli, "add", opts.source, ...flags(...opts.skills)]]];
  return { agent: "agents found by the skills CLI (Claude Code is not on your PATH)", steps };
}

/**
 * A step that is already done counts as done. "Not found" means that only when
 * uninstalling: an install that can't find its plugin has failed.
 */
const ALREADY = { install: /already (added|installed|exists)/i, uninstall: /not installed|not found|no matching skills/i };

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log("usage: npx github:lmgcore/skills [--yes] [--dry-run] [--uninstall] [--skills effectful] [--no-badge] [--source <owner/repo|path>]");
    return;
  }
  if (!existsSync(join(ROOT, "skills", "effectful", "SKILL.md"))) throw new Error(`skills not found under ${ROOT}`);
  const { agent, steps } = plan(opts);
  console.log(`\n${opts.uninstall ? "Uninstalling" : "Installing"} ${opts.skills.join(" and ")} for ${agent}:\n`);
  for (const [label, argv] of steps) console.log(`  • ${label}\n      ${argv.map((a) => (/\s/.test(a) ? JSON.stringify(a) : a)).join(" ")}`);
  console.log("");
  if (opts.dryRun) return;
  if (!opts.yes) {
    if (!process.stdin.isTTY) throw new Error("not a terminal: rerun with --yes to proceed, or --dry-run to only print the plan");
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    const answer = await rl.question("Press Enter to continue, or type n to cancel: ");
    rl.close();
    if (/^n/i.test(answer.trim())) return console.log("Cancelled. Nothing changed.");
  }
  for (const [label, argv] of steps) {
    const run = spawnSync(argv[0], argv.slice(1), { encoding: "utf8" });
    const out = `${run.stdout ?? ""}${run.stderr ?? ""}${run.error?.message ?? ""}`.trim();
    if (run.status === 0) console.log(`  ✔ ${label}`);
    else if (ALREADY[opts.uninstall ? "uninstall" : "install"].test(out)) console.log(`  ✔ ${label} (already done)`);
    else {
      console.log(`  ✘ ${label}\n${out.split("\n").map((l) => `      ${l}`).join("\n")}`);
      throw new Error("stopped: fix the step above and run the installer again; finished steps are safe to repeat");
    }
  }
  console.log(opts.uninstall ? "\nDone." : "\nDone. Start a new agent session to load the skills.");
}

main().catch((error) => {
  console.error(`\nlimitless-skills: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
});
