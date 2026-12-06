#!/bin/bash
# Copies the shared web game (VoxelCraft) into Android assets.
set -e
cd "$(dirname "$0")"
rm -rf assets
mkdir -p assets/js/lib
cp ../game.html assets/index.html
cp ../css/style.css assets/style.css
cp ../js/*.js assets/js/
cp ../js/lib/three.min.js assets/js/lib/ 2>/dev/null || cp ../libs/three.min.js assets/js/lib/three.min.js
echo "assets copied:"
ls assets assets/js | head -25
