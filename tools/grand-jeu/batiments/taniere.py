"""La tanière du renard. Une souche, un trou, une petite porte. Puis une vraie butte avec sa porte ronde et trois obstacles pour jouer.
Enfin la butte a une tourelle d'osier, un pont de rondins et un perchoir. Tout est à la taille d'un renard : un adulte doit se baisser."""
from pieces import *

C0 = (.3, 1.7)
DIM = {1: (1.05, 1.95, .55, .75), 2: (2.05, 3.0, -.30, 1.25), 3: (2.55, 3.55, -.65, 1.35)}         # hauteur, rayon, plan de la façade, demi-largeur
RENARD = {1: ('renard-couche', 1.35, -.95, .10, -30), 2: ('renard-face', -1.55, -1.75, .02, 14), 3: ('renard-face', -3.75, -.35, 1.96, 24)}


def dome(u, v, n):
    H, R, _, _ = DIM[n]
    d = np.hypot(np.asarray(u, float) - C0[0], (np.asarray(v, float) - C0[1]) * .95) / R
    return H * np.clip(1 - d ** 2.4, 0, 1) ** .72


def butte(u, v, n):
    """La hauteur ajoutée au terrain ; devant la porte, la butte est coupée net et un mur retient la terre."""
    _, _, vf, wf = DIM[n]
    u, v = np.asarray(u, float), np.asarray(v, float)
    z = dome(u, v, n)
    dedans = np.clip((wf + .62 - np.abs(u - C0[0])) / .18, 0, 1) * np.clip((vf + .42 - v) / .16, 0, 1)
    return z * (1 - dedans)


def cercle(c, p, r_, k=14, w=.13, prof=.24, m='bois'):
    """Un cadre rond, en segments de chêne."""
    p = np.asarray(p, float)
    A_ = np.linspace(0, PI2, k + 1)
    for a, b in zip(A_, A_[1:]):
        P, Q = (p + V3(r_ * math.cos(q), 0, r_ * math.sin(q)) for q in (a, b))
        c.bois(P, Q, prof, w, m, V3(0, 1, 0), .06, .4, .001)


def porte_ronde(c, p, r_, m='planche-verte', ouvert=0, etat=None):
    """Une porte ronde, sa penture en éventail, son judas. p : le centre."""
    p = np.asarray(p, float)
    mm = 'bois-neuf' if etat == 'repare' else m
    cercle(c, p, r_ + .06, 16, .15, .34, 'bois')
    boite(tuple(p + V3(0, .55, 0)), (2 * r_, .06, 2 * r_), c.M['noirci'], biseau=0)
    if etat == 'abime':
        lampe(tuple(p + V3(0, .1, 0)), 3 * c.M['nuit'], (1, .55, .24), .1, 'trou')
        for i in range(3):
            x = -r_ + .09 + i * .17
            hh = math.sqrt(r_ ** 2 - x ** 2)
            c.bois(p + V3(x, 0, -hh), p + V3(x + .03, 0, -hh * .1 + .12 * (i % 2)), .16, .045, m, V3(1, 0, 0), casse=1)
        return
    k = 7
    q = math.radians(ouvert)
    d, o = V3(math.cos(q), -math.sin(q), 0), p + V3(-r_, 0, 0)
    n = V3(-math.sin(q), -math.cos(q), 0)
    for i in range(k):
        # chaque planche est sciée au rond : ses bouts suivent le cercle
        xs = np.linspace(-r_ + i * 2 * r_ / k + .004, -r_ + (i + 1) * 2 * r_ / k - .004, 9)
        hh = np.sqrt(np.maximum(1e-4, (r_ - .012) ** 2 - xs ** 2))
        V, F, fil, j9 = [], [], [], 9
        for e in (.025, -.025):
            for s_ in (-1, 1):
                for x, q_ in zip(xs, hh):
                    V.append(o + d * (x + r_) + n * e + V3(0, 0, s_ * q_))
                    fil.append((s_ * q_ + i * 3.1, x, e))
        A0, A1, B0, B1 = 0, j9, 2 * j9, 3 * j9                       # devant bas, devant haut, derrière bas, derrière haut
        for j in range(j9 - 1):
            F += [(A0 + j, A0 + j + 1, A1 + j + 1, A1 + j), (B0 + j + 1, B0 + j, B1 + j, B1 + j + 1), (A1 + j, A1 + j + 1, B1 + j + 1, B1 + j), (A0 + j + 1, A0 + j, B0 + j, B0 + j + 1)]
        F += [(A0, A1, B1, B0), (A0 + j9 - 1, B0 + j9 - 1, B1 + j9 - 1, A1 + j9 - 1)]
        c.ajoute(m if etat != 'repare' or i > 2 else 'bois-neuf', V, F, fil, c.r.random())
    for t in (-.42, 0, .42):
        c.bois(o + n * .04 + V3(0, 0, t * r_ * .5), o + n * .04 + d * r_ * 1.35 + V3(0, 0, t * r_ * 1.05), .016, .055, 'fer', n, .05, 9, 0, bout=.4)
    g = o + n * .05 + d * r_ * 1.55
    boules(c, [g], .035, 'laiton')
    v = o + n * .032 + d * r_ + V3(0, 0, r_ * .38)
    c.tour([(0, 0), (0, .10)], v, 'oculus', 14, np.stack([d, V3(0, 0, 1), n], 1))
    c.tour([(-.01, .095), (.02, .095), (.02, .12), (-.01, .12)], v, 'laiton', 16, np.stack([d, V3(0, 0, 1), n], 1))


def facade(c, n, etat):
    """Le petit mur de pierre qui retient la terre autour de la porte ; il suit le dos de la butte."""
    _, _, vf, wf = DIM[n]
    L = 2 * (wf + .55)
    u0 = C0[0] - L / 2
    zt = lambda s: np.maximum(.25, dome(u0 + np.asarray(s, float), np.full_like(np.asarray(s, float), vf + .5), n) + .10)
    rp = .60 if n == 2 else .66
    trou = lambda s, z: (np.asarray(s, float) - L / 2) ** 2 + (z - rp - .06) ** 2 > (rp + .20) ** 2
    f = lambda s, z: (z < zt(s)) & trou(s, z)
    br = tache(L / 2 + 1.05, 1.35, .62, .75, 2)
    if etat == 'abime':
        g = f
        f = lambda s, z: g(s, z) & ~br(np.asarray(s, float), z)
    br2 = tache(L / 2 + 1.05, 1.35, .80, .95, 2)
    c.mur((u0, vf + .2), (u0 + L, vf + .2), 0, f, float(zt(np.linspace(0, L, 30)).max()) + .1, .5, chaines=False, neuf=(lambda s, z: bool(br2(np.array(float(s)), np.array(float(z))))) if etat == 'repare' else None)
    porte_ronde(c, (C0[0], vf - .02, rp + .06), rp, 'planche-verte', 0, etat)
    # la petite fenêtre ronde, à gauche
    p = V3(C0[0] - wf - .02, vf - .07, 1.05)
    c.tour([(0, 0), (0, .17)], p, 'oculus', 18, np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]]))
    cercle(c, p, .19, 10, .07, .10, 'bois-clair')
    c.tube([p + V3(-.17, -.02, 0), p + V3(.17, -.02, 0)], .012, 'bois')
    c.tube([p + V3(0, -.02, -.17), p + V3(0, -.02, .17)], .012, 'bois')
    # un auvent de deux planches et la lanterne
    c.tube([(C0[0] + rp + .32, vf + .05, 1.52), (C0[0] + rp + .32, vf - .30, 1.55), (C0[0] + rp + .32, vf - .30, 1.47)], .012) if etat != 'abime' else None
    c.lanterne((C0[0] + rp + .32, vf - .30, 1.47), 16, .85) if etat != 'abime' else None
    lampe((C0[0], vf + .28, .8), 14 * c.M['nuit'], (1, .55, .24), .15, 'terrier')
    # la cheminée minuscule, sur le dos de la butte
    x, y = C0[0] + .9, C0[1] + .35
    z = float(dome(x, y, n))
    c.bois((x, y, z - .3), (x, y, z + (.62 if etat != 'abime' else .10)), .29, .25, 'mortier')         # le cœur du conduit : à cette taille, on verrait le jour entre les pierres
    if etat != 'abime':
        c.cheminee(x, y, z - .3, z + .62, .42, .36, neuf_z=z + .1 if etat == 'repare' else None, pots=1)
    else:
        c.cheminee(x, y, z - .3, z + .18, .42, .36, coiffe=False)
        gravats(c, (x + .5, y - .6, float(dome(x + .5, y - .6, n))), 12, .25, (.10, .2), graine=5)


def haie(c, p, rot, l=1.25, hh=.38, m='bois-clair', casse=False):
    """Un petit obstacle : deux piquets fourchus, une barre."""
    q = rotation(rot)
    p = np.asarray(p, float)
    for g in (-1, 1):
        a = p + q @ V3(g * l / 2, 0, 0)
        c.rond([a - V3(0, 0, .2), a + V3(0, 0, hh)], .034, .028, 'ecorce-b', 8)
        for f in (-1, 1):
            c.rond([a + V3(0, 0, hh - .02), a + q @ V3(0, f * .06, .12) + V3(0, 0, hh)], .020, .015, 'ecorce-b', 6)
    if casse:
        from monde import pente
        sol_ = pente('taniere')
        a, b, e = (p + q @ V3(*k, 0) for k in ((-.05, -.15), (.15, -.4), (.75, -.25)))
        for k in (a, b, e):
            k[2] = sol_(k[0], k[1]) + .03
        c.rond([p + q @ V3(-l / 2 - .05, -.02, hh + .05), a], .030, .026, m, 8)
        c.rond([b, e], .030, .026, m, 8)
    else:
        c.rond([p + q @ V3(-l / 2 - .12, 0, hh + .05), p + q @ V3(l / 2 + .12, 0, hh + .05)], .032, .028, m, 8)
        c.toile(np.array([[p + q @ V3(-l * .3 + u * .22, -.036 * math.cos(v * 3.2) , hh + .085 - v * .24) for u in (0, .5, 1)] for v in np.linspace(0, 1, 8)]), 'toile-sarcelle')


def tronc_creux(c, p, rot=0, L=1.7, R=.36):
    """Un tronc évidé où l'on passe en courant."""
    q = rotation(rot)
    p = np.asarray(p, float) + V3(0, 0, R * .92)
    n = 22
    A_ = np.linspace(0, PI2, n, endpoint=False)
    r = np.random.default_rng(4)
    b = 1 + .05 * np.sin(A_ * 3 + 1) + .025 * np.sin(A_ * 7)
    S = np.linspace(-L / 2, L / 2, 9)
    V, fil = [], []
    for k, t in ((1.0, 0), (.80, 1)):
        for s in S:
            e = (.05 * np.sin(A_ * 4) + .03 * np.sin(A_ * 9)) * (abs(s) > L / 2 - .01)
            for a, bb, ee in zip(A_, b, e):
                V.append(p + q @ V3(s + ee, R * k * bb * math.cos(a), R * k * bb * math.sin(a)))
                fil.append((s, a * R, R * k))
    F = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(8) for j in range(n)]
    c.ajoute('ecorce-b', V[:9 * n], F, np.array(fil[:9 * n]), None, True)
    c.ajoute('bois', V[9 * n:], [f[::-1] for f in F], np.array(fil[9 * n:]), None, True)
    B = []
    W = V[:n] + V[9 * n:10 * n] + V[8 * n:9 * n] + V[17 * n:18 * n]
    for o in (0, 2 * n):
        B += [(o + j, o + (j + 1) % n, o + n + (j + 1) % n, o + n + j) for j in range(n)]
    c.ajoute('bois-clair', W, B, np.array(fil[:n] + fil[9 * n:10 * n] + fil[8 * n:9 * n] + fil[17 * n:18 * n]))
    for g in (-1, 1):
        c.pave(np.asarray(p) + q @ V3(g * L * .3, -.30, -R + .03), (.22, .20, .16), 'moellon', 30 * g)


def souche(c):
    """La vieille souche : le trou s'ouvre entre deux racines."""
    r = np.random.default_rng(6)
    x, y = C0[0], C0[1] + .1
    z = .75
    n = 40
    A_ = np.linspace(0, PI2, n, endpoint=False)
    V, fil = [], []
    P = [(-.55, 1.35), (-.2, 1.05), (.15, .84), (.5, .72), (.85, .67), (1.02, .66)]
    for k, (h_, R) in enumerate(P):
        b = 1 + (.17 - .025 * k) * np.cos(A_ * 7 + .4) + .06 * np.sin(A_ * 3) + .03 * np.sin(A_ * 13)
        for j, a in enumerate(A_):
            hz = z + h_ + (.14 * math.sin(a * 2 + 1) + .05 * math.sin(a * 9) if k == 5 else 0)
            V.append((x + R * b[j] * math.cos(a), y + R * b[j] * math.sin(a), hz))
            fil.append((hz, a * R, 0))
    F = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(5) for j in range(n)]
    c.ajoute('ecorce-b', V, F, np.array(fil), None, True)
    # la coupe, avec un creux au milieu
    T = np.array(V[5 * n:])
    G = [T, T * [1, 1, 1] * .55 + np.array([x, y, z + .96]) * .45, np.array([[x, y, z + .80]] * n)]
    W = np.concatenate(G)
    d = np.hypot(W[:, 0] - x, W[:, 1] - y)
    c.ajoute('bois-gris', W, [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(2) for j in range(n)], np.c_[d * .15, d, W[:, 1]], None, False)
    for i in range(12):
        a = i / 12 * PI2 + r.normal(0, .1)
        if abs(((a - 1.5 * math.pi + math.pi) % PI2) - math.pi) < .24:
            continue
        L = r.uniform(1.0, 1.9)
        Q = []
        for t in np.linspace(0, 1, 9):
            d = .62 + L * t
            w = a + .16 * math.sin(t * 5 + i)
            u, v = x + d * math.cos(w), y + d * math.sin(w)
            Q.append((u, v, max(float(butte(u, v, 1)), 0) + .34 * (1 - t) ** 2 + .05 - .13 * t))
        c.rond(Q, .17 * r.uniform(.8, 1.15), .035, 'ecorce-b', 10)
    # une pousse neuve
    for i in range(4):
        a = .6 + i * .5
        c.rond([(x + .5 * math.cos(a), y + .5 * math.sin(a), z + .95), (x + .62 * math.cos(a), y + .62 * math.sin(a), z + 1.5 + .12 * i)], .016, .006, 'ecorce-b', 6)
        k = 60
        t = r.uniform(.25, 1.05, k)[:, None]
        p0, p1 = V3(x + .5 * math.cos(a), y + .5 * math.sin(a), z + .95), V3(x + .62 * math.cos(a), y + .62 * math.sin(a), z + 1.5 + .12 * i)
        hameau.lierre(p0 + (p1 - p0) * t + r.normal(0, .07, (k, 3)), uni_n(r.normal(0, 1, (k, 3)) + V3(0, 0, .6)), .042, c.M['feuille'], 'pousse')


def tresse(c, p, r_, z0, z1, n=18, m=('bois-clair', 'bois', 'bois-gris'), trous=()):
    """Un mur rond d'osier : des montants, et des brins qui passent devant puis derrière. trous : (angle, z, rayon)."""
    p = np.asarray(p, float)
    for i in range(n):
        a = i / n * PI2
        c.rond([p + V3(r_ * math.cos(a), r_ * math.sin(a), z0 - .1), p + V3(r_ * math.cos(a), r_ * math.sin(a), z1 + .05)], .027, .024, 'ecorce-b', 7)
    for j in range(int((z1 - z0) / .045)):
        z = z0 + .02 + j * .045
        P = []
        for i in range(2 * n + 1):
            a = i / (2 * n) * PI2
            e = (.034 if (i // 2 + j) % 2 else -.034) if i % 2 == 0 else 0
            q = V3((r_ + e) * math.cos(a), (r_ + e) * math.sin(a), z + .006 * math.sin(i * 1.7 + j))
            if any(math.hypot(r_ * (((a - t[0] + math.pi) % PI2) - math.pi), z - t[1]) < t[2] for t in trous):
                if len(P) > 1:
                    c.tube(P, .021, m[j % 3], 5)
                P = []
            else:
                P.append(p + q)
        if len(P) > 1:
            c.tube(P, .021, m[(j * 2) % 3], 5)


def tourelle(c):
    """La tourelle d'osier, plantée dans le dos de la butte ; il y dort par temps sec."""
    x, y = C0[0] + 1.25, C0[1] + .35
    z = float(dome(x, y, 3)) - .25
    p = V3(x, y, 0)
    a = math.radians(256)
    c.tour([(z, .78), (z + 1.95, .78)], (x, y, 0), 'bois', 24)
    tresse(c, p, .84, z, z + 1.95, 18, trous=((a, z + 1.32, .27),))
    w = p + V3(.86 * math.cos(a), .86 * math.sin(a), z + 1.32)
    q = rotation(math.degrees(a) + 90)
    d = Chantier(c.M, c.A, 41)
    d.tour([(0, 0), (0, .23)], (0, .02, 0), 'oculus', 18, np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]]))
    cercle(d, (0, -.02, 0), .25, 12, .08, .16, 'bois-clair')
    d.bois((-.30, -.16, -.32), (.30, -.16, -.32), .30, .05, 'bois-clair')
    d.poser_en(w, math.degrees(a) + 90)
    for zz in (z + .55, z + 1.93):
        c.tube([p + V3(.90 * math.cos(t), .90 * math.sin(t), zz) for t in np.linspace(0, PI2, 33)], .035, 'bois', 7)
    toit_conique(c, (x, y, z + 1.93), 1.32, 1.55, 12, part=.3)
    lampe((x + .2, y - .4, z + 1.4), 8 * c.M['nuit'], (1, .55, .24), .1, 'tourelle')
    return x, y, z


def pont(c):
    """Le perchoir, et le pont de rondins qui le relie à la butte."""
    from monde import pente
    sol_ = pente('taniere')
    px, py, pz = -3.75, -.25, 1.90
    for gx in (-.62, .62):
        for gy in (-.55, .55):
            c.rond([(px + gx * 1.18, py + gy * 1.18, sol_(px + gx * 1.18, py + gy * 1.18) - .4), (px + gx, py + gy, pz + (.95 if gy > 0 else .10))], .085, .065, 'ecorce-b')
    for z in (.75,):
        for g in (-1, 1):
            c.rond([(px - .72, py + g * .60, z), (px + .72, py + g * .60, z + .7)], .040, .034, 'ecorce-b')
            c.rond([(px + g * .69, py - .60, z + .6), (px + g * .69, py + .60, z)], .040, .034, 'ecorce-b')
    for g in (-1, 1):
        c.rond([(px - .85, py + g * .55, pz - .06), (px + .85, py + g * .55, pz - .06)], .06, .055, 'ecorce-b')
    for i in range(12):
        c.rond([(px - .74 + i * .135, py - .80, pz + .03), (px - .74 + i * .135, py + .80, pz + .03)], .062, .058, 'bois-clair', 9)
    c.rond([(px - .66, py + .56, pz + .86), (px + .70, py + .56, pz + .86)], .034, .03, 'ecorce-b')
    # la rampe : une planche à tasseaux
    a, b = V3(px - 1.0, py - 3.05, sol_(px - 1.0, py - 3.05) - .03), V3(px - .25, py - .80, pz + .02)
    d = uni(b - a)
    w = uni(np.cross(d, V3(0, 0, 1)))
    c.bois(a, b, .42, .06, 'bois-clair', None)
    for i in range(9):
        q = a + (b - a) * (i + .6) / 9.5
        n_ = uni(np.cross(w, d))
        c.bois(q - w * .20 + n_ * .05, q + w * .20 + n_ * .05, .045, .035, 'bois')
    c.rond([(px - .62, py - 1.95, sol_(px - .62, py - 1.95) - .3), (px - .62, py - 1.95, float(a[2] + (b[2] - a[2]) * .489) - .09)], .055, .05, 'ecorce-b')
    # le pont
    e = C0[0] - 1.35
    f = float(dome(e, C0[1] - .7, 3))
    A_, B_ = V3(px + .80, py + .15, pz + .03), V3(e, C0[1] - .7, f + .05)
    k = 16
    sag = lambda t: .26 * 4 * t * (1 - t)
    n_ = uni(np.cross(B_ - A_, V3(0, 0, 1)))
    for i in range(k + 1):
        t = i / k
        p = A_ + (B_ - A_) * t - V3(0, 0, sag(t))
        c.rond([p - n_ * .36, p + n_ * .36], .052, .048, 'bois-clair', 8)
    for g in (-1, 1):
        c.tube([A_ + (B_ - A_) * t - V3(0, 0, sag(t) + .045) + n_ * g * .28 for t in np.linspace(0, 1, 17)], .016, 'corde')
        c.tube([A_ + (B_ - A_) * t - V3(0, 0, sag(t) * .9 - .62) + n_ * g * .36 for t in np.linspace(0, 1, 17)], .015, 'corde')
        for t in np.linspace(.08, .92, 8):
            p = A_ + (B_ - A_) * t + n_ * g * .36
            c.tube([p - V3(0, 0, sag(t)), p - V3(0, 0, sag(t) * .9 - .62)], .009, 'corde')
        c.rond([B_ + n_ * g * .36 - V3(0, 0, .5), B_ + n_ * g * .36 + V3(0, 0, .78)], .05, .04, 'ecorce-b')
        c.rond([A_ + n_ * g * .36 - V3(0, 0, .1), A_ + n_ * g * .36 + V3(0, 0, .74)], .045, .038, 'ecorce-b')


def guirlande(c, a, b, k=4, mou=.35):
    a, b = np.asarray(a, float), np.asarray(b, float)
    c.corde(a, b, mou, .008)
    for i in range(k):
        t = (i + .5) / k
        c.lanterne(a + (b - a) * t - V3(0, 0, mou * 4 * t * (1 - t)), 7, .55)


def ecuelle(c, p, m='bois-clair', plein=True):
    c.tour([(0, .07), (.01, .10), (.07, .15), (.075, .14), (.03, .08), (.03, 0)], p, m, 20)


def taniere(M, A, n, etat=None):
    M.setdefault('oculus', mat('gj-oculus', (.16, .20, .17), .15, emit=((1, .55, .22), .12 + 2.2 * (M['nuit'] > 1)), var=.5))
    c = Chantier(M, A, 800)
    vf = DIM[n][2]
    if n == 1:
        souche(c)
        # le trou, sa porte de quatre planches, entre deux racines
        x, y = C0[0], vf + .02
        for g in (-1, 1):
            c.rond([(x + g * .62, y - .55, -.1), (x + g * .52, y - .12, .42), (x + g * .30, y + .10, .92), (x + g * .08, y + .55, 1.25)], .13, .09, 'ecorce-b', 11)
        boite((x, y + .22, .40), (.74, .06, .92), M['noirci'], biseau=0)
        for i in range(4):
            u = -.27 + i * .18
            c.bois((x + u, y + .04, .02), (x + u, y + .04, .80 - .35 * u * u * 6), .045, .172, 'planche-verte', V3(1, 0, 0))
        c.bois((x - .30, y, .24), (x + .30, y, .24), .03, .08, 'bois-clair')
        c.bois((x - .30, y, .58), (x + .30, y, .58), .03, .08, 'bois-clair')
        boules(c, [(x + .24, y - .02, .42)], .028, 'laiton')
        c.pave((x, y - .42, .02), (.80, .52, .10), 'taille', 6)
        c.pave((1.35, -.95, .03), (1.15, .95, .14), 'taille', -14)
        c.rond([(x + 1.25, y - .25, -.2), (x + 1.22, y - .25, 1.12)], .035, .03, 'bois-clair')
        c.tube([(x + 1.22, y - .25, 1.08), (x + 1.02, y - .28, 1.12), (x + 1.02, y - .28, 1.05)], .010)
        c.lanterne((x + 1.02, y - .28, 1.05), 12, .75)
        ecuelle(c, (-.75, -.75, .02))
        haie(c, (-2.1, -1.0, 0), 24, 1.05, .28)
        buche(c, (2.7, .4, 0), .9, .55, 70)
    else:
        facade(c, n, etat)
        c.pave((C0[0], vf - .42, .03), (1.15, .60, .12), 'taille', 3)
        for i in range(6):
            c.pave((C0[0] - .25 * i * (i % 2) + .12 * i, vf - 1.05 - i * .52, .0), (.62, .44, .10), 'taille', 40 * i, .15)
        ecuelle(c, (C0[0] + 1.25, vf - .75, .02))
        buche(c, (C0[0] + 2.55, -.2, 0), 1.1, .7, 38)
        haie(c, (-2.9, -2.2, 0), 22, 1.3, .36, casse=etat == 'abime', m='bois-neuf' if etat == 'repare' else 'bois-clair')
        haie(c, (-2.2, -3.5, 0), 22, 1.3, .48)
        tronc_creux(c, (2.6, -2.2, 0), -28)
    if n == 2:
        for i, h_ in enumerate((.22, .36, .52, .36)):
            c.rond([(-3.6 - .42 * i, -.6 + .15 * i, -.2), (-3.6 - .42 * i, -.6 + .15 * i, h_)], .14, .13, 'ecorce-b', 12)
            c.tour([(h_ + .002, .13), (h_ + .004, 0)], (-3.6 - .42 * i, -.6 + .15 * i, 0), 'bois-clair', 14)
    if n == 3:
        x, y, z = tourelle(c)
        pont(c)
        # une seconde entrée, plus basse, sur le flanc gauche
        c.rond([(2.9, -2.9, -.2), (2.9, -2.9, 2.35)], .055, .042, 'ecorce-b')
        guirlande(c, (2.9, -2.9, 2.28), (x + .1, y - .95, z + 1.85), 4, .30)
        guirlande(c, (-3.1, .30, 2.8), (C0[0] - 1.2, C0[1] - .5, 3.0), 3, .18)
        for i, h_ in enumerate((.25, .42, .60)):
            c.rond([(-1.9 + .45 * i, -4.3 - .05 * i, -.2), (-1.9 + .45 * i, -4.3 - .05 * i, h_)], .15, .14, 'ecorce-b', 12)
            c.tour([(h_ + .002, .14), (h_ + .004, 0)], (-1.9 + .45 * i, -4.3 - .05 * i, 0), 'bois-clair', 14)
    if etat == 'abime':
        gravats(c, (C0[0] + 1.25, vf - .45, 0), 46, .42, (.12, .32), graine=3)
        # la porte, arrachée, en morceaux dans l'herbe
        r = np.random.default_rng(8)
        for i in range(5):
            u = -.45 + i * .19
            hh = math.sqrt(.60 ** 2 - (u) ** 2)
            c.bois((C0[0] - 1.2 + u, vf - 1.15 - hh, .06 + .02 * i), (C0[0] - 1.05 + u, vf - 1.15 + hh, .08 + .03 * i), .045, .16, 'planche-verte', V3(1, 0, .12), casse=int(i in (1, 3)))
        c.bois((C0[0] - 1.62, vf - 1.05, .13), (C0[0] - .7, vf - 1.10, .22), .016, .055, 'fer', V3(0, 0, 1), .05, 9, 0)
    c.poser()


FUMEES = {1: [], 2: [(C0[0] + .9, C0[1] + .35, 2.6)], 3: []}


def sol(u, v, n):
    vf = DIM[n][2]
    d = np.hypot(np.clip(np.abs(u - C0[0]) - (.8 if n == 1 else 1.3), 0, None), np.clip(np.maximum(v - vf - .1, (vf - {1: 1.4, 2: 2.6, 3: 2.8}[n]) - v), 0, None))
    return np.exp(-(d / .7) ** 2) * .85
