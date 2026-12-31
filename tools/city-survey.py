"""Regenerate the WATA6 geographic city packs from OpenFreeMap vector tiles.
Data © OpenStreetMap contributors (ODbL 1.0), schema © OpenMapTiles.
From the repository root:
  python -m pip install mapbox-vector-tile==2.3.0 shapely numpy Pillow
  python tools/city-survey.py plateau-data/cities
  python tools/city-orthomap.py plateau-data/cities
Runs Node to read the game's geodetic anchors. To update the dated snapshot,
set CITY_TILE_TEMPLATE to the full tile URL template for a new snapshot.
"""
import os, subprocess, tempfile, hashlib
import json,urllib.request,math,concurrent.futures,pathlib as pl,gzip
from math import *
import mapbox_vector_tile as vt
src=os.environ.get('CITY_TILE_TEMPLATE','https://tiles.openfreemap.org/planet/20261227_080001_pt/{z}/{x}/{y}.pbf')
cache=pl.Path(tempfile.gettempdir(),'wata6-tiles-'+hashlib.sha1(src.encode()).hexdigest()[:10])
cache.mkdir(exist_ok=True)
cmd="import {cities} from './src/world/continent.js';console.log(JSON.stringify(cities.slice(1,15)))"
cities=json.loads(subprocess.check_output(['node','--input-type=module','-e',cmd],cwd=pl.Path(__file__).resolve().parents[1]))
def uv(lon,lat,z):
 return [(lon+180)/360*2**z,(1-asinh(tan(radians(lat)))/pi)*0.5*2**z]
def keys(city,z,span):
 u,v=uv(city['lon'],city['lat'],z)
 ix=int(round(u-span*.5));iy=int(round(v-span*.5))
 return [(z,i,j) for i in range(ix,ix+span) for j in range(iy,iy+span)]
pins=json.loads((pl.Path(__file__).resolve().parents[1]/'plateau-data/cities/landmarks.txt').read_text())
def focused(c):
 selected=set(keys(c,14,5))
 for _,lon,lat,_ in pins[c['id']]:
  if hypot((lon-c['lon'])*c['ref']['east'],(lat-c['lat'])*c['ref']['north'])>1450:
   selected.update(keys(dict(lon=lon,lat=lat),14,2))
 return sorted(selected)
def download(key):
 z,x,y=key
 path=cache.joinpath('%s-%s-%s.pbf'%(z,x,y))
 if not path.exists():
  req=urllib.request.Request(src.format(z=z,x=x,y=y),headers={'User-Agent':'WATA6 / zijiu522 local game city preview offline 1.0'})
  try:
   res=urllib.request.urlopen(req,timeout=15)
   data=res.read()
   path.write_bytes(data)
  except Exception as e:
   print(e,key)
   return 0
 return path.stat().st_size
def data(key):
 raw=cache.joinpath('%s-%s-%s.pbf'%key).read_bytes()
 return vt.decode(gzip.decompress(raw) if raw[:2]==b'\x1f\x8b' else raw,default_options={'y_coord_down':True})
from shapely.geometry import shape,box,MultiLineString
from shapely.ops import linemerge
import sys
def pieces(s,kind):
 if s.is_empty:return
 if s.geom_type==kind:yield s
 elif hasattr(s,'geoms'):
  for g in s.geoms: yield from pieces(g,kind)
def path(seq):
 p=[]
 for x,z in seq:
  pt=[round(x),round(z)]
  if p[-2:]!=pt:p.extend(pt)
 return p

def extract(c):
 ref=c['ref']
 rds=['motorway','trunk','primary','secondary','tertiary','minor']
 bands=[[] for k in rds]
 parks=[];water=[];buildings=[];places={};names={}
 hi=bool(focused(c))
 sub=set(focused(c))
 for zoom,span in ((12,4),(13,2),(14,3)):
  if zoom==14 and not hi:continue
  for key in (focused(c) if zoom==14 else keys(c,zoom,span)):
   z,x,y=key
   if not cache.joinpath('%s-%s-%s.pbf'%key).exists():print('Missing',key);continue
   d=data(key)
   def project(u,v):
    e=((x+u/4096)*360/2**z-180-c['lon'])*ref['east']
    n=(c['lat']-degrees(atan(sinh(pi*(1-2*(y+v/4096)/2**z)))))*ref['north']
    return e,n
   bounds=box(0,0,4096,4096)
   scale=project(1,0)[0]-project(0,0)[0]
   layers=['building'] if z>12 else ['transportation','transportation_name','place','water','landcover','landuse','park']
   for layer in layers:
    for f in d.get(layer,{}).get('features',[]):
     p=f['properties'];k=p.get('class');s=f['geometry']
     if layer=='transportation':
      if k not in rds or p.get('brunnel')=='tunnel':continue
      kind=rds.index(k)
     elif layer=='transportation_name':
      if k not in rds[:4] or not p.get('name') or p['name'] in names:continue
      if s['type']!='LineString' or len(s['coordinates'])<2:continue
      q=shape(s)
      if q.length*scale<650:continue
      a,b=project(*q.interpolate(.5,normalized=True).coords[0]);names[p['name']]=[round(a),round(b)]
      continue
     elif layer=='place':
      if k not in ('suburb','quarter','town','neighbourhood','village') or s['type']!='Point':continue
      name=p.get('name:zh',p.get('name'))
      if name:places[name]=[round(i) for i in project(*s['coordinates'])]
      continue
     elif layer in ('landcover','landuse') and k not in ('grass','wood','forest','park','recreation_ground','garden'):continue
     elif layer=='building' and p.get('render_min_height',0)>5:continue
     q=shape(s)
     if not q.is_valid:q=q.buffer(0)
     if layer!='building':q=q.intersection(bounds)
     if layer=='transportation':
      for l in pieces(q,'LineString'):
       a,b=project(*l.coords[0])
       if kind>=4 and max(abs(a),abs(b))> (7600 if kind==5 else 10800):continue
       l=l.simplify(1.6/scale)
       pts=[tuple(round(i) for i in project(*v)) for v in l.coords]
       if len(set(pts))>1:bands[kind].append(pts)
      continue
     for poly in pieces(q,'Polygon'):
      b=layer=='building';area=poly.area*scale*scale
      if area<(78 if b else 4200):continue
      if b:
       pt=poly.centroid
       if not (0<=pt.x<4096 and 0<=pt.y<4096):continue
       if z==13 and (14,2*x+int(pt.x/2048),2*y+int(pt.y/2048)) in sub:continue
      poly=poly.simplify((1.3 if b else 8)/scale)
      coords=path(project(*a) for a in list(poly.exterior.coords)[:-1])
      if len(coords)<6:continue
      if b:
       h=int(p.get('render_height',0));h=0 if h<=3 else h
       near=min(hypot((lon-c['lon'])*ref['east']-coords[0],(c['lat']-lat)*ref['north']-coords[1]) for _,lon,lat,_ in pins[c['id']])
       rank=min(area,18000)+(14000 if h else 0)+max(0,2400-near)*6+max(0,3500-hypot(coords[0],coords[1]))*5
       buildings.append((rank,[h,*coords]))
      elif layer=='water':
       rings=[coords]
       for ring in poly.interiors:
        if len(ring.coords)>4:rings.append(path(project(*a) for a in list(ring.coords)[:-1]))
       water.append(rings)
      else:parks.append(coords)
 roads=[]
 for i,ls in enumerate(bands):
  if not ls:continue
  for line in pieces(linemerge(MultiLineString(ls)),'LineString'):
   p=path(line.coords)
   if len(p)>=4:roads.append([i,*p])
 buildings=[b for a,b in sorted(buildings,reverse=True)[:38000]]
 obj=dict(source='© OpenStreetMap contributors · OpenFreeMap · © OpenMapTiles · ODbL 1.0 · credits.html',center=[c['lon'],c['lat']],roads=roads,water=water,parks=parks,buildings=buildings,places=places,names=names)
 dest=pl.Path(sys.argv[1],c['id']+'.json')
 dest.write_text(json.dumps(obj,ensure_ascii=False,separators=(',',':')))
 print(c['id'],dest.stat().st_size,len(roads),len(water),len(parks),len(buildings),len(places),len(names),flush=True)
if __name__=='__main__':
 targets=[key for c in cities for z,n in ((12,4),(13,2)) for key in keys(c,z,n)]
 for c in cities:targets+=focused(c)
 with concurrent.futures.ThreadPoolExecutor(4) as t:
  if not all(t.map(download,targets)):raise SystemExit('Incomplete tile cache, retry or update CITY_TILE_TEMPLATE.')
 with concurrent.futures.ProcessPoolExecutor(4) as pool:list(pool.map(extract,cities))
