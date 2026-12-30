#!/usr/bin/env bash
# madrid-mg: encode final mp4 (+ light, poster, sheet) from captured frames + voice + music/sfx.
set -euo pipefail
OUT=/tmp/mm_out
FR="$OUT/frames"
VOICE="${REPO_ROOT:-.}/madrid-mg/voice.mp3"
FPS=30
DUR=$(python3 -c "import json;print(json.load(open('$OUT/report.json'))['duration'])")
NFR=$(ls "$FR"/f_*.jpg | wc -l)
echo "DUR=$DUR NFR=$NFR"
[ -f "$VOICE" ] || { echo "missing voice.mp3"; exit 1; }
[ -f "$OUT/music_sfx.wav" ] || { echo "missing music_sfx.wav"; exit 1; }
[ "$NFR" -gt 100 ] || { echo "too few frames"; exit 1; }

MIX="[1:a]aresample=48000,aformat=channel_layouts=stereo,volume=1.0,apad=whole_dur=$DUR[v];[2:a]aresample=48000,aformat=channel_layouts=stereo,volume=1.0[s];[v][s]amix=inputs=2:duration=longest:normalize=0,alimiter=limit=0.95:level=disabled[a]"

echo "== full (crf 20) =="
ffmpeg -hide_banner -loglevel warning -y -framerate $FPS -start_number 1 -i "$FR/f_%05d.jpg" -i "$VOICE" -i "$OUT/music_sfx.wav" \
  -filter_complex "$MIX" -map 0:v -map "[a]" -t "$DUR" -r $FPS \
  -c:v libx264 -preset slow -crf 20 -profile:v high -level 4.2 -pix_fmt yuv420p \
  -c:a aac -b:a 192k -ar 48000 -ac 2 -movflags +faststart \
  "$OUT/madrid-mg-2026-12-30.mp4"

probe() {
  ffprobe -v error -select_streams v:0 -show_entries stream=codec_name,width,height,r_frame_rate,nb_frames,pix_fmt:format=duration,size,bit_rate -of default=nw=1 "$1" | tr '\n' ' '; echo
}
echo "FULL: $(probe "$OUT/madrid-mg-2026-12-30.mp4")"

echo "== light (2-pass, target <= 15.2 MB) =="
encode_light() {
  local vk="$1"
  ffmpeg -hide_banner -loglevel warning -y -framerate $FPS -start_number 1 -i "$FR/f_%05d.jpg" \
    -c:v libx264 -preset slow -b:v "${vk}k" -maxrate "$((vk + 250))k" -bufsize "$((vk * 2))k" \
    -profile:v high -level 4.2 -pix_fmt yuv420p -pass 1 -passlogfile "$OUT/pass" -an -f null /dev/null
  ffmpeg -hide_banner -loglevel warning -y -framerate $FPS -start_number 1 -i "$FR/f_%05d.jpg" -i "$VOICE" -i "$OUT/music_sfx.wav" \
    -filter_complex "$MIX" -map 0:v -map "[a]" -t "$DUR" -r $FPS \
    -c:v libx264 -preset slow -b:v "${vk}k" -maxrate "$((vk + 250))k" -bufsize "$((vk * 2))k" \
    -profile:v high -level 4.2 -pix_fmt yuv420p -pass 2 -passlogfile "$OUT/pass" \
    -c:a aac -b:a 96k -ar 48000 -ac 2 -movflags +faststart \
    "$OUT/madrid-mg-2026-12-30-light.mp4"
}
VKBPS=$(python3 -c "dur=float('$DUR'); target=15.2*1024*1024; print(int(max(700, target*8/dur/1000 - 96)))")
echo "target video bitrate ${VKBPS}k"
encode_light "$VKBPS"
SZ=$(stat -c%s "$OUT/madrid-mg-2026-12-30-light.mp4")
if [ "$SZ" -gt 16000000 ]; then
  echo "light too big ($SZ), retrying at 1150k"
  encode_light 1150
fi
SZ=$(stat -c%s "$OUT/madrid-mg-2026-12-30-light.mp4")
echo "LIGHT bytes: $SZ"
echo "LIGHT: $(probe "$OUT/madrid-mg-2026-12-30-light.mp4")"

echo "== poster + sheet =="
FULL="$OUT/madrid-mg-2026-12-30.mp4"
ffmpeg -hide_banner -loglevel warning -y -ss 2.9 -i "$FULL" -frames:v 1 -q:v 2 "$OUT/madrid-mg-2026-12-30-poster.jpg"

TIMES="0.86 1.75 2.9 9.0 17.69 26.46 35.15 43.92 49.74 59.58 73.02 82.4"
IN=()
for t in $TIMES; do IN+=(-ss "$t" -i "$FULL"); done
FC=""; STACK=""; LAYOUT=""
n=0
for t in $TIMES; do
  FC+="[$n:v]scale=270:480,setsar=1[v$n];"
  STACK+="[v$n]"
  col=$((n % 4)); row=$((n / 4))
  [ -n "$LAYOUT" ] && LAYOUT+="|"
  LAYOUT+="$((col * 270))_$((row * 480))"
  n=$((n + 1))
done
ffmpeg -hide_banner -loglevel warning -y "${IN[@]}" \
  -filter_complex "${FC}${STACK}xstack=inputs=12:layout=$LAYOUT:fill=black[o]" \
  -map "[o]" -frames:v 1 -q:v 3 "$OUT/madrid-mg-2026-12-30-sheet.jpg"

echo "== audio check =="
ffprobe -v error -select_streams a:0 -show_entries stream=codec_name,sample_rate,channels,bit_rate:format=duration -of default=nw=1 "$FULL" | tr '\n' ' '; echo
ls -la "$OUT"/*.mp4 "$OUT"/*.jpg
