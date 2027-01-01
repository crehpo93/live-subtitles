# run.py ear encoder speller clipset [n] : word errors of the app's own files
import sys; from ears import *; import onnxruntime as ort
ear,E,S,f=sys.argv[1:5]; n=int(sys.argv[5]) if len(sys.argv)>5 else 9999
src=open(REPO/'dev/language-check/french/listen.py').read(); pc=PE if ear=='en' else P; pieces_=pc; blank=len(pc)-1
o=ort.SessionOptions(); o.intra_op_num_threads=2; encoder,speller=ort.InferenceSession(E,o),ort.InferenceSession(S,o)
ns=dict(np=np,encoder=encoder,speller=speller,blank=blank,pieces=pc); a=src.index('def french('); b=src.index("hear = {"); exec(src[a:b],ns); hear=ns['english' if ear=='en' else 'french']
C=Clips(f); t=time.time(); H=[]
for i in range(min(n,len(C))): x=features(C[i])[None]; H.append(re.sub(r'\s+([.,?!])',r'\1',re.sub(r'\s+',' ',''.join(hear({'audio_signal':x,'length':np.array([x.shape[2]],np.int64)})[2]).replace('▁',' ').replace('<unk>',''))).strip())
print(f.split('/')[-1],'WER',round(wer([m[3] for m in C.meta[:len(H)]],H,ear),1),len(H),round(time.time()-t),'s'); json.dump(H,open(f'/tmp/H-{ear}-'+f.split('/')[-1]+'.json','w'),ensure_ascii=False)
