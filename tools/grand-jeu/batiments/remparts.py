"""Les remparts, vus à la porte du sud. Des pieux taillés en une semaine de grand vent ; puis un vrai mur de pierre, où l'on a gardé les pieux là où le mur manquait ;
enfin la porte devient une petite forteresse, pierre et fer. Le linteau de la première porte est encore au-dessus du passage."""
from pieces import *

from monde import h, SITES                                    # le mur suit le terrain

X0, Y0 = SITES['remparts'][0], SITES['remparts'][1]
# le tracé, en coordonnées du bâtiment : la porte au milieu, les deux ailes s'incurvent vers le nord
GAUCHE = [(-2.0, 0), (-6.5, .1), (-11.5, .9), (-17.0, 3.0), (-22.5, 7.2), (-26.0, 13.0)]
DROITE = [(2.0, 0), (6.5, .1), (11.5, .9), (17.0, 2.6), (22.0, 6.0), (25.5, 11.0)]


def z(x, y):
    return h(X0 + x, Y0 + y) - h(X0, Y0)


def segments(P, pas=1.5):
    """Des tronçons courts : chacun est de niveau, le suivant descend ou monte d'une marche, comme un vrai mur sur une pente."""
    Q = [np.array(P[0], float)]
    for a, b in zip(P, P[1:]):
        a, b = np.array(a, float), np.array(b, float)
        k = max(1, int(round(np.linalg.norm(b - a) / pas)))
        Q += [a + (b - a) * (i + 1) / k for i in range(k)]
    return list(zip(Q, Q[1:]))


def pieux(c, P, H=2.75, graine=0, sauf=None, m='ecorce-b', debut=0.0):
    """Une palissade : des troncs côte à côte, taillés en pointe, liés par deux lisses."""
    r = np.random.default_rng(graine)
    s = 0
    for a, b in segments(P, 1.6):
        d = b - a
        L = np.linalg.norm(d)
        d = d / L
        n = V3(d[1], -d[0], 0)
        q = 0
        while q < L - .05:
            R = r.uniform(.095, .145)
            p = a + d * (q + R)
            if not (sauf and sauf(s + q)):
                zz, t = z(*p), H + r.normal(0, .12)
                inc = r.normal(0, .025, 2)
                B = V3(p[0], p[1], zz)
                c.rond([B + V3(0, 0, -.4), B + V3(*(inc * .5), t * .5), B + V3(*inc, t - .34)], R, R * .93, m, 10, .05, False)
                c.rond([B + V3(*inc, t - .35), B + V3(*inc, t - .02)], R * .93, R * .10, 'bois-clair', 10, .03, True)
            q += 2 * R + .008
        for zz in (.75, 2.0):
            if not (sauf and (sauf(s + .3) or sauf(s + L - .3))):
                A_, B_ = V3(*a, z(*a) + zz) - n * .17, V3(*b, z(*b) + zz) - n * .17
                c.rond([A_, B_], .065, .058, m)
        s += L


def reprise(graine):
    """Des pans remontés il y a longtemps, avec la pierre d'une autre carrière : quatre à cinq taches par aile."""
    return lambda s, q: bool(bruit2(np.array([[s * .32 + graine]]), np.array([[q * .55]]), 1.0, 77 + graine)[0, 0] > .42)


def mur_long(c, P, H, ep, m='moellon-r', creneaux=False, breche=None, neuf=None, couv=True, **k):
    s0, vieux = 0, reprise(1 if P[1][0] < 0 else 2)
    for i, (a, b) in enumerate(segments(P, 3.0)):
        L = np.linalg.norm(b - a)
        zz = min(z(*a), z(*b))
        haut = H + abs(z(*a) - z(*b)) * .5
        f = droit(haut)
        if creneaux:
            f = lambda s, q, H_=haut: (q < H_) | ((q < H_ + .62) & ((np.asarray(s) % 1.5) < .85))
        if breche:
            g = f
            f = lambda s, q, g=g, s0=s0: g(s, q) & breche(s0 + np.asarray(s), q)
        ne = (lambda s, q, s0=s0: bool(neuf(s0 + s, q))) if neuf else None
        # de droite à gauche quand on part à gauche : le dehors reste devant (-Y)
        p, q_ = (a, b) if b[0] > a[0] else (b, a)
        if b[0] < a[0]:
            L_ = L
            f0, ne0 = f, ne
            f = lambda s, q, f0=f0, L_=L_: f0(L_ - np.asarray(s), q)
            ne = (lambda s, q, ne0=ne0, L_=L_: ne0(L_ - s, q)) if ne0 else None
        # les tronçons se chevauchent d'une demi-pierre : pas de joint droit de haut en bas
        w_ = uni(np.r_[np.asarray(q_) - np.asarray(p), 0])[:2] * .16
        c.mur(np.asarray(p) - w_, np.asarray(q_) + w_, zz, f, haut + (.65 if creneaux else 0), ep, m, pied=.6, chaines=False, neuf=ne, mort='mortier-r', rang=(.13, .44), lg=(.18, .95), varie=.38, creux=-.03, taillee=True, arase=couv and not creneaux,
              autre=lambda s, q, s0=s0: vieux(s0 + s, q), **k)
        if couv and not creneaux:
            d = uni(np.r_[np.asarray(q_) - np.asarray(p), 0])
            x = .0
            while x < L - .1:
                t = min(c.r.uniform(.45, .8), L - x)
                w = np.asarray(p) + d[:2] * (x + t / 2)
                s_ = s0 + (x + t / 2 if b[0] > a[0] else L - x - t / 2)
                if not breche or breche(np.array([s_]), np.array([haut - .1]))[0]:
                    c.pave((w[0], w[1], zz + haut + .06), (t - .02, ep + .20, .15), 'taille-neuve' if neuf and neuf(s_, haut - .1) else 'taille', math.degrees(math.atan2(d[1], d[0])), .05)
                x += t
        s0 += L


def vantail(c, x, y, sens, l=1.55, hh=2.7, m='bois-clair', ouvert=62, fer=1, zz=0.0, planche=.22):
    """Un battant de porte, sur ses pentures."""
    q = math.radians(ouvert)
    d = V3(-sens * math.cos(q), math.sin(q), 0)
    n = V3(math.sin(q) * -sens, -math.cos(q), 0)
    p = V3(x, y, zz + .06)
    for i in range(int(round(l / planche))):
        u = (i + .5) * planche
        c.bois(p + d * u, p + d * u + V3(0, 0, hh + c.r.normal(0, .012)), .07, planche - .012, m, d)
    for t in (.35, hh - .4) if fer < 2 else (.30, .95, 1.6, hh - .35):
        if fer:
            for g in (-1, 1):
                c.bois(p + n * .045 * g + V3(0, 0, t), p + d * l * .95 + n * .045 * g + V3(0, 0, t), .016, .10, 'fer', V3(0, 0, 1), .05, 9, 0, bout=.5)
            if fer > 1:
                for i in range(7):
                    for g in (-1, 1):
                        w = p + d * (.12 + i * .21) + n * .058 * g + V3(0, 0, t)
                        c.blocs([w], [np.eye(3)], [(.045, .045, .045)], 'fer', jeu=0, bosse=0)
        else:
            c.bois(p + n * .06 + V3(0, 0, t), p + d * l + n * .06 + V3(0, 0, t), .05, .13, 'bois')
    if fer < 2:
        c.bois(p + n * .06 + V3(0, 0, .42), p + d * (l - .05) + n * .06 + V3(0, 0, hh - .5), .05, .12, 'bois')


def linteau_ancien(c, y, zz, L=4.6):
    """Le tronc qui coiffait la première porte, avec le signe des passeurs gravé : un arc et un trait."""
    c.rond([(-L / 2, y, zz), (-.6, y, zz + .05), (L / 2, y, zz + .02)], .20, .175, 'ecorce-b', 14)
    c.bois((-.42, y - .20, zz + .03), (.42, y - .20, zz + .03), .03, .24, 'bois-clair', V3(0, 0, 1), .1)
    c.tube([(-.20 * math.cos(t) - .0, y - .225, zz - .04 + .11 * math.sin(t)) for t in np.linspace(0, math.pi, 9)], .012, 'charbon')
    c.tube([(-.28, y - .225, zz - .055), (.28, y - .225, zz - .055)], .010, 'charbon')


PIERRE = dict(m='moellon-r', mort='mortier-r', rang=(.15, .42), lg=(.20, .85), varie=.35, creux=-.03, taillee=True)


def fortin(c):
    """La porte du niveau 3 : deux piles, un arc, une chambre de garde en bois et ardoise, une herse."""
    M = c.M
    for g in (-1, 1):
        x = g * 2.72
        c.mur((x - 1.12, -1.15), (x + 1.12, -1.15), 0, droit(5.0), 5.0, .56, **PIERRE)
        c.mur((x + 1.12, 1.75), (x - 1.12, 1.75), 0, droit(5.0), 5.0, .56, **PIERRE)
        c.mur((x + 1.12 - .28, -1.4), (x + 1.12 - .28, 2.0), 0, droit(5.0), 5.0, .56, **PIERRE)
        c.mur((x - 1.12 + .28, 2.0), (x - 1.12 + .28, -1.4), 0, droit(5.0), 5.0, .56, **PIERRE)
        # contreforts en glacis, ceinturés de fer
        for k in range(8):
            t = .38
            c.pave((x + g * .55, -1.62 + k * .055, .16 + k * t), (.78 - .02 * k, .72 - .085 * k, t - .012), 'taille', 0, .03)
        for zz in (1.55, 3.85):
            c.bois((x - 1.16, -1.545, zz), (x + 1.16, -1.545, zz), .03, .12, 'fer', V3(0, 0, 1), .05, 9, 0)
            for q in (-1.0, -.35, .3, .95):
                c.bois((x + q, -1.565, zz - .22), (x + q, -1.565, zz + .22), .05, .03, 'fer', V3(1, 0, 0), .1, 9, 0)
    # le passage voûté
    for y in (-1.15, 1.75):
        c.mur((-1.75, y), (1.75, y), 0, perce(droit(5.0), (.12, 3.38, -1, 2.0, 1.35)), 5.0, .60, chaines=False, **PIERRE)
        c.arc((-1.75, y), (1.75, y), 0, 1.75, 3.26, 2.0, 1.35, .60, n=13, haut=.38)
    boite((0, .3, 3.62), (3.4, 2.6, .2), M['noirci'], biseau=0)
    # la herse, relevée aux deux tiers
    for i in range(9):
        x = -1.44 + i * .36
        c.bois((x, -.62, 3.5), (x, -.62, 1.92), .06, .06, 'fer', None, .1, 9, 0)
        c.bois((x, -.62, 1.93), (x, -.62, 1.72), .06, .06, 'fer', None, .1, 9, 0, bout=.05)
    for zz in (2.15, 2.60, 3.05):
        c.bois((-1.6, -.645, zz), (1.6, -.645, zz), .05, .07, 'fer', None, .1, 9, 0)
    linteau_ancien(c, -1.62, 3.98, 4.2)
    for g in (-1, 1):
        c.pave((g * 1.75, -1.55, 3.70), (.34, .56, .26), 'taille')
        c.bride((g * 1.72, -1.62, 4.0), (1, 0, 0), .39, .39)
    # la chambre de garde, en encorbellement
    zz, L, l, H = 5.12, 8.0, 4.0, 1.75
    for x in np.linspace(-3.8, 3.8, 11):
        c.bois((x, -2.05, zz), (x, 2.35, zz), .19, .23)
        c.bois((x, -1.45, zz - .68), (x, -1.98, zz - .08), .13, .14)
    y0, y1 = -2.0, 2.3
    zc = zz + .13
    baie = lambda s, q: ~((q > .72) & (q < 1.28) & ((np.asarray(s) % 1.6) > .55) & ((np.asarray(s) % 1.6) < 1.12))
    c.planches((-L / 2, y0, zc), (L / 2, y0, zc), (0, 1, 0), y1 - y0, 'bois-clair', .05, .2)
    for (p0, p1), k in ((((-L / 2, y0), (L / 2, y0)), 0), (((L / 2, y0), (L / 2, y1)), 1), (((-L / 2, y1), (-L / 2, y0)), 2)):
        p0, p1 = V3(*p0, zc), V3(*p1, zc)
        d = uni(p1 - p0)
        lg = np.linalg.norm(p1 - p0)
        c.planches(p0, p0 + V3(0, 0, .74), d, lg, 'bois-clair', .04, .19)
        c.planches(p0 + V3(0, 0, 1.30), p0 + V3(0, 0, H), d, lg, 'bois-clair', .04, .19)
        q = 0
        while q < lg:
            w = min(.62, lg - q)
            c.planches(p0 + d * q + V3(0, 0, .74), p0 + d * q + V3(0, 0, 1.30), d, w, 'bois-clair', .04, .19)
            q += 1.23
        for q in np.linspace(0, lg, int(lg / 1.33) + 1):
            c.bois(p0 + d * q, p0 + d * q + V3(0, 0, H), .17, .17)
        for t in (.06, .72, 1.32, H - .05):
            c.bois(p0 - d * .08 + V3(0, 0, t), p1 + d * .08 + V3(0, 0, t), .21, .12)
    d = Chantier(M, c.A, 12)
    d.deux_pans(L, y1 - y0, zc + H, 1.75, .55, .42, m='ardoise-b', m2='ardoise-b', lb=.20, pureau=.19, ep=.016)
    d.poser_en((0, (y0 + y1) / 2, 0))
    for g in (-1, 1):
        for q in range(9):
            y = y0 + .25 + q * .48
            t = 1.75 * (1 - abs(y - .15) / 2.15) - .06
            if t > .1:
                c.bois((g * L / 2, y, zc + H), (g * L / 2, y, zc + H + t), .46, .04, 'bois-gris', V3(1, 0, 0))
    lampe((-1.6, .1, zc + 1.2), 40 * M['nuit'], (1, .55, .24), .2, 'garde')
    lampe((1.8, .1, zc + 1.2), 40 * M['nuit'], (1, .55, .24), .2, 'garde')
    # deux grandes lanternes de fer
    for g in (-1, 1):
        c.tube([(g * 2.35, -1.45, 3.25), (g * 2.35, -2.15, 3.35), (g * 2.35, -2.22, 3.27)], .022)
        c.tube([(g * 2.35, -1.45, 2.85), (g * 2.35, -1.95, 3.28)], .014)
        c.lanterne((g * 2.35, -2.20, 3.26), 40, 1.45)
    for g in (-1, 1):
        vantail(c, g * 1.60, -.15, g, 1.54, 2.75, 'bois', 74, 2)


def remparts(M, A, n, etat=None):
    c = Chantier(M, A, 400)
    M.setdefault('ardoise-b', matiere_bois('gj-ardoise-b', (.050, .056, .064), (.135, .142, .150), 0, (.55, 1.5), .4, mousse=.7, rug=.62))
    M['ecorce-b-neuf'] = M['bois-neuf']
    if n == 1:
        pieux(c, GAUCHE, 2.7, 1)
        pieux(c, DROITE, 2.7, 2)
        for g in (-1, 1):
            c.rond([(g * 1.85, 0, -.5), (g * 1.83, .02, 3.75)], .20, .175, 'ecorce-b', 13)
            c.rond([(g * 1.85, 1.5, -.2), (g * 1.83, .12, 2.5)], .10, .085, 'ecorce-b')
            c.ligature((g * 1.84, 0, 3.32), (0, 0, 1), .20, 7)
        linteau_ancien(c, -.22, 3.32)
        vantail(c, 1.62, .05, 1, 1.55, 2.35, 'bois-gris', 66, 0)
        vantail(c, -1.62, .05, -1, 1.55, 2.35, 'bois-gris', 24, 0)
        c.lanterne((1.15, -.24, 3.10), 24, 1.1)
        # des fagots d'épines devant, des pieux encore à tailler
        for i, x in enumerate((-6.0, -4.1, 4.4, 6.6)):
            r = np.random.default_rng(50 + i)
            for k in range(42):
                a, e = r.uniform(0, PI2), r.uniform(.1, .9)
                p = V3(x + r.normal(0, .42), -.95 + r.normal(0, .16), z(x, -.95) + .05 + abs(r.normal(0, .22)))
                q = V3(math.cos(a) * math.cos(e), .5 * math.sin(a) * math.cos(e), math.sin(e) * .7) * r.uniform(.3, .7)
                c.rond([p - q * .5, p + q * .1 + r.normal(0, .03, 3), p + q * .6], .011, .004, 'ecorce-b', 5, .05, False)
        for i in range(5):
            y = -2.2 - .27 * (i % 3)
            zz = z(4.6, y) + .13 + .22 * (i // 3)
            c.rond([(3.2, y, zz), (6.0, y + .06, zz + .02)], .12, .11, 'ecorce-b', 10)
        c.rond([(-2.9, -1.4, .45), (-2.55, -1.15, 0)], .02, .02, 'bois-clair')
    elif n == 2:
        br = ne = None
        if etat:
            t = tache(3.2, 1.75, 1.35, 1.75, 6, .22)
            br = (lambda s, q: ~t(s, q)) if etat == 'abime' else None
            t2 = tache(3.2, 1.75, 1.50, 1.95, 6, .22)
            ne = (lambda s, q: bool(t2(np.array(s), np.array(q)))) if etat == 'repare' else None
        mur_long(c, GAUCHE[:4], 2.45, .85, breche=br, neuf=ne)
        mur_long(c, DROITE[:4], 2.45, .85)
        # le mur s'arrête là où l'on a manqué de pierre : les pieux du début ferment le reste
        pieux(c, GAUCHE[3:], 2.6, 1)
        pieux(c, DROITE[3:], 2.6, 2)
        # une rangée de pieux courts, couchés vers le dehors, au-dessus du mur
        r = c.r
        for P, sg in ((GAUCHE[:4], -1), (DROITE[:4], 1)):
            s = 0
            for a, b in segments(P, .62):
                m_ = (a + b) / 2
                s += np.linalg.norm(b - a)
                if etat and sg < 0 and 1.6 < s < 5.0 and etat == 'abime':
                    continue
                ze = z(*m_) + 2.35
                neu = etat == 'repare' and sg < 0 and 1.6 < s < 5.0
                e = V3(0, -1, 0)
                c.rond([V3(*m_, ze) + V3(0, .25, -.05), V3(*m_, ze) + e * .78 + V3(r.normal(0, .04), 0, .72)], .058, .010, 'bois-neuf' if neu else 'bois-gris', 8)
        for g in (-1, 1):
            x = g * 2.1
            c.cheminee(x, 0, -.4, 3.55, 1.12, 1.02, 'moellon', False, prof=1.30)
            c.pave((x, 0, 3.62), (1.30, 1.45, .18), 'taille')
            c.pave((x, 0, 3.80), (1.0, 1.1, .20), 'taille')
            for q in range(9):
                t = .40
                c.pave((x - g * .44, -.52, .15 + q * t), (.40 if q % 2 else .62, .40 if q % 2 else .30, t - .012), 'taille')
        linteau_ancien(c, -.30, 3.32, 3.8)
        c.bois((-1.7, .15, 3.32), (1.7, .15, 3.32), .30, .32)
        vantail(c, 1.55, .15, 1, 1.50, 2.85, 'bois-clair', 70, 1)
        vantail(c, -1.55, .15, -1, 1.50, 2.85, 'bois-clair', 34, 1)
        for g in (-1, 1):
            c.tube([(g * 2.1, -.68, 2.75), (g * 2.1, -1.05, 2.80), (g * 2.1, -1.08, 2.74)], .016)
            c.lanterne((g * 2.1, -1.07, 2.73), 26, 1.15)
        if etat == 'abime':
            gravats(c, (-5.2, -1.4, z(-5.2, -1.4)), 95, 1.05, (.16, .46), graine=4)
            gravats(c, (-5.0, .4, z(-5, .4)), 60, .8, (.18, .48), graine=5)
            for i in range(5):
                a = r.uniform(-.5, .5)
                p = V3(-5.8 + i * .5, -1.9 - .22 * i, z(-5, -2) + .16)
                c.rond([p, p + V3(1.1 * math.cos(a), 1.1 * math.sin(a), .12 * (i % 3))], .058, .012, 'bois-gris', 8)
        elif etat == 'repare':
            # l'échafaudage est encore là, et le tas de pierres qui reste
            for x in (-6.6, -4.9, -3.2):
                c.rond([(x, -1.35, z(x, -1.35) - .3), (x, -1.35, 3.25)], .055, .045, 'bois-clair')
                c.rond([(x, -1.42, 1.45), (x, -.35, 1.45)], .045, .04, 'bois-clair')
                c.ligature((x, -1.35, 1.45), (0, 0, 1), .055, 4)
            c.rond([(-6.9, -1.40, 2.45), (-2.9, -1.40, 2.45)], .04, .036, 'bois-clair')
            c.planches((-6.9, -1.35, 1.52), (-2.9, -1.35, 1.52), (0, 1, 0), .78, 'bois-neuf', .045, .24)
            gravats(c, (-7.9, -1.6, z(-7.9, -1.6)), 26, .5, (.18, .36), 'moellon-neuf', graine=6)
    else:
        for P in (GAUCHE, DROITE):
            Q = [(P[0][0] * 1.92, 0)] + P[1:]
            mur_long(c, Q, 3.55, 1.0, creneaux=True)
            # le chemin de ronde, en bois, côté village
            for a, b in segments(Q[:-1], 2.4):
                n_ = uni(V3(-(b - a)[1], (b - a)[0], 0))
                n_ = n_ if n_[1] > 0 else -n_
                A_, B_ = V3(*a, z(*a) + 2.75) + n_ * .45, V3(*b, z(*b) + 2.75) + n_ * .45
                c.planches(A_, B_, n_, 1.05, 'bois-clair', .05, .21)
                c.rond([A_ + n_ * .95 + V3(0, 0, -3.0), A_ + n_ * .95 + V3(0, 0, .95)], .08, .07, 'ecorce-b')
                c.rond([A_ + n_ * .95 + V3(0, 0, .92), B_ + n_ * .95 + V3(0, 0, .92)], .045, .04, 'ecorce-b')
            # ancres de fer, contreforts
            s = 0
            for a, b in segments(Q, 4.6):
                m_ = V3(*((a + b) / 2), 0)
                d = uni(V3(*(b - a), 0))
                n_ = V3(d[1], -d[0], 0) * (1 if d[0] > 0 else -1)
                zz = z(m_[0], m_[1])
                w = V3(a[0], a[1], z(*a)) + d * .3
                ang_ = math.degrees(math.atan2(d[1], d[0]))
                for k in range(7):
                    c.pave(w + n_ * (.62 - .05 * k) + V3(0, 0, .12 + k * .38), (.80, .62 - .06 * k, .37), 'taille', ang_, .03)
                for t in (1.5, 2.7):
                    p = m_ + n_ * .545 + V3(0, 0, zz + t)
                    c.bois(p - d * .34 - V3(0, 0, .34), p + d * .34 + V3(0, 0, .34), .03, .085, 'fer', n_, .05, 9, 0)
                    c.bois(p + d * .34 - V3(0, 0, .34), p - d * .34 + V3(0, 0, .34), .034, .085, 'fer', n_, .05, 9, 0)
        fortin(c)
    pavage(c, lambda x, y: float(np.exp(-(x / 1.7) ** 6 - ((y + .3) / {1: 1.0, 2: 3.2, 3: 5.6}[n]) ** 6)) * (.5 if n == 1 else 1), -2.2, 2.2, -6.5, 5.5, h=z)
    c.poser()


def sol(u, v, n):
    d = np.hypot(np.clip(np.abs(u) - 2.2, 0, None), np.clip(np.abs(v) - 2.6, 0, None))
    lg = np.exp(-((np.minimum(np.abs(hameau.distance(u, v, GAUCHE)), np.abs(hameau.distance(u, v, DROITE)))) / 1.0) ** 4) * .75
    return np.maximum(np.exp(-(d / .8) ** 2), lg)
