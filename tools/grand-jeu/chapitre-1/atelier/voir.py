"""Un coup d'œil sur le lieu, sans le jeu : voir.py <sortie.png> x y z  cx cy cz  [champ] [largeur] [hauteur] [passes]"""
import os, sys, math
import bpy
from mathutils import Vector
T = os.environ.get('JEU_TRAVAIL', '/tmp/jeu')
a = sys.argv[1:]
bpy.ops.wm.open_mainfile(filepath=os.path.join(T, 'lieu.blend'))
s = bpy.context.scene
s.render.engine = 'CYCLES'; s.cycles.samples = int(a[10]) if len(a) > 10 else 24; s.cycles.use_denoising = True
s.render.threads_mode = 'FIXED'; s.render.threads = 4
s.render.resolution_x = int(a[8]) if len(a) > 8 else 390; s.render.resolution_y = int(a[9]) if len(a) > 9 else 844
J = lambda x, y, z: Vector((x, -z, y))
p, c = J(*map(float, a[1:4])), J(*map(float, a[4:7]))
cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); s.collection.objects.link(cam); s.camera = cam
cam.location = p; cam.rotation_euler = (c - p).to_track_quat('-Z', 'Y').to_euler(); cam.data.sensor_fit = 'VERTICAL'; cam.data.angle = math.radians(float(a[7]) if len(a) > 7 else 50)
for n, k in dict(sol=(.10,.10,.06), mur=(.30,.27,.23), bois=(.22,.16,.11), roche=(.25,.25,.24), ecorce=(.12,.09,.07), plantes=(.05,.10,.03)).items():
    m = bpy.data.materials.get(n)
    if m:
        m.use_nodes = True; b = m.node_tree.nodes.get('Principled BSDF'); b.inputs['Base Color'].default_value = (*k, 1); b.inputs['Roughness'].default_value = .9
w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.10,.16,.30,1); w.node_tree.nodes['Background'].inputs[1].default_value = .35
l = bpy.data.lights.new('l', 'SUN'); l.color = (.55,.7,1); l.energy = 1.0; l.angle = .02; o = bpy.data.objects.new('l', l); s.collection.objects.link(o)
o.rotation_euler = (-J(-.72,.62,.42)).to_track_quat('-Z', 'Y').to_euler()
f = bpy.data.lights.new('f', 'POINT'); f.color = (1,.45,.14); f.energy = 90; f.shadow_soft_size = .15; o = bpy.data.objects.new('f', f); s.collection.objects.link(o); o.location = J(0,.5,0)
e = bpy.data.meshes.new('eau'); e.from_pydata([J(-80,-1.25,10), J(80,-1.25,10), J(80,-1.25,200), J(-80,-1.25,200)], [], [[0,1,2,3]]); o = bpy.data.objects.new('eau', e); s.collection.objects.link(o)
m = bpy.data.materials.new('eau'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (.01,.015,.02,1); b.inputs['Roughness'].default_value = .08; e.materials.append(m)
s.view_settings.view_transform = 'AgX'; s.view_settings.exposure = 1.0
s.render.filepath = os.path.abspath(a[0]); bpy.ops.render.render(write_still=True)
