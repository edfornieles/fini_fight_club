import glob,json,os,soundfile as sf,numpy as np
from faster_whisper import WhisperModel
m=WhisperModel('base.en',device='cpu',compute_type='int8');o={}
for f in sorted(glob.glob('voices/check/*.wav')):
    a,sr=sf.read(f,dtype='float32'); n=int(len(a)*16000/sr); a=np.interp(np.arange(n)*sr/16000,np.arange(len(a)),a).astype('float32')
    s,_=m.transcribe(a,beam_size=2,temperature=0,max_new_tokens=40,condition_on_previous_text=False);s=list(s);o[os.path.basename(f)[:-4]]=[' '.join(x.text.strip() for x in s),round(max([x.no_speech_prob for x in s] or [1]),2)]
json.dump(o,open('voices/heard.json','w'),indent=0)
