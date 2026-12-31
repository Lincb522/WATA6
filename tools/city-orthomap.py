"""Bake low-resolution flight ground textures from the ODbL city vectors.
Run: python tools/city-orthomap.py plateau-data/cities  (Pillow, numpy).
Buildings in unsurveyed blocks are interpolated texture, never records in the vector data.
"""
from PIL import Image, ImageDraw, ImageFilter
import hashlib, numpy as np, json,sys,pathlib
from concurrent.futures import ProcessPoolExecutor

def bake(path):
 d=json.loads(path.read_text())
 n=2048
 rng=np.random.default_rng(int(hashlib.sha1(path.stem.encode()).hexdigest()[:7],16))
 def line(p,skip=0):return [(int(x/12+n/2),int(z/12+n/2)) for x,z in zip(p[skip::2],p[skip+1::2])]
 density=Image.new('L',(n,n));pen=ImageDraw.Draw(density)
 for road in d['roads']:
  if road[0]>0: pen.line(line(road,1),215,17)
 base=np.asarray(density.filter(ImageFilter.GaussianBlur(21)),dtype='float32')/128
 base=np.clip(base,0,1)
 houselights=np.array([148,144,135],dtype=np.float32)
 colors=np.array([96,118,84])+(houselights-[96,118,84])*base[:,:,None]
 noise=rng.normal(0,7,(n,n))+rng.normal(0,9,(512,512)).repeat(4,0).repeat(4,1)
 colors+=noise[:,:,None]*(.7+base[:,:,None])
 if path.stem in ['urumqi','lhacity']:colors+=np.array([29,8,0])
 img=Image.fromarray(np.uint8(np.clip(colors,0,255)))
 pen=ImageDraw.Draw(img)
 for park in d['parks']:pen.polygon(line(park),fill=(66,108,78))
 for b in d['buildings']:
  a=line(b,1)
  pen.polygon([(x+1,z+1)for x,z in a],(66,74,77))
  pen.polygon(a,(177,172,161))
 for water in d['water']:
  pen.polygon(line(water[0]),(46,101,119),outline=(71,124,133))
  for ring in water[1:]:pen.polygon(line(ring),(97,121,85))
 for i in range(5,-1,-1):
  roads=[line(r,1) for r in d['roads'] if r[0]==i]
  if i<2:
   for a in roads:pen.line(a,(81,86,90),4-i)
  for a in roads:pen.line(a,[(165,157,139),(157,152,140),(104,106,102),(106,109,105),(117,117,111),(124,123,114)][i],2 if i<3 else 1)
 z,x=np.ogrid[-n//2:n//2,-n//2:n//2]
 alpha=np.clip((n/2-np.hypot(x,z))/280,0,1)*(138+base*110)
 img.putalpha(Image.fromarray(np.uint8(alpha)))
 img.save(path.with_suffix('.webp'),quality=85,method=3)
 print(path.stem,path.with_suffix('.webp').stat().st_size,flush=True)
if __name__=='__main__':
 with ProcessPoolExecutor(3) as p:list(p.map(bake,pathlib.Path(sys.argv[1]).glob('*.json')))
