"""Les portraits qu'on peut choisir pour son profil (assets/renaissance : ranger, keeper, artisan, navigator, sentinel), en 3D, dans le style des habitants du village : même atelier, même lumière et même cadrage que portrait.py.

Cinq personnes à part : elles s'habillent comme au village, sans rien changer à ses habitants. Corps MakeHuman (CC0) ; habits, cheveux, barbes et lumière : code de ce dépôt. Aucune image n'est générée par une IA.

usage : photos_profil.py visage <nom> sortie.webp [rayons 24] [rendu 640] [taille 640] [angle 12]     la tête seule, sans attendre la couture
        photos_profil.py coudre <nom>                                                                   les habits, gardés dans $ATLAS_TRAVAIL/photo-<nom>
        photos_profil.py rendre <nom> sortie.png [rayons 110] [rendu 1536] [taille 640] [angle 12]      le portrait, sans perte
        photos_profil.py ranger <nom> portrait.png <dossier>                                            <nom>.webp (640) et <nom>-s.webp (192), jamais plus lourds que ceux du dépôt
"""
import math
import os
import sys
import time

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [ICI, os.path.join(ICI, '..'), *(os.path.join(ICI, '..', '..', *q) for q in (('personnage-3d',), ('vitrine-3d',), ('grand-jeu', 'jouable', 'rendu')))]
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from scipy.ndimage import gaussian_filter1d
from scipy.spatial import cKDTree

import gens as G
import gens_cousus as GC
import gens_neufs as GN
import isaure_corps as I
import portrait as PO
import voyageurs as V_
from communs import travail
from isaure_corps import A, C, P, X, Y, Z, rot

U = I.U
DENSE = float(os.environ.get('CHEVEUX', 1))                                    # moins de cheveux, pour un essai
unis = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
pente = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))


def deux(nom, w, w2=None):
    """La même forme à gauche et à droite, jamais tout à fait pareille."""
    d, f = nom.split('/')
    return [(f'{d}/l-{f}', w), (f'{d}/r-{f}', w * .9 if w2 is None else w2)]


# ------------------------------------------------------------------ la surface du corps, dans le repère de la tête au repos
class Peau:
    """La peau subdivisée telle qu'elle sera rendue, ramenée dans le repère où l'on coiffe."""

    def __init__(s, pers):
        c = pers.c
        o = pers.corps.evaluated_get(bpy.context.evaluated_depsgraph_get())
        me = o.to_mesh()
        n = len(me.vertices)
        V = np.zeros(n * 3, np.float32)
        me.vertices.foreach_get('co', V)
        me.calc_loop_triangles()
        T = np.zeros(len(me.loop_triangles) * 3, np.int32)
        B = T.copy()
        me.loop_triangles.foreach_get('vertices', T)
        me.loop_triangles.foreach_get('loops', B)
        uv = np.zeros(len(me.loops) * 2, np.float32)
        me.uv_layers['uv'].data.foreach_get('uv', uv)
        s.vers = lambda q: (np.asarray(q, float) - c.T['head']) @ c.L['head'] + c.tete['head']
        s.V = s.vers(V.reshape(-1, 3))
        s.T, s.UV = T.reshape(-1, 3), uv.reshape(-1, 2)[B.reshape(-1, 3)]
        o.to_mesh_clear()
        a, b, d = (s.V[s.T[:, i]] for i in range(3))
        f = np.cross(b - a, d - a)
        s.aire = np.linalg.norm(f, axis=1)
        N = np.zeros_like(s.V)
        for i in range(3):
            np.add.at(N, s.T[:, i], f)
        s.N = unis(N)
        s.arbre = BVHTree.FromPolygons(s.V.tolist(), s.T.tolist())
        s.masques = {}
        e = [c.V[c.grp[f'helper-{k}-eye']] for k in 'lr']
        s.oeil = np.array([(q.max(0) + q.min(0)) / 2 for q in e])
        s.ze, s.yf = s.oeil[:, 2].mean(), min(q[:, 1].min() for q in e)
        z = s.V[(np.abs(s.V[:, 0]) < .012) & (np.abs(s.V[:, 2] - s.ze + .040) < .022)]
        s.nez = z[z[:, 1].argmin()]                                            # le bout du nez
        t = np.where((s.aire > 0) & (np.abs(a[:, 0]) < .05) & (a[:, 2] < s.nez[2]) & (a[:, 2] > s.ze - .12) & (a[:, 1] < s.yf + .03))[0]
        k = t[s.masque('lips', s.UV[t].mean(1)) > .5]
        L = s.V[s.T[k]].mean(1)
        s.bouche, s.commissure = np.array([0, L[:, 1].min(), (L[:, 2].min() + L[:, 2].max()) / 2]), np.abs(L[:, 0]).max()
        s.levres = L[:, 2].min(), L[:, 2].max()
        m = s.V[(np.abs(s.V[:, 0]) < .01) & (s.V[:, 1] < s.yf + .015)]
        s.menton = m[m[:, 2] > s.ze - .15][:, 2].min()

    def masque(s, nom, uv):
        if nom not in s.masques:
            from PIL import Image
            s.masques[nom] = np.asarray(Image.open(f'{C.MH}textures/mpfb_{nom}.jpg').convert('L'), float) / 255
        q = s.masques[nom]
        h, w = q.shape
        return q[np.clip(((1 - uv[:, 1]) * h).astype(int), 0, h - 1), np.clip((uv[:, 0] * w).astype(int), 0, w - 1)]

    def semer(s, n, densite, graine=1, zone=None):
        """n racines au plus, tirées selon l'aire puis gardées selon densite(points, uv)."""
        r = np.random.default_rng(graine)
        k = np.where(zone(s.V[s.T].mean(1)))[0] if zone else np.arange(len(s.T))
        out, reste = [], n
        for _ in range(12):
            i = k[r.choice(len(k), n * 2, p=s.aire[k] / s.aire[k].sum())]
            w = r.dirichlet((1, 1, 1), n * 2)[:, :, None]
            Q, M, u = (s.V[s.T[i]] * w).sum(1), unis((s.N[s.T[i]] * w).sum(1)), (s.UV[i] * w).sum(1)
            g = densite(Q, u) > r.random(len(Q))
            out.append((Q[g][:reste], M[g][:reste]))
            reste -= len(out[-1][0])
            if reste <= 0:
                break
        return np.concatenate([q for q, _ in out]), np.concatenate([q for _, q in out]), r

    def dehors(s, X_, jeu, tours=2):
        """Aucun point sous la peau : il remonte à jeu au-dessus d'elle."""
        f = X_.reshape(-1, 3).copy()
        if not hasattr(s, 'points'):
            s.points = cKDTree(s.V)
        jeu = np.broadcast_to(np.asarray(jeu, float), X_.shape[:-1]).ravel()
        for _ in range(tours):
            d, j = s.points.query(f, 4, distance_upper_bound=.03, workers=-1)
            ok = np.isfinite(d).all(1)
            j = np.where(np.isfinite(d), j, 0)
            w = 1 / (np.where(np.isfinite(d), d, 1) + 5e-4) ** 2
            w /= w.sum(1, keepdims=True)
            p, m = (s.V[j] * w[..., None]).sum(1), unis((s.N[j] * w[..., None]).sum(1))
            e = jeu - ((f - p) * m).sum(1)
            f += (np.clip(e, 0, .02) * ok)[:, None] * m
        return f.reshape(X_.shape)


# ------------------------------------------------------------------ cheveux
def fibre(ton, nom, rude=.34):
    """Un cheveu, avec moins de reflet que le verre : à contre-jour, un cheveu noir reste noir."""
    m = A.poil(ton, nom, rude)
    for k in m.node_tree.nodes:
        if k.type == 'BSDF_HAIR_PRINCIPLED':
            k.inputs['IOR'].default_value = 1.38
    return m


def ondes(p, graine, taille):
    """Un bruit doux et continu dans l'espace : trois valeurs par point."""
    r = np.random.default_rng(graine)
    K = r.normal(0, 1 / taille, (9, 3))
    a, ph = r.normal(0, 1, (9, 3)), r.uniform(0, math.tau, 9)
    return np.sin(p @ K.T + ph) @ a / 2.1


def guider(Q, N, L, champ, m, obstacle, jeu, depart=.6, garde=.80):
    """Des mèches maîtresses : chacune avance pas à pas, tirée par champ(x, t, racine), et glisse sur ce qu'elle touche."""
    v = unis(champ(Q, 0., Q) * (1 - depart) + N * depart)
    x, out = Q + N * .001, [Q]
    for i in range(1, m):
        t = i / (m - 1)
        v = unis(v * garde + champ(x, t, Q) * (1 - garde))
        x = x + v * (L / (m - 1))[:, None]
        for q in range(len(x)):
            for ar, j_ in zip(obstacle, jeu):
                p, n, _, d = ar.find_nearest(x[q], .06)
                if p is None:
                    continue
                e = (x[q] - np.array(p)) @ np.array(n)
                if e < j_ and d < .05:
                    x[q] += np.array(n) * (j_ - e)
                    v[q] -= min(0, v[q] @ np.array(n)) * np.array(n)
        v = unis(v)
        out.append(x.copy())
    return np.stack(out, 1)


def garnir(peau, Q, N, r, guides, lg, touffe=90, lien=.7, pointe=.25, boucle=0., tours=0., serre=.8, fou=.05, jeu=.0012, epais=.0016, voisins=3):
    """Tous les cheveux entre les maîtresses : ils les suivent, se rejoignent en mèches vers la pointe, bouclent (rayon boucle, en mètres), et quelques-uns s'échappent.
    Rend les courbes et le numéro de la mèche de chacun."""
    n, m = len(Q), guides.shape[1]
    d, j = cKDTree(guides[:, 0]).query(Q, voisins)
    w = 1 / (d + .002) ** 2
    w /= w.sum(1, keepdims=True)
    t = np.linspace(0, 1, m)
    g = r.choice(n, max(20, n // touffe), replace=False)
    pr = np.arange(len(g))[cKDTree(Q[g]).query(Q)[1]]
    f = (lg * r.uniform(.86, 1.06, n) * r.uniform(.84, 1.12, len(g))[pr])
    rel = guides - guides[:, :1]
    C_ = np.zeros((n, m, 3))                                                   # un cheveu plus court s'arrête plus tôt sur le même chemin
    u = np.clip(t[None] * f[:, None], 0, 1.0) * (m - 1)
    i0 = np.minimum(u.astype(int), m - 2)
    k = (u - i0)[..., None]
    for q in range(voisins):
        R = rel[j[:, q]]
        a = np.take_along_axis(R, i0[..., None].repeat(3, 2), 1)
        b = np.take_along_axis(R, i0[..., None].repeat(3, 2) + 1, 1)
        C_ += w[:, q, None, None] * (a * (1 - k) + b * k)
    C_ += Q[:, None]
    chef = C_[g][pr]
    k = lien * pente(0, .55, t)[None, :, None]
    C_ = C_ * (1 - k) + (chef + (C_[:, :1] - chef[:, :1]) * (1 - (1 - pointe) * t[None, :, None])) * k
    if boucle:
        tan = unis(np.gradient(chef, axis=1))
        e1 = unis(np.cross(tan, np.array([.3, .2, 1.])))
        e2 = np.cross(tan, e1)
        ph = r.uniform(0, math.tau, len(g))[pr] + r.normal(0, 1 - serre, n)
        sens = r.choice((-1, 1), len(g))[pr]
        fr = (tours * r.uniform(.8, 1.25, len(g)))[pr]
        a = ph[:, None] + (sens * fr)[:, None] * t[None] * math.tau
        ray = boucle * r.uniform(.75, 1.2, len(g))[pr][:, None] * pente(0, .22, t)[None]
        C_ += (e1 * np.cos(a)[..., None] + e2 * np.sin(a)[..., None]) * ray[..., None]
        C_ -= (e1 * np.cos(a[:, :1])[..., None] + e2 * np.sin(a[:, :1])[..., None]) * (ray * 0)[..., None]
    C_ += r.normal(0, 1, (n, 1, 3)) * .0006 * t[None, :, None]
    q = r.random(n) < fou
    C_[q] += np.cumsum(r.normal(0, .0022 * np.sqrt(np.median(lg_moy(guides)) / .15), (q.sum(), m, 3)), 1) * t[None, :, None]
    ecart = jeu + epais * r.random(n)[:, None] * pente(0, .25, t)[None]
    C_[:, 1:] = peau.dehors(C_[:, 1:], ecart[:, 1:])
    return C_, pr


def lg_moy(g):
    return np.linalg.norm(np.diff(g, axis=1), axis=2).sum(1)


def teindre(s, nom, C_, pr, tons, parts, gros=1., mat=None, graine=7, melange=.35, bout=.35):
    """Une chevelure n'a jamais une seule couleur : la teinte change d'une mèche à l'autre, et un peu d'un cheveu à l'autre."""
    r = np.random.default_rng(graine)
    parts = np.array(parts, float) / np.sum(parts)
    q = r.choice(len(tons), pr.max() + 1, p=parts)[pr]
    k = r.random(len(pr)) < melange
    q[k] = r.choice(len(tons), k.sum(), p=parts)
    for i, t in enumerate(tons):
        if (q == i).any():
            s.meches(nom, C_[q == i], (mat or (lambda c: fibre(c, nom)))(tuple(t)), r0=.00006 * gros, r1=.00006 * gros * bout)


def lisiere(s, haut=.050, tempes=.0, flou=.014, patte=.40):
    """Où commencent ses cheveux : la hauteur du front, des tempes plus ou moins dégarnies, une ligne qui hésite. La teinte du cuir chevelu, posée à la couture, suit."""
    E = s.c.V[s.c.grp['helper-l-eye']]
    ze, yf = E[:, 2].mean(), E[:, 1].min()

    def f(P_, recul=0.):
        P_ = np.atleast_2d(P_)
        x, u = P_[:, 0], np.clip((P_[:, 1] - yf) / .098, 0, 1)
        ax = np.abs(x)
        ligne = haut + tempes * np.exp(-((ax - .036) / .013) ** 2) * (u < .8) - .004 * pente(.030, .055, ax) - .098 * np.clip((u - patte) / .34, 0, 1) - .2 * (u > .97)
        ligne += .0020 * np.sin(x * 190 + 1.3) + .0014 * np.sin(x * 430 + P_[:, 1] * 300) + .0016 * np.sin(P_[:, 1] * 260)
        return np.clip((P_[:, 2] - ze - recul - ligne) / flou + .5, 0, 1) ** 1.5
    s.implante = f
    me = s.corps.data
    k = np.zeros(len(me.vertices), np.int32)
    me.attributes['rang'].data.foreach_get('value', k)
    V = s.c.V[k]
    c = np.where((V[:, 2] > ze - .05) & (np.abs(V[:, 0]) < .12), f(V, .004), 0)
    me.attributes['cuir'].data.foreach_set('value', c.astype(np.float32))


def cuir_chevelu(s, peau, recul=0., tempes=0.):
    def d(Q, uv):
        b = ondes(Q, 3, .010)
        t = tempes * np.exp(-((np.abs(Q[:, 0]) - .042) / .014) ** 2) * pente(peau.yf + .055, peau.yf + .035, Q[:, 1])
        return s.implante(Q + np.c_[0 * b[:, 0], b[:, 1] * .0012, b[:, 2] * .0018 - t], recul) * (peau.masque('ears', uv) < .3)
    zone = lambda c: (c[:, 2] > peau.ze - .075) & (np.abs(c[:, 0]) < .11)
    return d, zone


# ------------------------------------------------------------------ sourcils, barbe
def sourcils(s, peau, ton, n=900, epais=.0040, haut=.0165, arc=.0040, longueur=.0072, queue=.0050, large=(-.0165, .0265), gros=1., monte=0.):
    """Poil par poil, sur la vraie peau, le long d'une seule courbe : la tête un peu relevée et claire, le corps couché vers la tempe, la queue fine."""
    r = np.random.default_rng(5)
    K, M = [], []
    for o, sg in zip(peau.oeil, (1, -1)):
        u = r.beta(1.25, 1.25, n)
        a = arc * (1 if sg > 0 else 1.18)
        z = o[2] + haut + a * np.sin(np.minimum(1, u / .66) * math.pi / 2) - queue * np.maximum(0, (u - .60) / .40) ** 1.5 + monte * (u - .5)
        z = z + np.clip(r.normal(0, .46, n), -1, 1) * epais * (.30 + .70 * pente(0, .28, u)) * (1 - .78 * pente(.45, 1., u))
        x = o[0] + sg * (large[0] + (large[1] - large[0]) * u)
        for i in range(n):
            h = peau.arbre.ray_cast(Vector((x[i], o[1] - .10, z[i])), Vector((0, 1, 0)), .2)
            if h[0] is None:
                continue
            p, nn = np.array(h[0]), np.array(h[1])
            an = .72 - 1.05 * pente(0, .55, u[i]) - .30 * pente(.6, 1, u[i]) + r.normal(0, .16)
            d = np.array([sg * math.cos(an), 0, math.sin(an)])
            d = unis(d - (d @ nn) * nn)
            lg = longueur * r.uniform(.6, 1.1) * (1 - .30 * u[i])
            K.append([p + d * lg * v + nn * (.0003 + .0010 * math.sin(v * 2.4)) - Z * .0006 * v * v for v in np.linspace(0, 1, 6)])
            M.append(i)
    return s.meches('sourcils', np.array(K), G.poil(ton, 'sourcil'), r0=.000055 * gros, r1=.00002)


def poils_du_visage(s, peau, ligne=.30, cou=.030, moustache=1., joue=1., creux=.75):
    """Où pousse la barbe : sous une ligne qui va de la patte au coin de la bouche, sur la lèvre du haut, au menton, un peu dans le cou. Les lèvres restent libres."""
    zb, ze, yf = peau.bouche[2], peau.ze, peau.yf
    bas, haut = peau.levres
    co = peau.commissure

    def d(Q, uv):
        b = ondes(Q, 6, .009)
        ax, z, y = np.abs(Q[:, 0]), Q[:, 2] + .0016 * b[:, 0], Q[:, 1] + .0016 * b[:, 1]
        u = np.clip((y - yf + .012) / .100, 0, 1)                              # 0 au menton, 1 devant l'oreille
        lim = zb + .002 + (ze - .012 - zb) * np.clip((u - ligne) / (.86 - ligne), 0, 1) ** 1.15
        k = pente(-.004, .006, lim - z) * joue
        k *= pente(peau.menton - cou - .012, peau.menton - cou + .010, z + .10 * np.clip(y - yf - .03, 0, .06))
        k *= pente(.100, .088, y - yf)
        centre = pente(co + .010, co - .002, ax)
        k = k * (1 - centre * pente(haut - .003, haut + .001, z))
        k *= 1 - creux * np.exp(-(((ax - .014) / .006) ** 2 + ((z - bas + .005) / .0045) ** 2))      # de part et d'autre de la mouche, la peau se voit
        nz = peau.nez[2] - .010
        mo = pente(co + .013, co + .004, ax) * pente(haut - .0005, haut + .0015, z - .10 * np.clip(ax - .012, 0, 1) * 0) * pente(nz + .001, nz - .004, z + .22 * np.maximum(0, ax - .010)) * (y < yf + .020)
        mo = np.maximum(mo, np.exp(-((ax - co - .006) / .0055) ** 2) * (z < nz - .004) * (z > zb - .016) * (y < yf + .03))
        k = np.maximum(k, moustache * mo)
        return k * (peau.masque('lips', uv) < .12) * (peau.masque('ears', uv) < .3)
    return d, lambda c: (c[:, 2] < ze + .01) & (c[:, 2] > ze - .18) & (c[:, 1] < yf + .11) & (np.abs(c[:, 0]) < .09)


def barbe(s, peau, tons, parts, n=26000, longue=.022, courte=.008, boucle=.0012, tours=3., touffe=40, graine=4, gros=1.15, zones=None, blanc_au_menton=0., m=10):
    d, zone = poils_du_visage(s, peau, **(zones or {}))
    Q, N, r = peau.semer(n, d, graine, zone)
    zb, yf = peau.bouche[2], peau.yf
    ax = np.abs(Q[:, 0])
    men = pente(zb + .002, zb - .022, Q[:, 2]) * pente(.060, .022, Q[:, 1] - yf)      # longue au menton, courte sur la joue et la lèvre
    lg = courte + (longue - courte) * men
    levre = (Q[:, 2] > peau.levres[1] - .001) & (ax < peau.commissure + .012)
    lg = np.where(levre, np.minimum(lg * 1.7, .0110), lg)
    v = np.c_[np.sign(Q[:, 0]) * (.20 + .55 * levre), -.10 - .25 * men, -1. + .30 * levre] + .30 * ondes(Q, 8, .012)
    v = unis(v - (v * N).sum(1, keepdims=True) * N * .80)
    g = r.choice(len(Q), max(40, len(Q) // touffe), replace=False)
    pr = cKDTree(Q[g]).query(Q)[1]
    t = np.linspace(0, 1, m)
    dr = unis(v + r.normal(0, .16, v.shape) + N * .30)
    K = Q[:, None] + dr[:, None] * (lg * r.uniform(.7, 1.12, len(Q)))[:, None, None] * t[None, :, None] + np.array([0, .10, -.28]) * (lg[:, None] * t[None] ** 2)[..., None]
    chef = K[g][pr]
    k = (.55 * t)[None, :, None]
    K = K * (1 - k) + (chef + (K[:, :1] - chef[:, :1]) * .55) * k
    e1 = unis(np.cross(dr, N))
    e2 = np.cross(dr, e1)
    a = (r.uniform(0, math.tau, len(g))[pr] + r.normal(0, .5, len(Q)))[:, None] + tours * math.tau * t[None] * (lg / longue)[:, None]
    K += (e1[:, None] * np.cos(a)[..., None] + e2[:, None] * np.sin(a)[..., None]) * (boucle * pente(0, .35, t))[None, :, None]
    K[:, 1:] = peau.dehors(K[:, 1:], .0006, 2)
    parts = np.array(parts, float)
    r2 = np.random.default_rng(graine + 1)
    w = np.outer(np.ones(len(Q)), parts)
    w[:, -1] *= 1 + blanc_au_menton * men * pente(.045, .010, ax)
    w = np.cumsum(w / w.sum(1, keepdims=True), 1)
    q = (r2.random(len(Q))[:, None] > w).sum(1)
    for i, c in enumerate(tons):
        s.meches('barbe', K[q == i], G.poil(tuple(c), 'barbe'), r0=.00005 * gros, r1=.00003 * gros)


def rides(s, peau, dose=.5):
    """Les plis du front : trois lignes à peine creusées, jamais droites."""
    V = s.c.V
    me = s.corps.data
    k = np.zeros(len(me.vertices), np.int32)
    me.attributes['rang'].data.foreach_get('value', k)
    Q = V[k]
    m = pente(peau.ze + .024, peau.ze + .032, Q[:, 2]) * pente(peau.ze + .062, peau.ze + .050, Q[:, 2]) * pente(.050, .026, np.abs(Q[:, 0])) * (Q[:, 1] < peau.yf + .04)
    me.attributes.new('front', 'FLOAT', 'POINT').data.foreach_set('value', m.astype(np.float32))
    from atelier import relief
    mt = me.materials[0]
    N, L = mt.node_tree.nodes, mt.node_tree.links
    tc, w, at, x = N.new('ShaderNodeTexCoord'), N.new('ShaderNodeTexWave'), N.new('ShaderNodeAttribute'), N.new('ShaderNodeMath')
    w.bands_direction, at.attribute_name, x.operation = 'Z', 'front', 'MULTIPLY'
    w.inputs['Scale'].default_value, w.inputs['Distortion'].default_value, w.inputs['Detail'].default_value, w.inputs['Detail Scale'].default_value = 30, 2.6, 1.5, .35
    L.new(tc.outputs['Object'], w.inputs['Vector'])
    L.new(w.outputs['Fac'], x.inputs[0])
    L.new(at.outputs['Fac'], x.inputs[1])
    relief(N, L, N['Principled BSDF'], x.outputs[0], dose, .0016)


def regard(s, iris, vers):
    """Les yeux du village, avec la couleur de cette personne."""
    for w in I.yeux(s, vers):
        d = w.data.color_attributes['teinte'].data
        K = np.zeros(len(d) * 4, np.float32)
        d.foreach_get('color', K)
        K = K.reshape(-1, 4)
        b = w.data.materials[0].node_tree.nodes['Principled BSDF']             # le grand ciel se reflétait sur tout l'iris : la pupille se voit de nouveau, l'éclat du soleil reste
        b.inputs['Coat Weight'].default_value, b.inputs['Specular IOR Level'].default_value = .50, .25
        g = np.degrees(np.linspace(0, 1, 90) ** 1.7 * math.pi).repeat(128)
        k = (K[:, 0] > .03) & (K[:, 0] < .20) & (K[:, 0] > 1.9 * K[:, 2])
        K[k, :3] = np.array(iris) * (K[k, 0] / K[k, 0].mean())[:, None] * 1.3
        K[:, :3] += (.0015 - K[:, :3]) * pente(14.2, 11.4, g)[:, None]          # la pupille, au bord fondu
        d.foreach_set('color', K.ravel())


# ------------------------------------------------------------------ nattes, écharpe
def natter(s, nom, chemins, ray, tons, brins=52, tour=.030, graine=5, fin=.55):
    """Des nattes à trois brins, faites de vrais cheveux. chemins : une liste de courbes (points, 3) dans le repère de la tête au repos."""
    r = np.random.default_rng(graine)
    lots = {}
    for q, K in enumerate(chemins):
        d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(K, axis=0), axis=1))]
        m = 110
        l = np.linspace(0, d[-1], m)
        K = np.stack([np.interp(l, d, K[:, i]) for i in range(3)], 1)
        K = gaussian_filter1d(K, 1.5, axis=0, mode='nearest')
        tan = unis(np.gradient(K, axis=0))
        e = [unis(np.cross(tan[0], [.31, .2, .93]))]                           # un repère qui ne vrille pas
        for i in range(1, m):
            e.append(unis(e[-1] - (e[-1] @ tan[i]) * tan[i]))
        e1 = np.array(e)
        e2 = np.cross(tan, e1)
        R_ = (ray if np.isscalar(ray) else ray[q]) * (1 - (1 - fin) * pente(.70, 1., l / d[-1])) * (.55 + .45 * pente(0, .020, l))
        f0 = r.uniform(0, math.tau)
        for k in range(3):
            f = f0 + math.tau * (l / (tour * (ray if np.isscalar(ray) else ray[q]) / .0036) + k / 3)
            C0 = K + e1 * (np.sin(f) * R_ * .62)[:, None] + e2 * (np.sin(2 * f) * R_ * .34)[:, None]
            a, u = r.uniform(0, math.tau, brins), np.sqrt(r.random(brins)) * .56
            t_ = 1.2 * l / d[-1] * math.tau
            c_ = C0[None] + (e1[None] * np.cos(a[:, None] + t_)[..., None] + e2[None] * np.sin(a[:, None] + t_)[..., None]) * (u[:, None] * R_)[..., None]
            c_ += np.cumsum(r.normal(0, .00005, c_.shape), 1)
            lots.setdefault(int(r.integers(len(tons))), []).append(c_)
    for i, L in lots.items():
        s.meches(nom, np.concatenate(L), fibre(tuple(tons[i]), nom), r0=.00016, r1=.00014)


def assombrir(o, k):
    """Une étoffe plus profonde, sans la recoudre."""
    for m in o.data.materials:
        N, L = m.node_tree.nodes, m.node_tree.links
        b = next((q for q in N if q.type == 'BSDF_PRINCIPLED'), None)
        e = b and b.inputs['Base Color']
        if e and e.is_linked:
            x = N.new('ShaderNodeVectorMath')
            x.operation = 'MULTIPLY'
            x.inputs[1].default_value = k
            L.new(e.links[0].from_socket, x.inputs[0])
            L.new(x.outputs[0], e)


def anneaux(s, chemins, ou, ray, laiton):
    """Quelques petits anneaux de laiton passés autour des nattes."""
    te, L, T0 = s.c.T['head'], s.c.L['head'], s.c.tete['head']
    for q, t in ou:
        K = chemins[q]
        i = int(np.clip(t * (len(K) - 1), 1, len(K) - 2))
        p, d = K[i], unis(K[i + 1] - K[i - 1])
        e1 = unis(np.cross(d, [.3, .2, .9]))
        e2 = np.cross(d, e1)
        an = np.linspace(0, math.tau, 20, endpoint=False)
        V = [te + (p + d * h + (e1 * math.cos(a) + e2 * math.sin(a)) * (ray * w) - T0) @ L.T for h, w in ((-.0045, 1.), (-.0040, 1.12), (.0040, 1.12), (.0045, 1.)) for a in an]
        o = A.maille('anneau', V, [[j * 20 + k, j * 20 + (k + 1) % 20, (j + 1) * 20 + (k + 1) % 20, (j + 1) * 20 + k] for j in range(3) for k in range(20)], laiton)
        G.epaissir(o, .0008)


def echarpe(s, col, tours, pan=None, graine=3):
    """Une écharpe de laine enroulée autour du cou : chaque tour est une bande froncée, ses plis filent le long d'elle, et le tour suivant se pose dessus.
    tours : (hauteur au-dessus de la base du cou, bascule vers l'avant, angle du point bas en degrés, demi-hauteur, demi-épaisseur, rayon à ne pas dépasser : le tour du haut serre le cou, celui du bas repose sur la poitrine). pan : (angle, longueur, largeur) du bout qui pend."""
    c = s.c
    cou = c.T['neck01']
    ar = P.arbre([o for o in (s.corps, s.che, getattr(s, 'gil', None), getattr(s, 'tab', None)) if o is not None])
    m_ = P.etoffe(col, 'echarpe', .96, 1500, .22, None, .22, .008)
    n, m = 300, 90
    a, f = np.linspace(0, math.tau, n, endpoint=False), np.linspace(0, math.tau, m, endpoint=False)
    r = np.random.default_rng(graine)
    pose, rangs = [], []
    for q, (h, bas, vers_, H, W, large) in enumerate(tours):
        a0 = math.radians(vers_)
        z = cou[2] + h - bas * (.5 + .5 * np.cos(a - a0)) ** 1.3
        D = np.c_[np.sin(a), -np.cos(a), 0 * a]
        R = np.zeros(n)
        for j in range(n):
            for dz in (-.7 * H, 0, .7 * H):
                o = np.array([cou[0], cou[1] + .004, z[j] + dz])
                t = ar.ray_cast(Vector(o + D[j] * .34), Vector(-D[j]), .34)
                R[j] = max(R[j], .34 - t[3] if t[0] is not None else .05)
        R = np.minimum(R, large * (1 + .10 * np.cos(a - a0)))
        R = np.maximum(gaussian_filter1d(R, 9, mode='wrap'), gaussian_filter1d(np.maximum(R, gaussian_filter1d(R, 5, mode='wrap')), 5, mode='wrap')) + W * .75
        lh = H * (.80 + .28 * np.cos(a - a0) + .07 * np.sin(3 * a + q))
        lw = W * (1 + .16 * np.sin(2 * a + 1.3 * q) + .10 * np.sin(5 * a + q))
        F_, A_ = np.meshgrid(f, a)
        # les plis : des crêtes vives et des creux ronds, qui dérivent en biais, s'ouvrent et se referment
        x = np.sin(F_) * 1.0
        w1 = .55 * np.sin(A_ * 2 + 1.1 * q + .6) + .35 * np.sin(A_ * 5 + 2.1 * q) + .22 * np.sin(A_ * 9 + q)
        cr = lambda p: 1 - 2 * np.abs(np.sin(p)) ** 1.1
        ph = r.uniform(0, math.tau, 6)
        w2 = .8 * np.sin(A_ * 3 + ph[0]) + .5 * np.sin(A_ * 7 + ph[1])
        pl = .70 * cr(x * 2.9 + w1 * 1.9 + ph[2]) * (.55 + .45 * np.sin(A_ * 4 + ph[3])) + .26 * cr(x * 5.6 - w2 * 1.7 + ph[4]) + .22 * np.sin(A_ * 13 + x * 4 + 3 * w1 + ph[5])
        am = .0052 * (.75 + .35 * np.sin(A_ * 3 + q)) * (.35 + .65 * np.clip(np.cos(F_) + .55, 0, 1))
        rr = R[:, None] + lw[:, None] * np.cos(F_) + pl * am
        zz = z[:, None] + lh[:, None] * np.sin(F_) * (1 + .05 * pl) + .004 * np.sin(A_ * 7 + q)
        V = np.stack([cou[0] + np.sin(A_) * rr, cou[1] + .004 - np.cos(A_) * rr, zz], 2)
        # devant et dessous, la laine se pose sur la poitrine
        for tour in range(3):
            if tour:                                                           # la laine se détend après chaque contact : ni corne ni accroc
                L_ = gaussian_filter1d(gaussian_filter1d(V, 5, axis=0, mode='wrap'), 2, axis=1, mode='wrap')
                k = np.linalg.norm(V - V0, axis=2)
                k = gaussian_filter1d(gaussian_filter1d(k, 6, axis=0, mode='wrap'), 6, axis=1, mode='wrap')[..., None]
                V = V + (L_ - V) * pente(.001, .006, k)
            V0 = V.copy() if not tour else V0
            for i in range(n):
                for j in range(m):
                    p, nn, _, d = ar.find_nearest(Vector(V[i, j]), .03)
                    if p is not None:
                        e = (V[i, j] - np.array(p)) @ np.array(nn)
                        if e < .0055:
                            V[i, j] += np.array(nn) * (.0055 - e)
        o = A.maille('echarpe', V.reshape(-1, 3), [[i * m + j, i * m + (j + 1) % m, (i + 1) % n * m + (j + 1) % m, (i + 1) % n * m + j] for i in range(n) for j in range(m)], m_)
        A.subdiv(o, 1)
        pose.append((R, z, lh, W))
        rangs.append(o)
    if pan:
        an, lg, la = pan
        an = math.radians(an)
        R, z, lh, W = pose[1]                                                  # il sort de sous le deuxième tour et passe sur le premier
        dessus = P.arbre([rangs[0]])
        j = int(an / math.tau * n) % n
        D = np.array([math.sin(an), -math.cos(an), 0])
        T_ = np.array([math.cos(an), math.sin(an), 0])
        nu, nv = 80, 90
        u, v = np.linspace(-1, 1, nu), np.linspace(0, 1, nv)
        dep = np.array([cou[0], cou[1] + .004, z[j]]) + D * (R[j] + W * .55)
        V = np.zeros((nv, nu, 3))
        for i, t in enumerate(v):
            larg = la * (.42 + .58 * pente(0, .7, t))
            q_ = dep + np.array([0, 0, .010 - lg * t]) + T_ * (.012 * math.sin(t * 2.4))
            pl = .0085 * (1 - .35 * t) * (np.cos(u * 6.3 + 1.2 * t + .4) + .45 * np.cos(u * 13 - 2.2 * t))
            V[i] = q_ + T_ * (u * larg)[:, None] + D * (pl + .010 - .012 * u * u)[:, None]
        q0 = np.zeros((nv, nu))                                                # il suit la poitrine et le tour du dessous, sans jamais les traverser
        for i in range(nv):
            for x_ in range(nu):
                for w in (ar, dessus):
                    k = w.ray_cast(Vector(V[i, x_] + D * .3), Vector(-D), .6)
                    if k[0] is not None:
                        q0[i, x_] = max(q0[i, x_], .3 - k[3] + .004)
        lisse = lambda g: gaussian_filter1d(gaussian_filter1d(g, 4, axis=0, mode='nearest'), 7, axis=1, mode='nearest')
        V += (lisse(q0) + np.maximum(0, lisse(np.maximum(0, q0 - lisse(q0)))) * 1.5)[..., None] * D
        o = A.maille('echarpe', V.reshape(-1, 3), [[i * nu + j, i * nu + j + 1, (i + 1) * nu + j + 1, (i + 1) * nu + j] for i in range(nv - 1) for j in range(nu - 1)], m_)
        G.epaissir(o, .0040)


# ------------------------------------------------------------------ les personnes
def corps_keeper():
    """La trentaine, le visage plein, les pommettes hautes, la bouche bien dessinée, un sourire tranquille."""
    t = [('head/head-oval', .55), ('head/head-scale-vert-decr', .30), ('forehead/forehead-scale-vert-decr', .30), ('chin/chin-triangle', .30), ('chin/chin-jaw-drop-decr', .35), ('chin/chin-height-decr', .25), ('nose/nose-point-width-decr', .20), ('mouth/mouth-upperlip-height-incr', .20), ('mouth/mouth-lowerlip-height-incr', .12), ('mouth/mouth-scale-horiz-incr', .15), ('chin/chin-width-decr', .40), ('chin/chin-bones-decr', .30), ('nose/nose-scale-horiz-decr', .15),
         (U + 'mouth-corner-puller', .54), (U + 'eyebrows-left-extern-up', .20), (U + 'eyebrows-right-extern-up', .28), (U + 'eye-left-slit', .06), (U + 'eye-right-slit', .10)]
    t += deux('cheek/cheek-volume-incr', .12) + deux('cheek/cheek-bones-incr', .40) + deux('eyes/eye-scale-incr', .12) + deux('eyes/eye-height2-incr', .15)
    return C.charger(sexe='female', muscle=.50, poids=.66, vieux=.06, taille=.55, origines={'african': 1.}, plus=t)


def corps_artisan():
    """La cinquantaine, la peau mate, le nez fort et droit, la mâchoire carrée, des plis au coin des yeux."""
    t = [('head/head-oval', .30), ('head/head-rectangular', .10), ('head/head-fat-decr', .35), ('chin/chin-prominent-incr', .15), ('nose/nose-hump-incr', .45), ('nose/nose-scale-vert-incr', .25), ('nose/nose-scale-depth-incr', .20), ('nose/nose-scale-horiz-decr', .10), ('neck/neck-scale-horiz-incr', .20),
         (U + 'mouth-corner-puller', .45), (U + 'eye-left-slit', .02), (U + 'eye-right-slit', .06), (U + 'eyebrows-left-down', .30), (U + 'eyebrows-right-down', .22), ('nose/nose-point-width-decr', .30), ('forehead/forehead-scale-vert-decr', .20)]
    t += deux('eyes/eye-bag-incr', .32) + deux('cheek/cheek-bones-incr', .50) + deux('cheek/cheek-inner-decr', .35) + deux('eyes/eye-height2-incr', .10)
    return C.charger(sexe='male', muscle=.68, poids=.42, vieux=.44, taille=.60, origines={'caucasian': .80, 'asian': .10, 'african': .10}, plus=t)


def coiffe_keeper(s, peau, obst, tire=False):
    """Des nattes fines, relevées sur le haut de la tête et enroulées ; quelques-unes retombent devant les oreilles. Trois anneaux de laiton. tire : le front dégagé, des nattes plus fines, plaquées, tirées loin en arrière."""
    d, zone = cuir_chevelu(s, peau)
    ze, yf = peau.ze, peau.yf
    r = np.random.default_rng(6)
    haut = peau.V[:, 2].max()
    Q, N, _ = peau.semer(6000, d, 21, zone)
    # une natte tous les treize millimètres : on écarte les racines trop voisines
    im = s.implante(Q)
    bord = np.where((im > .80) & (im < .97))[0]
    pris = [int(bord[np.abs(Q[bord, 0]).argmin()])]                            # la première rangée suit la lisière, les autres viennent derrière
    dist = np.linalg.norm(Q - Q[pris[0]], axis=1)
    while dist[bord].max() > (.0074 if tire else .0086):
        k = int(bord[dist[bord].argmax()])
        pris.append(k)
        dist = np.minimum(dist, np.linalg.norm(Q - Q[k], axis=1))
    while dist.max() > (.0098 if tire else .0125):
        k = int(dist.argmax())
        pris.append(k)
        dist = np.minimum(dist, np.linalg.norm(Q - Q[k], axis=1))
    B, M = Q[pris], N[pris]
    noue = np.array([-.010, yf + .128, haut - .002])                            # là où tout se rassemble, en arrière du sommet
    if tire:
        noue = np.array([-.004, yf + .150, haut - .010])
    boule = noue + ([0, .014, .026] if tire else [0, .012, .020])
    tons = [(.0070, .0048, .0038), (.0130, .0080, .0055), (.0045, .0036, .0032)]
    ch, ray, libres = [], [], []
    for i, (q, w) in enumerate(zip(B, M)):
        libre = yf + .042 < q[1] < yf + .080 and q[2] < ze + .062 and abs(q[0]) > .045 and len(libres) < 7 and r.random() < .5
        if libre:                                                              # elle retombe devant l'oreille
            sg = np.sign(q[0])
            L = r.uniform(.12, .20)
            t = np.linspace(0, 1, 40)[:, None]
            K = q + w * (.012 * np.sin(np.minimum(1, t * 3) * math.pi / 2)) + np.array([sg * .018, -.006, 0]) * np.sin(t * 2.2) - Z * L * t ** 1.25 + np.array([1, .5, 0]) * .0035 * np.sin(t * 7 + i)
            libres.append(len(ch))
        else:
            t = np.linspace(0, 1, 34)[:, None]
            K = q * (1 - t) + (noue + r.normal(0, .010, 3)) * t
            pose_ = np.linspace(0, 1, 34) * np.linalg.norm(q - noue)
            pose_ = (-.0032 + .0066 * pente(-.004, .040, pose_)) if tire else -.0034 + .0086 * pente(-.004, .017, pose_)                 # elle naît sous le duvet de la lisière et prend son épaisseur en reculant
            K = np.r_[peau.dehors(K[None], pose_[None], 3)[0], [noue + r.normal(0, .008, 3) + [0, 0, .012]]]
            K = gaussian_filter1d(K, 2.0, axis=0, mode='nearest')
            K[:-2] = peau.dehors(K[None, :-2], pose_[None, :-1] * .85, 2)[0]
        ch.append(K)
        ray.append((.0037 if tire else .0048) if not libre else .0033)
    nb = 38 if tire else 24
    tr = r.permutation(nb)
    for i in range(nb):                                                        # le chignon : les nattes réunies, plus grosses, enroulées les unes sur les autres
        ax = unis(np.array([.25, .30, 1.]) + r.normal(0, .42, 3))
        e1 = unis(np.cross(ax, [1., .2, 0]))
        e2 = np.cross(ax, e1)
        h_ = -.86 + 1.72 * tr[i] / (nb - 1)
        f = r.uniform(0, math.tau) + np.linspace(0, r.uniform(3.4, 5.6), 70)[:, None]
        rb = (.053 if tire else .045) * math.sqrt(1 - .72 * h_ * h_) * r.uniform(.92, 1.05)
        ch.append(boule + ((e1 * np.cos(f) + e2 * np.sin(f)) * rb + ax * h_ * (.041 if tire else .034)) * np.array([1.18, 1.05, .92]))
        ray.append(.0064 if tire else .0072)
    natter(s, 'nattes', ch, np.array(ray), tons, brins=80)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=20, radius=1, location=tuple(s.c.point('head', boule)))      # le cœur du chignon : aucun jour entre deux nattes
    o = bpy.context.object
    o.name, o.scale = 'coeur', (.050, .044, .038) if tire else (.048, .042, .036)
    o.data.materials.append(P.matiere((.006, .005, .004), 'coeur', .95))
    o.data.shade_smooth()
    anneaux(s, ch, [(libres[0], .55), (libres[-1], .45), (libres[len(libres) // 2], .70)], .0037, P.laiton())
    print(len(ch), 'nattes dont', len(libres), 'libres', flush=True)
    # le duvet tendu vers chaque natte : la raie entre deux nattes reste nette, sans peau nue
    Q, N, r2 = peau.semer(int(52000 * DENSE), d, 2, zone)
    k = cKDTree(B).query(Q)[1]
    t = np.linspace(0, 1, 6)[None, :, None]
    K = Q[:, None] * (1 - t) + (B[k] + M[k] * .003 + r2.normal(0, .0012, Q.shape))[:, None] * t
    K = peau.dehors(K, .0006)
    s.meches('cheveux', K, fibre(tons[0], 'cheveux'), r0=.00006, r1=.00004)


def coiffe_artisan(s, peau, obst):
    """Des cheveux courts et souples, relevés du front, noirs, gris aux tempes ; la barbe courte, poivre et sel, la moustache plus sombre."""
    d, zone = cuir_chevelu(s, peau)
    ze, yf = peau.ze, peau.yf
    Gq, Gn, _ = peau.semer(900, d, 11, zone)
    rg = np.random.default_rng(4).normal(0, 1, (len(Gq), 3))
    dessus = lambda Q: pente(ze + .035, ze + .080, Q[:, 2])

    def champ(x, t, Q):
        h = dessus(Q)
        dev = pente(yf + .060, yf + .020, Q[:, 1]) * h
        v = np.c_[np.sign(Q[:, 0]) * .16 + .38 * h, .62 + .30 * h, -.62 * (1 - h) + h * (.10 - .95 * t) + .95 * dev * (.8 - t)]
        v += .50 * ondes(Q, 9, .030) * (.4 + .6 * h[:, None]) * (1 - .6 * dev[:, None]) + .08 * rg
        return unis(v)
    L = (.009 + .046 * dessus(Gq) * np.exp(-(Gq[:, 0] / .062) ** 2)) * (1 + .10 * rg[:, 2])
    K = guider(Gq, Gn, L, champ, 14, [peau.arbre], [.0028], .50, .74)
    Q, N, r = peau.semer(int(62000 * DENSE), d, 1, zone)
    B, pr = garnir(peau, Q, N, r, K, np.ones(len(Q)), touffe=110, lien=.82, pointe=.26, boucle=.0030, tours=.8, serre=.9, fou=.03, epais=.0040)
    gris = np.clip(.05 + .50 * pente(ze + .058, ze + .012, Q[:, 2]) * pente(yf + .035, yf + .060, Q[:, 1]), 0, 1)
    k = r.random(len(Q)) < gris
    teindre(s, 'cheveux', B[~k], pr[~k], [(.0085, .0060, .0048), (.0170, .0115, .0080), (.0050, .0042, .0038)], [.5, .25, .25], 1.1)
    teindre(s, 'cheveux-gris', B[k], pr[k], [(.27, .255, .24), (.17, .16, .15)], [.6, .4], 1.1)
    barbe(s, peau, [(.0100, .0072, .0058), (.055, .046, .040), (.36, .345, .33)], [.62, .20, .18], n=44000, longue=.013, courte=.0065, boucle=.0005, tours=1.4, blanc_au_menton=1.9, gros=1.05, zones=dict(cou=.012))


def habits_keeper():
    """Une chemise bleu nuit, un gilet de drap vert mousse, une écharpe jaune miel."""
    def vetir():
        q = PHOTOS['keeper']
        s = GN.vetu(q['corps'](), 6, q['peau'], (.080, .070, .055), (.016, .023, .046), 1.60, -.035, .30)
        GN.drap(s, (.040, .050, .015), (.075, .042, .022))
        G.tombe(s)
        GN.poser_gilet(s)
        return s
    s = V_.cousu('habits', vetir)
    G.cuirs_(s)
    I.sans_lambeaux(s.gil)
    return s


def habits_artisan():
    """Une chemise couleur de cendre, le tablier de cuir de la forge et ses bretelles, une écharpe rouille."""
    def vetir():
        q = PHOTOS['artisan']
        s = GN.vetu(q['corps'](), -7, q['peau'], (.062, .060, .058), (.034, .031, .030), 1.55, -.035, .32)
        G.tombe(s)
        s.peausserie, s.ganse, s.laiton = P.cuir((.120, .062, .030), 'tablier', .58, .8), P.cuir((.050, .028, .016), 'ganse', .55, .6), P.laiton()
        s.tab = G.tablier_cuir(s, s.peausserie, s.ganse, s.laiton, s.c.T['spine04'][2] + .045)
        G.epaissir(s.tab, .0032)
        return s
    s = V_.cousu('habits', vetir)
    return s


PHOTOS = dict(
    keeper=dict(corps=corps_keeper, peau=(.150, .072, .042), habits=habits_keeper, coiffe=coiffe_keeper, sombre=dict(gil=(.60, .48, .62)), echarpe=((.400, .230, .036), [(-.022, .064, 14, .033, .017, .112), (.002, .048, -26, .025, .016, .092), (.018, .030, 30, .017, .013, .078)], (24, .20, .050)), cuir=(.022, .014, .010), iris=(.050, .025, .012), front=dict(haut=.050, flou=.009, patte=.36), tete=(3, -2, 3), regard=(.35, -4, .02),
                sourcils=dict(ton=(.020, .013, .010), n=560, epais=.0033, haut=.0158, arc=.0056, large=(-.0150, .0270))),
    artisan=dict(corps=corps_artisan, peau=(.250, .128, .072), habits=habits_artisan, coiffe=coiffe_artisan, echarpe=((.150, .038, .018), [(-.010, .084, -12, .038, .018, .122), (.006, .060, 24, .026, .016, .100), (.014, .030, -30, .017, .013, .086)], None, 8), cuir=(.050, .034, .026), iris=(.060, .032, .016), rides=.6, cils=.55, front=dict(haut=.047, tempes=.013, flou=.016), tete=(8, -3, -2), regard=(1.1, -4, .12),
                 sourcils=dict(ton=(.026, .019, .015), n=700, epais=.0043, haut=.0122, arc=.0022, queue=.0030, monte=.0040, gros=1.15, large=(-.0180, .0265))),
)


# ------------------------------------------------------------------ l'atelier
def preparer(n):
    """Son corps, sa peau et sa façon de tenir la tête, partout où l'atelier du village prend ceux de ses habitants."""
    p = PHOTOS[n]
    I.BRUN = p['cuir']
    droit, a = PREMIERS['droit'], p['tete']

    def tenue(c, bras=.22, tourne=0):
        q = droit(c, bras, tourne)
        q['tete'] = rot(Z, a[0]) @ rot(Y, a[2]) @ rot(X, a[1])
        c.poser(q)
        return q
    GC.droit = tenue
    I.charger = lambda *a_, **k: p['corps']()
    I.peau = lambda *a_, **k: PREMIERS['peau'](p['peau'], **{q: v for q, v in k.items() if q == 'paume'})
    I.tete = lambda *a_, **k: []

    def teinter(s):                                                            # chaque point de la peau garde son numéro : le visage peut encore changer après la couture
        PREMIERS['teinter'](s)
        s.corps.data.attributes.new('rang', 'INT', 'POINT').data.foreach_set('value', np.array(s.corps['idx'], np.int32))
    I.teinter = teinter
    I.simuler = lambda s, cle, **k: PREMIERS['simuler'](s, f'p{n}-{cle}', **k)          # sa chute de tissu à elle, pas celle d'Isaure
    G.aplomb = lambda c, bras=.19, tourne=8: tenue(c, max(.20, bras * .8))
    V_.cousu = lambda nom, f: PREMIERS['cousu'](f'photo-{n}-{nom}', f)
    return p


def coudre(n):
    p = preparer(n)
    s = p['habits']()
    for o in list(bpy.data.objects):
        if o.type == 'ARMATURE' or o.name.startswith(('choc', 'obs', 'collants')):
            bpy.data.objects.remove(o)
    P.garder(s, travail(f'photo-{n}'))


def nue(n):
    """La tête et les épaules, sans un habit : de quoi juger un visage en une minute."""
    p = preparer(n)
    c = p['corps']()
    GC.droit(c)
    s = A.Personne(c, I.peau())
    s.simule()
    I.teinter(s)
    return s


def retoucher(s, c):
    """Un trait, une expression changés depuis la couture : la tête seule bouge, les habits restent."""
    d = c.V - s.c.V
    d *= pente(s.c.tete['neck02'][2], s.c.tete['head'][2], s.c.V[:, 2])[:, None]
    if np.abs(d).max() < 1e-6:
        return
    me = s.corps.data
    k, V = np.zeros(len(me.vertices), np.int32), np.zeros(len(me.vertices) * 3, np.float32)
    me.attributes['rang'].data.foreach_get('value', k)
    me.vertices.foreach_get('co', V)
    me.vertices.foreach_set('co', (V.reshape(-1, 3) + d[k] @ s.c.L['head'].T).astype(np.float32).ravel())
    me.update()
    s.c.V, s.c.N = s.c.V + d, c.N
    print('visage retouché', round(float(np.abs(d).max() * 1000), 1), 'mm', flush=True)


def rendre(n, sortie, spp=110, cote=1536, taille=640, tour=12., tete_seule=False):
    p = preparer(n)
    s = nue(n) if tete_seule else P.reprendre(travail(f'photo-{n}'))
    if not tete_seule:
        retoucher(s, p['corps']())
        for o in [o for o in bpy.data.objects if o.name.startswith('echarpe')]:
            bpy.data.objects.remove(o)
        echarpe(s, *p['echarpe'])
        for k, v in p.get('sombre', {}).items():
            assombrir(getattr(s, k), v)
    t0 = time.time()
    lisiere(s, **p.get('front', {}))
    peau = Peau(s)
    obst = []
    if not tete_seule:
        dg = bpy.context.evaluated_depsgraph_get()
        V, F = [], []
        for o in bpy.data.objects:
            if o.type == 'MESH' and o.name.split('.')[0] in ('chemise', 'tee', 'gilet', 'echarpe') and not o.hide_render:
                me = o.evaluated_get(dg).to_mesh()
                M = np.array(o.matrix_world)
                v = np.array([q.co for q in me.vertices]) @ M[:3, :3].T + M[:3, 3]
                F += [[i + len(V) for i in q.vertices] for q in me.polygons]
                V += peau.vers(v).tolist()
        if V:
            obst = [BVHTree.FromPolygons(V, F)]
    p['coiffe'](s, peau, obst)
    avant = set(bpy.data.objects)
    I.cils(s, G.poil(tuple(np.array(p['sourcils']['ton']) * .35), 'cil'))
    for o in set(bpy.data.objects) - avant if p.get('cils') else ():           # plus courts : chaque cil se ramasse vers sa racine
        a, d = o.data.attributes['position'].data, np.array([(q.first_point_index, q.points_length) for q in o.data.curves])
        h = np.zeros(len(a) * 3, np.float32)
        a.foreach_get('vector', h)
        h = h.reshape(-1, 3)
        k = np.repeat(h[d[:, 0]], d[:, 1], 0)
        a.foreach_set('vector', (k + (h - k) * p['cils']).ravel())
    sourcils(s, peau, **p['sourcils'])
    if p.get('rides'):
        rides(s, peau, p['rides'])
    regard(s, p['iris'], s.c.T['head'] + np.array(p['regard']))
    bpy.context.view_layer.update()
    yeux = [s.c.point('head', q) for q in peau.oeil]
    c, e = np.mean(yeux, 0), np.linalg.norm(yeux[0] - yeux[1]) / .062
    for o in list(bpy.context.scene.objects):
        if o.type in ('LIGHT', 'CAMERA', 'ARMATURE'):
            bpy.data.objects.remove(o)
    print('coiffé', round(time.time() - t0, 1), 's, échelle', round(float(e), 3), flush=True)
    if os.environ.get('CADRE'):                                                # x0,y0,x1,y1 : un détail seulement, pour l'agrandir
        rd = bpy.context.scene.render
        rd.use_border, (rd.border_min_x, rd.border_min_y, rd.border_max_x, rd.border_max_y) = True, map(float, os.environ['CADRE'].split(','))
    PO.prendre(c, e, sortie, spp, tour, cote, taille)


def ranger(n, maitre, dossier):
    """La grande et la petite image, à la meilleure qualité qui ne dépasse pas le poids de celles du dépôt."""
    from io import BytesIO
    from PIL import Image
    im = Image.open(maitre).convert('RGB')
    for nom, t in ((f'{n}.webp', 640), (f'{n}-s.webp', 192)):
        borne = os.path.getsize(os.path.join(ICI, '..', '..', '..', 'assets', 'renaissance', nom))
        q = im if im.width == t else im.resize((t, t), Image.LANCZOS)
        for k in range(92, 40, -1):
            b = BytesIO()
            q.save(b, 'WEBP', quality=k, method=6)
            if b.tell() <= borne:
                break
        assert b.tell() <= borne, nom
        with open(os.path.join(dossier, nom), 'wb') as f:
            f.write(b.getvalue())
        print(nom, 'qualité', k, b.tell(), 'octets, au plus', borne, flush=True)


PREMIERS = dict(simuler=I.simuler, teinter=I.teinter, droit=GC.droit, charger=I.charger, peau=I.peau, cousu=V_.cousu)

if __name__ == '__main__':
    t = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    q, n, a = sys.argv[1], sys.argv[2], sys.argv[3:]
    if q == 'coudre':
        coudre(n)
    elif q == 'ranger':
        ranger(n, *a)
    else:
        nb = [f(v) for f, v in zip((int, int, int, float), a[1:])]
        if q == 'visage':
            nb = nb + [24, 640, 640, 12.][len(nb):]
        rendre(n, a[0], *nb, tete_seule=q == 'visage')
    print(q, n, round(time.time() - t, 1), 's', flush=True)
