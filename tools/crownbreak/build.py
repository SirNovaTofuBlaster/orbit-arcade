import ast, math, numpy as np, cairocffi as C, sys, os
from PIL import Image, ImageFilter
SRC=open('hero.py').read(); T=ast.parse(SRC); FN='\n'.join(ast.get_source_segment(SRC,n) for n in T.body if isinstance(n,ast.FunctionDef) and n.name in('rgb','mx','src','lin','rad','poly','stones','crenel','slit','win','torch','flag','banner','wall','tower','house','beam','wheel','treb'))
W,H=960,640; GY=520
os.makedirs('out/b',exist_ok=True)
def scene(name,paint,tone=('#2a2444','#8a4656','#f0a45a'),ground='#4d3a34',seed=1):
    buf=np.zeros((H,W,4),np.uint8); S=C.ImageSurface.create_for_data(buf,C.FORMAT_ARGB32,W,H); c=C.Context(S); gb=np.zeros((H,W,4),np.uint8); G=C.ImageSurface.create_for_data(gb,C.FORMAT_ARGB32,W,H); g=C.Context(G)
    N=dict(math=math,np=np,C=C,c=c,g=g,rng=np.random.default_rng(seed),CX=W/2); exec(FN,N); n=type('N',(),N); n.__dict__ if 0 else None
    q=N['lin'](0,0,0,GY,[(0,tone[0],1),(.55,tone[1],1),(1,tone[2],1)]); c.set_source(q); c.paint(); r=np.random.default_rng(seed+40)
    for _ in range(26):
        x,y=r.uniform(-50,W),r.uniform(20,300); N['src']('#ffb98a' if r.random()<.5 else tone[0],.10); c.save(); c.translate(x,y); c.scale(r.uniform(60,190),r.uniform(8,24)); c.arc(0,0,1,0,7); c.restore(); c.fill()
    for k,(y,a) in enumerate(((430,.35),(470,.62))):
        c.move_to(0,H); 
        for x in range(0,W+1,20): c.line_to(x,y+22*math.sin(x*.011+seed*1.7+k*2)+12*math.sin(x*.027+seed+k))
        c.line_to(W,H); c.close_path(); c.set_source_rgb(*N['mx'](N['rgb'](tone[2]),(.17,.12,.2),a)); c.fill()
        for i in range(16):
            x=r.uniform(0,W); yy=y+22*math.sin(x*.011+seed*1.7+k*2)+8; h=r.uniform(26,58)*(1+k*.3)
            for j in range(3): N['poly']([(x-h*.3+j*3,yy-j*h*.25),(x+h*.3-j*3,yy-j*h*.25),(x,yy-h*.55-j*h*.25)]); c.set_source_rgb(*N['mx'](N['rgb'](tone[2]),(.13,.11,.17),a+.16)); c.fill()
    c.rectangle(0,GY-22,W,H); c.set_source(N['lin'](0,GY-30,0,H,[(0,N['mx'](N['rgb'](ground),(1,.75,.45),.25),1),(1,N['mx'](N['rgb'](ground),(.05,.03,.08),.6),1)])); c.fill()
    for _ in range(260):
        x,y=r.uniform(0,W),GY-16+r.random()**1.3*140; N['src']('#ffce94' if r.random()<.4 else '#140c16',r.uniform(.05,.2)); c.save(); c.translate(x,y); c.scale(r.uniform(5,30),r.uniform(1,3.4)); c.arc(0,0,1,0,7); c.restore(); c.fill()
    class K: pass
    k=K(); [setattr(k,a,b) for a,b in N.items() if not a.startswith('__')]; add(k); paint(k); S.flush(); G.flush()
    im=buf[...,[2,1,0]].astype(np.float32)/255; gl=Image.fromarray(gb[...,[2,1,0]].copy()); g1=np.asarray(gl.resize((W//4,H//4)).filter(ImageFilter.GaussianBlur(5)).resize((W,H),Image.BICUBIC)).astype(np.float32)/255
    im=1-(1-im)*(1-g1*.75); yy,xx=np.mgrid[0:H,0:W].astype(np.float32); im*=(1-.8*((xx/W-.5)**2+(yy/H-.52)**2))[...,None]; im+=np.random.default_rng(1).normal(0,.01,(H,W,1))
    Image.fromarray((np.clip(im,0,1)*255).astype(np.uint8)).resize((480,320),Image.LANCZOS).save(f'out/b/{name}.png')
def add(k):
    c=k.c
    def shade(x0,x1,col): q=k.rgb(col); return k.lin(x0,0,x1,0,[(0,k.mx(q,(1,.78,.5),.32),1),(.45,q,1),(1,k.mx(q,(.07,.04,.12),.6),1)])
    def box(x,y,w,h,col): c.rectangle(x,y,w,h); c.set_source(shade(x,x+w,col)); c.fill_preserve(); k.src('#1a0f18'); c.set_line_width(3); c.stroke()
    def pol(p,col): k.poly(p); xs=[a for a,_ in p]; c.set_source(shade(min(xs),max(xs),col)); c.fill_preserve(); k.src('#1a0f18'); c.set_line_width(3); c.stroke()
    def ell(x,y,a,b,col,ink=3): c.save(); c.translate(x,y); c.scale(a,b); c.arc(0,0,1,0,7); c.restore(); c.set_source(shade(x-a,x+a,col)); c.fill_preserve(); k.src('#1a0f18'); c.set_line_width(ink); (c.stroke if ink else c.new_path)()
    def barn(x,y,w,h,wall='#a9826a',roof='#7b3b34',rh=None,door=True,stone=False,over=22):
        rh=rh or w*.42; box(x,y-h,w,h,wall)
        if stone: k.stones(x,y-h,x+w,y,'',sz=16,seed=int(x+w))
        else:
            for q in (0,.25,.5,.75,.975): k.src('#3a2119'); c.rectangle(x+q*w,y-h,w*.025,h); c.fill()
            k.src('#3a2119'); c.rectangle(x,y-h*.55,w,7); c.fill(); c.set_line_width(6); 
            for a,b in ((0,.25),(.75,1)): c.move_to(x+a*w,y); c.line_to(x+b*w,y-h*.55); k.src('#3a2119'); c.stroke()
        P=[(x-over,y-h+6),(x+w+over,y-h+6),(x+w*.84,y-h-rh),(x+w*.16,y-h-rh)]; pol(P,roof); c.save(); k.poly(P); c.clip()
        row=0
        for yy in np.arange(y-h-rh,y-h+6,14):
            k.src('#140a14',.3); c.rectangle(x-over,yy,w+2*over,2.4); c.fill()
            for xx in np.arange(x-over+(9 if row%2 else 0),x+w+over,18): k.src('#140a14' if k.rng.random()<.6 else '#ffd0a0',.12); c.rectangle(xx,yy,16,14); c.fill()
            row+=1
        c.restore()
        if door:
            dx=x+w*.5; dw=w*.2; c.move_to(dx-dw/2,y); c.line_to(dx-dw/2,y-h*.5); c.arc(dx,y-h*.5,dw/2,math.pi,0); c.line_to(dx+dw/2,y); c.close_path(); k.src('#1a0f14'); c.fill_preserve(); c.set_source(k.lin(0,y-h*.7,0,y,[(0,'#5a2f1c',1),(1,'#b0622a',1)])); c.fill_preserve(); k.src('#1a0f18'); c.set_line_width(5); c.stroke(); k.rad(dx,y-h*.3,dw*1.6,'#ff9a3a',.5)
    def tent(x,y,w,h,col,col2='#e9dcc4'):
        n=8; [pol([(x-w/2+i*w/n,y),(x-w/2+(i+1)*w/n,y),(x+(i+1-n/2)*8,y-h),(x+(i-n/2)*8,y-h)],col if i%2 else col2) for i in range(n)]
        k.poly([(x-w*.1,y),(x+w*.1,y),(x,y-h*.66)]); k.src('#2a1418'); c.fill(); k.rad(x,y-h*.2,w*.25,'#ff9a3a',.75); k.flag(x,y-h+4,64,col,1.1)
    def barrel(x,y,s=1,col='#8a5a38'):
        c.move_to(x-22*s,y); c.curve_to(x-31*s,y-20*s,x-31*s,y-38*s,x-22*s,y-58*s); c.line_to(x+22*s,y-58*s); c.curve_to(x+31*s,y-38*s,x+31*s,y-20*s,x+22*s,y); c.close_path(); c.set_source(shade(x-28*s,x+28*s,col)); c.fill_preserve(); k.src('#1a0f18'); c.set_line_width(3); c.stroke(); [ (k.src('#3a3440'),c.rectangle(x-28*s,y-q*s,56*s,6*s),c.fill()) for q in (18,46)]
    def sack(x,y,s=1,col='#c9a676'): c.move_to(x-28*s,y); c.curve_to(x-38*s,y-30*s,x-22*s,y-46*s,x-8*s,y-50*s); c.line_to(x-14*s,y-62*s); c.line_to(x+14*s,y-62*s); c.line_to(x+8*s,y-50*s); c.curve_to(x+22*s,y-46*s,x+38*s,y-30*s,x+28*s,y); c.close_path(); c.set_source(shade(x-32*s,x+32*s,col)); c.fill_preserve(); k.src('#1a0f18'); c.set_line_width(3); c.stroke()
    def crate(x,y,s=52,col='#9a6a42'): box(x,y-s,s,s,col); k.src('#3a2119'); c.set_line_width(4); c.move_to(x,y); c.line_to(x+s,y-s); c.stroke(); c.rectangle(x+3,y-s+3,s-6,s-6); c.stroke()
    def stone(x,y,s=40,col='#938695'): pol([(x,y),(x+s*.06,y-s*.7),(x+s*.8,y-s*.78),(x+s,y-s*.1),(x+s*.96,y)],col)
    def smoke(x,y,s=1,col='#d9c4c4',n=16):
        for i in range(n): q=i/n; k.src(col,.17*(1-q)); c.arc(x+q*70*s+14*math.sin(i*1.4)*s,y-q*210*s,(12+34*q)*s,0,7); c.fill()
    def chim(x,y,w=34,h=90,col='#7d6879'): box(x,y-h,w,h,col); k.stones(x,y-h,x+w,y,'',sz=11,seed=4); box(x-5,y-h-8,w+10,12,col); smoke(x+w/2,y-h-14)
    def man(x,y,s=1,col='#a83a34'): 
        c.save(); c.translate(x,y); c.scale(s,s); c.move_to(-14,0); c.curve_to(-18,-30,-14,-44,0,-46); c.curve_to(14,-44,18,-30,14,0); c.close_path(); c.set_source(shade(-14,14,col)); c.fill_preserve(); k.src('#1a0f18'); c.set_line_width(2.6); c.stroke(); c.arc(0,-56,11,0,7); k.src('#e0a880'); c.fill_preserve(); k.src('#1a0f18'); c.stroke(); c.arc(0,-58,12,math.pi,0); c.close_path(); k.src('#a9adbe'); c.fill_preserve(); k.src('#1a0f18'); c.stroke(); c.restore()
    def target(x,y,s=1): k.beam(x-26*s,y,x,y-90*s,6*s); k.beam(x+26*s,y,x,y-90*s,6*s); [ell(x,y-62*s,r*s,r*s,q,2) for r,q in ((36,'#efe2c6'),(26,'#b8383a'),(15,'#efe2c6'),(6,'#b8383a'))]
    def sun(x,y,r,a=.9): k.rad(x,y,r*4,'#ffd87a',a*.7); [pol([(x+r*math.cos(t-.2),y+r*math.sin(t-.2)),(x+r*1.7*math.cos(t),y+r*1.7*math.sin(t)),(x+r*math.cos(t+.2),y+r*math.sin(t+.2))],'#f0c35a') for t in [i*math.pi/4 for i in range(8)]]; ell(x,y,r,r,'#ffdf8a')
    def cart(x,y,s=1): pol([(x-80*s,y-70*s),(x+80*s,y-70*s),(x+66*s,y-24*s),(x-66*s,y-24*s)],'#8a5a38'); k.beam(x+70*s,y-40*s,x+140*s,y-10*s,8*s); k.wheel(x-40*s,y-20*s,26*s); k.wheel(x+40*s,y-20*s,26*s)
    def post(x,y,h=120): k.beam(x,y,x,y-h,10)
    def ln(p,col,w): c.move_to(*p[0]); [c.line_to(*q) for q in p[1:]]; k.src(col); c.set_line_width(w); c.stroke()
    def fire(x,y,s=1): [k.beam(x-24*s,y,x+24*s,y-8*s,8*s),k.beam(x+24*s,y,x-24*s,y-8*s,8*s)]; [k.torch(x+d*s,y-8*s,2.1*s) for d in (-10,10,0)]
    for f,v in list(locals().items()):
        if callable(v): setattr(k,f,v)
G=GY
def hall(k): k.barn(270,G,420,150,'#b08a70','#8c3436',150); k.banner(330,G-140,40,86,'#a02c2e'); k.banner(630,G-140,40,86,'#a02c2e'); k.flag(337,G-298,70,'#c8402f',1.3); k.flag(623,G-298,70,'#c8402f',1.3); [k.man(x,G+30+d,1.25,q) for x,d,q in ((190,4,'#a83a34'),(250,34,'#3f6f8f'),(726,10,'#a83a34'),(800,36,'#c09030'))]; k.barrel(150,G+20); k.sack(870,G+20)
def drill(k): 
    for x in range(40,940,34): k.pol([(x-13,G-6),(x-13,G-96),(x,G-114),(x+13,G-96),(x+13,G-6)],'#7d5038')
    k.target(190,G+24,1.5); k.target(780,G+24,1.5); [k.man(x,G+50,1.7,'#a83a34') for x in (400,560)]; [k.ln([(x+a,G-20),(x+b,G-120)],'#d9dbe4',7) for x,a,b in ((420,10,60),(540,-10,-60))]; [k.man(x,G+6,1.1,'#7a5a4a') for x in (300,480,660)]; k.flag(480,G-90,170,'#c8402f',2)
def wart(k): k.tent(480,G+10,460,290,'#a8323a'); k.torch(230,G-60,2); k.post(230,G+10,64); k.torch(730,G-60,2); k.post(730,G+10,64); k.man(300,G+40,1.4); k.man(660,G+40,1.4); k.crate(780,G+30); k.barrel(170,G+30)
def forge(k): k.barn(250,G,380,140,'#8a7484','#4b3440',110,door=False,stone=True); k.chim(560,G-150,60,190); k.src('#1a0c10'); k.c.rectangle(320,G-110,180,110); k.c.fill(); k.c.set_source(k.lin(0,G-100,0,G,[(0,'#5a1a0c',1),(1,'#ff9a2c',1)])); k.c.rectangle(330,G-100,160,100); k.c.fill(); [k.torch(360+i*25,G-6,3) for i in range(5)]; k.rad(410,G-40,240,'#ff7a1c',.9); k.box(655,G+2,70,44,'#6b4430'); k.pol([(628,G-34),(772,G-34),(730,G-14),(722,G+4),(668,G+4),(660,G-14)],'#9a9fb2'); k.barrel(200,G+24); k.man(810,G+40,1.7,'#6b4430'); k.ln([(790,G-20),(748,G-86)],'#7a4e30',9); k.box(722,G-108,52,30,'#a9adbe')
def armoury(k): 
    k.barn(230,G,500,160,'#8a7484','#5a3a44',120,stone=True)
    for x,q in ((300,'#a83a34'),(380,'#3f6f8f'),(590,'#c09030'),(670,'#4c7d4a')): k.c.move_to(x-28,G-118); k.c.line_to(x+28,G-118); k.c.curve_to(x+28,G-70,x+14,G-52,x,G-42); k.c.curve_to(x-14,G-52,x-28,G-70,x-28,G-118); k.c.close_path(); k.c.set_source(k.shade(x-28,x+28,q)); k.c.fill_preserve(); k.src('#ecd9a8'); k.c.set_line_width(5); k.c.stroke()
    k.box(110,G-10,120,12,'#6b4430'); [ (k.beam(x,G+30,x,G-100,6),k.pol([(x-9,G-96),(x+9,G-96),(x,G-130)],'#d9dbe4')) for x in (120,150,180,210)]; [k.man(x,G+40,1.5,'#9aa0b4') for x in (790,860)]
def grind(k): k.barn(120,G,260,120,'#a9826a','#7b4a34',90); k.beam(500,G+30,540,G-90,12); k.beam(680,G+30,640,G-90,12); k.ell(590,G-86,92,92,'#a89aa6'); k.ell(590,G-86,64,64,'#8d7f8c',2); k.ell(590,G-86,14,14,'#6b4430'); k.ln([(676,G-120),(800,G-176)],'#d9dbe4',12); k.man(830,G+36,1.8,'#a83a34'); [k.ln([(676,G-118),(676+60*math.cos(a),G-118+60*math.sin(a))],'#ffd87a',3) for a in np.arange(-1.6,.9,.17)]; k.rad(676,G-118,90,'#ffc05a',.9); k.barrel(450,G+26)
def siegew(k): k.barn(90,G,300,150,'#a9826a','#6b4a3a',110); k.treb(620,G+24,1.35); k.stone(840,G+30,46); k.stone(800,G+34,36); k.crate(420,G+40,44)
def rope(k):
    for x in (170,790): k.beam(x-40,G+20,x,G-130,12); k.beam(x+40,G+20,x,G-130,12)
    for i in range(4): k.c.move_to(170,G-120+i*26); k.c.curve_to(380,G-80+i*32,580,G-80+i*32,790,G-120+i*26); k.src('#1a0f18'); k.c.set_line_width(13); k.c.stroke_preserve(); k.src('#d8b27a'); k.c.set_line_width(8); k.c.stroke()
    k.barn(330,G-10,300,96,'#a9826a','#5a5a7a',86,door=False) if 0 else None
    for x in (330,480,630): k.ell(x,G+14,62,34,'#c99a5c'); k.ell(x,G-6,56,30,'#d8b27a'); k.ell(x,G-10,24,12,'#5a3a24')
    k.man(90,G+30,1.5,'#3f6f8f'); k.man(880,G+30,1.5,'#3f6f8f')
def rangeT(k): k.beam(390,G+20,430,G-270,14); k.beam(570,G+20,530,G-270,14); [k.beam(396+i*8,G-20-i*70,564-i*8,G-80-i*70,8) for i in range(4)]; k.box(370,G-300,220,34,'#8a5a38'); k.pol([(360,G-380),(600,G-380),(480,G-450)],'#54607a'); k.beam(380,G-300,380,G-380,8); k.beam(580,G-300,580,G-380,8); k.man(450,G-298,1.1,'#3f6f8f'); k.ln([(470,G-336),(560,G-362)],'#d0963c',12); k.treb(180,G+24,.7); k.target(800,G+20,1.2); k.flag(480,G-446,60,'#2f6f8f',1.2)
def lodge(k): k.barn(420,G,360,140,'#94808c','#54607a',120,stone=True); [k.stone(x,G+y,s) for x,y,s in ((110,20,80),(180,24,90),(150,-40,76),(270,28,64),(330,34,50))]; k.man(370,G+30,1.6,'#b0673a'); k.crate(810,G+20,60,'#94808c'); k.crate(826,G-38,50,'#a89aa6')
def rampart(k): k.wall(60,900,G-150,G+6,'#94808c',seed=5,sz=20,slits=110,m=26); k.tower(150,110,G-240,G+10,'#8a7484',None,seed=8,sz=18,wins=1); k.tower(810,110,G-240,G+10,'#8a7484',None,seed=9,sz=18,wins=1); k.man(400,G-150,1.2); k.man(560,G-150,1.2,'#b0673a'); k.flag(150,G-250,80,'#b0673a',1.4); k.flag(810,G-250,80,'#b0673a',1.4)
def tunnel(k): 
    k.c.move_to(120,G+30); k.c.curve_to(200,G-200,340,G-240,480,G-240); k.c.curve_to(640,G-240,760,G-180,850,G+30); k.c.close_path(); k.c.set_source(k.lin(0,G-240,0,G+30,[(0,'#8a6450',1),(1,'#3a2832',1)])); k.c.fill()
    for _ in range(90): x=k.rng.uniform(190,780); y=k.rng.uniform(G-190,G+10); k.src('#ffc48a' if k.rng.random()<.4 else '#160c14',.14); k.c.arc(x,y,k.rng.uniform(5,18),0,7); k.c.fill()
    k.src('#120a10'); k.c.rectangle(380,G-130,200,160); k.c.fill(); [k.beam(*q,18) for q in ((380,G+30,380,G-136),(580,G+30,580,G-136),(362,G-136,598,G-136))]; k.beam(440,G+26,440,G-110,9); k.torch(480,G-70,2.4); k.rad(480,G-40,150,'#ff9a3a',.7); k.ln([(410,G+60),(456,G-10)],'#8a7f8c',6); k.ln([(550,G+60),(504,G-10)],'#8a7f8c',6); k.cart(700,G+44,.8); [k.stone(660+i*28,G-10,34) for i in range(3)]; k.man(300,G+40,1.6,'#b0673a')
def granary(k): 
    for x,s in ((300,1),(600,1.2)): k.box(x-90*s,G-190*s,180*s,190*s,'#c9a068'); [ (k.src('#6b4430',.5),k.c.rectangle(x-90*s,G-190*s+i*32*s,180*s,5),k.c.fill()) for i in range(6)]; k.pol([(x-116*s,G-186*s),(x+116*s,G-186*s),(x,G-310*s)],'#b8803a'); k.src('#2a1810'); k.c.rectangle(x-26*s,G-80*s,52*s,80*s); k.c.fill()
    [k.sack(x,G+y,1.2) for x,y in ((120,20),(180,34),(430,24),(480,40),(800,24),(860,38),(830,-18))]
def wagon(k): k.barn(60,G,280,130,'#a9826a','#5f7a3c',96); k.cart(500,G+40,1.5); [k.sack(x,G-60,1.3) for x in (440,500,560)]; k.sack(530,G-112,1.2); k.cart(800,G+10,.9); k.barrel(790,G-50,.8); k.man(400,G+44,1.4,'#5f7a3c')
def market(k):
    for x,q in ((200,'#a83a34'),(480,'#c09030'),(760,'#3f7f86')): k.post(x-100,G+20,190); k.post(x+100,G+20,190); [k.pol([(x-120+i*40,G-120),(x-80+i*40,G-120),(x-80+(i-3)*2+30+i*34-(i*2),G-190),(x-114+i*36,G-190)] if 0 else [(x-120+i*40,G-116),(x-80+i*40,G-116),(x-66+i*33,G-190),(x-99+i*33,G-190)],q if i%2 else '#efe2c6') for i in range(6)]; k.box(x-100,G-50,200,56,'#8a5a38'); [k.ell(x-70+i*35,G-60,17,15,['#c8423a','#e0a83a','#6b9a4a'][(i+x)%3]) for i in range(5)]
    k.man(340,G+56,1.5,'#7c2f3a'); k.man(620,G+56,1.5,'#5f7a3c')
def hunt(k): k.barn(260,G,400,120,'#6b4a38','#3c5c40',140); k.ell(460,G-196,16,20,'#e9dcc4'); [k.ln([(460+s*10,G-210),(460+s*40,G-240),(460+s*36,G-272)],'#e9dcc4',7) or k.ln([(460+s*30,G-230),(460+s*62,G-256)],'#e9dcc4',6) for s in (-1,1)]; k.fire(780,G+30,1.4); k.beam(720,G+30,720,G-60,7); k.beam(840,G+30,840,G-60,7); k.beam(710,G-56,850,G-56,6); k.ell(780,G-50,36,18,'#a5562c'); k.man(160,G+30,1.6,'#3c5c40'); k.chim(580,G-230,34,50)
def watch(k): k.tower(480,120,G-330,G+10,'#7d6879','#3c5c40',120,seed=3,sz=18,wins=3); k.torch(395,G-280,2.6); [k.pol([(x-s*.34+j*4,G+6-j*s*.28),(x+s*.34-j*4,G+6-j*s*.28),(x,G+6-s*.6-j*s*.28)],'#2f5238') for x,s in ((130,130),(230,170),(720,170),(830,130)) for j in range(3)]; k.man(620,G+44,1.6,'#3c5c40')
def fletch(k): k.barn(100,G,320,130,'#a9826a','#3c5c40',110); [k.pol([(x,G+30),(x+84,G+20),(x+84,G-130),(x,G-122)],'#8a5a38') for x in (520,640,760)]; [ (k.ln([(x,y),(x-34,y-22)],'#efe2c6',4),k.ln([(x-34,y-22),(x-42,y-34)],'#c8423a',7)) for x,y in ((560,G-60),(580,G-20),(690,G-80),(670,G-30),(800,G-50),(820,G-90))]; k.target(470,G+30,1.0) if 0 else k.man(480,G+44,1.6,'#3c5c40')
def powder(k): k.barn(300,G,360,140,'#8a7484','#4a4440',100,stone=True); [k.barrel(x,G+y,1.15,'#5a4a50') for x,y in ((120,20),(190,34),(155,-44),(760,20),(830,34))]; k.wheel(690,G-60,84); k.rad(156,G-20,60,'#9dff4a',.2); k.smoke(480,G-250,1.3,'#8f9aa0'); k.src('#d8503a'); [ (k.poly([(x-14,G-14+y),(x+14,G-14+y),(x,G-38+y)]),k.c.fill()) for x,y in ((120,16),(190,30),(760,16),(830,30))]
def still(k): k.barn(80,G,280,140,'#6b5a6a','#5a7a34',110); k.fire(570,G+34,1.7); k.ell(570,G-70,92,84,'#c07a3a'); k.pol([(540,G-150),(600,G-150),(590,G-210),(550,G-210)],'#c98a4a'); k.c.move_to(570,G-206); k.c.curve_to(600,G-270,720,G-250,750,G-120); k.c.line_to(750,G-40); k.src('#1a0f18'); k.c.set_line_width(24); k.c.stroke_preserve(); k.src('#c98a4a'); k.c.set_line_width(17); k.c.stroke(); k.barrel(752,G+30,1.3); k.rad(752,G-36,90,'#ff7a2a',.9); k.torch(752,G-46,2.4); k.man(430,G+40,1.6,'#33303e'); k.smoke(570,G-230,1,'#b9d89a')
def apoth(k): k.barn(280,G,380,150,'#b8a086','#5a7a34',130); [ (k.box(x,G-112,54,48,'#2a1c22'),[k.ell(x+12+j*15,G-78,7,11,q,2) for j,q in enumerate(('#8fe03c','#d0508a','#5ac0d8'))],k.rad(x+27,G-84,46,'#aaff6a',.5)) for x in (310,570)]; [k.ell(x,G+18,34,24,'#4c8a4a') or k.ell(x+8,G+2,10,10,q,2) for x,q in ((150,'#d0508a'),(220,'#e0c03a'),(730,'#8a6ad8'),(800,'#d0508a'),(866,'#e0c03a'))]; k.man(700,G+56,1.6,'#33303e'); k.chim(590,G-250,34,60)
def chapel(k): k.barn(350,G,330,160,'#cbb9ae','#7a5a6a',130,stone=True); k.tower(300,110,G-250,G,'#cbb9ae','#7a5a6a',130,seed=14,sz=17,wins=2); k.sun(515,G-184,22); [k.win(x,G-120,30,70) for x in (420,610)]; k.man(760,G+36,1.6,'#efe4d4'); k.man(820,G+44,1.4,'#b3343a')
def hosp(k): k.tent(330,G,380,210,'#e6ddd0','#f4eee4'); k.tent(690,G+10,300,170,'#e6ddd0','#f4eee4'); k.sun(330,G-120,15,.5); [ (k.box(x,G+30,110,14,'#8a5a38'),k.box(x+4,G+14,102,18,'#e9e0d4'),k.ell(x+18,G+12,14,12,'#e0a880',2)) for x in (90,480,800)]; k.man(230,G+66,1.6,'#efe4d4'); k.man(630,G+76,1.6,'#efe4d4')
def shrine(k): 
    [k.box(300-i*24,G-20+i*18-18,360+i*48,24,'#b0a0a4') for i in range(3)]; [k.box(x,G-210,34,176,'#cbb9ae') for x in (320,606)]; k.pol([(290,G-206),(670,G-206),(480,G-310)],'#d8c8bc'); k.sun(480,G-120,36,1); [ (k.box(x-5,G+h-24,10,26,'#f4eee4'),k.torch(x,G+h-24,1)) for x,h in ((240,50),(270,60),(690,60),(720,50),(300,66),(660,66))]; k.man(420,G+66,1.3,'#7a5a6a'); k.man(540,G+66,1.3,'#a83a34')
def quarry(k): 
    k.c.move_to(0,G+10); [k.c.line_to(x,y) for x,y in ((0,G-230),(140,G-260),(170,G-160),(330,G-180),(360,G-90),(560,G-100),(590,G+10))]; k.c.close_path(); k.c.set_source(k.lin(0,G-260,0,G,[(0,'#b8a4aa',1),(1,'#5a4a5a',1)])); k.c.fill(); k.c.save(); k.stones(0,G-160,340,G+10,'',sz=34,seed=9); k.c.restore(); k.beam(700,G+20,700,G-240,16); k.beam(700,G-230,520,G-280,12); k.ln([(526,G-276),(526,G-150)],'#d8b27a',5); k.stone(486,G-90,84); k.cart(820,G+44,1); [k.stone(770+i*32,G-22,40) for i in range(3)]; k.man(420,G+40,1.6,'#7a5a4a'); k.man(620,G+50,1.6,'#b0673a')
def farm(k): 
    for r_ in range(6):
        y=G+r_*20; 
        for x in range(-10,W,13): k.src(['#e0b04a','#c9923a','#f0c868'][(x+r_)%3]); k.c.move_to(x,y+14); k.c.line_to(x+4*math.sin(x),y-26); k.c.set_line_width(5); k.c.stroke()
        if r_==0: k.barn(130,G+6,280,130,'#a83a34','#6b4a38',110); k.pol([(640,G+6),(760,G+6),(740,G-170),(660,G-170)],'#d8c8b0'); k.pol([(650,G-168),(750,G-168),(700,G-220)],'#7b3b34'); [k.beam(700,G-160,700+130*math.cos(a),G-160+130*math.sin(a),7) or k.pol([(700+30*math.cos(a),G-160+30*math.sin(a)),(700+130*math.cos(a),G-160+130*math.sin(a)),(700+130*math.cos(a+.24),G-160+130*math.sin(a+.24)),(700+34*math.cos(a+.6),G-160+34*math.sin(a+.6))],'#efe2c6') for a in [.5+i*math.pi/2 for i in range(4)]]
def tav(k): k.barn(240,G,460,150,'#c2a58c','#8c4a34',150); [k.win(x,G-120,34,56) for x in (300,390,560,640)]; k.beam(700,G-130,790,G-130,8); k.box(730,G-122,70,52,'#8a5a38'); k.ell(765,G-96,16,16,'#f0c35a'); k.chim(600,G-250,40,70); [k.man(x,G+44,1.5,q) for x,q in ((140,'#a83a34'),(200,'#3f6f8f'),(790,'#c09030'),(850,'#4c7d4a'))]; k.barrel(90,G+30)
def treas(k): k.wall(270,690,G-170,G,'#94808c',seed=3,sz=20,slits=0,m=26); k.tower(270,100,G-230,G+6,'#8a7484','#7a5a24',90,seed=4,sz=17,wins=1); k.tower(690,100,G-230,G+6,'#8a7484','#7a5a24',90,seed=5,sz=17,wins=1); k.box(420,G-90,120,90,'#5a3a28'); k.pol([(340,G+60),(620,G+60),(620,G+16),(340,G+16)],'#7a4e30'); [k.ell(350+k.rng.uniform(0,260),G+18-k.rng.uniform(0,34)*(1-abs(i%26-13)/13),12,8,'#f2c84a',2) for i in range(70)]; k.rad(480,G,170,'#ffd05a',.7)
RED=('#2a2040','#8a3a48','#f0935a'); GR=('#1f2c40','#4f6a5c','#e8c07a'); BL=('#232a4c','#5a6a8a','#f0b88a'); AL=('#1c2430','#4a6a4a','#d8d07a'); GO=('#3a2c5a','#c07a6a','#ffd890'); OR=('#241a34','#7a3438','#ff8a3a'); PU=('#2c2846','#7a5a78','#f0b490')
L=[('hall',hall,RED),('drill',drill,RED),('wartent',wart,RED),('forge',forge,OR),('grind',grind,OR),('armoury',armoury,OR),('siege',siegew,BL),('rope',rope,BL),('range',rangeT,BL),('lodge',lodge,PU),('rampart',rampart,PU),('tunnel',tunnel,PU),('granary',granary,GO),('wagon',wagon,GO),('market',market,GO),('hunt',hunt,GR),('watch',watch,GR),('fletch',fletch,GR),('powder',powder,AL),('still',still,AL),('apoth',apoth,AL),('chapel',chapel,GO),('hosp',hosp,GO),('shrine',shrine,GO),('quarry',quarry,PU),('farm',farm,GO),('tavern',tav,RED),('treasury',treas,BL)]
for i,(n,f,t) in enumerate(L): scene(n,f,t,'#4f5a38' if t in(GR,GO,AL) else '#5a4038',i+1)
s=Image.new('RGB',(320*6,214*5)); [s.paste(Image.open(f'out/b/{n}.png').resize((320,213)),((i%6)*320,i//6*214)) for i,(n,_,_) in enumerate(L)]; s.save('out/bsheet.png')
