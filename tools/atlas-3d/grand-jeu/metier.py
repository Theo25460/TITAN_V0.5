"""Le Métier, deuxième Effacé de l'Aube : le métier à tisser de l'atelier, dont personne ne se sert plus.

La nuit, ses montants se sont dépliés en pattes ; il tisse une étoffe sans couleur et en couvre les toits. Apaisé, il a quatre pieds droits et retisse les
capes des passeurs. Même bâti, mêmes rouleaux, mêmes fils : seules changent la pose et les couleurs. Il avance vers -Y.
"""
from plumes import *
from decors import vide, boite, bruit2
from human import grid, tube, mesh


def poutre(a, b, l, e, m, r=None, haut=(0, 0, 1), usure=.012, seg=9):
    """Une pièce de bois entre deux points, un peu voilée, aux arêtes usées."""
    a, b = np.asarray(a, float), np.asarray(b, float)
    t = norme(b - a)
    u = np.asarray(haut, float)
    if abs(t @ u) > .95:
        u = np.array([0, 1., 0])
    s = norme(np.cross(t, u))
    v = np.cross(s, t)
    q = np.linspace(0, 1, seg)
    r = r or np.random.default_rng(int(abs(a.sum() * 9973 + b.sum() * 7919)) % 99999)
    f = s * r.normal(0, usure) + v * r.normal(0, usure)
    C = a + (b - a) * q[:, None] + f * np.sin(np.pi * q)[:, None]
    ch = .22
    coins = [(-1 + ch, -1), (1 - ch, -1), (1, -1 + ch), (1, 1 - ch), (1 - ch, 1), (-1 + ch, 1), (-1, 1 - ch), (-1, -1 + ch)]
    P = np.zeros((seg + 2, 8, 3))
    for j, (x, y) in enumerate(coins):
        w = 1 + r.normal(0, .035, seg)
        P[1:-1, j] = C + s * (x * l / 2) * w[:, None] + v * (y * e / 2) * w[:, None]
    P[0], P[-1] = P[1].mean(0), P[-2].mean(0)
    o = grid('poutre', P, m, close=True)
    o.data.shade_flat()
    return o


def lien(p, axe, rayon, m, tours=4, ep=.008):
    """Quelques tours de corde autour d'un assemblage."""
    axe = norme(np.asarray(axe, float))
    u = norme(np.cross(axe, [.3, .5, .81]))
    v = np.cross(axe, u)
    t = np.linspace(0, PI2 * tours, tours * 16)
    tube('lien', [tuple(np.asarray(p) + (u * math.cos(a) + v * math.sin(a)) * rayon + axe * ep * 2.1 * (a / PI2 - tours / 2)) for a in t], ep, m)


def rouleau(p, L, r, m, m2=None, r2=None, graine=0):
    """Un rouleau horizontal ; r2 : ce qui est enroulé dessus."""
    x = np.linspace(-L / 2, L / 2, 30)
    C = np.c_[x + p[0], np.full(30, p[1]), np.full(30, p[2])]
    grid('rouleau', tuyau(C, np.full(30, r), 20, cote=(0, 1, 0)), m, close=True)
    if m2:
        q = np.linspace(-L * .40, L * .40, 60)
        C = np.c_[q + p[0], np.full(60, p[1]), np.full(60, p[2])]
        R = r2 * (1 + .03 * np.sin(q * 23 + graine)) * np.where(np.abs(q) > L * .395, .7, 1)
        o = grid('enroule', tuyau(C, R, 28, cote=(0, 1, 0)), m2, close=True)
        a = o.data.attributes.new('fil', 'FLOAT_VECTOR', 'POINT')
        for k_, v in enumerate(o.data.vertices):
            a.data[k_].vector = (v.co.x, .70 * math.atan2(v.co.z - p[2], v.co.y - p[1]) / math.tau, 0)


def etoffe(nom, col, trame=None, claire=1.0):
    """Une étoffe tissée : fils croisés, rayures éventuelles le long de la pièce (liste de (position, largeur, couleur))."""
    m = mat(nom, col, .93, sheen=.35, var=.10)
    N, K = m.node_tree.nodes, m.node_tree.links
    b = N['Principled BSDF']
    a, sp = N.new('ShaderNodeAttribute'), N.new('ShaderNodeSeparateXYZ')
    a.attribute_name = 'fil'
    K.new(a.outputs['Vector'], sp.inputs[0])
    out = b.inputs['Base Color'].links[0].from_socket
    if trame:
        rp = N.new('ShaderNodeValToRGB')
        rp.color_ramp.interpolation = 'CONSTANT'
        e = rp.color_ramp.elements
        fr = N.new('ShaderNodeMath')
        fr.operation = 'FRACT'
        K.new(sp.outputs['Y'], fr.inputs[0])
        K.new(fr.outputs[0], rp.inputs[0])
        e[0].position, e[0].color = 0, (*trame[0][1], 1)
        e[1].position, e[1].color = trame[1][0], (*trame[1][1], 1)
        for p, c in trame[2:]:
            e.new(p).color = (*c, 1)
        mx = N.new('ShaderNodeMixRGB')
        mx.blend_type = 'MULTIPLY'
        mx.inputs[0].default_value = .0
        K.new(rp.outputs[0], mx.inputs[1])
        K.new(out, mx.inputs[2])
        out = mx.outputs[0]
        K.new(out, b.inputs['Base Color'])
    w = []
    for ax, f in (('X', 210), ('Y', 150)):
        s = N.new('ShaderNodeMath')
        s.operation = 'MULTIPLY'
        s.inputs[1].default_value = f
        K.new(sp.outputs[ax], s.inputs[0])
        n = N.new('ShaderNodeMath')
        n.operation = 'SINE'
        K.new(s.outputs[0], n.inputs[0])
        w.append(n.outputs[0])
    mu = N.new('ShaderNodeMath')
    mu.operation = 'MULTIPLY'
    K.new(w[0], mu.inputs[0]); K.new(w[1], mu.inputs[1])
    bu = N.new('ShaderNodeBump')
    bu.inputs['Strength'].default_value, bu.inputs['Distance'].default_value = .5, .004
    K.new(mu.outputs[0], bu.inputs['Height'])
    K.new(bu.outputs[0], b.inputs['Normal'])
    b.inputs['Subsurface Weight'].default_value = 0
    return m


def drap(P, m, nom='drap', franges=0, mf=None, graine=0, ajoure=0.0):
    """Une pièce d'étoffe posée point par point. franges : fils qui dépassent du dernier rang. ajoure : part de mailles manquantes vers le bout."""
    n, k = P.shape[:2]
    r = np.random.default_rng(graine)
    F = faces_grille(n, k)
    if ajoure:
        t = (F[:, 0] // k) / n
        x = (F[:, 0] % k)
        b = np.sin(x * .9 + 3 * np.sin(t * 17)) * .5 + r.random(len(F))
        F = F[b > (t - (1 - ajoure)) / ajoure * 1.6 - .1]
    p = Peau(nom, P, F, m)
    uv = np.dstack(np.broadcast_arrays(np.linspace(0, 1, k)[None], np.linspace(0, n / k, n)[:, None], np.zeros((n, k))))
    p.o.data.attributes.new('fil', 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', uv.astype(np.float32).ravel())
    if franges:
        V, Ff = [], []
        for i, j in enumerate(np.linspace(0, k - 1, franges)):
            a = P[-1, int(j)]
            d = P[-1, int(j)] - P[-3, int(j)]
            l = r.uniform(.15, .6)
            q = np.linspace(0, 1, 8)[:, None]
            C = a + d / (np.linalg.norm(d) + 1e-9) * l * q + np.array([0, 0, -1]) * l * .4 * q ** 2 + r.normal(0, .05, 3) * q
            Ff.append(faces_grille(8, 4, True) + i * 32)
            V.append(tuyau(C, np.full(8, .0028), 4).reshape(-1, 3))
        Peau('franges', np.concatenate(V), np.concatenate(Ff), mf or m)
    return p.o


def fils(paires, m, ray=.0022, fleche=0.0, nom='fils', n=10):
    """Des fils tendus entre deux points, un peu détendus."""
    V, F = [], []
    q = np.linspace(0, 1, n)[:, None]
    for i, (a, b) in enumerate(paires):
        a, b = np.asarray(a, float), np.asarray(b, float)
        f = fleche[i] if np.ndim(fleche) else fleche
        C = a + (b - a) * q - np.array([0, 0, 1]) * (4 * f * q * (1 - q))
        V.append(tuyau(C, np.full(n, ray), 4, cote=(.3, .8, .5)).reshape(-1, 3))
        F.append(faces_grille(n, 4, True) + i * n * 4)
    return Peau(nom, np.concatenate(V), np.concatenate(F), m).o


def metier(ef=True, pas=0.0, haut=2.45):
    """Le métier. Bâti centré sur (0, 0, haut) chez l'Effacé, posé au sol chez l'apaisé. Rend les points utiles (rouleau avant, bout des bras)."""
    r = np.random.default_rng(12)
    g = 1 if ef else 0
    bois = mat('chene-mort' if ef else 'chene', (.140, .138, .130) if ef else (.235, .135, .062), .86, bump=1, scale=13, var=.32)
    bois2 = mat('chene-mort2' if ef else 'chene2', (.095, .096, .094) if ef else (.170, .095, .044), .86, bump=1, scale=17, var=.34)
    cor = mat('corde-m', (.21, .20, .175) if ef else (.36, .27, .15), .95, var=.3)
    fil = mat('fil', (.52, .54, .55) if ef else (.70, .64, .50), .8, var=.12)
    et = etoffe('etoffe', (.40, .42, .435)) if ef else etoffe('etoffe', (.6, .6, .6), [(0, (.55, .49, .36)), (.10, (.045, .115, .125)), (.36, (.55, .49, .36)), (.41, (.42, .235, .055)), (.55, (.045, .115, .125)), (.60, (.55, .49, .36)), (.70, (.10, .17, .24)), (.92, (.42, .235, .055))])
    z0 = haut if ef else .98
    la, lo = 1.75, 1.60                                                    # largeur (x), longueur (y)
    X_ = la / 2
    av, ar = -lo / 2, lo / 2
    P = lambda x, y, z: np.array([x, y, z0 + z])
    # bâti : longerons, traverses, château
    for s in (-1, 1):
        poutre(P(s * X_, av - .10, 0), P(s * X_, ar + .10, 0), .11, .13, bois)
        poutre(P(s * X_, av + .02, -.42), P(s * X_, ar - .02, -.42), .08, .10, bois2)
        for y in (av + .06, ar - .06):
            poutre(P(s * X_, y, -.52), P(s * X_, y, .10), .10, .11, bois)
        poutre(P(s * X_, -.05, -.45), P(s * X_, .02, 1.02), .10, .12, bois)     # montant du château
        poutre(P(s * X_, -.38, .95), P(s * X_, .42, 1.02), .09, .10, bois)
        lien(P(s * X_, .0, .02), (0, .1, 1), .10, cor, 4, .009)
    for y, z, l in ((av + .02, -.44, .09), (ar - .02, -.44, .09), (-.36, .99, .09), (.40, 1.05, .09), (.02, 1.06, .10)):
        poutre(P(-X_ - .09, y, z), P(X_ + .09, y, z), l, l, bois if z > 0 else bois2)
    r1, r2 = .062, .175 if ef else .135
    rouleau(P(0, av - .02, -.20), la + .12, r1, bois2, et, r2, 1)
    rouleau(P(0, ar + .02, -.12), la + .12, r1, bois2, fil, .12, 2)
    rouleau(P(0, av - .06, .12), la + .06, .05, bois, None)
    rouleau(P(0, ar + .06, .14), la + .06, .05, bois, None)
    # chaîne : du rouleau arrière, par-dessus la traverse, à travers les lisses, jusqu'à l'étoffe
    n = 92
    xs = np.linspace(-la * .40, la * .40, n)
    A = []
    for i, x in enumerate(xs):
        if ef and r.random() < .16:
            continue
        s = .085 if i % 2 else -.045
        A += [(P(x, ar + .11, .15), P(x, .05, .16 + s)), (P(x, .05, .16 + s), P(x, -.40, .16)), (P(x, ar + .13, -.10), P(x, ar + .11, .15))]
    fils(A, fil, .0026)
    # lisses et peigne
    for k, y in enumerate((-.02, .11)):
        dz = .07 * (1 if k else -1)
        for z in (.52, -.16):
            poutre(P(-X_ + .07, y, z + dz), P(X_ - .07, y, z + dz), .022, .05, bois2)
        fils([(P(x, y, .52 + dz), P(x, y, -.16 + dz)) for x in xs[k::2]], fil, .0019)
        for s in (-1, 1):
            fils([(P(s * .45, y, .54 + dz), P(s * .45, y, 1.03))], cor, .007)
    pe = -.33
    for z in (.02, .34):
        poutre(P(-X_ + .05, pe, z), P(X_ - .05, pe, z), .05, .07, bois)
    fils([(P(x, pe, .03), P(x, pe, .33)) for x in np.linspace(-la * .41, la * .41, 120)], bois2, .0022)
    for s in (-1, 1):
        poutre(P(s * (X_ - .09), pe, .34), P(s * (X_ - .09), -.33, .97), .05, .045, bois)
    # la pièce tissée, du peigne au rouleau
    k = 40
    Q = np.array([[P(x, y, z) for x in np.linspace(-la * .40, la * .40, k)] for y, z in zip(np.linspace(pe - .03, av - .10, 18), np.linspace(.16, .175, 18))])
    drap(Q, et, 'ouvrage')
    info = dict(P=P, la=la, av=av, ar=ar, etoffe=et, fil=fil, bois=bois, bois2=bois2, corde=cor)
    if not ef:
        for s in (-1, 1):                                                   # quatre pieds droits, un banc, des pédales
            for y in (av + .06, ar - .06):
                poutre((s * X_, y, 0), P(s * X_, y, -.40), .11, .12, bois)
        for y in (-.12, .10):
            poutre((-.12 + y, av + .25, .10), (-.12 + y, .45, .16), .07, .03, bois2)
        poutre((-.62, av - .52, .52), (.62, av - .52, .52), .30, .05, bois)
        for s in (-1, 1):
            poutre((s * .5, av - .52, 0), (s * .5, av - .52, .50), .24, .05, bois2)
        return info
    # quatre pattes : les montants, dépliés, plus deux bras qui tiennent la navette et le fil
    # attache, genou, pied : le genou monte plus haut que le bâti
    pat = [((-X_, av, -.05), (-2.15, -1.75, 1.05), (-2.55, -2.65, None)), ((X_, av, -.05), (2.05, -1.35, 1.25), (2.75, -1.80, None)),
           ((-X_, ar, -.05), (-1.95, 1.60, 1.15), (-2.75, 2.35, None)), ((X_, ar, -.05), (2.05, 1.65, 1.00), (2.45, 2.75, None))]
    pieds = []
    for i, (a, g_, p) in enumerate(pat):
        a, g_ = P(*a), P(*g_)
        p = np.array([p[0], p[1], 0.0])
        poutre(a, g_ + norme(g_ - a) * .16, .125, .11, bois, usure=.03)
        c = g_ + (p - g_) * .55 + np.array([0, 0, .0])
        poutre(g_ - norme(p - g_) * .20, c + norme(p - g_) * .16, .115, .095, bois2, usure=.03)
        c2 = c + norme(np.cross(p - g_, [0, 0, 1.])) * .03
        poutre(c2, p, .080, .072, bois, usure=.04)
        for q, ax, ra in ((a, g_ - a, .105), (g_, p - g_, .115), (c, p - g_, .092)):
            lien(q, ax, ra, cor, 6, .010)
        pieds.append(p)
        info.setdefault('genoux', []).append(g_)
    bras = []
    for s, co_, ma in ((-1, (-1.05, -1.75, .95), (-.42, -2.35, -.02)), (1, (1.15, -1.70, 1.10), (.62, -2.55, .35))):
        a, c, m_ = P(s * (X_ - .02), -.30, .98), P(*co_), P(*ma)
        poutre(a, c + norme(c - a) * .10, .075, .065, bois2, usure=.02)
        poutre(c - norme(m_ - c) * .10, m_, .058, .050, bois, usure=.02)
        lien(c, m_ - c, .066, cor, 5, .008)
        for k in range(3):                                                  # des doigts en fuseau
            d = norme(norme(m_ - c) + np.array([.28 * (k - 1), -.10, -.25]))
            poutre(m_, m_ + d * (.30 - .03 * abs(k - 1)), .018, .016, bois2, seg=5)
        bras.append(m_ + norme(m_ - c) * .24)
    info.update(pieds=pieds, bras=bras)
    # la navette, seule lueur de la bête
    lum = mat('navette', (.70, .78, .82), .4, var=0, emit=((.78, .90, 1), 5.5))
    n0 = bras[0] + np.array([.08, -.02, -.05])
    t = np.linspace(-1, 1, 16)
    grid('navette', tuyau(np.c_[n0[0] + t * .17, n0[1] + 0 * t, n0[2] + .02 * t * t], .034 * (1 - np.abs(t) ** 2.2) + .002, 12, .7, cote=(0, 1, 0)), lum, close=True)
    info['navette'] = n0
    return info
