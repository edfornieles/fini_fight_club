sudo apt-get update -qq > /dev/null && sudo apt-get install -y -qq ffmpeg > /dev/null 2>&1
F="node widget/scripts/film.mjs"
big() { SIZE=540x960 $F film widget/shots/$1.mp4 "$2" $3 $4; }
all() { SIZE=300x420 $F everyone widget/shots/$1.jpg "$2" $3; }
case $1 in
  sheets) all all-hum "move=fin_custom_hum" 1.25 & all all-plop "move=fin_custom_plop" 2.6 & wait; all all-paw "sky=storm&hand=paw" 3.8 & all all-head "sky=clear&hand=head" 4 & wait ;;
  moves) all all-nose "sky=clear&season=spring" 16.4; big plop "sky=clear&phase=night&fini=1024" 13 34 ;;
  touch) big stroke "sky=clear&season=spring&hand=head&fini=1024" 1 9 & big hold "sky=storm&hand=paw&fini=1095" 1 9 & wait; big tickle "sky=snow&hand=tummy&fini=1207" 1 8 & big asleep "sky=clear&phase=night&sleep=night&hand=head&fini=1024" 1 9 & wait ;;
  year) big autumn "sky=clear&season=autumn&phase=golden&fini=1068" 13.5 27 & big newyear "sky=clear&phase=night&special=newyear&fini=1077" 1 12 & wait; big lights "sky=snow&phase=evening&special=lights&fini=1207" 1 9 & big pumpkin "sky=clear&phase=dusk&season=autumn&special=halloween&fini=1024" 1 9 & wait ;;
esac
