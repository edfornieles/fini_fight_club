#!/bin/bash
# Lays him over the crowd and makes the banner's files: cut.sh <crowd wide.mp4> <crowd tall.mp4> <folder of his pictures, wide/ and tall/> <public/specials/number>
set -e
mkdir -p "$4"
one() { # shape, the crowd, the moment of the still
  ffmpeg -y -loglevel error -i "$2" -framerate 25 -i "$3/$1/%04d.webp" -filter_complex "[0]scale=in_color_matrix=bt601:in_range=tv,format=gbrp[c];[1]format=gbrap[h];[c][h]overlay=format=gbrp,split[a][b];[a]scale=out_color_matrix=bt709:out_range=tv,format=yuv420p[v];[b]select=eq(n\,$5)[s]" \
    -map "[v]" -c:v libx264 -preset veryslow -tune animation -crf 25 -profile:v high -colorspace bt709 -color_primaries bt709 -color_trc bt709 -movflags +faststart -an "$4/$1.mp4" \
    -map "[s]" -frames:v 1 -update 1 "/tmp/$1-still.png"
  python3 -c "from PIL import Image; import sys; Image.open(sys.argv[1]).convert('RGB').save(sys.argv[2], quality=84, method=6)" "/tmp/$1-still.png" "$4/$1.webp"
}
one wide "$1" "$3" "$4" 176 & one tall "$2" "$3" "$4" 176 & wait
