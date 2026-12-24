#!/usr/bin/env bash
# Builds and runs the preview container, runs one command against it, and always removes it.
# Usage: scripts/preview.sh [command...]     The default command only requests the page.
set -euo pipefail
cd "$(dirname "$0")/.."

name="pr-preview-$$"
url="http://127.0.0.1:4173/"
if [ $# -eq 0 ]; then set -- curl --fail --silent --show-error --output /dev/null "$url"; fi

cleanup() {
  docker rm --force "$name" >/dev/null 2>&1 || true
  docker image rm --force "$name" >/dev/null 2>&1 || true
}
trap cleanup EXIT INT TERM

timeout 300 docker build --quiet --tag "$name" preview >/dev/null
# No volume, socket or variable from the host is passed in. The inner timeout stops the container even if this script dies.
docker run --detach --rm --name "$name" \
  --publish 127.0.0.1:4173:4173 \
  --user 1000:1000 --read-only --cap-drop ALL --security-opt no-new-privileges \
  --cpus 1 --memory 256m --memory-swap 256m --pids-limit 64 \
  "$name" timeout 600 node server.mjs >/dev/null

for _ in $(seq 30); do
  if curl --fail --silent --max-time 2 --output /dev/null "$url"; then ready=1; break; fi
  sleep 1
done
if [ -z "${ready:-}" ]; then echo "The preview did not start." >&2; exit 1; fi

timeout 300 "$@"
echo "Preview command finished."
