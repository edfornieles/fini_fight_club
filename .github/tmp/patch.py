import re
p='widget/web/src/Place.tsx';s=open(p).read()
s='import { Landscape } from "../../../src/components/three/landscapes/Landscape";\nconst WHERE = new URLSearchParams(location.search).get("where") as never;\n'+s
m=re.search(r'<PaintedMeadow key=.*?phase=\{phase\} light shade=(\{.*?\}) />',s);assert m
s=s.replace(m[0],'{WHERE ? <Landscape name={WHERE} phase={phase} shade=%s snow={white} /> : %s}'%(m[1],m[0]));open(p,'w').write(s)
p='src/components/three/DojoArena3D.tsx';s=open(p).read()
s='import { Landscape } from "./landscapes/Landscape";\n'+s
assert '<PaintedMeadow phase={phase} light={small} />' in s
s=s.replace('<PaintedMeadow phase={phase} light={small} />','<Landscape name={localStorage.getItem("where") as never} phase={(localStorage.getItem("when") ?? phase) as never} light={small} />');open(p,'w').write(s)
p='widget/scripts/film.mjs';s=open(p).read()
s=s.replace('Math.min(width, 330)','width');open(p,'w').write(s)
