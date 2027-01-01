## What changed

<!-- The skill(s) touched and what they now do differently. -->

## Why

<!-- The problem this solves. Link the issue: "Closes #123". -->

## How I verified it

<!-- Commands you ran and their results: `npm test`, evals (`claude plugin eval skills/<name> --scaffold --allow-tools Bash Write Edit --no-publish`), a real session. -->

## Checklist

- [ ] No internal names, paths or secrets (I grepped the diff).
- [ ] Every relative link resolves.
- [ ] `npm test` passes, with tests for any new failure paths.
- [ ] The `version` in `plugin.json` is raised for each skill I changed.
- [ ] Evals added or updated for any change in behavior, and they pass.
- [ ] A new skill is listed in `skills.sh.json`, `.claude-plugin/marketplace.json`, `bin/install.mjs` and the README.
- [ ] I've read [CONTRIBUTING.md](https://github.com/lmgcore/skills/blob/main/CONTRIBUTING.md) and agree to follow the [Code of Conduct](https://github.com/lmgcore/skills/blob/main/CODE_OF_CONDUCT.md).
