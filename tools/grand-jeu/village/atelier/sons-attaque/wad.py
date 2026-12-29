"""Sort les sons (DS*) d'un fichier WAD. python3 wad.py fichier.wad dossier"""
import struct,sys,wave,os
f=open(sys.argv[1],'rb').read(); o=sys.argv[2]
n,p=struct.unpack('<ii',f[4:12])
for i in range(n):
    a,l,nm=struct.unpack('<ii8s',f[p+16*i:p+16*i+16]); nm=nm.rstrip(b'\0').decode('latin1')
    if nm.startswith('DS') and l>40:
        fm,r,c=struct.unpack('<HHI',f[a:a+8]); d=f[a+24:a+8+c-16]
        w=wave.open(o+'/'+nm.lower()+'.wav','wb'); w.setparams((1,1,r,0,'NONE','')); w.writeframes(d); w.close()
        print(nm,r,round(len(d)/r,2),end='; ')
