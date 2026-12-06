#!/bin/bash
# Boots the AOSP emulator with STANDOFF 2 installed.
SDK="$HOME/android-setup/sdk"
export ANDROID_SDK_ROOT="$SDK"
# 1) boot emulator (visible window)
"$SDK/emulator/emulator" -avd standoff_test -gpu auto -memory 3072 -cores 4 &
EMU=$!
# 2) wait for boot
"$SDK/platform-tools/adb" wait-for-device
until [ "$("$SDK/platform-tools/adb" shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = "1" ]; do sleep 2; done
# 3) (re)install the latest game APK and launch it
"$SDK/platform-tools/adb" install -r "$HOME/OpenCodeProject/html_game/android-app/standoff2-app.apk"
"$SDK/platform-tools/adb" shell am start -n com.standoff2.game/.MainActivity
echo "STANDOFF 2 is running on the emulator. Close this window to stop."
wait $EMU
