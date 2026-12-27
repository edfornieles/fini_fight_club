sudo apt-get update -qq > /dev/null && sudo apt-get install -y -qq ffmpeg > /dev/null 2>&1
F="node widget/scripts/film.mjs"
big() { SIZE=540x960 $F film widget/shots/$1.mp4 "$2" $3 $4; }
all() { SIZE=300x420 $F everyone widget/shots/$1.jpg "$2" $3; }
case $1 in
  a) big steps "source=health&pose=manysteps&sky=clear&fini=1024" 0.9 8.2 & big cocoa "source=health&pose=fewsteps&sky=clear&phase=evening&fini=112" 0.9 8.9 & wait; big rested "source=health&pose=sleptwell&sky=clear&phase=morning&fini=1004" 0.9 9.5 ;;
  b) big nod "source=health&pose=shortnight&sky=clear&phase=morning&fini=1563" 0.9 8.7 & big welcome "source=screen&pose=putdown&sky=clear&fini=1095" 0.7 7.3 & wait; big knock "source=screen&pose=scrolling&sky=clear&fini=1207" 0.7 8.6 ;;
  c) big breathe "source=screen&pose=scrolling&sky=clear&phase=golden&fini=1565" 14.6 26.4 & big sip "source=health&pose=steps&sky=clear&fini=1068" 14.6 21.6 & wait; big waits "source=countdown&pose=waitsoon&sky=clear&fini=1214" 0.7 7.2 ;;
  d) big moon "source=moon&pose=moonfull&sky=clear&phase=night&fini=1077" 0.9 9.2 & big lights "source=aurora&pose=lightsstorm&sky=clear&phase=night&fini=1039" 0.7 9.5 & wait; SIZE=300x450 $F stills widget/shots/cook.jpg "source=health&pose=fewsteps&sky=clear&fini=1029" 1 3 5 7; SIZE=300x450 $F stills widget/shots/crescent.jpg "source=moon&pose=moongrowing&sky=clear&phase=night&fini=1083" 1 3 5 7 8 ;;
esac
