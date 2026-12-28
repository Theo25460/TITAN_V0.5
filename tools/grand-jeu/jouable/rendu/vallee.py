"""La vallée de l'Aube, le long de la rivière : le premier chemin hors du village. Même caméra et mêmes outils que village.py.

usage : JEU_EXR=… vallee.py [--echelle .7] [--spp 14] [--passes ciel,matin,soir] [--seul couche,couche]
"""
from outils import *
import argparse
import village as V
import monde

LAC = hameau.LAC = V.LAC
SENTIER = [(-26, .4), (-19, .2), (-13, -.7), (-7, .5), (-1, -.5), (5, .6), (10, -.2), (15, .9), (20, .2), (26, .8)]
VERS_BARQUE = [(10, -.2), (12.4, 2.0), (13.4, 4.6)]
CAIRN = (-7.6, 3.4)
BARQUE = (14.4, 6.5)


def rive(X):
    """La berge : haute à gauche, une anse de galets à droite, là où la barque s'est échouée."""
    X = np.asarray(X, float)
    return np.interp(X, [-60, -20, -6, 4, 10, 14, 19, 24, 60], [15, 14, 12.5, 12.5, 11.6, 11.0, 11.4, 12.4, 14]) + .35 * np.sin(X * .8)


def loin(X):
    return 31 + 2.2 * np.sin(np.asarray(X, float) * .13 + 1)


def hauteur(X, Y):
    X, Y = np.asarray(X, float), np.asarray(Y, float)
    b, l = rive(X), loin(X)
    plage = np.exp(-((X - 14.6) / 5) ** 2)                           # l'anse descend doucement, la berge ailleurs tombe d'un coup
    pente = 2.0
    z = -1.9 * doux_((Y - b + pente) / pente / 1.5)
    z = z * (1 - plage) + plage * np.maximum(-1.9, -.115 * np.clip(Y - 2.2, 0, 99) - .5 * np.clip(Y - b + .3, 0, 9))
    z = np.where(Y > (b + l) / 2, -1.9 + (1.9 + .2) * doux_((Y - l + 3) / 4) + np.clip(Y - l, 0, 60) * .085, z)
    z = z + np.clip(-3 - Y, 0, 30) * .015
    z = z + (.10 * bruit2(X, Y, .40, 5) + .03 * bruit2(X, Y, 1.7, 9)) * np.clip((b + 1 - Y) / 4, .2, 1) * (1 - .6 * plage)
    z = z + np.clip(np.abs(X) - 21, 0, 60) ** 1.2 * .10 * np.clip((Y - 2) / 6, 0, 1) * (Y < b)
    return z - .06 * np.exp(-(hameau.distance(X, Y, SENTIER) / .8) ** 4)


def doux_(q):
    q = np.clip(q, 0, 1)
    return q * q * (3 - 2 * q)


hameau.hauteur = monde.hauteur = hauteur
h = hameau.h


def fouler(X, Y):
    b1, b2 = bruit2(X, Y, .55, 21), bruit2(X, Y, 1.9, 22)
    f = .92 * np.exp(-(np.clip(hameau.distance(X, Y, SENTIER) + .22 * b1 + .08 * b2, 0, 99) / .72) ** 4)
    return np.maximum(f, .7 * np.exp(-(np.clip(hameau.distance(X, Y, VERS_BARQUE) + .2 * b1, 0, 99) / .5) ** 4))


def sol(M, A):
    c = dict(hameau.TEINTES['ete'], herbe=(.078, .124, .036), pre=(.066, .080, .034))
    m = mat('pre', c['pre'], .97, bump=1, scale=11, var=.35)
    o, X, Y, Z = terrain(hauteur, -46, 46, -9, 60, 900, m, 'pre')
    b1, b2, b3 = bruit2(X, Y, .55, 21), bruit2(X, Y, 1.9, 22), bruit2(X, Y, 5, 23)
    f = fouler(X, Y)
    b, l = rive(X), loin(X)
    plage = np.exp(-((X - 14.6) / 5.5) ** 2)
    galets = np.clip((Y - b + .7 + 5.6 * plage + .7 * b1) / .9, 0, 1) * (Y < l - 1)
    hameau.salir(o, [(np.clip(b1 * .8 + .1, 0, .7), tuple(q * 1.25 for q in c['pre'])), (np.clip(bruit2(X, Y, 1.0, 26) - .2, 0, .6), tuple(q * .62 for q in c['pre'])),
                     (f * np.clip(.86 + .25 * b2, 0, 1), (.155, .118, .076)), (f * np.clip(.35 + .5 * b3, 0, .7), (.205, .162, .110)), (galets, (.165, .155, .138)), (np.clip((Y - l) / 3, 0, .85), (.030, .036, .020))])
    mesh('lac', [(-300, 7, LAC), (300, 7, LAC), (300, 400, LAC), (-300, 400, LAC)], [(0, 1, 2, 3)], mat('eau', (.02, .04, .045), .3), smooth=False)['eau'] = 1
    vue = np.abs(X) < 23 + (Y + 9) * .62
    lib = np.clip(1 - f * 1.15, 0, 1) * np.clip(1 - galets * 1.3, 0, 1) * (Y < b - .1) * vue
    pres = np.exp(-np.clip(Y + 8, 0, 99) / 22)
    semer(touffes('herbe', c['herbe'], .08, .22, 26, 5, 1), X, Y, Z, lib * (.35 + np.clip(b1 + .6, 0, 2)) * pres, 110000, .7, 1.5, 1)
    haut_ = touffes('herbe-haute', c['haute'], .30, .72, 34, 4, 7, (.12, .55))
    ecart = np.clip(hameau.distance(X, Y, SENTIER) / 3.2 - .25, 0, 1)
    semer(haut_, X, Y, Z, lib * np.clip(bruit2(X, Y, .35, 6) + b1 * .5 + .30, 0, 1.5) * (.05 + ecart), 15000, .5, 1.1, 3)
    semer(fougeres(), X, Y, Z, lib * np.clip(bruit2(X, Y, .4, 63) - .05, 0, 1) * (Y > 3) * ecart, 420, .55, 1.0, 9)
    for i, (n, col, k, g) in enumerate((('marguerites', (.72, .70, .62), 800, 3), ('boutons-d-or', (.80, .55, .05), 1300, 4), ('bleuets', (.10, .16, .46), 700, 5), ('epilobes', (.42, .07, .24), 900, 6))):
        semer(hameau.fleurs_de_pre(n, col, .34, g), X, Y, Z, lib * np.clip(bruit2(X, Y, .5, 170 + i) - .15, 0, 1) * pres, k, .5, 1.1, 80 + i)
    semer(haut_, X, Y, Z, (Y > l + .6) * (Y < l + 26) * vue * np.clip(b1 + .8, .1, 1), 9000, .7, 1.5, 31)
    ca = cailloux('cailloux-sentier', (.255, .240, .215))
    semer(ca, X, Y, Z, f * np.clip(b1 + .4, .05, 1) * (np.abs(X) < 26), 1500, .02, .08, 10, .4)
    semer(ca, X, Y, Z, galets * (Y < b + 3) * (np.abs(X) < 34) + 1e-9, 9000, .04, .30, 11, .5)
    from decor import roseaux
    semer(roseaux(col=(.150, .150, .060)), X, Y, Z, (np.abs(Y - b + .2) < .9) * (np.abs(X - 13.4) > 2.6) * np.clip(bruit2(X, Y, .5, 44) + .15, 0, 1), 300, .7, 1.1, 4, .05)
    # l'autre rive : une forêt serrée, ouverte au milieu sur la montagne
    ce = collection_cachee('sapins', [conifere(12, 40 + i, (.036, .058, .032), .05, .8, .22, .28) for i in range(4)])
    r = np.random.default_rng(8)
    P, E_ = [], []
    for k in range(3):
        for x in np.arange(-34, 34, 2.0 + k * .4):
            x = x + r.uniform(-.8, .8)
            creux = math.exp(-((x + 3) / 8.5) ** 2)
            if r.random() < creux * .85:
                continue
            y = 33.5 + k * 4.2 + r.uniform(-1.2, 1.2)
            P.append((x, y, h(x, y) - .15))
            E_.append(r.uniform(.8, 1.15) * (1 - .45 * creux))
    for x, y, e in ((-24.5, 9.5, 1.1), (-27, 6, 1.2), (-23, 13.0, .9), (24.6, 9, 1.0), (27, 6.4, 1.2), (30, 10, 1.3), (-31, 9, 1.3)):
        P.append((x, y, h(x, y) - .15))
        E_.append(e)
    inst(np.array(P), np.array(E_), ce, .015)
    ro = mat('roc-riviere', (.150, .148, .140), .85, bump=1, scale=9, var=.4)
    for i, (x, y, s) in enumerate(((-3.2, 5.6, .75), (-2.1, 5.1, .38), (7.6, 3.9, .5), (-11.8, 5.4, .55), (17.8, 4.6, .6), (-2.0, 15.5, 1.1), (-.4, 17.0, .7), (6.2, 17.8, 1.3), (8.0, 15.4, .6), (-13, 17.5, 1.2), (-10.8, 16.4, .55), (18.5, 14.5, .9), (-3.4, 11.4, .8), (3.8, 11.2, .6))):
        roche((x, y, LAC + .10 * s if y > 12.6 else h(x, y) + .1), (s, s * .8, s * .62), ro, graine=200 + i)
    return X, Y, Z


def cairn(M, debout):
    """Un tas de pierres que les passeurs élevaient pour dire : le chemin continue. Tombé, puis relevé."""
    ro = mat('pierre-cairn', (.235, .225, .205), .9, bump=1, scale=14, var=.45)
    x, y = CAIRN
    z = h(x, y)
    r = np.random.default_rng(4)
    T = [(.52, .42, .24), (.46, .38, .20), (.38, .33, .20), (.33, .27, .17), (.26, .22, .15), (.20, .17, .13), (.13, .12, .16)]
    T = [tuple(1.75 * k for k in t) for t in T]
    zz = z - .04
    for i, t in enumerate(T):
        if debout or i < 2:
            p = (x + r.normal(0, .02), y + r.normal(0, .02), zz + t[2] * .38)
            zz += t[2] * .74
            a = r.uniform(-.06, .06)
        else:
            q = (i - 2) * 1.25 + .4
            p = (x + 1.15 * math.cos(q) * (1 + .12 * i), y - .55 + .45 * math.sin(q), h(x, y) + t[2] * .3)
            a = r.uniform(-.5, .5)
        o = roche(p, t, ro, graine=240 + i, sub=5, ampl=.10)
        if o is not None:
            o.rotation_euler = (a, a * .6, 0)


def barque(M):
    """La barque du pêcheur : couchée sur les galets, une planche crevée, la corde encore nouée."""
    g = hameau.barque(M, (BARQUE[0], BARQUE[1]), 62, 'volet-bleu')
    g.location.z = h(*BARQUE) + .30
    g.rotation_euler = (math.radians(4), math.radians(-17), math.radians(66))
    c = Chantier(M, None, 71)
    x, y = 11.3, 5.2
    c.rond([(x, y, h(x, y) - .4), (x + .04, y, h(x, y) + .45), (x + .02, y, h(x, y) + .95)], .085, .07, 'ecorce-b', 10)
    c.corde((x + .05, y, h(x, y) + .72), (BARQUE[0] - 1.7, BARQUE[1] - .75, h(*BARQUE) + .62), .28, .018)
    c.poser()


def saule(M):
    c = hameau.TEINTES['ete']
    t = hameau.feuillus(12.0, 13, (.105, .136, .046), 1.5, 1.25, 'saule')
    t.location = (20.4, 8.2, h(20.4, 8.2) - .1)


def bouleau(M):
    t = hameau.feuillus(12.5, 21, (.098, .138, .036), 1.35, 1.0, 'bouleau')
    t.location = (-15.2, 7.4, h(-15.2, 7.4) - .1)


def frene(M):
    t = hameau.feuillus(5.6, 5, (.080, .120, .034), 1.05, 1.2, 'frene')
    t.location = (4.6, 9.8, h(4.6, 9.8) - .1)


def avant(M):
    X, Y = np.meshgrid(np.linspace(-24, 24, 1200), np.linspace(-11.2, -9.3, 60))
    Z = hauteur(X, Y)
    c = hameau.TEINTES['ete']
    b = np.clip(bruit2(X, Y, .30, 161) + .22, 0, 1)
    semer(touffes('avant-haute', c['haute'], .45, .95, 30, 4, 17, (.12, .55)), X, Y, Z, b ** 3 + 1e-6, 900, .55, 1.1, 5)
    semer(fougeres('avant-fougeres'), X, Y, Z, b ** 3 + 1e-6, 60, .5, .9, 6)
    for i, (n, col, k) in enumerate((('a-boutons', (.80, .55, .05), 110), ('a-epilobes', (.42, .07, .24), 90), ('a-bleuets', (.10, .16, .46), 60))):
        semer(hameau.fleurs_de_pre(n, col, .5, 13 + i), X, Y, Z, np.clip(bruit2(X, Y, .5, 190 + i), 0, 1), k, .8, 1.3, 95 + i)


OBJETS = ['cairn-0', 'cairn-1', 'barque', 'saule', 'bouleau', 'frene', 'avant']
DEPART = {'sol', 'cairn-0', 'barque', 'saule', 'bouleau', 'frene'}


def construire():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    A = dict(hameau.AMB['jour'], saison='ete', vitres=1.0)
    M = matieres(A)
    K = Couches()
    K.ajoute('sol', sol, M, A)
    K.ajoute('cairn-0', cairn, M, False)
    K.ajoute('cairn-1', cairn, M, True)
    for f in (barque, saule, bouleau, frene, avant):
        K.ajoute(f.__name__, f, M)
    K.fini()
    K.eau = next(o for o in K.c['sol'] if o.get('eau'))
    K.eau.is_holdout = True
    return K


if __name__ == '__main__':
    a = argparse.ArgumentParser()
    a.add_argument('--echelle', type=float, default=.7)
    a.add_argument('--spp', type=int, default=14)
    a.add_argument('--passes', default='ciel,matin,soir')
    a.add_argument('--seul')
    o = a.parse_args()
    K = construire()
    print('scène prête', flush=True)
    couches = o.seul.split(',') if o.seul else ['sol', *OBJETS]
    lots = [({n: None}, DEPART) for n in couches if n == 'sol']
    lots += [(g, (DEPART - ({'cairn-0'} if 'cairn-1' in g else set())) | (set(g) - {'avant'})) for g in K.grouper([n for n in couches if n in OBJETS])]
    for g, presentes in lots:
        noms = list(g)
        boites = None if noms == ['sol'] else g
        cadre = [0, 20, LARG, HAUT]
        if boites:
            b = np.array(list(boites.values()))
            cadre = [int(b[:, 0].min()), int(b[:, 1].min()), int(b[:, 2].max()), int(b[:, 3].max())]
        for p in o.passes.split(','):
            K.montre(noms, presentes)
            K.eau.is_holdout = True
            K.eclaire(p, noms)
            K.calcule('sol' if not boites else f'groupe-{noms[0]}', p, cadre, o.echelle, o.spp, 3 if p in SOLEILS else 4, boites)
