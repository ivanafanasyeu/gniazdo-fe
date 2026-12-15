#!/usr/bin/env bash
# After each edit in src/: send unsafe patterns back to Claude (exit 2).
file=$(jq -r '.tool_input.file_path // empty')
case "$file" in
	"$CLAUDE_PROJECT_DIR"/src/*) ;;
	*) exit 0 ;;
esac
[ -f "$file" ] || exit 0
"$CLAUDE_PROJECT_DIR"/scripts/check-security-patterns.sh "$file" || exit 2
