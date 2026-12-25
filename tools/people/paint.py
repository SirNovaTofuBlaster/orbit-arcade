# Clothes for the survivors, painted on their pictures: python3 paint.py <crew folder>, after atlas.py. Only touches the ones listed
import sys,json,gzip
import numpy as np
from PIL import Image,ImageDraw,ImageFilter
D=sys.argv[1]; M=json.load(open(D+'/bodies.json')); rng=np.random.default_rng(4)
C={0:(0,0,512),1:(512,0,512),2:(0,512,512),3:(512,512,256)}
def lum(a): return (a[...,:3]*[.3,.59,.11]).sum(-1,keepdims=True)/255
def dye(a,rgb,k=1.,gain=1.6,base=.25): return np.concatenate([a[...,:3]*(1-k)+np.clip((base+lum(a)*gain)*np.array(rgb),0,255)*k,a[...,3:]],-1)
def skin(a): r,g,b=a[...,0],a[...,1],a[...,2]; return (r>95)&(r>g*1.12)&(g>b*1.05)&(r-b>28)
def regions(k): # which part of the body every point of the picture is on: 1 trunk, 2 upper arm, 3 forearm, 4 hand, 5 leg, 6 foot
    m=M[k]; b=gzip.open(f'{D}/{k}.bin.gz').read(); n=m['n']; o=m['at']; uv=np.frombuffer(b,'<u2',n*2,o[2]).reshape(-1,2)/65535*1024; bn=np.frombuffer(b,'u1',n*4,o[3]).reshape(-1,4); y=np.frombuffer(b,'<i2',n*3,o[0]).reshape(-1,3)/15000; ix=np.frombuffer(b,'<u2',m['i'][0],o[5]).reshape(-1,3); im=Image.new('L',(1024,1024)); d=ImageDraw.Draw(im)
    R={7:2,11:2,8:3,12:3,25:3,29:3,9:4,13:4,22:4,23:4,24:4,26:4,27:4,28:4,14:5,18:5,15:5,19:5,16:6,17:6,20:6,21:6}
    for t in ix:
        c=np.bincount([R.get(int(bn[i,0]),1) for i in t]).argmax(); p=[tuple(uv[i]) for i in t]; d.polygon(p,fill=int(c),outline=int(c))
    return np.array(im.filter(ImageFilter.MaxFilter(5)))[:512,:512]
def cell(a,i): x,y,s=C[i]; return a[y:y+s,x:x+s]
def cloth(shape,amp=10): n=rng.normal(0,amp,shape[:2]+(1,)); g=Image.fromarray(np.uint8(np.clip(rng.normal(128,60,(32,32)),0,255))).resize(shape[1::-1],Image.BICUBIC); return n+((np.array(g)[...,None]/128.)-1)*22
def camo(a,cols):
    h,w=a.shape[:2]; out=dye(a,cols[0],1,1.5,.35)
    for i,c in enumerate(cols[1:]):
        g=np.array(Image.fromarray(np.uint8(rng.integers(0,255,(26,26)))).resize((w,h),Image.BICUBIC)); m=(g>[150,165,180][i])[...,None]; out=np.where(m,dye(a,c,1,1.5,.35),out)
    return out
for k in sys.argv[2:] or 'tank samurai gunner bomber chemist sniper healer scavenger k9 pyro commander brawler trapper gunslinger volt'.split():
    f=f'{D}/{k}.webp'; a=np.array(Image.open(f).convert('RGBA')).astype(float); B=cell(a,0); S=skin(B)[...,None]
    if k=='tank': r=regions(k); B[:]=np.where((r>=5)[...,None],dye(B,(58,74,108)),np.where(S&(r[...,None]>=3),B,dye(B,(64,84,124),1,1.4,.3)))
    if k=='samurai': r=regions(k)[...,None]; B[:]=np.where(r==6,dye(B,(34,28,26),1,.5),B)
    if k=='gunner': B[:]=np.where(S,B,dye(B,(122,118,78),1,2.6,.32))
    if k=='bomber': H=cell(a,2); H[:]=dye(H,(236,178,30),1,1.0,.35)
    if k=='chemist': r=regions(k)[...,None]; B[:]=np.where(S&(r==4),dye(B,(30,34,36)),np.where(r==6,dye(B,(38,44,46),1,.8),dye(B,(46,176,166),.92,1.15,.2)))
    if k=='sniper': B[:]=np.where(S,B,camo(B,[(98,104,66),(62,72,42),(120,110,76),(44,46,32)])); E=cell(a,3); E[:]=dye(E,(84,88,60)); 
    if k=='healer': B[:]=np.where(S,B,np.where(lum(B)>.55,B,dye(B,(70,160,150),.7)))
    if k=='scavenger': r=regions(k)[...,None]; B[:]=np.where(S&(r>=4)&(r<5),B,np.where(r>=5,dye(B,(104,92,70),.8),dye(B,(120,92,62),.75))); B[...,:3]+=cloth(B.shape,8)
    if k=='k9': r=regions(k)[...,None]; B[:]=np.where(S&(r==4),B,np.where(r==6,dye(B,(92,74,52)),np.where(r==5,dye(B,(124,110,78),.8),dye(B,(108,104,76),.85))))
    if k=='pyro': H=cell(a,3); H[:]=dye(H,(232,176,32),1,1.0,.3)
    if k=='commander': B[:]=np.where(S,B,dye(B,(34,44,74),.7,2.2,.3)*[1,1,1,0]+B*[0,0,0,1])
    if k=='brawler':
        r=regions(k)[...,None]; l=np.clip(lum(B),.15,1); shade=np.array(Image.fromarray(np.uint8(l[...,0]*255)).filter(ImageFilter.GaussianBlur(2)))[...,None]/255.; top=np.array((52,46,42))*(.45+shade)+cloth(B.shape); leg=np.array((70,62,48))*(.45+shade)+cloth(B.shape); boot=np.array((44,34,27))*(.45+shade)+cloth(B.shape,5); fig=np.array((92,60,38))*(.4+shade)
        B[...,:3]=np.where(r==1,top,np.where(r==5,leg,np.where(r==6,boot,np.where(r==4,B[...,:3]*.72+fig*.28,B[...,:3]*.93))))
    if k=='trapper': B[:]=np.where(S,B,camo(B,[(116,112,74),(78,84,48),(92,70,44),(48,50,32)])); E=cell(a,3); E[:]=dye(E,(92,76,50))
    if k=='gunslinger': r=regions(k)[...,None]; B[:]=np.where(S&(r==4),B,np.where(r==6,dye(B,(70,46,30)),np.where(r==5,dye(B,(74,66,58),.8),np.where(S,dye(B,(104,66,40),1,.6,.25),dye(B,(112,72,44),1,2.2,.25))))); B[...,:3]+=cloth(B.shape,7)
    if k=='volt': r=regions(k)[...,None]; B[:]=np.where(S&(r==4),dye(B,(190,96,30)),np.where((r==6),dye(B,(40,38,40)),dye(B,(240,186,24),1,1.7,.35)))
    Image.fromarray(np.uint8(np.clip(a,0,255))).save(f,quality=84,method=6)
