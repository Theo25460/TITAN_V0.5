"""Vue rapprochée d'un lieu : close.py sortie spp WxH lieu etat dx dy dz fov"""
import sys;sys.path[:0]=['.','../atlas'];import land;from land import *;from scene import sky,sun,fog
out,spp,res,pl=sys.argv[1],int(sys.argv[2]),tuple(map(int,sys.argv[3].split('x'))),sys.argv[4];S=json.loads(sys.argv[5]);dx,dy,dz,lens=map(float,sys.argv[6:10]);bpy.ops.wm.read_factory_settings(use_empty=True);land.DENS=1.5;scene(state=S);P={p['id']:p for p in RG['places']}[pl];w=Vector(world(P['x'],P['y']))
for k in('sol','sapin','eau'):fog(bpy.data.materials[k],(.50,.44,.42),130,0,8)
sky(12,-68,.26);sun(20,-68,5.6,(1,.68,.42));sc=bpy.context.scene;c=bpy.data.cameras.new('c');c.lens=lens;c.sensor_fit='VERTICAL';c.sensor_height=24;c.clip_end=2000;c.clip_start=.1;o=bpy.data.objects.new('c',c);sc.collection.objects.link(o);o.location=w+Vector((dx,dy,dz));o.rotation_euler=(w+Vector((0,0,.8))-o.location).to_track_quat('-Z','Y').to_euler();sc.camera=o;sc.render.resolution_x,sc.render.resolution_y=res
h=world(0,0);import numpy as _n
j=(o.location.x+KM*5)/U;i=(NY*U/2-o.location.y)/U;g=wz(B2[int(np.clip(i,0,NY-1)),int(np.clip(j,0,NX-1))]);o.location.z=max(o.location.z,g+1.2);render(out,spp)
