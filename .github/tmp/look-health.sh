sudo apt-get update -qq > /dev/null && sudo apt-get install -y -qq ffmpeg > /dev/null 2>&1
F="node widget/scripts/film.mjs"
kit() { sed -i "s/lifted: { mood: \"happy\", stance: LAUGHS, first: \[[A-Z]*\]/lifted: { mood: \"happy\", stance: LAUGHS, first: [$1]/" widget/web/src/SoulLife.tsx; sleep 2; }
big() { SIZE=720x1280 $F film widget/shots/$1.mp4 "source=health&sky=clear&$2" $3 $4; }
all() { SIZE=300x420 $F everyone widget/shots/$1.jpg "source=health&sky=clear&$2" ${@:3}; }
case $1 in
  a) kit CURL; big curl "pose=lifted&phase=morning&fini=1179" 1.2 13.0 & all all-curl "pose=lifted" 7.0 8.5 & wait ;;
  b) kit KETTLE; big kettle "pose=lifted&fini=1024" 1.2 11.2 & all all-kettle "pose=lifted" 5.6 6.4 & wait ;;
  c) kit LIFT; big lift "pose=lifted&phase=golden&fini=1046" 0.9 10.4 & all all-lift "pose=lifted" 3.9 6.6 & wait ;;
  d) all all-jog "pose=setoff" 2.0 3.1 & all all-limber "pose=limbered" 6.8 & wait ;;
  e) big curl2 "pose=setoff&fini=1095" 0.9 7.4 & big heart "pose=limbered&phase=golden&fini=1068" 0.9 9.0 & wait ;;
esac
# again
