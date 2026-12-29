"""Le Grand Héron pour le jeu en 3D : l'Effacé de heron.py, refait léger. Ses plumes fines sont cuites dans une texture ; celles qui se détachent restent de vraies plumes.

usage : heron_reel.py cuire            les textures ($ATLAS_TRAVAIL/3d/heron-cuit.npz)
        heron_reel.py gestes [sortie]  le fichier .glb
"""
import math
import os
import sys

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [ICI]
import numpy as np
from scipy.ndimage import gaussian_filter

import temps_reel as TR
import heron_tete as HT

TAU = math.tau
HAUT = 5.2
# places dans la texture : (u0, v0, u1, v1), v vers le haut
Z_CORPS, Z_COU, Z_TETE = (.005, .445, .55, .995), (.56, .445, .775, .995), (.785, .625, .995, .995)
Z_PATTE, Z_DOIGT, Z_PLUME, Z_NU = (.005, .005, .30, .435), (.31, .005, .47, .435), (.48, .005, .995, .435), (.785, .455, .995, .615)
CORPS_N, COU_N, TETE_N = (26, 18), (30, 10), (26, 12)


def carre(z, u, v):
    return np.stack([z[0] + (z[2] - z[0]) * u, z[1] + (z[3] - z[1]) * v], -1)


def tube(n, m):
    """Une grille fermée, avec sa couture de texture : (faces en triangles)."""
    i, j = np.meshgrid(np.arange(n - 1), np.arange(m), indexing='ij')
    i, j = i.ravel(), j.ravel()
    a, b, c, d = i * (m + 1) + j, i * (m + 1) + j + 1, (i + 1) * (m + 1) + j + 1, (i + 1) * (m + 1) + j
    return np.concatenate([np.stack([a, b, c], 1), np.stack([a, c, d], 1)])


def grille(n, m):
    u, v = np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, m + 1), indexing='ij')
    return u.ravel(), v.ravel()


# ------------------------------------------------------------------ formes simples, dans la posture de repos
def formes(o):
    """o : le Heron de heron.py. Rend {pièce: (V, UV, F)} dans le repère de la bête entière."""
    import heron as H
    from plumes import courbe, reperes, tuyau
    M = o.M
    O, Rb = np.array([0, 0, M['corps']]), H.Rx(M['tangage'])
    P = {}
    u, v = grille(*CORPS_N)
    y, a = np.interp(u, np.linspace(0, 1, 9), [-.182, -.170, -.140, -.09, -.03, .04, .11, .18, .243]), v * TAU - math.pi / 2
    g = .012 + .014 * np.abs(np.cos(a)) ** 2 * np.clip((y + .15) / .05, 0, 1) * np.clip((.20 - y) / .08, 0, 1)
    g = g * np.clip((y + .186) / .03, .1, 1) * np.clip((.250 - y) / .05, .1, 1)
    B, _ = H.corps_p(y, a)
    B2, N = H.corps_p(y, a, 0)
    B = B + N * g[:, None] * [1, 0, 1]
    P['corps'] = B @ Rb.T + O, carre(Z_CORPS, u, v), tube(*CORPS_N)
    # cou
    K = np.array([[0, y_, z_] for y_, z_ in M['cou']]) + O
    C = courbe(K, COU_N[0])
    Te, U, Nn = reperes(C)
    u, v = grille(*COU_N)
    i = np.arange(len(u)) // (COU_N[1] + 1)
    r = (np.interp(u, o.tc, o.rc) * 1.22 + .0035) * np.interp(u, [.50, .84, .945, .965, 1], [1, .93, .885, .80, .74])      # le haut du cou s'affine jusqu'à la nuque
    a = v * TAU
    plonge = np.clip(1 - u / .13, 0, 1)[:, None] ** 1.6 * [0, .030, -.062]       # la base du cou rentre sous les plumes du dos
    P['cou'] = C[i] + plonge + (U[i] * np.cos(a)[:, None] + Nn[i] * np.sin(a)[:, None]) * r[:, None], carre(Z_COU, v, u), tube(*COU_N)
    # tête
    T0 = o.V_tete.reshape(64, 24, 3)
    k = np.linspace(0, 63, TETE_N[0]).round().astype(int)
    a = np.arange(TETE_N[1] + 1) * 2 % 24
    V = T0[k][:, a].copy()
    ax = V[:, :-1].mean(1, keepdims=True)
    gros = np.interp(V[..., 1], [-.04, -.02, .02], [1, 1.10, 1.16])
    V = ax + (V - ax) * gros[..., None]
    u, v = grille(*TETE_N)
    Rt = H.Rx(M['tete'])
    HH = C[-1] + Rt @ np.array([0, -.020, .006])
    P['tete'] = V.reshape(-1, 3) @ Rt.T + HH, carre(Z_TETE, v, u), tube(*TETE_N)
    P['_'] = dict(gorge=math.pi / 2 * (1 if Nn[0, 1] < 0 else -1), C=C, H=HH, Rt=Rt, O=O, Rb=Rb, V=V)
    return P


def cuire(petit=''):
    import bpy
    import cuisson as K
    import heron as H
    bpy.ops.wm.read_factory_settings(use_empty=True)
    o = H.Heron(H.EFFACE)
    o.repos(temps=None)
    bpy.context.view_layer.update()
    P = formes(o)
    fins = dict(corps=[o.corps.o, o.pat[-1][1].o, o.pat[1][1].o], cou=[o.cou.o, o.ame.o], tete=[o.tete.o, o.pt.o])
    paires = []
    for n in ('corps', 'cou', 'tete'):
        V, U, F = P[n]
        me = bpy.data.meshes.new(n)
        me.from_pydata(V.tolist(), [], F.tolist())
        ob = bpy.data.objects.new(n + '-leger', me)
        bpy.context.scene.collection.objects.link(ob)
        lv = np.zeros(len(me.loops), int)
        me.loops.foreach_get('vertex_index', lv)
        me.uv_layers.new(name='UV').uv.foreach_set('vector', U[lv].astype(np.float32).ravel())
        N = TR.normales(V, F)
        me.shade_smooth()
        me.normals_split_custom_set_from_vertices(N.tolist())
        ob['part'] = n
        paires.append((ob, fins[n]))
        K.dit(n, len(F), 'triangles, normale vers le dehors', round(float(((N * (V - V.mean(0))).sum(1) > 0).mean()), 2))
    n = 1024 if petit else 2048
    g = dict(corps=.030, cou=.018, tete=.008)
    moitie = lambda A: (A[::2, ::2] + A[1::2, ::2] + A[::2, 1::2] + A[1::2, 1::2]) / 4
    R = dict(c=K.cuire('EMIT', 'c', n * 2, paires, 1, gonfles=g))
    touche = R['c'].max(2) > 1e-5
    R['plein'] = moitie(touche[..., None].astype(np.float32))
    R['c'] = moitie(R['c'])
    R['n'], R['a'] = moitie(K.cuire('NORMAL', 'n', n * 2, paires, 1, gonfles=g)), K.cuire('AO', 'a', n, paires, 16, gonfles=g)
    np.savez(TR.dossier(f'heron{petit}-cuit.npz'), **R)
    K.dit('fini')


# ------------------------------------------------------------------ textures dessinées
def relief(h, force):
    gy, gx = np.gradient(h)
    N = np.dstack([-gx * force, gy * force, np.ones_like(h)])
    return N / np.linalg.norm(N, axis=2, keepdims=True) * .5 + .5


def ecailles(h, w, rangs, graine, grain=.5):
    """La peau d'une patte d'échassier : de larges plaques devant, de petites écailles sur les côtés."""
    r = np.random.default_rng(graine)
    y, x = np.mgrid[0:1:h * 1j, 0:1:w * 1j]
    b = np.cumsum(r.uniform(.6, 1.4, rangs + 1))
    b = b / b[-1]
    ec = np.searchsorted(b, y + .010 * np.sin(x * TAU * 3))
    b0, b1 = np.r_[0, b][np.clip(ec, 0, rangs)], b[np.clip(ec, 0, rangs)]
    q = np.clip((y - b0) / np.maximum(b1 - b0, 1e-6), 0, 1)
    plaque = np.clip(np.minimum(q, 1 - q) * 9, 0, 1) ** .5 * (.75 + .25 * q)
    n = int(rangs * 1.6)
    yy, xx = y * n, x * 14
    xx = xx + .5 * (np.floor(yy) % 2)
    petit = np.clip(1.15 - 1.9 * np.hypot((xx % 1) - .5, (yy % 1) - .5), 0, 1) ** .6
    dev = np.clip(1.6 - np.abs(((x - .75 + .5) % 1) - .5) * 7, 0, 1)
    e = plaque * dev + petit * .8 * (1 - dev)
    t = r.uniform(.7, 1.3, rangs + 2)[ec] * dev + (1 - dev)
    return e + gaussian_filter(r.normal(0, 1, (h, w)), 2) * grain * .4, t


def plumes_peintes(h, w):
    """Trois plumes : une large et effrangée, une étroite, un filament. Rend (gris, relief, transparence)."""
    from PIL import Image, ImageDraw
    r = np.random.default_rng(5)
    g = 2
    A, L = Image.new('L', (w * g, h * g), 0), Image.new('L', (w * g, h * g), 128)
    da, dl = ImageDraw.Draw(A), ImageDraw.Draw(L)
    for k, (x0, x1, demi, trou) in enumerate(((0, .5, .46, .10), (.5, .80, .40, .22), (.80, 1., .22, .40))):
        cx, l = (x0 + x1) / 2 * w * g, (x1 - x0) * w * g
        nb = 330 if k == 0 else 260
        for sg in (-1, 1):
            saute = 0
            for i in range(nb):
                t = (i + r.uniform(-.4, .4)) / nb
                if saute:
                    saute -= 1
                    continue
                if r.random() < trou * .14:                                    # des barbes manquent, par paquets
                    saute = int(r.integers(3, 16))
                lg = l * demi * (math.sin(math.pi * min(1, max(0, t * .90 + .06)) ** .72) ** .6) * r.uniform(.74, 1.05)
                y0 = t * h * g * .93
                mont = lg * r.uniform(.75, 1.15)
                q = np.linspace(0, 1, 7)
                P = [(cx + sg * lg * a, y0 + mont * a ** 1.5) for a in q]
                v = int(np.clip(r.normal(128, 26), 40, 230))
                for a in range(6):
                    da.line([P[a], P[a + 1]], fill=255, width=4 if a < 3 else 3)
                    dl.line([P[a], P[a + 1]], fill=v, width=4 if a < 3 else 3)
        coeur = l * (.075, .13, .20)[k]                                        # le cœur de la plume, plein : de loin, c'est lui qu'on voit, pas le bord du ruban
        da.polygon([(cx - coeur * .5, 0), (cx - coeur, h * g * .35), (cx - coeur * .7, h * g * .7), (cx, h * g * .95), (cx + coeur * .7, h * g * .7), (cx + coeur, h * g * .35), (cx + coeur * .5, 0)], fill=255)
        da.line([(cx, 0), (cx, h * g * .93)], fill=255, width=7 if k < 2 else 5)
        dl.line([(cx, 0), (cx, h * g * .93)], fill=205, width=6 if k < 2 else 4)
        for x in (x0 * w * g, x1 * w * g):                                     # une marge vide : les petites tailles de l'image ne mélangent rien
            da.rectangle([x - .035 * l, 0, x + .035 * l, h * g], fill=0)
    da.rectangle([0, h * g * .965, w * g, h * g], fill=0)
    f = lambda I: np.asarray(I.resize((w, h), 1), float) / 255
    return f(L) * 2, f(A)


def peindre(d, Cl, gorge):
    n = len(d['c'])
    c, nor, al = d['c'].astype(float).copy(), d['n'].astype(float).copy(), np.ones((n, n))
    ao = np.clip(TR.grandir(d['a'], n) if len(d['a']) != n else d['a'][..., :1], 0, 1)
    px = lambda z: (slice(int((1 - z[3]) * n), int((1 - z[1]) * n)), slice(int(z[0] * n), int(z[2] * n)))
    rug = np.full((n, n), .74)
    # la cuisson a touché les plumes par-dessous : on retourne le relief, et l'ombre se tire du creux entre les plumes
    env = nor[..., 2:] < .5
    nor = np.where(env, 1 - nor, nor)
    nor = np.stack([gaussian_filter(nor[..., i], n / 1400) for i in range(3)], -1)
    nor = .5 + (nor - .5) * [.75, .75, 1]
    lum = np.log(c.mean(2) + .01)
    creux = np.clip(1 + .55 * (gaussian_filter(lum, n / 1600) - gaussian_filter(lum, n / 220)), .35, 1.25)
    ao = np.where(env, creux[..., None] * .78, .30 + .70 * np.clip(ao * 1.2, 0, 1))
    c = c * ao
    s = px(Z_CORPS)
    c[s] *= .60
    m = gaussian_filter(d['plein'][..., 0].astype(float), n / 900)
    s = px(Z_CORPS)
    al[s] = np.clip((m[s] - .30) / .25, 0, 1)                                  # le flanc de l'Effacé est ouvert : là où la plume manque, on voit au travers
    for z in (Z_CORPS, Z_COU):                                         # une plume mouillée : plus sombre, collée par endroits
        s = px(z)
        h, w = c[s].shape[:2]
        mou = gaussian_filter(np.random.default_rng(3).normal(0, 1, (h, w)), (n / 60, n / 110))
        mou = np.clip(.5 + mou / mou.std() * .35, 0, 1)
        c[s] *= (.62 + .38 * mou)[..., None]
        rug[s] = .50 + .34 * mou
        vide_ = m[s] < .35
        if z is not Z_CORPS:
            c[s][vide_] = (.020, .022, .024)
            nor[s][vide_] = (.5, .5, 1)
    s = px(Z_TETE)
    c[s], nor[s], rug[s] = HT.peindre(Cl, *c[s].shape[:2], relief)
    s = px(Z_COU)
    c[s], nor[s], rug[s] = HT.peindre_cou(*c[s].shape[:2], gorge, relief)
    for z, rangs, gr in ((Z_PATTE, 44, 8), (Z_DOIGT, 30, 9)):
        s = px(z)
        h, w = c[s].shape[:2]
        e, t = ecailles(h, w, rangs, gr)
        c[s] = np.array([.058, .060, .056]) * (.35 + .75 * np.clip(e, 0, 1.2) * t)[..., None]
        nor[s] = relief(gaussian_filter(e, 1.0), 2.4)
        rug[s] = .34 + .30 * (1 - np.clip(e, 0, 1))
    s = px(Z_PLUME)
    h, w = c[s].shape[:2]
    g, a = plumes_peintes(h, w)
    c[s] = np.clip(.62 * g, 0, 1)[..., None]
    al[px((Z_PLUME[0] - .009, -.01, 1.01, Z_PLUME[3] + .012))] = 0             # rien d'opaque autour des plumes
    al[s] = a
    nor[s] = relief(gaussian_filter(g, 1), .9)
    rug[s] = .62
    s = px(Z_NU)
    h, w = c[s].shape[:2]
    b = gaussian_filter(np.random.default_rng(8).normal(0, 1, (h, w)), (n / 700, n / 80))
    c[s] = (.62 * np.clip(1 + b / b.std() * .3, .3, 1.7))[..., None]
    nor[s] = relief(b / b.std(), .8)
    gris = c.mean(2, keepdims=True)
    c = gris + (c - gris) * .35                                                # presque sans couleur
    return np.dstack([TR.srgb(c), al]), nor, np.dstack([np.ones((n, n)), rug, np.zeros((n, n))])


# ------------------------------------------------------------------ squelette et postures
NOMS = ['root', 'hips', 'spine'] + [f'neck_{i}' for i in range(1, 7)] + ['head', 'jaw', 'eye_L', 'eye_R', 'tail']
PAR = {'root': None, 'hips': 'root', 'spine': 'hips', 'neck_1': 'spine', **{f'neck_{i}': f'neck_{i - 1}' for i in range(2, 7)}, 'head': 'neck_6', 'jaw': 'head', 'eye_L': 'head', 'eye_R': 'head', 'tail': 'hips'}
for c_ in 'LR':
    for n_, p_ in ((f'thigh_{c_}', 'hips'), (f'shin_{c_}', f'thigh_{c_}'), (f'foot_{c_}', f'shin_{c_}'), (f'toes_{c_}', f'foot_{c_}'), (f'wing_1_{c_}', 'spine'), (f'wing_2_{c_}', f'wing_1_{c_}'), (f'wing_3_{c_}', f'wing_2_{c_}')):
        NOMS.append(n_)
        PAR[n_] = p_
PARENTS = [None if PAR[n] is None else NOMS.index(PAR[n]) for n in NOMS]
COTE = {'L': 1, 'R': -1}
# l'aile ouverte, dans le repère du corps : épaule, coude, poignet, bout
AILE = np.array([(.045, -.105, .030), (.205, -.035, .055), (.465, -.115, .060), (.690, -.045, .050)])


def unit(a):
    return a / (np.linalg.norm(a) + 1e-12)


def repere(u, p):
    u = unit(u)
    p = unit(p - u * (p @ u))
    return np.stack([u, p, np.cross(u, p)], 1)


def rotation(a, b, k=1.):
    """La plus petite rotation qui mène a sur b."""
    a, b = unit(a), unit(b)
    v, c = np.cross(a, b), float(np.clip(a @ b, -1, 1))
    s = np.linalg.norm(v)
    if s < 1e-9:
        return np.eye(3)
    v, t = v / s, math.atan2(s, c) * k
    X = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    return np.eye(3) + math.sin(t) * X + (1 - math.cos(t)) * X @ X


class Bete:
    """La même façon de se poser que Heron.poser, rendue en os."""

    def __init__(s):
        import heron as H
        s.H, s.M = H, H.EFFACE
        s.pieds0 = {k: np.array([COTE[k] * .036, .012 if k == 'L' else -.03, .008]) for k in 'LR'}
        s.r0 = None
        s.r0 = s.etat()

    def etat(s, corps=(0, 0, 0), tangage=0., roulis=0., tete=(0, 0, 0), regard=(0, 0), penche=0., pieds=None, leve=None, bec=0., queue=0., aile=(0, 0, 0), **_):
        H, M = s.H, s.M
        O, Rb = np.array([0, 0, M['corps']]) + corps, H.Rx(M['tangage'] + tangage) @ H.Ry(roulis)
        O0, R0 = np.array([0, 0, M['corps']]), H.Rx(M['tangage'])
        T = lambda p: Rb @ np.asarray(p, float) + O
        E = {'root': (np.eye(3), np.zeros(3))}
        rel = Rb @ R0.T
        E['hips'], E['spine'], E['tail'] = (rel, T((0, .05, -.02))), (rel, T((0, -.09, .0))), (Rb @ H.Rx(queue) @ R0.T, T((0, .185, .006)))
        # le cou : la courbe de heron.py, puis des os de longueur fixe qui la suivent
        from plumes import courbe
        K = np.array([[0, y, z] for y, z in M['cou']])
        w = np.array([0, .10, .38, .68, .92, 1])[:, None]
        bas = T((0, -.165, .035)) - (R0 @ np.array([0, -.165, .035]) + O0)
        K = K + O0 + bas * (1 - w) + np.asarray(tete, float) * w
        if penche:                                                             # la tête descend : le cou se déroule vers l'avant puis vers le bas
            b = K[0]
            A = np.array([b, b + [0, -.10, .02], b + [0, -.235, -.010], b + [0, -.33, -.105], b + [0, -.375, -.225], b + [0, -.395, -.335]])
            K = K * (1 - penche) + A * penche
        C = courbe(K, 7)
        if s.r0 is None:
            s.C0 = C
            s.lg = np.linalg.norm(np.diff(C, axis=0), axis=1)
        d = np.diff(C, axis=0)
        p = C[0]
        yaw = regard[0]
        for i in range(6):
            E[f'neck_{i + 1}'] = (H.Rz(yaw * .10 * (i + 1) / 6) @ rotation(np.diff(s.C0, axis=0)[i], d[i]), p)
            p = p + unit(d[i]) * s.lg[i]
        Rt, Rt0 = H.Rz(yaw) @ H.Rx(M['tete'] + regard[1]), H.Rx(M['tete'])
        h = p + Rt @ np.array([0, -.020, .006])
        rt = Rt @ Rt0.T
        E['head'] = (rt, p)
        E['jaw'] = (Rt @ H.Rx(bec) @ Rt0.T, h + Rt @ np.array([0, -.018, -.006]))
        for k in 'LR':
            E[f'eye_{k}'] = (rt, h + Rt @ (HT.OEIL * [COTE[k], 1, 1]))
        # pattes
        for k in 'LR':
            sg, F, re_ = COTE[k], np.asarray((pieds or s.pieds0)[k], float), (leve or {}).get(k, 0.)
            hanche, l1, l2 = T((sg * .034, .015, -.030)), M['tibia'], M['tarse']
            d_ = F - hanche
            L = min(np.linalg.norm(d_), (l1 + l2) * .998)
            u = unit(d_)
            po = np.array([sg * .06, 1., .15])
            po = unit(po - u * (po @ u))
            x = (l1 * l1 - l2 * l2 + L * L) / (2 * L)
            ch = hanche + u * x + po * math.sqrt(max(0, l1 * l1 - x * x))
            F = ch + unit(F - ch) * l2
            f1, f2 = repere(ch - hanche, po), repere(F - ch, po)
            if s.r0 is None:
                s.__dict__.setdefault('f0', {})[k] = (f1, f2, hanche, ch, F)
            a1, a2 = f1 @ s.f0[k][0].T, f2 @ s.f0[k][1].T
            E[f'thigh_{k}'], E[f'shin_{k}'] = (a1, hanche), (a2, ch)
            fo = H.Rx(62 * re_)                                                # levé, le pied pend et se ferme
            E[f'foot_{k}'], E[f'toes_{k}'] = (fo, F), (fo @ H.Rx(26 * re_), F + fo @ np.array([0, -.012, 0]))
            # ailes
            Aa = AILE * [sg, 1, 1]
            q, R_ = Aa[0], np.eye(3)
            for i in range(3):
                R_ = R_ @ H.Ry(-sg * aile[i])
                E[f'wing_{i + 1}_{k}'] = (Rb @ R_ @ R0.T, T(q))
                q = q + R_ @ (Aa[i + 1] - Aa[i])
        return np.array([E[n][0] for n in NOMS]), np.array([E[n][1] for n in NOMS])


# ------------------------------------------------------------------ maillage
def cartes(P, D, N, L, W, K, seg, genre, C, C2, bosse=.25):
    """Une plume = un ruban de seg morceaux. genre : 0 large, 1 étroite, 2 filament. Rend V, U, F, teinte et la place le long de la plume."""
    n = len(P)
    D = D / np.linalg.norm(D, axis=1, keepdims=True)
    N = N - D * (N * D).sum(1, keepdims=True)
    N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9
    S = np.cross(D, N)
    t = np.linspace(0, 1, seg + 1)
    u0, u1 = ((0, .5), (.5, .8), (.8, 1.))[genre]
    ax = P[:, None] + D[:, None] * (L[:, None] * t)[..., None] - N[:, None] * (K[:, None] * L[:, None] * t ** 2)[..., None]
    V = np.stack([ax - S[:, None] * W[:, None, None], ax + S[:, None] * W[:, None, None]], 2)
    r = np.random.default_rng(1)
    fl = r.random(n) < .5
    U = np.stack([np.where(fl[:, None], u0, u1) + 0 * t[None], np.where(fl[:, None], u1, u0) + 0 * t[None]], 2)
    U = carre(Z_PLUME, U, np.broadcast_to((1 - t)[None, :, None], U.shape))
    c = C[:, None] * (1 - t[None, :, None] ** 1.4) + C2[:, None] * t[None, :, None] ** 1.4
    f = np.array([[2 * i, 2 * i + 1, 2 * i + 3] for i in range(seg)] + [[2 * i, 2 * i + 3, 2 * i + 2] for i in range(seg)])
    F = (f[None] + np.arange(n)[:, None, None] * 2 * (seg + 1)).reshape(-1, 3)
    return V.reshape(-1, 3), U.reshape(-1, 2), F, np.repeat(c, 2, 1).reshape(-1, 3), np.tile(np.repeat(t, 2), n), np.repeat(N, 2 * (seg + 1), 0)


def batir(o, b):
    """Tout le héron, posture de repos : V, N, U, F, W, teinte, et les trois formes (ailes ouvertes, deux vents)."""
    from plumes import courbe, tuyau
    P = formes(o)
    S = P['_']
    Lz, Tz = b.r0
    X_ = lambda n: NOMS.index(n)
    A = dict(V=[], N=[], U=[], F=[], W=[], C=[], a=[], v1=[], v2=[], cl=[])
    nb = [0]

    def ajoute(V, U, F, W, C=None, N=None, aile=None, vent=None, dehors=None, cligne=None):
        if N is None:
            N = TR.normales(V, F)
            if dehors is not None and ((N * (V - dehors)).sum(1) > 0).mean() < .5:
                F, N = F[:, ::-1], -N
        z = np.zeros_like(V)
        A['V'].append(V); A['N'].append(N); A['U'].append(U); A['F'].append(F + nb[0]); A['W'].append(W)
        A['C'].append(np.ones_like(V) if C is None else C); A['a'].append(z if aile is None else aile)
        A['v1'].append(z if vent is None else vent[0]); A['v2'].append(z if vent is None else vent[1])
        A['cl'].append(z if cligne is None else cligne)
        nb[0] += len(V)

    def poids(n, **k):
        W = np.zeros((n, len(NOMS)), np.float32)
        for q, w in k.items():
            W[:, X_(q)] = w
        return W
    # corps
    V, U, F = P['corps']
    y = ((V - S['O']) @ S['Rb'])[:, 1]
    k = np.clip((.02 - y) / .10, 0, 1)
    ajoute(V, U, F, poids(len(V), hips=1 - k, spine=k), dehors=V.mean(0))
    # le vide : une coque noire dedans, sinon la lune éclairerait l'autre flanc par le trou
    import heron as H
    u, v = grille(12, 8)
    y_, a = -.165 + .375 * u, v * TAU
    Bv, _ = H.corps_p(y_, a, -.020 * np.clip(np.minimum(u, 1 - u) * 6, 0, 1))
    Bv = np.stack([Bv[:, 0] * .86, Bv[:, 1], Bv[:, 2] * .90], 1) @ S['Rb'].T + S['O']
    k = np.clip((.02 - y_) / .10, 0, 1)
    ajoute(Bv, carre(Z_NU, .1 + .8 * v, .1 + .8 * u), tube(12, 8), poids(len(Bv), hips=1 - k, spine=k), np.full((len(Bv), 3), .012), dehors=Bv.mean(0))
    # la cage de roseaux, qu'on devine dans le flanc
    for y_ in np.linspace(-.13, .15, 8):
        t = np.linspace(-.5 * math.pi, 1.5 * math.pi, 13)
        C, _ = H.corps_p(y_ + .016 * np.sin(t), t, -.010)
        T_ = tuyau(C, np.full(13, .0036), 3)
        T_ = np.concatenate([T_, T_[:, :1]], 1).reshape(-1, 3) @ S['Rb'].T + S['O']
        q, w = grille(13, 3)
        k = np.full(len(T_), float(np.clip((.02 - y_) / .10, 0, 1)))
        ajoute(T_, carre(Z_NU, .1 + .8 * w, .1 + .8 * q), tube(13, 3), poids(len(T_), hips=1 - k, spine=k), np.full((len(T_), 3), .16))
    # cou
    V, U, F = P['cou']
    s_ = np.repeat(np.linspace(0, 1, COU_N[0]), COU_N[1] + 1) * 6

    def le_cou(s_):
        W = np.zeros((len(s_), len(NOMS)), np.float32)
        ch = [X_('spine')] + [X_(f'neck_{i}') for i in range(1, 7)] + [X_('head')]
        for i in range(8):                                                     # l'os i tient de i-1 à i ; fondu autour de chaque articulation
            c0 = i - .5
            W[:, ch[i]] = np.clip(1 - np.abs(s_ - c0), 0, 1)
        W[s_ < .5, ch[0]] = np.maximum(W[s_ < .5, ch[0]], 0)
        return W / W.sum(1, keepdims=True)
    Wc = le_cou(s_)
    ajoute(V, U, F, Wc, dehors=S['C'][np.arange(len(V)) // (COU_N[1] + 1)])
    # tête et bec
    Cl = (S['C'] - S['H']) @ S['Rt']
    for nom, G_, U_, ferme, sur in HT.pieces(Cl):
        nr, na = G_.shape[:2]
        V = G_.reshape(-1, 3) @ S['Rt'].T + S['H']
        W = poids(len(V), **{'jaw' if nom == 'bas' else 'head': 1})
        if sur is not None:
            k = np.repeat(sur, na)
            W[k >= 0] = le_cou(k[k >= 0] * 6 / (COU_N[0] - 1))
        de = np.repeat(V.reshape(nr, na, 3).mean(1), na, 0)
        if nom == 'paupiere':
            sg = np.sign(G_[..., 0].mean())
            de = np.tile((HT.OEIL * [sg, 1, 1]) @ S['Rt'].T + S['H'], (len(V), 1))
        ajoute(V, carre(Z_TETE, U_[..., 0].ravel(), U_[..., 1].ravel()), HT.faces(nr, na - 1), W, dehors=de, cligne=None if ferme is None else ferme.reshape(-1, 3) @ S['Rt'].T)
    # pattes
    for c in 'LR':
        f1, f2, h_, ch, Fo = b.f0[c]
        q = np.r_[np.linspace(0, .42, 9), .46, .485, .5, .515, .54, .58, np.linspace(.64, .94, 9), .97, 1]
        Cj = np.where(q[:, None] < .5, h_ + (ch - h_) * (q * 2)[:, None], ch + (Fo - ch) * (q * 2 - 1)[:, None])
        ra = np.interp(q, [0, .30, .44, .49, .505, .54, .62, .90, .97, 1], [.013, .0068, .0054, .0084, .0086, .0060, .0046, .0048, .0072, .0056]) * .92
        m = 8
        T_ = tuyau(Cj, ra, m, cote=(1, 0, 0))
        T_ = np.concatenate([T_, T_[:, :1]], 1).reshape(-1, 3)
        u, w = grille(len(q), m)
        qq = np.repeat(q, m + 1)
        k = np.clip((qq - .47) / .06, 0, 1)
        k = k * k * (3 - 2 * k)
        kf = np.clip((qq - .975) / .025, 0, 1) * .5
        ajoute(T_, carre(Z_PATTE, w, 1 - qq), tube(len(q), m), poids(len(T_), **{f'thigh_{c}': 1 - k, f'shin_{c}': k * (1 - kf), f'foot_{c}': k * kf}), dehors=np.repeat(Cj, m + 1, 0))
        for i, (an, lo) in enumerate(((-34, .078), (2, .092), (36, .078), (178, .052))):
            di = H.Rz(an * COTE[c]) @ np.array([0, -1., 0])
            w_ = np.array([0, .08, .20, .31, .40, .52, .62, .74, .86, .95, 1.])
            bo = .0050 * np.abs(np.sin(w_ * math.pi * 3)) * (1 - w_)
            Cd = Fo + di * (w_ * lo)[:, None] + np.array([0, 0, 1.]) * (bo - .0035 * w_ ** 3)[:, None]
            rd = np.interp(w_, [0, .06, .2, .31, .42, .62, .72, .86, .88, 1], [.0050, .0046, .0030, .0040, .0028, .0036, .0026, .0030, .0020, .0003])
            T_ = tuyau(Cd, rd, 6)
            T_ = np.concatenate([T_, T_[:, :1]], 1).reshape(-1, 3)
            u, w = grille(len(w_), 6)
            k = np.repeat(np.clip(w_ / .2, 0, 1), 7) * (i < 3)
            ajoute(T_, carre(Z_DOIGT, w, 1 - np.repeat(w_, 7)), tube(len(w_), 6), poids(len(T_), **{f'foot_{c}': 1 - k, f'toes_{c}': k}), dehors=np.repeat(Cd, 7, 0))
    # --- les plumes qui se détachent
    r = np.random.default_rng(11)
    lot = o.lot_corps
    al = lambda V: V @ S['Rb'].T + S['O']
    dr = lambda D: D @ S['Rb'].T

    def vent(t, n, k, ps=0.):
        """Deux balancements en quart de tour : joués en sinus et cosinus, ils font tourner la pointe."""
        ph = np.repeat(r.uniform(0, TAU, n // len(t)), len(t)) if len(t) != n else 0
        q = (np.tile(t, n // len(t)) if len(t) != n else t) ** 1.6 * k
        a_ = np.stack([np.cos(ph) * q, np.sin(ph) * q * .7, 0 * q], 1)
        b_ = np.stack([-np.sin(ph) * q * .8, np.cos(ph) * q, .25 * q], 1)
        return a_, b_
    k0 = np.arange(len(lot.P))
    larges = k0[(np.abs(lot.L[k0]) > .036) & (lot.pt < .06 + .05) & (np.abs(lot.W - .0095) > 1e-6)]
    aile = [i for i in larges if lot.W[i] > .0093 and np.abs(lot.P[i, 0]) > .02 and lot.W[i] < .0155]
    # rangs reconnus par la largeur
    for la, nom_, seg, lo_, pl_ in ((.0145, 0, 3, .370, .043), (.0140, 1, 2, .235, .040), (.0135, 2, 2, .150, .034)):
        for sg in (-1, 1):
            i = np.array([j for j in aile if abs(lot.W[j] - la) < 1e-6 and lot.P[j, 0] * sg > 0])
            i = i[np.argsort(lot.P[i, 1])]
            V, U, F, C, t, N = cartes(lot.P[i], lot.D[i], lot.N[i], lot.L[i] * 1.05, lot.W[i] * 1.5, lot.K[i], seg, 0, lot.C[i], lot.C2[i])
            # la même plume, aile ouverte
            q = np.linspace(0, 1, len(i))
            aa = AILE * [sg, 1, 1]
            pq = np.r_[0, np.cumsum(np.linalg.norm(np.diff(aa, axis=0), axis=1))]
            pq /= pq[-1]
            B = np.stack([np.interp(q, pq, aa[:, e]) for e in range(3)], 1) + [0, .012 * nom_ * -1, .006 * nom_]
            ev = np.clip((q - .55) / .45, 0, 1)
            Do = np.c_[sg * (.05 + 1.25 * ev ** 1.3), 1 - .55 * ev, -.06 + 0 * q]
            Lo = lo_ * (.80 + .20 * np.sin(q * 3.0)) * r.uniform(.90, 1.06, len(i))
            Vo, _, _, _, _, _ = cartes(B, Do, np.tile([0, 0, 1.], (len(i), 1)), Lo, np.full(len(i), pl_), np.full(len(i), .10), seg, 0, lot.C[i], lot.C2[i])
            qv = np.repeat(q, 2 * (seg + 1))
            k1, k2, k3 = np.clip((pq[1] + .06 - qv) / .12, 0, 1), 0, np.clip((qv - pq[2] + .06) / .12, 0, 1)
            c = 'L' if sg > 0 else 'R'
            ajoute(al(V), U, F, poids(len(V), **{f'wing_1_{c}': k1, f'wing_2_{c}': 1 - k1 - k3, f'wing_3_{c}': k3}), C, dr(N), aile=al(Vo) - al(V), vent=vent(t[:2 * (seg + 1)], len(V), .004))
    # dos, ventre, queue
    i = k0[(lot.pt > .5)]
    i = i[r.permutation(len(i))[:64]]
    V, U, F, C, t, N = cartes(lot.P[i], lot.D[i], lot.N[i], lot.L[i] * 1.15, lot.W[i] * 2.3, lot.K[i], 3, 2, lot.C[i], lot.C2[i])
    k = np.repeat(np.clip((.02 - lot.P[i, 1]) / .10, 0, 1), 8)
    ajoute(al(V), U, F, poids(len(V), hips=1 - k, spine=k), C, dr(N), vent=vent(t[:8], len(V), .016))
    i = k0[(np.abs(lot.W - .016) < 1e-6)]
    V, U, F, C, t, N = cartes(lot.P[i], lot.D[i], lot.N[i], lot.L[i] * 1.2, lot.W[i] * 1.4, lot.K[i], 2, 0, lot.C[i], lot.C2[i])
    ajoute(al(V), U, F, poids(len(V), tail=1), C, dr(N))
    i = k0[(np.abs(lot.W - .0095) < 1e-6) & (lot.N[:, 2] < .45)]
    i = i[r.permutation(len(i))[:150]]
    V, U, F, C, t, N = cartes(lot.P[i] + lot.N[i] * .010, lot.D[i] + lot.N[i] * .03 + [0, 0, -.22], lot.N[i], lot.L[i] * 1.75, lot.W[i] * 1.7, lot.K[i] + .1, 2, 1, lot.C[i], lot.C2[i])
    k = np.repeat(np.clip((.02 - lot.P[i, 1]) / .10, 0, 1), 6)
    ajoute(al(V), U, F, poids(len(V), hips=1 - k, spine=k), C, dr(N), vent=vent(t[:6], len(V), .005))
    # culotte
    for c in 'LR':
        f1, f2, h_, ch, Fo = b.f0[c]
        n = 20
        q, a = r.uniform(0, .55, n), r.uniform(0, TAU, n)
        ax = unit(ch - h_)
        u1 = unit(np.cross(ax, [1., 0, 0]))
        ou = u1 * np.cos(a)[:, None] + np.cross(ax, u1) * np.sin(a)[:, None]
        V, U, F, C, t, N = cartes(h_ + (ch - h_) * q[:, None] + ou * np.interp(q, [0, .6], [.016, .006])[:, None], ax + ou * .16, ou, np.interp(q, [0, .6], [.075, .035]), np.full(n, .009), np.full(n, .1), 2, 1, np.tile(o.c['clair'] * .7, (n, 1)), np.tile(o.c['clair'] * .6, (n, 1)))
        ajoute(V, U, F, poids(len(V), **{f'thigh_{c}': 1}), C, N, vent=vent(t[:6], len(V), .004))
    # jabot et plumes du cou
    C70 = courbe(np.array([[0, y_, z_] for y_, z_ in o.M['cou']]) + S['O'], 70)
    from plumes import reperes
    Te, Uu, Nn = reperes(C70)
    Nn = -Nn if Nn[0, 1] > 0 else Nn
    nape = r.uniform(0, TAU, 26)
    for tt, aa, jabot in ((o.jt, o.ja, True), (np.r_[r.uniform(.03, .88, 78), r.uniform(.40, .88, 26)], np.r_[r.uniform(0, TAU, 78), nape], False)):
        ic = np.clip((tt * 69).round().astype(int), 0, 69)
        ou = Uu[ic] * np.cos(aa)[:, None] - Nn[ic] * np.sin(aa)[:, None]
        n = len(tt)
        D = np.array([0, .10, -1]) + ou * .12 + r.normal(0, .06, (n, 3)) if jabot else -Te[ic] + ou * .20 + r.normal(0, .07, (n, 3))
        lg = o.lot_cou.L[-n:] * 1.1 if jabot else np.interp(tt, [0, 1], [.050, .024]) * r.uniform(.8, 1.3, n)
        cl = np.tile(o.c['clair'] * (.62 if jabot else .54), (n, 1)) * r.uniform(.6, 1.15, (n, 1)) * (1 if jabot else np.interp(tt, [0, .3], [.45, 1])[:, None])
        sg_ = 3 if jabot else 2
        V, U, F, C, t, N = cartes(C70[ic] + ou * (np.interp(tt, o.tc, o.rc) * np.interp(tt, [.5, .84, 1], [1.1, 1.06, 1.0]))[:, None], D, ou, lg, np.full(n, .0080) if jabot else np.interp(tt, [0, 1], [.0105, .0060]), np.full(n, .1), sg_, 2 if jabot else 1, cl, cl * .9)
        ajoute(V, U, F, le_cou(np.repeat(tt * 6, 2 * (sg_ + 1))), C, N, vent=vent(t[:2 * (sg_ + 1)], len(V), .022 if jabot else .003))
    # aigrette
    lt = o.lot_tete
    i = np.arange(len(lt.P))[-10:]
    V, U, F, C, t, N = cartes(lt.P[i], lt.D[i], lt.N[i], lt.L[i], np.full(10, .0062), lt.K[i], 4, 2, lt.C[i] * 1.1 + .01, lt.C2[i] * 1.1 + .01)
    ajoute(V @ S['Rt'].T + S['H'], U, F, poids(len(V), head=1), C, N @ S['Rt'].T, vent=vent(t[:10], len(V), .026))
    # herbes du lac
    for j, (y_, x_, l, bb, ph) in enumerate(o.al_ventre[:26:2]):
        p = al(np.array([[x_, y_, -np.interp(y_, H.YB, H.RB) * .9]]))
        V, U, F, C, t, N = cartes(p, np.array([[bb[0] * 2, bb[1] * 2, -1.]]), np.array([[math.cos(ph), math.sin(ph), 0]]), np.array([l * 1.1]), np.array([.0055]), np.array([.06]), 3, 2, np.array([[.17, .175, .155]]), np.array([[.11, .115, .10]]))
        k = float(np.clip((.02 - y_) / .10, 0, 1))
        ajoute(V, U, F, poids(len(V), hips=1 - k, spine=k), C, N, vent=vent(t, len(V), .030 * l / .2))
    for cote, q, l, ph, bb in o.al[:18:2]:
        c = 'L' if cote > 0 else 'R'
        f1, f2, h_, ch, Fo = b.f0[c]
        p = (h_ + (ch - h_) * q * 2 if q < .5 else ch + (Fo - ch) * (q * 2 - 1)) + bb * .4
        V, U, F, C, t, N = cartes(p[None], np.array([[bb[0] * 3, bb[1] * 3, -1.]]), np.array([[math.cos(ph), math.sin(ph), 0]]), np.array([l]), np.array([.0050]), np.array([.05]), 2, 2, np.array([[.17, .175, .155]]), np.array([[.11, .115, .10]]))
        ajoute(V, U, F, poids(len(V), **{(f'thigh_{c}' if q < .5 else f'shin_{c}'): 1}), C, N, vent=vent(t, len(V), .018 * l / .1))
    A = {k: np.concatenate(v) for k, v in A.items()}
    bas = np.clip((.62 * 1 - (A['V'][:, 2] - A['V'][:, 2].min()) / np.ptp(A['V'][:, 2])) / .22, 0, 1)[:, None]      # trempé : le ventre et les pattes sont plus sombres
    A['C'] = np.where((A['C'] == 1).all(1, keepdims=True), 1., A['C'] * (.86 - .26 * bas) * np.array([.96, 1., 1.03]))
    if not (np.abs(A['W'].sum(1) - 1) < 1e-3).all():
        A['W'] /= A['W'].sum(1, keepdims=True)
    return A, S


def laine(b):
    """Le brin rouge noué à la cheville gauche : trois tours, un nœud, deux bouts qui pendent."""
    from plumes import tuyau
    f1, f2, h_, ch, Fo = b.f0['L']
    ax = unit(Fo - ch)
    u1 = unit(np.cross(ax, [1., 0, 0]))
    u2 = np.cross(ax, u1)
    c0 = ch + (Fo - ch) * .86
    r = np.random.default_rng(3)
    V, F, W1, n = [], [], [], 0

    def fil(C, R, m=5, libre=None):
        nonlocal n
        T_ = tuyau(C, R, m)
        T_ = np.concatenate([T_, T_[:, :1]], 1).reshape(-1, 3)
        V.append(T_); F.append(tube(len(C), m) + n); n += len(T_)
        W1.append(np.repeat(np.zeros(len(C)) if libre is None else libre, m + 1))
    for k in range(3):
        a = np.linspace(0, TAU, 15)
        C = c0 + ax * ((k - 1) * .0030 + .0012 * np.sin(a + k * 2))[:, None] + (u1 * np.cos(a)[:, None] + u2 * np.sin(a)[:, None]) * (.0060 + .0004 * np.sin(3 * a + k))[:, None]
        fil(C, np.full(15, .0015))
    no = c0 + np.array([.004, -.0058, 0.])
    a = np.linspace(0, TAU * .95, 9)
    fil(no + np.stack([.0022 * np.cos(a), .0014 * np.sin(2 * a), .0022 * np.sin(a)], 1), np.full(9, .0016))
    for l, dx, dy, ph in ((.052, .006, -.010, 0.), (.036, -.006, -.006, 1.7)):
        t = np.linspace(0, 1, 9)
        C = no + np.stack([dx * t + .0022 * np.sin(t * 9 + ph), dy * t ** .6 + .0016 * np.cos(t * 7 + ph), -l * t], 1)
        fil(C, .0014 * np.r_[np.ones(7), .9, .45] * (1 + .15 * np.sin(t * 40)), 5, t)
    return np.concatenate(V), np.concatenate(F), np.concatenate(W1)


# ------------------------------------------------------------------ gestes
def lisse(q):
    q = min(1., max(0., q))
    return q * q * q * (q * (6 * q - 15) + 10)


PAS = .30                                                                     # longueur d'une foulée complète, avant mise à l'échelle


def repos(b, t):
    a = TAU * t
    return dict(corps=(.004 * math.sin(a), .003 * math.sin(a + 1), .0035 * math.sin(2 * a)), tangage=.8 * math.sin(2 * a - .4), roulis=.9 * math.sin(a), tete=(.006 * math.sin(a - .6), .006 * math.sin(a - .9), .010 * math.sin(a - .5)),
                regard=(9 * math.sin(a - .8) + 3 * math.sin(2 * a), 2.5 * math.sin(2 * a - .6)), queue=1.5 * math.sin(2 * a - 1))


def pas(b, t):
    """Une foulée : le poids passe sur une patte, puis l'autre se décolle, se ferme, avance et se pose sans bruit."""
    P, L = {}, {}
    app = .66
    for k, d in (('R', 0.), ('L', .5)):
        q = (t - d) % 1
        p0 = b.pieds0[k].copy()
        p0[1] = -.01
        if q < app:                                                            # il porte : il recule exactement à la vitesse du sol
            p0[1] += -PAS * app / 2 + PAS * q
            L[k] = 0.
        else:
            u = (q - app) / (1 - app)
            p0[1] += PAS * app / 2 + PAS * (q - app) - PAS * lisse(u)          # dans le monde, il part de l'arrêt et y revient : aucun à-coup
            p0[2] += .115 * math.sin(math.pi * u ** .85) ** 2
            L[k] = math.sin(math.pi * u ** .9) ** 1.7 * (1 - lisse((u - .55) / .45) * .6)
        P[k] = p0
    a = TAU * (t - .36)                                                        # 0 : le pied droit porte seul
    ap = math.cos(a)
    v = math.cos(2 * TAU * (t - .11))
    tb = (t * 2) % 1                                                           # la tête reste en place dans le monde, puis rattrape le corps
    te = PAS / 2 * (tb - lisse((tb - .30) / .55)) if tb > .30 else PAS / 2 * tb
    return dict(pieds=P, leve=L, corps=(-.016 * ap, -.006 * v, -.014 + .006 * v), roulis=1.6 * ap, tangage=1.5 * v, tete=(-.010 * ap, .55 * (te - PAS / 8), -.008 + .010 * math.cos(2 * TAU * (t - .30))), regard=(2.5 * math.sin(a), 1.5 * v), queue=2 * v)


def patte_levee(b, t):
    s, s2 = lisse(t / .75), lisse((t - .08) / .7)
    P = {k: v.copy() for k, v in b.pieds0.items()}
    P['L'] = P['L'] + np.array([-.012 * s, -.055 * s2, .205 * s])
    c = lisse(t / .45)
    return dict(pieds=P, leve={'L': lisse((t - .05) / .45)}, corps=(-.026 * c, 0, -.006 * c), roulis=-2.2 * c, tete=(-.012 * c, .004 * s, .006 * s), regard=(-7 * s2, 3 * s2))


def se_penche(b, t):
    s, s2 = lisse(t / .92), lisse((t - .04) / .90)
    return dict(penche=s, tangage=17 * s2, corps=(0, .030 * s2, -.075 * s2), regard=(6 * s2, 6 * s), queue=-6 * s, bec=0)


def regarde(b, t):
    s, s2 = lisse((t - .02) / .42), lisse((t - .10) / .45)
    m = math.sin(TAU * t) * .8
    return dict(tete=(.020 * s, .012 * s, -.010 * s + .003 * m), regard=(68 * s + 1.2 * m, 9 * s2), tangage=-1.5 * s2, roulis=1.0 * s, corps=(.004 * s, 0, 0))


def envol(b, t):
    """Il se tasse, ouvre les ailes, pousse, et bat deux fois, lourdement."""
    T_ = 3. * t
    bas = lisse(T_ / .60) * (1 - lisse((T_ - .62) / .34))
    mo = lisse((T_ - .70) / 2.30)
    v = lisse((T_ - .74) / .30)
    ph = T_ - .62
    ba = 0. if ph < 0 else math.sin(TAU * ph / 1.15 + .5 * math.pi) * lisse(ph / .35)
    ba2 = 0. if ph < .12 else math.sin(TAU * (ph - .12) / 1.15 + .5 * math.pi) * lisse((ph - .12) / .35)
    z = .62 * mo * mo * .55 + .30 * v * mo + .05 * -ba * v
    P, L = {}, {}
    for k in 'LR':
        p = b.pieds0[k].copy()
        w = lisse((T_ - .90 - (.10 if k == 'L' else 0)) / .9)
        p[1] += .30 * w
        p[2] += z + .16 * w - .075 * bas * 0
        P[k] = p
        L[k] = w
    return dict(pieds=P, leve=L, corps=(0, .02 * bas - .03 * v, -.120 * bas + z), tangage=10 * bas + 15 * v, tete=(0, -.05 * bas - .10 * v, -.05 * bas + z), regard=(0, 5 * bas), aile=(10 + 34 * ba, 6 + 16 * ba2, 6 + 22 * ba2), ailes=lisse((T_ - .28) / .50), queue=10 * v)


LISTE = dict(repos=(repos, 6., 1), pas=(pas, 4., 1), patte_levee=(patte_levee, 2., 0), se_penche=(se_penche, 3., 0), regarde=(regarde, 3., 0), envol=(envol, 3., 0))


# les battements de paupière, en secondes : lents, rares
CLINS = dict(repos=(1.4, 4.7), pas=(2.2,), patte_levee=(.5,), se_penche=(1.1,), regarde=(.45, 2.1), envol=(.35,))


def clin(nom, n):
    t = np.arange(n) / 30
    return sum(np.interp(t, [a - .10, a, a + .07, a + .24], [0, 1, 1, 0]) for a in CLINS[nom])


def gestes(sortie=None, petit=''):
    import bpy
    import heron as H
    from glb import Glb
    bpy.ops.wm.read_factory_settings(use_empty=True)
    o = H.Heron(H.EFFACE)
    b = Bete()
    A, S = batir(o, b)
    d = dict(np.load(TR.dossier(f'heron{petit}-cuit.npz')))
    col, nor, orm = peindre(d, (S['C'] - S['H']) @ S['Rt'], S['gorge'])
    n = len(col)
    haut = A['V'][A['W'][:, NOMS.index('head')] > .5][:, 2]
    e = HAUT / float(np.percentile(haut, 90))
    G = Glb()
    L0, T0 = b.r0
    G.squelette(NOMS, PARENTS, L0, T0 * e)
    m = G.matiere('heron', G.image(TR.webp(col, 88), nom='heron-couleur'), G.image(TR.webp(TR.reduire(nor), 91), nom='heron-relief'), G.image(TR.webp(orm[::4, ::4], 80), nom='heron-orm'), alpha=.42, double=True)
    J, W = TR.quatre(A['W'])
    z = np.zeros_like(A['V'])
    uv = lambda u: np.c_[u[:, 0], 1 - u[:, 1]]
    co = np.clip(A['C'] / .62 * .72, 0, 1)
    co[(A['C'] == 1).all(1)] = 1
    corps = G.maillage('heron', A['V'] * e, A['N'], uv(A['U']), A['F'], J, W, m, [('ailes', A['a'] * e, None), ('vent_a', A['v1'] * e, None), ('vent_b', A['v2'] * e, None), ('cligne', A['cl'] * e, None)], co)
    # les yeux : une lueur pâle, à part, pour que le jeu puisse l'éteindre
    mo = G.matiere('oeil', (.40, .45, .47), rug=.10, lueur=(.13, .165, .18))
    Vy, Ny, Fy, Wy, k0 = [], [], [], [], 0
    for c in 'LR':
        i = NOMS.index(f'eye_{c}')
        a, q = np.meshgrid(np.linspace(0, TAU, 10), np.linspace(0, math.pi, 7), indexing='ij')
        D = np.stack([np.sin(q) * np.cos(a), np.cos(q), np.sin(q) * np.sin(a)], -1).reshape(-1, 3)
        f = np.array([[x * 7 + y, x * 7 + y + 1, (x + 1) * 7 + y + 1] for x in range(9) for y in range(6)] + [[x * 7 + y, (x + 1) * 7 + y + 1, (x + 1) * 7 + y] for x in range(9) for y in range(6)])
        N = TR.normales(D, f)
        f = f if (N * D).sum() > 0 else f[:, ::-1]
        w = np.zeros((len(D), len(NOMS)), np.float32)
        w[:, i] = 1
        Vy.append(T0[i] + D * .0050); Ny.append(D); Fy.append(f + k0); Wy.append(w)
        k0 += len(D)
    J, W = TR.quatre(np.concatenate(Wy))
    G.maillage('yeux', np.concatenate(Vy) * e, np.concatenate(Ny), np.zeros((k0, 2)), np.concatenate(Fy), J, W, mo)
    Vl, Fl, li = laine(b)
    W = np.zeros((len(Vl), len(NOMS)), np.float32)
    W[:, NOMS.index('shin_L')] = 1
    J, W = TR.quatre(W)
    ml = G.matiere('laine', (.150, .020, .014), rug=.95, double=True)
    q = li ** 1.5 * .020
    fl = G.maillage('laine', Vl * e, TR.normales(Vl, Fl), np.zeros((len(Vl), 2)), Fl, J, W, ml, [('vent_a', np.c_[q, 0 * q, 0 * q] * e, None), ('vent_b', np.c_[0 * q, q, .3 * q] * e, None)])
    print('triangles :', len(A['F']), '+ yeux', k0, '+ laine', len(Fl), '· échelle', round(e, 3), '· foulée', round(PAS * e, 3), 'm en 4 s', flush=True)
    for nom, (f, duree, boucle) in LISTE.items():
        ni = int(round(duree * 30))
        E = [f(b, i / ni if i < ni or not boucle else 0.) for i in range(ni + 1)]
        q = [b.etat(**k) for k in E]
        t = np.arange(ni + 1) / ni * max(1, round(duree / 3))
        v = np.c_[.5 * np.sin(TAU * t), .5 * np.cos(TAU * t)] * (1.9 if nom == 'envol' else 1)
        G.geste(nom, np.stack([k[0] for k in q]), np.stack([k[1] for k in q]) * e, {corps: np.c_[[k.get('ailes', 0.) for k in E], v, clin(nom, ni + 1)], fl: v})
        L_ = np.stack([k[1] for k in q])[:, NOMS.index('head')] * e
        print(nom, ni + 1, 'images, tête de', L_[0].round(2), 'à', L_[-1].round(2))
    f = sortie or os.path.join(TR.SORTIE, 'heron.glb')
    print(f, G.ecrire(f), 'octets')


if __name__ == '__main__':
    dict(cuire=cuire, gestes=gestes)[sys.argv[1]](*sys.argv[2:])
