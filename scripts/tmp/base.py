import polars as pl,json,re
s=open('scripts/build-maps.py').read();exec(re.search(r'^A=.*$',s,re.M)[0])
L=pl.read_parquet('geo/lifts.parquet',columns=['ski_area_ids','lift_status','lift_type','lift_coordinates']).to_dicts();o={}
for k,a in A.items():
    e=[]
    for l in L:
        if set(l['ski_area_ids'] or [])&set(a) and l['lift_status']=='operating' and l['lift_coordinates']:
            c=[l['lift_coordinates'][i] for i in (0,-1)];e.append(min(c,key=lambda p:p['elevation'] or 0))
    e.sort(key=lambda p:p['elevation'] or 0);o[k]=[[round(p['latitude'],4),round(p['longitude'],4),round(p['elevation'] or 0)] for p in e]
json.dump(o,open('scripts/tmp/base.json','w'))
