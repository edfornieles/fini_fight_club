sudo apt-get update -qq > /dev/null && sudo apt-get install -y -qq ffmpeg > /dev/null 2>&1
F="node widget/scripts/film.mjs"
big() { SIZE=540x960 $F film widget/shots/$1.mp4 "$2" $3 $4; }
all() { SIZE=300x420 $F everyone widget/shots/$1.jpg "$2" $3; }
case $1 in
  hot) all all-hot "sky=hot" 1.2 & all all-lolly "sky=hot" 10 & wait; big hot "sky=hot&fini=1095" 1 16 ;;
  frost) all all-frost "sky=frost" 1.2 & all all-slide "sky=frost" 10.4 & wait; big frost "sky=frost&fini=1207" 1 15 ;;
  more) big roll "sky=rain&fini=1024" 26 37 & big thunder "sky=storm&fini=1024" 6.5 16 & wait ;;
esac
