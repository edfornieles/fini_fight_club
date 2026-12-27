"""Cuts the Fight Club picture into its Finiboos, so each can move: python3 scripts/fight-club/cut.py (needs opencv-python-headless, numpy, pillow).
Rough shapes inside each one are drawn by hand below, the drawn outlines do the rest (watershed). What a neighbour hides is grown from
the edge, just far enough to never show a gap. Writes public/fight-club-pieces.webp and src/components/fight-club/pieces.json.
The shapes' numbers were read off two enlarged crops of the picture; A and B turn them back into places in it."""
import cv2,numpy as np
im=cv2.imread('public/fight-club.webp',cv2.IMREAD_UNCHANGED)
S=3
a=im[...,3];H,W=a.shape
big=cv2.resize(im,(W*S,H*S),interpolation=cv2.INTER_CUBIC)
A=lambda p:[((x/2.4+120)*S,(y/2.4)*S) for x,y in p]      # top crop
B=lambda p:[((x/2.5+80)*S,(y/2.5+440)*S) for x,y in p]    # bottom crop
m=np.zeros((H*S,W*S),np.int32)
def poly(l,*ps):
    for p in ps: cv2.fillPoly(m,[np.array(p,np.int32)],l)
def line(l,p,w=5): cv2.polylines(m,[np.array(p,np.int32)],False,l,w)
SPARK,SOL,SHA,MOL,MUS,LIL,ORB,MAC=1,2,3,4,5,6,7,8
# sparks: whatever is see-through, and the bright bursts
m[(big[...,3]<215)]=SPARK
poly(SPARK,A([(500,450),(560,430),(585,440),(545,520),(530,560),(500,520)]),A([(745,930),(770,975),(780,1000),(840,1030),(860,1075),(820,1025),(780,1000),(690,1010),(705,975)]))
poly(SOL,A([(740,30),(800,40),(805,90),(780,160),(745,150),(735,80)]),A([(705,190),(850,190),(850,300),(815,395),(685,392),(695,300)]),A([(620,320),(670,360),(680,410),(830,410),(850,350),(880,310),(905,400),(910,500),(930,570),(900,640),(620,640),(580,580),(610,440)]),A([(600,660),(700,690),(880,680),(640,690)]),A([(775,775),(822,735),(825,800),(752,808)]))
line(SOL,A([(712,835),(720,930)]),8);line(SOL,A([(748,820),(765,890)]),8)
poly(SHA,A([(400,560),(425,600),(465,700),(560,715),(640,750),(740,710),(830,685),(740,760),(680,820),(690,930),(640,1000),(560,1040),(430,1080),(340,1030),(310,930),(230,905),(110,872),(230,835),(305,820),(350,750),(415,705)]),A([(460,1080),(600,1055),(640,1080),(530,1160),(460,1210)]),A([(400,1100),(435,1110),(430,1170),(405,1150)]))
line(SHA,A([(45,890),(80,872)]),8);line(SHA,A([(385,515),(402,515)]),12);line(SHA,A([(850,678),(890,677)]),8)
poly(MOL,A([(1015,520),(1050,390),(1085,480),(1095,540),(1140,520),(1130,480),(1180,470),(1270,470),(1300,540),(1330,580),(1320,640),(1400,620),(1470,615),(1400,680),(1345,700),(1345,780),(1325,860),(1270,900),(1150,925),(1040,880),(960,820),(930,740),(925,690),(960,600),(985,580),(1010,610),(1050,560)]),A([(860,740),(900,770),(940,840),(1100,900),(1300,955),(1290,975),(1160,990),(1080,1090),(920,1080),(870,1060),(900,990),(920,900),(870,800)]),A([(810,830),(890,820),(900,920),(870,970),(800,1010),(800,950),(740,965)]),A([(1170,1000),(1220,1000),(1235,1050),(1195,1180),(1160,1130),(1110,1100)]),A([(1015,1120),(1055,1120),(1035,1165)]))
poly(MUS,B([(380,60),(470,100),(590,210),(595,300),(590,380),(500,385),(360,410),(200,450),(90,410),(80,390),(170,310),(230,220),(290,100)]),B([(275,440),(360,415),(500,395),(550,400),(580,480),(570,570),(420,625),(320,610),(280,560)]),B([(310,690),(360,650),(390,655),(400,680),(325,700)]),B([(420,650),(520,615),(600,590),(615,650),(615,735),(530,765),(470,740)]))
poly(LIL,B([(1190,300),(1250,280),(1330,295),(1400,270),(1420,235),(1500,230),(1545,235),(1500,245),(1440,260),(1420,330),(1425,480),(1400,580),(1350,640),(1280,625),(1200,590),(1160,540),(1180,450),(1180,350)]),B([(1090,560),(1150,570),(1210,650),(1200,730),(1110,790),(1030,780),(1030,700),(1080,660)]),B([(1220,650),(1310,690),(1300,715),(1220,690)]))
line(LIL,B([(1210,715),(1235,703)]),8);line(LIL,B([(1310,662),(1365,662)]),8);cv2.circle(m,(716*S,548*S),10*S,LIL,-1)
line(LIL,B([(1500,232),(1555,240),(1590,265)]),8)
cv2.circle(m,tuple(int(v) for v in B([(1238,182)])[0]),int(72/2.5*S),ORB,-1)
line(ORB,B([(1330,190),(1390,228)]),8);line(ORB,B([(1330,225),(1370,250)]),8)
poly(MAC,B([(700,120),(850,20),(960,20),(1030,70),(1110,130),(1150,280),(1150,480),(1110,560),(1060,550),(1040,560),(900,565),(700,520),(690,460),(640,440),(610,440),(640,330),(660,200)]),B([(605,470),(660,460),(690,580),(620,540)]),B([(660,590),(720,540),(1000,590),(1010,800),(980,920),(900,920),(840,890),(760,950),(710,950),(690,920),(690,800),(680,700)]),B([(630,680),(645,620),(670,760),(680,870),(640,780)]),B([(1010,630),(1060,625),(1060,660),(1020,675)]),B([(860,900),(910,930),(895,970)]))
line(MAC,B([(830,8),(880,20)]),5);line(MAC,A([(690,1030),(760,1070)]),5);line(MAC,A([(805,1040),(845,1100)]),4);line(MAC,A([(915,1125),(960,1135)]),5)
poly(SOL,A([(852,706),(886,706),(898,735),(852,770)]))
line(SOL,A([(735,900),(722,935)]),6)
line(MUS,B([(478,770),(492,800)]),4);line(MUS,B([(240,510),(258,520)]),3);line(MUS,B([(268,598),(280,585)]),3);poly(MUS,B([(575,395),(595,400),(590,440)]))
b=big[...,:3].astype(int);pale=(b.min(2)>205)&((b.max(2)-b.min(2))<50)
def box(l,p,cond):
    (x0,y0),(x1,y1)=[tuple(int(v) for v in q) for q in p]; r=np.zeros(m.shape,bool); r[y0:y1,x0:x1]=1; m[r&cond]=l
box(SPARK,A([(640,1000),(905,1110)]),pale);box(SPARK,A([(1160,1090),(1290,1180)]),(b[...,2]>215)&(b[...,1]>150))
line(MOL,A([(790,985),(785,1026)]),4);line(MOL,A([(880,1075),(878,1105)]),4)
line(MAC,B([(1090,555),(1106,612)]),4);line(MAC,B([(1130,530),(1135,575)]),4)
line(MOL,A([(728,966),(800,935)]),5)
bgr=big[...,:3].copy();cv2.watershed(bgr,m)
bad=m<=0; k=np.ones((3,3),np.uint8)
lab=m.copy();
for _ in range(3): d=cv2.dilate(np.where(lab>0,lab,0).astype(np.uint8),k); lab=np.where(lab>0,lab,d)
import json
names={SOL:'soldier',SHA:'shark',MOL:'molten',LIL:'lilac',MUS:'meemoo',ORB:'orb',MAC:'mac'}
order=[SOL,SHA,MOL,LIL,MUS,ORB,MAC]
# neighbours that got a little of each other's paint
B0,G0,R0=[big[...,i].astype(int) for i in range(3)]
def fix(x0,y0,x1,y1,cond,to,frm):
    q=np.zeros(lab.shape,bool);q[int(y0/2.4*S):int(y1/2.4*S),int((x0/2.4+120)*S):int((x1/2.4+120)*S)]=1
    lab[q&cond&np.isin(lab,frm)]=to
fix(630,640,870,860,(B0>R0+12)&(B0>110),SHA,[SOL,SPARK])
fix(832,650,905,700,(R0>150)&(G0>125)&(B0<110),SHA,[SOL,SPARK,MOL])
fix(690,930,900,1130,(R0>G0+55)&(R0>B0+45)&(G0<110),MOL,[SPARK,MAC,SOL])
# drop stray islands
for l in order:
    n,c,st,_=cv2.connectedComponentsWithStats((lab==l).astype(np.uint8))
    for i in range(1,n):
        if st[i,4]<60*S*S/9: lab[c==i]=SPARK
soft={l:cv2.resize((lab==l).astype(np.float32),(W,H),interpolation=cv2.INTER_AREA) for l in order+[SPARK]}
rgb=im[...,:3]; af=a.astype(np.float32)/255
layers={}
def nearest(ok,*imgs):
    """Every pixel takes the value of the closest pixel that is `ok`."""
    _,ix=cv2.distanceTransformWithLabels((~ok).astype(np.uint8),cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL)
    ys,xs=np.where(ok);lut=np.zeros(ix.max()+1,np.int64);lut[ix[ys,xs]]=ys*W+xs
    return [i.reshape(H*W,-1)[lut[ix]].reshape(i.shape) for i in imgs]
E=lambda q,r:cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*r+1,)*2) if q else None
for k,l in enumerate(order):
    own=soft[l]*af; front=sum((soft[f] for f in order[k+1:]),np.zeros((H,W),np.float32)); others=1-soft[l]
    inner=cv2.erode((soft[l]>.98).astype(np.uint8),E(1,2))>0
    grown,=nearest(inner,rgb)
    reach=cv2.dilate((soft[l]>.5).astype(np.uint8),E(1,10)).astype(np.float32); hid=cv2.dilate((front>.02).astype(np.uint8),E(1,1))>0
    # only where something in front will always cover it
    deep=cv2.erode((front>.5).astype(np.uint8),E(1,1)).astype(np.float32)
    if l==SHA: reach[:,484:]=0
    al=np.maximum(own,reach*np.maximum(deep,np.where(hid&(front>.02),np.clip(front+soft[l],0,1),0)))
    smooth=cv2.GaussianBlur(grown,(0,0),2)
    col=np.where(((soft[l]<.98)&hid)[...,None],np.where((soft[l]<.02)[...,None],smooth,grown),np.where((soft[l]<.9)[...,None],np.where((af>.9)[...,None],grown,rgb),rgb))
    layers[names[l]]=np.dstack([col,(al*255).round().astype(np.uint8)])
body=sum(soft[f] for f in order)
r_,g_,b_=[rgb[...,i].astype(int) for i in (2,1,0)]
clear=cv2.dilate(((body>.01)|((af>.3)&(r_>g_+60)&(g_<110))).astype(np.uint8),E(1,3))==0
# what is left of drawn outlines is not a spark
warm=np.clip((rgb.max(2).astype(np.float32)-125)/60,0,1)*np.clip(np.maximum((r_-b_-8)/20.,(rgb.max(2).astype(np.float32)-215)/20),0,1)
rim=cv2.dilate((body>.01).astype(np.uint8),E(1,9))>0
af=np.where(rim,af*warm,af)
pc,pa=nearest(clear,rgb,af)
near=np.clip(1-cv2.distanceTransform((~clear).astype(np.uint8),cv2.DIST_L2,5)/14+.8,0,1)
bs=np.where(clear,af,cv2.GaussianBlur(pa,(0,0),2)*near)
sp=np.dstack([np.where(clear[...,None],rgb,cv2.GaussianBlur(pc,(0,0),1.5)),(bs*255).astype(np.uint8)])
yy,xx=np.mgrid[:H,:W].astype(np.float32)
cs=[(350,200),(432,425),(640,520)]
d=np.stack([np.hypot(xx-x,yy-y) for x,y in cs]);w=np.exp(-d/28);w/=w.sum(0)+1e-9
for i in range(3): layers[f'burst{i}']=np.dstack([sp[...,:3],(sp[...,3]*w[i]).astype(np.uint8)])
# blinks
eyes={'soldier':[(386.7,215.4,9,11,2),(451,218.7,9,11,2)],'shark':[(288.7,373.7,12,14,-12),(364.6,356.7,12,14,-12)],'molten':[(577.5,279,15,13,27),(642,312.5,13,14,27)],'mac':[(384.8,563,12,12,8),(482,576.4,12,12,8)],'lilac':[(608,622,9,11,30)]}
for n,es in eyes.items():
    L=layers[n]; out=np.zeros_like(L); 
    for x,y,rx,ry,ang in es:
        e=np.zeros((H,W),np.uint8);cv2.ellipse(e,((x,y),(2*rx+4,2*ry+4),0),255,-1)
        col=cv2.inpaint(L[...,:3],e,5,cv2.INPAINT_TELEA)
        c,s_=np.cos(np.radians(ang)),np.sin(np.radians(ang)); q=[(-.8,-1.5),(0,1.8),(.8,-1.5)]
        pts=np.array([[x+c*u*rx-s_*v,y+s_*u*rx+c*v] for u,v in q])
        t=np.linspace(0,1,9)[:,None]; cur=(1-t)**2*pts[0]+2*t*(1-t)*(2*pts[1]-(pts[0]+pts[2])/2)+t*t*pts[2]
        cv2.polylines(col,[(cur*16).round().astype(np.int32)],False,(22,20,20),3,cv2.LINE_AA,4)
        fe=cv2.GaussianBlur(cv2.dilate(e,np.ones((3,3))),(0,0),1)
        use=fe>out[...,3]; out[use]=np.dstack([col,fe])[use]
    out[...,3]=np.minimum(out[...,3],L[...,3]); layers[n+'-blink']=out
# molten rock: only the hot cracks
L=layers['molten'];hs=cv2.cvtColor(L[...,:3],cv2.COLOR_BGR2HSV).astype(np.float32)
hot=np.clip((hs[...,1]-130)/70,0,1)*np.clip((hs[...,2]-185)/45,0,1)*(((hs[...,0]<22)|(hs[...,0]>172)))
for x,y,rx,ry in [(557,303,20,14),(636,342,18,15)]: hot[(np.abs(xx-x)<rx)&(np.abs(yy-y)<ry)]=0
hot=np.maximum(hot,cv2.GaussianBlur(hot.astype(np.float32),(0,0),3)*.8)
g=np.zeros_like(L);g[...,:3]=(70,190,255);g[...,3]=np.minimum(hot*255,L[...,3]);layers['molten-heat']=g
# pack
items=[]
for n,L in layers.items():
    ys,xs=np.where(L[...,3]>3);x0,x1,y0,y1=max(xs.min()-1,0),min(xs.max()+2,W),max(ys.min()-1,0),min(ys.max()+2,H);items.append((n,x0,y0,L[y0:y1,x0:x1]))
items.sort(key=lambda q:-q[3].shape[0]); AW=1600;X=Y=8;row=0;pos={}
for n,x0,y0,L in items:
    h,wd=L.shape[:2]
    if X+wd+8>AW: X=8;Y+=row+8;row=0
    pos[n]=(X,Y);X+=wd+8;row=max(row,h)
AH=Y+row+8;at=np.zeros((AH,AW,4),np.uint8)
meta={}
for n,x0,y0,L in items:
    X,Y=pos[n];h,wd=L.shape[:2];at[Y:Y+h,X:X+wd]=L;meta[n]=[int(v) for v in (x0,y0,wd,h,X,Y)]
from PIL import Image
Image.fromarray(cv2.cvtColor(at,cv2.COLOR_BGRA2RGBA)).save('public/fight-club-pieces.webp',quality=86,method=6,alpha_quality=90)
rows=',\n'.join(f'    {json.dumps(k)}: {json.dumps(v)}' for k,v in meta.items())
open('src/components/fight-club/pieces.json','w').write('{\n  "size": %s,\n  "pieces": {\n%s\n  }\n}\n'%(json.dumps([AW,AH]),rows))
