"""Build the metre-based browser graph from local OSM snapshots (requires pyproj)."""
import gzip
import json
import math
import re
import xml.etree.ElementTree as ET
from collections import defaultdict, deque
from pathlib import Path
from pyproj import Transformer

ROOT = Path(__file__).parent
DATA = ROOT/'data'/'simulator'
BBOX = (347900,4548530,353850,4554750)
X0,Y0,X1,Y1 = BBOX
TRANSFORM = Transformer.from_crs(4326,25831,always_xy=True)
ACCREDITATION = (1.2334,41.1064)
TYPES = dict(motorway=80,trunk=65,primary=50,secondary=45,tertiary=40,
             unclassified=35,residential=25,service=20,living_street=10)


def point(lon,lat):
    x,y=TRANSFORM.transform(lon,lat)
    return [round(x-X0,2),round(y-Y0,2)]


def tags(element):
    return {t.attrib['k']:t.attrib['v'] for t in element.findall('tag')}


def reachable(graph,start):
    visits={start}
    queue=deque([start])
    while queue:
        for node in graph[queue.popleft()]:
            if node not in visits:
                visits.add(node)
                queue.append(node)
    return visits


def build():
    files=[ROOT/'data'/'tarragona'/'roads.osm.gz',*(DATA/f'{n}.osm.gz' for n in ('east','west','south'))]
    raw_nodes,ways,relations={},{},{}
    for file in files:
        with gzip.open(file,'rb') as source:
            root=ET.parse(source).getroot()
        for elem in root:
            if elem.tag=='node':
                raw_nodes[elem.attrib['id']]=point(float(elem.attrib['lon']),float(elem.attrib['lat']))
            elif elem.tag=='way':
                ways[elem.attrib['id']]=elem
            elif elem.tag=='relation':
                relations[elem.attrib['id']]=elem

    raw_edges=[]
    accepted_ways={}
    gate_ways={'166142251','166142254','166142247','166142255','166142256','166142253'}
    for way,elem in ways.items():
        t=tags(elem)
        kind=t.get('highway','')
        speed=TYPES.get(kind.removesuffix('_link'))
        if speed is None or t.get('construction'):
            continue
        access=next((t[k] for k in ('hgv','motor_vehicle','vehicle','access') if k in t),'yes')
        if access not in {'yes','permissive','designated','private','destination','customers'}:
            continue
        if any(k in t for k in ('hgv:conditional','access:conditional')):
            continue
        limits=[]
        for key in ('maxheight','maxweight','maxlength','maxwidth'):
            value=t.get(key,'')
            match=re.fullmatch(r'(\d+(?:\.\d+)?)(?: [mt])?',value)
            limits.append(float(match.group(1)) if match else None)
        speed=min(speed,int(t['maxspeed'])) if t.get('maxspeed','').isdigit() else speed
        if speed<1:
            continue
        mode=0 if access in {'yes','permissive','designated'} or way in gate_ways else 1
        lanes=int(t['lanes']) if t.get('lanes','').isdigit() else 1
        one=t.get('oneway','yes' if kind=='motorway' or t.get('junction')=='roundabout' else 'no')
        path=[e.attrib['ref'] for e in elem.findall('nd')]
        for a,b in zip(path,path[1:]):
            if a==b or a not in raw_nodes or b not in raw_nodes:
                continue
            if not all(0<=raw_nodes[n][0]<=X1-X0 and 0<=raw_nodes[n][1]<=Y1-Y0 for n in (a,b)):
                continue
            # Private access links immediately around the modelled Eix gate
            # form part of the checkpoint approach rather than a public shortcut.
            gate_center=raw_nodes['1776238443']
            link_mode=mode
            if mode and t.get('ref')=='A-27' and all(
                    abs(raw_nodes[n][0]-gate_center[0])<80 and
                    raw_nodes[n][1]>=gate_center[1]-9 for n in (a,b)):
                link_mode=0
            meters=round(math.dist(raw_nodes[a],raw_nodes[b]),2)
            if meters<.2:
                continue
            if one!='-1':
                raw_edges.append((a,b,way,meters,speed,link_mode,lanes,limits))
            if one not in {'yes','1','true','reversible','alternating'}:
                raw_edges.append((b,a,way,meters,speed,link_mode,lanes,limits))
            accepted_ways[way]=t.get('name',t.get('ref','Road '+way))

    node_ids=sorted({n for a,b,*_ in raw_edges for n in (a,b)})
    node_index={n:i for i,n in enumerate(node_ids)}
    way_ids=sorted(accepted_ways)
    way_index={w:i for i,w in enumerate(way_ids)}
    edges=[[node_index[a],node_index[b],way_index[w],*attrs] for a,b,w,*attrs in raw_edges]
    nodes=[raw_nodes[n] for n in node_ids]
    fwd,rev,public_fwd,public_rev=[defaultdict(list) for _ in range(4)]
    for a,b,_,_,_,private,_,_ in edges:
        fwd[a].append(b)
        rev[b].append(a)
        if not private:
            public_fwd[a].append(b)
            public_rev[b].append(a)

    gate_in=node_index['1776238443']
    gate_out=node_index['1776238444']
    interior=reachable(fwd,gate_in)&reachable(rev,gate_out)
    exterior=reachable(public_rev,gate_in)&reachable(public_fwd,gate_out)

    def closest(lon,lat,available):
        target=point(lon,lat)
        return min(available,key=lambda i:math.dist(nodes[i],target))

    origins=[
        ('Francolí west',closest(1.2118,41.1137,exterior)),
        ('A-27 north',closest(1.2274,41.1185,exterior)),
        ('Francolí east',closest(1.2325,41.1138,exterior))
    ]
    accred=closest(*ACCREDITATION,interior)
    # Labels per the official plan of concessions (Port Tarragona, May 2025); ids stay stable.
    terminals=[
        ('west','Punt d’inspecció fronterera (PIF)',closest(1.21059,41.10122,interior),24,2),
        ('central','Moll de Castella · agroalimentari',closest(1.2354,41.1020,interior),21,2),
        ('navarra','Moll d’Aragó i Navarra · agroalimentari i granel',closest(1.2305,41.0965,interior),20,2)
    ]
    restrictions=[]
    for rel in relations.values():
        t=tags(rel)
        if t.get('type')!='restriction' or 'hgv' in t.get('except','').split(';'):
            continue
        typ=t.get('restriction:hgv',t.get('restriction',''))
        members={m.attrib['role']:(m.attrib['type'],m.attrib['ref']) for m in rel.findall('member')}
        if not all(k in members for k in ('via','from','to')):
            continue
        vt,n=members['via']
        a,b=members['from'][1],members['to'][1]
        if vt=='node' and n in node_index and a in way_index and b in way_index and typ.startswith(('no_','only_')):
            restrictions.append([node_index[n],way_index[a],way_index[b],typ])

    pins=[
        ('Eix Transversal',(1.2242583,41.1138183)),
        ('Moll de Reus',(1.2315509,41.119056)),
        ('Moll de Llevant',(1.2475664,41.1053842)),
        # Accreditation centre D: approximate, per the official plan of concessions (Port Tarragona, May 2025),
        # anchored on the neighbouring fuel station K (OSM node 839469124); about ±150 m.
        ('Centre d’acreditació (D)',ACCREDITATION)
    ]
    result=dict(bbox=BBOX,nodes=nodes,edges=edges,ways=[[w,accepted_ways[w]] for w in way_ids],
                gates=dict(entry=gate_in,exit=gate_out),pins=[(name,point(*coord)) for name,coord in pins],
                origins=origins,terminals=terminals,restrictions=restrictions,
                incidentWay=way_index['773615967'],accred=accred)
    (ROOT/('demo' if (ROOT/'demo').exists() else 'docs')/'sim-map.js').write_text('const portMap='+json.dumps(result,separators=(',',':'))+';\n')
    print(len(nodes),len(edges),len(restrictions))
    for label,i in origins:
        print(label,nodes[i],i)
    for k,label,i,*_ in terminals:
        print(k,label,nodes[i],i)


if __name__=='__main__':
    build()
