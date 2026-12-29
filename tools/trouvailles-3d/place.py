"""La page « La place » : masque, lanterne, rose, ruban, flèche, tambourin, hirondelle, jeton, chat, boîte à musique."""
from outils import *


def masque():
    """Masque de fête : papier mâché peint, un soleil autour du visage, l'or usé, deux rubans pour le nouer."""
    m = teinter(mat('papier', (.5, .5, .5), .42, var=0, bump=.20, scale=130))
    m.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value = .30
    m.node_tree.nodes['Principled BSDF'].inputs['Coat Roughness'].default_value = .25

    def bosses(x, z):                                                     # le relief, vers l'avant
        a = np.abs(x)
        nez = .034 * np.exp(-(a / (.0095 + .010 * np.clip(-(z + .000) / .03, 0, 1))) ** 2) * np.clip((z + .036) / .008, 0, 1) * np.clip((.040 - z) / .05, 0, 1) ** .5
        sour = .0105 * np.exp(-((z - (.030 + .012 * np.sin(a * 42))) / .0070) ** 2) * np.clip((a - .008) / .01, 0, 1) * np.clip((.066 - a) / .02, 0, 1)
        joue = .0140 * np.exp(-(((a - .040) / .020) ** 2 + ((z + .024) / .018) ** 2))
        lev = .0085 * np.exp(-((z + .0520 - .0050 * np.cos(x * 90) - .35 * a * a * 20) / .0050) ** 2) * np.clip((.030 - a) / .010, 0, 1)
        lev += .0095 * np.exp(-((z + .0640 - 16 * a * a) / .0056) ** 2) * np.clip((.026 - a) / .010, 0, 1)
        ment = .0080 * np.exp(-((a / .018) ** 2 + ((z + .084) / .013) ** 2))
        orb = -.0110 * np.exp(-(((a - .031) / .022) ** 2 + ((z - .012) / .013) ** 2))
        return nez + sour + joue + lev + ment + orb
    oe = lambda x, z: (((np.abs(x) - .0315) / .0165) ** 2 + ((z - .0115 - .10 * (np.abs(x) - .0315)) / (.0078 * np.clip(1.15 - ((np.abs(x) - .0315) / .030) ** 2, .1, 2))) ** 2)

    def contour(x, z):                                                    # le visage, puis seize rayons ondulés
        t, q = np.arctan2(x, z), np.hypot(x / .92, z)
        ray = np.abs(np.sin(8 * t))
        return q - (.100 + .036 * np.clip(1 - ray * 1.05, 0, 1) ** .62)

    def champ(P):
        x, y, z = P[..., 0], P[..., 1], P[..., 2]
        q = np.hypot(x / .92, z)
        av = .052 * np.sqrt(np.clip(1 - (np.minimum(q, .0985) / .118) ** 2, 0, 1)) ** .85 + bosses(x, z) * np.clip((.098 - q) / .012, 0, 1) + .0042 * np.exp(-((q - .0985) / .0030) ** 2)
        av = av - .016 * np.clip((q - .098) / .04, 0, 1)
        f = -y - av                                                       # devant : f < 0 dans la matière
        d = np.maximum(f * .72, -(f + .0052) * .72)
        d = np.maximum(d, contour(x, z) * .55)
        d = np.maximum(d, (1 - oe(x, z)) * .0065)
        return d + .0006 * bruit(P, 45, 3)
    V, F = volume(champ, (-.136, -.100, -.142), (.136, .016, .142), .00125)
    x, y, z = V.T
    q, t = np.hypot(x / .92, z), np.arctan2(x, z)
    b = .5 + .5 * bruit(V, 40, 6)
    creme = melanger((.560, .455, .310), (.740, .640, .480), b)
    ble = melanger((.010, .085, .115), (.018, .150, .185), b)
    ocr = melanger((.420, .215, .030), (.640, .380, .070), b)
    C = creme.copy()
    ray = np.floor((t + PI2 / 32 + PI2 / 32) / (PI2 / 16)).astype(int) % 2 == 0
    C = np.where((q > .0985)[:, None], np.where(ray[:, None], ocr, ble), C)
    a = np.abs(x)
    ma = np.clip((2.6 - oe(x, z)) / .5, 0, 1) * (q < .097)                 # le loup bleu autour des yeux
    C = melanger(C, ble, ma)
    C = melanger(C, ocr, np.clip(1 - np.abs(oe(x, z) - 2.75) / .22, 0, 1) * (q < .097))
    so = np.exp(-((z - (.030 + .012 * np.sin(a * 42)) - .001) / .0042) ** 2) * (a > .009) * (a < .062)
    C = melanger(C, ble * .6, np.clip(so * 1.5 - .3, 0, 1))
    jo = np.clip(1 - np.abs(np.hypot(a - .046, z + .026) - .0115) / .0014, 0, 1) + np.clip((.0052 - np.hypot(a - .046, z + .026)) / .001, 0, 1)
    C = melanger(C, ocr, np.clip(jo, 0, 1) * .95)
    le = np.exp(-((z + .0520 - .0050 * np.cos(x * 90) - 7 * a * a) / .0046) ** 2) * (a < .027) + np.exp(-((z + .0635 - 16 * a * a) / .0050) ** 2) * (a < .024)
    C = melanger(C, (.300, .080, .050), np.clip(le * 1.5 - .4, 0, 1) * .85)
    fr = np.clip(1 - np.abs(np.abs(x) + np.abs(z - .066) * .62 - .0125) / .0016, 0, 1) + np.clip((.0055 - np.abs(x) - np.abs(z - .066) * .62) / .001, 0, 1)
    C = melanger(C, ocr, np.clip(fr, 0, 1))
    us = np.clip(bruit(V, 70, 9) * 1.7 - .80, 0, 1)                        # la peinture partie
    C = melanger(C, (.480, .385, .265), us * .8)
    craq = np.exp(-(bruit(V, 95, 14) / .022) ** 2)
    C = C * (1 - .28 * craq)[:, None]
    C = np.where(((q < .0985) & (-y < .0522 * np.sqrt(np.clip(1 - (q / .118) ** 2, 0, 1)) ** .85 + bosses(x, z) * (q < .098) - .0032))[:, None], (.20, .145, .090), C)
    objet('masque', V, F, m, C)
    ru = translucide('ruban', .45, .25)
    for s in (1, -1):
        Q = smooth([(s * .096, .004, .010), (s * .116, .016, -.030), (s * .112, .006, -.080), (s * .128, -.004, -.122), (s * .118, .006, -.150)], 60)
        w = np.interp(np.linspace(0, 1, 60), [0, .1, 1], [.0035, .0075, .0085])
        o = grid('ruban', np.array([[p + np.array([math.cos(.6 * s + k * .05), math.sin(.6 * s + k * .05), .1]) * w[k] * u for u in np.linspace(-1, 1, 7)] for k, p in enumerate(Q)]), ru, sub=1)
        couleurs(o, np.tile([.52, .30, .055], (420, 1)))
        o.modifiers.new('t', 'SOLIDIFY').thickness = .0007
    pose([o for o in bpy.data.objects if o.parent is None], rot=(8, 0, 16), loc=(0, .016, .008), ech=1.0)
    return .150


def lanterne():
    """Lanterne de papier : un ballon plissé sur ses cerceaux de bambou, allumé, deux cercles de bois, un gland de fil."""
    pa = bpy.data.materials.new('papier')
    pa.use_nodes = True
    N, L = pa.node_tree.nodes, pa.node_tree.links
    b = N['Principled BSDF']
    a = N.new('ShaderNodeVertexColor')
    a.layer_name = 'teinte'
    e = N.new('ShaderNodeVertexColor')
    e.layer_name = 'lueur'
    L.new(a.outputs[0], b.inputs['Base Color'])
    L.new(e.outputs[0], b.inputs['Emission Color'])
    b.inputs['Emission Strength'].default_value = 1.0
    b.inputs['Roughness'].default_value = .75
    n, k = 13, 128
    zt, zb, Rm = .072, -.074, .088
    nv = n * 10 + 1
    X, T_ = np.zeros((nv, k, 3)), np.linspace(0, PI2, k, endpoint=False)
    s_ = np.linspace(0, 1, nv)
    prof = lambda v: .034 + (Rm - .034) * np.sin(np.pi * v) ** .62
    for i, v in enumerate(s_):
        c = (v * n) % 1
        r_ = prof(v) - .0050 * np.sin(np.pi * c) ** .8 * (1 + .10 * np.sin(T_ * 12 + i // 10))
        X[i] = np.stack([r_ * np.cos(T_), r_ * np.sin(T_), np.full(k, zt + (zb - zt) * v)], -1)
    X = X + .0007 * bruit(X, 45, 3)[..., None]
    o = grid('papier', X, pa, close=True, sub=1)
    P = X.reshape(-1, 3)
    v = np.repeat(s_, k)
    f = .5 + .5 * bruit(P * [1, 1, 3], 120, 5)
    C = melanger((.60, .30, .085), (.78, .45, .15), f)
    t = np.arctan2(P[:, 1], P[:, 0]) + math.pi / 2
    t = (t + math.pi) % PI2 - math.pi
    ce = np.exp(-(((v * n) % 1 - np.round((v * n) % 1)) / .07) ** 2)      # les cerceaux, en ombre
    mot = np.zeros(len(P))
    for i in range(6):                                                    # six branches légères, au pinceau
        d = np.angle(np.exp(1j * (t - i * PI2 / 6)))
        x, z = d * .085, P[:, 2]
        ax = x - .010 * np.sin(z * 38 + i)
        mot = np.maximum(mot, np.exp(-(ax / .0012) ** 2) * (np.abs(z) < .046))
        for j in range(7):
            z0 = -.040 + .013 * j
            sg = 1 if j % 2 else -1
            u, w = (x - .010 * np.sin(z0 * 38 + i)) * sg, z - z0
            u, w = u * .80 + w * .60, -u * .60 + w * .80
            mot = np.maximum(mot, np.clip((1 - ((u - .0105) / .0098) ** 2 - (w / .0036) ** 2) * 3, 0, 1))
    C = melanger(C, (.020, .135, .150), mot * .95)
    couleurs(o, C * (1 - .35 * ce)[:, None])
    g = np.exp(-((P[:, 2] + .012) / .052) ** 2)
    G = np.array([1.0, .340, .045]) * (.05 + .62 * g * (1 - .85 * mot) * (1 - .45 * ce) * (.86 + .2 * f))[:, None]
    couleurs(o, G, 'lueur')
    bo = mat('bois', (.090, .042, .020), .42, bump=.3, scale=110, var=.3)
    for z, q in ((zt, 1), (zb, -1)):
        lathe([(.0245, z - q * .002), (.0355, z - q * .002), (.0370, z), (.0370, z + q * .0085), (.0350, z + q * .0105), (.0265, z + q * .0105), (.0245, z + q * .008), (.0245, z - q * .002)], bo, 96, 1)
    fi = mat('fil', (.42, .23, .040), .6, sheen=.5, bump=.6, scale=500)
    tube('anse', smooth([(-.031, 0, zt + .008), (-.026, 0, zt + .034), (0, 0, zt + .050), (.026, 0, zt + .034), (.031, 0, zt + .008)], 40).tolist(), .0016, mat('laiton', (.55, .36, .13), .3, 1))
    rope([(0, 0, zt + .049), (.001, 0, zt + .062), (0, 0, zt + .078)], .0016, fi)
    tube('lien', [(0, 0, zb - .006), (0, 0, zb - .020)], .0018, fi)
    bouler((0, 0, zb - .022), .0062, fi, (1, 1, .9), 24)
    r = np.random.default_rng(5)
    m = 1300
    a = r.uniform(0, PI2, m)
    P = np.c_[np.cos(a) * .0040 * np.sqrt(r.random(m)), np.sin(a) * .0040 * np.sqrt(r.random(m)), np.full(m, zb - .026)]
    poser_poil('gland', P, np.c_[np.cos(a), np.sin(a), 0 * a], np.tile([0, 0, -1.0], (m, 1)), r.uniform(.032, .038, m), np.tile([.50, .29, .055], (m, 1)) * r.uniform(.7, 1.2, (m, 1)), matiere_poil('g', .4, .5, .7), r, couche=.93, rayon=.00034, k=6, meche=.2, fouillis=.05, tombe=.1)
    pose([o for o in bpy.data.objects if o.parent is None], rot=(0, 5, 0), loc=(.002, 0, .008), ech=.98)
    return .154


def rose():
    """Rose ancienne : une coupe pleine de pétales chiffonnés, en quartiers, rose pâle au bord et plus soutenu au cœur."""
    r = np.random.default_rng(15)
    pe = translucide('petale', .55, .34, bosse=.05, echelle=280)
    ve = translucide('feuille', .42, .18, brillant=.22)
    ti = mat('tige', (.125, .190, .055), .5, var=.25, bump=.3, scale=160)
    c = np.array([-.006, -.012, .040])
    n = norme(np.array([-.10, -.86, .62]))
    e = norme(np.cross(n, [0, 0, 1.0])) * -1
    h = np.cross(n, e)

    def petale(a, lar, R, H, ouvre, g, ton, de=np.zeros(3)):
        nu, nv = 21, 26
        X = np.zeros((nv, nu, 3))
        for i, v in enumerate(np.linspace(0, 1, nv)):
            q = R * math.sin(min(1, v * 1.15) * math.pi / 2) ** .80
            z = H * (v ** 1.6)
            ro = max(0, (v - .62) / .38)
            q += R * ouvre * ro ** 1.6
            z -= H * .38 * ouvre * ro ** 2.2
            w = lar * (.42 + .58 * math.sin(min(1, v * 1.5) * math.pi / 2)) * (1 - .30 * max(0, (v - .80) / .20) ** 2.0)
            for j, u in enumerate(np.linspace(-1, 1, nu)):
                b = a + u * w
                bo = 1 - .16 * abs(u) ** 2.4 * v - .035 * math.exp(-(u / .16) ** 2) * v ** 6
                qq = q * (1 + .045 * math.sin(u * 5 + g) * v ** 2 + .05 * abs(u) * ouvre)
                zz = z * bo + .0022 * math.sin(u * 9 + g * 2) * v ** 3
                X[i, j] = c + de + e * qq * math.cos(b) + h * qq * math.sin(b) + n * zz
        X = X + .0011 * bruit(X, 75, g % 50)[..., None] * n
        o = grid('petale', X, pe, sub=1)
        v = np.repeat(np.linspace(0, 1, nv), nu)
        u = np.tile(np.linspace(-1, 1, nu), nv)
        C = melanger(np.array(ton) * [1.02, .74, .80], np.array([.80, .60, .575]), np.clip(v * 1.15 - .15, 0, 1) ** 2.2 * .85)
        C = melanger(C, (.66, .60, .36), np.clip(1 - v / .16, 0, 1) * .7)
        C = C * (1 - .05 * np.exp(-((np.abs(np.sin(u * 14))) / .2) ** 2))[:, None]
        couleurs(o, C)
        o.modifiers.new('t', 'SOLIDIFY').thickness = .0006
    for i in range(9):                                                    # la corolle, large
        petale(i * 2.39996, .80, .078 - .0011 * i, .036 + .0008 * i, .30 - .012 * i, i, (.66, .285, .300))
    for i in range(13):
        petale(1 + i * 2.39996, .66, .063 - .0012 * i, .042 + .0004 * i, .12, 20 + i, (.62, .235, .260))
    for i in range(16):
        petale(2 + i * 2.39996, .56, .047 - .0011 * i, .044, .06, 40 + i, (.58, .190, .225))
    for q in range(4):                                                     # les quartiers : quatre petits cœurs serrés
        a0 = q * math.pi / 2 + .5
        de = (e * math.cos(a0) + h * math.sin(a0)) * .0155
        for i in range(8):
            petale(a0 + math.pi + i * 2.1, .95 - .03 * i, .0175 - .0018 * i, .0410 + .0004 * i, .05, 60 + 9 * q + i, (.52, .145, .185), de)
    champ_objet('receptacle', Champ().oeuf(c - n * .004, (.020, .020, .012), k=.004), .001, ti)
    for i in range(5):
        a = i * PI2 / 5 + .2
        d = e * math.cos(a) + h * math.sin(a)
        feuille(c - n * .004 + d * .014, d + n * .16, n * -1 + d * .3, .070, [.10, .115, .09, .05, .004], ve, (.115, .200, .050), nerfs=0, creux=.25, courbe=-.2, graine=i, nu=11, nv=26)
    T = [tuple(c - n * .012), (.000, .012, .000), (.010, .010, -.060), (.002, .004, -.148)]
    tige(T, .0040, ti)
    ep = mat('epine', (.28, .085, .045), .4)
    Q = smooth(T, 60)
    for k, s in ((26, 1), (36, -1), (47, 1)):
        champ_objet('epine', Champ().cone(Q[k] + [s * .003, -.002, 0], Q[k] + [s * .0115, -.004, -.0035], .0026, .0003, k=.001), .0005, ep)
    de = lambda v: .36 * np.sin(np.pi * np.clip(v, 0, 1) ** .72) ** .75 * (1 + .055 * (2 * ((v * 17) % 1) - 1)) + .004
    for p, d, l in (((.012, .008, -.062), (.90, -.35, .10), .066), ((.022, .004, -.060), (.55, -.45, .75), .046), ((.024, .004, -.062), (.62, -.40, -.62), .046), ((.006, .008, -.092), (-.90, -.35, .02), .062), ((-.006, .004, -.092), (-.50, -.45, -.72), .044), ((-.006, .004, -.090), (-.62, -.45, .62), .042)):
        feuille(p, d, (.1 * d[0], -1, .45), l, de, ve, (.052, .125, .030), nerfs=8, courbe=.35, creux=.22, graine=int(l * 9e3), nv=140, nu=31)
    pose([o for o in bpy.data.objects if o.parent is None], loc=(.004, 0, .010), ech=1.06)
    return .150


def ruban():
    """Ruban de satin : il tourne encore, large boucle après large boucle, un liseré clair de chaque côté."""
    m = teinter(mat('satin', (.5, .3, .1), .34, var=0, sheen=.6))
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Anisotropic'].default_value = .6
    n, k = 700, 25
    t = np.linspace(0, 1, n)
    a = -1.2 + t * PI2 * 2.75
    q = np.interp(t, [0, .25, .6, .85, 1], [.030, .066, .070, .050, .034])
    Q = np.stack([-.092 + .184 * t + q * np.cos(a) * .62, q * np.sin(a) * .75, .060 - .118 * t + .5 * q * np.sin(a) * .9 + .020 * np.sin(t * 6)], 1)
    T = norme(np.gradient(Q, axis=0))
    ax = norme(np.array([.74, .05, -.50]))
    L_ = norme(ax - T * (T @ ax)[:, None])
    tw = np.interp(t, [0, .15, .85, 1], [.9, .15, -.10, -.9])
    N = np.cross(T, L_)
    W = L_ * np.cos(tw)[:, None] + N * np.sin(tw)[:, None]
    w = .0205 * np.interp(t, [0, .03, .97, 1], [1, 1, 1, 1])
    X = np.zeros((n, k, 3))
    for j, u in enumerate(np.linspace(-1, 1, k)):
        bout = .012 * (1 - abs(u))                                       # les bouts coupés en V
        d = np.where(t < .02, bout * (1 - t / .02), 0) - np.where(t > .98, bout * (1 - (1 - t) / .02), 0)
        X[:, j] = Q + W * (u * w)[:, None] + T * d[:, None] + np.cross(T, W) * (.0022 * u * u + .0008 * np.sin(t * 60 + u * 2))[:, None]
    o = grid('ruban', X, m, sub=1)
    P = X.reshape(-1, 3)
    u = np.tile(np.linspace(-1, 1, k), n)
    v = np.repeat(t, k)
    fil = .5 + .5 * np.sin(v * 5200) * np.sin(u * 90)
    C = melanger((.012, .150, .185), (.020, .215, .255), .5 + .5 * bruit(P, 30, 2)) * (.93 + .12 * fil)[:, None]
    C = melanger(C, (.78, .66, .44), np.clip((np.abs(u) - .80) / .05, 0, 1) * np.clip((.955 - np.abs(u)) / .03, 0, 1))
    po = np.clip(1.15 - np.hypot(((v * 34) % 1 - .5) * 5.2, u * 3.4) * 1.4, 0, 1)
    C = melanger(C, (.72, .47, .12), np.clip(po * 3, 0, 1))
    couleurs(o, C)
    o.modifiers.new('t', 'SOLIDIFY').thickness = .0008
    pose([o for o in bpy.data.objects if o.parent is None], rot=(0, 0, 0), loc=(0, 0, 0), ech=1.0)
    panneau((-.4, -.35, .5), (0, 0, 0), .5, .5, (1, .97, .92), 1.6)
    return .150


def fleche():
    """Flèche : une pointe de fer en feuille de saule, un fût de frêne, trois plumes barrées liées de fil ciré."""
    from scipy.spatial.transform import Rotation as Ro
    bo = teinter(mat('fut', (.5, .35, .2), .48, var=0, bump=.10, scale=150))
    A = np.linspace(0, PI2, 28, endpoint=False)
    Z = np.linspace(-.150, .118, 200)
    X = np.array([[(.0050 * math.cos(a), .0050 * math.sin(a), z) for a in A] for z in Z])
    o = grid('fut', X, bo, close=True, sub=1)
    P = X.reshape(-1, 3)
    couleurs(o, melanger((.330, .190, .080), (.590, .400, .210), .5 + .5 * np.sin(P[:, 0] * 1100 + 6 * bruit(P * [1, 1, .06], 60, 2))))
    fe = fer_rouille(bosse=.3)
    fe.node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value = .95
    fe.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .32

    def champ(P):
        x, y, z = P[..., 0], P[..., 1], P[..., 2]
        t = np.clip((z - .118) / .062, 0, 1)
        w = .0185 * np.interp(t, [0, .10, .30, .55, .8, 1], [.30, .72, 1, .80, .42, .02])
        ep = .0042 * np.clip(1 - np.abs(x) / np.maximum(w, 1e-4), 0, 1) ** .9 + .0006
        la = np.maximum.reduce([np.abs(x) - w, np.abs(y) - ep, .114 - z, z - .180]) * .8
        do = np.maximum(np.hypot(x, y) - np.interp(z, [.080, .110, .128], [.0074, .0066, .0030]), np.maximum(.082 - z, z - .130))
        return fondre(la, do, .003) + .0003 * bruit(P, 120, 3)
    V, F = volume(champ, (-.022, -.010, .076), (.022, .010, .184), .0007)
    t = np.clip((V[:, 2] - .118) / .062, 0, 1)
    w = .0185 * np.interp(t, [0, .10, .30, .55, .8, 1], [.30, .72, 1, .80, .42, .02])
    C = melanger((.120, .108, .102), (.300, .270, .250), .5 + .5 * bruit(V, 60, 4))
    C = melanger(C, (.230, .100, .042), np.clip(bruit(V, 45, 8) * 1.4 - .45, 0, .7))
    objet('pointe', V, F, fe, melanger(C, (.62, .60, .58), np.clip(1 - (w - np.abs(V[:, 0])) / .0030, 0, 1) * (V[:, 2] > .120) * .85))
    fi = mat('fil', (.060, .034, .018), .5, bump=.8, scale=700)
    for z0, z1 in ((.070, .083), (-.050, -.041), (-.140, -.130)):
        tube('fil', [((.0056) * math.cos(a), (.0056) * math.sin(a), z0 + (z1 - z0) * a / (PI2 * 8)) for a in np.linspace(0, PI2 * 8, 220)], .0009, fi)
    # les plumes : un ruban par barbe
    pl = teinter(mat('plume', (.5, .5, .5), .6, var=0, sheen=.3))
    r = np.random.default_rng(3)
    for i, a in enumerate((math.radians(-155), math.radians(-25), math.radians(90))):
        n = 210
        V, F, C = [], [], []
        d = np.array([math.cos(a), math.sin(a), 0])
        q = np.array([-math.sin(a), math.cos(a), 0])
        fen = r.uniform(.2, .9, 2)
        for j in range(n):
            v = (j + .5) / n
            z = -.132 + .084 * v
            l = .0265 * np.interp(v, [0, .06, .25, .7, .92, 1], [.62, .92, 1, .72, .34, .10])
            tw = .32 * (v - .5)                                            # la légère hélice qui fait tourner la flèche
            dd = d * math.cos(tw) + q * math.sin(tw)
            s = np.linspace(0, 1, 9)
            pe = np.array([(0, 0, 1.0)]) * (-(s ** 1.2) * l * .62)[:, None]
            ec = sum(.0014 * np.exp(-((v - f_) / .012) ** 2) * np.sign(v - f_) for f_ in fen)
            M = np.array([0, 0, z]) + dd * (.0044 + s * l)[:, None] + pe + q * (.0016 * np.sin(s * 2.4))[:, None] + np.array([0, 0, 1.0]) * (ec * s)[:, None]
            o0 = len(V) * 18
            h = np.array([0, 0, 1.0]) * .00034
            V.append(np.r_[M + h, M - h])
            F += [(o0 + k, o0 + k + 1, o0 + 10 + k, o0 + 9 + k) for k in range(8)]
            zz = z - s * l * .62
            ba = np.clip(np.sin(zz * 480 + 1.2 * np.sin(s * 5)) * 2.4 + .2, 0, 1)
            col = melanger(np.array([.70, .60, .44]) if i != 2 else np.array([.60, .33, .055]), (.085, .052, .030), ba * .9) * r.uniform(.88, 1.08)
            C.append(np.r_[col, col])
        objet('empenne', np.concatenate(V), F, pl, np.concatenate(C))
        tube('rachis', [tuple(np.array([0, 0, z]) + d * .0052) for z in (-.136, -.10, -.06, -.044)], .0011, mat('ra', (.50, .40, .26), .5))
    no = mat('corne', (.080, .055, .035), .35, bump=.2, scale=200, var=.3)
    champ_objet('encoche', Champ().cone((0, 0, -.146), (0, 0, -.160), .0062, .0058, k=.001), .0006, no)
    pose([o for o in bpy.data.objects if o.parent is None], rot=(10, 42, 0), loc=(-.004, 0, -.004), ech=1.13)
    studio()
    return .150


def tambourin():
    """Tambourin : une peau tendue, une étoile peinte presque partie, cinq fenêtres et leurs paires de cymbales."""
    bo = teinter(mat('cadre', (.4, .2, .1), .36, var=0, bump=.12, scale=110))
    R, H = .118, .0185
    fen = [i * PI2 / 6 + .26 for i in range(6)]

    def champ(P):
        x, y, z = P[..., 0], P[..., 1], P[..., 2]
        q, t = np.hypot(x, y), np.arctan2(y, x)
        d = boite([np.abs(q - R) - .0042, np.abs(z) - H], .0014)
        for f_ in fen:
            a = np.angle(np.exp(1j * (t - f_)))
            d = np.maximum(d, -boite([np.abs(a) * R - .0205, np.abs(z + .002) - .0068], .0030))
        return d
    V, F = volume(champ, (-.126, -.126, -.021), (.126, .126, .021), .0014)
    t = np.arctan2(V[:, 1], V[:, 0])
    ve = .5 + .5 * np.sin(V[:, 2] * 900 + 7 * bruit(np.c_[t * .12, V[:, 2], 0 * t], 40, 3))
    objet('cadre', V, F, bo, melanger((.180, .070, .026), (.400, .190, .075), ve))
    pe = teinter(mat('peau', (.7, .6, .45), .55, var=0, bump=.14, scale=90, sss=.10))
    n, k = 60, 160
    T = np.linspace(0, PI2, k, endpoint=False)
    s = np.r_[np.linspace(.0008, .985, n - 12), np.linspace(.99, 1.0, 12)]
    X = np.zeros((n, k, 3))
    for i in range(n):
        if i < n - 12:
            X[i] = np.stack([s[i] * R * np.cos(T), s[i] * R * np.sin(T), np.full(k, H + .0012 - .0012 * (1 - s[i] ** 2))], -1)
        else:
            u = (i - n + 12) / 11
            q = R + .0050 * min(1, math.sin(min(1, u * 3) * math.pi / 2)) + .0010 * np.sin(T * 60) * u
            X[i] = np.stack([q * np.cos(T), q * np.sin(T), np.full(k, H + .0010) - max(0, u - .2) * .0105 * (1 + .12 * np.sin(T * 23))], -1)
    o = grid('peau', X, pe, close=True, sub=1)
    P = X.reshape(-1, 3)
    q, t = np.hypot(P[:, 0], P[:, 1]), np.arctan2(P[:, 1], P[:, 0])
    C = melanger((.560, .420, .245), (.780, .650, .450), .5 + .5 * bruit(P, 22, 3))
    C = C * (1 - .10 * np.clip(bruit(P, 90, 6), 0, 1))[:, None]
    couleurs(o, C)
    o2 = o
    # la peinture est posée sur un maillage plus fin
    m2 = 420
    U = np.linspace(-1, 1, m2) * R * .97
    XX, YY = np.meshgrid(U, U, indexing='ij')
    qq, tt = np.hypot(XX, YY), np.arctan2(YY, XX)
    et = lambda q0, k_, a0, p: q0 * (1 - p * np.abs(((tt + a0) * k_ / math.pi) % 2 - 1))
    e1 = np.clip((et(.074, 8, .2, .56) - qq) / .0010, 0, 1)
    e2 = np.clip((et(.046, 8, .2 + math.pi / 8, .50) - qq) / .0010, 0, 1)
    ce = np.clip(1 - np.abs(qq - .0890) / .0022, 0, 1) + np.clip(1 - np.abs(qq - .0960) / .0009, 0, 1)
    pt = np.clip((.0030 - np.hypot(qq - .0800, (((tt + .2) * 8 / PI2 + .5) % 1 - .5) * PI2 / 8 * .080)) / .0008, 0, 1)
    P = np.stack([XX, YY, H + .00125 - .0012 * (1 - (qq / R) ** 2)], -1)
    Pp = P.reshape(-1, 3)
    C = melanger((.560, .420, .245), (.780, .650, .450), .5 + .5 * bruit(Pp, 22, 3)) * (1 - .10 * np.clip(bruit(Pp, 90, 6), 0, 1))[:, None]
    us = np.clip(1.15 - 1.3 * np.clip(bruit(Pp, 28, 9) + .5 * bruit(Pp, 110, 10) + .25 * np.exp(-((XX - .02) ** 2 + (YY + .03) ** 2).reshape(-1) / .03 ** 2), 0, 1), .12, 1)
    C = melanger(C, (.012, .125, .150), np.clip(e1 + ce, 0, 1).reshape(-1) * us)
    C = melanger(C, (.66, .39, .075), np.clip(e2 + pt, 0, 1).reshape(-1) * us)
    ok = (qq < R * .955)
    id_ = np.arange(m2 * m2).reshape(m2, m2)
    g = ok[:-1, :-1] & ok[1:, :-1] & ok[:-1, 1:] & ok[1:, 1:]
    Fq = np.stack([id_[:-1, :-1], id_[1:, :-1], id_[1:, 1:], id_[:-1, 1:]], -1)[g]
    objet('peinture', Pp, Fq, pe, C)
    la = mat('cymbale', (.62, .40, .13), .26, 1, bump=.12, scale=70, var=.3)
    ax = mat('axe', (.40, .36, .30), .35, 1)
    r = np.random.default_rng(2)
    for f_ in fen:
        c = np.array([R * math.cos(f_), R * math.sin(f_), -.002])
        for j, dz in enumerate((.0020, -.0020)):
            b = set(bpy.data.objects)
            sg = 1 if j == 0 else -1
            lathe([(.0010, sg * .0052), (.0042, sg * .0050), (.0072, sg * .0022), (.0110, sg * .0010), (.0168, 0), (.0168, -sg * .0006), (.0110, sg * .0002), (.0070, sg * .0014), (.0010, sg * .0042)], la, 48, 1)
            pose([o for o in bpy.data.objects if o not in b], rot=(r.uniform(-7, 7), r.uniform(-7, 7), 0), loc=tuple(c + np.array([math.cos(f_), math.sin(f_), 0]) * .0040 + [0, 0, dz]))
        tube('axe', [tuple(c + np.array([math.cos(f_), math.sin(f_), 0]) * .0040 + [0, 0, z]) for z in (-.010, -.003, .003, .010)], .0010, ax)
    cl = mat('clou', (.55, .36, .13), .35, 1, var=.2)
    for i in range(30):
        a = i * PI2 / 30
        bouler((math.cos(a) * (R + .0055), math.sin(a) * (R + .0055), .0140), .0021, cl, seg=14)
    pose([o for o in bpy.data.objects if o.parent is None], rot=(36, 0, -12), loc=(0, 0, .002), ech=1.16)
    studio()
    return .152


def hirondelle():
    """Hirondelle rustique en vol : le dos bleu nuit, la gorge rousse, les ailes en faux, la queue à longs filets."""
    r = np.random.default_rng(33)
    T = dict(bleu=(.0140, .0330, .1050), creme=(.780, .660, .500), roux=(.520, .120, .035), nuit=(.012, .022, .060))
    f = Champ()                                                           # la tête vers -Y, le dos vers +Z
    f.oeuf((0, -.004, 0), (.0205, .0400, .0180), k=.014, poil=.0080, teinte='bleu', sens=(0, 1, -.05))
    f.oeuf((0, -.002, -.0060), (.0175, .0370, .0150), k=.012, poil=.0080, teinte='creme', sens=(0, 1, 0))
    f.cone((0, .026, .0010), (0, .060, .0020), .0130, .0065, k=.014, poil=.0085, teinte='bleu', sens=(0, 1, 0))
    f.oeuf((0, -.0430, .0060), (.0165, .0185, .0150), k=.012, poil=.0048, teinte='bleu', sens=(0, 1, .1))
    f.paire('cone', (.0150, -.0150, .0060), (.0420, -.0300, .0085), .0090, .0052, k=.010, poil=.0060, teinte='bleu', sens=(.2, 1, 0))
    yeux = [toucher(f, (s * .004, -.0480, .0080), (s * .95, -.35, .20)) for s in (1, -1)]

    def robe(P, C):
        x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
        g = np.clip((.0035 - z - .25 * (y + .045)) / .004 + .5, 0, 1) * (y < -.028)
        C = melanger(C, T['roux'], g)
        C = melanger(C, T['roux'], np.clip((.0075 - np.linalg.norm(P - [0, -.0585, .0095], axis=1)) / .002, 0, 1))
        b = np.clip((.0035 - np.abs(y + .0265)) / .002 + .5, 0, 1) * (z < .002) * (x < .02)
        C = melanger(C, T['nuit'], b)
        return melanger(C, T['creme'], np.clip((-z - .001) / .004, 0, 1) * (y > -.022) * (x < .018) * .9)

    def ras(P, L):
        g = np.ones(len(P), bool)
        for e in yeux:
            d = np.linalg.norm(P - e, axis=1)
            g &= d > .0030
            L = L * np.clip((d - .002) / .009, .3, 1)
        return g, L
    plumage(f, T, r, robe, ras, pas=.0016, n=12000, nb=46000, taille=(.60, .74), rayon=.00013, ecart=.0040)
    pm = teinter(mat('remige', (.02, .03, .08), .36, sheen=.2, var=0))
    b = pm.node_tree.nodes['Principled BSDF']
    b.inputs['Coat Weight'].default_value, b.inputs['Coat Roughness'].default_value = .35, .3
    nu = lambda v, s: np.array([.0120, .0190, .0420]) * (1.7 - .8 * abs(s)) + np.array([.004, .010, .040]) * (1 - v)
    bl = lambda v, s: np.array([.0130, .0360, .1250]) * (1.55 - .7 * abs(s))
    for s in (1, -1):
        os_ = np.array([[.014, -.018, .006], [.042, -.034, .0085], [.066, -.027, .0095], [.078, -.018, .0095]]) * [s, 1, 1]      # épaule, poignet, main
        B = smooth(os_, 40)
        champ_objet('bras', Champ().chaine([(*p, q) for p, q in zip(B[::6], np.linspace(.0062, .0026, len(B[::6])))], k=.002), .0010, pm, lambda V, N: np.tile([.013, .036, .120], (len(V), 1)))
        n1, n2 = 9, 10
        for i in range(n2):                                                # les secondaires
            p = B[2 + int(i * 1.7)]
            t = i / (n2 - 1)
            remige(p + [0, .002, -.0012 - .0002 * i], (s * (.06 + .26 * t), 1, -.03), (0, .05, 1), .038 + .006 * t, .0062, pm, nu, courbe=.05, nv=20)
        for i in range(n1):                                                # les primaires, de plus en plus longues : la faux
            p = B[20 + int(i * 2.1)]
            t = (i + 1) / n1
            remige(p + [0, .001, .0004 + .0003 * i], (s * (.34 + 1.25 * t), 1 - .30 * t, -.03), (0, .05, 1), .050 + .050 * t ** .9, .0060 - .0014 * t, pm, nu, courbe=.09, pointe=1.4, larg=.98, nv=26)
        for rang, (dl, ln, dz) in enumerate(((.010, .021, .0022), (.004, .016, .0040))):      # deux rangs de couvertures bleues
            for i in range(15):
                p = B[1 + int(i * 2.5)]
                t = i / 14
                remige(p + [0, dl * .5 - .002, dz], (s * (.10 + .75 * t), 1 - .2 * t, -.10), (0, .15, 1), ln * (1 + .15 * t), .0050, pm, bl, courbe=.05, nv=14)
        for i in range(5):                                                 # la queue en fourche
            l = (.030, .034, .040, .050, .108)[i]
            o = remige((s * (.0012 + .0018 * i), .054, .0030 - .0006 * i), (s * (.05 + .075 * i), 1, -.02), (0, .02, 1), l, (.0052, .0050, .0048, .0044, .0036)[i], pm, (lambda v, q: melanger(nu(v, q), (.75, .66, .52), .85 * max(0, 1 - ((v - .42) / .07) ** 2) * (q * s < .1))) if i < 4 else nu, courbe=.02, pointe=.7 if i == 4 else 2.0, larg=.80 if i == 4 else .92, nv=30)
    be = mat('bec', (.012, .012, .014), .3)
    champ_objet('bec', Champ().cone((0, -.0580, .0050), (0, -.0690, .0030), .0040, .0006, k=.001), .0005, be)
    for e in yeux:
        oeil_noir(e, .0034)
    pose(list(bpy.data.objects), rot=(58, 158, 8), loc=(.004, 0, -.012), ech=1.14)
    panneau((-.40, -.45, .45), (0, 0, 0), .4, .4, (.85, .92, 1), 1.8)
    return .152


def jeton():
    """Jetons de manège : laiton frappé d'un cheval de bois et de points, poli par les poches ; un second derrière."""
    from PIL import Image, ImageDraw, ImageFilter
    m = teinter(mat('laiton', (.6, .4, .15), .27, 1, var=0, bump=.12, scale=90))
    n = 1100
    im = Image.new('L', (n, n), 0)
    d = ImageDraw.Draw(im)
    R = lambda x, y: (n / 2 + x * n / 2, n / 2 - y * n / 2)

    def poly(P, v=255, k=160):
        Q = np.array(P, float)
        t = np.arange(len(Q) + 1)
        from scipy.interpolate import CubicSpline
        c = CubicSpline(t, np.r_[Q, Q[:1]], bc_type='periodic')(np.linspace(0, len(Q), k))
        d.polygon([R(x, y) for x, y in c], fill=v)
    # un cheval de manège au galop, tourné vers la gauche, sur sa barre torse
    d.rectangle([*R(.045, .74), *R(.085, -.74)], fill=120)
    poly([(-.20, .10), (-.05, .16), (.12, .13), (.28, .16), (.36, .04), (.32, -.10), (.18, -.13), (.00, -.14), (-.16, -.11), (-.25, .00)], 215)
    poly([(-.14, .14), (-.20, .30), (-.28, .43), (-.40, .47), (-.52, .36), (-.57, .27), (-.52, .23), (-.42, .27), (-.36, .24), (-.35, .10), (-.27, -.04), (-.16, -.04)], 225)
    poly([(-.33, .46), (-.32, .56), (-.27, .47)], 240)
    for p in ([(-.22, -.02), (-.36, -.08), (-.48, -.05), (-.55, -.14), (-.50, -.17), (-.45, -.12), (-.34, -.16), (-.20, -.13)], [(-.16, -.06), (-.24, -.22), (-.38, -.26), (-.40, -.37), (-.35, -.37), (-.31, -.31), (-.17, -.27), (-.07, -.11)],
              [(.20, -.06), (.24, -.22), (.38, -.32), (.40, -.45), (.45, -.45), (.45, -.29), (.35, -.18), (.35, -.02)], [(.28, .00), (.40, -.12), (.53, -.17), (.60, -.29), (.65, -.27), (.60, -.12), (.46, -.02), (.34, .08)]):
        poly(p, 200)
    poly([(.33, .12), (.46, .20), (.60, .14), (.66, .00), (.60, .02), (.52, .06), (.43, .04), (.36, .03)], 235)
    for i in range(6):                                                     # la crinière
        a = i / 5
        x, y = -.28 + .14 * a, .46 - .30 * a
        poly([(x - .02, y + .01), (x + .06, y + .05), (x + .13, y - .01), (x + .10, y - .07), (x + .04, y - .04)], 250, 60)
    d2 = ImageDraw.Draw(im)
    poly([(-.06, .16), (.02, .21), (.13, .18), (.15, .05), (.08, -.02), (-.02, .00), (-.07, .07)], 255)
    d2.ellipse([*R(-.455, .385), *R(-.425, .355)], fill=60)
    for i in range(36):
        a = i * PI2 / 36
        x, y = .855 * math.cos(a), .855 * math.sin(a)
        d2.ellipse([*R(x - .020, y + .020), *R(x + .020, y - .020)], fill=210)
    b1, b2 = (np.asarray(im.filter(ImageFilter.GaussianBlur(q)), float) / 255 for q in (3, 9))
    rel = .55 * b1 + .45 * b2

    def un(g, cheval=True):
        k = 620
        U = np.linspace(-1.0, 1.0, k)
        XX, ZZ = np.meshgrid(U, U, indexing='ij')
        q = np.hypot(XX, ZZ)
        px = np.clip(((XX + 1) / 2 * (n - 1)).astype(int), 0, n - 1)
        pz = np.clip(((1 - ZZ) / 2 * (n - 1)).astype(int), 0, n - 1)
        h = rel[pz, px] * .0052 * (1 if cheval else .8)
        h = h + .0034 * np.exp(-((q - .945) / .030) ** 4) - .0006 * np.exp(-((q - .775) / .008) ** 2)
        RR = .092
        P = np.stack([XX * RR, -(.0048 + h), ZZ * RR], -1)
        us = bruit(P, 55, g)
        P[..., 1] -= .00025 * us + .0006 * np.minimum(0, bruit(P, 130, g + 2) + .5)
        # on ramène les bords de la grille sur le cercle
        ok = q < .998
        id_ = np.arange(k * k).reshape(k, k)
        gg = ok[:-1, :-1] & ok[1:, :-1] & ok[:-1, 1:] & ok[1:, 1:]
        F = np.stack([id_[:-1, :-1], id_[:-1, 1:], id_[1:, 1:], id_[1:, :-1]], -1)[gg][:, ::-1]
        V = P.reshape(-1, 3)
        hh = h.reshape(-1) / .0056
        C = melanger((.210, .105, .034), (.640, .420, .150), np.clip(.30 + hh * .85 + .25 * us.reshape(-1), 0, 1))
        C = melanger(C, (.12, .135, .085), np.clip(bruit(V, 38, g + 5) * 1.5 - .70, 0, .55) * (hh < .5))
        a = [objet('face', V, F, m, C)]
        b = set(bpy.data.objects)
        T_ = np.linspace(0, PI2, 240, endpoint=False)
        cr = .0009 * (np.sin(T_ * 90) > 0)
        X = np.array([[(ro * RR * math.cos(t) + e * c_ * math.cos(t), y, ro * RR * math.sin(t) + e * c_ * math.sin(t)) for t, c_ in zip(T_, cr)] for ro, y, e in ((.985, -.0066, 0), (.998, -.0060, 0), (1.004, -.0045, 1), (1.004, .0045, 1), (.995, .0060, 0), (.60, .0062, 0), (.02, .0062, 0))])
        o = grid('tranche', X, m, close=True)
        couleurs(o, melanger((.30, .165, .055), (.62, .41, .15), .5 + .5 * bruit(X.reshape(-1, 3), 60, g)))
        return a + [o for o in bpy.data.objects if o not in b]
    pose(un(3), rot=(-12, 10, 16), loc=(-.022, -.018, .012), ech=1.12)
    pose(un(9), rot=(-16, -22, -14), loc=(.052, .040, -.030), ech=.92)
    studio(1.1)
    return .150


def chat():
    """Chat de la place : tigré gris-brun à plastron blanc, assis bien droit, la queue ramenée sur les pattes, les yeux verts."""
    r = np.random.default_rng(37)
    T = dict(gris=(.270, .225, .175), sombre=(.045, .037, .030), blanc=(.84, .80, .73), creme=(.44, .36, .27), oreille=(.150, .115, .088))
    f = Champ()
    f.oeuf((0, .034, -.078), (.0440, .0520, .0430), k=.03, poil=.0100, teinte='gris', sens=(0, .3, -1))
    f.oeuf((0, .012, -.036), (.0350, .0370, .0500), k=.03, poil=.0098, teinte='gris', sens=(0, .35, -.95), rot=Matrix.Rotation(.26, 3, 'X'))
    f.oeuf((0, -.004, -.006), (.0290, .0260, .0330), k=.024, poil=.0098, teinte='gris', sens=(0, .15, -1))
    f.oeuf((0, -.014, .042), (.0310, .0300, .0270), k=.018, poil=.0060, teinte='gris', sens=(0, .9, -.25))
    f.paire('oeuf', (.0165, -.022, .0340), (.0135, .0150, .0125), k=.010, poil=.0066, teinte='gris', sens=(.45, .75, -.3))
    f.paire('oeuf', (.0062, -.0430, .0318), (.0078, .0080, .0066), k=.006, poil=.0036, teinte='blanc', sens=(.35, .85, -.2))
    f.cone((0, -.034, .044), (0, -.0455, .0365), .0085, .0050, k=.008, poil=.0030, teinte='creme', sens=(0, .8, .7))
    f.oeuf((0, -.0400, .0245), (.0062, .0060, .0050), k=.006, poil=.0034, teinte='blanc', sens=(0, .7, -.6))
    f.paire('oeuf', (.0300, .020, -.086), (.0185, .0400, .0340), k=.018, poil=.0095, teinte='gris', sens=(.1, .1, -1), rot=Matrix.Rotation(-.20, 3, 'X'))
    f.paire('cone', (.0290, .010, -.1210), (.0280, -.028, -.1230), .0100, .0088, k=.010, poil=.0046, teinte='blanc', sens=(0, -1, 0))
    f.paire('cone', (.0155, -.010, -.020), (.0140, -.024, -.078), .0135, .0098, k=.014, poil=.0070, teinte='gris', sens=(0, -.1, -1))
    f.paire('cone', (.0140, -.024, -.078), (.0125, -.028, -.1160), .0098, .0086, k=.008, poil=.0046, teinte='blanc', sens=(0, -.1, -1))
    f.paire('oeuf', (.0125, -.0355, -.1215), (.0098, .0130, .0078), k=.006, poil=.0036, teinte='blanc', sens=(0, -1, -.2))
    yeux = [toucher(f, (s * .0125, -.0280, .0455), (s * .42, -1, .10)) for s in (1, -1)]
    nez = toucher(f, (0, -.040, .0365), (0, -1, .10))
    f.paire('cone', (.0190, -.0085, .0600), (.0255, -.0060, .0880), .0088, .0022, k=.007, poil=.0036, teinte='oreille', sens=(.2, .2, 1))
    f.paire('cone', (.0120, -.0085, .0630), (.0240, -.0062, .0860), .0062, .0020, k=.006, poil=.0036, teinte='oreille', sens=(.2, .2, 1))
    # la queue, enroulée devant les pattes
    q_ = smooth([(.018, .074, -.106), (.058, .058, -.120), (.070, .008, -.1225), (.052, -.036, -.1230), (.012, -.056, -.1235), (-.026, -.056, -.1235)], 14)
    f.chaine([(*p, .0105 - .0020 * i / 13) for i, p in enumerate(q_)], k=.006, poil=.0086, teinte='gris')

    def robe(P, N, C):
        x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
        n = bruit(P, 60, 3)
        C = C * (1 + .22 * bruit(P, 240, 4))[:, None]
        fl = np.sin((y * 1.3 + z * .55) * 190 + 3.2 * n + 5 * bruit(P, 22, 8)) * (y > -.02) * (z < .018)       # les rayures des flancs
        qd = np.minimum.reduce([np.linalg.norm(P - c, axis=1) for c in q_]) < .0165
        iq = np.argmin(np.array([np.linalg.norm(P - c, axis=1) for c in q_]), 0) + 0.0
        fl = np.where(qd, np.sin(iq * 2.1 + .8 * n), fl)
        k = np.clip(fl * 2.2 - .55, 0, 1)
        tete = (z > .024) & (y < .02)
        fr = np.clip(np.sin(x * 620 + .8 * n) * 2 - .4, 0, 1) * (z > .056) * (y > -.036)                       # le M du front et les raies du crâne
        jo = np.clip(np.sin((z - .034 + .5 * (y + .03)) * 640 + n) * 2 - .7, 0, 1) * (x > .020) * (y > -.034) * (z < .052)
        k = np.where(tete & ~qd, np.maximum(fr, jo), k)
        C = melanger(C, T['sombre'], k * .80)
        C = melanger(C, T['sombre'], np.clip((iq - 11.4) / 1.0, 0, 1) * qd * .85)
        l = np.interp(z, [-.12, -.07, -.02, .012, .028], [.018, .015, .020, .020, .0150])
        pl = np.clip((l + .004 * n - x) / .005 + .5, 0, 1) * np.clip((-N[:, 1] + .10) / .3, 0, 1) * (y < .0) * (z < .0300) * ~qd
        C = melanger(C, T['blanc'], pl)
        ba = ((np.abs(z + .066) < .0024) | (np.abs(z + .052) < .0024)) & (y < -.008) & (x > .012) & ~qd
        C = melanger(C, T['sombre'], ba * .6)
        d = np.linalg.norm(np.stack([x, y, z], 1) - np.abs(yeux[0]) * [1, -1, 1], axis=1)
        C = melanger(C, (.72, .64, .52), np.clip((.0110 - d) / .003, 0, 1) * .7)
        return melanger(C, T['sombre'], np.clip((.0076 - d) / .0012, 0, 1) * .9)

    def ras(P, L):
        g = np.ones(len(P), bool)
        for e in yeux:
            d = np.linalg.norm(P - e, axis=1)
            g &= d > .0062
            L = L * np.clip((d - .003) / .011, .28, 1)
        g &= np.linalg.norm(P - nez, axis=1) > .0032
        return g, L
    fourrure(f, T, r, robe, ras, n=(95000, 105000), rayon=(.00018, .00023), couche=(.82, .74), pas=.0018, taille=.0050, nuance=.15)
    for s, e in zip((1, -1), yeux):
        oeil(e + norme(-e * [1, 0, 0]) * .0004 + [0, .0010, 0], (s * .22, -1, .02), .0062, (.250, .330, .060), pupille=(.36, .74))
    ro = mat('nez', (.46, .19, .16), .42, var=0)
    champ_objet('nez', Champ().oeuf(nez + [0, 0, .0004], (.0033, .0022, .0023), k=.001), .0004, ro)
    tube('bouche', [tuple(nez + [0, -.0006, -.002]), tuple(nez + [0, -.0014, -.0052]), tuple(nez + [.0012, -.0010, -.0066])], .00035, mat('b', (.10, .05, .04), .6))
    # l'intérieur des oreilles, rosé
    pe = mat('conque', (.42, .24, .19), .7, var=.1, sss=.1)
    for s in (1, -1):
        a, b, c = np.array([s * .0110, -.0162, .0630]), np.array([s * .0238, -.0148, .0620]), np.array([s * .0250, -.0098, .0850])
        n = norme(np.cross(b - a, c - a))
        n = n if n[1] < 0 else -n
        o = mesh('conque', [tuple(a * (1 - u - v) + b * u + c * v + n * .0006) for u, v in ((0, 0), (.5, 0), (1, 0), (.5, .5), (.02, .97), (0, .5))], [(0, 1, 5), (1, 2, 3), (1, 3, 5), (5, 3, 4)], pe)
        k = 160
        t = r.random(k)
        P = a + (c - a) * t[:, None] * .8 if s > 0 else a + (c - a) * t[:, None] * .8
        poser_poil('duvet', P + n * .0004, np.tile(n, (k, 1)), np.tile(norme(np.array([s * .5, -.2, .6])), (k, 1)), r.uniform(.006, .011, k), np.tile([.70, .62, .52], (k, 1)), matiere_poil('d', .45, .5, .6), r, couche=.75, rayon=.00014, k=4, meche=.3, fouillis=.10)
    k = 26
    P = np.array([[s * r.uniform(.007, .012), r.uniform(-.050, -.044), r.uniform(.029, .035)] for s in (1, -1) for _ in range(k // 2)])
    poser_poil('moustache', P, norme(P * [1, 0, 0]), np.tile([0, -.2, .05], (k, 1)), r.uniform(.026, .040, k), np.tile([.85, .82, .76], (k, 1)), matiere_poil('m', .35, .5, .9), r, couche=.30, rayon=.00015, k=7, meche=0, fouillis=.16, tombe=.12)
    pose(list(bpy.data.objects), rot=(0, 0, -20), loc=(-.004, 0, .018), ech=1.18)
    return .156


def boite_a_musique():
    """Boîte à musique ouverte : le cylindre et ses picots, le peigne de huit lames, la manivelle, un couvercle marqueté."""
    bo = teinter(mat('noyer', (.3, .15, .07), .34, var=0, bump=.10, scale=120))
    bo.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value = .35
    la = mat('laiton', (.66, .45, .165), .24, 1, bump=.08, scale=60, var=.2)
    ac = mat('acier', (.55, .55, .56), .26, 1, bump=.08, scale=60, var=.12)
    ve = mat('velours', (.012, .085, .095), .9, sheen=1.0, bump=.4, scale=500)
    Lx, Ly, H, e = .098, .066, .046, .0070

    def bloc(a, b, m=bo, bis=.0014, fil=0):
        b_ = set(bpy.data.objects)
        x0, y0, z0 = a
        x1, y1, z1 = b
        o = mesh('bloc', [(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], m, smooth=False)
        for x in bpy.data.objects:
            x.select_set(x is o)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.mesh.subdivide(number_cuts=60)
        bpy.ops.object.mode_set(mode='OBJECT')
        V = sommets(o)
        if m is bo:
            ax = [1, .08, 1] if fil == 1 else [.08, 1, 1]
            v = .5 + .5 * np.clip(1.6 * bruit(V * ax, 90, 3 + fil), -1, 1)
            couleurs(o, melanger((.105, .044, .018), (.300, .140, .058), v) * (1 + .10 * bruit(V * ax, 420, 5))[:, None])
        biseau(o, bis, 3)
        return o
    bloc((-Lx, -Ly, 0), (Lx, Ly, e))
    bloc((-Lx, -Ly, e), (Lx, -Ly + e, H))
    bloc((-Lx, Ly - e, e), (Lx, Ly, H))
    bloc((-Lx, -Ly + e, e), (-Lx + e, Ly - e, H), fil=1)
    bloc((Lx - e, -Ly + e, e), (Lx, Ly - e, H), fil=1)
    bloc((-Lx + e, -Ly + e, e), (Lx - e, Ly - e, e + .003), ve, .0005)
    # le mécanisme
    bloc((-.078, -.040, .013), (.070, .046, .0165), la, .0008)
    c = np.array([-.004, .016, .0340])
    n, k = 120, 96
    A = np.linspace(0, PI2, k, endpoint=False)
    X = np.array([[(c[0] - .056 + .112 * v, c[1] + .0150 * math.cos(a), c[2] + .0150 * math.sin(a)) for a in A] for v in np.linspace(0, 1, n)])
    grid('cylindre', X, la, close=True)
    for x in (-.0605, .0525):
        o = bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=.0172, depth=.0030, location=(c[0] + x + .004, c[1], c[2]), rotation=(0, math.pi / 2, 0))
        bpy.context.object.data.materials.append(la)
        biseau(bpy.context.object, .0006)
    r = np.random.default_rng(8)
    air = [0, 2, 4, 7, 5, 4, 2, 3, 1, 0, 6, 4, 5, 3, 2, 1, 0, 2, 4, 6, 7, 5, 3, 1]
    for i, no in enumerate(air):
        for dd in ((0, 3) if i % 3 == 0 else (0,)):
            a = i / len(air) * PI2 + .1
            x = c[0] - .049 + .014 * ((no + dd) % 8)
            d = np.array([0, math.cos(a), math.sin(a)])
            p = c + d * .0150
            tube('picot', [(x, *(p[1:])), (x, *(p + d * .0014)[1:]), (x, *(p + d * .0030)[1:])], .0011, ac)
    # le peigne : huit lames, de la plus longue à la plus courte
    for i in range(8):
        x = c[0] - .049 + .014 * i
        y1 = c[1] - .0172
        y0 = -.034 + .0016 * i
        bloc((x - .0058, y0, .0325), (x + .0058, y1, .0343), ac, .0004)
    bloc((c[0] - .058, -.044, .0165), (c[0] + .058, -.030, .0350), ac, .0010)
    for x in (-.044, 0, .044):
        lathe([(.0001, .0390), (.0040, .0388), (.0050, .0372), (.0050, .0350)], la, 32, 1)
        o = [o for o in bpy.data.objects if o.type == 'MESH'][-1]
        o = max((o for o in bpy.data.objects if o.type == 'MESH' and len(o.data.vertices) <= 32 * 40 and o.location.length == 0 and abs(sum(v.co.x for v in o.data.vertices)) < 1e-4 and o.data.materials and o.data.materials[0] is la and 'vis' not in o), key=lambda o: o.name, default=None)
        if o:
            o['vis'] = 1
            o.location = (c[0] + x, -.037, 0)
    # la manivelle, sortie par le côté
    tube('axe', [(.060, c[1], c[2] - .006), (.085, c[1], c[2] - .006), (.112, c[1], c[2] - .006)], .0026, ac)
    tube('bras', [(.112, c[1], c[2] - .006), (.1125, c[1] - .012, c[2] + .004), (.1125, c[1] - .028, c[2] + .020)], .0024, ac)
    champ_objet('poignee', Champ().cone((.114, c[1] - .028, c[2] + .020), (.134, c[1] - .028, c[2] + .020), .0056, .0072, k=.002), .0008, mat('os', (.76, .66, .48), .35, sss=.1))
    # le couvercle, ouvert, et son motif de bois clair
    b_ = set(bpy.data.objects)
    bloc((-Lx, -.0040, 0), (Lx, .0040, 2 * Ly))
    cl = mat('erable', (.62, .43, .21), .34, bump=.1, scale=200, var=.15)
    te = mat('teinte', (.018, .115, .125), .34, bump=.1, scale=200, var=.15)
    o = plaque(cercle(.047, 96), .0008, cl, [cercle(.0440, 96)], l=.0001)
    P2 = [o]
    for i in range(8):
        a = i * PI2 / 8 + PI2 / 16
        w = PI2 / 16
        P2.append(plaque([(0.004 * math.cos(a), .004 * math.sin(a)), (.021 * math.cos(a - w * .9), .021 * math.sin(a - w * .9)), (.041 * math.cos(a), .041 * math.sin(a)), (.021 * math.cos(a + w * .9), .021 * math.sin(a + w * .9))], .0008, cl if i % 2 else te, l=.0001))
    for sx in (1, -1):
        for sz in (1, -1):
            P2.append(plaque([(sx * .088, sz * .056), (sx * .070, sz * .056), (sx * .088, sz * .038)], .0008, cl, l=.0001))
    pose(P2, rot=(90, 0, 0), loc=(0, -.0043, Ly))
    pose([o for o in bpy.data.objects if o not in b_ and o.parent is None], rot=(-16, 0, 0), loc=(0, Ly - .003, H + .001))
    for s in (1, -1):
        tube('charniere', [(s * .062 - .012, Ly + .001, H + .002), (s * .062, Ly + .001, H + .002), (s * .062 + .012, Ly + .001, H + .002)], .0032, la)
    pose([o for o in bpy.data.objects if o.parent is None], rot=(14, 0, -26), loc=(-.006, 0, -.082), ech=1.04)
    studio()
    return .154


TOUT = (masque, lanterne, rose, ruban, fleche, tambourin, hirondelle, jeton, chat, boite_a_musique)
