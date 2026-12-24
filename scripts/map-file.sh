#!/usr/bin/env bash
# Downloads the base map of Poland for local development: about 4.1 GB, from Protomaps' daily builds.
# Run by hand only. Never call it from an install script, a git hook, CI, `build` or `dev`.
# Usage: pnpm map:fetch [--overwrite] [YYYYMMDD]   (no date: yesterday's build)
set -euo pipefail
cd "$(dirname "$0")/.."

# BOUNDING_BOXES.PL in gniazdo-be src/geocoding/photon.geocoder.ts; also in src/lib/map.ts.
bbox=14.07,49.0,24.15,54.84
file=map-data/base.pmtiles

overwrite=false
build=
for argument in "$@"; do
	if [ "$argument" = --overwrite ]; then
		overwrite=true
	elif [[ "$argument" =~ ^[0-9]{8}$ ]]; then
		build=$argument
	else
		echo "Usage: pnpm map:fetch [--overwrite] [YYYYMMDD]" >&2
		exit 1
	fi
done

if [ -n "${CI:-}" ]; then
	echo "Not in CI: tests use a stubbed map (docs/testing.md)." >&2
	exit 1
fi
if [ -e "$file" ] && [ "$overwrite" = false ]; then
	echo "$file already exists. To replace it: pnpm map:fetch --overwrite" >&2
	exit 1
fi
if ! command -v pmtiles >/dev/null 2>&1; then
	echo "Install go-pmtiles first (macOS: brew install pmtiles; others: https://github.com/protomaps/go-pmtiles/releases)." >&2
	exit 1
fi

# BSD date, then GNU date.
build=${build:-$(date -u -v-1d +%Y%m%d 2>/dev/null || date -u -d yesterday +%Y%m%d)}
mkdir -p "$(dirname "$file")"
# Moved into place only when complete, so a broken download is never used or kept as the map.
trap 'rm -f "$file.partial"' EXIT
pmtiles extract "https://build.protomaps.com/$build.pmtiles" "$file.partial" --bbox="$bbox" --maxzoom=15
mv "$file.partial" "$file"
echo "Saved $file. Restart is not needed: open http://localhost:4321/en/map"
