import sys,json,struct,glob,os
for f in sys.argv[1:]:
    for p in sorted(glob.glob(f)):
        with open(p,'rb') as h:
            h.read(12); n,_=struct.unpack('<I4s',h.read(8)); j=json.loads(h.read(n))
        tri=0
        for m in j['meshes']:
            for q in m['primitives']: tri+=j['accessors'][q['indices']]['count']//3 if 'indices' in q else 0
        a=j['accessors'][j['meshes'][0]['primitives'][0]['attributes']['POSITION']]
        mats=[{k:(list(v) if isinstance(v,dict) else v) for k,v in m.items() if k!='name'} for m in j.get('materials',[])]
        print(os.path.basename(p)[:48],os.path.getsize(p)//1024,'KB',tri,'meshes',len(j['meshes']),'prims',sum(len(m['primitives']) for m in j['meshes']),'nodes',len(j['nodes']),'skins',len(j.get('skins',[])),'anims',[x.get('name') for x in j.get('animations',[])][:20],'imgs',[(i.get('mimeType'),j['bufferViews'][i['bufferView']]['byteLength']//1024) for i in j.get('images',[])],[round(x,2) for x in a['min']+a['max']],list(j['meshes'][0]['primitives'][0]['attributes']),mats,j.get('extensionsUsed'))
