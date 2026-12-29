# puts trained weights in the published ONNX files, then makes them 8 bits like the app's
import onnx,numpy as np,sys,hashlib,os
from onnx import numpy_helper as nh
from safetensors.numpy import load_file
from onnxruntime.quantization import quantize_dynamic,QuantType
m,src,out=sys.argv[1:]; a=load_file(f'm/{m}/model.safetensors'); b=load_file(f'{src}/model.safetensors'); h={}
alias={'lm_head.weight':'model.shared.weight','model.encoder.embed_tokens.weight':'model.shared.weight','model.decoder.embed_tokens.weight':'model.shared.weight'}
def new(k):
    return b[k] if k in b else b[alias[k]] if k in alias else a[k]
D=lambda v:(v.shape,hashlib.md5(np.ascontiguousarray(v).tobytes()).digest())
for k,v in a.items():
    v=v.astype(np.float32); h.setdefault(D(v),(k,0))
    if v.ndim==2: h.setdefault(D(v.T),(k,1))
os.makedirs(out+'/onnx',exist_ok=True); changed=set()
for f in ['encoder_model','decoder_model_merged']:
    M=onnx.load(f'x/{m}/{f}.onnx'); gs=[M.graph]+[t.g for n in M.graph.node for t in n.attribute if t.type==onnx.AttributeProto.GRAPH]
    for q in gs:
        for i in q.initializer:
            v=nh.to_array(i)
            if v.size<200: continue
            k,tr=h[D(v)]; w=new(k).astype(np.float32); w=w.T if tr else w; assert w.shape==v.shape
            if not np.array_equal(w,v): changed.add(k)
            i.CopyFrom(nh.from_array(np.ascontiguousarray(w),i.name))
    onnx.save(M,f'{m}-{f}.onnx')
    quantize_dynamic(f'{m}-{f}.onnx',f'{out}/onnx/{f}_quantized.onnx',per_channel=True,reduce_range=True,weight_type=QuantType.QInt8,extra_options={'EnableSubgraph':True})
    os.remove(f'{m}-{f}.onnx')
print('weights changed',len(changed),'of',len(a),[k for k in a if k not in changed][:6],{f:os.path.getsize(f'{out}/onnx/{f}') for f in os.listdir(out+'/onnx')})
