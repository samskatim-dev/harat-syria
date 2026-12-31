#!/usr/bin/env bash
# arena-messi-cr7 v2: encode mp4 (+ light) or a short test clip + gif, poster + sheet.
set -euo pipefail
OUT="${OUT_DIR:-/tmp/am_out}"
FR="$OUT/frames"
FPS=30
NAME="${NAME:-arena-messi-cr7-v2}"
DUR=$(python3 -c "import json;print(json.load(open('$OUT/report.json'))['duration'])")
NFR=$(ls "$FR"/f_*.jpg | wc -l)
echo "DUR=$DUR NFR=$NFR NAME=$NAME"
[ -f "$OUT/music_sfx.wav" ] || { echo "missing music_sfx.wav"; exit 1; }
[ "$NFR" -gt 10 ] || { echo "too few frames"; exit 1; }

ffmpeg -hide_banner -loglevel warning -y -framerate $FPS -start_number 1 -i "$FR/f_%05d.jpg" -i "$OUT/music_sfx.wav" \
  -map 0:v -map 1:a -t "$DUR" -r $FPS \
  -c:v libx264 -preset slow -crf 20 -profile:v high -level 4.2 -pix_fmt yuv420p \
  -c:a aac -b:a 192k -ar 48000 -ac 2 -movflags +faststart \
  "$OUT/$NAME.mp4"

probe() { if command -v ffprobe >/dev/null; then ffprobe -v error -select_streams v:0 -show_entries stream=codec_name,width,height,r_frame_rate,nb_frames,pix_fmt:format=duration,size,bit_rate -of default=nw=1 "$1" | tr '\n' ' '; echo; else echo "(ffprobe not available) $(stat -c%s "$1") bytes"; fi; }
echo "MAIN: $(probe "$OUT/$NAME.mp4")"

if [ "${CLIP_SECONDS:-0}" = "0" ]; then
  echo "== light (2-pass, target <= 15.2 MB) =="
  VKBPS=$(python3 -c "dur=float('$DUR'); target=15.2*1024*1024; print(int(max(700, target*8/dur/1000 - 96)))")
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
fi

if [ "${MAKE_GIF:-0}" = "1" ]; then
  echo "== gif =="
  ffmpeg -hide_banner -loglevel warning -y -framerate $FPS -start_number 1 -i "$FR/f_%05d.jpg" -t 5 \
    -vf "fps=16,scale=450:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse=dither=bayer:bayer_scale=4" \
    -loop 0 "$OUT/$NAME.gif"
  echo "GIF bytes: $(stat -c%s "$OUT/$NAME.gif")"
fi

echo "== poster + sheet =="
FULL="$OUT/$NAME.mp4"
POSTER_T=$(python3 -c "dur=float('$DUR'); print(round(max(0.1, dur*0.86),2))")
[ "${POSTER_T_OVERRIDE:-}" != "" ] && POSTER_T="$POSTER_T_OVERRIDE"
ffmpeg -hide_banner -loglevel warning -y -ss "$POSTER_T" -i "$FULL" -frames:v 1 -q:v 2 "$OUT/$NAME-poster.jpg"

if [ "${CLIP_SECONDS:-0}" = "0" ]; then
  TIMES="0.8 3.2 5.0 7.4 9.8 11.8 13.6 15.8 17.8 19.9 21.8 23.6 25.6 27.8 29.4 31.2 33.0 34.6 36.4 38.8 41.2 43.6 46.6 50.0 52.6 55.6 60.0 63.4"
else
  TIMES="0.1 0.4 0.8 1.2 1.7 2.2 2.7 3.1 3.5 3.9 4.3 4.8"
fi
IN=(); for t in $TIMES; do IN+=(-ss "$t" -i "$FULL"); done
FC=""; STACK=""; LAYOUT=""; n=0
for t in $TIMES; do
  FC+="[$n:v]scale=270:480,setsar=1[v$n];"; STACK+="[v$n]"
  col=$((n % 4)); row=$((n / 4)); [ -n "$LAYOUT" ] && LAYOUT+="|"; LAYOUT+="$((col * 270))_$((row * 480))"; n=$((n + 1))
done
ffmpeg -hide_banner -loglevel warning -y "${IN[@]}" -filter_complex "${FC}${STACK}xstack=inputs=$n:layout=$LAYOUT:fill=black[o]" -map "[o]" -frames:v 1 -q:v 3 "$OUT/$NAME-sheet.jpg" || true

echo "== audio check =="
if command -v ffprobe >/dev/null; then ffprobe -v error -select_streams a:0 -show_entries stream=codec_name,sample_rate,channels,bit_rate:format=duration -of default=nw=1 "$FULL" | tr '\n' ' '; echo; fi
ls -la "$OUT"/*.mp4 "$OUT"/*.jpg "$OUT"/*.gif 2>/dev/null || true
