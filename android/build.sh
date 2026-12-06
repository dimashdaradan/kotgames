#!/bin/bash
# ============================================================
# SHERIFGUN1 — builds a standalone installable APK.
#   ./build.sh   ->  build/SHERIFGUN1.apk
# No Gradle required: uses Android SDK build-tools directly.
# ============================================================
set -e
cd "$(dirname "$0")"

SDK=${ANDROID_SDK:-$HOME/android-setup/sdk}
JDK=${JAVA_HOME:-$HOME/android-setup/jdk-17.0.13+11/Contents/Home}
BT=$SDK/build-tools/35.0.0
PLAT=$SDK/platforms/android-35/android.jar
APP="$PWD/app"

export PATH="$JDK/bin:$PATH"
echo "SDK : $SDK"
echo "JDK : $JDK"

# ---------- 1. copy the web branch into Android assets ----------
echo "[1/7] copying web/ into app assets…"
rm -rf "$APP/src/main/assets/game"
mkdir -p "$APP/src/main/assets/game"
cp -r ../web/index.html ../web/style.css ../web/game.js ../web/three.min.js "$APP/src/main/assets/game/"
# Android-only bridge: sets APP_ANDROID and LAN hints before the game boots
cat > "$APP/src/main/assets/game/android-bridge.js" <<'EOF'
/* injected on Android; the WebView also calls window.onAndroidHost() */
window.APP_ANDROID = true;
window.APP_LAN_PORT = 8787;
EOF
# add the bridge script tag to the Android copy only
python3 - "$APP/src/main/assets/game/index.html" <<'PY'
import sys, io
p = sys.argv[1]
html = io.open(p, encoding='utf-8').read()
if 'android-bridge.js' not in html:
    html = html.replace('<script src="game.js"></script>',
                        '<script src="android-bridge.js"></script>\n<script src="game.js"></script>')
    io.open(p, 'w', encoding='utf-8').write(html)
PY

# ---------- 2. resources ----------
echo "[2/7] compiling resources…"
rm -rf build
mkdir -p build/gen
"$BT/aapt2" compile --dir "$APP/src/main/res" -o build/res.zip
"$BT/aapt2" link -o build/base.apk \
  -I "$PLAT" \
  --manifest "$APP/src/main/AndroidManifest.xml" \
  -A "$APP/src/main/assets" \
  --java build/gen \
  --auto-add-overlay \
  build/res.zip

# ---------- 3. java ----------
echo "[3/7] compiling java…"
rm -rf build/classes
mkdir -p build/classes
find "$APP/src/main/java" build/gen -name "*.java" > build/sources.txt
"$JDK/bin/javac" -classpath "$PLAT" -d build/classes -source 8 -target 8 @build/sources.txt 2>&1 | grep -v "bootstrap class path" || true

# ---------- 4. dex ----------
echo "[4/7] creating classes.dex…"
"$BT/d8" --release --lib "$PLAT" --min-api 24 --output build $(find build/classes -name "*.class")

# ---------- 5. package ----------
echo "[5/7] packaging…"
rm -rf build/root build/app-raw.apk
mkdir -p build/root
(cd build/root && "$JDK/bin/jar" xf ../base.apk)
cp build/classes.dex build/root/
(cd build/root && zip -qrX -9 ../app-raw.apk . -x resources.arsc && zip -0 -X ../app-raw.apk resources.arsc)

# ---------- 6. align ----------
echo "[6/7] aligning…"
"$BT/zipalign" -f 4 build/app-raw.apk build/app-aligned.apk

# ---------- 7. sign ----------
echo "[7/7] signing…"
KS=build/debug.keystore
if [ ! -f "$KS" ]; then
  "$JDK/bin/keytool" -genkeypair -keystore "$KS" -alias sherifgun \
    -storepass sherifgun -keypass sherifgun \
    -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=SHERIFGUN1"
fi
"$BT/apksigner" sign --ks "$KS" --ks-pass pass:sherifgun --key-pass pass:sherifgun \
  --out build/SHERIFGUN1.apk build/app-aligned.apk

echo ""
echo "APK: $PWD/build/SHERIFGUN1.apk"
ls -lh build/SHERIFGUN1.apk
