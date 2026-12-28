"""Isaure, la seule restée au village : assise près du feu, elle le tisonne, lève la tête et salue. Boucle de 4,5 s.

La cape et la capuche sont simulées une fois, puis tous les maillages suivent le squelette image par image.
usage : isaure.py essai | fond | images [debut fin] | compose
"""
from decor import *
from scene import cam
from human import tube, cyl, grid
from habitants import Habitant, poing, cheveux_courts
from personnages import CAPES
from human import mesh
from plumes import Peau, faces_grille, tuyau, norme
from scipy.spatial import cKDTree

IPS, N = 24, 108
X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
BRAISE = np.array([-.42, -.86, .10])                                         # le pied du feu, chez elle (elle regarde vers -Y)
TRONC = .215


def rampe(t, a, b):
    q = np.clip((t - a) / (b - a), 0, 1)
    return float(q * q * q * (q * (6 * q - 15) + 10))


def geste(t):
    """t de 0 à 1 : (os, cinématique inverse, absolus, bout du bâton)."""
    leve = rampe(t, .30, .43) - rampe(t, .82, .97)                             # la tête d'abord
    salue = rampe(t, .40, .54) - rampe(t, .78, .93)                            # la main ensuite
    onde = math.sin(math.tau * (t - .53) / .125) * (rampe(t, .50, .56) - rampe(t, .74, .80))
    pique = math.sin(math.tau * t / .15) * (1 - rampe(t, .24, .32) + rampe(t, .90, 1.0) * 0) * rampe(t, .0, .03) * (1 - rampe(t, .27, .30))
    souffle = math.sin(math.tau * 2 * t)
    m = lambda a, b, q=leve: a + (b - a) * q
    rot = {'spine_01': [(X, m(13, 7))], 'spine_02': [(X, m(10, 4) + .5 * souffle)], 'spine_03': [(X, m(8, 1) - .6 * souffle), (Z, m(-5, 3))],
           'neck_01': [(X, m(5, -3)), (Z, m(-8, 4))], 'head': [(X, m(14, -5)), (Z, m(-16, 8)), (Y, m(2, -5) + 1.5 * onde * salue)]}
    poing(rot, 'r')
    poing(rot, 'l', m(.55, .10, salue))
    rot['lowerarm_l'] = [(Y, 0)]
    md = np.array([-.17, -.43, .66]) + np.array([-.035, -.075, -.030]) * pique + np.array([.02, .03, .015]) * leve
    mg0, mg1 = np.array([.15, -.40, .625]), np.array([.36 + .055 * onde, -.36, 1.205 - .008 * abs(onde)])
    mg = mg0 + (mg1 - mg0) * salue + np.array([.10, -.10, 0]) * math.sin(math.pi * salue) * .6
    ik = {'jambe_r': ((-.17, -.44, .078), (-.15, -1, .9)), 'jambe_l': ((.18, -.36, .078), (.15, -1, .9)),
          'bras_r': (tuple(md), (-1, .3, -.3)), 'bras_l': (tuple(mg), (1, .3 - .1 * salue, -.5 - .4 * salue))}
    monde = {'foot_r': [(Z, 0)], 'foot_l': [(Z, 0)]}
    return rot, ik, monde, salue, onde, BRAISE + np.array([-.02, -.05, .02]) * pique + np.array([0, .02, .03]) * leve


def meches(p, col=(.040, .022, .013), n=11000):
    """Cheveux bruns, raie au milieu, qui tombent de chaque côté du visage."""
    from personnages import cuir_chevelu, semis, poils
    r = np.random.default_rng(3)
    F = cuir_chevelu(p)
    m = mat('cheveux', col, .50, var=.25)
    mesh('calotte', p.Q + p.NQ * .005, F, m, sub=1)
    P, N = semis(p.Q, F, n, r)
    hx, hy, top = p.tete()
    x = P[:, 0] - hx
    dev = np.clip((hy - .02 - P[:, 1]) / .06, 0, 1)                            # 1 au-dessus du front
    c = np.sign(x) * np.clip(np.abs(x) / .02, .5, 1)
    d1 = np.c_[c * (.45 + 1.5 * dev), .25 + .75 * dev, -.35 + .10 * dev] + N * .25 + r.normal(0, .06, (n, 3))
    d2 = np.c_[c * .10, .10 + 0 * x, -1.0 + 0 * x] + r.normal(0, .08, (n, 3))
    l = .085 * r.uniform(.7, 1.3, n)[:, None]
    t = np.linspace(0, 1, 6)
    L = np.stack([P + N * .003 + norme(d1) * l * (q - .5 * q * q) + d2 * l * .75 * q * q for q in t], 1)
    return poils('ch', L, m, .0008)


def visage(cibles):
    """Une expression qui accueille : sourcils levés à l'intérieur, paupières ouvertes, coins de la bouche qui montent."""
    u = 'expression/units/caucasian/'
    return cibles + [(u + k, w) for k, w in (('eyebrows-left-inner-up', .55), ('eyebrows-right-inner-up', .55), ('eyebrows-left-up', .35), ('eyebrows-right-up', .35),
                                             ('eye-left-opened-up', .45), ('eye-right-opened-up', .45), ('mouth-corner-puller', .55), ('mouth-elevation', .15))]


def yeux(p, regard=(.10, -1, .02)):
    """Le corps MakeHuman n'a que des orbites : deux globes, un iris brun, des cils et des sourcils."""
    g_ = norme(np.array(regard, float))
    m = mat('oeil', (.4, .4, .4), .18, var=0)
    N, K = m.node_tree.nodes, m.node_tree.links
    at = N.new('ShaderNodeAttribute')
    at.attribute_name = 'teinte'
    K.new(at.outputs['Color'], N['Principled BSDF'].inputs['Base Color'])
    n1, n2 = 64, 48
    noir = mat('cils', (.022, .014, .010), .6, var=0)
    r = np.random.default_rng(7)
    brins = []
    for c in 'lr':
        E = p.Q[list(p.grp[f'helper-{c}-eye'])]
        o_ = (E.min(0) + E.max(0)) / 2
        ray = np.percentile(np.linalg.norm(E - o_, axis=1), 90)
        a, b = np.meshgrid(np.linspace(0, PI2, n1), np.linspace(0, 1, n2) ** 1.6 * math.pi)  # plus de points près de l'iris
        u = norme(np.cross(g_, [0, 0, 1.]))
        v = np.cross(u, g_)
        D_ = g_ * np.cos(b)[..., None] + (u * np.cos(a)[..., None] + v * np.sin(a)[..., None]) * np.sin(b)[..., None]
        P = o_ + D_ * ray * (1 + .035 * np.exp(-(b / .42) ** 4))[..., None]
        q = np.degrees(b)
        s_ = lambda x, y: np.clip((q - x) / (y - x), 0, 1)[..., None]
        iris = np.array([.105, .050, .020]) * (.75 + .5 * np.abs(np.sin(a * 13)))[..., None]
        C = np.array([.003, .003, .003]) * (1 - s_(10, 12)) + iris * s_(10, 12)
        C = C * (1 - s_(24, 27)) + np.array([.030, .018, .012]) * (s_(24, 27) - s_(27, 31)) + np.array([.33, .29, .25]) * s_(27, 31)
        e = grid('oeil', P, m)
        e.data.color_attributes.new('teinte', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', np.c_[C.reshape(-1, 3), np.ones(n1 * n2)].astype(np.float32).ravel())
        # les cils du haut, brin par brin, et le sourcil au-dessus de l'orbite
        sg = 1 if o_[0] > 0 else -1
        dv = p.Q[p.bod]
        dv = dv[(np.linalg.norm(dv - o_, axis=1) < .05) & (dv[:, 1] < o_[1])]                # la face de l'orbite, vue de devant
        co, L_ = cKDTree(dv[:, [0, 2]]), []
        for t in np.linspace(-1, 1, 260):
            x = o_[0] + sg * (t * .0215 + .002)
            z = o_[2] + .0165 + .0040 * (1 - (t - .15) ** 2) + r.normal(0, .0011)
            d_, i = co.query((x, z), 4)
            w_ = 1 / (d_ + 1e-4)
            z0 = np.array([x, (dv[i, 1] * w_).sum() / w_.sum() - .0012, z])
            L_.append(np.stack([z0 + np.array([sg * .0075 * k, -.0010 * math.sin(k * 3), .0022 * k * (1 - t)]) for k in np.linspace(0, 1, 5)]))
        brins.append(np.array(L_))
    from personnages import poils
    return poils('sourcils', np.concatenate(brins), noir, .00042)


class Isaure:
    def arrondir_capuche(s, p):
        """Le bord de la capuche garde deux pointes de la simulation : on lisse le haut, sans toucher au bas."""
        me = p.ho.data
        V = np.zeros(len(me.vertices) * 3)
        me.vertices.foreach_get('co', V)
        V = V.reshape(-1, 3)
        E = np.zeros(len(me.edges) * 2, int)
        me.edges.foreach_get('vertices', E)
        E = E.reshape(-1, 2)
        E = np.r_[E, E[:, ::-1]]
        n = np.maximum(np.bincount(E[:, 0], minlength=len(V)), 1)[:, None]
        w = np.clip((V[:, 2] - (p.top - .16)) / .09, 0, 1)[:, None]
        for _ in range(60):
            V += w * .5 * (np.stack([np.bincount(E[:, 0], V[E[:, 1], i], len(V)) for i in range(3)], 1) / n - V)
        c, r = np.array([p.hx, p.hy + .012, p.top - .118]), np.array([.102, .124, .146])       # le crâne et les cheveux ne percent pas
        e = (V - c) / r
        q = np.linalg.norm(e, axis=1, keepdims=True)
        V = np.where((q < 1) & (w > 0), c + e / np.maximum(q, 1e-6) * r, V)
        me.vertices.foreach_set('co', V.astype(np.float32).ravel())
        me.update()

    def __init__(s, loc=(0, 0, 0), rot=0):
        from decors import vide
        avant = set(bpy.data.objects)
        import habitants
        charge = habitants.human.load
        habitants.human.load = lambda c: charge(visage(c))
        p = s.p = Habitant('female', .12, teint=(.62, .38, 0), peau=(.33, .175, .105))
        habitants.human.load = charge
        s.dec = (0, .02, .505 - p.R.head['pelvis'][2])
        s._pose(None)
        p.habiller(pantalon=(.060, .050, .040), chemise=(.36, .315, .24)).gilet((.050, .037, .027)).ceinture()
        m = mat('obs', (.1, .1, .1))
        sol = grid('obs', np.array([[(x, y, .0) for x in np.linspace(-1.6, 1.6, 30)] for y in np.linspace(-1.6, 1.6, 30)]), m)
        tr = cyl('obs', (0, .04, .20), TRONC, 1.7, m, seg=40, bev=0)
        tr.rotation_euler = (0, math.radians(90), 0)
        CAPES['garance'] = (.120, .019, .014)                                  # près du feu, un rouge plus clair tournerait au corail
        p.cape('garance', bas=.02, ouverture=140, obstacles=[sol, tr], graine=4, images=50, terre=(-.02, .42), ampleur=.96)
        for o in (sol, tr):
            bpy.data.objects.remove(o)
        s.arrondir_capuche(p)
        ch = meches(p)
        so = yeux(p)
        # liaison : chaque maillage garde ses points de départ et les os qui les portent
        s.M0 = np.array([np.array(p.R.M[k]) for k in p.R.names])
        s.I0 = np.linalg.inv(s.M0)
        nom = p.R.names
        utiles = np.array([i for i in range(len(p.V)) if p.R.W[i].sum() > .5])
        bras = np.array([k.split('_')[0] in ('lowerarm', 'hand', 'index', 'middle', 'ring', 'pinky', 'thumb') for k in nom])
        jambe = np.array([k.split('_')[0] in ('thigh', 'calf', 'foot', 'ball') for k in nom])
        pb, pj = p.R.W @ bras, p.R.W @ jambe
        sans = lambda m_: (lambda q: (cKDTree(p.Q[q]), q))(utiles[m_[utiles] < .3])
        arbres = dict(tout=sans(0 * pb), bas=sans(pb), haut=sans(pj))
        tete, cou, haut = (nom.index(k) for k in ('head', 'neck_01', 'spine_03'))
        s.lies = []
        for o in [o for o in bpy.data.objects if o not in avant and o.type == 'MESH']:
            n = len(o.data.vertices)
            V = np.zeros(n * 3, np.float32)
            o.data.vertices.foreach_get('co', V)
            V = V.reshape(-1, 3).astype(float)
            if n < 4 or np.any(np.abs(np.array(o.matrix_world) - np.eye(4)) > 1e-5):
                continue
            etoffe = o.name.startswith(('cape', 'capuche'))
            arbre, ut = arbres['bas' if etoffe or o.name.startswith(('pantalon', 'pied', 'semelle', 'tige', 'sangle', 'ceinture')) else 'haut' if o.name.startswith(('chemise', 'gilet')) else 'tout']
            d, j = arbre.query(V, 60 if etoffe else 3)
            w = np.exp(-(d - d[:, :1]) / (.05 if etoffe else .004))
            W = np.einsum('vk,vkj->vj', w / w.sum(1, keepdims=True), p.R.W[ut][j])
            if o.name.startswith('oeil'):
                W = np.zeros_like(W)
                W[:, tete] = 1
            if o.name.startswith('capuche'):
                z = np.clip((V[:, 2] - (p.os('neck_01')[2] + .00)) / .10, 0, 1)[:, None]
                T = np.zeros_like(W)
                T[:, tete] = 1
                W = W * (1 - z) + T * z
            if any(m_ and m_.name.startswith('peau') for m_ in o.data.materials):      # la peau des cuisses, sous le pantalon, ne doit jamais percer
                import bmesh
                cache = W[:, [k.split('_')[0] in ('thigh', 'calf', 'pelvis', 'spine') for k in nom]].sum(1) > .55
                bm = bmesh.new()
                bm.from_mesh(o.data)
                bm.verts.ensure_lookup_table()
                bmesh.ops.delete(bm, geom=[bm.verts[i] for i in np.where(cache)[0]], context='VERTS')
                bm.to_mesh(o.data)
                bm.free()
                V, W = V[~cache], W[~cache]
            s.lies.append((o, V, W / np.maximum(W.sum(1, keepdims=True), 1e-9)))
        s.ch, s.so, s.tete = ch, so, tete
        t = np.zeros((14 * 10, 3))
        s.baton = Peau('tisonnier', t, faces_grille(14, 10, True), mat('tisonnier', (.105, .072, .046), .9, bump=1, scale=30, var=.35))
        s.objets = [o for o in bpy.data.objects if o not in avant]
        s.e = vide('isaure', loc, rot, 1, s.objets)
        s.poser(0)

    def _pose(s, t):
        # t = None : la pose de coupe, tête droite, mains sur les genoux ; la capuche s'y forme bien ronde
        rot, ik, monde, salue, onde, s.bout = geste(.0 if t is None else t)
        if t is None:
            rot.update(neck_01=[(X, 0)], head=[(X, 0)], spine_01=[(X, 10)], spine_02=[(X, 6)], spine_03=[(X, 4)])
        s.p.poser(rot, ik, monde, s.dec)
        if salue > 0:
            # la main levée montre sa paume : on part de l'orientation naturelle et on glisse vers celle du salut
            R_, V_ = s.p.R, s.p.V
            O = Vector(R_.head['hand_l'])
            d0 = (Vector(R_.head['middle_01_l']) - O).normalized()
            t0 = Vector(R_.head['index_01_l']) - Vector(R_.head['pinky_01_l'])
            t0 = (t0 - d0 * t0.dot(d0)).normalized()
            a_ = math.radians(16 * onde + 4)
            d1 = Vector((math.sin(a_), -.10, math.cos(a_))).normalized()
            t1 = Vector((-1, -.12, 0))                                        # l'index du côté de la tête : la paume regarde devant
            t1 = (t1 - d1 * t1.dot(d1)).normalized()
            B = lambda d_, u_: Matrix((d_, u_, d_.cross(u_))).transposed()
            but = (B(d1, t1) @ B(d0, t0).inverted()).to_quaternion()
            q = R_.M['hand_l'].to_quaternion().slerp(but, salue)
            ax, an = q.to_axis_angle()
            s.p.poser(rot, ik, dict(monde, hand_l=[(tuple(ax), math.degrees(an))]), s.dec)

    def poser(s, t):
        s._pose(t)
        M = np.array([np.array(s.p.R.M[k]) for k in s.p.R.names]) @ s.I0
        for o, V, W in s.lies:
            A = np.einsum('vj,jab->vab', W, M)
            Q = np.einsum('vab,vb->va', A, np.c_[V, np.ones(len(V))])[:, :3]
            o.data.vertices.foreach_set('co', Q.astype(np.float32).ravel())
            o.data.update()
        s.ch.matrix_local = s.so.matrix_local = Matrix(M[s.tete])
        h = s.p.main('r') + np.array([0, .0, -.012])
        d = s.bout - h
        L = np.linalg.norm(d)
        d /= L
        q = np.linspace(-.26, L, 14)[:, None]
        C = h + d * q + np.array([0, 0, .012]) * np.sin(q * 5)
        s.baton.poser(tuyau(C, np.interp(q[:, 0], [-.26, L], [.0135, .008]) * (1 + .12 * np.sin(q[:, 0] * 31)), 10))
        return s


L, H = 864, 1080
D = os.path.join(TRAVAIL, 'anime-isaure')
FEU = (.15, 26.2)
CADRE = (.04, .20, .90, .93)                                                  # la part de l'image où quelque chose bouge


def vie(t):
    """La force du feu : elle respire et revient à elle-même."""
    s = lambda k, p: math.sin(math.tau * (k * t + p))
    return 1 + .085 * s(5, .1) + .07 * s(8, .4) + .055 * s(13, .7) + .04 * s(21, .2)


def lieu(pres=False):
    """Le village en ruine de F24, de nuit, son feu, un tronc, et Isaure. pres : seulement ce qui peut la cacher, à la même place."""
    import hameau
    from decors import feu
    hameau.bivouac = lambda M: None                                          # le même feu, déplacé sur la place, devant les ruines et le lac
    semer_, h = hameau.semer, hameau.h

    def semer(c, X, Y, Z, dens, *a, **k):                                    # l'herbe est foulée autour du feu et vers nous
        d = np.minimum(np.hypot(X - FEU[0] - .3, Y - FEU[1] - .3) / 1.75, np.hypot((X - .9) / 1.1, np.clip(Y - FEU[1], 0, 9) + np.clip(18 - Y, 0, 9)) / 1.0)
        if pres:                                                             # le tirage ne change pas : chaque touffe reste où elle est
            g = (np.hypot(X - FEU[0] - .4, Y - FEU[1] + .6) < 2.9) * 1.0
            k['garde'] = g if k.get('garde') is None else k['garde'] * g
        return semer_(c, X, Y, Z, dens * np.clip((d - .8) / .5, .03, 1), *a, **k)
    hameau.semer = semer
    k = hameau.village(1, 'nuit', vide=True)
    hameau.semer = semer_
    groupe(feu, .80, 11, loc=(*FEU, h(*FEU)))
    r = math.radians(14)
    b = np.array([BRAISE[0] * math.cos(r) - BRAISE[1] * math.sin(r), BRAISE[0] * math.sin(r) + BRAISE[1] * math.cos(r)])
    x, y = FEU[0] - b[0], FEU[1] - b[1]
    z = h(x, y)
    o = Isaure((x, y, z), 14)
    tr = cyl('tronc', (x, y + .04, z + .17), TRONC, 1.75, mat('ecorce-tronc', (.115, .080, .054), .95, bump=1, scale=14, var=.45), seg=60)
    tr.rotation_euler = (0, math.radians(90), math.radians(14))
    for q in (-1, 1):                                                        # les bouts sciés
        c = cyl('bout', (x + q * .878 * math.cos(r), y + .04 + q * .878 * math.sin(r), z + .17), TRONC * .93, .006, mat('aubier', (.34, .235, .13), .9, bump=.8, scale=20, var=.3), seg=50)
        c.rotation_euler = tr.rotation_euler
    for i, (x_, y_, ht, la, d, sc_, c_) in enumerate(((0, 43.5, 5.0, 50, .9, .10, (.070, .108, .142)), (2, 35, 2.0, 40, .6, .20, (.060, .092, .122)))):
        nappe(x_, y_, h(0, y_) - .2, ht, la, c_, d, sc_, i + 3, (.32, .74))
    fl = [q for q in bpy.data.objects if q.data and q.type == 'MESH' and any(m and m.name.startswith('flamme-feu') for m in q.data.materials)]
    for q in fl:
        for n in q.data.materials[0].node_tree.nodes:                            # détourée, la flamme garde sa couleur si elle éclaire moins fort
            if n.type == 'EMISSION':
                n.inputs[1].default_value = .80
            if n.type == 'VALTORGB' and n.color_ramp.elements[0].color[0] > .9 and n.color_ramp.elements[0].color[2] < .5:
                for e, c in zip(n.color_ramp.elements, ((1, .47, .045), (1, .27, .012), (.85, .075, .002))):
                    e.color = (*c, 1)
    la = [q for q in bpy.data.objects if q.type == 'LIGHT' and q.name.startswith('feu')]
    # la lune la détoure par derrière, le feu fait le reste
    p = panneau((x + 2.4, y + 2.6, z + 3.0), (x, y, z + .9), 110, (.55, .76, 1), 1.4)
    seulement(p, lambda q: q in o.objets)
    seulement(panneau((-9, 30, 12), (1, 44, 1), 1500, (.55, .76, 1), 5), lambda q: q not in o.objets and not q.name.startswith(('nappe', 'pre', 'lac')))
    cam((1.55, y - 4.75, h(1.55, y - 4.75) + 1.40), (x - .26, y, z + .84), 40, (L, H))
    k['exposition'] = .85
    return k, o, fl, la


def flammes(fl, base, t):
    for i, (q, V) in enumerate(zip(fl, base)):
        z = np.clip(V[:, 2] / V[:, 2].max(), 0, 1)
        n, p = 6 + i % 4, i * .37
        W = V.copy()
        W[:, 2] *= 1 + .16 * math.sin(math.tau * (n * t + p)) + .09 * math.sin(math.tau * ((n + 5) * t + 2 * p))
        a = V[:, 2].max() * .16
        W[:, 0] += a * z ** 1.3 * np.sin(5.2 * z - math.tau * (n * t + p))
        W[:, 1] += a * .7 * z ** 1.3 * np.sin(4.4 * z - math.tau * ((n + 1) * t + p + .3))
        q.data.vertices.foreach_set('co', W.astype(np.float32).ravel())
        q.data.update()


def points(q):
    V = np.zeros(len(q.data.vertices) * 3)
    q.data.vertices.foreach_get('co', V)
    return V.reshape(-1, 3)


def fond(ech=100, spp=110):
    k, o, fl, la = lieu()
    for q in [*fl, *o.objets]:
        q.visible_camera = False                                             # leur ombre et leur lueur restent
    sc = reglages_rendu(L, H, spp, **k)
    sc.render.resolution_percentage = ech
    rendre(os.path.join(D, 'fond.png'))


def images(a=0, b=N, spp=40, pas=1):
    k, o, fl, la = lieu(True)
    garde = {q.name for q in [*fl, *o.objets]}
    for q in bpy.data.objects:                                               # les maisons et les arbres lointains ne la cachent jamais
        if q.type == 'MESH' and q.name not in garde and q.name not in ('pre',) and not q.instance_type != 'NONE':
            c = np.array([q.matrix_world @ Vector(v) for v in q.bound_box])
            d = np.maximum(np.maximum(c.min(0)[:2] - FEU, np.array(FEU) - c.max(0)[:2]), 0)
            if np.hypot(*d) > 3.4 and c.min(0)[2] > -100:
                q.hide_render = True
    for q in bpy.data.objects:
        if q.type in ('MESH', 'CURVE', 'CURVES') and q.name not in garde:
            q.is_holdout = True
    base = [points(q) for q in fl]
    e = [q.data.energy for q in la]
    k['rebonds'] = 3                                                          # des bonds en plus ne changent rien à un personnage au feu
    k.pop('transparent', 0)
    sc = reglages_rendu(L, H, spp, transparent=True, **k)
    sc.render.use_persistent_data = True
    sc.render.use_border = True
    sc.render.border_min_x, sc.render.border_max_x, sc.render.border_min_y, sc.render.border_max_y = CADRE[0], CADRE[2], 1 - CADRE[3], 1 - CADRE[1]
    for i in range(a, b, pas):
        t0 = time.time()
        t = i / N
        o.poser(t)
        flammes(fl, base, t)
        for q, w in zip(la, e):
            q.data.energy = w * vie(t)
        rendre(os.path.join(D, f'i-{i:03}.png'))
        print('image', i, round(time.time() - t0, 1), 's', flush=True)


def compose(debut=0, fin=N, pas=1):
    from PIL import Image
    from hameau import finir
    lin = lambda a: np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4)
    srgb = lambda a: np.where(a <= .0031308, a * 12.92, 1.055 * np.clip(a, 0, None) ** (1 / 2.4) - .055)
    F = lin(np.asarray(Image.open(os.path.join(D, 'fond.png')).convert('RGB')) / 255.)
    # les étincelles figées dans le décor s'en vont : les nôtres montent
    from scipy.ndimage import median_filter, maximum_filter
    md = np.stack([median_filter(F[..., c], 11) for c in range(3)], -1)
    pt = maximum_filter(((F[..., 0] - md[..., 0]) > .06) & (F[..., 0] > F[..., 2] * 1.5), 5)
    pt[int(.70 * H):] = False
    pt[:int(.40 * H)] = False
    F = np.where(pt[..., None], md, F)
    chaud = np.clip((F[..., 0] - F[..., 2]) / np.maximum(F[..., 0], 1e-4), 0, 1)[..., None]
    os.makedirs(os.path.join(D, 'f'), exist_ok=True)
    r = np.random.default_rng(8)
    E = [(r.uniform(-1, 1), r.random(), r.integers(1, 3), r.uniform(.5, 1), r.uniform(0, 6.28)) for _ in range(22)]
    Y_, X_ = np.mgrid[0:H, 0:L]
    x0, y0 = pied_du_feu()
    for i in range(debut, fin, pas):
        t = i / N
        b = np.asarray(Image.open(os.path.join(D, f'i-{i:03}.png')).convert('RGBA')) / 255.
        A = F * (1 + (vie(t) - 1) * 1.25 * chaud)
        A = A * (1 - b[..., 3:]) + lin(b[..., :3]) * b[..., 3:]
        for x, p, n, v, f in E:                                              # étincelles : elles montent, dérivent et meurent
            q = (t * n + p) % 1
            px, py = x0 + x * 16 + 46 * q * math.sin(3 * q + f) + 30 * q * x, y0 - 40 - 430 * v * q ** .9
            d = ((X_ - px) / 1.25) ** 2 + ((Y_ - py) / 1.7) ** 2
            A = A + (np.exp(-d) * 1.5 * (1 - q) ** 1.5 * min(1, q * 8))[..., None] * np.array([1, .42, .10])
        q = os.path.join(D, 'f', f'{i:03}.png')
        Image.fromarray((np.clip(srgb(np.clip(A, 0, 1)), 0, 1) * 255 + .5).astype(np.uint8)).save(q)
        finir(q, bloom=.42 * vie(t), seuil=.66).save(q)
    print('composé', N, flush=True)


def pied_du_feu():
    """Où est le feu dans l'image, en pixels."""
    f = os.path.join(D, 'feu.txt')
    return [float(q) for q in open(f).read().split()]


if __name__ == '__main__':
    a = sys.argv[1:]
    os.makedirs(D, exist_ok=True)
    t0 = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    if a[0] == 'essai':
        from commun_essai import planche
        o = Isaure()
        tr = cyl('tronc', (0, .04, .20), TRONC, 1.7, mat('tronc', (.12, .085, .06), .9), seg=40)
        tr.rotation_euler = (0, math.radians(90), 0)
        bpy.ops.mesh.primitive_plane_add(size=8)
        n = int(a[1]) if len(a) > 1 else 8
        planche(lambda i: o.poser(i / n), n, (.55, -3.6, 1.15), (.0, -.1, .62), 46, (380, 400), 'gj-isaure', colonnes=4)
    else:
        dict(fond=fond, images=images, compose=compose)[a[0]](*map(int, a[1:]))
        if a[0] == 'fond':
            import hameau
            from bpy_extras.object_utils import world_to_camera_view
            sc = bpy.context.scene
            q = world_to_camera_view(sc, sc.camera, Vector((*FEU, hameau.h(*FEU) + .1)))
            open(os.path.join(D, 'feu.txt'), 'w').write(f'{q.x * L} {(1 - q.y) * H}')
    print(a[0], round(time.time() - t0, 1), 's', flush=True)
