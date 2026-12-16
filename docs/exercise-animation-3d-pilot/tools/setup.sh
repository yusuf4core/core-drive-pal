#!/bin/sh
# Installs what the 3D pilot needs on a Mac: Blender and ffmpeg (Homebrew), MPFB 2.0.18 (MakeHuman for Blender) and
# three CC0 MakeHuman asset packs. Every download is checked against the SHA-256 recorded here. See LICENCES.md.
#
#   sh tools/setup.sh
set -eu
CACHE=${CACHE:-"$HOME/Downloads/mh-assets"}
BLENDER=${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}
USER_DATA="$HOME/Library/Application Support/Blender/5.3/extensions/.user/user_default/mpfb/data"
PACKS=https://files.makehumancommunity.org/asset_packs

command -v ffmpeg >/dev/null || brew install ffmpeg
[ -x "$BLENDER" ] || brew install --cask blender

mkdir -p "$CACHE"
fetch() { # url file sha256
  if [ ! -f "$CACHE/$2" ]; then curl -fL -o "$CACHE/$2" "$1"; fi
  echo "$3  $CACHE/$2" | shasum -a 256 -c -
}
fetch "https://extensions.blender.org/download/sha256:c075b3e9b94b8e5556a5f03f4653602d02ea306de08126e8f55ed6dee28a2dad/add-on-mpfb-v2.0.18.zip" \
  add-on-mpfb-v2.0.18.zip c075b3e9b94b8e5556a5f03f4653602d02ea306de08126e8f55ed6dee28a2dad
fetch "$PACKS/makehuman_system_assets/makehuman_system_assets_cc0.zip" \
  makehuman_system_assets_cc0.zip b542127a8e25547c7c29c19f2d1d2adb9a664c80396ecd694095dbc8028a0107
fetch "$PACKS/shirts01/shirts01_cc0.zip" shirts01_cc0.zip a5a723b0e84a109bb190fcfeac7f1de4138d875da3e30fe5b3340eac9f38bcd3
fetch "$PACKS/pants01/pants01_cc0.zip" pants01_cc0.zip e4e0ec60db34f279be291a83cfd7b342a7c5cf09bb7676682a5f39f4f6ac4ad9

"$BLENDER" -b --factory-startup --command extension install-file -r user_default --enable "$CACHE/add-on-mpfb-v2.0.18.zip"
mkdir -p "$USER_DATA"
for z in makehuman_system_assets_cc0 shirts01_cc0 pants01_cc0; do
  unzip -oq "$CACHE/$z.zip" -d "$USER_DATA"
done
echo "Ready. Next: blender -b --factory-startup -P tools/make_bodies.py"
