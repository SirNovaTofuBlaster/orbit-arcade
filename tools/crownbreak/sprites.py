import re, json, numpy as np
a=open('hero.py').read()
# log flags/torches instead of painting them, and leave out everything that will move
a=a.replace("def torch(x,y,s=1):\n","TOR=[];FLG=[]\ndef torch(x,y,s=1):\n    TOR.append([round(float(x)),round(float(y)),round(float(s),2)]); return\n",1)
a=a.replace("def flag(x,y,h,col,s=1,dirn=1):\n","def flag(x,y,h,col,s=1,dirn=1):\n    FLG.append([round(float(x)),round(float(y)),round(float(h)),col,round(float(s),2),dirn]); return\n",1)
a=a.replace("treb(330,1128,1.0); treb(2080,1128,1.0,-1); ","").replace("; treb(560,1090,.62); treb(1850,1090,.62,-1)","")
i=a.index("for row in range(6):\n    y=1102"); j=a.index("S.flush(); G.flush()"); keep=a.index("def shot("); a=a[:i]+a[j:]
a=a.replace("Image.fromarray((np.clip(im,0,1)*255).astype(np.uint8)).save('out/hero.png')","Image.fromarray((np.clip(im,0,1)*255).astype(np.uint8)).resize((1600,827),Image.LANCZOS).save('up/bg.webp',quality=90)")
exec(a)
# ---- sprite sheet: 5 armies x 3 kinds, then trebuchet frame, arm, ram ----
SW,SH=1000,560
sb=np.zeros((SH,SW,4),np.uint8); S2=C.ImageSurface.create_for_data(sb,C.FORMAT_ARGB32,SW,SH); c=C.Context(S2); c.set_line_join(C.LINE_JOIN_ROUND)
gb2=np.zeros((SH,SW,4),np.uint8); g=C.Context(C.ImageSurface.create_for_data(gb2,C.FORMAT_ARGB32,SW,SH))
src.__defaults__=(1,c); rad.__defaults__=(g,0); poly.__defaults__=(c,)
for t,col in enumerate(TEAM+['#b3282c']):
    for k in range(3): soldier(32+(t*3+k)*64, 150, 1.45, k, col)
def B(*q,w=9): beam(*q,w)
ox,oy=140,420   # trebuchet frame, foot at (ox,oy), apex 120 above
B(ox-80,oy,ox+90,oy); B(ox-55,oy,ox,oy-120); B(ox+60,oy,ox,oy-120); B(ox-30,oy-50,ox+34,oy-50,w=6); wheel(ox-66,oy+4,17); wheel(ox+74,oy+4,17)
ax,ay=350,300   # arm, pivot at (ax,ay), long end to the right
B(ax-72,ay,ax+154,ay); c.arc(ax,ay,8,0,7); src('#c08a56'); c.fill()
c.rectangle(320,360,44,46); src('#2b1a1c'); c.fill(); c.rectangle(324,364,36,38); src('#8a7680'); c.fill(); stones(324,364,360,402,'',sz=9)
# battering ram shed seen from behind
rx,ry=690,440
for s in (-1,1): wheel(rx+s*62,ry-10,22)
poly([(rx-74,ry-24),(rx+74,ry-24),(rx+60,ry-96),(rx-60,ry-96)]); src('#1c1016'); c.fill(); poly([(rx-92,ry-70),(rx,ry-168),(rx+92,ry-70)]); c.set_source(lin(rx-92,0,rx+92,0,[(0,'#6b432f',1),(.4,'#a06a45',1),(1,'#4a2c28',1)])); c.fill_preserve(); src('#1c1016'); c.set_line_width(5); c.stroke()
for i in range(1,7): beam(rx,ry-166,rx-92+i*26,ry-72,3)
for s,px in ((-1,30),(1,10)): poly([(rx+s*30,ry-120),(rx+s*60,ry-104),(rx+s*54,ry-80),(rx+s*24,ry-90)]); src('#8b6a52',.9); c.fill()
beam(rx,ry-40,rx,ry-2,20); c.arc(rx,ry-40,17,0,7); src('#8f8a99'); c.fill()
S2.flush(); p=sb.astype(np.float32); al=p[...,3:4]/255; rgbp=np.where(al>0,p[...,[2,1,0]]/np.maximum(al,1e-3),0); Image.fromarray(np.concatenate([np.clip(rgbp,0,255),p[...,3:4]],2).astype(np.uint8)).save('up/spr.webp',quality=92)
Image.open('up/spr.webp').convert('RGBA').save('out/spr.png'); json.dump(dict(tor=TOR,flg=FLG),open('out/fx.json','w'))
print(len(TOR),FLG); im=Image.new('RGB',(1600,1100),'#665'); im.paste(Image.open('up/bg.webp'),(0,0)); sp=Image.open('out/spr.png').resize((500,280)); im.paste(sp,(0,827),sp); im.save('out/lay.png')
