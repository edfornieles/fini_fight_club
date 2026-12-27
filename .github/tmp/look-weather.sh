sudo apt-get update -qq > /dev/null && sudo apt-get install -y -qq ffmpeg > /dev/null 2>&1
F="node widget/scripts/film.mjs"
export SIZE=300x420
$F everyone widget/shots/all-tornado.jpg "sky=tornado" 1.2 &
$F everyone widget/shots/all-brace.jpg "sky=tornado" 7.8 &
wait
export SIZE=540x960
$F film widget/shots/tornado.mp4 "sky=tornado&fini=1068" 1 13 &
$F film widget/shots/tornadodusk.mp4 "sky=tornado&phase=golden&fini=1029" 1 13 &
wait
