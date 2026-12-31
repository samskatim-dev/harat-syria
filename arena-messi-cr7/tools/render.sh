#!/usr/bin/env bash
set -euo pipefail
OUT=/tmp/am_out
FR="$OUT/frames"
FPS=30
DUR=$(python3 -c "import json;print(json.load(open('$OUT/report.json'))['duration'])")
NFR=$(ls "$FR"/f_*.jpg | wc -l)
echo "DUR=$DUR NFR=$NFR"
[ -f "$OUT/music_sfx.wav" ] || { echo "missing music_sfx.wav"; exit 1; }
[ "$NFR" -gt 100 ] || { echo "too few frames"; exit 1; }

NAME="arena-messi-cr7-2026-12-31"
ffmpeg -hide_banner -loglevel warning -y -framerate $FPS -start_number 1 -i "$FR/f_%05d.jpg" -i "$OUT/music_sfx.wav" \
  -map 0:v -map 1:a -t "$DUR" -r $FPS \
  -c:v libx264 -preset slow -crf 20 -profile:v high -level 4.2 -pix_fmt yuv420p \
  -c:a aac -b:a 192k -ar 48000 -ac 2 -movflags +faststart \
  "$OUT/$NAME.mp4"

probe() { ffprobe -v error -select_streams v:0 -show_entries stream=codec_name,width,height,r_frame_rate,nb_frames,pix_fmt:format=duration,size,bit_rate -of default=nw=1 "$1" | tr '\n' ' '; echo; }
echo "FULL: $(probe "$OUT/$NAME.mp4")"

echo "== light (2-pass, target <= 15.2 MB) =="
VKBPS=$(python3 -c "dur=float('$DUR'); target=15.2*1024*1024; print(int(max(700, target*8/dur/1000 - 96)))")
echo "target bitrate ${VKBPS}k"
encode_light() {
  local vk="$1"
  ffmpeg -hide_banner -loglevel warning -y -framerate $FPS -start_number 1 -i "$FR/f_%05d.jpg" \
    -c:v libx264 -preset slow -b:v "${vk}k" -maxrate "$((vk + 250))k" -bufsize "$((vk * 2))k" \
    -profile:v high -level 4.2 -pix_fmt yuv420p -pass 1 -passlogfile "$OUT/pass" -an -f null /dev/null
  ffmpeg -hide_banner -loglevel warning -y -framerate $FPS -start_number 1 -i "$FR/f_%05d.jpg" -i "$OUT/music_sfx.wav" \
    -map 0:v -map 1:a -t "$DUR" -r $FPS \
    -c:v libx264 -preset slow -b:v "${vk}k" -maxrate "$((vk + 250))k" -bufsize "$((vk * 2))k" \
    -profile:v high -level 4.2 -pix_fmt yuv420p -pass 2 -passlogfile "$OUT/pass" \
    -c:a aac -b:a 96k -ar 48000 -ac 2 -movflags +faststart \
    "$OUT/$NAME-light.mp4"
}
encode_light "$VKBPS"
SZ=$(stat -c%s "$OUT/$NAME-light.mp4")
if [ "$SZ" -gt 16000000 ]; then encode_light 1150; fi
echo "LIGHT bytes: $(stat -c%s "$OUT/$NAME-light.mp4")"
echo "LIGHT: $(probe "$OUT/$NAME-light.mp4")"

echo "== poster + sheet =="
FULL="$OUT/$NAME.mp4"
ffmpeg -hide_banner -loglevel warning -y -ss 59.2 -i "$FULL" -frames:v 1 -q:v 2 "$OUT/$NAME-poster.jpg"

TIMES="0.8 5.0 7.6 9.8 13.5 16.0 17.8 19.8 23.5 27.5 29.4 31.2 33.0 34.6 36.4 38.6 41.2 43.6 46.6 50.0 52.6 55.6 60.0 63.6"
IN=(); for t in $TIMES; do IN+=(-ss "$t" -i "$FULL"); done
FC=""; STACK=""; LAYOUT=""; n=0
for t in $TIMES; do
  FC+="[$n:v]scale=270:480,setsar=1[v$n];"; STACK+="[v$n]"
  col=$((n % 4)); row=$((n / 4)); [ -n "$LAYOUT" ] && LAYOUT+="|"; LAYOUT+="$((col * 270))_$((row * 480))"; n=$((n + 1))
done
ffmpeg -hide_banner -loglevel warning -y "${IN[@]}" -filter_complex "${FC}${STACK}xstack=inputs=24:layout=$LAYOUT:fill=black[o]" -map "[o]" -frames:v 1 -q:v 3 "$OUT/$NAME-sheet.jpg" || true

echo "== audio check =="
ffprobe -v error -select_streams a:0 -show_entries stream=codec_name,sample_rate,channels,bit_rate:format=duration -of default=nw=1 "$FULL" | tr '\n' ' '; echo
ls -la "$OUT"/*.mp4 "$OUT"/*.jpg
