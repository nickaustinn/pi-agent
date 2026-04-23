#!/usr/bin/env bash
# Download a starter set of Piper voices. Voice models are ~60-115MB each.
# Browse more at https://huggingface.co/rhasspy/piper-voices
set -euo pipefail

BASE="https://huggingface.co/rhasspy/piper-voices/resolve/main"
DEST="$(dirname "$0")/voices"
mkdir -p "$DEST"

VOICES=(
  "en/en_US/amy/medium/en_US-amy-medium"
  "en/en_US/ryan/high/en_US-ryan-high"
  "en/en_GB/alba/medium/en_GB-alba-medium"
  "en/en_US/lessac/medium/en_US-lessac-medium"
)

for v in "${VOICES[@]}"; do
  name="$(basename "$v")"
  for ext in onnx onnx.json; do
    out="$DEST/$name.$ext"
    if [ -f "$out" ]; then
      echo "skip $name.$ext (already present)"
      continue
    fi
    echo "fetching $name.$ext..."
    curl -fsSL -o "$out" "$BASE/$v.$ext"
  done
done

echo "done. voices in $DEST"
