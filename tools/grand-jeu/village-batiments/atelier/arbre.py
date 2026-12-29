"""L'arbre à souvenirs : un vieil arbre au tronc tordu, qui grandit en quatre tailles autour du même squelette.
usage : arbre.py [1 2 3 4], puis node emballer.mjs arbre
Le bois, le banc et les fruits : arbre-N.glb, au format des bâtiments. Le feuillage : arbre-N-feuilles.bin, des cartes pour la matière « feuilles » du jeu. Les lueurs et le creux : arbre-donnees.mjs.
Repère : z négatif vers la caméra et le feu, x positif à gauche de l'écran, le pied de l'arbre en (0, 0)."""
import gzip, json
from commun import *
from commun import _tube, _planche
from skimage.measure import marching_cubes
SITE = 'arbre'; D = os.path.join(ICI, '..')
HAUT, LARGE, GROS = (0, .52, .70, .87, 1.), (0, .46, .66, .85, 1.), (0, .34, .50, .67, .82)   # par taille : la hauteur, l'envergure, la grosseur du bois
NB = (0, 2, 3, 4, 5)                                                              # combien de grosses branches
A3 = lambda *p: np.array(p, float)
# les branches, dans l'ordre où elles poussent : le chemin, le rayon au départ et au bout, les fourches (d'où, vers où, rayon)
BRANCHES = [
    ([(-.06, 2.02, .22), (.12, 2.75, .46), (-.16, 3.55, .62), (.16, 4.35, .66), (.02, 5.05, .70)], .27, .075, [(.45, (.95, 4.35, .95), .09), (.62, (-.95, 4.75, .62), .08)]),
    ([(-.12, 1.92, .16), (-.62, 2.42, .16), (-1.12, 2.66, .02), (-1.62, 3.20, .14), (-2.10, 3.52, .02)], .24, .070, [(.50, (-1.42, 3.62, .82), .08), (.70, (-2.35, 3.02, .55), .06)]),
    ([(.06, 2.05, .30), (.45, 2.72, .85), (.98, 3.05, 1.30), (1.30, 3.62, 1.62)], .20, .070, [(.55, (.30, 3.55, 1.75), .07)]),
    ([(-.10, 2.20, .34), (-.42, 2.86, .92), (-.92, 3.22, 1.42), (-1.12, 3.86, 1.72)], .18, .065, [(.55, (-1.72, 3.32, 1.30), .06)]),
    ([(.10, 1.72, .10), (.62, 1.98, .02), (1.16, 1.98, -.10), (1.62, 2.26, .04), (2.12, 2.46, .22)], .25, .080, [(.55, (1.62, 2.72, .62), .08), (.30, (.92, 2.72, .10), .09)]),
]
# les nuages de feuilles que porte chaque branche : milieu, rayons
NUAGES = [
    [((.05, 5.35, .70), (1.15, .62, 1.05)), ((1.05, 4.62, 1.00), (.85, .52, .85)), ((-1.05, 4.98, .62), (.85, .50, .80))],
    [((-2.10, 3.72, .06), (1.00, .52, .92)), ((-1.40, 3.95, .85), (.82, .48, .80))],
    [((1.32, 3.88, 1.68), (.98, .56, .90)), ((.25, 3.98, 1.90), (.85, .50, .75))],
    [((-1.20, 4.10, 1.80), (.98, .55, .85)), ((-1.98, 3.42, 1.40), (.72, .42, .70))],
    [((2.18, 2.74, .28), (.92, .46, .86)), ((1.55, 3.05, .72), (.74, .42, .70)), ((.95, 3.02, .12), (.60, .36, .55))],
]
ECORCE = (.90, .77, .64)


def courbe(P_, n):
    """Une ligne souple qui passe par les points donnés."""
    P_ = np.array(P_, float); Q = np.vstack([2 * P_[0] - P_[1], P_, 2 * P_[-1] - P_[-2]]); R = []
    for t in np.linspace(0, len(P_) - 1 - 1e-6, n):
        i = int(t); u = t - i; a, b, c, d = Q[i:i + 4]; R.append(.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3))
    return np.array(R)


class Bois:
    """Des cônes arrondis fondus entre eux. L retient de quoi coudre l'écorce : le segment, son rayon, la longueur déjà parcourue."""
    def __init__(s): s.L = []
    def ligne(s, P_, R, k):
        l = 0.
        for i in range(len(P_) - 1): s.L.append((P_[i], P_[i + 1], R[i], R[i + 1], k, l)); l += np.linalg.norm(P_[i + 1] - P_[i])
    def champ(s, X):
        d = np.full(X.shape[:-1], 9.)
        for a, b, ra, rb, k, _ in s.L:
            ab = b - a; t = np.clip(((X - a) @ ab) / (ab @ ab), 0, 1); e = np.linalg.norm(X - a - t[..., None] * ab, axis=-1) - (ra + (rb - ra) * t); h = np.clip(.5 + .5 * (d - e) / k, 0, 1); d = d * (1 - h) + e * h - k * h * (1 - h)
        return d


def axe(y, q):
    """Où passe le tronc à la hauteur y (0 à 1) : il se penche, puis se redresse."""
    return A3(.16 * math.sin(y * 3.6) * q, 0, (.06 + .20 * y * y) * q)


def squelette(n):
    H, L, G = HAUT[n], LARGE[n], GROS[n]; T = lambda p: A3(p[0] * L, p[1] * H, p[2] * L); b = Bois(); HT = 2.05 * H
    brins = 5
    for i in range(brins):                                                        # cinq brins tordus : les côtes du vieux tronc
        P_, R = [], []
        for y in np.linspace(-.06, 1, 9):
            a = i / brins * 6.2832 + 1.15 + 1.9 * y; e = (.41 * (1 - .40 * max(y, 0)) + .14 * max(0, .22 - y) / .22) * G; P_.append(axe(y, L) + A3(math.cos(a) * e, y * HT, math.sin(a) * e)); R.append((.182 - .030 * y + .05 * max(0, .16 - y) / .16 + .022 * math.sin(7 * y + i * 2.1)) * G)
        b.ligne(np.array(P_), R, .055 * G)
    P_ = np.array([axe(y, L) + A3(0, y * HT, 0) for y in np.linspace(0, 1, 6)]); b.ligne(P_, [.27 * G] * 6, .04 * G)
    for i, (a, l) in enumerate(((-2.62, .62), (-1.02, .55), (-.10, .72), (.95, .60), (2.05, .66), (3.02, .70))):          # les racines, en griffes ; aucune devant le creux
        d = A3(math.cos(a), 0, math.sin(a)); s = A3(-d[2], 0, d[0]); r0 = .40 * G; q = l * G; C = courbe([d * r0 * .8 + A3(0, .34 * G, 0), d * (r0 + q * .30) + A3(0, .13 * G, 0), d * (r0 + q * .7) + s * .10 * G + A3(0, .01, 0), d * (r0 + q) - s * .05 * G + A3(0, -.13, 0)], 6); b.ligne(C, np.linspace(.17, .055, 6) * G, .10 * G)
    bouts = []
    for P_, r0, r1, F in BRANCHES[:NB[n]]:
        C = courbe([T(p) for p in P_], 11); k = .5 + .5 * G; R = np.linspace(r0 ** .8, r1 ** .8, 11) ** 1.25 * G * (1 + .10 * np.sin(np.arange(11) * 1.9)); b.ligne(C, np.maximum(R, .022), .08 * G)
        for t, f, r in F: i = int(t * 10); c = C[i]; e = T(f); m_ = (c + e) / 2 + A3(.06 * L, -.05 * H, -.05 * L); Q = courbe([c, m_, e], 5); b.ligne(Q, np.linspace(r, r * .55, 5) * G, .05 * G); bouts.append(e)
        bouts.append(C[-1])
    return b, H, L, G


NOEUDS = [((-.50, 1.30, -.36), .16), ((.55, .95, -.30), .13), ((.30, 1.72, -.40), .13), ((-.60, .55, -.10), .12), ((.05, 1.55, -.55), .09)]     # les loupes du bois
def creux(n):
    """L'entrée : une amande penchée, ouverte vers le feu. Milieu, demi-largeur, demi-hauteur."""
    H, G = HAUT[n], GROS[n]; return A3(.02, .86 * (.42 * H + .58 * G) + .02, -.47 * G), .225 * G ** .75, .45 * (.35 * H + .65 * G)


def peau(n, loin=False):
    """La peau du bois, en triangles, avec l'écorce cousue le long de chaque branche."""
    import bpy
    b, H, L, G = squelette(n); C, cl, ch = creux(n)
    pas = (.034 if n > 2 else .026) * (1.7 if loin else 1); E = np.array([np.minimum(q[0], q[1]) for q in b.L]).min(0) - .4 * max(G, .5), np.array([np.maximum(q[0], q[1]) for q in b.L]).max(0) + .3
    ax = [np.arange(l, h, pas) for l, h in zip(*E)]; Y_, Z_ = np.meshgrid(ax[1], ax[2], indexing='ij'); V_ = np.empty([len(a) for a in ax], np.float32)
    NO = []
    for c, r in NOEUDS:                                                           # chaque loupe est à moitié prise dans le tronc
        c = A3(c[0] * G, c[1] * H, c[2] * G)
        for _ in range(8): d0 = float(b.champ(c[None])[0]); gr = np.array([float(b.champ((c + e)[None])[0]) - d0 for e in np.eye(3) * .01]); gr /= np.linalg.norm(gr) + 1e-9; c = c - gr * (d0 + r * G * .45) * .7
        NO.append((c, r))
    def tout(X):
        d = b.champ(X)
        for c, r in NO: e = np.linalg.norm(X - c, axis=-1) - r * G; k = .13 * G; h = np.clip(.5 + .5 * (d - e) / k, 0, 1); d = d * (1 - h) + e * h - k * h * (1 - h)
        # la lèvre du creux est épaisse, comme une écorce qui s'est refermée autour ; puis on creuse
        q = X - C; x = q[..., 0] - q[..., 1] * .16; y = q[..., 1]; w = cl * np.clip(1 - .55 * np.clip(y / ch, 0, 1) ** 1.6, .2, 1); f = np.sqrt((x / w) ** 2 + (y / ch) ** 2); av = np.exp(-((q[..., 2] + .02) / (.30 * G)) ** 2)
        d = d - .055 * G * np.exp(-((f - 1.28) / .26) ** 2) * av; fond = np.maximum((f - 1) * w * .9, np.abs(q[..., 2] + .30 * G) - .62 * G); k = .035 * G; h = np.clip(.5 - .5 * (d + fond) / k, 0, 1); return d * (1 - h) - fond * h + k * h * (1 - h)
    for i, x in enumerate(ax[0]): V_[i] = tout(np.stack([np.full_like(Y_, x), Y_, Z_], -1))
    V, F, _, _ = marching_cubes(V_, 0, spacing=(pas,) * 3); V = V + E[0]
    bpy.ops.wm.read_factory_settings(use_empty=True); me = bpy.data.meshes.new('m'); me.from_pydata(V.tolist(), [], F.tolist()); o = bpy.data.objects.new('m', me); bpy.context.collection.objects.link(o); bpy.context.view_layer.objects.active = o; o.select_set(True)
    N = o.vertex_groups.new(name='g'); f = np.exp(-(np.linalg.norm(V - C, axis=1) / (.8 * G)) ** 2)                     # plus de triangles autour du creux
    for k in range(11): N.add(np.nonzero(np.round(f * 10) == k)[0].tolist(), k / 10, 'REPLACE')
    d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, ((0, 1300, 1600, 1900, 2150) if not loin else (0, 420, 520, 640, 760))[n] / len(F)); d.vertex_group = 'g'; d.vertex_group_factor = .6; d.invert_vertex_group = True; bpy.ops.object.modifier_apply(modifier='d')
    me = o.data; me.calc_loop_triangles(); V = np.array([v.co[:] for v in me.vertices]); F = np.array([t.vertices[:] for t in me.loop_triangles])
    # l'écorce : pour chaque triangle, la branche la plus proche ; le fil suit la torsion du tronc
    M_ = V[F].mean(1); B = np.full(len(F), 9.); J = np.zeros(len(F), int)
    for j, (a, c, ra, rb, _, _) in enumerate(b.L): ab = c - a; t = np.clip(((M_ - a) @ ab) / (ab @ ab), 0, 1); e = np.linalg.norm(M_ - a - t[:, None] * ab, axis=1) - (ra + (rb - ra) * t); q = e < B; B[q], J[q] = e[q], j
    U_, nt = [], 5 * 8 + 5
    for f, j in zip(F, J):
        a, c, ra, rb, _, l = b.L[j]
        if j < nt: y = V[f][:, 1] / (2.05 * H); O = np.array([axe(v, L) for v in y]); w = np.arctan2(V[f][:, 2] - O[:, 2], V[f][:, 0] - O[:, 0]) - 1.9 * y; v, r = V[f][:, 1], .52 * G
        else: ab = (c - a) / np.linalg.norm(c - a); u = np.cross(ab, [0, 0, 1.] if abs(ab[2]) < .8 else [1., 0, 0]); u /= np.linalg.norm(u); s = np.cross(ab, u); q = V[f] - a; w = np.arctan2(q @ s, q @ u); v, r = l + q @ ab, max(ra, .06)
        w = w[0] + (w - w[0] + math.pi) % (2 * math.pi) - math.pi; fin = 1.6 if j < nt else 1.15; tour = max(1, round(2 * math.pi * r * 1.9 * fin)); U_.append([(float(p / (2 * math.pi) * tour), float(z * 1.7 * fin)) for p, z in zip(w, v)])
    q = V - C; dedans = np.exp(-((q[:, 0] - q[:, 1] * .16) / (cl * 1.0)) ** 4 - (q[:, 1] / (ch * 1.02)) ** 4) * (q[:, 2] > -.16 * G) * (q[:, 2] < .4 * G); return V, F, U_, dedans


def rides(V, F):
    """Le fond des plis, de 0 à 1 : là où les voisins d'un point sont devant lui."""
    N = np.zeros_like(V); n = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    for k in range(3): np.add.at(N, F[:, k], n)
    N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9; S_, C_ = np.zeros_like(V), np.zeros(len(V))
    for a, b in ((0, 1), (1, 2), (2, 0), (1, 0), (2, 1), (0, 2)): np.add.at(S_, F[:, a], V[F[:, b]]); np.add.at(C_, F[:, a], 1)
    d = S_ / np.maximum(C_, 1)[:, None] - V; return np.clip((d * N).sum(1) / (np.linalg.norm(d - N * (d * N).sum(1)[:, None], axis=1) + .035) * 1.4, -1, 1), N


DEDANS = {}
def garder(n, V, F):
    """La lumière du creux : une peau lisse tendue juste derrière la lèvre, en amande. Pour chaque point : sa place, et sa force de 0 (la lèvre) à 1. Le bois du fond est fait de grands triangles : seul, il donnait un bord carré."""
    from mathutils.bvhtree import BVHTree
    C, l, h = creux(n); G = GROS[n]; A = BVHTree.FromPolygons([tuple(v) for v in V], [tuple(map(int, f)) for f in F]); NA, FF = 28, (0, .30, .55, .74, .88, 1.0, 1.12)
    def lieu(f, t): y = h * f * math.sin(t); w = l * min(1, max(.2, 1 - .55 * min(1, max(0, y / h)) ** 1.6)); return C[0] + w * f * math.cos(t) + y * .16, C[1] + y
    zl = []
    for k in range(NA): x, y = lieu(1.16, k / NA * 2 * math.pi); q = A.ray_cast((x, y, C[2] - 3), (0, 0, 1)); zl.append(q[0].z if q[0] else C[2])
    zl = np.array(zl); zl = sum(np.roll(zl, d) * w for d, w in ((-2, .1), (-1, .2), (0, .4), (1, .2), (2, .1))); m0 = float(zl.mean()); p, F_ = [], []
    for f in FF:
        for k in range(NA if f else 1): x, y = lieu(f, k / NA * 2 * math.pi); z = (zl[k] * f + m0 * (1 - f) if f else m0) + .035 * G + .16 * G * max(0, 1 - f * f); p += [x, y, z, min(1, max(0, 1.05 - f) / .92) ** .85]
    r = lambda i, k: 0 if i == 0 else 1 + (i - 1) * NA + k % NA
    for i in range(1, len(FF)):
        for k in range(NA): F_ += [r(i - 1, k), r(i, k + 1), r(i, k)] if i == 1 else [r(i - 1, k), r(i, k + 1), r(i, k), r(i - 1, k), r(i - 1, k + 1), r(i, k + 1)]
    if not LOIN[0]: DEDANS[n] = dict(p=[round(float(q), 3) for q in p], f=F_)
    # le bois du dedans recule derrière cette lumière : un grand triangle du fond passait devant
    y = V[:, 1] - C[1]; x = V[:, 0] - C[0] - y * .16; w = l * np.clip(1 - .55 * np.clip(y / h, 0, 1) ** 1.6, .2, 1); f = np.hypot(x / w, y / h); t = np.arctan2(y / h, x / w) / (2 * math.pi) * NA % NA; k = t.astype(int) % NA; u = t - np.floor(t); z = (zl[k] * (1 - u) + zl[(k + 1) % NA] * u) * f + m0 * (1 - f) + .035 * G + .16 * G * np.maximum(0, 1 - f * f)
    q = (f < 1.02) & (V[:, 2] < C[2] + .4 * G); V = V.copy(); V[q, 2] = np.maximum(V[q, 2], z[q] + .07 * G * np.clip((1.02 - f[q]) / .12, 0, 1)); return V


def bois(m, g, n):
    V, F, U_, dedans = peau(n, LOIN[0]); V = garder(n, V, F); a = len(m.V); m.t = ECORCE; m.ajoute([tuple(v) for v in V], [tuple(map(int, f)) for f in F], U_, 'ecorce', True); c_, _, h_ = creux(n); m.garde = {i for i, f in enumerate(F) if np.linalg.norm(V[f].mean(0) - c_) < h_ * 1.6}      # le creux se voit de tout près : on n'y retire rien
    H, G = HAUT[n], GROS[n]; cr, _ = rides(V, F)
    for i, v in enumerate(V):                                                     # le bois jeune des bouts est plus clair ; l'intérieur du creux est couleur de miel ; la mousse monte du côté de l'ombre
        t = A3(*ECORCE) * (.80 + .32 * min(1, max(0, v[1] / (4.4 * H)))) * (1 + .10 * bruit3((v * 1.7)[None], 3)[0]); t = t * (1 - .55 * max(0, cr[i]) + .22 * max(0, -cr[i])); mo = max(0, bruit3((v * 2.1 + 5)[None], 4)[0] + .10) * max(0, 1 - v[1] / (1.7 * H)) * 1.6; t = t * (1 - min(.75, mo)) + A3(.70, .86, .42) * min(.75, mo)
        C, l_, h_ = creux(n); le = math.exp(-((math.hypot((v[0] - C[0] - (v[1] - C[1]) * .16) / l_, (v[1] - C[1]) / h_) - 1.18) / .20) ** 2) * (v[2] < C[2] + .12 * G); t = t * (1 - .50 * le * (1 - dedans[i]))
        d = dedans[i]; m.T[a + i] = tuple(t * (1 - d) + A3(1.45, 1.02, .52) * d)


def banc(m, g, n):
    """Un banc en fer à cheval, ouvert devant le creux. Il s'allonge avec l'arbre : on l'a prolongé à chaque fois."""
    r0, r1, y0 = .84, 1.130, .44; tot = {1: 2, 2: 4, 3: 6, 4: 8}[n]; pas = 5.0 / 8; A = [(-1.5708 + 3.1416) + (i - tot / 2) * pas for i in range(tot + 1)]; Y = lambda x, z: float(W.lieu.hauteur(x, z)); q = lambda a, r, y: A3(math.cos(a) * r, y, math.sin(a) * r)
    for i in range(tot):
        a, b = A[i] + .012, A[i + 1] - .012
        for j in range(1 if LOIN[0] else 3): r = r0 + (r1 - r0) * ((j + .5) / 3 if not LOIN[0] else .5); m.t = tuple(A3(1.12, .92, .68) * g.uniform(.80, 1.10)); planche(m, q(a, r / math.cos(pas / 2) * .995, y0), q(b, r / math.cos(pas / 2) * .995, y0 + g.uniform(-.006, .006)), .094 if not LOIN[0] else .30, .045, g)
    for a in A[::2] if LOIN[0] else A:
        m.t = tuple(A3(.82, .68, .52) * g.uniform(.9, 1.05)); p = q(a, (r0 + r1) / 2, 0); p[1] = Y(p[0], p[2])
        if LOIN[0]: continue
        for r in (r0 + .06, r1 - .06): c = q(a, r, 0); perche(m, (c[0], Y(c[0], c[2]) - .12, c[2]), (c[0], y0 - .02, c[2]), .036, g, 5)
        planche(m, q(a, r0 + .01, y0 - .045), q(a, r1 - .01, y0 - .045), .07, .045, g)


def pied(m, g, n):
    """Au pied : des pierres moussues entre les racines, et deux dalles usées qui mènent au creux."""
    if LOIN[0]: return
    Y = lambda x, z: float(W.lieu.hauteur(x, z)); G = GROS[n]
    for a, r, s in ((-.62, .74, .11), (-.36, .66, .08), (-2.66, .72, .10), (1.4, .66, .10), (2.5, .70, .09))[:2 + n]: x, z = math.cos(a) * r, math.sin(a) * r; m.t = (.88, .92, .84); pierre(m, (x, Y(x, z) + s * .25, z), (s * 1.2, s * .8, s), g, 2, .2, .05, 'roche', rot([0, 1, 0], a))
    for x, z, r in ((.05, -.86, .24), (-.10, -1.38, .28), (.16, -1.92, .26))[-min(3, n):]: dalle(m, x, z, r, g, (.96, .92, .86))


def etai(m, g):
    """La grosse branche basse est vieille et lourde : quelqu'un lui a taillé une béquille fourchue."""
    p = A3(1.30, 0, -.10); y = float(W.lieu.hauteur(p[0] + .16, p[2] - .12)); m.t = (.98, .80, .60); a, b = A3(p[0] + .16, y - .15, p[2] - .14), A3(p[0], 1.66, p[2]); perche(m, a, b, .058, g, 7)
    for s in (-1, 1): LOIN[0] or perche(m, b - A3(0, .04, 0), b + A3(.13 * s, .20, .03 * s), .040, g, 5)
    m.t = (.80, .66, .44); LOIN[0] or tube(m, [b - A3(0, .10, 0), b - A3(0, .02, 0)], [.070, .072], 7, 'uni', g)


def nuages(n):
    H, L = HAUT[n], LARGE[n]; q = (0, .62, .76, .90, 1.)[n]; R = []
    for b in NUAGES[:NB[n]]: R += [(A3(c[0] * L, c[1] * H + (1 - H) * .10, c[2] * L), A3(*r) * q) for c, r in b]
    return R


def feuilles(n, loin):
    """Des cartes : milieu, deux demi-côtés, le sens de la lumière, l'image, le creux, la teinte. Des boules de bouquets, posées en nuages ; le dessous est plat, comme sur un vieil arbre."""
    g = np.random.default_rng(12); K = []; N_ = nuages(n); C0 = np.mean([c for c, _ in N_], 0)
    for ic, (c, r) in enumerate(N_):
        nb = max(4, round(5.4 * r[0] * r[2])); B = [(A3(0, .10, 0), .80)] + [(A3(math.cos(w), 0, math.sin(w)) * .56 + A3(0, g.uniform(-.22, .26), 0), g.uniform(.46, .62)) for w in (np.arange(nb) + g.uniform(0, 1)) / nb * 6.2832]
        for o, s in B:
            m_ = c + o * r; ra = r * s * A3(1, 1.15, 1); k = (11 if s > .7 else 7) if not loin else (4 if s > .7 else 2); ton = g.uniform(.86, 1.14); chaud = g.uniform(0, 1)
            for i in range(k):
                y = 1 - 1.62 * ((i + .5) / k); w = i * 2.39996 + g.uniform(0, 1.2); d = A3(math.sqrt(max(0, 1 - y * y)) * math.cos(w), y, math.sqrt(max(0, 1 - y * y)) * math.sin(w)); p = m_ + d * ra * .74; pl = d + g.uniform(-.55, .55, 3) + A3(0, .28, -.10); pl /= np.linalg.norm(pl); t = np.cross(pl, [0, 1, 0] if abs(pl[1]) < .9 else [1, 0, 0]); t /= np.linalg.norm(t); v = np.cross(pl, t); a = g.uniform(0, 6.3); h = float(np.mean(ra)) * g.uniform(.56, .92) * (1.75 if loin else 1); X, Y_ = (t * math.cos(a) + v * math.sin(a)) * h, (-t * math.sin(a) + v * math.cos(a)) * h
                nrm = d * .75 + (p - c) / r * .45 + (p - C0) * .10; nrm /= np.linalg.norm(nrm); ha = (p[1] - c[1]) / r[1]; cr = min(1, .38 + .38 * max(0, d[1] + .35) + .20 * max(0, ha))
                # un vert profond, qui s'éclaircit et se dore vers le dessus et les bords
                f = np.clip(.42 * ha + .30 * chaud + g.uniform(-.12, .12) + .10, 0, 1); te = (A3(.185, .290, .095) * (1 - f) + A3(.40, .435, .110) * f) * ton * g.uniform(.90, 1.10); K.append(np.concatenate([p, X, Y_, nrm, [i % 2, cr], te]))
    return np.array(K)


def fruits(n):
    """À la troisième taille l'arbre donne ; à la quatrième il en est chargé. Pour chaque fruit : sa place, son rayon, sa couleur de 0 (rouge) à 1 (doré). Ils pendent sous les nuages, du côté que l'on voit."""
    g = np.random.default_rng(8); R = []
    for c, r in nuages(n) if n > 2 else ():
        for _ in range({3: 2, 4: 3}[n]): w = g.uniform(-2.9, -.2); q = g.uniform(.35, .74); R.append([round(float(v), 3) for v in (*(c + A3(math.cos(w) * r[0] * q, -r[1] * g.uniform(.24, .52), math.sin(w) * r[2] * q)), g.uniform(.062, .080), g.random())])
    return R


def lueurs(n):
    """Trente places dans le feuillage, du côté que l'on voit. L'ordre compte : on n'allume que les premières."""
    g = np.random.default_rng(5); N_ = nuages(n); P_ = []
    for i in range(400):
        c, r = N_[i % len(N_)]; w = g.uniform(-3.0, -.14); y = g.uniform(-.55, .60); k = math.sqrt(1 - y * y); P_.append(c + A3(math.cos(w) * k * r[0], y * r[1], math.sin(w) * k * r[2]) * g.uniform(.94, 1.06))
    Q = [P_[0]]
    while len(Q) < 30: Q.append(max(P_, key=lambda p: min(np.linalg.norm((p - q) * [1, 1, .5]) for q in Q)))
    return Q


def dessiner(m, g, n):
    bois(m, g, n); banc(m, g, n); pied(m, g, n)
    if n == 4: etai(m, g)


if __name__ == '__main__':
    N = [int(a) for a in sys.argv[1:]] or [1, 2, 3, 4]; fabriquer('arbre', SITE, N, dessiner); (sx, sz, _), base = ou_base(SITE); r2 = lambda v: [round(float(q), 3) for q in v]; f = os.path.join(D, 'arbre-donnees.mjs'); T = {}
    for n in N:
        A, B = feuilles(n, 0), feuilles(n, 1); E = np.array([2048] * 3 + [8192] * 6 + [16384] * 3 + [1, 16384] + [16384] * 3); q = np.round(np.vstack([A, B]) * E).astype('<i2'); o = gzip.compress(np.array([len(A), len(B)], '<i2').tobytes() + q.T.tobytes(), 9, mtime=0); open(os.path.join(D, 'arbre-%d-feuilles.bin' % n), 'wb').write(o); print('feuilles', n, len(A) * 2, 'triangles, de loin', len(B) * 2, len(o) // 1024, 'Ko')
    cache = os.path.join(W.T, 'arbre-dedans.json'); json.dump({**(json.load(open(cache)) if os.path.exists(cache) else {str(k): dict(p=[], f=[]) for k in (1, 2, 3, 4)}), **{str(k): v for k, v in DEDANS.items()}}, open(cache, 'w'))
    for n in (1, 2, 3, 4): c, l, h = creux(n); T[n] = dict(creux=dict(c=r2(c), l=round(float(l), 3), h=round(float(h), 3)), lueurs=[r2(p) for p in lueurs(n)], fruits=fruits(n), dedans=DEDANS.get(n) or json.load(open(cache))[str(n)], haut=round(float(max(c_[1] + r_c[1] for c_, r_c in nuages(n))), 2))
    open(f, 'w').write('// Écrit par atelier/arbre.py. Repère : le pied de l\'arbre ; z négatif vers le feu et la caméra.\nexport const SITE = %s;\nexport const TAILLES = %s;\n' % (json.dumps(dict(x=sx, z=sz, t=0, base=round(base, 3))), json.dumps(T, separators=(',', ':'))))
