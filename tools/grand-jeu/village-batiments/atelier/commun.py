"""Les outils des bâtiments : ceux du village (branche claude/vrai-jeu), lus sans y toucher, plus la souche de cheminée, les bardeaux et les étapes de pose.
JEU_VILLAGE : le dossier tools/grand-jeu/village du jeu (par défaut, le voisin). JEU_TRAVAIL : où vont les fichiers bruts."""
import contextlib, copy, math, os, sys
ICI = os.path.dirname(os.path.abspath(__file__)); VIL = os.environ.get('JEU_VILLAGE') or os.path.join(ICI, '..', '..', 'village'); sys.path.insert(0, os.path.join(VIL, 'atelier'))
import bpy                                                                       # avant mathutils
import numpy as np
import village as W
import degats as DG
from village import P, local, eboulis, rot, bruit3, r_
from village import mur as _mur, pierre as _pierre, planche as _planche, tube as _tube, tonneau as _tonneau, caisse as _caisse
P.nappes = None
if 'uni' not in W.MAT: W.MAT.append('uni')                                        # la septième matière du jeu : une couleur seule, sans image (fer, braise, trou noir)
FER, ROUILLE, ACIER, NOIR = (.50, .52, .56), (.62, .43, .32), (.78, .80, .84), (.16, .14, .14)
BRAISE, BRAISE2 = (1.80, .82, .22), (1.45, .42, .11)
VIEILLE, NEUVE, SUIE = (.92, .88, .82), (1.16, 1.10, .98), (.50, .45, .42)       # la pierre d'avant, la pierre remontée, la pierre du foyer


def nappe(m, V, F, mat='uni', U=None):
    """Une feuille sans épaisseur : elle se voit des deux côtés, on ne la retire jamais."""
    a = len(m.F); m.ajoute(V, F, U, mat); m.nappes.update(range(a, len(m.F)))


def perche(m, a, b, r, g, n=6, te=None):
    """Un bois rond, à peine écorcé."""
    if te is not None: m.t = te
    tube(m, [a, b], [r, r * .88], n, 'ecorce', g, uL=.5)


def lame(m, a, b, l, e, g):
    """Une planche de couverture : le dessus, les deux chants et le bout du bas. Le dessous ne se voit pas."""
    a, b = np.asarray(a, float), np.asarray(b, float); d = b - a; L = np.linalg.norm(d); d /= L; s = np.cross([0, 1, 0], d); s /= np.linalg.norm(s); h = np.cross(d, s) * e; s = s * l / 2; u, v = g.uniform(0, 5), g.integers(0, 5) * .32; V = [a - s + h, a + s + h, b + s + h, b - s + h, a - s, a + s, b + s, b - s]
    if LOIN[0]: nappe(m, V, [[0, 3, 2, 1]], 'bois', [[(u, v), (u + L, v), (u + L, v + l), (u, v + l)]]); return
    nappe(m, V, [[0, 3, 2, 1], [3, 7, 6, 2], [4, 7, 3, 0], [1, 2, 6, 5]], 'bois', [[(u, v), (u + L, v), (u + L, v + l), (u, v + l)], [(u, v), (u + .03, v), (u + .03, v + l), (u, v + l)]] + [[(u, v), (u + L, v), (u + L, v + e), (u, v + e)]] * 2)


def dalle(m, x, z, r, g, te, e=.035):
    """Une dalle usée : cinq à sept côtés, posée à plat dans la terre."""
    n = 5 if LOIN[0] else int(g.integers(5, 8)); a0 = g.uniform(0, 6.3); y = float(W.lieu.hauteur(x, z)) + e - .015; p = [(math.cos(a0 + i / n * 6.2832) * r * g.uniform(.82, 1.12), math.sin(a0 + i / n * 6.2832) * r * g.uniform(.74, 1.02)) for i in range(n)]; m.t = te; i0 = [(x + u, y + g.uniform(-.008, .008), z + v) for u, v in p]; b0 = [(x + u * 1.05, y - .10, z + v * 1.05) for u, v in p]
    m.ajoute(i0 + b0, [list(range(n))[::-1]] + [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)], None, 'roche')


# De loin : le même bâtiment, redessiné plus gros. LOIN[0] vaut 1 pendant ce dessin. Un simplificateur automatique tordait les toits et étirait les images.
LOIN = [0]
BORDS = [1]                                                                      # 0 : de loin, les bardeaux perdent leur tranche
def pierre(m, c, t, g, n=2, *a, **k): return None if LOIN[0] and max(t) < .125 else _pierre(m, c, t, g, 1 if LOIN[0] else n, *a, **k)
def planche(m, a, b, l, e, g, *r, **k): return None if LOIN[0] and max(l, e) < .07 else _planche(m, a, b, l, e, g, *r, **{**k, **(dict(seg=1) if LOIN[0] else {})})
def tube(m, P_, R, n=8, *a, **k): return _tube(m, [P_[0], P_[-1]] if LOIN[0] else P_, [R[0], R[-1]] if LOIN[0] and np.ndim(R) else R, min(n, 4) if LOIN[0] else n, *a, **k)
def tonneau(m, *a): return None if LOIN[0] else _tonneau(m, *a)
def caisse(m, *a): return None if LOIN[0] else _caisse(m, *a)
def mur(m, a, b, ep, haut, g, trous=(), cel=(.42, .30), pierres=.4, **k): return _mur(m, a, b, ep, haut, g, trous=trous, cel=(1.5, .80) if LOIN[0] else cel, pierres=0 if LOIN[0] else pierres, **k)
W.lieu.pierre = pierre                                                           # les éboulis passent par là


class Etapes:
    """Une étape de chantier par jour où l'on a bougé : les pièces de l'étape k sont toutes posées quand la pose du jeu vaut fin(k), aucune avant fin(k-1).
    Au niveau 1, une seule étape, de 0 à 1. Aux niveaux 2 et 3, ce qui était déjà là a le tour 0 : il est en place dès la pose .10, où le chantier commence."""
    def __init__(s, m, n): s.m, s.n, s.d = m, n, 0. if n == 1 else .10
    def fin(s, k): return s.d + (1 - s.d) * k / s.n
    def __call__(s, k, u=0.):                                                    # u, de 0 à 1 : l'ordre à l'intérieur de l'étape
        if s.n == 1: s.m.o = .03 + .95 * u; return
        a, b = 1.12 * s.fin(k - 1) + .004, 1.12 * s.fin(k) - .114; s.m.o = a + (max(a, b) - a) * u
    def deja(s): s.m.o = 0.


def souche(m, R, g, te=lambda y, c: (1, 1, 1), cel=.40, bosse=.035, dedans=None):
    """Une maçonnerie qui s'effile. R : ses rangs, du bas vers le haut, (y, x, z, demi-largeur, demi-profondeur)."""
    cel, bosse = (.9, .02) if LOIN[0] else (cel, bosse); nx, nz = max(2 - LOIN[0], round(2 * R[0][3] / cel)), max(2 - LOIN[0], round(2 * R[0][4] / cel)); T = [(-1 + 2 * i / nx, -1) for i in range(nx)] + [(1, -1 + 2 * i / nz) for i in range(nz)] + [(1 - 2 * i / nx, 1) for i in range(nx)] + [(-1, 1 - 2 * i / nz) for i in range(nz)]
    n, o, gr = len(T), g.uniform(0, 3, 2), g.uniform(0, 90, 3); V = []
    for j, (y, x, z, a, b) in enumerate(R):
        for i, (u, v) in enumerate(T):
            p = np.array([x + u * a, y, z + v * b]); e = [bruit3((p * [2.9, 3.3, 2.9] + gr)[None], k)[0] for k in (1, 2, 3)]; V.append(p + np.array(e) * [bosse, bosse * .8, bosse] + np.array([u, 0, v]) * .018 * ((i + j) % 2))
    tour = [2 * i / n * (R[0][3] + R[0][4]) * 2 for i in range(n + 1)]; garde = m.t
    for j in range(len(R) - 1):
        for i in range(n):
            k = (i + 1) % n; m.t = te((R[j][0] + R[j + 1][0]) / 2, i / n); q = [V[j * n + k], V[j * n + i], V[(j + 1) * n + i], V[(j + 1) * n + k]]
            m.ajoute(q, [[0, 1, 2, 3]], [[(tour[i + 1] + o[0], R[j][0] + o[1]), (tour[i] + o[0], R[j][0] + o[1]), (tour[i] + o[0], R[j + 1][0] + o[1]), (tour[i + 1] + o[0], R[j + 1][0] + o[1])]], 'mur')
    y, x, z, a, b = R[-1]
    if dedans is not None: m.t = dedans; nappe(m, [(x - a, y - .03, z - b), (x - a, y - .03, z + b), (x + a, y - .03, z + b), (x + a, y - .03, z - b)], [[0, 1, 2, 3]])
    m.t = garde


def rangs(L, pas=.34):
    """Entre deux tailles données, des rangs à hauteur de pierre."""
    pas = .8 if LOIN[0] else pas; R = []
    for a, b in zip(L[:-1], L[1:]):
        n = max(1, round((b[0] - a[0]) / pas)); R += [tuple(np.array(a) + (np.array(b) - np.array(a)) * i / n) for i in range(n)]
    return R + [L[-1]]


def aretes(m, L, g, pas=.36, t=(.17, .15, .15), saut=.0, te=NEUVE):
    """Les pierres d'angle : une longue, une courte, à chaque coin."""
    if LOIN[0]: return
    for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
        y, k = L[0][0] + .16, 0
        while y < L[-1][0] - .08:
            x, z, a, b = (np.interp(y, [q[0] for q in L], [q[i] for q in L]) for i in (1, 2, 3, 4)); l = (1.35, .85) if (k + (sx * sz > 0)) % 2 else (.85, 1.35)
            if g.random() >= saut: m.t = tuple(np.array(te) * g.uniform(.86, 1.08)); pierre(m, (x + sx * (a - t[0] * l[0] * .72), y, z + sz * (b - t[2] * l[1] * .72)), (t[0] * l[0], t[1], t[2] * l[1]), g, 1, .10, .03, 'mur', rot([0, 1, 0], g.uniform(-.05, .05)))
            y += pas; k += 1
    m.t = (1, 1, 1)


def lanterne(m, g, x, y, z):
    """Une lanterne de fer : un pied, quatre montants, un chapeau pointu, et des vitres que « allumer » (places.mjs) sait allumer."""
    v0 = len(m.V); h = [(x + a * .075, y + b, z + c * .075) for b in (-.15, .13) for a, c in COINS]; m.t = VITRE_[0]; nappe(m, h, [[i, (i + 1) % 4, 4 + (i + 1) % 4, 4 + i] for i in range(4)]); m.T[v0:] = [VITRE_[1]] * 4 + [VITRE_[0]] * 4; m.franc = getattr(m, 'franc', {}); m.franc.update({i: .85 for i in range(v0, len(m.V))})
    m.t = (.26, .25, .26); bloc(m, (x, y - .17, z), (.22, .04, .22), g); c = [(x + a * .15, y + .13, z + b * .15) for a, b in COINS]; nappe(m, c + [(x, y + .30, z)], [[i, (i + 1) % 4, 4] for i in range(4)])
    if not LOIN[0]: [tube(m, [(x + a * .085, y - .16, z + b * .085), (x + a * .085, y + .14, z + b * .085)], [.014, .014], 3, 'uni', g, bouts=False) for a, b in COINS]


VITRE_ = ((.70, .47, .27), (.62, .42, .26), (.34, .31, .31), (.40, .37, .37))
COINS = [(-1, -1), (1, -1), (1, 1), (-1, 1)]


def bardeaux(m, a, b, c, d, nu, nv, g, te, lib=lambda x, y, z: True, ordre=None, ep=.045):
    """Un pan couvert de bardeaux, un par un. a, b : le bas (gauche, droite) ; d, c : le haut. Chacun a sa longueur, sa teinte et se soulève un peu."""
    a, b, c, d = (np.asarray(q, float) for q in (a, b, c, d)); n = np.cross(b - a, d - a); n /= np.linalg.norm(n); n = n if n[1] > 0 else -n; Q = lambda u, v: (a * (1 - u) + b * u) * (1 - v) + (d * (1 - u) + c * u) * v; H = np.linalg.norm(d - a); L = np.linalg.norm(b - a)
    if LOIN[0]: nu, nv = max(3, round(nu * .42)), max(1, round(nv * .6))
    vieux = PATINE[0]; R_ = np.cumsum(np.r_[0, g.uniform(*((.80, 1.24) if vieux else (1, 1)), nv)]); R_ /= R_[-1]      # un vieux toit : des rangs et des largeurs inégaux, des bardeaux cassés, d'autres refendus ou remplacés
    for j in range(nv):
        U = np.clip([(i + .5 * (j % 2) + (g.uniform(-.16, .16) if 0 < i < nu else 0)) / nu for i in range(nu + 1)], 0, 1); U[0] = 0; U[-1] = 1
        if vieux: U = np.cumsum(np.r_[0, g.uniform(.5, 1.6, nu)]); U /= U[-1]
        for i in range(nu):
            u0, u1 = U[i] + .0015, U[i + 1] - .0015; v0, v1 = (j - g.uniform(-.05, .20)) / nv, min(1, (j + 1.0) / nv); biais = 0
            if vieux: d_ = R_[j + 1] - R_[j]; casse = g.random() < .07 and j and not LOIN[0]; v0, v1 = R_[j] - d_ * g.uniform(-.10, .24) + d_ * .28 * casse, min(1, R_[j + 1] + d_ * .30); biais = d_ * (g.uniform(-.07, .07) + casse * g.uniform(-.16, .16))
            q = Q((u0 + u1) / 2, (v0 + v1) / 2)
            if not lib(*q) or u1 - u0 < .004: continue
            if ordre: ordre(j / nv)
            h0, h1 = ep * g.uniform(1.0, 1.75), .004; m.t = tuple(np.array(te) * g.uniform(.74, 1.18) * (1 + np.array([.05, 0, -.05]) * g.uniform(-1, 1))); w0, k = g.uniform(0, 5), g.uniform(0, 5)
            if vieux: t_ = g.random(); m.t = tuple(np.array(te) * g.uniform(.66, 1.16) * np.array((.94, 1.0, 1.10) if t_ < .34 else (1.10, .98, .84) if t_ < .62 else (.70, .66, .62) if t_ < .74 else (1.28, 1.12, .92) if t_ > .955 else (1, 1, 1)))
            B = [Q(u0, v0 + biais) + n * h0, Q(u1, v0 - biais) + n * h0 * g.uniform(.8, 1.2), Q(u1, v1) + n * h1, Q(u0, v1) + n * h1, Q(u0, v0 + biais) - n * .01, Q(u1, v0 - biais) - n * .01]; l, h = (u1 - u0) * L, (v1 - v0) * H
            F = [[0, 1, 2, 3], [4, 5, 1, 0]][:2 if BORDS[0] or not LOIN[0] else 1]; s = np.cross(B[1] - B[0], B[3] - B[0]) @ n; F = F if s > 0 else [f[::-1] for f in F]; k0 = len(m.F); uv = {0: (w0, k), 1: (w0, k + l), 2: (w0 + h, k + l), 3: (w0 + h, k), 4: (w0 - .05, k), 5: (w0 - .05, k + l)}; m.ajoute(B, F, [[uv[e] for e in f] for f in F], 'bois'); m.nappes.update(range(k0, len(m.F)))
    m.t = (1, 1, 1)


def bloc(m, c, t, g, mat='uni', a=0., te=None):
    """Un pavé droit : du fer, une cuve, un seuil. c le centre, t les tailles entières, a le tour."""
    if te is not None: m.t = te
    R = rot([0, 1, 0], a); d = R @ np.array([t[0] / 2, 0, 0]); planche(m, np.array(c, float) - d, np.array(c, float) + d, t[2], t[1], g, mat=mat)


def roue(m, c, r, ax, g, te=(.70, .55, .42), rais=5, n=11, casse=0):
    """Une roue de charrette. ax : son essieu. casse : jantes manquantes."""
    if LOIN[0]: n, rais, casse = 7, 2, casse // 2
    c, ax = np.asarray(c, float), np.asarray(ax, float) / np.linalg.norm(ax); u = np.cross(ax, [0, 1, 0]); u /= np.linalg.norm(u); v = np.cross(u, ax); q = lambda a, k: c + (u * math.cos(a) + v * math.sin(a)) * r * k; m.t = te
    for i in range(casse, n): planche(m, q(i / n * 6.2832, 1), q((i + 1) / n * 6.2832, 1), .075, .085, g, haut=ax)
    for i in range(rais): a = i / rais * 3.1416 + .2; planche(m, q(a, .96), q(a + 3.1416, .96), .05, .045, g, haut=ax)
    m.t = tuple(np.array(te) * .8); tube(m, [c - ax * .09, c + ax * .09], .085, 7, 'bois', g); m.t = (1, 1, 1)


def tas(m, x, z, r, h, g, te, n=26, t=(.09, .17), mat='roche', etire=1.):
    """Un tas : une butte sombre, et des morceaux dessus."""
    k = 6 if LOIN[0] else 9; n = n // 4 if LOIN[0] else n; V = [(x, W.lieu.hauteur(x, z) + h * .92, z)] + [(x + math.cos(a) * r * q * etire * (1 + .12 * math.sin(3 * a + x)), float(W.lieu.hauteur(x, z)) + h * y, z + math.sin(a) * r * q * (1 + .12 * math.cos(2 * a))) for q, y in ((.42, .74), (.78, .32), (1.05, -.12)) for a in np.linspace(0, 6.2832, k, endpoint=False)]; F = [[0, 1 + (i + 1) % k, 1 + i] for i in range(k)] + [[1 + j * k + i, 1 + j * k + (i + 1) % k, 1 + (j + 1) * k + (i + 1) % k, 1 + (j + 1) * k + i] for j in range(2) for i in range(k)]
    m.t = te; m.ajoute([(float(a), float(b), float(c)) for a, b, c in V], F, None, mat)
    for _ in range(n): a, q = g.uniform(0, 6.3), math.sqrt(g.random()); s = g.uniform(*t); m.t = tuple(np.array(te) * g.uniform(.7, 1.5)); pierre(m, (x + math.cos(a) * r * q * etire, float(W.lieu.hauteur(x, z)) + h * max(0, 1 - q ** 1.5) + s * .25, z + math.sin(a) * r * q), (s, s * .7, s * .85), g, 1, .25, .18, mat, rot(g.normal(size=3), g.uniform(0, 6.3)))
    m.t = (1, 1, 1)


def eclat(m, c, s, g, te, mat='roche'):
    """Un morceau cassé : trois ou quatre facettes inégales, chacune sa teinte. Le dessous ne se voit pas."""
    n = 3 if s < .05 or LOIN[0] else int(g.integers(3, 5)); a = g.uniform(0, 6.3); b = [(c[0] + math.cos(a + (i + g.uniform(-.25, .25)) / n * 6.2832) * s * g.uniform(.7, 1.25), c[1] - s * .45, c[2] + math.sin(a + (i + g.uniform(-.25, .25)) / n * 6.2832) * s * g.uniform(.6, 1.1)) for i in range(n)]; h = (c[0] + g.uniform(-.45, .45) * s, c[1] + s * g.uniform(.35, .75), c[2] + g.uniform(-.45, .45) * s)
    for i in range(n): m.t = tuple(np.array(te) * g.uniform(.65, 1.5)); m.ajoute([b[i], h, b[(i + 1) % n]], [[0, 1, 2]], None, mat)


def charbon(m, x, z, r, h, g, te=(.11, .115, .15), n=44, k=9):
    """Un tas de charbon : une butte cabossée et beaucoup de petits morceaux, les plus gros roulés en bas."""
    y0 = float(W.lieu.hauteur(x, z)); k = 5 if LOIN[0] else k; n = n // 6 if LOIN[0] else n; f = lambda q: h * max(-.12, 1 - q ** 1.35)
    R = [[(x, y0 + h * .95, z)]] + [[(x + math.cos(b) * q * r * g.uniform(.86, 1.14), y0 + f(q) + g.uniform(-.05, .05), z + math.sin(b) * q * r * g.uniform(.86, 1.14)) for b in (np.arange(k) + .5 * j) / k * 6.2832] for j, q in enumerate((.36, .72, 1.06))]
    for j in range(3):
        for i in range(k):
            A, B, C, D = R[j][i % len(R[j])], R[j][(i + 1) % len(R[j])], R[j + 1][(i + 1) % k], R[j + 1][i]
            for t in ([[A, C, D]] if j == 0 else [[A, B, D], [B, C, D]]): m.t = tuple(np.array(te) * g.uniform(.6, 1.35)); m.ajoute(t, [[0, 1, 2]], None, 'roche')
    for i in range(n): a, q = g.uniform(0, 6.3), math.sqrt(g.random()) * 1.22; eclat(m, (x + math.cos(a) * r * q, y0 + max(.02, f(q)) + .015, z + math.sin(a) * r * q), g.uniform(.035, .075) * (.8 + .5 * q) * (2 if LOIN[0] else 1), g, te)
    m.t = (1, 1, 1)


# la caméra du jeu regarde toujours vers le lac : d'où elle peut être, vue d'une pierre
YEUX = np.array([(math.sin(a) * math.cos(b), math.sin(b), -math.cos(a) * math.cos(b)) for a in np.radians(np.linspace(-40, 40, 9)) for b in np.radians(np.linspace(14, 64, 6))])
FIXE = []                                                                       # les teintes que la patine ne touche pas : le jeu les reconnaît pour les repeindre
FUMEES = []                                                                     # (x, y, z, rayon, force) dans le monde : ce que la fumée a noirci
PATINE = [0]                                                                    # 1 : le bâtiment est patiné par le temps (voir patine)
PAS = [32]                                                                     # la finesse des teintes : moins, le fichier est plus léger


def _flou(P_, e, k):
    """Un bruit doux dans l'espace, de -1 à 1 : e mètres par tache."""
    q = P_ / e + k * 17.3; i = np.floor(q).astype(int); f = q - i; f = f * f * (3 - 2 * f); r = 0
    h = lambda a: np.modf(np.abs(np.sin(a[:, 0] * 127.1 + a[:, 1] * 311.7 + a[:, 2] * 74.7) * 43758.5453))[0]
    for d in np.ndindex(2, 2, 2): r = r + h(i + d) * np.prod(np.where(np.array(d) == 1, f, 1 - f), 1)
    return r * 2 - 1


def patine(m):
    """Le temps sur un bâtiment, peint sommet par sommet : aucun triangle, aucune image de plus. Terre et humidité au pied des murs, chaux tachée sous le toit et en bas des panneaux,
    bois grisé par le soleil sur les pans de toit, mousse du côté du nord et dans les bas de pente, bouts de planche plus sombres, grandes plages claires et foncées qui cassent la répétition des images."""
    V = np.asarray(m.V, float); n = len(V); T_ = np.asarray(m.T, float).copy(); N = np.zeros((n, 3)); ma = np.full(n, '', object); piece = np.zeros(n, int)
    for f, mat, g_ in zip(m.F, m.m, m.G):
        q = V[f]; w = np.cross(q[1] - q[0], q[-1] - q[0]); w = w * (1 if w[1] >= 0 else -1) if abs(w[1]) > .3 * np.linalg.norm(w) else w
        for k in f: N[k] += w; ma[k] = mat; piece[k] = g_
    N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-12; sol = np.array([float(W.hauteur(x, z)) for x, z in V[:, [0, 2]]]); h = V[:, 1] - sol; toit = (N[:, 1] > .35) & (h > 2.2)
    grand, petit, fin = _flou(V, 2.6, 1), _flou(V, .85, 2), _flou(V, .30, 3); mousse = np.clip(_flou(V, 1.5, 5) * 1.3 + petit * .6 + N[:, 2] * .30 - .12, 0, 1); mix = lambda k, c, q: T_.__setitem__(k, T_[k] * (1 - q[k][:, None]) + T_[k] * np.array(c) * q[k][:, None])
    murs = np.isin(ma, ('mur', 'roche')); bois = ma == 'bois'; chaume = ma == 'chaume'; chaux_ = (ma == 'toile') & (T_.min(1) > .7) & (T_.max(1) < 1.35)
    T_[murs] *= (1 + .20 * grand + .16 * petit)[murs][:, None] * (1 + np.outer(petit, (.05, 0, -.06)))[murs]
    pied = np.clip(1 - h / .75 + .25 * petit, 0, 1); mix(murs, (.56, .55, .40), pied * .85 * np.where((ma == 'roche') & (N[:, 1] > .6), .25, 1));     # une dalle posée à plat garde sa pierre
    mix(murs & ~toit, (.72, .86, .52), mousse * .55)
    k = bois & toit; T_[k] *= (1 + .24 * grand + .15 * petit)[k][:, None]; mix(k, (.80, .88, 1.02), np.clip(.45 + .55 * grand, 0, 1) * .75); mix(k, (.46, .62, .28), mousse * .95)
    k = bois & ~toit; T_[k] *= (1 + .16 * petit + .12 * fin)[k][:, None]; mix(k, (.50, .47, .42), np.clip(1 - h / .40, 0, 1) * .8); mix(k, (.80, .86, .94), np.clip(grand, 0, 1) * .45)
    k = chaume; T_[k] *= (1 + .24 * grand + .16 * petit)[k][:, None]; mix(k, (.80, .84, .92), np.clip(.35 + .65 * _flou(V, 1.9, 8), 0, 1) * .55); mix(k, (.48, .66, .30), mousse * .95)
    onde = .11 * _flou(V, 2.2, 9) + .02 * petit                                    # les rangs du chaume ondulent un peu : posés à la main, pas à la règle
    m.U = [[(q[0] * 1.15, q[1] * .27 + .31 + onde[k]) for q, k in zip(u, f)] if mat == 'chaume' else u for u, f, mat in zip(m.U, m.F, m.m)]
    bas, haut = {}, {}
    for i in np.where(chaux_)[0]: g_ = piece[i]; bas[g_] = min(bas.get(g_, 1e9), V[i, 1]); haut[g_] = max(haut.get(g_, -1e9), V[i, 1])
    v = np.array([(V[i, 1] - bas[piece[i]]) / (haut[piece[i]] - bas[piece[i]] + 1e-6) if chaux_[i] else 0 for i in range(n)]); mix(chaux_, (.86, .80, .70), np.clip(1 - v * 1.4, 0, 1) * .8 + .15 * (petit > 0)); mix(chaux_, (.86, .84, .80), np.clip(v * 1.6 - .8, 0, 1) * .6); T_[chaux_] *= (1 + .05 * grand)[chaux_][:, None]
    for x, y, z, r, k in FUMEES: q = np.clip(1 - np.linalg.norm((V - (x, y, z)) * (1, .8, 1), axis=1) / r + .30 * petit + .12 * fin, 0, 1) * k * (T_.max(1) < 1.3); T_ *= 1 - q[:, None] * np.array((.72, .745, .77))
    k = ma != 'uni'; T_[k] = np.round(T_[k] * PAS[0]) / PAS[0]                                                    # par petits pas : l'œil n'y voit rien, le fichier pèse moins
    m.T = [tuple(a) if any(np.allclose(a, c, atol=1e-6) for c in FIXE) else tuple(q) for a, q in zip(m.T, np.clip(T_, 0, 1.99))]


def ecrire(nom, site, m, trou=None, suite='', casse=None):
    """Le fichier brut, au format du jeu : même matière, même tour de pose, ombre des creux par rayons sur le vrai sol.
    Les faces que la caméra ne peut jamais voir ne sont pas écrites : celles qui lui tournent le dos (sauf m.nappes, les feuilles sans épaisseur), et celles que cache une pièce déjà posée.
    trou : (x, y, z, rayon) dans le monde. Ce qu'un toit percé laisserait voir est gardé."""
    from mathutils import Vector; from mathutils.bvhtree import BVHTree
    if PATINE[0]: patine(m)
    sain = copy.copy(m); sain.F, sain.G, sain.U, sain.m, sain.lisse, sain.V, sain.T, sain.O = ([*L] for L in (m.F, m.G, m.U, m.m, m.lisse, m.V, m.T, m.O)); classe = DG.classer(sain, casse, getattr(m, 'pose', None) or pose(site)) if casse else None
    if casse and not getattr(m, 'pose', None): DG.soutenir(sain, classe, W.hauteur)
    ao = W.occlusion([W.sol(), m]); V, K = np.asarray(m.V, float), []; C = [V[f].mean(0) for f in m.F]; ruine = max(m.O) == 0
    if getattr(m, 'franc', None):                                                  # un mur derrière ses colombages : un sommet caché par un bois noircissait tout le panneau
        cle, brut = lambda p: tuple(np.round(np.float32(p), 3)), ao; clair = {cle(m.V[i]): q for i, q in m.franc.items()}
        def ao(Pn, Nn): return np.maximum(brut(Pn, Nn), np.array([clair.get(cle(p), 0) for p in Pn], np.float32))
    perce = lambda i: trou and m.m[i] not in ('mur', 'roche') and np.linalg.norm(C[i] - trou[:3]) < trou[3] * 1.7
    X = [i for i in range(len(m.F)) if m.O[m.F[i][0]] == 0 and not perce(i)] if ruine or nom[-1] in '23' else []; arbre = BVHTree.FromPolygons([tuple(v) for v in m.V], [m.F[i] for i in X]) if X else None; D = [Vector(d) for d in YEUX]
    def vue(i, n):
        if arbre is None: return True
        for q in [C[i]] + [C[i] * .2 + V[k] * .8 for k in m.F[i]]:
            for d in D:
                p = Vector(q + n * (.012 if n @ d > 0 else -.012)) + d * .004
                if arbre.ray_cast(p, d, 40)[0] is None: return True
        return False
    for i, f in enumerate(m.F):
        q = V[f]; n = sum(np.cross(q[k] - q[0], q[(k + 1) % len(f)] - q[0]) for k in range(len(f))); l = np.linalg.norm(n)
        if l > 1e-7 and (i in getattr(m, 'garde', ()) or (i in m.nappes or (YEUX @ (n / l)).max() > .03) and vue(i, n / l)): K.append(i)
    m.U = [u if max(abs(c) for q in u for c in q) < 20 else [tuple(np.array(q) - np.round(np.mean(u, 0))) for q in u] for u in m.U]      # l'image se répète : on la ramène près de zéro
    m.F, m.G, m.U, m.m, m.lisse = ([L[i] for i in K] for L in (m.F, m.G, m.U, m.m, m.lisse))
    if casse: DG.marquer(m, classe[K])
    n = W.ecrire(site + nom[-2:], m, ao); f = os.path.join(W.T, 'batiments'); os.makedirs(f, exist_ok=True); os.replace(os.path.join(W.T, site + nom[-2:] + '.glb'), os.path.join(f, nom + suite + '.glb')); return (sain, classe, set(K)) if casse else n


# les bâtiments que le plan du jeu ne connaît pas encore : x, z, angle. Leur sol n'est pas aplani, ils suivent le terrain ; la base est la hauteur du sol au milieu.
NEUFS = dict(marche=(7.6, 14.2, .10), taniere=(-4.7, -12.8, .05), scene=(-8.2, 1.2, -.25), four=(-12.8, 1.6, .10), moulin=(4.8, 30.4, .0), arbre=(2.4, 6.4, .0))
def ou_base(site): return (NEUFS[site], float(W.hauteur(*NEUFS[site][:2]))) if site in NEUFS else (W.SITES[site], W.base(site))


class place(local):
    """Comme local() du village, pour un bâtiment sans site."""
    def __enter__(s):
        s.i = len(s.m.V); (a, c, t), s.b = ou_base(s.nom); ca, sa = math.cos(t), math.sin(t); s.f = lambda x, z: (a + x * ca + z * sa, c - x * sa + z * ca)
        W.lieu.hauteur = lambda x, z: W.hauteur(*s.f(np.asarray(x, float), np.asarray(z, float))) - s.b; return s
    def __exit__(s, *_):
        W.lieu.hauteur = W.hauteur
        for k in range(s.i, len(s.m.V)): x, y, z = s.m.V[k]; X, Z = s.f(x, z); s.m.V[k] = [X, y + s.b, Z]


def gravats(m, g, x, z, r, n, te=VIEILLE, t=(.16, .38)):
    """Des pierres tombées, en tas : les grosses au milieu."""
    for i in range(n): a, d = g.uniform(0, 6.28), r * g.random() ** .8; k = g.uniform(*t) * (1.1 - .5 * d / r); X, Z = x + math.cos(a) * d, z + math.sin(a) * d; m.t = tuple(np.array(te) * g.uniform(.66, 1.02)); pierre(m, (X, float(W.lieu.hauteur(X, Z)) + k * .22 + max(0, .22 * r - d * .3) * g.random(), Z), (k, k * .62, k * .78), g, 1, .18, .08, 'mur', rot([g.uniform(-.4, .4), 1, g.uniform(-.4, .4)], a))


def bris(m, g, x, z, r, n, te, l=(.5, 1.5), e=(.13, .035), haut=.30):
    """Des planches cassées, jetées les unes sur les autres : le bout éclaté en pointe, plus clair."""
    for i in range(n):
        a, d, L, w = g.uniform(0, 6.28), r * math.sqrt(g.random()), g.uniform(*l), g.uniform(0, 5); X, Z = x + math.cos(a) * d, z + math.sin(a) * d; b = g.uniform(0, 6.28); u = np.array([math.cos(b), 0, math.sin(b)]); v = np.array([-u[2], 0, u[0]]) * e[0] * g.uniform(.7, 1.3); p = lambda s: np.array([X, 0, Z]) + u * s; y = lambda q: float(W.lieu.hauteur(q[0], q[2])); h0, h1 = g.uniform(.03, .10), g.uniform(.03, haut)
        A, B = p(-L / 2), p(L / 2); A[1], B[1] = y(A) + h0, y(B) + h1; t = tuple(np.array(te) * g.uniform(.66, 1.14)); m.t = t; k = B + u * w * .02 + v * g.uniform(-.6, .6) + u * g.uniform(.12, .34); E = np.array([0, e[1], 0]); V = [A - v, A + v, B + v, k, B - v]; V = V + [q_ - E for q_ in V[:2]] + [V[4] - E]; b0 = len(m.V); uv = [(0, w), (0, w + .26), (L, w + .26), (L + .3, w + .13), (L, w)]
        nappe(m, V, [[0, 1, 2, 3, 4], [5, 7, 4, 0]], 'bois', [uv, [(0, w), (L, w), (L, w + .05), (0, w + .05)]]); m.T[b0 + 3] = tuple(np.array(t) * 1.7)


def lambris(m, g, P4, n, te=(.60, .48, .36), haut=None):
    """Des planches sur l'envers d'un mur ou d'un toit ouvert. P4 : bas gauche, bas droite, haut droite, haut gauche ; haut(u) : la part de hauteur de chacune."""
    a, b, c, d = (np.array(p, float) for p in P4)
    for i in range(n): u, v = i / n + .006, (i + 1) / n - .006; h0, h1 = (haut(u), haut(v)) if haut else (1, 1); w = g.uniform(0, 5); p, q = a + (b - a) * u, a + (b - a) * v; r, s = b * v + a * (1 - v), d * (1 - u) + c * u; t = d * (1 - v) + c * v; H = np.linalg.norm(d - a); L = np.linalg.norm(b - a) / n; m.t = tuple(np.array(te) * g.uniform(.66, 1.14)); nappe(m, [p, q, q + (t - q) * h1, p + (s - p) * h0], [[0, 1, 2, 3]], 'bois', [[(0, w), (0, w + L), (H * h1, w + L), (H * h0, w)]])


def eclaboussure(m, g, x, z, r, n, te=(1.0, .96, .88)):
    """Un enduit qui s'est brisé en tombant : quelques plaques irrégulières, puis des miettes et de la poussière autour."""
    for i in range(n):
        a, d = g.uniform(0, 6.28), r * g.random() ** .7; k = (g.uniform(.22, .48) if i < n * .3 else g.uniform(.05, .13)) ; X, Z = x + math.cos(a) * d, z + math.sin(a) * d; c = g.integers(4, 7) if i < n * .3 else 3; B = np.sort(g.uniform(0, 6.28, c)) if c == 3 else (np.arange(c) + g.uniform(-.3, .3, c)) / c * 6.28; pente_ = g.uniform(-.22, .22, 2); y = float(W.lieu.hauteur(X, Z)) + .05 + .10 * g.random() * (i < n * .3)
        m.t = tuple(np.array(te) * g.uniform(.56, .92)); nappe(m, [(X + math.cos(b) * k * q, y + (math.cos(b) * pente_[0] + math.sin(b) * pente_[1]) * k, Z + math.sin(b) * k * q) for b, q in zip(B, g.uniform(.7, 1.25, c))], [list(range(c))[::-1]], 'toile')


def poutre(m, g, a, b, e=.14, te=(.56, .44, .34), bout=.45):
    """Une poutre rompue : le bout b éclaté en trois échardes claires."""
    a, b = np.array(a, float), np.array(b, float); u = (b - a) / np.linalg.norm(b - a); m.t = te; planche(m, a, b, e, e, g); s = np.cross(u, (0, 1, 0) if abs(u[1]) < .9 else (1, 0, 0)); s /= np.linalg.norm(s); h = np.cross(s, u); m.t = tuple(np.array(te) * 1.9)
    for i in range(3): o = s * e * (i - 1) * .33; k = b + o * 1.2 + u * bout * g.uniform(.4, 1) + h * e * g.uniform(-.4, .4); nappe(m, [b + o - s * e * .18 - h * e * .4, b + o + s * e * .18 + h * e * .4, k], [[0, 1, 2]], 'bois', [[(0, 0), (0, .1), (.4, .05)]])


def botte(m, g, x, z, r, n, te=(.84, .76, .66), y=0.):
    """De la paille tombée, par brassées plates et ébouriffées."""
    for i in range(n):
        a, d = g.uniform(0, 6.28), r * math.sqrt(g.random()); X, Z = x + math.cos(a) * d, z + math.sin(a) * d; b, l, w = g.uniform(0, 6.28), g.uniform(.35, .8), g.uniform(.16, .34); u, v = np.array([math.cos(b), 0, math.sin(b)]), np.array([-math.sin(b), 0, math.cos(b)]); h = max(y, float(W.lieu.hauteur(X, Z))) + g.uniform(.03, .22) * (1.2 - d / r); c = np.array([X, h, Z]); k = g.uniform(0, 5); m.t = tuple(np.array(te) * g.uniform(.62, 1.1))
        nappe(m, [c - u * l * .5 - v * w * .3 - [0, .05, 0], c - u * l * .3 + v * w, c + [0, .06, 0], c + u * l * .6 + v * w * .5 - [0, .06, 0], c + u * l * .5 - v * w * .7 - [0, .05, 0]], [[1, 2, 0], [3, 2, 1], [3, 4, 2], [2, 4, 0]], 'chaume', [[(k + q[0], q[1]) for q in t] for t in (((.3, .1), (.1, .4), (0, 0)), ((.2, .9), (.1, .4), (.3, .1)), ((.2, .9), (0, .9), (.1, .4)), ((.1, .4), (0, .9), (0, 0)))])


def monde(site, x, y, z):
    if site not in NEUFS and site not in W.SITES: return [round(float(v), 2) for v in (x, y, z)]      # les remparts : dessinés dans le monde
    (a, c, t), b = ou_base(site); ca, sa = math.cos(t), math.sin(t); return [round(float(v), 2) for v in (a + x * ca + z * sa, y + b, c - x * sa + z * ca)]
def trous(site, T): return {n: (*monde(site, *t[:3]), t[3]) for n, t in T.items()}


def par_blocs(m, f0, ordre, sol=None, pas=1.1, rang=.5):
    """Une maçonnerie (les faces depuis f0) se pose par paquets de pierres, du bas vers le haut, au lieu d'un seul coup. ordre(h) règle m.o ; h : la hauteur au-dessus du sol."""
    for i in range(f0, len(m.F)):
        q = np.array([m.V[k] for k in m.F[i]]); x, y, z = q.mean(0); h = y - (sol(x, z) if sol else 0); a, b = math.floor((x + z * .7) / pas), math.floor(h / rang); d = math.sin(a * 12.9898 + b * 78.233) * 43758.5; ordre(max(0, (b + .8 * (d - math.floor(d))) * rang)); n = len(m.V)
        for k in list(m.F[i]): m.V.append(m.V[k]); m.T.append(m.T[k]); m.O.append(m.o)
        m.F[i] = type(m.F[i])(range(n, len(m.V)))


def pieu(m, x, z, h, r, g, te=(.86, .74, .60), y=None):
    """Un pieu fendu à la hache : le bois gris, la pointe claire. h : la hauteur de la pointe."""
    y = float(W.lieu.hauteur(x, z)) if y is None else y; n = 4 if LOIN[0] else 5; a0 = g.uniform(0, 6.3); dx, dz = g.uniform(-.05, .05, 2); t = r * g.uniform(2.2, 3.2); u0, v0 = g.uniform(0, 5, 2); K = tuple(np.array(te) * g.uniform(.74, 1.14)); C = [(math.cos(a0 + i / n * 6.2832), math.sin(a0 + i / n * 6.2832)) for i in range(n)]
    B = [(x + c * r, y - .25, z + s * r) for c, s in C]; H = [(x + dx + c * r * .94, y + h - t, z + dz + s * r * .94) for c, s in C]; m.t = K; m.ajoute(B + H, [[i, n + i, n + (i + 1) % n, (i + 1) % n] for i in range(n)], [[(u0, v0 + i * .12), (u0 + h * .5, v0 + i * .12), (u0 + h * .5, v0 + i * .12 + .12), (u0, v0 + i * .12 + .12)] for i in range(n)], 'ecorce')
    p = (x + dx + g.uniform(-.02, .02), y + h, z + dz + g.uniform(-.02, .02)); m.t = tuple(np.array([1.20, 1.0, .76]) * g.uniform(.85, 1.1)); m.ajoute(H + [p], [[i, n, (i + 1) % n] for i in range(n)], [[(u0, v0), (u0 + t, v0 + .05), (u0, v0 + .1)] for i in range(n)], 'bois')


def fabriquer(nom, site, niveaux, dessiner, trou=None, degats=None):
    """Chaque niveau, de près puis de loin. site : un nom de SITES, sinon on dessine directement dans le monde. trou : le même partout, ou un par niveau."""
    P.monte = (0, 0); W.MAT = DG.Matieres(W.MAT)
    for n in niveaux:
        for LOIN[0] in (0, 1):
            m, g = P(), np.random.default_rng(31); m.nappes = set()
            with place(m, site) if site in NEUFS else local(m, site) if site in W.SITES else contextlib.nullcontext(): dessiner(m, g, n)
            r = ecrire('%s-%d' % (nom, n), site, m, trou.get(n) if isinstance(trou, dict) else trou, '-loin' if LOIN[0] else '', degats and degats[0].get(n))
            if degats and n in degats[0] and not LOIN[0]: casser(nom, site, n, *r, *degats[1:])
    LOIN[0] = 0


def pose(site):
    """Du monde vers le repère du site."""
    if site not in NEUFS and site not in W.SITES: return lambda p: (p[0], p[1], p[2])
    (a, c, t), b = ou_base(site); ca, sa = math.cos(t), math.sin(t); return lambda p: ((p[0] - a) * ca - (p[2] - c) * sa, p[1] - b, (p[0] - a) * sa + (p[2] - c) * ca)


def casser(nom, site, n, sain, classe, ecrites, debris, eclats):
    """Le second fichier d'un niveau : ce que la casse découvre, ce qui est tombé, les morceaux qui volent."""
    from mathutils import Vector; from mathutils.bvhtree import BVHTree
    V = np.asarray(sain.V, float); C = [V[f].mean(0) for f in sain.F]; D = [Vector(d) for d in YEUX]; g = np.random.default_rng(77 + n); f_ = os.path.join(W.T, 'batiments'); base = '%s-%d' % (nom, n)
    def vues(etat):                                                                # les faces absentes du fichier sain que l'on voit quand les pièces de cet état sont parties
        reste = [i for i in range(len(sain.F)) if not 0 < classe[i] <= etat]; A = BVHTree.FromPolygons([tuple(v) for v in V], [sain.F[i] for i in reste]); r = set()
        for i in reste:
            if i in ecrites: continue
            q = V[sain.F[i]]; w = np.cross(q[1] - q[0], q[-1] - q[0]); w = w / (np.linalg.norm(w) + 1e-9)
            for p_ in [C[i]] + [C[i] * .25 + v * .75 for v in q]:
                if any(A.ray_cast(Vector(p_ + w * (.012 if w @ d > 0 else -.012)) + d * .004, d, 40)[0] is None for d in D if abs(w @ d) > .04): r.add(i); break
        return r
    V1, V2 = vues(1), vues(2); m = P(); m.nappes = set(); d = DG.Casse(m, sain, classe, site)
    # les faces découvertes : si un mur entier cachait ses dos, on les prend seulement près d'une brèche
    near = [np.array([sain.C[i] for i in range(len(sain.F)) if 0 < classe[i] <= e] or [(0, 99, 0)]) for e in (1, 2)]
    with place(m, site) if site in NEUFS else local(m, site) if site in W.SITES else contextlib.nullcontext():
        for i in sorted(V1 | V2):
            c = 4 if i in V1 and i in V2 else 3 if i in V1 else 5
            loin = lambda e: np.linalg.norm(near[e] - sain.C[i], axis=1).min()
            if c == 4 and loin(0) > 2.8: c = 5                                     # visible par le petit trou, mais de trop loin : seulement quand tout est ouvert
            if loin(0 if c < 5 else 1) > (2.8 if c < 5 else 3.2): continue
            f = sain.F[i]; d.etat(c); b = len(m.V); m.V += sain.L[f].tolist(); m.T += [sain.T[k] for k in f]; m.O += [0.] * len(f); m.F.append(list(range(b, b + len(f)))); m.m.append(sain.m[i]); m.lisse.append(sain.lisse[i]); m.U.append(sain.U[i]); m.n += 1; m.G.append(m.n)
        d.fin(); dec = len(m.F); [(DG.levres(d, sain, classe, g, pierre, e), DG.franges(d, sain, classe, g, nappe, e), DG.lambeaux(d, sain, classe, g, nappe, e)) for e in (1, 2)]; d.fin(); debris(d, m, g, n); d.fin()
    m.U = [[tuple(np.array(q) - np.round(np.mean(u, 0))) for q in u] for u in m.U]
    # une poutre cassée dont le mur est parti, une brique en l'air : on ne les garde pas
    n0 = len(m.F); K_ = np.array(d.K); air = np.zeros(n0, bool)
    for e in (1, 2):
        S_ = [i for i in range(len(sain.F)) if not 0 < classe[i] <= e]; A_ = [i for i in range(n0) if K_[i] == 4 or K_[i] == (3 if e == 1 else 5)]; q = DG.flottants([*sain.V, *m.V], [sain.F[i] for i in S_] + [[v + len(sain.V) for v in m.F[i]] for i in A_], W.hauteur)[len(S_):]
        for i, f in zip(A_, q):
            if f and K_[i] == 4 and not air[i]: K_[i] = 5 if e == 1 else 3             # posée à un état, en l'air à l'autre
            elif f: air[i] = True
    garde = [i for i in range(n0) if not air[i]]; m.nappes = {k for k, i in enumerate(garde) if i in m.nappes}; m.F, m.G, m.U, m.m, m.lisse = ([L[i] for i in garde] for L in (m.F, m.G, m.U, m.m, m.lisse)); d.K = [int(K_[i]) for i in garde]; dec = sum(i < dec for i in garde); print(base, 'en l’air, retiré', n0 - len(garde), 'faces')
    # l'ombre des creux : le bâtiment ravagé, et ce qui est tombé
    reste = copy.copy(sain); reste.F = [f for f, k in zip(sain.F, classe) if k == 0]; brut = W.occlusion([W.sol(), reste, m]); ao = lambda Pn, Nn: np.maximum(brut(Pn, Nn), .38); DG.marquer(m, d.K); W.ecrire(site + '-%d' % n, m, ao); os.replace(os.path.join(W.T, site + '-%d.glb' % n), os.path.join(f_, base + '-degats.glb')); print(base, 'découvert', dec, 'faces, tombé', len(m.F) - dec)      # .38 : une pierre prise dans une autre devenait toute noire
    for q in [q for q in os.listdir(f_) if q.startswith(base + '-eclat')]: os.remove(os.path.join(f_, q))
    table = []; pris = set(); G = {}
    for i, k in enumerate(sain.G): G.setdefault((k, i) if sain.m[i] in ('mur', 'roche', 'chaume') else k, []).append(i)
    for r, (etat, ou, combien, *k_) in enumerate(eclats.get(n, ())):                    # un morceau : les pièces parties les plus proches d'un point, ensemble
        pierres = combien < 0; L = [] if pierres else sorted((k for k in G if k not in pris and classe[G[k][0]] == etat and len(G[k]) < 40 and np.linalg.norm(np.ptp(V[[v for i in G[k] for v in sain.F[i]]], 0)) < 3.5 and sain.m[G[k][0]] not in ('mur', 'roche', 'toile')), key=lambda k: np.linalg.norm(sain.C[G[k]].mean(0) - ou))[:combien]; pris |= set(L); e = P(); e.nappes = set()
        for i in range(-combien if pierres else 0): e.t = tuple(np.array(NEUVE) * g.uniform(.7, 1.05)); pierre(e, np.array(monde(site, *ou)) + g.uniform(-.44, .44, 3) * (i > 0) * (k_ or [1])[0], g.uniform((.20, .15, .18), (.38, .25, .30)) * (k_ or [1])[0], g, 1, .18, .08, 'mur', rot([0, 1, 0], g.uniform(0, 3)))        # un nombre négatif : des pierres entières, un mur n'en a que la peau ; un quatrième nombre : leur taille
        for i in [i for k in L for i in G[k]]: f = sain.F[i]; b = len(e.V); e.V += V[f].tolist(); e.T += [sain.T[k] for k in f]; e.O += [0.] * len(f); e.F.append(list(range(b, b + len(f)))); e.m.append(sain.m[i]); e.lisse.append(False); u = sain.U[i]; e.U.append([tuple(np.array(q) - np.round(np.mean(u, 0))) for q in u]); e.n += 1; e.G.append(e.n)
        # par terre, devant : à plat, tourné au hasard ; eclats.mjs garde d'où il part et où il est
        if not e.V: print('PAS DE MORCEAU', nom, n, r + 1); continue
        Q = np.array(e.V); c = (Q.min(0) + Q.max(0)) / 2; l = pose(site)(c); a_ = g.uniform(-.8, .8); R = np.asarray(rot([0, 1, 0], a_)) @ (np.eye(3) if pierres else a_plat(Q)); Q = (Q - c) @ R.T; X, Z = l[0] + (-.9, .8, -.2, .5, 1.3)[r], min(l[2], -2.6) - (1.0, 1.5, 2.3, 1.2, 1.9)[r]
        fin = np.array(monde(site, X, 0, Z)); fin[1] = float(W.hauteur(fin[0], fin[2])) - Q[:, 1].min() - .03; e.V = (Q + fin).tolist(); table.append(dict(piece=r + 1, de=[round(float(v), 2) for v in c], vers=[round(float(v), 2) for v in fin], etat=etat)); DG.marquer(e, [4 if etat == 1 else 5] * len(e.F))
        W.ecrire(site + '-%d' % n, e, W.occlusion([W.sol(), e])); os.replace(os.path.join(W.T, site + '-%d.glb' % n), os.path.join(f_, '%s-eclat-%d.glb' % (base, r + 1)))
    DG.ranger(ICI, nom, n, table)


def a_plat(Q):
    """La rotation qui couche un pan : son plan moyen devient le sol, à quelques degrés près."""
    n = np.linalg.svd(Q - Q.mean(0))[2][2]; n = n if n[1] > 0 else -n; x = np.cross(n, (0, 0, 1)); x /= np.linalg.norm(x); return np.asarray(rot([1, 0, .4], .13)) @ np.array([x, n, np.cross(x, n)])
