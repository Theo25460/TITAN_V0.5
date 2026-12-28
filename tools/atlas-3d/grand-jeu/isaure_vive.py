"""Isaure assise au feu, vivante : le corps et les habits d'isaure_corps.py, animés.

Elle est cousue deux fois (la main sur le genou, la main levée) et la cape tombe une fois, tête droite. Pour chaque instant, chaque version suit le squelette,
puis on passe de l'une à l'autre : les plis changent de forme avec le geste.
usage : isaure_vive.py coudre | cape | essai [images] [spp]
"""
import json
import math
import os
import pickle
import sys
import time

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [ICI, os.path.join(ICI, '..')]
import numpy as np
import bpy
import bmesh
from mathutils import Matrix, Vector
from scipy.spatial import cKDTree
import isaure_corps as I
from isaure_corps import BRAISE, C, P, T, TRONC, X, Y, Z, rot, unit
from communs import travail

FICHIER = 'blend/isaure-vive.blend'
CAPE = os.environ.get('ISAURE_CAPE', 'isaure-cape.npz')                       # un autre nom pour essayer une coupe sans toucher à la bonne
OUVERT = 52                                                                  # degrés libres devant, sous le cou : la cape tient sur les épaules et encadre les bras
GARANCE = (.105, .016, .012)
TAU = math.tau


# ------------------------------------------------------------------ geste
def rampe(t, a, b):
    q = np.clip((t - a) / (b - a), 0, 1)
    return float(q * q * q * (q * (6 * q - 15) + 10))


def geste(t):
    """t de 0 à 1. Les yeux partent d'abord, puis la tête, le buste, et la main en dernier ; au retour, la main redescend avant que la tête ne se rebaisse."""
    leve = rampe(t, .27, .42) - rampe(t, .83, .985)
    oeil = rampe(t, .245, .30) - rampe(t, .82, .88)
    salue = rampe(t, .37, .53) - rampe(t, .74, .91)
    onde = math.sin(TAU * (t - .53) / .135) * (rampe(t, .50, .57) - rampe(t, .72, .80))
    pique = (.5 - .5 * math.cos(TAU * t / .125)) * (1 - rampe(t, .19, .25)) * .9
    souffle = math.sin(TAU * 2 * t)
    ferme = max(math.exp(-((t - k) / .013) ** 2) for k in (.262, .612, .845))       # elle cligne quand le regard change de cible
    return dict(leve=leve, oeil=oeil, salue=salue, onde=onde, pique=pique, souffle=souffle, ferme=ferme)


# ------------------------------------------------------------------ couture
def lots(c, u, k=6):
    """Les os qui portent chaque point u du corps : (indices, poids), bornés à k."""
    n, m = len(u), len(c.os)
    W = np.zeros((len(c.V), m), np.float32)
    for j, o in enumerate(c.os):
        for a, w in c.poids.get(o, ()):
            W[a, j] = w
    W = W[u]
    return W / np.maximum(W.sum(1, keepdims=True), 1e-9)


def groupes(o, c):
    """Les poids gardés par un vêtement taillé dans l'enveloppe du corps."""
    rang = {n: j for j, n in enumerate(c.os)}
    g = {q.index: rang[q.name] for q in o.vertex_groups if q.name in rang}
    W = np.zeros((len(o.data.vertices), len(c.os)), np.float32)
    for i, v in enumerate(o.data.vertices):
        for e in v.groups:
            if e.group in g:
                W[i, g[e.group]] = e.weight
    return W


def pts(o):
    V = np.zeros(len(o.data.vertices) * 3, np.float32)
    o.data.vertices.foreach_get('co', V)
    V = V.reshape(-1, 3)
    M = np.array(o.matrix_world)
    return V @ M[:3, :3].T + M[:3, 3]


def en_maille(o):
    """Une sangle, un lacet : la courbe devient un maillage, dans le repère du monde."""
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    q = bpy.data.objects.new(o.name, me)
    q.matrix_world = o.matrix_world
    bpy.context.scene.collection.objects.link(q)
    for f in me.polygons:
        f.use_smooth = True
    for k in list(o.keys()):
        q[k] = o[k]
    bpy.data.objects.remove(o)
    return q


def habillee(q):
    avant = set(bpy.data.objects)
    s = I.coudre(q, q)
    u = np.array(s.corps['idx'])
    Wc = lots(s.c, u)
    s.u = u
    nu = cKDTree(s.pose), Wc                                                  # le corps entier, avant que la peau couverte ne soit retirée
    P.chausser(s)
    I.tete(s, (.35, -4.2, .95) if q else BRAISE + [0, 0, .25])
    bpy.context.view_layer.update()
    S = []
    refs = {}
    for o in (s.pan, s.che, s.gil):
        W = groupes(o, s.c)
        vide = W.sum(1) < 1e-4
        if vide.any():
            d, j = cKDTree(pts(o)[~vide]).query(pts(o)[vide], 4)
            W[vide] = W[~vide][j].mean(1)
        refs[o.name] = (cKDTree(pts(o)), W / np.maximum(W.sum(1, keepdims=True), 1e-9))
    t_ = s.c.os.index('head')
    for o in sorted((o for o in bpy.data.objects if o not in avant and o.type in ('MESH', 'CURVE', 'CURVES')), key=lambda o: o.name):
        if o.hide_render:
            continue
        if o.type == 'CURVES':
            S.append((o, None, None))
            continue
        if o.type == 'CURVE':
            o = en_maille(o)
        V = pts(o)
        if o.name in refs:
            W = refs[o.name][1]
        elif o.get('tete'):
            W = np.zeros((len(V), len(s.c.os)), np.float32)
            W[:, t_] = 1
        else:
            base = nu
            if o.name.startswith(('lacet', 'oeillet', 'gilet')):
                base = refs[s.gil.name]
            elif o.name.startswith(('ceinture', 'boucle')):
                base = refs[s.gil.name]
            elif o.name.startswith('chemise'):
                base = refs[s.che.name]
            elif o.name.startswith('pantalon'):
                base = refs[s.pan.name]
            d, j = base[0].query(V, 6)
            w = 1 / (d + .002) ** 2
            W = np.einsum('vk,vkj->vj', w / w.sum(1, keepdims=True), base[1][j])
        o.matrix_world = Matrix()
        o.modifiers.active = None if not o.modifiers else o.modifiers[0]
        o.data.vertices.foreach_set('co', V.astype(np.float32).ravel())
        S.append((o, V, W))
    M = np.array([np.c_[s.c.L[k], s.c.T[k]] for k in s.c.os])
    return s, S, M


def ailleurs(M, M0):
    """Les déplacements des os entre deux postures : (os, 3, 4)."""
    R = np.einsum('kab,kcb->kac', M[:, :, :3], M0[:, :, :3])
    return np.concatenate([R, (M[:, :, 3] - np.einsum('kab,kb->ka', R, M0[:, :, 3]))[:, :, None]], 2)


def suivre(V, W, D):
    A = (np.asarray(W, np.float32) @ D.reshape(len(D), -1).astype(np.float32)).reshape(-1, 3, 4)
    return np.einsum('vab,vb->va', A[:, :, :3], V) + A[:, :, 3]


def autre():
    """La version à la main levée, mise de côté : elle se calcule en même temps que la première."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s, S1, M1 = habillee(1)
    np.savez(travail('isaure-levee.npz'), M1=M1, **{o.name: V for o, V, W in S1 if V is not None})


def coudre():
    import subprocess
    p = subprocess.Popen([sys.executable, os.path.abspath(__file__), 'autre'])
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s, S0, M0 = habillee(0)
    if p.wait():
        raise SystemExit('la version levée a échoué')
    B = dict(np.load(travail('isaure-levee.npz')))
    M1 = B.pop('M1')
    c = s.c
    d = dict(M0=M0, M1=M1)
    for o, V, W in S0:
        o['isaure'] = True
        if V is None:
            continue
        o['cle'] = o.name
        S_ = suivre(V, W, ailleurs(M1, M0))
        pareils = [k for k in B if k.split('.')[0] == o.name.split('.')[0] and len(B[k]) == len(V)]      # les ourlets ne sortent pas toujours dans le même ordre
        if pareils:
            V1 = B[min(pareils, key=lambda k: np.abs(B[k] - S_).mean())]
        else:
            print('une seule version :', o.name, len(V))
            V1 = S_
        d['A:' + o.name], d['B:' + o.name], d['W:' + o.name] = V, V1, W.astype(np.float16)
    # le clignement : ce que la paupière déplace, sur les points du visage et sur les cils
    dv = I.charger([(f'{I.U}eye-{k}-closure', 1.) for k in ('left', 'right')]).V - c.V
    dv = (dv - np.median(dv, 0)) @ c.L['head'].T
    u = np.array([o for o, *_ in S0 if o.name == 'corps'][0]['idx']) if False else s.u
    a = cKDTree(s.pose)
    q = a.query(d['A:corps'])[1]
    d['ferme'] = dv[u][q].astype(np.float32)
    for o, V, W in S0:
        if V is None and o.name.startswith('cils'):
            h = np.zeros(len(o.data.points) * 3, np.float32)
            o.data.attributes['position'].data.foreach_get('vector', h)
            h = h.reshape(-1, 6, 3)
            k = a.query(h[:, 0], 3)[1]
            d['cils'], d['cils-ferme'] = h, dv[u][k].mean(1).astype(np.float32)
    np.savez(travail('isaure-vive.npz'), **d)
    for o in list(bpy.data.objects):
        if not o.get('isaure'):
            bpy.data.objects.remove(o)
    bpy.ops.wm.save_as_mainfile(filepath=travail(FICHIER))


# ------------------------------------------------------------------ la personne, à l'instant t
class Isaure:
    def __init__(s, loc=(0, 0, 0), rot_=0, cape=True):
        avant = set(bpy.data.objects)
        f = travail(FICHIER)
        with bpy.data.libraries.load(f) as (a, b):
            b.objects = a.objects
        for o in b.objects:
            bpy.context.scene.collection.objects.link(o)
        s.d = dict(np.load(travail('isaure-vive.npz')))
        q = travail('isaure-corps.pickle')                                    # le corps au repos, déjà pesé
        if not os.path.exists(q) or os.path.getmtime(q) < os.path.getmtime(f):
            pickle.dump(I.charger(), open(q, 'wb'))
        s.c = pickle.load(open(q, 'rb'))
        s.objets = [o for o in bpy.data.objects if o not in avant]
        s.lies = [(o, s.d['A:' + o['cle']], s.d['B:' + o['cle']], s.d['W:' + o['cle']].astype(np.float32)) for o in s.objets if 'cle' in o]
        s.tetes = [o for o in s.objets if o.type == 'CURVES']
        s.it = s.c.os.index('head')
        s.tour = s.d['M1'][s.it, :, :3] @ s.d['M0'][s.it, :, :3].T
        s.cape = None
        s.t = 0
        q = travail(CAPE)
        if cape and os.path.exists(q):
            s._cape(dict(np.load(q)))
            s.coiffer()
        t_ = np.zeros((14 * 10, 3))
        from plumes import Peau, faces_grille
        from human import mat
        s.baton = Peau('tisonnier', t_, faces_grille(14, 10, True), mat('tisonnier', (.105, .072, .046), .9, bump=1, scale=30, var=.35))
        s.objets = [o for o in bpy.data.objects if o not in avant]
        s.e = bpy.data.objects.new('isaure', None)
        bpy.context.scene.collection.objects.link(s.e)
        for o in s.objets:
            o.parent = s.e
        s.e.location, s.e.rotation_euler = loc, (0, 0, math.radians(rot_))
        s.poser(0)

    def os(s):
        return np.array([np.c_[s.c.L[k], s.c.T[k]] for k in s.c.os])

    def _cape(s, k):
        n = int(k['cols'])
        F = np.where((k['F'] < n) & (k['F'] >= n // 2), n - 1 - k['F'], k['F'])      # la couture du dessus est soudée : aucun jour entre les deux moitiés
        o = I.maille('cape', k['V'], [list(dict.fromkeys(map(int, f))) for f in F if len(set(f)) > 2], P.laine('cape', (-.05, .30, .75)))
        for q in o.data.materials[0].node_tree.nodes:                            # un drap fin : la trame ne se lit que de tout près
            if q.type == 'TEX_WAVE':
                q.inputs['Scale'].default_value = 260
        o.data.materials[0].node_tree.nodes['couleur'].outputs[0].default_value = (*GARANCE, 1)
        o.data.shade_smooth()
        o['cols'], o['rangs'], o['cou'] = int(k['cols']), int(k['rangs']), int(k['cou'])
        e = o.modifiers.new('ep', 'SOLIDIFY')
        e.thickness, e.offset = .0046, 0
        I.subdiv(o, 1)
        s.cape, s.capeV, s.capeW, s.capeM = o, k['V'], k['W'].astype(np.float32), k['M']

    def degage(s, Q, jeu=.017, tours=9):
        """La cape reste toujours dehors : ce que le dos ou l'épaule traverserait ressort, puis le drap se relisse."""
        S = []
        for o, *_ in s.lies:
            if o['cle'].split('.')[0] in ('tee', 'pantalon', 'gilet', 'ceinture'):
                me = o.data
                V, N = np.zeros(len(me.vertices) * 3, np.float32), np.zeros(len(me.vertices) * 3, np.float32)
                me.vertices.foreach_get('co', V)
                me.vertices.foreach_get('normal', N)
                S.append(np.c_[V.reshape(-1, 3), N.reshape(-1, 3)])
        S = np.concatenate(S)
        ar = cKDTree(S[:, :3])
        n, r = s.cape['cols'], s.cape['rangs']
        bas = np.repeat(np.arange(r), n) > s.cape['cou']
        ctr = s.c.T['spine03']
        for k in range(tours):
            d, j = ar.query(Q, 5, distance_upper_bound=.16)
            ok = np.isfinite(d[:, 0]) & bas
            j = np.where(np.isfinite(d), j, j[:, :1])[ok]
            p, m = S[j, :3].mean(1), S[j, 3:].mean(1)
            m /= np.linalg.norm(m, axis=1, keepdims=True) + 1e-9
            e = ((Q[ok] - p) * m).sum(1)
            dos = m[:, 1] > np.where((p[:, 2] > s.c.T['spine03'][2]) | (np.abs(p[:, 0] - ctr[0]) > .20), -.92, -.35)                                             # devant, la cape est ouverte : rien à y pousser
            pousse = np.where(dos & (e < jeu), jeu - e, 0)[:, None] * m
            Q[ok] += pousse
            if k < tours - 1:
                G = Q.reshape(r, n, 3)
                D = np.zeros((len(Q), 1))
                D[ok] = np.linalg.norm(pousse, axis=1, keepdims=True) > 1e-4
                D = D.reshape(r, n, 1)
                D[1:-1, 1:-1] = np.maximum.reduce([D[1:-1, 1:-1], D[:-2, 1:-1], D[2:, 1:-1], D[1:-1, :-2], D[1:-1, 2:]])
                H = G.copy()
                H[1:-1, 1:-1] = (G[:-2, 1:-1] + G[2:, 1:-1] + G[1:-1, :-2] + G[1:-1, 2:]) / 4
                Q = (G + (H - G) * D * .6).reshape(-1, 3)
        return Q

    def coiffer(s):
        """Sous la capuche, les cheveux restent dessous : une mèche qui sortirait du drap est ramenée à l'intérieur."""
        f = travail(CAPE.replace('cape', 'coiffe'))                                       # un million de rayons : une fois suffit par cape
        if os.path.exists(f) and os.path.getmtime(f) > os.path.getmtime(travail(CAPE)):
            d = np.load(f)
            for o in s.tetes:
                if o.name.startswith('cheveux'):
                    o.data.attributes['position'].data.foreach_set('vector', d['h'])
                    o.data.attributes['radius'].data.foreach_set('value', d['z'])
            return
        M = s.capeM[s.it]
        n, r, cou = s.cape['cols'], s.cape['rangs'], s.cape['cou']
        V = s.capeV.reshape(r, n, 3)[:cou + 9].reshape(-1, 3)
        F = [[i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j] for i in range(cou + 8) for j in range(n - 1)]
        from mathutils.bvhtree import BVHTree
        ar = BVHTree.FromPolygons([tuple(v) for v in V], F)
        c = M[:, 3] + M[:, :3] @ np.array([0, -.015, .055])
        A0 = s.d['M0'][s.it]
        for o in s.tetes:
            if not o.name.startswith('cheveux'):
                continue
            a = o.data.attributes['position'].data
            h = np.zeros(len(a) * 3, np.float32)
            a.foreach_get('vector', h)
            Q = ((h.reshape(-1, 3) - A0[:, 3]) @ A0[:, :3]) @ M[:, :3].T + M[:, 3]
            m_ = Q.reshape(-1, len(Q) // len(o.data.curves), 3)
            ra = o.data.attributes['radius'].data                             # ce que la capuche cache tout à fait ne dépasse jamais dans la nuque
            z = np.zeros(len(ra), np.float32)
            ra.foreach_get('value', z)
            z = z.reshape(m_.shape[:2])
            z[(m_[:, -1, 1] > c[1] + .012) & (m_[:, 0, 1] > c[1] - .005)] = 0
            ra.foreach_set('value', z.ravel())
            for i in range(len(Q)):
                o_ = c.copy()
                o_[2] = min(c[2], Q[i, 2] + .02)
                d = Q[i] - o_
                l = np.linalg.norm(d)
                if l < .05:
                    continue
                t = ar.ray_cast(Vector(o_), Vector(d / l), l + .011)
                if t[0] is not None:
                    Q[i] = o_ + d / l * max(.03, t[3] - .011 - .004 * (i % 7) / 7)
            h = ((Q - M[:, 3]) @ M[:, :3]) @ A0[:, :3].T + A0[:, 3]
            a.foreach_set('vector', h.astype(np.float32).ravel())
            np.savez(f, h=h.astype(np.float32).ravel(), z=z.ravel())

    def poser(s, t, g=None):
        g = g or geste(t)
        s.g, s.t = g, t
        _, s.bout = I.posture(s.c, g['leve'], g['salue'], g['onde'], g['pique'], g['souffle'])
        M = s.os()
        D0, D1 = ailleurs(M, s.d['M0']), ailleurs(M, s.d['M1'])
        q = g['salue']
        for o, A_, B_, W in s.lies:
            k = g['oeil'] if o.name.startswith('oeil') else q
            if o['cle'] == 'corps' and g['ferme'] > .01:
                f = s.d['ferme'] * g['ferme']
                A_ = A_ + f
                B_ = B_ + f @ s.tour.T
            Q = suivre(A_, W, D0) * (1 - k) + suivre(B_, W, D1) * k
            o.data.vertices.foreach_set('co', Q.astype(np.float32).ravel())
            o.data.update()
        R = np.eye(4)
        R[:3] = D0[s.it]
        for o in s.tetes:
            o.matrix_local = Matrix(R.tolist())
            if o.name.startswith('cils'):
                H = s.d['cils'] + (s.d['cils-ferme'] * g['ferme'])[:, None]
                o.data.attributes['position'].data.foreach_set('vector', H.astype(np.float32).ravel())
                o.data.update_tag()
        if s.cape:
            Q = s.degage(suivre(s.capeV, s.capeW, ailleurs(M, s.capeM)))
            s.cape.data.vertices.foreach_set('co', Q.astype(np.float32).ravel())
            s.cape.data.update()
        h = I.poignee(s.c)
        d = s.bout - h
        L = np.linalg.norm(d)
        d /= L
        from plumes import tuyau
        v = np.linspace(-.26, L, 14)[:, None]
        s.baton.poser(tuyau(h + d * v + np.array([0, 0, .010]) * np.sin(v * 5), np.interp(v[:, 0], [-.26, L], [.0135, .008]) * (1 + .12 * np.sin(v[:, 0] * 31)), 10))
        return s


# ------------------------------------------------------------------ la cape
def tailler_cape(longueur=.80, images=130, cotes=.90, ouvert=OUVERT, evase=.13, salue=0):
    """La cape tombe une fois, tête droite et mains sur les genoux ; elle passe derrière le tronc et se pose sur l'herbe."""
    import equipement as E
    from human import cyl
    longueur, images, sal = float(longueur), int(images), float(salue)          # salue=1 : pour une image fixe, la cape tombe avec le bras déjà levé
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = Isaure(cape=False)
    g = dict(leve=1, oeil=1, salue=sal, onde=0, pique=0, souffle=0, ferme=0)
    s.poser(0, g)
    p = {}
    droite = I.posture(s.c, 1, sal)[0]
    droite['tete'] = rot(X, 4)
    s.c.poser(droite)
    D0, D1 = ailleurs(s.os(), s.d['M0']), ailleurs(s.os(), s.d['M1'])
    suit = lambda A_, B_, W_: suivre(A_, W_, D0) * (1 - sal) + suivre(B_, W_, D1) * sal
    for o, A_, B_, W in s.lies:
        o.data.vertices.foreach_set('co', suit(A_, B_, W).astype(np.float32).ravel())
        o.data.update()
    par = {o['cle'].split('.')[0]: o for o, *_ in s.lies}
    s.corps, s.che, s.pan, s.gil = (par[k] for k in ('corps', 'tee', 'pantalon', 'gilet'))
    corps, W = next((suit(A_, B_, W), W) for o, A_, B_, W in s.lies if o is s.corps)
    if True:                                                                      # les avant-bras passent devant la cape : le tissu ne les heurte pas
        av = [i for i, k in enumerate(s.c.os) if k.startswith(('lowerarm', 'wrist', 'finger', 'metacarpal'))]
        for o, A_, B_, W_ in s.lies:
            if o in (s.corps, s.che):
                n = np.array(W_[:, av].sum(1) < .4)
                q = I.maille('sans-bras', pts(o), [list(f.vertices) for f in o.data.polygons if n[list(f.vertices)].all()], P.matiere((.1, .1, .1), 'obs'))
                q.hide_render = True
                bm = bmesh.new()                                               # refermé au coude : un volume ouvert disparaît du calcul des chocs
                bm.from_mesh(q.data)
                bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=0)
                bm.to_mesh(q.data)
                bm.free()
                if o is s.corps:
                    s.corps = q
                else:
                    s.che = q
    s.pose = np.concatenate([suit(A_, B_, W_) for o, A_, B_, W_ in s.lies])
    s.aide = 'aucune'
    # des volumes d'essai : le sol, le tronc, le gilet et le crâne coiffé
    m = P.matiere((.1, .1, .1), 'obs')
    sol = I.maille('sol', np.array([[-1.6, -1.6, .012], [1.6, -1.6, .012], [1.6, 1.6, .012], [-1.6, 1.6, .012], [-1.6, -1.6, -.08], [1.6, -1.6, -.08], [1.6, 1.6, -.08], [-1.6, 1.6, -.08]]),
                   [[0, 1, 2, 3], [7, 6, 5, 4], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]], m)
    tr = cyl('obs', (0, .04, .20), TRONC, 1.7, m, seg=40)
    tr.rotation_euler = (0, math.radians(90), 0)
    bpy.context.view_layer.update()
    ob = []
    for o in (tr, s.gil):
        q = o.copy()
        q.data = o.data.copy()
        bpy.context.scene.collection.objects.link(q)
        P.fige(q)
        ob.append(q)
    te = np.array(s.c.point('head', s.c.V[s.c.grp['body']][s.c.V[s.c.grp['body']][:, 2].argmax()]))
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=20, location=(s.c.T['head'][0], s.c.T['head'][1] + .012, te[2] - .104))
    cr = bpy.context.object
    cr.scale = (.098, .122, .124)
    bpy.ops.object.transform_apply(scale=True, location=True, rotation=True)
    s.pose = np.r_[s.pose, pts(cr)]
    o = E.cape(s, longueur, [*ob, sol, cr], graine=4, images=images, ouvert=60, evase=float(evase), cotes=float(cotes), cols=132, vent=(.05, .35, 0), force=0, ouvert_bas=float(ouvert))      # les côtés s'arrêtent au-dessus du tronc : posés dessus, ils faisaient deux ailes raides
    V = pts(o)
    # les os qui portent la cape : le buste et les épaules, la tête pour la capuche ; le bas ne suit presque pas
    Wb = np.concatenate([W])
    utile = np.array([not k.startswith(('lowerarm', 'wrist', 'finger', 'metacarpal', 'upperleg', 'lowerleg', 'foot', 'toe', 'head', 'eye', 'jaw', 'tongue', 'oris', 'levator', 'special', 'orbicularis', 'risorius', 'temporalis', 'oculi')) for k in s.c.os])
    Wb = W * utile
    b = Wb.sum(1) > .6
    d, j = cKDTree(corps[b]).query(V, 90)
    w = np.exp(-(d - d[:, :1]) / .05)
    Wc = np.einsum('vk,vkj->vj', w / w.sum(1, keepdims=True), Wb[b][j])
    Wc /= Wc.sum(1, keepdims=True)
    n, r = o['cols'], o['rangs']
    F = np.array([list(f.vertices) for f in o.data.polygons])
    for _ in range(25):                                                       # lissés le long du drap : jamais une cassure
        G = Wc.reshape(r, n, -1)
        H = G.copy()
        H[1:-1] = (G[:-2] + 2 * G[1:-1] + G[2:]) / 4
        G = H.copy()
        G[:, 1:-1] = (H[:, :-2] + 2 * H[:, 1:-1] + H[:, 2:]) / 4
        Wc = G.reshape(r * n, -1)
    zc = s.c.T['neck01'][2]
    i = np.repeat(np.arange(r), n)
    k = np.clip((o['cou'] + 1 - i) / 5., 0, 1)[:, None]
    k = k * k * (3 - 2 * k)
    H = np.zeros_like(Wc)
    H[:, s.it] = 1
    Wc = Wc * (1 - k) + H * k
    fixe = np.clip((.62 - V[:, 2]) / .24, 0, 1)[:, None]                       # ce qui repose sur le tronc et sur l'herbe reste où il est
    racine = np.zeros_like(Wc)
    racine[:, s.c.os.index('root')] = 1
    Wc = Wc * (1 - fixe) + racine * fixe
    np.savez(travail(CAPE), V=V, F=F, W=Wc.astype(np.float16), M=s.os(), cols=n, rangs=r, cou=o['cou'])


def essai(n=2, spp=14, ts=None, vues=((.5, -3.6, .45),), nom='vive'):
    from communs import reglages_rendu, rendre
    from scene import cam
    from human import cyl
    bpy.ops.wm.read_factory_settings(use_empty=True)
    o = Isaure()
    I.scene_neutre()
    tr = cyl('tronc', (0, .04, .20), TRONC, 1.7, P.matiere((.12, .085, .06), 'tronc', .9), seg=40)
    tr.rotation_euler = (0, math.radians(90), 0)
    bpy.ops.mesh.primitive_plane_add(size=8)
    k = np.array([0, -.1, .68])
    I.aire(k + [-1.6, -2.2, 1.4], k, 110, (1, .86, .70), .8)
    I.aire(k + [2.0, 1.4, 1.2], k, 110, (.62, .80, 1), .7)
    reglages_rendu(520, 680, spp)
    bpy.context.scene.render.use_persistent_data = True
    for i, t in enumerate(ts or [j / n for j in range(n)]):
        o.poser(t)
        for j, q in enumerate(vues):
            m = o.c.T['head'] + np.array([0, -.03, .045]) if nom == 'gros' else k
            cam(tuple(m + q), tuple(m), 80 if nom == 'gros' else 52, (520, 680))
            rendre(travail(f'isa{CAPE[11:-4]}-{nom}-{i}{j}.png'))


if __name__ == '__main__':
    a = sys.argv[1:]
    t0 = time.time()
    dict(coudre=coudre, autre=autre, cape=tailler_cape, essai=lambda *q: essai(*map(int, q)), instants=lambda *q: essai(ts=[float(k) for k in q]), gros=lambda *q: essai(spp=16, ts=[float(t) for t in q], vues=((.12, -1.7, .05),), nom='gros'), tour=lambda t='.65': essai(spp=10, ts=[float(t)], vues=((.5, -3.6, .45), (-2.6, -2.5, .5)), nom='tour'))[a[0]](*a[1:])
    print(a[0], round(time.time() - t0, 1), 's', flush=True)
