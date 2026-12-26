"""Sentiers au moindre coût, zones de découverte et panoramas, tous calculés sur le relief."""
from chemins import donnee
import json,os,numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
from scipy.ndimage import gaussian_filter as G,zoom,binary_dilation,map_coordinates
from PIL import Image,ImageDraw
R=json.load(open(donnee('aube.json'))); Z=np.load(donnee('aube.npz')); a=Z['a'];water=Z['water'];m=float(Z['m']); f=2; A=G(a,1.5)[::f,::f]; Wt=water[::f,::f]; m*=f; h,w=A.shape; k=2048/w
idx=np.arange(h*w).reshape(h,w); 
def graph(p,wat):
    I,J,C=[],[],[]
    for dy,dx in((0,1),(1,0),(1,1),(1,-1)):
        s=(slice(0,h-dy),slice(max(0,-dx),w-max(0,dx))); t=(slice(dy,h),slice(max(0,-dx)+dx,w-max(0,dx)+dx)); d=np.hypot(dx,dy)
        sl=np.abs(A[t]-A[s])/(d*m); c=d*(1+(sl/p)**2); ww=Wt[s]|Wt[t]; c=np.where(ww,d*wat,c); I.append(idx[s].ravel());J.append(idx[t].ravel());C.append(c.ravel())
    I,J,C=map(np.concatenate,(I,J,C)); return coo_matrix((np.r_[C,C],(np.r_[I,J],np.r_[J,I])),shape=(h*w,h*w)).tocsr()
g=graph(.16,60); gw=graph(.16,.6); gz=graph(.55,1.3); pl={p['id']:p for p in R['places']}; nid=lambda p:idx[min(h-1,int(p['y']/k)),min(w-1,int(p['x']/k))]
ids=list(pl); src=[nid(pl[i]) for i in ids]; D,Pr=dijkstra(g,indices=src,return_predecessors=True); Dw,Pw=dijkstra(gw,indices=src,return_predecessors=True); out={}
def chai(p):
    for _ in range(2): p=np.vstack([p[:1],np.stack([.75*p[:-1]+.25*p[1:],.25*p[:-1]+.75*p[1:]],1).reshape(-1,2),p[-1:]])
    return p
for e in R['paths']:
    i=ids.index(e['a']); P=Pw if e.get('water') else Pr; c=nid(pl[e['b']]); s=[]
    while c>=0: s.append(divmod(c,w)); c=P[i][c]
    p=np.array(s[::-1],float)[:,::-1]*k; q=p.copy(); 
    for j in range(len(p)): q[j]=p[max(0,j-3):j+4].mean(0)
    q=np.vstack([[pl[e['a']]['x'],pl[e['a']]['y']],q[3:-3:3],[pl[e['b']]['x'],pl[e['b']]['y']]]); out[e['id']]=np.round(chai(q)).astype(int).tolist(); e['pts']=out[e['id']]
# zones : cellules au moindre coût, bords fondus
DZ=dijkstra(gz,indices=src); own=DZ.argmin(0).reshape(h,w); src_img=Image.open(donnee('aube.png')).convert('RGB'); os.makedirs(donnee('z'),exist_ok=True); meta={}; tot=0
for n,i in enumerate(ids):
    M=G(binary_dilation(own==n,iterations=5).astype(np.float32),3.2); mk=Image.fromarray((np.clip(M,0,1)*255).astype('uint8')).resize((2048,1366),Image.BICUBIC); bb=mk.point(lambda v:255 if v>5 else 0).getbbox(); c=src_img.crop(bb).convert('RGBA'); c.putalpha(mk.crop(bb)); fn=donnee(f'z/{i}.webp'); c.save(fn,quality=76,method=5); tot+=os.path.getsize(fn); meta[i]=[bb[0],bb[1],bb[2]-bb[0],bb[3]-bb[1]]
R['zones']=meta
# panoramas : lignes de crête par tranche de distance
F=zoom(G(a,.8),1,order=1); H2,W2=F.shape; mm=float(Z['m'])
def pano(x,y,az,fov=100,eye=60,nb=14,cols=260,rmax=9500):
    cx,cy=x/2,y/2; e0=F[int(cy),int(cx)]+eye; ang=np.radians(np.linspace(az-fov/2,az+fov/2,cols)); r=np.geomspace(140,rmax,520); X=cx+np.sin(ang)[:,None]*r/mm; Y=cy-np.cos(ang)[:,None]*r/mm; ok=(X>=0)&(X<W2-1)&(Y>=0)&(Y<H2-1); z=map_coordinates(F,[Y.clip(0,H2-1),X.clip(0,W2-1)],order=1); el=np.degrees(np.arctan2(z-e0-r*r/1.7e7,r)); el=np.where(ok,el,-99); ed=np.geomspace(140,rmax,nb+1); L=[]
    for b in range(nb-1,-1,-1):
        s=(r>=ed[b])&(r<ed[b+1]); v=el[:,s].max(1); L.append([round(float(q),2) for q in np.where(v<-30,-30,v)])
    return dict(az=az,fov=fov,layers=L)
R['pano']={'pont':pano(1392,1040,330,110,45),'halte':pano(1520,880,340,110,70),'porte':pano(1965,142,235,110,80),'cercle':pano(1800,288,250,110,90),'belvedere':pano(190,700,75,120,60),'hameau':pano(1205,1088,335,120,60),'corniche':pano(742,322,150,110,60),'clairiere':pano(985,1192,350,110,60),'refuge':pano(735,1178,20,110,60),'vigie':pano(1800,985,300,110,60),'guet':pano(508,1190,20,110,60)}
json.dump(R,open(donnee('aube.region.json'),'w'),separators=(',',':'),ensure_ascii=False); print('zones',tot//1000,'Ko ; json',os.path.getsize(donnee('aube.region.json'))//1000,'Ko')
im=src_img.copy(); d=ImageDraw.Draw(im)
for e in R['paths']: d.line([tuple(q) for q in e['pts']],fill=(255,240,200) if not e.get('wild') else (255,140,90),width=5)
for p in R['places']: d.ellipse([p['x']-12,p['y']-12,p['x']+12,p['y']+12],fill=(255,60,30)); d.text((p['x']+15,p['y']-6),p['id'],fill=(255,255,255))
im.resize((1536,1024)).save(donnee('dbg.jpg'),quality=85)
