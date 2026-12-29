"""La page « La forge » : pépite, marteau, pyrite, houille, enclume, chaîne, clou, corbeau, lingot. Le fer à cheval est dans trouvailles.py."""
from outils import *


def pepite():
    """Pépite d'or natif : une masse fondue, trouée, polie sur les bosses par la rivière, un peu de quartz pris dedans."""
    m = teinter(mat('or', (.8, .5, .1), .33, 1, var=0, bump=.55, scale=190))
    r = np.random.default_rng(14)
    f = Champ()
    for i in range(24):
        a = norme(r.normal(0, 1, 3)) * np.array([.075, .045, .050]) * r.uniform(.45, 1.05)
        f.oeuf(a, r.uniform(.018, .038, 3), k=.013, rot=Matrix.Rotation(r.uniform(0, 3), 3, 'Y'))
    trous = [norme(r.normal(0, 1, 3)) * np.array([.090, .062, .066]) * r.uniform(.8, 1.0) for _ in range(26)]
    q = r.uniform(.005, .015, 26)

    def champ(P):
        d = f.champ(P) + .0068 * bruit(P, 34, 3) + .0040 * bruit(P, 82, 4) + .0014 * bruit(P, 210, 5)
        for c, s in zip(trous, q):
            e = np.linalg.norm((P - c) * [1, .8, 1.3], axis=-1) - s + .0040 * bruit(P, 70, 8)
            h = np.clip(.5 - .5 * (d + e) / .009, 0, 1)
            d = d * (1 - h) - e * h + .009 * h * (1 - h)
        return d
    V, F = volume(champ, (-.130, -.095, -.100), (.130, .095, .100), .0014)
    e = .003
    cr = np.clip(-(champ(V + e * norme(V)) - e) * 420 + .15, 0, 1)
    co = np.clip(bruit(V, 34, 3) * .5 + .5, 0, 1)
    C = melanger((.52, .270, .040), (.95, .640, .150), np.clip(co * 1.2 - .05, 0, 1))
    C = melanger(C, (.16, .075, .018), np.clip(cr * .5 + .8 * np.clip(bruit(V, 70, 9) - .35, 0, 1), 0, .8))
    qz = np.clip((bruit(V, 40, 12) - .66) * 9, 0, 1)
    o = objet('pepite', V, F, m, melanger(C, (.80, .74, .64), qz))
    a = o.data.attributes.new('metal', 'FLOAT', 'POINT')
    a.data.foreach_set('value', (1 - qz).astype(np.float32))
    N, L = m.node_tree.nodes, m.node_tree.links
    n = N.new('ShaderNodeAttribute')
    n.attribute_name = 'metal'
    L.new(n.outputs['Fac'], N['Principled BSDF'].inputs['Metallic'])
    pose([o], rot=(6, -14, 18), loc=(0, 0, .004), ech=1.12)
    studio(1.3)
    return .150


def marteau():
    """Marteau de forgeron : la tête bleuie et matée, le manche de frêne creusé et noirci là où la main serrait."""
    fe = fer_rouille(bosse=.35)
    fe.node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value = .9
    fe.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .40

    def tete(P):                                                          # la tête, le long de X, au sommet du manche
        x, y, z = P[..., 0], P[..., 1], P[..., 2]
        h = np.interp(x, [-.066, -.058, -.040, -.018, .018, .040, .062, .074], [.0215, .0240, .0205, .0195, .0195, .0175, .0090, .0035])
        w = np.interp(x, [-.066, -.058, -.040, -.018, .018, .045, .074], [.0215, .0240, .0195, .0205, .0205, .0190, .0210])
        c = np.maximum(np.abs(y) / w, np.abs(z) / h)
        o = (np.abs(y) / w + np.abs(z) / h) / 1.42                       # pans abattus
        d = (np.maximum(c, o) - 1) * .018
        d = np.maximum(d, np.abs(x - .004) - .0700 + .0016 * ((y / .02) ** 2 + (z / .02) ** 2) * (x < 0))
        d = np.maximum(d, -boite([np.abs(x) - .0100, np.abs(y) - .0062, np.abs(z) - .06], .002))
        return d + .0007 * bruit(P, 70, 3) + .0004 * bruit(P, 190, 4)
    V, F = volume(tete, (-.076, -.030, -.030), (.080, .030, .030), .0009)
    us = np.clip((-.054 - V[:, 0]) / .008, 0, 1) + np.clip((V[:, 0] - .056) / .012, 0, 1) + .35 * np.exp(-((np.maximum(np.abs(V[:, 1]), np.abs(V[:, 2])) - .0205) / .0012) ** 2)
    C = melanger((.060, .058, .062), (.150, .125, .105), .5 + .5 * bruit(V, 40, 6))
    C = melanger(C, (.215, .090, .036), np.clip(bruit(V, 30, 9) * 1.5 - .45, 0, .7))
    a = [objet('tete', V, F, fe, melanger(C, (.52, .50, .47), np.clip(us, 0, 1) * .85))]
    bo = teinter(mat('frene', (.4, .25, .1), .46, var=0, bump=.14, scale=120))
    n, k = 420, 64
    s = np.linspace(0, 1, n)
    A = np.linspace(0, PI2, k, endpoint=False)
    X = np.zeros((n, k, 3))
    for i, v in enumerate(s):
        lx = np.interp(v, [0, .09, .16, .40, .62, .76, .90, .97, 1], [.0098, .0098, .0120, .0118, .0142, .0128, .0152, .0148, .0105])
        ly = np.interp(v, [0, .09, .16, .40, .62, .76, .90, .97, 1], [.0060, .0060, .0092, .0090, .0112, .0098, .0118, .0114, .0080])
        p = (np.abs(np.cos(A)) ** 2.5 + np.abs(np.sin(A)) ** 2.5) ** (-1 / 2.5)
        d = np.ones(k)
        for j, (v0, am) in enumerate(((.645, .0034), (.700, .0040), (.755, .0040), (.810, .0032))):      # l'empreinte de quatre doigts, et celle du pouce de l'autre côté
            d = d - am / .0125 * np.exp(-((v - v0) / .019) ** 2) * np.clip(np.cos(A), 0, 1) ** 1.5
        d = d - .0040 / .0125 * np.exp(-((v - .66) / .045) ** 2) * np.clip(np.cos(A - 2.5), 0, 1) ** 4
        x0 = .0040 * math.sin(v * 3.1)
        X[i] = np.stack([x0 + lx * p * np.cos(A) * d, ly * p * np.sin(A) * d, np.full(k, .024 - v * .262)], -1)
    P = X.reshape(-1, 3)
    o = grid('manche', X, bo, close=True, sub=1)
    v = np.repeat(s, k)
    ve = .5 + .5 * np.sin(P[:, 0] * 900 + 5 * bruit(P * [1, 1, .10], 40, 2) + P[:, 1] * 260)
    C = melanger((.290, .165, .070), (.520, .340, .165), ve)
    us = np.exp(-((v - .73) / .11) ** 2)
    C = melanger(C, (.105, .046, .019), np.clip(us * (.95 + .3 * bruit(P, 45, 4)), 0, .92))
    C = melanger(C, (.07, .045, .03), np.clip((.17 - v) / .06, 0, 1) * .5)
    couleurs(o, C)
    lathe([(.0001, 0), (.0070, 0)], bo, 24, 0)
    bpy.data.objects.remove([x for x in bpy.data.objects if x.type == 'MESH' and x.data.materials and x.data.materials[0] == bo and x is not o][0]) if len([x for x in bpy.data.objects if x.type == 'MESH' and x.data.materials and x.data.materials[0] == bo]) > 1 else None
    b = X[-1]
    objet('bout', np.r_[b, [b.mean(0) - [0, 0, .003]]], [(j, (j + 1) % k, k) for j in range(k)], bo, np.tile([.42, .27, .13], (k + 1, 1)))
    b = X[0]
    objet('bout', np.r_[b, [b.mean(0) + [0, 0, .001]]], [(j, (j + 1) % k, k) for j in range(k)], bo, np.tile([.33, .20, .09], (k + 1, 1)))
    co = mat('coin', (.40, .37, .33), .4, .8, bump=.3, scale=200)
    biseau(mesh('coin', [(x, y, z) for x in (-.0070, .0070) for y in (-.0012, .0012) for z in (.020, .0262)], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], co, smooth=False), .0004)
    pose([o for o in bpy.data.objects if o.parent is None], rot=(8, 34, -18), loc=(.066, 0, .092), ech=1.24)
    studio()
    return .152


def pyrite():
    """Pyrite : des cubes d'un or froid, striés, nés les uns dans les autres sur une marne claire."""
    from scipy.spatial.transform import Rotation as Ro
    m = teinter(mat('pyrite', (.6, .5, .25), .20, 1, var=0, bump=.05, scale=80))

    def cube(c, a, rot, g):
        n = 46
        t = np.linspace(-1, 1, n)
        U, W = np.meshgrid(t, t, indexing='ij')
        R_ = Ro.from_euler('xyz', rot, degrees=True).as_matrix()
        for ax in range(3):
            for s in (1, -1):
                P = np.zeros((n, n, 3))
                P[..., ax] = s
                P[..., (ax + 1) % 3], P[..., (ax + 2) % 3] = U * .994, W * .994
                # stries parallèles, d'une direction par face
                st = U if (ax + g) % 2 else W
                h = .010 * np.sign(np.sin(st * 26 + g)) * np.clip(.4 + bruit(np.stack([st, 0 * st, 0 * st], -1) * .1, 160, g + ax), 0, 1)
                bo = np.clip((1 - np.maximum(np.abs(U), np.abs(W))) / .06, 0, 1)
                P[..., ax] += s * (h * bo - .012 * (1 - bo) ** 2)
                X = np.array(c) + (P * a) @ R_.T
                o = grid('face', X, m)
                o.data.shade_flat()
                C = melanger((.56, .455, .215), (.80, .690, .380), .5 + .5 * bruit(X.reshape(-1, 3), 45, g))
                C = melanger(C, (.40, .235, .080), np.clip(bruit(X.reshape(-1, 3), 32, g + 3) * 1.4 - .62, 0, .8))
                couleurs(o, C)
    cube((-.012, .000, .010), .056, (12, -9, 24), 3)
    cube((.054, -.034, -.030), .035, (-8, 16, 58), 5)
    cube((-.066, -.028, -.036), .027, (20, 12, -12), 8)
    cube((.010, -.052, -.062), .0165, (6, -22, 34), 11)
    cube((.030, .012, .066), .0175, (-16, 24, 8), 14)
    cube((.092, -.012, -.066), .0140, (30, 5, 20), 17)
    ma = teinter(mat('marne', (.5, .45, .4), .95, var=0, bump=.8, scale=160))
    f = Champ()
    for i in range(18):
        a = i * 2.4
        q = .096 * math.sqrt((i + .5) / 18)
        f.oeuf((q * math.cos(a) + .004, q * math.sin(a) * .72, -.080 + .010 * math.sin(i * 3)), (.032, .028, .026), k=.014)
    V, F = f.peau(.0024)
    V = V + f.normale(V) * (.0030 * bruit(V, 60, 5) + .0013 * bruit(V, 190, 6))[:, None]
    objet('marne', V, F, ma, melanger((.200, .175, .150), (.420, .380, .325), .5 + .5 * bruit(V, 40, 2)))
    pose([o for o in bpy.data.objects if o.parent is None], loc=(-.008, 0, .016), ech=1.08)
    studio()
    return .152


def houille():
    """Morceau de houille : noir, cassures brillantes et lits mats ; sur une face, l'empreinte d'une fougère de la forêt disparue."""
    m = teinter(mat('houille', (.03, .03, .03), .34, var=0, bump=.22, scale=130))
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Specular IOR Level'].default_value = .85
    N_, L_ = m.node_tree.nodes, m.node_tree.links
    a = N_.new('ShaderNodeAttribute')
    a.attribute_name = 'mat'
    q = N_.new('ShaderNodeMapRange')
    q.inputs['To Min'].default_value, q.inputs['To Max'].default_value = .16, .72
    L_.new(a.outputs['Fac'], q.inputs['Value'])
    L_.new(q.outputs[0], b.inputs['Roughness'])
    r = np.random.default_rng(41)
    n0 = norme(np.array([.10, -1, .22]))
    plans = [(n0, .050)]
    for _ in range(26):
        n = norme(r.normal(0, 1, 3))
        if n @ n0 > .72:
            continue
        plans.append((n, float(np.linalg.norm(n * np.array([.112, .062, .094]))) * r.uniform(.80, 1.0)))
    e = norme(np.cross(n0, [0, 0, 1.0])) * -1                              # vers la droite de l'image
    h = np.cross(n0, e)
    h = h if h[2] > 0 else -h
    e = np.cross(h, n0) if np.cross(h, n0)[0] > 0 else -np.cross(h, n0)

    # l'empreinte : un rachis courbe et ses folioles, dessinés dans le plan de la face
    def fougere(U, W):
        c = np.radians(28)
        u, w = U * np.cos(c) + W * np.sin(c), -U * np.sin(c) + W * np.cos(c)      # w le long du rachis
        t = (w + .072) / .150
        x = u - .012 * np.sin(t * 2.2) + .006
        k = np.exp(-(x / .0011) ** 2) * (t > -.02) * (t < 1)
        l = .0430 * np.clip(1 - t, 0, 1) ** .75 * np.clip(t * 6 + .3, 0, 1)
        for s in (1, -1):
            y = s * x
            pas = .0102
            z = w - y * .42                                              # les folioles montent vers la pointe
            i = np.round(z / pas + .25 * (s > 0))
            d = z - (i - .25 * (s > 0)) * pas
            v = np.clip(y / np.maximum(l, 1e-4), 0, 1)
            la = .0040 * np.sqrt(np.clip(1 - v, 0, 1)) * np.clip(v * 9, .35, 1) * (1 + .18 * np.sin(y * 1500))
            dans = np.clip((la - np.abs(d)) / .0007 + .5, 0, 1) * (y > 0) * (y < l) * (t > 0) * (t < 1.0)
            k = np.maximum(k, dans * (.72 + .28 * (np.abs(d) > .0005)))
        return k

    def champ(P):
        d = np.max([P @ n - c for n, c in plans], axis=0)
        ec = .0032 * bruit(P, 26, 3) + .0016 * np.abs(bruit(P, 80, 4)) + .0011 * np.sin((P @ h) * 330 + 4 * bruit(P, 30, 6)) * (P @ n0 < .040)
        f = P @ n0 - .050
        plat = np.clip((f + .006) / .004, 0, 1)
        return d + ec * (1 - plat * .85)
    V, F = volume(champ, (-.135, -.080, -.115), (.135, .080, .115), .0011)
    pl = np.clip((V @ n0 - .0465) / .0015, 0, 1)
    k = fougere(V @ e, V @ h) * pl
    V = V - n0 * (k * .0013)[:, None]
    li = np.clip(np.sin((V @ h) * 210 + 5 * bruit(V, 22, 6)) * 1.4 + .1, 0, 1)
    C = melanger((.011, .011, .013), (.040, .037, .036), li)
    C = melanger(C, (.024, .023, .023), pl * .8)
    C = melanger(C, (.300, .255, .185), k * (.70 + .25 * bruit(V, 120, 8)))
    o = objet('houille', V, F, m, C)
    a = o.data.attributes.new('mat', 'FLOAT', 'POINT')
    a.data.foreach_set('value', np.clip(li * .55 * (1 - pl) + pl * .36 + k * .5, 0, 1).astype(np.float32))
    v = [(.098, -.050, -.088, .017), (-.108, -.046, -.082, .012), (.066, -.070, -.098, .009)]
    for i, (x, y, z, s) in enumerate(v):                                  # quelques éclats tombés
        pl_ = [(norme(r.normal(0, 1, 3)), s * r.uniform(.62, 1)) for _ in range(12)]
        W_, F_ = volume(lambda P: np.max([P @ n - c for n, c in pl_], axis=0) + .0006 * bruit(P, 90, i), (-s * 1.8,) * 3, (s * 1.8,) * 3, s / 22)
        q_ = objet('eclat', W_ + [x, y, z], F_, m, np.tile([.016, .016, .018], (len(W_), 1)))
        a = q_.data.attributes.new('mat', 'FLOAT', 'POINT')
        a.data.foreach_set('value', np.full(len(W_), .15, np.float32))
    pose([o for o in bpy.data.objects if o.parent is None], rot=(0, 0, 8), loc=(0, 0, .006), ech=1.06)
    studio()
    return .152


def enclume():
    """Petite enclume : la bigorne, la table polie par les coups, le trou carré, les coins ébréchés."""
    m = fer_rouille(bosse=.40)
    m.node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value = .85
    m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .42

    def champ(P):
        x, y, z = P[..., 0], P[..., 1], P[..., 2]
        # le corps : une base évasée, une taille, une table
        lx = np.interp(z, [-.082, -.066, -.058, -.030, .000, .018, .030], [.066, .064, .056, .032, .030, .046, .060])
        ly = np.interp(z, [-.082, -.066, -.058, -.030, .000, .018, .030], [.040, .038, .033, .021, .020, .026, .027])
        co = boite([np.abs(x - .006) - lx, np.abs(y) - ly, z - .052, -.082 - z], .003) * .8
        ar = np.hypot(x - .006, z + .088) - .022                         # l'arche sous la base
        co = np.maximum(co, -ar)
        ta = boite([x - .088, -.052 - x, np.abs(y) - .0275, z - .0560, .0260 - z - .16 * np.clip(x - .050, 0, 1)], .0020)
        ma = boite([x + .046, -.068 - x, np.abs(y) - .0245, z - .0470, .020 - z], .0018)                 # la marche avant la bigorne
        t = np.clip((-x - .062) / .076, 0, 1)
        q = .0225 * np.sqrt(np.clip(1 - t ** 1.7, 0, 1)) + .0012
        bi = np.maximum(np.sqrt((y / 1.02) ** 2 + (z - .0300 - .0160 * t ** 1.4) ** 2) - q, np.maximum(x + .050, -.139 - x)) * .8
        d = fondre(fondre(co, ta, .008), fondre(ma, bi, .004), .005)
        d = np.maximum(d, -boite([np.abs(x - .066) - .0060, np.abs(y) - .0060, .02 - z], .001))
        d = np.maximum(d, -(np.hypot(x - .079, y - .012) - .0032))
        for a, b, c_, s in ((.030, -.0290, .0575, .0055), (-.012, -.0285, .0575, .0040), (.086, -.0290, .0570, .0060), (.056, -.0290, .0580, .0035)):
            d = np.maximum(d, -(np.linalg.norm(P - np.array([a, b, c_]), axis=-1) - s))
        cr = .0008 * bruit(P, 60, 3) + .0005 * bruit(P, 170, 4)
        return d + cr - .0004 * (z > .054) * bruit(P, 45, 9)
    V, F = volume(champ, (-.145, -.046, -.088), (.094, .046, .062), .0011)
    x, y, z = V.T
    us = np.clip((z - .0535) / .0015, 0, 1) + np.clip((-.055 - x) / .01, 0, 1) * np.clip((z - .030) / .012, 0, 1) * .85 + .30 * np.exp(-((np.abs(y) - .0268) / .0012) ** 2) * (z > .024)
    C = melanger((.050, .046, .046), (.135, .108, .088), .5 + .5 * bruit(V, 32, 6))
    C = melanger(C, (.240, .092, .034), np.clip(bruit(V, 24, 9) * 1.5 - .30 + .5 * np.clip((-.05 - z) / .03, 0, 1), 0, .85))
    C = melanger(C, (.50, .475, .445), np.clip(us, 0, 1) * np.clip(.90 + .35 * bruit(V, 55, 12), 0, 1))
    objet('enclume', V, F, m, C)
    pose([o for o in bpy.data.objects if o.parent is None], rot=(0, 0, 26), loc=(.018, 0, .016), ech=1.12)
    studio()
    return .154


def chaine():
    """Bout de chaîne : cinq maillons forgés, la soudure visible sur chacun, le dernier ouvert."""
    m = fer_rouille(bosse=.5)
    r = np.random.default_rng(9)

    def maillon(c, ax, nn, L_, W_, q, g, ouvert=0):
        ax = norme(np.array(ax, float))
        nn = norme(np.array(nn, float) - ax * (np.array(nn, float) @ ax))
        la = np.cross(ax, nn)
        n, k = 220, 26
        t = np.linspace(0, PI2, n, endpoint=not ouvert == 0) if ouvert else np.linspace(0, PI2, n, endpoint=False)
        if ouvert:
            t = np.linspace(.10, PI2 - ouvert, n) - math.pi / 2 + .3
        dr = (L_ - W_)
        sx = np.sign(np.cos(t)) * np.minimum(1, np.abs(np.cos(t)) * 1.0)
        Q = np.array(c) + ax * (dr * np.tanh(np.cos(t) * 3.2) / np.tanh(3.2) + W_ * np.cos(t) * .92)[:, None] + la * (W_ * np.sin(t))[:, None]
        if ouvert:
            Q = Q + nn * (np.linspace(0, 1, n) ** 3 * .010)[:, None]
        T = norme(np.gradient(Q, axis=0)) if ouvert else norme(np.roll(Q, -1, 0) - np.roll(Q, 1, 0))
        B = np.cross(T, nn)
        s0 = math.pi / 2 + .15                                            # la soudure : un renflement et un méplat
        so = np.exp(-((np.angle(np.exp(1j * (t - s0)))) / .16) ** 2) if not ouvert else np.zeros(n)
        us = np.exp(-(np.angle(np.exp(1j * t)) / .5) ** 2) + np.exp(-(np.angle(np.exp(1j * (t - math.pi))) / .5) ** 2)
        a = np.linspace(0, PI2, k, endpoint=False)
        X = np.array([Q[i] + (nn * np.cos(a)[:, None] + B[i] * np.sin(a)[:, None]) * (q * (1 + .22 * so[i]) * (1 - .10 * us[i] * np.clip(np.sin(a), 0, 1)))[:, None] for i in range(n)])
        P = X.reshape(-1, 3)
        N = norme(P - np.repeat(Q, k, 0))
        P = P + N * (.0007 * bruit(P, 80, g) + .0004 * bruit(P, 220, g + 1))[:, None]
        X = P.reshape(X.shape)
        if ouvert:
            for i in range(6):
                X[i] = Q[i] + (X[i] - Q[i]) * math.sin((i + .3) / 6 * math.pi / 2)
                X[-1 - i] = Q[-1 - i] + (X[-1 - i] - Q[-1 - i]) * math.sin((i + .3) / 6 * math.pi / 2)
        o = grid('maillon', X if ouvert else np.concatenate([X, X[:1]]), m, close=True, sub=1)
        P2 = (X if ouvert else np.concatenate([X, X[:1]])).reshape(-1, 3)
        u2 = np.repeat(np.r_[us, us[:0] if ouvert else us[:1]], k) * np.tile(np.clip(np.sin(a) + .2, 0, 1), n if ouvert else n + 1)
        so2 = np.repeat(np.r_[so, so[:0] if ouvert else so[:1]], k)
        C = rouille(P2, g, np.clip(u2 + .4 * so2, 0, 1))
        couleurs(o, C)
    pts = [((-.092, .000, .072), (.62, 0, -.60), (.35, -.9, .2)), ((-.044, .000, .030), (.72, .05, -.55), (.62, .55, .60)), ((.010, .000, -.006), (.70, 0, -.52), (.2, -1, .25)), ((.060, .000, -.044), (.78, .05, -.42), (.50, .60, .75)), ((.103, -.004, -.082), (.35, 0, -.85), (.45, -.9, .1))]
    for i, (c, ax, nn) in enumerate(pts):
        maillon(c, ax, nn, .0430, .0250, .0084, 3 + 4 * i, .62 if i == 4 else 0)
    pose([o for o in bpy.data.objects if o.parent is None], loc=(-.006, 0, .004), ech=1.05)
    return .152


def clou():
    """Trois clous forgés : la tête à facettes, la tige carrée, la pointe étirée ; l'un s'est tordu."""
    m = fer_rouille(bosse=.40)

    def un(L_, w0, g, tordu=0.0):
        r = np.random.default_rng(g)
        fac = norme(np.c_[np.cos(np.arange(5) * PI2 / 5 + .3), np.sin(np.arange(5) * PI2 / 5 + .3), r.uniform(1.0, 1.7, 5)])

        def champ(P):
            x, y, z = P[..., 0] - tordu * np.clip(-P[..., 2] - L_ * .35, 0, 1) ** 2 * 14, P[..., 1], P[..., 2]
            t = np.clip(-z / L_, 0, 1)
            w = w0 * np.interp(t, [0, .05, .62, .90, 1], [1.12, 1.0, .80, .36, .10])
            ti = boite([np.abs(x) - w, np.abs(y) - w, z - .002, -L_ - z], .0010)
            Q = np.stack([x, y, z], -1)
            te = np.max([Q @ f_ - .0128 * w0 / .0068 for f_ in fac] + [-z - .0010, np.hypot(x, y) - .0205 * w0 / .0068 * (1 + .05 * np.sin(np.arctan2(y, x) * 5 + g))], axis=0)
            return fondre(ti, te, .0016) + .0006 * bruit(P, 75, g) + .0004 * bruit(P, 210, g + 1)
        b = .030 * w0 / .0068
        V, F = volume(champ, (-b, -b, -L_ - .004), (b + tordu * .16, b, .026), .0009)
        us = np.clip((V[:, 2] - .0068) / .004, 0, 1) * .85 + np.clip((-L_ * .86 - V[:, 2]) / .02, 0, 1) * .6 + .35 * np.exp(-((np.abs(V[:, 0]) - w0 * .9) / .0010) ** 2) * (np.abs(V[:, 1]) > w0 * .6)
        return [objet('clou', V, F, m, rouille(V, g, us))]
    pose(un(.232, .0092, 3), rot=(0, 38, 0), loc=(.094, -.016, .092))
    pose(un(.168, .0074, 8), rot=(0, -30, 20), loc=(-.066, .010, .076))
    pose(un(.140, .0074, 12, .45), rot=(10, 66, -14), loc=(.030, -.044, -.092))
    pose([o for o in bpy.data.objects if o.parent is None], loc=(-.012, 0, .006), ech=1.05)
    studio()
    return .154


def corbeau():
    """Grand corbeau : un noir plein de bleu et de violet, le bec puissant, la gorge hérissée, posé sur une vieille poutre."""
    r = np.random.default_rng(29)
    T = dict(noir=(.0130, .0135, .0185), bleu=(.0150, .0210, .0400), violet=(.0230, .0150, .0360), gorge=(.0160, .0165, .0215), bec=(.010, .010, .012))
    f = Champ()
    f.oeuf((0, .010, -.018), (.0370, .0600, .0400), k=.02, poil=.0140, teinte='noir', sens=(0, .75, -.65), rot=Matrix.Rotation(-.55, 3, 'X'))
    f.cone((0, .044, -.036), (0, .086, -.062), .0230, .0110, k=.02, poil=.0140, teinte='noir', sens=(0, .8, -.6))
    f.cone((0, -.018, .010), (0, -.034, .040), .0265, .0205, k=.018, poil=.0140, teinte='gorge', sens=(0, .25, -.97))
    f.oeuf((0, -.040, .056), (.0215, .0275, .0215), k=.016, poil=.0070, teinte='bleu', sens=(0, 1, -.1))
    f.cone((0, -.054, .053), (0, -.072, .0500), .0150, .0098, k=.012, poil=.0060, teinte='noir', sens=(0, -.9, -.1))
    f.paire('oeuf', (.0345, .026, -.012), (.0110, .0560, .0300), k=.010, poil=.0130, teinte='violet', sens=(0, .80, -.60), rot=Matrix.Rotation(-.55, 3, 'X'))
    f.paire('cone', (.0170, .010, -.046), (.0170, .002, -.066), .0135, .0065, k=.010, poil=.0100, teinte='noir', sens=(0, -.1, -1))
    yeux = [toucher(f, (s * .006, -.0530, .0610), (s * .95, -.26, .12)) for s in (1, -1)]
    bec = np.array([0, -.074, .0500])

    def robe(P, C):
        q = .5 + .5 * bruit(P, 45, 3)
        C = C * (.80 + .45 * q)[:, None]
        return melanger(C, T['bleu'], np.clip(bruit(P, 26, 7), 0, 1) * .5)

    def ras(P, L):
        g = np.ones(len(P), bool)
        for e in yeux:
            d = np.linalg.norm(P - e, axis=1)
            g &= d > .0048
            L = L * np.clip((d - .003) / .012, .28, 1)
        return g, L
    plumage(f, T, r, robe, ras, n=17000, nb=60000, rayon=.00016)
    pm = teinter(mat('remige', (.02, .02, .03), .40, sheen=.15, var=0))
    b = pm.node_tree.nodes['Principled BSDF']
    b.inputs['Coat Weight'].default_value, b.inputs['Coat Roughness'].default_value = .25, .35
    b.inputs['Coat Tint'].default_value = (.55, .62, 1, 1)
    ton = lambda v, s: np.array([.0135, .0150, .0230]) * (1.5 - .8 * abs(s))
    for s in (1, -1):
        for i in range(10):                                                # les rémiges, longues, croisées sur la queue
            remige((s * (.0455 - .0010 * i), .014 + .0050 * i, .012 - .0050 * i), (-s * .16, .86, -.50 - .012 * i), (s, .1, .22), .112 - .0030 * i, .0098, pm, ton, .0055 + .0004 * i, f, nv=30)
        for i in range(18):
            y, z = -.004 + .0085 * (i % 6) + .006 * (i // 6), .026 - .0045 * (i % 6) - .013 * (i // 6)
            remige((s * .0470, y, z), (-s * .03, .82, -.56), (s, .1, .15), .038, .0100, pm, ton, .0070 - .0014 * (i // 6), f, courbe=.02)
    for i in range(9):
        k = i - 4
        remige((k * .0036, .074, -.050 - .0006 * abs(k)), (k * .045, .86, -.50), (0, .5, .85), .082 - .0024 * abs(k), .0100, pm, ton, nv=26)
    # la barbe de la gorge : des plumes en pointe, un peu écartées
    for i in range(26):
        p = toucher(f, (r.uniform(-.004, .004), -.030, .018 + .001 * i % .02), (r.normal(0, .5), -1, r.uniform(-.35, .25)))
        remige(p, (r.normal(0, .12), -.10, -1), (0, -1, .3), .0165, .0026, pm, ton, .0024, f, pointe=1.2, larg=1.0, nv=12)
    be = mat('bec', (.014, .014, .017), .24, var=.2, bump=.06, scale=200)
    be.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value = .5
    q = Champ().cone(bec + [0, .016, .0030], bec + [0, -.020, .0010], .0112, .0088, k=.004).cone(bec + [0, -.020, .0010], bec + [0, -.0420, -.0080], .0088, .0018, k=.007)
    champ_objet('bec', q, .0007, be)
    q = Champ().cone(bec + [0, .014, -.0052], bec + [0, -.0340, -.0072], .0082, .0018, k=.003)
    champ_objet('bec', q, .0007, be)
    for s in (1, -1):                                                      # les soies couchées sur le haut du bec
        n = 260
        a_ = r.uniform(.15, 1.45, n)
        P = bec + np.c_[s * .0112 * np.cos(a_), r.uniform(.000, .014, n), .0025 + .0112 * np.sin(a_)]
        poser_poil('soies', P, np.c_[s * np.cos(a_), 0 * a_, np.sin(a_)], np.tile([0, -1, -.16], (n, 1)), r.uniform(.009, .016, n), np.tile([.018, .018, .023], (n, 1)), matiere_poil('so', .4, .5, .7), r, couche=1.0, rayon=.00022, k=5, meche=.2, fouillis=.03, tombe=.02)
    for e in yeux:
        oeil_noir(e, .0052)
    pa = mat('patte', (.016, .016, .018), .42, bump=.6, scale=350, var=.2)
    for s in (1, -1):
        patte_oiseau([s * .017, .000, -.066], [s * .0185, -.008, -.0920], pa, l=.0215, q=.0027, serre=False)
    # la poutre : un bois gris, fendu, un clou dedans
    bo = teinter(mat('poutre', (.3, .25, .2), .9, var=0, bump=.4, scale=120))

    def champ(P):
        x, y, z = P[..., 0], P[..., 1], P[..., 2]
        d = boite([np.abs(x) - .034, np.abs(y - .010) - .098, np.abs(z + .1150) - .0195], .004)
        ve = bruit(P * [1, .10, 1], 260, 3)
        fe = np.exp(-((x + .010 + .004 * np.sin(y * 30)) / .0016) ** 2) * np.clip((-y + .02) / .05, 0, 1) * (z > -.108)
        return d + .0012 * ve + .0050 * fe + .0010 * bruit(P, 50, 5)
    V, F = volume(champ, (-.040, -.095, -.140), (.040, .114, -.090), .0013)
    ve = .5 + .5 * np.clip(1.5 * bruit(V * [1, .10, 1], 260, 3), -1, 1)
    objet('poutre', V, F, bo, melanger((.125, .098, .076), (.360, .305, .245), ve) * (1 + .12 * bruit(V, 40, 8))[:, None])
    pose(list(bpy.data.objects), rot=(0, 0, -58), loc=(.016, 0, .020), ech=1.10)
    panneau((-.50, -.30, .30), (0, 0, 0), .30, .60, (.75, .85, 1), 2.6)
    panneau((.10, .20, .70), (0, 0, 0), .70, .40, (.95, .95, 1), 1.5)
    return .156


def lingot():
    """Lingots de fer : trois barres coulées, l'une au poinçon de la forge, de la suie dans les creux, un bout de minerai rouge à côté."""
    m = fer_rouille(bosse=.45)
    m.node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value = .9
    m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .38

    def barre(L_, W_, H_, g, poin=False):
        def champ(P):
            x, y, z = P[..., 0], P[..., 1], P[..., 2]
            t = (z + H_) / (2 * H_)
            w, l = W_ * (1.14 - .26 * t), L_ * (1.04 - .07 * t)
            d = boite([np.abs(x) - l, np.abs(y) - w, np.abs(z) - H_], .0050) * .92
            cu = .0026 * np.clip(1 - (x / (L_ * .92)) ** 2, 0, 1) * np.clip(1 - (y / (W_ * .85)) ** 2, 0, 1) * (z > 0)          # le retrait de la coulée
            d = d + cu
            if poin:                                                     # le poinçon : un sommet dans un cercle
                q = np.hypot(x, y)
                an = np.exp(-((q - .0150) / .0011) ** 2)
                tr = np.minimum(np.abs(y + .0070 - .0), 9)
                pic = np.abs((y - .0070) + 1.55 * np.abs(x)) / 1.84
                ch = np.exp(-(pic / .0011) ** 2) * (y > -.0078) * (y < .009) + np.exp(-((y + .0072) / .0011) ** 2) * (np.abs(x) < .0098)
                d = d + .0024 * np.clip(an + ch, 0, 1) * (z > 0)
            return d + .0010 * bruit(P, 45, g) + .0006 * bruit(P, 150, g + 1) + .0009 * np.clip(bruit(P, 110, g + 2) - .45, 0, 1) * 3
        V, F = volume(champ, (-L_ * 1.12, -W_ * 1.25, -H_ * 1.15), (L_ * 1.12, W_ * 1.25, H_ * 1.15), .0010)
        q = np.hypot(V[:, 0], V[:, 1])
        ar = np.clip((np.abs(V[:, 1]) - W_ * .80) / .003, 0, 1) * np.clip((V[:, 2] - H_ * .72) / .003, 0, 1) + np.clip((np.abs(V[:, 0]) - L_ * .945) / .003, 0, 1) * np.clip((V[:, 2] - H_ * .72) / .003, 0, 1)
        C = melanger((.105, .100, .100), (.270, .255, .245), .5 + .5 * bruit(V, 32, g + 4))
        C = melanger(C, (.260, .110, .044), np.clip(bruit(V, 26, g + 7) * 1.5 - .42, 0, .75))
        C = melanger(C, (.62, .60, .57), np.clip(ar, 0, 1) * .7)
        if poin:
            C = melanger(C, (.030, .026, .026), np.clip((H_ - .0016 - .0026 * np.clip(1 - (V[:, 0] / (L_ * .92)) ** 2, 0, 1) - V[:, 2]) / .0012, 0, 1) * (q < .0180) * (V[:, 2] > H_ * .4) * .85)
        return [objet('barre', V, F, m, C)]
    pose(barre(.098, .029, .0185, 3), rot=(0, 0, 10), loc=(-.004, .036, -.050))
    pose(barre(.098, .029, .0185, 9), rot=(0, 0, 4), loc=(.004, -.034, -.050))
    pose(barre(.092, .029, .0185, 15, True), rot=(26, 0, -16), loc=(-.004, -.010, .0060))
    mi = teinter(mat('minerai', (.3, .1, .05), .8, var=0, bump=.8, scale=140))
    f = Champ()
    for i in range(7):
        a = i * 2.4
        f.oeuf((.088 + .013 * math.cos(a), -.084 + .010 * math.sin(a), -.056 + .008 * math.sin(3 * i)), (.013, .011, .012), k=.004)
    V, F = f.peau(.0014)
    V = V + f.normale(V) * (.0062 * bruit(V, 75, 5) + .0030 * bruit(V, 190, 6))[:, None]
    objet('minerai', V, F, mi, melanger((.130, .034, .020), (.420, .130, .060), .5 + .5 * bruit(V, 90, 2)))
    pose([o for o in bpy.data.objects if o.parent is None], rot=(16, 0, 0), loc=(0, 0, .024), ech=1.14)
    studio(1.2)
    return .152


TOUT = (pepite, marteau, pyrite, houille, enclume, chaine, clou, corbeau, lingot)
