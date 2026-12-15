#!/usr/bin/env bash
# Flags code that can open an XSS hole or break the CSP. oxlint can't: it skips Astro templates.
# Usage: check-security-patterns.sh [file…]   (no files: all of src/)
# A reviewed exception needs `security-ok: <reason>` on the same line.
cd "$(dirname "$0")/.." || exit 1
if [ $# -eq 0 ]; then set -- src; fi

patterns=(
	'set:html'
	'dangerouslySetInnerHTML'
	'\.(inner|outer)HTML[[:space:]]*\+?=([^=]|$)'
	'insertAdjacentHTML|document\.write(ln)?\('
	'(^|[^[:alnum:]_.])eval\('
	'new Function\('
	'is:inline'
	'[[:space:]]on(click|change|input|submit|load|error|focus|blur|key[a-z]+|mouse[a-z]+|pointer[a-z]+)=["'"'"'{`]'
	'(href|src|action)=["'"'"']javascript:'
)
joined=$(IFS='|'; echo "${patterns[*]}")

found=$(grep -rnE --include='*.astro' --include='*.ts' --include='*.js' --include='*.tsx' --include='*.jsx' --include='*.html' "$joined" "$@" | grep -vE 'security-ok: [^[:space:]]')
if [ -n "$found" ]; then
	echo "Unsafe pattern (see \"Security rules\" in CLAUDE.md):" >&2
	echo "$found" >&2
	exit 1
fi
