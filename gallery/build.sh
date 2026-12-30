#!/usr/bin/env bash
# Builds the site once per theme into gallery/dist/<theme>/ plus the switcher page.
# GALLERY_BASE is the URL path the gallery is served under (default "/"), with trailing slash.
set -euo pipefail
cd "$(dirname "$0")/.."

base="${GALLERY_BASE:-/}"
out="$PWD/gallery/dist"
rm -rf "$out"
mkdir -p "$out"

list="[]"
for dir in site/themes/*/; do
  id=$(basename "$dir")
  meta="$dir/theme.toml"
  [ -f "$meta" ] || continue
  hugo --quiet --source site --theme "$id" --baseURL "$base$id/" --destination "$out/$id"
  name=$(sed -n 's/^name = "\(.*\)"$/\1/p' "$meta")
  description=$(sed -n 's/^description = "\(.*\)"$/\1/p' "$meta")
  list=$(jq --arg id "$id" --arg name "$name" --arg description "$description" \
    '. + [{id: $id, name: $name, description: $description}]' <<<"$list")
done

# Blue Note leads (and is the default view); the rest stay alphabetical. sort_by is stable.
jq 'sort_by(.id != "bluenote")' <<<"$list" >"$out/themes.json"
cp gallery/index.html "$out/index.html"
echo "Built $(jq length <<<"$list") themes into gallery/dist"
