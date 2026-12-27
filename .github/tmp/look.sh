rm -f widget/shots/*.jpg
F="node widget/scripts/film.mjs"
SIZE=540x960 $F film widget/shots/a.mp4 "sky=rain&fini=1024" 0.6 12.6 &
SIZE=540x960 $F film widget/shots/b.mp4 "sky=rain&fini=1004&phase=dusk" 0.6 12.6 &
SIZE=540x960 $F film widget/shots/c.mp4 "sky=rain&fini=1095&phase=night" 0.6 12.6 &
wait
$F everyone widget/shots/all.jpg "sky=rain" 1 8.85 9.45
