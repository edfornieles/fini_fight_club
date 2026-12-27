import json,time,sys,os,numpy as np,soundfile as sf
from kokoro_onnx import Kokoro
k=Kokoro('kokoro.onnx','voices.bin'); os.makedirs('voices/out',exist_ok=True)
print(k.get_voices())
# who: voice, how much smaller the body gets (resampled later), pace
WHO={'fatty':('bm_george',1.32,.98),'ripple':('af_heart',1.34,1.08),'luna':('bf_emma',1.2,.9),'ember':('am_michael',1.5,1.1)}
LINES=["Oh, you're back! I saved you the good puddle.","Fair. But is it the phone, or the app?","Ouch. A mock is practice, not a verdict on you."]
OPEN=["Oh!","Fair.","Ouch."]
C=['m','b','d','n','l','w','p','t','ɡ','j']; V=['ɑː','iː','uː','ɛ','oʊ','ʌ']
log={}
for who,(v,r,pace) in WHO.items():
    lang='en-gb' if v[0]=='b' else 'en-us'
    for i,t in enumerate(LINES):
        t0=time.time(); a,sr=k.create(t,voice=v,speed=pace/r,lang=lang); dt=time.time()-t0
        log[f'{who}-line{i}']=[round(dt,2),round(len(a)/sr,2)]; sf.write(f'voices/out/{who}-line{i}.wav',a,sr,subtype='PCM_16')
    for i,t in enumerate(OPEN):
        a,sr=k.create(t,voice=v,speed=pace/r,lang=lang); sf.write(f'voices/out/{who}-open{i}.wav',a,sr,subtype='PCM_16')
    parts=[];idx=[]
    n=0
    for c in C:
        for w in V:
            a,sr=k.create(c+'ˈ'+w if False else 'ˈ'+c+w+'.',voice=v,speed=1.0,lang=lang,is_phonemes=True)
            idx.append([c,w,n,n+len(a)]); n+=len(a); parts.append(a)
    sf.write(f'voices/out/{who}-bank.wav',np.concatenate(parts),sr,subtype='PCM_16'); json.dump(idx,open(f'voices/out/{who}-bank.json','w'))
json.dump(log,open('voices/out/speed.json','w')); print(log)
