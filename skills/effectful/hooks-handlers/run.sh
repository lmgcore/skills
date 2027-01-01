#!/bin/sh
# Runs one of the scripts beside this file with whichever JavaScript runtime
# the machine has: Node 18 or later, Bun or Deno.
#
#   sh run.sh <script.mjs> [args...]
#
# It starts the runtime from this directory, never from the project: Bun runs
# the `preload` files named in the working directory's bunfig.toml and loads its
# .env, so a cloned project could otherwise run its own code here. The
# project's directory is passed on in EFFECTFUL_CWD.

EFFECTFUL_CWD=$PWD
export EFFECTFUL_CWD
CDPATH='' cd -- "${0%/*}" || exit 0

# A hook's PATH can lack the runtime's own install directory, so those come last.
for js in node bun deno "$HOME/.volta/bin/node" "$HOME/.bun/bin/bun" "$HOME/.deno/bin/deno"; do
  command -v "$js" >/dev/null 2>&1 || continue
  # A version manager's shim can exist with no runtime behind it.
  version=$("$js" --version 2>/dev/null </dev/null) || continue
  case "${js##*/} $version" in
    "node v"[0-9].* | "node v1"[0-7].*) ;;
    node*) exec "$js" "$@" ;;
    bun*) exec "$js" run "./$@" ;;
    deno*) exec "$js" run --quiet --no-config --no-lock --allow-all "$@" ;;
  esac
done

missing="needs Node 18 or later, Bun or Deno, and none was found"
case "$*" in
  effectful-activate.mjs)
    # Say so once per session, and only in a project that declares Effect.
    if grep -qs '"effect"[[:space:]]*:' "$EFFECTFUL_CWD/package.json"; then
      printf '{"systemMessage":"[effectful] not loaded: it %s"}' "$missing"
    fi
    ;;
  *--install | *--uninstall)
    echo "effectful badge: $missing" >&2
    exit 1
    ;;
esac
exit 0
