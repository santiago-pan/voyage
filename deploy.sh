#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
if [[ -f .deploy.env ]]; then source ./.deploy.env; fi
: "${BUCKET:?Set BUCKET in .deploy.env}" "${DIST_ID:?Set DIST_ID in .deploy.env}"
export AWS_DEFAULT_REGION="${REGION:-eu-central-1}" AWS_PAGER=""
# Abort before publishing if a clone is missing any of its LFS recordings.
node --input-type=module <<'JS'
import { readFileSync, statSync } from 'node:fs';
for (const {id} of JSON.parse(readFileSync('src/catalog.json', 'utf8'))) {
  for (const prefix of ['', 'elodie/', 'luna/', 'viktor/']) {
    for (const file of [`public/piano/${prefix}${id}.flac`, `public/audio/${prefix}${id}.m4a`]) {
      if (statSync(file).size < 1024) throw Error(`Run git lfs pull to restore ${file}`);
    }
  }
}
JS
npm run build
dest="s3://$BUCKET"
# Publish dependencies before HTML. Keep older hashed assets for active sessions.
aws s3 sync dist/assets "$dest/assets" --cache-control 'public,max-age=31536000,immutable' --only-show-errors
aws s3 sync dist/art "$dest/art" --cache-control 'public,max-age=604800' --only-show-errors
for dir in piano audio films; do
  mime=audio/mp4
  if [[ "$dir" == piano ]]; then mime=audio/flac; fi
  if [[ "$dir" == films ]]; then mime=video/mp4; fi
  aws s3 sync "public/$dir" "$dest/$dir" --content-type "$mime" --cache-control 'public,max-age=604800' --only-show-errors
done
aws s3 sync dist/share "$dest/share" --content-type image/jpeg --cache-control 'public,max-age=86400' --only-show-errors
aws s3 sync dist/journeys "$dest/journeys" --content-type 'text/html; charset=utf-8' --cache-control 'no-cache,max-age=0,must-revalidate' --only-show-errors
aws s3 sync dist/cinema "$dest/cinema" --content-type 'text/html; charset=utf-8' --cache-control 'no-cache,max-age=0,must-revalidate' --only-show-errors
for file in mark.svg CREDITS.md credits.html robots.txt sitemap.xml index.html; do
  aws s3 cp "dist/$file" "$dest/$file" --cache-control 'no-cache,max-age=0,must-revalidate' --only-show-errors
done
node tools/deploy-router.mjs "$DIST_ID"
aws cloudfront create-invalidation --distribution-id "$DIST_ID" --paths '/*' --query 'Invalidation.Id' --output text
