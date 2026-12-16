#!/bin/sh
# Render every clip and camera to out/frames/<exercise>.<body>.<camera>/ and log the time per clip.
set -e
cd "$(dirname "$0")/.."
BLENDER=${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}
mkdir -p out
: > out/render-times.txt
for body in male female; do
  for clip in back-squat:three-quarter back-squat:side romanian-deadlift:three-quarter romanian-deadlift:side pull-up:three-quarter; do
    ex=${clip%%:*}; cam=${clip##*:}
    dir=out/frames/$ex.$body.$cam
    rm -rf "$dir"
    line=$("$BLENDER" -b "build/$ex.$body.blend" -P tools/render_clip.py -- "$cam" "$dir" 2>&1 | grep RENDERED)
    echo "$ex.$body.$cam $line" | tee -a out/render-times.txt
  done
done
