#!/bin/bash
# Both figure bodies from nothing: the body, then the app's muscle map painted on it.
#   tools/build_figures.sh [texture size]
cd "$(dirname "$0")/.." || exit 1
B=/Applications/Blender.app/Contents/MacOS/Blender
one() {
  $B -b --factory-startup -P tools/figure_body.py -- "$1" "$PWD/characters/figure/$1.blend" 2>&1 | grep -E "FIGURE|Error|KEYS|RAISED"
  ./py tools/figure_regions.py "$1" "$2" | grep REGIONS
}
one male "${1:-4096}" & one female "${1:-4096}" & wait
