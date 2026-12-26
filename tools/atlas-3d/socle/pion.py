"""Pion de la carte : le porteur vu comme la carte, fond transparent."""
import sys,os;from chemins import *;from scene import *
if __name__=='__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True);append('hero',(0,0,0),150);sc=bpy.context.scene;w=bpy.data.worlds.new('w');sc.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.45,.6,.85,1);w.node_tree.nodes['Background'].inputs[1].default_value=.9;sun(36,-64,6,(1,.80,.56));c=bpy.data.cameras.new('c');c.type='ORTHO';c.ortho_scale=2.15;o=bpy.data.objects.new('c',c);sc.collection.objects.link(o);t=math.radians(58);o.location=(0,-math.sin(t)*9,math.cos(t)*9+.92);o.rotation_euler=(t,0,0);sc.camera=o;sc.render.film_transparent=True;sc.render.resolution_x,sc.render.resolution_y=240,340;render('pion.png',60)
