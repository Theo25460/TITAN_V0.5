"""Les trouvailles du carnet : un objet, un animal, une plante ou une pierre par image, fond transparent, même lumière que le sac de l'Atlas.

usage : trouvailles.py [--essai] nom…       (sans nom : toutes)
Chaque fonction pose son modèle autour de l'origine et rend le rayon de cadrage. Elles doivent se reconnaître à 64 px.
"""
import argparse

from formes import *
from objets import biseau, cercle, disque, laiton, nouveaux, plaque, pose, verre_mince

PI2 = 2 * math.pi


def surface(nom, f, nu, nv, m, close=False, sub=0, ep=0):
    """surface paramétrée f(u, v), u et v de 0 à 1"""
    P = np.array([[f(u, v) for u in np.linspace(0, 1, nu, endpoint=not close)] for v in np.linspace(0, 1, nv)])
    o = grid(nom, P, m, close=close, sub=sub)
    if ep:
        o.modifiers.new('t', 'SOLIDIFY').thickness = ep
    return o


def teinter(m, attribut='teinte'):
    """la matière prend sa couleur dans un attribut de sommet"""
    N, L = m.node_tree.nodes, m.node_tree.links
    a = N.new('ShaderNodeAttribute')
    a.attribute_name = attribut
    b = N['Principled BSDF']
    for l in list(b.inputs['Base Color'].links):
        L.remove(l)
    L.new(a.outputs['Color'], b.inputs['Base Color'])
    return m


def couleurs(o, C):
    c = o.data.color_attributes.new('teinte', 'FLOAT_COLOR', 'POINT')
    c.data.foreach_set('color', np.c_[np.clip(C, 0, 1), np.ones(len(C))].astype(np.float32).ravel())


def sommets(o):
    V = np.zeros(len(o.data.vertices) * 3, np.float32)
    o.data.vertices.foreach_get('co', V)
    return V.reshape(-1, 3)


def champ_objet(nom, f, pas, m, couleur=None):
    V, F = f.peau(pas)
    return objet(nom, V, F, m, None if couleur is None else couleur(V, f.normale(V)))


# ------------------------------------------------------------------ pierres
def volume(f, lo, hi, pas):
    """peau d'un champ quelconque f(P), négatif dedans"""
    from skimage.measure import marching_cubes
    ax = [np.arange(l, h, pas, dtype=np.float32) for l, h in zip(lo, hi)]
    D = np.empty([len(a) for a in ax], np.float32)
    Y, Z = np.meshgrid(ax[1], ax[2], indexing='ij')
    for i, x in enumerate(ax[0]):
        D[i] = f(np.stack([np.full_like(Y, x), Y, Z], -1))
    v, t, _, _ = marching_cubes(D, 0, spacing=(pas,) * 3)
    return v + np.array(lo), t[:, ::-1]


def cellules(U, n, graine, tour=None):
    """réseau de cellules : distance à l'arête la plus proche (0 sur l'arête) pour des points U (…, 2) ; tour : période du premier axe"""
    from scipy.spatial import cKDTree
    r = np.random.default_rng(graine)
    lo, hi = U.reshape(-1, 2).min(0), U.reshape(-1, 2).max(0)
    if tour:
        lo[0], hi[0] = 0, tour
    Q = lo + r.random((n, 2)) * (hi - lo)
    for _ in range(3):                                              # des cellules plus régulières que le hasard
        S = lo + r.random((n * 12, 2)) * (hi - lo)
        _, i = cKDTree(Q).query(S)
        Q = np.array([S[i == k].mean(0) if (i == k).any() else Q[k] for k in range(n)])
    if tour:
        Q = np.vstack([Q, Q - [tour, 0], Q + [tour, 0]])
    d, _ = cKDTree(Q).query(U.reshape(-1, 2), k=2)
    return ((d[:, 1] - d[:, 0]) / 2).reshape(U.shape[:-1])


def ammonite():
    """Spirale à côtes fines qui se dédoublent vers le dehors, jusqu'au premier tour gros comme une tête d'épingle ; un reste de roche à l'ouverture."""
    m = teinter(mat('fossile', (.3, .2, .12), .50, bump=.45, scale=120, var=0))
    m.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value = .18
    m.node_tree.nodes['Principled BSDF'].inputs['Coat Roughness'].default_value = .35
    tours, n, nv, k = 7.4, 6400, 40, 1.62                # k : agrandissement par tour
    t = np.linspace(-tours * PI2, 0, n)
    R = .118 * k ** (t / PI2)
    w = R * (1 - 1 / k) * .57                              # demi-largeur d'un tour, un peu recouvrante
    P, C = np.zeros((n, nv, 3)), np.zeros((n, nv, 3))
    r = np.random.default_rng(2)
    alea = np.interp(t, np.linspace(t[0], 0, 90), r.normal(0, 1, 90))
    ang = 30 * t + .5 * alea                               # des côtes jamais tout à fait régulières
    for j, a in enumerate(np.linspace(0, PI2, nv, endpoint=False)):
        ext = .5 + .5 * math.cos(a)
        ph = ang - 1.5 * math.cos(a)
        une, deux = np.sin(ph) * .5 + .5, np.sin(2 * ph) * .5 + .5
        cote = (une * (1 - ext ** 1.5) + deux * ext ** 1.5) ** 1.3
        rel = 1 + .125 * cote * (.30 + .70 * abs(math.sin(a))) - .03
        rad = R - w + w * math.cos(a) * rel
        z = w * (.86 + .10 * ext) * math.sin(a) * rel
        P[:, j] = np.stack([rad * np.cos(t), rad * np.sin(t), z], 1)
        q = cote[:, None]
        b = np.array([.115, .056, .026]) * (1 - q) + np.array([.42, .27, .145]) * q
        C[:, j] = b * (1 - .45 * (1 - ext) ** 2)
    V = P.reshape(-1, 3)
    P = (V + V / (np.linalg.norm(V, axis=1, keepdims=True) + .02) * (.0008 * bruit(V, 70, 3))[:, None]).reshape(P.shape)
    g, o_ = bruit(V, 26, 4), bruit(V, 75, 9)
    C = C.reshape(-1, 3) * (1 + .22 * g)[:, None]
    q = np.clip((o_ - .25) / .35, 0, 1)[:, None] * .55      # la gangue qui tient encore dans les creux
    C = C * (1 - q) + np.array([.36, .29, .20]) * q
    o = grid('spire', P, m, close=True)
    couleurs(o, C)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=R[0] * 1.15, location=(0, 0, 0))      # la loge où tout a commencé
    bpy.context.object.scale = (1, 1, .8)
    bpy.context.object.data.materials.append(mat('loge', (.20, .115, .06), .6, var=.1))
    # l'ouverture : de la roche, cassée net
    c, u = P[-1].mean(0), w[-1]
    f = Champ()
    f.oeuf(c + [0, .004, 0], (u * .98, .016, u * .92), k=.004)
    f.oeuf(c + [u * .15, .016, -u * .30], (u * .80, .016, u * .55), k=.010)
    f.oeuf(c + [-u * .55, .012, -u * .55], (u * .50, .018, u * .45), k=.010)
    V, F = volume(lambda Q: f.champ(Q) + .0022 * bruit(Q, 120, 5) + .0030 * np.abs(bruit(Q, 60, 6)), *f.bornes(), .0014)
    objet('roche', V, F, teinter(mat('roche', (.2, .15, .1), .92, bump=1, scale=130, var=0)), (np.array([.34, .275, .195]) * (1 + .22 * bruit(V, 90, 7))[:, None]).clip(.05, .9))
    pose(list(bpy.data.objects), rot=(70, 0, 24), loc=(.010, 0, .004), ech=1.16)
    return .150


def geode():
    """Demi-géode d'améthyste : écorce grise, liseré d'agate, cristaux violets serrés."""
    r = np.random.default_rng(5)
    ec = mat('ecorce', (.36, .31, .255), .95, bump=.6, scale=60, var=.14)
    ag = teinter(mat('agate', (.5, .5, .5), .22, var=0))
    ag.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value = .8

    def rayon(a, k=1.0):
        return .118 * k * (1 + .07 * math.sin(2 * a + .5) + .045 * math.sin(3 * a + 2) + .02 * math.sin(7 * a))
    # coque extérieure : demi-sphère cabossée, tournée vers le bas
    def coque(u, v):
        a, q = u * PI2, v * math.pi / 2
        R = rayon(a)
        g = 1 - .012 * math.sin(q) + (.035 * math.sin(5 * a + 3 * q) + .03 * math.sin(9 * a - 6 * q)) * math.sin(q) ** 2       # au bord, jamais plus large que la tranche
        return (R * math.cos(q) * g * math.cos(a), R * math.cos(q) * g * math.sin(a), -.088 * math.sin(q) * g)
    surface('coque', coque, 120, 40, ec, close=True, sub=1)
    # tranche polie : bandes concentriques jusqu'au creux
    n, k = 160, 34
    P, C = np.zeros((k, n, 3)), np.zeros((k, n, 3))
    bandes = np.array([(.30, .25, .20), (.62, .58, .54), (.24, .17, .22), (.70, .66, .66), (.30, .18, .34), (.66, .58, .70), (.20, .09, .27)])
    for i, q in enumerate(np.linspace(1.012, .70, k)):
        for j, a in enumerate(np.linspace(0, PI2, n, endpoint=False)):
            P[i, j] = (rayon(a, q) * math.cos(a), rayon(a, q) * math.sin(a), .0015 * math.sin(3 * a) - .010 * max(0, (.76 - q) / .06) ** 2)
            C[i, j] = bandes[min(6, int((1.012 - q) / .312 * 7 + .25 * math.sin(4 * a)))]
    o = grid('tranche', P, ag, close=True)
    couleurs(o, C.reshape(-1, 3))
    # cuvette et cristaux
    am = bpy.data.materials.new('amethyste')
    am.use_nodes = True
    b = am.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (.50, .24, .80, 1)
    b.inputs['Roughness'].default_value = .07
    b.inputs['Transmission Weight'].default_value = .86
    b.inputs['IOR'].default_value = 1.54
    b.inputs['Emission Color'].default_value = (.25, .05, .50, 1)
    b.inputs['Emission Strength'].default_value = .05
    fo = mat('fond', (.10, .030, .17), .5, var=.3)

    def cuve(u, v):
        a, q = u * PI2, v * math.pi / 2
        R = rayon(a, .72)
        return (R * math.cos(q) * math.cos(a), R * math.cos(q) * math.sin(a), -.006 - .062 * math.sin(q))
    surface('cuve', cuve, 90, 24, fo, close=True)
    for i in range(330):
        a, q = r.uniform(0, PI2), math.asin(r.uniform(.02, 1))
        c = np.array(cuve(a / PI2, q / (math.pi / 2)))
        d = norme(np.array([0, 0, .030]) - c + r.normal(0, .012, 3))
        w, h = r.uniform(.0050, .0105), r.uniform(.012, .026)
        bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=w, radius2=w * .92, depth=h, location=tuple(c + d * h * .30))
        o = bpy.context.object
        o.rotation_euler = Vector(d).to_track_quat('Z', 'Y').to_euler()
        o.rotation_euler.rotate_axis('Z', r.uniform(0, 1))
        o.data.materials.append(am)
        bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=w * .92, radius2=w * .10, depth=w * 1.15, location=tuple(c + d * (h * .80 + w * .575)))
        p = bpy.context.object
        p.rotation_euler = o.rotation_euler
        p.data.materials.append(am)
    pose(list(bpy.data.objects), rot=(52, 0, 14), loc=(0, 0, .012), ech=1.08)
    return .152


def ambre():
    """Goutte d'ambre, un moucheron pris dedans.

    Un seul corps : la lumière intérieure et le moucheron sont peints dans la masse, le vernis passe devant.
    """
    f = Champ()
    f.oeuf((0, 0, -.018), (.086, .052, .082), k=.05)
    f.cone((0, 0, .020), (.014, 0, .098), .052, .010, k=.05)
    f.oeuf((-.040, .010, -.040), (.040, .034, .036), k=.03)
    m = teinter(mat('ambre', (.9, .4, .05), .45, var=0))
    b = m.node_tree.nodes['Principled BSDF']
    a = [x for x in m.node_tree.nodes if x.type == 'ATTRIBUTE'][0]
    m.node_tree.links.new(a.outputs['Color'], b.inputs['Emission Color'])
    b.inputs['Emission Strength'].default_value = .42
    b.inputs['Coat Weight'].default_value = 1
    b.inputs['Coat Roughness'].default_value = .13

    def trait(x, z, p, q, r, r2=None):
        """Trait doux de p à q, épaisseur r puis r2."""
        p, q = np.array(p), np.array(q)
        d = q - p
        t = np.clip(((x - p[0]) * d[0] + (z - p[1]) * d[1]) / (d @ d), 0, 1)
        e = np.hypot(x - p[0] - t * d[0], z - p[1] - t * d[1]) - (r + ((r if r2 is None else r2) - r) * t)
        return np.clip(.5 - e / .0016, 0, 1)

    def miel(V, Nn):
        x, y, z = V.T
        h = np.clip((z + .10) / .19, 0, 1)[:, None]
        face = np.abs(Nn[:, 1])[:, None]
        n = (.5 + .5 * bruit(V * [1, .3, 1.6], 46, 3))[:, None]
        c = np.array([.34, .060, .002]) * (1 - h) + np.array([.62, .170, .006]) * h
        c = c * (.22 + .78 * face ** 1.4) * (.72 + .5 * n)
        c = c + np.exp(-((x - .026) ** 2 + (z + .034) ** 2) / .0016)[:, None] * np.array([.52, .27, .030]) * face
        # le moucheron, incliné, vu de dos
        an = math.radians(-24)
        X, Z = (x - .000) * math.cos(an) + (z + .016) * math.sin(an), -(x - .000) * math.sin(an) + (z + .016) * math.cos(an)
        X, Z = X / 1.18, Z / 1.18
        devant = np.clip((-y - .010) / .010, 0, 1)
        aile, noir, nerv = (np.zeros(len(V)) for _ in range(3))
        for s in (1, -1):
            for ang, lo, la in ((-52, .040, .0105), (-24, .032, .0085)):
                t = math.radians(ang)
                u, w = np.array([s * math.cos(t), math.sin(t)]), np.array([-s * math.sin(t), math.cos(t)])
                p, q = X * u[0] + (Z - .010) * u[1], X * w[0] + (Z - .010) * w[1]
                e = np.hypot((p - lo * .56) / (lo * .5), q / la)
                aile = np.maximum(aile, np.clip((1.04 - e) / .10, 0, 1))
                nerv = np.maximum(nerv, np.exp(-((e - .97) / .07) ** 2) + np.exp(-(q / .0007) ** 2) * (e < .95))
            for x1, z1, x2, z2 in ((.015, .024, .022, .036), (.019, .006, .034, .010), (.014, -.008, .026, -.026)):
                noir = np.maximum(noir, np.maximum(trait(X, Z, (s * .004, .010), (s * x1, z1), .0009), trait(X, Z, (s * x1, z1), (s * x2, z2), .0009, .0005)))
            noir = np.maximum(noir, trait(X, Z, (s * .002, .026), (s * .009, .043), .0007, .0004))
        for p, q, r, r2 in (((0, .004), (0, -.024), .0062, .0024), ((0, .013), (0, .008), .0074, .0066), ((0, .0235), (0, .0235), .0052, .0052)):
            q = (q[0], q[1] - 1e-5)
            noir = np.maximum(noir, trait(X, Z, p, q, r, r2))
        aile, noir, nerv = (v[:, None] * devant[:, None] for v in (aile, noir, np.clip(nerv, 0, 1)))
        c = c * (1 - .42 * aile) + np.array([1.0, .66, .26]) * .42 * aile
        c = c * (1 - .55 * nerv) + np.array([.22, .07, .010]) * .55 * nerv
        c = c * (1 - .95 * noir) + np.array([.035, .012, .004]) * .95 * noir
        # quelques bulles
        r = np.random.default_rng(4)
        for _ in range(16):
            u, w, d = r.uniform(-.055, .060), r.uniform(-.080, .030), r.uniform(.0014, .0034)
            e = np.hypot(x - u, z - w) / d
            c = c + (np.exp(-((e - .9) / .22) ** 2) * .30 + np.exp(-((x - u + d * .3) ** 2 + (z - w - d * .3) ** 2) / (d * .35) ** 2) * .6)[:, None] * np.array([.8, .5, .18]) * devant[:, None]
        return np.clip(c, 0, 1)
    champ_objet('ambre', f, .0011, m, miel)
    pose([o for o in bpy.data.objects], rot=(0, -14, 12), loc=(.004, 0, -.012), ech=1.05)
    return .135


# ------------------------------------------------------------------ objets anciens
def fer():
    """Fer à cheval usé : rainure, huit étampures carrées, six têtes de clou restées en place, bords arrondis par la route."""
    from scipy.spatial import cKDTree
    n = 420
    T = np.linspace(math.radians(-54), math.radians(234), n)
    L = np.stack([.083 * np.cos(T) * (1 - .13 * np.maximum(0, -np.sin(T))), .092 * np.sin(T)], 1)
    U = norme(np.gradient(L, axis=0))
    W = np.stack([U[:, 1], -U[:, 0]], 1)                       # vers le dehors
    arbre, h = cKDTree(L), .0092
    K = np.linspace(0, 1, n)
    trous = [int(q * (n - 1)) for q in (.130, .205, .280, .355, .645, .720, .795, .870)]

    def reperes(P):
        d, j = arbre.query(P[..., :2])
        v = P[..., :2] - L[j]
        return j, (v * W[j]).sum(-1), (v * U[j]).sum(-1)

    def boite(q, r=0.0):
        q = np.stack(q, -1) + r
        return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - r

    def champ(P):
        j, s_, a = reperes(P)
        k, z = K[j], P[..., 2]
        larg = .0215 * (1 - .30 * np.abs(2 * k - 1) ** 3) * (1 + .10 * np.exp(-((k - .5) / .10) ** 2))
        ep = h * (1 - .26 * np.exp(-((k - .47) / .09) ** 2) - .10 * np.abs(2 * k - 1) ** 6)      # la pince s'est usée la première
        haut = ep + .0016 * np.clip(s_ / larg, -1, 0)                                      # la face interne descend un peu
        d = boite([np.abs(s_) - larg, np.where(z > 0, z - haut, -z - ep)], .0030)
        d = np.maximum(d, np.where((j == 0) | (j == n - 1), np.abs(a) - .0020, -1))
        r = np.minimum(np.abs(k - .243), np.abs(k - .757)) - .150
        g = boite([np.abs(s_ - .0058) - .0030, np.abs(z - haut) - .0042, r * .40], .0012)
        d = np.maximum(d, -g)
        for t in trous:
            v = P[..., :2] - L[t] - W[t] * .0058
            d = np.maximum(d, -boite([np.abs(v @ U[t]) - .0044, np.abs(v @ W[t]) - .0031, -z - 1], .0006))
        return d + .00055 * bruit(P, 170, 3) + .0008 * bruit(P, 55, 4) + .0011 * np.clip(bruit(P, 330, 6) - .45, 0, 1)
    V, F = volume(champ, (-.115, -.105, -.014), (.115, .122, .014), .00085)
    j, s_, _ = reperes(V)
    larg = .0215 * (1 - .30 * np.abs(2 * K[j] - 1) ** 3)
    poli = np.exp(-((np.abs(s_) - larg + .0012) / .0028) ** 2) * np.clip((V[:, 2] - .003) / .004, 0, 1) + .8 * np.exp(-((K[j] - .47) / .10) ** 2) * (V[:, 2] > .004)
    poli = np.clip(poli * (.75 + .6 * bruit(V, 60, 8)), 0, 1)[:, None]
    q = np.clip(.5 + .75 * bruit(V, 34, 5) + .30 * bruit(V, 130, 9), 0, 1)[:, None]
    C = np.array([.075, .050, .038]) * (1 - q) + np.array([.255, .098, .034]) * q
    C = C * (1 - poli * .8) + np.array([.34, .30, .265]) * poli * .8
    creux = np.exp(-((s_ - .0058) / .0034) ** 2) * (np.minimum(np.abs(K[j] - .243), np.abs(K[j] - .757)) < .150) * np.clip((.0085 - V[:, 2]) / .003, 0, 1) * (V[:, 2] > .002)
    C = C * (1 - .72 * creux[:, None])
    fe = teinter(mat('fer', (.2, .1, .05), .58, .55, bump=.45, scale=150, var=0))
    objet('fer', V, F, fe, C)
    r = np.random.default_rng(6)
    for i, t in enumerate(trous):
        if i in (1, 6):                                                # deux étampures vides : on voit le jour au travers
            continue
        c = L[t] + W[t] * .0058
        R = Matrix.Rotation(math.atan2(U[t][1], U[t][0]) + r.normal(0, .10), 3, 'Z') @ Matrix.Rotation(r.normal(0, .10), 3, 'X') @ Matrix.Rotation(r.normal(0, .10), 3, 'Y')
        R = np.array(R)
        z1 = .0088 + r.uniform(0, .0022)

        def clou(P):
            q = (P - [c[0], c[1], 0]) @ R
            e = np.interp(q[..., 2], [-.004, .004, z1], [.0026, .0036, .0046])
            return boite([np.abs(q[..., 0]) - e * 1.12, np.abs(q[..., 1]) - e * .86, np.abs(q[..., 2] - z1 / 2) - z1 / 2 - .002], .0010) + .0005 * bruit(P, 300, i)
        V, F = volume(clou, (c[0] - .009, c[1] - .009, -.008), (c[0] + .009, c[1] + .009, .016), .0006)
        k = np.clip((V[:, 2] - z1) / .002, 0, 1)[:, None] * .7
        objet('clou', V, F, fe, np.array([.130, .058, .030]) * (1 - k) * (1 + .4 * bruit(V, 200, i))[:, None] + np.array([.33, .27, .22]) * k)
    pose(list(bpy.data.objects), rot=(72, 0, -20), loc=(0, 0, .000), ech=1.10)
    return .150


def ballon():
    """Vieux ballon de cuir à panneaux, lacé."""
    cu = teinter(mat('cuir', (.3, .15, .06), .46, bump=.55, scale=70, var=0))
    fil = mat('lacet', (.62, .50, .34), .85, bump=.5, scale=200, var=.12)
    R = .118
    n = 220
    V = []
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=7, radius=1)
    o = bpy.context.object
    P = sommets(o)
    # 18 panneaux : trois bandes par face de cube
    a = np.abs(P)
    ax = a.argmax(1)
    u = np.where(ax == 0, P[:, 1], np.where(ax == 1, P[:, 2], P[:, 0]))
    w = np.where(ax == 0, P[:, 2], np.where(ax == 1, P[:, 0], P[:, 1]))
    m_ = a.max(1)
    u, w = u / m_, w / m_
    d = np.minimum(1 - np.abs(u), 1 - np.abs(w)) * .62                # bord de la face
    d = np.minimum(d, np.abs(np.abs(u) - .36) * .75)                   # bandes
    creux = np.exp(-(d / .020) ** 2)
    bombe = np.clip(d / .22, 0, 1) ** .5 * .022
    r = R * (1 + bombe - .034 * creux) * (1 + .010 * bruit(P, 3, 1))
    o.data.vertices.foreach_set('co', (P * r[:, None]).astype(np.float32).ravel())
    o.data.update()
    o.data.shade_smooth()
    pan = (ax * 3 + np.where(u < -.36, 0, np.where(u > .36, 2, 1)) + 9 * (P[np.arange(len(P)), ax] > 0)).astype(int)
    t = np.random.default_rng(3).uniform(.78, 1.22, 40)[pan]
    us = .5 + .5 * bruit(P, 9, 4)
    C = (np.array([.300, .125, .042]) * t[:, None]) * (1 - .45 * us[:, None]) + np.array([.42, .225, .100]) * (.32 * us[:, None])
    C = C * (1 - .78 * creux[:, None])
    couleurs(o, C)
    o.data.materials.append(cu)
    # coutures de part et d'autre des bandes, puis le lacet sur la face avant (-Y)
    k = R * 1.024
    def sur(x, z, h=0.0):
        p = norme(np.array([x, -1.0, z]))
        return tuple(p * (k + h))
    no = mat('fente', (.020, .012, .008), .9, var=0)
    tube('fente', [sur(x, .02 + .004 * math.sin(20 * x), -.0030) for x in np.linspace(-.27, .27, 14)], .0042, no)
    for i in range(6):
        x = -.22 + i * .088
        tube('lacet', [sur(x - .012, -.075, -.002), sur(x - .004, -.03, .0045), sur(x + .004, .06, .0045), sur(x + .012, .115, -.002)], .0036, fil)
    for s in (1, -1):
        tube('bout', [sur(s * .22, .02, .004), sur(s * .275, .03, .010), sur(s * .33, -.03, .006), sur(s * .345, -.11, .0035)], .0032, fil)
    pose(list(bpy.data.objects), rot=(10, 8, 22), ech=1.0)
    return .150


def bouteille():
    """Bouteille à la mer : verre vert, lettre roulée, bouchon, bout de filet."""
    ve = bpy.data.materials.new('verre')
    ve.use_nodes = True
    N, L = ve.node_tree.nodes, ve.node_tree.links
    N.remove(N['Principled BSDF'])
    out = [x for x in N if x.type == 'OUTPUT_MATERIAL'][0]
    tr, gl, lw, mx, cr = (N.new('ShaderNode' + k) for k in ('BsdfTransparent', 'BsdfGlossy', 'LayerWeight', 'MixShader', 'ValToRGB'))
    lw.inputs['Blend'].default_value = .38
    e = cr.color_ramp.elements
    e[0].color, e[1].color = (.90, .965, .92, 1), (.24, .56, .40, 1)
    e[0].position, e[1].position = .15, .95
    gl.inputs['Roughness'].default_value = .05
    fr = N.new('ShaderNodeFresnel')
    fr.inputs['IOR'].default_value = 1.5
    L.new(lw.outputs['Facing'], cr.inputs[0])
    L.new(cr.outputs[0], tr.inputs[0])
    dos, x = N.new('ShaderNodeNewGeometry'), N.new('ShaderNodeMath')      # vu de l'intérieur, le verre ne fait que laisser passer : sinon il renvoie du noir
    x.operation = 'MULTIPLY_ADD'
    x.inputs[1].default_value = -1
    x.inputs[2].default_value = 1
    L.new(dos.outputs['Backfacing'], x.inputs[0])
    y = N.new('ShaderNodeMath')
    y.operation = 'MULTIPLY'
    L.new(x.outputs[0], y.inputs[0])
    L.new(fr.outputs[0], y.inputs[1])
    L.new(y.outputs[0], mx.inputs[0])
    vd, mv, fo = N.new('ShaderNodeBsdfDiffuse'), N.new('ShaderNodeMixShader'), N.new('ShaderNodeMapRange')      # le vert de la pâte, plus dense vu par la tranche
    vd.inputs[0].default_value = (.075, .30, .17, 1)
    fo.inputs['To Min'].default_value, fo.inputs['To Max'].default_value = .07, .50
    L.new(lw.outputs['Facing'], fo.inputs['Value'])
    L.new(fo.outputs[0], mv.inputs[0])
    L.new(tr.outputs[0], mv.inputs[1])
    L.new(vd.outputs[0], mv.inputs[2])
    L.new(mv.outputs[0], mx.inputs[1])
    L.new(gl.outputs[0], mx.inputs[2])
    L.new(mx.outputs[0], out.inputs['Surface'])
    pa = mat('papier', (.90, .66, .40), .88, bump=.4, scale=120, var=.12)
    li = mat('liege', (.34, .20, .10), .9, bump=.8, scale=110, var=.25)
    ch = mat('chanvre', (.42, .30, .16), .92, sheen=.3, bump=.8, scale=170, var=.22)

    def corps():
        lathe([(.001, -.130), (.030, -.131), (.046, -.128), (.050, -.118), (.050, .020), (.047, .042), (.036, .062), (.0215, .078), (.0175, .092), (.0170, .128), (.0205, .130), (.0215, .136), (.0205, .142), (.0160, .143)], ve, sub=1)
        lathe([(.001, .152), (.0155, .152), (.0165, .149), (.0160, .118), (.001, .117)], li, sub=1)
        # la lettre roulée et son lien
        def rouleau(u, v):
            a = u * PI2 * 2.3
            r = .0150 + .0032 * u * 2.3
            return (r * math.cos(a), r * math.sin(a), -.100 + .150 * v + .004 * u)
        surface('lettre', rouleau, 150, 12, pa, ep=.0007)
        rope([(.0235 * math.cos(t), .0235 * math.sin(t), -.026 + .001 * math.sin(3 * t)) for t in np.linspace(0, PI2, 60)], .0018, ch)
        for k in range(3):
            rope([(.0205 * math.cos(t), .0205 * math.sin(t), .094 + .0062 * (k + t / PI2)) for t in np.linspace(0, PI2, 60)], .0031, ch)
        rope(smooth([(.020, -.004, .102), (.034, -.012, .098), (.046, -.016, .074), (.056, -.014, .040), (.054, -.030, .006)], 60), .0027, ch)
    pose(nouveaux(corps), rot=(6, 32, -8), loc=(-.004, 0, -.006), ech=1.04)
    return .155


# ------------------------------------------------------------------ plantes
def tige(pts, r, m):
    return tube('tige', smooth(pts, 40).tolist(), r, m)


def edelweiss():
    """Étoile de feutre blanc, petits capitules jaunes au cœur, tige laineuse."""
    r = np.random.default_rng(6)
    fe = mat('feutre', (.70, .70, .62), .95, sheen=.5, var=.06)
    ve = mat('vert', (.170, .215, .105), .85, sheen=.4, var=.18)
    po = matiere_poil('duvet', .5, .6, .8)
    PP, NN, GG = [], [], []

    def feuille(base, a, lon, lar, leve, m, graine, courbe=.35, tor=0):
        """feuille lancéolée : part de base dans la direction a (radians), relevée de leve"""
        d = np.array([math.cos(a), math.sin(a), 0])
        c = np.array([-math.sin(a), math.cos(a), 0])
        q = np.random.default_rng(graine)
        k, g = q.uniform(-.10, .10), q.uniform(-.004, .004)

        def f(u, v):
            w = lar * math.sin(math.pi * min(1, v * .93 + .07)) ** .72 * (1 - .30 * v)
            s = (u - .5) * 2
            h = leve * lon * v - courbe * lon * v * v + .16 * w * (1 - s * s) * -1 + g * math.sin(6 * v + s)
            return tuple(np.array(base) + d * lon * v + c * (s * w + k * lon * v * v) + np.array([0, 0, h]))
        o = surface('feuille', f, 11, 26, m, sub=1, ep=.0014)
        V, F = sommets(o), [tuple(p.vertices) for p in o.data.polygons]
        n = 1500
        P, N = semis(V, F, n, q)
        N = N * np.sign(N[:, 2:3] + 1e-6)
        PP.append(P); NN.append(N); GG.append(np.tile(d, (n, 1)))
    n = 7
    for i in range(n):
        feuille((0, 0, .001), i / n * PI2 + r.normal(0, .07), r.uniform(.088, .108), .0165, .10, fe, 10 + i, .16)
    for i in range(6):
        feuille((0, 0, .006), (i + .5) / 6 * PI2 + r.normal(0, .1), r.uniform(.054, .070), .0135, .22, fe, 30 + i, .20)
    P, N, G = map(np.concatenate, (PP, NN, GG))
    poser_poil('duvet', P, N, G, np.full(len(P), .0062), np.tile([.86, .85, .78], (len(P), 1)) * r.uniform(.88, 1.05, (len(P), 1)), po, r, couche=.45, rayon=.00022, k=5, meche=.35, taille=.004, fouillis=.45, tombe=0, courbe=.3)
    ja = mat('jaune', (.62, .46, .085), .8, bump=1, scale=500, var=.25)
    cr = mat('creme', (.62, .56, .36), .85, bump=1, scale=400, var=.15)
    for x, y, q in [(0, 0, .0175)] + [(.029 * math.cos(a), .029 * math.sin(a), .0125) for a in np.linspace(0, PI2, 6, endpoint=False) + .3]:
        bpy.ops.mesh.primitive_uv_sphere_add(radius=q, location=(x, y, .012), segments=32, ring_count=16)
        o = bpy.context.object
        o.scale.z = .72
        o.data.materials.append(cr)
        o.data.shade_smooth()
        for i in range(int(56 * (q / .0175) ** 2)):
            b, t = r.uniform(0, PI2), math.sqrt(r.random()) * .92
            p = np.array([x + q * t * math.cos(b), y + q * t * math.sin(b), .012 + q * .72 * math.sqrt(1 - t * t)])
            bpy.ops.mesh.primitive_uv_sphere_add(radius=.00165, location=tuple(p), segments=8, ring_count=6)
            bpy.context.object.data.materials.append(ja if t < .72 else cr)
    fleur = list(bpy.data.objects)
    F_ = pose(fleur, rot=(50, 0, 10), loc=(0, -.006, .040))
    tige([(0, .010, .030), (.004, .020, -.030), (-.003, .016, -.070), (.002, .012, -.104)], .0052, ve)
    PP, NN, GG = [], [], []
    for z, a, l, s in ((-.045, 3.35, .076, 1), (-.075, -.25, .086, 1), (-.094, 3.7, .062, 1)):
        feuille((0, .015, z), a, l, .0105, .75, ve, 60 + int(l * 1e3), .35)
    P, N, G = map(np.concatenate, (PP, NN, GG))
    poser_poil('duvet2', P, N, G, np.full(len(P), .0045), np.tile([.50, .54, .42], (len(P), 1)), po, r, couche=.5, rayon=.00018, k=4, meche=.3, taille=.004, fouillis=.4, tombe=0)
    pose([o for o in bpy.data.objects if o.parent is None], ech=1.22, loc=(0, 0, .002))
    return .150


def cepe():
    """Cèpe de Bordeaux : chapeau brun un peu gras, pores jaune olive dessous, pied ventru couvert de son réseau, de la terre au pied."""
    r = np.random.default_rng(3)
    ch = teinter(mat('chapeau', (.2, .1, .05), .50, bump=.22, scale=150, var=0))
    ch.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value = .22
    ch.node_tree.nodes['Principled BSDF'].inputs['Coat Roughness'].default_value = .38
    f = Champ()
    f.oeuf((0, 0, .040), (.112, .106, .052), k=.02)
    f.oeuf((.020, -.008, .052), (.080, .080, .050), k=.03)
    f.oeuf((-.050, -.030, .044), (.050, .050, .040), k=.03)
    f.oeuf((0, 0, -.034), (.106, .100, .056), k=.012, creux=True)
    M = Matrix.Translation(Vector((0, .004, .012))) @ Matrix.Rotation(math.radians(-29), 4, 'X') @ Matrix.Rotation(math.radians(8), 4, 'Y')
    R, T = np.array(M.to_3x3()), np.array(M.translation)
    pas = .0040
    G = np.array([(x * pas + (y % 2) * pas / 2, y * pas * .866) for x in range(-32, 33) for y in range(-36, 37)]) + r.normal(0, .00055, (65 * 73, 2))
    from scipy.spatial import cKDTree
    arbre = cKDTree(G)

    def dessous(P):
        return np.clip((.0245 - P[..., 2]) / .004, 0, 1) * np.clip((.100 - np.hypot(P[..., 0], P[..., 1])) / .010, 0, 1)

    def champ(P):
        d, _ = arbre.query(P[..., :2])
        rides = .0020 * bruit(P, 26, 2) + .0009 * bruit(P, 80, 3) + .0004 * bruit(P, 210, 4)
        return f.champ(P) + rides + dessous(P) * (.0016 * np.clip(1.25 - d / .0013, 0, 1))
    V, F = volume(champ, *f.bornes(.012), .00125)
    ds = dessous(V)[:, None]
    h = np.clip((V[:, 2] - .020) / .080, 0, 1)[:, None]
    n = (.5 + .5 * bruit(V, 38, 5) + .28 * bruit(V, 130, 6))[:, None]
    C = np.array([.290, .128, .046]) * (1 - h) + np.array([.120, .044, .016]) * h
    C = C * (.68 + .62 * n)
    bord = np.exp(-((V[:, 2] - .020) / .010) ** 2)[:, None] * (.75 + .5 * bruit(V, 55, 8))[:, None].clip(0, 1)
    C = C * (1 - .75 * bord) + np.array([.60, .43, .235]) * .75 * bord
    p = np.clip((bruit(V, 62, 12) - .62) / .2, 0, 1)[:, None] * .5                    # quelques éraflures claires
    C = C * (1 - p) + np.array([.50, .33, .17]) * p
    d, _ = arbre.query(V[:, :2])
    pore = np.clip(1.35 - d / .0013, 0, 1)[:, None]
    J = np.array([.62, .545, .245]) * (1 - .62 * pore) * (1 + .20 * bruit(V, 34, 9))[:, None]
    C = C * (1 - ds) + J * ds
    objet('chapeau', V @ R.T + T, F, ch, C.clip(.01, .95))
    # le pied et son réseau en relief
    pi = teinter(mat('pied', (.6, .5, .35), .78, bump=.30, scale=150, var=0))
    g = Champ()
    g.cone((0, 0, .034), (0, .002, -.040), .036, .046, k=.02)
    g.oeuf((.004, .002, -.066), (.060, .056, .050), k=.03)
    g.oeuf((-.020, -.006, -.080), (.036, .036, .030), k=.02)

    def reseau(P):
        a = (np.arctan2(P[..., 1], P[..., 0]) + math.pi) * .050
        e = cellules(np.stack([a, (P[..., 2] + .12) * .46], -1), 430, 5, tour=PI2 * .050)
        return np.clip(1 - e / .0009, 0, 1) * np.clip((P[..., 2] + .080) / .07, 0, 1)
    V, F = volume(lambda P: g.champ(P) + .0011 * bruit(P, 45, 3), *g.bornes(.010), .0017)
    N = g.normale(V)
    # une maille plus fine pour le réseau : on divise les faces, puis on soulève les arêtes
    o = objet('pied', V, F, pi)
    sb = o.modifiers.new('s', 'SUBSURF')
    sb.levels = sb.render_levels = 1
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    o.modifiers.clear()
    o.data = me
    V = sommets(o).astype(float)
    N = g.normale(V)
    q = reseau(V)
    me.vertices.foreach_set('co', (V + N * (.0011 * q)[:, None]).astype(np.float32).ravel())
    me.update()
    q = q[:, None]
    B = np.array([.64, .50, .325]) * (1 + .16 * bruit(V, 60, 2))[:, None]
    B = B * (1 - .30 * np.clip((.030 - V[:, 2]) / .11, 0, 1))[:, None]
    C = B * (1 - .22 * (1 - q)) * (1 - q * .55) + np.array([.76, .65, .47]) * q * .55
    t = np.clip((-.066 - V[:, 2] + .026 * bruit(V, 48, 14) + .012 * bruit(V, 190, 15)) / .012, 0, 1)[:, None] * .92     # la terre
    C = C * (1 - t) + np.array([.070, .042, .022]) * (1 + .5 * bruit(V, 240, 16))[:, None] * t
    couleurs(o, C.clip(.01, .95))
    te = mat('terre', (.060, .038, .021), .97, bump=1, scale=200, var=.4)
    for i in range(46):
        a, z = r.uniform(0, PI2), -.070 - .034 * r.random()
        P = np.array([[.075 * math.cos(a), .075 * math.sin(a), z]])
        P = P - g.normale(P) * g.champ(P)[:, None]
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=r.uniform(.0012, .0036), location=tuple(P[0]))
        b = bpy.context.object
        b.scale = r.uniform(.7, 1.3, 3)
        b.data.materials.append(te)
    # une feuille morte et deux aiguilles collées au chapeau
    fm = mat('feuille morte', (.255, .110, .035), .75, bump=.5, scale=120, var=.3)

    def sur(x, z, dz=.0012):
        """le point du chapeau, vu de face, à la hauteur z"""
        P = np.array([[x, -.16, z]])
        for _ in range(40):
            P = P + [0, .7, 0] * f.champ(P)[:, None]
        return P[0] + f.normale(P)[0] * dz
    d0, d1 = norme(np.array([.96, .28])), norme(np.array([-.28, .96]))

    def feuille(u, v):
        w = .0125 * math.sin(math.pi * min(1, .06 + .92 * v)) ** .8 * (1 + .10 * math.sin(v * 40))
        x, y = np.array([.040, .060]) + d0 * (v - .5) * .046 + d1 * (u - .5) * 2 * w
        return sur(x, y, .0015 + .0035 * (abs(u - .5) * 2) ** 2 + .003 * (v - .5) ** 2 * 4) @ R.T + T
    surface('feuille', lambda u, v: tuple(feuille(u, v)), 13, 26, fm, ep=.0005)
    ai = mat('aiguille', (.150, .085, .030), .6, var=.2)
    for x, y, a in ((-.052, .064, .35), (-.034, .056, -.5)):
        tube('aiguille', [tuple(sur(x + math.cos(a) * l, y + math.sin(a) * l, .0014) @ R.T + T) for l in np.linspace(-.022, .022, 9)], .00075, ai)
    mousse(r, (0, 0, -.108), .092)
    pose(list(bpy.data.objects), rot=(0, 5, 0), loc=(0, 0, .006), ech=1.12)
    return .150


def mousse(r, c, rayon, n=9000, haut=.010):
    """une galette de mousse où posent les plantes et les bêtes"""
    f = Champ()
    c = np.array(c, float)
    f.oeuf(c, (rayon, rayon * .8, .017), k=.01)
    for i in range(6):
        a = i * 1.05
        f.oeuf(c + [rayon * .66 * math.cos(a), rayon * .50 * math.sin(a), .001], (rayon * .36, rayon * .30, .015), k=.02)
    t = mat('humus', (.045, .042, .018), .95, bump=1, scale=60, var=.4)
    V, F = f.peau(.004)
    objet('motte', V, F, t)
    P, N = semis(V, F, n * 2, r)
    N = f.normale(P)
    k = N[:, 2] > -.25
    P, N = P[k], N[k]
    b = (.5 + .5 * bruit(P, 70, 8))[:, None]
    C = np.array([.075, .105, .018]) * (1 - b) + np.array([.170, .200, .036]) * b
    poser_poil('mousse', P, N, r.normal(0, 1, P.shape), np.full(len(P), haut), C * r.uniform(.7, 1.3, (len(P), 1)), matiere_poil('mousse', .6, .6, .4), r, couche=.35, rayon=.00055, k=4, meche=.5, taille=.006, fouillis=.35, tombe=.1)


def nenuphar():
    """Nénuphar rosé : des pétales en cuillère, épais et translucides, un cœur d'étamines, quelques gouttes sur la feuille."""
    r = np.random.default_rng(9)
    pe = teinter(mat('petale', (.9, .7, .75), .46, var=0, sss=.45))
    b = pe.node_tree.nodes['Principled BSDF']
    b.inputs['Subsurface Radius'].default_value = (.010, .0055, .0060)
    b.inputs['Sheen Weight'].default_value = .20
    ve = teinter(mat('feuille', (.1, .2, .05), .36, bump=.18, scale=170, var=0))
    ve.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value = .30

    # la feuille, fendue : nervures en creux, bord ondulé
    n, k = 420, 54
    A = np.linspace(math.radians(-62), math.radians(284), n)
    P, C = np.zeros((k, n, 3)), np.zeros((k, n, 3))
    nerf = np.linspace(A[0], A[-1], 21)
    for i, q in enumerate(np.linspace(.02, 1, k)):
        d = np.abs(A[:, None] - nerf[None]).min(1) * q * .148
        v = np.exp(-(d / (.0026 - .0012 * q)) ** 2)
        R = .148 * q * (1 + .012 * np.sin(9 * A) + .006 * np.sin(23 * A + 1))
        z = -.052 + .013 * q ** 6 * (1 + .5 * np.sin(5 * A + 1)) + .0030 * np.sin(7 * A) * q * q - .0013 * v
        P[i] = np.stack([R * np.cos(A), R * np.sin(A), z], 1)
        t = .5 + .5 * bruit(P[i] * [1, 1, 0], 40, 3)
        c = np.array([.048, .118, .022]) * (.75 + .5 * t)[:, None] * (1 - .12 * q) + np.array([.085, .120, .030]) * v[:, None] * .7
        C[i] = c + np.array([.115, .022, .010]) * max(0, q - .86) * 4.5
    o = grid('feuille', P, ve, sub=1)
    couleurs(o, C.reshape(-1, 3))
    o.modifiers.new('t', 'SOLIDIFY').thickness = .0020
    eau = mat('goutte', (1, 1, 1), .02, var=0)
    eau.node_tree.nodes['Principled BSDF'].inputs['Transmission Weight'].default_value = 1
    eau.node_tree.nodes['Principled BSDF'].inputs['IOR'].default_value = 1.33
    for i in range(30):
        a, q = r.uniform(3.4, 6.6) if i % 3 else r.uniform(0, 3.2), r.uniform(.62, .95)
        g = r.uniform(.0013, .0040)
        bpy.ops.mesh.primitive_uv_sphere_add(radius=g, location=(.148 * q * math.cos(a), .148 * q * math.sin(a), -.0500 + .013 * q ** 6 + .0030 * math.sin(7 * a) * q * q), segments=20, ring_count=12)
        bpy.context.object.scale = (1, r.uniform(.8, 1.1), .62)
        bpy.context.object.data.materials.append(eau)
        bpy.context.object.data.shade_smooth()

    def petale(a, lon, lar, leve, galbe, graine, rose, vert=0):
        q = np.random.default_rng(graine)
        d, c, z = np.array([math.cos(a), math.sin(a), 0]), np.array([-math.sin(a), math.cos(a), 0]), np.array([0, 0, 1.0])
        nu, nv = 17, 34
        X, K = np.zeros((nv, nu, 3)), np.zeros((nv, nu, 3))
        S, t0 = np.linspace(-1, 1, nu), q.uniform(0, 6)
        p, vr = d * .006 + z * -.036, q.normal(0, .10)
        V_ = np.linspace(0, 1, nv)
        for i, v in enumerate(V_):
            t = leve + galbe * (1 - (1 - v) ** 1.6) - .42 * (1 - v) ** 3       # il part à plat, monte, puis rentre sa pointe
            ax, no = d * math.cos(t) + z * math.sin(t), z * math.cos(t) - d * math.sin(t)
            p = p + ax * lon / (nv - 1)
            w = lar * 1.42 * (.10 + .90 * v ** .62) * (1 - v ** 2.7) ** .72 + .0004
            cu = w * (.62 - .18 * v)                                       # la cuillère
            c2 = c * math.cos(vr * v) + no * math.sin(vr * v)
            for j, s_ in enumerate(S):
                X[i, j] = p + c2 * w * math.sin(1.25 * s_) / math.sin(1.25) + no * (cu * (1 - math.cos(1.25 * s_)) / (1 - math.cos(1.25)) * .85 + .00022 * math.cos(11 * s_) * (1 - v) + .0010 * math.sin(7 * v + t0) * s_ ** 2)
                g = np.clip(.16 + 1.05 * v ** 1.5 - .20 * s_ * s_, 0, 1) * rose * (1 + .10 * math.cos(15 * s_) * (1 - .6 * v))
                K[i, j] = np.array([.93, .86, .82]) * (1 - g) + np.array([.84, .27, .40]) * g
                if vert:
                    m = vert * np.clip(1 - 1.3 * abs(s_), 0, 1)
                    K[i, j] = K[i, j] * (1 - m) + np.array([.20, .27, .09]) * m
        o = grid('petale', X, pe, sub=2)
        couleurs(o, K.reshape(-1, 3))
        so = o.modifiers.new('t', 'SOLIDIFY')
        so.thickness = .0013
    for rang, (nb, lon, lar, leve, galbe, rose) in enumerate(((5, .098, .0215, .02, .34, .80), (8, .098, .0225, .20, .44, .78), (9, .092, .0205, .46, .50, .66), (8, .080, .0175, .74, .52, .54), (7, .066, .0140, 1.02, .46, .42))):
        for i in range(nb):
            petale((i + .5 * (rang % 2)) / nb * PI2 + r.normal(0, .06) + rang * .17, lon * r.uniform(.93, 1.05), lar * r.uniform(.93, 1.06), leve + r.normal(0, .05), galbe + r.normal(0, .07), rang * 10 + i, rose, .5 if rang == 0 else 0)
    ja = teinter(mat('etamine', (.86, .52, .055), .5, var=0, emit=((.8, .42, .03), .10), sss=.2))
    for i in range(120):
        q = math.sqrt((i + .5) / 120)
        a = i * 2.39996 + r.normal(0, .1)
        b0 = np.array([.013 * math.cos(a) * q, .013 * math.sin(a) * q, -.030])
        h, le = .040 - .013 * (1 - q) + r.normal(0, .002), 1.0 - .70 * q
        ax = norme(np.array([math.cos(a) * (1 - le) * .9, math.sin(a) * (1 - le) * .9, 1.0]))
        ct = np.array([-math.sin(a), math.cos(a), 0])
        X, K = np.zeros((9, 3, 3)), np.zeros((9, 3, 3))
        for iv, v in enumerate(np.linspace(0, 1, 9)):
            m = b0 + ax * h * v - np.array([math.cos(a), math.sin(a), 0]) * .009 * v ** 3 * q
            w = .0013 * (1 - .55 * v ** 3)
            for ju, s_ in enumerate((-1, 0, 1)):
                X[iv, ju] = m + ct * w * s_ + np.array([math.cos(a), math.sin(a), 0]) * .0004 * (1 - s_ * s_)
                K[iv, ju] = np.array([.90, .62, .10]) * (1 - v ** 3) + np.array([.80, .33, .035]) * v ** 3
        o = grid('etamine', X, ja, sub=1)
        couleurs(o, K.reshape(-1, 3))
        o.modifiers.new('t', 'SOLIDIFY').thickness = .0006
    pose(list(bpy.data.objects), rot=(16, 0, 8), loc=(0, 0, .006), ech=1.05)
    return .160


# ------------------------------------------------------------------ animaux
def salamandre():
    """Salamandre tachetée : peau noire luisante, taches jaunes, corps en S."""
    pe = teinter(mat('peau', (.02, .02, .02), .26, bump=.25, scale=210, var=0))
    b = pe.node_tree.nodes['Principled BSDF']
    b.inputs['Coat Weight'].default_value = .7
    b.inputs['Coat Roughness'].default_value = .12
    ax = smooth([(-.088, -.070, .024), (-.064, -.058, .024), (-.030, -.030, .023), (.012, -.012, .024), (.046, .012, .022), (.070, .046, .016), (.060, .084, .010), (.020, .104, .007), (-.034, .096, .005), (-.072, .070, .004)], 46)
    ra = np.interp(np.linspace(0, 1, 46), [0, .05, .11, .17, .30, .42, .50, .60, .80, 1], [.0135, .0185, .0190, .0150, .0205, .0200, .0165, .0125, .0080, .0024])
    f = Champ()
    for i in range(45):
        f.cone(ax[i], ax[i + 1], ra[i], ra[i + 1], k=.010)
    t = norme(np.gradient(ax, axis=0))
    c = np.stack([-t[:, 1], t[:, 0], np.zeros(46)], 1)
    # museau large, glandes derrière les yeux
    f.oeuf(ax[0] + t[0] * -.004 + [0, 0, -.002], (.0165, .0165, .0095), k=.010)
    yeux = []
    for s in (1, -1):
        f.oeuf(ax[6] + c[6] * s * .0135 + [0, 0, .006], (.0080, .0080, .0070), k=.006)
        y = ax[2] + c[2] * s * .0125 + np.array([0, 0, .0125])
        f.oeuf(y, (.0066, .0066, .0060), k=.004)
        yeux.append((y + c[2] * s * .0024 + [0, 0, .0022], s))
    orteils = mat('doigt', (.018, .016, .015), .3, var=.1)
    for i, av in ((11, 1), (23, -1)):
        for s in (1, -1):
            e = ax[i] + c[i] * s * ra[i] * .75 + [0, 0, -.006]
            g = e + c[i] * s * .026 - t[i] * .010 * av + [0, 0, .004]
            m_ = g + c[i] * s * .012 - t[i] * .016 * av * (1 if s > 0 else .5)
            m_[2] = .0045
            f.cone(e, g, .0080, .0062, k=.007).cone(g, m_, .0060, .0046, k=.004)
            for k in range(4):
                a = (k - 1.5) * .42
                d = norme(c[i] * s * .5 - t[i] * av * .8)
                d = np.array([d[0] * math.cos(a) - d[1] * math.sin(a), d[0] * math.sin(a) + d[1] * math.cos(a), 0])
                f.cone(m_, m_ + d * .0125 + [0, 0, -.0022], .0036, .0019, k=.0028)

    def taches(V, N):
        d = np.linalg.norm(V[:, None] - ax[None, ::2], axis=2).argmin(1) * 2
        lat = ((V - ax[d]) * c[d]).sum(1) / ra[d]
        n = bruit(V, 105, 12) * .55 + bruit(V, 210, 4) * .22
        rang = np.exp(-((np.abs(lat) - .55) / .34) ** 2)            # deux rangées sur le dos
        k = np.clip((n + rang * .62 - .46) / .045, 0, 1) * np.clip((N[:, 2] + .15) / .2, 0, 1)
        for y, s in yeux:                                            # au-dessus de chaque œil et sur les glandes : toujours jaune
            k = np.maximum(k, np.clip((.0072 - np.linalg.norm(V - y - [0, 0, .003], axis=1)) / .0012, 0, 1))
        for s in (1, -1):
            k = np.maximum(k, np.clip((.0098 - np.linalg.norm(V - ax[6] - c[6] * s * .012 - [0, 0, .010], axis=1)) / .0015, 0, 1))
        k = k[:, None]
        return np.array([.0095, .0085, .0085]) * (1 - k) + np.array([.83, .46, .012]) * k
    champ_objet('peau', f, .0013, pe, taches)
    no = mat('oeil', (.004, .004, .004), .04, var=0)
    no.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value = 1
    for y, s in yeux:
        bpy.ops.mesh.primitive_uv_sphere_add(radius=.0054, location=tuple(y), segments=32, ring_count=16)
        bpy.context.object.data.materials.append(no)
        bpy.context.object.data.shade_smooth()
    pose(list(bpy.data.objects), rot=(38, 0, 16), loc=(.006, 0, -.006), ech=1.30)
    return .150


def couverture(P, N, G, L, C, r):
    """Plumes de contour : une petite palette bombée par point, le pied sombre et duveteux, la pointe arrondie, les barbes en biais."""
    G = norme(G - N * (G * N).sum(1, keepdims=True) + r.normal(0, .07, P.shape))
    B = np.cross(N, G)
    n, nv, nu = len(P), 7, 7
    v, u = np.linspace(0, 1, nv), np.linspace(-1, 1, nu)
    larg = np.interp(v, [0, .2, .5, .78, .93, 1], [.10, .26, .36, .33, .19, .03])
    X, K = np.zeros((n, nv, nu, 3), np.float32), np.zeros((n, nv, nu, 3), np.float32)
    leve = r.uniform(.10, .24, n)[:, None]
    for i in range(nv):
        for j in range(nu):
            w = larg[i] * u[j]
            X[:, i, j] = P + L[:, None] * (G * (v[i] - .30 - .10 * u[j] ** 2) + B * w + N * (.05 + leve * v[i] - .16 * v[i] ** 2 - .55 * w * w))
            barbe = 1 + (.13 if (i + j) % 2 else -.13) * (abs(u[j]) > .2)
            K[:, i, j] = C * (.50 + .58 * v[i]) * barbe * (1.18 if j == nu // 2 else 1)
    q = np.array([(i * nu + j, i * nu + j + 1, (i + 1) * nu + j + 1, (i + 1) * nu + j) for i in range(nv - 1) for j in range(nu - 1)])
    F = (q[None] + np.arange(n)[:, None, None] * nv * nu).reshape(-1, 4)
    m = matiere_peau('plume de contour', .72)
    m.node_tree.nodes['Principled BSDF'].inputs['Sheen Weight'].default_value = .35
    m.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = .25
    return objet('couverture', X.reshape(-1, 3), F, m, K.reshape(-1, 3).clip(.003, .95))


def rougegorge():
    """Rouge-gorge : boule de plumes, gorge orangée, œil noir, posé sur une branche."""
    r = np.random.default_rng(8)
    T = dict(dos=(.150, .098, .046), gorge=(.80, .135, .008), gris=(.235, .250, .262), ventre=(.76, .72, .64), aile=(.115, .070, .034))
    pl = matiere_poil('plume', .5, .6, .62)
    f = Champ()
    f.oeuf((0, .006, 0), (.0430, .0520, .0440), k=.02, poil=.016, teinte='ventre', sens=(0, .8, -.5), rot=Matrix.Rotation(-.55, 3, 'X'))
    f.oeuf((0, .022, .012), (.0390, .0500, .0360), k=.02, poil=.014, teinte='dos', sens=(0, .85, -.5), rot=Matrix.Rotation(-.62, 3, 'X'))
    f.oeuf((0, -.024, .046), (.0300, .0320, .0300), k=.026, poil=.0085, teinte='dos', sens=(0, 1, .05))
    f.oeuf((0, -.026, .012), (.0330, .0290, .0330), k=.026, poil=.013, teinte='gorge', sens=(0, .1, -1))
    f.paire('oeuf', (.0355, .020, .004), (.0110, .0440, .0230), k=.008, poil=.014, teinte='aile', sens=(0, .86, -.5), rot=Matrix.Rotation(-.58, 3, 'X'))
    V, F = f.peau(.0022)
    bec = np.array([0, -.0560, .0440])

    def robe(P, C):
        x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
        n = bruit(P, 150, 3) * .0035
        # la bavette orangée couvre la face, le front et la poitrine
        d = np.maximum(np.linalg.norm((P - [0, -.050, .034]) / [1.0, 1.0, 1.15], axis=1) - .0300, -1)
        d2 = np.linalg.norm((P - [0, -.050, .004]) / [1.12, 1, 1.20], axis=1) - .0335
        k = np.clip((n - np.minimum(d, d2)) / .0035 + .5, 0, 1)[:, None]
        g = np.clip(1 - np.abs(np.minimum(d, d2) - .0045 - n) / .0055, 0, 1)[:, None] * (1 - k) * .75        # liseré gris
        C = C * (1 - g) + np.array(T['gris']) * g
        return C * (1 - k) + np.array(T['gorge']) * k
    G, L, C = f.guide(V, T, .004)
    objet('corps', V, F, matiere_peau(), robe(V, C) * .4)
    yx = [np.array([s * .0232, -.0402, .0500]) for s in (1, -1)]

    def ras(P, L):
        g = np.ones(len(P), bool)
        for y in yx:
            e = np.linalg.norm(P - y, axis=1)
            g &= e > .0058
            L = L * np.clip((e - .003) / .014, .28, 1)
        return g, L * np.clip(np.linalg.norm(P - bec, axis=1) / .022, .28, 1)
    # les plumes de contour, posées comme des tuiles : du croupion vers la tête, chacune couvre le pied de la suivante
    P, N = semis(V, F, 15000, r)
    N = f.normale(P)
    G, L, C = f.guide(P, T, .004)
    g, L = ras(P, L)
    C = robe(P, C) * (1 + r.normal(0, .10, (len(P), 1)))
    couverture(P[g], N[g], G[g], L[g] * .62 * r.uniform(.85, 1.15, g.sum()), C[g], r)
    # leurs barbes, qui débordent et adoucissent le contour
    P, N = semis(V, F, 60000, r)
    N = f.normale(P)
    G, L, C = f.guide(P, T, .004)
    g, L = ras(P, L)
    C = robe(P, C) * (1 + r.normal(0, .12, (len(P), 1)))
    poser_poil('barbes', P[g], N[g], G[g], L[g] * .78, C[g], pl, r, couche=.86, rayon=.00017, k=4, meche=.72, taille=.0052, fouillis=.06, tombe=.02, courbe=.16, nuance=.10)
    # rémiges et queue : de vraies plumes plates
    pm = teinter(mat('remige', (.1, .06, .03), .6, sheen=.2, var=0))

    def plume(a, d, n_, lon, lar, clair=.0):
        a, d = np.array(a, float), norme(np.array(d, float))
        n_ = norme(np.array(n_, float) - d * (np.array(n_, float) @ d))
        c = np.cross(d, n_)
        X, K = np.zeros((22, 9, 3)), np.zeros((22, 9, 3))
        for i, v in enumerate(np.linspace(0, 1, 22)):
            w = lar * (1 - max(0, (v - .72) / .28) ** 2.2 * .92) * min(1, .45 + 2 * v)
            for j, s in enumerate(np.linspace(-1, 1, 9)):
                X[i, j] = a + d * lon * v + c * s * w - n_ * (.35 * w * s * s + .06 * lon * v * v)
                K[i, j] = np.array(T['aile']) * (1.25 - .45 * abs(s)) * (.80 if abs(s) < .12 else 1) + clair * np.array([.25, .16, .07]) * (abs(s) > .8)
        o = grid('plume', X, pm)
        couleurs(o, K.reshape(-1, 3))
        o.modifiers.new('t', 'SOLIDIFY').thickness = .0006
    for s in (1, -1):
        for i in range(8):
            plume((s * (.0435 - .0010 * i), .016 + .0030 * i, .006 - .0052 * i + .012), (-s * .16, .90, -.40 - .035 * i), (s * 1, .1, .25), .056 - .0014 * i, .0068, .7)
        for i in range(6):
            plume((s * (.0450 - .0004 * i), .000 + .0040 * i, .012 - .0050 * i), (-s * .05, .86, -.52), (s * 1, .05, .15), .024, .0062, 1)
    for i in range(7):
        k = i - 3
        plume((k * .0028, .054, -.010 + .0006 * abs(k)), (k * .045, .93, -.34), (0, .3, 1), .062, .0062, .5)
    # bec, œil, pattes
    be = mat('bec', (.040, .030, .026), .35, var=.15)
    q = Champ()
    q.cone(bec + [0, .004, .0006], bec + [0, -.0125, -.0012], .0042, .0007, k=.002).cone(bec + [0, .004, -.0018], bec + [0, -.0105, -.0024], .0032, .0006, k=.001)
    champ_objet('bec', q, .0005, be)
    no = mat('oeil', (.006, .004, .003), .03, var=0)
    no.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value = 1
    for y in yx:
        bpy.ops.mesh.primitive_uv_sphere_add(radius=.0056, location=tuple(y), segments=32, ring_count=16)
        bpy.context.object.data.materials.append(no)
        bpy.context.object.data.shade_smooth()
    pa = mat('patte', (.085, .048, .030), .45, bump=.5, scale=400, var=.2)
    for s in (1, -1):
        a, b = np.array([s * .015, .006, -.040]), np.array([s * .017, -.002, -.0745])
        tube('patte', [tuple(a), tuple((a + b) / 2 + [0, .003, 0]), tuple(b)], .0015, pa)
        for dx, dy in ((-.30, -1), (0, -1), (.30, -1), (0, .9)):
            e = b + np.array([dx * .012, dy * .012, .0]) * 1.0
            tube('doigt', [tuple(b), tuple((b + e) / 2 + [0, 0, .0030]), tuple(e + [0, 0, -.0035]), tuple(e + [0, dy * .002, -.0095])], .0012, pa)
    # la branche et ses lichens
    ec = mat('ecorce', (.120, .082, .055), .92, bump=1, scale=60, var=.35)
    from animaux import ruissele
    ruissele([(-.125, .012, -.094), (-.070, .002, -.084), (-.020, -.004, -.0840), (.030, .000, -.0835), (.080, .004, -.0790), (.128, -.006, -.066)], .0100, .0062, ec, 3)
    ruissele([(.060, .003, -.081), (.082, -.010, -.096), (.104, -.016, -.118)], .0052, .0022, ec, 4)
    vf = mat('feuille', (.130, .170, .040), .45, var=.2)
    for (x, y, z), a, l in (((.104, -.016, -.118), -.6, .034), ((.094, -.013, -.106), .5, .030), ((-.108, .010, -.090), 2.7, .030)):
        d, c = np.array([math.cos(a), -.25, math.sin(a) * .6 - .3]), np.array([-math.sin(a) * .6, -.6, math.cos(a)])
        d, c = norme(d), norme(c)
        surface('feuille', lambda u, v: tuple(np.array([x, y, z]) + d * l * v + c * (u - .5) * l * .62 * math.sin(math.pi * min(1, v + .02)) ** .8 + np.array([0, -.10 * l * math.sin(3 * v), 0])), 9, 16, vf, ep=.0006)
    pose(list(bpy.data.objects), rot=(0, 0, 58), loc=(.004, 0, .014), ech=1.16)
    return .150


def machaon():
    """Machaon, ailes ouvertes : jaune pâle, nervures noires, poudre bleue, ocelle orangé, queues."""
    from PIL import ImageDraw, ImageFilter
    r = np.random.default_rng(11)
    S = 1000

    def spline(p, n=260):
        from scipy.interpolate import splev, splprep
        p = np.array(p + [p[0]], float)
        t, _ = splprep(p.T, s=0, per=1, k=3)
        return np.array(splev(np.linspace(0, 1, n), t)).T
    # contours dans un carré : x vers l'extérieur, y vers le haut, attache en (0, .5)
    AV = spline([(.00, .47), (.10, .60), (.40, .80), (.74, .95), (.95, .985), (.985, .93), (.93, .74), (.86, .52), (.78, .40), (.52, .39), (.22, .41)])
    AR = spline([(.00, .55), (.20, .57), (.46, .56), (.66, .48), (.725, .36), (.70, .25), (.655, .17), (.645, .055), (.615, -.055), (.575, -.050), (.570, .060), (.555, .120), (.46, .075), (.36, .055), (.25, .075), (.16, .16), (.06, .34)])
    ec = lambda p: [(float(x) * S * .9 + 40, S * 1.16 - (float(y) * S * .9 + 120)) for x, y in p]

    # la nervation : une cellule fermée près du corps, d'où partent les nervures qui vont au bord
    NAV = [[(.0, .512), (.12, .585), (.25, .663), (.38, .737), (.50, .797)], [(.0, .49), (.12, .522), (.25, .562), (.37, .600), (.475, .640)], [(.50, .797), (.522, .760), (.520, .700), (.475, .640)],
           [(.36, .725), (.48, .815), (.62, .895), (.74, .950)], [(.44, .768), (.60, .860), (.86, .965)], [(.50, .797), (.70, .880), (.975, .950)], [(.518, .765), (.75, .820), (.985, .865)],
           [(.522, .728), (.75, .745), (.965, .770)], [(.505, .680), (.72, .672), (.935, .678)], [(.475, .640), (.68, .602), (.895, .585)], [(.37, .600), (.60, .535), (.850, .490)],
           [(.25, .562), (.50, .470), (.795, .405)], [(.0, .478), (.25, .455), (.56, .402)]]
    NAR = [[(.0, .530), (.12, .545), (.24, .525), (.36, .468)], [(.0, .485), (.08, .425), (.16, .355), (.262, .300)], [(.36, .468), (.352, .390), (.318, .338), (.262, .300)], [(.13, .545), (.36, .548), (.62, .515)],
           [(.24, .525), (.46, .480), (.715, .400)], [(.36, .468), (.52, .400), (.712, .285)], [(.357, .430), (.50, .320), (.675, .175)], [(.345, .375), (.46, .240), (.585, .100), (.605, -.03)],
           [(.310, .332), (.40, .210), (.480, .085)], [(.262, .300), (.31, .190), (.365, .060)], [(.16, .355), (.19, .230), (.235, .085)]]

    def aile(contour, avant):
        from scipy.ndimage import distance_transform_edt, gaussian_filter, map_coordinates
        from scipy.interpolate import splev, splprep
        W, H = S + 40, int(S * 1.2)
        yy, xx = np.mgrid[0:H, 0:W]
        X, Y = (xx - 40) / (S * .9), (S * 1.16 - yy - 120) / (S * .9)
        loin = lambda im: distance_transform_edt(np.asarray(im) < 128) / (S * .9)

        def trait(pts):
            im = Image.new('L', (W, H), 0)
            ImageDraw.Draw(im).line(ec(pts), fill=255, width=2)
            return loin(im)
        ma = Image.new('L', (W, H), 0)
        ImageDraw.Draw(ma).polygon(ec(contour), fill=255)
        D = distance_transform_edt(np.array(ma) > 128) / (S * .9)
        o = np.array((-.02, .50))
        ray, tour = np.hypot(X - o[0], Y - o[1]), np.arctan2(Y - o[1], X - o[0])
        doux = lambda t: (lambda q: q / q.std())(gaussian_filter(r.normal(0, 1, (H, W)), t))
        tr = .0032 * doux(14) + .0016 * doux(4)                        # le tremblé d'un bord fait d'écailles
        bosse = lambda d, l, f=.006: np.clip((l - d + tr) / f + .5, 0, 1)
        nerf = [np.array(splev(np.linspace(0, 1, 60), splprep(np.array(n).T, s=0, k=min(3, len(n) - 1))[0])).T for n in (NAV if avant else NAR)]
        dn = np.min([trait(n) for n in nerf], 0)
        # noir : chaque nervure est poudrée, de plus en plus vers le bord ; bordure large ; base assombrie
        n = bosse(dn, (.0045 + .0085 * np.clip(ray, 0, 1) ** 1.5) if avant else (.0045 + .006 * ray), .009)
        ext = (X > (.735 + .20 * (Y - .4) + .012 * np.sin(Y * 46)) if avant else ray > (.47 + .03 * np.sin(tour * 9)))
        larg = (.128 + .030 * np.clip(Y - .5, 0, 1)) if avant else .235
        n = np.maximum(n, bosse(D, larg, .010) * gaussian_filter(ext.astype(float), 5))
        if avant:
            for a, b, l in (((.225, .640), (.262, .575), .023), ((.375, .730), (.395, .615), .026), ((.515, .795), (.512, .655), .021), ((.600, .872), (.655, .820), .023)):       # les taches de la cellule
                im = Image.new('L', (W, H), 0)
                ImageDraw.Draw(im).line(ec([a, b]), fill=255, width=2)
                n = np.maximum(n, bosse(loin(im), l * (1 + .25 * doux(18)), .008))
            n = np.maximum(n, bosse(trait(contour[:int(len(contour) * .40)]), .017, .010))        # la côte
        base = np.clip(1.25 - ray / (.27 if avant else .15), 0, 1) ** .8
        n = np.maximum(n, base * .93)
        # poudre claire dans la bordure, poudre bleue dessous, lunules du bord, ocelle
        jp = np.exp(-((D - (.112 if avant else .222)) / .012) ** 2) * ext * .30
        bleu = np.zeros((H, W)) if avant else np.exp(-((D - .125) / .040) ** 2) * (ray > .44) * np.clip(1.15 - 1.5 * np.exp(-(dn / .012) ** 2), 0, 1) * .85
        lune = np.zeros((H, W))
        bouts = [q[-1] for q in nerf[3:]]
        for a, b in zip(bouts, bouts[1:]):
            m = (a + b) / 2
            c = contour[np.argmin(np.linalg.norm(contour - m, axis=1))]
            v = o - c
            v = v / np.linalg.norm(v)
            c = c + v * (.040 if avant else .046)
            t = np.array([-v[1], v[0]])
            lo = min(np.linalg.norm(b - a) * .34, .040 if avant else .048)
            u1, u2 = (X - c[0]) * t[0] + (Y - c[1]) * t[1], (X - c[0]) * v[0] + (Y - c[1]) * v[1]
            u2 = u2 - (0 if avant else .55) * u1 ** 2 / lo
            lune = np.maximum(lune, np.clip((1 - np.hypot(u1 / lo, u2 / (.017 if avant else .016)) + tr * 12) / .25 + .5, 0, 1))
        n = np.clip(n - jp, 0, 1) * (1 - lune)
        jaune = np.array([246, 214, 112]) * (1 - np.clip(ray - .2, 0, 1)[..., None] * .5) + np.array([252, 236, 176]) * np.clip(ray - .2, 0, 1)[..., None] * .5
        # chaque écaille prend une seule couleur : c'est ce qui fait la poudre
        rang = np.floor(ray * 240 + .4 * np.sin(tour * 40))
        col = np.floor(tour * 250 * np.maximum(ray, .1) + .5 * (rang % 2))
        h1, h2, h3 = ((np.sin(rang * p_ + col * q_) * 43758.5453) % 1 for p_, q_ in ((127.1, 311.7), (269.5, 183.3), (419.2, 371.9)))
        a = np.where((h1 < n)[..., None], np.array([30, 24, 21]), jaune)
        a = np.where(((h2 < bleu) & (n > .5))[..., None], np.array([74, 112, 176]), a)
        if not avant:
            q = np.hypot((X - .305), (Y - .118) / .86)
            a = np.where((q < .062)[..., None], np.array([30, 24, 21]), a)
            a = np.where(((q < .060) & (Y > .135) & (h2 < .8))[..., None], np.array([92, 126, 184]), a)
            a = np.where((q + tr < .043)[..., None], np.array([196, 66, 26]), a)
        bas = (ray * 240 + .4 * np.sin(tour * 40)) % 1
        a = a * (.80 + .26 * h3 + .16 * bas)[..., None]
        relief = np.exp(-(dn / .006) ** 2) * 1.1 - .55 * np.clip(dn / .035, 0, 1) ** 1.5      # nervures saillantes, membrane creusée entre elles
        im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(.8))
        return im, ma.filter(ImageFilter.GaussianBlur(1)), gaussian_filter(relief, 2)

    franges = []

    def poser_aile(contour, avant, s, leve, ech):
        im, ma, relief = aile(contour, avant)
        im.putalpha(ma)
        p = travail(f"tex-machaon-{'av' if avant else 'ar'}.png")
        im.save(p)
        m = bpy.data.materials.new('aile')
        m.use_nodes = True
        N, L = m.node_tree.nodes, m.node_tree.links
        b = N['Principled BSDF']
        b.inputs['Roughness'].default_value = .70
        b.inputs['Sheen Weight'].default_value = .45
        b.inputs['Specular IOR Level'].default_value = .3
        t = N.new('ShaderNodeTexImage')
        t.image = bpy.data.images.load(p)
        t.image.pack()
        L.new(t.outputs['Color'], b.inputs['Base Color'])
        L.new(t.outputs['Color'], b.inputs['Emission Color'])
        b.inputs['Emission Strength'].default_value = .05
        L.new(t.outputs['Alpha'], b.inputs['Alpha'])
        W, H = im.size
        nu, nv = 210, 230

        def galbe(x, y, h=0.0):
            """la membrane : bord d'attaque raide et relevé, creux au milieu, bord de fuite qui ondule"""
            q = np.maximum(x, 0)
            z = q * math.sin(leve) - .150 * np.sin(math.pi * np.minimum(1, q)) * .5 + .11 * (y - .5) * q + .012 * np.sin(13 * y + 5 * x) * q + .010 * np.sin(9 * x - 7 * y) * q
            return np.stack([s * x * math.cos(leve), y - .52, z + .0075 * h], -1) * ech
        jj, ii = np.meshgrid(np.linspace(0, W - 1, nu), np.linspace(0, H - 1, nv))
        x, y = (jj - 40) / (S * .9), (S * 1.16 - ii - 120) / (S * .9)
        X = galbe(x, y, relief[ii.astype(int), jj.astype(int)])
        # la frange du bord
        c = contour[(contour[:, 0] > (.30 if avant else .12))]
        t_ = np.gradient(c, axis=0)
        n_ = np.stack([t_[:, 1], -t_[:, 0]], 1)
        n_ = n_ / np.linalg.norm(n_, axis=1, keepdims=True)
        n_ = n_ * np.sign(((c - contour.mean(0)) * n_).sum(1))[:, None]
        w = r.integers(0, len(c), 9000)
        b0 = c[w] + n_[w] * r.uniform(-.010, .001, (9000, 1)) + t_[w] * r.uniform(-.5, .5, (9000, 1))
        A, B = galbe(b0[:, 0], b0[:, 1]), galbe(b0[:, 0] + n_[w][:, 0] * .01, b0[:, 1] + n_[w][:, 1] * .01)
        franges.append((A, norme(B - A)))
        o = grid('aile', X, m)
        uv = o.data.uv_layers.new(name='uv')
        for l in o.data.loops:
            i, j = divmod(l.vertex_index, nu)
            uv.data[l.index].uv = (j / (nu - 1), 1 - i / (nv - 1))
        return o
    for s in (1, -1):
        a = poser_aile(AR, False, s, .42, .150)
        a.location = (s * .003, -.012, -.0020)
        franges[-1] = (franges[-1][0] + np.array(a.location), franges[-1][1])
        a = poser_aile(AV, True, s, .60, .158)
        a.location = (s * .004, .006, .0025)
        franges[-1] = (franges[-1][0] + np.array(a.location), franges[-1][1])
    for A, D in franges:
        poser_poil('frange', A, np.tile([0, 0, 1.0], (len(A), 1)), D, np.full(len(A), .0010), np.tile([.030, .026, .022], (len(A), 1)) * r.uniform(.6, 1.6, (len(A), 1)), matiere_poil('frange'), r, couche=.94, rayon=.00011, k=3, meche=0, fouillis=.16, tombe=0, courbe=0)
    f = Champ()
    f.oeuf((0, .006, .002), (.0085, .0165, .0085), k=.004, poil=.007, teinte='n', sens=(0, -1, .1))
    f.cone((0, -.006, .001), (0, -.060, -.006), .0066, .0028, k=.005, poil=.0035, teinte='j', sens=(0, -1, 0))
    f.oeuf((0, .026, .002), (.0062, .0060, .0058), k=.003, poil=.0035, teinte='n', sens=(0, 1, 0))
    T = dict(n=(.030, .024, .016), j=(.40, .30, .10))
    V, F = f.peau(.0011)
    G, L, C = f.guide(V, T, .003)
    objet('corps', V, F, matiere_peau(), C * .6)
    P, N = semis(V, F, 14000, r)
    N = f.normale(P)
    G, L, C = f.guide(P, T, .003)
    C = np.where((np.abs(P[:, 0]) < .0024)[:, None] & (N[:, 2:3] > 0), np.array(T['n']), C)
    poser_poil('poil', P, N, G, L, C * r.uniform(.7, 1.3, (len(P), 1)), matiere_poil(), r, couche=.6, rayon=.00020, k=4, meche=.3, taille=.003, fouillis=.2, tombe=0)
    no = mat('noir', (.014, .012, .011), .4, var=0)
    for s in (1, -1):
        tube('antenne', smooth([(s * .002, .031, .004), (s * .012, .052, .012), (s * .026, .072, .016), (s * .034, .080, .016)], 24).tolist(), .00085, no)
        bpy.ops.mesh.primitive_uv_sphere_add(radius=.0022, location=(s * .0355, .0815, .016))
        bpy.context.object.scale = (1, 1.5, .8)
        bpy.context.object.data.materials.append(no)
        bpy.ops.mesh.primitive_uv_sphere_add(radius=.0030, location=(s * .0048, .029, .003))
        bpy.context.object.data.materials.append(no)
    pose(list(bpy.data.objects), rot=(50, 0, 24), loc=(0, 0, -.010), ech=1.06)
    return .152


TOUT = {f.__name__: f for f in (machaon, salamandre, rougegorge, edelweiss, cepe, nenuphar, ammonite, geode, ambre, fer, ballon, bouteille)}



def lumiere_et_camera(R):
    """La lumière et le cadre des objets du sac (tools/atlas-3d/objets.py)."""
    from objets import lumiere_et_camera as l
    return l(R)


def main(tout):
    p = argparse.ArgumentParser()
    p.add_argument('noms', nargs='*')
    p.add_argument('--spp', type=int, default=160)
    p.add_argument('--taille', type=int, default=800)
    p.add_argument('--essai', action='store_true')
    a = p.parse_args()
    for k in a.noms or tout:
        vider()
        R = tout[k]()
        lumiere_et_camera(R)
        t = 420 if a.essai else a.taille
        reglages_rendu(t, t, 24 if a.essai else a.spp, transparent=True, rebonds=10)
        bpy.context.scene.cycles.transparent_max_bounces = 24
        bpy.context.scene.cycles_curves.shape = 'RIBBONS'
        rendre(travail(f't-{k}.png'))


if __name__ == '__main__':
    main(TOUT)
