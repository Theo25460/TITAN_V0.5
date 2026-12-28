"""Le Vieux Chemin, troisième Effacé de l'Aube : la corniche où plus personne ne passe s'est soulevée.

Un ruban de dalles, de terre et de racines suit une courbe quelconque. Couché, c'est un sentier ; levé, c'est une bête. En tête, un poteau indicateur dont
les noms ont disparu.
"""
from plumes import *
from decors import vide, roche, collection_cachee, bruit2
from animaux import ruissele
from metier import poutre
from human import tube


def ruban(C, larg, ef=True, graine=0, herbe=True, racines=True, epais=.34):
    """C : axe du chemin, échantillonné finement (m, 3). larg : demi-largeur en chaque point. Rend les repères (tangente, côté, dessus)."""
    r = np.random.default_rng(graine)
    pierre = mat('dalle-morte' if ef else 'dalle', (.205, .212, .218) if ef else (.330, .290, .225), .90, bump=1, scale=9, var=.30)
    terre = mat('terre-morte' if ef else 'terre-chemin', (.058, .056, .053) if ef else (.120, .086, .052), .97, bump=1, scale=12, var=.42)
    n = len(C)
    T = norme(np.gradient(C, axis=0))
    # le dessus reste vers le ciel tant que la pente le permet, puis suit la courbe : transport depuis la queue
    U, _u = np.zeros_like(C), norme(np.cross(T[0], [0, 0, 1.]))
    for i, t in enumerate(T):
        _u = norme(_u - t * (_u @ t))
        k = norme(np.cross(t, [0, 0, 1.])) if abs(t[2]) < .97 else _u
        _u = norme(_u * .97 + k * .03 * (1 if k @ _u > 0 else -1))
        U[i] = _u
    N = np.cross(U, T)
    N *= np.sign(N[0, 2] or 1)
    l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]
    larg = np.asarray(larg)
    # l'âme de terre : une galette épaisse, bosselée, plus mince en tête
    m = 40
    a = np.linspace(0, PI2, m, endpoint=False)
    bos = 1 + .10 * np.sin(l[:, None] * 3.1 + 3 * np.sin(a)) + .07 * np.sin(l[:, None] * 7.3 + a * 4) + .05 * np.sin(l[:, None] * 13 - a * 7)
    sx, sz = np.sign(np.cos(a)) * np.abs(np.cos(a)) ** .75, np.sin(a)
    ep = np.where(sz > 0, .10, epais)[None] * np.clip(larg / larg.max(), .35, 1)[:, None]
    V = C[:, None] + U[:, None] * (sx[None] * larg[:, None] * .97 * (bos * .5 + .5))[..., None] + N[:, None] * (sz[None] * ep * bos)[..., None]
    ame = Peau('ame-chemin', V, faces_grille(n, m, True), terre)
    # les dalles
    vs = [roche((0, 0, 0), (1, r.uniform(.82, 1), .22), pierre, 300 + graine * 20 + k, 4, .055) for k in range(9)]
    mes = [o.data for o in vs]
    for o in vs:
        bpy.data.objects.remove(o)
    I = lambda A, q: np.stack([np.interp(q, l, A[:, i]) for i in range(3)], -1)

    def poser(q, x, h_, tx, ty, tz, tor=0.0, bas=0.0, nom='dalle'):
        c, t, u, no = I(C, q), norme(I(T, q)), norme(I(U, q)), norme(I(N, q))
        R = np.stack([u, t, no], 1)
        t_ = Matrix(R).to_4x4() @ Matrix.Rotation(tor, 4, 'Z') @ Matrix.Rotation(r.normal(0, .05 + bas), 4, 'X') @ Matrix.Rotation(r.normal(0, .05 + bas), 4, 'Y') @ Matrix.Diagonal((tx, ty, tz, 1))
        o = bpy.data.objects.new(nom, mes[r.integers(len(mes))])
        o.matrix_world = Matrix.Translation(Vector(c + u * x + no * h_)) @ t_
        bpy.context.scene.collection.objects.link(o)
        return o
    q = .1
    while q < l[-1] - .05:
        w = np.interp(q, l, larg)
        lo = r.uniform(.40, .62) * min(1, w / .55 + .2)
        k = 3 if w > .62 else 2 if w > .36 else 1
        co = np.r_[-1, np.sort(np.linspace(-1, 1, k + 1)[1:-1] + r.normal(0, .10, k - 1)), 1] * w * .93
        for i in range(k):
            if ef and r.random() < .05:
                continue
            poser(q + lo / 2 + r.normal(0, .04), (co[i] + co[i + 1]) / 2, .085 + r.normal(0, .012), (co[i + 1] - co[i]) * 1.02, lo * 1.06, .62 + r.uniform(-.1, .15), r.normal(0, .06))
        q += lo
    for s in (-1, 1):                                                       # bordures
        q = 0
        while q < l[-1] - .1:
            w = np.interp(q, l, larg)
            t = r.uniform(.20, .38)
            poser(q + t / 2, s * w * r.uniform(.98, 1.05), .07 + r.normal(0, .03), r.uniform(.18, .27), t * 1.05, r.uniform(.8, 1.3), r.normal(0, .3), .12, 'bordure')
            q += t * r.uniform(.95, 1.25)
    if racines:
        ec, ec2 = mat('racine-a', (.072, .064, .055) if ef else (.105, .072, .047), .92, bump=1, scale=26, var=.35), mat('racine-b', (.125, .118, .106) if ef else (.170, .125, .085), .9, bump=1, scale=30, var=.3)
        for i in range(int(l[-1] * 13)):
            q0 = r.uniform(0, l[-1] * .98)
            c, t, u, no = I(C, q0), I(T, q0), I(U, q0), I(N, q0)
            w = np.interp(q0, l, larg)
            if c[2] < .55:
                continue
            x = r.uniform(-.95, .95) * w
            b = c + u * x - no * epais * .75 * math.sqrt(max(0, 1 - (x / w) ** 2)) * min(1, w / larg.max() + .2)
            lg = r.lognormal(-.75, .55)
            tr = -T[0] * 0 + t * r.normal(-.1, .35) + u * r.normal(0, .3)
            pts = [b + no * .10, b - no * .05]
            for j in range(1, 6):
                z = j / 5
                pts.append(b + tr * lg * z * .6 - no * .12 * z * lg + np.array([0, 0, -lg * z ** 1.2]) + r.normal(0, .03, 3))
            ruissele(pts, r.uniform(.010, .030), .003, ec if i % 2 else ec2, 5000 + i, pas=4)
    return dict(T=T, U=U, N=N, l=l, I=I, C=C, larg=larg)


def poteau(ef=True, h_=2.1, planches=3):
    """Le poteau indicateur, pied à l'origine. Les planches ne portent plus rien."""
    r = np.random.default_rng(6)
    b1 = mat('poteau-mort' if ef else 'poteau', (.165, .165, .158) if ef else (.255, .165, .085), .88, bump=1, scale=11, var=.33)
    b2 = mat('planche-morte' if ef else 'planche-neuve', (.250, .255, .255) if ef else (.420, .300, .165), .86, bump=1, scale=14, var=.26)
    poutre((0, 0, -.3), (.03, .02, h_), .12, .12, b1, usure=.05)
    for i, (z, a, l, inc) in enumerate(((h_ - .20, 14, .98, 9), (h_ - .48, 168, .84, -13), (h_ - .75, 40, .72, 17))[:planches]):
        a, inc = math.radians(a), math.radians(inc if ef else inc * .12)
        d = np.array([math.cos(a) * math.cos(inc), math.sin(a) * math.cos(inc), math.sin(inc)])
        c = np.array([.02, .02, z])
        s = np.array([-math.sin(a), math.cos(a), 0]) * -.075
        e = c + s
        n = norme(np.cross(d, [0, 0, 1.]))
        v = np.cross(n, d)
        q0, q1, w = -.16, l, .085
        X = [(q0, -w), (q1 - .15, -w * r.uniform(.85, 1)), (q1, 0), (q1 - .15, w * r.uniform(.85, 1)), (q0, w)]
        if ef:
            X = [(q0, -w), (.30, -w), (.36, -w * .6), (q1 - .20, -w * .8), (q1 - .05, -w * .1), (q1 - .17, w * .3), (q1 - .11, w * .9), (q0, w)]
        V = [e + d * x + v * y + n * t for t in (-.016, .016) for x, y in X]
        k = len(X)
        from human import mesh
        o = mesh('planche', [tuple(p) for p in V], [tuple(range(k))[::-1], tuple(range(k, 2 * k))] + [(j, (j + 1) % k, k + (j + 1) % k, k + j) for j in range(k)], b2, smooth=False)
        bv = o.modifiers.new('b', 'BEVEL')
        bv.width, bv.segments = .006, 2
