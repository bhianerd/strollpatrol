#!/bin/bash
# Build phase: copies the game page (web/, with core/ and the art) into the app or extension bundle as Web/.
# -L follows web/core, which links to ../core, so the bundle holds real files.
set -euo pipefail
SRC="$SRCROOT/../web/"
DEST="$TARGET_BUILD_DIR/$UNLOCALIZED_RESOURCES_FOLDER_PATH/Web/"
mkdir -p "$DEST"
rsync -aL --delete --exclude '.DS_Store' "$SRC" "$DEST"
test -f "$DEST/index.html" && test -f "$DEST/core/game.js" && test -f "$DEST/art/cat8-1.png"
