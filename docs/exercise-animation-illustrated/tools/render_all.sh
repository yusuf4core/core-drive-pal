#!/bin/sh
# Renders, composites and exports every clip. Run overnight (about 25 minutes on an M5), after tools/build_clip.py.
#   out/render/<clip>/{fill,lines}/####.png   raw passes (git-ignored)
#   out/frames/<clip>/{light,dark}/####.png    composited, transparent (git-ignored)
#   out/webp/<clip>-<light|dark>.webp          animated, looping, with alpha
#   out/poster/<clip>-<light|dark>.png         one still per clip and theme
#   out/render-times.txt
set -eu
cd "$(dirname "$0")/.."
B=/Applications/Blender.app/Contents/MacOS/Blender
CLIPS="back-squat.male romanian-deadlift.male pull-up.male back-squat.female romanian-deadlift.female pull-up.female"
: > out/render-times.txt
for c in $CLIPS; do
  rm -rf "out/render/$c" "out/frames/$c"
  $B -b "build/$c.blend" -P tools/render_clip.py -- "$PWD/out/render/$c" 2>/dev/null | grep RENDERED | sed "s/^/$c /" >> out/render-times.txt
  $B -b --factory-startup -P tools/composite.py -- "$PWD/out/render/$c" "$PWD/out/frames/$c" 2>/dev/null | grep COMPOSITED
done
python3 tools/make_webp.py
cat out/render-times.txt
