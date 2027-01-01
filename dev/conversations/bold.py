# bold.py in out x : makes the listener a little less inclined to say nothing (x taken from that score)
import sys,shutil,os; from safetensors.torch import load_file,save_file
i,o,x=sys.argv[1],sys.argv[2],float(sys.argv[3]); S=load_file(i+'/model.safetensors'); S['joint.head.bias'][1024]-=x
os.makedirs(o,exist_ok=True); [shutil.copy(f'{i}/{f}',o) for f in os.listdir(i) if f.endswith('.json')]; save_file(S,o+'/model.safetensors',metadata={'format':'pt'})
