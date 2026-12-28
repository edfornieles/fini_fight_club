F="node widget/scripts/film.mjs"; export SIZE=720x1280; S=widget/shots; q="source=football&sky=clear&hand=ball"
case $1 in
 united) $F film $S/1-united.mp4 "$q&game=Win&pose=win&phase=day&fini=1081&mood=happy&us=Manchester%20United&foe=Wolverhampton%20Wanderers&score=2,1" 0.3 8;;
 gridiron) $F film $S/2-gridiron.mp4 "$q&sport=gridiron&game=Match%20day&pose=matchday&phase=day&fini=1068&mood=happy&us=Kansas%20City%20Chiefs&foe=Tampa%20Bay%20Buccaneers" 0.3 8;;
 basketball) $F film $S/3-basketball.mp4 "$q&sport=basketball&game=Match%20day&pose=matchday&phase=night&fini=1095&mood=thrilled&us=Los%20Angeles%20Lakers&foe=Oklahoma%20City%20Thunder&away" 0.3 8;;
 baseball) $F film $S/4-baseball.mp4 "$q&sport=baseball&game=Match%20day&pose=matchday&phase=dusk&fini=1046&mood=happy&us=New%20York%20Yankees&foe=Arizona%20Diamondbacks" 0.3 8;;
 hockey) $F film $S/5-hockey.mp4 "$q&sport=hockey&game=Match%20day&pose=matchday&phase=day&fini=1145&mood=happy&us=Toronto%20Maple%20Leafs&foe=Columbus%20Blue%20Jackets" 0.3 8;;
 live) npx vite-node .github/tmp/live.ts > $S/live.txt 2>&1;;
 desk-*|phone-*) VITE_ASSET_CDN=https://fini.boo npx vite --port 5188 > /dev/null 2>&1 & sleep 6; FRAMES=130 AT_ONCE=1 timeout 900 node .github/tmp/shots.mjs $1; kill %1;;
esac
# round three
