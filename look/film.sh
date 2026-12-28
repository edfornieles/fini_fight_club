# Frames become films; only the films are kept.
command -v ffmpeg >/dev/null || (sudo apt-get update -qq && sudo apt-get install -y -qq ffmpeg)
for d in look/out/*/; do n=$(basename "$d"); ffmpeg -v error -y -framerate 25 -i "$d%05d.jpg" -c:v libx264 -crf 17 -pix_fmt yuv420p -vf "crop=trunc(iw/2)*2:trunc(ih/2)*2" "look/out/$n.mp4"; rm -r "$d"; done
