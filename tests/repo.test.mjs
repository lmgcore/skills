import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { ROOT } from "./helpers.mjs";

const read = (path) => readFileSync(join(ROOT, path), "utf8");
const files = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"], { cwd: ROOT, encoding: "utf8" })
  .split("\n")
  .filter((f) => f && existsSync(join(ROOT, f)));
const skills = readdirSync(join(ROOT, "skills")).filter((d) => existsSync(join(ROOT, "skills", d, "SKILL.md"))).sort();

test("every relative markdown link resolves", () => {
  const broken = files
    .filter((f) => f.endsWith(".md"))
    .flatMap((f) =>
      [...read(f).replace(/```[\s\S]*?```/g, "").matchAll(/\]\((?!https?:|mailto:|#)([^)#\s]+)[^)]*\)/g)]
        .filter((m) => !existsSync(join(ROOT, dirname(f), m[1])))
        .map((m) => `${f}: ${m[1]}`),
    );
  assert.deepEqual(broken, []);
});

test("every skill is listed everywhere and its names match", () => {
  const market = JSON.parse(read(".claude-plugin/marketplace.json")).plugins;
  assert.deepEqual(market.map((p) => p.name).sort(), skills);
  assert.deepEqual(JSON.parse(read("skills.sh.json")).groupings.flatMap((g) => g.skills).sort(), skills);
  const all = /const ALL = (\[.*?\]);/.exec(read("bin/install.mjs"));
  assert.deepEqual(JSON.parse(all[1]).sort(), skills);
  for (const skill of skills) {
    assert.match(read(`skills/${skill}/SKILL.md`), new RegExp(`^---\\nname: ${skill}\\n`));
    const description = /^description: (.*)$/m.exec(read(`skills/${skill}/SKILL.md`))[1];
    assert.ok(description.length <= 1024, `${skill}: description is ${description.length} characters`);
    assert.ok(read("README.md").includes(`### ${skill}`));
  }
});

test("a skill changed since BASE_REF has a new plugin version, or installs never get the change", { skip: !process.env.BASE_REF }, () => {
  const git = (...args) => execFileSync("git", args, { cwd: ROOT, encoding: "utf8" });
  const base = git("merge-base", process.env.BASE_REF, "HEAD").trim();
  for (const skill of skills) {
    const dir = `skills/${skill}`;
    const manifest = `${dir}/.claude-plugin/plugin.json`;
    const shipped = git("diff", "--name-only", base, "--", dir, `:!${dir}/evals`).trim();
    if (!shipped || !git("ls-tree", base, "--", manifest).trim()) continue;
    const before = JSON.parse(git("show", `${base}:${manifest}`)).version;
    assert.notEqual(JSON.parse(read(manifest)).version, before, `raise the version in ${manifest}`);
  }
});

/** The installed `effect`, which CI provides. */
const effect = (() => {
  try {
    return dirname(createRequire(join(ROOT, "package.json")).resolve("effect/package.json"));
  } catch {
    return null;
  }
})();

test("every Effect name the skill writes exists in Effect v4", { skip: effect ? false : "effect is not installed" }, async () => {
  const MODULES = ["Array", "Clock", "Config", "Context", "Data", "Effect", "Exit", "HashMap", "Layer", "Match", "Option", "Record", "Ref", "Result", "Schedule", "Schema"];
  const load = (path) => import(pathToFileURL(join(effect, "dist", `${path}.js`)).href);
  const modules = new Map(await Promise.all(MODULES.map(async (m) => [m, await load(m)])));
  modules.set("Atom", await load("reactivity/Atom"));
  // Type-only exports, array methods, and the `Effect.run*` family named in prose.
  const allowed = new Set(["Effect.Effect", "Effect.run", "Data.TaggedEnum", "Array.map"]);
  const missing = new Set();
  for (const file of files.filter((f) => /^skills\/effectful\/.*\.md$/.test(f))) {
    // The last column of the rename table holds the v3 spellings on purpose.
    const text = file.endsWith("effect-v4.md") ? read(file).replace(/^(\|.*\|)[^|\n]*\|$/gm, "$1") : read(file);
    for (const [name, module, member] of text.matchAll(/\b([A-Z]\w+)\.([A-Za-z]\w*)/g)) {
      if (modules.has(module) && !allowed.has(name) && !(member in modules.get(module))) missing.add(`${file}: ${name}`);
    }
    for (const [, path] of text.matchAll(/`effect\/([\w/-]+)`/g)) {
      const at = join(effect, "dist", path);
      if (!existsSync(`${at}.js`) && !existsSync(at)) missing.add(`${file}: effect/${path}`);
    }
  }
  assert.deepEqual([...missing], []);
});
