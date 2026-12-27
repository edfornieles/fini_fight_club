sudo apt-get update -qq > /dev/null && sudo apt-get install -y -qq ffmpeg > /dev/null 2>&1
F="node widget/scripts/film.mjs"
export SIZE=300x420
$F everyone widget/shots/all-storm.jpg "sky=storm" 1.2 &
$F everyone widget/shots/all-thunder.jpg "sky=storm" 13.9 &
wait
export SIZE=540x960
$F film widget/shots/storm.mp4 "sky=storm&fini=1068" 1 16 &
$F film widget/shots/stormnight.mp4 "sky=storm&phase=night&fini=1046" 6.5 16 &
wait
