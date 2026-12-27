sudo apt-get update -qq > /dev/null && sudo apt-get install -y -qq ffmpeg > /dev/null 2>&1
F="node widget/scripts/film.mjs"
export SIZE=300x420
$F everyone widget/shots/all-wind.jpg "sky=wind" 1.2 &
$F everyone widget/shots/all-kite.jpg "sky=wind" 10.2 &
$F everyone widget/shots/all-fog.jpg "sky=fog" 1.2 &
wait
export SIZE=540x960
$F film widget/shots/wind.mp4 "sky=wind&fini=1029" 1 15 &
$F film widget/shots/fog.mp4 "sky=fog&fini=1003" 1 15.5 &
$F film widget/shots/fognight.mp4 "sky=fog&phase=night&fini=1563" 6.5 15 &
wait
