#!/usr/bin/env bash
# football-zero: encode final mp4 (+ light, poster, sheet) from captured frames + voice + sfx.
set -euo pipefail
OUT=/tmp/fz_out
FR="$OUT/frames"
VOICE="${REPO_ROOT:-.}/football-zero/voice.mp3"
FPS=30
DUR=$(python3 -c "import json;print(json.load(open('$OUT/report.json'))['duration'])")
NFR=$(ls "$FR"/f_*.jpg | wc -l)
echo "DUR=$DUR NFR=$NFR"
[ -f "$VOICE" ] || { echo "missing voice.mp3"; exit 1; }
[ "$NFR" -gt 100 ] || { echo "too few frames"; exit 1; }

MIX="[1:a]aresample=48000,aformat=channel_layouts=stereo,volume=1.0[v];[2:a]aresample=48000,aformat=channel_layouts=stereo,volume=0.9[s];[v][s]amix=inputs=2:duration=longest:dropout_transition=0,volume=2,alimiter=limit=0.95:level=disabled[a]"

echo "== full (crf 20) =="
ffmpeg -hide_banner -loglevel warning -y -framerate $FPS -start_number 1 -i "$FR/f_%05d.jpg" -i "$VOICE" -i "$OUT/sfx.wav" \
  -filter_complex "$MIX" -map 0:v -map "[a]" -t "$DUR" -r $FPS \
  -c:v libx264 -preset slow -crf 20 -profile:v high -level 4.2 -pix_fmt yuv420p \
  -c:a aac -b:a 192k -ar 48000 -ac 2 -movflags +faststart \
  "$OUT/football-zero-2026-12-28.mp4"

probe() {
  ffprobe -v error -select_streams v:0 -show_entries stream=codec_name,width,height,r_frame_rate,nb_frames,pix_fmt:format=duration,size,bit_rate -of default=nw=1 "$1" | tr '\n' ' '; echo
}
echo "FULL: $(probe "$OUT/football-zero-2026-12-28.mp4")"

echo "== light (2-pass, target <= 15.2 MB) =="
encode_light() {
  local vk="$1"
  ffmpeg -hide_banner -loglevel warning -y -framerate $FPS -start_number 1 -i "$FR/f_%05d.jpg" \
    -c:v libx264 -preset slow -b:v "${vk}k" -maxrate "$((vk + 250))k" -bufsize "$((vk * 2))k" \
    -profile:v high -level 4.2 -pix_fmt yuv420p -pass 1 -passlogfile "$OUT/pass" -an -f null /dev/null
  ffmpeg -hide_banner -loglevel warning -y -framerate $FPS -start_number 1 -i "$FR/f_%05d.jpg" -i "$VOICE" -i "$OUT/sfx.wav" \
    -filter_complex "$MIX" -map 0:v -map "[a]" -t "$DUR" -r $FPS \
    -c:v libx264 -preset slow -b:v "${vk}k" -maxrate "$((vk + 250))k" -bufsize "$((vk * 2))k" \
    -profile:v high -level 4.2 -pix_fmt yuv420p -pass 2 -passlogfile "$OUT/pass" \
    -c:a aac -b:a 96k -ar 48000 -ac 2 -movflags +faststart \
    "$OUT/football-zero-2026-12-28-light.mp4"
}
VKBPS=$(python3 -c "dur=float('$DUR'); target=15.2*1024*1024; print(int(max(700, target*8/dur/1000 - 96)))")
echo "target video bitrate ${VKBPS}k"
encode_light "$VKBPS"
SZ=$(stat -c%s "$OUT/football-zero-2026-12-28-light.mp4")
if [ "$SZ" -gt 16000000 ]; then
  echo "light too big ($SZ), retrying at 1400k"
  encode_light 1400
fi
echo "LIGHT: $(probe "$OUT/football-zero-2026-12-28-light.mp4")"

echo "== poster + sheet =="
ffmpeg -hide_banner -loglevel warning -y -ss 63.0 -i "$OUT/football-zero-2026-12-28.mp4" -frames:v 1 -q:v 2 "$OUT/football-zero-2026-12-28-poster.jpg"
SFPS=$(python3 -c "dur=float('$DUR'); print(round(12.0/dur, 5))")
ffmpeg -hide_banner -loglevel warning -y -i "$OUT/football-zero-2026-12-28.mp4" -vf "fps=${SFPS},scale=270:480,tile=4x3" -frames:v 1 -q:v 3 "$OUT/football-zero-2026-12-28-sheet.jpg"

echo "== audio check =="
ffprobe -v error -select_streams a:0 -show_entries stream=codec_name,sample_rate,channels,bit_rate:format=duration -of default=nw=1 "$OUT/football-zero-2026-12-28.mp4" | tr '\n' ' '; echo
ls -la "$OUT"/*.mp4 "$OUT"/*.jpg
