# Skills

A growing collection of agent skills for holding a codebase to a high standard.

[skills.sh](https://skills.sh)

## Available skills

### effectful

> **Requires Effect v4 or higher.**

effectful moves TypeScript code onto Effect and makes illegal states unrepresentable. Runtime guards, casts and `null` checks become types the compiler enforces, so adding a case is a compile error instead of a production bug.

| You have | effectful writes |
| --- | --- |
| A `boolean` next to fields it controls (`loading` + `error`) | A discriminated union, each arm carrying only its fields |
| `switch`, if-chains or ternaries over a union | Exhaustive `Match`, with no `default` and no `never` |
| `throw` for expected failures, `null` for "not found" | Tagged errors in the error channel, and `Option` |
| `JSON.parse` plus manual checks, scattered `process.env` reads | A Schema decode at the boundary, and `Config` |
| Bare `string` ids and units | Branded Schemas, decoded where values enter |
| Loose tsconfig flags | `exactOptionalPropertyTypes`, `noPropertyAccessFromIndexSignature` and `noUncheckedIndexedAccess`, with the fallout fixed without casts or suppressions |

It ships audit greps, worked before/after conversions, client-state patterns for Effect Atom, and a v3→v4 name map. For large conversions, it includes a fan-out playbook for parallel agents.

## Install

### One command

```bash
npx github:lmgcore/skills    # Node 22 or later
bunx github:lmgcore/skills   # Bun
```

It shows what it will change and waits for Enter. With Claude Code on your PATH, it adds this repository's plugin marketplace, installs the skills as plugins for your user, and adds the `[EFFECTFUL]` badge to your status line, keeping any status line you already have. Without Claude Code, it installs the skills globally for the agents the skills CLI finds. With neither Node nor Bun, install the [Claude Code plugin](#claude-code-plugin), which needs no JavaScript runtime to install.

- `--yes` skips the prompt, and `--dry-run` only prints the plan.
- `--skills effectful` installs one skill, and `--no-badge` skips the badge.
- `--uninstall` removes everything it added and restores your previous status line.

### skills.sh

Install a skill from your project root:

```bash
npx skills add lmgcore/skills --skill effectful
```

The skills.sh CLI installs into the current project by default: it places the skill in `.agents/skills/` and links it into each agent's own directory, such as `.claude/skills/` for Claude Code. Add `--global` to make a skill available across your projects:

```bash
npx skills add lmgcore/skills --skill effectful --global
```

Start a new agent session after installation. To pull later updates, run:

```bash
npx skills update effectful
```

### Claude Code plugin

The skills also install as Claude Code plugins, from this repository's marketplace:

```text
/plugin marketplace add lmgcore/skills
/plugin install effectful@limitless-skills
```

Plugins install for your user, so they're available in every project.

#### Always-on effectful

Installed as a plugin, or globally with `npx skills add … --global`, effectful turns itself on. In any project that uses Effect v4, every new session and subagent starts with a compact version of its rules loaded, and the session shows:

```text
[effectful] initialized: Effect 4.2.1 rules loaded
```

In an Effect v3 project it shows that it is standing by, and in projects without Effect it stays silent. A project-level `npx skills add` installs the skill without this behavior.

This works with Node 18 or later, Bun or Deno, whichever the machine has. With none of them, a project that declares Effect gets a message saying so, and the skill itself still works.

- **Status-line badge.** `[EFFECTFUL]` stays in your Claude Code status line while the rules are active. The one-command installer adds it; otherwise say "show the effectful badge" in a session. It keeps any status line you already have, and `sh <skill>/hooks-handlers/run.sh effectful-statusline.mjs --uninstall` removes it.
- **Switch it per session.** `/effectful-off` turns the rules off for the current session (the badge shows `[effectful: off]`), and `/effectful-on` turns them back on, even in a project where Effect wasn't detected. The choice survives resuming the session, and sub-agents follow it.
- **Switch it everywhere.** Set `EFFECTFUL_MODE=always` to load the rules in every project, or `EFFECTFUL_MODE=off` to disable them.

### Local development

For local development, clone the repository and symlink a skill into your agent's skills directory. For Claude Code that's `~/.claude/skills/`. Other agents use their own directory, such as `~/.agents/skills/`.

```bash
git clone https://github.com/lmgcore/skills.git
mkdir -p "$HOME/.claude/skills"
ln -s "$PWD/skills/skills/effectful" "$HOME/.claude/skills/effectful"
```

## Use

Skills load on their own when a task matches their description. You can also invoke one explicitly:

```text
/effectful Audit packages/lending for loose shapes and convert them.
```

## Repository structure

Each public skill lives in its own directory under `skills/`, and doubles as a Claude Code plugin. The root `.claude-plugin/marketplace.json` lists them:

```text
skills/
└── effectful/
    ├── .claude-plugin/plugin.json
    ├── SKILL.md
    ├── commands/
    │   ├── effectful-off.md
    │   └── effectful-on.md
    ├── hooks/hooks.json
    ├── hooks-handlers/
    │   ├── badge.mjs
    │   ├── detect.mjs
    │   ├── effectful-activate.mjs
    │   ├── effectful-statusline.mjs
    │   ├── mode.mjs
    │   ├── primer.md
    │   └── run.sh
    ├── assets/
    │   └── agent-rules.md
    └── references/
        ├── brands-and-tags.md
        ├── client-state.md
        ├── effect-adoption.md
        ├── effect-v4.md
        ├── fan-out.md
        ├── fix-shapes.md
        ├── match.md
        └── strictness.md
```

The root `skills.sh.json` controls how skills are grouped on this repository's skills.sh page as the collection grows, and `bin/install.mjs` (with the root `package.json`) is the one-command installer.

## Contributing

New skills, fixes and evals are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) for the ground rules, the skill format and how to run evals. Everyone taking part follows the [Code of Conduct](CODE_OF_CONDUCT.md).

Before you open a pull request, run `npm test`, `claude plugin validate .` and `claude plugin validate skills/<skill-name> --strict`. Merging into `main` is the release. Claude Code plugins update only when their version changes, so a pull request that changes a skill also raises the `version` in its `plugin.json`.

To report a security problem, follow [SECURITY.md](SECURITY.md) rather than opening a public issue.

## License

Released under the [MIT License](LICENSE).
