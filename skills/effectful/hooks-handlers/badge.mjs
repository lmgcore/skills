/**
 * Installs and removes the [EFFECTFUL] status-line badge in Claude Code's
 * user settings, keeping any status line the user already has.
 *
 * - The badge script, with the modules it needs, is copied to a fixed
 *   directory under the Claude config dir, so plugin updates don't move it.
 * - An existing status line is kept: its command is saved beside the copy and
 *   the badge script runs it, then appends the badge.
 * - settings.json is backed up before every change, and `uninstall` restores
 *   the original status line.
 */

import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const FILES = ["run.sh", "effectful-statusline.mjs", "detect.mjs", "badge.mjs", "mode.mjs"];

/** Claude Code's config dir: CLAUDE_CONFIG_DIR, or ~/.claude. */
export const configDir = () => process.env.CLAUDE_CONFIG_DIR || join(homedir(), ".claude");
const settingsPath = () => join(configDir(), "settings.json");
/** Where the badge script lives once installed. */
export const installDir = () => join(configDir(), "effectful", "statusline");
/** The saved original status line, which the badge wraps. */
export const sidecarPath = () => join(installDir(), "wrapped.json");

/** A path as one double-quoted shell word. */
const shellWord = (path) => `"${path.replace(/["$`\\]/g, "\\$&")}"`;

function readSettings() {
  const path = settingsPath();
  if (!existsSync(path)) return {};
  return JSON.parse(readFileSync(path, "utf8"));
}

function writeSettings(settings) {
  const path = settingsPath();
  mkdirSync(dirname(path), { recursive: true });
  if (existsSync(path)) copyFileSync(path, `${path}.effectful-backup`);
  writeFileSync(path, `${JSON.stringify(settings, null, 2)}\n`);
}

/** Whether the user's status line already runs the badge. */
export function badgeInstalled() {
  try {
    const command = readSettings().statusLine?.command;
    return typeof command === "string" && command.includes("effectful-statusline");
  } catch {
    return false;
  }
}

/** Adds the badge, wrapping any existing status line. Safe to run twice. */
export function install() {
  const settings = readSettings();
  mkdirSync(installDir(), { recursive: true });
  for (const file of FILES) copyFileSync(join(here, file), join(installDir(), file));
  const script = join(installDir(), "effectful-statusline.mjs");
  const command = `sh ${shellWord(join(installDir(), "run.sh"))} effectful-statusline.mjs`;
  const current = settings.statusLine;
  // Before 1.1.1 the badge ran on Node only.
  if (current?.command === `node ${shellWord(script)}`) {
    settings.statusLine = { ...current, command };
    writeSettings(settings);
    return { status: "updated", script, settings: settingsPath() };
  }
  if (typeof current?.command === "string" && current.command.includes("effectful-statusline")) {
    return { status: "already installed", script, settings: settingsPath() };
  }
  if (current !== undefined) writeFileSync(sidecarPath(), `${JSON.stringify({ statusLine: current }, null, 2)}\n`);
  else rmSync(sidecarPath(), { force: true });
  settings.statusLine = {
    // Keeps the user's other options, such as padding and refreshInterval.
    ...current,
    type: "command",
    command,
  };
  writeSettings(settings);
  return {
    status: current === undefined ? "installed" : "installed, wrapping your existing status line",
    script,
    settings: settingsPath(),
    backup: existsSync(`${settingsPath()}.effectful-backup`) ? `${settingsPath()}.effectful-backup` : null,
  };
}

/** Removes the badge and restores the status line it wrapped, if any. */
export function uninstall() {
  const settings = readSettings();
  if (!badgeInstalled()) return { status: "not installed", settings: settingsPath() };
  const saved = existsSync(sidecarPath()) ? JSON.parse(readFileSync(sidecarPath(), "utf8")).statusLine : undefined;
  if (saved === undefined) delete settings.statusLine;
  else settings.statusLine = saved;
  writeSettings(settings);
  rmSync(installDir(), { recursive: true, force: true });
  rmSync(join(configDir(), "effectful", "cache"), { recursive: true, force: true });
  return { status: saved === undefined ? "removed" : "removed, your previous status line is restored", settings: settingsPath() };
}
