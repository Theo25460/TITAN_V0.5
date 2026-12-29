"""Les choses de l'aventurier blessé, dessinées par le code : le plâtre et ses trois dessins, la béquille de Tomaz, le tabouret.

Plâtre : repère du tibia droit, en mètres : x vers la gauche de la personne, y vers l'arrière, z vers le genou, la cheville à l'origine.
Béquille : le bout à l'origine, z vers le haut, y le long de la poignée. Aucun modèle ni aucune image de l'extérieur.
"""
import math

import numpy as np

TAU = math.tau
# le long de la jambe puis du pied : devant, haut, inclinaison de la tranche (degrés), demi-largeur, demi-épaisseur
COUPES = np.array([(-.004, .315, 0, .084, .091), (-.006, .300, 0, .086, .093), (-.008, .240, 0, .082, .090), (-.007, .160, 0, .075, .083), (-.005, .095, 0, .071, .078), (-.001, .045, 15, .069, .080), (.010, -.002, 40, .067, .088),
                   (.040, -.034, 65, .066, .076), (.085, -.050, 85, .067, .059), (.125, -.055, 90, .067, .050), (.158, -.057, 90, .064, .044), (.166, -.057, 90, .060, .040)])
FOND = -.099                                                                   # la semelle du plâtre : aplatie, il a séché posé par terre


def moulage(nu=64, nv=80, relief=True):
    """Le plâtre : une suite de tranches du genou aux orteils, les bandes qui se chevauchent, les deux bords roulés. Rend points, faces, coordonnées de l'image."""
    from scipy.interpolate import PchipInterpolator
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(COUPES[:, :2], axis=0), axis=1) + .004)]
    f = PchipInterpolator(d / d[-1], COUPES)
    v = np.linspace(0, 1, nv)
    C = f(v)
    u = np.arange(nu + 1) / nu
    a = TAU * u                                                                # 0 : derrière et dessous ; un quart : à gauche ; un demi : devant et dessus
    ca, sa = np.cos(a), np.sin(a)
    P = np.zeros((nv, nu + 1, 3))
    for i, (av, h, inc, w, e) in enumerate(C):
        q = math.radians(inc)
        p = np.array([-math.cos(q), -math.sin(q)])                             # derrière, puis dessous
        s = 1.
        if relief:
            bande = (v[i] * 9.5 + .5 * u + .03 * np.sin(3 * a + 1)) % 1        # la bande tourne en montant : chaque tour recouvre un peu le précédent
            s = 1 + .020 * np.clip(bande / .9, 0, 1) - .020 * np.clip((bande - .9) / .1, 0, 1) + .006 * np.sin(5 * a + 9 * v[i]) + .004 * np.sin(11 * a - 31 * v[i])
        P[i, :, 0] = w * sa * s
        P[i, :, 1] = -(av + p[0] * e * ca * s)
        P[i, :, 2] = h + p[1] * e * ca * s
    z = P[..., 2]
    P[..., 2] = np.where(z < FOND + .012, FOND + .012 * np.exp((np.minimum(z, FOND + .012) - FOND - .012) / .012), z)
    # le bord roulé, puis l'intérieur que l'on aperçoit
    def dedans(i, n, k, l):
        c = P[i].mean(0)
        return c + (P[i] - c) * k + n * l
    R = [dedans(0, np.array([0, 0, 1.]), .93, .004), dedans(0, np.array([0, 0, 1.]), .86, -.002), dedans(0, np.array([0, 0, 1.]), .82, -.045)][::-1]
    Q = [dedans(-1, np.array([0, -1., 0]), .93, .003), dedans(-1, np.array([0, -1., 0]), .86, -.002), dedans(-1, np.array([0, -1., 0]), .80, -.030)]
    V = np.concatenate([np.array(R), P, np.array(Q)])
    vv = np.r_[0, 0, 0, v, 1, 1, 1]
    n, m = V.shape[:2]
    U = np.stack([np.broadcast_to(1 - u, (n, m)), np.broadcast_to(1 - vv[:, None], (n, m))], -1)
    F = [(i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j) for i in range(n - 1) for j in range(m - 1)]
    return V.reshape(-1, 3), F, U.reshape(-1, 2)


def contour():
    """Tout ce qui peut toucher le sol ou le tabouret : le tour du plâtre vu de côté, puis les orteils."""
    from scipy.spatial import ConvexHull
    V = moulage(24, 40)[0]
    q = np.c_[-V[:, 1], V[:, 2]]
    return q[ConvexHull(q).vertices]


ORTEILS = [(.026, .176, -.066, .0135, .024), (.006, .182, -.069, .0105, .021), (-.010, .178, -.071, .0098, .019), (-.024, .170, -.073, .0092, .017), (-.037, .159, -.075, .0088, .015)]   # x, devant, haut, rayon, demi-longueur ; le gros orteil est à gauche : c'est un pied droit


def image(n=1024):
    """La couleur du plâtre : la gaze, les bandes, un peu de poussière, et trois dessins faits par trois habitants."""
    from PIL import Image, ImageDraw, ImageFilter
    from scipy.ndimage import gaussian_filter
    r = np.random.default_rng(12)
    v, u = np.mgrid[0:n, 0:n] / n
    a = TAU * u
    b = (v * 9.5 + .5 * u + .03 * np.sin(3 * a + 1)) % 1
    t = np.ones((n, n))
    t -= .16 * np.exp(-((b - .0) / .035) ** 2) + .16 * np.exp(-((b - 1.) / .018) ** 2)
    t -= .035 * (np.sin(TAU * u * 88) * np.sin(TAU * v * 100)) * (.6 + .4 * np.sin(9 * a + 14 * v))
    t += .05 * gaussian_filter(r.normal(size=(n, n)), n / 90, mode='wrap') * n / 60
    sale = np.clip((v - .72) / .28, 0, 1) * np.clip(1 - np.abs(((u + .5) % 1) - .5) / .24, 0, 1)      # dessous, il a marché
    c = np.array([.80, .775, .715])[None, None] * t[..., None]
    c = c * (1 - .42 * sale[..., None]) + np.array([.33, .25, .17]) * .42 * sale[..., None]
    im = Image.fromarray((np.clip(c, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8))
    k = 3
    cal = Image.new('RGBA', (n * k, n * k), (0, 0, 0, 0))
    D = ImageDraw.Draw(cal)
    N = n * k
    tour, long_ = .50, .575                                                    # mètres : un tour d'image, sa hauteur
    X = lambda x, y, x0, y0, ang, g=1.45: ((x0 + g * (x * math.cos(ang) - y * math.sin(ang)) / tour) * N, (y0 + g * (x * math.sin(ang) + y * math.cos(ang)) / long_) * N)

    def trait(pts, e, c, x0, y0, ang=0, ferme=False):
        """Un trait à la main : l'épaisseur change, la ligne tremble un peu."""
        from scipy.interpolate import splprep, splev
        p = np.array(pts, float)
        if ferme:
            p = np.r_[p, p[:1]]
        q = np.array(splev(np.linspace(0, 1, 260), splprep(p.T, s=0, k=min(3, len(p) - 1), per=ferme)[0])).T if len(p) > 2 else p[0] + (p[1] - p[0]) * np.linspace(0, 1, 260)[:, None]
        w = gaussian_filter(r.normal(size=(260, 2)), (24, 0)) * .0022
        ep = e * (1 + 2.6 * gaussian_filter(r.normal(size=260), 14))
        for (x, y), s in zip(q + w, ep):
            px, py = X(x, y, x0, y0, ang)
            s_ = max(.0006, s / 2) / tour * N
            D.ellipse((px - s_, py - s_, px + s_, py + s_), fill=c)

    def plein(pts, c, x0, y0, ang=0):
        D.polygon([X(x, y, x0, y0, ang) for x, y in pts], fill=c)
    # Nine : son caillou, au crayon gris, avec un sourire
    x0, y0, g = .520, .165, (46, 54, 72, 250)
    pierre = [(-.034, .010), (-.030, -.014), (-.010, -.027), (.016, -.023), (.034, -.006), (.031, .015), (.008, .022), (-.018, .021)]
    from scipy.interpolate import splprep, splev
    q = np.array(splev(np.linspace(0, 1, 90), splprep(np.r_[pierre, pierre[:1]].T, s=0, per=True)[0])).T
    plein(q, (112, 130, 150, 200), x0, y0, -.12)
    trait(pierre, .0026, g, x0, y0, -.12, True)
    for s in (-.011, .009):
        trait([(s, -.013), (s + .0004, -.010)], .0036, g, x0, y0, -.12)
    trait([(-.014, .003), (-.001, .0125), (.014, .002)], .0026, g, x0, y0, -.12)
    # Lison : une miche, au fusain brun et à l'ocre
    x0, y0, g, o = .385, .335, (88, 44, 18, 250), (206, 128, 44, 215)
    pain = [(-.040, .014), (-.041, -.004), (-.024, -.021), (.004, -.026), (.030, -.017), (.041, .002), (.036, .016), (0, .019)]
    q = np.array(splev(np.linspace(0, 1, 90), splprep(np.r_[pain, pain[:1]].T, s=0, per=True)[0])).T
    plein(q, o, x0, y0, .10)
    trait(pain, .0028, g, x0, y0, .10, True)
    for s in (-.019, .001, .020):
        trait([(s - .005, .001), (s, -.007), (s + .007, -.013)], .0024, g, x0, y0, .10)
    for s in (-.014, .002, .018):                                              # elle fume : elle sort du four
        trait([(s, -.034), (s + .004, -.039), (s - .003, -.045), (s + .002, -.051)], .0020, (120, 74, 40, 235), x0, y0, .10)
    # le renard : il a marché dessus pendant que c'était frais, puis une seconde fois
    for x0, y0, ang, op in ((.510, .480, .30, 240), (.425, .610, -.12, 190)):
        c = (92, 58, 34, op)
        plein([(.0125 * math.cos(q) * (1 + .12 * math.cos(3 * q + 1.57)), .006 + .0100 * math.sin(q) * (1 - .18 * math.sin(3 * q))) for q in np.linspace(0, TAU, 60)], c, x0, y0, ang)
        for x, y, w in ((-.0145, -.006, .0050), (-.0055, -.0155, .0054), (.0055, -.0155, .0054), (.0145, -.006, .0050)):
            plein([(x + w * math.cos(q), y + 1.45 * w * math.sin(q)) for q in np.linspace(0, TAU, 40)], c, x0, y0, ang)
    cal = cal.resize((n, n), Image.LANCZOS)
    A = np.asarray(cal).astype(float)
    # le crayon accroche le grain de la gaze
    grain = np.clip(.82 + .30 * np.sin(TAU * u * 88) * np.sin(TAU * v * 100) + .22 * gaussian_filter(r.normal(size=(n, n)), 1.2) * 3, .35, 1)
    al = A[..., 3:] / 255 * grain[..., None]
    B = np.asarray(im).astype(float)
    return Image.fromarray(np.clip(B * (1 - al) + A[..., :3] * al, 0, 255).astype(np.uint8))


# ------------------------------------------------------------------ la béquille et le tabouret
def balayer(pts, demi, coins=10, puiss=3.2, cote=None):
    """Une baguette le long de pts ; demi : ses demi-largeurs (en travers, puis de côté) à chaque point. Une section entre le carré et le rond."""
    P = np.array(pts, float)
    D = np.broadcast_to(np.array(demi, float), (len(P), 2))
    t = np.gradient(P, axis=0)
    t /= np.linalg.norm(t, axis=1, keepdims=True)
    x = np.array([1., 0, 0]) if cote is None else np.array(cote, float)
    a = np.arange(coins * 4) / (coins * 4) * TAU
    c = np.sign(np.cos(a)) * np.abs(np.cos(a)) ** (2 / puiss)
    s = np.sign(np.sin(a)) * np.abs(np.sin(a)) ** (2 / puiss)
    V = []
    for p, q, d in zip(P, t, D):
        e = x - (x @ q) * q
        e /= np.linalg.norm(e)
        V.append(p + np.outer(c * d[0], e) + np.outer(s * d[1], np.cross(q, e)))
    n, m = len(P), len(a)
    F = [(i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j) for i in range(n - 1) for j in range(m)]
    return np.concatenate(V), F + [tuple(range(m))[::-1], tuple(range((n - 1) * m, n * m))]


def lisse(cles, n):
    from scipy.interpolate import PchipInterpolator
    C = np.array(cles, float)
    t = np.linspace(C[0, 0], C[-1, 0], n)
    return np.c_[t, PchipInterpolator(C[:, 0], C[:, 1:])(t)]


HAUT, POIGNEE = 1.262, .800
MONTANT = [(.285, .0205), (.42, .0215), (.52, .031), (.66, .050), (.80, .0605), (1.00, .070), (1.235, .079)]      # hauteur, écart : les deux montants, cintrés à la vapeur


def bequille(k=1., n=26):
    """Rend (nom, matière, points, faces). Un pied, deux montants cintrés, une poignée ronde, un coussin de peau ficelé, des chevilles."""
    r = np.random.default_rng(4)
    L = []
    pied = lisse([(.030, 0, 0, .0135, .0135), (.12, 0, .0008, .0140, .0140), (.35, 0, -.0008, .0145, .0130), (.545, 0, 0, .0135, .0110)], 16)
    L.append(('pied', 'bois', *balayer(np.c_[pied[:, 1:3], pied[:, 0]], pied[:, 3:])))
    L.append(('embout', 'sombre', *balayer([(0, 0, .0), (0, 0, .004), (0, 0, .020), (0, 0, .052), (0, 0, .058)], [(.0170, .0170), (.0205, .0205), (.0200, .0200), (.0175, .0175), (.0160, .0160)], puiss=2)))
    for s in (-1, 1):
        q = lisse(MONTANT, n)
        trait = .0010 * np.sin(q[:, 0] * 17 + s)
        L.append((f'montant{s}', 'bois', *balayer(np.c_[trait, s * q[:, 1], q[:, 0]], np.c_[np.full(n, .0125), .0078 + .0012 * np.exp(-((q[:, 0] - .80) / .05) ** 2)])))
    y = np.linspace(-.0675, .0675, 13)
    L.append(('poignee', 'cuir', *balayer(np.c_[np.zeros(13), y, np.full(13, POIGNEE)], np.c_[.0128 + .0012 * np.cos(y / .05 * 1.4), .0128 + .0012 * np.cos(y / .05 * 1.4)], puiss=2)))
    y = np.linspace(-.112, .112, 23)
    g = np.sqrt(np.clip(1 - (y / .1125) ** 6, .12, 1))
    L.append(('coussin', 'peau', *balayer(np.c_[np.zeros(23), y, 1.236 - .010 * (1 - (y / .112) ** 2) + .001 * r.normal(size=23)], np.c_[.0285 * g, .0245 * g], puiss=2.3, coins=7)))
    for y in (-.079, .079):
        for e in (-.007, 0, .007):
            a = np.linspace(0, TAU, 25)
            L.append((f'lien{y}{e}', 'corde', *balayer(np.c_[.0296 * np.cos(a), np.full(25, y + e) + .0015 * np.sin(a), 1.230 + .0262 * np.sin(a)], (.0026, .0026), coins=2, puiss=2, cote=(0, 1, 0))))
    for z in (.330, .490):
        L.append((f'cheville{z}', 'cheville', *balayer([(0, -.0315, z), (0, -.030, z), (0, .030, z), (0, .0315, z)], [(.0035, .0035), (.0050, .0050), (.0050, .0050), (.0035, .0035)], puiss=2, coins=4)))
    for z in np.arange(.385, .436, .0052):                                     # la ficelle qui serre le tout
        a = np.linspace(0, TAU, 33)
        q = np.sign(np.sin(a)) * np.abs(np.sin(a)) ** .7
        L.append((f'ficelle{z:.3f}', 'corde', *balayer(np.c_[.0150 * np.cos(a), (.0315 - .0005) * q, z + .0026 * a / TAU], (.0026, .0026), coins=2, puiss=2, cote=(0, 0, 1))))
    return [(a, b, V * k, F) for a, b, V, F in L]


def pour_le_jeu(peau, toile, n=512):
    """Le plâtre léger du jeu, ses cinq orteils et le bas du pantalon roulé au-dessus, une seule image : la peau et la toile tiennent dans une bande au bas. peau, toile : couleurs linéaires."""
    from PIL import Image
    V, F, U = moulage(14, 17, False)
    F = [t for q in F for t in ((q[0], q[1], q[2]), (q[0], q[2], q[3]))]
    U = np.c_[U[:, 0], .06 + .94 * U[:, 1]]
    L, G_, K = [V], [np.array(F)], [U]
    for i, (x, y, z, r, lg) in enumerate(ORTEILS):
        s = np.linspace(0, 1, 5)
        k = np.array([1, 1.04, 1, .82, .35])
        W, Fw = balayer(np.c_[np.full(5, x), -(y - lg * 1.2 + s * lg * 2.0), np.full(5, z)], np.c_[r * k, r * .92 * k], coins=2, puiss=2)
        T = np.array([t for q in Fw for t in ((q[0], q[j], q[j + 1]) for j in range(1, len(q) - 1))])
        G_.append(T + sum(len(q) for q in L))
        L.append(W)
        K.append(np.c_[np.linspace(.05, .45, len(W)), np.full(len(W), .025)])
    P_ = np.array([(.070, .306), (.094, .300), (.101, .314), (.099, .340), (.090, .356), (.066, .352)])      # le revers : rayon, hauteur
    a = np.arange(15) / 14 * TAU
    W = np.array([[(r * .97 * math.sin(b) * (1 + .02 * math.sin(3 * b)), r * 1.05 * math.cos(b) + .004, z + .004 * math.sin(2 * b + 1)) for b in a] for r, z in P_]).reshape(-1, 3)
    G_.append(np.array([t for i in range(5) for j in range(14) for t in ((i * 15 + j, (i + 1) * 15 + j + 1, i * 15 + j + 1), (i * 15 + j, (i + 1) * 15 + j, (i + 1) * 15 + j + 1))]) + sum(len(q) for q in L))
    L.append(W)
    K.append(np.c_[np.tile(np.linspace(.56, .97, 15), 6), np.repeat([.010, .010, .030, .040, .030, .010], 15)])
    im = image(1024).resize((n, round(n * .94)), Image.LANCZOS)
    A = Image.new('RGB', (n, n), tuple(int(round(255 * float(q) ** (1 / 2.2))) for q in np.clip(peau, 0, 1)))
    A.paste(im, (0, 0))
    b, r = n - round(n * .94), np.random.default_rng(3)
    y, x = np.mgrid[0:b, 0:n - n // 2] / b
    t = np.asarray(toile)[None, None] * (.55 + .60 * np.clip((1 - y) * 1.5 - .15, 0, 1) + .10 * np.sin(x * 14) + .06 * r.normal(size=x.shape))[..., None]
    A.paste(Image.fromarray((np.clip(t, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)), (n // 2, n - b))
    return np.concatenate(L), np.concatenate(G_), np.concatenate(K), A


if __name__ == '__main__':
    import sys
    image(1024).save(sys.argv[1])
    print(contour().round(3).tolist())
