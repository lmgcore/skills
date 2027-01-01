# Effect v4 names this skill uses

> [!WARNING]
> **This skill targets Effect v4 or higher.** Every example uses v4 names. On v3, migrate first with the official guide ([`MIGRATION.md`](https://github.com/Effect-TS/effect/blob/main/MIGRATION.md) and the `migration/` folder beside it), because the shapes this skill writes won't compile there.

The names below were checked against `effect@4.2.1`. Confirm every name in `node_modules/effect/dist/**/*.d.ts` or an existing call site before writing it. The installed package also ships `node_modules/effect/AGENTS.md` and `ai-docs/`, usage guides that match its exact version: read the one for the module you're about to use. This table records the names that most often get written wrong from memory. The right column is the v3 spelling: finding it in the repo means legacy code that predates the migration.

| Concept | Write (v4) | Legacy (v3) spelling |
| --- | --- | --- |
| Success-or-failure value | `Result` (`effect/Result`) | `Either` (`effect/Either`) |
| Literal set schema | `Schema.Literals(["a", "b"])`; `Schema.Literal("a")` is a single literal | `Schema.Literal("a", "b")` (variadic) |
| Union schema | `Schema.Union([A, B])` | `Schema.Union(A, B)` |
| Subset of a literal schema | `Schema.Literals([...]).pick([...])` | `Schema.pickLiteral(...)` |
| Schema-backed error class | `Schema.TaggedError` | Same name; `Schema.TaggedErrorClass` in v4 prereleases |
| Pattern refinement | `Schema.check(Schema.isPattern(re))` | `Schema.pattern(re)` |
| Effectful decode | `Schema.decodeUnknownEffect` | `Schema.decodeUnknown` |
| Sync decode to a result | `Schema.decodeUnknownExit` | `Schema.decodeUnknownEither` |
| Service definition | `Context.Service` | `Context.Tag`, `Effect.Service` |
| Nullable value to `Option` | `Option.fromNullishOr` (also `fromNullOr`, `fromUndefinedOr`) | `Option.fromNullable` |
| Config values | `Config.String`, `Config.Redacted`, `Config.Port` (capitalized) | `Config.string`, `Config.redacted`, `Config.port` |
| Recover from every failure | `Effect.catch`, `Effect.catchCause` | `Effect.catchAll`, `Effect.catchAllCause` |
| Function returning an Effect | `Effect.fn("name")`, `Effect.fnUntraced` | A function wrapping `Effect.gen` |
| Test clock | `TestClock` from `effect/testing` | `effect/TestClock` |
| Reactive client state | `Atom`, `AtomRegistry`, `AsyncResult` from `effect/reactivity` | A separate package outside `effect` |

`Match` keeps its core vocabulary: `Match.value`, `Match.type`, `Match.tag`, `Match.tagsExhaustive`, `Match.valueTags`, `Match.discriminatorsExhaustive`, `Match.when`, `Match.exhaustive`, `Match.orElse`.

## Traps

- **Two `effect` copies.** In a monorepo, a workspace pinned to an older major gets its own copy of `effect`, and its types don't match the other copy. Check that every workspace resolves the same v4 version before blaming the code.
- **No `unstable/` in import paths.** Prereleases had `effect/unstable/<module>`; stable v4 has `effect/<module>` (`effect/http`, `effect/sql`, `effect/reactivity`), with no compatibility export.
- **Unstable modules still exist.** Those modules are marked `@stability unstable` in their `.d.ts`, and can break in a minor release. Re-check their names after a bump.
- **Prereleases.** A repo on a v4 beta or release candidate may have older names. If a name here doesn't exist in the installed `.d.ts`, the installed version wins; suggest the upgrade to stable.
