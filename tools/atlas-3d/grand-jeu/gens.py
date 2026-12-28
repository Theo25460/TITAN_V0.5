"""Ceux du village, cousus comme Isaure : un corps ordinaire, des étoffes simulées, un visage. Joren qui puise, Lison qui cuit le pain.

Mêmes personnes, mêmes habits et mêmes couleurs que dans habitants.py ; seule la main-d'œuvre change.
usage : gens.py joren | lison                 enregistre travail/blend/<nom>.blend, debout, bras le long du corps, museau vers -Y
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
        if o.name.startswith(('cheveux', 'barbe')) and 'gris' not in o.name and o.data.materials:
            o.data.materials[0] = m


def visage(s, ton, vers, fort=1):
    s.teinte = lambda *a, **k: None
    m = poil(tuple(q * .7 for q in ton), 'poil-visage')
    I.yeux(s, vers)
    I.cils(s, m)
    I.sourcils(s, m, int(1500 * fort))
    mater(ton)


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
    nuque(s, ton, lambda a: BORD_BONNET(a) if abs(a) > 1.85 else -1, 9000, .024)
    T.barbe(s, ton, 26000, .026, .04)
    k = s.c.T['head']
    visage(s, ton, k + [.5, -4, .02], 2.2)
    finir(s, 'joren')


# ------------------------------------------------------------------ Lison
def corps_lison():
    t = [('head/head-round', .6), ('head/head-fat-incr', .35), ('cheek/l-cheek-volume-incr', .5), ('cheek/r-cheek-volume-incr', .5), ('nose/nose-point-up', .22), ('eyes/l-eye-bag-incr', .32), ('eyes/r-eye-bag-incr', .3),
         (I.U + 'mouth-corner-puller', .50), (I.U + 'eye-left-slit', .22), (I.U + 'eye-right-slit', .18), (I.U + 'eyebrows-left-inner-up', .10)]
    return C.charger(sexe='female', muscle=.48, poids=.78, vieux=.40, taille=.46, origines={'caucasian': 1.}, plus=I.existe(t))


def tronc(*objs):
    """Les mêmes volumes sans les bras : une jupe se taille autour des hanches, pas autour des manches."""
    r = []
    for o in objs:
        bras = {g.index for g in o.vertex_groups if g.name.startswith(('upperarm', 'lowerarm', 'wrist', 'finger', 'metacarpal'))}
        q = np.array([sum(g.weight for g in v.groups if g.group in bras) for v in o.data.vertices])
        P_ = [tuple(v.co) for v in o.data.vertices]
        F = [tuple(p.vertices) for p in o.data.polygons if q[list(p.vertices)].max() < .5]
        t = maille('tronc', P_, F)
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
    tr = tronc(s.corps, s.che)
    ar = P.arbre(tr)
    n, m = 260, 58
    a, r0 = tour(ar, ctr, zt, n)
    r0 = gaussian_filter(r0, 4, mode='wrap') + .006
    V = np.zeros((m, n, 3))
    g = np.random.default_rng(7)
    ph = np.cumsum(g.uniform(.7, 1.3, n))
    ph = ph / ph[-1] * 2 * math.pi * 30                                      # une trentaine de fronces, jamais égales
    rm = np.maximum.accumulate(np.array([gaussian_filter(tour(ar, ctr, zt - long * i / (m - 1) * .5, n)[1], 5, mode='wrap') for i in range(m)]), 0)
    for i in range(m):
        t = i / (m - 1)
        R = np.maximum(rm[i] + .010, r0) + (.105 * t + .035 * min(1, t * 5))
        R = R + np.sin(ph) * (.0045 + .020 * t) * min(1, .35 + t * 4)
        V[i] = np.c_[ctr[0] + np.sin(a) * R, ctr[1] - np.cos(a) * R, np.full(n, zt - long * t)]
    o = maille('jupe', V.reshape(-1, 3), [[i * n + j, (i + 1) * n + j, (i + 1) * n + (j + 1) % n, i * n + (j + 1) % n] for i in range(m - 1) for j in range(n)], mat)
    P.drape(o, [(i, 1) for i in range(n)] + [(i, .55) for i in range(n, 2 * n)], images, masse=.26, raideur=16, pli=.45, q=6, auto=False, ecart=.004)
    ob = P.choc(tr, .014, .005)
    P.derouler(images)
    P.fige(o)
    for q in [ob] + tr:
        bpy.data.objects.remove(q)
    o['n'] = n
    return o, zt


def tablier(s, mat, zt, long, images=54):
    """Le tablier : la bavette sur la poitrine, le grand pan sur la jupe, d'une seule pièce."""
    c = s.c
    ctr = c.T['spine04']
    tr = tronc(s.corps, s.che) + [s.jupe]
    ar = P.arbre(tr)
    n, mh, mb = 57, 17, 46
    hb = .235
    V = []
    for i in range(mh + mb):
        haut = i < mh
        z = zt + hb * (1 - i / mh) if haut else zt - long * (i - mh) / (mb - 1)
        t = 0 if haut else (i - mh) / (mb - 1)
        l = .105 + .012 * (i / mh) if haut else .117 + (.235 - .117) * min(1, t * 7) ** .6 + .03 * t
        rg = []
        for j in range(n):
            u = (j / (n - 1) * 2 - 1) * l
            h = ar.ray_cast(Vector((ctr[0] + u, ctr[1] - .8, z)), Vector((0, 1, 0)), 1.4)
            y = h[0][1] if h[0] is not None else ctr[1] - .02
            rg.append((ctr[0] + u, y - .010, z))
        V.append(rg)
    V = np.array(V)
    V[..., 1] = np.minimum(gaussian_filter(V[..., 1], (1.2, 1.6)), V[..., 1])
    o = maille('tablier', V.reshape(-1, 3), [[i * n + j, (i + 1) * n + j, (i + 1) * n + j + 1, i * n + j + 1] for i in range(mh + mb - 1) for j in range(n - 1)], mat)
    P.drape(o, [(j, 1) for j in range(n)] + [((mh + d) * n + j, 1) for d in (0, 1) for j in range(n)], images, masse=.20, raideur=18, pli=.35, q=6, auto=False, ecart=.004)
    ob = P.choc(tr, .012, .005)
    P.derouler(images)
    P.fige(o)
    bpy.data.objects.remove(ob)
    s.dessus(o, s.jupe, .005, 5)
    s.dessus(o, s.che, .004, 4)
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
    bpy.data.objects.remove(s.pan)
    s.ourlet(s.che, .0017)
    s.laine = P.etoffe((.200, .088, .046), 'jupe', .95, 900, .26, (.10, .70, .35), .30, .010)
    s.coton = P.etoffe((.56, .525, .455), 'tablier', .92, 1000, .12, None, .16, .006)
    zt = 0
    s.jupe, zt = jupe(s, s.laine, zt_long(s))
    s.tab = tablier(s, s.coton, zt, zt_long(s) - .11)
    epaissir(s.jupe, .0022)
    epaissir(s.tab, .0018)
    s.ourlet(s.jupe, .0022)
    return s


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
    visage(s, ton, te + [-.5, -4, .05])
    finir(s, 'lison')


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
    dict(joren=joren, lison=lison, essai=essai)[sys.argv[1]](*sys.argv[2:])
    print(sys.argv[1], round(time.time() - t, 1), 's', flush=True)
