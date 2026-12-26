"""Dessine une région de l'Atlas à partir d'un relief réel. Aucune image générée : ombrage, hachures, forêts, courbes et eau sont calculés."""
import sys,heapq,json,os,time,numpy as np
from scipy.ndimage import gaussian_filter as G,zoom,distance_transform_edt as edt,map_coordinates as mc,label
from PIL import Image,ImageDraw
try: from contourpy import contour_generator
except ImportError: pass
from chemins import donnee
from dem import dem
W,H=2048,1366
REG={'aube':dict(at=(47.572,13.672,12.6),z=13,tree=1500,ci=50,tint=[(0,(46,66,60)),(.18,(62,86,68)),(.45,(104,112,84)),(.72,(150,140,116)),(1,(214,208,196))],water=(38,86,104),seed=4),
'marees':dict(at=(67.93,13.05,40),z=11,tree=220,ci=50,tint=[(0,(44,70,68)),(.12,(70,92,76)),(.5,(122,122,104)),(1,(206,204,198))],water=(24,66,88),seed=5),
'obsidienne':dict(at=(45.775,2.962,13),z=13,tree=1150,ci=20,tint=[(0,(48,44,44)),(.3,(74,60,54)),(.6,(120,82,62)),(1,(206,150,104))],water=(30,60,74),seed=6),
'cime':dict(at=(45.845,6.90,15),z=13,tree=1500,ci=100,tint=[(0,(70,86,84)),(.3,(120,124,116)),(.55,(196,200,200)),(1,(246,248,250))],water=(38,86,104),seed=8),
'aurores':dict(at=(69.62,20.05,44),z=10,tree=260,ci=100,tint=[(0,(52,72,84)),(.2,(88,106,116)),(.45,(150,164,172)),(1,(236,242,244))],water=(18,48,72),seed=7)}
def ramp(t,st):
    p=[s[0] for s in st]; return np.dstack([np.interp(t,p,[s[1][i] for s in st]) for i in range(3)])
def flow(z):
    h,w=z.shape; f=z.astype(float).copy(); done=np.zeros((h,w),bool); q=[]; par=-np.ones(h*w,int); order=[]
    for i in range(h):
        for j in ((0,w-1) if 0<i<h-1 else range(w)): heapq.heappush(q,(f[i,j],i*w+j)); done[i,j]=True
    N=[(-1,0),(1,0),(0,-1),(0,1),(-1,-1),(-1,1),(1,-1),(1,1)]
    while q:
        v,c=heapq.heappop(q); order.append(c); i,j=divmod(c,w)
        for a,b in N:
            y,x=i+a,j+b
            if 0<=y<h and 0<=x<w and not done[y,x]: done[y,x]=True; f[y,x]=max(f[y,x],v+1e-3); par[y*w+x]=c; heapq.heappush(q,(f[y,x],y*w+x))
    acc=np.ones(h*w)
    for c in reversed(order):
        if par[c]>=0: acc[par[c]]+=acc[c]
    return acc.reshape(h,w),par
def render(name):
    t0=time.time(); R=REG[name]; rng=np.random.default_rng(R['seed']); a,res=dem(*R['at'],R['z']); a=zoom(a,(H/a.shape[0],W/a.shape[1]),order=3); m=R['at'][2]*1000/W
    a=G(a,1.6); gy,gx=np.gradient(G(a,1.2),m); sl=np.hypot(gx,gy)
    flat=G((sl<.004).astype(np.float32),2)>.75; lb,n=label(flat); sz=np.bincount(lb.ravel()); water=np.isin(lb,[i for i in range(1,n+1) if sz[i]>2600]); 
    if name in('marees','aurores'): water|=a<1.5
    if name in('obsidienne','cime'): water[:]=False
    water=G(water.astype(np.float32),1.6)>.45; hl,hn=label(~water); hs=np.bincount(hl.ravel()); water|=np.isin(hl,[i for i in range(1,hn+1) if hs[i]<140])
    # lumière : soleil bas au nord-ouest (chaud), ciel (froid), creux occlus
    zf=1.25 if name!='obsidienne' else 2.6; nx,ny,nz=-gx*zf,-gy*zf,np.ones_like(a); L=np.sqrt(nx**2+ny**2+1); d=lambda az,al:(nx*np.sin(az)*np.cos(al)-ny*np.cos(az)*np.cos(al)+np.sin(al))/L
    r=np.radians; sun=np.clip(d(r(315),r(38)),0,1); soft=np.clip(d(r(20),r(60)),0,1); occ=np.clip((G(a,26)-a)/(90 if name!='obsidienne' else 40),-1,1)
    lo,hi=np.percentile(a[~water],[1,99.6]); t=np.clip((a-lo)/(hi-lo),0,1); t=np.clip(t+G(rng.normal(0,1,a.shape),18)*.9,0,1)
    col=ramp(t,R['tint']); li=(.28+.95*sun+.22*soft-.20*np.clip(occ,0,1)); warm=np.array([1.10,1.0,.86]); cool=np.array([.74,.90,1.10]); k=np.clip((sun-.35)/.5,0,1)[...,None]
    img=col*li[...,None]*(warm*k+cool*(1-k))
    S=2; ink=Image.new('L',(W*S,H*S),0); lt=Image.new('L',(W*S,H*S),0); di,dl=ImageDraw.Draw(ink),ImageDraw.Draw(lt)
    # hachures de rocher : traits dans le sens de la pente, plus serrés à l'ombre
    deg=np.degrees(np.arctan(sl*(1 if name!='obsidienne' else 1.9))); th=33 if name!='obsidienne' else 27; P=rng.random((52000,2))*[H-1,W-1]
    for y,x in P:
        i,j=int(y),int(x)
        if deg[i,j]<th or water[i,j]: continue
        sh=1-sun[i,j]; n=int(4+min(9,(deg[i,j]-th)/3)+4*sh); pts=[(x,y)]
        for _ in range(n):
            i,j=int(y),int(x)
            if not(0<=i<H and 0<=j<W): break
            g=sl[i,j]+1e-6; x-=gx[i,j]/g*1.9; y-=gy[i,j]/g*1.9; pts.append((x,y))
        pts=[(p*S,q*S) for p,q in pts]
        if sh>.42: di.line(pts,fill=int(90+130*sh),width=2 if sh<.72 else 3)
        elif sh<.24: dl.line(pts,fill=105,width=2)
    # forêts : semis de Poisson, un arbre = un cône ombré
    noise=G(rng.normal(0,1,a.shape),24); noise/=noise.std(); g=9; tr=[]
    for y in range(0,H,g):
        for x in range(0,W,g):
            yy,xx=y+rng.random()*g*.9,x+rng.random()*g*.9; i,j=min(H-1,int(yy)),min(W-1,int(xx))
            if not water[i,j] and deg[i,j]<36 and a[i,j]<R['tree']+90*noise[i,j] and noise[i,j]>-.35+.9*max(0,(a[i,j]-R['tree']+260)/260)-(.25 if deg[i,j]>12 else -.45): tr.append((yy,xx,sun[i,j]))
    for yy,xx,s in tr:
        x,y=xx*S,yy*S; h=9+3*rng.random(); w=5.4; di.polygon([(x-w,y+4),(x,y-h),(x+w,y+4)],fill=int(205-70*s)); dl.polygon([(x-w*.75,y+2),(x-.6,y-h+2),(x-1.4,y+3)],fill=int(60+130*s))
    ink=np.asarray(ink.resize((W,H),Image.LANCZOS))/255.; lt=np.asarray(lt.resize((W,H),Image.LANCZOS))/255.
    img=img*(1-.74*ink[...,None])+np.array([10,20,22])*.74*ink[...,None]; img=img+(np.array([196,206,160])-img)*(.34*lt)[...,None]
    # courbes de niveau
    def lines(step,skip=None,w=1,s=2):
        im=Image.new('L',(W*s,H*s),0); d=ImageDraw.Draw(im); cg=contour_generator(z=G(a,1.8)[::2,::2]); z0=np.ceil(a.min()/step)*step
        for v in np.arange(z0,a.max(),step):
            if skip and abs(v/skip-round(v/skip))<1e-6: continue
            for l in cg.lines(v):
                if len(l)>14: d.line([(p[0]*2*s,p[1]*2*s) for p in l],fill=255,width=w,joint='curve')
        return np.asarray(im.resize((W,H),Image.LANCZOS))/255.
    c1,c2=lines(R['ci'],R['ci']*5,2),lines(R['ci']*5,None,3); c1[water]=0;c2[water]=0
    img=img*(1-(.20*c1+.36*c2)[...,None])+np.array([24,18,14])*(.20*c1+.36*c2)[...,None]
    # eau : dégradé de fond et filets de rive
    ds=edt(water); wc=np.array(R['water'],float); wt=wc*(1.28-.5*np.clip(ds/90,0,1))[...,None]
    for q,o in((5,.42),(12,.28),(21,.18),(33,.11),(48,.07)): wt=wt+(np.array([190,222,226])-wt)*(o*np.exp(-((ds-q)/1.1)**2))[...,None]
    wt=wt+(np.array([205,232,234])-wt)*(.75*np.exp(-((ds-1)/1.2)**2))[...,None]; wm=G(water.astype(np.float32),.8)[...,None]; img=img*(1-wm)+wt*wm
    # rivières par accumulation de flux
    f=4; acc,par=flow(G(a,3)[::f,::f]); hh,ww=acc.shape; riv=Image.new('L',(W*S,H*S),0); dr=ImageDraw.Draw(riv); th=2700
    if name in('aube',):
        for c in np.flatnonzero(acc.ravel()>th):
            p=par[c]
            if p>=0:
                (i,j),(k1,l1)=divmod(c,ww),divmod(p,ww)
                if not water[min(H-1,i*f),min(W-1,j*f)]: dr.line([(j*f*S,i*f*S),(l1*f*S,k1*f*S)],fill=255,width=int(min(11,2+np.sqrt(acc.ravel()[c]/th)*2.1)))
    riv=G(np.asarray(riv.resize((W,H),Image.LANCZOS))/255.,1.3); riv=np.clip(riv*1.8,0,1)*(1-wm[...,0]); img=img*(1-.8*riv[...,None])+np.array([116,170,178])*.8*riv[...,None]
    img+=rng.normal(0,2.2,(H,W,1)); img=np.clip(img,0,255)
    # état « effacé » : nuit, courbes seules
    nb=np.array([12,17,21.])+np.array([13,17,18.])*(.55*sun+.25*soft)[...,None]; nb=nb+(np.array([92,112,118])-nb)*(.20*c1+.42*c2)[...,None]; nb=nb*(1-wm)+(np.array([9,14,19.]))*wm; nb=nb+(np.array([92,112,118])-nb)*(.42*np.exp(-((ds-1)/1.2)**2)*(ds>0))[...,None]; nb+=rng.normal(0,.9,(H,W,1))
    J=Image.fromarray(img.astype('uint8')); N=Image.fromarray(np.clip(nb,0,255).astype('uint8')); J.save(donnee(f'{name}.png')); N.save(donnee(f'{name}-nuit.png')); J.save(donnee(f'{name}.webp'),quality=80,method=5); N.save(donnee(f'{name}-nuit.webp'),quality=72,method=5)
    np.savez_compressed(donnee(f'{name}.npz'),a=a[::2,::2].astype(np.float32),water=water[::2,::2],m=m*2); print(name,a.shape,'alt',int(a.min()),int(a.max()),'arbres',len(tr),os.path.getsize(donnee(f'{name}.webp'))//1000,os.path.getsize(donnee(f'{name}-nuit.webp'))//1000,'Ko',round(time.time()-t0,1),'s')
if __name__=='__main__': render(sys.argv[1])
