import sys,shutil,os
from safetensors.torch import load_file,save_file
way,a=sys.argv[1],float(sys.argv[2])
o=f'mixd/{way}-{int(a*100)}'; shutil.copytree(f't/{way}',o,dirs_exist_ok=True)
p=load_file(f'm/{way}/model.safetensors'); q=load_file(f't/{way}/model.safetensors')
print(len(p),len(q),set(q)-set(p))
r={k:((1-a)*p[k].float()+a*q[k].float()).contiguous() if k in p else q[k] for k in q}
save_file(r,o+'/model.safetensors',metadata={'format':'pt'})
