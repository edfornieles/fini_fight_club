mkdir -p widget/shots; rm -f widget/shots/*
UP=100,99,101,100,101,100.5,101.5,101,103,102.5,104.8,108.6
D=100,99,101,100,100.5,101,102,101,103,102.4,104,102.65
B=100,99,101,100,100.5,101,102,101.4,103,102.4,104.5,95.9
export SIZE=960x1050 WIDE=960
one() { node widget/scripts/film.mjs stills widget/shots/$1.jpg "source=company&sky=&mood=$2&pose=$3&series=$4&phase=day&fini=1068&garden=$5" $6; }
for g in tulip sun daisy; do
  for t in 4.6 7.5; do one $g-up-$t thrilled bigup $UP $g $t & done
  for t in 8 12.5 16; do one $g-down-$t sad down $D $g $t & done; wait
  for t in 6.3 9; do one $g-big-$t poorly tears $B $g $t & done; wait
done
