#!/usr/bin/env bash
# Symlink every skill in ./skills into ~/.claude/skills so Claude Code can discover them.
# Re-run after pulling updates. Use --copy to copy instead of symlink.
set -euo pipefail

MODE="symlink"
[ "${1:-}" = "--copy" ] && MODE="copy"

SRC="$(cd "$(dirname "$0")/skills" && pwd)"
DEST="$HOME/.claude/skills"
mkdir -p "$DEST"

for d in "$SRC"/*/; do
  name="$(basename "$d")"
  target="$DEST/$name"
  rm -rf "$target"
  if [ "$MODE" = "copy" ]; then
    cp -R "$d" "$target"
    echo "copied  $name"
  else
    ln -s "$d" "$target"
    echo "linked  $name"
  fi
done

echo "Done ($MODE) → $DEST"
