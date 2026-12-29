"""L'herbe du village vue de haut, ses touffes et les feuillages des arbres. Tout est dessiné par le calcul, brin par brin (aucune image du commerce, aucune IA).
usage : matieres_sol.py [gazon] [touffes] [houppier] [sapin]      écrit atelier/matieres/*.png ; puis node emballer.mjs images"""
import math, os, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter
ICI = os.path.dirname(os.path.abspath(__file__)); D = os.path.join(ICI, 'matieres'); os.makedirs(D, exist_ok=True)
SOLEIL = np.array([-.70, -.40]) / math.hypot(.70, .40)                             # d'où vient le soleil, dans le plan du sol (x, z) : la matière est posée sans tourner


def sauve(n, a): Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(os.path.join(D, n + '.png'), optimize=True)


def brin(P, l0):
    """Le contour d'un brin qui suit les points P et finit en pointe."""
    P = np.asarray(P); d = np.gradient(P, axis=0); d /= np.linalg.norm(d, axis=1, keepdims=True) + 1e-9; n = np.stack([-d[:, 1], d[:, 0]], 1); w = l0 * (1 - np.linspace(0, 1, len(P)) ** 2.2)[:, None] / 2
    return P + n * w, P - n * w


def onde(n, s, g):
    """Un bruit doux qui se répète, écart type 1."""
    a = gaussian_filter(g.normal(size=(n, n)), s, mode='wrap'); return (a - a.mean()) / a.std()


def gazon(n=1024, metres=3.0):
    """Une prairie rase vue du ciel : des brins couchés par le vent, plus hauts par paquets. Couleur neutre (le pré donne la teinte), hauteur dans l'alpha."""
    g = np.random.default_rng(12); k = 2; N = n * k; m = N / metres; C = Image.new('RGB', (N, N), (46, 49, 36)); H = Image.new('L', (N, N), 12); dc, dh = ImageDraw.Draw(C), ImageDraw.Draw(H); q_ = 256; e = lambda s: onde(q_, s * q_ / metres, g)
    sens = 1.1 * e(.30) + .55 * e(.10); mottes = np.clip(.5 + .24 * e(.055) + .20 * e(.13), 0, 1); jaune = np.clip(.10 + .11 * e(.22), 0, .5); ici = lambda A, x, y: A[int(y / N * q_) % q_, int(x / N * q_) % q_]
    def pose(x, y, a, L, l, v, te, h0, h1, plis=4):
        t = np.linspace(0, 1, plis + 1); A = a + g.normal(0, .55) * t; P = np.stack([np.cumsum(np.cos(A)), np.sin(A).cumsum()], 1) * L / plis; P -= P[0]; G, R = brin(P, l); cote = math.cos(a) * SOLEIL[0] + math.sin(a) * SOLEIL[1]
        for ox in (-N, 0, N):
            for oy in (-N, 0, N):
                X, Y = x + ox, y + oy
                if not (-L - 9 < X < N + L + 9 and -L - 9 < Y < N + L + 9): continue
                for i in range(plis):
                    u = (i + .7) / plis; q = [(X + p[0], Y + p[1]) for p in (G[i], G[i + 1], R[i + 1], R[i])]; b = v * (.50 + .62 * u ** .8) * (1 + .15 * cote); dc.polygon(q, fill=tuple(int(min(255, max(0, 255 * b * w))) for w in te)); dh.polygon(q, fill=int(255 * min(1, h0 + (h1 - h0) * u)))
    nb = 46000; X, Y = g.uniform(0, N, nb), g.uniform(0, N, nb); M_ = np.array([ici(mottes, x, y) for x, y in zip(X, Y)]); rang = M_ * .75 + np.linspace(0, 1, nb)[g.permutation(nb)] * .62
    for i in np.argsort(rang):
        x, y, o = X[i], Y[i], M_[i]; h = rang[i] / 1.37; s = g.random() < ici(jaune, x, y); jv = g.normal(0, .06) + .5 * (ici(jaune, x, y) - .1); te = (1.22, 1.02, .70) if s else (.96 * (1 + jv), 1.02, .84 * (1 - jv)); pose(x, y, ici(sens, x, y) * 1.2 + g.normal(0, .85) + (3.14 if g.random() < .22 else 0), m * g.uniform(.045, .085) * (.75 + .65 * o), m * g.uniform(.0045, .0072), (.27 + .40 * h) * g.uniform(.86, 1.14), te, h * .55, h * .95 + .08)
    for _ in range(260): x, y = g.uniform(0, N, 2); pose(x, y, ici(sens, x, y) * 1.2 + g.normal(0, 1), m * g.uniform(.07, .13), m * .0045, g.uniform(.62, .78), (1.15, 1.03, .78), .6, 1, 5)
    a = np.asarray(C.resize((n, n), Image.LANCZOS), float) / 255; h = np.asarray(H.resize((n, n), Image.LANCZOS), float) / 255; fl = lambda s: gaussian_filter(h, s, mode='wrap'); creux = np.clip(1 + .75 * (h - fl(4)) + 1.0 * (h - fl(14)) + .9 * (fl(6) - fl(40)), .40, 1.45)
    a = a * creux[..., None]; loin = np.stack([gaussian_filter(a[..., i], 70, mode='wrap') for i in range(3)], -1); a = a * (a.mean((0, 1)) / loin) ** .8; a *= .40 / a.mean(); h = np.clip((h - .10) / .78, 0, 1); sauve('gazon', np.dstack([a, h])); print('gazon', a.mean((0, 1)).round(3), h.mean().round(3), a.std().round(3))


def touffes(l=256, h=256):
    """Quatre touffes vues de côté : deux basses et larges, une haute, une sèche avec ses épis. Couleur neutre, pied sombre."""
    k = 4; im = np.zeros((h, l * 4, 4))
    for q, (nb, haut, large, epis) in enumerate(((105, .70, .50, 0), (90, .62, .50, 3), (125, .95, .38, 0), (85, .97, .32, 9))):
        g = np.random.default_rng(60 + q); W, H = l * k, h * k; o = Image.new('RGBA', (W, H), (122, 122, 108, 0)); dr = ImageDraw.Draw(o)
        for i in range(nb + epis):
            t = i / nb; x0 = W * (.5 + large * .52 * g.normal(0, .55) * (1 - .25 * t)); x0 = W * .5 + (x0 - W * .5 if abs(x0 - W * .5) < W * .36 else g.normal(0, W * .12)); e = (x0 / W - .5) * 2; pen = e * g.uniform(.55, 1.25) + g.normal(0, .34); L = H * haut * g.uniform(.45, 1.0) * (1.05 - .35 * t) * (1 - .45 * abs(e) ** 1.5); ep = i >= nb
            if ep: L = H * haut * g.uniform(.80, 1.0); pen *= .5
            s = np.linspace(0, 1, 8); P = np.stack([x0 + pen * L * .62 * s ** 1.9, H - 2 - L * (s - .16 * abs(pen) * s ** 2.4)], 1); P[:, 0] = np.clip(P[:, 0], 6, W - 6); G, R = brin(P, k * g.uniform(2.1, 3.7) * (.55 if ep else 1)); v = g.uniform(.32, .78) * (.78 + .34 * t); te = np.array([.97, 1.02, .90]) * (1 + g.normal(0, .035, 3)) if g.random() > (.14 if not epis else .30) and not ep else np.array([1.20, 1.03, .76])
            for j in range(7): u = (j + .6) / 7; b = v * (.30 + .88 * u ** .75); dr.polygon([tuple(p) for p in (G[j], G[j + 1], R[j + 1], R[j])], fill=tuple(int(min(255, 255 * b * c)) for c in te) + (255,))
            if ep:
                for w in np.linspace(.74, 1, 9): p = P[0] * 0 + [np.interp(w, s, P[:, 0]), np.interp(w, s, P[:, 1])]; r = k * 2.7 * (1.25 - abs(w - .86) * 4); sx = g.normal(0, k * 1.1); dr.ellipse((p[0] + sx - r * .7, p[1] - r * 1.7, p[0] + sx + r * .7, p[1] + r * 1.7), fill=tuple(int(c * g.uniform(.94, 1.06)) for c in (178, 164, 128)) + (255,))
        im[:, q * l:(q + 1) * l] = np.asarray(o.resize((l, h), Image.LANCZOS), float) / 255
    sauve('touffes', im)


def feuille(dr, x, y, L, a, c, large):
    """Une feuille : deux moitiés, l'une au soleil, l'autre non."""
    ca, sa = math.cos(a), math.sin(a); T_ = np.linspace(0, 1, 7); E = np.sin(np.pi * T_ ** .82) * L * large; w = lambda p, q: (x + p * ca - q * sa, y + p * sa + q * ca); haut = -ca > 0
    for s in (-1, 1): dr.polygon([w(t * L, s * e) for t, e in zip(T_, E)] + [w(L, 0), w(0, 0)], fill=tuple(int(max(0, min(255, v * (1.07 if (s > 0) == haut else .86)))) for v in c) + (255,))


def houppier(n=512):
    """Deux bouquets d'arbre : des rameaux qui partent du milieu, des feuilles rangées dessus, des trous et un bord irrégulier. Gris clair : l'arbre donne la couleur."""
    k = 3; im = np.zeros((n, n * 2, 4))
    for q in range(2):
        g = np.random.default_rng(83 + q); N = n * k; o = Image.new('RGBA', (N, N), (132, 128, 120, 0)); dr = ImageDraw.Draw(o); F = []; nb = 19
        for i in range(nb):                                                        # les rameaux
            a = i / nb * 6.283 + g.normal(0, .16); L = N * g.uniform(.31, .465); x, y = N / 2, N / 2; P = [(x, y)]
            for s in range(9): a += g.normal(0, .15); x += math.cos(a) * L / 9; y += math.sin(a) * L / 9; P.append((x, y))
            dr.line(P, fill=(64, 52, 44, 255), width=6)
            for j in range(1, 10):
                u = j / 9
                for r in range(3 + int(5 * u)):                                    # les petites tiges de côté, et leurs feuilles
                    b = a + g.choice([-1, 1]) * g.uniform(.3, 1.35); M_ = N * g.uniform(.02, .085) * (1.15 - .35 * u); px, py = P[j][0] + math.cos(b) * M_, P[j][1] + math.sin(b) * M_
                    for _ in range(4): F.append((g.random() * .7 + u * .4, px + g.normal(0, N * .010), py + g.normal(0, N * .010), N * g.uniform(.023, .037), b + g.normal(0, .75), u))
        F.sort()
        for i, (_, x, y, L, a, u) in enumerate(F):
            if math.hypot(x - N / 2, y - N / 2) > N * .485: continue
            t = i / len(F); v = (.40 + .50 * t ** 1.2 + .10 * u) * g.uniform(.86, 1.12); te = g.normal(0, .035); feuille(dr, x - math.cos(a) * L / 2, y - math.sin(a) * L / 2, L, a, (255 * v * (1 + te), 255 * v, 255 * v * (1 - te)), .34 if q else .42)
        im[:, q * n:(q + 1) * n] = np.asarray(o.resize((n, n), Image.LANCZOS), float) / 255; print('houppier', q, len(F), 'feuilles, couvert', (im[:, q * n:(q + 1) * n, 3] > .5).mean().round(2))
    sauve('houppier', im)


def sapin(l=512, h=256):
    """Une branche de sapin vue de dessus : un axe, des rameaux de plus en plus courts vers le bout, des aiguilles une à une, des trous entre les rameaux. Gris clair : l'arbre donne la couleur."""
    k = 4; L, H = l * k, h * k; g = np.random.default_rng(41); o = Image.new('RGBA', (L, H), (126, 130, 122, 0)); dr = ImageDraw.Draw(o); R = []
    def rameau(x, y, a, lo, u, prof=0):
        n = max(4, int(lo / (L * .011))); P = [(x, y)]
        for s in range(n): a += g.normal(0, .035); x += math.cos(a) * lo / n; y += math.sin(a) * lo / n; P.append((x, y))
        R.append((prof, u, P, a))
        if prof < 2 and lo > L * .07:
            for j in range(3, n, 3 if prof else 6):
                t = j / n
                for c in (-1, 1):
                    if g.random() < .10: continue
                    m = lo * .40 * (1 - t) ** .8 if prof else H * .56 * min(1, .55 + t * 2.4) * (1 - t) ** .72
                    rameau(*P[min(n, j + (c > 0) * 2)], a + c * g.uniform(.74, .95), m * g.uniform(.78, 1.10) + L * .014, u + t * .5, prof + 1)
    rameau(L * .01, H / 2, 0, L * .93, 0)
    for prof, u, P, a in sorted(R, key=lambda r: -r[0]):
        dr.line(P, fill=(70, 58, 46, 255), width=[9, 5, 3][prof])
        for j in range(1, len(P)):
            (x0, y0), (x1, y1) = P[j - 1], P[j]; b = math.atan2(y1 - y0, x1 - x0); t = j / len(P)
            for _ in range(13):
                q = g.random(); x, y = x0 + (x1 - x0) * q, y0 + (y1 - y0) * q; c = b + g.choice([-1, 1]) * g.uniform(.35, .95); m = L * g.uniform(.010, .017) * (1 - .25 * t); v = 255 * np.clip((.34 + .34 * t + .22 * g.random() + .10 * min(u, 1)), 0, 1); te = g.normal(0, .03)
                dr.line([(x, y), (x + math.cos(c) * m, y + math.sin(c) * m)], fill=(int(min(255, v * (1 + te))), int(v), int(v * (.96 - te)), 255), width=5)
    im = np.asarray(o.resize((l, h), Image.LANCZOS), float) / 255; print('sapin', len(R), 'rameaux, couvert', (im[..., 3] > .5).mean().round(2)); sauve('sapin', im)

for f in (gazon, touffes, houppier, sapin):
    if len(sys.argv) < 2 or f.__name__ in sys.argv: f()
