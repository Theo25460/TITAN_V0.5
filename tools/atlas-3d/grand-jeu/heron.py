"""Le Grand Héron, premier Effacé de l'Aube, et le héron cendré qu'il redevient.

Un seul modèle : l'Effacé a les pattes et le cou étirés, le plumage en cendre, le flanc ouvert sur le vide. Chaque pose se donne par le corps, la tête et
les deux pieds ; pattes et cou suivent. Il regarde vers -Y, comme les autres animaux. Unités : mètres d'un vrai héron, puis `ech`.
usage : heron.py essai [efface|apaise]
"""
from plumes import *
from decors import vide

EFFACE = dict(nom='efface', tibia=.285, tarse=.335, corps=.655, tangage=-24, cendre=.86,
              cou=[(-.12, .10), (-.205, .10), (-.235, .22), (-.165, .36), (-.185, .485), (-.265, .535)], tete=20,
              dos=(.30, .325, .345), aile=(.215, .235, .255), sombre=(.045, .050, .058), clair=(.52, .54, .55), noir=(.020, .023, .027), bec=(.17, .175, .17), patte=(.060, .062, .060))
APAISE = dict(nom='apaise', tibia=.180, tarse=.170, corps=.435, tangage=-34, cendre=0.0,
              cou=[(-.125, .11), (-.185, .13), (-.175, .23), (-.120, .325), (-.130, .410), (-.170, .455)], tete=4,
              dos=(.265, .325, .400), aile=(.185, .240, .320), sombre=(.030, .036, .055), clair=(.78, .77, .73), noir=(.012, .014, .022), bec=(.62, .36, .07), patte=(.205, .165, .085))


def Rx(a):
    c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
    return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])


def Ry(a):
    c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
    return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])


def Rz(a):
    c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])


# profil du corps : y (vers l'arrière), rayon, hauteur de l'axe
YB = np.array([-.175, -.150, -.10, -.03, .05, .12, .18, .235])
RB = np.array([.030, .049, .066, .075, .071, .056, .036, .012])
ZB = np.array([.020, .016, .006, .0, .0, .004, .008, .010])


def corps_p(y, a, gonfle=0.0):
    """Point et normale du corps : y le long de l'axe, a l'angle (0 à droite du corps, 90 au-dessus)."""
    r = np.interp(y, YB, RB) + gonfle
    z = np.interp(y, YB, ZB)
    n = np.stack([np.cos(a), 0 * a, np.sin(a)], -1)
    d = (np.interp(y + .01, YB, RB) - np.interp(y - .01, YB, RB)) / .02
    P = np.stack([np.cos(a) * r * .86, y + 0 * a, z + np.sin(a) * r * 1.10], -1)
    N = norme(np.stack([n[..., 0], -d, n[..., 2]], -1))
    return P, N


class Heron:
    def __init__(s, M, loc=(0, 0, 0), rot=0, ech=1.0, graine=4):
        s.M, s.ech = M, ech
        s.ef = M['nom'] == 'efface'
        r = s.r = np.random.default_rng(graine)
        avant = set(bpy.data.objects)
        c = {k: np.array(M[k]) for k in ('dos', 'aile', 'sombre', 'clair', 'noir', 'bec', 'patte')}
        s.c = c
        pl = matiere_plume('plume-' + M['nom'], M['cendre'])
        corne = mat('corne-' + M['nom'], (.5, .5, .5), .42, var=0, bump=.4, scale=60)
        at = corne.node_tree.nodes.new('ShaderNodeAttribute')
        at.attribute_name = 'teinte'
        corne.node_tree.links.new(at.outputs['Color'], corne.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
        trou = lambda P: np.sin(P[:, 1] * 38 + 1.3) + np.sin(P[:, 2] * 47 + P[:, 1] * 21) + .7 * np.sin(P[:, 1] * 83 + 2 * np.sign(P[:, 0]))
        garde = lambda P, k=0: (trou(P) + r.normal(0, .30, len(P)) + k + 1.5 * np.exp(-((P[:, 1] + .01) / .07) ** 2 - ((P[:, 2] + .01) / .045) ** 2) < .55) if s.ef else np.ones(len(P), bool)
        ar = np.array([0, 1., 0])

        # --- corps : le duvet, puis l'aile repliée de chaque côté, puis les longues plumes du dos
        lot = Lot(graine)
        for i, y in enumerate(np.linspace(.20, -.165, 44)):
            a = np.linspace(0, PI2, 34, endpoint=False) + (i % 2) * .09 + r.normal(0, .03, 34)
            P, N = corps_p(np.full(34, y) + r.normal(0, .003, 34), a)
            k = garde(P, .15)
            P, N = P[k], N[k]
            hau = N[:, 2:3]
            C = c['clair'] * np.clip(.55 - .6 * hau, .25, 1) + c['dos'] * np.clip(.45 + .6 * hau, 0, .75)
            D = ar + [0, 0, -.14] + N * .22 + r.normal(0, .07, (len(P), 3))
            lot.plus(P, D, N, .040 * r.uniform(.8, 1.25, len(P)), .0095, .1, C, C * .9)
        s.aile_ = []
        for sg in (-1, 1):
            # rangs de l'aile : (avance, hauteur, nombre, longueur, largeur, couleur du pied, couleur du bout)
            for j, (y0, y1, z0, z1, n, lg, la, c0, c1, ep) in enumerate((
                    (-.085, .185, -.016, .016, 15, .150, .0145, c['sombre'], c['noir'], .010),                          # rémiges, les plus longues
                    (-.095, .150, -.006, .026, 17, .125, .0140, c['aile'] * .8, c['sombre'], .014),
                    (-.110, .115, .006, .037, 18, .085, .0135, c['aile'], c['aile'] * .72, .018),
                    (-.120, .080, .018, .049, 18, .060, .0120, c['aile'] * 1.08, c['aile'] * .82, .021),
                    (-.128, .050, .030, .060, 17, .048, .0110, c['aile'] * 1.15, c['aile'] * .9, .023),
                    (-.134, .020, .043, .069, 15, .040, .0100, c['dos'], c['aile'], .024),
                    (-.138, -.03, .056, .076, 11, .034, .0095, c['noir'] * 1.4, c['dos'] * .7, .024))):
                q = np.linspace(0, 1, n)
                y = y0 + (y1 - y0) * q + r.normal(0, .003, n)
                z = z0 + (z1 - z0) * q ** 1.3
                R = np.interp(y, YB, RB)
                x = np.sqrt(np.clip(1 - (z / (R * 1.10 + .012)) ** 2, .05, 1)) * R * .86 + ep
                P = np.c_[sg * x, y, z]
                N = norme(np.c_[np.full(n, sg * 1.0), np.full(n, .05), .35 + z * 9])
                D = np.c_[-sg * (.10 + .22 * q), np.ones(n), -.30 + .22 * q] + r.normal(0, .035, (n, 3))
                k = garde(P, -.05 if j else -.6)
                lot.plus(P[k], D[k], N[k], (lg * r.uniform(.88, 1.12, n))[k], la, .10, c0, c1)
        # plumes du dos, longues et fines, qui retombent sur l'aile
        n = 74 if s.ef else 58
        q, a = r.uniform(0, 1, n), np.radians(r.uniform(38, 142, n))
        P, N = corps_p(-.125 + .20 * q, a, .012)
        long = r.uniform(.10, .19, n) * (1.35 if s.ef else 1)
        D = ar + np.c_[N[:, 0] * .30, 0 * q, -.18 - .1 * q] + r.normal(0, .06, (n, 3))
        lot.plus(P, D, N, long, .0042, .55 if s.ef else .34, c['dos'] * 1.1, c['clair'], .9)
        # queue
        q = np.linspace(-1, 1, 9)
        lot.plus(np.c_[q * .018, np.full(9, .195), .006 - .006 * q ** 2], np.c_[q * .16, np.ones(9), np.full(9, -.12)], (0, 0, 1), .105, .016, .06, c['aile'], c['sombre'])
        lot.finir(.17 if s.ef else .06)
        s.corps = Peau('plumage', lot.points(), lot.F, pl, lot.col, lot.uv)
        s.lot_corps = lot
        # l'intérieur : plein chez l'oiseau, une cage de roseaux chez l'Effacé
        y, a = np.linspace(-.17, .22, 26), np.linspace(0, PI2, 28, endpoint=False)
        A, B = np.meshgrid(y, a, indexing='ij')
        if s.ef:
            V, F = [], []
            roseau = mat('roseau-gris', (.150, .152, .142), .8, var=.35, bump=.6, scale=60)
            nn = 0
            for y_ in np.linspace(-.145, .165, 12):
                t = np.linspace(-.5 * math.pi, 1.5 * math.pi, 30)
                C, _ = corps_p(y_ + .016 * np.sin(t), t, -.006)
                W = tuyau(C, np.full(30, .0024) * (1 + .3 * np.sin(t * 5 + y_ * 90)), 6)
                V.append(W.reshape(-1, 3)); F.append(faces_grille(30, 6, True) + nn); nn += 180
            for z_, x_ in ((.058, 0), (-.045, .016), (-.045, -.016), (.0, .052), (.0, -.052)):
                yy = np.linspace(-.17, .24, 24)
                k = np.interp(yy, YB, RB) / RB.max()
                W = tuyau(np.c_[x_ * k, yy, z_ * k + np.interp(yy, YB, ZB)], np.full(24, .0032), 6)
                V.append(W.reshape(-1, 3)); F.append(faces_grille(24, 6, True) + nn); nn += 144
            s.dedans = Peau('cage', np.concatenate(V), np.concatenate(F), roseau)
        else:
            P, _ = corps_p(A, B, -.004)
            s.dedans = Peau('chair', P, faces_grille(26, 28, True), mat('duvet', tuple(c['dos'] * .8), .9))
        s.V_dedans = np.array([v.co[:] for v in s.dedans.o.data.vertices])

        # --- cou : âme, plumes courtes, stries noires, jabot
        s.nc = 70
        s.tc = np.linspace(0, 1, s.nc)
        s.rc = np.interp(s.tc, [0, .10, .25, .5, .8, 1], [.040, .033, .0235, .0170, .0145, .0155]) * (.80 if s.ef else 1)
        nr, na = 78, 20
        t, a = np.meshgrid(np.linspace(.99, .0, nr), np.linspace(0, PI2, na, endpoint=False), indexing='ij')
        a = a + (np.arange(nr)[:, None] % 2) * PI2 / na / 2 + r.normal(0, .05, a.shape)
        t, a = t.ravel(), a.ravel()
        if s.ef:
            k = np.sin(t * 31 + a * 1.0) + np.sin(t * 57 - 2 * a) + r.normal(0, .5, len(t)) < .95
            t, a = t[k], a[k]
        s.fc_t, s.fc_a = t, a
        devant = np.clip(np.cos(a + math.pi / 2), 0, 1)                       # 1 sur la gorge
        n = len(t)
        base = c['clair'] * (.72 + .28 * devant[:, None]) * (1 - .30 * np.clip(1 - devant, 0, 1)[:, None]) + c['dos'] * .10
        strie = (np.abs(np.abs(((a + math.pi / 2 + math.pi) % PI2) - math.pi) - .34) < .24) & (np.sin(t * 95) > -.25) & (t < .90)
        base[strie] = c['noir']
        lc = Lot(graine + 1).plus(np.zeros((n, 3)), (0, 0, -1), (0, -1, 0), np.interp(t, [0, .3, 1], [.034, .025, .015]) * r.uniform(.8, 1.25, n), np.interp(t, [0, 1], [.0072, .0042]), .1, base, base * .93)
        nj = 46 if s.ef else 34
        s.jt, s.ja = r.uniform(.02, .24, nj), -math.pi / 2 + r.normal(0, .55, nj)
        lc.plus(np.zeros((nj, 3)), (0, 0, -1), (0, -1, 0), r.uniform(.07, .15, nj) * (1.7 if s.ef else 1), .0034, .12, c['clair'], c['clair'] * .95, .92)
        s.lot_cou = lc.finir(.16 if s.ef else .05)
        s.cou = Peau('plumes-cou', lc.points(), lc.F, pl, lc.col, lc.uv)
        s.ame = Peau('cou', np.zeros((s.nc * 14, 3)), faces_grille(s.nc, 14, True), mat('ame-cou', tuple(c['clair'] * (.20 if s.ef else .75)), .9))
        s.bruit_cou = r.normal(0, 1, (n + nj, 3))

        # --- tête : crâne et bec d'une seule pièce, plumes, aigrette, yeux
        yt = np.array([.034, .030, .020, .006, -.008, -.022, -.034, -.043, -.060, -.085, -.115, -.150, -.172])
        rt = np.array([.002, .0105, .0178, .0208, .0205, .0175, .0135, .0108, .0092, .0074, .0052, .0024, .0004])
        zt = np.array([-.004, -.003, .0, .002, .002, .000, -.003, -.005, -.0065, -.008, -.0095, -.0115, -.0125])
        yt, rt, zt = yt[::-1], rt[::-1], zt[::-1]                            # interp veut des abscisses croissantes
        yy = np.linspace(yt[-1], yt[0], 64)
        a = np.linspace(0, PI2, 24, endpoint=False)
        R, Z_ = np.interp(yy, yt, rt), np.interp(yy, yt, zt)
        haut = np.interp(yy, [-.06, -.02, .02], [1.18, 1.05, .92])
        V = np.stack([np.cos(a)[None] * R[:, None] * .80, np.broadcast_to(yy[:, None], (64, 24)), Z_[:, None] + np.sin(a)[None] * (R * haut)[:, None]], -1)
        bec = lisse((-.028 - yy) / .012)[:, None, None]
        C = np.broadcast_to(c['clair'] * .8, (64, 24, 3)) * (1 - bec) + bec * c['bec'] * np.interp(np.sin(a), [-1, 0, 1], [1.1, 1, .62])[None, :, None]
        fente = np.exp(-((np.sin(a)[None] + .18) / .16) ** 2)[..., None] * lisse((-.014 - yy) / .01)[:, None, None]
        C = C * (1 - .85 * fente)
        V[..., 0] *= 1 - .12 * fente[..., 0]
        s.V_tete = V.reshape(-1, 3)
        s.tete = Peau('tete', s.V_tete, faces_grille(64, 24, True), corne, C.reshape(-1, 3))
        lt = Lot(graine + 2)
        for y_ in np.linspace(.030, -.029, 17):
            m = 22
            a = np.linspace(0, PI2, m, endpoint=False) + r.normal(0, .06, m)
            R_, z_ = np.interp(y_, yt, rt), np.interp(y_, yt, zt)
            h_ = np.interp(y_, [-.06, -.02, .02], [1.18, 1.05, .92])
            P = np.c_[np.cos(a) * R_ * .82, np.full(m, y_), z_ + np.sin(a) * R_ * h_]
            N = norme(np.c_[np.cos(a), np.zeros(m), np.sin(a)])
            sb = (np.sin(a) > .42) & (np.sin(a) < .93) & (y_ < .022)            # le sourcil noir
            oe = np.hypot(np.abs(P[:, 0]) - .0165, P[:, 1] + .0135) + np.abs(P[:, 2] - .0055) < .0075
            C = np.where(sb[:, None], c['noir'], c['clair'])
            D = np.c_[N[:, 0] * .2, np.ones(m), N[:, 2] * .2 - .05]
            k = ~oe
            lt.plus(P[k], D[k], N[k], .0135 * r.uniform(.8, 1.2, k.sum()), .0032, .1, C[k], C[k])
        for sg in (-1, 1):
            for i in range(5 if s.ef else 3):
                lt.plus((sg * (.010 - .002 * i), .012 + .003 * i, .0135), (sg * .10 * r.uniform(-.5, 1.2), 1, .16 - .07 * i), (0, 0, 1), (.135 - .017 * i) * (1.9 if s.ef else 1), .0027, .30 if s.ef else .12, c['noir'], c['noir'], .95)
        s.lot_tete = lt.finir(.12 if s.ef else .05)
        s.pt = Peau('plumes-tete', lt.points(), lt.F, pl, lt.col, lt.uv)
        s.yeux = []
        lum = mat('oeil-heron-' + M['nom'], (.75, .80, .82) if s.ef else (.80, .50, .04), .12, var=0, emit=((.80, .92, 1), 5.0) if s.ef else None)
        pup = mat('pupille-heron', (.003, .003, .004), .06, var=0)
        for sg in (-1, 1):
            for nom, ra, x, m_ in (('oeil', .0050, .0135, lum), ('pupille', .0029, .0163, pup)):
                if s.ef and nom == 'pupille':
                    continue
                bpy.ops.mesh.primitive_uv_sphere_add(radius=ra * (.72 if s.ef else 1), segments=24, ring_count=12)
                o = bpy.context.object
                o.name = nom
                o.data.materials.append(m_)
                o.data.shade_smooth()
                s.yeux.append((o, np.array([sg * x, -.0135, .0055])))

        # --- pattes
        s.pat = {}
        for cote in (-1, 1):
            n = 40
            kk = np.linspace(0, 1, n)
            f = np.concatenate([faces_grille(n, 10, True)] + [faces_grille(16, 8, True) + n * 10 + i * 128 for i in range(4)])
            C = np.broadcast_to(c['patte'], (n * 10 + 512, 3)) * r.uniform(.75, 1.2, (n * 10 + 512, 1))
            os_ = Peau('patte', np.zeros((n * 10 + 512, 3)), f, corne, C)
            nq = 150
            qt, qa = r.uniform(.0, .60, nq), r.uniform(0, PI2, nq)
            lq = Lot(graine + 5 + cote).plus(np.zeros((nq, 3)), (0, 0, -1), (0, -1, 0), np.interp(qt, [0, .6], [.040, .016]), .0050, .05, c['clair'] * .8 + c['dos'] * .2, c['clair'] * .75).finir(.12)
            s.pat[cote] = (os_, Peau('culotte', lq.points(), lq.F, pl, lq.col, lq.uv), lq, qt, qa)
        # --- ce qui pend et ce qui se détache (l'Effacé seulement)
        if s.ef:
            s.algues()
        s.e = vide('heron-' + M['nom'], loc, rot, ech, [o for o in bpy.data.objects if o not in avant])
        s.repos()

    def algues(s):
        """Herbes du lac prises aux pattes et au ventre : des rubans fins, couleur de vase sèche."""
        r = np.random.default_rng(77)
        s.al = [(r.choice([-1, 1]), r.uniform(.30, .98), r.uniform(.05, .16), r.uniform(0, 6.28), r.normal(0, .006, 3)) for _ in range(26)]
        s.al_ventre = [(r.uniform(-.14, .15), r.uniform(-.05, .05), r.uniform(.10, .34), r.normal(0, .02, 3), r.uniform(0, 6.28)) for _ in range(34)]
        n = len(s.al) + len(s.al_ventre)
        f = np.concatenate([faces_grille(12, 5, True) + i * 60 for i in range(n)])
        s.ma = Peau('herbes', np.zeros((n * 60, 3)), f, mat('herbe-morte', (.105, .110, .098), .85, var=.4))

    # ------------------------------------------------------------------ poser
    def pied_repos(s, cote):
        return np.array([cote * .036, .012 if cote > 0 else -.03, .008])

    def repos(s, **k):
        """Debout, immobile."""
        return s.poser(pieds={-1: (s.pied_repos(-1), 0), 1: (s.pied_repos(1), 0)}, **k)

    def poser(s, pieds, corps=(0, 0, 0), tangage=0, roulis=0, tete=(0, 0, 0), regard=(0, 0), temps=0.0):
        """pieds : côté -> (position, relevé de 0 à 1) ; corps, tete : écarts à la pose de repos ; regard : (lacet, tangage) de la tête en degrés."""
        M = s.M
        O = np.array([0, 0, M['corps']]) + corps
        Rb = Rx(M['tangage'] + tangage) @ Ry(roulis)
        T = lambda P: P @ Rb.T + O
        lot = s.lot_corps
        ond = 0
        if s.ef and temps is not None:                                      # les longues plumes traînent un peu derrière le mouvement
            ond = (lot.pt[:, None] > .5) * np.stack([.10 * np.sin(PI2 * temps + lot.P[:, 1] * 30), 0 * lot.pt, .07 * np.sin(PI2 * temps + 1 + lot.P[:, 0] * 40)], 1)
        s.corps.poser(T(lot.points(D=lot.D + ond)))
        s.dedans.poser(T(s.V_dedans))
        # cou : les points de contrôle suivent le corps en bas, la tête en haut
        dt = np.asarray(tete, float)
        K = np.array([[0, y, z] for y, z in M['cou']])
        w = np.array([0, .10, .38, .68, .92, 1])[:, None]
        bas = (T(np.array([[0, -.165, .035]])) - (Rx(M['tangage']) @ np.array([0, -.165, .035]) + [0, 0, M['corps']]))[0]
        K = K + [0, 0, M['corps']] + bas * (1 - w) + (dt + np.asarray(corps) * 0) * w
        C = courbe(K, s.nc)
        Te, U, N = reperes(C)
        N = -N if N[0, 1] > 0 else N                                         # N pointe vers la gorge
        s.ame.poser((C[:, None] + U[:, None] * (np.cos(np.linspace(0, PI2, 14, endpoint=False)) * s.rc[:, None])[..., None]
                     + N[:, None] * (np.sin(np.linspace(0, PI2, 14, endpoint=False)) * s.rc[:, None])[..., None]) if not s.ef else tuyau(C, s.rc * .55, 14))
        t = np.r_[s.fc_t, s.jt]
        a = np.r_[s.fc_a, s.ja]
        I = lambda A: np.stack([np.interp(t, s.tc, A[:, i]) for i in range(3)], 1)
        c_, te, u, n = I(C), norme(I(Te)), norme(I(U)), norme(I(N))
        ou = u * np.cos(a)[:, None] - n * np.sin(a)[:, None]
        nf = len(s.fc_t)
        D = -te + ou * .16 + s.bruit_cou * .06
        D[nf:] = np.array([0, .10, -1]) + ou[nf:] * .10 + s.bruit_cou[nf:] * .06
        if s.ef and temps is not None:
            D[nf:] += np.stack([.10 * np.sin(PI2 * temps + s.jt * 40), .16 * np.sin(PI2 * temps - .8 + s.jt * 25), 0 * s.jt], 1)
        s.cou.poser(s.lot_cou.points(c_ + ou * np.interp(t, s.tc, s.rc)[:, None], D, ou))
        # tête
        tg = M['tete'] + regard[1]
        Rt = Rz(regard[0]) @ Rx(tg)
        H = C[-1] + Rt @ np.array([0, -.020, .006])
        G = lambda P: P @ Rt.T + H
        s.tete.poser(G(s.V_tete))
        lt = s.lot_tete
        ond = 0
        if s.ef and temps is not None:
            ond = (lt.pt[:, None] > .5) * np.stack([.13 * np.sin(PI2 * temps + lt.L * 60), 0 * lt.L, .09 * np.sin(PI2 * temps + 2 + lt.L * 45)], 1)
        s.pt.poser(G(lt.points(D=lt.D + ond)))
        for o, p in s.yeux:
            o.location = G(p[None])[0]
            o.rotation_euler = Matrix(Rt).to_euler()
        s.H_, s.Rt_ = H, Rt
        # pattes
        s.os_ = {}
        for cote, (os_, cul, lq, qt, qa) in s.pat.items():
            F, rel = np.asarray(pieds[cote][0], float), pieds[cote][1]
            hanche = T(np.array([[cote * .034, .015, -.030]]))[0]
            l1, l2 = M['tibia'], M['tarse']
            d = F - hanche
            L = min(np.linalg.norm(d), (l1 + l2) * .998)
            u = d / np.linalg.norm(d)
            po = np.array([cote * .06, 1., .15])
            po = norme(po - u * (po @ u))
            x = (l1 * l1 - l2 * l2 + L * L) / (2 * L)
            ch = hanche + u * x + po * math.sqrt(max(0, l1 * l1 - x * x))
            s.os_[cote] = (hanche, ch, F)
            q = np.linspace(0, 1, 20)[:, None]
            Cj = np.concatenate([hanche + (ch - hanche) * q, ch + (F - ch) * q])
            k = np.linspace(0, 1, 40)
            ra = np.interp(k, [0, .30, .44, .49, .505, .54, .62, .90, .97, 1], [.013, .0065, .0050, .0072, .0074, .0052, .0042, .0044, .0064, .0052]) * (.82 if s.ef else 1)
            V = [tuyau(Cj + 0, ra, 10).reshape(-1, 3)]
            av = norme(np.array([0, -1., 0]) * 1.0)
            for i, (an, lo) in enumerate(((-34, .078), (2, .092), (36, .078), (178, .052))):
                an = an * (1 - .62 * rel) if i < 3 else an
                di = Rz(an * cote) @ av
                w_ = np.linspace(0, 1, 16)
                plie = rel * 1.25
                th = plie * (.35 + .65 * w_)                                   # levé, le pied se ferme et pend
                pas_ = lo / 15
                ho, ve = np.r_[0, np.cumsum(np.cos(th[1:]) * pas_)], -np.r_[0, np.cumsum(np.sin(th[1:]) * pas_)]
                bosse = .0045 * np.abs(np.sin(w_ * math.pi * 3)) * (1 - w_)
                V.append(tuyau(F + di * ho[:, None] + np.array([0, 0, 1.]) * (ve + bosse * (1 - rel))[:, None], np.interp(w_, [0, .8, .88, 1], [.0042, .0027, .0022, .0003]), 8).reshape(-1, 3))
            os_.poser(np.concatenate(V))
            b = hanche + (ch - hanche) * qt[:, None]
            ax = norme(ch - hanche)
            u1 = norme(np.cross(ax, [1., 0, 0]))
            u2 = np.cross(ax, u1)
            ou = u1 * np.cos(qa)[:, None] + u2 * np.sin(qa)[:, None]
            cul.poser(lq.points(b + ou * np.interp(qt, [0, .6], [.017, .006])[:, None], ax + ou * .15, ou))
        if s.ef:
            V = []
            tt = np.linspace(0, 1, 12)
            for cote, q, l, ph, b in s.al:
                h_, ch, F = s.os_[cote]
                p = (h_ + (ch - h_) * q * 2 if q < .5 else ch + (F - ch) * (q * 2 - 1)) + b * .4
                ba = .10 * math.sin(PI2 * (temps or 0) + ph)
                V.append(tuyau(p + np.c_[b[0] * tt * 3 + ba * l * tt ** 2, b[1] * tt * 3 + .06 * l * np.sin(tt * 6 + ph), -l * tt], .0016 * (1 - tt * .8), 5).reshape(-1, 3))
            for y, x, l, b, ph in s.al_ventre:
                p = T(np.array([[x, y, -np.interp(y, YB, RB) * .9]]))[0]
                ba = .13 * math.sin(PI2 * (temps or 0) + ph)
                V.append(tuyau(p + np.c_[b[0] * tt + ba * l * tt ** 2, b[1] * tt + .05 * l * np.sin(tt * 5 + ph), -l * tt], .0015 * (1 - tt * .8), 5).reshape(-1, 3))
            s.ma.poser(np.concatenate(V))
        return s


if __name__ == '__main__':
    from decors import ciel_degrade
    from scene import cam, sun
    bpy.ops.wm.read_factory_settings(use_empty=True)
    which = sys.argv[2:] or ['efface', 'apaise']
    for i, k in enumerate(which):
        Heron(dict(efface=EFFACE, apaise=APAISE)[k], (i * .85 - .42 * (len(which) - 1), 0, 0), 62)
    bpy.ops.mesh.primitive_plane_add(size=12)
    bpy.context.object.data.materials.append(mat('sol', (.10, .10, .09), .95))
    ciel_degrade([(0, (.45, .50, .58)), (1, (.30, .38, .52))], .8)
    sun(24, 118, 5, (1, .78, .55), .03)
    ang = float(os.environ.get('AZ', 0))
    c = Rz(ang) @ np.array([0, -4.2, .8])
    v = [float(q) for q in os.environ.get('VISE', '0,0,.62,62').split(',')]
    cam(tuple(c + [v[0], v[1], v[2] - .62]), tuple(v[:3]), v[3], (1100, 900))
    reglages_rendu(1100, 900, 40, exposition=.2)
    rendre(travail('heron-essai.png'))
