#!/bin/zsh
set -euo pipefail

# Offline-friendly macOS app build. electron-builder can still be used to create
# distributable DMG files, while this script always creates a launchable .app.
ROOT_DIR="${0:A:h:h}"
ELECTRON_APP="$ROOT_DIR/node_modules/electron/dist/Electron.app"
OUTPUT_DIR="$ROOT_DIR/dist"
OUTPUT_APP="$OUTPUT_DIR/Diskora.app"

if [[ ! -d "$ELECTRON_APP" ]]; then
  print -u2 "Electron não foi encontrado. Execute npm install primeiro."
  exit 1
fi

rm -rf "$OUTPUT_APP"
mkdir -p "$OUTPUT_DIR"
ditto "$ELECTRON_APP" "$OUTPUT_APP"
mkdir -p "$OUTPUT_APP/Contents/Resources/app"
ditto "$ROOT_DIR/src" "$OUTPUT_APP/Contents/Resources/app/src"
cp "$ROOT_DIR/package.json" "$OUTPUT_APP/Contents/Resources/app/package.json"

if [[ -f "$ROOT_DIR/src/assets/Diskora.icns" ]]; then
  cp "$ROOT_DIR/src/assets/Diskora.icns" "$OUTPUT_APP/Contents/Resources/Diskora.icns"
  rm -f "$OUTPUT_APP/Contents/Resources/electron.icns"
fi

PLIST="$OUTPUT_APP/Contents/Info.plist"
/usr/libexec/PlistBuddy -c 'Set :CFBundleDisplayName Diskora' "$PLIST"
/usr/libexec/PlistBuddy -c 'Set :CFBundleName Diskora' "$PLIST"
/usr/libexec/PlistBuddy -c 'Set :CFBundleIdentifier io.diskora.app' "$PLIST"
if [[ -f "$ROOT_DIR/src/assets/Diskora.icns" ]]; then
  /usr/libexec/PlistBuddy -c 'Set :CFBundleIconFile Diskora' "$PLIST"
fi

# A local ad-hoc signature lets macOS validate the modified application bundle.
codesign --force --deep --sign - "$OUTPUT_APP"
print "App criada: $OUTPUT_APP"
