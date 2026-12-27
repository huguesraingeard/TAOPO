#!/usr/bin/env python3
"""Build an offline nearest-named-street point index from Overture GeoJSON segments.
Data: Overture Maps Foundation release 2026-12-16.0, transportation/segment.
ODbL 1.0, © OpenStreetMap contributors; contains TomTom data.
This is public street geometry only, no customer records, house IDs or addresses.
"""
import json,sys,math,collections
from pathlib import Path
bbox=(120.90,14.35,121.18,14.82)
grid=.00065
points={}
classes={'residential','living_street','service','secondary','tertiary','primary','trunk','unclassified','road','pedestrian','footway'}
def within(lat,lon):return bbox[0]<=lon<=bbox[2] and bbox[1]<=lat<=bbox[3]
def add(lat,lon,name):
    if not within(lat,lon):return
    key=(round(lat/grid),round(lon/grid),name)
    # Pick the sample nearer its grid center; keeps coverage reproducible.
    dist=(lat-key[0]*grid)**2+(lon-key[1]*grid)**2
    if key not in points or dist<points[key][0]:
        points[key]=(dist,[round(lat,5),round(lon,5),name])
def process_line(coords,name):
    for (x0,y0,*_),(x1,y1,*__) in zip(coords,coords[1:]):
        if max(x0,x1)<bbox[0] or min(x0,x1)>bbox[2] or max(y0,y1)<bbox[1] or min(y0,y1)>bbox[3]:continue
        # 65m maximum intervals; 1 degree lat ~111km.
        d=111000*math.hypot((x1-x0)*math.cos(math.radians((y0+y1)/2)),y1-y0)
        n=max(1,math.ceil(d/65))
        for k in range(n+1):
            f=k/n;add(y0+(y1-y0)*f,x0+(x1-x0)*f,name)
count=0
with open(sys.argv[1]) as f:
    next(f)
    for line in f:
        s=line.rstrip().rstrip(',')
        if not s.startswith('{'):continue
        o=json.JSONDecoder().raw_decode(s)[0];p=o['properties'];name=(p.get('names') or {}).get('primary')
        if p.get('subtype')!='road' or p.get('class') not in classes or not isinstance(name,str) or not name.strip():continue
        name=' '.join(name.split())[:120];g=o['geometry']
        if g['type']=='LineString':process_line(g['coordinates'],name)
        elif g['type']=='MultiLineString':
            for l in g['coordinates']:process_line(l,name)
        count+=1
rows=sorted([x[1] for x in points.values()])
data={'source':'Overture Maps Foundation / © OpenStreetMap contributors / TomTom (ODbL 1.0)','release':'2026-12-16.0','license':'https://opendatacommons.org/licenses/odbl/1-0/','attribution':'https://docs.overturemaps.org/attribution/#transportation','coverage':list(bbox),'description':'Approximate public named-road points only; confirm and edit address. No customer or household data.','points':rows}
# Coarser 100 m grid for fast on-device suggestions. Keep one sample nearest each grid center.
cells={}; spacing=.0009
for lat,lng,name in rows:
    key=(round(lat/spacing),round(lng/spacing)); dist=(lat-key[0]*spacing)**2+(lng-key[1]*spacing)**2
    if key not in cells or dist<cells[key][0]: cells[key]=(dist,[lat,lng,name])
rows=sorted(x[1] for x in cells.values())
names=sorted(set(x[2] for x in rows)); idx={name:i for i,name in enumerate(names)}
output=Path(sys.argv[2]); output.mkdir(parents=True,exist_ok=True)
data.pop('points'); data['description']='Approximate nearest named public street points, not a verified building or postal address. Confirm/edit the suggested street and enter building, floor and unit. No customer information is contained or sent for lookup.'
data.update(names=names,parts=[],coordinateScale=100000)
for i in range(0,len(rows),10000):
    name=f'location-addresses-{i//10000+1}.json';data['parts'].append(name)
    vals=[[round(lat*100000),round(lng*100000),idx[name]] for lat,lng,name in rows[i:i+10000]]
    (output/name).write_text(json.dumps(vals,separators=(',',':'))+'\n')
(output/'location-addresses.json').write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n')
print(f'{len(rows)} street samples across {len(names)} names and {len(data["parts"])} shards.')
