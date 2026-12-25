# Packs eight photographed surfaces (CC0: ambientCG and Poly Haven) into one colour and one height picture: python3 surfaces.py <folder of the mirrors> <out>
import sys,glob
from PIL import Image,ImageOps
R,O=sys.argv[1:3]
W=[('WoodSiding009','Color','Displacement'),('red_brick','diff','disp'),('brick_wall_02','diff','disp'),('concrete_wall_007','diff','disp'),('RoofingTiles012B','Color','Displacement'),('RoofingTiles013B','Color','Displacement'),('RoofingTiles003','Color','Displacement'),('concrete_wall_006','diff','disp')]
C=Image.new('RGB',(2048,1024));H=Image.new('L',(2048,1024))
for i,(n,c,h) in enumerate(W):
    f=lambda k:Image.open(glob.glob(f'{R}/*/{n}/1[kK]*/*{k}*.jpg')[0]);p=(i%4*512,i//4*512)
    C.paste(f(c).convert('RGB').resize((512,512),Image.LANCZOS),p);g=f(h);g=g.point(lambda v:v/256).convert('L') if g.mode.startswith('I') else g.convert('L');H.paste(ImageOps.autocontrast(g.resize((512,512),Image.LANCZOS),cutoff=1),p)
C.save(O+'/colour.webp',quality=82,method=6);H.save(O+'/height.webp',quality=75,method=6)
