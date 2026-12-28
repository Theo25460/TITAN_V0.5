"""Ceux qui vivent dans le jeu, image par image : chaque corps est habillé une fois, lié à son squelette, puis posé autant de fois qu'il faut.

usage : personnes.py nom… [--spp 20] [--essai]      écrit travail/jeu/p-<nom>/<cycle>-<vue>-<image>.exr puis p-<nom>.json
Couleur sous un ciel blanc, et sens de la surface (normale) : le jeu les éclaire lui-même, par le soleil, la lune, le feu ou une lanterne.
Vue : 0 nous regarde, 90 marche vers la droite, 180 s'éloigne. La gauche est le miroir de la droite.
"""
from outils import *
from scipy.spatial import cKDTree
import human
import personnages
from personnages import porteur, pose_debout, poing, chignon, cheveux_courts, CAPES
from habitants import Habitant, X, Y, Z

PPM = 128                                    # pixels par mètre
CEL = (176, 256)                             # une case : 1,37 m sur 2 m ; les pieds sont à 14 pixels du bas
PIED = 14
S = math.sin
lisse = lambda q: q * q * (3 - 2 * q)
RIGIDES = {'main_r': 'hand_r', 'main_l': 'hand_l', 'tete': 'head', 'dos': 'spine_03'}


# ------------------------------------------------------------------ les gestes : t de 0 à 1 dans la boucle → os, cinématique, décalage
def bras_repos(rot, k=1.0):
    rot.update(upperarm_r=[(Y, -37), (X, 5)], lowerarm_r=[(X, 6)], upperarm_l=[(Y, 37), (X, 5)], lowerarm_l=[(X, 4)])
    poing(rot, 'r', .5)
    poing(rot, 'l', .5)


def courbe(points):
    """Une articulation au fil de la foulée : (instant, angle), bouclé et lissé."""
    from scipy.interpolate import CubicSpline
    q = sorted(points)
    return CubicSpline([x for x, _ in q] + [q[0][0] + 1], [y for _, y in q] + [q[0][1]], bc_type='periodic')


# flexion de la hanche, du genou, de la cheville ; 0 = le talon se pose
MARCHE = [courbe(q) for q in ([(0, 25), (.12, 21), (.30, 4), (.50, -13), (.60, -6), (.75, 20), (.87, 28)],
                              [(0, 5), (.12, 15), (.32, 5), (.48, 9), (.60, 36), (.72, 58), (.86, 26), (.96, 4)],
                              [(0, 1), (.08, -5), (.30, 6), (.46, 10), (.61, -17), (.78, 1)])]
COURSE = [courbe(q) for q in ([(0, 32), (.15, 20), (.36, -16), (.50, -8), (.72, 42), (.86, 44)],
                              [(0, 18), (.14, 38), (.34, 18), (.52, 78), (.66, 104), (.84, 52), (.95, 18)],
                              [(0, 4), (.15, 18), (.36, -20), (.55, -12), (.80, 4)])]


def foulee(t, jambes, bras, coude, dos, tourne, vol=0):
    a = math.tau * t
    rot = {}
    bras_repos(rot)
    for c, d in (('r', 0), ('l', .5)):
        h, g, ch = (float(f((t + d) % 1)) for f in jambes)
        rot[f'thigh_{c}'], rot[f'calf_{c}'], rot[f'foot_{c}'] = [(Y, 4 if c == 'l' else -4), (X, -h)], [(X, g)], [(X, -ch)]
        q = math.cos(math.tau * (t + d) - .15)                          # le bras part à l'envers de la jambe
        rot[f'upperarm_{c}'] = [(Y, 38 if c == 'l' else -38), (X, bras * q + 3)]
        rot[f'lowerarm_{c}'] = [(X, -coude * (1 - .45 * q))]
    rot['spine_01'] = [(X, dos), (Z, tourne * .5 * math.cos(a))]
    rot['spine_03'] = [(X, dos * .3), (Z, -tourne * math.cos(a))]
    rot['head'] = [(X, -dos * .7), (Z, tourne * .5 * math.cos(a))]
    rot['pelvis'] = [(Y, 1.8 * S(a))]
    return rot, {}, ('sol', vol * max(0, -math.cos(2 * a - 1.1)), 0)


def marcher(t):
    return foulee(t, MARCHE, 11, 7, 3, 4)


def courir(t):
    return foulee(t, COURSE, 26, 58, 9, 8, .07)


def debout(t):
    a = math.tau * t
    rot = {}
    bras_repos(rot)
    rot.update(pelvis=[(Y, 2)], spine_01=[(Y, -1.6)], spine_03=[(Y, -1.2), (X, 1.5 + 1.3 * S(a))], thigh_l=[(Y, 1), (X, -7), (Z, 9)], calf_l=[(X, 9)], thigh_r=[(Y, -5)], head=[(X, 2 - .8 * S(a)), (Z, 5 * S(a))])
    return rot, {}, (0, 0, 0)


def parler(t):
    a = math.tau * t
    rot, ik, d = debout(t)
    g = .5 + .5 * S(a - 1.2)
    g2 = .5 + .5 * S(2 * a)
    rot['head'] = [(X, 2 + 4 * S(2 * a)), (Z, 7 * S(a))]
    rot['spine_03'] = [(X, 2 + 2 * S(a)), (Z, 4 * S(a))]
    ik = {'bras_r': ((-.20 - .05 * g, -.36 - .05 * g2, 1.02 + .13 * g), (-1, .6, -1))}
    poing(rot, 'r', .15)
    return rot, ik, d


def frapper(t):
    """Le marteau monte lentement, retombe d'un coup."""
    q = lisse(min(1, t / .55)) if t < .55 else 1 - lisse(min(1, (t - .55) / .16)) if t < .71 else 0
    rot, ik, d = debout(.25)
    rot['spine_01'] = [(X, 12 - 10 * q)]
    rot['spine_03'] = [(X, 8 - 6 * q), (Z, -12 * q)]
    rot['head'] = [(X, 8)]
    ik = {'bras_r': ((-.22 - .08 * q, -.42 + .26 * q, .98 + .72 * q), (-1, .5, -.3)), 'bras_l': ((.16, -.42, .98), (1, .5, -.5))}
    poing(rot, 'r')
    return rot, ik, d


def pencher(t):
    q = lisse(min(1, t / .35)) if t < .35 else 1 if t < .62 else 1 - lisse((t - .62) / .38)
    o = S(math.tau * t * 3) * q
    rot = {}
    bras_repos(rot)
    rot.update(spine_01=[(X, 26 * q)], spine_02=[(X, 20 * q)], spine_03=[(X, 12 * q)], head=[(X, -12 * q)])
    ik = {'jambe_r': ((-.12, -.10, .085), (-.15, -1, .1)), 'jambe_l': ((.12, .16 * q, .085 + .03 * q), (.15, -1, .1)),
          'bras_r': tuple([tuple(np.array([-.24, -.10, .86]) * (1 - q) + np.array([-.14 + .03 * o, -.62, .34 + .02 * o]) * q), (-1, .4, -.2)]),
          'bras_l': tuple([tuple(np.array([.24, -.10, .86]) * (1 - q) + np.array([.12, -.60 + .03 * o, .32]) * q), (1, .4, -.2)])}
    return rot, ik, (0, .10 * q, -.30 * q)


def sonner(t):
    """Les deux mains sur la corde : on tire jusqu'en bas, on laisse remonter."""
    q = .5 - .5 * math.cos(math.tau * t)
    rot, _, d = debout(.2)
    rot['spine_01'] = [(X, 2 + 16 * q)]
    rot['spine_03'] = [(X, 6 * q)]
    rot['head'] = [(X, -14 + 12 * q)]
    z = 1.72 - .66 * q
    ik = {'bras_r': ((-.05, -.36 + .02 * q, z), (-1, .4, -.4)), 'bras_l': ((.06, -.35 + .02 * q, z - .17), (1, .4, -.4))}
    poing(rot, 'r')
    poing(rot, 'l')
    return rot, ik, (0, 0, -.06 * q)


def assis(t):
    a = math.tau * t
    rot = {'spine_01': [(X, 9)], 'spine_02': [(X, 7)], 'spine_03': [(X, 3 + 1.4 * S(a))], 'head': [(X, 2 - 2 * S(a)), (Z, 10 * S(a))]}
    poing(rot, 'r', .4)
    poing(rot, 'l', .4)
    ik = {'jambe_r': ((-.15, -.46, .085), (-.12, -1, .9)), 'jambe_l': ((.16, -.38, .085), (.12, -1, .9)), 'bras_r': ((-.13, -.40, .60), (-1, .3, -.4)), 'bras_l': ((.14, -.37, .60), (1, .3, -.4))}
    return rot, ik, ('assis', 0, 0)


def tisonner(t):
    """Assise, elle remue la braise d'un bâton."""
    a = math.tau * t
    rot, ik, d = assis(t * 1)
    rot['head'] = [(X, 12), (Z, -6)]
    ik['bras_r'] = ((-.10 + .03 * S(a), -.50 - .05 * S(2 * a), .66 + .02 * S(a)), (-1, .3, -.4))
    poing(rot, 'r')
    return rot, ik, d


def lever(t):
    """Assise, elle lève la main : bonjour."""
    q = lisse(min(1, t / .25)) if t < .25 else 1 if t < .75 else 1 - lisse((t - .75) / .25)
    o = S(math.tau * t * 4) * q
    rot, ik, d = assis(0)
    rot['head'] = [(X, -6), (Z, 6), (Y, 3 * o)]
    ik['bras_l'] = (tuple(np.array([.14, -.37, .60]) * (1 - q) + np.array([.36 + .06 * o, -.34, 1.16]) * q), (1, .3, -.7))
    poing(rot, 'l', .1 + .3 * (1 - q))
    return rot, ik, d


GESTES = dict(marcher=marcher, courir=courir, debout=debout, parler=parler, frapper=frapper, pencher=pencher, sonner=sonner, assis=assis, tisonner=tisonner, lever=lever)


# ------------------------------------------------------------------ les corps
def corps_a_l_aise(p):
    rot = {}
    bras_repos(rot)
    rot.update(thigh_r=[(Y, 4)], thigh_l=[(Y, -4)])
    return rot


def joueur():
    CAPES['sarcelle'] = (.034, .092, .096)
    p = porteur('aucune', 'sarcelle')
    return p, dict(cape='sarcelle')


def isaure():
    import isaure as I
    CAPES['garance'] = (.150, .022, .015)
    ch = human.load
    import habitants
    habitants.human.load = lambda c: ch(I.visage(c))
    p = Habitant('female', .12, teint=(.62, .38, 0), peau=(.33, .175, .105))
    habitants.human.load = ch
    p.poser(corps_a_l_aise(p)).habiller(pantalon=(.060, .050, .040), chemise=(.36, .315, .24)).gilet((.050, .037, .027)).ceinture()
    p.cape('garance', bas=.20, ouverture=146, graine=4, images=40)
    semis = personnages.semis                                    # sous la capuche, seulement les cheveux qui encadrent le visage

    def devant(Q, F, n, r):
        F = np.asarray(F)
        y = Q[F, 1].mean(1)
        return semis(Q, F[y < np.percentile(y, 38)], n, r)
    personnages.semis = devant
    I.meches(p, n=5000)
    personnages.semis = semis
    return p, {}


def tomaz():
    p = Habitant('male', .1, 'maxmuscle', 'averageweight', (.8, .2, 0), (.34, .18, .105))
    p.poser(corps_a_l_aise(p)).habiller(manches=.40, pantalon=(.105, .085, .062), chemise=(.44, .37, .26)).gilet((.090, .068, .044)).ceinture()
    cheveux_courts(p, (.060, .034, .018))
    p.barbe((.075, .042, .022))
    return p, dict(frapper='marteau')


def odile():
    p = Habitant('female', .15, teint=(.6, .4, 0), peau=(.22, .115, .065))
    p.poser(corps_a_l_aise(p)).habiller(pantalon=(.085, .070, .052), chemise=(.46, .42, .34))
    p.jupe((.075, .135, .165), .52, .215, nom='jupe-tunique', plis=9).gilet((.075, .135, .165), .58, ouvert=0).chale((.36, .19, .045))
    chignon(p, (.028, .020, .016))
    return p, {}


def lison():
    p = Habitant('female', .35, 'averagemuscle', 'maxweight', (1, 0, 0), (.42, .235, .16))
    p.poser(corps_a_l_aise(p)).habiller(manches=.43, chemise=(.50, .45, .37)).jupe((.26, .115, .060), .17, .33, graine=6).tablier((.62, .58, .50), .34, ampl=.37, graine=6)
    p.foulard((.52, .47, .38))
    return p, {}


def sacha():
    p = Habitant('male', 0, 'averagemuscle', 'minweight', (.2, .1, .7), (.38, .215, .13))
    p.poser(corps_a_l_aise(p)).habiller(manches=.44, pantalon=(.12, .10, .075), chemise=(.13, .24, .20)).ceinture()
    cheveux_courts(p, (.020, .015, .013), longueur=.028)
    return p, {}


def joren():
    p = Habitant('male', .25, 'maxmuscle', 'maxweight', (1, 0, 0), (.42, .23, .155))
    p.poser(corps_a_l_aise(p)).habiller(pantalon=(.055, .050, .048), chemise=(.36, .40, .42)).gilet((.125, .074, .040)).bonnet((.075, .11, .13)).barbe((.22, .11, .045))
    return p, {}


VUES5, VUES3 = (0, 45, 90, 135, 180), (45, 90, 135)
COMMUN = [('marcher', VUES3, 10), ('debout', (0, 45, 135), 6), ('parler', (45,), 10), ('courir', (90,), 8)]
PLAN = {
    'joueur': (joueur, [('marcher', VUES5, 16), ('courir', (45, 90, 135), 10), ('debout', VUES5, 6), ('pencher', (45, 135), 10), ('sonner', (135,), 10), ('parler', (45, 135), 8)]),
    'isaure': (isaure, [('marcher', VUES3, 12), ('debout', (0, 45, 135), 6), ('parler', (0, 45), 10), ('assis', (45,), 8), ('tisonner', (45,), 10), ('lever', (45,), 14), ('pencher', (45,), 10)]),
    'tomaz': (tomaz, COMMUN + [('frapper', (45, 135), 10), ('pencher', (90,), 10), ('assis', (45,), 6)]),
    'odile': (odile, COMMUN + [('pencher', (45,), 10), ('assis', (45,), 6)]),
    'lison': (lison, COMMUN + [('pencher', (45,), 10), ('assis', (45,), 6)]),
    'sacha': (sacha, COMMUN + [('pencher', (90,), 10), ('assis', (45,), 6)]),
    'joren': (joren, COMMUN + [('pencher', (45,), 10), ('sonner', (90,), 10), ('assis', (45,), 6)]),
}


# ------------------------------------------------------------------ lier chaque maillage au squelette
class Lie:
    def __init__(s, fabrique):
        avant = set(bpy.data.objects)
        s.p, s.acc = fabrique()
        p = s.p
        __import__('isaure').yeux(p)
        R = p.R
        s.M0 = np.array([np.array(R.M[k]) for k in R.names])
        s.I0 = np.linalg.inv(s.M0)
        nom = R.names
        bpy.context.view_layer.update()
        dg = bpy.context.evaluated_depsgraph_get()
        utiles = np.array([i for i in range(len(p.V)) if R.W[i].sum() > .5])
        d_ = lambda *q: np.array([k.split('_')[0] in q for k in nom])
        pb = R.W @ d_('lowerarm', 'hand', 'index', 'middle', 'ring', 'pinky', 'thumb')
        pj = R.W @ d_('thigh', 'calf', 'foot', 'ball')
        pB = R.W @ d_('upperarm', 'lowerarm', 'hand', 'index', 'middle', 'ring', 'pinky', 'thumb')
        garde = lambda m: (lambda q: (cKDTree(p.Q[q]), q))(utiles[m[utiles] < .3])
        arbres = dict(tout=garde(0 * pb), bas=garde(pB), haut=garde(pj))
        iT, iD = nom.index('head'), nom.index('spine_03')
        s.lies = []
        for o in [o for o in bpy.data.objects if o not in avant]:
            if o.type not in ('MESH', 'CURVE', 'CURVES'):
                continue
            b = o.name.split('.')[0]
            if o.type == 'CURVES' or (o.type == 'CURVE' and len(o.data.splines) > 40):                    # cheveux et barbe : portés par la tête, d'un bloc
                e = vide('tete-' + b)
                o.parent = e
                s.lies.append(('rigide', e, iT))
                continue
            me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
            me.transform(o.matrix_world)
            n = len(me.vertices)
            if n < 4:
                continue
            o2 = bpy.data.objects.new('l-' + b, me)
            bpy.context.scene.collection.objects.link(o2)
            o.hide_render = True
            V = np.zeros(n * 3, np.float32)
            me.vertices.foreach_get('co', V)
            V = V.reshape(-1, 3).astype(float)
            z = V[:, 2].mean()
            etoffe = b.startswith(('cape', 'capuche', 'jupe', 'tablier'))
            dessous = b.startswith(('pantalon', 'pied', 'semelle', 'tige', 'sangle', 'ceinture'))
            cou = p.os('neck_01')[2]
            if z > cou + .05 and not etoffe and b not in ('corps', 'chemise', 'chale'):
                W = np.zeros((n, len(nom)))
                W[:, iT] = 1
            elif not etoffe and not dessous and V[:, 1].mean() > .10 and b not in ('corps', 'chemise', 'gilet', 'chale'):   # le sac, d'un bloc
                W = np.zeros((n, len(nom)))
                W[:, iD] = 1
            else:
                arbre, ut = arbres['bas' if etoffe or dessous else 'haut' if b.startswith(('chemise', 'gilet', 'chale')) else 'tout']
                d, j = arbre.query(V, 70 if etoffe else 3)
                w = np.exp(-(d - d[:, :1]) / (.06 if etoffe else .004))
                W = np.einsum('vk,vkj->vj', w / w.sum(1, keepdims=True), R.W[ut][j])
                if b.startswith(('jupe', 'tablier', 'cape')):                   # une étoffe large suit les deux jambes à la fois, pas l'une ou l'autre
                    jr, jl, br, bl = (nom.index(k) for k in ('thigh_r', 'thigh_l', 'calf_r', 'calf_l'))
                    q = W[:, [jr, br]].sum(1), W[:, [jl, bl]].sum(1)
                    part = np.clip(.5 + (V[:, 0] - p.os('pelvis')[0]) / .34, 0, 1)
                    tot = (q[0] + q[1]) * (.80 if b.startswith('cape') else 1)
                    W[:, nom.index('pelvis')] += (q[0] + q[1]) - tot
                    W[:, [jr, br, jl, bl]] = 0
                    W[:, jr], W[:, jl] = tot * (1 - part), tot * part
                if b.startswith('capuche'):
                    k = np.clip((V[:, 2] - cou) / .10, 0, 1)[:, None]
                    T = np.zeros_like(W)
                    T[:, iT] = 1
                    W = W * (1 - k) + T * k
            s.lies.append(('peau', o2, V, W / np.maximum(W.sum(1, keepdims=True), 1e-9), b))
        s.outils = {}
        s.racine = vide('racine', enfants=[o for o in bpy.data.objects if o not in avant and o.parent is None and not o.hide_render])

    def poser(s, cycle, t):
        p, R = s.p, s.p.R
        rot, ik, d = GESTES[cycle](t)
        if d[0] == 'assis':
            d = (0, .02, .50 - R.head['pelvis'][2])
        pieds = {'foot_r': [(Z, 0)], 'foot_l': [(Z, 0)]} if 'jambe_r' in ik else None
        if d[0] == 'sol':                                                    # le pied le plus bas touche terre
            R.poser(p.V, rot, ik, pieds, (0, 0, 0))
            bas = min(min(p.os(f'foot_{c}')[2] - .072, p.os(f'ball_{c}')[2] - .012) for c in 'rl')
            d = (0, 0, d[1] - bas)
        R.poser(p.V, rot, ik, pieds, d)
        M = np.array([np.array(R.M[k]) for k in R.names])
        D = np.einsum('jab,jbc->jac', M, s.I0)
        a = math.tau * t
        for q in s.lies:
            if q[0] == 'rigide':
                q[1].matrix_basis = __import__('mathutils').Matrix(D[q[2]].tolist())
                continue
            _, o, V, W, b = q
            P = np.einsum('vj,jab,vb->va', W, D, np.c_[V, np.ones(len(V))])[:, :3]
            if b.startswith(('cape', 'jupe', 'tablier')) and cycle in ('marcher', 'courir'):              # l'étoffe traîne un peu derrière le pas
                k = np.clip((1.05 - V[:, 2]) / .85, 0, 1) ** 1.6
                f = 1 if cycle == 'marcher' else 1.9
                u = np.arctan2(V[:, 0], V[:, 1])
                P[:, 1] += k * f * (.045 + .035 * np.sin(2 * a + 2.2 * u - .8))
                P[:, 0] += k * f * .040 * np.sin(a - .9 + V[:, 2] * 2)
                P[:, 2] += k * f * .012 * np.sin(2 * a + 3 * u)
            if b.startswith(('cape', 'jupe', 'tablier')):
                P = s.pousser(P, o, b)
            o.data.vertices.foreach_set('co', P.astype(np.float32).ravel())
            o.data.update()
        for c, o in s.outils.items():
            if c != cycle:
                o.matrix_basis = __import__('mathutils').Matrix.Translation((0, 0, -90))
            else:
                m = (np.array(p.os('index_01_r')) + np.array(p.os('pinky_01_r')) + np.array(p.os('middle_03_r'))) / 3
                o.matrix_basis = __import__('mathutils').Matrix.Translation(m) @ (R.M['hand_r'].to_3x3().to_4x4() if c != 'tisonner' else __import__('mathutils').Matrix())


    def pousser(s, P, o, b):
        """L'étoffe s'écarte des bras et des jambes au lieu de les traverser ; l'écart se répand autour, sans faire de bosse."""
        os_ = s.p.os
        if not hasattr(s, 'voisins'):
            s.voisins = {}
        if o.name not in s.voisins:
            import scipy.sparse as sp
            E = np.zeros(len(o.data.edges) * 2, np.int32)
            o.data.edges.foreach_get('vertices', E)
            E = E.reshape(-1, 2)
            n = len(P)
            A = sp.coo_matrix((np.ones(len(E) * 2), (np.r_[E[:, 0], E[:, 1]], np.r_[E[:, 1], E[:, 0]])), (n, n)).tocsr()
            s.voisins[o.name] = sp.diags(1 / np.maximum(np.asarray(A.sum(1)).ravel(), 1)) @ A
        L = s.voisins[o.name]
        C = np.array(os_('pelvis'))
        ecart = np.zeros_like(P)
        seg = [(f'thigh_{c}', f'calf_{c}', .138, .105) for c in 'rl'] + [(f'calf_{c}', f'foot_{c}', .098, .072) for c in 'rl']
        if b.startswith('cape'):
            seg += [(f'upperarm_{c}', f'lowerarm_{c}', .078, .066) for c in 'rl'] + [(f'lowerarm_{c}', f'hand_{c}', .066, .050) for c in 'rl']
        for u, v, r0, r1 in seg:
            A, B = np.array(os_(u)), np.array(os_(v))
            q = np.clip(((P - A) @ (B - A)) / ((B - A) @ (B - A)), 0, 1)
            H = A + q[:, None] * (B - A)
            r = r0 + (r1 - r0) * q
            D = P - H
            dist = np.linalg.norm(D, axis=1)
            S_ = H - C                                                       # « dehors » : loin de l'axe du corps
            S_[:, 2] = 0
            S_ /= np.maximum(np.linalg.norm(S_, axis=1, keepdims=True), 1e-6)
            if 'arm' in u:
                m = dist < r * 1.9
                manque = np.where(m, r * 1.15 - (D * S_).sum(1), 0)
                e = S_ * (np.clip(manque, 0, .16) * (np.clip((q - .30) / .5, 0, 1) if u.startswith('upper') else 1))[:, None]
            else:
                n_ = D / np.maximum(dist, 1e-6)[:, None]
                e = n_ * np.clip(r - dist, 0, .16)[:, None]
            k = np.linalg.norm(e, axis=1) > np.linalg.norm(ecart, axis=1)
            ecart[k] = e[k]
        dur = ecart.copy()
        for _ in range(14):
            ecart = L @ ecart
            k = np.linalg.norm(dur, axis=1) > np.linalg.norm(ecart, axis=1)
            ecart[k] = dur[k]
        for _ in range(3):
            ecart = .5 * ecart + .5 * (L @ ecart)
        return P + ecart


def marteau():
    a = set(bpy.data.objects)
    tube('m', [(0, .10, 0), (0, -.24, 0)], .014, mat('manche-m', (.20, .13, .07), .7))
    boite((0, -.24, 0), (.15, .055, .055), mat('fer-m', (.10, .10, .10), .4, .8), biseau=.006)
    return vide('marteau', enfants=[o for o in bpy.data.objects if o not in a])


def baton_a_feu():
    a = set(bpy.data.objects)
    tube('b', [(0, .16, .10), (-.02, -.10, -.05), (-.03, -.62, -.42)], .013, mat('baton-f', (.13, .085, .05), .8, bump=.8, scale=26, var=.35))
    return vide('baton', enfants=[o for o in bpy.data.objects if o not in a])


def rendre_nom(nom, spp, essai, cycles=None):
    D = os.path.join(SORTIE_EXR, f'p-{nom}')
    os.makedirs(D, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    t0 = time.time()
    fab, plan = PLAN[nom]
    L = Lie(fab)
    if 'frapper' in [q[0] for q in plan]:
        L.outils['frapper'] = marteau()
    if 'tisonner' in [q[0] for q in plan]:
        L.outils['tisonner'] = baton_a_feu()
    for o in L.outils.values():
        o.parent = L.racine
    print(nom, 'lié', round(time.time() - t0, 1), 's', flush=True)
    ciel_neutre()
    c = bpy.data.cameras.new('c')
    c.type, c.sensor_fit, c.ortho_scale = 'ORTHO', 'VERTICAL', CEL[1] / PPM
    o = bpy.data.objects.new('c', c)
    a = math.radians(8.5)
    z = (CEL[1] / 2 - PIED) / PPM
    o.location = (0, -20 * math.cos(a), z + 20 * math.sin(a))
    o.rotation_euler = (math.radians(90) - a, 0, 0)
    sc = bpy.context.scene
    sc.collection.objects.link(o)
    sc.camera = o
    reglages_rendu(*CEL, spp, transparent=True, rebonds=2)
    sc.render.use_persistent_data = True
    sc.cycles.adaptive_threshold = .08
    im = sc.render.image_settings
    im.media_type = 'MULTI_LAYER_IMAGE'
    im.file_format = 'OPEN_EXR_MULTILAYER'
    im.color_depth = '16'
    bpy.context.view_layer.use_pass_normal = True
    k = 0
    for cycle, vues, n in plan:
        if cycles and cycle not in cycles:
            continue
        for i in range(n):
            if essai and (i % max(1, n // 4)):
                continue
            L.poser(cycle, i / n)
            for v in vues:
                L.racine.rotation_euler = (0, 0, math.radians(v))
                sc.render.filepath = os.path.join(D, f'{cycle}-{v}-{i:02}.exr')
                bpy.ops.render.render(write_still=True)
                k += 1
    json.dump(dict(ppm=PPM, cel=CEL, pied=PIED, plan=[(c, v, n) for c, v, n in plan]), open(D + '.json', 'w'))
    print('personne', nom, k, 'images', round(time.time() - t0, 1), 's', flush=True)


if __name__ == '__main__':
    a = argparse.ArgumentParser() if 'argparse' in globals() else __import__('argparse').ArgumentParser()
    a.add_argument('noms', nargs='+')
    a.add_argument('--spp', type=int, default=20)
    a.add_argument('--essai', action='store_true')
    a.add_argument('--cycles', nargs='*')
    o = a.parse_args()
    for n in o.noms:
        rendre_nom(n, o.spp, o.essai, o.cycles)
