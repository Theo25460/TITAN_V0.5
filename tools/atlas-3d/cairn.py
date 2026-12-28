"""Le cairn de « Pierre après pierre » (F15), au bord du sentier du hameau : le lieu vide, le cairn de dix en dix, puis chaque pierre seule autour de
l'endroit où elle se pose. Trois lumières : le jour, le soir, l'hiver. cairn_planches.py en fait ensuite les images servies et leurs places.
Demande hameau.py (F24) et ses lointains (python hameau.py fond jour soir hiver).
Usage : cairn.py serie [jour,soir,hiver]     toute la série, environ 40 minutes par lumière ; reprend où elle s'est arrêtée
        cairn.py essai LUMIÈRE n,n,n [parts] un aperçu par nombre de pierres (part 0.5 : deux fois plus petit)"""
import json
import math
import os
import sys
import time

import bpy
import bmesh                                                 # après bpy, qui l'apporte
import numpy as np
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Quaternion, Vector
from PIL import Image

from cairn_empiler import empiler
from hameau import AMB, cam, enneiger, finir, h, reglages_rendu, rendre, travail, village
from human import mat

L, H, MAX, PAS, SPP = 780, 980, 138, 10, 72
LUMIERES = ('jour', 'soir', 'hiver')
# Réglées sur celles du hameau, sans les modifier pour lui. Le soir garde le feuillage du jour : la page suit la même journée, elle ne change pas de saison
# à 19 heures. Le soleil bas éclaire la face des pierres, celle que l'on regarde ; l'hiver, il passe devant la grange, sinon le cairn reste bleu dans son ombre.
AMB['soir'].update(saison='ete', soleil=(13, 124, 6.4, (1, .55, .27), .03), appoint=1.15)
AMB['hiver'].update(soleil=(14, 126, 4.4, (1, .68, .45), .03))
LIEU, ECHELLE, OEIL = (1.47, 11.1), 1.08, (.75, 6.7)


def pierre(f, m, graine):
    """Une pierre plate : un pavé arrondi, fendu par quelques plans, à la surface de roche."""
    r = np.random.default_rng(f['g'] * 7 + graine)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=30, use_grid_fill=True)
    P = np.array([v.co[:] for v in bm.verts]) * 2
    # super-ellipse : des bords ronds, des faces presque plates
    q = (np.abs(P[:, 0]) ** 7 + np.abs(P[:, 1]) ** 7 + np.abs(P[:, 2]) ** 6) ** (1 / 6.6)
    P = P / q[:, None]
    for _ in range(15):                                           # les cassures, surtout sur le pourtour
        a = r.uniform(0, 2 * math.pi)
        n = np.array([math.cos(a), math.sin(a), r.normal(0, .55)])
        n /= np.linalg.norm(n)
        s = P @ n - r.uniform(.74, 1.0)
        P = P - np.outer(np.clip(s, 0, None) * .985, n)
    for _ in range(3):                                           # le dessus et le dessous, jamais tout à fait plats
        n = np.array([r.normal(0, .16), r.normal(0, .16), 1 if r.random() < .5 else -1])
        n /= np.linalg.norm(n)
        s = P @ n - r.uniform(.72, .90)
        P = P - np.outer(np.clip(s, 0, None) * .9, n)
    N = P / np.linalg.norm(P, axis=1, keepdims=True)
    b = sum(np.sin(P @ (lambda w: w / np.linalg.norm(w))(r.normal(0, 1, 3)) * fr + r.uniform(0, 6.28)) / fr for fr in (3, 4.5, 6, 9, 14, 21, 32, 46) for _ in range(4))
    P = P + N * b[:, None] * .026
    P = P * np.array([f['l'] / 2, f['p'] / 2, f['h'] / 2])
    for v, w in zip(bm.verts, P):
        v.co = Vector(w)
    me = bpy.data.meshes.new('pierre')
    bm.to_mesh(me); bm.free()
    me.shade_smooth()
    me.materials.append(m)
    return me


def matiere(nom, col, var=.30, lichen=.5):
    """Un schiste gris, veiné, avec un peu de lichen clair."""
    m = mat(nom, col, .93, bump=1, scale=9, var=var)
    N, K = m.node_tree.nodes, m.node_tree.links
    b = N['Principled BSDF']; e = b.inputs['Base Color']
    tc, t1, r1, mx = N.new('ShaderNodeTexCoord'), N.new('ShaderNodeTexNoise'), N.new('ShaderNodeValToRGB'), N.new('ShaderNodeMixRGB')
    t1.inputs['Scale'].default_value, t1.inputs['Detail'].default_value, t1.inputs['Roughness'].default_value = 7.5, 12, .72
    K.new(tc.outputs['Object'], t1.inputs['Vector'])
    c = r1.color_ramp.elements
    c[0].position, c[1].position = .56, .66
    c[0].color, c[1].color = (0, 0, 0, 1), (lichen, lichen, lichen, 1)
    K.new(t1.outputs['Fac'], r1.inputs[0])
    K.new(r1.outputs[0], mx.inputs[0])
    if e.links:
        K.new(e.links[0].from_socket, mx.inputs[1])
    else:
        mx.inputs[1].default_value = (*col, 1)
    mx.inputs[2].default_value = (.36, .36, .29, 1)
    K.new(mx.outputs[0], e)
    # un grain fin, en plus du relief de la matière
    t2, bu = N.new('ShaderNodeTexNoise'), N.new('ShaderNodeBump')
    t2.inputs['Scale'].default_value, t2.inputs['Detail'].default_value = 42, 10
    K.new(tc.outputs['Object'], t2.inputs['Vector'])
    bu.inputs['Strength'].default_value, bu.inputs['Distance'].default_value = .55, .012
    K.new(t2.outputs['Fac'], bu.inputs['Height'])
    if b.inputs['Normal'].links:
        K.new(b.inputs['Normal'].links[0].from_socket, bu.inputs['Normal'])
    K.new(bu.outputs[0], b.inputs['Normal'])
    return m


TONS = ((.218, .200, .168), (.262, .238, .192), (.178, .170, .152), (.282, .246, .188), (.200, .184, .156))     # le calcaire du mur : chaud, jamais bleu

_plan = {}


GRAINE = 120                                                 # la croissance où chaque pierre se voit le mieux


def poser_cairn(p, n, ech=1.0, rot=0, total=MAX, **k):
    cle = (total, tuple(sorted(k.items())))
    if cle not in _plan:
        _plan[cle] = empiler(total, **{'graine': GRAINE, **k})
    F, L, _ = _plan[cle]
    ms = [matiere(f'pierre-{i}', c) for i, c in enumerate(TONS)]
    r = np.random.default_rng(17)
    choix = r.integers(0, len(ms), len(L))
    face, garde = 0, []
    for q in L:                                                  # n pierres de face, avec ce qui est derrière elles
        face += not q['dos']
        if face > n:
            break
        garde.append((face, q))
    vues = {}
    e = bpy.data.objects.new('cairn', None)
    e.location, e.rotation_euler, e.scale = p, (0, 0, math.radians(rot)), (ech,) * 3
    bpy.context.scene.collection.objects.link(e)
    for i, (face, q) in enumerate(garde):
        c = (q['f'], int(choix[i]))
        if c not in vues:
            vues[c] = pierre(F[q['f']], ms[c[1]], c[1])
        o = bpy.data.objects.new('pierre', vues[c])
        o.location = (q['x'], q['y'], q['z'] + F[q['f']]['h'] * q['e'] / 2)
        pente = Vector((-q['gx'], -q['gy'], 1)).normalized()
        o.rotation_mode = 'QUATERNION'
        o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(pente) @ Quaternion((0, 0, 1), q['a']) @ Quaternion((1, 0, 0), math.pi if i % 2 else 0)
        o.scale = (q['e'],) * 3
        o.parent = e
        o['rang'], o['face'], o['pied'] = i, max(face, 1), q['pied']
        bpy.context.scene.collection.objects.link(o)
    return e


def scene(amb, spp=SPP, part=1.0):
    """Le hameau bâti, le sentier au premier plan, le cairn entier à droite. Rend la scène et les pierres, de la première à la dernière."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    k = village(8, amb, vide=True)
    (cx, cy), (ox, oy), t = LIEU, OEIL, (int(L * part), int(H * part))
    o = poser_cairn((cx, cy, h(cx, cy) + .02), MAX, ech=ECHELLE, rot=-math.degrees(math.atan2(cx - ox, cy - oy)))     # la face regarde l'œil
    if AMB[amb]['saison'] == 'hiver':                            # la matière des pierres vient après celles du hameau : leur neige aussi, plus légère
        enneiger(['pierre-*'], force=.8, seuil=(.90, 1.05))
    cam((ox, oy, h(ox, oy) + 1.30), (1.15, 26, h(1.15, 26) + 1.05), 24, t)
    bpy.context.view_layer.update()
    for p in o.children:                                         # le pré n'est pas plat : chaque pierre du pied touche le sol, à peine enfoncée
        if p['pied']:
            x, y, _ = p.matrix_world.translation
            p.location.z += (h(x, y) - .03 - min((p.matrix_world @ v.co).z for v in p.data.vertices)) / ECHELLE
    c = bpy.context.scene.camera.data
    c.dof.use_dof, c.dof.focus_distance, c.dof.aperture_fstop = True, math.hypot(cx - ox, cy - oy), 2.2
    s = reglages_rendu(*t, spp, **k)
    s.cycles.volume_bounces, s.render.use_persistent_data = 0, True
    return s, sorted(o.children, key=lambda q: q['rang'])


def montrer(pierres, n):
    for o in pierres:
        o.hide_render = o['face'] > n


def serie(amb):
    t0 = time.time()
    sc, P = scene(amb)
    bpy.context.view_layer.update()
    r = sc.render
    r.use_border = r.use_crop_to_border = True
    os.makedirs(travail('cairn'), exist_ok=True)
    f = travail(f'cairn/{amb}.json')
    places = json.load(open(f)) if os.path.exists(f) else {}

    soleil = next(o for o in sc.objects if o.type == 'LIGHT' and o.data.type == 'SUN').matrix_world.to_quaternion() @ Vector((0, 0, -1))

    def boite(n, marge=18, loin=140):
        """Autour de ce qui arrive avec la pierre n : elle, ce qui se remplit derrière, et leur ombre sur le sol. Une ombre très longue s'arrête à « loin »."""
        vus = [o.matrix_world @ v.co for o in P if o['face'] == n for v in list(o.data.vertices)[::7]]
        ombres = [p + soleil * ((p.z - h(p.x, p.y)) / -soleil.z) for p in vus]
        plat = lambda ps: np.array([(q.x * L, (1 - q.y) * H) for q in (world_to_camera_view(sc, sc.camera, p) for p in ps)])
        a, b = plat(vus), plat(ombres)
        bas, haut = np.maximum(b.min(0), a.min(0) - loin), np.minimum(b.max(0), a.max(0) + loin)
        bas, haut = np.minimum(a.min(0), bas) - marge, np.maximum(a.max(0), haut) + marge
        return [max(0, int(bas[0])), max(0, int(bas[1])), min(L, int(haut[0])), min(H, int(haut[1]))]

    def image(n, b, spp=SPP):
        p = travail(f'cairn/{amb}-{n}.png')
        places[str(n)] = b
        if os.path.exists(p):
            return
        montrer(P, 0 if n == '0b' else n)
        sc.cycles.samples = spp
        r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = (b[0] + .01) / L, (b[2] + .01) / L, 1 - (b[3] - .01) / H, 1 - (b[1] - .01) / H
        rendre(p)
        assert Image.open(p).size == (b[2] - b[0], b[3] - b[1]), (Image.open(p).size, b)
        json.dump(places, open(f, 'w'))

    bande = [0, int(H * .36), L, int(H * .97)]
    image(0, [0, 0, L, H], 110)
    image('0b', bande)                      # le même lieu vide, avec le grain des dizaines
    for n in range(PAS, MAX + 1, PAS):
        image(n, bande)
    for n in range(1, MAX + 1):
        if n % PAS:
            image(n, boite(n))
    json.dump(places, open(f, 'w'))
    print('lumière', amb, round((time.time() - t0) / 60, 1), 'min', flush=True)


if __name__ == '__main__':
    if sys.argv[1] == 'serie':
        for a in (sys.argv[2].split(',') if len(sys.argv) > 2 else LUMIERES):
            serie(a)
    else:
        _, _, a, ns, *part = sys.argv
        s, P = scene(a, 32, float(part[0]) if part else .5)
        for n in ns.split(','):
            montrer(P, int(n))
            q = rendre(travail(f'cairn-essai-{a}-{n}.png'))
            finir(q).save(q[:-4] + '-fini.png')
