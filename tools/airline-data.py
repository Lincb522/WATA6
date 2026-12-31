"""Generate the local game fleet. Run python3 tools/airline-data.py [download-cache-dir].
Public data from FAA ACD and OurAirports. Seats and handling are gameplay presets.
"""
from pathlib import Path
from urllib.request import urlretrieve
import csv,zipfile,xml.etree.ElementTree as E,re,json,sys
out=Path(__file__).resolve().parents[1]/'src/world/airlineData.js'
cache=Path(sys.argv[1]) if len(sys.argv)>1 else Path('.cache/flight')
cache.mkdir(exist_ok=True,parents=True)
def local(name,url):
 path=cache/name
 if not path.exists():urlretrieve(url,path)
 return path
z=zipfile.ZipFile(local('faaData','https://www.faa.gov/airports/engineering/aircraft_char_database/aircraft_data'))
def xml(name):return E.fromstring(z.read('xl/'+name+'.xml'))
ss=[''.join(e.itertext()) for e in xml('sharedStrings')]
rows={}
for row in xml('worksheets/sheet1').findall('.//{*}row'):
 o={}
 for c in row.findall('{*}c'):
  v=c.findtext('{*}v')
  if v:o[re.sub('[0-9]','',c.get('r'))]=ss[int(v)] if c.get('t')=='s' else v
 if o.get('A'):rows[o['A']]=o
cities='beijing shanghai guangzhou chengdu shenzhen lhacity chongqing xian wuhan urumqi kunming hangzhou harbin qingdao'.split()
ports=dict(zip('PEK PVG CAN TFU SZX LXA CKG XIY WUH URC KMG HGH HRB TAO'.split(),cities))
airports={}
with local('airports.csv','https://davidmegginson.github.io/ourairports-data/airports.csv').open() as f:
 for a in csv.DictReader(f):
  k=a['iata_code']
  if k in ports and a['iso_country']=='CN':
   airports[ports[k]]=dict(iata=k,icao=a['icao_code'] or a['ident'],lon=float(a['longitude_deg']),lat=float(a['latitude_deg']),elevation=round(float(a['elevation_ft'] or 0)*.3048))
assert len(airports)==len(ports)
# Type designator, variant, game cabin seats. No live fleet status is inferred.
models="""BCS1 A220-100 116
BCS3 A220-300 145
A306 A300-600 266
A310 A310-300 220
A318 A318 110
A319 A319 132
A19N A319neo 140
A320 A320-200 168
A20N A320neo 180
A321 A321-200 200
A21N A321neo 218
A332 A330-200 248
A333 A330-300 288
A338 A330-800 254
A339 A330-900 310
A342 A340-200 239
A343 A340-300 276
A345 A340-500 290
A346 A340-600 356
A359 A350-900 325
A35K A350-1000 369
A388 A380-800 506
B712 717-200 110
B732 737-200 118
B733 737-300 132
B734 737-400 155
B735 737-500 120
B736 737-600 108
B737 737-700 135
B738 737-800 172
B739 737-900ER 186
B38M 737-MAX-8 178
B39M 737-MAX-9 189
B744 747-400 416
B748 747-8I 410
B752 757-200 192
B753 757-300 239
B762 767-200ER 210
B763 767-300ER 242
B764 767-400ER 260
B772 777-200ER 301
B77L 777-200LR 292
B773 777-300 368
B77W 777-300ER 368
B788 787-8 242
B789 787-9 290
B78X 787-10 335
E110 EMB-110 18
E120 EMB-120 30
E135 ERJ-135 37
E145 ERJ-145 50
E170 E170 72
E75L E175 78
E190 E190 100
E195 E195 118
E290 E190-E2 108
E295 E195-E2 132
CRJ1 CRJ100 50
CRJ2 CRJ200 50
CRJ7 CRJ700 70
CRJ9 CRJ900 88
DH8A Dash8-100 37
DH8B Dash8-200 37
DH8C Dash8-300 50
DHC6 Twin-Otter 19
DHC7 Dash-7 50
AT43 ATR42-300 46
AT45 ATR42-500 48
AT46 ATR42-600 48
AT72 ATR72-200 66
AT75 ATR72-500 70
AT76 ATR72-600 72
B190 Beech-1900 19
C208 Cessna-Caravan 12
PC12 PC-12 9
SF34 Saab-340 34
SB20 Saab-2000 50
SU95 SSJ100 98
RJ85 Avro-RJ85 85
RJ1H Avro-RJ100 97
B462 BAe-146-200 82
D328 Dornier-328 32
J328 Dornier-328JET 32
JS31 Jetstream-31 19
JS41 Jetstream-41 29
MD82 MD-82 147
MD83 MD-83 150
MD88 MD-88 149"""
data=[]
def num(r,key,default=0):
 try:return float(r[key])
 except (ValueError,KeyError):return default
for line in models.splitlines():
 k,name,seats=line.split()
 r=rows[k]
 span=max(num(r,'P'),num(r,'Q'))*.3048
 length=num(r,'R')*.3048
 mass=round(num(r,'W')*.45359237)
 assert span>4 and length>4 and mass>1000,k
 maker='空客' if k.startswith(('A3','A1','A2','BCS')) else '波音' if k.startswith('B7') or k.startswith('B3') else '巴航工业' if k.startswith('E') else '支线'
 fmt='prop' if 'jet' not in r['F'].lower() else 'aft' if k.startswith(('MD','B712','E13','E14','CRJ','SU95')) else 'jumbo' if k.startswith('B74') or k=='A388' else 'wide' if span>45 else 'jet'
 if k=='SU95':fmt='jet'
 data.append([k,name,maker,int(seats),round(length,2),round(span,2),mass,2 if k=='SB20' else int(num(r,'G')),fmt,round(num(r,'M',0)*.51444)])
# Additional game presets for types absent from the FAA sheet.
data.extend([['C919','C919','中国商飞',164,38.9,35.8,79000,2,'jet',69],['AJ27','C909 / ARJ21','中国商飞',90,33.5,27.3,43500,2,'aft',63],
 ['DH8D','Dash 8 Q400','支线',78,32.84,28.42,29300,2,'prop',59],['CRJX','CRJ1000','支线',100,39.1,26.2,41640,2,'aft',67],
 ['F70','Fokker 70','支线',78,30.9,28.1,41900,2,'aft',65],['F100','Fokker 100','支线',104,35.5,28.1,45810,2,'aft',66],
 ['MA60','新舟60','西飞',56,24.7,29.2,21800,2,'prop',52],['L410','L-410','支线',19,14.42,19.98,6600,2,'prop',41]])
assert len({v[0] for v in data})==len(data)
out.write_text('// Generated with tools/airline-data.py | FAA ACD + OurAirports, see OPEN-DATA.md\nexport const airportData='+json.dumps(airports,ensure_ascii=False,indent=1)+'\nexport const airframes=[\n'+',\n'.join(json.dumps(v,ensure_ascii=False) for v in data)+'\n]\n')
print(len(data),len(airports))
