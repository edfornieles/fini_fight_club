sudo apt-get update -qq > /dev/null && sudo apt-get install -y -qq ffmpeg > /dev/null 2>&1
F="node widget/scripts/film.mjs"
big() { SIZE=720x1280 $F film widget/shots/$1.mp4 "source=health&sky=clear&$2" $3 $4; }
all() { SIZE=300x420 $F everyone widget/shots/$1.jpg "source=health&sky=clear&$2" ${@:3}; }
case $1 in
  a) big jog "pose=setoff&phase=morning&fini=1095" 0.9 7.4 & all all-jog "pose=setoff" 2.0 & wait ;;
  b) big flop "pose=ranhard&fini=1004" 0.4 13.6 & all all-flop "pose=ranhard" 1.0 7.0 & wait ;;
  c) big heart "pose=cooldown&phase=golden&fini=1565" 0.9 9.2 & all all-heart "pose=cooldown" 4 & wait ;;
  d) big lift "pose=lifted&fini=112" 0.9 10.3 & all all-lift "pose=lifted" 3.9 6.6 & wait ;;
  e) big limber "pose=limbered&phase=morning&fini=1207" 0.9 9.0 & all all-limber "pose=limbered" 5.2 & wait ;;
  f) big balance "pose=limbered&phase=golden&fini=1077" 17.4 25.8 & all all-balance "pose=limbered" 23 & wait ;;
  g) big sore "pose=soreday&phase=morning&fini=1068" 0.9 8.4 & all all-sore "pose=soreday" 3.4 & wait ;;
esac
