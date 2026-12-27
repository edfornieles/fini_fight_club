F="node widget/scripts/film.mjs"; export SIZE=720x1280; S=widget/shots; q="source=football&sky=clear"
case $1 in
 matchday) $F film $S/1-matchday.mp4 "$q&game=Match%20day&pose=matchday&phase=day&fini=1077&mood=thrilled" 0.3 10;;
 playing) $F film $S/2-playing.mp4 "$q&game=Playing%20now&pose=playing&phase=golden&fini=1068&mood=happy" 0.5 10.5;;
 bigwin) $F film $S/3-bigwin.mp4 "$q&game=Big%20win&pose=bigwin&phase=night&fini=1095&mood=thrilled" 0.3 11;;
 win) $F film $S/4-win.mp4 "$q&game=Win&pose=win&phase=dusk&fini=1046&mood=happy" 0.3 9;;
 draw) $F film $S/5-draw.mp4 "$q&game=Draw&pose=draw&phase=day&fini=1207&mood=calm" 0.3 12;;
 loss) $F film $S/6-loss.mp4 "$q&game=Loss&pose=loss&phase=dusk&fini=1214&mood=sad" 0.3 13;;
 bigloss) $F film $S/7-bigloss.mp4 "$q&game=Big%20loss&pose=bigloss&phase=evening&fini=1024&mood=poorly" 0.3 12;;
 match) $F film $S/8-match.mp4 "$q&game=Between%20games&pose=match&phase=day&fini=1003&mood=calm" 0.5 14;;
 rest) $F film $S/9-rest.mp4 "$q&game=Summer%20break&pose=rest&phase=golden&fini=1077&mood=calm" 0.3 9;;
 all1) SIZE=270x480 $F everyone $S/all-song.jpg "$q&game=Playing%20now&pose=playing&phase=day&mood=happy" 13;;
 all2) SIZE=270x480 $F everyone $S/all-windmill.jpg "$q&game=Win&pose=win&phase=day&mood=happy" 4.8;;
 all3) SIZE=270x480 $F everyone $S/all-knit.jpg "$q&game=Between%20games&pose=match&phase=day&mood=calm" 12;;
esac
