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
# le lieu est coupé en morceaux : le jeu ne dessine que ceux que l'on voit
def couper(o, ou):
    me = o.data; n = len(me.polygons); c = np.empty(n * 3); me.polygons.foreach_get('center', c); c = c.reshape(-1, 3); z = ou(c[:, 0], -c[:, 1])
    for k in sorted(set(z.tolist()))[1:]:
        me = o.data; c = np.empty(len(me.polygons) * 3); me.polygons.foreach_get('center', c); c = c.reshape(-1, 3); q = ou(c[:, 0], -c[:, 1]) == k
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
        me.vertices.foreach_set('select', np.zeros(len(me.vertices), bool)); me.edges.foreach_set('select', np.zeros(len(me.edges), bool)); me.polygons.foreach_set('select', q)
        bpy.context.tool_settings.mesh_select_mode = (False, False, True); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.separate(type='SELECTED'); bpy.ops.object.mode_set(mode='OBJECT')
    print(o.name, [(p.name, len(p.data.polygons)) for p in bpy.data.objects if p.name.startswith(o.name)])


zones = lambda x, z: np.where((np.abs(x) < 5) & (z < 5), 0, np.where(z > 9.5, 1, np.where(x > 5, 2, 3)))        # le refuge, la rive, le puits, l'ouest
for n in ('pierres', 'arbres', 'rameaux'):
    couper(bpy.data.objects[n], zones)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=os.path.join(T, 'lieu-brut.glb'), export_format='GLB', export_yup=True, export_attributes=True, export_materials='EXPORT', export_image_format='NONE',
                          export_animations=False, export_skins=False, export_morph=False, export_vertex_color='NONE', export_apply=False)
