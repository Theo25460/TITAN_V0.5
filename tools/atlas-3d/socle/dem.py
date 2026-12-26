import math,io,sys,numpy as np,urllib.request
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
def tile(z,x,y):
    for i in range(3):
        try: return np.asarray(Image.open(io.BytesIO(urllib.request.urlopen(f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png",timeout=20).read())).convert('RGB')).astype(np.float32)
        except Exception as e: err=e
    raise err
def dem(lat,lon,km,z,ar=1.5):
    n=2**z; px=(lon+180)/360*n*256; py=(1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n*256
    res=156543.034*math.cos(math.radians(lat))/n; w=km*1000/res; h=w/ar; x0,y0=int(px-w/2),int(py-h/2); x1,y1=int(px+w/2),int(py+h/2)
    T=[(x,y) for y in range(y0//256,y1//256+1) for x in range(x0//256,x1//256+1)]
    with ThreadPoolExecutor(16) as ex: R=list(ex.map(lambda t:tile(z,*t),T))
    W=(x1//256-x0//256+1)*256; H=(y1//256-y0//256+1)*256; A=np.zeros((H,W),np.float32)
    for (x,y),r in zip(T,R): A[(y-y0//256)*256:(y-y0//256)*256+256,(x-x0//256)*256:(x-x0//256)*256+256]=r[...,0]*256+r[...,1]+r[...,2]/256-32768
    ox,oy=x0-x0//256*256,y0-y0//256*256; return A[oy:oy+y1-y0,ox:ox+x1-x0],res
if __name__=='__main__':
    C={'oeschinen':(46.498,7.727,9,13),'annecy':(45.80,6.215,15,12),'konigssee':(47.555,12.98,15,12),'braies':(46.70,12.09,9,13),'hallstatt':(47.578,13.66,15,12),'walchensee':(47.59,11.33,15,12),'lofoten':(67.93,13.05,40,11),'landmanna':(63.98,-19.06,22,11),'puys':(45.78,2.965,14,13),'etna':(37.75,14.99,26,11),'lyngen':(69.65,20.15,45,10),'montblanc':(45.87,6.92,20,12)}
    from scipy.ndimage import zoom,gaussian_filter
    th=[]
    def one(kv):
        k,v=kv; a,r=dem(*v); np.save(f'dem/{k}.npy',a); gy,gx=np.gradient(gaussian_filter(a,.8),r); s=np.clip(.5+.5*((-gx*-.7)+(-gy*-.7)+.7)/np.sqrt(1+gx*gx+gy*gy)-.15,0,1); water=(np.hypot(gx,gy)<.0025); im=np.dstack([s*255]*3); im[gaussian_filter(water.astype(float),1.5)>.7]=[70,120,190]; return k,a.shape,(a.min(),a.max()),Image.fromarray(im.clip(0,255).astype('uint8')).resize((480,320))
    with ThreadPoolExecutor(4) as ex: res=list(ex.map(one,C.items()))
    from PIL import ImageDraw
    S=Image.new('RGB',(480*4,320*3)); 
    for i,(k,sh,mm,im) in enumerate(res): ImageDraw.Draw(im).text((8,8),f'{k} {sh} {mm[0]:.0f}-{mm[1]:.0f} m',fill=(255,60,0)); S.paste(im,(480*(i%4),320*(i//4)))
    S.save('cand.png')
