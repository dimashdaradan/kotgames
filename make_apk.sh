#!/bin/bash
# ============================================================
# Builds STANDOFF 2 Android app (installable APK)
#   ./make_apk.sh   ->  android-app/standoff2-app.apk
# ============================================================
set -e
SDK=$HOME/android-setup/sdk
JH=$HOME/android-setup/jdk-17.0.13+11/Contents/Home
BT=$SDK/build-tools/35.0.0
PLAT=$SDK/platforms/android-35/android.jar
APP=$HOME/OpenCodeProject/html_game/android-app

export PATH=$JH/bin:$PATH
mkdir -p "$APP/build"

echo "[1/6] copying web assets into the app..."
mkdir -p "$APP/assets"
mkdir -p "$APP/assets/libs"
cp "$APP/../index.html" "$APP/assets/index.html"
cp "$APP/../style.css" "$APP/assets/style.css"
cp "$APP/../game.js" "$APP/assets/game.js"
cp "$APP/../libs/three.min.js" "$APP/assets/libs/three.min.js"
# default LAN server baked into the build (override with: LAN_HOST=192.168.1.5:8767 ./make_apk.sh)
LAN_HOST_VAL="${LAN_HOST:-10.0.2.2:8767}"
echo "// default LAN game server (baked at build: $LAN_HOST_VAL)" > "$APP/assets/lanhost.js"
echo "window.APP_DEFAULT_HOST = '$LAN_HOST_VAL';" >> "$APP/assets/lanhost.js"

echo "[2/6] aapt2 compile resources..."
"$BT/aapt2" compile --dir "$APP/res" -o "$APP/build/res.zip" 2>/dev/null || true
rm -rf "$APP/build/gen"; mkdir -p "$APP/build/gen"

echo "[3/6] aapt2 link (manifest + assets)..."
"$BT/aapt2" link \
  -o "$APP/build/base.apk" \
  -I "$PLAT" \
  --manifest "$APP/AndroidManifest.xml" \
  -A "$APP/assets" \
  --java "$APP/build/gen" \
  --auto-add-overlay

echo "[4/6] javac..."
rm -rf "$APP/build/classes"; mkdir -p "$APP/build/classes"
find "$APP/build/gen" "$APP/java" -name "*.java" > "$APP/build/sources.txt"
"$JH/bin/javac" -classpath "$PLAT" -d "$APP/build/classes" -source 8 -target 8 @"$APP/build/sources.txt"

echo "[5/6] d8 -> classes.dex..."
"$BT/d8" --release --lib "$PLAT" --output "$APP/build" $(find "$APP/build/classes" -name "*.class")
(cd "$APP/build" && zip -q base.apk classes.dex)

echo "[6/6] signing..."
KS="$APP/debug.keystore"
if [ ! -f "$KS" ]; then
  "$JH/bin/keytool" -genkeypair -keystore "$KS" -alias standoff2 \
    -storepass android -keypass android -dname "CN=Standoff2" -keyalg RSA -validity 10000
fi
"$BT/apksigner" sign --ks "$KS" --ks-pass pass:android --key-pass pass:android \
  --out "$APP/standoff2-app.apk" "$APP/build/base.apk"

ls -la "$APP/standoff2-app.apk"
echo "DONE: $APP/standoff2-app.apk"
