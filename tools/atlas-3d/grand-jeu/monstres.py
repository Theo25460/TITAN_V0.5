# Les monstres du brouillard : le rôdeur (petit, rapide), le griffu (moyen), le massif (lourd) et le colosse (le grand). Tout est tracé par ce fichier : aucun modèle, aucune image d'ailleurs.
# Un corps = des volumes fondus ensemble (distance signée), une peau posée dessus puis allégée, et des cornes, griffes et épines tirées une à une. Un squelette, puis des gestes calculés : les pieds posés restent où ils sont.
# usage : python monstres.py <dossier donnees> [nom …]        repère : x à gauche, y en haut, z devant ; mètres
import sys, os, json, gzip, struct
import numpy as np
from skimage import measure
import bpy

E, IPS = 1e-9, 24
V = lambda *a: np.array(a, float)
PEAU, CENDRE, LUEUR = 0., 1., 2.                                               # les trois matières : la peau de fumée, la corne pâle, ce qui luit


# ------------------------------------------------------------------ sculpter
class Corps:
    def __init__(s, nom, pas, fondu, budget, loin):
        s.nom, s.pas, s.k, s.budget, s.loin = nom, pas, fondu, budget, loin
        s.os, s.parent, s.L, s.tubes, s.yeux, s.volutes, s.gestes, s.trous = {}, {}, [], [], [], [], {}, []

    def o(s, nom, p, parent=None):
        s.os[nom], s.parent[nom] = V(*p), parent

    def deux(s, nom, p, parent, paire=True):
        for c, k in (('G', 1), ('D', -1)):
            s.o(nom + c, (p[0] * k, p[1], p[2]), parent + c if paire else parent)

    # un volume : os qui le porte, matière, effiloche (0 plein, 1 se défait en fumée)
    def c(s, a, b, ra, rb, os, mat=PEAU, ef=0., plat=(1, 1, 1)):
        a, b, q = V(*a), V(*b), V(*plat)

        def d(P):
            x, A, B = P / q, a / q, b / q
            ab = B - A
            t = np.clip(((x - A) @ ab) / (ab @ ab + E), 0, 1)
            return (np.linalg.norm(x - A - t[:, None] * ab, axis=1) - (ra + (rb - ra) * t)) * q.min()
        s.L.append((d, os, mat, ef if np.ndim(ef) else (ef, ef), a, b))

    def b(s, c, r, os, mat=PEAU, ef=0., pitch=0.):
        c, r, R = V(*c), V(*r), rx(pitch)

        def d(P):
            q = (P - c) @ R / r
            k = np.linalg.norm(q, axis=1)
            return (k - 1) * r.min() * np.clip(k, .3, 1.6)
        s.L.append((d, os, mat, (ef, ef), c, c + V(0, 1e-3, 0)))

    def paire(s, quoi, *a, **m):
        """Le même volume des deux côtés."""
        for c, k in (('G', 1), ('D', -1)):
            w = lambda p: (p[0] * k, p[1], p[2])
            if quoi == 'c':
                s.c(w(a[0]), w(a[1]), a[2], a[3], a[4] + (c if a[4] in s.pairs else ''), *a[5:], **m)
            else:
                s.b(w(a[0]), a[1], a[2] + (c if a[2] in s.pairs else ''), *a[3:], **m)

    @property
    def pairs(s):
        return {n[:-1] for n in s.os if n.endswith('G') and n[:-1] + 'D' in s.os}

    # corne, griffe, épine, dent : un tube qui s'affine ; loin, il n'a que trois côtés
    def tube(s, pts, r0, r1, os, mat=CENDRE, cotes=5, ef=0., loin=True, double=True, plat=None):
        for c, k in ((('G', 1), ('D', -1)) if double else (('', 1),)):
            s.tubes.append(([V(p[0] * k, p[1], p[2]) for p in pts], r0, r1, os + (c if os in s.pairs else ''), mat, cotes, ef, loin, plat))

    def d(s, P, tout=False):
        D = np.array([f(P) for f, *_ in s.L])
        def fondre(D, k):
            m = D.min(0)
            return m - k * np.log(np.exp(-(D - m) / k).sum(0))
        dur = np.array([l[2] == CENDRE for l in s.L])                          # l'os du crâne garde ses arêtes ; la chair, elle, se fond
        r = fondre(np.stack([fondre(D[~dur], s.k), fondre(D[dur], s.k * .32)]), s.k * .45)
        for f in s.trous:
            r = np.maximum(r, -f(P))
        return (r, D) if tout else r


def rx(a): c, s = np.cos(a), np.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])       # a > 0 : le nez descend
def ry(a): c, s = np.cos(a), np.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])       # a > 0 : vers la gauche
def rz(a): c, s = np.cos(a), np.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])


def pente(f, P, e):
    g = np.stack([f(P + e * np.eye(3)[k]) - f(P - e * np.eye(3)[k]) for k in range(3)], -1)
    return g / (np.linalg.norm(g, axis=1)[:, None] + E)


def alleger(P, I, but):
    m = bpy.data.meshes.new('f'); m.from_pydata(P.tolist(), [], I.tolist())
    o = bpy.data.objects.new('f', m); bpy.context.scene.collection.objects.link(o)
    d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, but / len(I)); d.use_collapse_triangulate = True
    q = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); q.calc_loop_triangles()
    return np.array([v.co for v in q.vertices]), np.array([t.vertices for t in q.loop_triangles])


def tubes(C, loin):
    P, N, I, Q, M, F, b = [], [], [], [], [], [], 0
    for pts, r0, r1, os, mat, cotes, ef, vu, plat in C.tubes:
        if loin and not vu:
            continue
        if loin:
            cotes, pts = 3, (pts if len(pts) < 4 else [pts[0], pts[len(pts) // 2], pts[-1]])
        pts = np.array(pts); n = len(pts) - 1
        L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]; L /= L[-1]
        u = None
        for i in range(n):
            t = pts[min(i + 1, n)] - pts[max(i - 1, 0)]; t /= np.linalg.norm(t)
            u = np.cross(t, V(.13, .2, 1) if abs(t[2]) < .8 else V(1, .2, 0)) if u is None else u - t * (u @ t); u /= np.linalg.norm(u); v = np.cross(t, u)
            r = r0 + (r1 - r0) * L[i]
            for j in range(cotes):
                a = 2 * np.pi * j / cotes; w = np.cos(a) * u + np.sin(a) * v
                off = w * r if plat is None else w * r * V(*plat)
                P.append(pts[i] + off); N.append(w)
            Q += [os] * cotes; M += [mat] * cotes; F += [ef * L[i]] * cotes
        P.append(pts[-1]); N.append(t); Q.append(os); M.append(mat); F.append(ef)
        for i in range(n - 1):
            for j in range(cotes):
                k = (j + 1) % cotes; q = [b + i * cotes + j, b + i * cotes + k, b + (i + 1) * cotes + k, b + (i + 1) * cotes + j]
                I += [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]
        for j in range(cotes):
            I.append([b + (n - 1) * cotes + j, b + (n - 1) * cotes + (j + 1) % cotes, b + n * cotes])
        b = len(P)
    if not P:
        return None
    P, N, I = np.array(P), np.array(N), np.array(I)
    f = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]); g = (f * N[I].mean(1)).sum(1) < 0; I[g] = I[g][:, ::-1]
    return P, N, I, Q, np.array(M), np.array(F)


def peau(C, loin):
    a = np.min([np.minimum(l[4], l[5]) for l in C.L], 0) - .3 * C.echelle - .06; b = np.max([np.maximum(l[4], l[5]) for l in C.L], 0) + .3 * C.echelle + .06
    if not hasattr(C, 'dense'):
        n = np.ceil((b - a) / C.pas).astype(int) + 1
        G = np.stack(np.meshgrid(*[np.arange(k) for k in n], indexing='ij'), -1).reshape(-1, 3) * C.pas + a
        D = np.concatenate([C.d(g) for g in np.array_split(G, max(1, len(G) // 150000))]).reshape(n)
        P, I, _, _ = measure.marching_cubes(D.astype(np.float32), 0, spacing=(C.pas,) * 3); C.dense = P + a, I
    P, I = alleger(*C.dense, C.loin if loin else C.budget)
    N = pente(C.d, P, C.pas * .8)
    f = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]); g = (f * N[I].mean(1)).sum(1) < 0; I[g] = I[g][:, ::-1]
    _, D = C.d(P, True)
    noms = list(C.os); W = np.full((len(P), len(noms)), 1e9)
    for i, l in enumerate(C.L):
        j = noms.index(l[1]); W[:, j] = np.minimum(W[:, j], D[i])
    W = np.exp(-(W - W.min(1, keepdims=True)) / (.045 * C.echelle)); W[W < .02] = 0
    w = np.exp(-(D - D.min(0)) / (C.k * .7)); w /= w.sum(0)
    M = np.einsum('ij,i->j', w, [l[2] for l in C.L]); F = np.zeros(len(P))
    for i, l in enumerate(C.L):
        ab = l[5] - l[4]; t = np.clip(((P - l[4]) @ ab) / (ab @ ab + E), 0, 1); F += w[i] * (l[3][0] + (l[3][1] - l[3][0]) * t)
    return P, N, I, W, M, F


def creux(C, P, N):
    """Ce qui est au fond d'un pli reçoit moins de ciel."""
    a = np.ones(len(P))
    for h, k in ((.05, .35), (.13, .35), (.30, .30)):
        h *= C.echelle; a -= k * (1 - np.clip(C.d(P + N * h) / h, 0, 1))
    return np.clip(a, 0, 1)


def maille(C, loin):
    P, N, I, W, M, F = peau(C, loin); A = creux(C, P, N); t = tubes(C, loin); noms = list(C.os)
    if t:
        Pt, Nt, It, Q, Mt, Ft = t; w = np.zeros((len(Pt), len(noms))); w[np.arange(len(Pt)), [noms.index(q) for q in Q]] = 1
        At = np.clip(.45 + .55 * np.clip(C.d(Pt + Nt * .02) / (.10 * C.echelle), 0, 1), 0, 1)
        I = np.concatenate([I, It + len(P)]); P, N, W, M, F, A = [np.concatenate(x) for x in ((P, Pt), (N, Nt), (W, w), (M, Mt), (F, Ft), (A, At))]
    o = np.argsort(-W, 1)[:, :2]; w = np.take_along_axis(W, o, 1); w = w[:, 0] / w.sum(1)
    return P, N, I, o, w, M, F, A


# ------------------------------------------------------------------ poser
class Pose:
    """Une posture : chaque os tourne autour de son articulation ; un membre peut aussi viser un point (deux os, la troisième longueur se calcule)."""
    def __init__(s, C): s.C, s.R, s.G, s.T = C, {}, {}, {}

    def t(s, os, x=0., y=0., z=0.): s.R[os] = ry(y) @ rx(x) @ rz(z) @ s.R.get(os, np.eye(3)); return s
    def d(s, os, v): s.T[os] = V(*v) + s.T.get(os, 0); return s

    def g(s, os):
        if os not in s.G:
            p = s.C.os[os]; R, t = s.R.get(os, np.eye(3)), p + s.T.get(os, 0)
            if s.C.parent[os]:
                Rp, tp = s.g(s.C.parent[os]); R, t = Rp @ R, Rp @ t + tp
            s.G[os] = R, t - R @ p
        return s.G[os]

    def ou(s, os, p=None): R, t = s.g(os); return R @ (s.C.os[os] if p is None else V(*p)) + t

    def vise(s, haut, bas, bout, but, pole):
        """haut et bas : les deux os ; bout : le nom de l'articulation du bout ; but : où elle va ; pole : de quel côté le coude ou le genou sort."""
        O = s.C.os; Rp, _ = s.g(s.C.parent[haut]); A = s.ou(s.C.parent[haut], O[haut]); l1, l2 = np.linalg.norm(O[bas] - O[haut]), np.linalg.norm(O[bout] - O[bas])
        v = V(*but) - A; L = np.clip(np.linalg.norm(v), abs(l1 - l2) + 1e-3, (l1 + l2) * .995); v /= np.linalg.norm(v); B = A + v * L
        q = V(*pole); q = q - v * (q @ v); q /= np.linalg.norm(q) + E; c = (l1 * l1 + L * L - l2 * l2) / (2 * l1 * L); K = A + v * l1 * c + q * l1 * np.sqrt(max(0, 1 - c * c))
        for os, p, a, b in ((haut, O[haut], A, K), (bas, O[bas], K, B)):
            r = entre(Rp @ (O[bas] - O[haut] if os == haut else O[bout] - O[bas]), b - a) @ Rp; s.G[os] = r, a - r @ p
        return B

    def plat(s, os, R):
        """Un pied, un poing : son attache suit le membre, son orientation est donnée."""
        E_ = s.ou(s.C.parent[os], s.C.os[os]); s.G[os] = R, E_ - R @ s.C.os[os]; return s

    def finir(s): return [s.g(o) for o in s.C.os]


def entre(a, b):
    a, b = a / np.linalg.norm(a), b / np.linalg.norm(b); v = np.cross(a, b); c = a @ b
    if c < -.9999:
        return rx(np.pi)
    K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + c)


def cle(t, *K):
    """La valeur à l'instant t entre des clés (instant, valeur[, façon]). Façons : doux (par défaut), part (accélère jusqu'au choc), pose (arrive vite et s'amortit), saute (droit)."""
    if t <= K[0][0]:
        return np.asarray(K[0][1], float)
    for (a, x, *_), (b, y, *f) in zip(K, K[1:]):
        if t <= b:
            u = (t - a) / (b - a); f = f[0] if f else 'doux'
            u = {'doux': u * u * (3 - 2 * u), 'part': u ** 2.6, 'pose': 1 - (1 - u) ** 2.6, 'saute': u}[f]
            return np.asarray(x, float) * (1 - u) + np.asarray(y, float) * u
    return np.asarray(K[-1][1], float)


def foulee(u, pas, appui, leve, avance=0.):
    """Un pied dans son cycle : posé, il recule exactement comme le sol défile ; en l'air, il revient devant. Rend (z, y, bascule)."""
    u %= 1.
    if u < appui:
        return avance + pas * appui * (.5 - u / appui), 0., .0
    k = (u - appui) / (1 - appui); e = k * k * (3 - 2 * k); s = np.sin(np.pi * k ** .8)
    return avance + pas * appui * (-.5 + e) , leve * s, (1 - k) * s


S2 = lambda u, d=0.: np.sin(2 * np.pi * (u + d))


# ------------------------------------------------------------------ le rôdeur : bas, long, une crête d'épines, il bondit
def rodeur():
    C = Corps('rodeur', .013, .022, 1700, 330); C.echelle = .8
    C.o('bassin', (0, .62, -.40)); C.o('dos', (0, .68, -.06), 'bassin'); C.o('poitrail', (0, .66, .26), 'dos'); C.o('cou', (0, .72, .42), 'poitrail'); C.o('tete', (0, .74, .66), 'cou'); C.o('machoire', (0, .685, .70), 'tete')
    C.o('queue1', (0, .66, -.54), 'bassin'); C.o('queue2', (0, .66, -.84), 'queue1'); C.o('queue3', (0, .62, -1.14), 'queue2')
    C.deux('epaule', (.13, .62, .30), 'poitrail', False); C.deux('avant', (.20, .36, .18), 'epaule'); C.deux('main', (.19, .07, .30), 'avant')
    C.deux('cuisse', (.11, .60, -.42), 'bassin', False); C.deux('jarret', (.17, .40, -.24), 'cuisse'); C.deux('canon', (.17, .25, -.56), 'jarret'); C.deux('pied', (.17, .06, -.44), 'canon')
    # le tronc : haut au garrot, creusé au ventre
    C.c((0, .66, -.40), (0, .70, -.08), .115, .105, 'bassin', plat=(.92, 1.1, 1)); C.c((0, .70, -.08), (0, .67, .24), .11, .155, 'dos', plat=(.92, 1.15, 1)); C.b((0, .64, .26), (.15, .20, .20), 'poitrail', pitch=.2)
    C.c((0, .70, .34), (0, .77, .62), .115, .072, 'cou')
    # la tête : un long crâne pâle, plus large aux tempes, la gueule fendue
    C.b((0, .775, .70), (.092, .070, .125), 'tete', CENDRE); C.c((0, .765, .76), (0, .715, .98), .056, .026, 'tete', CENDRE, plat=(1.15, .85, 1)); C.paire('b', (.072, .795, .70), (.036, .030, .075), 'tete', CENDRE)
    C.c((0, .675, .72), (0, .655, .93), .040, .018, 'machoire', plat=(1.1, .8, 1))
    # les membres
    C.paire('b', (.125, .66, .27), (.065, .155, .105), 'epaule', pitch=-.3); C.paire('c', (.14, .60, .29), (.20, .37, .18), .066, .044, 'epaule'); C.paire('c', (.20, .37, .18), (.19, .10, .28), .043, .030, 'avant'); C.paire('c', (.19, .06, .28), (.19, .04, .36), .038, .034, 'main', PEAU, 0., (1.25, .8, 1))
    C.paire('b', (.115, .58, -.38), (.070, .150, .125), 'cuisse', pitch=-.5); C.paire('c', (.12, .56, -.38), (.17, .41, -.24), .080, .050, 'cuisse'); C.paire('c', (.17, .41, -.24), (.17, .25, -.54), .046, .030, 'jarret'); C.paire('c', (.17, .25, -.55), (.17, .07, -.45), .028, .026, 'canon'); C.paire('c', (.17, .05, -.45), (.17, .035, -.36), .034, .030, 'pied', PEAU, 0., (1.25, .8, 1))
    C.c((0, .67, -.50), (0, .66, -.84), .070, .046, 'queue1', PEAU, (0, .35)); C.c((0, .66, -.84), (0, .62, -1.14), .046, .034, 'queue2', PEAU, (.35, .75)); C.c((0, .62, -1.14), (0, .60, -1.50), .034, .016, 'queue3', PEAU, (.75, 1))
    # la crête, les cornes couchées, les griffes, les dents
    for z, h, os in ((.44, .13, 'cou'), (.33, .20, 'poitrail'), (.20, .26, 'poitrail'), (.06, .27, 'dos'), (-.08, .24, 'dos'), (-.22, .20, 'dos'), (-.35, .16, 'bassin'), (-.48, .12, 'bassin')):
        y = .80 if z > .1 else .775; C.tube([(0, y - .04, z), (0, y + h * .55, z - h * .45), (0, y + h, z - h * 1.15)], .030, .004, os, CENDRE, 4, double=False, plat=(.55, 1, 1))
    C.tube([(.060, .815, .66), (.120, .895, .54), (.150, .925, .38), (.135, .905, .24)], .026, .004, 'tete')
    for x in (-.030, .0, .030):
        C.tube([(.19 + x, .045, .37), (.19 + x * 1.3, .050, .42), (.19 + x * 1.5, .008, .465)], .014, .002, 'main', cotes=3, loin=x == 0); C.tube([(.17 + x, .04, -.35), (.17 + x * 1.3, .042, -.31), (.17 + x * 1.5, .008, -.27)], .013, .002, 'pied', cotes=3, loin=False)
    for z, h in ((.86, .035), (.91, .045), (.955, .040)):
        C.tube([(.030 - (z - .86) * .12, .705, z), (.031 - (z - .86) * .12, .705 - h, z + .008)], .009, .001, 'tete', cotes=3, loin=False)
    C.yeux = [((.058, .795, .790), .034, 'tete', (.55, .35)), ((-.058, .795, .790), .034, 'tete', (-.55, .35))]
    C.yeux += [((s * .018, .742, .975), -.011, 'tete', (s * .3, 0)) for s in (1, -1)]
    C.volutes = [((0, .85, .10), 'dos', .22), ((0, .80, -.30), 'bassin', .22), ((0, .66, -.95), 'queue2', .20), ((0, .60, -1.35), 'queue3', .20)]

    def membres(p, av, ar, bas=0., ouvre=0.):
        """av et ar : pour chaque côté, (x, y, z, bascule) du bout de patte."""
        for c, k in (('G', 1), ('D', -1)):
            x, y, z, b = av[c]; p.vise('epaule' + c, 'avant' + c, 'main' + c, (k * .19 + x, .07 + y, .30 + z), (k * .35, .1, -1)); p.plat('main' + c, rx(b))
            x, y, z, b = ar[c]; F = V(k * .17 + x, .06 + y, -.44 + z); H = F + rx(b * .9) @ V(0, .19, -.12); p.vise('cuisse' + c, 'jarret' + c, 'canon' + c, H, (k * .25, .1, 1)); r = entre(V(0, -.19, .12), F - p.ou('canon' + c)) if False else None
            h = p.ou('jarret' + c, C.os['canon' + c]); R = entre(V(0, -.19, .12), F - h); p.G['canon' + c] = R, h - R @ C.os['canon' + c]; p.plat('pied' + c, rx(b))

    def queue(p, u, a, leve=0.):
        for i in (1, 2, 3):
            p.t('queue%d' % i, leve + .10 * a * S2(u, -.12 * i), .30 * a * S2(u * 1, -.16 * i))

    def repos(t, D=2.):
        u = t / D; p = Pose(C); r = S2(u); p.d('bassin', (.012 * S2(u, .2), -.045 + .008 * r, 0)).t('bassin', .02 * r); p.t('poitrail', .06 + .02 * r); p.t('cou', .22 + .05 * r, .16 * S2(u, .1)); p.t('tete', -.10 - .04 * r, .22 * S2(u, .02), .10 * S2(u, .3)); p.t('machoire', .10 + .06 * r)
        queue(p, u, 1., .05); membres(p, {'G': (.01, 0, .04, 0), 'D': (-.01, 0, -.05, 0)}, {'G': (.01, 0, -.05, 0), 'D': (-.01, 0, .06, 0)}); return p

    def court(t, D=.50, l=2.10, bas=0., regard=0.):
        u = t / D; p = Pose(C); f = S2(u, .02); p.d('bassin', (0, -.03 - bas + .065 * S2(u, .60), .05 * f)); p.t('bassin', -.20 * f); p.t('dos', .26 * f); p.t('poitrail', .24 * f + bas); p.t('cou', -.22 * f + .10 + bas, regard * .7); p.t('tete', -.16 * f, regard, regard * .3); p.t('machoire', .22 + .08 * f)
        queue(p, u, .7, -.10 + .22 * f)
        q = lambda d, z, a: (lambda s: (0, s[1], s[0], .95 * s[2]))(foulee(u + d, l, a, .20, z))
        membres(p, {'G': q(.50, .10, .26), 'D': q(.40, .10, .26)}, {'G': q(.02, .10, .28), 'D': q(.92, .10, .28)}); return p

    def frappe(t):
        p = Pose(C); K = lambda *k: cle(t, *k)
        z = K((0, 0), (.30, -.20), (.36, -.21), (.48, .34, 'part'), (.60, .26, 'pose'), (.78, .10), (1.05, 0)); y = K((0, -.04), (.30, -.17), (.36, -.17), (.44, .06, 'part'), (.52, -.02), (.62, -.10), (1.05, -.04)); a = K((0, 0), (.30, .16), (.44, -.52, 'part'), (.52, .10, 'part'), (.66, .16, 'pose'), (1.05, 0))
        p.d('bassin', (0, y, z)).t('bassin', a * .55); p.t('dos', a * .35); p.t('poitrail', a * .3 + .06); p.t('cou', K((0, .22), (.30, -.10), (.44, -.25, 'part'), (.52, .45, 'part'), (.70, .30), (1.05, .22))); p.t('tete', K((0, -.1), (.30, .05), (.44, -.30), (.52, .25, 'part'), (.75, -.1), (1.05, -.1))); p.t('machoire', K((0, .10), (.30, .05), (.42, .75), (.52, .60), (.60, .1, 'part'), (1.05, .1)))
        queue(p, t * .9, .6, K((0, .05), (.30, .25), (.48, -.45, 'part'), (.70, .2), (1.05, .05)))
        Y = K((0, 0), (.30, 0), (.42, .62, 'part'), (.50, .34, 'part'), (.60, .30), (.76, .12), (.90, 0, 'part')); Z = K((0, 0), (.30, .06), (.42, .34, 'part'), (.50, .62, 'part'), (.58, .56), (.90, .02), (1.05, 0)); b = K((0, 0), (.30, 0), (.42, -.7), (.50, .5, 'part'), (.70, .2), (.90, 0))
        membres(p, {'G': (.02, Y, Z + .04, b), 'D': (-.02, Y * .82, Z * .86 - .05, b)}, {'G': (.03, 0, -.05, K((0, 0), (.36, 0), (.46, .5), (.62, .0))), 'D': (-.03, 0, .06, K((0, 0), (.36, 0), (.46, .5), (.62, 0)))}); return p

    def encaisse(t):
        p = Pose(C); K = lambda *k: cle(t, *k); a = K((0, 0), (.09, 1, 'pose'), (.20, .75), (.50, 0)); p.d('bassin', (.10 * a, -.04 - .07 * a, -.16 * a)).t('bassin', -.10 * a, .20 * a, .18 * a); p.t('dos', -.05 * a, .15 * a); p.t('poitrail', .06 - .22 * a, .12 * a); p.t('cou', .22 - .55 * a, .35 * a); p.t('tete', -.1 - .30 * a, .45 * a, .3 * a); p.t('machoire', .1 + .6 * a); queue(p, t * 1.4, 1.2 * a + .4, .35 * a)
        membres(p, {'G': (.05 * a, .05 * a, -.06 * a, 0), 'D': (-.01, .10 * a, .10 * a, -.3 * a)}, {'G': (.03, 0, -.05, 0), 'D': (-.03, 0, .06, 0)}); return p

    def evapore(t, D=.85):
        p = Pose(C); a, m = cle(t, (0, 0), (.30, 1, 'pose'), (D, 1.15)), cle(t, (0, 0), (.18, 0), (D, 1)); p.d('bassin', (0, -.04 + .05 * a + .22 * m, -.10 * a)).t('bassin', -.28 * a); p.t('dos', -.16 * a); p.t('poitrail', -.16 * a); p.t('cou', .2 - .75 * a); p.t('tete', -.1 - .55 * a); p.t('machoire', .1 + .75 * a); queue(p, t, .8, .40 * a)
        membres(p, {'G': (.10 * a, .20 * a + .25 * m, .12 * a, .6 * a), 'D': (-.10 * a, .14 * a + .25 * m, .05 * a, .7 * a)}, {'G': (.03, .16 * m, -.05, .3 * m), 'D': (-.03, .16 * m, .06, .3 * m)}); return p
    C.gestes = dict(repos=(repos, 2., 1, {}), court=(court, .50, 1, dict(l=2.10)), frappe=(frappe, 1.05, 0, dict(touche=.50)), encaisse=(encaisse, .50, 0, {}), fuit=(lambda t: court(t, .42, 1.95, .05, .0), .42, 1, dict(l=1.95)), evapore=(evapore, .85, 0, {}))
    C.portee = ('mainG', (.19, .03, .42)); return C


# ------------------------------------------------------------------ le griffu : debout, voûté, de longs bras, des cornes larges comme des branches
def griffu():
    C = Corps('griffu', .017, .028, 1900, 380); C.echelle = 1.
    C.o('bassin', (0, 1.00, -.12)); C.o('ventre', (0, 1.16, -.10), 'bassin'); C.o('torse', (0, 1.40, -.02), 'ventre'); C.o('cou', (0, 1.66, .12), 'torse'); C.o('tete', (0, 1.74, .30), 'cou'); C.o('machoire', (0, 1.665, .34), 'tete')
    C.deux('bras', (.30, 1.58, .04), 'torse', False); C.deux('avant', (.47, 1.12, -.06), 'bras'); C.deux('main', (.50, .66, .16), 'avant')
    C.deux('cuisse', (.13, .98, -.10), 'bassin', False); C.deux('jarret', (.19, .62, .14), 'cuisse'); C.deux('canon', (.19, .34, -.16), 'jarret'); C.deux('pied', (.19, .07, .00), 'canon')
    C.o('traine1', (0, 1.50, -.20), 'torse'); C.o('traine2', (0, 1.05, -.36), 'traine1')
    # le tronc : la cage ouverte en V, le ventre creux, la bosse du dos
    C.c((-.07, .99, -.11), (.07, .99, -.11), .105, .105, 'bassin'); C.c((0, 1.02, -.12), (0, 1.26, -.08), .098, .092, 'ventre'); C.b((0, 1.44, -.02), (.205, .215, .165), 'torse', pitch=.35); C.b((0, 1.57, -.09), (.24, .145, .155), 'torse', pitch=.5)
    C.paire('b', (.095, 1.46, .115), (.100, .095, .060), 'torse', pitch=.3); C.paire('c', (.05, 1.62, .0), (.27, 1.60, .01), .085, .080, 'torse')
    for y, x in ((1.36, .105), (1.29, .095), (1.22, .080)):
        C.paire('c', (.02, y, .095 - (1.40 - y) * .5), (x + .05, y + .035, .02 - (1.40 - y) * .3), .020, .022, 'ventre' if y < 1.3 else 'torse')
    C.c((0, 1.62, .06), (0, 1.74, .26), .088, .066, 'cou'); C.paire('c', (.12, 1.62, .02), (.035, 1.72, .20), .040, .032, 'cou')
    # la tête : un masque pâle, long et étroit
    C.b((0, 1.775, .335), (.090, .100, .110), 'tete'); C.c((0, 1.80, .375), (0, 1.66, .470), .072, .036, 'tete', CENDRE, plat=(1.05, 1, .8)); C.paire('b', (.055, 1.825, .385), (.045, .028, .045), 'tete', CENDRE); C.paire('b', (.056, 1.745, .400), (.030, .038, .036), 'tete', CENDRE)
    C.c((0, 1.665, .37), (0, 1.600, .445), .044, .022, 'machoire')
    # les bras, plus longs que les jambes
    C.paire('b', (.305, 1.60, .03), (.098, .105, .105), 'bras'); C.paire('c', (.32, 1.56, .03), (.47, 1.14, -.05), .072, .050, 'bras'); C.paire('b', (.365, 1.41, .035), (.052, .120, .058), 'bras', pitch=.1); C.paire('c', (.47, 1.13, -.05), (.495, .72, .13), .066, .036, 'avant'); C.paire('c', (.478, 1.05, -.045), (.485, .92, .02), .066, .054, 'avant')
    C.paire('b', (.50, .625, .165), (.050, .078, .040), 'main', pitch=-.2)
    C.paire('c', (.478, 1.12, -.10), (.50, .86, -.12), .050, .018, 'avant', PEAU, (.2, 1))                    # la fumée qui pend du coude
    # les jambes de bête
    C.paire('b', (.135, .90, -.07), (.092, .165, .115), 'cuisse', pitch=-.5); C.paire('c', (.14, .92, -.06), (.19, .64, .12), .092, .058, 'cuisse'); C.paire('c', (.19, .63, .12), (.19, .35, -.14), .056, .034, 'jarret'); C.paire('b', (.19, .55, .02), (.045, .085, .050), 'jarret', pitch=.8); C.paire('c', (.19, .34, -.15), (.19, .09, -.02), .034, .030, 'canon'); C.paire('c', (.19, .055, -.03), (.19, .040, .10), .042, .038, 'pied', plat=(1.25, .8, 1))
    # ce qui traîne derrière : son dos se défait en fumée
    for x in (-.17, -.06, .06, .17):
        C.c((x, 1.56, -.16), (x * 1.25, 1.06, -.36 + abs(x) * .3), .062, .052, 'traine1', PEAU, (.1, .6)); C.c((x * 1.25, 1.06, -.36 + abs(x) * .3), (x * 1.5, .60 + abs(x), -.52 + abs(x) * .4), .050, .018, 'traine2', PEAU, (.6, 1))
    # les cornes : elles partent sur le côté, puis se relèvent, avec deux andouillers cassés
    C.tube([(.055, 1.85, .33), (.20, 1.93, .27), (.40, 1.94, .17), (.60, 2.05, .10), (.70, 2.26, .10), (.66, 2.44, .16)], .042, .006, 'tete', cotes=6); C.tube([(.36, 1.94, .19), (.42, 2.06, .24), (.40, 2.20, .30)], .024, .004, 'tete', cotes=4); C.tube([(.58, 2.04, .10), (.76, 2.10, .04), (.88, 2.22, .02)], .023, .004, 'tete', cotes=4)
    for y, z, h, os in ((1.70, .02, .13, 'cou'), (1.70, -.10, .19, 'torse'), (1.62, -.20, .21, 'torse'), (1.48, -.23, .17, 'torse'), (1.32, -.19, .12, 'ventre')):
        C.tube([(0, y - .03, z + .02), (0, y + h * .55, z - h * .55), (0, y + h * .75, z - h * 1.15)], .030, .004, os, CENDRE, 4, double=False, plat=(.6, 1, 1))
    for i, x in enumerate((-.040, -.013, .014, .041)):                                                     # quatre longues griffes, un pouce
        C.tube([(.50 + x, .570, .175), (.505 + x * 1.5, .440, .235), (.505 + x * 1.7, .310, .235), (.500 + x * 1.7, .195, .170)], .021, .003, 'main', CENDRE, 4, loin=i in (0, 3) or i == 1)
    C.tube([(.465, .625, .19), (.425, .540, .245), (.420, .450, .245)], .019, .003, 'main', CENDRE, 4, loin=False)
    for x in (-.036, 0, .036):
        C.tube([(.19 + x, .045, .115), (.19 + x * 1.4, .055, .18), (.19 + x * 1.6, .006, .235)], .018, .003, 'pied', CENDRE, 3, loin=x == 0)
    for x, h in ((.018, .050), (.036, .038)):
        C.tube([(x, 1.665, .468 - x * .6), (x, 1.665 - h, .468 - x * .5)], .009, .001, 'tete', cotes=3, loin=False)
    C.yeux = [((.040, 1.785, .452), .040, 'tete', (.50, -.10)), ((-.040, 1.785, .452), .040, 'tete', (-.50, -.10))]
    C.yeux += [((s * .014, 1.700, .480), -.012, 'tete', (s * .2, 0)) for s in (1, -1)]
    C.volutes = [((.12, 1.60, -.15), 'torse', .30), ((-.12, 1.30, -.28), 'traine1', .30), ((.10, .90, -.42), 'traine2', .28), ((-.10, .70, -.50), 'traine2', .26), ((.50, .95, -.10), 'avantG', .20), ((-.50, .95, -.10), 'avantD', .20)]

    def jambes(p, q):
        for c, k in (('G', 1), ('D', -1)):
            x, y, z, b = q[c]; F = V(k * .19 + x, .07 + y, z); H = F + rx(b * .8) @ V(0, .27, -.16); p.vise('cuisse' + c, 'jarret' + c, 'canon' + c, H, (k * .22, .1, 1)); h = p.ou('jarret' + c, C.os['canon' + c]); R = entre(V(0, -.27, .16), F - h); p.G['canon' + c] = R, h - R @ C.os['canon' + c]; p.plat('pied' + c, rx(b))

    def traine(p, u, a, vent=0.):
        p.t('traine1', .20 * vent + .05 * a * S2(u), .05 * a * S2(u, .2), .06 * a * S2(u, .4)); p.t('traine2', .34 * vent + .10 * a * S2(u, -.18), .08 * a * S2(u, .05), .10 * a * S2(u, .2))

    def repos(t, D=2.6):
        u = t / D; p = Pose(C); r = S2(u); p.d('bassin', (.025 * S2(u, .15), -.06 + .010 * r, 0)).t('bassin', .08, 0, .03 * S2(u, .15)); p.t('ventre', .10 + .02 * r); p.t('torse', .18 + .035 * r, .06 * S2(u, .3)); p.t('cou', .10 - .03 * r); p.t('tete', -.30 - .03 * r, .20 * S2(u, .1), .12 * S2(u, .35)); p.t('machoire', .06 + .05 * r)
        for c, k in (('G', 1), ('D', -1)):
            p.t('bras' + c, -.18 + .03 * S2(u, .1 * k), 0, k * (.02 + .02 * r)); p.t('avant' + c, -.26 + .05 * S2(u, .2 + .1 * k)); p.t('main' + c, .10 + .12 * S2(u, .3 + .2 * k), 0, -k * .05)
        traine(p, u, 1.); jambes(p, {'G': (.03, 0, .06, 0), 'D': (-.03, 0, -.10, 0)}); return p

    def court(t, D=.76, l=2.30, penche=.38, regard=0.):
        u = t / D; p = Pose(C); f = S2(u); reb = S2(2 * u, .02); p.d('bassin', (.02 * f, -.11 + .045 * reb, .02)).t('bassin', penche * .55, .14 * f, .05 * f); p.t('ventre', penche * .3, -.12 * f); p.t('torse', penche * .55 + .04 * reb, -.26 * f, -.04 * f); p.t('cou', -.10, .16 * f + regard * .6); p.t('tete', -.62 - .05 * reb, .20 * f + regard, .05 * f); p.t('machoire', .16 + .06 * reb)
        for c, k in (('G', 1), ('D', -1)):
            s = f * k; p.t('bras' + c, .10 + .62 * s, 0, k * .16); p.t('avant' + c, -.42 + .30 * S2(u, -.10) * k); p.t('main' + c, -.05 + .30 * S2(u, -.20) * k)
        traine(p, u * 2, .8, 1.3)
        q = lambda d: (lambda s: (-.05, s[1], s[0], 1.0 * s[2]))(foulee(u + d, l, .36, .26, .02)); a, b = q(.0), q(.5); jambes(p, {'G': a, 'D': (.05, *b[1:])}); return p

    def frappe(t):
        """Il arme loin derrière, tout le corps se tord, puis la griffe tombe en travers ; le choc le renvoie."""
        p = Pose(C); K = lambda *k: cle(t, *k); T = K((0, .06), (.42, .62), (.52, .66), (.64, -.52, 'part'), (.76, -.62, 'pose'), (.95, -.30), (1.35, .06)); a = K((0, .18), (.42, -.22), (.52, -.24), (.64, .52, 'part'), (.72, .40, 'pose'), (.92, .30), (1.35, .18))
        p.d('bassin', (K((0, 0), (.45, -.07), (.64, .06, 'part'), (1.35, 0)), K((0, -.06), (.42, -.10), (.52, -.10), (.64, -.20, 'part'), (.78, -.15), (1.35, -.06)), K((0, 0), (.42, -.12), (.52, -.13), (.64, .22, 'part'), (.74, .12, 'pose'), (1.0, .04), (1.35, 0)))).t('bassin', .08 + a * .3, -T * .35)
        p.t('ventre', a * .5, -T * .35); p.t('torse', a, -T * .75, T * .12); p.t('cou', .10 - a * .2, T * .5); p.t('tete', -.30 - a * .3, T * .8); p.t('machoire', K((0, .06), (.42, .10), (.60, .62), (.80, .45), (1.1, .08)))
        # la main droite : son chemin est donné, l'épaule et le coude suivent
        H = cle(t, (0, (-.52, .70, .22)), (.24, (-.86, 1.30, -.22)), (.42, (-.78, 2.02, -.34)), (.52, (-.76, 2.08, -.40)), (.58, (-.60, 1.98, .40), 'part'), (.64, (-.10, 1.24, .98), 'saute'), (.72, (.06, 1.10, .84), 'pose'), (.86, (.10, .84, .60)), (1.35, (-.52, .70, .22)))
        p.vise('brasD', 'avantD', 'mainD', H, (-1, .15, -.5)); p.plat('mainD', ry(K((0, 0), (.42, .3), (.52, .3), (.64, .6, 'part'), (1.35, 0))) @ rx(K((0, -.3), (.42, -2.3), (.54, -2.4), (.64, -1.15, 'part'), (.74, -.9), (1.35, -.3))))
        p.t('brasG', K((0, -.18), (.42, -.75), (.64, .65, 'part'), (.90, .30), (1.35, -.18)), 0, K((0, .02), (.42, .35), (.64, .50), (1.35, .02))); p.t('avantG', K((0, -.26), (.42, -.75), (.64, -.45), (1.35, -.26))); p.t('mainG', .1)
        traine(p, t * .8, .8, K((0, 0), (.42, -.3), (.64, 1.2, 'part'), (.90, .2), (1.35, 0)))
        jambes(p, {'G': (.05, K((0, 0), (.44, 0), (.56, .10), (.64, 0, 'part'), (1.05, 0), (1.18, .06), (1.35, 0)), K((0, .06), (.44, .06), (.64, .38), (1.05, .38), (1.35, .06)), K((0, 0), (.46, 0), (.56, -.3), (.64, 0, 'part'))), 'D': (-.05, 0, -.14, K((0, 0), (.50, 0), (.66, .55), (1.05, .35), (1.35, 0)))}); return p

    def encaisse(t):
        p = Pose(C); K = lambda *k: cle(t, *k); a = K((0, 0), (.09, 1, 'pose'), (.22, .72), (.55, 0)); p.d('bassin', (.05 * a, -.06 - .07 * a, -.20 * a)).t('bassin', .08 - .22 * a, .12 * a); p.t('ventre', .10 - .20 * a, .12 * a); p.t('torse', .18 - .42 * a, .30 * a, .10 * a); p.t('cou', .10 - .30 * a); p.t('tete', -.30 - .45 * a, .35 * a, .25 * a); p.t('machoire', .06 + .55 * a)
        for c, k in (('G', 1), ('D', -1)):
            p.t('bras' + c, -.18 - .55 * a, 0, k * (.02 + .55 * a)); p.t('avant' + c, -.26 - .55 * a); p.t('main' + c, .10 - .5 * a)
        traine(p, t, 1., -1.1 * a); jambes(p, {'G': (.03, 0, .06, -.25 * a), 'D': (-.03, 0, K((0, -.10), (.14, -.34, 'pose'), (.30, -.34), (.55, -.10)), 0)}); return p

    def evapore(t, D=.90):
        p = Pose(C); a, m = cle(t, (0, 0), (.30, 1, 'pose'), (D, 1.12)), cle(t, (0, 0), (.20, 0), (D, 1)); p.d('bassin', (0, -.06 + .04 * a + .30 * m, -.08 * a)).t('bassin', .08 - .16 * a); p.t('ventre', .10 - .22 * a); p.t('torse', .18 - .50 * a); p.t('cou', .10 - .35 * a); p.t('tete', -.30 - .55 * a, 0, .12 * a); p.t('machoire', .06 + .75 * a)
        for c, k in (('G', 1), ('D', -1)):
            p.t('bras' + c, -.18 + .10 * a, 0, k * (.02 + 1.05 * a)); p.t('avant' + c, -.26 - .25 * a, 0, k * .30 * a); p.t('main' + c, .10 - .6 * a)
        traine(p, t, 1., -.6 * a - .8 * m); jambes(p, {'G': (.03, .24 * m, .06, .4 * m), 'D': (-.03, .24 * m, -.10, .5 * m)}); return p
    C.gestes = dict(repos=(repos, 2.6, 1, {}), court=(court, .76, 1, dict(l=2.30)), frappe=(frappe, 1.35, 0, dict(touche=.64)), encaisse=(encaisse, .55, 0, {}), fuit=(lambda t: court(t, .62, 2.20, .55), .62, 1, dict(l=2.20)), evapore=(evapore, .90, 0, {}))
    C.portee = ('mainD', (-.50, .33, .23)); return C


# ------------------------------------------------------------------ le massif : des épaules énormes, la tête enfoncée, des poings comme des rochers, le dos couvert de plaques
def massif():
    C = Corps('massif', .024, .040, 2300, 440); C.echelle = 1.5
    C.o('bassin', (0, .92, -.52)); C.o('dos', (0, 1.16, -.24), 'bassin'); C.o('torse', (0, 1.44, .14), 'dos'); C.o('cou', (0, 1.44, .52), 'torse'); C.o('tete', (0, 1.38, .68), 'cou'); C.o('machoire', (0, 1.27, .72), 'tete')
    C.deux('bras', (.56, 1.50, .20), 'torse', False); C.deux('avant', (.86, .98, .12), 'bras'); C.deux('main', (.84, .36, .38), 'avant')
    C.deux('cuisse', (.24, .88, -.52), 'bassin', False); C.deux('jarret', (.36, .54, -.24), 'cuisse'); C.deux('pied', (.36, .12, -.50), 'jarret')
    C.b((0, .90, -.50), (.30, .27, .28), 'bassin'); C.c((0, .96, -.44), (0, 1.20, -.14), .29, .37, 'dos', plat=(1.1, 1, 1)); C.b((0, 1.42, .12), (.54, .42, .40), 'torse', pitch=.35); C.b((0, 1.66, -.02), (.46, .24, .32), 'torse', pitch=.45); C.paire('b', (.20, 1.28, .42), (.22, .20, .14), 'torse', pitch=.5)
    C.paire('b', (.40, 1.62, .16), (.24, .19, .24), 'torse', pitch=.2)
    C.c((0, 1.46, .42), (0, 1.40, .66), .22, .165, 'cou'); C.b((0, 1.40, .74), (.165, .125, .150), 'tete')
    # le crâne : large et plat du front, une arcade qui avance, un museau de sanglier
    C.b((0, 1.480, .765), (.195, .058, .150), 'tete', CENDRE, pitch=.45); C.paire('c', (.030, 1.445, .925), (.175, 1.490, .850), .036, .040, 'tete', CENDRE); C.c((0, 1.445, .86), (0, 1.300, 1.100), .068, .050, 'tete', CENDRE, plat=(1., 1, 1)); C.paire('c', (.165, 1.440, .800), (.135, 1.320, .900), .034, .040, 'tete', CENDRE); C.paire('c', (.130, 1.320, .900), (.050, 1.275, 1.060), .040, .034, 'tete', CENDRE)
    C.c((0, 1.215, .76), (0, 1.170, 1.000), .080, .052, 'machoire', CENDRE, plat=(1.35, .7, 1))
    # les bras : le vrai poids de la bête
    C.paire('b', (.60, 1.52, .18), (.26, .27, .27), 'bras'); C.paire('c', (.64, 1.46, .17), (.85, 1.00, .12), .205, .160, 'bras'); C.paire('b', (.74, 1.24, .25), (.13, .20, .12), 'bras', pitch=.2); C.paire('c', (.86, .98, .12), (.845, .46, .34), .185, .170, 'avant'); C.paire('b', (.90, .80, .18), (.17, .23, .19), 'avant', pitch=-.4)
    C.paire('b', (.84, .24, .42), (.205, .205, .215), 'main');
    for x in (-.135, -.045, .045, .135):
        C.paire('b', (.84 + x, .20, .575), (.052, .078, .070), 'main'); C.paire('b', (.84 + x, .10, .53), (.050, .062, .075), 'main')
    C.paire('c', (.88, .98, -.05), (.90, .62, -.08), .10, .035, 'avant', PEAU, (.2, 1))
    C.paire('b', (.26, .78, -.46), (.19, .27, .23), 'cuisse', pitch=-.5); C.paire('c', (.27, .82, -.46), (.36, .56, -.26), .19, .135, 'cuisse'); C.paire('c', (.36, .54, -.26), (.36, .18, -.48), .135, .105, 'jarret'); C.paire('c', (.36, .09, -.50), (.37, .075, -.28), .105, .095, 'pied', plat=(1.25, .8, 1))
    # les plaques du dos : des souches cassées, couchées vers l'arrière
    for x, y, z, h, r, os in ((0, 1.84, .10, .30, .110, 'torse'), (0, 1.80, -.14, .42, .125, 'torse'), (0, 1.60, -.36, .38, .115, 'dos'), (0, 1.34, -.56, .28, .095, 'dos'), (0, 1.12, -.72, .18, .07, 'bassin')):
        C.tube([(x, y - .14, z + .05), (x, y + h * .38, z - h * .22), (x, y + h, z - h * .78)], r, .012, os, CENDRE, 5, double=False, plat=(.62, 1, 1))
    for x, y, z, h, r, os in ((.24, 1.80, .02, .28, .090, 'torse'), (.44, 1.74, .06, .24, .085, 'torse'), (.23, 1.64, -.24, .28, .090, 'dos'), (.40, 1.52, -.20, .18, .070, 'torse'), (.20, 1.38, -.46, .20, .070, 'dos')):
        C.tube([(x, y - .12, z + .04), (x * 1.12, y + h * .42, z - h * .22), (x * 1.28, y + h, z - h * .72)], r, .010, os, CENDRE, 5, plat=(.7, 1, 1))
    C.tube([(.66, 1.70, .14), (.80, 1.86, .08), (.90, 1.98, -.04)], .085, .010, 'bras', CENDRE, 5); C.tube([(.98, .98, .02), (1.10, 1.03, -.12), (1.16, 1.12, -.26)], .060, .008, 'avant', CENDRE, 5); C.tube([(.98, .72, .12), (1.09, .76, .00), (1.14, .84, -.10)], .050, .007, 'avant', CENDRE, 4, loin=False)
    C.tube([(.140, 1.500, .730), (.300, 1.560, .700), (.450, 1.590, .770), (.540, 1.680, .900), (.530, 1.820, 1.000)], .078, .008, 'tete', CENDRE, 6)                                       # deux défenses qui remontent
    C.tube([(.075, 1.18, .960), (.125, 1.25, 1.060), (.125, 1.380, 1.085)], .032, .004, 'machoire', CENDRE, 5)
    for x, z in ((.050, 1.005), (.020, 1.040)):
        C.tube([(x, 1.190, z - .02), (x, 1.255, z)], .013, .002, 'machoire', CENDRE, 3, loin=False)
    for x in (-.075, 0, .075):
        C.tube([(.37 + x, .08, -.20), (.37 + x * 1.2, .085, -.11), (.37 + x * 1.3, .01, -.04)], .036, .005, 'pied', CENDRE, 4, loin=x == 0)
    C.yeux = [((.098, 1.400, .930), .056, 'tete', (.40, .38)), ((-.098, 1.400, .930), .056, 'tete', (-.40, .38))]
    C.yeux += [((s * .034, 1.335, 1.030), -.020, 'tete', (s * .2, 0)) for s in (1, -1)]
    C.volutes = [((.25, 1.75, -.10), 'torse', .42), ((-.25, 1.70, -.20), 'torse', .42), ((0, 1.30, -.60), 'dos', .42), ((.90, .75, -.05), 'avantG', .30), ((-.90, .75, -.05), 'avantD', .30), ((0, 1.0, -.75), 'bassin', .40)]

    def membres(p, br, ja):
        for c, k in (('G', 1), ('D', -1)):
            x, y, z, b, *q = br[c]; p.vise('bras' + c, 'avant' + c, 'main' + c, (k * .84 + x, .36 + y, .38 + z), q[0] if q else (k * .9, .1, -.8)); p.plat('main' + c, rx(b))
            x, y, z, b = ja[c]; p.vise('cuisse' + c, 'jarret' + c, 'pied' + c, (k * .36 + x, .12 + y, -.50 + z), (k * .5, .1, 1)); p.plat('pied' + c, rx(b))

    def repos(t, D=3.2):
        u = t / D; p = Pose(C); r = S2(u); p.d('bassin', (.03 * S2(u, .2), -.03 + .015 * r, 0)).t('bassin', 0, 0, .02 * S2(u, .2)); p.t('dos', .02 * r); p.t('torse', -.05 + .035 * r, 0, .02 * S2(u, .3)); p.t('cou', .06 - .03 * r, .12 * S2(u, .1)); p.t('tete', -.02, .16 * S2(u, .06), .06 * S2(u, .3)); p.t('machoire', .06 + .06 * r)
        membres(p, {'G': (.02, 0, .06, 0), 'D': (-.02, 0, -.06, 0)}, {'G': (.02, 0, -.04, 0), 'D': (-.02, 0, .06, 0)}); return p

    def court(t, D=.92, l=2.50, bas=0.):
        u = t / D; p = Pose(C); f, reb = S2(u, .05), S2(u, .62); p.d('bassin', (0, -.05 - bas + .075 * reb, .06 * f)).t('bassin', -.13 * f + .05); p.t('dos', .10 * f + bas); p.t('torse', .20 * f + .02, .05 * S2(u, .3), .04 * S2(u, .3)); p.t('cou', -.14 * f); p.t('tete', -.16 * f - .06); p.t('machoire', .16 + .10 * f)
        q = lambda d, z, a, h: (lambda s: (0, s[1], s[0], .8 * s[2]))(foulee(u + d, l, a, h, z)); membres(p, {'G': q(.50, .14, .36, .34), 'D': q(.38, .14, .36, .34)}, {'G': q(.05, .14, .36, .20), 'D': q(.92, .14, .36, .20)}); return p

    def frappe(t):
        """Il se dresse, les deux poings au-dessus de la tête, puis s'abat de tout son poids. Le sol le renvoie."""
        p = Pose(C); K = lambda *k: cle(t, *k); a = K((0, 0), (.22, .14), (.72, -.74), (.86, -.80), (1.02, .30, 'part'), (1.12, .16, 'pose'), (1.40, .10), (1.85, 0))
        p.d('bassin', (0, K((0, -.03), (.22, -.12), (.72, .10), (.86, .12), (1.02, -.20, 'part'), (1.14, -.12, 'pose'), (1.40, -.12), (1.85, -.03)), K((0, 0), (.22, -.06), (.72, .10), (.86, .08), (1.02, .30, 'part'), (1.16, .20, 'pose'), (1.85, 0)))).t('bassin', a * .8); p.t('dos', a * .35); p.t('torse', -.05 + a * .45); p.t('cou', .06 - a * .30); p.t('tete', K((0, 0), (.72, .25), (.90, -.10), (1.02, .30, 'part'), (1.20, -.2), (1.85, 0))); p.t('machoire', K((0, .06), (.60, .10), (.86, .70), (1.05, .55), (1.40, .06)))
        H = cle(t, (0, (0, 0, .0)), (.24, (-.04, .02, -.06)), (.46, (-.10, 1.10, .46)), (.72, (-.34, 2.42, -.10)), (.86, (-.36, 2.50, -.26)), (.95, (-.40, 1.90, .80), 'part'), (1.02, (-.36, .30, 1.10), 'saute'), (1.10, (-.34, .42, 1.02), 'pose'), (1.24, (-.30, .30, .90)), (1.55, (-.10, .22, .40)), (1.85, (0, 0, 0))); b = K((0, 0), (.46, -.8), (.72, -2.3), (.86, -2.5), (1.02, .15, 'part'), (1.85, 0))
        membres(p, {'G': (.02 + H[0], H[1], H[2] + .06 * (t < .01), b, (1, .1, -.3)), 'D': (-.02 - H[0], H[1], H[2], b, (-1, .1, -.3))}, {'G': (.04, 0, -.04, K((0, 0), (.80, 0), (1.02, .30), (1.30, 0))), 'D': (-.04, 0, .06, K((0, 0), (.80, 0), (1.02, .30), (1.30, 0)))}); return p

    def encaisse(t):
        p = Pose(C); K = lambda *k: cle(t, *k); a = K((0, 0), (.11, 1, 'pose'), (.26, .7), (.60, 0)); p.d('bassin', (.05 * a, -.03 - .04 * a, -.12 * a)).t('bassin', -.05 * a, .08 * a); p.t('dos', -.06 * a, .06 * a); p.t('torse', -.05 - .16 * a, .20 * a, .10 * a); p.t('cou', .06 - .20 * a, .15 * a); p.t('tete', -.25 * a, .35 * a, .2 * a); p.t('machoire', .06 + .5 * a)
        membres(p, {'G': (.10 * a, .16 * a, -.04 * a, -.3 * a), 'D': (-.02, 0, -.06, 0)}, {'G': (.02, 0, -.04, 0), 'D': (-.02, 0, .06, 0)}); return p

    def evapore(t, D=.95):
        p = Pose(C); a, m = cle(t, (0, 0), (.34, 1, 'pose'), (D, 1.1)), cle(t, (0, 0), (.24, 0), (D, 1)); p.d('bassin', (0, -.03 + .04 * a + .26 * m, .04 * a)).t('bassin', -.34 * a); p.t('dos', -.16 * a); p.t('torse', -.05 - .26 * a); p.t('cou', .06 - .30 * a); p.t('tete', -.5 * a); p.t('machoire', .06 + .7 * a)
        membres(p, {'G': (.34 * a, .75 * a + .2 * m, -.10 * a, -.9 * a, (1, .1, -.6)), 'D': (-.34 * a, .66 * a + .2 * m, -.10 * a, -.9 * a, (-1, .1, -.6))}, {'G': (.04, .16 * m, -.04, .2 * m), 'D': (-.04, .16 * m, .06, .2 * m)}); return p
    C.gestes = dict(repos=(repos, 3.2, 1, {}), court=(court, .92, 1, dict(l=2.50)), frappe=(frappe, 1.85, 0, dict(touche=1.02)), encaisse=(encaisse, .60, 0, {}), fuit=(lambda t: court(t, .78, 2.35, .06), .78, 1, dict(l=2.35)), evapore=(evapore, .95, 0, {}))
    C.portee = ('mainG', (.84, .18, .62)); return C


# ------------------------------------------------------------------ le colosse : quatre fois la taille d'une personne, une forêt morte sur le dos, six yeux
def colosse():
    C = Corps('colosse', .046, .075, 3300, 1100); C.echelle = 2.9
    C.o('bassin', (0, 2.45, -1.00)); C.o('dos', (0, 2.85, -.45), 'bassin'); C.o('torse', (0, 3.25, .25), 'dos'); C.o('cou', (0, 3.35, .90), 'torse'); C.o('cou2', (0, 3.30, 1.30), 'cou'); C.o('tete', (0, 3.05, 1.72), 'cou2'); C.o('machoire', (0, 2.86, 1.80), 'tete')
    C.deux('bras', (.70, 3.20, .30), 'torse', False); C.deux('avant', (1.12, 1.95, .05), 'bras'); C.deux('main', (1.05, .62, .62), 'avant'); C.deux('doigts', (1.05, .22, .86), 'main')
    C.deux('cuisse', (.40, 2.40, -1.00), 'bassin', False); C.deux('jarret', (.62, 1.45, -.42), 'cuisse'); C.deux('canon', (.62, .85, -1.15), 'jarret'); C.deux('pied', (.62, .16, -.80), 'canon')
    C.b((0, 2.42, -.98), (.42, .42, .46), 'bassin'); C.c((0, 2.50, -.90), (0, 2.95, -.25), .36, .46, 'dos'); C.b((0, 3.18, .22), (.66, .62, .62), 'torse', pitch=.3); C.b((0, 3.52, -.02), (.62, .34, .55), 'torse', pitch=.35); C.paire('b', (.26, 2.92, .66), (.26, .30, .20), 'torse', pitch=.4)
    for z, y in ((.38, 2.70), (.14, 2.60), (-.10, 2.52)):
        C.paire('c', (.06, y, z), (.46, y + .30, z - .10), .055, .07, 'torse' if z > 0 else 'dos')
    C.c((0, 3.36, .66), (0, 3.36, 1.24), .30, .21, 'cou'); C.c((0, 3.36, 1.24), (0, 3.14, 1.66), .21, .19, 'cou2'); C.paire('c', (.16, 3.42, .60), (.10, 3.24, 1.50), .10, .07, 'cou')
    C.b((0, 3.10, 1.80), (.23, .20, .27), 'tete'); C.c((0, 3.14, 1.92), (0, 2.74, 2.52), .17, .085, 'tete', CENDRE, plat=(1.1, 1, .9)); C.paire('b', (.15, 3.20, 1.96), (.10, .065, .15), 'tete', CENDRE, pitch=.5); C.paire('b', (.14, 2.98, 2.06), (.075, .10, .13), 'tete', CENDRE, pitch=.5)
    C.c((0, 2.86, 1.86), (0, 2.58, 2.32), .11, .055, 'machoire')
    C.paire('b', (.74, 3.26, .26), (.32, .36, .34), 'bras'); C.paire('c', (.80, 3.10, .24), (1.10, 2.00, .05), .23, .155, 'bras'); C.paire('b', (.92, 2.62, .24), (.16, .34, .17), 'bras', pitch=.1); C.paire('c', (1.12, 1.95, .05), (1.06, .78, .55), .20, .125, 'avant'); C.paire('b', (1.14, 1.62, .16), (.19, .36, .19), 'avant', pitch=-.4); C.paire('b', (1.05, .52, .66), (.19, .24, .15), 'main', pitch=-.5)
    C.paire('c', (1.12, 1.95, -.10), (1.20, 1.15, -.22), .15, .05, 'avant', PEAU, (.2, 1))
    C.paire('b', (.42, 2.20, -.86), (.28, .50, .36), 'cuisse', pitch=-.5); C.paire('c', (.44, 2.25, -.84), (.62, 1.48, -.44), .27, .16, 'cuisse'); C.paire('c', (.62, 1.45, -.44), (.62, .87, -1.12), .16, .10, 'jarret'); C.paire('c', (.62, .85, -1.14), (.62, .22, -.84), .10, .09, 'canon'); C.paire('c', (.62, .12, -.86), (.63, .10, -.52), .13, .11, 'pied', plat=(1.3, .8, 1))
    # la forêt morte
    A = lambda pts, r, os, cotes=6, d=True, loin=True: C.tube(pts, r, .010, os, CENDRE, cotes, double=d, loin=loin)
    A([(.20, 3.62, .10), (.30, 4.10, -.05), (.58, 4.55, -.10), (.66, 5.10, -.30), (.98, 5.55, -.35)], .115, 'torse', 6); A([(.52, 4.45, -.09), (.95, 4.66, .10), (1.22, 5.02, .14)], .058, 'torse', 5); A([(.64, 4.95, -.24), (.42, 5.30, -.42), (.46, 5.72, -.50)], .046, 'torse', 4); A([(.30, 4.08, -.05), (.14, 4.42, .18), (.20, 4.80, .28)], .050, 'torse', 4)
    A([(.46, 3.52, .22), (.86, 3.86, .20), (1.30, 4.02, .02), (1.62, 4.40, -.02)], .090, 'torse', 5); A([(1.18, 3.98, .07), (1.42, 3.92, .30), (1.66, 4.04, .44)], .042, 'torse', 4)
    A([(0, 3.62, -.30), (-.06, 4.15, -.60), (.10, 4.62, -.92), (.02, 5.06, -1.06)], .110, 'dos', 6, False); A([(.03, 4.40, -.77), (.36, 4.66, -.98), (.52, 5.00, -1.22)], .050, 'dos', 4, False); A([(-.05, 4.12, -.58), (-.38, 4.40, -.82), (-.50, 4.78, -.86)], .050, 'dos', 4, False)
    A([(.20, 3.16, -.62), (.30, 3.52, -.96), (.52, 3.80, -1.26)], .080, 'dos', 5); A([(0, 2.82, -1.24), (0, 3.06, -1.60), (0, 3.18, -1.94)], .070, 'bassin', 5, False)
    A([(.14, 3.24, 1.86), (.40, 3.42, 1.74), (.62, 3.36, 1.48), (.74, 3.54, 1.20)], .065, 'tete', 5)
    for x in (-.115, 0, .115):
        C.tube([(1.05 + x, .40, .74), (1.05 + x * 1.5, .27, .98), (1.05 + x * 1.8, .10, 1.14), (1.05 + x * 1.9, .01, 1.36)], .062, .008, 'doigts', CENDRE, 5)
        C.tube([(.63 + x, .10, -.48), (.63 + x * 1.3, .13, -.28), (.63 + x * 1.4, .01, -.10)], .055, .007, 'pied', CENDRE, 4, loin=x == 0)
    for z, h in ((2.18, .14), (2.32, .17), (2.45, .13)):
        C.tube([(.085 - (z - 2.18) * .12, 2.93 - (z - 2.18) * .7, z), (.09 - (z - 2.18) * .12, 2.93 - (z - 2.18) * .7 - h, z + .04)], .026, .003, 'tete', CENDRE, 3, loin=False)
    C.yeux = [((s * x, y, z), r, 'tete', (s * .7, .25)) for x, y, z, r in ((.150, 3.150, 2.085, .085), (.130, 3.010, 2.245, .060), (.105, 2.895, 2.375, .044)) for s in (1, -1)]
    C.yeux += [((s * .040, 2.80, 2.565), -.030, 'tete', (s * .2, 0)) for s in (1, -1)]
    C.volutes = [((.4, 3.7, -.2), 'torse', .85), ((-.4, 3.6, -.3), 'torse', .85), ((0, 2.9, -1.2), 'bassin', .8), ((1.2, 1.5, -.1), 'avantG', .6), ((-1.2, 1.5, -.1), 'avantD', .6), ((0, 4.4, -.8), 'dos', .7), ((.7, 4.8, -.2), 'torse', .6), ((-.7, 4.8, -.2), 'torse', .6)]

    def membres(p, br, ja):
        for c, k in (('G', 1), ('D', -1)):
            x, y, z, b, *q = br[c]; p.vise('bras' + c, 'avant' + c, 'main' + c, (k * 1.05 + x, .62 + y, .62 + z), q[0] if q else (k * .7, .1, -1)); p.plat('main' + c, rx(b)); p.plat('doigts' + c, rx(b * .6))
            x, y, z, b = ja[c]; F = V(k * .62 + x, .16 + y, -.80 + z); H = F + rx(b * .8) @ V(0, .69, -.35); p.vise('cuisse' + c, 'jarret' + c, 'canon' + c, H, (k * .25, .1, 1)); h = p.ou('jarret' + c, C.os['canon' + c]); R = entre(V(0, -.69, .35), F - h); p.G['canon' + c] = R, h - R @ C.os['canon' + c]; p.plat('pied' + c, rx(b))

    def repos(t, D=4.6):
        u = t / D; p = Pose(C); r = S2(u); p.d('bassin', (.08 * S2(u, .2), -.08 + .03 * r, 0)).t('bassin', .01 * r, 0, .02 * S2(u, .2)); p.t('dos', .015 * r); p.t('torse', .03 * r, .02 * S2(u, .1)); p.t('cou', .05 - .03 * r, .10 * S2(u, .1)); p.t('cou2', .03 * r, .12 * S2(u, .06)); p.t('tete', .03 * r, .14 * S2(u, .02), .10 * S2(u, .3)); p.t('machoire', .06 + .05 * r)
        membres(p, {'G': (.04, 0, .14, 0), 'D': (-.04, 0, -.12, 0)}, {'G': (.03, 0, -.10, 0), 'D': (-.03, 0, .14, 0)}); return p

    def court(t, D=2.1, l=3.40, bas=0.):
        u = t / D; p = Pose(C); f, reb = S2(u), S2(2 * u, .1); p.d('bassin', (.09 * S2(u, .1), -.14 - bas + .045 * reb, 0)).t('bassin', .02, .05 * f, .04 * f); p.t('dos', .01 * reb, -.05 * f); p.t('torse', .03 * reb + bas * .3, -.07 * f, -.04 * f); p.t('cou', .06 + .05 * S2(2 * u, .25), .05 * f); p.t('cou2', -.04 * S2(2 * u, .2), .05 * f); p.t('tete', -.04 * S2(2 * u, .15), .04 * f, .04 * f); p.t('machoire', .08 + .03 * reb)
        q = lambda d, z, a, h: (lambda s: (0, s[1], s[0], .75 * s[2]))(foulee(u + d, l, a, h, z)); membres(p, {'G': q(.78, .10, .62, .55), 'D': q(.28, .10, .62, .55)}, {'G': q(.0, .05, .62, .42), 'D': q(.5, .05, .62, .42)}); return p

    def frappe(t):
        """Un seul bras se lève, lentement, plus haut que les branches ; puis tout tombe avec lui."""
        p = Pose(C); K = lambda *k: cle(t, *k); a = K((0, 0), (.40, .10), (1.20, -.40), (1.42, -.44), (1.66, .24, 'part'), (1.84, .14, 'pose'), (2.30, .08), (3.0, 0)); T = K((0, 0), (1.20, .40), (1.42, .44), (1.66, -.26, 'part'), (1.90, -.20), (3.0, 0))
        p.d('bassin', (K((0, 0), (1.2, .18), (1.66, -.05, 'part'), (3, 0)), K((0, -.08), (.40, -.24), (1.2, .02), (1.42, .04), (1.66, -.36, 'part'), (1.84, -.26, 'pose'), (3., -.08)), K((0, 0), (.4, -.08), (1.2, -.12), (1.42, -.16), (1.66, .42, 'part'), (1.88, .26, 'pose'), (3., 0)))).t('bassin', a * .5, -T * .3); p.t('dos', a * .4, -T * .3); p.t('torse', a * .8, -T * .6, T * .15); p.t('cou', .05 - a * .2, T * .3); p.t('cou2', -a * .3, T * .3); p.t('tete', K((0, 0), (1.42, .35), (1.66, -.15, 'part'), (2.2, .1), (3., 0)), T * .3); p.t('machoire', K((0, .06), (1.0, .10), (1.42, .60), (1.75, .50), (2.3, .06)))
        H = cle(t, (0, (-.04, 0, -.12)), (.40, (-.04, .10, -.30)), (.80, (-.55, 2.0, .10)), (1.20, (-.45, 4.10, -.20)), (1.42, (-.40, 4.30, -.46)), (1.55, (-.10, 3.50, 1.25), 'part'), (1.66, (.30, .22, 1.95), 'saute'), (1.78, (.30, .36, 1.88), 'pose'), (2.10, (.26, .20, 1.75)), (2.60, (.05, .50, .60)), (3.0, (-.04, 0, -.12))); b = K((0, 0), (.8, -.7), (1.2, -1.9), (1.42, -2.1), (1.66, .1, 'part'), (3., 0))
        membres(p, {'G': (.10, 0, .24, 0), 'D': (*H, b, (-1, .2, -.4))}, {'G': (.03, 0, -.10, 0), 'D': (-.03, 0, .14, K((0, 0), (1.42, 0), (1.66, .3), (2.2, 0)))}); return p

    def encaisse(t):
        p = Pose(C); K = lambda *k: cle(t, *k); a = K((0, 0), (.16, 1, 'pose'), (.40, .7), (.95, 0)); p.d('bassin', (.08 * a, -.08 - .10 * a, -.22 * a)).t('bassin', -.04 * a, .06 * a); p.t('dos', -.05 * a, .06 * a); p.t('torse', -.16 * a, .16 * a, .06 * a); p.t('cou', .05 - .22 * a, .15 * a); p.t('cou2', -.20 * a, .18 * a); p.t('tete', -.25 * a, .25 * a, .25 * a); p.t('machoire', .06 + .55 * a)
        membres(p, {'G': (.10 * a + .04, .30 * a, .14 - .10 * a, -.3 * a), 'D': (-.04, 0, -.12, 0)}, {'G': (.03, 0, -.10, 0), 'D': (-.03, 0, .14, 0)}); return p

    def evapore(t, D=.98):
        p = Pose(C); a, m = cle(t, (0, 0), (.42, 1, 'pose'), (D, 1.1)), cle(t, (0, 0), (.26, 0), (D, 1)); p.d('bassin', (0, -.08 + .10 * a + .55 * m, -.10 * a)).t('bassin', -.18 * a); p.t('dos', -.12 * a); p.t('torse', -.24 * a); p.t('cou', .05 - .28 * a); p.t('cou2', -.25 * a); p.t('tete', -.40 * a, 0, .1 * a); p.t('machoire', .06 + .6 * a)
        membres(p, {'G': (.55 * a, 1.1 * a + .3 * m, .10 * a, -.8 * a), 'D': (-.55 * a, .9 * a + .3 * m, 0, -.8 * a)}, {'G': (.03, .35 * m, -.10, .2 * m), 'D': (-.03, .35 * m, .14, .2 * m)}); return p
    C.gestes = dict(repos=(repos, 4.6, 1, {}), court=(court, 2.1, 1, dict(l=3.40)), frappe=(frappe, 3.0, 0, dict(touche=1.66)), encaisse=(encaisse, .95, 0, {}), fuit=(lambda t: court(t, 1.5, 3.30, .10), 1.5, 1, dict(l=3.30)), evapore=(evapore, .98, 0, {}))
    C.portee = ('doigtsD', (-1.05, .10, 1.14)); return C


# ------------------------------------------------------------------ ranger dans un fichier
def quat(R):
    K = np.array([[R[0, 0] - R[1, 1] - R[2, 2], 0, 0, 0], [R[0, 1] + R[1, 0], R[1, 1] - R[0, 0] - R[2, 2], 0, 0], [R[0, 2] + R[2, 0], R[1, 2] + R[2, 1], R[2, 2] - R[0, 0] - R[1, 1], 0], [R[2, 1] - R[1, 2], R[0, 2] - R[2, 0], R[1, 0] - R[0, 1], R[0, 0] + R[1, 1] + R[2, 2]]]) / 3
    w, v = np.linalg.eigh(K); q = v[:, -1]; return q if q[3] >= 0 else -q


def cuire(C):
    """Un fichier par monstre : l'entête, les deux corps (près, loin), puis les gestes : une rangée par image, un os = une rotation (quatre nombres) et une place (trois)."""
    corps, octets = [], b''
    for loin in (False, True):
        P, N, I, o, w, M, F, A = maille(C, loin); lo, hi = P.min(0), P.max(0); ech = (hi - lo).max() / 2; mi = (lo + hi) / 2
        a = np.zeros(len(P), dtype=[('p', '<i2', 3), ('m', 'u1'), ('f', 'u1'), ('n', 'i1', 3), ('a', 'u1'), ('o', 'u1', 2), ('w', 'u1'), ('z', 'u1')])
        a['p'], a['n'] = np.round((P - mi) / ech * 32767), np.round(N * 127); a['m'], a['f'], a['a'], a['w'] = [np.round(np.clip(x, 0, 1) * 255) for x in (M, F, A, w)]; a['o'] = o
        b = a.tobytes() + I.astype('<u2').tobytes(); b += b'\0' * (-len(b) % 4); corps.append(dict(points=len(P), triangles=len(I), ou=len(octets), milieu=mi.round(5).tolist(), echelle=round(float(ech), 6))); octets += b
    G, R = {}, []
    for nom, (f, d, boucle, plus) in C.gestes.items():
        n = max(2, int(round(d * IPS))); G[nom] = dict(debut=len(R), images=n, d=d, boucle=boucle, **plus)
        for i in range(n + 1):
            t = (i % n if boucle else i) / n * d; R.append([(quat(r), r @ C.os[o] + t_) for (r, t_), o in zip(f(t).finir(), C.os)])
        if 'touche' in plus:                                                       # où le coup arrive, dans le repère du monstre
            q = f(plus['touche']); G[nom]['ou'] = q.ou(*C.portee).round(3).tolist()
    Q = np.array([[x[0] for x in r] for r in R]); T = np.array([[x[1] for x in r] for r in R])
    for i in range(1, len(Q)):
        g = (Q[i] * Q[i - 1]).sum(-1) < 0; Q[i][g] *= -1                           # deux images voisines du même côté : on peut passer de l'une à l'autre tout droit
    ech = float(np.abs(T).max()); X = np.concatenate([np.round(Q * 32767), np.round(T / ech * 32767)], -1).astype('<i2'); X = np.diff(X, axis=0, prepend=np.zeros_like(X[:1])).astype('<i2')        # les écarts se serrent mieux
    ou = len(octets); octets += X.transpose(1, 2, 0).tobytes(); noms = list(C.os)
    e = dict(nom=C.nom, taille=C.echelle, corps=corps, os=[[n, *C.os[n].round(4).tolist()] for n in noms], rangees=len(R), ou=ou, echelle=round(ech, 6), gestes=G, yeux=[[*p, r, noms.index(o), *a] for p, r, o, a in C.yeux], volutes=[[*p, noms.index(o), r] for p, o, r in C.volutes])
    j = json.dumps(e, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); return gzip.compress(struct.pack('<I', len(j)) + j + octets, 9), e


TOUS = dict(rodeur=rodeur, griffu=griffu, massif=massif, colosse=colosse)
if __name__ == '__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True); ou = sys.argv[1]; os.makedirs(os.path.join(ou, 'monstres'), exist_ok=True)
    for nom in sys.argv[2:] or TOUS:
        z, e = cuire(TOUS[nom]()); open(os.path.join(ou, 'monstres', nom + '.bin'), 'wb').write(z)
        print(nom, [(c['points'], c['triangles']) for c in e['corps']], len(e['os']), 'os', e['rangees'], 'images', len(z) // 1024, 'Ko', 'coup', e['gestes']['frappe']['ou'], flush=True)
