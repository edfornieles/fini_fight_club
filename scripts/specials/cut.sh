#!/bin/bash
# Makes the banner's files from the pictures: cut.sh <folder with wide/ and tall/> <public/specials/number>
set -e
mkdir -p "$2"
one() {
  ffmpeg -y -loglevel error -framerate 25 -i "$1/$3/%04d.webp" -vf "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p" -c:v libx264 -preset veryslow -tune animation -crf 25 \
    -profile:v high -colorspace bt709 -color_primaries bt709 -color_trc bt709 -movflags +faststart -an "$2/$3.mp4"
  ffmpeg -y -loglevel error -i "$1/$3/0176.webp" -quality 84 "$2/$3.webp" # the still: his paw is up
}
one "$1" "$2" wide & a=$!; one "$1" "$2" tall & b=$!; wait $a && wait $b
