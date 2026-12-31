import polars as pl,numpy as np,json,re,math,os,sys,cv2
import base64
from scipy.interpolate import griddata,RBFInterpolator
from scipy.ndimage import distance_transform_edt
from collections import defaultdict
# Needs runs.parquet and lifts.parquet from the "data" branch of github.com/dhimmel/openskistats, in ./geo
# pip install polars numpy scipy opencv-python-headless ; run from the project folder
G='geo/';OUT='site/maps/'
A={'killington':['ac774efde21231d04a2cd3a7b6cfd380dfcb4bef'],'mountsnow':['74dd4473e21693f4e2d2fdfb66ed5eee9493d4cc'],'okemo':['d4448911efd5d54eb529fc721be379ebee786c8f'],'stowe':['250dde2234669632d4f5d31783530c50b53ec9b4'],'keystone':['7d855b81e131f7cb7bdbc7b55e47a18d3ccb5e67'],'vail':['88a22ba23468cf120025366ef40f004c9043546e'],'breckenridge':['27206747b07d41c64659c2ffd8753c554127752d'],'beavercreek':['1185f0916cf0cbf03f6b75c9d1449b86afb1516d'],'jackfrost':['4fbb65912b802e995555462c3a3952bce5cce852'],'bigboulder':['d80406be9f977e44ccd65c57449b9ec22da23855'],'hunter':['0220b9172bf819d9b5fbd07c2f2218a8cfabb864'],'loveland':['1dd2321e1ddaeaba8ad3d040cd145bd2ad08c028','e0538ef0f9aa7a9d8b5f5efbb289419018cb0ebc'],'greekpeak':['7562c396d81596d2faea3f12adbb2ca323603642'],'magic':['b46091ab4d973392d23af15f0bd86f684c91bae2'],'bolton':['58a8eaf51064587c7b2426a3dcebae8e185bb78b'],'smuggs':['4e33ba5d0c4bb24ebff1c1270b9d8ec5f86f3f92'],'jay':['e1a32fce69402dd1c018c22b0216990d077531fa'],'burke':['78dff31bfb6ad8ca4aff38c381f44a301e7e765b'],'cannon':['fc60aa0866f0d633caaf1891d089663d53d43ab4'],'saddleback':['02977acc39c35bef4a956c76fe455121d13c25eb'],'waterville':['48eb377ddfe9e682fba0d64818a5d9a082a33117'],'bigbear':['7adf49bcc5e9f369b1749003582b14effa4010c0'],'shawnee':['355c556419de6098b79e1a9f6b714c000068a8fe'],'montage':['a81d1a654cb6d27a2c57ab333b861e73cab51385'],'belleayre':['f16be64558f5124a26f4797260671c96ad2fde8b'],'whiteface':['d8b3d7d48706c9ce19bd6ba147c156ae89574ad8'],'gore':['e1f84d1db6400792fab6a62ebce29f661bc4a128'],'roundtop':['67139981d789d29cdb4da8f3c4818ab3b10e579e'],'crotched':['414efa2c476272bdab8a3fa83688a01a1b3b3600'],'sunapee':['8107ea0d4b45b275d05b6566e2cf37be111e1ff7'],'attitash':['513237f93d127ca8e5cdbcd527ac3c99cef7c6ed'],'wildcat':['0df6f2636ac79f4cfabf19a4d6954d6b8e00d01a'],'stoneham':['be5907f3a0e595753c3c944ee9f9957d9a2cd11d'],'msa':['c3223bf0f420e74e051ce4b09ea498c8dd80c847'],'crestedbutte':['c7ba44969ddc615ea94968125fc96d9b584c388f'],'telluride':['c036edc54d4fe7d4c6f93de5b9f3dcaff34a5a64'],'parkcity':['3dad9d62b112c018cb658fd1eb49bcd41c96f257'],'berkshireeast':['67e7df96a02813bdeb573bf9e852ab856505192e'],'bigrock':['ebca2bf5e94a323dbf7032c08f0cc1a6bde2fb60'],'blackme':['3e195ef86e8d0357faac23bea3775f9af661d8d5'],'bousquet':['031a23bc9ebb837beed75b7c4237a2d966bb1684'],'camden':['217767f4b5f73eb3d4c1ab7f5084952516bf912e'],'catamount':['cb083bf97c150cb981c781367693cfc615b98d51'],'dartmouth':['85d62e305294135550ef07bdfbb7094ec1d9862c'],'middlebury':['0589077799a0fce5af4bc382569b143114eafd5f'],'mohawk':['6092f3086c206feb2645543b0e5283b23754e8b8'],'abram':['5e39ee03c92ff9381445a5956d47332e8182cddc'],'patspeak':['e43e8b6f95fd0fa7b449d11bdd0aa0df2a18915a'],'ragged':['79a1940e13ccae5bf38fb38169f1a70236b06eec'],'saskadena':['8966d0ea45002cbef23efd6b912df21d0e428822'],'tenney':['7d26be88853e89f3377b2050201f439ebe390a0d'],'titus':['30bdb26aafeede97f796dd60b7fd2c735c4eb778'],'whaleback':['c8c26f11a3b39a1171cc899d67435d90c997e76e'],'owlshead':['bf2acdeaa2a1f3d3bd04ac406819c73b6165a33c'],'sutton':['67b5c6852f920dd04961d91ab13aa83a9b47c255'],'massif':['955991488460cf202d88f0ab82b53e8042291b25'],'edouard':['376ba1fb724275ccb68f0e6871c6fd0c9cfe97c0'],'bearcreek':['3078e997deb12b6686a9f0db8a3865acd3c0b733'],'mapleski':['d2a1487e12b6070aa90b7b76966675e9498fe0e3'],'westmountain':['9aa9eb2e7e4946a91f4fef6e021de4cc353742df'],'powderridge':['fac42701c8f1addc2ed860fcdfd84ef6ee0cab75'],'mcintyre':['e7bdf3f0770b5330ef22f507b3c5b445550bd296'],'kingpine':['686d876607619cc6e0181728511173270b7429c8'],'blacknh':['79a1ebea9bb231f8530b4764afc74ab3ef061c24'],'blueknob':['bb999437b96b0531dd23d01aff6bf9462cf94e3c'],'granby':['9153444372de6ac1b7b4c41695defb5ee00eff1c'],'sunlight':['c4431109a3fd5c562c509e2320a86c169aed0dd7'],'powderhorn':['ad4b81c2172308bc79a3d488e3908f5663a3059e'],'camelback':['f34b05b63db9dcbcc7e3ba106a82072ec6a197f9'],'plattekill':['82a945a89a3b8d7e65aebd5c29fdc3f009c3dbff'],'mountpeter':['21e8d78976e4deca5e1dd1b65d361bafe03b3312'],'mountaincreek':['1925d141bfd550bffbf608b766ebb3bed43eaa48'],'thunderridge':['37fe3ad0ee6a598976687b5ed1c132c481d6188d'],'bluemountain':['4bca16dce4783e4eab06c9a39ee02168c67ca488'],'windham':['9f11458d1b9a3f6758ba74fd6c9d8ac938c37d60']}
ids=[x for v in A.values() for x in v]
R=pl.scan_parquet(G+'runs.parquet').filter(pl.col('ski_area_ids').list.eval(pl.element().is_in(ids)).list.any()).select('run_name','run_uses','run_status','run_difficulty','ski_area_ids','run_coordinates_clean').collect().to_dicts()
L=pl.scan_parquet(G+'lifts.parquet').filter(pl.col('ski_area_ids').list.eval(pl.element().is_in(ids)).list.any()).select('lift_name','lift_type','lift_status','lift_ref','ski_area_ids','lift_coordinates').collect().to_dicts()
D={'novice':'g','easy':'g','intermediate':'b','advanced':'k','expert':'x','extreme':'x','freeride':'x'}
# Colors OpenStreetMap has wrong, corrected from the resort's own report (checked December 31, 2026)
FIX={'whiteface':{'Wolf':'g','Wolf Run':'g',"Danny's Bridge":'g','Brookside':'g','Valvehouse Road':'g','Broadway':'b','Off Broadway':'b','Lower Mackenzie':'b','On Ramp':'b','2,200 Road':'b','Lookout Below':'x',"Blazer's Bluff":'x'},
     'gore':{'Upper Sleighride':'b','Potluck':'b','Jibland':'g','Wild Air':'b','Forever Wild':'b','46er':'x','Darby Woods':'k'},
     'belleayre':{'Chinook':'g','Cathedral Brook':'k','Mohawk Upper':'k','Mohawk Lower':'b','Belleayre Run Upper':'k','Belleayre Run Lower':'b','Onteora Upper':'x','Onteora Lower':'b','Peekamoose Upper':'k','Peekamoose Lower':'b','Wanatuska Upper':'k','Wanatuska Lower':'b','Dot Nebel Upper':'k','Dot Nebel Lower':'b','Seneca Upper':'x','Seneca Lower':'b','Yahoo Upper':'x','Yahoo Lower':'b','Algonquin Upper':'k','Algonquin Lower':'b','Tongora Upper':'x','Tongora Lower':'b'}}
# Trails OpenStreetMap draws in two parts under one name, but the resort rates as Upper and Lower
SPLIT={'belleayre':['Mohawk','Belleayre Run','Onteora','Peekamoose','Wanatuska','Dot Nebel','Seneca','Yahoo','Algonquin','Tongora']}
def simp(p,e):
    q=cv2.approxPolyDP(np.array(p,np.float32).reshape(-1,1,2),e,False).reshape(-1,2); return q
only=sys.argv[1:]
for rid,aid in A.items():
    if only and rid not in only: continue
    rs=[r for r in R if set(r['ski_area_ids'])&set(aid) and 'downhill' in (r['run_uses'] or []) and r['run_status'] in('operating',None) and len(r['run_coordinates_clean'])>1]
    ls=[l for l in L if set(l['ski_area_ids'])&set(aid) and l['lift_status']=='operating' and l['lift_coordinates'] and l['lift_type'] not in('rail','funicular')]
    P=[np.array([(c['longitude'],c['latitude'],c['elevation'] or 0) for c in r['run_coordinates_clean']]) for r in rs]
    Q=[np.array([(c['longitude'],c['latitude'],c['elevation'] or 0) for c in l['lift_coordinates']]) for l in ls]
    al=np.vstack(P+Q);la0=al[:,1].mean();lo0=al[:,0].mean();kx=111320*math.cos(math.radians(la0))
    f=lambda p:np.c_[(p[:,0]-lo0)*kx,(p[:,1]-la0)*110950,p[:,2]]
    P=[f(p) for p in P];Q=[f(q) for q in Q]
    # turn the map so that lifts climb toward the top
    v=sum(((q[-1]-q[0])[:2]*np.sign(q[-1][2]-q[0][2]) for q in Q),np.zeros(2))
    n=math.hypot(*v)/max(1,sum(math.hypot(*(q[-1]-q[0])[:2]) for q in Q))
    th=math.atan2(v[0],v[1]) if n>.2 else 0
    c,s=math.cos(th),math.sin(th)
    rot=lambda p:np.c_[p[:,0]*c-p[:,1]*s,-(p[:,0]*s+p[:,1]*c),p[:,2]]
    P=[rot(p) for p in P];Q=[rot(q) for q in Q];al=np.vstack(P+Q)
    x0,y0=al[:,:2].min(0);x1,y1=al[:,:2].max(0);m=max(x1-x0,y1-y0)*.09+60;x0-=m;y0-=m;x1+=m;y1+=m+.13*(y1-y0)
    n0=n
    W=2000/ max(x1-x0,y1-y0)  # map units per metre, long side = 2000
    T=lambda p:np.c_[(p[:,0]-x0)*W,(p[:,1]-y0)*W,p[:,2]]
    P=[T(p) for p in P];Q=[T(q) for q in Q];w=int((x1-x0)*W);h=int((y1-y0)*W)
    # terrain: a smooth surface through the elevations along every trail and lift
    al=np.vstack(P+Q);g=12;nx=w//g+2;ny=h//g+2;gx,gy=np.meshgrid(np.arange(nx)*g,np.arange(ny)*g)
    dense=[]
    for p in P+Q:
        for u,v in zip(p[:-1],p[1:]):
            k=max(1,int(np.hypot(*(v-u)[:2])/14));dense.append(u+(v-u)*np.linspace(0,1,k,endpoint=False)[:,None])
    trail=np.vstack(dense[:sum(len(p)-1 for p in P)] or dense);_,ix=np.unique(np.round(trail[:,:2]/16),axis=0,return_index=True);pts=trail[ix]
    q=np.c_[gx.ravel(),gy.ravel()].astype(float)
    z=RBFInterpolator(pts[:,:2],pts[:,2],neighbors=40,smoothing=30,kernel='thin_plate_spline',degree=1)(q).reshape(gx.shape)
    zn=griddata(pts[:,:2],pts[:,2],(gx,gy),'nearest')
    far=np.ones(z.shape,np.uint8);al2=np.vstack(dense);far[np.clip((al2[:,1]/g).round().astype(int),0,ny-1),np.clip((al2[:,0]/g).round().astype(int),0,nx-1)]=0
    dist=distance_transform_edt(far)*g
    lo,hi=pts[:,2].min(),pts[:,2].max();span=hi-lo
    k=np.clip((dist-60)/260,0,1);z=np.clip(z,zn-span*.22,zn+span*.10);z=z*(1-k)+cv2.GaussianBlur(z.astype(np.float32),(0,0),5)*k
    z=np.clip(cv2.GaussianBlur(z.astype(np.float32),(0,0),1.1),lo-span*.15,hi+span*.06)
    # land shown: near the trails, with the gaps between them filled in
    pad=40;m0=np.pad((dist<95).astype(np.uint8),pad);r=2*int(240/g)+1;ker=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(r,r))
    land=cv2.morphologyEx(m0,cv2.MORPH_CLOSE,ker)[pad:-pad,pad:-pad]
    out=distance_transform_edt(land==0)*g;alpha=np.clip(1-out/70,0,1)
    edge=np.minimum.reduce([gx,gy,w-gx,h-gy]);alpha=alpha*np.clip(edge/50,0,1)
    zlo,zhi=float(z.min()),float(z.max());hb=base64.b64encode(np.round((z-zlo)/(zhi-zlo)*65535).astype('<u2').tobytes()).decode();ab=base64.b64encode(np.round(alpha*255).astype(np.uint8).tobytes()).decode()
    alpine=rid in('vail','beavercreek','breckenridge','keystone','loveland','crestedbutte','telluride')
    enc=lambda p,e=1.1:(lambda q:'M'+' '.join(f'{x:.0f},{y:.0f}' for x,y in q))(simp(p[:,:2],e))
    tr=defaultdict(lambda:{'d':[], 'p':[]})
    tops=defaultdict(lambda:-1e9)
    for r,p in zip(rs,P): n=(r['run_name'] or '').strip();tops[n]=max(tops[n],p[0][2],p[-1][2])
    for r,p in zip(rs,P):
        if p[0][2]<p[-1][2]: p=p[::-1]
        nm=(r['run_name'] or '').strip()
        if nm in SPLIT.get(rid,[]): nm+=' Upper' if p[0][2]==tops[nm] else ' Lower'
        for x in ([nm] if nm else ['']):
            tr[x]['d'].append((D.get(r['run_difficulty'],''),len(p)));tr[x]['p'].append(enc(p))
    trails=[[k,FIX.get(rid,{}).get(k) or max(v['d'],key=lambda t:(t[0]!='',t[1]))[0],v['p']] for k,v in tr.items()]
    lifts=[[ (l['lift_name'] or l['lift_ref'] or '').strip(),l['lift_type'],enc(q if q[0][2]<q[-1][2] else q[::-1],.8)] for l,q in zip(ls,Q)]
    zz=al[:,2]
    json.dump({'w':w,'h':h,'m':round(1/W,3),'g':g,'nx':nx,'ny':ny,'z0':round(zlo,1),'z1':round(zhi,1),'face':round(float(n0),2),'wood':3480 if alpine else 99999,'hgt':hb,'land':ab,'north':round(-math.degrees(th),1),'top':round(zz.max()*3.28084),'base':round(zz.min()*3.28084),'trails':trails,'lifts':lifts},open(OUT+rid+'.json','w'),ensure_ascii=False,separators=(',',':'))
    print(rid,w,h,'relief',round(span),'face',round(float(n0),2),os.path.getsize(OUT+rid+'.json')//1024,'KB')
