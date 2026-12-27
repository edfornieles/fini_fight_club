sudo apt-get update -qq > /dev/null && sudo apt-get install -y -qq ffmpeg > /dev/null 2>&1
F="node widget/scripts/film.mjs"
big() { SIZE=540x960 $F film widget/shots/$1.mp4 "$2" $3 $4; }
all() { SIZE=300x420 $F everyone widget/shots/$1.jpg "$2" $3; }
case $1 in
  a) SIZE=300x450 $F stills widget/shots/cook.jpg "source=health&pose=fewsteps&sky=clear&fini=1029" 1 3 5 7 ;;
  b) all blanket "source=health&pose=fewsteps&sky=clear" 5 ;;
esac
