#!/bin/bash
# Builds BlockBlast APK (no gradle — Android SDK build-tools directly).
set -e
cd "$(dirname "$0")"
bash assets_copy.sh

SDK=${ANDROID_SDK:-$HOME/android-setup/sdk}
BT=$SDK/build-tools/35.0.0
PLATFORM=$SDK/platforms/android-35/android.jar
JDK=${JAVA_HOME:-$HOME/android-setup/jdk-17.0.13+11/Contents/Home}
export JAVA_HOME="$JDK"
export PATH="$JDK/bin:$BT:$PATH"
rm -rf build
mkdir -p build/classes build/dex

echo "== 1. resources =="
$BT/aapt2 compile --dir res -o build/res.zip
$BT/aapt2 link -o build/base.apk -I $PLATFORM --manifest AndroidManifest.xml build/res.zip --java build

echo "== 2. java compile =="
$JDK/bin/javac -classpath $PLATFORM -d build/classes java/com/blockblast/app/*.java build/com/blockblast/app/R.java

echo "== 3. dex =="
$BT/d8 --release --lib $PLATFORM --min-api 24 --output build/dex $(find build/classes -name '*.class')

echo "== 4. package =="
rm -rf build/root build/app.apk
mkdir -p build/root
cd build/root
$JDK/bin/jar xf ../base.apk
cp ../dex/classes.dex .
if [ -d ../../assets ]; then
  mkdir -p assets
  cp -r ../../assets/* assets/ 2>/dev/null || true
fi
zip -qrX -9 ../app-raw.apk . -x resources.arsc
zip -0 -X ../app-raw.apk resources.arsc
cd ../..

echo "== 5. align =="
$BT/zipalign -f 4 build/app-raw.apk build/app-aligned.apk

echo "== 6. sign =="
KS=debug.keystore   # kept outside build/ so signatures stay stable across builds
if [ ! -f $KS ]; then
  $JDK/bin/keytool -genkeypair -keystore $KS -storepass blockblast -keypass blockblast \
    -alias bb -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=BlockBlast"
fi
$BT/apksigner sign --ks $KS --ks-pass pass:blockblast --out build/BlockBlast.apk build/app-aligned.apk

echo "APK: $(pwd)/build/BlockBlast.apk"
