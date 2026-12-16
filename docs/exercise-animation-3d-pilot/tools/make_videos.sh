#!/bin/sh
# Composites the transparent frames onto the app's light and dark backgrounds and encodes looping H.264 MP4s,
# then the review grids. Run after tools/render_all.sh.
#   out/mp4/<exercise>.<body>.<camera>-<light|dark>.mp4   720 x 720, 30 fps, the loop is frames 0..N-1
#   out/grid-<view>-<light|dark>.mp4                      side by side, labelled
set -eu
cd "$(dirname "$0")/.."
LIGHT=0xF5F5F5 # bg, light theme (apps/mobile/src/ui/tokens.ts)
DARK=0x151515  # surface, dark theme
LABELS=$(mktemp -d)
mkdir -p out/mp4
[ "${1:-}" = grids ] || for dir in out/frames/*; do
  name=$(basename "$dir")
  for theme in light dark; do
    [ $theme = light ] && c=$LIGHT || c=$DARK
    ffmpeg -loglevel error -y -framerate 30 -i "$dir/%04d.png" \
      -filter_complex "color=c=$c:s=720x720:r=30[bg];[bg][0]overlay=format=auto:shortest=1,format=yuv420p" \
      -c:v libx264 -preset slow -crf 22 -movflags +faststart "out/mp4/$name-$theme.mp4"
  done
done

label() { # exercise.body.camera -> text
  ex=$(echo "$1" | cut -d. -f1); body=$(echo "$1" | cut -d. -f2); cam=$(echo "$1" | cut -d. -f3)
  case $ex in back-squat) e="Back squat";; romanian-deadlift) e="Romanian deadlift";; pull-up) e="Pull-up";; esac
  echo "$e, $body, $cam"
}

grid() { # out-name columns clip...
  out=$1; cols=$2; shift 2
  for theme in light dark; do
    [ $theme = light ] && fg=222222 || fg=EEEEEE
    inputs=""; filt=""; i=0; longest=0
    for clip in "$@"; do
      n=$(ls "out/frames/$clip" | wc -l | tr -d ' ')
      [ "$n" -gt "$longest" ] && longest=$n
      swift tools/label.swift "$LABELS/$i-$theme.png" $fg "$(label "$clip")" "Needs coach review"
      inputs="$inputs -stream_loop -1 -i out/mp4/$clip-$theme.mp4"
      filt="$filt[$i:v]scale=480:480[s$i];"
      i=$((i + 1))
    done
    layout=""; k=0
    while [ $k -lt $i ]; do
      [ $k -gt 0 ] && layout="$layout|"
      layout="$layout$(( (k % cols) * 480 ))_$(( (k / cols) * 480 ))"
      k=$((k + 1))
    done
    # Labels are extra inputs after the videos, one per clip, laid over its top-left corner.
    k=0
    while [ $k -lt $i ]; do
      inputs="$inputs -i $LABELS/$k-$theme.png"
      filt="$filt[s$k][$((i + k)):v]overlay=0:0[v$k];"
      k=$((k + 1))
    done
    tags=""; k=0; while [ $k -lt $i ]; do tags="$tags[v$k]"; k=$((k + 1)); done
    # shellcheck disable=SC2086
    ffmpeg -loglevel error -y $inputs -filter_complex "$filt${tags}xstack=inputs=$i:layout=$layout,format=yuv420p" \
      -t "$(echo "scale=3; $longest / 30" | bc)" -c:v libx264 -preset slow -crf 23 -movflags +faststart "out/$out-$theme.mp4"
  done
}

grid grid-three-quarter 3 back-squat.male.three-quarter romanian-deadlift.male.three-quarter pull-up.male.three-quarter \
  back-squat.female.three-quarter romanian-deadlift.female.three-quarter pull-up.female.three-quarter
grid grid-side 2 back-squat.male.side romanian-deadlift.male.side back-squat.female.side romanian-deadlift.female.side
ls -l out/mp4 out/grid-*.mp4
