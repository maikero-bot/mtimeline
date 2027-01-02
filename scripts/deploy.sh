#!/usr/bin/env bash
# Puts main live, and checks that the live copy is the one just built.
# The pages go inside a small Worker, which also hands out the comics from its database. That way it works in
# cloud sessions too, whose proxy signs in to Cloudflare but can't upload asset files.
set -euo pipefail
cd "$(dirname "$0")/.."
stop() { echo "STOP: $1" >&2; exit 1; }
git fetch -q origin main
[ -z "$(git status --porcelain)" ] || stop 'there are changes that are not committed'
[ "$(git rev-parse HEAD)" = "$(git rev-parse FETCH_HEAD)" ] || stop 'this is not the latest main'
grep -qE '"database_id": "[0-9a-f-]{36}"' scripts/worker/wrangler.jsonc || stop 'scripts/worker/wrangler.jsonc has no database yet'
npm run preview:file > /tmp/timeline-build.log 2>&1 || { tail -20 /tmp/timeline-build.log; stop 'the build failed'; }
if grep -q 'image/jpeg;base64' preview/index.html preview/*/index.html preview/dc/vertigo/index.html; then stop 'a page has cover images inside it'; fi
dir=$(mktemp -d)
trap 'rm -rf "$dir"' EXIT
cp scripts/worker/* "$dir"; cp preview/index.html "$dir/home.html"; cp preview/marvel/index.html "$dir/marvel.html"; cp preview/dc/index.html "$dir/dc.html"; cp preview/image/index.html "$dir/image.html"; cp preview/dc/vertigo/index.html "$dir/vertigo.html"; cp preview/storylines/index.html "$dir/storylines.html"; cp preview/authors/index.html "$dir/authors.html"; cd "$dir"
api=https://api.cloudflare.com/client/v4/accounts
# The proxy adds the real sign-in. Wrangler only needs something in its place to start.
export CLOUDFLARE_API_TOKEN=${CLOUDFLARE_API_TOKEN:-dummy0000000000000000000000000000000000000}
account=$(curl -sf "$api" -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" | python3 -c "import json,sys;print(json.load(sys.stdin)['result'][0]['id'])") || stop 'no access to Cloudflare'
CLOUDFLARE_ACCOUNT_ID=$account timeout 100 npx -y wrangler deploy > wrangler.log 2>&1 || { tail -20 wrangler.log; stop 'the deploy failed'; }
grep -E 'Deployed|Version' wrangler.log
# Cloudflare can hand back the previous copy for a few seconds after a deploy.
for wait in 0 5 10 20; do
  sleep "$wait"
  curl -sf "$api/$account/workers/scripts/marvel-events-timeline/content/v2" -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" > back.txt || continue
  if python3 -c "back = open('back.txt', newline='').read(); raise SystemExit(not all(open(p, newline='').read().strip() in back for p in ('home.html', 'marvel.html', 'dc.html', 'image.html', 'vertigo.html', 'storylines.html', 'authors.html')))"; then
    echo 'Live, and all pages are the same as the build.'
    exit 0
  fi
done
stop 'the live copy is not the one just built'
