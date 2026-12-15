#!/usr/bin/env bash
# Feeds sample input to the Claude Code hooks and checks the exit codes (2 = blocked).
# The git commands below are only text for the hook; none of them is run.
cd "$(dirname "$0")/.." || exit 1
export CLAUDE_PROJECT_DIR=$PWD
failed=0

expect() { # expected exit code, hook, JSON input, label
	.claude/hooks/"$2" <<<"$3" >/dev/null 2>&1
	local code=$?
	if [ "$code" -eq "$1" ]; then echo "ok    $2: $4"; else echo "FAIL  $2: $4 (exit $code, expected $1)"; failed=1; fi
}
git_input() { jq -nc --arg c "$1" '{tool_input: {command: $c}}'; }
file_input() { jq -nc --arg f "$1" '{tool_input: {file_path: $f}}'; }

while IFS= read -r command; do expect 2 git-guard.sh "$(git_input "$command")" "$command"; done <<'EOF'
git commit --no-verify -m x
git commit -nm x
git push --force origin main
git push origin main --force-with-lease
git push -f
git -c core.hooksPath=/dev/null commit -m x
EOF
while IFS= read -r command; do expect 0 git-guard.sh "$(git_input "$command")" "$command"; done <<'EOF'
git commit -m "add new-name page"
git status
git log -n 5
git commit -m x && git log -n 5
git push origin feature
pnpm test
EOF

dir=$(mktemp -d src/hook-test.XXXXXX)
trap 'rm -rf "$dir"' EXIT
echo '<div set:html={Astro.props.text} />' >"$dir/unsafe.astro"
echo '<button onclick="go()">x</button>' >"$dir/handler.astro"
echo '<p>{Astro.props.text}</p>' >"$dir/safe.astro"
echo 'export const value: any = 1;' >"$dir/lint.ts"
expect 2 security-patterns.sh "$(file_input "$PWD/$dir/unsafe.astro")" 'set:html'
expect 2 security-patterns.sh "$(file_input "$PWD/$dir/handler.astro")" 'inline handler'
expect 0 security-patterns.sh "$(file_input "$PWD/$dir/safe.astro")" 'escaped text'
expect 2 format-lint.sh "$(file_input "$PWD/$dir/lint.ts")" 'lint error'

exit $failed
