import sys
LV=int(sys.argv[1])
def rep(s,x,y):
    assert x in s,x[:70]; return s.replace(x,y)
import re, json, numpy as np
a=open('hero.py').read()
# log flags/torches instead of painting them, and leave out everything that will move
a=a.replace("def torch(x,y,s=1):\n","TOR=[];FLG=[]\ndef torch(x,y,s=1):\n    TOR.append([round(float(x)),round(float(y)),round(float(s),2)]); return\n",1)
a=a.replace("def flag(x,y,h,col,s=1,dirn=1):\n","def flag(x,y,h,col,s=1,dirn=1):\n    FLG.append([round(float(x)),round(float(y)),round(float(h)),col,round(float(s),2),dirn]); return\n",1)
a=a.replace("treb(330,1128,1.0); treb(2080,1128,1.0,-1); ","").replace("; treb(560,1090,.62); treb(1850,1090,.62,-1)","")
i=a.index("for row in range(6):\n    y=1102"); j=a.index("S.flush(); G.flush()"); keep=a.index("def shot("); a=a[:i]+a[j:]
a=a.replace("Image.fromarray((np.clip(im,0,1)*255).astype(np.uint8)).save('out/hero.png')","Image.fromarray((np.clip(im,0,1)*255).astype(np.uint8)).resize((1600,827),Image.LANCZOS).save(f'up/bg{LV}.webp',quality=88)")

# --- damage ---
a=rep(a,"for side in (-1,1):\n    for x in np.arange(120,1150,15):\n        X=CX+side*x; h=62+rng.uniform(-7,7); y=1040+rng.uniform(-2,3)\n","for side in (-1,1):\n    for x in np.arange(120,1150,15):\n        X=CX+side*x; h=62+rng.uniform(-7,7); y=1040+rng.uniform(-2,3)\n        if LV>=1 and _q.random()<.62: continue\n        if LV>=1: h*=_q.uniform(.3,.95)\n")
a=rep(a,"    src('#2a1a20'); c.rectangle(CX+(120 if side>0 else -1145),1004,1025,5); c.fill()\n","    if LV<1: src('#2a1a20'); c.rectangle(CX+(120 if side>0 else -1145),1004,1025,5); c.fill()\n")
a=rep(a,"for x in range(180,1150,190):  # guard posts","for x in ([] if LV>=1 else range(180,1150,190)):  # guard posts")
hole="""
def hole(x,y0,y1,w,seed):
    q=np.random.default_rng(seed); L=[];R=[]
    for i in range(9):
        k=i/8; yy_=y0+(y1-y0)*k; ww=w*(1-.55*k); L.append((x-ww/2+q.uniform(-9,9),yy_)); R.append((x+ww/2+q.uniform(-9,9),yy_))
    poly(L+R[::-1]); c.set_source(lin(0,y0,0,y1,[(0,'#7a3a44',1),(.5,'#3a1f2c',1),(1,'#1c1018',1)])); c.fill_preserve(); src('#c9a9a0',.5); c.set_line_width(3); c.stroke()
    for i in range(int(w*.5)):
        s=q.uniform(8,26); xx_=x+q.normal(0,w*.5); yy_=y1+q.uniform(-26,18); poly([(xx_-s/2,yy_),(xx_-s*.4,yy_-s*.7),(xx_+s*.35,yy_-s*.75),(xx_+s/2,yy_)]); src(['#94808c','#6d5a6c','#b09aa2'][i%3]); c.fill()
def open_gate(cx,yb,gw,gh):
    c.move_to(cx-gw/2,yb); c.line_to(cx-gw/2,yb-gh+gw/2); c.arc(cx,yb-gh+gw/2,gw/2,math.pi,0); c.line_to(cx+gw/2,yb); c.close_path(); c.set_source(lin(0,yb-gh,0,yb,[(0,'#2a1420',1),(1,'#e0803a',1)])); c.fill(); rad(cx,yb-gh*.35,gw*1.2,'#ff9a3a',.7)
    for d in (-1,1): c.save(); c.translate(cx+d*gw*.42,yb); c.rotate(d*.5); src('#3a2219'); c.rectangle(-gw*.12,-gh*.5,gw*.24,gh*.5); c.fill(); c.restore()
"""
a=rep(a,"# ---------- ground ----------",hole+"if LV>=2:\n    hole(CX-470,812,985,150,1); hole(CX+475,806,985,170,2); hole(CX+745,818,985,120,3); open_gate(CX,1000,92,130)\n# ---------- ground ----------")
# the lower town burns
a=rep(a,"    w=rng.uniform(50,74); house(","    if LV>=3 and _q.random()<.62:\n        w=rng.uniform(50,74); hh_=rng.uniform(34,52)*_q.uniform(.4,.9); yy_=y+rng.uniform(-6,6); rng.integers(3); rng.integers(4); src('#2a1a22'); poly([(x,yy_),(x,yy_-hh_),(x+w*.3,yy_-hh_*.55),(x+w*.55,yy_-hh_*1.1),(x+w,yy_-hh_*.4),(x+w,yy_)]); c.fill(); src('#ff8a35',.8); c.rectangle(x+w*.2,yy_-hh_*.3,w*.16,hh_*.2); c.fill(); rad(x+w*.4,yy_-hh_*.3,w,'#ff6a1c',.35); continue\n    w=rng.uniform(50,74); house(")
a=rep(a,"banner(CX-225,512,30,66","if LV>=4:\n    exec(HOLE); hole(CX-222,486,612,96,5); hole(CX+226,484,612,84,6); open_gate(CX,616,52,74)\nif LV<4: banner(CX-225,512,30,66")
if LV>=4: a=rep(a,"tower(CX+dx,w,yt,616,ST2,None if abs(dx)<200 else '#54303f',88","tower(CX+dx,w,yt+(46 if dx==300 else 0),616,ST2,None if abs(dx)<200 or dx==300 else '#54303f',88")
if LV>=2: a=rep(a,"for dx in (-740,-465,465,740): banner(","for dx in (-740,): banner(")
HOLE=hole
_q=np.random.default_rng(77)
exec(a)
print(LV,len(TOR))
json.dump(TOR,open(f'out/tor{LV}.json','w'))
