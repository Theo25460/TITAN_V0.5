"""Ceux du village, cousus comme Isaure : un corps ordinaire, des étoffes simulées, un visage. Joren qui puise, Lison qui cuit le pain, Balt qui tient l'atelier, Tomaz qui bâtit, Odile, Sacha.

Mêmes personnes, mêmes habits et mêmes couleurs que dans habitants.py ; seule la main-d'œuvre change.
usage : gens.py joren | lison | balt | tomaz | sacha | odile                 enregistre travail/blend/<nom>.blend, debout, bras le long du corps, museau vers -Y
        gens.py essai [spp] nom…              planche de contrôle : de face, de trois quarts, de dos, puis le visage
"""
import math
import os
import sys
import time

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [ICI, os.path.join(ICI, '..'), os.path.join(ICI, '..', '..', 'personnage-3d'), os.path.join(ICI, '..', '..', 'vitrine-3d')]
import numpy as np
import bpy
from mathutils import Vector
from scipy.ndimage import gaussian_filter
import isaure_corps as I
from isaure_corps import A, C, P, T, X, Y, Z, rot, unit
from atelier import loft, maille, tube
from communs import travail
from voyageurs import cousu

REPOS = ((12, 12, 8), (22, 26, 15), (26, 30, 17), (29, 32, 17), (32, 32, 17))


def aplomb(c, bras=.19, tourne=8):
    """Debout, au repos, le poids sur la jambe droite : une épaule plus basse, un genou détendu. Rien de symétrique."""
    ch = c.tete['foot.L'][2]
    p = {'bassin': rot(Y, 3.5) @ rot(Z, 4), 'thorax': rot(Y, -3) @ rot(X, 3) @ rot(Z, -3), 'tete': rot(Z, tourne) @ rot(Y, 2) @ rot(X, 3), 'origine': (-.014, 0, -.014)}
    for k, sg in (('L', 1), ('R', -1)):
        p[f'bras.{k}'], p[f'avant.{k}'], p[f'doigts.{k}'] = (sg * bras, .04 - .02 * sg, -1), (sg * .05, -.30 + .05 * sg, -1), REPOS
        p[f'genou.{k}'] = (sg * .14, -1, 0)
    p['pied_vers.R'], p['pied.R'] = (-.090, .025, ch), ((-.20, -1, 0), Z)
    p['pied_vers.L'], p['pied.L'] = (.145, -.085, ch), ((.32, -1, 0), Z)
    c.poser(p)
    return p


# ------------------------------------------------------------------ ce qui coiffe
def coiffe(s, nom, bord, jeu, mat, forme=None, ep=.0035, lisse=2.2, nu=72, nv=26):
    """Un tissu tendu sur la tête : du sommet jusqu'à bord(a), hauteur au-dessus des yeux pour l'angle a (0 devant, pi derrière). forme(a, v) : ce qui flotte en plus."""
    c = s.c
    M, te = c.L['head'], c.T['head']
    E = c.V[c.grp['helper-l-eye']]
    ze = E[:, 2].mean() - c.tete['head'][2]
    ctr = np.array([0, -.012, ze + .030])                                    # dans le repère du crâne
    ar = P.arbre([s.corps])
    a = np.linspace(0, 2 * math.pi, nu, endpoint=False)
    R, D = np.zeros((nv, nu)), np.zeros((nv, nu, 3))
    for i in range(nv):
        for j in range(nu):
            v = (i / (nv - 1)) ** .85
            z1 = ze + bord(a[j]) - ctr[2]                                      # la pente du rayon qui touche le bord
            ph = v * (math.pi / 2 - math.atan2(z1, .098))
            d = np.array([math.sin(ph) * math.sin(a[j]), -math.sin(ph) * math.cos(a[j]), math.cos(ph)])
            o, w = te + M @ ctr, M @ d
            h = ar.ray_cast(Vector(o + w * .30), Vector(-w), .30)
            R[i, j], D[i, j] = (.30 - h[3] if h[0] is not None else .11), w
    R = np.c_[R[:, -12:], R, R[:, :12]]
    R = np.maximum(gaussian_filter(R, (lisse, lisse), mode='nearest'), 0)[:, 12:-12]
    R[0] = R[0].mean()
    J = np.array([[jeu + (forme(q, i / (nv - 1)) if forme else 0) for q in a] for i in range(nv)])
    o = te + M @ ctr
    V = o + D * (R + J)[..., None]
    return A.maille(nom, V.reshape(-1, 3), [[i * nu + j, (i + 1) * nu + j, (i + 1) * nu + (j + 1) % nu, i * nu + (j + 1) % nu] for i in range(nv - 1) for j in range(nu)], mat), V


def epaissir(o, ep=.0035, n=1):
    e = o.modifiers.new('ep', 'SOLIDIFY')
    e.thickness, e.offset = ep, 1
    return A.subdiv(o, n)


def tricot(col, nom='tricot', n=74):
    """Des côtes de laine : le relief suit l'angle autour du crâne."""
    m = P.etoffe(col, nom, .97, 900, .24, None, .45, .014)
    return m


def nuque(s, ton, limite, n=16000, long=.040, gris=0.):
    """Les cheveux qui dépassent : seulement sous le bord de la coiffe."""
    from voyageurs import cheveux_dos
    vrai = I.racines
    c = s.c
    M, te, ze = c.L['head'], c.T['head'], c.V[c.grp['helper-l-eye']][:, 2].mean() - c.tete['head'][2]

    def tri(s_, n_, *a, **k):
        Q_, N_, r = vrai(s_, n_ * 3, *a, **k)
        q = (Q_ - te) @ M
        an = np.arctan2(q[:, 0], -(q[:, 1] + .012))
        g = np.array([z - ze < limite(b) + .004 for z, b in zip(q[:, 2], an)])
        g = g if g.sum() > 50 else q[:, 2] - ze < np.quantile(q[:, 2] - ze, .06)      # rien ne dépasse : la dernière rangée
        return Q_[g][:n_], N_[g][:n_], r
    I.racines = tri
    try:
        cheveux_dos(s, ton, n, long, gris, .5)
    finally:
        I.racines = vrai


def poil(ton, nom='poil'):
    """Un poil de barbe est épais et mat : à contre-jour il garde sa couleur au lieu de s'allumer en blanc."""
    m = A.poil(ton, nom, .5)
    N, L = m.node_tree.nodes, m.node_tree.links
    h, o = next(n for n in N if n.type == 'BSDF_HAIR_PRINCIPLED'), next(n for n in N if n.type == 'OUTPUT_MATERIAL')
    d, x = N.new('ShaderNodeBsdfDiffuse'), N.new('ShaderNodeMixShader')
    d.inputs[0].default_value = (*[min(1, q * 1.5) for q in ton], 1)
    x.inputs[0].default_value = .72
    L.new(h.outputs[0], x.inputs[1])
    L.new(d.outputs[0], x.inputs[2])
    L.new(x.outputs[0], o.inputs[0])
    return m


def mater(ton):
    """Tous les cheveux et la barbe de la personne prennent cette matière."""
    m = poil(ton)
    for o in bpy.data.objects:
        if o.name.startswith(('cheveux', 'barbe', 'chignon')) and 'gris' not in o.name and o.data.materials:
            o.data.materials[0] = m


def visage(s, ton, vers, fort=1, sourcil=None, **yeux):
    s.teinte = lambda *a, **k: None
    m = poil(tuple(q * .7 for q in ton), 'poil-visage')
    I.yeux(s, vers, **yeux)
    I.cils(s, m)
    I.sourcils(s, poil(sourcil or ton, 'sourcil'), int(1500 * fort), .6 + .4 * fort)
    mater(ton)


def egaliser(s, o, haut=.07):
    """L'ourlet du bas court droit autour du corps : une encoche laissée par la simulation se referme."""
    import bmesh
    from scipy.ndimage import median_filter
    from scipy.spatial import cKDTree
    bm = bmesh.new()
    bm.from_mesh(o.data)
    B = np.array([v.index for v in bm.verts if v.is_boundary])
    bm.free()
    V = np.array([v.co for v in o.data.vertices])
    ctr = s.c.T['spine04']
    bas = B[(np.abs(V[B, 0] - ctr[0]) < .30) & (V[B, 2] < ctr[2] + .12)]
    bas = bas[V[bas, 2] < np.median(V[bas, 2]) + .06]
    a = np.arctan2(V[bas, 0] - ctr[0], V[bas, 1] - ctr[1])
    i = np.argsort(a)
    z = V[bas[i], 2]
    n = len(z)
    y = gaussian_filter(median_filter(z, max(3, n // 5 | 1), mode='wrap'), n / 60, mode='wrap')
    d, j = cKDTree(V[bas[i]]).query(V)
    k = np.clip(1 - d / haut, 0, 1)
    k = k * k * (3 - 2 * k)
    V[:, 2] += (y - z)[j] * k
    m = (np.clip(np.abs(y - z)[j] / .018 - .25, 0, 1) * np.clip(1.6 - d / haut, 0, 1))[:, None]      # là où l'étoffe a été tirée ou tassée, un coup de fer
    E = np.array([e.vertices[:] for e in o.data.edges])
    deg = np.bincount(E.ravel(), minlength=len(V))[:, None]
    fixe = np.zeros(len(V), bool)
    fixe[bas] = True
    for _ in range(60):
        M = np.stack([np.bincount(E[:, 0], V[E[:, 1], q], len(V)) + np.bincount(E[:, 1], V[E[:, 0], q], len(V)) for q in range(3)], 1) / np.maximum(deg, 1)
        P_ = V + (M - V) * m * .6
        P_[fixe, 2] = V[fixe, 2]
        V = P_
    o.data.vertices.foreach_set('co', V.astype(np.float32).ravel())
    o.data.update()


# ------------------------------------------------------------------ Joren
def corps_joren():
    t = [('head/head-square', .45), ('chin/chin-width-incr', .4), ('nose/nose-scale-horiz-incr', .35), ('nose/nose-hump-incr', .30), ('eyes/l-eye-bag-incr', .5), ('eyes/r-eye-bag-incr', .42),
         ('forehead/forehead-trans-forward', .2), ('neck/neck-scale-horiz-incr', .3), ('mouth/mouth-scale-horiz-incr', .2),
         (I.U + 'mouth-corner-puller', .22), (I.U + 'eye-left-slit', .16), (I.U + 'eye-right-slit', .10), (I.U + 'eyebrows-right-extern-up', .12)]
    return C.charger(sexe='male', muscle=.72, poids=.60, vieux=.50, taille=.62, origines={'caucasian': 1.}, plus=I.existe(t))


BORD_BONNET = lambda a: .058 - .040 * (.5 - .5 * math.cos(a)) - .012 * math.sin(a) ** 2       # au-dessus des sourcils, sur le haut des oreilles, bas sur la nuque


def vetir_joren():
    c = corps_joren()
    p = aplomb(c, .20, 10)
    s = A.Personne(c, I.peau((.37, .195, .125)))
    s.toile = P.etoffe((.060, .056, .054), 'pantalon', .93, 1200, .28, (0., .55, .40), .25, .008)
    s.lin = P.etoffe((.300, .335, .350), 'chemise', .90, 1300, .18, None, .20, .007, .06)
    s.peausserie = P.cuir((.105, .060, .032), 'gilet', .62, .75)
    s.ganse = P.cuir((.060, .032, .018), 'ganse', .55, .6)
    s.pan = P.pantalon(s, s.toile, True)
    s.che = T.tee(s, s.lin, 1.84, -.020, .030, .012, 11, .28)
    s.che.modifiers['tissu'].settings.shrink_min = -.03
    s.gil = I.gilet(s, s.peausserie, s.ganse)
    s.simule(vent=((1, .2, .1), .5, .3))
    I.teinter(s)
    s.r, s.bottes, s.aide, s.assis, s.fini, s.tissus = T.reperes(c), True, 'aucune', False, [], []
    P.plis_porte(s)
    s.dessus(s.che, s.pan, .004, 5)
    s.dessus(s.gil, s.che, .007, 10)
    s.repasse(s.gil, 40)
    egaliser(s, s.gil)
    egaliser(s, s.che)
    s.ourlet(s.gil, .0028, s.ganse)
    s.ourlet(s.che, .0017)
    return s


def joren():
    s = cousu('joren', vetir_joren)
    s.cuir, s.sombre = P.cuir((.090, .046, .024)), P.cuir((.034, .022, .015), 'cuir-sombre', .55, .35)
    s.laiton = P.laiton()
    I.lacer(s, s.gil, P.matiere((.16, .12, .075), 'fil', .9), s.laiton)
    I.ceinture(s, s.cuir, s.laiton)
    P.chausser(s)
    # le bonnet de laine : un revers épais, le haut qui retombe un peu en arrière
    m = tricot((.066, .100, .122))
    o, V = coiffe(s, 'bonnet', BORD_BONNET, .009, m, lambda a, v: .020 * (1 - v) ** 1.5 + .012 * max(0, -math.cos(a)) * math.sin(math.pi * min(1, v * 1.1)) + .0012 * math.sin(a * 38) * min(1, v * 3))
    epaissir(o, .004)
    ctr = V[-1].mean(0)
    R = []
    for k, (h, e) in enumerate(((0, .0035), (.004, .0085), (.014, .0100), (.026, .0095), (.034, .0060), (.034, .0020))):
        i = min(len(V) - 1, 6)
        up = unit(V[-i].mean(0) - V[-1].mean(0))
        q = V[-1] + up * h
        d = q - ctr - ((q - ctr) @ up)[:, None] * up
        R.append(q + d / np.linalg.norm(d, axis=1, keepdims=True) * (e + .0013 * np.cos(np.arange(len(q)) / len(q) * 2 * math.pi * 36))[:, None])
    A.subdiv(loft('revers', np.array(R), m), 1)
    ton = (.070, .030, .012)
    nuque(s, ton, lambda a: BORD_BONNET(a) if abs(a) > 1.85 else -1, 9000, .015)
    T.barbe(s, ton, 26000, .026, .04)
    k = s.c.T['head']
    visage(s, ton, k + [.5, -4, .02], 2.2)
    finir(s, 'joren')


# ------------------------------------------------------------------ Lison
def corps_lison():
    t = [('head/head-round', .6), ('head/head-fat-incr', .35), ('cheek/l-cheek-volume-incr', .5), ('cheek/r-cheek-volume-incr', .5), ('nose/nose-point-up', .22), ('eyes/l-eye-bag-incr', .32), ('eyes/r-eye-bag-incr', .3),
         (I.U + 'mouth-corner-puller', .50), (I.U + 'eye-left-slit', .22), (I.U + 'eye-right-slit', .18), (I.U + 'eyebrows-left-inner-up', .10)]
    return C.charger(sexe='female', muscle=.48, poids=.78, vieux=.40, taille=.46, origines={'caucasian': 1.}, plus=I.existe(t))


def boucher(o):
    """Ferme les trous d'une découpe : un volume ouvert disparaît du calcul des chocs."""
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=0)
    bm.to_mesh(o.data)
    bm.free()
    return o


def tronc(*objs):
    """Les mêmes volumes sans les bras : une jupe se taille autour des hanches, pas autour des manches."""
    r = []
    for o in objs:
        bras = {g.index for g in o.vertex_groups if g.name.startswith(('upperarm', 'lowerarm', 'wrist', 'finger', 'metacarpal'))}
        q = np.array([sum(g.weight for g in v.groups if g.group in bras) for v in o.data.vertices])
        P_ = [tuple(v.co) for v in o.data.vertices]
        F = [tuple(p.vertices) for p in o.data.polygons if q[list(p.vertices)].max() < .5]
        t = boucher(maille('tronc', P_, F))
        t.hide_render = True
        r.append(t)
    return r


def tour(ar, ctr, z, n, loin=.5):
    """Le tour du corps habillé à la hauteur z : la distance au centre dans n directions."""
    a = np.linspace(0, 2 * math.pi, n, endpoint=False)
    r = np.zeros(n)
    for j, q in enumerate(a):
        d = np.array([math.sin(q), -math.cos(q), 0])
        h = ar.ray_cast(Vector((ctr[0], ctr[1], z)) + Vector(d) * loin, Vector(-d), loin)
        r[j] = loin - h[3] if h[0] is not None else .10
    return a, r


def jupe(s, mat, long, ampleur=1.75, images=70):
    """Une jupe froncée à la taille : trop de tissu, réuni par la ceinture ; les plis tombent d'eux-mêmes."""
    c = s.c
    zt, ctr = c.T['spine04'][2] + .075, c.T['spine04']
    tr = tronc(s.corps, s.che, s.pan)                                        # le corps est creux sous le pantalon : c'est lui qui porte la jupe
    ar = P.arbre(tr)
    n, m = 260, 58
    a, r0 = tour(ar, ctr, zt, n)
    r0 = gaussian_filter(r0, 4, mode='wrap') + .006
    V, J = np.zeros((m, n, 3)), np.zeros((m, n, 3))
    g = np.random.default_rng(7)
    ph = np.cumsum(g.uniform(.7, 1.3, n))
    ph = ph / ph[-1] * 2 * math.pi * 30                                      # une trentaine de fronces, jamais égales
    rm = np.maximum.accumulate(np.array([gaussian_filter(tour(ar, ctr, zt - long * i / (m - 1) * .5, n)[1], 5, mode='wrap') for i in range(m)]), 0)
    for i in range(m):
        t = i / (m - 1)
        R = np.maximum(rm[i] + .010, r0) + (.105 * t + .035 * min(1, t * 5))
        J[i] = np.c_[ctr[0] + np.sin(a) * (R - .022 - .045 * t), ctr[1] - np.cos(a) * (R - .022 - .045 * t), np.full(n, zt - long * t)]
        R = R + np.sin(ph) * (.0045 + .020 * t) * min(1, .35 + t * 4)
        V[i] = np.c_[ctr[0] + np.sin(a) * R, ctr[1] - np.cos(a) * R, np.full(n, zt - long * t)]
    o = maille('jupe', V.reshape(-1, 3), [[i * n + j, (i + 1) * n + j, (i + 1) * n + (j + 1) % n, i * n + (j + 1) % n] for i in range(m - 1) for j in range(n)], mat)
    F = [list(p.vertices) for p in o.data.polygons]
    jp = maille('jupon', J[4:].reshape(-1, 3), F[:(m - 5) * n] + [list(range(n))[::-1], list(range((m - 5) * n, (m - 4) * n))])      # fermé en haut et en bas. le jupon : la jupe tombe dessus, jamais sur les jambes
    tr.append(jp)
    P.drape(o, [(i, 1) for i in range(n)] + [(i, .55) for i in range(n, 2 * n)], images, masse=.26, raideur=16, pli=.45, q=6, auto=False, ecart=.004)
    ob = P.choc([tr[1], jp], .012, .005)
    P.derouler(images)
    P.fige(o)
    for q in [ob] + tr:
        bpy.data.objects.remove(q)
    K = J + (J - [ctr[0], ctr[1], 0]) * [1, 1, 0] / np.maximum(np.linalg.norm((J - [ctr[0], ctr[1], 0])[..., :2], axis=2), 1e-6)[..., None] * (.022 + .066 * np.linspace(0, 1, m))[:, None, None]
    s.jupon = maille('jupon', K.reshape(-1, 3), F + [list(range(n))[::-1], list(range((m - 1) * n, m * n))])      # ce que le tablier touche : la jupe, fermée
    s.jupon.hide_render = True
    o['n'] = n
    return o, zt


def tablier(s, mat, zt, long):
    """Le tablier de toile : la bavette sur la poitrine, le grand pan sur la jupe, d'une seule pièce."""
    c = s.c
    ctr = c.T['spine04']
    n = 90
    tr = tronc(s.corps, s.che) + [s.jupon]
    o = pan_devant(s, tr, mat, zt, long, .235, 78, 30, .24, 30, 2.0)
    s.dessus(o, s.jupe, .006, 8)
    s.dessus(o, s.che, .005, 4)
    s.ourlet(o, .0016)
    # les liens : le tour de taille, le nœud dans le dos, les bretelles qui passent derrière le cou
    ar = P.arbre(tr)
    a, r = tour(ar, ctr, zt + .004, 90)
    r = gaussian_filter(np.maximum(r, gaussian_filter(r, 3, mode='wrap')), 1.5, mode='wrap') + .007
    D = np.c_[np.sin(a), -np.cos(a), 0 * a]
    q = ctr * [1, 1, 0] + D * r[:, None] + [0, 0, zt + .004]
    P.ruban('lien', np.r_[q, q[:2]], np.r_[D, D[:2]], .026, mat, .003)
    d = q[45]
    for sg in (1, -1):
        P.ruban('lien', [d, d + [sg * .030, .020, .020], d + [sg * .066, .026, .008], d + [sg * .070, .024, -.012], d + [sg * .034, .018, -.012], d + [0, .008, 0]], [Y] * 6, .022, mat, .0022)
        P.ruban('lien', [d + [0, .006, 0], d + [sg * .016, .022, -.05], d + [sg * .030, .030, -.13], d + [sg * .036, .040, -.21]], [Y] * 4, .022, mat, .0022)
        W = np.array([v.co for v in o.data.vertices])[[0, n - 1][sg > 0]]
        ep, cou = c.T['shoulder01.L' if sg > 0 else 'shoulder01.R'], c.T['neck01']
        B = [W + [0, .002, -.01]]
        for k in np.linspace(.15, 1, 9):
            b = W * (1 - k) + (cou + [sg * .030, .062, .012]) * k + [sg * .030 * math.sin(math.pi * k), 0, .10 * math.sin(math.pi * k)]
            v = Vector(tuple(b)) - Vector(tuple(cou - [0, 0, .10]))
            h = ar.ray_cast(Vector(tuple(b)) + v.normalized() * .25, -v.normalized(), .5)
            B.append(np.array(h[0]) + np.array(v.normalized()) * .004 if h[0] is not None else b)
        B = np.array(B)
        P.ruban('lien', B, [unit(b - (cou - [0, 0, .12])) for b in B], .020, mat, .0024)
    for q in tr[:-1]:
        bpy.data.objects.remove(q)
    return o


BORD_FOULARD = lambda a: .066 - .150 * (.5 - .5 * math.cos(a)) ** .85        # à la racine des cheveux, derrière les oreilles, serré sur la nuque


def vetir_lison():
    c = corps_lison()
    p = aplomb(c, .40, -9)
    s = A.Personne(c, I.peau((.40, .215, .145)))
    s.toile = P.etoffe((.05, .045, .04), 'pantalon', .93, 1200, .2)
    s.lin = P.etoffe((.44, .395, .32), 'chemise', .90, 1300, .14, None, .20, .007, .10)
    s.pan = T.bas(s, s.toile, .9, .006, -.02, 'pantalon')
    s.che = T.tee(s, s.lin, 1.42, -.035, .034, .010, 11, .24)
    s.che.modifiers['tissu'].settings.shrink_min = -.04
    s.simule(vent=((1, .2, .1), .4, .3))
    I.teinter(s)
    s.r, s.bottes, s.aide, s.assis, s.fini, s.tissus = T.reperes(c), True, 'aucune', False, [], []
    s.laine = P.etoffe((.200, .088, .046), 'jupe', .95, 900, .26, (.10, .70, .35), .30, .010)
    s.coton = P.etoffe((.56, .525, .455), 'tablier', .92, 1000, .12, None, .16, .006)
    zt = 0
    rentrer(s, s.che, c.T['spine04'][2] + .045)
    s.jupe, zt = jupe(s, s.laine, zt_long(s))
    s.tab = tablier(s, s.coton, zt, zt_long(s) - .11)
    bpy.data.objects.remove(s.pan)
    epaissir(s.jupe, .0022)
    epaissir(s.tab, .0018)
    s.ourlet(s.jupe, .0022)
    return s


def en_bas(s, o):
    """Sous l'aisselle, une chemise est faite de trois morceaux : le tronc, et les deux manches."""
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    from scipy.spatial import cKDTree
    V = np.array([v.co[:] for v in o.data.vertices])
    E = np.array([e.vertices[:] for e in o.data.edges])
    T_ = s.c.T
    loin = np.full(len(V), 9.)                                                 # la distance à l'avant-bras : aucun point du tronc n'y est collé
    for k in 'LR':
        a, d = T_[f'lowerarm01.{k}'], T_[f'wrist.{k}'] - T_[f'lowerarm01.{k}']
        u = np.clip((V - a) @ d / (d @ d), 0, 1)
        loin = np.minimum(loin, np.linalg.norm(V - a - u[:, None] * d, axis=1))
    haut = T_['upperarm01.R'][2]
    for creux in np.arange(.15, .36, .015):                                    # chez les grands, la manche ne quitte le tronc que plus bas
        sous = V[:, 2] < haut - creux
        e = E[sous[E].all(1)]
        _, lot = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (len(V), len(V))), False)
        k = np.flatnonzero(sous & (np.abs(V[:, 0] - T_['spine04'][0]) < .04))
        if not len(k):                                                         # un corsage court, sans manche : tout ce qui est sous l'aisselle est le tronc
            sous = tronc = V[:, 2] < haut - .15
            break
        tronc = lot == np.bincount(lot[k]).argmax()
        if (loin[tronc] < .045).sum() < max(1, .0006 * len(V)) or (creux < .151 and not (loin[sous] < .045).any()):
            break
    else:
        print('en_bas : manche et tronc restent cousus', o.name, flush=True)
    bande = ~sous & (V[:, 2] < haut - .15)
    if bande.any():
        j = np.flatnonzero(sous)
        tronc[bande] = tronc[j[cKDTree(V[j]).query(V[bande])[1]]]
        sous = sous | bande
        print('en_bas', o.name, 'séparés à', round(float(creux), 3), flush=True)
    return tronc, sous & ~tronc


def rentrer(s, o, z):
    """Le bas de la chemise est rentré dans la ceinture : il s'arrête là. Les manches, qui pendent à côté, restent entières."""
    import bmesh
    tronc, _ = en_bas(s, o)
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.delete(bm, geom=[v for v, q in zip(bm.verts, tronc) if q and v.co.z < z], context='VERTS')
    bm.to_mesh(o.data)
    bm.free()
    for q in [q for q in bpy.data.objects if q.type == 'CURVE' and q.name.startswith(o.name.split('.')[0] + '-ourlet')]:      # l'ourlet du bas part avec lui
        c = np.array([p.co[:3] for sp in q.data.splines for p in (sp.points if len(sp.points) else sp.bezier_points)])
        if len(c) and abs(c[:, 0].mean()) < .08 and np.median(c[:, 2]) < z + .03:
            bpy.data.objects.remove(q)


def dans_le_pantalon(s, o):
    """La chemise entre dans le pantalon et blouse un peu au-dessus. Rend la hauteur de la taille."""
    P_ = np.array([(s.pan.matrix_world @ v.co)[:] for v in s.pan.data.vertices])
    cx, cy = P_[P_[:, 2] > P_[:, 2].max() - .03][:, :2].mean(0)
    a = np.arctan2(P_[:, 0] - cx, P_[:, 1] - cy)
    n = 72
    i = np.floor((a + math.pi) / (2 * math.pi) * n).astype(int) % n
    z0 = np.array([P_[i == q, 2].max() for q in range(n)])
    bord = np.array([np.hypot(P_[k, 0] - cx, P_[k, 1] - cy).min() if (k := (i == q) & (P_[:, 2] > z0[q] - .030)).any() else np.nan for q in range(n)])
    lisse = lambda u: gaussian_filter(np.interp(np.arange(n), np.flatnonzero(np.isfinite(u)), u[np.isfinite(u)], period=n), 1.5, mode='wrap')
    z0, bord = lisse(z0), lisse(bord)
    rentrer(s, o, float(z0.min()) - .055)
    V = np.array([v.co[:] for v in o.data.vertices])
    u = (np.arctan2(V[:, 0] - cx, V[:, 1] - cy) + math.pi) / (2 * math.pi) * n - .5
    r, zt, b = np.hypot(V[:, 0] - cx, V[:, 1] - cy), np.interp(u, np.arange(n), z0, period=n), np.interp(u, np.arange(n), bord, period=n)
    h = V[:, 2] - zt
    but = np.minimum(r, b - .008 - .016 * np.clip(-h / .02, 0, 1) + np.where(h > .004, .034 * np.sqrt(np.clip((h - .004) / .05, 0, 1)) + np.clip(h - .054, 0, 1) * 3, 0))
    k = (but / np.maximum(r, 1e-6))[:, None]
    k = np.where((h < .11)[:, None], k, 1)
    V[:, :2] = [cx, cy] + (V[:, :2] - [cx, cy]) * k
    o.data.vertices.foreach_set('co', V.astype(np.float32).ravel())
    o.data.update()
    for q in [q for q in bpy.data.objects if q.type == 'CURVE' and q.name.startswith(('tee-ourlet', 'ourlet'))]:      # son ourlet du bas est caché
        c = np.array([p.co[:3] for sp in q.data.splines for p in (sp.points if len(sp.points) else sp.bezier_points)])
        if len(c) and abs(c[:, 0].mean() - cx) < .10 and abs(np.median(c[:, 2]) - z0.mean()) < .12:
            bpy.data.objects.remove(q)
    return float(z0.mean())


def zt_long(s):
    """de la taille au milieu du mollet"""
    return s.c.T['spine04'][2] + .075 - (s.c.T['foot.L'][2] + .17)


def lison():
    s = cousu('lison', vetir_lison)
    s.cuir, s.sombre = P.cuir((.075, .042, .024)), P.cuir((.034, .022, .015), 'cuir-sombre', .55, .35)
    P.chausser(s)
    m = P.etoffe((.46, .415, .33), 'foulard', .92, 1100, .14, None, .20, .006)
    o, V = coiffe(s, 'foulard', BORD_FOULARD, .011, m, lambda a, v: .016 * max(0, -math.cos(a)) ** 2 * math.sin(math.pi * min(1, v * 1.05)) + .0016 * math.sin(5 * a + 9 * v) * v + .0012 * math.sin(11 * a - 14 * v) * v)
    epaissir(o, .0022)
    A.tube('foulard-bord', [tuple(q) for q in V[-1]], .0026, m, cyc=True, res=2)
    k = V[-1][len(V[-1]) // 2]                                                 # le nœud, sur la nuque
    M = s.c.L['head']
    dos = M @ Y
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=14, radius=1, location=tuple(k + dos * .008))
    b = bpy.context.object
    b.name, b.scale = 'foulard-noeud', (.017, .011, .013)
    b.data.materials.append(m)
    b.data.shade_smooth()
    for sg, lg in ((1, .115), (-1, .090)):
        q = [k + dos * .010, k + dos * .022 + [sg * .012, 0, -.018], k + dos * .026 + [sg * .024, 0, -.055], k + dos * .020 + [sg * .030, 0, -lg]]
        P.ruban('foulard-pan', q, [dos] * 4, .034, m, .0022)
    ton = (.070, .038, .020)
    nuque(s, ton, lambda a: BORD_FOULARD(a) + .010, 7000, .022, .10)
    te = s.c.T['head']
    visage(s, ton, te + [-.5, -4, .05], .9)
    finir(s, 'lison')


# ------------------------------------------------------------------ Balt
def corps_balt():
    return C.charger(sexe='male', muscle=.80, poids=.50, vieux=.30, taille=.58, origines={'caucasian': .72, 'african': .28})


def contre(ar, axe, b, off):
    """Le point b plaqué sur l'habit, vu depuis l'axe du corps."""
    v = unit(np.asarray(b) - axe)
    h = ar.ray_cast(Vector(axe + v * .6), Vector(-v), .6)
    return (np.array(h[0]) if h[0] is not None else np.asarray(b)) + v * off, v


def pan_devant(s, tr, mat, zt, long, hb, tour_, bavette, masse, raideur, pli, images=50):
    """La pièce du tablier, taillée autour du corps puis tombée : tour_ et bavette, en degrés de chaque côté."""
    c = s.c
    ctr = c.T['spine04']
    ar = P.arbre(tr)
    n, mh, mb = 90, 16, 40
    V, tours = [], {}
    rm = None
    for i in range(mh + mb):
        bas = i >= mh
        t = (i - mh) / (mb - 1) if bas else 0
        z = zt - long * t if bas else zt + hb * (1 - i / mh)
        _, r = tour(ar, ctr, z, 180)
        r = gaussian_filter(np.minimum(r, .46), 4, mode='wrap')
        if bas:                                                                 # sous les hanches, le cuir garde leur tour au lieu de suivre chaque jambe
            rm = r if rm is None else np.maximum(rm, r)
            r = gaussian_filter(rm, 6, mode='wrap') + .02 * t
        am = math.radians(tour_) if bas else math.radians(bavette + (tour_ - bavette) * (i / mh) ** 2.2)
        a = np.linspace(-am, am, n)
        q = np.interp(np.mod(a, 2 * math.pi), np.linspace(0, 2 * math.pi, 181), np.r_[r, r[0]]) + .012
        V.append(np.c_[ctr[0] + np.sin(a) * q, ctr[1] - np.cos(a) * q, np.full(n, z)])
    V = np.array(V)
    o = maille('tablier', V.reshape(-1, 3), [[i * n + j, (i + 1) * n + j, (i + 1) * n + j + 1, i * n + j + 1] for i in range(mh + mb - 1) for j in range(n - 1)], mat)
    P.drape(o, [(j, 1) for j in range(n)] + [((mh + d) * n + j, 1) for d in (0, 1) for j in range(n)], images, masse=masse, raideur=raideur, pli=pli, q=6, auto=False, ecart=.004)
    ob = P.choc(tr, .013, .006)
    P.derouler(images)
    P.fige(o)
    bpy.data.objects.remove(ob)
    return o


def tablier_cuir(s, mat, lien, laiton, zt, long=.62, hb=.30):
    """Le tablier de forge : du cuir lourd qui enveloppe les côtés, tenu par deux bretelles croisées dans le dos et une ceinture nouée."""
    c = s.c
    ctr = c.T['spine04']
    tr = tronc(s.corps, s.che, s.pan)
    ar = P.arbre(tr)
    n = 90
    o = pan_devant(s, tr, mat, zt, long, hb, 112, 32, .45, 30, 3.0)
    s.dessus(o, s.che, .006, 4)
    s.ourlet(o, .0022, lien)
    a, r = tour(ar, ctr, zt, 90)
    r = gaussian_filter(r, 2, mode='wrap') + .016
    D = np.c_[np.sin(a), -np.cos(a), 0 * a]
    q = ctr * [1, 1, 0] + D * r[:, None] + [0, 0, zt]
    P.ruban('lien', np.r_[q, q[:2]], np.r_[D, D[:2]], .036, lien, .0045)
    d = q[45]
    for sg in (1, -1):
        P.ruban('lien', [d, d + [sg * .030, .020, .022], d + [sg * .062, .026, .006], d + [sg * .064, .022, -.014], d + [sg * .032, .016, -.012], d + [0, .008, 0]], [Y] * 6, .018, lien, .004)
        P.ruban('lien', [d + [0, .006, 0], d + [sg * .016, .020, -.05], d + [sg * .030, .026, -.12], d + [sg * .030, .034, -.18]], [Y] * 4, .018, lien, .004)
    W = np.array([v.co for v in o.data.vertices])[:n]
    haut = c.T['neck01'][2]
    B0 = []
    for sg in (1, -1):
        K = np.array([W[0 if sg < 0 else -1] + [0, .004, -.012], [sg * .105, -.10, haut - .10], [sg * .100, -.055, haut - .030], [sg * .096, .01, haut + .01], [sg * .092, .07, haut - .03],
                      [sg * .070, .14, haut - .10], [0, .16, haut - .205], [-sg * .085, .16, haut - .33], [-sg * .128, .13, zt + .012]])
        K[1:, 0] += ctr[0]
        from scipy.interpolate import CubicSpline
        t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(K, axis=0), axis=1))]
        k = CubicSpline(t, K)(np.linspace(0, t[-1], 34))
        L_ = [contre(ar, np.array([ctr[0] + (b[0] - ctr[0]) * .45, ctr[1] - .01, min(b[2], haut - .10)]), b, .0042 + (.0045 if sg > 0 else 0)) for b in k]
        Q_ = np.array([a_ for a_, _ in L_])
        for _ in range(3):
            Q_[1:-1] = (Q_[:-2] + 2 * Q_[1:-1] + Q_[2:]) / 4
        P.ruban('bretelle', Q_, [b_ for _, b_ in L_], .036, mat, .0042)
        B0.append(Q_)
    g = np.linalg.norm(B0[0][:, None] - B0[1][None], axis=-1)
    i, j = np.unravel_index(np.where(B0[0][:, None, 1] > ctr[1] + .03, g, 9).argmin(), g.shape)
    x = (B0[0][i] + B0[1][j]) / 2
    bpy.ops.mesh.primitive_torus_add(major_radius=.021, minor_radius=.0036, major_segments=40, minor_segments=12, location=tuple(x + [0, .010, 0]), rotation=(math.radians(84), 0, 0))
    bpy.context.object.data.materials.append(laiton)
    bpy.context.object.data.shade_smooth()
    for q_ in tr:
        bpy.data.objects.remove(q_)
    return o


def revers(s, mat):
    """Les manches retroussées : deux bourrelets de toile au-dessus du coude, jamais ronds."""
    V = np.array([v.co for v in s.che.data.vertices])
    V = V[en_bas(s, s.che)[1]]                                                 # la manche seule : le flanc de la chemise frôle l'avant-bras
    r = np.random.default_rng(3)
    for k, sg in (('L', 1), ('R', -1)):
        e, w = s.c.T[f'lowerarm01.{k}'], s.c.T[f'wrist.{k}']
        d = unit(w - e)
        x = (V - e) @ d
        fin = x[(np.linalg.norm(np.cross(V - e, d), axis=1) < .10) & (V[:, 0] * sg > 0)].max()
        u = unit(np.cross(d, [0, 1, 0]))
        v = np.cross(d, u)
        q = V[(np.abs(x - fin + .012) < .012) & (np.linalg.norm(np.cross(V - e, d), axis=1) < .10)]
        c0 = q.mean(0)
        ray = np.linalg.norm(np.cross(q - c0, d), axis=1).mean()
        for h, g, ep in ((-.004, .003, .0085), (-.018, .005, .0095), (-.033, .004, .0085)):
            a = np.linspace(0, 2 * math.pi, 40, endpoint=False)
            f = r.uniform(0, 6.28, 3)
            rr = ray + g + .0022 * np.sin(2 * a + f[0]) + .0016 * np.sin(5 * a + f[1])
            hh = h + .0035 * np.sin(a + f[2])
            tube('revers', [tuple(c0 + d * (.012 + hh[i]) + (u * math.cos(a[i]) + v * math.sin(a[i])) * rr[i]) for i in range(40)], ep, mat, cyc=True, res=3)


def vetir_balt():
    c = corps_balt()
    p = aplomb(c, .30, 10)
    poing = ((18, 20, 16), (42, 54, 30), (46, 58, 32), (48, 60, 32), (50, 58, 32))
    p['doigts.R'], p['avant.R'] = poing, (-.02, -.34, -1)
    c.poser(p)
    s = A.Personne(c, I.peau((.27, .145, .092)))
    s.toile = P.etoffe((.070, .062, .054), 'pantalon', .93, 1200, .28, (0., .55, .40), .25, .008)
    s.lin = P.etoffe((.42, .375, .29), 'chemise', .90, 1300, .16, None, .20, .007, .10)
    s.pan = P.pantalon(s, s.toile, True)
    s.che = T.tee(s, s.lin, 1.14, -.040, .034, .012, 11, .26)
    s.che.modifiers['tissu'].settings.shrink_min = -.04
    s.simule(vent=((1, .2, .1), .5, .3))
    s.r, s.bottes, s.aide, s.assis, s.fini, s.tissus = T.reperes(c), True, 'aucune', False, [], []
    P.plis_porte(s)
    s.dessus(s.che, s.pan, .004, 5)
    s.ourlet(s.che, .0017)
    s.peausserie = P.cuir((.135, .074, .036), 'tablier', .58, .8)
    s.ganse = P.cuir((.060, .032, .018), 'ganse', .55, .6)
    s.laiton = P.laiton()
    s.tab = tablier_cuir(s, s.peausserie, s.ganse, s.laiton, c.T['spine04'][2] + .045)
    epaissir(s.tab, .0032)
    return s


def balt():
    s = cousu('balt', vetir_balt)
    s.cuir, s.sombre = P.cuir((.090, .046, .024)), P.cuir((.034, .022, .015), 'cuir-sombre', .55, .35)
    P.chausser(s)
    revers(s, s.lin)
    from voyageurs import cheveux_dos
    ton = (.014, .009, .007)
    cheveux_dos(s, ton, 60000, .017, 0, .30)
    # le marteau : le manche passe au creux des doigts, la tête pend devant le genou
    h, d = I.poignee(s.c, 'R'), unit([-.04, -.42, -.90])
    bois, fer = P.etoffe((.20, .115, .055), 'manche', .6, 300, .3), P.matiere((.11, .11, .115), 'fer', .42, 1., grain=(60, .4, .001))
    tube('manche', [h - d * .11, h - d * .02, h + d * .12, h + d * .27], .0135, bois, rayons=[1.12, 1, .92, 1.0])
    bpy.ops.mesh.primitive_cube_add(size=1, location=tuple(h + d * .275))
    b = bpy.context.object
    b.name, b.dimensions = 'fer', (.046, .118, .046)
    b.rotation_mode, b.rotation_quaternion = 'QUATERNION', Vector(tuple(unit(np.cross(d, X)))).to_track_quat('Y', 'Z')
    e = b.modifiers.new('b', 'BEVEL')
    e.width, e.segments = .007, 3
    b.data.materials.append(fer)
    visage(s, ton, s.c.T['head'] + [.6, -4, 0], 1.8)
    finir(s, 'balt')


# ------------------------------------------------------------------ Tomaz
def corps_tomaz():
    t = [('head/head-oval', .4), ('chin/chin-width-incr', .3), ('nose/nose-hump-incr', .25), ('neck/neck-scale-horiz-incr', .2), (I.U + 'mouth-corner-puller', .15), (I.U + 'eye-left-slit', .12), (I.U + 'eye-right-slit', .16)]
    return C.charger(sexe='male', muscle=.88, poids=.48, vieux=.16, taille=.60, origines={'caucasian': .8, 'african': .2}, plus=I.existe(t))


def base(c, p, ton, pantalon, chemise, manche, long=-.040):
    """Le pantalon et la chemise de tous : ce qui change d'une personne à l'autre vient après."""
    s = A.Personne(c, I.peau(ton))
    s.toile = P.etoffe(pantalon, 'pantalon', .93, 1200, .28, (0., .55, .40), .25, .008)
    s.lin = P.etoffe(chemise, 'chemise', .90, 1300, .16, None, .20, .007, .08)
    s.pan = P.pantalon(s, s.toile, True)
    s.che = T.tee(s, s.lin, manche, long, .032, .012, 11, .27)
    s.che.modifiers['tissu'].settings.shrink_min = -.035
    return s


def tombe(s, *dessus):
    s.simule(vent=((1, .2, .1), .5, .3))
    I.teinter(s)
    s.r, s.bottes, s.aide, s.assis, s.fini, s.tissus = T.reperes(s.c), True, 'aucune', False, [], []
    P.plis_porte(s)
    s.dessus(s.che, s.pan, .004, 5)
    egaliser(s, s.che)
    s.ourlet(s.che, .0017)


def cuirs_(s, c=(.090, .046, .024)):
    s.cuir, s.sombre, s.laiton = P.cuir(c), P.cuir((.034, .022, .015), 'cuir-sombre', .55, .35), P.laiton()


def vetir_tomaz():
    c = corps_tomaz()
    p = aplomb(c, .28, 6)
    s = base(c, p, (.33, .175, .105), (.098, .078, .056), (.42, .355, .25), 1.14)
    s.peausserie, s.ganse = P.etoffe((.082, .060, .038), 'gilet', .94, 1200, .28, None, .30, .011), P.cuir((.060, .032, .018), 'ganse', .55, .6)
    s.gil = I.gilet(s, s.peausserie, s.ganse)
    tombe(s)
    s.dessus(s.gil, s.che, .007, 10)
    s.repasse(s.gil, 40)
    egaliser(s, s.gil)
    s.ourlet(s.gil, .0028, s.ganse)
    return s


def tomaz():
    s = cousu('tomaz', vetir_tomaz)
    cuirs_(s)
    dans_le_pantalon(s, s.che)                                                 # un pan qui sort se dresse dans le dos dès qu'il marche
    I.lacer(s, s.gil, P.matiere((.16, .12, .075), 'fil', .9), s.laiton)
    I.ceinture(s, s.cuir, s.laiton)
    P.chausser(s)
    revers(s, s.lin)
    from voyageurs import cheveux_courts
    ton = (.036, .020, .011)
    cheveux_courts(s, ton, 70000, .046, .45)
    T.barbe(s, ton, 22000, .016, 0)
    visage(s, ton, s.c.T['head'] + [.3, -4, 0], 2.0)
    finir(s, 'tomaz')


# ------------------------------------------------------------------ Sacha
def corps_sacha():
    t = [('head/head-oval', .3), ('cheek/l-cheek-volume-incr', .15), ('cheek/r-cheek-volume-incr', .15), (I.U + 'mouth-corner-puller', .30), (I.U + 'eyebrows-left-inner-up', .10)]
    return C.charger(sexe='male', muscle=.42, poids=.28, vieux=0., taille=.44, origines={'caucasian': .2, 'african': .1, 'asian': .7}, plus=I.existe(t))


def vetir_sacha():
    c = corps_sacha()
    p = aplomb(c, .28, 8)
    s = base(c, p, (.37, .205, .125), (.112, .092, .068), (.115, .215, .178), 1.10, -.02)
    tombe(s)
    return s


def sacha():
    s = cousu('sacha', vetir_sacha)
    cuirs_(s, (.105, .052, .026))
    taille = dans_le_pantalon(s, s.che)
    s.gil = s.che
    I.ceinture(s, s.cuir, s.laiton, taille - .006 - s.c.T['spine04'][2], [s.pan, s.che])
    P.chausser(s)
    revers(s, s.lin)
    from voyageurs import cheveux_courts
    ton = (.012, .009, .008)
    cheveux_courts(s, ton, 70000, .062, .55, 5)
    visage(s, ton, s.c.T['head'] + [-.3, -4, .1], 1.5)
    finir(s, 'sacha')


# ------------------------------------------------------------------ Odile
def corps_odile():
    t = [('head/head-oval', .4), ('chin/chin-prominent-incr', .15), ('nose/nose-scale-horiz-incr', .20), ('eyes/l-eye-bag-incr', .15), ('eyes/r-eye-bag-incr', .18), (I.U + 'mouth-corner-puller', .25), (I.U + 'eye-left-slit', .10)]
    return C.charger(sexe='female', muscle=.55, poids=.46, vieux=.22, taille=.52, origines={'caucasian': .35, 'african': .65}, plus=I.existe(t))


def corsage(s, mat):
    """Le haut de la tunique, fermé devant : il rejoint la jupe sous la ceinture d'étoffe."""
    r = T.reperes(s.c)
    ep, cou = r['ep'], r['cou']
    plans = [((0, cou[1], cou[2] - .030), (0, -.45, 1)), ((0, 0, s.c.tete['spine04'][2] + .055), (0, 0, -1), lambda p: abs(p[0]) < ep[0] + .06)]
    for g in (1, -1):
        plans.append((np.array([g * (ep[0] - .006), ep[1], ep[2]]), np.array([g * 1., 0, .10]), lambda p, g=g: p[0] * g > .05))
    o = s.coupe('gilet', plans, lambda p, n: .015, mat, sub=2)
    s.repasse(o, 14)
    s.moule(o, .0045, 1)
    return o


def chale(s, mat, frange):
    """Le châle : un triangle de laine jeté sur les épaules, la pointe dans le dos, les deux bouts croisés sur la poitrine et épinglés."""
    c = s.c
    ar = P.arbre([s.corps, s.che, s.gil])
    cou = c.T['neck01']
    n, m = 150, 30
    a = np.linspace(-math.pi, math.pi, n, endpoint=False)                    # 0 : devant
    V = np.zeros((m, n, 3))
    lg = .235 + .150 * np.exp(-((np.abs(a) - math.pi) / .62) ** 2) + .060 * np.exp(-(a / .40) ** 2) - .030 * np.exp(-((np.abs(a) - 1.55) / .5) ** 2)
    for i in range(m):
        t = i / (m - 1)
        L_ = lg * t
        rr = .078 + np.minimum(L_, .13) * 1.05 + np.maximum(L_ - .13, 0) * .30
        z = cou[2] + .030 - np.minimum(L_, .13) * .35 - np.maximum(L_ - .13, 0) * .97
        V[i] = np.c_[cou[0] + np.sin(a) * rr * 1.10, cou[1] + .006 - np.cos(a) * rr, z]
    for i in range(m):
        for j in range(n):
            q = V[i, j]
            o_ = np.array([cou[0], cou[1], min(q[2], cou[2] - .02)])
            d = unit(q - o_)
            h = ar.ray_cast(Vector(o_ + d * .7), Vector(-d), .7)
            if h[0] is not None and .7 - h[3] + .012 > np.linalg.norm(q - o_):
                V[i, j] = o_ + d * (.7 - h[3] + .012)
    for _ in range(3):
        V[1:-1] = (V[:-2] + 2 * V[1:-1] + V[2:]) / 4
        V = (np.roll(V, 1, 1) + 2 * V + np.roll(V, -1, 1)) / 4
    r = np.random.default_rng(4)
    pl = gaussian_filter(r.normal(0, 1, n), 2.2, mode='wrap')
    V += (np.c_[np.sin(a), -np.cos(a), 0 * a] * (pl * .012)[:, None])[None] * np.linspace(0, 1, m)[:, None, None]
    o = maille('chale', V.reshape(-1, 3), [[i * n + j, (i + 1) * n + j, (i + 1) * n + (j + 1) % n, i * n + (j + 1) % n] for i in range(m - 1) for j in range(n)], mat)
    P.drape(o, [(j, 1) for j in range(n)] + [(j + n, .7) for j in range(n)], 60, masse=.30, raideur=20, pli=1.0, q=6, auto=False, ecart=.004)
    ob = P.choc([s.corps, s.che, s.gil], .013, .006)
    P.derouler(60)
    P.fige(o)
    bpy.data.objects.remove(ob)
    s.dessus(o, s.che, .005, 5)
    s.dessus(o, s.gil, .005, 5)
    Q_ = np.array([v.co for v in o.data.vertices]).reshape(m, n, 3)
    # la frange, brin par brin, au bord
    H = []
    for j in range(0, n):
        for k in range(3):
            f = k / 3
            b0, b1 = Q_[-1, j] * (1 - f) + Q_[-1, (j + 1) % n] * f, Q_[-3, j] * (1 - f) + Q_[-3, (j + 1) % n] * f
            d = unit(unit(b0 - b1) + [0, 0, -1.2]) + r.normal(0, .06, 3)
            H.append([b0 + d * .042 * t for t in np.linspace(0, 1, 6)])
    H = np.array(H)                                                         # (brins, 6, 3) : de petits tubes à trois côtés
    c3 = np.array([[math.cos(k * 2.0944), math.sin(k * 2.0944), 0] for k in range(3)])
    R_ = np.linspace(.0016, .0009, 6)[None, :, None, None] * c3[None, None]
    B = (H[:, :, None] + R_).reshape(-1, 3)
    maille('chale-frange', B, [[h * 18 + i * 3 + k, h * 18 + i * 3 + (k + 1) % 3, h * 18 + (i + 1) * 3 + (k + 1) % 3, h * 18 + (i + 1) * 3 + k] for h in range(len(H)) for i in range(5) for k in range(3)], frange)
    epaissir(o, .0032)
    # les deux bouts croisés, retenus par une fibule
    av = Q_[:, n // 2]
    i = int(m * .52)
    p, d = av[i], unit(np.cross(Q_[i, n // 2 + 2] - Q_[i, n // 2 - 2], Q_[i + 1, n // 2] - Q_[i - 1, n // 2]))
    d = d if d[1] < 0 else -d
    s.fibule = (p + d * .008, d)
    return o


def vetir_odile():
    c = corps_odile()
    p = aplomb(c, .30, -8)
    s = base(c, p, (.215, .108, .062), (.080, .064, .048), (.44, .40, .32), 1.80, -.035)
    bleu = (.062, .115, .142)
    s.laine = P.etoffe(bleu, 'jupe', .95, 1000, .24, (.10, .60, .40), .30, .009)
    s.haut_ = P.etoffe(bleu, 'gilet', .95, 1000, .24, None, .30, .009)
    s.gil = corsage(s, s.haut_)
    tombe(s)
    rentrer(s, s.che, c.T['spine04'][2] + .045)
    s.jupe, zt = jupe(s, s.laine, c.T['spine04'][2] + .075 - (c.T['lowerleg01.L'][2] - .06))
    s.dessus(s.gil, s.che, .007, 10)
    s.dessus(s.gil, s.jupe, .004, 3)
    s.repasse(s.gil, 20)
    s.ourlet(s.gil, .0022)
    epaissir(s.jupe, .0022)
    s.ourlet(s.jupe, .0022)
    s.zt = zt
    s.ocre = P.etoffe((.315, .160, .040), 'chale', .97, 700, .30, None, .45, .014)
    chale(s, s.ocre, P.etoffe((.36, .19, .055), 'frange', .97, 700, .2))
    return s


def odile():
    s = cousu('odile', vetir_odile)
    cuirs_(s)
    c = s.c
    # la ceinture d'étoffe, sur la couture de la jupe
    ar = P.arbre([s.jupe, s.gil])
    ctr = c.T['spine04']
    a, r = tour(ar, ctr, s.zt - .008, 90)
    r = gaussian_filter(np.maximum(r, gaussian_filter(r, 3, mode='wrap')), 2, mode='wrap') + .006
    D = np.c_[np.sin(a), -np.cos(a), 0 * a]
    q = ctr * [1, 1, 0] + D * r[:, None] + [0, 0, s.zt - .008]
    P.ruban('ceinture', np.r_[q, q[:2]], np.r_[D, D[:2]], .050, P.etoffe((.120, .058, .030), 'ceinture', .93, 1000, .2), .004)
    p, d = s.fibule
    bpy.ops.mesh.primitive_torus_add(major_radius=.017, minor_radius=.0028, major_segments=36, minor_segments=10, location=tuple(p), rotation=Vector(tuple(d)).to_track_quat('Z', 'Y').to_euler())
    bpy.context.object.name = 'chale-fibule'
    bpy.context.object.data.materials.append(s.laiton)
    u = unit(np.cross(d, Z))
    tube('chale-epingle', [tuple(p - u * .028 + d * .001), tuple(p + d * .004), tuple(p + u * .028 + d * .001)], .0016, s.laiton)
    P.chausser(s)
    from voyageurs import cheveux_dos
    ton = (.014, .010, .008)
    cheveux_dos(s, ton, 60000, .070, .06, .8)
    chignon(s, ton)
    visage(s, ton, c.T['head'] + [-.4, -4, 0], 1.3)
    finir(s, 'odile')


def chignon(s, ton, ray0=.037, n=5200, plus=(0, 0, 0)):
    """Une torsade enroulée sur elle-même, à l'arrière du crâne : quelques grosses mèches qui se croisent, pas une pelote."""
    r = np.random.default_rng(5)
    te, haut = s.c.T['head'], s.pose[:, 2].max()
    arriere = s.pose[s.pose[:, 2] > haut - .16][:, 1].max()
    ctr = np.array([te[0], arriere + .018, haut - .098]) + plus
    m = 22
    u = np.linspace(0, 1, m)
    q = r.integers(0, 11, n)                                                   # onze mèches, chacune sa pente et sa hauteur
    ax = r.normal(0, .42, (11, 3))[q] + r.normal(0, .035, (n, 3)) + [0, 1, .15]
    ax /= np.linalg.norm(ax, axis=1, keepdims=True)
    e1 = np.cross(ax, [0, 0, 1.])
    e1 /= np.linalg.norm(e1, axis=1, keepdims=True)
    e2 = np.cross(ax, e1)
    f0, tr = r.uniform(0, 6.28, 11)[q] + r.normal(0, .5, n), r.uniform(1.8, 3.6, n)
    e = r.normal(0, .13, n)                                                    # la place du cheveu dans sa mèche, bombée
    h_ = np.clip(np.linspace(-.80, .80, 11)[r.permutation(11)][q] + e, -.95, .95)
    ray = ray0 * (.80 + .16 * r.random(11)[q] + .13 * np.sqrt(np.clip(1 - (e / .26) ** 2, 0, 1)) * r.random(n) ** .4)
    f = f0[:, None] + tr[:, None] * u
    Q_ = ctr + (e1[:, None] * np.cos(f)[..., None] + e2[:, None] * np.sin(f)[..., None]) * (ray * np.sqrt(1 - .75 * h_ ** 2))[:, None, None] + (ax * (h_ * .024)[:, None])[:, None]
    s.meches('chignon', Q_, A.poil(ton, 'chignon'), r0=.00022, r1=.00012)


# ------------------------------------------------------------------ Marthe
def corps_marthe():
    t = [('head/head-square', .25), ('chin/chin-width-incr', .2), ('nose/nose-scale-horiz-incr', .15), ('eyes/l-eye-bag-incr', .4), ('eyes/r-eye-bag-incr', .36), ('neck/neck-scale-horiz-incr', .2),
         (I.U + 'mouth-corner-puller', .28), (I.U + 'eye-left-slit', .30), (I.U + 'eye-right-slit', .34)]
    return C.charger(sexe='female', muscle=.84, poids=.52, vieux=.52, taille=.52, origines={'caucasian': .5, 'african': .5}, plus=I.existe(t))


def jambes_reunies(s, long):
    """Ce que le tablier touche quand il n'y a pas de jupe : l'enveloppe des deux jambes, fermée en haut et en bas."""
    c = s.c
    zt, ctr = c.T['spine04'][2] + .075, c.T['spine04']
    ar = P.arbre(tronc(s.corps, s.che, s.pan))
    n, m = 160, 40
    J = np.zeros((m, n, 3))
    for i in range(m):
        z = zt - long * i / (m - 1)
        a, r = tour(ar, ctr, z, n)
        r = gaussian_filter(np.maximum(r, gaussian_filter(r, 8, mode='wrap')), 5, mode='wrap') + .010 + .020 * i / (m - 1)
        J[i] = np.c_[ctr[0] + np.sin(a) * r, ctr[1] - np.cos(a) * r, np.full(n, z)]
    o = maille('jupon', J.reshape(-1, 3), [[i * n + j, (i + 1) * n + j, (i + 1) * n + (j + 1) % n, i * n + (j + 1) % n] for i in range(m - 1) for j in range(n)] + [list(range(n))[::-1], list(range((m - 1) * n, m * n))])
    o.hide_render = True
    return o, zt


def vetir_marthe():
    c = corps_marthe()
    p = aplomb(c, .30, 7)
    s = base(c, p, (.215, .108, .060), (.092, .080, .046), (.120, .205, .290), 1.08)
    tombe(s)
    rentrer(s, s.che, c.T['spine04'][2] + .045)
    lg = c.T['spine04'][2] + .075 - (c.T['lowerleg01.L'][2] - .02)
    s.jupon, zt = jambes_reunies(s, lg + .10)
    s.jupe = s.pan
    s.tab = tablier(s, P.etoffe((.205, .118, .050), 'tablier', .94, 900, .22, (.05, .60, .45), .30, .010), zt, lg)
    epaissir(s.tab, .0022)
    del s.jupe
    return s


def paille(s, bord=.232, ruban=(.050, .105, .150)):
    """Le chapeau de paille : large, tressé en anneaux, un peu déformé par la pluie."""
    c = s.c
    M, te = c.L['head'], c.T['head']
    ze = c.V[c.grp['helper-l-eye']][:, 2].mean() - c.tete['head'][2]
    q = (s.pose - te) @ M
    q = q[q[:, 2] > ze + .045]                                                 # le crâne, au-dessus du front
    cx, cy = (q[:, 0].min() + q[:, 0].max()) / 2, (q[:, 1].min() + q[:, 1].max()) / 2
    rx, ry, top = np.ptp(q[:, 0]) / 2 + .010, np.ptp(q[:, 1]) / 2 + .010, q[:, 2].max()
    b = ze + .056
    prof = [(bord, -.026), (bord * .97, -.022), (bord * .82, -.008), (.140, .001), (.112, .005), (.101, .012), (.100, .045), (.094, .074), (.078, .096), (.050, .106), (.022, .106), (.002, .103)]
    n = 96
    t = np.linspace(0, 2 * math.pi, n, endpoint=False)
    V = np.array([np.c_[cx + np.cos(t) * r * rx / .100 * (1 if r < .13 else (.130 + (r - .130) * .100 / rx) / r), cy + np.sin(t) * r * ry / .100 * (1 if r < .13 else (.130 + (r - .130) * .100 / ry) / r),
                        np.maximum(b + z, np.where(r < .06, top + .010, -9)) + (.016 * np.sin(2 * t + 1.1) + .007 * np.sin(5 * t)) * max(0, (r - .12) / .1)] for r, z in prof])
    m = P.etoffe((.560, .385, .150), 'chapeau', .92, 420, .30, None, .30, .012)
    o = maille('chapeau', (te + V.reshape(-1, 3) @ M.T), [[i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j] for i in range(len(prof) - 1) for j in range(n)], m)
    epaissir(o, .0040, 2)
    k = np.array([V[5] + [0, 0, .006], V[5] + [0, 0, .034]])
    u = (k - [cx, cy, 0])
    u[..., 2] = 0
    k = k + u / np.linalg.norm(u, axis=2, keepdims=True) * .0055
    rb = maille('chapeau-ruban', (te + k.reshape(-1, 3) @ M.T), [[j, (j + 1) % n, n + (j + 1) % n, n + j] for j in range(n)], P.etoffe(ruban, 'chapeau-ruban', .9, 900, .15))
    epaissir(rb, .0020)
    return o


def marthe():
    s = cousu('marthe', vetir_marthe)
    cuirs_(s, (.098, .058, .030))
    P.chausser(s)
    revers(s, s.lin)
    from voyageurs import cheveux_dos
    ton = (.050, .040, .034)
    paille(s)
    nuque(s, ton, lambda a: .030, 16000, .045, .35)
    chignon(s, ton, .034)
    visage(s, ton, s.c.T['head'] + [.4, -4, -.1], 1.5)
    finir(s, 'marthe')


# ------------------------------------------------------------------ Gil, Anselme
def corps_gil():
    t = [('head/head-rectangular', .3), ('nose/nose-hump-incr', .35), ('neck/neck-scale-horiz-decr', .2), ('eyes/l-eye-bag-incr', .3), ('eyes/r-eye-bag-incr', .3), (I.U + 'eye-left-slit', .35), (I.U + 'eye-right-slit', .35)]
    return C.charger(sexe='male', muscle=.62, poids=.34, vieux=.55, taille=.64, origines={'caucasian': .7, 'african': .1, 'asian': .2}, plus=I.existe(t))


def corps_anselme():
    t = [('head/head-oval', .3), ('nose/nose-scale-horiz-incr', .3), ('eyes/l-eye-bag-incr', .5), ('eyes/r-eye-bag-incr', .5), (I.U + 'mouth-corner-puller', .2)]
    return C.charger(sexe='male', muscle=.42, poids=.56, vieux=.90, taille=.50, origines={'caucasian': 1.}, plus=I.existe(t))


def vetir_gilet(c, sens, ton, pantalon, chemise, manche, col, ourlet=(.060, .032, .018), long=-.040):
    """Chemise, pantalon, gilet de drap : la tenue de Gil et celle d'Anselme, chacune ses couleurs et ses manches."""
    p = aplomb(c, .28, sens)
    s = base(c, p, ton, pantalon, chemise, manche, long)
    s.peausserie, s.ganse = P.etoffe(col, 'gilet', .94, 1200, .26, None, .30, .011), P.cuir(ourlet, 'ganse', .55, .6)
    s.gil = I.gilet(s, s.peausserie, s.ganse)
    tombe(s)
    s.dessus(s.gil, s.che, .007, 10)
    s.repasse(s.gil, 40)
    egaliser(s, s.gil)
    s.ourlet(s.gil, .0028, s.ganse)
    return s


def finir_gilet(s, nom, ton, coupe, barbe, retrousse):
    cuirs_(s)
    dans_le_pantalon(s, s.che)
    I.lacer(s, s.gil, P.matiere((.16, .12, .075), 'fil', .9), s.laiton)
    I.ceinture(s, s.cuir, s.laiton)
    P.chausser(s)
    if retrousse:
        revers(s, s.lin)
    coupe(s)
    T.barbe(s, ton, 24000, barbe, 0)
    visage(s, ton, s.c.T['head'] + [.2, -4, 0], 1.6)
    finir(s, nom)


def gil():
    """Le pêcheur : sec, la barbe grise, les manches retroussées, le chapeau de paille fatigué."""
    s = cousu('gil', lambda: vetir_gilet(corps_gil(), -7, (.300, .155, .090), (.062, .078, .098), (.46, .43, .36), 1.10, (.090, .112, .128)))
    ton = (.30, .28, .26)

    def coupe(s):
        paille(s, .205, (.060, .050, .040))
        nuque(s, ton, lambda a: .030, 16000, .040, .35)
    finir_gilet(s, 'gil', ton, coupe, .034, True)


def anselme():
    """Le plus âgé : les cheveux et la barbe blancs, le gilet lie-de-vin, un peu voûté."""
    from voyageurs import cheveux_courts
    s = cousu('anselme', lambda: vetir_gilet(corps_anselme(), 7, (.42, .25, .175), (.090, .072, .056), (.42, .37, .28), 1.80, (.150, .052, .042)))
    ton = (.56, .54, .51)
    finir_gilet(s, 'anselme', ton, lambda s: cheveux_courts(s, ton, 60000, .050, .45), .052, False)


# ------------------------------------------------------------------ sortie
def finir(s, nom):
    for o in list(bpy.data.objects):
        if o.type == 'ARMATURE' or o.name in ('Cube', 'Light', 'Camera') or o.name.startswith(('choc', 'obs', 'collants')):
            bpy.data.objects.remove(o)
    os.makedirs(travail('blend'), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=travail(f'blend/{nom}.blend'), compress=True)


def essai(spp=8, *noms):
    """Une seule personne en mémoire à la fois ; c'est la caméra qui tourne, avec ses lampes."""
    from communs import reglages_rendu, rendre
    from lumiere import camera
    for n in noms:
        bpy.ops.wm.open_mainfile(filepath=travail(f'blend/{n}.blend'))
        for o in [o for o in bpy.data.objects if o.type in ('CAMERA', 'LIGHT')]:
            bpy.data.objects.remove(o)
        bpy.ops.mesh.primitive_plane_add(size=12)
        I.scene_neutre()
        P_ = np.array([o.matrix_world @ Vector(b) for o in bpy.data.objects if o.type == 'MESH' and o.data.name != 'Plane' and len(o.data.vertices) > 200 for b in o.bound_box])
        haut = P_[:, 2].max()
        vues = [(f'{n}-{q}', a, np.array([0, -.02, haut / 2]), 5.4, 70, (300, 620)) for q, a in enumerate((0, 42, 180))] + [(f'{n}-{q}', a, np.array([0, -.05, haut - .15]), 1.7, 95, (420, 420)) for q, a in ((3, 8), (4, 215))]
        for nom, a, k, d, mm, t in vues:
            q, L_ = math.radians(a), []
            tour = lambda v: np.array([v[0] * math.cos(q) + v[1] * math.sin(q), -v[0] * math.sin(q) + v[1] * math.cos(q), v[2]])
            avant = set(bpy.data.objects)
            I.aire(k + tour((-2.6, -2.6, 1.6)), k, 220, (1, .92, .82), 1.2)
            I.aire(k + tour((2.8, 1.6, 1.4)), k, 170, (.70, .84, 1), 1.0)
            camera(tuple(k + tour((0, -d, .06 * d))), tuple(k), mm)
            reglages_rendu(*t, int(spp))
            rendre(travail(f'gens-{nom}.png'))
            for o in set(bpy.data.objects) - avant:
                bpy.data.objects.remove(o)


if __name__ == '__main__':
    t = time.time()
    if sys.argv[1] != 'essai':
        bpy.ops.wm.read_factory_settings(use_empty=True)
    dict(joren=joren, lison=lison, balt=balt, tomaz=tomaz, sacha=sacha, odile=odile, marthe=marthe, gil=gil, anselme=anselme, essai=essai)[sys.argv[1]](*sys.argv[2:])
    print(sys.argv[1], round(time.time() - t, 1), 's', flush=True)
