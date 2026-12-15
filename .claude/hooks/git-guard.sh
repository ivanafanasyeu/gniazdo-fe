#!/usr/bin/env bash
# Before a shell command: stop git calls that skip the secret scan or rewrite remote history.
# A guard against mistakes, not a security boundary; CI scans again.
command=$(jq -r '.tool_input.command // empty')
[[ "$command" =~ (^|[^[:alnum:]_-])git[[:space:]] ]] || exit 0

if grep -qE -- '--no-verify|core\.hooksPath|commit([[:space:]]+[^;&|]*)?[[:space:]]-[a-zA-Z]*n[a-zA-Z]*([[:space:]]|$)' <<<"$command"; then
	echo "Blocked: this would skip the gitleaks pre-commit hook. Fix what it reports instead." >&2
	exit 2
fi
if grep -qE -- 'push[^;&|]*[[:space:]](--force|--force-with-lease|-[a-zA-Z]*f[a-zA-Z]*)([[:space:]=]|$)' <<<"$command"; then
	echo "Blocked: force-push rewrites remote history. Ask the user to do it." >&2
	exit 2
fi
exit 0
