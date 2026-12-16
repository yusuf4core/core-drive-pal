#!/bin/bash
# Review grids: each character's reference sheet next to its three clips, on the app's light and dark backgrounds.
#   out/grid-<light|dark>.mp4   animated (H.264, loops by the longest clip)
#   out/grid-<light|dark>.png   one still from it
# Run after tools/render_all.sh. Labels are drawn by the 3D pilot's tools/label.swift (Geist).
set -eu
cd "$(dirname "$0")/.."
LABEL=../exercise-animation-3d-pilot/tools/label.swift
L=$(mktemp -d)
bg() { [ "$1" = light ] && echo 0xF5F5F5 || echo 0x151515; }  # apps/mobile/src/ui tokens: bg light, surface dark
fg() { [ "$1" = light ] && echo 222222 || echo EEEEEE; }
name() { case $1 in back-squat) echo "Back squat";; romanian-deadlift) echo "Romanian deadlift";; pull-up) echo "Pull-up";; esac; }
EX=(back-squat romanian-deadlift pull-up)
for theme in light dark; do
  ins=(); f=""; i=0; tags=""
  for body in male female; do
    # The sheet, scaled to the row height (480), with its label.
    ins+=(-loop 1 -i "reference/$body-sheet.webp")
    swift $LABEL "$L/$i-$theme.png" $(fg $theme) "Reference sheet, $body" "Target look"
    f="$f[$i:v]scale=720:480,setsar=1[v$i];"; i=$((i + 1))
    for ex in "${EX[@]}"; do
      ins+=(-framerate 30 -stream_loop -1 -i "out/frames/$ex.$body/$theme/%04d.png")
      swift $LABEL "$L/$i-$theme.png" $(fg $theme) "$(name $ex), $body" "Needs coach review"
      f="$f color=$(bg $theme):s=480x480:r=30[bg$i];[$i:v]scale=480:480[s$i];[bg$i][s$i]overlay=shortest=1[v$i];"
      i=$((i + 1))
    done
  done
  n=$i; k=0
  while [ $k -lt $n ]; do
    ins+=(-i "$L/$k-$theme.png")
    f="$f[v$k][$((n + k)):v]overlay=0:0[w$k];"; tags="$tags[w$k]"; k=$((k + 1))
  done
  layout="0_0|720_0|1200_0|1680_0|0_480|720_480|1200_480|1680_480"
  ffmpeg -loglevel error -y "${ins[@]}" -filter_complex "$f${tags}xstack=inputs=$n:layout=$layout:fill=$(bg $theme),format=yuv420p" \
    -t 4.8 -r 30 -c:v libx264 -preset slow -crf 22 -movflags +faststart "out/grid-$theme.mp4"
  ffmpeg -loglevel error -y -ss 2.6 -i "out/grid-$theme.mp4" -frames:v 1 "out/grid-$theme.png"
done
ls -l out/grid-*
