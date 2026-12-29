"""Six habitants de plus pour le village vu de haut : Ruben le guetteur, Solène la guérisseuse, Basile l'aubergiste, Thaïs la forgeronne, Cyprien le marchand, Maïa la musicienne. Et Nine, sept ans.

Cousus avec les mêmes outils que ceux de gens.py : corps MakeHuman (CC0), étoffes simulées, visages et cheveux écrits par le code.
usage : gens_neufs.py ruben | solene | basile | thais | cyprien | maia | nine        puis gens.py essai [spp] nom…
"""
import math
import sys
import time

import numpy as np
import bpy
import mathutils
from scipy.ndimage import gaussian_filter
import gens as G
from gens import A, C, I, P, T, X, Y, Z, unit, tube


def tons(s, *_):
    G.cuirs_(s)


def chute(s, haut_de_jupe=False):
    G.tombe(s)


def paume_de(ton):
    return tuple(.42 * np.array(ton) + .58 * np.array((.36, .185, .125)))


def vetu(c, sens, ton, pantalon, chemise, manche, long=-.040, bras=.28):
    """La chemise et le pantalon de G.base, avec des paumes plus claires que le dos de la main."""
    vraie = I.peau
    I.peau = lambda t: vraie(t, paume=paume_de(t))
    try:
        return G.base(c, G.aplomb(c, bras, sens), ton, pantalon, chemise, manche, long)
    finally:
        I.peau = vraie


def drap(s, col, ourlet=(.060, .032, .018)):
    s.peausserie, s.ganse = P.etoffe(col, 'gilet', .94, 1200, .26, None, .30, .011), P.cuir(ourlet, 'ganse', .55, .6)
    s.gil = I.gilet(s, s.peausserie, s.ganse)


def couper_bas(o, z):
    """Un ourlet droit : ce qui pend sous z s'en va."""
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.bisect_plane(bm, geom=list(bm.verts) + list(bm.edges) + list(bm.faces), plane_co=(0, 0, z), plane_no=(0, 0, -1), clear_outer=True)
    bm.to_mesh(o.data)
    bm.free()


def poser_gilet(s):
    s.dessus(s.gil, s.che, .007, 10)
    s.repasse(s.gil, 40)
    G.egaliser(s, s.gil)
    s.ourlet(s.gil, .0028, s.ganse)


def robe(s, laine, long):
    """Corsage et jupe de la même laine, comme Odile."""
    s.laine, s.haut_ = P.etoffe(laine, 'jupe', .95, 1000, .24, (.10, .60, .40), .30, .009), P.etoffe(laine, 'gilet', .95, 1000, .24, None, .30, .009)
    s.gil = G.corsage(s, s.haut_)
    s.long = long


def poser_robe(s):
    c = s.c
    G.rentrer(s, s.che, c.T['spine04'][2] + .045)
    s.jupe, s.zt = G.jupe(s, s.laine, c.T['spine04'][2] + .075 - s.long(c))
    s.dessus(s.gil, s.che, .007, 10)
    s.dessus(s.gil, s.jupe, .004, 3)
    s.repasse(s.gil, 20)
    s.ourlet(s.gil, .0022)


def ceinture_etoffe(s, col):
    ar = P.arbre([s.jupe, s.gil])
    a, r = G.tour(ar, s.c.T['spine04'], s.zt - .008, 90)
    r = gaussian_filter(np.maximum(r, gaussian_filter(r, 3, mode='wrap')), 2, mode='wrap') + .006
    D = np.c_[np.sin(a), -np.cos(a), 0 * a]
    q = s.c.T['spine04'] * [1, 1, 0] + D * r[:, None] + [0, 0, s.zt - .008]
    P.ruban('ceinture', np.r_[q, q[:2]], np.r_[D, D[:2]], .050, P.etoffe(col, 'ceinture', .93, 1000, .2), .004)


# ------------------------------------------------------------------ Ruben, le guetteur
def corps_ruben():
    t = [('head/head-rectangular', .35), ('chin/chin-prominent-incr', .2), ('nose/nose-scale-horiz-incr', .15), ('neck/neck-scale-vert-incr', .3), (I.U + 'eye-left-slit', .24), (I.U + 'eye-right-slit', .20)]
    return C.charger(sexe='male', muscle=.62, poids=.28, vieux=.10, taille=.74, origines={'african': 1.}, plus=I.existe(t))


def vetir_ruben():
    s = vetu(corps_ruben(), -10, (.066, .034, .022), (.074, .068, .060), (.40, .365, .29), 1.82)
    drap(s, (.105, .082, .052))
    G.tombe(s)
    couper_bas(s.gil, s.c.T['spine04'][2] - .075)
    poser_gilet(s)
    s.vert = P.etoffe((.036, .082, .058), 'chale', .97, 700, .28, None, .45, .013)
    G.chale(s, s.vert, s.vert)                                                 # un mantelet court : le même drapé que le châle d'Odile, sans frange
    return s


def ruben():
    from voyageurs import cheveux_courts
    s = G.cousu('ruben', vetir_ruben)
    G.cuirs_(s)
    G.dans_le_pantalon(s, s.che)
    I.ceinture(s, s.cuir, s.laiton)
    for o in [o for o in bpy.data.objects if o.name.startswith('chale-frange')]:
        bpy.data.objects.remove(o)
    p, d = s.fibule
    bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=12, radius=.017, location=tuple(p + d * .004))
    bpy.context.object.name = 'chale-fibule'
    bpy.context.object.data.materials.append(s.laiton)
    P.chausser(s)
    ton = (.030, .026, .023)                                                   # la quarantaine : ras, encore noir
    cheveux_courts(s, ton, 60000, .016, 1.2, 5, lien=.2)
    T.barbe(s, ton, 16000, .012, 0)
    G.visage(s, ton, s.c.T['head'] + [-.4, -4, .1], 1.6)
    G.finir(s, 'ruben')


# ------------------------------------------------------------------ Solène, la guérisseuse
def corps_solene():
    t = [('head/head-oval', .5), ('cheek/l-cheek-volume-incr', .2), ('cheek/r-cheek-volume-incr', .2), (I.U + 'mouth-corner-puller', .30), (I.U + 'eyebrows-left-inner-up', .12), (I.U + 'eyebrows-right-inner-up', .10)]
    return C.charger(sexe='female', muscle=.50, poids=.44, vieux=.10, taille=.58, origines={'african': 1.}, plus=I.existe(t))


def vetir_solene():
    s = vetu(corps_solene(), 8, (.112, .056, .033), (.080, .064, .048), (.46, .43, .36), 1.42, -.035, .30)
    robe(s, (.115, .046, .098), lambda c: c.T['foot.L'][2] + .17)
    G.tombe(s)
    poser_robe(s)
    s.tab = G.tablier(s, P.etoffe((.42, .43, .33), 'tablier', .92, 1000, .12, None, .16, .006), s.zt, s.c.T['spine04'][2] + .075 - (s.c.T['foot.L'][2] + .30))
    G.epaissir(s.jupe, .0022)
    G.epaissir(s.tab, .0018)
    s.ourlet(s.jupe, .0022)
    return s


def tresse_en_couronne(s, ton):
    """Une natte à trois brins, posée autour du crâne, au-dessus des oreilles."""
    c = s.c
    M, te = c.L['head'], c.T['head']
    ze = c.V[c.grp['helper-l-eye']][:, 2].mean() - c.tete['head'][2]
    ar = P.arbre([s.corps])
    n = 260
    a = np.linspace(0, 2 * math.pi, n, endpoint=False)
    K, N_ = [], []
    for q in a:                                                                # devant : à la racine des cheveux ; derrière : au milieu du crâne
        d = np.array([math.sin(q), -math.cos(q), .62 + .10 * math.cos(q)])
        d /= np.linalg.norm(d)
        o, w = te + M @ np.array([0, -.004, ze + .012]), M @ d
        h = ar.ray_cast(G.Vector(o + w * .3), G.Vector(-w), .3)
        K.append(o + w * (.3 - h[3] + .013))
        N_.append(w)
    K, N_ = gaussian_filter(np.array(K), (2, 0), mode='wrap'), np.array(N_)
    t_ = np.roll(K, -1, 0) - np.roll(K, 1, 0)
    t_ /= np.linalg.norm(t_, axis=1, keepdims=True)
    b = np.cross(t_, N_)
    m = A.poil(ton, 'tresse')
    m = P.etoffe(ton, 'tresse', .7, 1500, .5)
    tours = 15
    for k in range(3):
        f = a * tours + k * 2 * math.pi / 3
        q = K + b * (np.sin(f) * .0115)[:, None] + N_ * (np.sin(2 * f) * .0052)[:, None]
        tube('tresse', [tuple(v) for v in q], .0088, m, cyc=True, res=2)


def solene():
    from voyageurs import cheveux_dos
    s = G.cousu('solene', vetir_solene)
    G.cuirs_(s)
    ceinture_etoffe(s, (.060, .040, .055))
    P.chausser(s)
    ton = (.014, .010, .009)
    cheveux_dos(s, ton, 60000, .030, 0, .9)
    G.chignon(s, ton, .036)
    tresse_en_couronne(s, ton)
    G.visage(s, ton, s.c.T['head'] + [.3, -4, 0], 1.2)
    G.finir(s, 'solene')


# ------------------------------------------------------------------ Basile, l'aubergiste
def corps_basile():
    t = [('head/head-round', .5), ('head/head-fat-incr', .5), ('cheek/l-cheek-volume-incr', .4), ('cheek/r-cheek-volume-incr', .4), ('nose/nose-scale-horiz-incr', .4), ('neck/neck-scale-horiz-incr', .4), ('eyes/l-eye-bag-incr', .3), ('eyes/r-eye-bag-incr', .35),
         (I.U + 'mouth-corner-puller', .40), (I.U + 'eye-left-slit', .20), (I.U + 'eye-right-slit', .24)]
    return C.charger(sexe='male', muscle=.55, poids=.97, vieux=.46, taille=.52, origines={'caucasian': .45, 'african': .30, 'asian': .25}, plus=I.existe(t))


def degarni(s):
    """Il n'a plus de cheveux sur le dessus : une couronne d'une oreille à l'autre, par la nuque."""
    vraie, haut = s.implante, s.pose[:, 2].max() if hasattr(s, 'pose') else s.c.V[s.c.grp['body']][:, 2].max()
    y0 = s.c.T['head'][1] if hasattr(s, 'pose') else s.c.tete['head'][1]
    s.implante = lambda Q, recul=0.: vraie(Q, recul) * np.clip((haut - .062 - np.atleast_2d(Q)[:, 2]) / .018, 0, 1) * np.clip((np.atleast_2d(Q)[:, 1] - y0 + .035) / .02, 0, 1)


def vetir_basile():
    s = vetu(corps_basile(), 7, (.200, .104, .060), (.105, .082, .060), (.44, .37, .22), 1.10, -.035, .36)
    degarni(s)
    G.tombe(s)
    c = s.c
    G.rentrer(s, s.che, c.T['spine04'][2] + .045)
    lg = c.T['spine04'][2] + .075 - (c.T['lowerleg01.L'][2] - .10)
    s.jupon, zt = G.jambes_reunies(s, lg + .10)
    s.jupe = s.pan
    s.tab = G.tablier(s, P.etoffe((.050, .070, .115), 'tablier', .94, 900, .22, (.05, .60, .45), .30, .010), zt, lg)
    G.epaissir(s.tab, .0022)
    del s.jupe
    return s


def moustache(s, ton, n=5200):
    """Une grosse moustache qui déborde des coins de la bouche et remonte un peu."""
    V = s.c.V
    E = V[s.c.grp['helper-l-eye']]
    ze, yf = E[:, 2].mean(), E[:, 1].min()
    r = np.random.default_rng(8)
    B = V[s.c.grp['body']]
    B = B[(np.abs(B[:, 0]) < .06) & (B[:, 2] < ze - .03) & (B[:, 2] > ze - .11) & (B[:, 1] < yf + .05)]
    from scipy.spatial import cKDTree
    ar = cKDTree(B[:, [0, 2]])
    sg = r.choice((-1, 1), n)
    x0, m = np.abs(r.normal(0, .012, n)) + .002, 9
    x0 = np.minimum(x0, .030)
    z0 = ze - .0635 + r.normal(0, .0028, n) - .10 * x0
    lg = r.uniform(.020, .034, n)
    Q_ = np.zeros((n, m, 3))
    for i in range(m):
        t = i / (m - 1)
        x, z = x0 + lg * t * .95, z0 - .009 * math.sin(math.pi * min(1, t * 1.1)) + .004 * t * t
        k = ar.query(np.c_[sg * x, z], 3)[1]
        Q_[:, i] = np.c_[sg * x, B[k][:, :, 1].mean(1) - .003 - .010 * math.sin(math.pi * (t * .8 + .12)) * r.uniform(.4, 1, n), z]
    s.meches('barbe', Q_, A.poil(ton, 'barbe'), r0=.00014, r1=.00006)


def basile():
    from voyageurs import cheveux_courts
    s = G.cousu('basile', vetir_basile)
    degarni(s)
    G.cuirs_(s, (.098, .058, .030))
    P.chausser(s)
    G.revers(s, s.lin)
    ton = (.060, .046, .038)
    cheveux_courts(s, ton, 26000, .022, .5, 3)
    moustache(s, ton)
    G.visage(s, ton, s.c.T['head'] + [.3, -4, 0], 2.0)
    G.finir(s, 'basile')


# ------------------------------------------------------------------ Thaïs, la forgeronne
def corps_thais():
    t = [('head/head-square', .20), ('chin/chin-width-incr', .15), ('nose/nose-hump-incr', .20), ('neck/neck-scale-horiz-incr', .25), (I.U + 'mouth-corner-puller', .15), (I.U + 'eye-left-slit', .10)]
    return C.charger(sexe='female', muscle=1., poids=.56, vieux=.06, taille=.64, origines={'caucasian': .5, 'african': .25, 'asian': .25}, plus=I.existe(t))


def vetir_thais():
    s = vetu(corps_thais(), -7, (.262, .138, .080), (.062, .064, .070), (.215, .225, .240), .80, -.040, .34)
    G.tombe(s)
    s.peausserie, s.ganse, s.laiton = P.cuir((.175, .094, .044), 'tablier', .58, .8), P.cuir((.060, .032, .018), 'ganse', .55, .6), P.laiton()
    s.tab = G.tablier_cuir(s, s.peausserie, s.ganse, s.laiton, s.c.T['spine04'][2] + .045)
    G.epaissir(s.tab, .0032)
    return s


def bandeau(s, col):
    """Une bande d'étoffe nouée sur le front, qui retient les cheveux."""
    c = s.c
    M, te = c.L['head'], c.T['head']
    ze = c.V[c.grp['helper-l-eye']][:, 2].mean() - c.tete['head'][2]
    ar = P.arbre([s.corps])
    a = np.linspace(0, 2 * math.pi, 90, endpoint=False)
    K, N_ = [], []
    for q in a:
        z = ze + .052 - .058 * (.5 - .5 * math.cos(q))
        o, w = te + M @ np.array([0, -.010, z]), M @ np.array([math.sin(q), -math.cos(q), 0])
        h = ar.ray_cast(G.Vector(o + w * .3), G.Vector(-w), .3)
        K.append(o + w * (.3 - h[3] + .009))
        N_.append(w)
    K, N_ = gaussian_filter(np.array(K), (1.5, 0), mode='wrap'), np.array(N_)
    P.ruban('foulard', np.r_[K, K[:2]], np.r_[N_, N_[:2]], .030, P.etoffe(col, 'foulard', .92, 1100, .18), .0035)


def thais():
    from voyageurs import cheveux_dos
    s = G.cousu('thais', vetir_thais)
    G.cuirs_(s)
    G.dans_le_pantalon(s, s.che)
    P.chausser(s)
    ton = (.034, .018, .010)
    cheveux_dos(s, ton, 60000, .060, 0, .8)
    G.chignon(s, ton, .040)
    bandeau(s, (.050, .150, .165))
    G.visage(s, ton, s.c.T['head'] + [.4, -4, 0], 1.6)
    G.finir(s, 'thais')


# ------------------------------------------------------------------ Cyprien, le marchand
def corps_cyprien():
    t = [('head/head-oval', .45), ('nose/nose-scale-horiz-incr', .25), ('eyes/l-eye-bag-incr', .45), ('eyes/r-eye-bag-incr', .42), ('neck/neck-scale-horiz-decr', .2), (I.U + 'mouth-corner-puller', .30), (I.U + 'eyebrows-right-extern-up', .15)]
    return C.charger(sexe='male', muscle=.40, poids=.36, vieux=.68, taille=.60, origines={'african': 1.}, plus=I.existe(t))


def vetir_cyprien():
    s = vetu(corps_cyprien(), 9, (.084, .043, .027), (.092, .080, .070), (.085, .125, .235), 1.84)
    drap(s, (.330, .190, .050), (.070, .040, .022))
    G.tombe(s)
    poser_gilet(s)
    return s


def cyprien():
    s = G.cousu('cyprien', vetir_cyprien)
    G.cuirs_(s)
    G.dans_le_pantalon(s, s.che)
    I.lacer(s, s.gil, P.matiere((.16, .12, .075), 'fil', .9), s.laiton)
    I.ceinture(s, s.cuir, s.laiton)
    P.chausser(s)
    ton = (.42, .40, .38)
    o = G.paille(s, .172, (.330, .190, .050))
    o.data.materials[0] = P.etoffe((.092, .050, .046), 'chapeau', .95, 900, .20, None, .30, .008)      # du feutre, pas de la paille
    G.nuque(s, ton, lambda a: .030, 16000, .018, 0)
    T.barbe(s, ton, 24000, .030, 0)
    G.visage(s, ton, s.c.T['head'] + [-.3, -4, 0], 1.5)
    G.finir(s, 'cyprien')


# ------------------------------------------------------------------ Maïa, la musicienne
def corps_maia():
    t = [('head/head-round', .30), ('cheek/l-cheek-volume-incr', .25), ('cheek/r-cheek-volume-incr', .25), ('nose/nose-point-up', .15), (I.U + 'mouth-corner-puller', .45), (I.U + 'eyebrows-left-extern-up', .12), (I.U + 'eyebrows-right-extern-up', .10)]
    return C.charger(sexe='female', muscle=.40, poids=.40, vieux=0., taille=.40, origines={'african': .45, 'caucasian': .30, 'asian': .25}, plus=I.existe(t))


def vetir_maia():
    s = vetu(corps_maia(), -9, (.225, .118, .070), (.070, .060, .052), (.50, .47, .40), 1.36, -.035, .30)
    robe(s, (.040, .150, .150), lambda c: c.T['foot.L'][2] + .235)
    s.haut_ = P.etoffe((.260, .098, .044), 'gilet', .95, 1000, .24, None, .30, .009)
    s.gil.data.materials[0] = s.haut_
    G.tombe(s)
    poser_robe(s)
    G.epaissir(s.jupe, .0022)
    s.ourlet(s.jupe, .0022)
    return s


def maia():
    from voyageurs import cheveux_courts
    s = G.cousu('maia', vetir_maia)
    G.cuirs_(s, (.105, .052, .026))
    ceinture_etoffe(s, (.300, .180, .050))
    P.chausser(s)
    ton = (.030, .016, .010)
    cheveux_courts(s, ton, 80000, .125, 1.5, 6, lien=.34, touffe=420)          # une masse de boucles, jusqu'à la mâchoire
    G.visage(s, ton, s.c.T['head'] + [.3, -4, .1], 1.2)
    G.finir(s, 'maia')


# ------------------------------------------------------------------ Nine, sept ans
def corps_nine():
    """Les formes d'enfant de MakeHuman, un peu en deçà de dix ans : la tête plus grande, les jambes et les bras plus courts. Cousue à la taille d'un adulte : les étoffes, elles, ne rapetissent pas."""
    t = [('head/head-round', .35), ('cheek/l-cheek-volume-incr', .30), ('cheek/r-cheek-volume-incr', .30), ('nose/nose-point-up', .20), (I.U + 'mouth-corner-puller', .35), (I.U + 'eyebrows-left-extern-up', .10), (I.U + 'eyebrows-right-extern-up', .14)]
    return C.charger(sexe='female', muscle=.42, poids=.44, taille=.5, ages={'baby': .30, 'child': .70}, ech=1.50, plus=I.existe(t))


def vetir_nine():
    s = vetu(corps_nine(), 8, (.47, .275, .185), (.100, .086, .066), (.52, .49, .42), 1.60, -.035, .30)
    robe(s, (.150, .235, .315), lambda c: c.T['foot.L'][2] + .30)
    G.tombe(s)
    poser_robe(s)
    s.tab = G.tablier(s, P.etoffe((.52, .47, .36), 'tablier', .92, 1000, .14, None, .20, .007), s.zt, s.c.T['spine04'][2] + .075 - (s.c.T['foot.L'][2] + .245))      # celui d'un adulte : il dépasse la robe
    G.epaissir(s.jupe, .0022)
    G.epaissir(s.tab, .0018)
    s.ourlet(s.jupe, .0022)
    return s


def couettes(s, ton):
    """Deux couettes courtes, jamais à la même hauteur, nouées d'un brin de laine ; les pointes partent où elles veulent."""
    c = s.c
    M, te = c.L['head'], c.T['head']
    ze = c.V[c.grp['helper-l-eye']][:, 2].mean() - c.tete['head'][2]
    ar, r = P.arbre([s.corps]), np.random.default_rng(3)
    poils = [P.etoffe(tuple(np.array(ton) * q), 'tresse', .75, 1500, .5) for q in (.85, 1., 1.2)]
    noeud = P.etoffe((.300, .090, .060), 'tresse', .95, 1200, .3)
    for sg, monte in ((-1, .030), (1, .012)):
        w = np.array([sg * .92, .34, .10 + monte * 4])
        w = M @ (w / np.linalg.norm(w))
        o = te + M @ np.array([0, .012, ze + .030 + monte])
        h = ar.ray_cast(G.Vector(o + w * .4), G.Vector(-w), .4)
        q = np.array(h[0]) if h[0] is not None else o + w * .10
        a = q + w * .024
        for k in range(26):
            d = w * r.uniform(.25, .75) + np.array([0, r.uniform(-.25, .45), -1]) + r.normal(0, .20, 3)
            d /= np.linalg.norm(d)
            l = r.uniform(.115, .185)
            K = [q + r.normal(0, .010, 3), a + r.normal(0, .004, 3)]
            for u in (.25, .5, .75, 1):
                K.append(a + w * .055 * math.sin(math.pi * min(1, u * 1.1)) + d * l * u + r.normal(0, .007, 3) * (1 + u))
            tube('tresse', [tuple(v) for v in K], .0125, poils[k % 3], rayons=[.8, .8, 1.15, 1., .65, .12])
        e1 = np.cross(w, Z)
        e1 /= np.linalg.norm(e1)
        e2 = np.cross(w, e1)
        tube('tresse', [tuple(a + (e1 * math.cos(f) + e2 * math.sin(f)) * .017) for f in np.linspace(0, 2 * math.pi, 14, endpoint=False)], .0062, noeud, cyc=True, res=2)


def nine():
    from voyageurs import cheveux_courts
    s = G.cousu('nine', vetir_nine)
    G.cuirs_(s, (.115, .060, .032))
    ceinture_etoffe(s, (.40, .36, .28))
    P.chausser(s)
    ton = (.235, .135, .062)                                                   # châtain clair, en bataille
    cheveux_courts(s, ton, 70000, .046, 1.0, 9, lien=.30)
    couettes(s, ton)
    G.visage(s, ton, s.c.T['head'] + [.3, -4, .1], 1.0)
    G.finir(s, 'nine')


# ------------------------------------------------------------------ l'aventurier du joueur, en deux silhouettes
# un léger sourire, un peu gêné : les coins montent, les lèvres se retiennent, le milieu des sourcils se lève, les paupières descendent à peine
GENE = [(I.U + 'mouth-corner-puller', .58), (I.U + 'mouth-compression', .16), (I.U + 'eyebrows-left-inner-up', .34), (I.U + 'eyebrows-right-inner-up', .22), (I.U + 'eye-left-slit', .22), (I.U + 'eye-right-slit', .26)]
PEAU_AV = (.350, .195, .125)                                                   # la même pour les deux : un ton moyen, que l'application éclaircit ou fonce


def corps_aventurier(qui):
    """Deux personnes ordinaires, sans âge marqué : l'une plus fine, l'autre plus carrée."""
    if qui == 1:
        t = [('head/head-oval', .40), ('cheek/l-cheek-volume-incr', .15), ('cheek/r-cheek-volume-incr', .15), ('nose/nose-point-up', .10), *GENE]
        return C.charger(sexe='female', muscle=.62, poids=.42, vieux=0., taille=.52, origines={'caucasian': .40, 'african': .35, 'asian': .25}, plus=I.existe(t))
    t = [('head/head-oval', .25), ('chin/chin-width-incr', .12), ('nose/nose-scale-horiz-incr', .10), ('neck/neck-scale-horiz-incr', .10), *GENE[:4], (I.U + 'eye-left-slit', .05), (I.U + 'eye-right-slit', .08)]
    return C.charger(sexe='male', muscle=.68, poids=.50, vieux=0., taille=.58, origines={'caucasian': .35, 'african': .35, 'asian': .30}, plus=I.existe(t))


def vetir_aventurier(qui):
    """La chemise prend la couleur de la tenue : elle est cousue dans un lin clair, à teindre. Le gilet et la ceinture restent en cuir."""
    s = vetu(corps_aventurier(qui), 7 if qui == 1 else -7, PEAU_AV, (.082, .072, .060), (.44, .42, .38), 1.40 if qui == 1 else 1.55)
    drap(s, (.165, .098, .050), (.070, .040, .022))
    G.tombe(s)
    poser_gilet(s)
    return s


def aventurier(qui):
    import equipement as Q
    import coupes
    from voyageurs import sans_capuche
    s = G.cousu(f'aventurier_{qui}', lambda: vetir_aventurier(qui))
    G.cuirs_(s)
    G.dans_le_pantalon(s, s.che)
    I.lacer(s, s.gil, P.matiere((.16, .12, .075), 'fil', .9), s.laiton)
    I.ceinture(s, s.cuir, s.laiton)
    g = s.gil.copy()                                                           # la cape tombe aussi sur le gilet
    g.data = s.gil.data.copy()
    bpy.context.scene.collection.objects.link(g)
    P.fige(g)
    Q.cape(s, .80, [g], graine=5 + qui, evase=.26, vent=(.10, .45, 0), force=4, ouvert=66, ouvert_bas=92)      # une cape de marche, au-dessus du genou, qui laisse les bras libres
    sans_capuche(s)
    s.cape.data.materials[0].node_tree.nodes['couleur'].outputs[0].default_value = (.034, .092, .096, 1)
    P.chausser(s)
    Q.matieres(s)
    Q.finir_cape(s)
    Q.fermail(s)
    G.visage(s, coupes.TON, s.c.T['head'] + [.15, -4, .10], 1.3 if qui == 1 else 2., sourcil=tuple(q * .55 for q in coupes.TON), brun=(.150, .078, .034), blanc_=(.60, .545, .50))      # des yeux noisette, un blanc plus clair : le regard vit
    a = s.corps.data.attributes['cuir'].data                                   # la racine des cheveux prend la couleur de la peau, à peine ombrée : elle suit la teinte choisie
    q = np.zeros(len(a), np.float32)
    a.foreach_get('value', q)
    a.foreach_set('value', q * .50)
    coupes.faire(s, qui)                                                       # court, noué, carré : une seule se montre à la fois
    for o in [o for o in bpy.data.objects if o.name.startswith('tee-ourlet')]:      # l'ourlet des poignets flotte sous la manche retroussée
        x = np.array([(o.matrix_world @ mathutils.Vector(q))[0] for q in o.bound_box])
        if abs(x.mean()) > .12:
            bpy.data.objects.remove(o)
    G.finir(s, f'aventurier_{qui}')


def aventurier_1():
    aventurier(1)


def aventurier_2():
    aventurier(2)


# ------------------------------------------------------------------ la personne voûtée qui sort du brouillard
def corps_voutee():
    """Très âgée, menue, un visage creusé et doux, un peu perdu."""
    t = [('head/head-oval', .5), ('eyes/l-eye-bag-incr', .5), ('eyes/r-eye-bag-incr', .5), ('nose/nose-point-down', .20), ('eyes/l-eye-height2-incr', .45), ('eyes/r-eye-height2-incr', .45), ('mouth/mouth-angles-up', .5), (I.U + 'mouth-corner-puller', .42), (I.U + 'eyebrows-left-inner-up', .38), (I.U + 'eyebrows-right-inner-up', .34)]
    return C.charger(sexe='female', muscle=.40, poids=.42, vieux=.92, taille=.44, origines={'caucasian': .70, 'asian': .30}, plus=I.existe(t))


def vetir_voutee():
    s = vetu(corps_voutee(), 8, (.36, .215, .150), (.080, .064, .048), (.40, .36, .28), 1.80, -.035, .30)
    robe(s, (.098, .060, .040), lambda c: c.T['foot.L'][2] + .10)
    G.tombe(s)
    poser_robe(s)
    G.epaissir(s.jupe, .0022)
    s.ourlet(s.jupe, .0022)
    return s


def voutee():
    """Une longue cape de laine bleu nuit, usée, la capuche relevée sur des cheveux blancs."""
    import equipement as Q
    from voyageurs import cheveux_dos
    s = G.cousu('voutee', vetir_voutee)
    G.cuirs_(s)
    ceinture_etoffe(s, (.060, .044, .034))
    g = s.gil.copy()
    g.data = s.gil.data.copy()
    bpy.context.scene.collection.objects.link(g)
    P.fige(g)
    j = s.jupe.copy()                                                          # la cape tombe aussi sur la jupe
    j.data = s.jupe.data.copy()
    bpy.context.scene.collection.objects.link(j)
    P.fige(j)
    Q.cape(s, .88, [g, j], graine=11, evase=.34, vent=(.06, .30, 0), force=3, ouvert=40, ouvert_bas=52)
    s.cape.data.materials[0].node_tree.nodes['couleur'].outputs[0].default_value = (.040, .062, .105, 1)
    P.chausser(s)
    Q.matieres(s)
    Q.finir_cape(s)
    Q.fermail(s)
    ton = (.58, .56, .53)
    cheveux_dos(s, ton, 40000, .026, 0, .9)
    G.visage(s, ton, s.c.T['head'] + [.2, -4, -.05], 1.2)
    G.finir(s, 'voutee')


if __name__ == '__main__':
    t = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    globals()[sys.argv[1]]()
    print(sys.argv[1], round(time.time() - t, 1), 's', flush=True)
