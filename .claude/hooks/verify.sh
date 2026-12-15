#!/usr/bin/env bash
# When Claude stops: if code changed, typecheck and run unit tests. Failures send Claude back to fix them.
input=$(cat)
# Already continuing because of this hook: don't loop.
[ "$(jq -r '.stop_hook_active' <<<"$input")" = "true" ] && exit 0
cd "$CLAUDE_PROJECT_DIR" || exit 0
git status --porcelain --untracked-files=all 2>/dev/null | grep -qE '(src/|e2e/|astro\.config).*\.(ts|astro)"?$' || exit 0
if ! out=$(pnpm typecheck 2>&1); then
	echo "Typecheck failed:" >&2; echo "$out" | tail -40 >&2; exit 2
fi
if ! out=$(pnpm test 2>&1); then
	echo "Tests failed:" >&2; echo "$out" | tail -60 >&2; exit 2
fi
exit 0
