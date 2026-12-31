#!/usr/bin/env bash
# style-test3d: encode final mp4 (1080x1920, 30fps) + light mp4 + poster + sheet
set -euo pipefail
OUT="${OUT_DIR:-/tmp/st3d_out}"
FR="$OUT/frames"
FPS=30
DUR="${DUR:-7.6}"
NAME="style-test3d"
MUX="[1:a]aresample=48000,aformat=channel_layouts=stereo,volume=1.0,alimiter=limit=0.95:level=disabled[a]"
ffmpeg -hide_banner -loglevel warning -y -framerate $FPS -start_number 1 -i "$FR/f_%05d.jpg" -i "$OUT/audio.wav" \
  -filter_complex "$MUX" -map 0:v -map "[a]" -t "$DUR" -r $FPS \
  -c:v libx264 -preset slow -crf 18 -profile:v high -level 4.2 -pix_fmt yuv420p \
  -c:a aac -b:a 192k -ar 48000 -ac 2 -movflags +faststart \
  "$OUT/$NAME.mp4"
ffmpeg -hide_banner -loglevel warning -y -framerate $FPS -start_number 1 -i "$FR/f_%05d.jpg" -i "$OUT/audio.wav" \
  -filter_complex "$MUX" -map 0:v -map "[a]" -t "$DUR" -r $FPS \
  -c:v libx264 -preset slow -b:v 2200k -maxrate 2700k -bufsize 4500k -profile:v high -level 4.2 -pix_fmt yuv420p \
  -c:a aac -b:a 128k -ar 48000 -ac 2 -movflags +faststart \
  "$OUT/$NAME-light.mp4"
ffmpeg -hide_banner -loglevel warning -y -ss 1.55 -i "$OUT/$NAME.mp4" -frames:v 1 -q:v 2 "$OUT/poster.jpg"
ffmpeg -hide_banner -loglevel warning -y -framerate $FPS -start_number 1 -i "$FR/f_%05d.jpg" \
  -vf "select='not(mod(n\,28))',scale=270:-1,tile=4x2" -frames:v 1 -q:v 3 "$OUT/sheet.jpg"
ffmpeg -hide_banner -i "$OUT/$NAME.mp4" 2>&1 | grep -E "Duration|Stream" || true
ls -la "$OUT"/*.mp4 "$OUT"/poster.jpg "$OUT"/sheet.jpg
