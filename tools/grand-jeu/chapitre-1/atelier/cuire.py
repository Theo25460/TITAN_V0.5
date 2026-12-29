"""Cuit la lumière du lieu dans des images, puis exporte le glb. cuire.py [essai|final] [sol] [decor] [sommets] [glb]

Une seule cuisson porte trois lumières, une par canal : les surfaces sont grises, donc rouge, vert et bleu ne se mélangent jamais.
  image A : rouge = lune, vert = ciel, bleu = feu du refuge        image B : rouge = soleil de l'aube, vert = creux (occlusion), bleu = lanterne de la cloche
Le jeu leur donne ensuite leur vraie couleur et les fait vivre, sans refaire une seule ombre.
Écriture : racine carrée de la valeur divisée par le maximum du canal (donnees/lumieres.json).
"""
import json, os, sys, time, math
import numpy as np
import bpy
from mathutils import Vector
ICI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, ICI)
import lieu as L
T = os.environ.get('JEU_TRAVAIL', '/tmp/jeu')
D = os.path.join(ICI, '..', 'donnees')
a = sys.argv[1:]
FINAL = 'final' in a
quoi = [q for q in a if q in ('sol', 'decor', 'sommets', 'glb')] or ['sol', 'decor', 'sommets', 'glb']
TAILLES = dict(sol=(1024, 96), decor=(2048, 48)) if FINAL else dict(sol=(1024, 40), decor=(1024, 40)); PASSES = 40
J = lambda x, y, z: Vector((x, -z, y))
from cuire_const import LUNE, SOLEIL
FORCE = dict(lune=1., ciel=1., feu=60., soleil=1., cloche=60.)
MAXI = [(1.2, 1.2, 9.0), (1.2, 1.0, 9.0)]                                       # au-delà, on coupe
t0 = time.time()
dire = lambda *q: print(round(time.time() - t0, 1), *q, flush=True)

bpy.ops.wm.open_mainfile(filepath=os.path.join(T, 'lieu.blend'))
s = bpy.context.scene
s.render.engine = 'CYCLES'
s.cycles.samples = PASSES
s.cycles.use_adaptive_sampling = False
s.cycles.max_bounces = 4
s.cycles.sample_clamp_indirect = 3
s.render.threads_mode = 'FIXED'
s.render.threads = 4
O = {n: bpy.data.objects[n] for n in ('sol', 'decor', 'pierres', 'arbres', 'rameaux')}
GRIS = dict(sol=.16, mur=.34, bois=.24, roche=.34, ecorce=.18, plantes=.16)
planche = os.path.join(ICI, 'matieres', 'plantes-couleur.png')
for n, k in GRIS.items():
    m = bpy.data.materials.get(n)
    if not m:
        continue
    m.use_nodes = True
    N, K = m.node_tree.nodes, m.node_tree.links
    N.clear()
    o, b = N.new('ShaderNodeOutputMaterial'), N.new('ShaderNodeBsdfDiffuse')
    b.inputs[0].default_value = (k, k, k, 1)
    fin = b.outputs[0]
    if n == 'plantes':
        tr, mx, tl, ad = N.new('ShaderNodeBsdfTransparent'), N.new('ShaderNodeMixShader'), N.new('ShaderNodeBsdfTranslucent'), N.new('ShaderNodeMixShader')
        tl.inputs[0].default_value = (k, k, k, 1)
        ad.inputs[0].default_value = .4
        K.new(b.outputs[0], ad.inputs[1]); K.new(tl.outputs[0], ad.inputs[2])
        if os.path.exists(planche):
            im = N.new('ShaderNodeTexImage'); im.image = bpy.data.images.load(planche); K.new(im.outputs['Alpha'], mx.inputs[0])
        else:
            mx.inputs[0].default_value = .5
        K.new(tr.outputs[0], mx.inputs[1]); K.new(ad.outputs[0], mx.inputs[2]); fin = mx.outputs[0]
    K.new(fin, o.inputs[0])

# les coordonnées de la lumière
sol = O['sol'].data
if 'lumiere' not in sol.uv_layers:
    uv = sol.uv_layers.new(name='lumiere')
    co = np.empty(len(sol.vertices) * 3); sol.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    ix = np.empty(len(sol.loops), int); sol.loops.foreach_get('vertex_index', ix)
    q = np.stack([(co[ix, 0] - L.X0) / (L.X1 - L.X0), 1 - (-co[ix, 1] - L.Z0) / (L.Z1 - L.Z0)], 1)
    uv.data.foreach_set('uv', q.astype(np.float32).ravel())


def seul(o):
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o


dec = O['decor']
if 'lumiere' not in dec.data.uv_layers:
    dec.data.uv_layers.new(name='lumiere')
    dec.data.uv_layers.active = dec.data.uv_layers['lumiere']
    seul(dec)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=.0014, area_weight=0, correct_aspect=True, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    dire('dépliage du décor')

# les lampes
def lampe(nom, type_, coul, force, pos=None, dir_=None, taille=.03):
    l = bpy.data.lights.new(nom, type_); l.color = coul; l.energy = force
    o = bpy.data.objects.new(nom, l); s.collection.objects.link(o)
    if type_ == 'SUN':
        l.angle = taille; o.rotation_euler = (-J(*dir_)).to_track_quat('-Z', 'Y').to_euler()
    else:
        l.shadow_soft_size = taille; o.location = J(*pos)
    return o


w = bpy.data.worlds.new('ciel'); s.world = w; w.use_nodes = True
fond = w.node_tree.nodes['Background']
P = L.PX - .72 + 1.2, L.EAU + 3.0, L.PZ1 - .9
JEUX = [[lampe('lune', 'SUN', (1, 0, 0), math.pi * FORCE['lune'], dir_=LUNE, taille=.035), lampe('feu', 'POINT', (0, 0, 1), FORCE['feu'] * 4 * math.pi, pos=(0, .52, 0), taille=.17)],
        [lampe('soleil', 'SUN', (1, 0, 0), math.pi * FORCE['soleil'], dir_=SOLEIL, taille=.05), lampe('cloche', 'POINT', (0, 0, 1), FORCE['cloche'] * 4 * math.pi, pos=P, taille=.1)]]
CIEL = [(0, 1, 0, 1), (0, 1, 0, 1)]


def regler(k):
    for i, js in enumerate(JEUX):
        for o in js:
            o.hide_render = i != k
    fond.inputs[0].default_value = CIEL[k]
    fond.inputs[1].default_value = 1.
    s.world.light_settings.distance = 1.2


def cuire_image(o, nom, k, cote):
    im = bpy.data.images.new(nom, cote, cote, float_buffer=True, alpha=False); im.colorspace_settings.name = 'Non-Color'
    for sl in o.material_slots:
        N = sl.material.node_tree.nodes
        t = N.new('ShaderNodeTexImage'); t.image = im; N.active = t; t.select = True
    o.data.uv_layers.active = o.data.uv_layers['lumiere']
    seul(o)
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=6, margin_type='EXTEND', use_clear=True)
    p = np.empty(cote * cote * 4, np.float32); im.pixels.foreach_get(p)
    p = p.reshape(cote, cote, 4)[::-1, :, :3]
    for sl in o.material_slots:
        N = sl.material.node_tree.nodes
        for t in [q for q in N if q.type == 'TEX_IMAGE' and q.image == im]:
            N.remove(t)
    return p


def ranger(p, nom, k):
    import cv2
    mx = np.array(MAXI[k], np.float32)
    q = np.sqrt(np.clip(p / mx, 0, 1))
    q = cv2.bilateralFilter(q.astype(np.float32), 5, .045, 1.6)
    np.save(os.path.join(T, nom + '.npy'), q.astype(np.float16))
    from PIL import Image
    Image.fromarray((q * 255 + .5).astype(np.uint8)).save(os.path.join(T, nom + '.png'), compress_level=1)
    dire(nom, p.reshape(-1, 3).max(0).round(2), [round(float(np.percentile(p[..., i], 99)), 3) for i in range(3)], '')


def recto_verso(o, sens):
    """La lumière reçue par un côté des feuilles. On mesure sur un double opaque, invisible pour les autres, un doigt devant : les vraies feuilles découpées gardent leur ombre."""
    import bpy
    d = o.copy(); d.data = o.data.copy(); s.collection.objects.link(d)
    me = d.data
    if sens < 0:
        me.flip_normals()
    N_ = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('normal', N_)
    co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); me.vertices.foreach_set('co', co + N_ * .015); me.update()
    m = bpy.data.materials.get('mesure') or bpy.data.materials.new('mesure'); m.use_nodes = True
    me.materials.clear(); me.materials.append(m)
    b_ = m.node_tree.nodes.get('Principled BSDF')
    if b_:
        b_.inputs['Base Color'].default_value = (.5, .5, .5, 1); b_.inputs['Specular IOR Level'].default_value = 0; b_.inputs['Roughness'].default_value = 1
    d.visible_shadow = d.visible_diffuse = d.visible_glossy = d.visible_transmission = False
    c = me.color_attributes.new('mesure', 'FLOAT_COLOR', 'POINT'); me.color_attributes.active_color = c
    seul(d)
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, target='VERTEX_COLORS')
    v = np.empty(len(me.vertices) * 4, np.float32); me.color_attributes['mesure'].data.foreach_get('color', v)
    bpy.data.objects.remove(d)
    return v.reshape(-1, 4)


os.makedirs(D, exist_ok=True)
for k, lettre in enumerate('ab'):
    regler(k)
    for n in ('sol', 'decor'):
        if n in quoi:
            s.cycles.samples = TAILLES[n][1]
            ranger(cuire_image(O[n], f'{n}-{lettre}', k, TAILLES[n][0]), f'lumiere-{n}-{lettre}', k)
    if 'sommets' in quoi:
        for n in ('pierres', 'arbres', 'rameaux'):
            me = O[n].data
            nom = '_cuit_' + lettre
            c = me.color_attributes.get(nom) or me.color_attributes.new(nom, 'FLOAT_COLOR', 'POINT')
            me.color_attributes.active_color = c
            seul(O[n])
            if n != 'pierres':
                for f in me.polygons:
                    f.use_smooth = True
            if n == 'rameaux':                                                 # une feuille prend la lumière des deux côtés
                v = np.zeros((len(me.vertices), 4), np.float32)
                deux = [recto_verso(O[n], s_) for s_ in (1, -1)]
                v[:] = np.maximum(*deux) * .65 + np.minimum(*deux) * .35
            else:
                bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, target='VERTEX_COLORS')
                v = np.empty(len(me.vertices) * 4, np.float32); c.data.foreach_get('color', v); v = v.reshape(-1, 4)
            v[:, :3] = np.sqrt(np.clip(v[:, :3] / np.array(MAXI[k]), 0, 1)); v[:, 3] = 1
            c.data.foreach_set('color', v.ravel())
            dire(n, lettre, v.mean(0).round(3))
json.dump(dict(maxi=MAXI, lune=LUNE, soleil=SOLEIL, feu=(0, .52, 0), cloche=P, forceFeu=FORCE['feu']), open(os.path.join(D, 'lumieres.json'), 'w'))
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(T, 'cuit.blend'))
dire('fini')
