import torch,json,re
from transformers import ParakeetForTDT,ParakeetTDTConfig
s=torch.load('pkn/x/model_weights.ckpt',map_location='cpu',weights_only=True)
c=json.load(open('lin/config.json')); e=c['encoder_config']; e['scale_input']=False
C=ParakeetTDTConfig(encoder_config=e,vocab_size=1025,blank_token_id=1024,decoder_hidden_size=640,num_decoder_layers=1,durations=[0,1,2,3,4],pad_token_id=0,max_symbols_per_step=10)
m=ParakeetForTDT(C); M=m.state_dict(); r={}
idx=sorted({int(re.findall(r'layers\.(\d+)',k)[0]) for k in M if 'subsampling.layers' in k}); print(idx)
for k,v in s.items():
    if k.startswith(('preprocessor','ctc_decoder')): continue
    n=k.replace('encoder.pre_encode.out','encoder.subsampling.linear').replace('encoder.pre_encode.conv','encoder.subsampling.layers').replace('conv.batch_norm','conv.norm').replace('pos_bias_','bias_').replace('linear_out','o_proj').replace('linear_pos','relative_k_proj')
    n=re.sub(r'linear_([qkv])\b',r'\1_proj',n).replace('decoder.prediction.embed','decoder.embedding').replace('decoder.prediction.dec_rnn.lstm','decoder.lstm').replace('joint.pred.','decoder.decoder_projector.').replace('joint.enc.','encoder_projector.').replace('joint.joint_net.2','joint.head')
    r[n]=v
print(set(M)-set(r),set(r)-set(M)); m.load_state_dict(r); m.save_pretrained('par')
