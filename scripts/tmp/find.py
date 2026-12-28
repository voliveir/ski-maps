import polars as pl,json,math,glob,urllib.request
P={'roundtop':(40.11,-76.93),'crotched':(43.0,-71.87),'sunapee':(43.32,-72.07),'attitash':(44.08,-71.23),'wildcat':(44.26,-71.22),'stoneham':(47.03,-71.38),'msa':(47.08,-70.91),'crestedbutte':(38.90,-106.95),'telluride':(37.92,-107.83),'parkcity':(40.65,-111.53),'berkshireeast':(42.62,-72.88),'bigrock':(46.52,-67.83),'blackme':(44.57,-70.52),'bousquet':(42.42,-73.28),'camden':(44.23,-69.13),'catamount':(42.17,-73.48),'dartmouth':(43.78,-72.10),'middlebury':(43.94,-72.96),'mohawk':(41.84,-73.31),'abram':(44.38,-70.71),'patspeak':(43.16,-71.80),'ragged':(43.49,-71.84),'saskadena':(43.67,-72.53),'tenney':(43.74,-71.78),'titus':(44.77,-74.23),'whaleback':(43.60,-72.18),'owlshead':(45.09,-72.30),'sutton':(45.10,-72.55),'massif':(46.61,-70.48),'edouard':(48.25,-70.32),'bearcreek':(40.47,-75.63),'mapleski':(42.82,-74.03),'westmountain':(43.28,-73.73),'powderridge':(41.50,-72.74),'mcintyre':(43.01,-71.43),'kingpine':(43.87,-71.09),'blacknh':(44.17,-71.17),'blueknob':(40.29,-78.56),'granby':(40.05,-105.90),'sunlight':(39.40,-107.34),'powderhorn':(39.07,-108.15)}
out={'files':{}}
for f in glob.glob('geo/*.parquet'): out['files'][f]=str(pl.scan_parquet(f).collect_schema())[:3000]
cand={}
def scan(f,co,kind):
    n='run_name' if kind=='runs' else 'lift_name'
    d=pl.scan_parquet(f).select('ski_area_ids',n,pl.col(co).list.first().struct.field('latitude').alias('a'),pl.col(co).list.first().struct.field('longitude').alias('o')).filter(pl.col('a').is_between(36,50)&pl.col('o').is_between(-113,-66)).collect()
    for ids,nm,a,o in d.iter_rows():
        for k,(la,lo) in P.items():
            km=math.hypot((a-la)*111,(o-lo)*111*math.cos(math.radians(la)))
            if km<14:
                for i in ids or ['none']:
                    c=cand.setdefault(k,{}).setdefault(i,{'runs':0,'lifts':0,'km':99,'names':[]});c[kind]+=1;c['km']=round(min(c['km'],km),1)
                    if nm and len(c['names'])<14: c['names'].append(nm)
scan('geo/runs.parquet','run_coordinates_clean','runs');scan('geo/lifts.parquet','lift_coordinates','lifts')
for f in glob.glob('geo/*.parquet'):
    s=pl.scan_parquet(f).collect_schema()
    if 'ski_area_id' in s and 'ski_area_name' in s:
        nm=dict(pl.scan_parquet(f).select('ski_area_id','ski_area_name').collect().iter_rows())
        for c in cand.values():
            for i in c: c[i]['area']=nm.get(i)
out['cand']=cand
try:
    r=urllib.request.Request('https://api.github.com/repos/jacobschulman/ski-run-scraper/contents/data',headers={'user-agent':'ski-maps'})
    out['feed']=[x['name'] for x in json.load(urllib.request.urlopen(r))]
except Exception as e: out['feed']=str(e)
json.dump(out,open('scripts/tmp/found.json','w'),indent=0,ensure_ascii=False)
