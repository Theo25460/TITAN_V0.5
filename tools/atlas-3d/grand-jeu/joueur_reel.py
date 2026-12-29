"""Le joueur pour le jeu en 3D : la personne cousue de gens_cousus.py, allégée, une seule texture, et une cape qui rejoue le vrai tissu simulé.

usage : joueur_reel.py tissu [geste…]    simule la cape pendant chaque geste ($ATLAS_TRAVAIL/jouable/joueur-<geste>.npz)
        joueur_reel.py cuire             les maillages légers et la texture
        joueur_reel.py gestes [sortie]   le fichier .glb
"""
import math
import os
import sys

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [ICI, os.path.join(ICI, '..', '..', 'grand-jeu', 'jouable', 'rendu')]
import numpy as np
from scipy.spatial import cKDTree

import gens_cousus as G
import temps_reel as TR
from corps import X, Y, Z, rot

TAU = math.tau
FIN = {'upper_arm_twist': 'upper_arm', 'forearm_twist': 'forearm', 'thumb_3': 'thumb_2', 'index_3': 'index_2', 'fingers_3': 'fingers_2', 'ring_1': 'fingers_1', 'ring_2': 'fingers_2', 'ring_3': 'fingers_2', 'pinky_1': 'fingers_1', 'pinky_2': 'fingers_2', 'pinky_3': 'fingers_2'}
NOMS = [n for n in TR.NOMS if n[:-2] not in FIN]                              # de loin, une main plus simple suffit
PARENTS = [None if p is None else NOMS.index(TR.NOMS[p]) if TR.NOMS[p] in NOMS else NOMS.index(FIN[TR.NOMS[p][:-2]] + TR.NOMS[p][-2:]) for n, p in zip(TR.NOMS, TR.PARENTS) if n in NOMS]
PRIS = [TR.NOMS.index(n) for n in NOMS]
VERS = np.zeros((len(TR.NOMS), len(NOMS)), np.float32)
for i_, n_ in enumerate(TR.NOMS):
    VERS[i_, NOMS.index(n_ if n_ in NOMS else FIN[n_[:-2]] + n_[-2:])] = 1


# ------------------------------------------------------------------ gestes
def miroir(p):
    S = np.diag([-1., 1, 1])
    r = {}
    for k, v in p.items():
        k2 = k[:-1] + {'L': 'R', 'R': 'L'}[k[-1]] if k[-2:] in ('.L', '.R') else k
        a = k.split('.')[0]
        if a in ('bassin', 'thorax', 'tete'):
            v = S @ np.asarray(v) @ S
        elif a in ('paume', 'pied'):
            v = tuple(S @ np.asarray(q, float) for q in v)
        elif a in ('origine', 'bras', 'avant', 'pied_vers', 'genou', 'main_vers', 'coude'):
            v = S @ np.asarray(v, float)
        r[k2] = v
    return r


POING, POUCE = np.array(((68, 40, 30), *(G.POING[1:] * .94))), -30.                 # le pouce se referme par-dessus les doigts


def lanterne(p, balance=0., q=1.):
    """Le bras droit porte la lanterne : le coude plié, le poignet solide, presque pas de balancement."""
    T = p['thorax']
    for k, v in (('bras.R', (-.24, .10 + .10 * balance, -1)), ('avant.R', (-.10, -.86 + .10 * balance, -.62 - .05 * balance))):
        a = np.asarray(p[k], float) if k in p else np.asarray(v)
        p[k] = a / np.linalg.norm(a) * (1 - q) + T @ (np.asarray(v) / np.linalg.norm(v)) * q
    p['paume.R'] = ((-.05, -.88, -.46), (.72, .10, -.66))
    p['doigts.R'], p['pouce.R'] = POING, POUCE
    return p


def marche(c, t, al, qui=''):
    return lanterne(G.foulee(c, t, al, 'marcher'), math.cos(TAU * (t + .02)))


def course(c, t, al, qui=''):
    return lanterne(G.foulee(c, t, al, 'courir'), 2.2 * math.cos(TAU * t))


def repos(c, t, al, qui=''):
    return lanterne(G.debout(c, t, al), .25 * math.sin(TAU * t))


def ramasse(c, t, al, qui=''):
    """La main gauche va à terre, la droite garde la lanterne à l'écart."""
    q = G.lisse(t / .42) if t < .42 else 1 if t < .54 else 1 - G.lisse((t - .54) / .46)
    b = miroir(G.pencher(c, .34 * .5 if False else .48, al))
    a = repos(c, .25, al)
    p = {}
    for k in ('bassin', 'thorax', 'tete'):
        from corps import part
        p[k] = np.asarray(a[k]) @ part(np.asarray(a[k]).T @ np.asarray(b[k]), .92 * q)
    p['origine'] = G.melange(a['origine'], np.asarray(b['origine']) + [0, 0, .03], q)
    for k, sg in (('L', 1), ('R', -1)):
        p[f'pied_vers.{k}'], p[f'pied.{k}'] = a[f'pied_vers.{k}'], a[f'pied.{k}']
        p[f'genou.{k}'] = G.melange(a[f'genou.{k}'], (sg * .40, -1, .2), q)
    c.poser(a)
    mL, mR = c.T['wrist.L'].copy(), c.T['wrist.R'].copy()
    s = math.sin(math.pi * min(1, max(0, q)))
    p['main_vers.L'] = G.melange(mL, (.09, -.47, .235), q) + np.array([.04, -.07, 0]) * s
    p['main_vers.R'] = G.melange(mR, (-.33, -.34, .56), q)
    p['coude.L'], p['coude.R'] = G.melange((.35, 1, -.2), (.9, .5, .1), q), G.melange((-.45, 1, -.4), (-.95, .5, -.1), q)
    p['doigts.L'] = G.melange(G.REPOS, G.POING * (.25 if t < .44 else .70), G.lisse((t - .1) / .3) if t < .54 else q)
    p['doigts.R'], p['pouce.R'] = POING, POUCE
    p['paume.L'] = (G.melange((-.05, -.25, -1), (-.12, -.55, -.85), q), G.melange((-1, 0, 0), (-.45, .75, -.35), q))
    p['paume.R'] = ((-.05, -.88, -.46), (.72, .10, -.66))
    return p


def campe(c, p, ouvre=.13, avance=.10):
    ch = c.tete['foot.L'][2]
    for k, sg, y in (('R', -1, avance), ('L', 1, -avance - .02)):
        p[f'pied_vers.{k}'], p[f'pied.{k}'], p[f'genou.{k}'] = (sg * ouvre, y, ch), ((sg * (.34 if sg < 0 else .16), -1, 0), Z), (sg * .22, -1, 0)
    return p


def tourne_manivelle(c, t, al, qui=''):
    """Tout le buste pousse vers le bas et l'avant, puis tire : la manivelle est lourde."""
    a = TAU * (t + .045 * math.sin(TAU * t))                                    # plus lente quand elle remonte
    y, z = -.445 - .135 * math.sin(a), 1.02 + .135 * math.cos(a)
    e = math.sin(a)
    p = campe(c, {'bassin': rot(X, 7 + 3 * e) @ rot(Z, 2 * e), 'thorax': rot(X, 15 + 7 * e - 4 * math.cos(a)) @ rot(Z, -3 * e), 'tete': rot(X, 12 - 3 * math.cos(a)), 'origine': (0, .03 - .040 * e, -.060 + .020 * math.cos(a))}, .15, .15)
    for k, sg in (('R', -1), ('L', 1)):
        p[f'main_vers.{k}'], p[f'coude.{k}'] = (sg * .085, y + .075, z + .02), (sg * .95, .45, -.55)
        p[f'paume.{k}'], p[f'doigts.{k}'] = ((-sg * .10, -.93, -.10 + .25 * math.cos(a)), (0, .10, -1)), POING
        p[f'pouce.{k}'] = POUCE
    return p


def tire_corde(c, t, al, qui=''):
    """Les bras en haut, il prend, tout son poids descend, puis il laisse remonter."""
    return {**G.sonner(c, t, al), 'pouce.R': POUCE, 'pouce.L': POUCE}


def sursaut(c, t, al, qui=''):
    """La tête d'abord, puis les épaules, un pas de recul du poids, et il reste sur ses gardes avant de revenir."""
    k = lambda a, b, d: G.lisse((t - a) / b) * (1 - G.lisse((t - d) / (1 - d)))
    h, q, m = k(-.001, .16, .55), k(.04, .22, .52), k(.07, .24, .50)
    p = repos(c, 0, al)
    a = {i: np.asarray(p[i]).copy() for i in p if i.split('.')[0] in ('bassin', 'thorax', 'tete')}
    p['tete'] = rot(X, -9 * h) @ rot(Z, -12 * h) @ a['tete']
    p['thorax'] = rot(X, -9 * q) @ rot(Z, 7 * q) @ a['thorax']
    p['bassin'] = rot(X, 5 * q) @ a['bassin']
    p['origine'] = np.asarray(p['origine']) + np.array([.0, .075, -.070]) * q
    c.poser({**p})
    mR, mL = c.T['wrist.R'].copy(), c.T['wrist.L'].copy()
    p['main_vers.R'], p['main_vers.L'] = mR + np.array([.03, -.05, .16]) * m, mL + np.array([-.02, -.24, .34]) * m
    p['coude.R'], p['coude.L'] = (-.8, .7, -.5), (.8, .8, -.5)
    p['doigts.L'] = G.melange(G.REPOS, G.LIBRE, m)
    p['paume.L'] = (G.melange((-.05, -.25, -1), (-.10, -.70, .70), m), G.melange((-1, 0, 0), (-.35, -.80, -.45), m))
    p['ecart.L'] = 7 * m
    return p


def souffle(c, t, al, qui=''):
    """Un genou à terre, penché sur la braise : il prend l'air, puis il souffle longtemps."""
    q = G.lisse(t / .34) if t < .34 else 1 - G.lisse((t - .34) / .66)         # 1 : les poumons pleins
    ch = c.tete['foot.L'][2]
    p = {'bassin': rot(X, 30 - 2 * q), 'thorax': rot(X, 62 - 9 * q), 'tete': rot(X, 40 - 8 * q), 'origine': (0, .16, .56 - c.tete['upperleg01.L'][2] + .010 * q)}
    p['pied_vers.L'], p['pied.L'], p['genou.L'] = (.135, -.20, ch), ((.20, -1, 0), Z), (.42, -1, .5)
    p['pied_vers.R'], p['pied.R'], p['genou.R'] = (-.115, .52, .115), ((-.05, -.42, -.91), (0, -.91, .42)), (-.10, -1, -.6)
    p['orteils.R'] = 38
    p['main_vers.R'], p['coude.R'] = (-.235, -.47, .095), (-1, .3, .3)
    p['paume.R'], p['doigts.R'] = ((.20, -.97, -.10), (.05, -.10, -1)), G.LIBRE * .6
    p['main_vers.L'], p['coude.L'] = (.165, -.29, .555), (1, .2, .2)
    p['paume.L'], p['doigts.L'] = ((-.25, -.80, -.55), (-.10, .50, -.85)), G.REPOS
    return p


def assis(c, t, al, qui=''):
    return G.assis(c, t, al)


LISTE = dict(repos=(repos, 4.0, 1), marche=(marche, 1.0, 1), course=(course, .7, 1), ramasse=(ramasse, 1.2, 0), tourne_manivelle=(tourne_manivelle, 1.5, 1), souffle=(souffle, 2.0, 1), tire_corde=(tire_corde, 1.2, 1), sursaut=(sursaut, .8, 0), assis=(assis, 4.0, 1))


FOULEE = dict(foulee=(.61, .30, 15, 58, .030), talon=(.15, .52), rebond=.015)  # vu de près, le genou se tend et se plie comme celui d'un vrai marcheur


def brancher():
    """Les gestes du jeu en 3D, avec leur durée exacte, dans l'atelier du tissu."""
    G.ALLURE['joueur'].update(FOULEE)
    for n, (f, d, _) in LISTE.items():
        k = 'r_' + n
        G.GESTES[k], G.DUREE[k] = f, d
        G.PLAN['joueur'].append((k, (45,), int(round(d * 15))))
        G.TAILLE['joueur'] = 1.81
    G.GESTES['assis'] = G.assis
    G.AIR['r_marche'], G.AIR['r_course'] = (0, 1.36, 0), (0, 3.57, 0)


def tissu(*noms):
    brancher()
    ancien = G.obstacles
    from isaure_vive import ailleurs

    def obst(v, Ms, geste, avec=()):
        if geste != 'r_assis':
            return ancien(v, Ms, geste, avec)
        r = ancien(v, Ms, 'assis', avec)
        return r
    G.obstacles = obst
    for n in noms or LISTE:
        G.bouger('joueur', 'r_' + n)


# ------------------------------------------------------------------ cuire
def cuire(petit=''):
    import bpy
    import cuisson as K
    v = G.Vivant('joueur')
    Wd = {n: v.D['W:' + n].astype(np.float32) for n in v.O}
    VS = {n: v.D['V:' + n].astype(float) for n in v.O}
    Gg = TR.reunir(v.c.os) @ VERS
    b_ = lambda n: n.split('.')[0]
    cl = lambda *k: [n for n in v.O if b_(n) in k]
    F = {n: [tuple(p.vertices) for p in v.O[n].data.polygons] for n in v.O}
    for n, o in v.O.items():
        o.data.vertices.foreach_set('co', VS[n].astype(np.float32).ravel())
        o.data.update()
        o.parent = None
    bpy.context.view_layer.update()
    m = .5 if petit else 1
    v.O['cape'].data.materials[0].node_tree.nodes['couleur'].outputs[0].default_value = (.046, .078, .092, 1)      # bleu-gris, un peu moins vert
    Wc = Wd['corps'] @ Gg
    main = Wc[:, [NOMS.index(k) for k in NOMS if k.startswith(('hand', 'thumb', 'index', 'fingers'))]].sum(1)
    zc = VS['corps'][:, 2]
    arb = cKDTree(VS['corps'])
    tete = lambda q, n: q[2] > 1.40
    mains = lambda q, n: main[arb.query(q)[1]] > .45
    cote = lambda noms, sg: [n for n in noms if VS[n][:, 0].mean() * sg > 0]
    bottes = cl('chaussure', 'tige', 'chaussure-semelle')
    sacs = [n for n in v.O if b_(n).startswith(('sac', 'couverture'))]
    cordes = [n for n in v.O if b_(n).startswith('corde')]
    lots = [('cape', ['cape'], cl('cape', 'cape-ourlet', 'fermail', 'fermail-lacet'), 2300, None), ('tee', ['tee'], cl('tee', 'tee-ourlet'), 1750, None), ('pantalon', ['pantalon'], cl('pantalon', 'pantalon-ourlet'), 1050, None),
            ('couverture', cl('couverture'), cl('couverture', 'couverture-sangle'), 220, None), ('sac', [n for n in sacs if b_(n) in ('sac', 'sac-rabat', 'sac-poche', 'sac-poche-rabat', 'sac-sangle')], [n for n in sacs if b_(n)[:3] == 'sac'] + [n for n in v.O if b_(n) in ('boucle', 'ardillon') and VS[n][:, 2].mean() > .5], 1000, None),
            ('corde', [n for n in cordes if b_(n) == 'corde'], cordes, 420, None), ('bretelle', cl('bretelle'), cl('bretelle'), 160, None),
            ('tete', ['corps'], ['corps'], 2300, tete), ('mains', ['corps'], ['corps'], 1100, mains), ('oeil', cl('oeil'), cl('oeil'), 240, None)]
    for k, sg in (('G', 1), ('D', -1)):
        lots.append((f'botte-{k}', cote(bottes, sg), cote([n for n in v.O if b_(n) in ('chaussure', 'tige', 'chaussure-semelle', 'chaussure-languette', 'tige-bord', 'sangle', 'tirette', 'couture', 'boucle', 'ardillon', 'lacet') and VS[n][:, 2].mean() < .4], sg), 520, None))
    parts, paires, WL = [], [], []
    for a, b, f, n, g in lots:
        if a == 'corde':                                                       # une corde se redessine : moins de tours, plus gros, jamais en lambeaux
            o = K.reduire(a, [corde(VS[k]) for k in b[::2]], 9999)
        elif a == 'couverture':
            o = K.enveloppe(a, VS[b[0]], n * m)
        else:
            o = K.reduire(a, [(VS[k], F[k]) for k in b], n * m, g)
        if a == 'tee':                                                         # sous la cape, la chemise rentre : elle ne perce plus le drap
            ourler(o)
            glisser(o, VS['cape'], v.c)
        if a == 'bretelle':
            rentrer(o, VS['cape'])
        if a == 'tete':
            tous = {h.name: racine(h) for h in v.tetes}
            K.dit({k: (len(q), q.mean(0).round(3).tolist()) for k, q in tous.items()})
            poils = [q for k, q in tous.items() if any(m_ in k.lower() for m_ in ('sourcil', 'cil', 'barbe', 'poil', 'moustache'))]
            racines = np.concatenate([q for k, q in tous.items() if not any(m_ in k.lower() for m_ in ('sourcil', 'cil', 'barbe', 'poil', 'moustache'))])
            sourcils = np.concatenate([q for k, q in tous.items() if 'sourcil' in k.lower()] or [np.zeros((1, 3))])
            cr = np.clip(1.25 - cKDTree(racines).query(K.pts(o))[0] / .009, 0, 1)
            L = K.pts(o)
            N_ = np.zeros(len(L) * 3, np.float32)
            o.data.vertices.foreach_get('normal', N_)
            o.data.vertices.foreach_set('co', (L + N_.reshape(-1, 3) * .0085 * cr[:, None]).astype(np.float32).ravel())
            o.data.update()
        L = K.pts(o)
        A = np.concatenate([VS[k] for k in b])
        W = np.concatenate([Wd[k] @ Gg for k in b])
        NA = np.concatenate([K.normales(VS[k], F[k]) for k in b])
        WL.append(K.verser(o, A, NA, W))
        if a == 'cape':
            nc = 132
            o.data.uv_layers.new(name='UV')
            lv = np.zeros(len(o.data.loops), int)
            o.data.loops.foreach_get('vertex_index', lv)
            o.data.uv_layers.active.uv.foreach_set('vector', plan(VS['cape'], nc)[cKDTree(VS['cape']).query(L)[1]][lv].astype(np.float32).ravel())
            o['grille'] = True
        parts.append(o)
        paires.append((o, K.reunir([K.fige(v.O[k]) for k in f])))
        K.dit(a, K.triangles(o), 'triangles')
    K.deplier(parts, .005, dict(tee=.75, tete=1.2, mains=1.1, bretelle=.8, corde=.8))
    n = 512 if petit else 1024
    gf = {k: .022 for k in ('botte-G', 'botte-D', 'sac', 'corde', 'cape', 'couverture', 'tete')}
    gf['tee'], gf['couverture'] = .034, .034
    q = 4 if not petit else 2                                                  # cuit deux fois plus grand, puis réduit : pas d'escaliers
    R = dict(c=K.cuire('EMIT', 'c', n * q, paires, 1, .012, gf), n=K.cuire('NORMAL', 'n', n * q, paires, 1, .012, gf), a=K.cuire('AO', 'a', n, paires, 24, .012, gf))
    V, U, W, F_, P = K.souder(list(zip(parts, WL)))
    # les cheveux, peints sur le crâne regonflé, avec des mèches
    f = F_[P[F_[:, 0]] == [o['part'] for o in parts].index('tete')]
    r_ = np.random.default_rng(2)
    w = r_.dirichlet((1, 1, 1), (len(f), 900))
    Q, B = np.einsum('fsk,fka->fsa', w, V[f]).reshape(-1, 3), np.einsum('fsk,fka->fsa', w, U[f]).reshape(-1, 2)
    e = cKDTree(racines).query(Q)[0]
    k = e < .0165
    N_ = R['c'].shape[0]
    h = np.zeros((N_, N_))
    h[np.clip(((1 - B[k, 1]) * N_).astype(int), 0, N_ - 1), np.clip((B[k, 0] * N_).astype(int), 0, N_ - 1)] = 1
    from scipy.ndimage import gaussian_filter
    h = np.clip(gaussian_filter(h, N_ / 700) * 5, 0, 1)[..., None]
    br = gaussian_filter(r_.normal(0, 1, (N_, N_)), (N_ / 90, N_ / 900))[..., None]
    es = cKDTree(sourcils).query(Q)[0]
    hs = np.zeros((N_, N_))
    ks = es < .0040
    np.maximum.at(hs, (np.clip(((1 - B[ks, 1]) * N_).astype(int), 0, N_ - 1), np.clip((B[ks, 0] * N_).astype(int), 0, N_ - 1)), 1 - es[ks] / .0040)
    hs = np.clip(gaussian_filter(hs, N_ / 900) * 3, 0, .85)[..., None]
    R['c'] = R['c'] * (1 - hs) + hs * np.array([.040, .025, .016])
    R['c'] = R['c'] * (1 - h) + h * np.array([.030, .019, .012]) * np.clip(1 + br / br.std() * .35, .3, 2)
    moitie = lambda A: (A[::2, ::2] + A[1::2, ::2] + A[::2, 1::2] + A[1::2, 1::2]) / 4
    for _ in range(int(math.log2(q))):
        R['c'], R['n'] = moitie(R['c']), moitie(R['n'])
    R['n'] = K.redresser(R['n'])
    np.savez(TR.dossier(f'joueur{petit}-cuit.npz'), **R, V=V, U=U, W=W, F=F_, P=P, parts=np.array([o['part'] for o in parts]))
    K.dit('fini', len(F_), 'triangles')


def plan(V, n):
    """Les coordonnées du drap dans son propre plan, en mètres."""
    G2 = V.reshape(-1, n, 3)
    lg = np.r_[0, np.cumsum(np.linalg.norm(np.diff(G2, axis=0), axis=2).mean(1))]
    la = np.median(np.linalg.norm(np.diff(G2, axis=1), axis=2)[len(G2) // 2:].sum(1))
    i = np.arange(len(V))
    return np.c_[(i % n) / (n - 1) * la, lg[i // n]]


def racine(h):
    P = np.zeros(len(h.data.points) * 3, np.float32)
    h.data.attributes['position'].data.foreach_get('vector', P)
    i = np.array([k.first_point_index for k in h.data.curves])
    return P.reshape(-1, 3)[i][::3]


def ourler(o, tours=14):
    """Les bords rognés par l'allègement redeviennent des ourlets : chaque point du bord se cale entre ses voisins, et les pointes rentrent."""
    import cuisson as K
    e = {}
    for p in o.data.polygons:
        q = list(p.vertices)
        for a, b in zip(q, q[1:] + q[:1]):
            e[tuple(sorted((a, b)))] = e.get(tuple(sorted((a, b))), 0) + 1
    e = np.array([k for k, n in e.items() if n == 1])
    X_ = K.pts(o)
    X_ = X_.astype(float)
    N1 = np.bincount(e.ravel(), minlength=len(X_))
    ok = N1 == 2
    for t in range(tours):
        S = np.zeros_like(X_)
        np.add.at(S, e[:, 0], X_[e[:, 1]])
        np.add.at(S, e[:, 1], X_[e[:, 0]])
        g = .5 if t % 2 == 0 else -.47                                         # lisser puis regonfler : le poignet ne se resserre pas
        X_[ok] += g * (S[ok] / 2 - X_[ok])
    o.data.vertices.foreach_set('co', X_.astype(np.float32).ravel())
    o.data.update()


def corde(V, tour=8, n=26, cotes=5, gros=1.7):
    A = V.reshape(-1, tour, 3)
    A = A[np.linspace(0, len(A) - 1, n + 1).astype(int)]
    ce = A.mean(1, keepdims=True)
    A = (ce + (A - ce) * gros)[:, np.linspace(0, tour, cotes + 1)[:-1].round().astype(int)]
    F = [(i * cotes + j, i * cotes + (j + 1) % cotes, (i + 1) * cotes + (j + 1) % cotes, (i + 1) * cotes + j) for i in range(n) for j in range(cotes)]
    return A.reshape(-1, 3), F


def glisser(o, C, c, jeu=.020):
    import cuisson as K
    L = K.pts(o)
    N_ = np.zeros(len(L) * 3, np.float32)
    o.data.vertices.foreach_get('normal', N_)
    N_ = N_.reshape(-1, 3)
    d, j = cKDTree(C).query(L, 6)
    u = C[j].mean(1) - L
    k = np.clip((.075 - d[:, 0]) / .03, 0, 1) * ((u * N_).sum(1) > 0) * np.clip((L[:, 2] - .95) / .08, 0, 1)
    o.data.vertices.foreach_set('co', (L - N_ * (jeu * k)[:, None]).astype(np.float32).ravel())
    o.data.update()


def propre(d, tee):
    """Efface la couleur de peau cuite par erreur sur la chemise ; rend un endroit de toile claire et unie, pour le bord de l'encolure."""
    from PIL import Image, ImageDraw
    from scipy.ndimage import binary_erosion, uniform_filter
    n = len(d['c'])
    m = Image.new('1', (n, n))
    g = ImageDraw.Draw(m)
    for t in d['F'][d['P'][d['F'][:, 0]] == tee]:
        g.polygon([(u * n, (1 - v) * n) for u, v in d['U'][t].tolist()], fill=1, outline=1)
    m = np.asarray(m)
    c = d['c'].astype(np.float32)
    q = np.median(c[m], 0)
    r = c[..., 0] / (c[..., 2] + 1e-4)
    x = m & (r > q[0] / q[2] * 1.35)
    from scipy.ndimage import binary_dilation
    x = binary_dilation(x, iterations=2) & m
    c[x] = q
    # un lin épais : la trame, des fils plus gros, une couleur moins blanche que la neige
    from scipy.ndimage import gaussian_filter
    al = np.random.default_rng(5)
    bruit = lambda e: (lambda w: w / w.std())(gaussian_filter(al.normal(0, 1, (n, n)), e, mode='wrap'))
    yy, xx = np.mgrid[0:n, 0:n]
    trame = .5 * np.sin(xx * 2.1) + .5 * np.sin(yy * 2.1) + .6 * bruit(1.1) + .5 * bruit((.8, 5)) + .5 * bruit((5, .8))
    c[m] = (c * np.array([.80, .775, .72]) * (1 + .075 * trame + .055 * bruit(n / 90))[..., None])[m]
    gy, gx = np.gradient(trame)
    v = d['n'].astype(np.float32) * 2 - 1
    v[..., 0] -= .10 * gx
    v[..., 1] += .10 * gy
    v /= np.maximum(np.linalg.norm(v, axis=2, keepdims=True), 1e-6)
    d['n'] = np.where(m[..., None], v * .5 + .5, d['n']).astype(np.float32)
    d['c'] = c
    cl = np.where(m, c.mean(2) * d['a'][..., 0], 0)
    but = np.quantile(cl[m], .62)
    cl = np.where(binary_erosion(m, iterations=14), uniform_filter(np.abs(cl - but), 25), 9)
    y, x_ = np.unravel_index(cl.argmin(), cl.shape)
    print('chemise :', int(x.sum()), 'points couleur peau effacés ; toile unie en', x_, y)
    return np.array([(x_ + .5) / n, 1 - (y + .5) / n])


def encolure(V, U, W, F, P, clair, tee, tete, bretelle, n=30):
    """La peau perçait la chemise au ras du cou : le tissu passe par-dessus, et un vrai bord d'encolure le termine."""
    f = F[P[F[:, 0]] == tete]
    peau, Np = V[f].mean(1), np.cross(V[f[:, 1]] - V[f[:, 0]], V[f[:, 2]] - V[f[:, 0]])
    Np /= np.linalg.norm(Np, axis=1, keepdims=True) + 1e-12
    ar = cKDTree(peau)

    def dehors(X, jeu):
        e, j = ar.query(X, 4)
        h = np.einsum('vka,vka->vk', X[:, None] - peau[j], Np[j]).mean(1)
        return X + Np[j].mean(1) * (np.clip(jeu - h, 0, .02) * (e[:, 0] < .035))[:, None]
    k = np.flatnonzero((P == tee) & (V[:, 2] > 1.30))
    V[k] = dehors(V[k], .006)
    q = np.flatnonzero(P == tee)                                               # sous la bretelle, la toile s'écrase au lieu de la traverser
    N_ = TR.normales(V, F)[q]
    B = V[F[P[F[:, 0]] == bretelle]].mean(1)
    w = np.clip((.050 - cKDTree(B).query(V[q])[0]) / .025, 0, 1) * np.clip((V[q, 2] - 1.02) / .05, 0, 1)
    V[q] -= N_ * (.012 * w)[:, None]
    _, a, inv = np.unique(np.round(V * 1e5).astype(int), axis=0, return_index=True, return_inverse=True)
    inv = inv.ravel()
    f = inv[F[P[F[:, 0]] == tee]]
    e = {(x, y) for x, y in np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]).tolist()}
    b = np.unique([x for x, y in e if (y, x) not in e and V[a[x], 2] > 1.38])
    B = V[a[b]]
    ce = B.mean(0)
    t = np.arctan2(B[:, 1] - ce[1], B[:, 0] - ce[0])
    A = lambda t: np.stack([np.ones_like(t), np.cos(t), np.sin(t), np.cos(2 * t), np.sin(2 * t), np.cos(3 * t), np.sin(3 * t)], 1)
    q = np.linalg.solve(A(t).T @ A(t) + np.eye(7) * .02, A(t).T @ (B - ce))
    x = np.arange(n) / n * TAU
    L = dehors(A(x) @ q + ce, .007)
    for _ in range(3):
        L = L * .5 + (np.roll(L, 1, 0) + np.roll(L, -1, 0)) * .25
    q = np.flatnonzero((P == tete) & (V[:, 2] < L[:, 2].max()))               # la peau cachée recule sous la toile
    i = cKDTree(L[:, :2]).query(V[q, :2])[1]
    V[q] -= TR.normales(V, F)[q] * (.014 * np.clip((L[i, 2] - .004 - V[q, 2]) / .012, 0, 1))[:, None]
    d_ = L - L.mean(0)
    d_[:, 2] = 0
    d_ /= np.linalg.norm(d_, axis=1, keepdims=True)
    tours = [L + d_ * r + [0, 0, z] for r, z in ((.013, -.016), (.0075, -.004), (.0035, .006), (-.004, .009), (-.006, .000))]
    m = len(tours)
    R = np.concatenate(tours)
    j = k[cKDTree(V[k]).query(R, 3)[1]]
    Uc = clair + np.c_[np.tile(np.sin(x) * .010, m), np.repeat(np.arange(m) * .0025, n)]
    f2 = []
    for r in range(m - 1):
        for i in range(n):
            if max(d_[i, 1], d_[(i + 1) % n, 1]) > .30:                        # la nuque est sous la capuche : un col y percerait le drap
                continue
            p, s_ = r * n + i, r * n + (i + 1) % n
            f2 += [(p, s_ + n, s_), (p, p + n, s_ + n)]
    print('encolure :', len(b), 'points de bord,', len(f2), 'triangles')
    return np.concatenate([V, R]), np.concatenate([U, Uc.astype(U.dtype)]), np.concatenate([W, W[j].mean(1)]), np.concatenate([F, np.array(f2) + len(V)]), np.r_[P, np.full(len(R), tee)]


def rentrer(o, C, jeu=.016):
    """Une sangle mince s'éloigne du drap d'un bloc : ses deux faces gardent leur écart."""
    import cuisson as K
    L = K.pts(o).astype(float)
    d, j = cKDTree(C).query(L, 8)
    u = L - C[j].mean(1)
    u /= np.linalg.norm(u, axis=1, keepdims=True) + 1e-9
    k = np.clip((.050 - d[:, 0]) / .03, 0, 1) * np.clip((L[:, 2] - 1.15) / .08, 0, 1)
    m = u * (jeu * k)[:, None]
    q = cKDTree(L).query(L, min(24, len(L)))[1]
    m = m[q].mean(1)
    o.data.vertices.foreach_set('co', (L + m).astype(np.float32).ravel())
    o.data.update()


# ------------------------------------------------------------------ gestes
def poignets(V, U, W, F, P, clair, tee, mains, TB, n=16):
    """Les manches étaient coupées net : elles se froncent dans un vrai poignet cousu."""
    import isaure_finition as Fi
    th = np.linspace(0, TAU, n + 1)[:-1]
    V, F = V.copy(), F.copy()
    AV, AU, AW, AF, AP = [V], [U], [W], [], [P]
    b_, oter = len(V), np.zeros(len(F), bool)
    for k in 'LR':
        av = [i for i, q in enumerate(NOMS) if q.startswith('forearm') and q.endswith(k)]
        ma = [i for i, q in enumerate(NOMS) if q.endswith(k) and q.split('_')[0] in ('hand', 'thumb', 'fingers', 'index', 'ring', 'pinky')]
        b, co = TB[NOMS.index(f'hand_{k}')], TB[NOMS.index(f'forearm_{k}')]
        u, lg = b - co, np.linalg.norm(b - co)
        u = u / lg
        x = np.cross(u, [0, 1., 0]); x /= np.linalg.norm(x)
        y = np.cross(u, x)
        main = V[(P == mains) & (W[:, av + ma].sum(1) > .5)]
        bras = V[(P == tee) & (W[:, av + ma].sum(1) > .5)]
        r1 = np.clip(Fi.rayon(main, co, u, x, y, th, lg * .97, .015, .85, .026), .022, .032)
        r0 = np.clip(Fi.rayon(bras, co, u, x, y, th, lg * .80, .020, .6, .045), r1 + .006, r1 + .018)
        o = np.ones(n)
        w = np.zeros(W.shape[1], np.float32)
        w[av[-1]] = 1
        v, f, _, _ = Fi.bande(co, u, x, y, th, [(r0 - .008, o * lg * .66), (r0 - .004, o * lg * .79), (r0 + .0045, o * lg * .80), (r1 + .0085, o * lg * .89), (r1 + .0080, o * lg * 1.0), (r1 + .0060, o * (lg * 1.0 + .002)), (r1 + .0010, o * lg * .97)], (0, 0, 1, 1), lambda q: None, None)
        m = len(v) // (n + 1)
        uv = clair + np.c_[np.tile(np.sin(np.r_[th, TAU]) * .010, m), np.repeat(np.arange(m) * .0025, n + 1)]
        ce = V[F].mean(1)
        oter |= (P[F[:, 0]] == tee) & (W[F].mean(1)[:, av + ma].sum(1) > .4) & (((V[F] - co) @ u).max(1) > lg * .87)
        s = np.flatnonzero((P == tee) & (W[:, av + ma].sum(1) > .5) & ((V - co) @ u > lg * .72))
        q = V[s] - co
        h = q @ u
        ra = q - h[:, None] * u
        R = np.linalg.norm(ra, axis=1)
        but = np.interp(np.arctan2(q @ y, q @ x) % TAU, np.r_[th, TAU], np.r_[r0, r0[:1]]) - .003
        V[s] = co + h[:, None] * u + ra / R[:, None] * np.minimum(R, but + .03 * Fi.lisse(lg * .79, lg * .72, h))[:, None]
        AV.append(v); AU.append(uv.astype(U.dtype)); AW.append(np.tile(w, (len(v), 1))); AF.append(f + b_); AP.append(np.full(len(v), tee))
        b_ += len(v)
        print('poignet', k, 'main', r1.mean().round(3), 'manche', r0.mean().round(3), 'avant-bras', round(float(lg), 3))
    AV[0] = V
    print('poignets :', int(oter.sum()), 'triangles déchiquetés retirés,', sum(map(len, AF)), 'cousus')
    return np.concatenate(AV), np.concatenate(AU), np.concatenate(AW), np.concatenate([F[~oter], *AF]), np.concatenate(AP)


def gestes(sortie=None, petit=''):
    import cuisson as K
    from glb import Glb
    from isaure_vive import ailleurs
    brancher()
    v = G.Vivant('joueur', False)
    d = dict(np.load(TR.dossier(f'joueur{petit}-cuit.npz')))
    ech, sol = v.c.ech * 1.75 / 1.81, v.sol                                    # 1,75 m du sol à la capuche
    V0 = v.liens['cape'][0]
    Wb = v.liens['cape'][1]
    tenu = np.clip(v.D['T:cape'].astype(float), 0, 1)
    tenu = np.maximum(tenu, np.clip((V0[:, 2] - 1.30) / .10, 0, 1))
    uv = plan(V0, 132)
    lb, lh = uv[:, 0].max(), uv[:, 1]
    bas = V0[:, 2] < 1.28
    h0, h1 = lh[bas].min(), lh.max()
    centres = np.array([(lb * (i + .5) / 4, h0 + (h1 - h0) * q) for q in (.10, .50, .92) for i in range(4)])
    clips, films, bases = {}, [], []
    for n, (f, duree, boucle) in LISTE.items():
        fi = G.dossier(f'joueur-r_{n}.npz')
        ni = int(round(duree * 30))
        s_ = dict(np.load(fi))['cape'] if os.path.exists(fi) else None
        L, T_, B, Q = [], [], [], []
        for i in range(ni + 1):
            t = i / ni
            M = v.matrices('r_' + n, t if (i < ni or not boucle) else 0.)
            l, p = TR.etat(v.c)
            L.append(l[PRIS]); T_.append(p[PRIS] - [0, 0, sol])
            b = G.suivre(V0, Wb, ailleurs(M, v.M0))
            B.append(b)
            if s_ is None:
                Q.append(b)
            else:
                x = (t % 1) * len(s_)
                j = int(x) % len(s_)
                Q.append(s_[j] * (1 - x % 1) + s_[(j + 1) % len(s_)] * (x % 1))
        clips[n] = np.array(L), np.array(T_), (sum(map(len, films)), ni + 1), s_ is not None
        films.append(np.array(Q)); bases.append(np.array(B))
        print(n, ni + 1, 'images', 'tissu' if s_ is not None else 'SANS TISSU', flush=True)
    films, bases = np.concatenate(films), np.concatenate(bases)
    r = np.arange(0, len(V0), 3)
    H, p0, R, P_ = K.os_du_drap(V0[r], films[:, r], bases[:, r], tenu[r], centres, uv[r])
    ncape = len(centres)
    noms = NOMS + [f'cape_{i + 1}' for i in range(ncape)]
    ch = NOMS.index('chest')
    par = PARENTS + [ch if i < 4 else len(NOMS) + i - 4 for i in range(ncape)]
    v.c.poser(G.droit(v.c))
    LB, TB = TR.etat(v.c)
    LB, TB = np.concatenate([LB[PRIS], np.tile(np.eye(3), (ncape, 1, 1))]), np.concatenate([TB[PRIS], p0])
    # maillage
    V, U, W, F_, P = (d[k] for k in 'VUWFP')
    clair, qui = propre(d, list(d['parts']).index('tee')), list(d['parts']).index
    V, U, W, F_, P = poignets(V.astype(float), U, W, F_, P, clair, qui('tee'), qui('mains'), TB)
    V, U, W, F_, P = encolure(V, U, W, F_, P, clair, *(list(d['parts']).index(q) for q in ('tee', 'tete', 'bretelle')))
    W = np.c_[W, np.zeros((len(W), ncape), np.float32)]
    k = np.flatnonzero(P == list(d['parts']).index('cape'))
    e, j = cKDTree(V0[r]).query(V[k], 3)
    w = 1 / (e + 1e-4) ** 2
    w /= w.sum(1, keepdims=True)
    Hk, tk = np.einsum('vk,vkj->vj', w, H[j]), (w * tenu[r][j]).sum(1)
    W[k, :len(NOMS)] *= tk[:, None]
    W[k, len(NOMS):] = Hk
    J, Wq = TR.quatre(W)
    n = len(d['c'])
    from PIL import Image
    gr = lambda a, m: np.stack([np.asarray(Image.fromarray(a[..., i]).resize((m, m), 4 if m < len(a) else 3)) for i in range(a.shape[-1])], -1)
    m = n
    c = gr(d['c'].astype(np.float32), m)
    nn = gr(d['n'].astype(np.float32), m) * 2 - 1
    nn = nn / np.maximum(np.linalg.norm(nn, axis=2, keepdims=True), 1e-6) * .5 + .5
    a = gr(d['a'][..., :1].astype(np.float32), m)
    col = TR.srgb(c * (.34 + .66 * np.clip(a * 1.15, 0, 1)))
    g = Glb()
    s = np.array([0, 0, sol])
    g.squelette(noms, par, LB, (TB - s) * ech)
    mt = g.matiere('joueur', g.image(TR.webp(col, 90), nom='joueur-couleur'), g.image(TR.webp(nn, 92), nom='joueur-relief'), rug=.90, double=True)
    g.maillage('joueur', (V - s) * ech, TR.normales(V, F_), np.c_[U[:, 0], 1 - U[:, 1]], F_, J, Wq, mt)
    g.vide('prise_R', 'hand_R', np.array([.012, -.085, -.030]))
    g.vide('prise_L', 'hand_L', np.array([-.012, -.085, -.030]))
    for n, (L, T_, (i0, ni), _) in clips.items():
        g.geste(n, np.concatenate([L, R[i0:i0 + ni]], 1), np.concatenate([T_, P_[i0:i0 + ni]], 1) * ech)
    f = sortie or os.path.join(TR.SORTIE, 'joueur.glb')
    print(f, g.ecrire(f), 'octets,', len(F_), 'triangles,', len(noms), 'os')


if __name__ == '__main__':
    a = sys.argv[1:]
    if a[0] == 'tissu':
        tissu(*a[1:])
    else:
        dict(cuire=cuire, gestes=gestes)[a[0]](*[k for k in a[1:]])
