#!/bin/sh
# Optional art regeneration. The release build embeds the checked-in WebPs.
set -eu
cd "$(dirname "$0")/.."
mkdir -p .build/config assets
export XDG_CONFIG_HOME="$PWD/.build/config"
render() {
  blender -b -t 4 --python-exit-code 1 -P tools/art.py -- --scene "$1" --size "$2" --quality "$3" --output "$PWD/.build/$1.png" > ".build/$1.log" 2>&1 || { tail ".build/$1.log"; exit 1; }
  tail -4 ".build/$1.log"
}
render duck 720 64
render balloon 470 36
render bay 2240 22
python3 tools/pack_art.py
