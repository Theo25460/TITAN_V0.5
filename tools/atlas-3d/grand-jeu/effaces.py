"""Les trois Effacés de l'Aube, dans leur lieu : la nuit, puis apaisés au petit matin. Même lac, même relief, même lumière basse que le hameau (F24).

usage : effaces.py heron-nuit heron-matin … [--essai] [--spp N] [--zone x0,y0,x1,y1]
Avant : `hameau.py fond nuit matin soir`, `grand-jeu/tient.py`.
"""
from contextlib import contextmanager
from decor import *
from scene import cam
from human import tube
from decors import sun

L, H = 1080, 1350


def rive(f, col=(.050, .046, .034), touffe=(.080, .092, .038), x=14, y0=-8, y1=12, n=420, dens=9000, haut=(.10, .30), nom='rive'):
    """La berge : terre humide, herbe, galets au bord de l'eau (z = 0)."""
    so = mat(nom, col, .92, bump=1, scale=13, var=.4)
    _, X, Y, Z = terrain(f, -x, x, y0, y1, n, so, nom)
    sec = np.clip(Z / .10, 0, 1)
    semer(touffes('herbe', touffe, *haut, 26, 4, 1), X, Y, Z, sec * (.3 + np.clip(bruit2(X, Y, 1.1, 5) + .7, 0, 2)) * np.exp(-np.clip(Y - 1, 0, 99) / 7), dens, .5, 1.25, 1)
    semer(cailloux('galets', (.12, .118, .108)), X, Y, Z, np.exp(-(Z / .10) ** 2), 420, .05, .26, 3, .4)
    return lambda a, b: float(f(np.array([[a]]), np.array([[b]]))[0, 0]), X, Y, Z


def heron_nuit():
    from heron import Heron, EFFACE
    A = ciel('nuit', fond=1.15, appoint=1.9)
    f = lambda X, Y: np.interp(Y + .5 * np.sin(X * .5) + .10 * X, [-8, 0, 2.6, 4.2, 12], [.75, .42, .06, -.25, -1.5]) + .05 * bruit2(X, Y, .8, 3) + .015 * bruit2(X, Y, 3.5, 6)
    h, X, Y, Z = rive(f)
    eau_du_lac(0, rides=.10)
    ro = roseaux(col=(.105, .105, .072))
    semer(ro, X, Y, Z, ((X < -2.9) | (X > 3.6)) * (Y > 1.2) * (Y < 6.5) * 1.0, 95, .7, 1.15, 4, .05)
    importer('porteur-tient', (-1.45, 1.0, h(-1.45, 1.0)), 194)
    e, hx, hy = 5.3, 1.25, 9.2
    o = Heron(EFFACE, (hx, hy, -.70), -46, e)
    o.poser(pieds={-1: (np.array([-.040, -.20, .05]), .0), 1: (np.array([.036, .15, .005]), 0)}, corps=(0, .0, -.03), tangage=-2, tete=(0, -.085, -.055), regard=(-4, 9), temps=.15)
    # ce qui se détache de lui part vers l'arrière et vers le haut, dans le sens du vent
    r = np.random.default_rng(3)
    P = []
    for _ in range(420):
        q = r.exponential(.55)
        P.append([hx + .35 + q * 1.9 + r.normal(0, .22 + .25 * q), hy + .3 + q * .8 + r.normal(0, .4), 2.75 + q * 1.05 + r.normal(0, .26 + .25 * q)])
    eclats(P, .026, (.34, .38, .41), 2, lueur=.05)
    # la brume éclairée par la lune se tient derrière lui : sa silhouette s'y découpe
    for i, (x, y, z, ht, la, d, s, c) in enumerate(((2.5, 34, 0, 15, 74, 1.0, .055, (.105, .155, .200)), (1.5, 21, 0, 8.5, 44, .95, .10, (.120, .175, .222)), (0, 14, 0, 2.6, 46, .75, .22, (.085, .128, .168)),
                                                    (0, 7.4, 0, .95, 34, .55, .32, (.070, .105, .140)))):
        nappe(x, y, z, ht, la, c, d, s, i + 2, (.30, .72))
    # la lune derrière lui, à gauche ; un peu de ciel de face ; la lanterne du porteur, hors champ
    pas_eau = lambda q: q.name != 'lac'
    seulement(panneau((-7.5, 16, 9), (hx, hy, 3.6), 760, (.55, .76, 1), 2.6), pas_eau)
    seulement(panneau((9, 14, 7), (hx, hy, 3.8), 260, (.60, .78, 1), 2.4), pas_eau)
    panneau((-3.5, -7, 6), (.6, 8, 2.4), 190, (.50, .68, 1), 4)
    lampe((-2.0, -.9, 1.2), 9, (1, .56, .24), .08)
    lampe((hx + .05, hy + .02, 2.75), 5, (.62, .82, 1), .12, 'vide')
    cam((.15, -6.6, 1.75), (.12, 8, 3.0), 29, (L, H))
    return dict(exposition=.75, rebonds=6), dict(bloom=.55, seuil=.62)


def heron_matin():
    from heron import Heron, APAISE
    A = ciel('matin', fond=1.05)
    f = lambda X, Y: np.interp(Y + .35 * np.sin(X * .7), [-8, -2, 1.0, 2.2, 12], [.62, .30, .03, -.22, -1.8]) + .04 * bruit2(X, Y, .8, 3) + .012 * bruit2(X, Y, 3.5, 6)
    h, X, Y, Z = rive(f, (.095, .078, .054), (.095, .135, .038))
    eau_du_lac(0, (.012, .040, .044), .09)
    semer(roseaux(col=(.165, .170, .062)), X, Y, Z, ((X < -1.5) | (X > 2.4)) * (Y > .6) * (Y < 4.5) * 1.0, 80, .55, .85, 4, .05)
    M = hameau.matieres(A)
    M['bg'] = mat('bois-gris', (.205, .170, .132), .88, bump=1, scale=10, var=.34)
    M['volet-bleu'] = mat('volet-bleu', (.070, .125, .165), .72, bump=.8, scale=14, var=.24)
    groupe(hameau.ponton, M, 1, A, loc=(1.35, .4, 3.1), rot=14)
    bpy.context.view_layer.update()
    for q in [q for q in bpy.data.objects if q.name.startswith('pieu')]:       # des pieux pleins ; celui qui cacherait ses pieds s'en va
        q.data.use_fill_caps = True
        p = q.matrix_world @ Vector(q.data.splines[0].points[0].co[:3])
        if math.hypot(p.x + .1, p.y - .9) < 1.1:
            bpy.data.objects.remove(q)
    zt = .62 + .03
    o = Heron(APAISE, (.42, 3.15, zt), -52, 1.12)
    o.repos(regard=(10, 2))
    el, az, en, c, dia = A['soleil']
    sun(el, az, en, c, dia)
    nappe(0, 26, 0, 4.5, 90, (.80, .68, .58), .55, .10, 3)
    nappe(0, 12, 0, 1.0, 50, (.86, .72, .60), .40, .22, 5)
    cam((-.35, -1.1, 1.35), (.36, 3.2, 1.12), 40, (L, H))
    d = bpy.context.scene.camera.data
    d.dof.use_dof, d.dof.focus_distance, d.dof.aperture_fstop = True, 4.35, 2.8
    return dict(exposition=.35, rebonds=6), dict(bloom=.30, seuil=.80)


# ------------------------------------------------------------------ le Métier
@contextmanager
def fleurs_closes(oui=True):
    """La nuit, les fleurs sont closes : petites, presque grises."""
    f = hameau.fleurs_de_pre
    if oui:
        hameau.fleurs_de_pre = lambda nom, col, haut=.32, graine=0, n=6, r0=.021: f(nom, tuple(.30 * (.45 * c + .55 * .35) for c in col), haut, graine, n, r0 * .55)
    try:
        yield
    finally:
        hameau.fleurs_de_pre = f


def village(n, amb, lumiere=1.0):
    """Le hameau de F24, sans ses habitants : on y pose nos bêtes et notre caméra."""
    with fleurs_closes(amb == 'nuit'):
        k = hameau.village(n, amb, vide=True)
    return k, hameau.h


def local(o_, rot, z, P):
    """Du repère d'une maison du hameau au repère du monde."""
    a = math.radians(rot)
    P = np.asarray(P, float)
    return np.stack([o_[0] + P[..., 0] * math.cos(a) - P[..., 1] * math.sin(a), o_[1] + P[..., 0] * math.sin(a) + P[..., 1] * math.cos(a), z + P[..., 2]], -1)


def metier_nuit():
    from metier import metier, drap, fils
    k, h = village(3, 'nuit')
    r = np.random.default_rng(5)
    lx, ly, rot, e = 2.3, 23.4, -40, 2.05
    zs = h(lx, ly)
    avant = set(bpy.data.objects)
    I = metier(True, haut=2.75)
    from metier import etoffe
    linceul = etoffe('linceul', (.17, .185, .20))
    v = vide('metier', (lx, ly, zs), rot, e, [o for o in bpy.data.objects if o not in avant])
    bpy.context.view_layer.update()
    W = np.array(v.matrix_world)
    m = lambda p: W[:3, :3] @ np.asarray(p) + W[:3, 3]
    # la pièce d'étoffe couvre le toit de la maison du passeur, puis pend devant la façade
    LA, HA, RA = 7.0, 2.9, 2.7
    pt = math.atan2(RA, 2.5)
    s_ = np.r_[np.linspace(-1.9, 3.75, 60), np.linspace(3.85, 5.5, 22)]          # le long de la pente ; 0 : le faîte
    x_ = np.linspace(-1.9, 3.95, 70)
    S_, X_ = np.meshgrid(s_, x_, indexing='ij')
    b1, b2 = bruit2(X_, S_, 1.1, 5), bruit2(X_, S_, 4.0, 6)
    pl = .035 * np.sin(X_ * 7 + 1.5 * np.sin(S_ * 1.3)) + .03 * b1 + .012 * b2
    pend = np.clip(S_ - 3.75, 0, None)
    y = -np.where(S_ < 0, S_ * math.cos(pt), np.minimum(S_, 3.75) * math.cos(pt)) - np.where(pend > 0, .10 + .9 * pl * (1 + pend) + .05 * pend, 0)
    z = HA + RA + .17 - np.abs(np.minimum(S_, 3.75)) * math.sin(pt) - pend + pl * (pend <= 0) - .05 * np.exp(-(S_ / .12) ** 2)
    bas = 1 + .25 * np.sin(x_ * 1.9) + .12 * np.sin(x_ * 5)
    z = np.where(pend > 0, HA + RA + .17 - 3.75 * math.sin(pt) - pend * bas[None], z)
    Q = local(hameau.A_, 36, .27, np.dstack([X_ + .05 * b1, y, z]))
    drap(Q, linceul, 'linceul', 80, I['fil'], 3, .22)
    # le lé qui relie la bête au toit
    g = [m(I['P'](q * I['la'] * .40, I['av'] - .10, -.38)) for q in (1, -1)]
    b = [local(hameau.A_, 36, .27, np.array([q, -3.75 * math.cos(pt), HA + RA + .20 - 3.75 * math.sin(pt)])) for q in (3.75, 1.2)]
    t, q = np.meshgrid(np.linspace(0, 1, 40), np.linspace(0, 1, 34), indexing='ij')
    P = (np.array(g[0]) * (1 - q[..., None]) + np.array(g[1]) * q[..., None]) * (1 - t[..., None]) + (np.array(b[0]) * (1 - q[..., None]) + np.array(b[1]) * q[..., None]) * t[..., None]
    P[..., 2] -= (3.4 + .5 * np.sin(q * 5)) * t * (1 - t) - .05 * np.sin(q * 24 + 4 * np.sin(t * 3)) * np.sin(np.pi * t)
    drap(P, linceul, 'le')
    # fils jetés sur le village
    c = [local(hameau.A_, 36, .27, np.array(p)) for p in ((1.9, .5, 6.6), (1.6, .3, 6.7), (-3.4, 0, 5.7))] + [np.array((7.0, 29.5, 5.8)), np.array((5.2, 31, 5.4)), np.array((2.0, 27.0, 2.9)), np.array((3.6, 38.6, 9))]
    A = []
    for i in range(46):
        a = [m(p) for p in (*I['genoux'], *I['bras'], I['P'](0, .1, 1.05))][r.integers(7)]
        A.append((a + r.normal(0, .10, 3), c[r.integers(len(c))] + r.normal(0, .22, 3)))
    A += [(m(I['navette']), m(I['P'](x, I['av'] - .06, .17))) for x in np.linspace(-.6, .6, 9)]
    fils(A, I['fil'], .0055, r.uniform(.1, .9, len(A)))
    n0 = m(I['navette'])
    lampe(n0 + [0, -.1, -.1], 16, (.66, .84, 1), .12, 'navette')
    P = m(I['P'](0, 0, .3)) + np.c_[r.exponential(1.1, 300) - .3, r.normal(0, .9, 300), r.normal(0, .8, 300) + .6]
    eclats(P, .022, (.34, .38, .41), 2, lueur=.05)
    importer('porteur-tient', (-1.25, 14.6, h(-1.25, 14.6)), 168)
    for i, (x, y, ht, la, d, sc_, c_) in enumerate(((9, 28.2, 9.5, 27, 1.0, .07, (.100, .148, .192)), (8, 27.4, 6.0, 24, .9, .12, (.095, .140, .182)), (4, 25.6, 2.4, 30, .6, .24, (.080, .118, .155)), (0, 17, 1.1, 26, .4, .34, (.055, .080, .105)))):
        nappe(x, y, h(0, y) - .1, ht, la, c_, d, sc_, i + 4, (.32, .74))
    proche = lambda o: not o.name.startswith(('pre', 'lac', 'nappe'))
    seulement(panneau((6.5, 31, 9), (lx, ly, 4), 900, (.55, .76, 1), 2.6), proche)
    seulement(panneau((-9, 15, 7), (lx, ly, 4), 230, (.55, .74, 1), 3), proche)
    panneau((3, 6, 6), (0, 20, 2.5), 120, (.50, .68, 1), 4)
    lampe((-.5, 13.2, h(-.5, 13.2) + 1.1), 6, (1, .56, .24), .08)
    cam((.55, 6.4, h(.5, 6.4) + 1.35), (.15, 22, 4.15), 27, (L, H))
    k['exposition'] = 1.0
    return k, dict(bloom=.55, seuil=.62)


def metier_matin():
    from metier import metier, drap, etoffe
    k, h = village(7, 'matin')
    x, y, rot = -1.75, 20.7, 30
    zs = h(x, y)
    groupe(metier, False, loc=(x, y, zs + .02), rot=rot, ech=1.02)
    # la pièce finie sèche sur une corde ; une autre attend, pliée sur le banc
    et = bpy.data.materials['etoffe']
    a, b = np.array([-.2, 24.4, h(-.2, 24.4) + 2.05]), np.array([2.6, 23.6, h(2.6, 23.6) + 2.05])
    co = bpy.data.materials['corde-m']
    for p in (a, b):
        boite((p[0], p[1], p[2] - .95), (.09, .09, 2.1), bpy.data.materials['chene2'], biseau=.01)
    tube('corde', [tuple(a + (b - a) * q - [0, 0, .20 * q * (1 - q)]) for q in np.linspace(0, 1, 12)], .009, co)
    for q0, q1, lo in ((.08, .46, 1.35), (.54, .90, 1.15)):
        T_, X_ = np.meshgrid(np.linspace(-.35, 1, 46), np.linspace(q0, q1, 40), indexing='ij')
        P = a + (b - a) * X_[..., None]
        P[..., 2] += -.20 * X_ * (1 - X_) + .012 - np.abs(T_) * lo
        n = norme(np.array([(b - a)[1], -(b - a)[0], 0]))
        P += n * (np.sign(T_) * .02 + .05 * np.abs(T_) * np.sin(X_ * 60) + .10 * T_ * np.sin(X_ * 9))[..., None]
        drap(P, et, 'seche', 40, bpy.data.materials['fil'], 7)
    cam((1.15, 14.2, h(1.15, 14.2) + 1.66), (-1.35, 21.6, 1.50), 34, (L, H))
    k['exposition'] = .55
    return k, dict(bloom=.30, seuil=.80)


# ------------------------------------------------------------------ le Vieux Chemin
def chemin_nuit(menace=False):
    from chemin import ruban, poteau
    ciel('nuit', fond=1.15, appoint=1.9)
    f = lambda X, Y: .10 * bruit2(X, Y, .45, 3) + .03 * bruit2(X, Y, 2.2, 6) + np.clip(Y - 12, 0, 60) * .085 - np.clip(Y - 34, 0, 60) * .12 + np.clip(np.abs(X) - 5, 0, 30) * .06 - np.clip(-3.5 - Y, 0, 9) * .2
    so = mat('alpage', (.052, .056, .036), .96, bump=1, scale=12, var=.4)
    _, X, Y, Z = terrain(f, -26, 26, -7, 42, 520, so, 'alpage')
    h = lambda a, b: float(f(np.array([[a]]), np.array([[b]]))[0, 0])
    K = [(1.5, -7), (1.35, -3), (1.5, 1.0), (2.3, 4.6), (3.7, 8.2)]
    leve = [(4.75, 11.6, 1.05), (4.1, 14.6, 3.5), (1.9, 15.6, 5.9), (-.55, 14.0, 7.15), (-1.75, 11.6, 6.85), (-2.0, 9.9, 5.9)]
    if menace:                                                               # le bout se penche sur le porteur
        leve = [(4.75, 11.4, 1.05), (4.5, 13.9, 3.6), (2.7, 14.6, 6.1), (.6, 12.6, 7.05), (-.5, 9.8, 6.55), (-1.05, 7.4, 5.2), (-1.2, 6.1, 3.95)]
    C = courbe([(x, y, h(x, y) + .02) for x, y in K] + leve, 900)
    q = np.linspace(0, 1, 900)
    la = np.interp(q, [0, .45, .75, .90, .965, 1], [.80, .82, .78, .72, .52, .16])
    sol = np.array([h(a, b) for a, b in C[:, :2]])
    C[:, 2] = np.maximum(C[:, 2], sol + .02)
    R = ruban(C, la, graine=1)
    i = 838
    Rm = Matrix(np.stack([-R['U'][i], -R['T'][i], R['N'][i]], 1)).to_4x4()
    groupe(poteau, True, 1.9).matrix_world = Matrix.Translation(Vector(C[i] + R['N'][i] * .05)) @ Rm @ Matrix.Rotation(math.radians(-14), 4, 'X')
    # l'herbe tient encore aux bords, même en l'air
    he = touffes('herbe', (.088, .098, .046), .10, .32, 26, 4, 1)
    r = np.random.default_rng(8)
    dc = np.min(np.hypot(X[..., None] - C[None, None, :430:12, 0], Y[..., None] - C[None, None, :430:12, 1]), -1)
    semer(he, X, Y, Z, np.clip((dc - .8) / .3, 0, 1) * (.3 + np.clip(bruit2(X, Y, .9, 5) + .7, 0, 2)) * np.exp(-np.clip(Y - 2, 0, 99) / 11) * (Y > -5), 17000, .6, 1.35, 1)
    j = r.integers(330, 860, 420)
    c = r.choice([-1, 1], 420)
    inst(C[j] + R['U'][j] * (c * la[j] * r.uniform(.85, 1.05, 420))[:, None] + R['N'][j] * .05, r.uniform(.6, 1.3, 420), he, .35)
    semer(cailloux('pierraille', (.125, .125, .120)), X, Y, Z, np.exp(-(dc / 1.6) ** 2) + .05, 260, .04, .22, 3, .4)
    # ce qui tombe de lui
    pi = bpy.data.materials['dalle-morte']
    for _ in range(26):
        n = r.integers(480, 860)
        p = C[n] - R['N'][n] * .3 + r.normal(0, .35, 3) - [0, 0, r.exponential(1.1)]
        if p[2] > h(p[0], p[1]):
            roche(p, tuple(r.uniform(.05, .19, 3)), pi, int(r.integers(9999)), 3, .06)
    n = r.integers(560, 899, 320)
    eclats(C[n] + R['U'][n] * r.normal(0, .5, (320, 1)) + np.c_[r.exponential(.8, 320), r.normal(0, .4, 320), r.exponential(.55, 320)], .024, (.34, .38, .41), 2, lueur=.05)
    # la lueur sort des joints, en tête
    for n, e in ((872, 7), (846, 5), (806, 3)):
        lampe(C[n] - R['N'][n] * .55, e * (1.6 if menace else 1), (.66, .84, 1), .10, 'vide')
    if menace:                                                               # sous les dalles, une clarté froide monte vers la tête et passe par les joints
        k = np.arange(430, 896)
        u = np.linspace(-1, 1, 9)
        G = C[k][:, None] + R['U'][k][:, None] * (u[None] * la[k][:, None] * .86)[..., None] + R['N'][k][:, None] * (.02 + .062 * lisse((k - 430) / 90.))[:, None, None]
        m = mat('sous-les-dalles', (.02, .03, .04), 1, var=0)
        N, K_, calc = noeud(m)
        b = N['Principled BSDF']
        b.inputs['Emission Color'].default_value = (.30, .62, 1, 1)
        at = N.new('ShaderNodeAttribute')
        at.attribute_name = 'force'
        K_.new(at.outputs['Fac'], b.inputs['Emission Strength'])
        from human import grid
        o = grid('sous-les-dalles', G, m)
        w = (lisse((k - 450) / 380.) ** 1.3)[:, None] * np.clip(.55 + .9 * bruit2(np.tile(u * 2.2, (len(k), 1)), np.tile(k[:, None] * .045, (1, 9)), 1.0, 4), .08, 1.3)
        o.data.attributes.new('force', 'FLOAT', 'POINT').data.foreach_set('value', (w * .34).ravel().astype(np.float32))
        for n in range(560, 880, 40):
            lampe(C[n] - R['N'][n] * .75, 5 * float(lisse((n - 470) / 380.)), (.55, .78, 1), .25, 'dessous')
    importer('porteur-tient', (-1.35, 2.2, h(-1.35, 2.2)), 188 if not menace else 180)
    # il pèse sur le sol : l'herbe monte devant ses bottes, et la lune, derrière, couche son ombre vers nous
    a = r.uniform(0, 1, 46)
    P = np.c_[-1.35 + r.normal(0, .30, 46), 1.62 + .34 * a, np.zeros(46)]
    P[:, 2] = [h(x, y) - .01 for x, y in P[:, :2]]
    inst(P, r.uniform(.75, 1.25, 46), he, .12)
    seulement(panneau((-3.2, 15, 8.5), (-1.35, 1.6, .6), 620, (.55, .74, 1), .5, 'lune-porteur'), lambda o: not o.name.startswith('nappe'))
    ce = collection_cachee('sapins-proches', [conifere(12, 40 + i, (.040, .064, .034), .06, .8, .22, .28) for i in range(2)])
    P = [(-11, 20, 1.0), (-14, 24, 1.2), (-9.5, 27, .9), (12.5, 19, 1.1), (15, 24, 1.25), (10.6, 27, .95), (-17, 19, 1.1), (18, 21, 1.1)]
    inst(np.array([(x, y, h(x, y) - .1) for x, y, _ in P]), np.array([p[2] for p in P]), ce, .015)
    for i, (x, y, z, ht, w, d, s_, c_) in enumerate(((0, 30, .6, 10, 66, 1.0, .07, (.105, .155, .200)), (1, 16.3, .3, 5.6, 40, .80, .12, (.105, .152, .195)), (0, 10, 0, 1.5, 34, .40, .26, (.065, .098, .130)))):
        nappe(x, y, z, ht, w, c_, d, s_, i + 7, (.30, .72))
    vu = lambda o: not o.name.startswith(('alpage', 'nappe'))
    seulement(panneau((-9, 21, 11), (1.5, 13, 4.5), 1500, (.55, .76, 1), 3), vu)
    seulement(panneau((11, 17, 8), (1.5, 13, 4.5), 420, (.60, .78, 1), 2.6), vu)
    panneau((-4, -7, 6), (.6, 9, 3.2), 260, (.50, .68, 1), 4)
    lampe((-2.0, .7, 1.2), 9, (1, .56, .24), .08)
    brume(['alpage', 'herbe'], AMB['nuit']['brume'], 60, -4, 26)
    brume(['aiguilles*', 'ecorce-sapin'], AMB['nuit']['brume'], 210, -4, 26)
    cam((.05, -6.4, h(0, -6.4) + 1.75), (.35, 9, 3.55), 27, (L, H))
    return dict(exposition=.8, rebonds=6), dict(bloom=.55, seuil=.62)


def chemin_menace():
    return chemin_nuit(True)


def chemin_matin():
    from chemin import ruban, poteau
    from human import lantern
    k, h = village(7, 'matin')
    K = courbe([(3.4, 1.5, 0), (2.3, 5.5, 0), (1.1, 10, 0), (-.3, 14.5, 0), (-.75, 19, 0), (-.1, 24.2, 0)], 520)
    K[:, 2] = [h(a, b) + .02 for a, b in K[:, :2]]
    ruban(K, np.full(520, .72), False, 2, racines=False, epais=.12)
    groupe(poteau, False, 2.05).matrix_world = Matrix.Translation(Vector((-1.0, 9.6, h(-1.0, 9.6)))) @ Matrix.Rotation(math.radians(-24), 4, 'Z')
    b = bpy.data.materials['poteau']
    r = np.random.default_rng(3)
    for i, n in enumerate((178, 252, 326, 404, 476)):
        for s in (-1, 1) if i % 2 else (1,) if i % 4 else (-1,):
            t = norme(K[n + 5] - K[n - 5])
            p = K[n] + np.array([t[1], -t[0], 0]) * 1.12 * s
            boite((p[0], p[1], p[2] + .50), (.07, .07, 1.15), b, biseau=.008)
            boite((p[0], p[1] - .13, p[2] + 1.05), (.045, .30, .045), b, biseau=.006)
            lantern((p[0], p[1] - .24, p[2] + 1.04), 1.35)
    importer('porteur-tient', (-.62, 17.6, h(-.62, 17.6) + .05), 184)
    cam((.75, 3.4, h(.75, 3.4) + 1.80), (-.45, 17, 1.25), 30, (L, H))
    k['exposition'] = .60
    return k, dict(bloom=.34, seuil=.78)


SCENES = {k.replace('_', '-'): v for k, v in list(globals().items()) if k.endswith(('_nuit', '_matin', '_menace'))}


def produire(nom, ech=1.0, spp=90, zone=None):
    t = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    k, fin = SCENES[nom]()
    sc = reglages_rendu(int(L * ech), int(H * ech), spp, **k)
    sc.cycles.transparent_max_bounces = 24
    if zone:
        sc.render.use_border = sc.render.use_crop_to_border = True
        sc.render.border_min_x, sc.render.border_max_x, sc.render.border_min_y, sc.render.border_max_y = zone[0], zone[2], 1 - zone[3], 1 - zone[1]
    print('scène', round(time.time() - t, 1), 's', flush=True)
    p = rendre(travail(f'gj-{nom}{"-essai" if ech < 1 or zone else ""}.png'))
    finir(p, **fin).save(p[:-4] + '-fini.png')


if __name__ == '__main__':
    a = sys.argv[1:]
    v = lambda k, d: a[a.index(k) + 1] if k in a else d
    ess = '--essai' in a
    z = v('--zone', None)
    for n in [x for x in a if x in SCENES]:
        produire(n, float(v('--ech', .45 if ess else 1)), int(v('--spp', 24 if ess else 90)), tuple(map(float, z.split(','))) if z else None)
