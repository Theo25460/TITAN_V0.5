"""Le rendu fixe de l'aventurier blessé, pour le Profil : la personne en haute définition, le plâtre, la béquille, sur fond sombre.

python platre_rendu.py <aventurier_1|aventurier_2> [largeur hauteur échantillons instant tour sortie]
"""
import math
import os
import sys

import numpy as np

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [ICI, os.path.join(ICI, '..'), os.path.join(ICI, '..', '..', 'personnage-3d'), os.path.join(ICI, '..', '..', 'grand-jeu', 'jouable', 'rendu')]
import habitants_village as H
import gestes_metiers as M
import platre as PL
import platre_formes as FO
import temps_reel as TR
from corps import rot, X, Y, Z

G = H.G


def maille(nom, V, F, m, UV=None, lisse=True):
    import bpy
    me = bpy.data.meshes.new(nom)
    me.from_pydata(np.asarray(V).tolist(), [], [tuple(int(j) for j in q) for q in F])
    if UV is not None:
        u = me.uv_layers.new(name='u')
        li = np.zeros(len(me.loops), int)
        me.loops.foreach_get('vertex_index', li)
        u.data.foreach_set('uv', np.asarray(UV)[li].astype(np.float32).ravel())
    if lisse:
        me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool))
    me.materials.append(m)
    o = bpy.data.objects.new(nom, me)
    bpy.context.scene.collection.objects.link(o)
    return o


def gypse(im):
    """Du plâtre : mat, un peu translucide, la gaze en relief sous les dessins."""
    import bpy
    m = bpy.data.materials.new('platre')
    m.use_nodes = True
    N, L = m.node_tree.nodes, m.node_tree.links
    b = N['Principled BSDF']
    t = N.new('ShaderNodeTexImage')
    t.image = im
    L.new(t.outputs[0], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value, b.inputs['Specular IOR Level'].default_value = .93, .22
    b.inputs['Subsurface Weight'].default_value, b.inputs['Subsurface Scale'].default_value = .12, .012
    c, w, w2, g, a, bo = (N.new('ShaderNode' + k) for k in ('TexCoord', 'TexNoise', 'TexNoise', 'RGBToBW', 'Math', 'Bump'))
    L.new(c.outputs['Object'], w.inputs['Vector'])
    L.new(c.outputs['Object'], w2.inputs['Vector'])
    w.inputs['Scale'].default_value, w.inputs['Detail'].default_value = 260, 4
    w2.inputs['Scale'].default_value, w2.inputs['Detail'].default_value = 30, 5
    a.operation = 'ADD'
    L.new(w.outputs[0], a.inputs[0])
    L.new(w2.outputs[0], a.inputs[1])
    bo.inputs['Strength'].default_value, bo.inputs['Distance'].default_value = .55, .0016
    L.new(a.outputs[0], bo.inputs['Height'])
    L.new(bo.outputs[0], b.inputs['Normal'])
    return m


def blesser(v, qui):
    """La botte droite s'en va, le bas du pantalon est retroussé au-dessus du plâtre."""
    import bpy
    print('pièces', sorted(v.O))
    e = v.c.ech
    v.c.poser(G.droit(v.c))
    F, a = PL.tibia(v.c, qui)
    ref = {}
    for n in list(v.O):
        V = v.liens[n][0]
        b = n.split('.')[0]
        if b == 'tee-ourlet' and abs(V[:, 0].mean()) > .12:                    # un anneau détaché de la manche
            bpy.data.objects.remove(v.O.pop(n))
            continue
        if b in ('corps', 'oeil', 'pantalon', 'cape', 'tee', 'gilet', 'fermail'):
            continue
        if V[:, 2].max() < .60 and V[:, 0].mean() < -.02:
            o = v.O.pop(n)
            bpy.data.objects.remove(o)
            print('  retiré', n)
    V, W = v.liens['tee']                                                      # un lambeau de poignet cousu au tronc : ce qui est au tronc, sous l'aisselle, reste sous le gilet
    br = [i for i, n in enumerate(v.c.os) if n.startswith(('upperarm', 'lowerarm', 'wrist', 'finger', 'metacarpal'))]
    g = np.abs(v.liens['gilet'][0][:, 0]).max()
    k = (np.asarray(W[:, br].sum(1)).ravel() < .75) & (V[:, 2] < v.c.T['upperarm01.R'][2] - .15) & (np.abs(V[:, 0]) > g - .022)
    V = V.copy()
    V[k, 0] = np.sign(V[k, 0]) * (g - .09)
    v.liens['tee'] = V, W
    print('lambeaux rentrés', int(k.sum()))
    return ref


def dans_le_platre(v, qui):
    """Le pantalon entre dans le plâtre : tout ce qui est plus bas que son bord se serre autour de la jambe ; juste au-dessus, un revers roulé."""
    o = v.O.get('pantalon')
    q = np.zeros(len(o.data.vertices) * 3, np.float32)
    o.data.vertices.foreach_get('co', q)
    q = q.reshape(-1, 3).astype(float)
    F, a = PL.tibia(v.c, qui)
    e = v.c.ech
    p = (q - a) @ F * e                                                        # le repère du plâtre, en mètres
    W = v.liens['pantalon'][1]
    gauche = [i for i, n in enumerate(v.c.os) if n.endswith('.L')]
    m = (np.asarray(W[:, gauche].sum(1)).ravel() < .5) & (np.abs(p[:, 0]) < .20) & (np.abs(p[:, 1]) < .20) & (p[:, 2] < .42) & (p[:, 2] > -.2)
    haut = .318
    r = np.hypot(p[:, 0], p[:, 1] - .004)
    k = np.clip((haut + .055 - p[:, 2]) / .055, 0, 1)
    k = k * k * (3 - 2 * k)
    cible = np.where(p[:, 2] < haut, .056, .064)
    f = 1 - k * np.clip(1 - cible / np.maximum(r, 1e-4), 0, 1)
    p[m, 0] *= f[m]
    p[m, 1] = .004 + (p[m, 1] - .004) * f[m]
    q[m] = (p[m] / e) @ F.T + a
    o.data.vertices.foreach_set('co', q.astype(np.float32).ravel())
    o.data.update()
    return F, a


def bras_devant(v):
    """Le gilet et la ceinture passent derrière l'avant-bras, jamais au travers."""
    T, e = v.c.T, v.c.ech
    print('pièces', sorted(v.O))
    for n, o in v.O.items():
        if not n.startswith(('gilet', 'ceinture', 'boucle', 'tee')):
            continue
        q = np.zeros(len(o.data.vertices) * 3, np.float32)
        o.data.vertices.foreach_get('co', q)
        q = q.reshape(-1, 3).astype(float)
        W = v.liens[n][1]
        br = [i for i, k in enumerate(v.c.os) if k.startswith(('upperarm', 'lowerarm', 'wrist', 'finger', 'metacarpal'))]
        libre = np.asarray(W[:, br].sum(1)).ravel() < .5
        for c, s in (('R', 1), ('L', -1)):
            a, b = T[f'lowerarm01.{c}'], T[f'wrist.{c}']
            t = np.clip((q - a) @ (b - a) / ((b - a) @ (b - a)), 0, 1)
            d = q - a - t[:, None] * (b - a)
            r = (.058 - .020 * t) / e
            k = libre & (np.hypot(d[:, 0], d[:, 1]) < r)
            q[k, 0] += s * (r[k] - s * d[k, 0]).clip(0)                         # vers le corps
            if k.any():
                print('  écartés', n, c, int(k.sum()))
        o.data.vertices.foreach_set('co', q.astype(np.float32).ravel())
        o.data.update()


def repere_bequille(qui):
    """Où est la béquille, d'après le dernier geste calculé, en mètres : le bout, puis ses axes."""
    jeu, *g = H.BEQUILLE[qui][-1]
    ax = np.array([g[3], -g[5], g[4]])
    ax /= np.linalg.norm(ax)
    bout = np.array([g[0], -g[2], g[1]]) - ax * FO.POIGNEE * PL.ECHELLE[qui]
    arr = Y - (Y @ ax) * ax
    arr /= np.linalg.norm(arr)
    return bout, np.stack([np.cross(arr, ax), arr, ax], 1), jeu


def draper(v, qui, geste, t):
    """La cape retombe : elle suit la personne jusqu'à sa posture, la béquille vient se glisser dessous, puis tout se pose."""
    from etoffe import tomber
    from isaure_vive import ailleurs
    entree, repos = 26, 80
    M1 = v.matrices(geste, t)
    bout, B, _ = repere_bequille(qui)
    Ms = [v.entre(M1, G.lisse(i / (entree - 1))) for i in range(entree)] + [M1] * repos
    OP, ON = G.obstacles(v, Ms, 'debout')
    e = v.c.ech
    P_, N_ = [], []
    for nom, mt, W, Fw in FO.bequille(PL.ECHELLE[qui], 90):
        if mt == 'bois' or nom == 'coussin':
            n = np.zeros_like(W)
            for q in Fw:
                if len(q) == 4:
                    k = np.cross(W[q[2]] - W[q[0]], W[q[3]] - W[q[1]])
                    for j in q:
                        n[j] += k
            P_.append(W)
            N_.append(n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12))
    P_, N_ = (np.concatenate(P_) @ B.T + bout) / e + [0, 0, v.sol], np.concatenate(N_) @ B.T
    f = [np.array([0, -.40 * (1 - G.lisse(min(1, i / (entree + 6)))), 0]) for i in range(len(Ms))]
    OP = np.concatenate([OP, np.array([P_ + q for q in f])], 1)
    ON = np.concatenate([ON, np.broadcast_to(N_, (len(Ms), *N_.shape))], 1)
    n = 'cape'
    V, W = v.liens[n]
    F = [list(p.vertices) for p in v.O[n].data.polygons]
    A = np.stack([G.suivre(V, W, ailleurs(M_, v.M0)) for M_ in Ms])
    T = v.D['T:' + n]
    z = V[T > .3][:, 2].min()
    bas = np.clip((z - V[:, 2]) / (z - V[:, 2].min()), 0, 1)                   # du côté de la béquille, le pan est rejeté derrière l'épaule : on voit la main
    dr = np.clip((-V[:, 0] - .02) / .12, 0, 1) * np.clip(bas / .45, 0, 1)
    for i in range(len(Ms)):
        A[i] += (dr * G.lisse(min(1, i / entree)))[:, None] * np.array([.110, .250, 0]) / e
    R = tomber(V, F, A, T, (OP, ON), 1 / 15, vent=(0, 0, 0), air=1.6, jeu=.014, pli=.22, large=.03 + .32 * np.clip((z - V[:, 2]) / (z - V[:, 2].min()), 0, 1))
    v.jeu[geste] = {n: np.stack([R[-1]] * 2)}


FOND = (.0036, .0052, .0070)                                                   # le fond des écrans, #090C10 après la courbe du rendu


def lumieres():
    """Fond sombre, une lampe chaude de trois quarts, un ciel froid derrière : la même lumière que la carte du Profil."""
    import bpy
    w = bpy.data.worlds.new('nuit')
    bpy.context.scene.world = w
    w.use_nodes = True
    N, L = w.node_tree.nodes, w.node_tree.links
    f = N['Background']
    f.inputs[0].default_value, f.inputs[1].default_value = (.20, .30, .38, 1), .22
    f2, lp, mx = N.new('ShaderNodeBackground'), N.new('ShaderNodeLightPath'), N.new('ShaderNodeMixShader')      # ce que l'on voit au fond : la nuit de l'application, plus claire derrière la personne
    tc, gr, ma, ra = N.new('ShaderNodeTexCoord'), N.new('ShaderNodeTexGradient'), N.new('ShaderNodeMapping'), N.new('ShaderNodeValToRGB')
    gr.gradient_type = 'SPHERICAL'
    ma.inputs['Location'].default_value, ma.inputs['Scale'].default_value = (-.95, -1.0, 0), (1.9, 1.75, 0)
    L.new(tc.outputs['Window'], ma.inputs[0])
    L.new(ma.outputs[0], gr.inputs[0])
    L.new(gr.outputs[1], ra.inputs[0])
    ra.color_ramp.elements[0].color, ra.color_ramp.elements[1].color = (*FOND, 1), (.028, .050, .058, 1)
    L.new(ra.outputs[0], f2.inputs[0])
    L.new(lp.outputs['Is Camera Ray'], mx.inputs[0])
    L.new(f.outputs[0], mx.inputs[1])
    L.new(f2.outputs[0], mx.inputs[2])
    L.new(mx.outputs[0], N['World Output'].inputs[0])
    for nom, ou, vers, t, w_, col in (('cle', (2.1, -3.0, 3.1), (0, 0, .95), 1.6, 235, (1, .86, .70)), ('fond', (-2.4, 2.6, 2.7), (0, 0, 1.1), 1.4, 165, (.62, .84, 1.)), ('fond2', (2.6, 2.2, 1.7), (0, 0, 1.0), 1.0, 90, (1., .80, .58)), ('sol', (-2.2, -2.4, .9), (0, 0, .6), 2.0, 130, (.92, .92, 1.)), ('regard', (-.55, -3.3, 2.15), (0, 0, 1.55), .42, 26, (1., .95, .88))):      # la dernière est petite et proche : elle met un éclat dans chaque œil, et éclaire la main du côté de l'ombre
        d = bpy.data.lights.new(nom, 'AREA')
        d.size, d.energy, d.color = t, w_, col
        o = bpy.data.objects.new(nom, d)
        o.location = ou
        from mathutils import Vector
        o.rotation_euler = (Vector(vers) - Vector(ou)).to_track_quat('-Z', 'Y').to_euler()
        bpy.context.scene.collection.objects.link(o)


def camera(pos, vers, large, l, h, focale=70):
    import bpy
    from mathutils import Vector
    k = bpy.data.cameras.new('c')
    k.lens = focale
    k.sensor_fit = 'HORIZONTAL'
    o = bpy.data.objects.new('c', k)
    o.location = pos
    o.rotation_euler = (Vector(vers) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
    d = (Vector(vers) - Vector(pos)).length
    k.lens = k.sensor_width * d / large
    bpy.context.scene.collection.objects.link(o)
    bpy.context.scene.camera = o


def rendre(qui, l=600, h=800, spp=24, t=.02, tour=0., sortie='p.png', vue='tout', geste='bequille', regard=0., masque=0, coupe='court'):
    import bpy
    import equipement as Q
    import corps_passeur as P
    from communs import reglages_rendu
    G.TAILLE[qui] = H.TAILLE[qui]
    v = G.Vivant(qui)
    e = v.c.ech
    H.MONDE[qui] = e, v.sol
    v.c.poser(G.droit(v.c))
    LB, TB = TR.etat(v.c)
    M.preparer(H, v, LB[H.PRIS], TB[H.PRIS])

    def pose(c, t, al, qui):                                                   # la même posture, la tête tournée vers celui qui regarde
        p = PL.LISTE[geste][0](c, t, al, qui)
        p['tete'] = rot(Z, regard) @ np.asarray(p['tete'])
        c.poser(p)
        return p
    G.GESTES['bequille'] = pose
    blesser(v, qui)
    draper(v, qui, 'bequille', t)
    v.poser('bequille', t)
    # le sol de la personne est à v.sol : la posture vient de s'y poser ; on lit la jambe et la main telles qu'elles sont
    bras_devant(v)
    F, a = dans_le_platre(v, qui)
    d = np.array([0, 0, v.sol])
    R = bpy.data.objects.new('racine', None)
    R.scale, R.rotation_euler = [e] * 3, (0, 0, math.radians(tour))
    bpy.context.scene.collection.objects.link(R)
    for o in list(v.O.values()) + v.tetes:
        o.parent = R
    f_im = os.path.join(TR.dossier('platre.png'))
    FO.image(2048).save(f_im)
    V, Fa, U = FO.moulage(160, 220)
    o = maille('platre', ((V / e) @ F.T + a - d).tolist(), Fa, gypse(bpy.data.images.load(f_im)), U)
    o.parent = R
    peau = v.O['corps'].data.materials[0]
    for i, (x, y, z, r, lg) in enumerate(FO.ORTEILS):
        s = np.linspace(0, 1, 22)
        k = .0 + np.sqrt(np.clip(1 - np.clip((s - .72) / .28, 0, 1) ** 2, .02, 1))
        bosse = 1 + .10 * np.sin(s * 9)
        pts = np.c_[np.full(22, x), -(y - lg * 1.6 + s * lg * 2.4), z + .004 * np.sin(s * 3)]
        W, Fw = FO.balayer(pts, np.c_[r * k * bosse, r * .92 * k * bosse], coins=6, puiss=2.2)
        o = maille(f'orteil{i}', ((W / e) @ F.T + a - d).tolist(), Fw, peau)
        o.parent = R
    # le bas du pantalon, roulé deux fois au-dessus du plâtre
    prof = FO.lisse([(0, .066, .300), (.12, .090, .300), (.30, .1005, .309), (.42, .1015, .322), (.52, .0975, .330), (.60, .1010, .338), (.75, .0995, .352), (.90, .088, .362), (1, .062, .356)], 40)
    th = np.linspace(0, math.tau, 181)
    W = np.array([[((q[1] + .0022 * math.sin(7 * b + 9 * q[0]) + .0016 * math.sin(17 * b)) * .96 * math.sin(b), (q[1] + .0020 * math.sin(6 * b)) * 1.05 * math.cos(b) + .004, q[2] + .0045 * math.sin(2 * b + 1) + .0020 * math.sin(5 * b)) for b in th] for q in prof]).reshape(-1, 3)
    Fw = [(i * 181 + j, (i + 1) * 181 + j, (i + 1) * 181 + j + 1, i * 181 + j + 1) for i in range(39) for j in range(180)]
    o = maille('revers', ((W / e) @ F.T + a - d).tolist(), Fw, v.O['pantalon'].data.materials[0])
    o.parent = R
    # la béquille : son repère, laissé par le geste
    k = PL.ECHELLE[qui]
    bout, B, jeu = repere_bequille(qui)
    m = dict(bois=Q.bois((.235, .140, .066), 'bequille', .55), sombre=P.cuir((.040, .026, .017), 'embout', .6), cuir=P.cuir((.150, .072, .032), 'poignee', .45), peau=P.etoffe((.42, .34, .23), 'mouton', .95, 260, .25, None, .8, .012),
             corde=Q.matiere((.40, .31, .19), 'corde2', .92, grain=(210, .8, .004), var=.35), cheville=Q.bois((.12, .065, .030), 'cheville', .5))
    for nom, mt, W, Fw in FO.bequille(k, 60):
        o = maille(nom, ((W @ B.T + bout) / e).tolist(), Fw, m[mt])
        o.parent = R
        o.modifiers.new('b', 'SUBSURF').render_levels = 1
    print('béquille : bout à', (bout * 1000).round(1), 'mm, jeu sous le bras', round(jeu * 1000, 1), 'mm')
    sol = bpy.data.meshes.new('sol')
    sol.from_pydata([(-6, -6, 0), (6, -6, 0), (6, 6, 0), (-6, 6, 0)], [], [(0, 1, 2, 3)])
    ms = bpy.data.materials.new('sol')
    ms.use_nodes = True
    ms.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.030, .036, .036, 1)
    ms.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .75
    N, L = ms.node_tree.nodes, ms.node_tree.links                              # un rond de terre éclairé, qui s'efface : pas d'horizon
    ge, ln, mr, tr, mx = N.new('ShaderNodeNewGeometry'), N.new('ShaderNodeVectorMath'), N.new('ShaderNodeMapRange'), N.new('ShaderNodeBsdfTransparent'), N.new('ShaderNodeMixShader')
    ln.operation = 'LENGTH'
    L.new(ge.outputs['Position'], ln.inputs[0])
    L.new(ln.outputs['Value'], mr.inputs[0])
    mr.interpolation_type = 'SMOOTHERSTEP'
    mr.inputs[1].default_value, mr.inputs[2].default_value, mr.inputs[3].default_value, mr.inputs[4].default_value = .35, 1.25, 1, 0
    L.new(mr.outputs[0], mx.inputs[0])
    L.new(tr.outputs[0], mx.inputs[1])
    L.new(N['Principled BSDF'].outputs[0], mx.inputs[2])
    L.new(mx.outputs[0], N['Material Output'].inputs[0])
    sol.materials.append(ms)
    bpy.context.scene.collection.objects.link(bpy.data.objects.new('sol', sol))
    lumieres()
    H_ = H.TAILLE[qui]
    VUES = dict(tete=((-2.4, -1.5, 1.7), (0, 0, H_ - .15), .42), nuque=((-2.4, .5, 1.6), (0, .02, H_ - .15), .26), gauche=((1.6, -1.9, 1.3), (.24, -.05, 1.05), .55), tout=((0, -7.2, 1.25), (-.045, 0, H_ * .50), 1.50 * H_ / 1.70), pied=((-1.2, -2.6, .55), (-.13, -.12, .20), .62), main=((-1.4, -1.6, 1.1), (-.22, -.05, .82), .36), visage=((.3, -2.6, 1.6), (0, 0, H_ - .16), .55), dos=((-2.5, 6.0, 1.5), (0, 0, H_ * .5), 1.62), cote=((-7, -.6, 1.1), (0, 0, H_ * .5), 1.62), bras=((-2.0, -1.6, 1.5), (-.22, 0, 1.2), .62))
    if os.environ.get('SANS'):                                                  # pour chercher un défaut : sans une pièce
        for n in os.environ['SANS'].split(','):
            bpy.data.objects[n].hide_render = True
    import coupes
    coupes.reteindre()
    for cp in coupe.split(','):
        coupes.montrer(cp)
        for vu in vue.split(',') if masque < 2 else ():                         # masque=2 : les masques seuls
            p, c, lg = VUES[vu]
            camera(p, c, lg, l, h)
            sc = reglages_rendu(l, h, spp, rebonds=4)
            sc.render.filepath = sortie.replace('.png', f'-{cp}-{vu}.png')
            bpy.ops.render.render(write_still=True)
    if masque:
        camera(*VUES['tout'], l, h)
        sc = reglages_rendu(l, h, spp, rebonds=4)
    if masque:                                                                 # trois masques par coupe. teintes : la chemise (rouge), la cape (vert), son bord (bleu). peau : la peau (rouge), les cheveux (vert), les yeux (bleu). habits : le gilet (rouge), le pantalon (vert), les sourcils (bleu)
        def uni(nom, col):
            m = bpy.data.materials.new(nom)
            m.use_nodes = True
            e_ = m.node_tree.nodes.new('ShaderNodeEmission')
            e_.inputs[0].default_value = (*col, 1)
            m.node_tree.links.new(e_.outputs[0], m.node_tree.nodes['Material Output'].inputs[0])
            return m
        T_ = dict(noir=uni('noir', (0, 0, 0)), tee=uni('rouge', (1, 0, 0)), cape=uni('vert', (0, 1, 0)))
        T2 = dict(noir=T_['noir'], corps=T_['tee'], orteil=T_['tee'], cheveux=T_['cape'], oeil=uni('bleu', (0, 0, 1)))
        T4 = dict(noir=T_['noir'], gilet=T_['tee'], pantalon=T_['cape'], revers=T_['cape'], sourcil=T2['oeil'])
        from scipy.spatial import cKDTree                                      # le bord de la cape (bleu) : la même bande que dans l'image du jeu
        me = bpy.data.objects['cape'].data
        Vc = np.zeros(len(me.vertices) * 3, np.float32)
        me.vertices.foreach_get('co', Vc)
        Vc = Vc.reshape(-1, 3).astype(float)
        Fc = np.array([list(p.vertices)[:4] for p in me.polygons if len(p.vertices) == 4])
        la = me.attributes.new('lisiere', 'FLOAT', 'POINT')
        la.data.foreach_set('value', np.clip((H.LARGE - cKDTree(H.lisiere(Vc, Fc)).query(Vc)[0]) / .006 + .5, 0, 1).astype(np.float32))
        bo = uni('lisiere', (0, 1, 0))
        at, co = bo.node_tree.nodes.new('ShaderNodeAttribute'), bo.node_tree.nodes.new('ShaderNodeCombineColor')
        at.attribute_name, co.inputs[1].default_value = 'lisiere', 1
        bo.node_tree.links.new(at.outputs['Fac'], co.inputs[2])
        bo.node_tree.links.new(co.outputs[0], next(q for q in bo.node_tree.nodes if q.type == 'EMISSION').inputs[0])
        T_['cape'], T_['cape-ourlet'] = bo, uni('ourlet', (0, 1, 1))
        sc.world = None
        sc.view_settings.view_transform, sc.view_settings.look, sc.cycles.use_denoising, sc.cycles.samples, sc.cycles.use_adaptive_sampling = 'Raw', 'None', False, 32, False
        for quoi, T3 in (('teintes', T_), ('peau', T2), ('habits', T4)):
            for o in bpy.data.objects:
                if hasattr(o.data, 'materials'):
                    n = o.name.split('.')[0].split('~')[0].rstrip('0123456789')
                    n = n if n in T3 else 'sourcil' if n.startswith('sourcil') else n.split('-')[0]
                    o.data.materials.clear()
                    o.data.materials.append(T3.get(n, T3['noir']))
            if quoi == 'teintes':
                print('objets', sorted({o.name for o in bpy.data.objects}))
            for cp in coupe.split(','):
                coupes.montrer(cp)
                sc.render.filepath = sortie.replace('.png', f'-{cp}-{quoi}.png')
                bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    A = sys.argv[1:]
    k = dict(q.split('=') for q in A[1:])
    rendre(A[0], int(k.get('l', 600)), int(k.get('h', 800)), int(k.get('spp', 24)), float(k.get('t', .02)), float(k.get('tour', 0)), os.path.abspath(k.get('sortie', 'p.png')), k.get('vue', 'tout'), k.get('geste', 'bequille'), float(k.get('regard', 0)), int(k.get('masque', 0)), k.get('coupe', 'court'))
