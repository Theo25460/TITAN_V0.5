"""cuit.blend -> $JEU_TRAVAIL/lieu-brut.glb (le jeu le reçoit réduit par emballer.mjs)."""
import os, sys
import bpy
import numpy as np
T = os.environ.get('JEU_TRAVAIL', '/tmp/jeu')
bpy.ops.wm.open_mainfile(filepath=os.path.join(T, 'cuit.blend'))
for o in list(bpy.data.objects):
    if o.name not in ('sol', 'decor', 'pierres', 'arbres', 'rameaux'):
        bpy.data.objects.remove(o)
s = bpy.data.objects['sol'].data
s.color_attributes['couches'].name = '_couches'
s.uv_layers.remove(s.uv_layers['lumiere'])                                          # le jeu la retrouve par x et z
s.uv_layers.remove(s.uv_layers['UVMap'])
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=os.path.join(T, 'lieu-brut.glb'), export_format='GLB', export_yup=True, export_attributes=True, export_materials='EXPORT', export_image_format='NONE',
                          export_animations=False, export_skins=False, export_morph=False, export_vertex_color='NONE', export_apply=False)
