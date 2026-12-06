#!/bin/bash
# Copies the shared web game (blockblast-web) into Android assets.
set -e
cd "$(dirname "$0")"
mkdir -p assets
cp ../blockblast-web/index.html ../blockblast-web/style.css \
   ../blockblast-web/core.js ../blockblast-web/net.js ../blockblast-web/ui.js \
   assets/
echo "assets copied:"
ls -la assets/
