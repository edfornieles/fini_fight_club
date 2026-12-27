sudo apt-get update -qq && sudo apt-get install -y -qq ffmpeg > /dev/null
F="node widget/scripts/film.mjs"
export SIZE=540x960
i=0; for p in first morning day golden dusk evening night; do
  s=$((i * 2)); [ $i -ge 5 ] && s=$(((i - 5) * 3 + 2))
  $F film /tmp/$i.mp4 "sky=clear&fini=1068&phase=$p" $s $((s + 4)) & i=$((i+1)); [ $i = 4 ] && wait
done; wait
f=""; last=0:v; for k in 1 2 3 4 5 6; do f="$f[$last][$k:v]xfade=transition=fade:duration=1.2:offset=$(awk "BEGIN{print $k*2.8}")[v$k];"; last=v$k; done
ffmpeg -y -loglevel error $(for k in 0 1 2 3 4 5 6; do echo -i /tmp/$k.mp4; done) -filter_complex "${f%;}" -map "[v6]" -crf 18 -pix_fmt yuv420p widget/shots/day.mp4
export SIZE=300x533
$F stills widget/shots/parts-rain.jpg "sky=rain&fini=1068&phase=golden" 3 9 &
$F stills widget/shots/parts-snow.jpg "sky=snow&fini=1068&phase=evening" 3 9.6 &
wait
