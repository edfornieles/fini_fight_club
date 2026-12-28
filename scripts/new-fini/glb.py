import json,struct,numpy as np
CT={5120:'i1',5121:'u1',5122:'<i2',5123:'<u2',5125:'<u4',5126:'<f4'}; NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
class Glb:
  def __init__(s,path):
    b=open(path,'rb').read(); n=struct.unpack('<I',b[12:16])[0]; s.j=json.loads(b[20:20+n]); s.bin=bytearray(b[28+n:])
  def get(s,i):
    a=s.j['accessors'][i]; v=s.j['bufferViews'][a['bufferView']]; dt=np.dtype(CT[a['componentType']]); nc=NC[a['type']]; o=v.get('byteOffset',0)+a.get('byteOffset',0); st=v.get('byteStride') or dt.itemsize*nc
    if st==dt.itemsize*nc: r=np.frombuffer(bytes(s.bin[o:o+st*a['count']]),dt).reshape(-1,nc)
    else: r=np.array([np.frombuffer(bytes(s.bin[o+k*st:o+k*st+dt.itemsize*nc]),dt) for k in range(a['count'])])
    return r.astype(float)/np.iinfo(dt).max if a.get('normalized') else r
  def image(s,i):
    v=s.j['bufferViews'][s.j['images'][i]['bufferView']]; o=v.get('byteOffset',0); return bytes(s.bin[o:o+v['byteLength']])
