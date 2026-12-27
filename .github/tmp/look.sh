rm -f widget/shots/*
sudo apt-get update -qq && sudo apt-get install -y -qq ffmpeg > /dev/null
F="node widget/scripts/film.mjs"
export SIZE=540x960
$F film widget/shots/a.mp4 "sky=rain&fini=1024" 0.6 12.4 &
$F film widget/shots/b.mp4 "sky=rain&fini=1004&phase=dusk" 0.6 12.4 &
$F film widget/shots/c.mp4 "sky=rain&fini=1095&phase=night" 0.6 12.4 &
wait
