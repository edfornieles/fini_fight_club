sudo apt-get update -qq > /dev/null && sudo apt-get install -y -qq ffmpeg > /dev/null 2>&1
F="node widget/scripts/film.mjs"
big() { SIZE=540x960 $F film widget/shots/$1.mp4 "$2" $3 $4; }
all() { SIZE=300x420 $F everyone widget/shots/$1.jpg "$2" $3; }
case $1 in
  a) big autumn "sky=clear&season=autumn&phase=golden&fini=1068" 13.5 23 & big spring "sky=clear&season=spring&fini=1034" 1 10 & wait ;;
  b) big newyear "sky=clear&phase=night&special=newyear&fini=1077" 1 11 ;;
esac
