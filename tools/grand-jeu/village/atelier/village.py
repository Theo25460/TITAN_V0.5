"""Le village de la vallée de l'Aube, vu de haut : sol, ruines, puits, auberge, tour, ponton, arbres, objets de la vie.
usage : village.py       écrit $JEU_TRAVAIL/village/*.glb (bruts) et donnees/village.json, sol-carte.png
Tout est dessiné par le code. Chaque sommet porte : sa matière, son tour de pose (pour voir la construction), sa teinte, l'ombre des creux."""
import json, math, os, re, struct, sys
from multiprocessing import get_context
import bpy                                                                       # avant mathutils
Pool = get_context("fork").Pool
import numpy as np
ICI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, ICI)
from plan import *
import outils, lieu
from outils import M, bruit3, fbm, pierre, planche, tube, carte, rot
from lieu import mur, eboulis, planche_ronde
T = os.path.join(os.environ.get('JEU_TRAVAIL', '/tmp/jeu'), 'village'); os.makedirs(T, exist_ok=True); D = os.path.join(ICI, '..', 'donnees')
MAT = ['mur', 'bois', 'roche', 'ecorce', 'chaume', 'toile']; PL = json.load(open(os.path.join(CH1, 'matieres', 'plantes.json')))
case = lambda n: [(v['x'], v['y'], v['w'], v['h']) for k, v in PL.items() if k.startswith(n)]
lieu.hauteur = hauteur
Y = lambda x, z: float(hauteur(x, z))


def sol_battu(X, Z, C, Te, A):
    """à l'emplacement des bâtiments, et dans la cour de la forge : de la terre battue claire, pas un trou noir quand la ruine s'en va"""
    on = .16 * np.sin(X * 2.3 + np.sin(Z * 1.7)) + .12 * np.sin(Z * 3.1 + X * .9)
    for x, z, a, b in ((-10., 9.6, 4.9, 3.3), (6.6, 5.4, 1.9, 1.9), (9.4, 23.4, 2.7, 2.7), (12.3, -6.8, 2.8, 1.3)):
        r = ((np.abs(X - x) / a) ** 3.2 + (np.abs(Z - z) / b) ** 3.2) ** (1 / 3.2) + on; k = np.clip((1.12 - r) / .24, 0, 1); k = k * k * (3 - 2 * k)
        C = np.maximum(C, k * .70); Te = Te * (1 - .55 * k); A = np.maximum(A, k * .96)
    for L_, l, f in USURE:                                                            # la cour de chaque bâtiment, et le sentier que les pas y ont fait
        r = dist_ligne(X, Z, L_) if len(L_) > 1 else np.hypot(X - L_[0][0], Z - L_[0][1]); k = np.clip((l * (1.15 + on) - r) / (.55 * l), 0, 1); k = k * k * (3 - 2 * k); C = np.maximum(C, k * f); Te = Te * (1 - .5 * k); A = np.maximum(A, k * .9)
    return C, Te, A


class P(M):
    """Un maillage qui retient la teinte et le tour de pose de chaque pièce."""
    def __init__(s): super().__init__(); s.t = (1, 1, 1); s.o = 0.; s.T, s.O, s.G = [], [], []; s.n = 0
    def ajoute(s, V, F, U=None, mat='mur', lisse=False):
        s.T += [s.t] * len(V); s.O += [s.o] * len(V); b = super().ajoute(V, F, U, mat, lisse); s.n += 1; s.G += [s.n] * len(F); return b


class local:
    """Bâtir dans le repère d'un site, puis poser au bon endroit."""
    def __init__(s, m, nom): s.m, s.nom = m, nom
    def __enter__(s):
        s.i = len(s.m.V); a, c, t = SITES[s.nom]; ca, sa = math.cos(t), math.sin(t); b = base(s.nom); s.f = lambda x, z: (a + x * ca + z * sa, c - x * sa + z * ca)
        lieu.hauteur = lambda x, z: hauteur(*s.f(np.asarray(x, float), np.asarray(z, float))) - b; return s
    def __exit__(s, *_):
        lieu.hauteur = hauteur; b = base(s.nom)
        for k in range(s.i, len(s.m.V)): x, y, z = s.m.V[k]; X, Z = s.f(x, z); s.m.V[k] = [X, y + b, Z]


# ------------------------------------------------------------------ petits objets
# Ce qui est dessiné ici a son propre hasard (H) : le tirage commun g ne bouge pas, donc rien d'autre ne se déplace dans le village.
def galet(m, x, y, z, t, H):
    """Un galet : un dôme de sept côtés, lisse, à moitié pris dans le sable."""
    n = 7; a0, e, c = H.uniform(0, 6.3), H.uniform(.62, .95), H.uniform(.40, .62); k = H.uniform(0, 6.3); V = []
    for r_, h in ((1.0, -.35), (.86, .42 * c)):
        for j in range(n): a = a0 + j / n * 6.283; q = t * r_ * (1 + .10 * math.sin(a * 2 + k)); u, v = math.cos(a) * q, math.sin(a) * q * e; V.append((x + u * math.cos(k) - v * math.sin(k), y + t * h, z + u * math.sin(k) + v * math.cos(k)))
    V.append((x, y + t * c, z)); F = [[i, n + i, n + (i + 1) % n, (i + 1) % n] for i in range(n)] + [[n + i, 2 * n, n + (i + 1) % n] for i in range(n)]; o = H.uniform(0, 9, 2); te = H.uniform(.72, 1.12); m.t = (te, te * H.uniform(.94, 1.0), te * H.uniform(.88, 1.0))
    m.ajoute(V, F, [[(V[q][0] + o[0], V[q][2] + o[1]) for q in f] for f in F], 'roche', True); m.t = (1, 1, 1)


def chou(m, x, z, te, H):
    """Un chou : un cœur rond, deux couronnes de feuilles larges qui s'ouvrent, creusées, le bord plus clair."""
    y = Y(x, z); a0 = H.uniform(0, 6.3); T_ = np.array(te)
    for n, r0, r1, h0, h1, w, l in ((6, .04, .235, .03, .085, .115, .80), (5, .03, .165, .05, .165, .095, 1.0)):
        for k in range(n):
            a = a0 + (k + .5 * (n == 5)) / n * 6.283 + H.uniform(-.12, .12); d = np.array([math.cos(a), 0, math.sin(a)]); s = np.array([-d[2], 0, d[0]]); o = np.array([x, y, z]); m.t = tuple(T_ * l * H.uniform(.86, 1.14)); rm = (r0 + r1) / 2; hm = (h0 + h1) / 2 + .012
            V = [o + d * r0 + [0, h0, 0], o + d * rm + s * w * .92 + [0, hm + .035, 0], o + d * rm + [0, hm - .012, 0], o + d * rm - s * w * .92 + [0, hm + .035, 0], o + d * r1 + s * w * .62 + [0, h1 + .02, 0], o + d * (r1 + .035) + [0, h1 - .015, 0], o + d * r1 - s * w * .62 + [0, h1 + .02, 0]]
            m.ajoute(V, [[0, 2, 1], [0, 3, 2], [1, 2, 5, 4], [2, 3, 6, 5]], [[(0, 0)] * 3] * 2 + [[(0, 0)] * 4] * 2, 'toile', True)
    n = 7; V = [(x + math.cos(j / n * 6.283) * .085, y + .07, z + math.sin(j / n * 6.283) * .085) for j in range(n)] + [(x + math.cos(j / n * 6.283 + .4) * .062, y + .145, z + math.sin(j / n * 6.283 + .4) * .062) for j in range(n)] + [(x, y + .172, z)]; m.t = tuple(T_ * 1.18)
    F = [[i, n + i, n + (i + 1) % n, (i + 1) % n] for i in range(n)] + [[n + i, 2 * n, n + (i + 1) % n] for i in range(n)]; m.ajoute(V, F, [[(0, 0)] * len(f) for f in F], 'toile', True); m.t = (1, 1, 1)


def dalle(m, r0, r1, a0, a1, H):
    """Une dalle du pavage : la place entre deux rangs et deux rayons, moins le joint ; des coins cassés, le bord usé, deux centimètres au plus au-dessus du sol."""
    rm, am = (r0 + r1) / 2, (a0 + a1) / 2; x, z = math.cos(am) * rm, math.sin(am) * rm; j = H.uniform(.020, .036); C = []
    for r_, a_, sr, sa in ((r0, a0, 1, 1), (r0, a1, 1, -1), (r1, a1, -1, -1), (r1, a0, -1, 1)): r_ += sr * j + H.normal(0, .016); a_ += (sa * j + H.normal(0, .016)) / r_; C.append(np.array([math.cos(a_) * r_, math.sin(a_) * r_]))
    B = []
    for k in range(4):                                                             # chaque coin est cassé, plus ou moins
        p, av, ap = C[k], C[k - 1], C[(k + 1) % 4]; c1, c2 = H.uniform(.03, .11) * (1.9 if H.random() < .22 else 1), H.uniform(.03, .11); B += [p + (av - p) / np.linalg.norm(av - p) * c1, p + (ap - p) / np.linalg.norm(ap - p) * c2]
    n = 8; o0 = np.array([x, z]); y = Y(x, z); p = H.uniform(-.016, .016, 2); V = []
    for k, h in ((1.0, -.05), (.985, .004), (.915, .016)):
        for b in B: q = o0 + (b - o0) * k; V.append((q[0], y + h + p @ (q - o0), q[1]))
    F = [[i * n + e, (i + 1) * n + e, (i + 1) * n + (e + 1) % n, i * n + (e + 1) % n] for i in range(2) for e in range(n)] + [[2 * n + e for e in range(n)][::-1]]; te = H.uniform(.78, 1.16); m.t = tuple(np.array(DALLE) * te * np.array([1, H.uniform(.96, 1.01), H.uniform(.88, 1.02)])); o = H.uniform(0, 9, 2)
    m.ajoute(V, F, [[(V[q][0] + o[0], V[q][2] + o[1]) for q in f] for f in F], 'roche', False); m.t = (1, 1, 1)


def tonneau(m, x, y, z, g, h=.78, r=.29):
    m.t = (.86, .66, .46); tube(m, [(x, y + h * t, z) for t in (0, .25, .5, .75, 1)], [r * k for k in (.84, .97, 1.02, .97, .84)], 10, 'bois', g); m.t = (.30, .28, .27)
    for t in (.16, .84): tube(m, [(x, y + h * (t - .035), z), (x, y + h * (t + .035), z)], [r * .96] * 2, 10, 'bois', g, bouts=False)
    m.t = (1, 1, 1)


def caisse(m, x, y, z, a, t, g):
    c, s = math.cos(a), math.sin(a); m.t = (.95, .78, .58)
    for i in range(3):
        for k in (-1, 1): e = np.array([-s, 0, c]) * k * t / 2; planche(m, np.array([x - c * t * .62, y + t * (.14 + i * .27), z - s * t * .62]) + e, np.array([x + c * t * .62, y + t * (.14 + i * .27), z + s * t * .62]) + e, t * .24, .03, g, haut=np.array([-s, 0, c]))
        for k in (-1, 1): e = np.array([c, 0, s]) * k * t * .6; planche(m, np.array([x + s * t * .5, y + t * (.14 + i * .27), z - c * t * .5]) + e, np.array([x - s * t * .5, y + t * (.14 + i * .27), z + c * t * .5]) + e, t * .24, .03, g, haut=np.array([c, 0, s]))
    m.t = (1, 1, 1)


def citrouille(m, x, z, r, g, y=None):
    y = Y(x, z) if y is None else y; n, c = 20, 10; V, F, U = [], [], []; te = g.uniform(0, 1); m.t = (1.0, .40 + .12 * te, .085)
    for i, (h, k) in enumerate(((0, .42), (.16, .84), (.46, 1.0), (.74, .82), (.88, .46), (.82, .10))):
        for j in range(n): a = j / n * 6.283; q = r * k * (1 + .055 * math.cos(a * c)); V.append((x + math.cos(a) * q, y + h * r * 1.35, z + math.sin(a) * q))
    for i in range(5):
        for j in range(n): F.append([i * n + j, (i + 1) * n + j, (i + 1) * n + (j + 1) % n, i * n + (j + 1) % n])
    F.append([5 * n + j for j in range(n)][::-1]); m.ajoute(V, F, [[(.3, .3)] * len(f) for f in F], 'toile', True); m.t = (.42, .46, .20); tube(P(), [(0, 0, 0), (0, 1, 0)], [1, 1], 5, 'toile', g); tube(m, [(x, y + r * 1.10, z), (x + r * .06, y + r * 1.35, z), (x + r * .22, y + r * 1.52, z + r * .1)], [r * .15, r * .09, r * .08], 6, 'toile', np.random.default_rng(3)); m.t = (1, 1, 1)


def tissu(m, A, B, C, D_, creux, n, g, te, mat='toile', bord=0.):
    """Une toile tendue entre quatre coins ; creux : de combien elle pend."""
    A, B, C, D_ = (np.asarray(q, float) for q in (A, B, C, D_)); V, F, U = [], [], []; o = g.uniform(0, 5, 2); L1, L2 = np.linalg.norm(B - A), np.linalg.norm(D_ - A)
    for i in range(n + 1):
        for j in range(n + 1):
            u, v = i / n, j / n; q = A * (1 - u) * (1 - v) + B * u * (1 - v) + C * u * v + D_ * (1 - u) * v; q = q - np.array([0, creux * 16 * u * (1 - u) * v * (1 - v) + creux * .5 * (1 - abs(2 * u - 1)) * (abs(2 * v - 1) > .99) , 0]) + [0, .03 * math.sin(u * 9 + v * 4 + o[0]), 0]
            V.append(q)
    for i in range(n):
        for j in range(n): a = i * (n + 1) + j; F.append([a, a + 1, a + n + 2, a + n + 1]); U.append([(o[0] + (i + p) / n * L1, o[1] + (j + q) / n * L2) for p, q in ((0, 0), (0, 1), (1, 1), (1, 0))])
    m.t = te; m.ajoute(V, F, U, mat, True); m.t = (1, 1, 1)


def bache(m, A, B, C, D_, creux, g, te):
    """Une grande bâche : cinq lés cousus bord à bord, chacun passé à sa façon, des ourlets, deux pièces rapportées. Elle pend entre ses attaches."""
    A, B, C, D_ = (np.asarray(q, float) for q in (A, B, C, D_)); g.uniform(0, 5, 2); L1, L2 = np.linalg.norm(B - A), np.linalg.norm(D_ - A); te = np.array(te); N = 5
    def pt(u, v, h=0.):
        q = A * (1 - u) * (1 - v) + B * u * (1 - v) + C * u * v + D_ * (1 - u) * v; k = u * N % 1
        return q - np.array([0, creux * 16 * u * (1 - u) * v * (1 - v) + .11 * 4 * k * (1 - k) * (.35 + .65 * abs(2 * v - 1)) - .02 * math.sin(v * 11 + u * 7) - h, 0])
    def pan(u0, u1, v0, v1, nu, nv, h, t, dep=(0, 0)):
        V = [pt(u0 + (u1 - u0) * i / nu, v0 + (v1 - v0) * j / nv, h) for i in range(nu + 1) for j in range(nv + 1)]; F, U = [], []
        for i in range(nu):
            for j in range(nv): a = i * (nv + 1) + j; F.append([a, a + 1, a + nv + 2, a + nv + 1]); U.append([(dep[0] + (u0 + (i + p) * (u1 - u0) / nu) * L1, dep[1] + (v0 + (j + q) * (v1 - v0) / nv) * L2) for p, q in ((0, 0), (0, 1), (1, 1), (1, 0))])
        m.t = tuple(np.clip(t, 0, 1.9)); m.ajoute(V, F, U, 'toile', True)
    for k, f in enumerate((1.0, 1.13, .93, 1.07, .97)): pan(k / N, (k + 1) / N, 0, 1, 4, 7, 0, te * f + np.array([0, .02, .03]) * (k % 2), (k * 1.7, k * .9))
    for k in range(1, N): pan(k / N - .006, k / N + .006, 0, 1, 1, 7, .014, te * .62)
    for v in (0., .972): pan(0, 1, v, v + .028, 20, 1, .012, te * .74)
    pan(.255, .345, .52, .66, 2, 2, .02, np.array((.78, .66, .46))); pan(.655, .73, .22, .37, 2, 2, .02, np.array((.52, .50, .46))); m.t = (1, 1, 1)


def linge(m, a, b, g, couleurs):
    a, b = np.asarray(a, float), np.asarray(b, float)
    for p in (a, b): planche_ronde(m, (p[0], p[1] - 2.0, p[2]), p + [0, .06, 0], .045, g)
    n = 8; P_ = [a + (b - a) * t - np.array([0, .22 * 4 * t * (1 - t), 0]) for t in np.linspace(0, 1, n + 1)]; m.t = (.8, .72, .6); tube(m, P_, .012, 3, 'toile', g, bouts=False); d = (b - a) / np.linalg.norm(b - a); L = np.linalg.norm(b - a); t = .08
    for te in couleurs:
        w = g.uniform(.42, .7) / L; h = g.uniform(.55, .95); q = lambda s: a + (b - a) * s - np.array([0, .22 * 4 * s * (1 - s) + .01, 0]); s = np.array([-d[2], 0, d[0]]) * g.uniform(.05, .16)
        tissu(m, q(t), q(t + w), q(t + w) + s - [0, h, 0], q(t) + s * .7 - [0, h * g.uniform(.92, 1.05), 0], 0, 3, g, te); t += w + .035


def tas_de_bois(m, x, z, a, n, g, L=.55):
    c, s = math.cos(a), math.sin(a); y = Y(x, z)
    for r in range(n):
        for i in range(n + 3 - r): u = (i - (n + 3 - r) / 2) * .175; w = np.array([x + c * u, y + .08 + r * .15, z + s * u]); e = np.array([-s, 0, c]) * L / 2; planche_ronde(m, w - e, w + e, g.uniform(.068, .086), g)


def cloture(m, L, g, h=.85, lisses=2):
    H = []
    for x, z in L: y = Y(x, z); d = g.uniform(-.06, .06, 2); planche_ronde(m, (x, y - .25, z), (x + d[0], y + h + .1, z + d[1]), .05, g); H.append(np.array([x + d[0], y, z + d[1]]))
    for a, b in zip(H[:-1], H[1:]):
        for k in range(lisses):
            if g.random() < .9: y = h * (.42 + .44 * k); d = (b - a) / np.linalg.norm(b - a) * .08; planche(m, a - d + [0, y + g.uniform(-.03, .03), 0], b + d + [0, y + g.uniform(-.03, .03), 0], .085, .035, g, haut=np.cross(b - a, [0, 1, 0]))


def barque(m, x, z, a, g, te, y=None, incline=0.):
    y = EAU - .10 if y is None else y; c, s = math.cos(a), math.sin(a); n = 9; V, F, U = [], [], []; L = 3.5
    for i in range(n):
        t = i / (n - 1) * 2 - 1; w = .62 * (1 - abs(t) ** 2.6) ** .7 + .03; b = .10 * t * t; h = .46 + .22 * abs(t) ** 3
        for k, (u, v) in enumerate(((-1, h), (-.80, b + .10), (-.35, b), (.35, b), (.80, b + .10), (1, h), (.90, h), (.72, b + .15), (.3, b + .06), (-.3, b + .06), (-.72, b + .15), (-.90, h))): V.append((t * L / 2, v, u * w))
    k = 12
    for i in range(n - 1):
        for j in range(k): j2 = (j + 1) % k; F.append([i * k + j, i * k + j2, (i + 1) * k + j2, (i + 1) * k + j]); U.append([(i * .4, j * .17), (i * .4, j * .17 + .17), (i * .4 + .4, j * .17 + .17), (i * .4 + .4, j * .17)])
    R = rot([0, 1, 0], -a) @ rot([1, 0, 0], incline); V = np.array(V) @ R.T + [x, y, z]; m.t = te; m.ajoute(V, F, U, 'bois', False); m.t = (.9, .76, .58)
    for t in (-1, 1):                                                              # l'étrave et l'étambot ferment la coque aux deux bouts
        A, B = (np.array([t * (L / 2 + e), v, 0]) @ R.T + [x, y, z] for v, e in ((.02, -.03), (.74, .05))); planche(m, A, B, .085, .10, np.random.default_rng(5), haut=R @ np.array([0, 0, 1.]))
    for t in (-.42, .30): A, B = (np.array([t * L / 2, .34, q * .56]) @ R.T + [x, y, z] for q in (-1, 1)); planche(m, A, B, .24, .04, g)
    m.t = (1, 1, 1)


def filet_de_table(m, x, y, z, a, g):
    """Une table, ses deux bancs, des bols."""
    R = rot([0, 1, 0], -a); w = lambda q: np.array(q, float) @ R.T + [x, y, z]; m.t = (.98, .80, .60)
    for k in (-.26, 0, .26): planche(m, w((-.95, .74, k)), w((.95, .74, k)), .24, .05, g)
    for e in (-.7, .7): planche(m, w((e, 0, -.3)), w((e, .72, .1)), .09, .07, g, haut=w((1, 0, 0)) - w((0, 0, 0))); planche(m, w((e, 0, .3)), w((e, .72, -.1)), .09, .07, g, haut=w((1, 0, 0)) - w((0, 0, 0)))
    for s in (-.78, .78):
        planche(m, w((-.9, .42, s)), w((.9, .42, s)), .24, .05, g)
        for e in (-.65, .65): planche(m, w((e, 0, s)), w((e, .42, s)), .2, .06, g, haut=w((1, 0, 0)) - w((0, 0, 0)))
    for u, v, te in ((-.5, .1, (.95, .90, .8)), (.15, -.14, (.55, .72, .78)), (.55, .12, (.92, .62, .34))): m.t = te; q = w((u, .77, v)); tube(m, [q, q + [0, .09, 0]], [.07, .11], 8, 'toile', g)
    m.t = (1, 1, 1)


# ------------------------------------------------------------------ les ruines
def quatre_murs(m, g, l, p, ep, hauts, trous=((), (), (), ())):
    """Nord (vers la caméra), est, sud, ouest : hauts[i](t) donne la crête, None : pas de mur."""
    e = ep / 2; C = [((-l, -p), (l, -p)), ((l - e, -p + e), (l - e, p - e)), ((l, p), (-l, p)), ((-l + e, p - e), (-l + e, -p + e))]
    for k, (a, b) in enumerate(C):
        if hauts[k]: mur(m, a, b, ep, hauts[k], g, trous=trous[k], cel=(.33, .22), pierres=.42 if hauts[k](.5) == hauts[k](1.9) else .95)


DALLE = (.80, .72, .62)
r_ = lambda t, a, b: float(rampe(t, a, b))


def auberge_ruine(m, g):
    """Les murs de l'ancienne auberge : la cheminée tient encore."""
    quatre_murs(m, g, 4.3, 3.1, .55, [lambda t: .55 + .75 * r_(t, 1.4, 0) + 1.15 * r_(t, 6.4, 8.4) + .16 * math.sin(t * 3), lambda t: 1.7 - .8 * r_(t, 1, 3.2) + 1.0 * r_(t, 3.8, 5.4) + .15 * math.sin(t * 4),
                                      lambda t: 2.1 + .9 * max(0, 1 - abs(t - 4.2) / 2.4) - 1.3 * r_(t, 6.2, 8.2) + .15 * math.sin(t * 2.6), lambda t: .9 + .9 * r_(t, 2.8, .4) - .3 * r_(t, 3.4, 5) + .12 * math.sin(t * 5)],
                [((3.4, 4.6, -.3, 3),), (), ((2.2, 3.1, 1.0, 1.95),), ()])
    mur(m, (.4, 2.85), (1.8, 2.85), 1.0, lambda t: 4.5 - .5 * abs(math.sin(t * 6)), g, cel=(.33, .22), pierres=.6)
    eboulis(m, (-1.6, -.6, 1.3), 1.5, 30, g, (.10, .27), tas=.4); eboulis(m, (3.0, -4.0), 1.0, 14, g, (.09, .24), tas=.2); eboulis(m, (-4.9, 2.0), .8, 12, g, (.09, .24), tas=.25); eboulis(m, (1.4, 1.9), .7, 10, g, (.09, .2), tas=.2); m.t = (.62, .56, .52)
    for a, b, e in (((-3.6, .2, -2.0), (1.5, 2.2, 2.5), .19), ((-3.7, .15, .4), (-.6, 2.3, 2.7), .16), ((3.4, .12, -1.8), (.5, .35, 1.4), .17), ((2.2, .15, -2.3), (3.7, 1.5, 1.0), .14)): planche(m, a, b, e, e * .9, g, haut=(0, 0, 1) if abs(b[2] - a[2]) < abs(b[0] - a[0]) else (1, 0, 0), seg=3, casse=.15)
    m.t = (1, 1, 1)


def maison_ruine(m, g):
    quatre_murs(m, g, 3.2, 2.6, .52, [lambda t: .5 + .9 * r_(t, 1.6, 0) + .12 * math.sin(t * 4), lambda t: 1.1 + 1.3 * r_(t, 2.4, 4.4) + .14 * math.sin(t * 3), lambda t: 2.3 + 1.2 * max(0, 1 - abs(t - 3.0) / 2.6) - .9 * r_(t, 4.6, 6.2) + .15 * math.sin(t * 5), lambda t: 1.6 - 1.2 * r_(t, 1.4, 3.6) + .1 * math.sin(t * 4)],
                [((2.6, 3.7, -.3, 3),), (), ((2.5, 3.3, 1.0, 1.9),), ()])
    eboulis(m, (-.2, .7, 1.3), 1.2, 22, g, (.1, .27), tas=.4); eboulis(m, (-3.4, -1.7), .9, 14, g, (.09, .25), tas=.25); eboulis(m, (2.5, -3.2), .7, 9, g, (.08, .2)); m.t = (.62, .56, .52)
    planche(m, (-2.6, .15, -1.4), (.6, 2.5, 2.3), .17, .16, g, haut=(1, 0, 0), seg=3, casse=.1); planche(m, (2.5, .12, -1.2), (1.2, 1.9, 2.3), .15, .14, g, haut=(1, 0, 0), seg=3, casse=.1); m.t = (1, 1, 1)


def abri(m, g):
    """Une ruine habitée : la toile tendue d'un mur à l'autre, là où dorment les habitants en attendant mieux."""
    quatre_murs(m, g, 2.9, 2.4, .52, [None, lambda t: 1.9 - .8 * r_(t, 1.6, .0) + .1 * math.sin(t * 4), lambda t: 2.5 + .3 * math.sin(t * 1.4) + .1 * math.sin(t * 5), lambda t: 1.8 - .9 * r_(t, 2.6, 4.2) + .12 * math.sin(t * 5)], [(), (), ((3.7, 4.4, 1.0, 1.8),), ()])
    mur(m, (-2.9, -2.4), (-1.7, -2.4), .52, lambda t: 1.0 - .5 * r_(t, .3, 1.2), g, cel=(.33, .22)); eboulis(m, (-1.4, -2.9), .7, 9, g, (.09, .2)); eboulis(m, (3.3, 1.6), .6, 8, g, (.09, .2))
    bache(m, (-2.7, 2.35, 2.2), (2.6, 2.45, 2.2), (2.3, 1.75, -1.7), (-2.0, 1.85, -1.9), .16, g, (.80, .47, .33))
    for x, z, h in ((2.3, -1.72, 1.78), (-2.0, -1.92, 1.88)): planche_ronde(m, (x, -.2, z), (x, h, z), .055, g)
    m.t = (.8, .72, .6); tube(m, [(2.3, 1.75, -1.7), (3.0, .02, -3.3)], .014, 3, 'toile', g, bouts=False); tube(m, [(-2.0, 1.85, -1.9), (-2.6, .02, -3.5)], .014, 3, 'toile', g, bouts=False); m.t = (1, 1, 1)
    tissu(m, (-1.6, .34, 1.6), (-.7, .34, 1.6), (-.7, .30, -.2), (-1.6, .30, -.2), -.02, 4, g, (.40, .55, .66)); tissu(m, (.5, .34, 1.7), (1.4, .34, 1.7), (1.4, .30, 0), (.5, .30, 0), -.02, 4, g, (.86, .72, .42))
    caisse(m, 2.0, 0, .9, .2, .55, g); tonneau(m, 2.1, 0, -.9, g); tonneau(m, -2.2, 0, -1.2, g, .66, .25)


def tour_ruine(m, g):
    """Le pied de l'ancienne tour : un carré de grosses pierres."""
    quatre_murs(m, g, 1.9, 1.9, .62, [lambda t: .75 + .5 * r_(t, 1.3, 0) + .1 * math.sin(t * 4), lambda t: .9 + .8 * r_(t, 1.6, 3.0) + .1 * math.sin(t * 5), lambda t: 1.9 - .9 * r_(t, 1.8, 3.4) + .1 * math.sin(t * 5), lambda t: .9 + .5 * r_(t, 1.4, .2) + .1 * math.sin(t * 4)], [((1.5, 2.4, -.3, 2),), (), (), ()])
    eboulis(m, (-2.4, -1.6), 1.0, 16, g, (.10, .27), tas=.25); eboulis(m, (2.3, .8), .8, 10, g, (.1, .25), tas=.2); eboulis(m, (0, .3), .9, 12, g, (.09, .22), tas=.2); m.t = (.6, .55, .5)
    planche(m, (-1.2, .1, -2.9), (1.9, .95, -1.7), .2, .19, g, seg=3, casse=.15); planche(m, (.8, .1, 1.0), (1.4, 1.6, 1.8), .18, .17, g, haut=(1, 0, 0), seg=2, casse=.1); m.t = (1, 1, 1)


def arche(m, g):
    """Il reste un arc de l'ancienne chapelle, au bord du lac."""
    for s in (-1, 1): mur(m, (s * 1.55 - .45, 0), (s * 1.55 + .45, 0), .85, lambda t: 2.5, g, cel=(.30, .24), pierres=0)
    for i in range(13):
        a = math.pi * (i + .5) / 13; c = np.array([math.cos(a) * 1.55, 2.5 + math.sin(a) * 1.75, 0]); pierre(m, c, (.36, .21, .42), g, 2, .10, .05, 'mur', rot([0, 0, 1], a))
    for i in range(9): a = math.pi * (i + 2.5) / 13; pierre(m, (math.cos(a) * 2.0 + g.uniform(-.04, .04), 2.55 + math.sin(a) * 2.15, g.uniform(-.05, .05)), (.30, .17, .36), g, 2, .2, .08, 'mur', rot([0, 0, 1], a))
    mur(m, (2.0, .05), (4.6, .3), .7, lambda t: 1.9 - 1.5 * r_(t, .2, 2.4), g, cel=(.33, .22)); eboulis(m, (-2.7, .4), .9, 14, g, (.1, .3), tas=.25); eboulis(m, (.3, 1.4), .8, 8, g, (.1, .24))


def grange(m, g):
    """Un pan de mur et une charpente nue, près de l'entrée."""
    mur(m, (-2.6, 1.9), (2.6, 1.9), .5, lambda t: 1.9 + .5 * math.sin(t * 1.1) - 1.0 * r_(t, 3.6, 5.2), g, cel=(.33, .22)); mur(m, (-2.35, 1.7), (-2.35, -1.8), .5, lambda t: 1.7 - 1.2 * r_(t, .8, 3.3), g, cel=(.33, .22)); eboulis(m, (1.9, 1.0), .9, 14, g, (.09, .25), tas=.25); m.t = (.70, .60, .52)
    for x in (-1.9, 0, 1.9):
        planche(m, (x, -.2, -1.7), (x, 2.0, -1.7), .16, .16, g, haut=(1, 0, 0)); planche(m, (x, 1.95, -2.0), (x, 3.25, .1), .13, .12, g, haut=(1, 0, 0)); planche(m, (x, 3.25, .05), (x, 1.9, 2.1), .13, .12, g, haut=(1, 0, 0), casse=.1)
    planche(m, (-2.3, 2.02, -1.7), (2.3, 2.02, -1.7), .15, .15, g); planche(m, (-2.2, 3.22, .06), (2.25, 3.22, .06), .13, .13, g); m.t = (1, 1, 1)
    for k in range(5): x, z = g.uniform(-1.4, 1.2), g.uniform(-.8, .9); m.t = (1.12, .96, .58); tube(m, [(x - .45, .30, z), (x + .45, .30, z)], [.31, .31], 9, 'chaume', g, uL=.6); m.t = (1, 1, 1)


# ------------------------------------------------------------------ ce que l'on bâtit
def puits_commun(m, g, neuf):
    """La margelle : complète et propre une fois rebâtie, à moitié tombée avant."""
    for r in range(4):
        n = 13
        for i in range(n):
            a = (i + r * .5) / n * 6.283
            if not neuf and r > 1 and math.sin(a * 1.0 + .6) > .1 - .5 * (r == 3): continue
            m.o = .05 + .45 * (r * n + i) / (4 * n); pierre(m, (math.cos(a) * .85, -.02 + r * .23, math.sin(a) * .85), (.175, .12, .205), g, 2, .16, .06, 'mur', rot([0, 1, 0], -a + g.uniform(-.06, .06)))


def puits_ruine(m, g):
    puits_commun(m, g, False); m.t = (.62, .56, .52); planche(m, (1.2, -.3, 0), (1.35, 1.7, .1), .16, .16, g, haut=(0, 0, 1), casse=.1); planche(m, (-1.2, .16, -1.4), (.9, .10, -1.7), .16, .15, g, seg=2, casse=.1); planche(m, (-.7, .75, -.8), (.9, .82, .6), .24, .05, g, casse=.1); m.t = (1, 1, 1); eboulis(m, (-1.2, .9), .8, 14, g, (.10, .2), tas=.15); eboulis(m, (1.4, -1.1), .6, 6, g, (.09, .18))


def toit(m, L, h0, h1, p, g, mat, te, ep=.10, n=6, nu=8, rond=.0, o0=.7, o1=1.):
    """Deux pans, x le long du faîte. p : demi-profondeur."""
    for s in (-1, 1):
        s_ = -s; V, F, U = [], [], []
        for i in range(nu + 1):
            for j in range(n + 1):
                u, v = i / nu * 2 - 1, j / n; b = 1 + rond * .10 * (abs(u) ** 6); x = u * L * b; y = h0 + (h1 - h0) * v + rond * .16 * math.sin(math.pi * v) + (.03 * math.sin(u * 7 + v * 5) + .05 * bruit3(np.array([[x * 1.1, v * 3, s * 3.]]), 7)[0]) * (rond > 0) - rond * .10 * max(0, .15 - v) / .15 - rond * .10 * u ** 6; V.append((x, y, s * p * (1 - v) + s * rond * .05))
        k = len(V); V += [(x, y - ep - rond * .16 * (1 - j_ / n), z - s * rond * .10 * (1 - j_ / n)) for (x, y, z), j_ in zip(V, [j for i in range(nu + 1) for j in range(n + 1)])]; H = math.hypot(h1 - h0, p); a = lambda i, j: i * (n + 1) + j
        for i in range(nu):
            for j in range(n):
                q = [a(i, j), a(i + 1, j), a(i + 1, j + 1), a(i, j + 1)]; F.append(q if s_ < 0 else q[::-1]); c = [(i / nu * 2 * L, j / n * H), ((i + 1) / nu * 2 * L, j / n * H), ((i + 1) / nu * 2 * L, (j + 1) / n * H), (i / nu * 2 * L, (j + 1) / n * H)]; U.append(c if s_ < 0 else c[::-1]); F.append([v + k for v in (q[::-1] if s_ < 0 else q)]); U.append(c[::-1] if s_ < 0 else c)
        for i in range(nu): q = [a(i + 1, 0), a(i, 0), a(i, 0) + k, a(i + 1, 0) + k]; F.append(q if s_ < 0 else q[::-1]); U.append([((i + 1) * .5, 0), (i * .5, 0), (i * .5, .2), ((i + 1) * .5, .2)])
        for i, f in ((0, 1), (nu, -1)):
            for j in range(n): q = [a(i, j), a(i, j + 1), a(i, j + 1) + k, a(i, j) + k]; F.append(q if s_ * f < 0 else q[::-1]); U.append([(0, j * .4), (0, j * .4 + .4), (.2, j * .4 + .4), (.2, j * .4)])
        m.o = o0 + (o1 - o0) * (.45 if s > 0 else .0); m.t = te; m.ajoute(V, F, U, mat, rond > 0)
    m.t = (1, 1, 1)


AZ = -.20                                                                           # le treuil est un peu en avant : on attrape le seau par-dessus la margelle
def puits(m, g):
    puits_commun(m, g, True); m.t = (.92, .74, .56); m.o = .55
    for s in (-1, 1): planche(m, (s * 1.10, -.3, AZ), (s * 1.06, 2.15, AZ), .17, .17, g, haut=(0, 0, 1)); planche(m, (s * 1.06, 1.5, AZ - .05), (s * 1.06, 2.12, AZ - .72), .08, .08, g, haut=(1, 0, 0)); planche(m, (s * 1.06, 1.5, AZ + .05), (s * 1.06, 2.12, AZ + .72), .08, .08, g, haut=(1, 0, 0)); planche(m, (s * 1.06, 2.12, AZ - .95), (s * 1.06, 2.12, AZ + .95), .11, .11, g, haut=(1, 0, 0)); planche(m, (s * 1.06, 2.1, AZ), (s * 1.06, 2.85, AZ), .10, .10, g, haut=(1, 0, 0)); m.o += .05
    m.t = (.52, .40, .30)                                                           # le treuil, sa corde et son seau bougent : jeu/treuil.mjs les dessine
    k0 = len(m.V); toit(m, 1.38, 2.16, 2.84, .84, g, 'bois', (.50, .46, .40), .05, 1, 1, 0, .75, .95); m.V[k0:] = [[x, y, z + AZ] for x, y, z in m.V[k0:]]; m.t = (.42, .36, .30); m.o = .97; planche(m, (-1.43, 2.87, AZ), (1.43, 2.87, AZ), .16, .08, g); m.t = (1, 1, 1); m.o = 0


def auberge(m, g):
    """Une seule salle basse sous un toit de chaume, des tables dehors, et la toile des voyageurs contre le vieux mur."""
    l, p, h = 3.75, 2.55, 2.3; m.o = .05
    quatre_murs(m, g, l, p, .5, [lambda t: h, lambda t: h, lambda t: h, lambda t: h], [((3.2, 4.25, -.3, 1.95), (1.2, 2.1, .95, 1.75), (5.4, 6.3, .95, 1.75)), ((2.0, 2.9, 1.0, 1.75),), ((2.4, 3.2, 1.0, 1.7), (4.8, 5.6, 1.0, 1.7)), ()])
    n0 = len(m.V); ys = [v[1] for v in m.V]; hi = max(ys)
    for k in range(len(m.O)): m.O[k] = .05 + .40 * max(0, m.V[k][1]) / hi
    m.monte = (len(m.O), hi)                                                       # ces murs-là sont d'un seul tenant : ils montent rangée par rangée au lieu de tomber en place
    m.o = .46; m.t = (1.0, .93, .80)                                               # les pignons, enduits
    for s in (-1, 1):
        x = s * (l - .12); V = [(x, h - .05, -p + .1), (x, h - .05, p - .1), (x, 5.0, 0)]; m.ajoute(V, [[0, 1, 2] if s < 0 else [2, 1, 0]], None, 'toile'); m.t = (.55, .42, .32)
        for a, b in (((x + s * .03, h, -p), (x + s * .03, 5.05, 0)), ((x + s * .03, h, p), (x + s * .03, 5.05, 0)), ((x + s * .03, h + .02, -p), (x + s * .03, h + .02, p)), ((x + s * .03, h, 0), (x + s * .03, 4.9, 0)), ((x + s * .03, 3.5, -1.3), (x + s * .03, 3.5, 1.3))): planche(m, a, b, .14, .10, g, haut=(1, 0, 0))
        m.t = (1.0, .93, .80)
    m.o = .5; mur(m, (-2.9, .2), (-1.8, .2), .85, lambda t: 6.25, g, cel=(.30, .22), pied=2.4, pierres=0); m.t = (.7, .7, .72); planche(m, (-3.05, 6.36, .2), (-1.65, 6.36, .2), 1.1, .13, g, mat='roche'); m.t = (1, 1, 1)
    toit(m, 4.35, 1.98, 5.42, 3.32, g, 'chaume', (.96, .84, .70), .10, 7, 12, 1., .56, .84)
    m.o = .86; m.t = (.84, .72, .58); tube(m, [(-4.42, 5.44, 0), (-2.0, 5.52, 0), (0, 5.50, 0), (2.2, 5.52, 0), (4.42, 5.44, 0)], .20, 8, 'chaume', g); m.t = (.5, .38, .28)
    for i in range(9): x = -4.0 + i; tube(m, [(x, 5.18, -.36), (x + .5, 5.70, 0), (x + 1.0, 5.18, .36)], .03, 4, 'bois', g, bouts=False); tube(m, [(x + 1.0, 5.18, -.36), (x + .5, 5.70, 0), (x, 5.18, .36)], .03, 4, 'bois', g, bouts=False)
    z = -p - .27; m.o = .88; m.t = (.30, .50, .62)                                  # la porte et les volets bleus
    for i in range(4): planche(m, (-.40 + i * .245, 0, z + .06), (-.40 + i * .245, 1.93, z + .06), .23, .06, g, haut=(0, 0, 1))
    for u in (-2.95, -1.55, 1.25, 2.65): planche(m, (u + (.0), .92, z), (u, 1.80, z), .42, .05, g, haut=(0, 0, 1))
    m.t = (.52, .40, .30); planche(m, (-.75, 2.03, z), (.68, 2.03, z), .20, .16, g)
    for u in (-2.25, 1.95): planche(m, (u - .6, 1.84, z), (u + .6, 1.84, z), .15, .13, g); planche(m, (u - .55, .88, z - .05), (u + .55, .88, z - .05), .22, .08, g)
    m.t = (1.0, .74, .30)                                                           # une lueur derrière les vitres
    for u in (-2.25, 1.95): V = [(u - .46, .94, z + .16), (u + .46, .94, z + .16), (u + .46, 1.78, z + .16), (u - .46, 1.78, z + .16)]; m.ajoute(V, [[3, 2, 1, 0]], None, 'toile')
    m.o = .92; m.t = (.95, .78, .30)                                               # des fleurs aux fenêtres
    for u in (-2.25, 1.95):
        for i in range(7): m.t = [(1.0, .35, .30), (1.0, .82, .30), (.96, .92, .88)][i % 3]; pierre(m, (u - .48 + i * .16, 1.02, z - .10), (.075, .065, .075), g, 1, .5, .1, 'toile')
    m.t = (1, 1, 1); m.o = .93
    for i in range(3): pierre(m, (.0 + g.uniform(-.1, .1), .02 - i * .05, z - .42 - i * .5), (.62 - i * .05, .08, .26), g, 2, .15, .06, 'roche', rot([0, 1, 0], g.uniform(-.1, .1)))
    filet_de_table(m, 2.9, .02, -4.6, .15, g); filet_de_table(m, -2.7, .02, -4.7, -.2, g); tonneau(m, 4.15, 0, -2.6, g); tonneau(m, 4.35, 0, -1.9, g, .66, .26); caisse(m, -4.3, 0, -2.4, .3, .5, g)
    m.o = .96; m.t = (.5, .38, .28); planche(m, (.95, 1.0, z - .05), (.95, 2.75, z - .55), .09, .09, g, haut=(1, 0, 0)); planche(m, (.95, 2.6, z), (.95, 2.6, z - 1.0), .08, .08, g, haut=(1, 0, 0)); m.t = (.86, .62, .30); planche(m, (.95, 2.45, z - .60), (.95, 1.95, z - .60), .58, .05, g, haut=(1, 0, 0)); m.t = (1, 1, 1); m.o = 0


def tour(m, g):
    """Quatre troncs, une plate-forme, un toit d'écorce, une échelle, une bannière."""
    C = [(-1, -1), (1, -1), (1, 1), (-1, 1)]; b, h, H = 1.75, 1.35, 5.6; q = lambda c, y: np.array([c[0] * (b + (h - b) * y / H), y, c[1] * (b + (h - b) * y / H)])
    m.t = (.86, .74, .62)
    for i, c in enumerate(C): m.o = .06 + i * .06; pierre(m, (c[0] * b, .05, c[1] * b), (.36, .22, .36), g, 2, .2, .07, 'mur'); tube(m, [q(c, -.2), q(c, 2.8), q(c, H), q(c, 7.55)], [.16, .145, .13, .115], 8, 'ecorce', g, uL=.8)
    for i in range(4):
        c, d = C[i], C[(i + 1) % 4]
        for y0, y1 in ((.4, 2.6), (2.7, 5.0)): m.o = .32 + .03 * i + .05 * (y0 > 1); planche_ronde(m, q(c, y0), q(d, y1), .06, g); planche_ronde(m, q(d, y0), q(c, y1), .06, g)
        m.o = .45; planche_ronde(m, q(c, 2.65), q(d, 2.65), .075, g); planche_ronde(m, q(c, 5.2) * [1.12, 1, 1.12], q(d, 5.2) * [1.12, 1, 1.12], .09, g)
    m.t = (.96, .80, .62)
    for i in range(12): m.o = .50 + .012 * i; x = -1.83 + i * .333; planche(m, (x, 5.40, -1.95 + g.uniform(-.08, .08)), (x, 5.40, 1.95 + g.uniform(-.08, .08)), .31, .07, g)
    for i in range(4):
        c, d = np.array(C[i]) * 1.80, np.array(C[(i + 1) % 4]) * 1.80; m.o = .67 + .02 * i; planche_ronde(m, (c[0], 6.35, c[1]), (d[0], 6.35, d[1]), .055, g); planche_ronde(m, (c[0], 5.90, c[1]), (d[0], 5.90, d[1]), .04, g); planche_ronde(m, (c[0], 5.4, c[1]), (c[0], 6.45, c[1]), .06, g)
        if i: k = (c + d) / 2; planche_ronde(m, (k[0], 5.4, k[1]), (k[0], 6.35, k[1]), .045, g)
    m.o = .76
    for z in (-1.35, 1.35): planche(m, (-1.7, 7.45, z), (1.7, 7.45, z), .13, .13, g)
    toit(m, 2.15, 7.25, 8.65, 2.05, g, 'bois', (.70, .60, .52), .06, 1, 1, 0, .80, .92); m.o = .93; m.t = (.6, .5, .42); planche(m, (-2.2, 8.68, 0), (2.2, 8.68, 0), .18, .09, g); m.t = (.9, .74, .55)
    for s in (-.24, .24): planche_ronde(m, (s - .5, 0, -3.1), (s - .5, 6.2, -1.95), .04, g)
    for i in range(17): t = (i + .7) / 17.6; planche_ronde(m, (-.76, 6.2 * t, -3.1 + 1.15 * t), (-.24, 6.2 * t, -3.1 + 1.15 * t), .026, g)
    m.o = .96; planche_ronde(m, (1.95, 8.2, 0), (1.95, 10.4, 0), .04, g); tissu(m, (1.95, 10.3, .03), (1.95, 9.35, .03), (.5, 9.45, .25), (.4, 10.15, .30), .03, 5, g, (.92, .34, .22)); tissu(m, (-.9, 6.32, -1.87), (.0, 6.32, -1.87), (.0, 5.2, -1.93), (-.9, 5.2, -1.93), 0, 3, g, (.92, .34, .22)); tas_de_bois(m, *local_xz(2.5, -1.0), .3, 3, g) if False else None; m.t = (1, 1, 1); m.o = 0


def local_xz(x, z): return x, z


# ------------------------------------------------------------------ ce qui est toujours là
def decor(m, g):
    # Les ruines de la maison, de l'arche, de la grange et du rempart sont devenues des bâtiments à part (jeu/batiments.mjs). On les dessine encore dans un maillage jeté : le tirage au sort reste le même, et rien d'autre ne bouge
    rien = P(); H = np.random.default_rng(101)
    for n, f in (('maison', maison_ruine), ('abri', abri), ('arche', arche), ('grange', grange)):
        q = m if n == 'abri' else rien
        with local(q, n): f(q, g)
    # le foyer, ses troncs, la marmite
    y0 = Y(0, 0); m.t = (.80, .76, .72)
    for i in range(12): a = i / 12 * 6.283 + g.uniform(-.08, .08); pierre(m, (math.cos(a) * .68, y0 + .05, math.sin(a) * .68), (g.uniform(.14, .18), g.uniform(.10, .13), g.uniform(.11, .15)), g, 2, .45, .10, 'roche', rot([0, 1, 0], -a))
    m.t = (.42, .36, .34)
    for i in range(7): a = i * .9; r = np.array([math.cos(a), 0, math.sin(a)]); planche_ronde(m, r * .46 + [0, y0 + .06, 0], r * -.05 + [0, y0 + .20 + .02 * i, 0], .055, g)
    m.t = (1, 1, 1)
    for x, z, a, L, R in ((-1.55, -1.35, 2.36, 1.7, .25), (1.95, -.2, 1.65, 1.6, .24), (-.3, 2.0, .15, 1.8, .24)):
        d = np.array([math.cos(a), 0, math.sin(a)]); tube(m, [np.array([x, Y(x, z) + R * .85, z]) + d * t for t in np.linspace(-L / 2, L / 2, 5)], [R * (1 + .05 * math.sin(k * 2.3)) for k in range(5)], 16, 'ecorce', g)
    # l'ancien rempart, tombé, de part et d'autre de l'entrée
    for a, b, f in (((-2.0, -29.5), (-9.5, -27.0), lambda t: 1.5 - .7 * r_(t, 1.0, 3.5) + .5 * r_(t, 4.2, 6) - .9 * r_(t, 6.4, 7.8)), ((-13.0, -25.2), (-19.5, -20.5), lambda t: .4 + .9 * r_(t, 1, 4) - .6 * r_(t, 6, 8)), ((6.4, -29.6), (13.5, -27.0), lambda t: 1.7 - .9 * r_(t, .8, 3) + .4 * r_(t, 4, 5.6) - .9 * r_(t, 6.2, 7.4)), ((16.0, -25.8), (21.0, -21.5), lambda t: .5 + .8 * r_(t, 1, 3) - .7 * r_(t, 4.5, 6.4))):
        i0 = len(rien.V); mur(rien, a, b, .95, lambda t: f(t) + .1 * math.sin(t * 4), g, cel=(.40, .27), pierres=.4, pied=-1.0)
        for k in range(i0, len(rien.V)): rien.V[k][1] += Y(rien.V[k][0], rien.V[k][2])
    for x, z, r, n in ((-10.6, -26.5, 1.1, 18), (-1.4, -29.8, .8, 10), (14.4, -26.8, 1.1, 14), (5.6, -29.8, .7, 8), (-20.4, -19.6, 1.0, 12)): eboulis(rien, (x, z), r, n, g, (.12, .32), tas=.2)
    # le potager et sa clôture ; ce que les habitants déplacent (linge, bûches, premier rang du potager) est dessiné par jeu/choses.mjs : ici on ne garde que le tirage au sort
    X, Z = -4.6, -18.2
    cloture(m, [(X - 3.4, Z - 2.4), (X - 1.7, Z - 2.5), (X, Z - 2.5), (X + 1.7, Z - 2.5), (X + 3.3, Z - 2.4), (X + 3.4, Z - .8), (X + 3.4, Z + .8), (X + 3.3, Z + 2.4)], g); cloture(m, [(X - 3.4, Z - 2.4), (X - 3.5, Z - .7), (X - 3.4, Z + .9), (X - 3.3, Z + 2.5), (X - 1.6, Z + 2.5), (X, Z + 2.5)], g)
    for r in range(4):
        for i in range(8):
            x, z = X - 2.7 + i * .76 + g.uniform(-.1, .1), Z - 1.65 + r * 1.08 + g.uniform(-.1, .1)
            vrai, m = m, rien if r == 3 else m
            if r == 0 or (r == 3 and i > 3): citrouille(m, x, z, g.uniform(.17, .30), g)
            else:
                for k in range(7): g.uniform(-.2, .2); g.uniform(.8, 1.15)
                if m is not rien: chou(m, x, z, (.44, .66, .26) if r == 1 else (.62, .36, .62), H)
                m.t = (1, 1, 1)
            m = vrai
    # la vie du village
    tas_de_bois(m, -13.6, -5.0, .3, 5, g); tas_de_bois(rien, 3.8, -3.9, -.5, 3, g); linge(rien, (6.6, Y(6.6, -3.0) + 2.0, -3.0), (9.6, Y(9.6, -1.2) + 2.0, -1.2), g, [(.95, .92, .84), (.36, .52, .66), (.90, .42, .26), (.95, .80, .44), (.94, .90, .82)])
    linge(rien, (-6.9, Y(-6.9, -5.4) + 2.0, -5.4), (-7.5, Y(-7.5, -2.2) + 2.0, -2.2), g, [(.90, .62, .34), (.95, .92, .85), (.44, .60, .50)])
    for x, z, a, t in ((-3.0, 4.6, .3, .5), (-3.6, 4.2, .9, .42), (4.2, -1.9, .2, .5)): caisse(m, x, Y(x, z), z, a, t, g)
    for x, z in ((-3.9, 4.9), (4.7, -2.4), (8.8, 5.0)): tonneau(m, x, Y(x, z), z, g)
    # la charrette de bois
    with_ = np.array([3.9, Y(3.9, 9.4), 9.4]); Rr = rot([0, 1, 0], .5); w = lambda q: np.array(q, float) @ Rr.T + with_; m.t = (.90, .72, .54)
    for k in range(5): planche(m, w((-1.1, .62, -.44 + k * .22)), w((1.1, .62, -.44 + k * .22)), .21, .04, g)
    for s in (-1, 1): planche(m, w((-1.1, .82, s * .56)), w((1.1, .82, s * .56)), .26, .04, g, haut=w((0, 0, 1)) - w((0, 0, 0))); planche(m, w((1.0, .60, s * .36)), w((2.5, .34, s * .28)), .08, .07, g)
    m.t = (.66, .50, .38)
    for s in (-1, 1):
        c = np.array([-.1, .48, s * .74]); n = 12
        for i in range(n): a, b = i / n * 6.283, (i + 1) / n * 6.283; planche(rien, w(c), w(c + [math.cos(b), math.sin(b), 0]), .09, .08, g)
        n = 28; V, F, U = [], [], []                                                 # la jante : un vrai cercle, même centre et même rayon
        for i in range(n): a = i / n * 6.283; V += [w(c + [math.cos(a) * q, math.sin(a) * q, e]) for q, e in ((.425, -.04), (.515, -.04), (.515, .04), (.425, .04))]
        for i in range(n):
            for k in range(4): F.append([i * 4 + k, i * 4 + (k + 1) % 4, ((i + 1) % n) * 4 + (k + 1) % 4, ((i + 1) % n) * 4 + k]); U.append([(i * .105, k * .09), (i * .105, k * .09 + .09), (i * .105 + .105, k * .09 + .09), (i * .105 + .105, k * .09)])
        m.ajoute(V, F, U, 'bois', False); tube(m, [w(c + [0, 0, -.09]), w(c + [0, 0, .09])], [.085, .085], 10, 'bois', H)
        for i in range(4): a = i * math.pi / 4; planche(m, w(c + [math.cos(a) * .44, math.sin(a) * .44, 0]), w(c - [math.cos(a) * .44, math.sin(a) * .44, 0]), .05, .05, g, haut=w((0, 0, 1)) - w((0, 0, 0)))
    m.t = (1, 1, 1)
    for i in range(6): planche_ronde(m, w((-1.0, .74 + .13 * (i > 3), -.36 + (i % 4) * .22 + .1 * (i > 3))), w((1.2, .74 + .13 * (i > 3), -.36 + (i % 4) * .22 + .1 * (i > 3))), .085, g)
    # le ponton, les barques, les pieux
    px, z0, z1, y = -2.6, 32.4, 47.5, EAU + .52
    for z in np.arange(z0 + 1.6, z1, 2.6):
        for s in (-1, 1): tube(m, [(px + s * .92, EAU - 3.5, z), (px + s * .92, y + g.uniform(.0, .75) * (g.random() < .6), z)], [.11, .10], 7, 'ecorce', g, uL=.5)
        planche(m, (px - 1.0, y - .12, z), (px + 1.0, y - .12, z), .13, .12, g)
    z = z0; m.t = (1.0, .88, .72)
    while z < z1: b = g.uniform(.24, .33); L = 1.02 + g.uniform(-.06, .10); a = g.uniform(-.03, .03); planche(m, (px - L, y + g.uniform(-.01, .01), z - a), (px + L, y + g.uniform(-.01, .01), z + a), b * .94, .05, g); z += b + .012
    for i in range(9): zz = z1 - 3.4 + i * .30; planche(m, (px + 1.0, y, zz), (px + 3.2, y, zz), .28, .05, g)
    for x, zz in ((px + 1.2, z1 - 3.3), (px + 3.1, z1 - 3.3), (px + 3.1, z1 - 1.1)): tube(m, [(x, EAU - 3.5, zz), (x, y + .5, zz)], [.11, .10], 7, 'ecorce', g, uL=.5)
    m.t = (1, 1, 1); barque(m, px - 2.1, 39.2, 1.45, g, (.46, .66, .74)); barque(m, px + 2.6, 41.2, 1.85, g, (.92, .52, .32)); barque(m, 6.4, float(rive(6.4)) - 1.3, .5, g, (.92, .84, .66), Y(6.4, float(rive(6.4)) - 1.3) + .10, .22)
    tonneau(m, px + 2.8, y + .03, z1 - 1.5, g, .7, .26); caisse(m, px + 2.2, y + .03, z1 - 1.4, .3, .42, g)
    # l'escalier de la grande auberge descend là : la clôture n'est plus gardée, mais son tirage au sort reste
    cloture(P(), [(-15.0, 2.2), (-16.4, 3.8), (-17.4, 5.6), (-18.0, 7.6), (-18.2, 9.8)], g); cloture(m, [(9.6, 9.6), (11.6, 9.9), (13.6, 9.7), (15.6, 9.0), (17.4, 7.8)], g)
    # un îlot sur le lac
    m.t = (.56, .55, .50)                                                          # une roche sombre et mouillée, pas un nuage
    for x, z, a, h, b in ((11.0, 88.0, 7.0, 2.2, 4.6), (5.8, 90.0, 3.8, 1.5, 3.0), (17.2, 86.5, 3.4, 1.3, 2.4), (3.0, 86.0, 1.4, .9, 1.1)): pierre(m, (x, EAU + .1, z), (a, h, b), g, 4, .55, .16, 'roche', rot([0, 1, 0], g.uniform(-.3, .3)))
    I_ = np.random.default_rng(202)
    m.t = (.97, .97, .97)                                                          # dessus, de la mousse et de l'herbe ; autour, des pierres basses
    for x, z, a, h, b in ((11.0, 88.2, 5.9, 2.75, 3.7), (6.0, 90.0, 3.0, 1.95, 2.3), (16.8, 86.8, 2.6, 1.65, 1.8)): pierre(m, (x, EAU + .1, z), (a, h, b), I_, 4, .40, .14, 'roche')
    m.t = (.50, .49, .45)
    for k in range(9): a = k * .72 + I_.uniform(-.2, .2); t = I_.uniform(.7, 1.6); pierre(m, (10.6 + math.cos(a) * 8.6, EAU, 88 + math.sin(a) * 5.2), (t, t * .55, t * .8), I_, 2, .5, .12, 'roche')
    m.t = (1, 1, 1)
    # les rochers
    for x, z, s in ((-20.5, 20.5, 1.5), (-19.0, 21.8, .8), (19.5, 25.5, 1.7), (21.2, 23.8, 1.0), (18.0, -11, 1.2), (19.4, -9.8, .7), (-18.6, -3.0, 1.3), (-19.7, -1.4, .8), (3.2, 30.4, .5), (9.8, 32.6, .9), (11.0, 33.4, .55), (-8.8, 32.9, .8), (-10.0, 33.6, .5), (17.0, 12.5, .7), (-15.8, 15.6, .8), (15.2, -15.2, .9), (-15.2, -16.0, 1.1), (8.6, 25.5, .45), (-6.4, 27.0, .4), (12.5, 38.0, .9), (-13.0, 38.0, 1.1), (-14.5, 37.2, .6)):
        yy = max(Y(x, z), EAU - .3); pierre(m, (x, yy + s * .2, z), (s * g.uniform(.85, 1.2), s * g.uniform(.55, .85), s * g.uniform(.75, 1.1)), g, 4 if s > .6 else 3, .42, .17, 'roche')
        for _ in range(3): a = g.uniform(0, 6.3); q = s * g.uniform(1.0, 1.6); X_, Z_ = x + math.cos(a) * q, z + math.sin(a) * q; t = s * g.uniform(.12, .3); pierre(rien, (0, 0, 0), (t, t, t), g, 1, .45, .12, 'roche'); galet(m, X_, max(Y(X_, Z_), EAU - .1), Z_, t, H)
    for k in range(190):
        x = g.uniform(-24, 24); z = float(rive(x)) + g.normal(-.5, .55); t = g.uniform(.06, .17)
        if abs(x + 2.6) > 1.3: pierre(rien, (0, 0, 0), (t, t, t), g, 1, .6, .08, 'roche'); k % 5 and galet(m, x, Y(x, z), z, t * 1.15, H)
    for L, l in SENTIERS[:2]:                                                      # quelques dalles usées dans le chemin
        for (a, b), (c, d) in zip(L[:-1], L[1:]):
            for t in np.arange(0, 1, .5 / max(.5, math.hypot(c - a, d - b))):
                if g.random() < .22: x, z = a + (c - a) * t + g.uniform(-.55, .55), b + (d - b) * t + g.uniform(-.5, .5); s = g.uniform(.20, .36); m.t = DALLE; (math.hypot(x, z) > 1.2 and z < 31.5) and pierre(m, (x, Y(x, z) - .035, z), (s, .06, s * g.uniform(.7, 1.)), g, 2, .42, .10, 'roche', rot([0, 1, 0], g.uniform(0, 6.3))); m.t = (1, 1, 1)
    m.t = DALLE
    for k in range(3):                                                             # le vieux pavage de la place, par rangs autour du feu
        r = 2.75 + k * .78; n = int(6.283 * r / .74)
        for i in range(n):
            a = (i + .5 * (k % 2)) / n * 6.283 + g.normal(0, .03); q = float(fbm2(np.array([math.cos(a) * r / 2.2 + 7]), np.array([math.sin(a) * r / 2.2]), 2, 77)[0])
            if q > -.05 - .10 * k: x, z = math.cos(a) * r, math.sin(a) * r; b = -a + math.pi / 2 + g.normal(0, .08); pierre(rien, (0, 0, 0), (1, 1, 1), g, 2, .30, .10, 'roche', rot([0, 1, 0], b)); c = (i + .5 * (k % 2)) / n * 6.283; dalle(m, r - .39, r + .39, c - 3.1416 / n, c + 3.1416 / n, H)
    m.t = (1, 1, 1)


# ------------------------------------------------------------------ plantes
def lierres(c, g):
    """Des plaques de lierre et des herbes sur les vieux murs."""
    pl, gr = case('lierre-grimpant')[0], case('lierre-retombant')[0]
    rien = P()                                                                     # le lierre des ruines devenues des bâtiments : même tirage, mais rien n'est gardé
    def pose(n, L):
        o = c if n == 'abri' else rien; a, z0, t = SITES[n]; ca, sa = math.cos(t), math.sin(t); W = lambda x, y, z: np.array([a + x * ca + z * sa, base(n) + y, z0 - x * sa + z * ca]); R = lambda x, z: np.array([x * ca + z * sa, 0, -x * sa + z * ca])
        for x, y, z, nx, nz, s in L:
            d, n_ = R(nz, -nx), R(nx, nz)
            for _ in range(3): q = W(x, y, z) + d * g.uniform(-.4, .4) * s + n_ * g.uniform(.05, .14) + [0, g.uniform(-.3, .3) * s, 0]; k = g.uniform(-.5, .5); w = s * g.uniform(.6, .9); u = d * math.cos(k) + np.array([0, math.sin(k), 0]); v = -d * math.sin(k) + np.array([0, math.cos(k), 0]); o.t = tuple(np.array([1.25, 1.25, 1.0]) * g.uniform(.8, 1.15)); carte(o, q - v * w / 2, u * w, v * w + n_ * g.uniform(0, .12), pl)
    pose('maison', [(1.6, 1.7, 2.2, 0, -1, 1.5), (2.3, 1.3, 2.2, 0, -1, 1.4), (-2.0, 1.6, 2.2, 0, -1, 1.2), (-2.6, .8, .2, 1, 0, 1.2), (3.3, 1.2, .8, 1, 0, 1.6), (-1.9, .6, -2.95, 0, -1, 1.1)]); pose('abri', [(-3.25, 1.2, .2, -1, 0, 1.4), (3.2, 1.1, 1.4, 1, 0, 1.3), (-2.4, .6, -2.75, 0, -1, .9)]); pose('arche', [(-1.6, 1.6, -.5, 0, -1, 1.3), (-1.7, 2.6, -.5, 0, -1, 1.1), (1.7, 1.0, -.5, 0, -1, 1.1), (3.2, .7, -.35, 0, -1, 1.2)]); pose('grange', [(-2.2, 1.0, 1.6, 0, -1, 1.2), (-2.65, .8, .4, -1, 0, 1.2), (1.0, 1.1, 1.62, 0, -1, 1.1)]); c.t = (1, 1, 1)


def ecrire(nom, m, ao=None, cartes=False):
    """Un GLB brut écrit à la main : positions, normales, images, matière, tour de pose, teinte, creux."""
    V = np.asarray(m.V, float); Pn, Nn, Un, Mn, Tn, I = [], [], [], [], [], []; cache = {}; NF = []; acc = {}
    for f, g_, li in zip(m.F, m.G, m.lisse):
        q = V[f]; n = np.zeros(3)
        for i in range(len(f)): n += np.cross(q[i] - q[0], q[(i + 1) % len(f)] - q[0])
        NF.append(n)
        if li:
            for k in f: acc[k] = acc.get(k, 0) + n
    for f, n, u, ma, li in zip(m.F, NF, m.U, m.m, m.lisse):
        ids = []
        for k, uv in zip(f, u):
            w = acc[k] if li else n; w = w / (np.linalg.norm(w) + 1e-12); c = (k, tuple(np.round(w, 2)), round(uv[0], 4), round(uv[1], 4))
            if c not in cache: cache[c] = len(Pn); Pn.append(V[k]); Nn.append(w); Un.append(uv); Mn.append((0 if cartes else MAT.index(ma), m.O[k], m.monte[1] / 16 if k < m.monte[0] else 0)); Tn.append(m.T[k])
            ids.append(cache[c])
        for i in range(1, len(ids) - 1): I += [ids[0], ids[i], ids[i + 1]]
    Pn, Nn, Un, Mn, Tn = (np.asarray(a, np.float32) for a in (Pn, Nn, Un, Mn, Tn)); A = np.ones(len(Pn), np.float32) if ao is None else ao(Pn, Nn)
    r8 = lambda a: np.clip(a * 255 + .5, 0, 255).astype(np.uint8); Tq = np.dstack([r8(Tn[:, 0] / 2), r8(Tn[:, 1] / 2), r8(Tn[:, 2] / 2), r8(A)])[0]; Mq = np.dstack([r8(Mn[:, 0] / 16), r8(Mn[:, 1]), r8(Mn[:, 2]), r8(Mn[:, 0] * 0 + base(nom[:-2]) / 4 if nom[:-2] in SITES else Mn[:, 0] * 0)])[0]
    glb(nom, dict(POSITION=Pn, NORMAL=Nn, TEXCOORD_0=Un, _T=Tq, _M=Mq), np.asarray(I, np.uint32)); print(nom, len(I) // 3, 'triangles', len(Pn), 'sommets', flush=True); return len(I) // 3


def glb(nom, att, I):
    b = b''; vues, accs, at = [], [], {}
    def ajout(a, cible, typ, comp, norm=False, borne=False):
        nonlocal b; d = a.tobytes(); d += b'\0' * (-len(d) % 4); vues.append(dict(buffer=0, byteOffset=len(b), byteLength=len(d), target=cible)); b += d; k = dict(bufferView=len(vues) - 1, componentType=comp, count=len(a), type=typ)
        if norm: k['normalized'] = True
        if borne: k['min'], k['max'] = a.min(0).tolist(), a.max(0).tolist()
        accs.append(k); return len(accs) - 1
    for n, a in att.items(): at[n] = ajout(a, 34962, {1: 'SCALAR', 2: 'VEC2', 3: 'VEC3', 4: 'VEC4'}[a.shape[1]], 5121 if a.dtype == np.uint8 else 5126, a.dtype == np.uint8, n == 'POSITION')
    i = ajout(I, 34963, 'SCALAR', 5125); j = json.dumps(dict(asset=dict(version='2.0', generator='village.py'), scene=0, scenes=[dict(nodes=[0])], nodes=[dict(mesh=0, name=nom)], meshes=[dict(name=nom, primitives=[dict(attributes=at, indices=i)])], buffers=[dict(byteLength=len(b))], bufferViews=vues, accessors=accs)).encode(); j += b' ' * (-len(j) % 4)
    open(os.path.join(T, nom + '.glb'), 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(j) + len(b)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(b), 0x004E4942) + b)


# ------------------------------------------------------------------ l'ombre des creux, par rayons
ARBRE = None
def _rayons(a):
    Pn, Nn, n, loin, g0 = a; from mathutils import Vector; g = np.random.default_rng(g0); r = np.empty(len(Pn))
    u, v = np.arange(n) / n, np.array([(i * .61803399) % 1 for i in range(n)]); ct = np.sqrt(1 - u * .96); st = np.sqrt(1 - ct * ct); base_ = np.stack([st * np.cos(6.2832 * v), st * np.sin(6.2832 * v), ct], 1)
    for i, (p, w) in enumerate(zip(Pn, Nn)):
        a_ = np.array([1., 0, 0]) if abs(w[0]) < .7 else np.array([0, 1., 0]); t = np.cross(w, a_); t /= np.linalg.norm(t); b = np.cross(w, t); f = g.uniform(0, 6.28); cf, sf = math.cos(f), math.sin(f); d = (base_[:, :1] * cf - base_[:, 1:2] * sf) * t + (base_[:, :1] * sf + base_[:, 1:2] * cf) * b + base_[:, 2:] * w; o = Vector(p + w * .035); s = 0.
        for q in d:
            h = ARBRE.ray_cast(o, Vector(q), loin)[3]
            if h is not None: s += 1 - (h / loin) ** .7
        r[i] = 1 - s / n
    return r


def occlusion(ms, n=40, loin=3.2):
    """Prépare l'arbre des faces de tout ce qui fait de l'ombre et rend la fonction qui la mesure."""
    global ARBRE; from mathutils.bvhtree import BVHTree; V, F = [], []
    for m in ms: b = len(V); V += [tuple(v) for v in m.V]; F += [[b + k for k in f] for f in m.F]
    ARBRE = BVHTree.FromPolygons(V, F)
    def f(Pn, Nn, n=n):
        k = max(1, len(Pn) // 32); L = [(Pn[i:i + k], Nn[i:i + k], n, loin, i) for i in range(0, len(Pn), k)]
        with Pool(4) as p: return np.concatenate(p.map(_rayons, L))
    return f


def sol():
    def axe(a, b, c, r0, r1, f, g_):
        t = [a]
        while t[-1] < b - 1e-6: t.append(min(b, t[-1] + float(np.interp(abs(t[-1] - c), [r0, r1], [f, g_]))))
        return np.array(t)
    xs, zs = axe(X0, X1, 0, 18, 46, .85, 3.6), np.concatenate([axe(Z0, 26, -4, 24, 50, .85, 3.6)[:-1], axe(26, 38, 30, 9, 10, .60, .62)[:-1], axe(38, Z1, 38, 2, 20, .8, 3)]); X, Z = np.meshgrid(xs, zs); H = hauteur(X, Z); m = P(); nx = len(xs); F = []
    for j in range(len(zs) - 1):
        for i in range(nx - 1): a = j * nx + i; F.append([a, a + nx, a + nx + 1, a + 1])
    m.ajoute(np.stack([X.ravel(), H.ravel(), Z.ravel()], 1), F, [[(0, 0)] * 4] * len(F), 'roche', True); return m


def bois_et_forets(g):
    """Où poussent les arbres : feuillus dorés autour du village, sapins sur les pentes. x, y, z, taille, tour, couleur, genre."""
    A = [(12.8, 11.6, 1.05, 0), (16.0, 14.0, 1.1, 1), (-16.2, 6.6, 1.15, 0), (16.6, 2.6, 1.2, 2), (-17.4, 17.6, 1.2, 1), (6.6, -13.2, .95, 0), (-10.2, -15.6, 1.05, 2), (12.4, -13.6, 1.1, 1), (-15.6, -11.2, 1.15, 0), (19.6, 15.2, 1.2, 0), (-9.8, 28.0, 1.1, 0), (15.2, 27.6, 1.05, 2), (17.8, 31.0, 1.15, 1), (-18.4, 29.0, 1.2, 2), (17.2, -19.6, 1.15, 0), (-14.6, -22.0, 1.1, 1), (-8.4, -31.5, 1.2, 0), (11.6, -32.5, 1.2, 2), (18.6, -4.6, .95, 1), (-20.0, -6.8, 1.1, 1), (22.0, 6.8, 1.2, 0), (-21.6, 12.2, 1.2, 2)]
    L = [[x, Y(x, z), z, s * g.uniform(.95, 1.08), g.uniform(0, 6.3), c, 0] for x, z, s, c in A]; loin = lambda x, z, d: all((x - q[0]) ** 2 + (z - q[2]) ** 2 > d * d for q in L); n = 0
    while n < 9000 and len(L) < 400:
        n += 1; x, z = g.uniform(-58, 58), g.uniform(-54, 52); c = abs(x + 1.0 + 2.2 * math.sin(z * .07)); p = max(r_(c, 21.5, 29), r_(-z, 33, 41)); d = z - float(rive(x))
        if d > -2.2 or g.random() > p or dist_ligne(np.array(x), np.array(z), SENTIERS[0][0]) < 3.2 or not loin(x, z, 2.7 if p > .9 else 3.4): continue
        f = g.random() < .30 - .22 * r_(c, 27, 40); L.append([x, Y(x, z) - .1, z, g.uniform(.75, 1.15) if f else g.uniform(.72, 1.38), g.uniform(0, 6.3), int(g.integers(0, 3)), 0 if f else 1])
    for x, z, s in ((11.4, 88.5, 1.15), (8.6, 87.2, .9), (13.8, 88.6, .95), (10.2, 90.2, 1.3), (6.2, 89.6, .85), (15.6, 87.0, .7)): L.append([x, EAU + 1.15, z, s, g.uniform(0, 6.3), 0, 1])
    return L


def touffes(g, L):
    """Les herbes hautes, les fougères, les joncs et les fleurs : x, y, z, taille, tour, genre."""
    R = []; ombre = [(q[0], q[2]) for q in L if q[6] == 0]
    def au_pied(x, z, s=1.):                                                       # l'herbe monte contre les murs, les clôtures et les pierres
        d = z - float(rive(x)); u = float(champ(np.array([x]), np.array([z]))[0][0])
        if d < -.8 and u < .5 and math.hypot(x, z) > PLACE * .98: R.append([x, Y(x, z), z, g.uniform(.7, 1.15) * s, g.uniform(0, 6.3), int(g.integers(0, 2))])
    for n, (a, b, t) in SITES.items():
        l, p = dict(puits=(1.5, 1.5), auberge=(4.7, 3.5), tour=(2.4, 2.4), maison=(3.6, 3.0), abri=(3.3, 2.8), arche=(2.6, .8), grange=(2.8, 2.2))[n]; ca, sa = math.cos(t), math.sin(t)
        for _ in range(int(11 * (l + p))):
            q = g.uniform(-1, 1); k = 1 + abs(g.normal(0, .07)); u, v = (q * l, g.choice([-1, 1]) * p * k) if g.random() < l / (l + p) else (g.choice([-1, 1]) * l * k, q * p); au_pied(a + u * ca + v * sa, b - u * sa + v * ca)
    for (a, b), (c, d) in (((-2.0, -29.5), (-9.5, -27.0)), ((-13.0, -25.2), (-19.5, -20.5)), ((6.4, -29.6), (13.5, -27.0)), ((16.0, -25.8), (21.0, -21.5)), ((-8.1, -20.7), (-1.2, -20.7)), ((-8.1, -15.7), (-4.6, -15.7)), ((-1.2, -20.7), (-1.2, -15.8)), ((-15.0, 2.2), (-18.2, 9.8)), ((9.6, 9.6), (17.4, 7.8))):
        for _ in range(int(3.2 * math.hypot(c - a, d - b))): t = g.random(); au_pied(a + (c - a) * t + g.normal(0, .5), b + (d - b) * t + g.normal(0, .5))
    for L_, l in SENTIERS:                                                         # et le long des chemins
        for (a, b), (c, d) in zip(L_[:-1], L_[1:]):
            n = math.hypot(c - a, d - b)
            for _ in range(int(2.0 * n)): t = g.random(); s = g.choice([-1, 1]) * l * g.uniform(1.15, 1.9); au_pied(a + (c - a) * t - (d - b) / n * s, b + (d - b) * t + (c - a) / n * s, .75)
    pose = len(R)
    for _ in range(16000):
        x, z = g.uniform(-24, 24), g.uniform(-34, 34)
        if len(R) >= pose + 1900: break
        d = z - float(rive(x)); u = float(champ(np.array([x]), np.array([z]))[2][0]); n = float(fbm2(np.array([x / 5]), np.array([z / 5]), 3, 31)[0])
        if d > -.6 or u > .45 or g.random() > .35 + 1.3 * n + .5 * (abs(x) > 14): continue
        pres = any((x - a) ** 2 + (z - b) ** 2 < 5 for a, b in ombre); k = 2 if pres and g.random() < .5 else 3 if n > .16 and g.random() < .45 else int(g.integers(0, 2)); R.append([x, Y(x, z), z, g.uniform(.65, 1.15), g.uniform(0, 6.3), k])
    for _ in range(230):
        x = g.uniform(-24, 24); z = float(rive(x)) + g.uniform(-.7, 1.1)
        if abs(x + 2.6) > 2.4 and abs(x - 6.4) > 2 and math.sin(x * .55 + 1) > -.25: R.append([x, max(Y(x, z), EAU - .4), z, g.uniform(.8, 1.2), g.uniform(0, 6.3), 4])
    return R


if __name__ == '__main__':
    import time; t0 = time.time(); g = np.random.default_rng(7); P.monte = (0, 0); d = P(); decor(d, g); E = {}
    for n, f0, f1 in (('puits', puits_ruine, puits), ('auberge', auberge_ruine, auberge), ('tour', tour_ruine, tour)):
        for k, f in enumerate((f0, f1)):
            m = P(); g = np.random.default_rng(31 + k)
            with local(m, n): f(m, g)
            E[n + '-' + str(k)] = m
    print('modèles', round(time.time() - t0, 1), 's', flush=True); s = sol(); g = np.random.default_rng(5); L = bois_et_forets(g); c = P(); lierres(c, np.random.default_rng(9)); tot = {}
    ao = occlusion([s, d] + [E[n + '-0'] for n in ('puits', 'auberge', 'tour')]); tot['decor'] = ecrire('decor', d, ao); ecrire('sol', s); ecrire('lierre', c, None, True)
    for n in E: tot[n] = ecrire(n, E[n], occlusion([s, d, E[n]]))
    print('creux', round(time.time() - t0, 1), 's', flush=True)
    # la carte du sol : chemin, terre, feuilles mortes, creux
    from PIL import Image; N = 640; a, b, e, f = CARTE; xs, zs = a + (np.arange(N) + .5) / N * (b - a), e + (np.arange(N) + .5) / N * (f - e); X, Z = np.meshgrid(xs, zs); C, Te, U = champ(X, Z); Fe = np.zeros_like(X); So = np.ones_like(X)
    for q in L:
        if q[6]: continue
        r = np.hypot(X - q[0] - .8, Z - q[2] - .6); Fe = np.maximum(Fe, rampe(r + 1.4 * fbm2(X / 1.6, Z / 1.6, 3, 41), 4.6 * q[3], 1.2)); So = np.minimum(So, .62 + .38 * rampe(r, .6, 3.2 * q[3]))
    M2 = N // 2; ix = np.stack([X[::2, ::2].ravel(), hauteur(X[::2, ::2], Z[::2, ::2]).ravel(), Z[::2, ::2].ravel()], 1); up = np.tile([0, 1., 0], (len(ix), 1)); ao = occlusion([d] + [E[n + '-0'] for n in ('puits', 'auberge', 'tour')], loin=3.6); A = np.asarray(Image.fromarray(ao(ix, up, 32).reshape(M2, M2).astype(np.float32)).resize((N, N), Image.BICUBIC)) * So
    for n_, r_ in (('puits', 2.6), ('auberge', 6.2), ('tour', 4.2)): sx, sz = SITES[n_][0], SITES[n_][1]; k_ = 1 - rampe(np.hypot(X - sx, Z - sz), r_, 1.2); A = np.maximum(A, k_ * .62)   # quand la ruine s'en va, le sol ne doit pas rester noir
    C, Te, A = sol_battu(X, Z, C, Te, A)
    Image.fromarray((np.dstack([C, Te, Fe * .9, A]).clip(0, 1) * 255 + .5).astype(np.uint8)).save(os.path.join(T, 'sol-carte.png'))
    gx, gz = np.meshgrid(np.linspace(-44, 44, 45), np.linspace(24, 68, 23)); json.dump(dict(eau=EAU, carte=CARTE, place=PLACE, sites={k: [*v, base(k)] for k, v in SITES.items()}, arbres=[[round(float(v), 2) for v in q] for q in L], touffes=[[round(float(v), 2) for v in q] for q in touffes(np.random.default_rng(13), L)], plantes=PL,
              hauteurs=dict(x0=-44, z0=-44, pas=1, n=89, y=[round(float(v), 2) for v in hauteur(*np.meshgrid(np.arange(-44, 45.), np.arange(-44, 45.))).ravel()])), open(os.path.join(D, 'village.json'), 'w'), separators=(',', ':'))
f_ = os.path.join(D, 'village.json'); t_ = re.sub(r'(?<=\d)\.0(?=[,\]}])', '', open(f_).read()); open(f_, 'w').write(t_)      # « 5.0 » s'écrit « 5 » : les mêmes valeurs, 8 Ko de moins à télécharger
print('fini', round(time.time() - t0, 1), 's', len(L), 'arbres', tot)
