#!/bin/sh
# tools/sheet.sh out a b c d : contact sheet of shots, two across
o=$1; shift; cd shots; python3 - "$o" "$@" <<'P'
import sys
from PIL import Image
n=sys.argv[2:]; W,H=960,540
o=Image.new('RGB',(W*2,H*((len(n)+1)//2)))
for i,f in enumerate(n): o.paste(Image.open(f+'.jpg').resize((W,H)),((i%2)*W,i//2*H))
o.save(sys.argv[1]+'.jpg',quality=85)
P
