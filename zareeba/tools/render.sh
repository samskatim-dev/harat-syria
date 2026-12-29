#!/usr/bin/env bash
# zareeba: encode final mp4 (1080x1920, 30fps, audio from WebAudio offline render)
set -euo pipefail
OUT="${OUT_DIR:-/tmp/zb_out}"
FR="$OUT/frames"
FPS=30
DUR=68.4
MUX="[1:a]aresample=48000,aformat=channel_layouts=stereo,volume=1.0,alimiter=limit=0.95:level=disabled[a]"
ffmpeg -hide_banner -loglevel warning -y -framerate $FPS -start_number 1 -i "$FR/f_%05d.jpg" -i "$OUT/audio.wav" \
  -filter_complex "$MUX" -map 0:v -map "[a]" -t "$DUR" -r $FPS \
  -c:v libx264 -preset slow -crf 19 -profile:v high -level 4.2 -pix_fmt yuv420p \
  -c:a aac -b:a 192k -ar 48000 -ac 2 -movflags +faststart \
  "$OUT/zareeba-2026-12-29.mp4"
ffmpeg -hide_banner -loglevel warning -y -framerate $FPS -start_number 1 -i "$FR/f_%05d.jpg" -i "$OUT/audio.wav" \
  -filter_complex "$MUX" -map 0:v -map "[a]" -t "$DUR" -r $FPS \
  -c:v libx264 -preset slow -b:v 2400k -maxrate 2900k -bufsize 5000k -profile:v high -level 4.2 -pix_fmt yuv420p \
  -c:a aac -b:a 128k -ar 48000 -ac 2 -movflags +faststart \
  "$OUT/zareeba-2026-12-29-light.mp4"
ls -la "$OUT"/*.mp4
