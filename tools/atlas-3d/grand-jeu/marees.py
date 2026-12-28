"""L'archipel des Marées : la vue d'ensemble à marée haute et à marée basse, puis son port sur pilotis.

Relief réel de l'archipel de Træna (Norvège), tuiles Terrain Tiles. Les fonds sont inventés : le relief mesuré s'arrête à la surface. Une unité = 100 m.
usage : marees.py haute basse port-basse port-haute [--essai] [--spp N]
"""
from decor import *
from scene import cam
from human import tube, grid
from decors import sun, boite, ciel_degrade
from scipy.ndimage import distance_transform_edt, zoom

LAT, LON, KM, Z = 66.49, 12.08, 12, 12
HAUTE, BASSE = .018, -.050                                                    # niveaux de la mer, en unités (1,8 m et -5 m)
ECHZ = 1.5


def relief():
    f = os.path.join(TRAVAIL, 'traena.npy')
    if not os.path.exists(f):
        from dem import dem
        a, res = dem(LAT, LON, KM, Z)
        np.save(f, np.r_[a.ravel(), a.shape, res].astype(np.float32))
    q = np.load(f)
    h_, l_, res = int(q[-3]), int(q[-2]), float(q[-1])
    return q[:-3].reshape(h_, l_), res


def archipel():
    a, res = relief()
    a = a[::-1]                                                               # la première ligne devient le sud
    k = 2
    A = np.clip(zoom(gaussian_filter(a, .7), k, order=1), 0, None)
    A = gaussian_filter(A, .8)
    p = res / k / 100
    h_, l_ = A.shape
    X, Y = np.meshgrid((np.arange(l_) - l_ / 2) * p, (np.arange(h_) - h_ / 2) * p)
    terre = A > .8
    d = distance_transform_edt(~terre) * p
    n1, n2, n3 = bruit2(X, Y, .22, 3), bruit2(X, Y, .9, 4), bruit2(X, Y, 3.2, 5)
    # les hauts-fonds : ils descendent doucement, se creusent en chenaux, et se touchent d'une île à l'autre
    d2 = distance_transform_edt(~(gaussian_filter(terre.astype(float), 3) > .5)) * p
    pl = 1 / (1 + (d2 / (2.3 + 1.2 * n1)) ** 2.2)
    fond = -.125 + .098 * pl + .020 * n2 * pl + .010 * n1
    chenal = np.exp(-(np.abs(n1 + .35 * n2) / .10) ** 2)
    fond -= .060 * chenal * np.clip(d / .5, 0, 1) * np.clip(pl * 1.6 - .25, 0, 1)
    recif = np.clip(n3 + .5 * n2 - .62, 0, 1) * pl * .16
    fond = np.minimum(fond + recif, .010)
    cote = np.clip(d / .35, 0, 1)
    H = np.where(terre, A / 100 * ECHZ + .012, fond * cote + .012 * (1 - cote))
    pente = np.hypot(*np.gradient(H, p))
    H += np.where(terre, (.014 * n3 + .010 * bruit2(X, Y, 8, 7)) * np.clip(H / .3, 0, 1) * np.clip(pente * 2, .15, 1), 0)
    # les parois : couloirs et arêtes, plus forts là où la pente est raide ; le relief mesuré, à 15 m, ne les donne pas
    raide = np.clip(gaussian_filter(pente, 2) - .35, 0, 1.2)
    ar = lambda f_, g: 1 - 2 * np.abs(bruit2(X, Y, f_, g, 3))
    H += np.where(terre, raide * (.16 * ar(.9, 11) + .085 * ar(2.3, 12) + .035 * ar(5.5, 13) - .06) * np.clip(H / .5, 0, 1), 0)
    # les plats : bosses de granit et creux de tourbe
    H += np.where(terre, np.clip(.055 * bruit2(X, Y, 2.1, 21) + .025 * bruit2(X, Y, 5, 22), -.01, 1) * np.clip(d_int(terre, p) / .5, 0, 1), 0)
    H = np.where(terre, np.maximum(H, .012), H)
    pente = np.hypot(*np.gradient(H, p))
    return X, Y, H, pente, recif, d, p


def d_int(terre, p):
    return distance_transform_edt(terre) * p


def teinter(o, C):
    o.data.color_attributes.new('teinte', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', np.c_[C.reshape(-1, C.shape[-1]), np.ones((C.size // C.shape[-1], 4 - C.shape[-1]))].astype(np.float32).ravel())


def matiere_teinte(nom, rug=.92, bosse=.6, ech=24):
    m = mat(nom, (.5, .5, .5), rug, var=0, bump=bosse, scale=ech)
    N, K = m.node_tree.nodes, m.node_tree.links
    at = N.new('ShaderNodeAttribute')
    at.attribute_name = 'teinte'
    K.new(at.outputs['Color'], N['Principled BSDF'].inputs['Base Color'])
    return m, at


def ensemble(niveau, amb='matin'):
    X, Y, H, pente, recif, d, p = archipel()
    mer = niveau
    n2, n3 = bruit2(X, Y, .9, 4), bruit2(X, Y, 4, 9)
    L_ = lambda a, b, q: np.asarray(a) * (1 - q[..., None]) + np.asarray(b) * q[..., None]
    s = lambda x, a, b: lisse((x - a) / (b - a))
    herbe = L_((.105, .125, .040), (.165, .150, .055), np.clip(.5 + .6 * n2 + .3 * n3, 0, 1))
    roche_ = L_((.120, .118, .112), (.235, .225, .205), np.clip(.45 + .5 * n3 + .3 * n2, 0, 1))
    C = L_(herbe, roche_, np.clip(s(pente + .25 * n3 + .12 * n2, .42, .80) + s(H, 2.2, 3.4) * .5, 0, 1))
    sable = L_((.62, .50, .33), (.78, .66, .47), np.clip(.5 + .7 * n2, 0, 1))
    algue = L_((.050, .046, .020), (.090, .075, .028), np.clip(.5 + .8 * n3, 0, 1))
    bas = L_(sable, algue, np.clip(s(recif, .004, .02) + s(n3 + n2 * .6, .55, .95) * .75, 0, 1))
    C = L_(bas, C, s(H, .016, .045))
    # ce qui vient d'être découvert est mouillé, donc plus sombre ; sous l'eau, le fond se perd
    mouille = (1 - s(H, .0, .022)) * s(H, mer - .004, mer + .001)
    C = C * (1 - .42 * mouille[..., None])
    prof = np.clip(mer - H, 0, None)
    C = np.where((prof > 0)[..., None], C * np.exp(-prof[..., None] * np.array([26, 9, 7.])) * .9, C)
    m, at = matiere_teinte('archipel', .93, 1.0, 5.5)
    b = m.node_tree.nodes['Principled BSDF']
    a2 = m.node_tree.nodes.new('ShaderNodeAttribute')
    a2.attribute_name = 'rug'
    m.node_tree.links.new(a2.outputs['Fac'], b.inputs['Roughness'])
    o = grid('archipel', np.dstack([X, Y, H]), m)
    o.data.shade_smooth()
    teinter(o, C)
    o.data.attributes.new('rug', 'FLOAT', 'POINT').data.foreach_set('value', (.94 - .62 * mouille * (1 - s(recif, .004, .02))).astype(np.float32).ravel())
    # la mer : transparente au bord, turquoise sur le sable, profonde au large ; un liseré d'écume sur les rives
    eau = mat('mer', (.5, .5, .5), .10, var=0)
    N, K, calc = noeud(eau)
    b = N['Principled BSDF']
    at = N.new('ShaderNodeAttribute')
    at.attribute_name = 'teinte'
    K.new(at.outputs['Color'], b.inputs['Base Color'])
    al = N.new('ShaderNodeAttribute')
    al.attribute_name = 'voile'
    K.new(al.outputs['Fac'], b.inputs['Alpha'])
    tc, mp, t1, t2, bu, bu2 = [N.new('ShaderNode' + k) for k in ('TexCoord', 'Mapping', 'TexNoise', 'TexNoise', 'Bump', 'Bump')]
    mp.inputs['Scale'].default_value = (1.0, 2.4, 1)
    mp.inputs['Rotation'].default_value = (0, 0, .5)
    t1.inputs['Scale'].default_value, t1.inputs['Detail'].default_value = 3.2, 8
    t2.inputs['Scale'].default_value, t2.inputs['Detail'].default_value = .25, 3
    K.new(tc.outputs['Object'], mp.inputs[0]); K.new(mp.outputs[0], t1.inputs['Vector']); K.new(tc.outputs['Object'], t2.inputs['Vector'])
    bu.inputs['Strength'].default_value, bu.inputs['Distance'].default_value = .16, .05
    K.new(t1.outputs['Fac'], bu.inputs['Height']); K.new(bu.outputs[0], b.inputs['Normal'])
    K.new(calc('MULTIPLY_ADD', t2.outputs['Fac'], .22, .03), b.inputs['Roughness'])
    ce = L_((.050, .235, .225), (.012, .085, .118), s(prof, .010, .055))
    ce = L_(ce, (.006, .034, .060), s(prof, .05, .12))
    ecume = np.exp(-((prof - .0035) / .0028) ** 2) * np.clip(.35 + .9 * n3 + .5 * n2, 0, 1) * (prof > 0)
    ce = L_(ce, (.78, .80, .78), ecume)
    vo = np.clip(np.maximum(.30 + .70 * s(prof, .004, .07), ecume), 0, 1)
    g = 3
    q = (slice(None, None, 2), slice(None, None, 2))
    w = grid('mer', np.dstack([X[q], Y[q], np.full_like(X[q], mer)]), eau)
    teinter(w, ce[q])
    w.data.attributes.new('voile', 'FLOAT', 'POINT').data.foreach_set('value', vo[q].astype(np.float32).ravel())
    large = mat('large', (.006, .034, .060), .16, var=0)
    x0, x1, y0, y1 = X.min(), X.max(), Y.min(), Y.max()
    from human import mesh as maillage
    maillage('large', [(-900, y1 - .05, mer - .002), (900, y1 - .05, mer - .002), (900, 2600, mer - .002), (-900, 2600, mer - .002)], [(0, 1, 2, 3)], large, smooth=False)
    for a_, b_ in ((-900, x0 + .05), (x1 - .05, 900)):
        maillage('large', [(a_, -400, mer - .002), (b_, -400, mer - .002), (b_, y1, mer - .002), (a_, y1, mer - .002)], [(0, 1, 2, 3)], large, smooth=False)
    haut = lambda x, y: float(H[int(np.clip((y - y0) / p, 0, H.shape[0] - 1)), int(np.clip((x - x0) / p, 0, H.shape[1] - 1))])
    return haut, X, Y, H, d


def voir_haut(nom='marees-relief'):
    """Le relief vu de dessus, pour choisir où poser la caméra et le port."""
    from PIL import Image
    X, Y, H, pente, recif, d, p = archipel()
    im = np.zeros((*H.shape, 3))
    im[:] = (40, 80, 120)
    im[H > BASSE] = (190, 170, 120)
    im[H > HAUTE] = (90, 120, 60)
    s = np.clip(.6 + np.gradient(H, p)[1] * .5 + np.gradient(H, p)[0] * .5, .2, 1.3)[..., None]
    I = Image.fromarray(np.clip(im * s, 0, 255).astype(np.uint8)[::-1])
    print(X.min(), X.max(), Y.min(), Y.max(), H.max())
    I.save(travail(nom + '.png'))


PORT, PHARE = (-1.9, -8.6), (-13.6, -10.2)


def maisonnette(x, y, z, rot, r, M):
    """Une maison du port vue de très loin : pieux, plancher, murs gris, toit d'herbe ou de bardeaux."""
    l_, w_, h_ = r.uniform(.20, .28), r.uniform(.14, .17), r.uniform(.10, .15)
    def f():
        for a in (-1, 0, 1):
            for b in (-1, 1):
                boite((a * l_ * .45, b * w_ * .45, -.075), (.012, .012, .17), M['pieu'], biseau=0)
        boite((0, 0, .004), (l_ * 1.35, w_ * 1.5, .012), M['pieu'], biseau=0)
        boite((0, 0, .01 + h_ / 2), (l_, w_, h_), M['mur' if r.random() < .75 else 'mur2'], biseau=0)
        from human import mesh as maillage
        e, t = .025, .085
        maillage('toit', [(-l_ / 2 - e, -w_ / 2 - e, h_), (l_ / 2 + e, -w_ / 2 - e, h_), (l_ / 2 + e, 0, h_ + t), (-l_ / 2 - e, 0, h_ + t), (-l_ / 2 - e, w_ / 2 + e, h_), (l_ / 2 + e, w_ / 2 + e, h_),
                          (-l_ / 2, -w_ / 2, h_), (-l_ / 2, w_ / 2, h_), (-l_ / 2, 0, h_ + t * .9), (l_ / 2, -w_ / 2, h_), (l_ / 2, w_ / 2, h_), (l_ / 2, 0, h_ + t * .9)],
                 [(0, 1, 2, 3), (3, 2, 5, 4), (6, 8, 7), (9, 10, 11)], M['toit' if r.random() < .6 else 'toit2'], smooth=False)
        for a in (-.28, .28):
            boite((a * l_, -w_ / 2 - .002, .01 + h_ * .55), (.026, .006, .032), M['lueur'], biseau=0)
            boite((-a * l_, w_ / 2 + .002, .01 + h_ * .55), (.026, .006, .032), M['lueur'], biseau=0)
    return groupe(f, loc=(x, y, z), rot=rot)


def vie_des_iles(haut, X, Y, H, d, niveau):
    r = np.random.default_rng(6)
    M = dict(pieu=mat('pieu-loin', (.13, .115, .10), .9), mur=mat('mur-gris', (.30, .29, .27), .9, var=.2), mur2=mat('mur-ocre', (.36, .25, .12), .9, var=.2),
             toit=mat('toit-herbe', (.12, .14, .05), .95, var=.3), toit2=mat('toit-bardeau', (.16, .145, .13), .9, var=.3), lueur=mat('lueur-loin', (1, .6, .3), 1, emit=((1, .55, .22), 5), var=0))
    # les maisons suivent la rive, sur l'eau à marée haute, sur le sable à marée basse
    P, t = [], 0
    k = np.argwhere((d > .10) & (d < .75) & (np.hypot(X - PORT[0], Y - PORT[1]) < 2.3))
    for q in r.permutation(len(k)):
        x, y = X[tuple(k[q])], Y[tuple(k[q])]
        if all(math.hypot(x - a, y - b) > .40 for a, b in P):
            P.append((x, y))
        if len(P) >= 24:
            break
    gx, gy = np.gradient(gaussian_filter(d, 4))[::-1]
    p = X[0, 1] - X[0, 0]
    for x, y in P:
        i, j = int((y - Y[0, 0]) / p), int((x - X[0, 0]) / p)
        maisonnette(x, y, HAUTE + .055, math.degrees(math.atan2(gy[i, j], gx[i, j])) + 90 + r.normal(0, 8), r, M)
    P = np.array(P)
    for a in range(len(P)):                                                  # passerelles entre voisines
        for b in np.argsort(np.hypot(*(P - P[a]).T))[1:3]:
            m_, u = (P[a] + P[b]) / 2, P[b] - P[a]
            boite((*m_, HAUTE + .055), (np.hypot(*u), .035, .008), M['pieu'], (0, 0, math.degrees(math.atan2(u[1], u[0]))), biseau=0)
    # le phare de Solenne, sur son rocher
    x, y = PHARE
    k = np.argwhere((H > .05) & (np.hypot(X - x, Y - y) < 4))
    if len(k):
        q = k[np.argmax(H[tuple(k.T)])]
        x, y = X[tuple(q)], Y[tuple(q)]
    z = haut(x, y)
    bl = mat('phare-loin', (.52, .50, .46), .85, var=.15)
    from human import cyl
    cyl('phare', (x, y, z + .30), .085, .62, bl, seg=24, r2=.058, bev=0)
    cyl('phare', (x, y, z + .62), .082, .02, M['pieu'], seg=24, bev=0)
    cyl('phare', (x, y, z + .67), .042, .09, mat('feu-phare', (1, .7, .4), 1, emit=((1, .62, .30), 30), var=0), seg=16, bev=0)
    cyl('phare', (x, y, z + .75), .065, .07, M['toit2'], seg=24, r2=.004, bev=0)
    # les rochers des rives et des récifs
    ca = cailloux('rochers-rive', (.105, .100, .090))
    w = np.exp(-((d - .02) / .10) ** 2) + .5 * np.exp(-((d - .5) / .5) ** 2) * (bruit2(X, Y, 1.1, 40) > .25)
    semer(ca, X, Y, H, w * (Y < 26), 9000, .02, .15, 5, .4)
    # les balises du gué : elles disent où passer quand la mer s'en va
    a, b = np.array([PORT[0] + 1.2, PORT[1] + .4]), np.array([7.4, -5.2])
    for q in np.linspace(0, 1, 19):
        x, y = a + (b - a) * q + [.0, .5 * math.sin(q * 6)]
        if haut(x, y) < .02:
            boite((x, y, (haut(x, y) + HAUTE + .10) / 2), (.018, .018, HAUTE + .12 - haut(x, y)), M['pieu'], biseau=0)
    # barques : à flot ou posées sur le sable
    for x, y, a_ in ((-.2, -10.4, 20), (.9, -9.6, 70), (2.6, -11.2, 130), (-4.6, -14.2, 40), (5.4, -9.4, 100), (-8.4, -13.0, 160)):
        zz = max(niveau, haut(x, y))
        o = cyl('coque', (x, y, zz + .012), .5, .035, M['pieu'], seg=24, r2=.42, bev=0)
        o.rotation_euler = (math.radians(0 if niveau > haut(x, y) else 12), math.pi, math.radians(a_))
        o.scale = (.22, .075, 1)


def vue(niveau):
    import hameau
    haut, X, Y, H, d = ensemble(niveau)
    hameau.detailler(bpy.data.materials['archipel'])
    vie_des_iles(haut, X, Y, H, d, niveau)
    ciel_degrade([(0, (.92, .74, .60)), (.05, (.74, .70, .70)), (.18, (.40, .52, .66)), (1, (.10, .22, .42))], .85)
    sun(15, 108, 10.5, (1, .70, .44), .02)
    brume(['archipel', 'mer', 'large', 'rochers-rive'], (.62, .62, .64), 1500)
    for i, (x, y, z, ht, la, de, sc_, c) in enumerate(((60, 900, 20, 210, 2200, .75, .0045, (.95, .80, .70)), (-200, 700, 0, 70, 1800, .8, .008, (.88, .72, .64)), (0, 45, -.1, 3.2, 170, .55, .05, (.80, .74, .70)))):
        nappe(x, y, z, ht, la, c, de, sc_, i + 3, (.40, .75), etire=(.45, 1, 2.2))
    cam((2.6, -24.5, 5.3), (-3.6, 6, -1.0), 33, (1600, 900))
    return dict(exposition=.0, rebonds=5), dict(bloom=.25, seuil=.85)


SCENES = {'haute': lambda: vue(HAUTE), 'basse': lambda: vue(BASSE)}

if __name__ == '__main__':
    a = sys.argv[1:]
    v = lambda k, d: a[a.index(k) + 1] if k in a else d
    if a[0] == 'relief':
        voir_haut()
    ess = '--essai' in a
    for n in [x for x in a if x in SCENES]:
        t = time.time()
        bpy.ops.wm.read_factory_settings(use_empty=True)
        k, fin = SCENES[n]()
        c = bpy.context.scene.render
        e = .4 if ess else 1
        sc = reglages_rendu(int(c.resolution_x * e), int(c.resolution_y * e), int(v('--spp', 16 if ess else 90)), **k)
        sc.cycles.transparent_max_bounces = 24
        p = rendre(travail(f'gj-maree-{n}{"-essai" if ess else ""}.png'))
        finir(p, **fin).save(p[:-4] + '-fini.png')
        print('rendu', n, round(time.time() - t, 1), 's', flush=True)
