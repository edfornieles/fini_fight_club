import glob,json,os
from faster_whisper import WhisperModel
m=WhisperModel('small.en',device='cpu',compute_type='int8');o={}
for f in sorted(glob.glob('voices/check/*.wav')):
    s,_=m.transcribe(f,beam_size=2);s=list(s);o[os.path.basename(f)[:-4]]=[' '.join(x.text.strip() for x in s),round(max([x.no_speech_prob for x in s] or [1]),2)]
json.dump(o,open('voices/heard.json','w'),indent=0)
