#!/usr/bin/env bash
# Generates legal, self-made demo media with ffmpeg:
#   posters/<n>.jpg     600x800 vertical posters
#   videos/<n>-<e>.mp4  720x1280 (9:16) H.264/AAC episodes with a title card and a tone
# Usage: scripts/demo/generate-media.sh <out-dir> [episode-seconds=60] [episodes-per-series=6]
set -euo pipefail

OUT="${1:?output directory required}"
SECONDS_PER_EPISODE="${2:-60}"
EPISODES="${3:-6}"
FONT="${DEMO_FONT:-/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf}"

command -v ffmpeg >/dev/null || { echo "ffmpeg is required" >&2; exit 1; }
[ -f "$FONT" ] || { echo "Font not found: $FONT (set DEMO_FONT)" >&2; exit 1; }
mkdir -p "$OUT/posters" "$OUT/videos"

# n|title|color-a|color-b
SERIES=(
  "1|Невеста миллиардера|0xE50914|0x1a0508"
  "2|Тайна старого дома|0x3949ab|0x05081a"
  "3|Последний шанс|0xff8f00|0x1a1005"
  "4|Сердце на замке|0xd81b60|0x1a0510"
  "5|Код доступа|0x00897b|0x051a17"
)

for row in "${SERIES[@]}"; do
  IFS='|' read -r n title c1 c2 <<<"$row"
  ffmpeg -loglevel error -y -f lavfi -i "gradients=s=600x800:c0=$c1:c1=$c2:x0=0:y0=0:x1=600:y1=800:d=1" -frames:v 1 \
    -vf "drawtext=fontfile=$FONT:text='$title':fontsize=44:fontcolor=white:x=(w-text_w)/2:y=h-180" \
    -q:v 3 "$OUT/posters/$n.jpg"

  for e in $(seq 1 "$EPISODES"); do
    freq=$((220 + 55 * e))
    ffmpeg -loglevel error -y \
      -f lavfi -i "gradients=s=720x1280:c0=$c1:c1=$c2:speed=0.02:d=$SECONDS_PER_EPISODE:r=24" \
      -f lavfi -i "sine=frequency=$freq:sample_rate=44100:duration=$SECONDS_PER_EPISODE" \
      -vf "drawtext=fontfile=$FONT:text='$title':fontsize=48:fontcolor=white:x=(w-text_w)/2:y=h*0.4,\
drawtext=fontfile=$FONT:text='Серия $e':fontsize=72:fontcolor=white:x=(w-text_w)/2:y=h*0.4+90,\
drawtext=fontfile=$FONT:text='%{eif\:t\:d}s':fontsize=40:fontcolor=white@0.8:x=(w-text_w)/2:y=h*0.4+200" \
      -c:v libx264 -preset veryfast -crf 30 -pix_fmt yuv420p -c:a aac -b:a 64k -shortest -movflags +faststart \
      "$OUT/videos/$n-$e.mp4"
  done
  echo "✓ $title"
done
