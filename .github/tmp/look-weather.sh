sudo apt-get update -qq > /dev/null && sudo apt-get install -y -qq ffmpeg > /dev/null 2>&1
F="node widget/scripts/film.mjs"
big() { SIZE=540x960 $F film widget/shots/$1.mp4 "$2" $3 $4; }
all() { SIZE=300x420 $F everyone widget/shots/$1.jpg "$2" $3; }
case $1 in
  a) all all-march "source=health&pose=manysteps&sky=clear" 6; all all-cocoa "source=health&pose=fewsteps&sky=clear&phase=evening" 4.3; all all-pats "source=health&pose=fewsteps&sky=clear" 6.8 ;;
  b) all all-nod "source=health&pose=shortnight&sky=clear&phase=morning" 6.2; all all-welcome "source=screen&pose=putdown&sky=clear" 4.6; all all-knock "source=screen&pose=scrolling&sky=clear" 3.9 ;;
  c) all all-breathe "source=screen&pose=scrolling&sky=clear" 20; all all-sip "source=health&pose=steps&sky=clear" 17; all all-hold "source=health&pose=steps&sky=clear" 18.6 ;;
  d) all all-moon "source=moon&pose=moonfull&sky=clear&phase=night" 4.8; all all-calendar "source=countdown&pose=waitsoon&sky=clear" 4.55; all all-lights "source=aurora&pose=lightsstorm&sky=clear&phase=night" 7 ;;
esac
