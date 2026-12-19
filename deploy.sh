#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
if [[ -f .deploy.env ]]; then source ./.deploy.env; fi
: "${BUCKET:?Set BUCKET in .deploy.env}" "${DIST_ID:?Set DIST_ID in .deploy.env}"
export AWS_DEFAULT_REGION="${REGION:-eu-central-1}" AWS_PAGER=""
npm run build
dest="s3://$BUCKET"
# Publish dependencies before HTML. Keep older hashed assets for active sessions.
aws s3 sync dist/assets "$dest/assets" --cache-control 'public,max-age=31536000,immutable' --only-show-errors
aws s3 sync dist/art "$dest/art" --cache-control 'public,max-age=604800' --only-show-errors
for dir in audio films; do
  mime=audio/mp4
  if [[ "$dir" == films ]]; then mime=video/mp4; fi
  aws s3 sync "public/$dir" "$dest/$dir" --content-type "$mime" --cache-control 'public,max-age=604800' --only-show-errors
done
for file in mark.svg CREDITS.md credits.html index.html; do
  aws s3 cp "dist/$file" "$dest/$file" --cache-control 'no-cache,max-age=0,must-revalidate' --only-show-errors
done
aws cloudfront create-invalidation --distribution-id "$DIST_ID" --paths '/*' --query 'Invalidation.Id' --output text
