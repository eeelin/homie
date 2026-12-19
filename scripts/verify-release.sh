#!/usr/bin/env bash
set -euo pipefail

version=$(node -p "require('./package.json').version")
if [[ ! $version =~ ^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)(-(alpha|beta|rc)\.(0|[1-9][0-9]*))?$ ]]; then
  echo 'Expected a stable version or a numbered alpha, beta or rc.' >&2
  exit 1
fi
if [[ ${1:-} != "v$version" ]]; then
  echo 'Release tag does not match package.json.' >&2
  exit 1
fi
channel=latest
if [[ $version == *-* ]]; then
  channel=next
fi

cd test-results/package
archive="eeelin-homie-$version.tgz"
tar -xOf "$archive" package/package.json | node -e '
  const pkg = JSON.parse(require("node:fs").readFileSync(0, "utf8"));
  if (pkg.name !== "@eeelin/homie" || pkg.version !== process.argv[1] || pkg.private) {
    throw new Error("Unexpected npm package identity or visibility.");
  }
' "$version"
npm publish "./$archive" --dry-run --ignore-scripts --registry=https://registry.npmjs.org --access public --tag "$channel"
sha256sum "$archive" > SHA256SUMS
sha256sum -c SHA256SUMS
echo "Verified $archive for npm channel $channel."
if [[ -n ${GITHUB_OUTPUT:-} ]]; then
  printf 'version=%s\nchannel=%s\n' "$version" "$channel" >> "$GITHUB_OUTPUT"
fi
