sudo apt-get update -qq > /dev/null && sudo apt-get install -y -qq ffmpeg > /dev/null 2>&1
F="node widget/scripts/film.mjs"
export SIZE=300x420
$F everyone widget/shots/all-hot.jpg "sky=hot" 1.2 &
$F everyone widget/shots/all-lolly.jpg "sky=hot" 10 &
$F everyone widget/shots/all-frost.jpg "sky=frost" 1.2 &
$F everyone widget/shots/all-slide.jpg "sky=frost" 10.4 &
wait
export SIZE=540x960
$F film widget/shots/hot.mp4 "sky=hot&fini=1095" 1 16 &
$F film widget/shots/frost.mp4 "sky=frost&fini=1207" 1 15 &
$F film widget/shots/roll.mp4 "sky=rain&fini=1024" 26 37 &
$F film widget/shots/twirl.mp4 "sky=clear&phase=night&fini=1068" 22 34 &
wait
