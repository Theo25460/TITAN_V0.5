"""Les matières propres au village, dessinées par le calcul (aucune image du commerce, aucune IA) : chaume, toile, feuillage, feuilles tombées.
usage : matieres.py      écrit atelier/matieres/*.png"""
import math, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import gaussian_filter
ICI = os.path.dirname(os.path.abspath(__file__)); D = os.path.join(ICI, 'matieres'); os.makedirs(D, exist_ok=True)
sauve = lambda n, a: Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(os.path.join(D, n + '.png'), optimize=True)


def bruit(n, s, g):
    a = gaussian_filter(g.normal(size=(n, n)), s, mode='wrap'); return a / (a.std() + 1e-9)


def chaume(n=512):
    """Des brins couchés le long de v, en rangs qui se recouvrent."""
    g = np.random.default_rng(3); k = 3; N = n * k; im = Image.new('L', (N, N), 60); dr = ImageDraw.Draw(im); rangs = 5
    for r in range(rangs, -2, -1):                                                 # du bas vers le haut : le rang du dessus couvre
        y1 = (r + 1) * N / rangs
        for _ in range(1500):
            x = g.uniform(0, N); l = N / rangs * g.uniform(1.05, 1.5); y = y1 + g.normal(0, 46); dx = g.normal(0, 14); c = int(np.clip(g.normal(150, 34), 60, 240)); w = int(g.integers(3, 7))
            for ox in (-N, 0, N):
                for oy in (-N, 0, N):
                    if -30 < x + ox < N + 30 and y + oy > -10 and y - l + oy < N + 10: dr.line([(x + ox, y + oy), (x + ox + dx, y - l + oy)], fill=c, width=w)
    a = np.asarray(im.resize((n, n), Image.LANCZOS), float) / 255; v = np.arange(n)[:, None] / n * rangs % 1; a = a * (.80 + .24 * v)
    t = bruit(n, 30, g) * .06 + bruit(n, 6, g) * .03; b = a[..., None] * np.array([.98, .84, .58]) * (1.0 + t[..., None] * np.array([1, .8, .5])); m = np.clip(bruit(n, 22, g) - .9, 0, 1)[..., None]
    sauve('chaume', np.dstack([b * (1 - .35 * m) + m * .35 * np.array([.34, .40, .16]) * a[..., None] * 1.6, a]))


def toile(n=256):
    g = np.random.default_rng(5); y, x = np.mgrid[0:n, 0:n]; f = 2 * np.pi / 4
    a = .80 + .05 * np.sin(x * f) * np.sin(y * f) + .035 * bruit(n, 1, g) * .5 + .05 * bruit(n, 26, g) + .03 * gaussian_filter(g.normal(size=(n, n)), (0.6, 14), mode='wrap') * 6 * .3
    sauve('toile', np.dstack([a, a * .985, a * .955, a]))


def feuille(dr, x, y, L, a, c, c2, large=.36):
    """Une feuille simple : deux arcs et sa nervure."""
    ca, sa = math.cos(a), math.sin(a); P = []
    for t in np.linspace(0, 1, 9): P.append((t * L, math.sin(math.pi * t ** .8) * L * large))
    Q = P + [(p[0], -p[1]) for p in P[::-1]]; R = [(x + p * ca - q * sa, y + p * sa + q * ca) for p, q in Q]; dr.polygon(R, fill=c); R2 = [(x + p * ca - q * sa, y + p * sa + q * ca) for p, q in P + [(P[-1][0], 0), (0, 0)]]
    dr.polygon(R2, fill=c2); dr.line([(x, y), (x + L * ca, y + L * sa)], fill=tuple(int(v * .7) for v in c[:3]) + (255,), width=max(1, int(L * .05)))


def feuillage(n=512):
    """Deux bouquets de feuilles en gris clair : l'arbre donne la couleur. Le fond d'un bouquet est sombre, son dessus clair."""
    k = 3; im = np.zeros((n, n * 2, 4))
    for q in range(2):
        g = np.random.default_rng(11 + q); N = n * k; o = Image.new('RGBA', (N, N), (175, 168, 158, 0)); dr = ImageDraw.Draw(o)
        for _ in range(7):
            a = g.uniform(0, 6.3); r = N * .36; dr.line([(N / 2, N / 2), (N / 2 + math.cos(a) * r, N / 2 + math.sin(a) * r)], fill=(70, 55, 45, 255), width=9)
        nb = 900
        for i in range(nb):
            t = i / nb; r = N * .46 * g.random() ** .72 * (1.02 - .22 * t); a = g.uniform(0, 6.3); x, y = N / 2 + r * math.cos(a), N / 2 + r * math.sin(a); L = N * g.uniform(.040, .064); d = a + g.normal(0, .9)
            v = .60 + .38 * t ** .8 + g.normal(0, .07); h = g.normal(0, .06); c = np.clip(np.array([v * (1 + h), v, v * (1 - h)]), .1, 1) * 255; x -= math.cos(d) * L * .5; y -= math.sin(d) * L * .5
            feuille(dr, x, y, L, d, tuple(int(e) for e in c) + (255,), tuple(int(e * .86) for e in c) + (255,), .30 if q else .40)
        im[:, q * n:(q + 1) * n] = np.asarray(o.resize((n, n), Image.LANCZOS), float) / 255
    sauve('feuillage', im)


def tombees(n=512):
    """Des feuilles sur le sol : la même matière partout, le sol dit où elles sont."""
    g = np.random.default_rng(23); k = 3; N = n * k; o = Image.new('RGBA', (N, N), (150, 90, 40, 0)); dr = ImageDraw.Draw(o); P = [(232, 142, 40), (214, 96, 34), (240, 180, 62), (178, 66, 32), (196, 142, 74), (150, 98, 54)]
    for _ in range(520):
        x, y, L, a = g.uniform(0, N), g.uniform(0, N), N * g.uniform(.026, .046), g.uniform(0, 6.3); c = np.array(P[g.integers(len(P))]) * g.uniform(.7, 1.05)
        for ox in (-N, 0, N):
            for oy in (-N, 0, N):
                if -99 < x + ox < N + 99 and -99 < y + oy < N + 99: feuille(dr, x + ox, y + oy, L, a, tuple(int(min(255, e)) for e in c) + (255,), tuple(int(min(255, e * .84)) for e in c) + (255,), .40)
    sauve('tombees', np.asarray(o.resize((n, n), Image.LANCZOS), float) / 255)


def sapin(l=512, h=256):
    """Une branche de sapin, dense : un axe, des rameaux de chaque côté, des aiguilles partout ; les bouts sont clairs."""
    g = np.random.default_rng(41); k = 3; L, H = l * k, h * k; o = Image.new('RGBA', (L, H), (66, 104, 50, 0)); dr = ImageDraw.Draw(o)
    def aiguilles(x0, y0, x1, y1, n, la, v):
        dx, dy = x1 - x0, y1 - y0; d = math.hypot(dx, dy); a = math.atan2(dy, dx)
        for i in range(n):
            t = i / n; s = g.choice([-1, 1]); b = a + s * g.uniform(.45, .85); q = la * g.uniform(.7, 1.1) * (1 - .45 * t); c = v * (.62 + .55 * t) * g.uniform(.85, 1.15); x, y = x0 + dx * t, y0 + dy * t
            dr.line([(x, y), (x + math.cos(b) * q, y + math.sin(b) * q)], fill=(int(min(255, 92 * c)), int(min(255, 148 * c)), int(min(255, 74 * c)), 255), width=5)
    axe = lambda t: (L * (.01 + .95 * t), H * (.5 + .03 * math.sin(t * 5)))
    for i in range(34):
        t = (i + .5) / 34; x, y = axe(t); s = -1 if i % 2 else 1; q = H * .50 * (1 - t) ** .55 * (.35 + .65 * min(1, t * 5)) * g.uniform(.85, 1.05); a = s * g.uniform(.72, .95); x1, y1 = x + math.cos(a) * q, y + math.sin(a) * q; dr.line([(x, y), (x1, y1)], fill=(70, 62, 40, 255), width=5); aiguilles(x, y, x1, y1, int(60 + q * .34), H * .085, .95)
        for w in (.35, .62): u, v_ = x + (x1 - x) * w, y + (y1 - y) * w; r = q * (.42 - .2 * w); b = a * .35; aiguilles(u, v_, u + math.cos(b) * r, v_ + math.sin(b) * r, int(26 + r * .3), H * .07, 1.05)
    dr.line([axe(t) for t in np.linspace(0, 1, 20)], fill=(84, 66, 44, 255), width=9); aiguilles(*axe(0.02), *axe(1), 330, H * .085, 1.0); sauve('sapin', np.asarray(o.resize((l, h), Image.LANCZOS), float) / 255)


chaume(); toile(); feuillage(); tombees(); sapin()
