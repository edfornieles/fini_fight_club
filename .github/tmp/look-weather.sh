rm -f widget/shots/*
sudo apt-get update -qq && sudo apt-get install -y -qq ffmpeg > /dev/null
F="node widget/scripts/film.mjs"
export SIZE=540x960
$F film widget/shots/sun.mp4 "sky=clear&fini=1039" 0.6 12.4 &
$F film widget/shots/stars.mp4 "sky=clear&fini=1565&phase=night" 0.6 11.6 &
$F film widget/shots/snow.mp4 "sky=snow&fini=1207" 0.6 13 &
wait
export SIZE=300x420
$F everyone widget/shots/all-sun.jpg "sky=clear" 8.2 &
$F everyone widget/shots/all-stars.jpg "sky=clear&phase=night" 7.4 &
$F everyone widget/shots/all-snow.jpg "sky=snow" 9.4 &
wait
