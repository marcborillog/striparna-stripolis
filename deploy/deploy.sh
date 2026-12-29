#!/usr/bin/env bash
# Publish the site on our own server: copy the code, build there, restart. Usage: deploy/deploy.sh <server-ip>
set -euo pipefail
HOST="${1:-${STRIPARNA_HOST:?give the server IP}}"
KEY="${STRIPARNA_KEY:-$HOME/.ssh/striparna_oracle}"
cd "$(dirname "$0")/.."
rsync -az --delete -e "ssh -i $KEY -o StrictHostKeyChecking=accept-new" \
  --exclude node_modules --exclude .next --exclude '.env*' --exclude 'ADMIN-PASSWORD*' --exclude .git --exclude '/*.png' --exclude '/*.jpg' --exclude /tsconfig.tsbuildinfo \
  ./ "ubuntu@$HOST:/srv/striparna/"
ssh -i "$KEY" "ubuntu@$HOST" 'cd /srv/striparna && npm ci --no-audit --no-fund && npm run build && sudo systemctl restart striparna && sleep 3 && curl -fsS -o /dev/null -w "local %{http_code}\n" http://127.0.0.1:3000/sl'
