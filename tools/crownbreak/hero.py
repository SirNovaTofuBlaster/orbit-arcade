import math, numpy as np, cairocffi as C
from PIL import Image
import sys
W,H=2400,1240
rng=np.random.default_rng(11)
def fbm(w,h,sx,sy,oct=6,seed=0):
    r=np.random.default_rng(seed); out=np.zeros((h,w),np.float32); a=1; tot=0
    for o in range(oct):
        n=r.random((int(sy*2**o)+3,int(sx*2**o)+3)).astype(np.float32)
        im=np.asarray(Image.fromarray(n).resize((w,h),Image.BICUBIC)); out+=a*im; tot+=a; a*=.52
    return out/tot
def rgb(h): h=h.lstrip('#'); return tuple(int(h[i:i+2],16)/255 for i in (0,2,4))
def mx(a,b,t): return tuple(a[i]+(b[i]-a[i])*t for i in range(3))
# ---------- sky ----------
yy=np.linspace(0,1,H,dtype=np.float32)[:,None]; xx=np.linspace(0,1,W,dtype=np.float32)[None,:]
stops=[(0,'#1b1a33'),(.22,'#3a2a4d'),(.42,'#8a3f4e'),(.56,'#d9713f'),(.66,'#f4b25a'),(1,'#f6c980')]
sky=np.zeros((H,W,3),np.float32)
for i in range(3): sky[...,i]=np.interp(yy,[s[0] for s in stops],[rgb(s[1])[i] for s in stops])
sun=np.exp(-(((xx-.5)*1.9)**2+((yy-.52)*2.2)**2)*5)[...,None]; sky=sky*(.72+.42*sun)+sun*np.array([.22,.11,.02])
n=fbm(W,H,5,9,7,3); wx=fbm(W,H,3,4,4,8); n=n*.75+wx*.25
cl=np.clip((n-.47)*5.2,0,1)*np.clip(1.25-yy*1.5,0,1)
edge=np.clip((n-.45)*6,0,1)*(1-np.clip((n-.53)*7,0,1))
cc=np.array(rgb('#2a2138'))*(1-yy[...,None]*.9)+np.array(rgb('#a8483f'))*yy[...,None]*.95
sky=sky*(1-cl[...,None]*.86)+cc*cl[...,None]*.86
sky+=edge[...,None]*np.array([.5,.24,.08])*np.exp(-((yy-.4)*3.4)**2)[...,None]*.75
sky=np.clip(sky,0,1)
buf=np.zeros((H,W,4),np.uint8); buf[...,0]=sky[...,2]*255; buf[...,1]=sky[...,1]*255; buf[...,2]=sky[...,0]*255; buf[...,3]=255
S=C.ImageSurface.create_for_data(buf,C.FORMAT_ARGB32,W,H); c=C.Context(S)
gbuf=np.zeros((H,W,4),np.uint8); G=C.ImageSurface.create_for_data(gbuf,C.FORMAT_ARGB32,W,H); g=C.Context(G)
c.set_line_join(C.LINE_JOIN_ROUND)
def src(col,a=1,ctx=c): ctx.set_source_rgba(*(rgb(col) if isinstance(col,str) else col),a)
def lin(x0,y0,x1,y1,st):
    p=C.LinearGradient(x0,y0,x1,y1)
    for o,col,a in st: p.add_color_stop_rgba(o,*(rgb(col) if isinstance(col,str) else col),a)
    return p
def rad(x,y,r,col,a,ctx=g,r0=0):
    p=C.RadialGradient(x,y,r0,x,y,r); k=rgb(col) if isinstance(col,str) else col
    p.add_color_stop_rgba(0,*k,a); p.add_color_stop_rgba(.35,*k,a*.42); p.add_color_stop_rgba(1,*k,0); ctx.set_source(p); ctx.arc(x,y,r,0,7); ctx.fill()
def poly(pts,ctx=c):
    ctx.move_to(*pts[0]); [ctx.line_to(*p) for p in pts[1:]]; ctx.close_path()
def ridge(y,amp,seed,col1,col2,rough=.55,peak=None):
    r=np.random.default_rng(seed); xs=np.linspace(0,W,1025); v=np.zeros(1025); v[0],v[-1]=r.random(2); step=1024; a=1
    while step>1:
        h=step//2
        for i in range(h,1024,step): v[i]=(v[i-h]+v[i+h])/2+(r.random()-.5)*a
        step=h; a*=rough
    ys=y-v*amp
    if peak: ys-=peak[1]*np.exp(-((xs-peak[0])/peak[2])**2)
    c.move_to(0,H); [c.line_to(a,b) for a,b in zip(xs,ys)]; c.line_to(W,H); c.close_path()
    c.set_source(lin(0,y-amp*1.2,0,y+260,[(0,col1,1),(1,col2,1)])); c.fill()
    # lit facets
    for i in range(0,1016,4):
        if ys[i+4]>ys[i]: # facing right-down
            pass
    return xs,ys
def fog(y0,y1,col,a):
    c.set_source(lin(0,y0,0,y1,[(0,col,0),(.6,col,a),(1,col,0)])); c.rectangle(0,y0,W,y1-y0); c.fill()
ridge(640,250,5,'#7a4058','#c56a4c'); fog(480,760,'#f0a060',.45)
ridge(720,230,9,'#4c2e49','#8b4a4c'); fog(600,830,'#e38a55',.38)
CX=1200
# ---------- stonework ----------
def stones(x0,y0,x1,y1,base,cyl=False,sz=13,seed=1,k=1):
    r=np.random.default_rng(seed); c.save(); c.rectangle(x0,y0,x1-x0,y1-y0); c.clip(); y=y0; row=0
    while y<y1:
        x=x0-(sz if row%2 else 0)-r.random()*6
        while x<x1:
            w=sz*(1.3+r.random()*1.1)
            q=r.random()
            if q<.33: src('#1a1024',(.05+.13*r.random())*k)
            elif q<.62: src('#ffd9a8',(.03+.09*r.random())*k)
            else: src('#000000',0)
            c.rectangle(x+1,y+1,w-2,sz-2); c.fill()
            src('#140c1c',.2*k); c.rectangle(x,y,1.2,sz); c.fill(); x+=w
        src('#140c1c',.2*k); c.rectangle(x0,y,x1-x0,1.3); c.fill(); y+=sz; row+=1
    c.restore()
def crenel(x0,x1,y,col,m=17,h=17,g_=11):
    x=x0
    n=max(1,int((x1-x0+g_)/(m+g_))); m2=(x1-x0-(n-1)*g_)/n
    for i in range(n):
        c.set_source(lin(0,y-h,0,y,[(0,mx(rgb(col),(1,.78,.5),.32),1),(1,col,1)])); c.rectangle(x,y-h,m2,h+1); c.fill()
        src('#ffcf95',.5); c.rectangle(x,y-h,m2,2); c.fill(); src('#120a18',.35); c.rectangle(x+m2-3,y-h+2,3,h); c.fill(); x+=m2+g_
def slit(x,y,h=20,lit=True):
    src('#120a14'); c.rectangle(x-3,y,6,h); c.fill()
    if lit: src('#ffc25a',.95); c.rectangle(x-1.8,y+2,3.6,h-4); c.fill(); rad(x,y+h/2,26,'#ff9d3c',.55)
def win(x,y,w,h):
    def p(q): q.move_to(x-w/2,y+h); q.line_to(x-w/2,y+w/2); q.arc(x,y+w/2,w/2,math.pi,0); q.line_to(x+w/2,y+h); q.close_path()
    p(c); src('#1a0e18'); c.set_line_width(4); c.stroke_preserve(); c.set_source(lin(0,y,0,y+h,[(0,'#ffe19a',1),(1,'#f3922f',1)])); c.fill()
    src('#3a1c16'); c.rectangle(x-1,y,2,h); c.fill(); c.rectangle(x-w/2,y+h*.5,w,2); c.fill(); rad(x,y+h/2,h*1.5,'#ff9a3a',.6)
def torch(x,y,s=1):
    src('#24140f'); c.rectangle(x-1.5*s,y,3*s,14*s); c.fill()
    for w,hh,col in ((6,20,'#f2641c'),(4,14,'#ffa92e'),(2.2,8,'#fff0b0')):
        c.move_to(x-w*s,y); c.curve_to(x-w*s,y-hh*.5*s,x-w*.2*s,y-hh*.6*s,x+rng.uniform(-3,3)*s,y-hh*s); c.curve_to(x+w*.6*s,y-hh*.5*s,x+w*s,y-hh*.3*s,x+w*s,y); c.close_path(); src(col); c.fill()
    rad(x,y-6*s,70*s,'#ff8a2a',.62)
def flag(x,y,h,col,s=1,dirn=1):
    src('#1c1016'); c.rectangle(x-1.5*s,y-h,3*s,h); c.fill()
    L=46*s*dirn; T=y-h+2
    c.move_to(x,T); c.curve_to(x+L*.35,T-7*s,x+L*.6,T+8*s,x+L,T+2*s); c.line_to(x+L*.78,T+12*s); c.line_to(x+L,T+23*s); c.curve_to(x+L*.6,T+30*s,x+L*.35,T+14*s,x,T+22*s); c.close_path()
    c.set_source(lin(x,0,x+L,0,[(0,mx(rgb(col),(0,0,0),.25),1),(.35,mx(rgb(col),(1,.8,.6),.22),1),(.7,mx(rgb(col),(0,0,0),.2),1),(1,col,1)])); c.fill()
def banner(x,y,w,h,col,sig='#f2c14e'):
    poly([(x-w/2,y),(x+w/2,y),(x+w/2,y+h),(x,y+h-w*.4),(x-w/2,y+h)]); c.set_source(lin(x-w/2,0,x+w/2,0,[(0,mx(rgb(col),(0,0,0),.2),1),(.5,mx(rgb(col),(1,.8,.6),.15),1),(1,mx(rgb(col),(0,0,0),.4),1)])); c.fill()
    # crown sigil
    s=w*.3; cy=y+h*.38; poly([(x-s,cy+s*.6),(x-s,cy-s*.4),(x-s*.45,cy+s*.05),(x,cy-s*.7),(x+s*.45,cy+s*.05),(x+s,cy-s*.4),(x+s,cy+s*.6)]); src(sig,.95); c.fill()
def wall(x0,x1,yt,yb,col,seed=1,sz=13,slits=70,m=17):
    c.set_source(lin(0,yt,0,yb,[(0,mx(rgb(col),(1,.7,.42),.2),1),(.4,col,1),(1,mx(rgb(col),(.09,.05,.13),.68),1)])); c.rectangle(x0,yt,x1-x0,yb-yt); c.fill()
    stones(x0,yt,x1,yb,col,sz=sz,seed=seed)
    src('#120a18',.45); c.rectangle(x0,yt+sz*1.7,x1-x0,4); c.fill(); src('#ffcf95',.28); c.rectangle(x0,yt+sz*1.7-3,x1-x0,3); c.fill()
    crenel(x0,x1,yt,col,m=m,h=m)
    if slits:
        for x in np.arange(x0+slits*.6,x1-20,slits): slit(x,yt+sz*3.2,18,rng.random()<.75)
def tower(cx,w,yt,yb,col,roof=None,rh=0,seed=2,sz=12,wins=2,head=1.18):
    x0,x1=cx-w/2,cx+w/2; k=rgb(col)
    def cyl(x0,x1,y0,y1):
        c.set_source(lin(x0,0,x1,0,[(0,mx(k,(.1,.05,.14),.55),1),(.22,mx(k,(1,.72,.42),.3),1),(.42,k,1),(1,mx(k,(.08,.05,.14),.72),1)])); c.rectangle(x0,y0,x1-x0,y1-y0); c.fill()
    cyl(x0,x1,yt,yb); stones(x0,yt,x1,yb,col,sz=sz,seed=seed)
    c.set_source(lin(0,yt,0,yb,[(0,'#120a18',0),(1,'#120a18',.55)])); c.rectangle(x0,yt,w,yb-yt); c.fill()
    hw=w*head/2; hh=max(24,w*.42)
    # corbels
    n=int(w/12)
    for i in range(n+1):
        x=cx-hw+4+i*(2*hw-8)/n; poly([(x-4,yt+hh),(x+4,yt+hh),(x+2,yt+hh+11),(x-2,yt+hh+11)]); src(mx(k,(.08,.04,.12),.5)); c.fill()
    cyl(cx-hw,cx+hw,yt,yt+hh); stones(cx-hw,yt,cx+hw,yt+hh,col,sz=sz,seed=seed+5); src('#120a18',.5); c.rectangle(cx-hw,yt+hh-3,2*hw,4); c.fill()
    crenel(cx-hw,cx+hw,yt,col,m=max(9,w*.14),h=max(10,w*.15),g_=max(6,w*.08))
    if roof:
        rw=w*.52; r=rgb(roof); base=yt-2
        poly([(cx-rw,base),(cx+rw,base),(cx,base-rh)]); c.set_source(lin(cx-rw,0,cx+rw,0,[(0,mx(r,(0,0,0),.35),1),(.28,mx(r,(1,.75,.45),.38),1),(.55,r,1),(1,mx(r,(.05,.02,.1),.65),1)])); c.fill()
        c.save(); poly([(cx-rw,base),(cx+rw,base),(cx,base-rh)]); c.clip()
        for y in np.arange(base-rh,base,9):
            src('#0e0814',.28); c.rectangle(cx-rw,y,2*rw,1.6); c.fill()
            for x in np.arange(cx-rw+(4 if int(y)%2 else 0),cx+rw,9): src('#0e0814',.16); c.rectangle(x,y,1.3,9); c.fill()
        c.restore()
        src('#e9b45a'); c.arc(cx,base-rh,4,0,7); c.fill()
    for i in range(wins): win(cx-w*.03,yt+hh+20+i*max(46,w*.75),max(9,w*.15),max(18,w*.32))
def house(x,y,w,h,wc,rc):
    k=rgb(wc); c.set_source(lin(x,0,x+w,0,[(0,mx(k,(1,.75,.5),.25),1),(1,mx(k,(.1,.05,.14),.5),1)])); c.rectangle(x,y-h,w,h); c.fill()
    src('#3b2219'); 
    for q in (0,.33,.66,.97): c.rectangle(x+q*w,y-h,3,h); c.fill()
    c.rectangle(x,y-h*.52,w,3); c.fill()
    r=rgb(rc); ap=w*.62; poly([(x-6,y-h+2),(x+w+6,y-h+2),(x+w/2,y-h-ap)]); c.set_source(lin(x,0,x+w,0,[(0,mx(r,(1,.7,.4),.32),1),(.5,r,1),(1,mx(r,(.05,.02,.1),.55),1)])); c.fill()
    c.save(); poly([(x-6,y-h+2),(x+w+6,y-h+2),(x+w/2,y-h-ap)]); c.clip()
    for yy_ in np.arange(y-h-ap,y-h,7): src('#0e0814',.25); c.rectangle(x-6,yy_,w+12,1.5); c.fill()
    c.restore()
    if rng.random()<.8:
        wx=x+w*rng.uniform(.25,.6); src('#ffc35e'); c.rectangle(wx,y-h*.42,w*.17,h*.22); c.fill(); rad(wx+w*.08,y-h*.3,w*.55,'#ff9a3a',.6)
STONE='#94808c'; ST2='#8a7484'; ST3='#7d6879'
# ---------- the mount ----------
def rock(ytop,half,yb,col1,col2,seed):
    r=np.random.default_rng(seed); L=[];R=[]
    n=14
    for i in range(n+1):
        t=i/n; yv=ytop+(yb-ytop)*t; e=half*(.72+.75*t**.8); L.append((CX-e+r.uniform(-22,22),yv+r.uniform(-9,9))); R.append((CX+e+r.uniform(-22,22),yv+r.uniform(-9,9)))
    poly(L+R[::-1]); c.set_source(lin(0,ytop,0,yb,[(0,col1,1),(1,col2,1)])); c.fill_preserve(); c.save(); c.clip()
    for _ in range(420):
        x=r.uniform(CX-half*1.6,CX+half*1.6); yv=r.uniform(ytop,yb); w=r.uniform(14,60); h=r.uniform(30,110)
        poly([(x,yv),(x+w,yv+h*.3),(x+w*.6,yv+h),(x-w*.4,yv+h*.7)]); src('#ffb27a' if r.random()<.4 else '#160d1e',r.uniform(.03,.13)); c.fill()
    c.restore()
# tier 5 : king's hall
rock(395,190,700,'#6d5066','#3e2b41',4)
tower(CX-118,56,250,470,STONE,'#7a2632',96,seed=21,wins=2); tower(CX+118,56,250,470,STONE,'#7a2632',96,seed=22,wins=2)
wall(CX-110,CX+110,310,470,STONE,seed=23,sz=11,slits=0,m=13)
tower(CX,104,176,470,STONE,'#8c2b34',118,seed=24,sz=12,wins=0)
# great rose window & door of the hall
win(CX,252,34,66); win(CX-70,356,18,46); win(CX+70,356,18,46); win(CX,360,40,74)
flag(CX,58,48,'#c8402f',.95)
flag(CX-118,153,46,'#c8402f',.8); flag(CX+118,153,46,'#c8402f',.8)
fog(330,520,'#e08a5c',.26)
# tier 4 : inner keep
rock(520,330,800,'#5d445c','#35253b',6)
wall(CX-300,CX+300,480,610,ST2,seed=31,sz=12,slits=58,m=15)
for dx,w,yt in ((-300,74,410),(300,74,410),(-150,60,438),(150,60,438)): tower(CX+dx,w,yt,616,ST2,None if abs(dx)<200 else '#54303f',88,seed=int(500+dx),wins=1)
def gatehouse(cx,yt,yb,w,col,seed,gw,gh,open_=False):
    tower(cx-w*.5,w*.5,yt,yb,col,None,seed=seed,wins=1); tower(cx+w*.5,w*.5,yt,yb,col,None,seed=seed+1,wins=1); wall(cx-w*.3,cx+w*.3,yt+26,yb,col,seed=seed+2,sz=12,slits=0,m=13)
    def arch(q,g_=0): q.move_to(cx-gw/2-g_,yb); q.line_to(cx-gw/2-g_,yb-gh+gw/2); q.arc(cx,yb-gh+gw/2,gw/2+g_,math.pi,0); q.line_to(cx+gw/2+g_,yb); q.close_path()
    arch(c,8); src('#c4a7a0'); c.fill(); arch(c,8); src('#1a0f1c',.35); c.set_line_width(2); c.stroke()
    arch(c); c.set_source(lin(0,yb-gh,0,yb,[(0,'#1d1018',1),(1,'#5b2a18',1)])); c.fill(); c.save(); arch(c); c.clip()
    for x in np.arange(cx-gw/2,cx+gw/2+1,gw/6): src('#120b12'); c.rectangle(x-2,yb-gh,4,gh); c.fill()
    for y in np.arange(yb-gh,yb,gw/6): src('#120b12'); c.rectangle(cx-gw/2,y,gw,4); c.fill()
    c.restore(); torch(cx-gw/2-20,yb-gh*.6); torch(cx+gw/2+20,yb-gh*.6)
gatehouse(CX,462,616,120,ST2,41,52,74)
banner(CX-225,512,30,66,'#a02c2e'); banner(CX+225,512,30,66,'#a02c2e')
fog(520,690,'#cf7a55',.24)
# tier 3 : lower town
rock(690,520,900,'#4a3650','#2b1f33',8)
hs=[]
for rowy,span,n in ((700,440,13),(742,540,15),(786,620,16)):
    for i in range(n): hs.append((rowy,CX-span+i*2*span/n+rng.uniform(-10,10)))
for y,x in hs:
    w=rng.uniform(50,74); house(x,y+rng.uniform(-6,6),w,rng.uniform(34,52),['#b99a86','#a98a80','#c2a58c'][rng.integers(3)],['#7b3b34','#5f3440','#8c4a34','#4f3a4c'][rng.integers(4)])
# chapel
tower(CX-330,46,600,760,'#a08c92','#54606f',96,seed=61,wins=2); tower(CX+350,40,640,770,'#a08c92','#54606f',70,seed=62,wins=1)
fog(640,850,'#b9684e',.2)
# tier 2 : outer wall
wall(CX-880,CX+880,820,985,ST3,seed=71,sz=15,slits=84,m=20)
for dx in (-880,-600,-330,330,600,880): tower(CX+dx,96,752,1000,ST3,None if abs(dx) in (330,) else '#4b2c3d',84,seed=int(900+dx),sz=15,wins=1)
gatehouse(CX,775,1000,190,ST3,81,92,130)
for dx in (-740,-465,465,740): banner(CX+dx,858,44,92,'#a02c2e')
for dx in (-670,-530,530,670,-395,395): torch(CX+dx,905,1.1)
# a breach smouldering in the wall
bx=CX+478
fog(900,1060,'#7c4245',.4)
# ---------- ground ----------
c.move_to(0,H); c.line_to(0,985)
for x in np.linspace(0,W,60): c.line_to(x,992+14*math.sin(x*.006)+rng.uniform(-5,5))
c.line_to(W,H); c.close_path(); c.set_source(lin(0,970,0,H,[(0,'#5a3a3a',1),(.35,'#38252f',1),(1,'#150e18',1)])); c.fill()
for _ in range(1500):
    x=rng.uniform(0,W); y=1000+240*rng.random()**1.4; src('#ffb070' if rng.random()<.4 else '#0e0812',rng.uniform(.04,.2)); c.save(); c.translate(x,y); c.scale(rng.uniform(8,46),rng.uniform(1.5,4)); c.arc(0,0,1,0,7); c.restore(); c.fill()
# road to the gate
poly([(CX-44,1000),(CX+44,1000),(CX+260,H),(CX-260,H)]); c.set_source(lin(0,1000,0,H,[(0,'#b47a58',.55),(1,'#4a3038',.5)])); c.fill()
# tier 1 : palisade
for side in (-1,1):
    for x in np.arange(120,1150,15):
        X=CX+side*x; h=62+rng.uniform(-7,7); y=1040+rng.uniform(-2,3)
        poly([(X-7,y),(X-7,y-h),(X,y-h-13),(X+7,y-h),(X+7,y)]); c.set_source(lin(X-7,0,X+7,0,[(0,'#a56c46',1),(.4,'#6d4534',1),(1,'#33202a',1)])); c.fill()
    src('#2a1a20'); c.rectangle(CX+(120 if side>0 else -1145),1004,1025,5); c.fill()
    for x in range(180,1150,190):  # guard posts
        X=CX+side*x; src('#4a2e2a'); c.rectangle(X-26,930,5,110); c.fill(); c.rectangle(X+21,930,5,110); c.fill(); src('#7c5038'); c.rectangle(X-32,948,64,16); c.fill(); poly([(X-40,926),(X+40,926),(X,896)]); src('#8c5a3c'); c.fill(); torch(X+34,950,.8)
for side in (-1,1): # stakes
    for x in np.arange(150,1180,34):
        X=CX+side*x; c.move_to(X,1062); c.line_to(X-side*10,1030); src('#2a181c'); c.set_line_width(5); c.stroke()
fog(980,1110,'#6e3c42',.35)
# ---------- siege engines ----------
def beam(x0,y0,x1,y1,w,col='#6b432f'):
    c.set_line_cap(C.LINE_CAP_BUTT); c.move_to(x0,y0); c.line_to(x1,y1); src('#1c1016'); c.set_line_width(w+3); c.stroke(); c.move_to(x0,y0); c.line_to(x1,y1); src(col); c.set_line_width(w); c.stroke(); c.move_to(x0-1,y0-w*.25); c.line_to(x1-1,y1-w*.25); src('#d6935a',.5); c.set_line_width(w*.25); c.stroke()
def wheel(x,y,r):
    c.arc(x,y,r,0,7); src('#1c1016'); c.fill(); c.arc(x,y,r-3,0,7); src('#70462f'); c.set_line_width(r*.24); c.stroke()
    for k in range(6): a=k*math.pi/3+.3; beam(x,y,x+(r-4)*math.cos(a),y+(r-4)*math.sin(a),r*.13)
    c.arc(x,y,r*.2,0,7); src('#c08a56'); c.fill()
def treb(x,y,s,f=1,fire=True):
    q=lambda a,b:(x+f*a*s,y+b*s)
    beam(*q(-80,0),*q(90,0),9*s); beam(*q(-55,0),*q(0,-120),9*s); beam(*q(60,0),*q(0,-120),9*s); beam(*q(-30,-50),*q(34,-50),6*s)
    beam(*q(-50,-70),*q(112,-226),9*s)
    a,b=q(-52,-68); c.rectangle(a-22*s,b-6*s,44*s,46*s); src('#2b1a1c'); c.fill(); c.rectangle(a-18*s,b-2*s,36*s,38*s); src('#7d6a70'); c.fill(); stones(a-18*s,b-2*s,a+18*s,b+36*s,'',sz=9*s)
    p=q(112,-226); r=q(158,-180); c.move_to(*p); c.line_to(*r); src('#d8b083',.8); c.set_line_width(2*s); c.stroke()
    wheel(*q(-66,4),17*s); wheel(*q(74,4),17*s)
def stower(x,y,s,f=1):
    w,h=112*s,262*s; poly([(x-w/2,y),(x-w*.4,y-h),(x+w*.4,y-h),(x+w/2,y)]); c.set_source(lin(x-w/2,0,x+w/2,0,[(0,'#3a2428',1),(.5,'#7d5038',1),(1,'#a86f45',1)] if f>0 else [(0,'#a86f45',1),(.5,'#7d5038',1),(1,'#3a2428',1)])); c.fill_preserve(); c.save(); c.clip()
    for i in range(12): src('#1c1016',.55); c.rectangle(x-w,y-h+i*h/12,2*w,2.5*s); c.fill()
    # hides
    for i in range(9): 
        px=x+rng.uniform(-.4,.3)*w; py=y-h+rng.uniform(.12,.8)*h; poly([(px,py),(px+26*s,py-4*s),(px+30*s,py+34*s),(px+4*s,py+30*s)]); src(['#8b6a52','#5d4238','#a17a58'][i%3],.85); c.fill()
    c.restore(); crenel(x-w*.43,x+w*.43,y-h,'#7d5038',m=13*s,h=14*s,g_=8*s); src('#160c12'); c.rectangle(x-13*s,y-h+34*s,26*s,34*s); c.fill(); rad(x,y-h+52*s,48*s,'#ff9a3a',.5)
    wheel(x-w*.36,y+4,20*s); wheel(x+w*.36,y+4,20*s); flag(x,y-h-10*s,62*s,'#2f6f8f',1.1*s,f)
treb(330,1128,1.0); treb(2080,1128,1.0,-1); stower(700,1120,.95); stower(1700,1120,.95,-1); treb(560,1090,.62); treb(1850,1090,.62,-1)
# ---------- the army ----------
TEAM=['#2f6f8f','#c9912f','#4c7d4a','#7a4b8f']
def soldier(x,y,s,kind,tint):
    lit=(x<CX)
    body=['#4c4356','#5a4a4c','#3f4254'][rng.integers(3)]
    c.save(); c.translate(x,y); c.scale(s,s)
    # cloak/body
    c.move_to(-11,0); c.curve_to(-13,-20,-10,-30,0,-31); c.curve_to(10,-30,13,-20,11,0); c.close_path(); c.set_source(lin(-12,0,12,0,[(0,body,1),(1,'#1b1320',1)] if not lit else [(0,'#1b1320',1),(1,body,1)])); c.fill()
    c.rectangle(-8,-27,16,20); src(tint,.62); c.fill()
    # helmet
    c.arc(0,-36,7.4,math.pi,0); c.line_to(7,-31); c.line_to(-7,-31); c.close_path(); src('#8f8a99'); c.fill(); c.arc(0,-36,7.4,-1.3 if lit else math.pi,0 if lit else -1.9); src('#ffd09a',.9); c.set_line_width(2); c.stroke(); c.rectangle(-8.5,-33,17,2.4); src('#4a4452'); c.fill()
    if kind==0: # spear
        c.move_to(9,4); c.line_to(13,-74); src('#6d4830'); c.set_line_width(2.4); c.stroke(); poly([(10,-72),(16.4,-72),(13.3,-88)]); src('#dcd7de'); c.fill()
    elif kind==1: # round shield on back
        c.arc(0,-17,10.5,0,7); src('#2a1a1c'); c.fill(); c.arc(0,-17,8.8,0,7); src(tint); c.fill(); c.arc(0,-17,3,0,7); src('#d8c9a8'); c.fill()
    elif kind==2: # bow
        c.arc(12,-24,17,-1.25,1.25); src('#8d5a36'); c.set_line_width(2.6); c.stroke()
    c.restore()
# ladder teams
for x in (930,1480): 
    for d in (-9,9): beam(x+d,1090,x+d*.9,985,4)
    for k in range(9): beam(x-9,1082-k*11,x+9,1082-k*11,2.5)
for row in range(6):
    y=1102+row*27; s=.62+.13*row; n=int(W/(23+row*4))
    for i in range(n):
        x=(i+.5+rng.uniform(-.25,.25))*W/n
        if abs(x-CX)<60+row*28 and rng.random()<.82: continue
        if rng.random()<.1: continue
        soldier(x,y+rng.uniform(-4,4),s,rng.choice([0,0,1,2]),TEAM[int(x/W*4)])
        if rng.random()<.035: torch(x+12*s,y-50*s,s*.95)
    if row in (2,4): 
        for q in range(4): flag((q+.5)*W/4+rng.uniform(-90,90),y,150*s,TEAM[q],1.5*s,1 if q<2 else -1)
    fog(y-14,y+12,'#3a2230',.16)
# ---------- fire in the air ----------
def shot(x0,y0,x1,y1,h,r=9,t1=.8):
    P=[]
    for t in np.linspace(0,t1,60): P.append((x0+(x1-x0)*t,y0+(y1-y0)*t-h*4*t*(1-t)))
    for i,(x,y) in enumerate(P):
        k=i/len(P); src('#ff8a30',.5*k**2); c.arc(x,y,r*.75*k+.5,0,7); c.fill()
        if i%4==0: src('#3a2430',.12*(k)); c.arc(x+rng.uniform(-6,6),y+rng.uniform(-10,4),r*1.6*(1.3-k),0,7); c.fill()
    x,y=P[-1]; c.arc(x,y,r,0,7); src('#ffd37a'); c.fill(); c.arc(x,y,r*.55,0,7); src('#fff6d8'); c.fill(); rad(x,y,r*11,'#ff7d22',.85)
shot(500,905,930,790,300,11,.9); shot(1910,905,1640,800,300,11,.72); shot(620,960,1010,860,240,8,.62); shot(1790,960,1500,900,300,8,.55)
for _ in range(90): # arrow volley from the walls
    x=rng.choice([rng.uniform(420,1000),rng.uniform(1400,2000)]); y=rng.uniform(860,1040); a=2.35 if x<CX else .8; a+=rng.uniform(-.15,.15); c.move_to(x,y); c.line_to(x+17*math.cos(a),y+17*math.sin(a)); src('#ffe0b0',.5); c.set_line_width(1.5); c.stroke()
def burning(x,y,s):
    for _ in range(38):
        k=rng.random(); src('#241820',.13*(1-k)); c.arc(x+rng.uniform(-20,20)*s+k*60*s,y-k*250*s,(18+50*k)*s,0,7); c.fill()
    for _ in range(12): torch(x+rng.uniform(-26,26)*s,y+rng.uniform(-6,10)*s,s*rng.uniform(1,2.1))
    rad(x,y,190*s,'#ff6a1c',.6)
burning(CX+455,812,1); burning(CX-430,700,.7); burning(CX+230,742,.6); burning(CX-690,1000,.8)
for _ in range(420): # embers
    x=rng.uniform(0,W); y=H-rng.random()**.6*H*.9; r=rng.uniform(.7,2.4); src('#ffb455',rng.uniform(.25,.95)); c.arc(x,y,r,0,7); c.fill()
S.flush(); G.flush()
im=buf[...,[2,1,0]].astype(np.float32)/255
gl=Image.fromarray(gbuf[...,[2,1,0]]).resize((W//4,H//4),Image.BILINEAR)
from PIL import ImageFilter
g1=np.asarray(gl.filter(ImageFilter.GaussianBlur(5)).resize((W,H),Image.BICUBIC)).astype(np.float32)/255; g2=np.asarray(gl.filter(ImageFilter.GaussianBlur(26)).resize((W,H),Image.BICUBIC)).astype(np.float32)/255
im=1-(1-im)*(1-g1*.6)*(1-g2*.5)
hz=fbm(W,H,4,5,5,21)[...,None]; im=im*(1-.12*hz)+np.array([.95,.55,.32])*.12*hz*np.exp(-((yy-.6)*2.6)**2)[...,None]
v=1-.5*((xx-.5)**2*1.7+(yy-.52)**2*1.2); im*=v[...,None]
im=np.clip(im,0,1); im=im*im*(3-2*im)*.35+im*.65; im+=np.random.default_rng(1).normal(0,.011,(H,W,1))
Image.fromarray((np.clip(im,0,1)*255).astype(np.uint8)).save('out/hero.png')
