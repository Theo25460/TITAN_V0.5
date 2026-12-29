"""Les habitants du village vu de haut : quatre personnes qu'on reconnaît à leur silhouette, au format demandé par le jeu.

Le format (jeu, 29/12) : un squelette de 28 os commun à tous, une seule image de couleur de 512 où les plis et les creux sont peints, moins de 6 000 triangles, l'outil à part,
deux nœuds vides prise_R et prise_L au creux des mains, 20 images par seconde. Les 21 gestes sont ceux du jeu (village/atelier/habitants.py), posés sur le corps de chacun.
Les corps et les habits sont ceux de gens.py et d'isaure_corps.py, cousus par gens_cousus.py (corps MakeHuman, CC0).

usage : JEU_VILLAGE=<…/tools/grand-jeu/village du jeu> habitants_village.py cuire <nom>…     le maillage léger et l'image ($ATLAS_TRAVAIL/3d/v-<nom>.npz)
        JEU_VILLAGE=… habitants_village.py gestes <nom>…    <nom>.glb et <nom>.png, dans $VILLAGE_SORTIE
"""
import importlib.util
import math
import os
import sys

import numpy as np
from scipy.spatial import cKDTree

import temps_reel as TR
from corps import rot, X, Z

ICI = os.path.dirname(os.path.abspath(__file__))
os.environ.setdefault('FINITION', os.path.join(ICI, '..', '..'))
_f = importlib.util.spec_from_file_location('habitants_du_jeu', os.path.join(os.environ['JEU_VILLAGE'], 'atelier', 'habitants.py'))
H_ = importlib.util.module_from_spec(_f)                                       # le squelette et les gestes du jeu : une seule source pour les deux
_f.loader.exec_module(H_)

G, NOMS, PARENTS, PRIS, VERS, POING, POUCE = H_.G, H_.NOMS, H_.PARENTS, H_.PRIS, H_.VERS, H_.POING, H_.POUCE
TAU = math.tau
SORTIE = os.environ.get('VILLAGE_SORTIE', os.path.join(ICI, '..', '..', 'grand-jeu', 'village-habitants'))
TAILLE = dict(isaure=1.70, joren=1.80, marthe=1.76, lison=1.58, tomaz=1.84, odile=1.66, sacha=1.60, gil=1.82, anselme=1.63)               # du sol au sommet de la coiffe
TEXTURE = 512


# ------------------------------------------------------------------ ce que chacun porte, et comment il le tient
def bras_(p, k, b, a, paume, q=1., doigts=POING):
    """Un bras tenu par rapport au buste."""
    T = p['thorax']
    for n, v in (('bras', b), ('avant', a)):
        v = T @ (np.asarray(v, float) / np.linalg.norm(v))
        o = np.asarray(p.get(f'{n}.{k}', v), float)
        p[f'{n}.{k}'] = o / np.linalg.norm(o) * (1 - q) + v * q
    p.pop(f'main_vers.{k}', None)
    p[f'paume.{k}'], p[f'doigts.{k}'], p[f'pouce.{k}'] = tuple(T @ np.asarray(v, float) for v in paume), doigts, POUCE
    return p


# Le bâton : la longueur sous la main (m), l'écart sur le côté, et où il se plante devant soi, à l'arrêt puis en marchant.
BATON = dict(isaure=(1.02, .40, .30, .46), odile=(1.00, .40, .30, .46), anselme=(.89, .36, .27, .40), gil=(1.12, .42, .30, None))
MONDE = {}                                                                     # par personne : combien de mètres vaut une unité, et la hauteur du sol


def planter(qui, c, p, t, va):
    """Le bout du bâton est posé par terre et n'en bouge plus ; c'est la main qui suit. En marche il part avec le pied gauche, se lève, et revient devant."""
    import isaure_corps as I
    ech, sol = MONDE.get(qui, (1., 0.))
    lg, cote, arret, avance = BATON[qui]
    lg, x = lg / ech, -cote / ech
    leve = 0.
    if va:
        A_, vit, y0 = .46, 1.34 / ech, -avance / ech                           # la part du pas où il est planté ; la vitesse du sol sous la personne
        u = (t - .5) % 1
        if u < A_:
            y = y0 + vit * u
        else:                                                                  # le retour part et arrive à la vitesse du sol : aucun à-coup
            q, y1, m = (u - A_) / (1 - A_), y0 + vit * A_, vit * (1 - A_)
            y = (2 * q ** 3 - 3 * q ** 2 + 1) * y1 + (q ** 3 - 2 * q ** 2 + q) * m + (3 * q ** 2 - 2 * q ** 3) * y0 + (q ** 3 - q ** 2) * m
            leve = .085 / ech * math.sin(math.pi * q) ** 2
        ym = y0 + vit * A_ / 2
        main = ym - .02 / ech + (y - ym) * .42                                 # la main balance moins que le bout : le bâton penche en avant puis en arrière
    else:
        y = -arret / ech
        main = y
    d = main - y
    bout, poing = np.array([x, y, sol + leve]), np.array([x, main, sol + leve + math.sqrt(lg ** 2 - d ** 2)])
    u_ = (poing - bout) / lg
    n = np.array([1., 0, 0])
    p['paume.R'] = (np.cross(n, u_), n)
    p['coude.R'] = (-.8, .8, -.6)
    p['main_vers.R'] = poing + [0, .08, 0]
    for _ in range(3):
        c.poser(p)
        p['main_vers.R'] = p['main_vers.R'] + poing - I.poignee(c, 'R')
    return p


def tenir(qui, p, t, va=False):
    e = math.sin(TAU * t)
    if qui == 'joren':                                                         # un seau plein dans chaque main : les bras tendus, écartés, qui ne balancent presque pas
        for k, sg in (('L', 1), ('R', -1)):
            bras_(p, k, (sg * .30, .02 + .05 * e * sg * va, -1), (sg * .20, -.10 + .05 * e * sg * va, -1), ((0, -.10, -1), (-sg, 0, 0)))
    if qui in ('odile', 'gil', 'anselme'):                                     # un bâton, une rame, une canne : debout à droite
        bas = qui == 'anselme'
        bras_(p, 'R', (-.42 if bas else -.55, -.25, -1), (-.25, -.80 if bas else -1, -.42 if bas else .02 + .05 * e * va), ((-.10, -1, -.05 if bas else .05), (1, -.05, 0)))
    if qui == 'odile':                                                         # le panier de pommes au bras gauche
        bras_(p, 'L', (.36, -.10 + .03 * e * va, -1), (.10, -.72, -.62), ((-.05, -.75, -.66), (-1, 0, 0)))
    if qui == 'anselme':                                                       # le cahier contre la poitrine
        bras_(p, 'L', (.34, -.16, -1), (-.62, -.62, .22), ((-.95, -.25, .15), (.10, .80, .10)), doigts=G.REPOS)
    if qui == 'sacha':                                                         # la lanterne levée devant
        bras_(p, 'R', (-.70, -.66, -.10), (-.30, -.42, .86), ((-.10, -.45, .88), (1, 0, 0)))
    if qui == 'tomaz':                                                         # la poutre sur l'épaule, une main dessus
        bras_(p, 'R', (-.40, -.80, -.30), (.16, -.42, .90), ((.10, -.75, .66), (.60, .55, -.55)), doigts=G.REPOS)
    if qui in ('marthe', 'gil') and va:                                                 # la bêche, ou la rame, sur l'épaule
        bras_(p, 'R', (-.42, -.18, -1), (.02, -.62, .80), ((0, -.61, .79), (1, 0, 0)))
    elif qui == 'marthe':                                                      # au repos, le fer à terre, la main posée en haut du manche
        bras_(p, 'R', (-.50, -.22, -1), (-.22, -1, -.12), ((-.10, -1, -.05), (1, -.05, 0)))
    if qui == 'isaure':                                                        # le bâton, planté à côté d'elle
        bras_(p, 'R', (-.55, -.30, -1), (-.28, -1, .02 + .05 * e * va), ((-.10, -1, .05), (1, -.05, 0)))
    if qui == 'lison':                                                         # la corbeille devant elle, à deux mains
        for k, sg in (('L', 1), ('R', -1)):
            bras_(p, k, (sg * .34, -.18, -1), (-sg * .06, -1, .06), ((-sg * .35, -.95, .05), (-sg * .85, .30, .35)), doigts=G.REPOS)
    return p


def outil(c, t, al, qui=''):
    p = tenir(qui, G.debout(c, t, al), t)
    return planter(qui, c, voute_(qui, p), t, False) if qui in BATON else p


def outil_marche(c, t, al, qui=''):
    p = tenir(qui, G.foulee(c, t, al, 'marcher'), t, True)
    return planter(qui, c, voute_(qui, p), t, True) if BATON.get(qui, (None,))[-1] else p


def sous_la_cape(f):
    """Isaure garde les bras un peu devant elle quand elle avance : sa cape est trop grande, un coude lancé en arrière la percerait."""
    def g(c, t, al, qui=''):
        if qui != 'isaure':
            return f(c, t, al, qui)
        p = f(c, t, {**al, 'bras': 9}, qui)
        for k in 'LR':
            for n, y in (('bras', -.20), ('avant', -.45)):
                if f'{n}.{k}' in p and f'main_vers.{k}' not in p:
                    q = np.asarray(p[f'{n}.{k}'], float) + p['thorax'] @ np.array([0, y, 0])
                    p[f'{n}.{k}'] = q / np.linalg.norm(q)
        return p
    return g


LISTE = {**H_.LISTE, 'outil': (outil, 3.6), 'outil_marche': (outil_marche, 1.0)}      # les deux derniers : chacun avec l'outil qui le fait reconnaître


# ------------------------------------------------------------------ cuire
base = lambda n: n.split('.')[0]
BOTTE = ('chaussure', 'tige', 'chaussure-semelle', 'chaussure-languette', 'tige-bord', 'sangle', 'tirette', 'couture', 'boucle', 'ardillon', 'lacet')
# pièce : (d'où vient la forme, ce qui est cuit dessus, triangles)
PIECES = dict(
    isaure=dict(cape=(('cape',), ('cape', 'cape-ourlet', 'fermail', 'fermail-lacet'), 1300), haut=(('tee',), ('tee', 'tee-ourlet'), 620), gilet=(('gilet',), ('gilet', 'gilet-ourlet', 'lacet', 'oeillet', 'ceinture'), 420), pantalon=(('pantalon',), ('pantalon',), 520)),
    joren=dict(haut=(('tee',), ('tee', 'tee-ourlet'), 760), gilet=(('gilet',), ('gilet', 'gilet-ourlet', 'lacet', 'oeillet', 'ceinture'), 560), pantalon=(('pantalon',), ('pantalon',), 600), coiffe=(('bonnet', 'revers'), ('bonnet', 'revers'), 420)),
    marthe=dict(haut=(('tee',), ('tee', 'tee-ourlet'), 620), revers=(('revers',), ('revers',), 160), pantalon=(('pantalon',), ('pantalon',), 560), tablier=(('tablier',), ('tablier', 'tablier-ourlet'), 420), lien=(('lien',), ('lien',), 160), coiffe=(('chapeau',), ('chapeau', 'chapeau-ruban'), 460)),
    lison=dict(haut=(('tee',), ('tee',), 680), jupe=(('jupe',), ('jupe', 'jupe-ourlet'), 900), tablier=(('tablier',), ('tablier', 'tablier-ourlet'), 420), lien=(('lien',), ('lien',), 160), coiffe=(('foulard', 'foulard-noeud', 'foulard-pan'), ('foulard', 'foulard-bord', 'foulard-noeud', 'foulard-pan'), 420)),
    tomaz=dict(haut=(('tee',), ('tee', 'tee-ourlet'), 700), revers=(('revers',), ('revers',), 160), gilet=(('gilet',), ('gilet', 'gilet-ourlet', 'lacet', 'oeillet', 'ceinture'), 520), pantalon=(('pantalon',), ('pantalon',), 560)),
    odile=dict(haut=(('tee',), ('tee', 'tee-ourlet'), 560), gilet=(('gilet',), ('gilet', 'gilet-ourlet'), 320), jupe=(('jupe',), ('jupe', 'jupe-ourlet'), 900), chale=(('chale',), ('chale', 'chale-frange', 'chale-fibule'), 640), ceinture=(('ceinture',), ('ceinture',), 130)),
    sacha=dict(haut=(('tee',), ('tee', 'tee-ourlet'), 660), revers=(('revers',), ('revers',), 160), pantalon=(('pantalon',), ('pantalon',), 600), ceinture=(('ceinture',), ('ceinture', 'boucle'), 130)),
    gil=dict(haut=(('tee',), ('tee', 'tee-ourlet'), 660), revers=(('revers',), ('revers',), 160), gilet=(('gilet',), ('gilet', 'gilet-ourlet', 'lacet', 'oeillet', 'ceinture'), 480), pantalon=(('pantalon',), ('pantalon',), 560), coiffe=(('chapeau',), ('chapeau', 'chapeau-ruban'), 460)),
    anselme=dict(haut=(('tee',), ('tee', 'tee-ourlet'), 680), gilet=(('gilet',), ('gilet', 'gilet-ourlet', 'lacet', 'oeillet', 'ceinture'), 520), pantalon=(('pantalon',), ('pantalon',), 560)))
CHEVEUX = dict(isaure=(.085, .034, .014), joren=(.250, .085, .022), marthe=(.100, .085, .075), lison=(.105, .052, .024), tomaz=(.062, .034, .018), odile=(.022, .016, .013), sacha=(.018, .014, .013), gil=(.34, .32, .29), anselme=(.60, .58, .54))
TETE_NUE = ('tomaz', 'odile', 'sacha', 'anselme')                             # ceux-là n'ont rien sur la tête : leurs cheveux sont une vraie masse
# La lumière du village est forte : chaque pièce est ramenée à sa valeur au soleil, et les quatre personnes n'ont aucune grande tache de la même couleur.
TEINTES = dict(isaure=dict(cape=(.76, 1.0, 1.25), haut=(.80, .74, .62), gilet=(.9, .9, .8), pantalon=(.9, .9, .85)), joren=dict(haut=(.66, .56, .42), gilet=(.26, .42, .78), pantalon=(1.05, .92, .74), coiffe=(.46, .66, .82), barbe=(.50, .50, .62)),
               marthe=dict(haut=(.60, .64, .66), revers=(.60, .64, .66), tablier=(.46, .40, .38), lien=(.46, .40, .34), coiffe=(.84, .78, .92), pantalon=(.8, .75, .6)),
               lison=dict(haut=(.235, .25, .15), tablier=(.74, .68, .58), lien=(.74, .68, .58), coiffe=(1.0, .95, .84), jupe=(.92, .70, .56)),
               tomaz=dict(haut=(.20, .235, .36), revers=(.26, .30, .44), gilet=(2.6, 1.85, 1.45), pantalon=(.95, .97, .82)),
               odile=dict(chale=(.66, .76, 1.35), haut=(.8, .78, .72), jupe=(.80, .72, .70), gilet=(.80, .72, .70)),
               sacha=dict(haut=(.92, .58, .52), revers=(.92, .58, .52), pantalon=(1.25, 1.05, .90)),
               gil=dict(coiffe=(.40, .44, .62), gilet=(1.00, .80, .46), pantalon=(.95, .78, .66), haut=(.72, .72, .74), revers=(.72, .72, .74)),
               anselme=dict(gilet=(.52, .72, 1.05), haut=(.78, .74, .66), cheveux=(.62, .62, .64), barbe=(.62, .62, .64)))


def sous_le_chapeau(f):
    """Les chapeaux de Marthe et de Gil sont larges : leurs mains passent devant ou au-dessus du bord, jamais au travers."""
    def g(c, t, al, qui=''):
        p = f(c, t, al, qui)
        if qui not in ('marthe', 'gil'):
            return p
        c.poser(p)
        o, R = c.T['head'] + c.L['head'] @ np.array([0, -.01, .13]), c.L['head']
        for k in 'LR':
            m = p.get(f'main_vers.{k}')
            if m is None:
                continue
            q = R.T @ (np.asarray(m, float) - o)                               # dans le repère de la tête : le bord est un disque
            r = math.hypot(q[0], q[1])
            if q[2] > -.12 and r < .30:
                q[:2] *= (.30 / max(r, .02)) if r > .02 else 1
                p[f'main_vers.{k}'] = o + R @ q
        return p
    return g


LISTE.update({n: (sous_le_chapeau(LISTE[n][0]), LISTE[n][1]) for n in ('fendre', 'marteau', 'saluer', 'joie', 'guette', 'etendre', 'abri')})
def voute(f):
    """Anselme est voûté : le haut du dos s'arrondit, la tête se relève pour regarder devant."""
    def g(c, t, al, qui=''):
        p = f(c, t, al, qui)
        return voute_(qui, p)
    return g


def voute_(qui, p):
    if qui == 'anselme':
        p['thorax'] = rot(X, VOUTE) @ np.asarray(p.get('thorax', np.eye(3)))
        p['tete'] = rot(X, -VOUTE * .6) @ np.asarray(p.get('tete', np.eye(3)))
    return p


VOUTE = 13
LISTE.update({n: (voute(LISTE[n][0]), LISTE[n][1]) for n in LISTE if n not in ('pencher', 'tirer', 'abri', 'fendre', 'outil', 'outil_marche')})
LISTE.update({n: (sous_la_cape(LISTE[n][0]), LISTE[n][1]) for n in ('marche', 'course', 'seau', 'outil_marche')})


def teinter(nom, c, d):
    """Multiplie la couleur de chaque pièce, repérée par ses triangles dans l'image."""
    from PIL import Image, ImageDraw, ImageFilter
    n = len(c)
    parts, U, F_, P_ = list(d['parts']), d['U'], d['F'], d['P']
    im = Image.new('L', (n * 2, n * 2), 0)
    dr = ImageDraw.Draw(im)
    for f in F_:
        q = [(U[i, 0] * n * 2, (1 - U[i, 1]) * n * 2) for i in f]
        dr.polygon(q, fill=int(P_[f[0]]) + 1, outline=int(P_[f[0]]) + 1)
    for _ in range(4):
        im2 = im.filter(ImageFilter.MaxFilter(3))
        im.paste(im2, mask=im.point(lambda v: 255 if v == 0 else 0))
    m = np.asarray(im.resize((n, n), 0))
    for k, t in TEINTES[nom].items():
        for i, q in enumerate(parts):
            if q.startswith(k):
                c = np.where((m == i + 1)[..., None], c * np.asarray(t, np.float32), c)
    return c


CARRURE = dict(isaure=(.98, .98), joren=(1.17, 1.16), marthe=(1.02, 1.0), lison=(1.18, 1.16), tomaz=(1.05, 1.0), odile=(1.0, 1.0), sacha=(.95, .94), gil=(.96, .94), anselme=(1.03, 1.08))      # largeur et épaisseur du corps, sous le cou


def elargir(nom, Q, cou, ctr):
    """Le corps s'élargit autour de sa colonne ; la tête garde sa taille."""
    k = np.clip((cou + .02 - Q[..., 2]) / .10, 0, 1)
    k = (k * k * (3 - 2 * k))[..., None]
    e = np.array([CARRURE[nom][0] - 1, CARRURE[nom][1] - 1, 0])
    return Q + (Q - ctr) * e * k


def poils(v):
    """Les poils de chaque sorte, en points dans la posture de la couture."""
    r = {}
    for h in v.tetes:
        me = h.data
        P_ = np.zeros(len(me.points) * 3, np.float32)
        me.points.foreach_get('position', P_)
        q = P_.reshape(-1, 3)
        q = q @ np.array(h.matrix_world)[:3, :3].T + np.array(h.matrix_world)[:3, 3]
        n = h.name.lower()
        k = 'chignon' if 'chignon' in n else 'barbe' if 'barbe' in n or 'moustache' in n else None if 'cil' in n and 'sourcil' not in n else 'sourcil' if 'sourcil' in n else 'cheveux'
        if k:
            r.setdefault(k, []).append(q)
    return {k: np.concatenate(q) for k, q in r.items()}


def corde(V, F, c):
    """La corde de Sacha : trois tours en travers du buste, de l'épaule gauche à la hanche droite, posés sur la chemise."""
    import cuisson as K
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    ar = BVHTree.FromPolygons(V.tolist(), F)
    e, h = c.T['upperarm01.L'], c.T['upperleg01.R']
    a_, b_ = np.array([e[0] - .055, e[1], e[2] + .055]), np.array([h[0] - .045, h[1], h[2] + .115])
    ctr, u = (a_ + b_) / 2, (a_ - b_) / np.linalg.norm(a_ - b_)
    w = np.array([0, -1., 0])
    n = np.cross(u, w)
    m, k = 40, 5
    P_, Fq = [], []
    for tour in range(3):
        L = []
        for q in np.linspace(0, TAU, m, endpoint=False):
            d = u * math.cos(q) + w * math.sin(q)
            o = ctr + n * (tour - 1) * .017
            x = ar.ray_cast(Vector(o + d * .8), Vector(-d), .8)
            L.append((.8 - x[3] if x[0] is not None else .12, d, o))
        r = np.array([q[0] for q in L])
        for _ in range(3):
            r = np.maximum(r, (np.roll(r, 1) + np.roll(r, -1)) / 2)
        X_ = np.array([q[2] + q[1] * (z + .012 + .004 * (tour == 1)) for q, z in zip(L, r)])
        for i in range(m):
            for j in range(k):
                t = TAU * j / k
                P_.append(X_[i] + (L[i][1] * math.cos(t) + n * math.sin(t)) * .0125)
        b = tour * m * k
        Fq += [[b + i * k + j, b + ((i + 1) % m) * k + j, b + ((i + 1) % m) * k + (j + 1) % k, b + i * k + (j + 1) % k] for i in range(m) for j in range(k)]
    return K.reduire('corde', [(np.array(P_), Fq)], 760)


def cuire(nom):
    import bpy
    import cuisson as K
    G.TAILLE[nom] = TAILLE[nom]
    v = G.Vivant(nom)
    c = v.c
    Wd = {n: v.D['W:' + n].astype(np.float32) for n in v.O}
    VS = {n: v.D['V:' + n].astype(float) for n in v.O}
    Gg = TR.reunir(c.os) @ VERS
    from scipy.sparse import csr_matrix
    for n in v.O:                                                              # pas d'os de jupe : elle suit les deux cuisses, un quart seulement du mollet, sinon elle se soulève avec le talon
        if base(n) in ('jupe', 'tablier'):
            W = G.sur_les_cuisses(v, VS[n], csr_matrix(Wd[n].astype(float))).toarray()
            for k in 'LR':
                m = W[:, c.os.index(f'lowerleg01.{k}')] * .72
                W[:, c.os.index(f'lowerleg01.{k}')] -= m
                W[:, c.os.index(f'upperleg01.{k}')] += m
            Wd[n] = W.astype(np.float32)
    F = {n: [tuple(p.vertices) for p in v.O[n].data.polygons] for n in v.O}
    cl = lambda k: [n for n in v.O if base(n) in k]
    # la barbe et les cheveux deviennent un volume : la peau, dessous, gonfle jusqu'à eux
    H = poils(v)
    K.dit(nom, {k: len(q) for k, q in H.items()})
    V = VS['corps']
    N_ = K.normales(V, F['corps'])
    gonfle = np.zeros(len(V))
    for k in ('cheveux', 'barbe'):
        if k not in H:
            continue
        T_ = cKDTree(H[k][::3])
        d, j = T_.query(V, 24, distance_upper_bound=.030)
        for i in np.flatnonzero(np.isfinite(d[:, 3])):
            q = H[k][::3][j[i][np.isfinite(d[i])]] - V[i]
            h = q @ N_[i]
            la = np.linalg.norm(q - h[:, None] * N_[i], axis=1)
            h = h[la < .012]
            if len(h) > 3:
                gonfle[i] = max(gonfle[i], np.clip(np.quantile(h, .85), 0, .030))
    E = np.array([(f[i], f[(i + 1) % len(f)]) for f in F['corps'] for i in range(len(f))])
    for _ in range(3):
        gonfle = .5 * gonfle + .5 * np.bincount(E[:, 0], gonfle[E[:, 1]], len(V)) / np.maximum(np.bincount(E[:, 0], minlength=len(V)), 1)
    VS['corps'] = V + N_ * gonfle[:, None]
    for n, o in v.O.items():
        o.data.vertices.foreach_set('co', VS[n].astype(np.float32).ravel())
        o.data.update()
        o.parent = None
    bpy.context.view_layer.update()
    Wc = Wd['corps'] @ Gg
    qui = lambda *p: Wc[:, [i for i, k in enumerate(NOMS) if k.startswith(p)]].sum(1)
    main, crane = qui('hand', 'thumb', 'fingers', 'forearm') if nom not in ('joren', 'anselme') else qui('hand', 'thumb', 'fingers'), qui('head', 'neck')
    arb = cKDTree(VS['corps'])
    ze = VS[cl(('oeil',))[0]][:, 2].mean()
    haut = ze + (.075 if nom not in ('isaure', *TETE_NUE) else .5)                              # sous une coiffe, le crâne ne se voit pas
    etroit = dict(lison=.185).get(nom)                                         # un tablier plus étroit laisse voir la jupe : pas de grande tache blanche
    lots = [(a, cl(f), cl(b), n, (lambda q, n: abs(q[0]) < etroit) if a == 'tablier' and etroit else None) for a, (f, b, n) in PIECES[nom].items()]
    lots += [('tete', ['corps'], ['corps'], 620, lambda q, n: crane[arb.query(q)[1]] > .45 and q[2] < haut), ('mains', ['corps'], ['corps'], 520, lambda q, n: main[arb.query(q)[1]] > .5), ('oeil', cl(('oeil',)), cl(('oeil',)), 90, None)]
    for k, sg in (('G', 1), ('D', -1)):
        cote = lambda m: [n for n in cl(m) if VS[n][:, 0].mean() * sg > 0 and VS[n][:, 2].mean() < .4]
        lots.append((f'botte-{k}', cote(('chaussure', 'tige', 'chaussure-semelle')), cote(BOTTE), 200, None))
    parts, paires, WL = [], [], []
    for a, b, f, n, g in lots:
        o = K.reduire(a, [(VS[k], F[k]) for k in b], n, g)
        A = np.concatenate([VS[k] for k in b])
        NA = np.concatenate([K.normales(VS[k], F[k]) for k in b])
        WL.append(K.verser(o, A, NA, np.concatenate([Wd[k] @ Gg for k in b])))
        parts.append(o)
        paires.append((o, K.reunir([K.fige(v.O[k]) for k in f])))
        K.dit(a, K.triangles(o), 'triangles')
    if 'chignon' in H:
        o = K.enveloppe('chignon', H['chignon'][::11], 110)
        W = np.zeros((len(K.pts(o)), len(NOMS)), np.float32)
        W[:, NOMS.index('head')] = 1
        parts.append(o); WL.append(W); paires.append((o, [K.fige(o)]))
    if 'cheveux' in H and nom in TETE_NUE:
        o = K.reduire('cheveux', [H_.coque('cheveux', H['cheveux'][::3], 0, .0095, 6)], 460)
        W = np.zeros((len(K.pts(o)), len(NOMS)), np.float32)
        W[:, NOMS.index('head')] = 1
        parts.append(o); WL.append(W); paires.append((o, [K.fige(o)]))
    if nom == 'sacha':
        o = corde(VS[cl(('tee',))[0]], F[cl(('tee',))[0]], c)
        W = np.zeros((len(K.pts(o)), len(NOMS)), np.float32)
        z = np.clip((K.pts(o)[:, 2] - c.T['spine04'][2] - .06) / .16, 0, 1)
        W[:, NOMS.index('chest')], W[:, NOMS.index('spine')] = z, 1 - z
        parts.append(o); WL.append(W); paires.append((o, [K.fige(o)]))
    if 'barbe' in H:                                                           # une barbe drue : une vraie masse, qui se voit de haut
        q = H['barbe'][::2]
        o = K.reduire('barbe', [H_.coque('barbe', q, 0, .0065, 6)], 300)
        W = np.zeros((len(K.pts(o)), len(NOMS)), np.float32)
        W[:, NOMS.index('head')] = 1
        parts.append(o); WL.append(W); paires.append((o, [K.fige(o)]))
    K.deplier(parts, .006, dict(tete=1.5, mains=1.0))
    n = TEXTURE
    gf = {o['part']: .018 for o in parts}
    gf.update({k: .003 for k in gf if k in ('chignon', 'barbe', 'cheveux', 'corde')}, mains=.006, oeil=.004, lien=.006)
    R = dict(c=K.cuire('EMIT', 'c', n * 4, paires, 1, .012, gf), n=K.cuire('NORMAL', 'n', n * 4, paires, 1, .012, gf), a=K.cuire('AO', 'a', n, paires, 24, .012, gf))
    V, U, W, F_, P_ = K.souder(list(zip(parts, WL)))
    noms = [o['part'] for o in parts]
    r_ = np.random.default_rng(2)
    N = R['c'].shape[0]
    from scipy.ndimage import gaussian_filter

    def peindre(piece, X_, portee, couleur, fort=1.):
        """La couleur du poil là où il pousse, avec des mèches."""
        f = F_[P_[F_[:, 0]] == noms.index(piece)]
        ar = np.linalg.norm(np.cross(V[f[:, 1]] - V[f[:, 0]], V[f[:, 2]] - V[f[:, 0]]), axis=1)
        nb = np.maximum(60, (ar / ar.sum() * 900000).astype(int))
        q = np.repeat(np.arange(len(f)), nb)
        w = r_.dirichlet((1, 1, 1), len(q))
        Q, B = np.einsum('sk,ska->sa', w, V[f][q]), np.einsum('sk,ska->sa', w, U[f][q])
        e = np.zeros(len(Q)) if X_ is None else cKDTree(X_).query(Q)[0]
        h = np.zeros((N, N))
        k = e < portee
        np.maximum.at(h, (np.clip(((1 - B[k, 1]) * N).astype(int), 0, N - 1), np.clip((B[k, 0] * N).astype(int), 0, N - 1)), 1)
        h = np.clip(gaussian_filter(h, N / 500) * 4, 0, fort)[..., None]
        br = gaussian_filter(r_.normal(0, 1, (N, N)), (N / 70, N / 700))[..., None]
        R['c'] = R['c'] * (1 - h) + h * np.array(couleur) * np.clip(1 + br / br.std() * .30, .4, 1.9)
    ton = CHEVEUX[nom]
    if 'cheveux' in H:
        peindre('tete', H['cheveux'][::5], .006, ton)
    if 'barbe' in H:
        peindre('tete', H['barbe'][::5], .006, ton)
    if 'sourcil' in H:
        peindre('tete', H['sourcil'], .0035, tuple(q * .6 for q in ton), .85)
    if 'chignon' in H:
        peindre('chignon', None, 1, ton)
    if 'barbe' in H:
        peindre('barbe', None, 1, ton)
    if 'cheveux' in noms:
        peindre('cheveux', None, 1, ton)
    if 'corde' in noms:
        peindre('corde', None, 1, (.40, .30, .17))
    moitie = lambda A: (A[::2, ::2] + A[1::2, ::2] + A[::2, 1::2] + A[1::2, 1::2]) / 4
    for _ in range(2):
        R['c'], R['n'] = moitie(R['c']), moitie(R['n'])
    R['n'] = K.redresser(R['n'])
    np.savez(TR.dossier(f'v-{nom}.npz'), **R, V=V, U=U, W=W, F=F_, P=P_, parts=np.array(noms))
    K.dit('fini', nom, len(F_), 'triangles')


# ------------------------------------------------------------------ gestes
IPS = 20
MANCHE = dict(marthe=(0, 0, 1), isaure=(0, 0, 1), odile=(0, 0, 1), gil=(0, 0, 1), anselme=(0, 0, 1))                            # au repos, le bâton et la bêche sont debout


def cape_vivante(d):
    """La cape n'a pas d'os : près des manches elle suit les bras, en bas elle suit un peu chaque cuisse ; elle s'écarte assez pour qu'aucun coude ne la perce."""
    doux = lambda q: q * q * (3 - 2 * q)
    V, W, P_, parts = d['V'].astype(float).copy(), d['W'].copy(), d['P'], list(d['parts'])
    k, m = np.flatnonzero(P_ == parts.index('cape')), np.flatnonzero(P_ == parts.index('haut'))
    r = [NOMS.index(q + c) for q in ('upper_arm', 'forearm') for c in ('_L', '_R')]
    m = m[W[m][:, r].sum(1) > .6]
    e, j = cKDTree(V[m]).query(V[k], 6)
    a = doux(np.clip(1.25 - e.mean(1) / .13, 0, 1)) * np.clip((V[k][:, 2] - .70) / .20, 0, 1) * .62
    a[W[k][:, NOMS.index('head')] > .3] = 0
    W[k] = W[k] * (1 - a)[:, None] + W[m][j].mean(1) * a[:, None]
    b = doux(np.clip((.92 - V[k][:, 2]) / .45, 0, 1)) * .42                  # le bas
    g = doux(np.clip((V[k][:, 0] + .16) / .32, 0, 1))
    W[k] *= (1 - b)[:, None]
    W[k, NOMS.index('thigh_L')] += b * g
    W[k, NOMS.index('thigh_R')] += b * (1 - g)
    q = V[k] * [1, 1, 0]
    q[:, 1] -= .02
    n = q / np.maximum(np.linalg.norm(q, axis=1, keepdims=True), 1e-6)
    V[k] += n * (.030 * np.clip((1.42 - V[k][:, 2]) / .20, 0, 1))[:, None]
    d['V'], d['W'] = V, W
    return d


def gestes(nom):
    from glb import Glb
    from PIL import Image
    import isaure_corps as I
    G.TAILLE[nom] = TAILLE[nom]
    v = G.Vivant(nom, False)
    d = H_.dessous(dict(np.load(TR.dossier(f'v-{nom}.npz'))))                  # ce qui est dessous rentre un peu : rien ne perce
    if nom == 'odile':                                                         # le châle passe franchement par-dessus les manches
        k = d['P'] == list(d['parts']).index('chale')
        d['V'][k] += TR.normales(d['V'], d['F'])[k] * .011
    if nom == 'isaure':
        d = cape_vivante(d)
    ech, sol = MONDE[nom] = v.c.ech, v.sol
    clips = {}
    for n, (f, duree) in LISTE.items():
        ni = max(12, int(round(duree * IPS)))
        G.GESTES[n] = f
        L, T_ = [], []
        for i in range(ni + 1):
            v.matrices(n, (i / ni) % 1)
            l, p = TR.etat(v.c)
            L.append(l[PRIS]); T_.append(p[PRIS] - [0, 0, sol])
        clips[n] = np.array(L), np.array(T_), ni / duree
    v.c.poser(G.droit(v.c))
    LB, TB = TR.etat(v.c)
    LB, TB = LB[PRIS], TB[PRIS]
    # la carrure : mêmes rotations, os plus écartés
    cou, ctr = TB[NOMS.index('neck')][2], TB[NOMS.index('spine')] * [1, 1, 0]
    B1 = elargir(nom, TB, cou, ctr)
    B1[:2] = TB[:2]
    for n, (L, T_, ips) in clips.items():
        T2 = T_.copy()
        for i, p in enumerate(PARENTS):
            if p is not None and NOMS[i] != 'hips':
                T2[:, i] = T2[:, p] + np.einsum('fab,b->fa', L[:, p] @ LB[p].T, B1[i] - B1[p])
        clips[n] = L, T2, ips
    V, U, W, F_ = elargir(nom, d['V'].astype(float), cou, ctr), d['U'], d['W'], d['F']
    s = np.array([0, 0, sol])
    J, Wq = TR.quatre(W)
    N_ = TR.normales(V, F_)
    # une seule image : les plis et les creux y sont peints
    ao, pli = np.clip(d['a'][..., :1] * 1.12, 0, 1), np.clip(d['n'][..., 2:3] * 2 - 1, 0, 1)
    c = teinter(nom, d['c'], d) * (.30 + .70 * ao) * (.50 + .50 * pli ** 2.2)
    os.makedirs(SORTIE, exist_ok=True)
    Image.fromarray((TR.srgb(np.clip(c, 0, 1)) * 255 + .5).astype(np.uint8)).save(os.path.join(SORTIE, nom + '.png'), optimize=True)
    g = Glb('TITAN, atelier de finition')
    g.squelette(NOMS, PARENTS, LB, (B1 - s) * ech)
    g.maillage(nom, (V - s) * ech, N_, np.c_[U[:, 0], 1 - U[:, 1]], F_, J, Wq, g.matiere(nom, (1., 1., 1.), double=True))
    for k in 'RL':
        g.vide('prise_' + k, 'hand_' + k, (v.c.L[f'wrist.{k}'].T @ (I.poignee(v.c, k) - v.c.T[f'wrist.{k}'])) * ech)
    if nom in MANCHE:                                                          # un long manche : l'axe vertical du nœud suit le manche quand la personne tient son outil
        u = np.array(MANCHE[nom]) / np.linalg.norm(MANCHE[nom])
        x = np.cross([0, -1., 0], u) if abs(u[1]) < .5 else np.cross(Z, u)
        x /= np.linalg.norm(x)
        g.vide('manche_R', 'hand_R', (v.c.L['wrist.R'].T @ (I.poignee(v.c, 'R') - v.c.T['wrist.R'])) * ech, clips['outil'][0][0, NOMS.index('hand_R')].T @ np.stack([x, np.cross(u, x), u], 1))
    if nom == 'tomaz':                                                         # l'épaule droite, où la poutre se pose
        i = NOMS.index('chest')
        g.vide('epaule_R', 'chest', (LB[i].T @ (B1[NOMS.index('upper_arm_R')] * [.80, 1, 1] + [0, 0, .085] - B1[i])) * ech, LB[i].T)
    if nom == 'anselme':
        i = NOMS.index('chest')
        z = B1[NOMS.index('upper_arm_L')][2] - .22
        k = np.abs(V[:, 2] - z) < .05
        k &= np.abs(V[:, 0] - .05) < .06
        g.vide('poitrine', 'chest', (LB[i].T @ (np.array([.045, V[k][:, 1].min() - .020, z]) - B1[i])) * ech, LB[i].T @ rot(X, -8))
    for n, (L, T_, ips) in clips.items():
        g.geste(n, L, T_ * ech, ips=ips)
    print(nom, g.ecrire(os.path.join(SORTIE, nom + '.glb')), 'octets,', len(F_), 'triangles,', len(NOMS), 'os,', len(clips), 'gestes', flush=True)


if __name__ == '__main__':
    for n_ in sys.argv[2:]:
        import bpy
        bpy.ops.wm.read_factory_settings(use_empty=True)
        dict(cuire=cuire, gestes=gestes)[sys.argv[1]](n_)
