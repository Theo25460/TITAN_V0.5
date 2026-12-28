"""L'écurie. Deux stalles sous des planches, un enclos, une meule de foin. Puis une vraie grange avec son fenil et sa poulie.
Enfin la remise aux chariots, qui ferme la cour. L'abri des deux premières bêtes est toujours là, entre les deux : on y range les selles."""
from pieces import *

GX, GY, GL, GP, GH, GR = 2.9, 1.7, 7.2, 5.2, 2.95, 3.1            # la grange
AXE, AY, AL, AP = -3.25, 1.6, 4.7, 3.6                              # le premier abri


def abri(c, n):
    """Deux stalles : six poteaux d'écorce, un toit de planches fendues, des bat-flanc."""
    x0, x1, y0, y1 = AXE - AL / 2, AXE + AL / 2, AY - AP / 2, AY + AP / 2
    for x in (x0, AXE, x1):
        c.rond([(x, y0, -.3), (x + .02, y0, 2.72)], .115, .095, 'ecorce-b', 11)
        c.rond([(x, y1, -.3), (x, y1, 1.95)], .105, .09, 'ecorce-b')
        c.rond([(x, y0 - .45, 2.62), (x, AY - .45, 3.22)], .07, .06, 'ecorce-b')
        c.rond([(x, y1 + .35, 1.78), (x, AY - .50, 3.22)], .07, .06, 'ecorce-b')
        c.pave((x, y0, .02), (.46, .42, .26), 'moellon', x * 40)
    for y, z in ((y0, 2.74), (y1, 1.98)):
        c.rond([(x0 - .35, y, z), (x1 + .35, y, z + .03)], .085, .075, 'ecorce-b')
    for x in (x0, AXE, x1):
        c.rond([(x, AY - .45, 1.0 if x != AXE else .1), (x, AY - .45, 3.2)], .06, .055, 'ecorce-b')
    c.planches((x0, y1, 0), (x1, y1, 0), (0, 0, 1), 1.9, 'bois-gris', .035, .21, .02, .04)
    for x in (x0, x1):
        c.planches((x, y0, .10), (x, y1, .10), (0, 0, 1), 1.6, 'bois-gris', .035, .22, .02, .05)
    c.planches((AXE, y0 + .1, .15), (AXE, y1, .15), (0, 0, 1), 1.15, 'bois-gris', .04, .22, .015)
    # le toit
    for g, (dy, dz) in ((-1, (y0 - .50 - AY + .45, -.66)), (1, (y1 + .45 - AY + .45, -1.52))):
        V = uni(V3(0, dy, dz))
        c.pan((x0 - .42, AY - .45, 3.30), (1, 0, 0), V, AL + .84, math.hypot(dy, dz), m='bois-gris' if n == 1 else 'bardeau', m2='bois-clair', part_neuf=.12 if n == 1 else .3, pureau=.55 if n == 1 else .19, lb=.23 if n == 1 else .155, ep=.028 if n == 1 else .022, chevrons=.8)
    c.bois((x0 - .45, AY - .50, 3.36), (x1 + .45, AY - .50, 3.36), .20, .04, 'bois-gris', (0, .3, 1))
    # le râtelier, la paille, l'auge
    for x in (AXE - AL / 4, AXE + AL / 4):
        c.foin((x, y1 - .55, 0), (1.9, 1.5, .26), int(x * 3) % 9 + 1, 900)
        c.rond([(x - .9, y1 - .30, 1.05), (x + .9, y1 - .30, 1.05)], .035, .03, 'bois-clair')
        c.rond([(x - .9, y1 - .62, 1.62), (x + .9, y1 - .62, 1.62)], .035, .03, 'bois-clair')
        for i in range(10):
            c.rond([(x - .81 + i * .18, y1 - .30, 1.05), (x - .81 + i * .18, y1 - .62, 1.62)], .014, .014, 'bois-clair', 6)
        c.foin((x, y1 - .36, 1.12), (1.65, .40, .48), int(x * 5) % 9 + 1, 700)
    selle(c, (AXE, y0 + .55, 1.32), 90)
    # une barre devant chaque stalle : ouverte à gauche, fermée à droite
    c.rond([(AXE + .1, y0 - .05, 1.02), (x1 - .1, y0 - .05, 1.02)], .042, .038, 'bois-clair')
    c.rond([(x0 + .15, y0 - .10, .05), (x0 + 1.5, y0 - .85, .06)], .042, .038, 'bois-clair')
    c.lanterne((AXE + .16, y0 - .12, 2.52), 22, 1.0)
    harnais(c, (x1 + .10, y0 + .2, 1.75), 90)
    lampe((AXE, y0 + 1.2, 2.2), 45 * c.M['nuit'], (1, .55, .24), .2, 'stalle')


def selle(c, p, rot=0):
    R = rotation(rot)
    p = np.asarray(p, float)
    u, v = np.meshgrid(np.linspace(-1, 1, 15), np.linspace(-1, 1, 19), indexing='ij')
    P = np.stack([u * .27, .30 * np.sin(v * 1.15), .10 * np.abs(u) ** 2.4 + .02 - .42 * (1 - np.cos(v * 1.15))], -1)
    c.ajoute('cuir', (P @ R.T + p).reshape(-1, 3), [(i * 19 + j, i * 19 + j + 1, i * 19 + 20 + j, i * 19 + 19 + j) for i in range(14) for j in range(18)], lisse=True)
    Q = np.stack([u * .36, .335 * np.sin(v * 1.35), -.02 - .46 * (1 - np.cos(v * 1.35))], -1)
    c.toile(Q @ R.T + p, ('toile-sarcelle', 'toile-ecrue'), 3)
    for g in (-1, 1):
        c.tube([p + R @ V3(.05, g * .29, -.18), p + R @ V3(.05, g * .33, -.50)], .008, 'cuir')
        c.tube([p + R @ V3(.05 + .06 * math.cos(a), g * .33, -.56 + .06 * math.sin(a)) for a in np.linspace(0, PI2, 9)], .008)


def harnais(c, p, rot=0):
    """Un collier et des guides pendus à une cheville."""
    R = rotation(rot)
    p = np.asarray(p, float)
    c.rond([p + R @ V3(0, .12, 0), p + R @ V3(0, -.16, .03)], .018, .016, 'bois-clair')
    A_ = np.linspace(0, PI2, 21)
    c.tube([p + R @ V3(.17 * math.sin(a), -.09, -.27 - .29 * math.cos(a)) for a in A_], .042, 'cuir', 9)
    for k in range(3):
        c.tube([p + R @ V3((.10 + .03 * k) * math.sin(a), -.13 - .012 * k, -.40 - .02 * k - .42 * math.cos(a)) for a in A_], .009, 'cuir', 5)


def meule(c, p, R=1.25, H=2.7, graine=0):
    """Une meule autour de sa perche, peignée vers le bas."""
    p = np.asarray(p, float)
    prof = lambda t: R * np.interp(t, [0, .10, .35, .62, .85, 1], [.86, 1.0, .98, .68, .30, .05])
    c.tour([(H * t, float(prof(t)) * .93) for t in np.linspace(0, 1, 13)], p, 'foin', 30)
    r = np.random.default_rng(graine)
    n = 15000
    t, a = r.random(n) ** .8, r.uniform(0, PI2, n)
    q = prof(t) * r.uniform(.92, 1.04, n)
    C = np.c_[q * np.cos(a), q * np.sin(a), H * t]
    e = np.c_[.35 * np.cos(a), .35 * np.sin(a), np.full(n, -1.0)] + r.normal(0, .38, (n, 3))
    e = e / np.linalg.norm(e, axis=1, keepdims=True) * r.uniform(.07, .20, (n, 1))
    w = np.cross(e, np.c_[np.cos(a), np.sin(a), 0 * a])
    w = w / np.linalg.norm(w, axis=1, keepdims=True) * .0045
    C[:, 2] = np.maximum(C[:, 2], .03)
    c.ajoute('foin', (np.stack([C - e - w, C - e + w, C + e + w * .5, C + e - w * .5], 1) + p).reshape(-1, 3), np.arange(4 * n).reshape(-1, 4), None, np.repeat(r.random(n), 4), False)
    c.rond([p + V3(0, 0, H - .5), p + V3(.03, 0, H + .75)], .05, .03, 'ecorce-b')


def abreuvoir(c, p, rot=0, L=2.2):
    """Un tronc creusé, plein d'eau."""
    d = Chantier(c.M, c.A, 7)
    d.rond([(-L / 2, 0, .34), (L / 2, 0, .34)], .27, .25, 'ecorce-b', 14)
    d.bois((-L / 2 + .16, 0, .575), (L / 2 - .16, 0, .575), .36, .05, 'bois')
    for g in (-1, 1):
        d.bois((-L / 2 + .12, g * .20, .60), (L / 2 - .12, g * .20, .60), .05, .09, 'bois-clair')
        d.bois((g * (L / 2 - .14), -.2, .60), (g * (L / 2 - .14), .2, .60), .05, .09, 'bois-clair')
        d.pave((g * L * .32, 0, .05), (.34, .52, .22), 'moellon')
    d.ajoute('eau-b', [(-L / 2 + .15, -.18, .622), (L / 2 - .15, -.18, .622), (L / 2 - .15, .18, .622), (-L / 2 + .15, .18, .622)], [(0, 1, 2, 3)])
    d.poser_en(p, rot)


def porte_coupee(c, x, y, w, m, haut, bas, etat=None):
    """Une porte d'écurie en deux battants : on ouvre celui du haut et la bête passe la tête."""
    for z0, z1, a in ((.06, 1.18, bas), (1.22, 2.18, haut)):
        q = math.radians(a)
        d, n = V3(math.cos(q), -math.sin(q), 0), V3(-math.sin(q), -math.cos(q), 0)
        p = V3(x - w / 2 + .02, y, 0)
        k = 5
        for i in range(k):
            u = (i + .5) * (w - .04) / k
            c.bois(p + d * u + V3(0, 0, z0), p + d * u + V3(0, 0, z1), .042, (w - .04) / k - .008, m, d)
        for t in (z0 + .16, z1 - .16):
            c.bois(p + d * .03 + n * .035 + V3(0, 0, t), p + d * (w - .08) + n * .035 + V3(0, 0, t), .03, .10, m, V3(0, 0, 1))
            c.bois(p + n * .055 + V3(0, 0, t), p + d * w * .72 + n * .055 + V3(0, 0, t), .012, .045, 'fer', V3(0, 0, 1), .05, 9, 0, bout=.5)
        c.bois(p + d * .06 + n * .035 + V3(0, 0, z0 + .2), p + d * (w - .12) + n * .035 + V3(0, 0, z1 - .2), .028, .09, m)
    for g in (-1, 1):
        c.bois((x + g * (w / 2 + .09), y, -.05), (x + g * (w / 2 + .09), y, 2.36), .17, .18)


def grange(c, n, etat):
    """Soubassement de pierre, poteaux, bardage, trois portes coupées, et la lucarne du fenil avec sa poulie."""
    x0, x1, y0, y1 = GX - GL / 2, GX + GL / 2, GY - GP / 2, GY + GP / 2
    XP = (GX - 2.35, GX, GX + 2.35)
    # le bas : pierre jusqu'à un mètre, sauf aux portes
    c.mur((x0, y0), (x1, y0), 0, perce(droit(.95), *[(x - x0 - .72, x - x0 + .72, -1, 3) for x in XP]), .95, .44)
    c.mur((x1, y0), (x1, y1), 0, droit(.95), .95, .44)
    c.mur((x1, y1), (x0, y1), 0, droit(.95), .95, .44)
    c.mur((x0, y1), (x0, y0), 0, droit(.95), .95, .44)
    for a, b in (((x0, y0), (x1, y0)), ((x1, y0), (x1, y1)), ((x1, y1), (x0, y1)), ((x0, y1), (x0, y0))):
        a, b = V3(*a, 0), V3(*b, 0)
        d = uni(b - a)
        L = np.linalg.norm(b - a)
        face = a[1] == y0 and b[1] == y0
        for z in (1.02, GH) if not face else (GH,):
            c.bois(a + V3(0, 0, z), b + V3(0, 0, z), .22, .20)
        k = int(round(L / 1.55))
        for i in range(k + 1):
            q = a + d * L * i / k
            if not face or i in (0, k):
                c.bois(q + V3(0, 0, .95), q + V3(0, 0, GH), .19, .19)
        if face:
            for s, e in ((x0, XP[0] - .72), (XP[0] + .72, XP[1] - .72), (XP[1] + .72, XP[2] - .72), (XP[2] + .72, x1)):
                c.planches((s, y0, .98), (s, y0, GH), (1, 0, 0), e - s, 'bois-clair', .04, .19)
                c.bois((s, y0, 1.0), (e, y0, 1.0), .24, .12)
            for x in XP:
                c.planches((x - .72, y0, 2.28), (x - .72, y0, GH), (1, 0, 0), 1.44, 'bois-clair', .04, .19)
                c.bois((x - .85, y0 - .02, 2.30), (x + .85, y0 - .02, 2.30), .24, .20)
        else:
            c.planches(a + V3(0, 0, 1.0), a + V3(0, 0, GH), d, L, 'bois-clair', .04, .19)
    # les pignons
    for x in (x0, x1):
        k = 26
        for i in range(k):
            y = y0 + (i + .5) * GP / k
            t = GR * (1 - abs(y - GY) / (GP / 2))
            if t > .12:
                c.bois((x, y, GH), (x, y, GH + t - .05), .195, .04, 'bois-clair', V3(1, 0, 0))
        c.bois((x + (.04 if x > GX else -.04), y0, GH + .02), (x + (.04 if x > GX else -.04), y1, GH + .02), .16, .20)
    fenetre(c, (x1 + .03, GY, 1.95), 90, .9, .7, linteau='bois', creux=.0, force=14)
    for x, h_, b in zip(XP, (128, 100, 0), (0, 0, 0)):
        porte_coupee(c, x, y0 - .10, 1.26, 'planche-ocre', h_, b)
        c.bois((x - .55, y0 + .75, .7), (x + .55, y0 + .75, .7), .5, .5, 'foin')
        c.foin((x, y0 + 1.1, .4), (1.3, .7, 1.0), int(x * 7) % 11, 900)
        lampe((x, y0 + .55, 2.35), 34 * c.M['nuit'], (1, .55, .24), .15, 'stalle')
    # le toit, avec la lucarne au milieu
    ang = math.atan2(GR, GP / 2)
    d = Chantier(c.M, c.A, 11)
    larg = 1.05
    vf = lambda v: v * math.cos(ang)                                    # distance horizontale au faîte
    W = GL + .9
    lucarne = lambda u, v: ~((np.abs(u - W / 2) < larg) & (vf(v) > .95))
    k = {}
    if etat:
        t = tache(6.35, 1.75, .95, .95, 4)
        k = dict(trou_av=t) if etat == 'abime' else dict(neuf_av=tache(6.35, 1.75, 1.12, 1.10, 4))
    d.deux_pans(GL, GP, GH, GR, .55, .45, dans_av=lucarne, part_neuf=.06 if n == 2 else .10, **k)
    d.poser_en((GX, GY, 0))
    # la lucarne : une porte haute au nu du mur, son petit toit, la potence
    zf, hl, rl = GH + .12, 1.75, 1.05
    yl = y0 - .30
    for g in (-1, 1):
        c.bois((GX + g * (larg - .12), yl, zf - .2), (GX + g * (larg - .12), yl, zf + hl), .17, .17)
        c.planches((GX + g * (larg - .10), yl + .05, zf), (GX + g * (larg - .10), yl + 2.0, zf), (0, 0, 1), hl, 'bois-clair', .04, .18)
        c.bois((GX + g * (larg - .12), yl, zf + hl), (GX + g * (larg - .12), GY, zf + hl), .15, .16)
        a = math.atan2(rl, larg)
        c.pan((GX, yl - .85, zf + hl + rl), (0, 1, 0), (g * math.cos(a), 0, -math.sin(a)), 3.1, (larg + .32) / math.cos(a), part_neuf=.08, chevrons=.7)
        # le battant du fenil, rabattu sur le côté
        q = V3(g * .82, -.57, 0)
        for i in range(4):
            p = V3(GX + g * (larg - .22), yl - .06, zf + .05) + q * (i + .5) * .19
            c.bois(p, p + V3(0, 0, hl - .15), .04, .18, 'planche-ocre', q)
    c.bois((GX - larg - .06, yl, zf - .06), (GX + larg + .06, yl, zf - .06), .20, .18)
    c.bois((GX - larg, yl, zf + hl), (GX + larg, yl, zf + hl), .17, .17)
    for i in range(9):
        x = GX - larg + .12 + i * .225
        t = rl * (1 - abs(x - GX) / larg)
        if t > .1:
            c.bois((x, yl, zf + hl), (x, yl, zf + hl + t), .22, .035, 'bois-clair', V3(1, 0, 0))
    c.foin((GX, yl + .75, zf), (1.65, 1.2, 1.35), 6, 3200)
    c.bois((GX, yl + .8, zf + hl + rl - .32), (GX, yl - 1.05, zf + hl + rl - .32), .15, .17)
    pz = zf + hl + rl - .46
    c.tour([(-.05, 0), (-.05, .12), (-.02, .10), (.02, .10), (.05, .12), (.05, 0)], (GX, yl - .85, pz - .13), 'bois', 16, np.array([[0, 0, 1], [1, 0, 0], [0, 1, 0]]))
    c.tube([(GX, yl - .85, pz + .06), (GX, yl - .85, pz - .13)], .014)
    zb = 1.55 if n == 2 else 2.0
    c.corde((GX + .0, yl - .97, pz - .13), (GX, yl - .97, zb + .75), 0)
    c.corde((GX + .0, yl - .73, pz - .13), (GX + .62, yl - .10, .9), .05)
    # une balle qui monte
    c.blocs([(GX, yl - .97, zb + .28)], [rotation(24)], [(.82, .50, .48)], 'foin', jeu=.05, bosse=.03)
    c.foin((GX, yl - .97, zb + .06), (.86, .58, .50), 12, 1500)
    for q in (-.22, .22):
        c.tube([V3(GX, yl - .97, zb + .75)] + [V3(GX, yl - .97, zb + .28) + rotation(24) @ V3(q, .27 * math.cos(a), .27 * math.sin(a)) for a in np.linspace(math.pi / 2, math.pi * 2.5, 13)], .012, 'corde')
    fer_a_cheval(c, (GX, y0 - .20, 2.62))
    for x in (GX - 1.17, GX + 1.17):
        c.lanterne((x, y0 - .30, 2.62), 20, 1.05)
        c.tube([(x, y0, 2.70), (x, y0 - .30, 2.70), (x, y0 - .30, 2.62)], .012)
    if etat == 'abime':
        abimer(c)
    elif etat == 'repare':
        c.bois((GX + 2.05, y0 - .16, .5), (GX + 2.05, y0 - .16, GH + .2), .14, .09, 'bois-neuf')
        c.bois((GX + 1.2, y0 - .17, GH + .02), (x1 + .1, y0 - .17, GH + .02), .10, .22, 'bois-neuf')
        for x in (GX + 1.5, GX + 2.7, GX + 3.4):
            c.bride((x, y0 - .06, GH + .02), (1, 0, 0), .34, .28, 'fer-neuf')
        c.echelle((x1 - .55, y0 - 1.55, 0), (x1 - .62, y0 - .62, GH + .62), .46, 'bois-neuf')
        from monde import pente
        q = pente('ecurie')
        c.planches((x1 + .6, y0 - .3, q(x1 + .6, y0 - .3) + .06), (x1 + .6, y0 + 1.7, q(x1 + .6, y0 + 1.7) + .06), (1, 0, 0), .8, 'bois-neuf', .04, .2)


def fer_a_cheval(c, p):
    p = np.asarray(p, float)
    c.tube([p + V3(.15 * math.cos(a), 0, .15 * math.sin(a)) for a in np.linspace(-.32 * math.pi, 1.32 * math.pi, 13)], .026)


def abimer(c):
    """Le coin du toit est crevé, la sablière a cassé, une porte pend à un gond."""
    x1, y0 = GX + GL / 2, GY - GP / 2
    c.bois((GX + 1.9, y0 - .3, GH + .3), (x1 + .4, y0 - 1.5, .25), .18, .19, 'bois', casse=1)
    c.bois((GX + 2.2, y0 + .3, GH + 1.2), (GX + 1.6, y0 - 1.1, .15), .10, .11, 'bois', casse=1)
    r = np.random.default_rng(9)
    bardeaux_tombes(c, 'ecurie', (GX + 2.5, y0 - 1.1), (.85, .45), 80, r, h=.06)
    c.foin((GX + 2.6, y0 - .9, 0), (2.2, 1.2, .35), 14, 2600)


def girouette(c, p):
    """Un cheval de fer découpé, au bout de sa tige."""
    p = np.asarray(p, float)
    c.tube([p, p + V3(0, 0, 1.35)], .018)
    z = p + V3(0, 0, 1.05)
    K = lambda x0, z0, x1, z1, w, b=1.0: c.bois(z + V3(x0, 0, z0), z + V3(x1, 0, z1), .02, w, 'fer', None, .05, 9, 0, bout=b)
    K(-.26, .20, .20, .22, .17)
    K(.16, .24, .36, .46, .12, .8)
    K(.34, .46, .50, .38, .08, .6)
    for x, d in ((-.22, -.10), (-.16, .06), (.12, -.05), (.18, .14)):
        K(x, .18, x + d, -.10, .05, .7)
    K(-.27, .24, -.46, .10, .06, .4)
    K(-.45, -.18, .45, -.18, .025)


def remise(c):
    """La remise : deux arches de pierre sur la cour, le pignon ouvert vers le chemin, un chariot bâché dessous."""
    M = c.M
    X, Y, L, P, H, R = -8.35, -.6, 4.7, 7.4, 2.95, 2.75                 # le faîte court du devant vers l'arrière
    x0, x1, y0, y1 = X - L / 2, X + L / 2, Y - P / 2, Y + P / 2
    c.mur((x0, y0 + .28), (x1, y0 + .28), 0, perce(droit(H), (L / 2 - 1.45, L / 2 + 1.45, -1, 1.55, 1.1)), H, .56)
    c.arc((x0, y0 + .28), (x1, y0 + .28), 0, L / 2, 2.90, 1.55, 1.1, .56, n=13, haut=.32)
    c.mur((x1 - .28, y0), (x1 - .28, y1), 0, perce(droit(H), (1.0, 3.1, -1, 1.5, .8), (4.1, 6.2, -1, 1.5, .8)), H, .56)
    for s in (2.05, 5.15):
        c.arc((x1 - .28, y0), (x1 - .28, y1), 0, s, 2.1, 1.5, .8, .56, n=11, haut=.30)
    c.mur((x0 + .28, y1), (x0 + .28, y0), 0, droit(H), H, .56)
    c.mur((x1, y1 - .28), (x0, y1 - .28), 0, droit(H), H, .56)
    ang = math.atan2(R, L / 2)
    lo = (L / 2 + .5) / math.cos(ang)
    for g in (-1, 1):
        c.pan((X, y0 - .5, H + R), (0, 1, 0), (g * math.cos(ang), 0, -math.sin(ang)), P + 1.0, lo, part_neuf=.5)
        n = V3(g * math.sin(ang), 0, math.cos(ang))
        for y in (y0 - .47, y1 + .47):
            c.bois(V3(X, y, H + R) - n * .04, V3(X + g * (L / 2 + .5), y, H - .5 * math.tan(ang)) - n * .04, .045, .21, 'bois', n)
    c.faitage((X, y0 - .53, H + R), (X, y1 + .53, H + R), ang)
    for y in (y0 + .14, y1 - .14):
        k = 24
        for i in range(k):
            x = x0 + (i + .5) * L / k
            t = R * (1 - abs(x - X) / (L / 2)) - .04
            if t > .1 and not (y < Y and abs(x - X) < .42 and t > 1.4):
                c.bois((x, y, H), (x, y, H + t), .19, .04, 'bois-clair', V3(1, 0, 0))
            elif t > .1:
                c.bois((x, y, H), (x, y, H + .55), .19, .04, 'bois-clair', V3(1, 0, 0))
        c.bois((x0 - .05, y - .03, H + .05), (x1 + .05, y - .03, H + .05), .20, .20)
    boite((X, y0 + .55, H + 1.0), (.95, .1, 1.1), M['noirci'], biseau=0)
    c.foin((X, y0 + .22, H + .5), (.75, .3, .45), 3, 500)
    lampe((X, Y - 1.2, 2.5), 80 * M['nuit'], (1, .55, .24), .25, 'remise')
    lampe((X, Y + 2, 2.4), 50 * M['nuit'], (1, .55, .24), .25, 'remise')
    c.lanterne((X, y0 - .22, 2.98), 26, 1.2)
    c.tube([(X, y0 + .05, 3.10), (X, y0 - .22, 3.10), (X, y0 - .22, 2.98)], .014)
    # la planche-carte : les routes de la vallée, un clou de laiton par convoi
    chariot(c, (X - .05, y0 + 1.75, 0), 86)
    tableau(c, (x1 + .06, y0 + 3.6, 1.55), 90)


def tableau(c, p, rot):
    R = rotation(rot)
    T = lambda x, y, z: np.asarray(p, float) + R @ V3(x, y, z)
    c.planches(T(-.45, 0, -.38), T(-.45, 0, .38), R[:, 0], .9, 'bois-clair', .03, .15)
    for a, b in (((-.5, -.40), (.5, -.40)), ((-.5, .40), (.5, .40)), ((-.48, -.4), (-.48, .4)), ((.48, -.4), (.48, .4))):
        c.bois(T(a[0], -.02, a[1]), T(b[0], -.02, b[1]), .05, .06)
    c.tube([T(x, -.025, z) for x, z in ((-.4, -.25), (-.2, -.1), (-.05, -.12), (.1, .08), (.32, .22))], .007, 'charbon')
    c.tube([T(x, -.025, z) for x, z in ((-.05, -.12), (.15, -.2), (.36, -.12))], .007, 'charbon')
    boules(c, [T(.1, -.035, .08), T(.36, -.035, -.12), T(-.3, -.035, -.18)], .022, 'laiton')


def chariot(c, p, rot=0, bache=True):
    """Un chariot de voyage : ridelles, brancards posés à terre, bâche sur trois arceaux."""
    d = Chantier(c.M, c.A, 15)
    for x, r_ in ((-.95, .58), (.95, .46)):
        for g in (-1, 1):
            roue_charrette(d, (x, g * .78, r_), (0, 1, 0), r_)
        d.bois((x, -.72, r_), (x, .72, r_), .10, .10)
        d.bois((x, 0, r_), (x, 0, .80), .22, .16)
    d.planches((-1.55, -.60, .84), (1.45, -.60, .84), (0, 1, 0), 1.2, 'bois-clair', .045, .2)
    for g in (-1, 1):
        for z in (.98, 1.16, 1.34):
            d.bois((-1.55, g * .63, z), (1.45, g * .63, z), .03, .14, 'planche-verte', V3(0, 0, 1))
        for x in (-1.5, -.5, .5, 1.4):
            d.bois((x, g * .66, .8), (x, g * .67, 1.44), .06, .06)
        d.rond([(1.4, g * .38, .72), (2.6, g * .42, .30), (3.4, g * .40, .07)], .045, .038, 'bois-clair')
    if bache:
        A_ = np.linspace(math.pi, 0, 22)
        P = np.array([[(x, .68 * math.cos(a), 1.36 + .80 * math.sin(a) - .045 * math.sin((x + 1.5) * math.pi) ** 2 * math.sin(a)) for a in A_] for x in np.linspace(-1.62, 1.3, 32)])
        d.toile(P, 'toile-ecrue')
        for x in (-1.5, -.5, .5, 1.25):
            d.tube([(x, .67 * math.cos(a), 1.35 + .79 * math.sin(a)) for a in A_], .015, 'bois-clair')
    d.poser_en(p, rot)


# les chevaux (cheval.py) : le bai dans la stalle de gauche, la tête dehors ; le gris broute, dans l'enclos puis dans le pré. (nom, x, y, sens)
CHEVAUX = {1: [('cheval-bai', AXE - AL / 4, 1.15, 6), ('cheval-gris', 1.7, .9, -62)],
           2: [('cheval-bai', AXE - AL / 4, 1.15, 6), ('cheval-gris', -1.3, -5.7, -70)],
           3: [('cheval-bai', AXE - AL / 4, 1.15, 6), ('cheval-gris', -5.2, -6.6, 68)]}


def ecurie(M, A, n, etat=None):
    M.setdefault('eau-b', mat('gj-eau-bassin', (.020, .045, .048), .05))
    c = Chantier(M, A, 500)
    abri(c, n)
    if n == 1:
        cloture(c, [(-.7, -1.6), (.9, -2.5), (2.6, -2.7), (4.9, -2.0), (5.9, .2), (5.4, 2.6), (3.0, 3.8), (-.6, 3.5)], 1.12)
        meule(c, (3.5, 1.4, 0), 1.35, 2.75, 1)
        abreuvoir(c, (1.5, -1.45, 0), 12)
        d = Chantier(M, A, 16)
        d.poser_en((0, 0, 0))
        roue_charrette(c, (-5.95, .1, .52), (1, .12, .22), .52)
        c.sacs([(-6.05, -.75, 0, 1.0, 10)])
        c.rond([(3.1, -.55, 0), (3.35, .55, 1.75)], .017, .015, 'bois-clair')
    else:
        grange(c, n, etat)
        abreuvoir(c, (GX - 3.0, -2.15, 0), -6) if not etat else abreuvoir(c, (GX - 3.0, -2.15, 0), -6)
        c.sacs([(GX + 1.15, GY - GP / 2 - .62, 0, 1.0, 10), (GX + 1.0, GY - GP / 2 - 1.05, 0, .95, 60)]) if not etat else None
        if n == 2:
            chariot(c, (-6.2, -2.9, 0), 24, False)
            meule(c, (-7.5, 2.6, 0), 1.1, 2.2, 2)
    if n == 3:
        remise(c)
        # le lanterneau de la grange aère le foin ; le cheval de fer donne le vent
        zt = GH + GR
        d = Chantier(M, A, 17)
        for x in (-.75, .75):
            for y in (-.55, .55):
                d.bois((x, y, -.75), (x, y, .85), .14, .14)
        for f in (-1, 1):
            for i in range(5):
                d.bois((-.75, f * .55, -.35 + i * .22), (.75, f * .55, -.35 + i * .22), .03, .20, 'bois-clair', V3(0, f * .75, -.65))
                d.bois((f * .75, -.55, -.35 + i * .22), (f * .75, .55, -.35 + i * .22), .03, .20, 'bois-clair', V3(f * .75, 0, -.65))
        quatre_pans(d, 1.5, 1.1, .85, .85, .32, part=.3, pureau=.15, lb=.12, chevrons=0)
        girouette(d, (0, 0, 1.65))
        d.poser_en((GX - 2.2, GY, zt))
        chariot(c, (-2.6, -3.0, 0), 200, False)
    f = {1: lambda x, y: 0, 2: lambda x, y: float(np.exp(-((x - GX) / 3.6) ** 6 - ((y + 1.9) / .95) ** 4) * .85), 3: lambda x, y: float(np.exp(-((x + .8) / 7.2) ** 6 - ((y + 2.6) / 1.9) ** 6))}[n]
    if n > 1:
        from monde import pente
        pavage(c, lambda x, y: f(x, y) * (y < -1.0), -7, 7.4, -5.6, -.9, h=pente('ecurie'))
        # derrière et à droite, le terrain plonge vers la chapelle : le soubassement descend jusqu'à lui
        x0, x1, y0, y1 = GX - GL / 2, GX + GL / 2, GY - GP / 2, GY + GP / 2
        for a, b in (((x1, y0 + .1), (x1, y1)), ((x1, y1), (x0 + 1, y1))):
            c.mur(a, b, -1.75, droit(1.45), 1.45, .54, pied=0)
    c.poser()


def sol(u, v, n):
    x0, x1, y0 = {1: (-6, 5.9, -2.6), 2: (-6.5, 7.0, -3.2), 3: (-10.6, 7.2, -5.2)}[n]
    d = np.hypot(np.clip(np.abs(u - (x0 + x1) / 2) - (x1 - x0) / 2, 0, None), np.clip(np.maximum(v - 3.6, y0 - v), 0, None))
    return np.exp(-(d / .8) ** 2) * (.72 if n == 1 else 1)
