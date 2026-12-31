# cmp.py clips n show ear model... : words missed, added, changed
import sys; from ears import *; import difflib
f,n,k,ear=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),sys.argv[4]; torch.set_num_threads(int(__import__('os').environ.get('T','2'))); C=Clips(f); n=min(n,len(C)); S=[C[i] for i in range(n)]; R=[x[3] for x in C.meta[:n]]; A=[]
import transformers; transformers.utils.logging.disable_progress_bar()
def sdi(a,b):
    D=np.zeros((len(a)+1,len(b)+1),int); D[:,0]=range(len(a)+1); D[0]=range(len(b)+1)
    for i in range(1,len(a)+1):
        for j in range(1,len(b)+1): D[i,j]=min(D[i-1,j]+1,D[i,j-1]+1,D[i-1,j-1]+(a[i-1]!=b[j-1]))
    i,j=len(a),len(b); s=d=z=0
    while i or j:
        if i and j and D[i,j]==D[i-1,j-1]+(a[i-1]!=b[j-1]): s+=a[i-1]!=b[j-1]; i-=1; j-=1
        elif i and D[i,j]==D[i-1,j]+1: d+=1; i-=1
        else: z+=1; j-=1
    return np.array([s,d,z])
def get(p): # model@penalty on saying nothing
    q,_,b=p.partition('@'); m=(load_en if ear=='en' else load)(q)
    if b:
        with torch.no_grad(): m.joint.head.bias[BLANK]-=float(b)
    return m
for p in sys.argv[5:]:
    H=(write_en if ear=='en' else write)(get(p),S); A.append(H); N=sum(len(norm(r,ear)) for r in R); e=sum(sdi(norm(r,ear),norm(h,ear)) for r,h in zip(R,H)); print(f.split('/')[-1],p,'WER',round(100*e.sum()/N,1),'changed',round(100*e[0]/N,1),'missed',round(100*e[1]/N,1),'added',round(100*e[2]/N,1),flush=True)
for i in range(k): print('-',R[i]); [print('   ',h[i]) for h in A]
