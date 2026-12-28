"""La page « La clairière » : crosse de fougère, coccinelle, pomme de pin, muguet, clochette, écureuil, flûte. Le machaon, l'ambre et le cèpe sont dans trouvailles.py."""
from outils import *


def fougere():
    """Deux crosses de fougère : la spirale serrée, ses folioles roulées de chaque côté, les écailles rousses et le duvet d'argent."""
    r = np.random.default_rng(4)
    ve = teinter(mat('crosse', (.2, .3, .08), .45, var=0, bump=.25, scale=260, sss=.15))
    ve.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value = .15
    po, ec = matiere_poil('duvet', .45, .6, .85), matiere_poil('ecaille', .6, .6, .7)

    def une(base, haut, R, tours, q0, g, sens=1):
        n = 620
        a = np.linspace(0, 1, 260)
        t = np.linspace(0, tours * PI2, n - 260)
        # la spirale : partie de la gauche de l'œil, elle passe par-dessus et s'enroule vers l'intérieur
        ray = R * np.exp(-t / (tours * PI2) * 2.05) * (1 - .55 * (t / t[-1]) ** 6)
        c = np.array([sens * R, 0, haut])
        sp = np.stack([c[0] - sens * ray * np.cos(t), 0 * t - .004 * np.sin(t * .5), c[2] + ray * np.sin(t)], 1)
        st = np.stack([-.034 * sens * np.sin(np.pi * a) * (1 - a) + 0 * a, 0 * a, base + (haut - base) * a], 1)
        P = np.concatenate([st, sp[1:], sp[-1:]])
        s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
        P = np.stack([np.interp(np.linspace(0, s[-1], n), s, P[:, k]) for k in range(3)], 1)
        s = np.linspace(0, 1, n)
        q = q0 * np.interp(s, [0, .35, .60, .85, 1], [1.20, 1.0, .82, .46, .22])
        T = norme(np.gradient(P, axis=0))
        B = np.tile([0, 1.0, 0], (n, 1))
        D = np.cross(B, T)
        A = np.linspace(0, PI2, 28, endpoint=False)
        X = np.array([[P[i] + q[i] * (D[i] * math.cos(b) + B[i] * math.sin(b) * 1.05) for b in A] for i in range(n)])
        o = grid('tige', X, ve, close=True)
        K = melanger((.235, .330, .085), (.105, .195, .036), .5 + .5 * np.cos(A)[None] * np.ones((n, 1)))
        K = melanger(K, (.30, .22, .09), np.clip((.16 - s) / .16, 0, 1)[:, None] * np.ones((1, 28)) * .7)
        couleurs(o, K.reshape(-1, 3))
        # les folioles : de petites crosses, deux rangs, de plus en plus serrées vers l'œil
        u, k = .40, 0
        while u < .985:
            i = int(u * (n - 1))
            e = .0142 * np.interp(u, [.40, .52, .75, 1], [.55, 1.05, .82, .30]) * (R / .036)
            for sg in (1, -1):
                m = 34
                b = np.linspace(0, 1.75 * PI2, m)
                rr = e * .52 * np.exp(-b / b[-1] * 1.5)
                cc = P[i] + B[i] * sg * (q[i] * .75 + e * .30) - D[i] * sens * 0 + T[i] * (.0022 * sg)
                ax1, ax2 = norme(D[i] * -1.0 * (1 if sens > 0 else 1)), T[i]
                Z = np.stack([cc + ax1 * (rr[j] * math.cos(b[j]) - e * .10) + ax2 * rr[j] * math.sin(b[j]) + B[i] * sg * (e * .34 * (j / m)) for j in range(m)])
                tt = norme(np.gradient(Z, axis=0))
                bb = B[i] * sg
                qq = e * .235 * np.linspace(1.12, .55, m)
                A2 = np.linspace(0, PI2, 12, endpoint=False)
                Y = np.array([[Z[j] + qq[j] * (np.cross(bb, tt[j]) * math.cos(w) + bb * math.sin(w) * 1.25) * (1 + .20 * math.sin(j * 2.1)) for w in A2] for j in range(m)])
                o = grid('foliole', Y, ve, close=True, sub=1)
                cl = r.uniform(.85, 1.2)
                couleurs(o, np.repeat(melanger(np.array((.215, .335, .070)) * cl, np.array((.330, .420, .130)) * cl, np.linspace(0, 1, m)), 12, 0))
            u += .0195 * np.interp(u, [.40, .75, 1], [1.0, .85, .46])
            k += 1
        # duvet d'argent, et les écailles rousses du pied
        nb = 5200
        i = r.integers(0, n - 1, nb)
        a_ = r.uniform(0, PI2, nb)
        N = D[i] * np.cos(a_)[:, None] + B[i] * np.sin(a_)[:, None]
        poser_poil('duvet', P[i] + N * q[i][:, None], N, T[i] + r.normal(0, .5, (nb, 3)), np.full(nb, .0042) * r.uniform(.6, 1.3, nb), np.tile([.72, .68, .52], (nb, 1)), po, r, couche=.55, rayon=.00013, k=5, meche=.2, taille=.004, fouillis=.45, tombe=.05, courbe=.4)
        nb = 900
        s_ = r.random(nb) ** 1.7 * .42
        i = (s_ * (n - 1)).astype(int)
        a_ = r.uniform(0, PI2, nb)
        N = D[i] * np.cos(a_)[:, None] + B[i] * np.sin(a_)[:, None]
        poser_poil('ecaille', P[i] + N * q[i][:, None], N, T[i], r.uniform(.006, .013, nb), np.array([.30, .135, .050]) * r.uniform(.6, 1.3, (nb, 1)), ec, r, couche=.70, rayon=.00055, k=5, meche=0, fouillis=.30, tombe=.05, courbe=.3)
    a = nouveaux(une, -.150, .056, .0440, 2.30, .0078, 1)
    pose(a, rot=(0, 0, -10), loc=(-.020, -.010, .000), ech=1.12)
    b = nouveaux(une, -.095, .012, .0290, 2.05, .0058, 2, -1)
    pose(b, rot=(0, 9, 14), loc=(.052, .018, -.060), ech=1.10)
    pose([o for o in bpy.data.objects if o.parent is None], loc=(.002, 0, .012), ech=.98)
    return .150


def coccinelle():
    """Coccinelle à sept points sur une feuille : élytres laqués, corselet noir à deux taches blanches."""
    la = teinter(mat('laque', (.5, .05, .02), .20, var=0))
    b = la.node_tree.nodes['Principled BSDF']
    b.inputs['Coat Weight'].default_value = 1
    b.inputs['Coat Roughness'].default_value = .05
    A, B, H = .058, .070, .052                                          # demi-largeur, demi-longueur, hauteur
    points = [(.0, -.80, .25), (.40, -.28, .185), (.68, .20, .150), (.26, .52, .175)]
    nu, nv = 150, 220
    for s in (1, -1):
        U, V = np.meshgrid(np.linspace(0, 1, nu), np.linspace(0, 1, nv))
        ph, th = V * math.pi, U * math.pi * .56                          # de l'avant vers l'arrière ; de la suture au flanc
        y = -np.cos(ph)
        w = np.sin(ph) ** .72
        w = w * (1 - .06 * np.clip(-y, 0, 1))
        x = A * w * np.sin(th) + .0006
        z = H * w * (np.cos(th) * .92 + .08)
        z = np.where(th > math.pi / 2, H * w * .08 - (th - math.pi / 2) * .010, z)
        bord = np.clip((U - .90) / .10, 0, 1)
        X = np.stack([s * (x + .0022 * bord), B * y, z - .0012 * np.exp(-(U / .02) ** 2)], -1)
        o = grid('elytre', X, la, sub=1)
        fx, fy = np.sin(th) * w * 1.0, y
        C = melanger((.70, .052, .008), (.46, .018, .006), np.clip(U * .9 - .2 + .10 * bruit(X.reshape(-1, 3), 60, 3).reshape(U.shape), 0, 1))
        C = melanger(C, (.80, .62, .50), np.clip((.12 - np.hypot((fx - .16) / 1.1, (fy + .985) / .8)) / .03, 0, 1) * .9)
        for px, py, pr in points:
            q = pr if px else .19
            d = np.hypot((fx - px) * (A / .064), (fy - py) * (B / .064)) + .012 * bruit(X.reshape(-1, 3), 90, 5).reshape(U.shape)
            C = melanger(C, (.008, .006, .007), np.clip((q - d) / .022 + .5, 0, 1))
        C = melanger(C, (.010, .006, .006), np.clip((.0011 - x) / .0004, 0, 1))
        couleurs(o, C.reshape(-1, 3))
        o.modifiers.new('t', 'SOLIDIFY').thickness = .0008
    no = teinter(mat('noir', (.01, .01, .01), .25, var=0, bump=.15, scale=500))
    no.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value = .7
    f = Champ().oeuf((0, -.0640, .0135), (.0365, .0190, .0185), k=.004)
    co = lambda V, N: melanger(np.tile([.010, .009, .010], (len(V), 1)), (.86, .80, .68), np.clip((.0092 - np.linalg.norm((V - [0, -.0700, .0135]) * [0, 1, 1] + (np.abs(V[:, :1]) - .0290) * [1, 0, 0], axis=1)) / .0012, 0, 1))
    champ_objet('corselet', f, .0008, no, co)
    f = Champ().oeuf((0, -.0850, .0070), (.0195, .0120, .0125), k=.003).oeuf((0, -.0940, .0030), (.0100, .0060, .0060), k=.004)
    co = lambda V, N: melanger(np.tile([.010, .009, .010], (len(V), 1)), (.86, .80, .68), np.clip((.0034 - np.linalg.norm((V - [0, -.0930, .0140]) * [0, .7, 1] + (np.abs(V[:, :1]) - .0062) * [1, 0, 0], axis=1)) / .0007, 0, 1))
    champ_objet('tete', f, .0006, no, co)
    f = Champ().oeuf((0, .004, .000), (.052, .066, .012), k=.004)
    champ_objet('ventre', f, .0016, no, lambda V, N: np.tile([.010, .008, .008], (len(V), 1)))
    for s in (1, -1):
        oeil_noir((s * .0165, -.0890, .0085), .0046)
        ant = [(s * .0110, -.0955, .0070), (s * .0190, -.1060, .0110), (s * .0265, -.1100, .0120), (s * .0315, -.1130, .0095)]
        tube('ant', ant, .0010, mat('ant', (.25, .12, .05), .5))
        bouler(ant[-1], .0024, mat('massue', (.03, .02, .02), .5), (1, 1.4, 1), 16)
        for y0, y1, x1 in ((-.050, -.088, .066), (-.006, -.012, .084), (.036, .066, .074)):
            a, c = np.array([s * .040, y0, -.001]), np.array([s * x1, y1, -.0150])
            g = (a + c) / 2 + [s * .008, 0, .014]
            for p, q, e0, e1 in ((a, g, .0036, .0030), (g, c, .0026, .0014)):
                champ_objet('patte', Champ().cone(p, q, e0, e1), .0006, no, lambda V, N: np.tile([.010, .008, .008], (len(V), 1)))
            champ_objet('patte', Champ().cone(c, c + [s * .010, (y1 - y0) * .22, -.0005], .0013, .0009), .0005, no, lambda V, N: np.tile([.010, .008, .008], (len(V), 1)))
    be = list(bpy.data.objects)
    pose(be, rot=(5, 0, 38), loc=(-.004, .0, .0165), ech=1.0)
    fv = translucide('feuille', .40, .22, .30, 170, .3)
    fu = feuille((-.150, -.018, -.012), (1, .10, .03), (0, -.10, 1), .330, ovale(.215, .46, .9), fv, (.105, .195, .036), nerfs=8, incl=.36, creux=.16, courbe=.25, ondule=.018, graine=3, nu=61, nv=170, relief=.0016, part=1.6)
    tube('petiole', [(-.150, -.018, -.0125), (-.166, -.020, -.018), (-.178, -.022, -.028)], .0024, mat('petiole', (.16, .22, .06), .5))
    pose([o for o in bpy.data.objects if o.parent is None], rot=(28, 0, -8), loc=(-.004, 0, .000), ech=.98)
    return .165


def pomme_de_pin():
    """Pomme de pin ouverte : les écailles en spirale, chacune avec son écusson et sa petite pointe."""
    r = np.random.default_rng(6)
    m = teinter(mat('ecaille', (.3, .17, .08), .70, var=0, bump=.55, scale=230))
    nb, H = 128, .200
    ov = lambda t: .036 * np.sin(np.pi * (t * .90 + .065)) ** .70
    champ_objet('axe', Champ().chaine([(0, 0, -.088, .010), (0, 0, -.05, .021), (0, 0, .0, .024), (0, 0, .05, .016), (0, 0, .088, .006)], k=.01), .002, m, lambda V, N: np.tile([.055, .030, .016], (len(V), 1)))
    for i in range(nb):
        t = (i + .5) / nb
        t = t ** .92
        a = i * 2.39996
        z = -.094 + H * .94 * t
        e = np.interp(t, [0, .10, .35, .65, .88, 1], [.55, .84, 1.06, .92, .62, .34])
        ouv = np.interp(t, [0, .12, .45, .75, 1], [-.42, -.12, .30, .66, 1.22]) + r.normal(0, .05)
        d = np.array([math.cos(a), math.sin(a), 0])
        c = np.array([-math.sin(a), math.cos(a), 0])
        ax = d * math.cos(ouv) + np.array([0, 0, 1.0]) * math.sin(ouv)
        no = np.cross(ax, c) * -1
        no = no if no[2] > 0 else -no
        L, w0 = .046 * e, .0205 * e
        p0 = d * ov(t) * .22 + np.array([0, 0, z])
        nu, nv = 13, 22
        U, V = np.linspace(-1, 1, nu), np.linspace(0, 1, nv)
        X, K = np.zeros((nv, nu, 3)), np.zeros((nv, nu, 3))
        X2 = np.zeros((nv, nu, 3))
        ton = r.uniform(.82, 1.15)
        for q, v in enumerate(V):
            w = w0 * np.interp(v, [0, .3, .62, .82, .93, 1], [.42, .62, .96, 1, .74, .22])
            for j, u in enumerate(U):
                gal = .22 * w * (u * u)
                recb = .16 * L * max(0, v - .55) ** 1.6 * 2.2
                base = p0 + ax * L * v + c * w * u + no * (gal - recb * 0)
                ep = np.interp(v, [0, .55, .74, .86, .97, 1], [.0012, .0022, .0068, .0084, .0030, .0006]) * e * (1 - .62 * u * u)      # l'écusson, épais au bout
                umb = .0034 * e * math.exp(-((v - .86) / .055) ** 2 - (u / .22) ** 2)
                X[q, j] = base + no * ep * .35
                X2[q, j] = base - no * (ep * .85) + (ax * .55 - no * .55) * umb
                f = np.clip((v - .66) / .10, 0, 1)
                col = melanger(np.array([.150, .070, .032]), np.array([.400, .245, .120]), f * (1 - .35 * abs(u)))
                K[q, j] = col * ton
        Y = np.concatenate([X, X2[:, ::-1]], 1)
        K2 = K[:, ::-1].copy()
        for q, v in enumerate(V):
            for j, u in enumerate(U[::-1]):
                s = math.exp(-((v - .86) / .035) ** 2 - (u / .16) ** 2)
                K2[q, j] = melanger(K2[q, j] * (1.05 + .25 * (abs(u) > .82)), np.array([.215, .175, .135]), s)
        o = grid('ecaille', Y, m, close=True, sub=1)
        couleurs(o, np.concatenate([K, K2], 1).reshape(-1, 3))
    bo = mat('bois', (.110, .070, .042), .9, bump=.9, scale=90, var=.3)
    tube('queue', [(0, 0, -.092), (.004, 0, -.108), (.012, -.003, -.122)], .0072, bo)
    # deux paires d'aiguilles
    ai = mat('aiguille', (.085, .165, .045), .42, var=.12)
    for a, x, l in ((.35, .010, .135), (.62, .012, .118), (2.72, .002, .128), (2.45, .000, .110)):
        b = np.array([x, -.012, -.112])
        d = np.array([math.cos(a), -.28, math.sin(a) * .28 - .06])
        tube('aig', [tuple(b), tuple(b + d * l * .5 + [0, 0, .007]), tuple(b + d * l)], .0015, ai)
    pose(list(bpy.data.objects), rot=(-14, 10, 0), loc=(-.004, 0, .010), ech=1.10)
    return .150


def muguet():
    """Muguet : treize clochettes de porcelaine pendues à leur tige, deux larges feuilles."""
    r = np.random.default_rng(3)
    bl = teinter(mat('clochette', (.9, .9, .85), .42, var=0, sss=.35))
    bl.node_tree.nodes['Principled BSDF'].inputs['Subsurface Radius'].default_value = (.006, .006, .005)
    ve = mat('tige', (.20, .32, .085), .5, var=.12)
    n = 72
    T = np.linspace(0, PI2, n, endpoint=False)

    def clochette(e):
        prof = [(.0004, .0), (.0052, -.0006), (.0096, -.0040), (.0118, -.0090), (.0116, -.0140), (.0106, -.0172), (.0112, -.0196), (.0142, -.0212), (.0160, -.0204), (.0166, -.0188)]
        X, C = [], []
        for k, (q, z) in enumerate(prof):
            v = max(0, (k - 5) / 4)
            l = np.abs(np.cos(3 * T)) ** .6                              # six dents retroussées
            qq = q * (1 - v * .24 * (1 - l)) * (1 + .018 * np.cos(6 * T))
            zz = z + v * .0032 * (1 - l) * (1 if k > 6 else .5)
            X.append(np.stack([qq * np.cos(T), qq * np.sin(T), zz], 1))
            C.append(np.tile(melanger(np.array([.80, .85, .62]), np.array([.93, .92, .86]), min(1, k / 3)), (n, 1)))
        o = grid('clochette', np.array(X) * e, bl, close=True, sub=2)
        couleurs(o, np.concatenate(C))
        o.modifiers.new('t', 'SOLIDIFY').thickness = .0008 * e
        for k in range(6):
            a = k * math.pi / 3
            bouler((.0036 * e * math.cos(a), .0036 * e * math.sin(a), -.0125 * e), .0013 * e, ja, (1, 1, 1.8), 10)
    ja = mat('etamine', (.72, .62, .22), .6)
    H = smooth([(-.012, .006, -.140), (-.016, .000, -.070), (-.012, -.006, .000), (.004, -.010, .060), (.034, -.012, .104), (.072, -.014, .118), (.100, -.016, .108)], 200)
    q = np.linspace(.0026, .0012, 200)
    tan = norme(np.gradient(H, axis=0))
    A = np.linspace(0, PI2, 14, endpoint=False)
    B = np.tile([0, 1.0, 0], (200, 1))
    grid('hampe', np.array([[H[i] + q[i] * (np.cross(B[i], tan[i]) * math.cos(a) + B[i] * math.sin(a)) for a in A] for i in range(200)]), ve, close=True, sub=1)
    for k in range(13):
        u = .46 + .535 * k / 12
        p = H[int(u * 199)]
        s = 1 if k % 2 else -1
        e = np.interp(k, [0, 3, 9, 12], [1.22, 1.22, .92, .55]) * r.uniform(.96, 1.04)
        cote = -1 if u < .80 else 0
        out = np.array([(.020 * cote + (.014 if s > 0 else -.004)) * e, -.012 * e * s - .008, 0]) + [r.normal(0, .001), 0, 0]
        b = p + out + [0, 0, .004 * e]
        c = b + np.array([out[0] * .25, out[1] * .25, -.010 * e])
        tube('ped', [tuple(p), tuple(p + out * .55 + [0, 0, .0075 * e]), tuple(b), tuple(c)], .0007, ve)
        o = nouveaux(clochette, e)
        pose(o, rot=(math.degrees(-out[1]) * 6, math.degrees(out[0]) * -6 + r.normal(0, 4), r.uniform(0, 60)), loc=tuple(c))
    fv = translucide('feuille', .36, .25, .22, 130, .3)
    pf = lambda v: .185 * np.sin(np.pi * np.clip(v * .97 + .015, 0, 1) ** .90) ** .80 + .012 * (1 - v)

    def large(base, d, n_, lon, courbe, g, vr=0, creux=.30):
        o = feuille(base, d, n_, lon, pf, fv, (.080, .175, .034), nerfs=.001, incl=0, courbe=courbe, creux=creux, ondule=.012, graine=g, nu=61, nv=130, relief=.0004, part=1.2, vrille=vr)
        # nervures parallèles, d'un bout à l'autre
        U = np.tile(np.linspace(-1, 1, 61), 130)
        a = o.data.color_attributes['teinte']
        c = np.zeros(len(U) * 4, np.float32)
        a.data.foreach_get('color', c)
        c = c.reshape(-1, 4)
        c[:, :3] *= (1 + .22 * np.cos(U * math.pi * 11))[:, None]
        a.data.foreach_set('color', c.ravel())
    large((-.010, .012, -.146), (-.38, .05, 1), (.45, -1, .05), .262, .32, 3, .35)
    large((-.004, .020, -.146), (.42, .12, 1), (-.35, -1, .10), .215, .50, 5, -.30)
    pose([o for o in bpy.data.objects if o.parent is None], loc=(.004, 0, .012), ech=1.04)
    return .150


def clochette():
    """Clochette de berger : une sonnaille de tôle forgée, pliée et rivetée, brasée de laiton, pendue à son collier de cuir."""
    r = np.random.default_rng(8)
    ml = teinter(mat('tole', (.3, .2, .08), .42, .85, var=0, bump=.55, scale=70))
    cu = mat('cuir', (.150, .066, .028), .5, bump=.7, scale=55, var=.28)
    fe = mat('boucle', (.16, .13, .11), .42, .95, bump=.4, scale=120, var=.3)
    n, k = 260, 90
    T = np.linspace(0, PI2, n, endpoint=False)

    def corps():
        Z = np.linspace(0, 1, k)
        X, C = np.zeros((k, n, 3)), np.zeros((k, n, 3))
        for i, v in enumerate(Z):
            w = np.interp(v, [0, .06, .20, .55, .86, 1], [.030, .046, .056, .062, .058, .060])
            e = np.interp(v, [0, .06, .20, .55, .86, 1], [.012, .024, .036, .046, .044, .046])
            p = 2.7
            c, s = np.cos(T), np.sin(T)
            q = (np.abs(c) ** p + np.abs(s) ** p) ** (-1 / p)
            x, y = w * q * c, e * q * s
            z = np.full(n, .070 - .150 * v)
            P = np.stack([x, y, z], 1)
            co = .0014 * bruit(P, 85, 3) + .0009 * bruit(P, 200, 5)        # martelé
            pli = .0030 * np.exp(-((np.abs(T - math.pi) - .0) / .05) ** 2) + .0030 * np.exp(-((T - 0) / .05) ** 2) + .0030 * np.exp(-((T - PI2) / .05) ** 2)
            N = np.stack([c, s * 1.3, 0 * c], 1)
            X[i] = P + N * (co + pli + .0016 * math.exp(-((v - .985) / .02) ** 2))[:, None]
            b = np.clip(.52 + .80 * bruit(P, 24, 7) + .25 * bruit(P, 110, 9) - .30 * v, 0, 1)
            C[i] = melanger(melanger((.115, .075, .052), (.30, .115, .040), .5 + .5 * bruit(P, 60, 2)), (.560, .360, .130), np.clip((b - .30) / .22, 0, 1))
        o = grid('sonnaille', X, ml, close=True)
        couleurs(o, C.reshape(-1, 3))
        o.modifiers.new('t', 'SOLIDIFY').thickness = .0022
        couleurs(mesh('haut', [tuple(p) for p in X[0]] + [(0, 0, .0725)], [(j, (j + 1) % n, n) for j in range(n)], ml), np.tile([.26, .16, .07], (n + 1, 1)))
        for s in (1, -1):
            for z in (.040, .008, -.026):
                x = np.interp((.070 - z) / .150, [0, .06, .20, .55, .86, 1], [.030, .046, .056, .062, .058, .060])
                bouler((s * (x + .0005) * .985, -.0125, z), .0052, fe, (.62, 1, 1), 20)
        tube('anse', smooth([(-.022, 0, .066), (-.024, 0, .086), (-.012, 0, .101), (.012, 0, .101), (.024, 0, .086), (.022, 0, .066)], 50).tolist(), .0048, fe)
        tube('battant', [(0, 0, .02), (.004, -.003, -.05), (.006, -.004, -.084)], .0040, fe)
        bouler((.006, -.004, -.090), .0125, fe, (1, 1, 1.1), 28)

    def collier():
        """une boucle de cuir passée dans l'anse, piquée de fil clair, fermée par sa boucle de fer"""
        fil = mat('fil', (.56, .43, .26), .8)
        A = np.linspace(-math.pi / 2, 1.5 * math.pi, 220, endpoint=False)
        Q = np.stack([.074 * np.cos(A) * (1 + .10 * np.sin(A)), .010 * np.sin(A), .150 + .058 * np.sin(A)], 1)
        t = norme(np.roll(Q, -1, 0) - np.roll(Q, 1, 0))
        nn = norme(np.cross(np.tile([0, 1.0, 0], (len(Q), 1)), t))
        X = np.array([[Q[i] + nn[i] * a + np.array([0, b, 0]) for a, b in ((.0024, -.0150), (.0032, -.0128), (.0032, .0128), (.0024, .0150), (-.0024, .0150), (-.0026, -.0150))] for i in list(range(len(Q))) + [0]])
        grid('sangle', X, cu, close=True, sub=1)
        for b in (-.0118, .0118):
            for i in range(0, len(Q), 4):
                k = (i + 2) % len(Q)
                for s in (1, -1):
                    tube('point', [tuple(Q[i] + s * nn[i] * .0034 + [0, b, 0]), tuple(Q[k] + s * nn[k] * .0034 + [0, b, 0])], .00065, fil)
        i = 172
        o = Q[i] - nn[i] * .0040
        R = [tuple(o + t[i] * x + np.array([0, y, 0])) for x, y in ((-.014, -.019), (0, -.0195), (.014, -.019), (.015, 0), (.014, .019), (0, .0195), (-.014, .019), (-.015, 0))]
        tube('boucle', R, .0021, fe, True)
        tube('ardillon', [tuple(o + t[i] * -.014 - nn[i] * .001), tuple(o - nn[i] * .0032), tuple(o + t[i] * .015 - nn[i] * .001)], .0015, fe)
        for k in (12, 22, 32):
            bouler(Q[i - k] - nn[i - k] * .0030, .0019, mat('trou', (.02, .012, .008), .9), (1, 1, 1), 12)
    pose(nouveaux(corps), rot=(0, 7, 20), loc=(.002, 0, -.052), ech=1.02)
    pose(nouveaux(collier), rot=(0, -6, 26), loc=(.018, 0, -.052), ech=1.02)
    pose([o for o in bpy.data.objects if o.parent is None], loc=(-.002, 0, .006), ech=1.0)
    return .150


def ecureuil():
    """Écureuil roux assis, la queue en panache dressée derrière lui, une noisette entre les mains."""
    r = np.random.default_rng(14)
    T = dict(roux=(.42, .130, .034), fonce=(.250, .070, .022), ventre=(.80, .72, .58), queue=(.36, .105, .028), patte=(.46, .150, .040), gris=(.30, .20, .13))
    f = Champ()
    f.oeuf((0, .030, -.070), (.044, .050, .046), k=.03, poil=.0115, teinte='roux', sens=(0, .35, -.9))
    f.oeuf((0, .008, -.022), (.0375, .041, .050), k=.03, poil=.0105, teinte='roux', sens=(0, .3, -.95), rot=Matrix.Rotation(.22, 3, 'X'))
    f.oeuf((0, -.013, .049), (.0300, .0335, .0285), k=.022, poil=.0070, teinte='roux', sens=(0, .8, -.35))
    f.cone((0, -.030, .044), (0, -.050, .0365), .0165, .0085, k=.014, poil=.0040, teinte='roux', sens=(0, .95, .15))
    f.paire('oeuf', (.0150, -.018, .0400), (.0120, .0170, .0130), k=.012, poil=.0065, teinte='gris', sens=(.2, .8, -.5))
    f.cone((0, -.010, .034), (0, .000, .002), .0265, .0320, k=.02, poil=.0095, teinte='roux', sens=(0, .2, -1))
    f.paire('cone', (.0170, -.002, .070), (.0215, .000, .0905), .0080, .0036, k=.006, poil=.0048, teinte='fonce', sens=(.1, .1, 1))
    f.paire('oeuf', (.031, .010, -.078), (.0215, .0390, .0370), k=.018, poil=.0095, teinte='roux', sens=(.1, -.1, -1), rot=Matrix.Rotation(-.30, 3, 'X'))
    f.paire('cone', (.032, .014, -.1090), (.030, -.026, -.1125), .0105, .0078, k=.012, poil=.0042, teinte='patte', sens=(0, -1, 0))
    f.paire('cone', (.024, -.008, .006), (.0310, -.030, -.020), .0105, .0082, k=.012, poil=.0062, teinte='roux', sens=(0, -.3, -.9))
    f.paire('cone', (.0310, -.030, -.020), (.0120, -.050, -.0060), .0076, .0052, k=.008, poil=.0038, teinte='patte', sens=(-.5, -.8, .3))
    for k in (-1, 0, 1):
        f.paire('cone', (.0110, -.050, -.0055 + k * .0024), (.0062, -.0610, -.0040 + k * .0052), .0026, .0018, k=.003, poil=.0016, teinte='patte', sens=(-.3, -1, 0))
        f.paire('cone', (.030 + k * .0044, -.028, -.1135), (.030 + k * .0066, -.0415, -.1155), .0040, .0028, k=.004, poil=.0026, teinte='patte', sens=(0, -1, 0))
    yeux = [toucher(f, (s * .006, -.022, .053), (s * .92, -.40, .22)) for s in (1, -1)]
    nez = toucher(f, (0, -.045, .038), (0, -1, .10))

    def robe(P, N, C):
        x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
        n = bruit(P, 110, 2) * .004
        l = np.interp(z, [-.10, -.06, -.01, .02, .038], [.018, .024, .019, .0165, .0100])
        k = np.clip((l + n - x) / .006 + .5, 0, 1) * np.clip((-N[:, 1] + .05) / .25, 0, 1) * (y < .02) * (z < .040) * (z > -.108)
        C = melanger(C, T['ventre'], k)
        k = np.clip((.0125 - np.linalg.norm(P * [0, 1, 1] + np.stack([x, 0 * x, 0 * x], 1) - [abs(yeux[0][0]), yeux[0][1], yeux[0][2]], axis=1)) / .004, 0, 1)
        return melanger(C, (.80, .62, .42), k * .75)

    def ras(P, L):
        g = np.ones(len(P), bool)
        for e in yeux:
            d = np.linalg.norm(P - e, axis=1)
            g &= d > .0068
            L = L * np.clip((d - .003) / .012, .3, 1)
        g &= np.linalg.norm(P - nez, axis=1) > .0036
        return g, L
    fourrure(f, T, r, robe, ras, n=(70000, 80000), rayon=(.00019, .00024), couche=(.78, .68), pas=.0020, taille=.0055)
    # les pinceaux des oreilles
    for s in (1, -1):
        n = 420
        P = np.array([s * .0212, .000, .088]) + r.normal(0, .0021, (n, 3))
        poser_poil('pinceau', P, np.tile([s * .16, .10, 1.0], (n, 1)), np.tile([s * .16, .3, 1.0], (n, 1)), r.uniform(.014, .026, n), np.tile(T['fonce'], (n, 1)) * r.uniform(.6, 1.2, (n, 1)), matiere_poil('p', .45, .55, .7), r, couche=.3, rayon=.00022, k=6, meche=.45, taille=.004, fouillis=.10, tombe=0, courbe=.12)
    # la queue : une arête en S, des poils longs peignés de part et d'autre
    Q = smooth([(.004, .070, -.092), (.012, .104, -.082), (.018, .116, -.040), (.018, .098, .010), (.016, .084, .052), (.014, .092, .092), (.012, .120, .112), (.012, .142, .098)], 120)
    tq = norme(np.gradient(Q, axis=0))
    n = 52000
    u = r.random(n) ** .92
    i = np.clip((u * 119).astype(int), 0, 118)
    p = Q[i] + (Q[i + 1] - Q[i]) * r.random((n, 1))
    a = r.uniform(0, PI2, n)
    no = norme(np.cross(tq[i], [1.0, 0, 0]))
    co = np.cross(no, tq[i])
    N = norme(no * np.sin(a)[:, None] + co * np.cos(a)[:, None] * 1.25)
    L = np.interp(u, [0, .10, .35, .75, .93, 1], [.012, .026, .036, .038, .034, .022]) * r.uniform(.75, 1.1, n)
    k = np.clip(r.random(n), 0, 1)
    C = melanger(np.array(T['queue']), np.array(T['fonce']), k * .8) * r.uniform(.8, 1.2, (n, 1))
    poser_poil('queue', p + N * .0045, N, tq[i], L, C, matiere_poil('q', .42, .55, .55), r, couche=.52, rayon=.00026, k=7, meche=.58, taille=.010, fouillis=.10, tombe=.05, courbe=.25, nuance=.14)
    for e in yeux:
        oeil_noir(e, .0064)
    no_ = mat('nez', (.10, .035, .028), .4, var=0)
    champ_objet('nez', Champ().oeuf(nez, (.0032, .0024, .0024), k=.002), .0004, no_)
    gr = mat('griffe', (.05, .035, .03), .4)
    for s in (1, -1):
        for k in (-1, 0, 1):
            a = np.array([s * (.030 + k * .0066), -.0430, -.1155])
            tube('griffe', [tuple(a), tuple(a + [0, -.0045, .0002]), tuple(a + [0, -.0075, -.0026])], .0007, gr)
    n = 26
    P = np.array([[s * r.uniform(.005, .010), r.uniform(-.048, -.036), r.uniform(.034, .040)] for s in (1, -1) for _ in range(n // 2)])
    poser_poil('moustache', P, norme(P * [1, 0, 0]), np.tile([0, .4, -.1], (n, 1)), r.uniform(.018, .028, n), np.tile([.03, .02, .015], (n, 1)), matiere_poil('m', .4, .5, .9), r, couche=.35, rayon=.00011, k=6, meche=0, fouillis=.22, tombe=.1)
    # la noisette
    noi = teinter(mat('noisette', (.4, .2, .07), .32, var=0, bump=.12, scale=150))
    f = Champ().oeuf((0, -.0635, -.0035), (.0120, .0118, .0130), k=.004).cone((0, -.0635, .0060), (0, -.0640, .0105), .0060, .0012, k=.006)
    def cn(V, N):
        a = np.arctan2(V[:, 1] + .0635, V[:, 0])
        C = melanger((.44, .215, .070), (.27, .105, .030), .5 + .5 * np.sin(18 * a + 2 * bruit(V, 90, 2)))
        return melanger(C, (.58, .43, .26), np.clip((-.0110 - V[:, 2]) / .0015, 0, 1))
    champ_objet('noisette', f, .0006, noi, cn)
    pose(list(bpy.data.objects), rot=(0, 0, -52), loc=(-.018, 0, .004), ech=1.20)
    return .150


def flute():
    """Flûte de sureau : six trous brûlés au fer, le bec taillé, un reste d'écorce et un lien de laine."""
    def champ(P):
        x, y, z = P[..., 0], P[..., 1], P[..., 2]
        s = np.hypot(y, z)
        R = .0165 - .0014 * (x + .15) / .30 + .0006 * np.sin(x * 48) + .0024 * np.exp(-((x + .062) / .010) ** 2)
        d = np.maximum(s - R, np.abs(x) - .150)
        d = np.maximum(d, -(np.maximum(s - .0088, -x - .128)))                                  # l'âme
        d = np.maximum(d, (-x - .150) * .60 + np.clip(-(x + .118), 0, 1) * .62 + (-z - .0145) * .80)         # le dessous du bec, taillé en biais
        for k in range(6):
            c = -.030 + k * .0265 + (.004 if k > 2 else 0)
            d = np.maximum(d, -np.maximum(np.hypot(x - c, y) - .0044, -z))
        w = np.maximum(np.maximum(np.abs(y) - .0062, -z), np.maximum(-(x + .098), (x + .083)))       # la lumière du bec
        d = np.maximum(d, -w)
        return d + .00045 * bruit(P * [.25, 1, 1], 240, 3) + .0005 * bruit(P, 50, 6)
    V, F = volume(champ, (-.154, -.022, -.022), (.154, .022, .022), .00085)
    x, y, z = V[:, 0], V[:, 1], V[:, 2]
    fil = bruit(V * [.10, 1, 1], 420, 2)
    C = melanger((.62, .43, .235), (.42, .255, .115), .5 + .5 * fil)
    C = melanger(C, (.30, .165, .070), np.clip(.35 * bruit(V, 35, 8), 0, 1))
    for k in range(6):
        c = -.030 + k * .0265 + (.004 if k > 2 else 0)
        d = np.hypot(x - c, y)
        C = melanger(C, (.028, .016, .010), np.clip((.0072 - d) / .0026, 0, 1) * (z > 0) * .95)
    C = melanger(C, (.050, .030, .018), np.clip((.0104 - np.hypot(y, z)) / .0008, 0, 1))
    C = melanger(C, (.045, .028, .018), np.clip((.003 - np.maximum(np.maximum(np.abs(y) - .0062, -z), np.maximum(-(x + .098), (x + .083)))) / .003, 0, 1) * .8 * (z > 0))
    ec = np.clip((x - .118 + .006 * bruit(V, 60, 4)) / .004, 0, 1) * (np.hypot(y, z) > .0125)                 # l'écorce laissée au bout
    b = bruit(V * [.6, 1, 1], 130, 5)
    C = melanger(C, melanger((.185, .150, .115), (.090, .072, .055), .5 + .5 * b), ec)
    V = V + np.stack([0 * x, y, z], 1) / np.hypot(y, z)[:, None] * (ec * (.0016 + .0008 * b))[:, None]
    bo = teinter(mat('sureau', (.5, .35, .2), .50, var=0, bump=.25, scale=120))
    bo.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value = .20
    a = nouveaux(objet, 'flute', V, F, bo, C)
    la = mat('laine', (.30, .045, .035), .95, sheen=.5, bump=.9, scale=200, var=.2)
    lb = mat('laine2', (.62, .50, .30), .95, sheen=.5, bump=.9, scale=200, var=.2)
    for k in range(7):
        R = .0178
        a += nouveaux(rope, [(-.0585 + .0033 * (k + t / PI2), R * math.cos(t), R * math.sin(t)) for t in np.linspace(0, PI2, 50)], .0021, la if k in (2, 3, 4) else lb)
    a += nouveaux(rope, smooth([(-.040, .004, .0185), (-.032, -.016, .010), (-.026, -.026, -.012), (-.030, -.024, -.040), (-.022, -.026, -.064)], 60), .0021, la)
    a += nouveaux(rope, smooth([(-.044, .002, .0185), (-.042, -.018, .008), (-.044, -.026, -.014), (-.052, -.024, -.036), (-.050, -.027, -.052)], 60), .0021, lb)
    po = matiere_poil('p', .5, .6, .9)
    r = np.random.default_rng(3)
    for c, col in (((-.022, -.026, -.064), (.34, .05, .04)), ((-.050, -.027, -.052), (.62, .50, .30))):
        n = 260
        a += [poser_poil('gland', np.array(c) + r.normal(0, .0011, (n, 3)), np.tile([0, 0, -1.0], (n, 1)), np.tile([0, 0, -1.0], (n, 1)), r.uniform(.014, .020, n), np.tile(col, (n, 1)), po, r, couche=.2, rayon=.00030, k=5, meche=.2, taille=.004, fouillis=.16, tombe=0, courbe=0)]
    pose(a, rot=(38, 0, 0))
    e = bpy.data.objects.new('incline', None)
    bpy.context.collection.objects.link(e)
    for o in list(bpy.data.objects):
        if o.parent is None and o is not e:
            o.parent = e
    e.rotation_euler = (0, math.radians(-36), math.radians(6))
    e.scale = (1.06,) * 3
    return .150


TOUT = (fougere, coccinelle, pomme_de_pin, muguet, clochette, ecureuil, flute)
