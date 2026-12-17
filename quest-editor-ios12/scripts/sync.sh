#!/bin/sh
# Builds the Safari 12 editor page (quest-editor-legacy) and copies it into the app as www/.
# Run before building in Xcode, and again after any change to quest-editor/index.html.
set -e
HERE="$(cd "$(dirname "$0")/.." && pwd)"
LEGACY="$HERE/../quest-editor-legacy"

(cd "$LEGACY" && npm run build)
rm -rf "$HERE/PipQuestIOS12/www"
cp -R "$LEGACY/www" "$HERE/PipQuestIOS12/www"
echo "Synced editor page to PipQuestIOS12/www"
