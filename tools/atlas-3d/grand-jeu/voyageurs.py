"""Le porteur et Isaure debout, de dos, pour toutes les planches : le corps, les habits et le matériel du personnage de l'application (tools/personnage-3d).

Deux personnes, deux façons de se tenir. Lui est chargé, planté, appuyé sur son bâton. Elle est plus petite, sans sac, le poids sur une hanche, la tête tournée vers lui.
usage : voyageurs.py porteur | isaure      enregistre travail/blend/porteur-tient.blend ou isaure-debout.blend
        voyageurs.py porteur porteur-aucune aucune      le même sans bâton, pour les scènes de l'application
        voyageurs.py essai [spp]           les deux, de dos et de trois quarts
"""
import math
import os
import sys
import time

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [ICI, os.path.join(ICI, '..'), os.path.join(ICI, '..', '..', 'personnage-3d'), os.path.join(ICI, '..', '..', 'vitrine-3d')]
import bpy
import numpy as np
import corps_passeur as P
import equipement as Q
import isaure_corps as I
from isaure_corps import A, T, X, Y, Z, rot
from communs import travail

TEINTES = dict(porteur=(.030, .074, .078), isaure=(.080, .018, .015), osmin=(.255, .137, .035), solenne=(.105, .145, .200))


def enregistrer(s, nom, teinte):
    for o in list(bpy.data.objects):
        if o.type == 'ARMATURE' or o.name in ('Cube', 'Light', 'Camera') or o.name.startswith(('choc', 'obs')):
            bpy.data.objects.remove(o)
    m = s.cape.data.materials[0]
    m.node_tree.nodes['couleur'].outputs[0].default_value = (*teinte, 1)
    for im in bpy.data.images:
        if im.source == 'GENERATED' and im.has_data and not im.packed_file:
            im.pack()
    os.makedirs(travail('blend'), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=travail(f'blend/{nom}.blend'), compress=True)


def cousu(nom, f):
    """La chute du tissu est la partie longue : la personne vêtue est gardée, et reprise ensuite."""
    q = travail(f'voyageur-{nom}')
    if not os.path.exists(q + '.pkl'):
        P.garder(f(), q)
        bpy.ops.wm.read_factory_settings(use_empty=True)
    return P.reprendre(q)


def vetir_porteur(aide):
    """La posture de l'application ; avec le bâton, la main se pose plus loin sur le côté, à hauteur de ceinture : elle dépasse de la cape."""
    pose = P.posture

    def ecartee(c, a):
        pose(c, a)
        poser = c.poser
        p = {}
        c.poser = p.update
        pose(c, a)
        c.poser = poser
        p['main_vers.R'], p['coude.R'] = (-.475, -.190, 1.080), (-.30, .70, -1)
        c.poser(p)
        return p
    if aide == 'baton':
        P.posture = ecartee
    try:
        return P.vetir(aide, True)
    finally:
        P.posture = pose


def porteur(nom='porteur-tient', aide='baton', teinte='porteur', graine='3'):
    """Le voyageur chargé : le corps, la cape et le sac du personnage de l'application."""
    s = cousu('porteur-main' if aide == 'baton' else f'porteur-{aide}', lambda: vetir_porteur(aide))
    k = dict(ouvert=64, ouvert_bas=93, evase=.34, vent=(.10, .35, 0), force=5) if aide == 'baton' else {}      # la cape s'arrête au bras : de dos, on voit la main tenir le bâton
    Q.cape(s, 1.12, P.aider(s), graine=int(graine), **k)
    P.chausser(s)
    Q.matieres(s)
    Q.sac(s)
    Q.presser(s, s.boite)
    Q.bretelles(s)
    Q.finir_cape(s)
    Q.couverture(s)
    Q.corde(s)
    enregistrer(s, nom, TEINTES[teinte])


def vetir_isaure():
    """Le poids sur la jambe gauche, l'autre genou relâché, le buste qui compense, la tête vers celui qui l'accompagne (à sa gauche quand on les voit de dos)."""
    c = I.charger()
    ch = c.tete['foot.L'][2]
    p = {'bassin': rot(Y, -4.5) @ rot(Z, -6), 'thorax': rot(Y, 3.5) @ rot(X, 2) @ rot(Z, 4), 'tete': rot(Z, -34) @ rot(Y, -4) @ rot(X, 3), 'origine': (.022, 0, -.016)}
    repos = ((10, 10, 8), (20, 24, 14), (24, 28, 16), (27, 30, 16), (30, 30, 16))
    for k, sg in (('L', 1), ('R', -1)):
        p[f'bras.{k}'], p[f'avant.{k}'], p[f'doigts.{k}'] = (sg * .16, .05, -1), (sg * .02, -.30, -1), repos
        p[f'genou.{k}'] = (sg * .14, -1, 0)
    p['pied_vers.L'], p['pied.L'] = (.075, .020, ch), ((.20, -1, 0), Z)
    p['pied_vers.R'], p['pied.R'] = (-.150, -.105, ch), ((-.36, -1, 0), Z)
    c.poser(p)
    s = A.Personne(c, I.peau())
    s.toile = P.etoffe((.078, .064, .050), 'pantalon', .92, 1500, .30, (0., .42, .45))
    s.lin = P.etoffe((.40, .345, .26), 'chemise', .88, 1700, .14, None, .18, .006)
    s.pan = P.pantalon(s, s.toile, True)
    s.che = T.tee(s, s.lin, 1.86, -.055, .026, .012, 13, .30)
    s.che.modifiers['tissu'].settings.shrink_min = -.02
    s.simule(vent=((1, .2, .1), .5, .3))
    s.dessus(s.che, s.pan)
    s.ourlet(s.che, .0016)
    s.r, s.bottes, s.aide, s.assis, s.fini, s.tissus = T.reperes(c), True, 'aucune', False, [], []
    P.plis_porte(s)
    return s


def isaure(sac=''):
    s = cousu('isaure', vetir_isaure)
    Q.cape(s, .93, [], graine=8, evase=.40, vent=(.30, .45, 0), force=7, ouvert=60, ouvert_bas=66)
    P.chausser(s)
    Q.matieres(s)
    if sac:                                                                      # pour le départ : elle porte son sac, comme au premier jour
        Q.sac(s)
        Q.presser(s, s.boite)
        Q.bretelles(s)
        Q.finir_cape(s)
        Q.couverture(s)
        Q.corde(s)
        return enregistrer(s, 'isaure-sac', TEINTES['isaure'])
    Q.finir_cape(s)
    enregistrer(s, 'isaure-debout', TEINTES['isaure'])


def sans_capuche(s, garde=4):
    """La cape s'arrête au col : les rangs de la capuche s'en vont, ce qui reste au-dessus du cou forme un petit col debout, un peu évasé."""
    o, n, r = s.cape, s.cape['cols'], s.cape['rangs']
    P_ = np.array([q.co for q in o.data.vertices]).reshape(r, n, 3)
    d = max(0, s.cape['cou'] - garde)
    V = P_[d:].copy()
    ctr = V[garde].mean(0)
    for i in range(garde):
        V[i] = V[garde] + (V[garde] - ctr) * [1, 1, 0] * .10 * ((garde - i) / garde) ** 1.4 + [0, 0, .0125 * (garde - i)]
    me = bpy.data.meshes.new('cape')
    k = len(V)
    me.from_pydata(V.reshape(-1, 3).tolist(), [], [(i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j) for i in range(k - 1) for j in range(n - 1)])
    me.materials.append(o.data.materials[0])
    me.shade_smooth()
    o.data = me
    o['rangs'], o['cou'] = k, garde
    return s


def cheveux_dos(s, ton, n, long, gris=0., serre=.6, graine=2):
    """Des cheveux couchés vers l'arrière et le bas, qui suivent le crâne. gris : la part de mèches blanches."""
    from scipy.spatial import cKDTree
    Q_, M, r = I.racines(s, n, graine, recul)
    n, m = len(Q_), 9
    d = np.c_[np.sign(Q_[:, 0]) * .18, np.full(n, .62), np.full(n, -.55)] + r.normal(0, .16, (n, 3))
    d -= (d * M).sum(1, keepdims=True) * M
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    te, haut = s.c.T['head'], s.pose[:, 2].max()
    ctr, ray = np.array([te[0], te[1] + .004, haut - .098]), np.array([.0790, .1000, .1060])
    g = r.choice(n, max(60, n // 130), replace=False)                         # les mèches se rejoignent vers la pointe
    pr = g[cKDTree(Q_[g]).query(Q_)[1]]
    L_ = (long * r.uniform(.70, 1.1, n) * r.uniform(.62, 1.22, n)[pr])[:, None]      # chaque mèche a sa longueur : pas de coupe au carré
    C, x, v = [Q_], Q_, d + M * .5
    for i in range(1, m):
        v = v * .8 + np.array([0, .06, -.40]) * (.4 + i / m)
        v /= np.linalg.norm(v, axis=1, keepdims=True)
        x = x + v * L_ / (m - 1)
        q = (x - ctr) / ray
        k = np.linalg.norm(q, axis=1, keepdims=True)
        x = np.where(k < 1, ctr + q / np.maximum(k, 1e-6) * ray, x)
        C.append(x)
    C = np.stack(C, 1)
    t = np.linspace(0, 1, m)[None, :, None] * serre
    C = C * (1 - t) + (C[pr] + (C[:, :1] - C[pr][:, :1]) * .30) * t
    k = r.random(n) < gris
    if (~k).any():
        s.meches('cheveux', C[~k], A.poil(ton, 'cheveux', .46), r0=.00008, r1=.00004)
    if k.any():
        s.meches('cheveux-gris', C[k], A.poil((.55, .53, .50), 'gris', .46), r0=.00008, r1=.00004)
    return s


def cheveux_tires(s, ton, n, but, graine=2):
    """Des cheveux tirés vers un chignon : chaque mèche part du front ou de la nuque, épouse le crâne et finit sous le noeud ; quelques-unes s'échappent."""
    from scipy.spatial import cKDTree
    Q_, M, r = I.racines(s, n, graine)
    n, m = len(Q_), 12
    te, haut = s.c.T['head'], s.pose[:, 2].max()
    ctr, ray = np.array([te[0], te[1] + .004, haut - .098]), np.array([.0785, .0995, .1055])
    g = r.choice(n, max(60, n // 420), replace=False)                         # des mèches : les cheveux voisins vont au même endroit
    pr = g[cKDTree(Q_[g]).query(Q_)[1]]
    fin = np.asarray(but) + (r.normal(0, .010, (n, 3)) * .35 + r.normal(0, .010, (n, 3))[pr]) * [1, .3, 1]
    ecart = np.linalg.norm(Q_ - Q_[pr], axis=1)
    gonfle = (.007 + .012 * r.random(n)[pr] + .003 * r.random(n) - .010 * np.clip(ecart / .016, 0, 1) ** 2)[:, None]      # bombée au milieu, creuse au bord : on voit les mèches
    cuir = cKDTree(Q_)
    C = []
    for t in np.linspace(0, 1, m):
        x = Q_ * (1 - t) + fin * t - np.array([0, 0, .016]) * np.sin(np.pi * t)      # le poids des cheveux creuse un peu la ligne
        for _ in range(3):                                                    # jamais sous la peau : on remonte au-dessus du vrai crâne
            _, k = cuir.query(x, 6)
            N_ = M[k].mean(1)
            N_ /= np.linalg.norm(N_, axis=1, keepdims=True)
            creux = gonfle[:, 0] * (np.sin(np.pi * min(1, .06 + t)) ** .7) - ((x - Q_[k].mean(1)) * N_).sum(1)
            x = x + N_ * np.clip(creux, 0, .15)[:, None]
        C.append(x)
    s.meches('cheveux', np.stack(C, 1), A.poil(ton, 'cheveux', .50), r0=.00009, r1=.00006)
    f = r.choice(n, 260, replace=False)                                        # les cheveux fous : la nuque et les tempes
    f = f[(Q_[f][:, 2] < haut - .07)]
    F = [Q_[f]]
    v = M[f] * .7 + [0, .2, -.6]
    for i in range(1, m):
        v = v * .85 + r.normal(0, .10, v.shape) + [0, .02, -.16]
        v /= np.linalg.norm(v, axis=1, keepdims=True)
        F.append(F[-1] + v * (r.uniform(.02, .06, len(f)) / (m - 1))[:, None])
    s.meches('cheveux-fous', np.stack(F, 1), A.poil(ton, 'cheveux', .50), r0=.00006, r1=.00003)
    return s


def cheveux_courts(s, ton, n, long, boucle=.35, graine=2, gris=0., arriere=0., tempes=1., touffe=260, pres=0., recul=0., lien=.62):
    """Une vraie coupe : courte sur les côtés et la nuque, plus longue dessus, des touffes qui partent chacune un peu de leur côté."""
    from scipy.spatial import cKDTree
    Q_, M, r = I.racines(s, n, graine, recul)
    n, m = len(Q_), 9
    te, haut = s.c.T['head'], s.pose[:, 2].max()
    h = np.clip((Q_[:, 2] - (haut - .155)) / .15, 0, 1)
    dessus = np.clip((h - .42) / .38, 0, 1)
    dessus = dessus * dessus * (3 - 2 * dessus)
    g = r.choice(n, max(80, n // touffe), replace=False)
    pr = g[cKDTree(Q_[g]).query(Q_)[1]]
    d = np.c_[np.sign(Q_[:, 0]) * .30 - .25 * dessus, .55 - .55 * dessus * (Q_[:, 1] < te[1] - .03), -.75 + .45 * dessus]
    d += arriere * dessus[:, None] * [.05, 1.35, .55]                           # relevés du front vers l'arrière
    d += r.normal(0, .42, (n, 3))[pr] * (.35 + dessus[:, None]) + r.normal(0, .14, (n, 3))
    d -= (d * M).sum(1, keepdims=True) * M
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    ctr, ray = np.array([te[0], te[1] + .004, haut - .098]), np.array([.0785, .0995, .1055])
    L_ = (long * (.26 - .08 * pres + (.74 + .08 * pres) * dessus) * r.uniform(.75, 1.1, n) * r.uniform(.72, 1.22, n)[pr])[:, None]
    tour = np.cross(M, d)
    ph = r.uniform(0, 6.28, n)[pr][:, None]
    C, x, v = [Q_], Q_, d * (.75 + .25 * h[:, None]) + M * (.35 - .27 * pres + (.75 - .42 * pres) * dessus[:, None])
    for i in range(1, m):
        t = i / (m - 1)
        v = v * .82 + (np.array([0, .02, -.26]) + d * .10 + tour * boucle * np.sin(ph + t * 5) + M * (.02 + (.30 - .16 * pres) * arriere * dessus[:, None])) * (.3 + t)
        v /= np.linalg.norm(v, axis=1, keepdims=True)
        x = x + v * L_ / (m - 1)
        q = (x - ctr) / ray
        k = np.linalg.norm(q, axis=1, keepdims=True)
        x = np.where(k < 1, ctr + q / np.maximum(k, 1e-6) * ray, x)
        C.append(x)
    C = np.stack(C, 1)
    t = np.linspace(0, 1, m)[None, :, None] ** 1.3 * lien
    C = C * (1 - t) + (C[pr] + (C[:, :1] - C[pr][:, :1]) * .34) * t
    k = r.random(n) < gris * (1 + (tempes - 1) * np.clip(1.25 - dessus * 1.6, 0, 1))      # les tempes blanchissent d'abord
    s.meches('cheveux', C[~k], A.poil(ton, 'cheveux', .50), r0=.00009, r1=.00004)
    if k.any():
        s.meches('cheveux-gris', C[k], A.poil((.55, .53, .50), 'gris', .50), r0=.00009, r1=.00004)
    return s


def osmin():
    """Le vieux passeur : la même main sur le bâton, la cape ocre sans capuche, le chapeau de feutre et les cheveux gris."""
    from types import SimpleNamespace
    import personnages as W
    s = cousu('porteur-main', lambda: vetir_porteur('baton'))                    # le bras s'écarte : de dos, on voit la main tenir le bâton, loin du chapeau
    Q.cape(s, 1.02, P.aider(s), graine=6, evase=.40, ouvert=64, ouvert_bas=90, vent=(.10, .35, 0), force=5)
    P.chausser(s)
    Q.matieres(s)
    sans_capuche(s)
    Q.finir_cape(s)
    c = s.c
    te, haut = c.T['head'], s.pose[:, 2].max()
    cheveux_dos(s, (.060, .048, .038), 40000, .110, .30, .80)
    W.Personne.chapeau(SimpleNamespace(tete=lambda: (te[0], te[1] - .006, haut + .012), noir=s.sombre))
    enregistrer(s, 'osmin', TEINTES['osmin'])


def vetir_solenne():
    c = I.charger()
    ch = c.tete['foot.L'][2]
    p = {'bassin': rot(Y, 3.5), 'thorax': rot(Y, -3) @ rot(X, 2), 'tete': rot(Z, 16) @ rot(X, 2), 'origine': (-.012, 0, -.014)}
    repos = ((10, 10, 8), (20, 24, 14), (24, 28, 16), (27, 30, 16), (30, 30, 16))
    for k, sg in (('L', 1), ('R', -1)):
        p[f'bras.{k}'], p[f'avant.{k}'], p[f'doigts.{k}'], p[f'genou.{k}'] = (sg * .18, .05, -1), (sg * .02, -.26, -1), repos, (sg * .14, -1, 0)
    p['main_vers.R'], p['coude.R'], p['doigts.R'] = (-.345, -.265, 1.030), (-.60, .75, -.55), ((18, 20, 16), (38, 58, 34), (42, 62, 36), (44, 64, 36), (46, 62, 36))
    p['paume.R'] = ((-.15, -.95, .10), (.10, .10, -1))
    p['pied_vers.R'], p['pied.R'] = (-.085, .025, ch), ((-.18, -1, 0), Z)
    p['pied_vers.L'], p['pied.L'] = (.115, -.090, ch), ((.26, -1, 0), Z)
    c.poser(p)
    s = A.Personne(c, I.peau())
    s.toile = P.etoffe((.050, .055, .065), 'pantalon', .92, 1500, .30, (0., .42, .45))
    s.lin = P.etoffe((.34, .33, .30), 'chemise', .88, 1700, .14, None, .18, .006)
    s.pan = P.pantalon(s, s.toile, True)
    s.che = T.tee(s, s.lin, 1.86, -.055, .026, .012, 13, .30)
    s.che.modifiers['tissu'].settings.shrink_min = -.02
    s.simule(vent=((1, .2, .1), .5, .3))
    s.dessus(s.che, s.pan)
    s.ourlet(s.che, .0016)
    s.r, s.bottes, s.aide, s.assis, s.fini, s.tissus = T.reperes(c), True, 'aucune', False, [], []
    P.plis_porte(s)
    s.cuir = P.cuir((.075, .045, .028))
    return s


def solenne():
    """La veilleuse du belvédère : cape gris-bleu, chignon bas, la lanterne tenue par son anse."""
    from human import lantern
    s = cousu('solenne', vetir_solenne)
    Q.cape(s, 1.10, [], graine=12, evase=.46, ouvert=58)
    P.chausser(s)
    Q.matieres(s)
    sans_capuche(s, 3)
    Q.finir_cape(s)
    c = s.c
    ton = (.016, .010, .007)
    # le chignon : des mèches enroulées autour d'une petite boule, à l'arrière du crâne
    r = np.random.default_rng(5)
    te, haut = c.T['head'], s.pose[:, 2].max()
    arriere = s.pose[s.pose[:, 2] > haut - .16][:, 1].max()
    ctr = np.array([te[0], arriere + .018, haut - .098])
    cheveux_tires(s, ton, 60000, ctr - [0, .012, 0])
    n, m = 5200, 22
    u = np.linspace(0, 1, m)
    ax = r.normal(0, .34, (n, 3)) + [0, 1, .15]
    ax /= np.linalg.norm(ax, axis=1, keepdims=True)
    e1 = np.cross(ax, [0, 0, 1.])
    e1 /= np.linalg.norm(e1, axis=1, keepdims=True)
    e2 = np.cross(ax, e1)
    f0, tour, ray = r.uniform(0, 6.28, n), r.uniform(1.6, 3.4, n), .037 * (.80 + .22 * r.random(n) ** .5)
    h_ = r.uniform(-.85, .85, n)
    f = f0[:, None] + tour[:, None] * u
    C = ctr + (e1[:, None] * np.cos(f)[..., None] + e2[:, None] * np.sin(f)[..., None]) * (ray * np.sqrt(1 - .75 * h_ ** 2))[:, None, None] + (ax * (h_ * .024)[:, None])[:, None]
    s.meches('chignon', C, A.poil(ton, 'chignon'), r0=.00009, r1=.00006)
    h = (c.T['finger3-1.R'] + c.T['finger3-2.R']) / 2
    lantern((h[0], h[1], h[2] - .008), 1.30)
    enregistrer(s, 'solenne', TEINTES['solenne'])


def posture_assise(c, aide=''):
    """Assis sur un tronc, penché vers le feu, les avant-bras sur les cuisses, les mains qui se rejoignent."""
    ch = c.tete['foot.L'][2]
    p = {'bassin': rot(X, 4), 'thorax': rot(X, 19) @ rot(Y, -2), 'tete': rot(Z, -17) @ rot(X, -7), 'origine': (0, .02, .515 - c.tete['upperleg01.L'][2])}
    repos = ((14, 14, 10), (24, 30, 18), (28, 34, 20), (31, 36, 20), (34, 36, 20))
    for k, sg, y in (('L', 1, -.43), ('R', -1, -.49)):
        p[f'pied_vers.{k}'], p[f'pied.{k}'], p[f'genou.{k}'] = (sg * .185, y, ch), ((sg * .22, -1, 0), Z), (sg * .30, -1, .8)
        p[f'main_vers.{k}'], p[f'coude.{k}'], p[f'doigts.{k}'] = (sg * .055, -.50 + .03 * sg, .585 + .012 * sg), (sg * .90, .55, -.25), repos
        p[f'paume.{k}'] = ((-sg * .75, -.62, -.10), (-sg * .10, .15, -1))
    c.poser(p)
    return p


def assis():
    """Le porteur au bivouac : la cape tombe sur le tronc et traîne derrière lui."""
    from human import cyl, grid, mat
    def f():
        P.posture = posture_assise
        return P.vetir('aucune', True)
    s = cousu('assis', f)
    m = mat('obs', (.1, .1, .1))
    sol = grid('obs', np.array([[(x, y, .0) for x in np.linspace(-1.6, 1.6, 30)] for y in np.linspace(-1.6, 1.6, 30)]), m)
    tr = cyl('obs', (0, .04, .20), .215, 1.7, m, seg=40, bev=0)
    tr.rotation_euler = (0, math.radians(90), 0)
    bpy.context.view_layer.update()
    Q.cape(s, .92, [sol, tr], graine=4, images=78, evase=.26, cotes=.56, vent=(.1, .2, 0), force=3)      # les côtés s'arrêtent au-dessus du tronc, le dos passe derrière
    P.chausser(s)
    Q.matieres(s)
    Q.finir_cape(s)
    enregistrer(s, 'assis', TEINTES['porteur'])


def essai(spp=14, *qui):
    from communs import reglages_rendu, rendre
    from scene import cam
    from decors import vide
    bpy.ops.wm.read_factory_settings(use_empty=True)
    qui = qui or ('porteur-tient', 'isaure-debout')
    for i, n in enumerate(qui):
        x, a = (i - (len(qui) - 1) / 2) * 1.24, 176 + 12 * (i % 2)
        f = travail(f'blend/{n}.blend')
        if not os.path.exists(f):
            continue
        with bpy.data.libraries.load(f) as (a_, b):
            b.objects = a_.objects
        for o in b.objects:
            bpy.context.scene.collection.objects.link(o)
        vide(n, (x, 0, 0), a, 1, list(b.objects))
    bpy.ops.mesh.primitive_plane_add(size=12)
    I.scene_neutre()
    k = np.array([0, 0, .88])
    I.aire(k + [-2.6, -2.4, 2.4], k, 260, (1, .9, .78), 1.2)
    I.aire(k + [2.6, 2.0, 1.6], k, 200, (.66, .82, 1), 1.0)
    for i, d in enumerate(((0, -5.4, .5), (3.8, -3.6, .5))[:1]):
        cam(tuple(k + d), tuple(k), 52, (760, 640))
        reglages_rendu(760, 640, int(spp))
        rendre(travail(f'voy-{i}.png'))


if __name__ == '__main__':
    t = time.time()
    if sys.argv[1] != 'essai':
        bpy.ops.wm.read_factory_settings(use_empty=True)
    dict(porteur=porteur, isaure=isaure, osmin=osmin, solenne=solenne, assis=assis, essai=essai)[sys.argv[1]](*sys.argv[2:])
    print(sys.argv[1], round(time.time() - t, 1), 's', flush=True)
