"""Un portrait, rendu depuis la personne cousue (vrais cheveux, vraie étoffe) : tête et épaules, lumière dorée de fin de jour, fond simple, carré de 512 par défaut. Tout vient de notre code et des corps CC0 : aucune image n'est générée.

usage : python portrait.py <nom> sortie.webp [rayons 110] [geste debout] [instant 0] [angle 12] [rendu 1024] [taille 512]
"""
import math
import os
import sys

import numpy as np

import habitants_village as HV

G = HV.G


def lumiere(nom, genre, ou, vers, force, couleur, taille):
    import bpy
    from mathutils import Vector
    l = bpy.data.lights.new(nom, genre)
    l.energy, l.color = force, couleur
    if genre == 'AREA':
        l.size = taille
    o = bpy.data.objects.new(nom, l)
    o.location = ou
    o.rotation_euler = (Vector(vers) - Vector(ou)).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.collection.objects.link(o)


def coiffure(v, nom, c):
    """La teinte du village, des sourcils qui se voient, et aucune mèche qui traverse la capuche ou le chapeau."""
    import bpy
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    T = []
    for n, o in v.O.items():
        if HV.base(n) in ('cape', 'chapeau', 'bonnet'):
            M = np.array(o.matrix_world)
            T.append(BVHTree.FromPolygons((np.array([q.co for q in o.data.vertices]) @ M[:3, :3].T + M[:3, 3]).tolist(), [tuple(p.vertices) for p in o.data.polygons]))
    ton = np.array(HV.CHEVEUX[nom]) * (.80, .86, 1.)
    for o in [q for q in bpy.data.objects if q.type == 'CURVES' and q.data.materials]:
        me, n = o.data, o.name.lower()
        if 'cil' in n:                                                         # cils et sourcils : la même teinte, plus sombre
            me.materials[0] = me.materials[0].copy()
        for k in me.materials[0].node_tree.nodes:
            if k.type == 'BSDF_HAIR_PRINCIPLED':
                k.inputs['Color'].default_value = (*(ton * (.42 if 'cil' in n else 1.)), 1)
        if 'sourcil' in n:
            a = me.attributes['radius']
            q = np.zeros(len(a.data), np.float32)
            a.data.foreach_get('value', q)
            a.data.foreach_set('value', q * 1.5)
            from scipy.spatial import cKDTree
            P = np.zeros(len(me.points) * 3, np.float32)                       # leurs racines ondulaient : elles suivent une seule courbe, un peu plus fournie, et restent sur la peau
            me.points.foreach_get('position', P)
            P = P.reshape(len(me.curves), -1, 3)
            peau = np.array([q.co for q in next(o_ for n_, o_ in v.O.items() if HV.base(n_) == 'corps').data.vertices])
            peau, al = peau[(peau[:, 1] < P[..., 1].max() + .01)], np.random.default_rng(2)
            for k in (P[:, 0, 0] < 0, P[:, 0, 0] >= 0):
                x, z = np.abs(P[k, 0, 0]), P[k, 0, 2]
                e = (x - x.min()) / np.ptp(x)
                f = np.polyval(np.polyfit(x, z, 2), x)
                dz = f + .30 * (z - f) + al.normal(0, .0013, len(x)) * np.clip(1.25 - e, .3, 1) - z
                avant = peau[cKDTree(peau[:, [0, 2]]).query(P[k, 0][:, [0, 2]])[1], 1]
                apres = peau[cKDTree(peau[:, [0, 2]]).query(np.c_[P[k, 0, 0], z + dz])[1], 1]
                P[k, :, 2] += dz[:, None]
                P[k, :, 1] += np.clip(apres - avant, -.002, .002)[:, None] - .0003
            me.points.foreach_set('position', P.astype(np.float32).ravel())
        elif T and 'cil' not in n:
            P = np.zeros(len(me.points) * 3, np.float32)
            me.points.foreach_get('position', P)
            M = np.array(o.matrix_world)
            P = P.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]
            d = np.zeros(len(me.curves), np.int32)
            me.curves.foreach_get('points_length', d)
            f = np.r_[0, np.cumsum(d)]
            de = c + np.array([0, .075, .02])

            def dehors(p):
                u = p - de
                l = np.linalg.norm(u)
                return any(t.ray_cast(Vector(de), Vector(u / l), l)[0] is not None for t in T)
            j = [i for i in range(len(d)) if any(dehors(P[k]) for k in (f[i + 1] - 1, (f[i] + f[i + 1]) // 2))]
            if j:
                me.remove_curves(indices=j)
            print(o.name, 'mèches retirées', len(j), 'sur', len(d), flush=True)


def portrait(nom, sortie, spp=110, geste='debout', t=0., tour=12., cote=1024, taille=512):
    import bpy
    G.TAILLE[nom] = HV.TAILLE[nom]
    v = G.Vivant(nom)
    v.poser(geste, t)
    G.coiffe(v)
    bpy.context.view_layer.update()
    sc = bpy.context.scene
    for o in list(sc.objects):
        if o.type in ('LIGHT', 'CAMERA'):
            bpy.data.objects.remove(o)
    yeux = [np.array([q.co for q in o.data.vertices]) @ np.array(o.matrix_world)[:3, :3].T + np.array(o.matrix_world)[:3, 3] for n, o in v.O.items() if HV.base(n) == 'oeil']
    c = np.mean([q.mean(0) for q in yeux], 0)
    e = np.linalg.norm(yeux[0].mean(0) - yeux[1].mean(0)) / .062                # l'échelle de la personne
    coiffure(v, nom, c)
    import gens_fins
    iris = np.array(gens_fins.IRIS.get(nom) or HV.IRIS[nom])                   # les yeux qu'elle a dans le jeu
    for n, o in v.O.items():
        if HV.base(n) == 'oeil':
            d = o.data.attributes['teinte'].data
            C = np.zeros(len(d) * 4, np.float32)
            d.foreach_get('color', C)
            C = C.reshape(-1, 4)
            k = (C[:, 0] > .03) & (C[:, 0] < .20) & (C[:, 0] > 1.9 * C[:, 2])
            C[k, :3] = iris * (C[k, 0] / C[k, 0].mean())[:, None] * 1.3
            d.foreach_set('color', C.ravel())
    prendre(c, e, sortie, spp, tour, cote, taille)


def prendre(c, e, sortie, spp=110, tour=12., cote=1024, taille=512):
    """Le cadrage, la lumière et le fond de tous les portraits. c : le milieu des deux yeux ; e : l'échelle de la personne."""
    import bpy
    from mathutils import Vector
    from PIL import Image
    sc = bpy.context.scene
    vise = Vector(c + np.array([0, .05, -.050]) * e)
    a = math.radians(tour)
    cam = bpy.data.cameras.new('portrait')
    cam.lens, cam.sensor_width = 85, 36
    cam.dof.use_dof, cam.dof.aperture_fstop = True, 4.
    o = bpy.data.objects.new('portrait', cam)
    d = 1.12 * e
    o.location = vise + Vector((math.sin(a) * d, -math.cos(a) * d, .045 * e))
    o.rotation_euler = (vise - o.location).to_track_quat('-Z', 'Y').to_euler()
    cam.dof.focus_distance = (o.location - Vector(c)).length - .02
    sc.collection.objects.link(o)
    sc.camera = o
    q = lambda x, y, z: tuple(np.array(vise) + np.array([x, y, z]) * e)
    lumiere('soleil', 'AREA', q(-1.5, -1.25, .95), vise, 72 * e * e, (1., .70, .40), .55)       # le soleil bas : chaud, de côté
    lumiere('ciel', 'AREA', q(1.5, -1.4, .5), vise, 15 * e * e, (.72, .80, 1.), 1.8)             # le ciel, dans l'ombre
    lumiere('contour', 'AREA', q(1.0, 1.35, .9), vise, 60 * e * e, (1., .76, .46), .5)           # il détache la tête et l'épaule du fond
    w = bpy.data.worlds.new('fond')
    sc.world = w
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (.55, .50, .46, 1)
    w.node_tree.nodes['Background'].inputs[1].default_value = .5
    sc.render.engine = 'CYCLES'
    sc.cycles.samples, sc.cycles.use_denoising, sc.cycles.max_bounces = spp, False, 6
    sc.render.film_transparent = True
    sc.render.resolution_x = sc.render.resolution_y = cote
    sc.render.resolution_percentage = 100
    sc.view_settings.view_transform = 'AgX'
    sc.view_settings.exposure = .42
    sc.view_settings.look = 'AgX - Medium High Contrast'
    im = sc.render.image_settings
    im.media_type = 'IMAGE'
    im.file_format, im.color_mode, im.color_depth = 'PNG', 'RGBA', '16'
    sc.render.filepath = os.path.splitext(sortie)[0] + '-brut.png'
    bpy.ops.render.render(write_still=True)
    A = np.asarray(Image.open(sc.render.filepath).convert('RGBA'), float) / 255
    n = len(A)
    y, x = np.mgrid[0:n, 0:n] / n
    r = np.clip(np.hypot(x - .40, (y - .42) * .9) / .85, 0, 1)[..., None]      # le fond : un dégradé de terre et de miel, plus clair derrière la tête
    fond = np.array([.90, .74, .52]) * (1 - r) ** 1.2 + np.array([.42, .33, .27]) * (1 - (1 - r) ** 1.2)
    fond = np.clip(fond + np.random.default_rng(1).normal(0, .006, (n, n, 1)), 0, 1)
    B = A[..., :3] * A[..., 3:] + fond * (1 - A[..., 3:])
    Image.fromarray((np.clip(B, 0, 1) * 255 + .5).astype(np.uint8)).resize((taille, taille), Image.LANCZOS).save(sortie, quality=88)
    os.remove(sc.render.filepath)
    print(sortie, os.path.getsize(sortie), 'octets')


if __name__ == '__main__':
    n, s = sys.argv[1:3]
    portrait(n, s, *(f(q) for f, q in zip((int, str, float, float, int, int), sys.argv[3:])))
