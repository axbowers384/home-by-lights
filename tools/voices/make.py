# python make.py lines.json ../../voices 0 1 : records every line that hasn't got a recording yet, in its speaker's voice.
# Needs kokoro-onnx, numpy and ffmpeg, with the model beside this file: k.onnx (kokoro-v1.0.onnx) and voices-v1.0.bin, from the kokoro-onnx project's downloads
import sys,os,json,hashlib,subprocess,numpy as np
from kokoro_onnx import Kokoro
src,out,part,parts=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4]); here=os.path.dirname(os.path.abspath(__file__)); k=Kokoro(here+'/k.onnx',here+'/voices-v1.0.bin'); g=k.get_voice_style
V={'enough':('bm_george',.90,.965),'nearly':('bm_george',.95,1.01),'thoughts':('bf_emma',.86,1),'interim':('bm_lewis',.95,1.02),'biscuit':('bf_isabella',.97,1),'aunts':('bf_alice',.92,.95),'far':('bm_daniel',.90,.98),'farrow':('bf_lily',.93,.97),'kirk':(('bf_emma','bf_alice'),.88,.95),'ward':('bm_fable',.86,.95)}
for i,(who,t,name) in enumerate(json.load(open(src))):
    if i%parts!=part: continue
    f=f'{out}/{name}.mp3'
    if os.path.exists(f): continue
    v,s,p=V[who]; st=g(v) if isinstance(v,str) else (g(v[0])+g(v[1]))/2
    a,r=k.create(t.replace('’',"'").replace('“','"').replace('”','"'),voice=st,speed=s/p,lang='en-gb')
    subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(int(r*p)),'-ac','1','-i','-','-af','silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse,loudnorm=I=-20:TP=-2,aresample=24000','-ac','1','-b:a','40k','-map_metadata','-1',f],input=a.astype('f').tobytes(),check=True)
print('done',part)
