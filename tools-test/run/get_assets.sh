#!/bin/bash
set -e
mkdir -p tools-test/assets
if [ ! -s tools-test/assets/Amiri-Bold.ttf ]; then
  curl -fsSL --retry 3 https://raw.githubusercontent.com/google/fonts/main/ofl/amiri/Amiri-Bold.ttf -o tools-test/assets/Amiri-Bold.ttf
  curl -fsSL --retry 3 https://raw.githubusercontent.com/google/fonts/main/ofl/amiri/Amiri-Regular.ttf -o tools-test/assets/Amiri-Regular.ttf
fi
if ! command -v ffmpeg >/dev/null 2>&1; then
  sudo apt-get update -qq
  sudo apt-get install -y -qq ffmpeg
fi
echo "assets ok; $(ffmpeg -version | head -1)"
