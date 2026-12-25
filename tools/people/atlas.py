# One 1024 picture per person: python3 atlas.py <Rocketbox Assets/Avatars folder> <out folder>
import sys,json,glob,os
from PIL import Image
R,O=sys.argv[1:3];M=json.load(open(O+'/bodies.json'))
CELL=[(0,0,512),(512,0,512),(0,512,512),(512,512,256),(768,512,256),(512,768,256),(768,768,256)]
F={os.path.basename(f)[:-4].lower():f for f in glob.glob(R+'/*/*/Textures/*color*.tga')+glob.glob(R+'/../Animals/*/Textures/*color*.tga')}
for k,m in M.items():
    if not isinstance(m,dict) or 'mats' not in m: continue
    if m.get('tex',k)!=k: m.pop('mats');continue
    A=Image.new('RGBA',(1024,1024),(60,50,45,255))
    for (x,y,s),n in zip(CELL,m['mats']):
        n=n.lower().replace('_a_head','_head').replace('equpiment','equipment');f=next((F[n+e] for e in('_color','_color_a','_color_acu') if n+e in F),None)
        if not f: print('missing',k,n);continue
        im=Image.open(f);im=im.convert('RGBA').resize((s,s),Image.LANCZOS);A.paste(im,(x,y))
    A.save(f'{O}/{k}.webp',quality=82,method=6)
    m.pop('mats')
json.dump(M,open(O+'/bodies.json','w'),separators=(',',':'))
