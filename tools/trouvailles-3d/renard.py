"""Le compagnon : un renard, du renardeau au grand renard d'hiver.

usage : renard.py age pose [--essai] …   voir main()
"""
import argparse

from formes import *
from membres import griffes, patte, queue
import amis
import gestes

# teintes du pelage (valeurs linéaires)
ROUX = dict(queue=(.36, .078, .014), roux=(.47, .108, .017), dos=(.33, .054, .007), flanc=(.42, .084, .011), clair=(.80, .72, .60), noir=(.016, .013, .012), brun=(.13, .055, .020),
            gris=(.26, .22, .18), larme=(.085, .040, .020))

# Une tête : tout est dans le repère du crâne, museau vers -Y, yeux à la hauteur 0.
AGES = {
    # six semaines : tout en rondeurs, laine brune, museau court, grands yeux
    'renardeau': dict(ech=.55, museau=.037, bout=.0092, crane=(.0400, .0420, .0385), front=.0285, joue=.98, oeil=.0137, ecart=.0245, oreille=(.066, .0300), ouv=1.10, bride=.06, pup=1.42,
                      iris=(.092, .040, .014), poil=.72, tete=1.68, corps=1.0, pelage=1.12, queue=.80, duvet=1),
    # quatre mois : tout en pattes et en oreilles
    'jeune': dict(ech=.78, buste=.84, museau=.055, bout=.0094, crane=(.0355, .0440, .0335), front=.0245, joue=.96, oeil=.0118, ecart=.0238, oreille=(.082, .0310), ouv=.98, pup=1.18,
                  iris=(.26, .115, .022), poil=1.0, tete=1.24, corps=.88, pelage=.76, queue=.78, haut=1.10),
    'adulte': dict(ech=1.0, museau=.062, bout=.0100, crane=(.0360, .0460, .0335), front=.0240, joue=1.04, oeil=.0106, ecart=.0240, oreille=(.074, .0300), ouv=.94, pup=1.10,
                   iris=(.31, .105, .013), poil=1.10, tete=1.14, corps=1.0, pelage=1.0, queue=1.0),
    # le grand manteau d'hiver : collerette, queue immense
    'hiver': dict(ech=1.10, museau=.062, bout=.0100, crane=(.0365, .0465, .0340), front=.0245, joue=1.12, oeil=.0106, ecart=.0240, oreille=(.068, .0300), ouv=.92, pup=1.10,
                  iris=(.33, .110, .012), poil=1.45, tete=1.24, corps=1.13, pelage=1.45, queue=1.34),
}
LAINE = dict(ROUX, queue=(.190, .066, .020), roux=(.300, .086, .018), dos=(.120, .038, .010), flanc=(.150, .046, .011), clair=(.50, .39, .28), noir=(.026, .019, .015), larme=(.05, .028, .018))
VERT = dict(ROUX, queue=(.34, .082, .017), roux=(.45, .108, .018), dos=(.31, .064, .011), flanc=(.41, .100, .018))
TEINTES = dict(renardeau=LAINE, jeune=VERT, adulte=ROUX, hiver=ROUX)


def tete(a):
    """les formes de la tête, dans son repère"""
    f = Champ()
    m = a['museau']
    y0 = -.030                       # ligne des yeux
    yb = y0 - m                      # bout du museau
    cx, cy, cz = a['crane']
    b = a['bout']
    p = a['poil']
    f.oeuf((0, .014, .006), (cx, cy, cz), poil=.0135 * p, teinte='roux', sens=(0, 1, .1))
    f.cone((0, -.014, .012), (0, .020, .022), a['front'], a['front'] * .9, k=.02, poil=.0105 * p, teinte='roux')
    j = a['joue']
    # la nuque : le poil s'allonge peu à peu vers le cou
    f.cone((0, .030, .012), (0, .046, -.018), .0290, .0320, k=.02, poil=.025 * p, teinte='roux', sens=(0, .80, -.60))
    # arcade et pommette
    f.paire('cone', (.011, y0 + .002, .0125), (.025, y0 + .015, .0150), .0055, .0080, k=.014, poil=.0070 * p, teinte='roux', sens=(.25, .95, .20))
    f.paire('cone', (.019, y0 + .006, -.013), (.036 * j, .010, -.016), .0120, .0175, k=.016, poil=.0155 * p, teinte='clair', sens=(.40, .8, -.40))
    f.paire('cone', (.033 * j, .008, -.018), (.041 * j, .034, -.030), .0150, .0120, k=.018, poil=.036 * p, teinte='clair', sens=(.36, .60, -.72))
    f.paire('cone', (.032, .012, .004), (.039, .036, -.006), .0150, .0125, k=.018, poil=.026 * p, teinte='roux', sens=(.42, .80, -.42))
    # le pied des oreilles, touffu
    f.paire('cone', (.022, .010, .022), (.031, .018, .030), .0120, .0100, k=.014, poil=.017 * p, teinte='roux', sens=(.25, .55, .80))
    # museau : chanfrein, babines, mâchoire
    f.cone((0, yb + .006, -.0245), (0, y0 - .002, -.0050), b * .96, .0140, k=.010, poil=.0046 * p, teinte='roux')
    f.cone((0, y0 - .006, -.0035), (0, y0 + .018, .012), .0130, .0215, k=.012, poil=.0075 * p, teinte='roux')
    f.paire('cone', (.0046, yb + .009, -.0312), (.0140, y0 + .004, -.0225), b * .80, .0120, k=.008, poil=.0052 * p, teinte='clair', sens=(.10, .95, -.18))
    f.cone((0, yb + .015, -.0405), (0, y0 + .022, -.0365), b * .58, .0135, k=.004, poil=.0062 * p, teinte='clair', sens=(0, 1, -.15))
    f.cone((0, y0 + .015, -.036), (0, .030, -.044), .016, .022, k=.02, poil=.026 * p, teinte='clair', sens=(0, .55, -.85))
    return f


def oeil(a, sg):
    """centre et regard de l'œil"""
    c = np.array([sg * (a['ecart'] - .0008), -.0268 + (a['oeil'] - .0094) * .9 + .0012, .0010])
    d = norme(np.array([sg * .52, -.84, .07]))
    return c + a.get('orbite', 0), d


def cils(a, sg):
    """le trait d'une paupière close, courbé comme un sourire"""
    c, d = oeil(a, sg)
    x = norme(np.cross([0, 0, 1.], d))
    x = x if x[0] * sg > 0 else -x
    z = norme(np.cross(x, d))
    z = z if z[2] > 0 else -z
    L = [norme(d * math.cos(u * 1.02) + x * math.sin(u * 1.02) + z * (-.62 + .34 * u * u + .10 * u)) for u in np.linspace(-1, 1, 15)]
    return np.array([c - d * a['oeil'] * .10 + v * a['oeil'] * 1.16 for v in L])


def matiere_iris(col, R, pup=1.0):
    """Iris ambré, pupille verticale, limbe sombre, cornée brillante. Le regard est -Y dans le repère de l'œil."""
    m = bpy.data.materials.new('iris')
    m.use_nodes = True
    N, L = m.node_tree.nodes, m.node_tree.links
    b = N['Principled BSDF']
    b.inputs['Roughness'].default_value = .30
    b.inputs['Specular IOR Level'].default_value = 0
    b.inputs['Coat Weight'].default_value = .75
    b.inputs['Coat Roughness'].default_value = .085          # sinon l'horizon coupe l'œil en deux
    b.inputs['Coat IOR'].default_value = 1.38
    tc = N.new('ShaderNodeTexCoord')
    s = N.new('ShaderNodeSeparateXYZ')
    L.new(tc.outputs['Object'], s.inputs[0])

    def M(op, x, y=None):
        n = N.new('ShaderNodeMath')
        n.operation = op
        for i, v in enumerate((x, y)):
            if v is None:
                continue
            if isinstance(v, (int, float)):
                n.inputs[i].default_value = v
            else:
                L.new(v, n.inputs[i])
        return n.outputs[0]
    X, Z = s.outputs['X'], s.outputs['Z']
    r = M('SQRT', M('ADD', M('MULTIPLY', X, X), M('MULTIPLY', Z, Z)))
    px, pz = M('DIVIDE', X, .42 * pup), M('DIVIDE', Z, .58 * pup ** .5)
    pu = M('SQRT', M('ADD', M('MULTIPLY', px, px), M('MULTIPLY', pz, pz)))
    an = M('ARCTAN2', Z, X)
    n = N.new('ShaderNodeTexNoise')
    n.inputs['Scale'].default_value = 9
    cb = N.new('ShaderNodeCombineXYZ')
    L.new(M('MULTIPLY', an, 2.2), cb.inputs[0])
    L.new(M('MULTIPLY', r, .7), cb.inputs[1])
    L.new(cb.outputs[0], n.inputs['Vector'])
    ra = N.new('ShaderNodeValToRGB')
    e = ra.color_ramp.elements
    e[0].position, e[1].position = 0, 1
    e[0].color, e[1].color = (*[c * .55 for c in col], 1), (*[min(1, c * 1.05) for c in col], 1)
    x = e.new(.42)
    x.color = (*[min(1, c * 1.35) for c in col], 1)
    x = e.new(.70)
    x.color = (*col, 1)
    x = e.new(.86)
    x.color = (.012, .008, .005, 1)
    e[-1].color = (.006, .005, .004, 1)
    L.new(M('ADD', r, M('MULTIPLY', M('SUBTRACT', n.outputs['Fac'], .5), .16)), ra.inputs['Fac'])
    mx = N.new('ShaderNodeMix')
    mx.data_type = 'RGBA'
    mr = N.new('ShaderNodeMapRange')
    mr.inputs['From Min'].default_value, mr.inputs['From Max'].default_value = .86, 1.06
    L.new(pu, mr.inputs['Value'])
    L.new(mr.outputs[0], mx.inputs['Factor'])
    mx.inputs['A'].default_value = (.0015, .0015, .0015, 1)
    L.new(ra.outputs['Color'], mx.inputs['B'])
    L.new(mx.outputs['Result'], b.inputs['Base Color'])
    L.new(mx.outputs['Result'], b.inputs['Emission Color'])
    b.inputs['Emission Strength'].default_value = .10
    return m


def paupiere(c, d, R, a, sg, m, M):
    """Le bord de l'œil : une coque percée d'une amande, relevée vers l'extérieur."""
    y = d
    x = norme(np.cross([0, 0, 1.], y)) * -1          # vers la droite de l'image quand on regarde l'œil de face
    x = x if x[0] * sg > 0 else -x                   # +x : coin extérieur
    z = norme(np.cross(x, y))
    z = z if z[2] > 0 else -z
    t = np.linspace(0, 2 * math.pi, 64, endpoint=False)
    o = a['ouv']
    # l'amande, en angles : coin intérieur plus bas, coin extérieur relevé
    u = np.cos(t) * 1.02
    v = np.where(np.sin(t) > 0, np.sin(t) * .60 * o, np.sin(t) * .62 * o) * (1 - .18 * np.cos(t) ** 4)
    v = v + a.get('bride', .24) * u + np.where(u < -.6, (u + .6) * .45, 0)
    anneaux = []
    for q, h in ((1.0, 1.012), (1.05, 1.09), (1.22, 1.13), (1.55, 1.08), (1.9, .80)):
        th, ph = u * q * .92, v * q * .92
        p = np.sin(th)[:, None] * np.cos(ph)[:, None] * x + np.sin(ph)[:, None] * z + (np.cos(th) * np.cos(ph))[:, None] * y
        anneaux.append(c + p * R * h)
    V = np.stack(anneaux)
    W = np.array([tuple(M @ Vector(p)) for p in V.reshape(-1, 3)]).reshape(V.shape)
    g = grid('paupiere', W, m, close=True, sub=1)
    return g


def poser_tete(a, M, T, m, r, dense=1.0):
    """Peau, poil, yeux, truffe, oreilles et moustaches. M place la tête dans le monde."""
    f = a.get('forme', tete)(a)
    dort = bool(a.get('dort'))
    if dort:                                                        # la paupière recouvre l'œil
        for sg in (1, -1):
            c, d = oeil(a, sg)
            f.oeuf(tuple(c - np.array(d) * a['oeil'] * .10), (a['oeil'] * .98,) * 3, k=.005, poil=.0040, teinte='dos' if a.get('masque') else 'roux', sens=(0, .6, .5))
    V, F = f.peau(.0014)
    y0, yb = -.030, -.030 - a['museau']
    p = a['poil']
    R3 = np.array(M.to_3x3())
    P_ = lambda q: np.asarray(q) @ R3.T + np.array(M.translation)

    def couleur(P, C, tire=.5):
        """le masque : blanc sous la ligne babine-joue, larme sombre, chanfrein roux"""
        x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
        n = bruit(P, 260, 3) * .0016 + bruit(P, 90, 11) * .0026
        ligne = np.interp(y, [yb, y0 - .030, y0 - .004, y0 + .014, .02, .05], [-.0275, -.0225, -.0155, -.0140, -.0175, -.0340])
        blanc = np.clip((ligne + n - z) / .0095 + .5, 0, 1)
        blanc = blanc * np.clip((.060 - y) / .02, 0, 1)
        blanc = blanc * .35 + (tire < blanc) * .65                 # les deux couleurs se mêlent, poil à poil
        c = np.array(T['roux']) * (1 - .22 * np.clip((z - .010) / .02, 0, 1))[:, None]
        C2 = c * (1 - blanc[:, None]) + np.array(T['clair']) * blanc[:, None]
        # larme : du coin de l'œil vers la babine
        for A, B, w, fo in (((.0150, y0 - .004, -.0035), (.0105, y0 - a['museau'] * .55, -.0245), .0036, .92), ((.0100, y0 - a['museau'] * .55, -.0235), (.0066, yb + .010, -.0290), .0042, .75)):
            d = Champ.dist(dict(t='c', a=np.array(A), b=np.array(B), ra=.0005, rb=.0005), np.c_[x, y, z])
            q = np.exp(-(np.clip(d, 0, None) / w) ** 2)[:, None] * fo
            C2 = C2 * (1 - q) + np.array(T['larme']) * q
        # bouche : trait sombre entre babine et mâchoire
        k = np.clip((y - yb - .008) / (y0 + .001 - yb - .008), 0, 1)          # la commissure remonte : il a l'air content
        d = np.abs(z - (-.0385 + .0030 * k + .0085 * k ** 3.2)) * np.interp(k, [0, .8, 1], [1, .85, .75]) + np.clip(y - y0 - .001, 0, None) + np.clip(yb + .006 - y, 0, None)
        q = (np.exp(-(d / .0017) ** 2) * np.interp(k, [0, .5, .85, 1], [.75, .70, .50, .10]) * (.75 + .5 * bruit(P, 200, 21)))[:, None].clip(0, .85)
        C2 = C2 * (1 - q) + np.array(T['larme']) * .7 * q
        # sourcils plus clairs, nuque plus sombre
        q = (np.exp(-((x - .017) / .006) ** 2 - ((z - .0165) / .005) ** 2) * (y < 0) * .12)[:, None]
        C2 = C2 * (1 - q) + np.array(T['clair']) * q
        return C2
    if a.get('masque'):
        couleur = lambda P, C, tire=.5: a['masque'](P, C, T, tire)
    G, L, C = f.guide(V, T)
    peau = objet('tete', P_(V), F, m['peau'], couleur(V, C) * .45)
    n = int(190000 * dense)
    P, N = semis(V, F, n, r)
    N = f.normale(P)
    G, L, C = f.guide(P, T, .008)
    C = couleur(P, C, r.random(n))
    # poil ras autour des yeux et de la truffe
    q = P * [1, 1, 1]
    ras = np.ones(len(P))
    garde = np.ones(len(P), bool)
    for sg in (1, -1):
        if dort:                                                    # le poil s'écarte du trait des cils et fonce sur ses bords
            e = np.min(np.linalg.norm(q[:, None] - cils(a, sg)[None], axis=2), axis=1)
            ras = np.minimum(ras, np.clip((e - .0012) / .012, .14, 1))
            garde &= e > .0017
            bord = np.exp(-(np.clip(e - .0012, 0, None) / .0019) ** 2)[:, None] * .85
            C = C * (1 - bord) + np.array(T['noir']) * bord
            continue
        c, d = oeil(a, sg)
        e = np.linalg.norm(q - c, axis=1)
        h = max(1, a['poil'])                                       # plus le manteau est long, plus il s'écarte de l'œil
        ras = np.minimum(ras, np.clip((e - a['oeil'] * 1.02) / (.012 * h * h), .10 / h, 1))
        garde &= e > a['oeil'] * 1.06
        bord = np.exp(-(np.clip(e - a['oeil'] * 1.1, 0, None) / .0032) ** 2)[:, None] * .85
        C = C * (1 - bord) + np.array(T['noir']) * bord
    e = np.linalg.norm(P - [0, yb - .002, a.get('nez', -.0250)], axis=1)
    ras = np.minimum(ras, np.clip((e - .006) / .02, .25, 1))
    garde &= e > .0088
    L = L * ras
    C = C * (1 + r.normal(0, .13, (len(P), 1)))
    # le jarre de la face : pointes claires ou sombres, comme sur un vrai renard
    x_ = r.random(len(P))
    roux = C[:, 0] > 2.2 * C[:, 2]
    C[roux & (x_ < .07)] *= .35
    C[roux & (x_ > .93)] = np.array(T['clair']) * .62
    long_ = L > .0105
    for nom, k, c in (('poil-face', garde & ~long_, dict(couche=.74, rayon=.00025, k=4, meche=.55, taille=.0046, fouillis=.13, courbe=.18, nuance=.17)),
                      ('poil-tete', garde & long_, dict(couche=.68, rayon=.00029, k=6, meche=.62, taille=.0078, fouillis=.15, courbe=.26, nuance=.17))):
        poser_poil(nom, P_(P[k]), N[k] @ R3.T, G[k] @ R3.T, L[k] * r.uniform(.8, 1.2, k.sum()), C[k], m['poil'], r, tombe=.03, **c)
    if a.get('duvet'):                                              # la laine du renardeau : des poils fins, dressés, qui floutent la silhouette
        k = garde & (r.random(len(P)) < .22) & (L > .004)
        poser_poil('duvet', P_(P[k]), N[k] @ R3.T, G[k] @ R3.T, L[k] * r.uniform(1.0, 1.5, k.sum()), C[k] * 1.15, m['poil'], r, couche=.52, rayon=.00015, k=5, meche=0, fouillis=.26, tombe=.10, courbe=.3)
    # yeux
    iris = matiere_iris(a['iris'], a['oeil'], a.get('pup', 1))
    for sg in (1, -1):
        c, d = oeil(a, sg)
        if dort:
            tube('cils', [tuple(P_(v)) for v in cils(a, sg)], .0012 * a['tete'], m['cuir'])
            continue
        bpy.ops.mesh.primitive_uv_sphere_add(radius=1, segments=48, ring_count=24)
        o = bpy.context.object
        o.name = 'oeil'
        # le regard va vers la personne qui tient le téléphone, sans loucher ; la pupille reste verticale
        g = norme(np.array([sg * .34, -.93, .02]))
        if a.get('regard') is not None:
            v = norme(np.array(M.inverted() @ Vector(a['regard'])) - c)
            g = norme(v * .80 + norme(np.array([sg * .45, -.9, .02])) * .20)
        o.matrix_world = M @ Matrix.Translation(Vector(c)) @ Vector(g).to_track_quat('-Y', 'Z').to_matrix().to_4x4() @ Matrix.Scale(a['oeil'], 4)
        o.data.materials.append(iris)
        o.data.shade_smooth()
        paupiere(c, d, a['oeil'], a, sg, m['cuir'], M)
    truffe(a, M, m)
    if a.get('oreille'):
        oreilles(a, M, T, m, r, dense)
    # moustaches
    for sg in (1, -1):
        for i in range(9):
            x, y, z = .0088 + .0008 * (i % 3), yb + .014 + .0045 * (i // 3), a.get('nez', -.0250) - .0020 - .0030 * (i % 3)
            u = np.array([sg * (.055 + .010 * r.random()), .020 + .010 * (i // 3) + .010 * r.random(), .012 - .012 * (i % 3) + .008 * r.random()]) * a['ech']
            a0 = np.array([sg * x, y, z])
            tube('moustache', [tuple(P_(a0)), tuple(P_(a0 + u * .5 + [0, 0, .004])), tuple(P_(a0 + u))], .00013, m['crin'])
    return peau


def truffe(a, M, m):
    """La truffe : cuir noir, deux narines en virgule, sillon."""
    yb = -.030 - a['museau']
    b = a['bout'] / .0088
    f = Champ()
    c = np.array([0, yb - .0005, a.get('nez', -.0250)])
    f.oeuf(c + [0, 0, .0006], (.0078 * b, .0062 * b, .0058 * b), k=.002)
    f.paire('oeuf', tuple(c + [.0042 * b, -.0008, -.0006]), (.0040 * b, .0052 * b, .0046 * b), k=.0025)
    f.oeuf(c + [0, .0012, -.0052 * b], (.0036 * b, .0045 * b, .0038 * b), k=.003)
    f.paire('cone', tuple(c + np.array([.0036, -.0068, .0004]) * b), tuple(c + np.array([.0066, -.0048, -.0018]) * b), .0013 * b, .0011 * b, k=.0012, creux=True)
    f.cone(tuple(c + np.array([0, -.0075, .0025]) * b), tuple(c + np.array([0, -.0058, -.0090]) * b), .0005, .0005, k=.0012, creux=True)
    V, F = f.peau(.00035)
    R3 = np.array(M.to_3x3())
    objet('truffe', V @ R3.T + np.array(M.translation), F, m['truffe'])


def oreilles(a, M, T, m, r, dense):
    """Un pavillon creux et épais : le dos noir passe par-dessus le bord, l'intérieur est sombre au fond, de longs poils crème partent des bords."""
    H, W = a['oreille']
    R3 = np.array(M.to_3x3())
    P_ = lambda q: np.asarray(q) @ R3.T + np.array(M.translation)
    for sg in (1, -1):
        cx, cy, cz = a['crane']
        base = np.array([sg * .76 * cx, .012, .023 + (cz - .0335) * 1.0])
        ax = norme(np.array([sg * .34, .07, .93]))
        av = np.array([sg * .42, -.90, .0])                       # l'ouverture regarde un peu dehors : on voit le bord et le dos
        av = norme(av - ax * (av @ ax))
        la = np.cross(ax, av) * sg                       # vers l'extérieur
        nu, nv = 49, 36
        qs = np.linspace(0, 1, nv)
        V = np.zeros((nv, nu, 3))
        for i, q in enumerate(qs):
            w = W * np.interp(q, [0, .12, .3, .5, .7, .85, .95, 1], [.86, 1.0, 1.02, .90, .67, .42, .20, .05])
            for j in range(nu):
                t = math.radians(-128 + 256 * j / (nu - 1))
                prof = .92 * (1 - .42 * q)
                V[i, j] = base + ax * (H * q - .010) + la * math.sin(t) * w * (1 - .10 * (abs(t) > 1.75)) - av * (math.cos(t) * w * prof - w * .10) - av * .012 * q * q + la * .004 * q * q
        F = np.array([[i * nu + j, i * nu + j + 1, (i + 1) * nu + j + 1, (i + 1) * nu + j] for i in range(nv - 1) for j in range(nu - 1)])
        X = V.reshape(-1, 3)
        o = objet('oreille', P_(X), F, m['peau'], np.tile([.070, .036, .028], (len(X), 1)))
        so = o.modifiers.new('t', 'SOLIDIFY')
        so.thickness, so.offset = .0030 * a['tete'], 0
        n = int(34000 * dense)
        u, v = r.random(n) ** .9, r.random(n)
        i, j = np.minimum((u * (nv - 1)).astype(int), nv - 2), np.minimum((v * (nu - 1)).astype(int), nu - 2)
        fu, fv = (u * (nv - 1) - i)[:, None], (v * (nu - 1) - j)[:, None]
        P = (V[i, j] * (1 - fv) + V[i, j + 1] * fv) * (1 - fu) + (V[i + 1, j] * (1 - fv) + V[i + 1, j + 1] * fv) * fu
        N = norme(np.cross(V[i, j + 1] - V[i, j], V[i + 1, j] - V[i, j]))
        axe = base + ax * (H * u[:, None]) + av * W * .20
        N = N * np.sign(((P - axe) * N).sum(1))[:, None]        # vers le dos
        bord = np.abs(v - .5) * 2
        cote = np.sign(v - .5)[:, None]
        # dos : noir velouté, roux vers la base ; au bord, il déborde et borde l'oreille
        noir = np.clip((u - .20 + bruit(P, 160, 5) * .06) / .18, 0, 1)[:, None]
        C = np.array(T['roux']) * .8 * (1 - noir) + np.array(T['noir']) * 1.2 * noir
        G = norme(ax * 1.0 + cote * la * (.55 * bord[:, None] ** 3))
        poser_poil('poil-oreille', P_(P + N * .0014), N @ R3.T, G @ R3.T, np.full(n, .0082) * (1 - .30 * u) * a['poil'] ** .5, C * (1 + r.normal(0, .15, (n, 1))), m['poil'], r,
                   couche=.76, rayon=.00024, k=4, meche=.4, taille=.0045, fouillis=.14, tombe=0, courbe=.1, nuance=.12)
        # intérieur : le fond reste sombre et ras ; les longs poils crème partent des deux bords, plus fournis du côté du front, et se croisent
        dedans = np.where(cote[:, 0] * 1 < 0, 1.0, .72)
        k = (u < .95) & (r.random(n) < np.clip((bord - .10) * 1.5, .34, .95) * dedans)
        Pi, Ni, ui, bi = P[k] - N[k] * .0014, -N[k], u[k], bord[k]
        G = norme(ax * .85 - cote[k] * la * (.70 * bi[:, None]))
        L = np.interp(bi, [0, .35, .6, .85, 1], [.0050, .0080, .021, .029, .010]) * (1.12 - .72 * ui) * (H / .075) * r.uniform(.45, 1.15, k.sum())
        clair = np.clip((bi - .16) / .42, 0, 1)[:, None]
        C = np.array([.150, .095, .070]) * (1 - clair) + np.array(T['clair']) * [.92, .84, .74] * (.95 - .30 * ui[:, None]) * clair
        poser_poil('creme', P_(Pi), Ni @ R3.T, G @ R3.T, L, C * (1 + r.normal(0, .12, (len(Pi), 1))), m['poil'], r, couche=.66, rayon=.00022, k=5, meche=.55, taille=.0060,
                   fouillis=.20, tombe=0, courbe=.30, nuance=.25)


# ------------------------------------------------------------------ le corps


def assis(a):
    """Assis, dressé, pattes avant jointes, la queue ramenée sur le côté."""
    p = a['pelage']
    g = a['corps'] * (1 + (1 - a.get('buste', 1)) * .8)     # embonpoint du pelage et du corps
    Z = lambda z: z if z < .12 else .12 + (z - .12) * a.get('buste', 1)      # un jeune a le buste plus court
    f = Champ()
    f.oeuf((0, .085, .115), (.088 * g, .098, .100), k=.05, poil=.034 * p, teinte='dos', sens=(0, .35, -.9))                                   # croupe
    f.oeuf((0, .030, Z(.205)), (.074 * g, .080, .098), k=.06, poil=.034 * p, teinte='flanc', sens=(0, .35, -.9), rot=Matrix.Rotation(.42, 3, 'X'))     # flancs
    f.oeuf((0, -.022, Z(.292)), (.066 * g, .070, .088), k=.05, poil=.034 * p, teinte='dos', sens=(0, .30, -.92), rot=Matrix.Rotation(.30, 3, 'X'))    # poitrail
    f.cone((0, -.040, Z(.432)), (0, -.028, Z(.330)), .052, .062 * g, k=.04, poil=.034 * p, teinte='roux', sens=(0, .25, -.95))                    # cou
    f.cone((0, -.066, Z(.418)), (0, -.082, Z(.335)), .041, .044 * g, k=.035, poil=.044 * p, teinte='clair', sens=(0, -.10, -1))                  # jabot
    f.cone((0, -.082, Z(.335)), (0, -.070, Z(.245)), .040 * g, .030, k=.035, poil=.040 * p, teinte='clair', sens=(0, -.04, -1))
    f.cone((0, -.055, Z(.240)), (0, .010, .110), .034, .040, k=.03, poil=.022 * p, teinte='clair', sens=(0, 0, -1))
    # cuisses repliées, pieds arrière
    f.paire('oeuf', (.060, .052, .096), (.040 * g, .076, .072), k=.030, poil=.023 * p, teinte='flanc', sens=(.12, -.10, -1), rot=Matrix.Rotation(-.35, 3, 'X'))
    f.paire('cone', (.070, -.006, .078), (.074, -.044, .044), .036, .020, k=.03, poil=.014 * p, teinte='roux', sens=(.05, -.3, -.9))
    for sg in (1, -1):
        patte(f, [(sg * .076, .030, .018, .0145), (sg * .076, -.052, .015, .0125)], (sg * .076, -.090, 0), 'roux', .1, k=.02)
    # épaules et pattes avant
    f.paire('cone', (.040, -.040, Z(.312)), (.046, -.050, Z(.205)), .036 * g, .026, k=.03, poil=.020 * p, teinte='roux', sens=(0, .1, -1))
    for sg in (1, -1):
        patte(f, [(sg * .043, -.050, Z(.215), .0230), (sg * .036, -.066, Z(.150), .0158), (sg * .032, -.082, .088, .0124), (sg * .030, -.090, .036, .0110)], (sg * .030, -.106, 0), 'roux', .130)
    s = a.get('cote', 1)
    q = a['queue']
    pts = [(0, .150, .070, .026), (s * .060, .178, .055, .034 * q), (s * .125, .155, .052, .043 * q), (s * .165, .085, .052, .049 * q), (s * .172, .000, .052, .048 * q), (s * .150, -.075, .048, .040 * q),
           (s * .112, -.128, .040, .028 * q), (s * .072, -.158, .030, .012)]
    queue(f, pts, .046 * p)
    M = Matrix.Translation(Vector((0, -.066, Z(.462))))
    pieds = [(sg * .076, -.090, 0) for sg in (1, -1)] + [(sg * .030, -.106, 0) for sg in (1, -1)]

    def bavette(P, N, C, T):
        """le jabot blanc déborde un peu, avec un bord irrégulier"""
        x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
        n = bruit(P, 70, 2) * .009
        l = np.interp(z, [.13, Z(.20), Z(.28), Z(.36), Z(.42)], [.016, .022, .034, .040, .040])
        k = np.clip((l + n - x) / .010 + .5, 0, 1) * np.clip((-N[:, 1] - .10) / .25, 0, 1) * (z > .13) * (y < -.02)
        return C * (1 - k[:, None]) + np.array(T['clair']) * k[:, None]
    return f, M, pieds, bavette


def debout(a):
    """Debout, de trois quarts, une patte avant levée si a['leve']."""
    p, g = a['pelage'], a['corps']
    h = a.get('haut', 1.0)            # longueur des pattes
    z0 = .335 * h
    f = Champ()
    f.oeuf((0, .215, z0 + .004), (.060 * g, .086, .066), k=.05, poil=.032 * p, teinte='dos', sens=(0, .75, -.65))
    f.oeuf((0, .110, z0 + .008), (.058 * g, .105, .060 * g), k=.06, poil=.032 * p, teinte='flanc', sens=(0, .85, -.5))
    f.oeuf((0, -.030, z0 - .002), (.062 * g, .110, .078 * g), k=.06, poil=.032 * p, teinte='flanc', sens=(0, .85, -.5))
    f.cone((0, -.110, z0 + .050), (0, .190, z0 + .036), .036, .036, k=.05, poil=.034 * p, teinte='dos', sens=(0, 1, -.15))                          # ligne du dos
    f.cone((0, -.134, z0 + .005), (0, -.070, z0 - .046), .040 * g, .038 * g, k=.05, poil=.034 * p, teinte='clair', sens=(0, .35, -.9))                    # poitrail
    f.cone((0, -.050, z0 - .055), (0, .160, z0 - .030), .030, .026, k=.04, poil=.020 * p, teinte='clair', sens=(0, 1, -.3))                            # ventre
    f.cone((0, -.236, z0 + .132), (0, -.130, z0 + .050), .050, .062 * g, k=.045, poil=.034 * p, teinte='roux', sens=(0, .80, -.55))                     # cou
    f.cone((0, -.254, z0 + .108), (0, -.174, z0 + .016), .036, .038 * g, k=.035, poil=.040 * p, teinte='clair', sens=(0, .35, -.92))                    # jabot
    pieds = []
    a = dict(pas=(.030, -.052), pas_ar=(-.040, .034), **a)        # il s'est arrêté en marchant : jamais deux pattes côte à côte
    for sg in (1, -1):
        lev = a.get('leve') and sg == a['leve']
        dy = a.get('pas', (0, 0))[0 if sg > 0 else 1]
        f.cone((sg * .038, -.105, z0 + .015), (sg * .042, -.090, .225 * h), .040 * g, .0225, k=.035, poil=.020 * p, teinte='roux', sens=(0, .3, -.95))
        if lev:
            pts = [(sg * .042, -.090, .228 * h, .0220), (sg * .041, -.150, .165 * h, .0140), (sg * .039, -.172, .150 * h, .0120), (sg * .038, -.158, .098 * h, .0104)]
            b = (sg * .038, -.160, .066 * h)
        else:
            pts = [(sg * .042, -.090, .228 * h, .0220), (sg * .040, -.108 + dy * .5, .150 * h, .0146), (sg * .039, -.118 + dy * .9, .088 * h, .0118), (sg * .038, -.116 + dy, .036, .0106)]
            b = (sg * .038, -.134 + dy, 0)
        patte(f, pts, b, 'roux', .175 * h)
        pieds.append(b)
        dy = a.get('pas_ar', (0, 0))[0 if sg > 0 else 1]
        f.oeuf((sg * .034, .222, z0 - .050), (.031 * g, .060, .088), k=.040, poil=.019 * p, teinte='flanc', sens=(0, .35, -.95), rot=Matrix.Rotation(.30, 3, 'X'))
        pts = [(sg * .042, .186 + dy * .3, .225 * h, .0330), (sg * .043, .232 + dy * .7, .168 * h, .0195), (sg * .043, .296 + dy, .118 * h, .0112), (sg * .043, .292 + dy, .072 * h, .0106), (sg * .043, .276 + dy, .032, .0106)]
        b = (sg * .043, .252 + dy, 0)
        patte(f, pts, b, 'roux', .095 * h)
        pieds.append(b)
    q = a['queue']
    s = a.get('cote', 1)
    pts = [(0, .280, z0 + .022, .024), (s * .010, .335, z0 + .000, .029 * q), (s * .024, .400, z0 - .050, .040 * q), (s * .038, .455, z0 - .098, .047 * q), (s * .050, .510, z0 - .138, .045 * q), (s * .060, .565, z0 - .160, .035 * q),
           (s * .066, .612, z0 - .166, .020 * q), (s * .070, .645, z0 - .164, .008)]
    queue(f, pts, .048 * p)
    M = Matrix.Translation(Vector((0, -.268, z0 + .165)))

    def bavette(P, N, C, T):
        x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
        n = bruit(P, 70, 2) * .009
        k = np.clip((.034 + n - x) / .010 + .5, 0, 1) * np.clip((-N[:, 1] - .15) / .25, 0, 1) * (z > .20 * h) * (y < -.12)
        return C * (1 - k[:, None]) + np.array(T['clair']) * k[:, None]
    return f, M, pieds, bavette


def petit(a):
    """Le renardeau assis : une boule, presque pas de cou, des pattes courtes."""
    p, g = a['pelage'], a['corps']
    f = Champ()
    f.oeuf((0, .062, .092), (.086 * g, .092, .086), k=.05, poil=.030 * p, teinte='dos', sens=(0, .3, -.95))
    f.oeuf((0, .008, .160), (.072 * g, .074, .082), k=.05, poil=.030 * p, teinte='flanc', sens=(0, .3, -.95), rot=Matrix.Rotation(.30, 3, 'X'))
    f.cone((0, -.020, .285), (0, -.012, .195), .064, .070 * g, k=.04, poil=.028 * p, teinte='flanc', sens=(0, .2, -1))
    f.cone((0, -.052, .275), (0, -.062, .205), .040, .036 * g, k=.035, poil=.030 * p, teinte='flanc', sens=(0, -.05, -1))
    f.cone((0, -.052, .200), (0, -.020, .100), .044 * g, .046, k=.035, poil=.026 * p, teinte='flanc', sens=(0, 0, -1))
    f.paire('oeuf', (.064, .022, .074), (.044 * g, .070, .062), k=.030, poil=.024 * p, teinte='flanc', sens=(.12, -.10, -1), rot=Matrix.Rotation(-.3, 3, 'X'))
    for sg in (1, -1):
        patte(f, [(sg * .076, .010, .024, .021), (sg * .074, -.050, .021, .0195)], (sg * .076, -.086, 0), 'roux', .1, k=.02, e=1.36)
    f.paire('cone', (.040, -.030, .190), (.042, -.044, .125), .032 * g, .026, k=.03, poil=.018 * p, teinte='flanc', sens=(0, .1, -1))
    for sg in (1, -1):
        patte(f, [(sg * .040, -.044, .135, .0255), (sg * .034, -.066, .085, .0205), (sg * .031, -.080, .042, .0185)], (sg * .031, -.098, 0), 'flanc', .090, e=1.36)
    s, q = a.get('cote', 1), a['queue']
    pts = [(0, .135, .050, .026), (s * .062, .158, .038, .034 * q), (s * .122, .128, .034, .038 * q), (s * .150, .062, .032, .036 * q), (s * .150, -.004, .029, .028 * q), (s * .134, -.052, .024, .018 * q), (s * .118, -.084, .019, .007)]
    queue(f, pts, .034 * p, blanc=.18)
    M = Matrix.Translation(Vector((0, -.058, .304)))
    pieds = [(sg * .076, -.086, 0) for sg in (1, -1)] + [(sg * .031, -.098, 0) for sg in (1, -1)]

    def bavette(P, N, C, T):
        x, z = np.abs(P[:, 0]), P[:, 2]
        k = np.clip((np.interp(z, [.12, .19, .26], [.004, .020, .034]) + bruit(P, 70, 2) * .010 - x) / .022 + .5, 0, 1) * np.clip((-N[:, 1] - .10) / .25, 0, 1) * (z > .11) * (P[:, 1] < -.01) * .8
        return C * (1 - k[:, None]) + np.array(T['clair']) * k[:, None]
    return f, M, pieds, bavette


POSES = dict(assis=assis, attend=assis, debout=debout, petit=petit, **gestes.GESTES, **amis.POSES)
AGES.update(amis.AMIS)
TEINTES.update(amis.TEINTES)


def animal(a, pose, T, *tours, dense=1.0):
    """Le compagnon demandé, dans la pose demandée."""
    if pose.startswith('chouette'):
        return amis.chouette(-52 if pose.endswith('guette') else 0, dense)      # le corps de profil, la tête vers nous
    return renard(a, pose, T, *tours, dense=dense)


def renard(a, pose, T, lacet=0, tangage=0, roulis=0, graine=4, dense=1.0):
    r = np.random.default_rng(graine)
    avant = {o.name for o in bpy.data.objects}
    m = matieres()
    e = a['ech']
    if pose.endswith('couche'):
        a = dict(a, dort=True)
    f, M, pieds, bavette = POSES[pose](a)
    t = a['tete']
    M = M @ Matrix.Rotation(math.radians(lacet), 4, 'Z') @ Matrix.Rotation(math.radians(tangage), 4, 'X') @ Matrix.Rotation(math.radians(roulis), 4, 'Y') @ Matrix.Scale(t, 4)
    # la nuque rejoint le crâne, où que la tête se tourne
    n0, n1 = np.array(M @ Vector((0, .012, -.012))), np.array(M @ Vector((0, .020, -.050)))
    if not a.get('forme'):
        f.cone(tuple(n0), tuple(n1), .034 * t, .040 * t, k=.03, poil=.026 * a['pelage'], teinte='roux', sens=(0, .55, -.8))
    V, F = f.peau(.0042)
    G, L, C = f.guide(V, T)
    N = f.normale(V)
    objet('corps', V, F, m['peau'], bavette(V, N, C, T) * .4)
    n = int(330000 * dense)
    P, N = semis(V, F, n, r)
    N = f.normale(P)
    G, L, C = f.guide(P, T, .010)
    C = bavette(P, N, C, T)
    # le poil du corps s'efface là où commence la face
    I = np.array(M.inverted())
    q = P @ I[:3, :3].T + I[:3, 3]
    k = a.get('forme', tete)(a).champ(q) > .0035
    P, N, G, L, C = P[k], N[k], G[k], L[k], C[k]
    n = len(P)
    # variations : taches plus claires, jarres sombres ou blanches
    b = bruit(P, 45, 7)
    C = C * (1 + .16 * b + r.normal(0, .14, n))[:, None]
    s = r.random(n)
    roux = (C[:, 0] > 1.9 * C[:, 2]) & (L > .015)
    C[roux & (s < .085)] = np.array(T['noir']) * 2.2
    C[roux & (s > .972)] = np.array(T['clair']) * .7
    duvet = r.random(n) < .42
    Ld = np.where(duvet, L * .55, L)
    C = np.where((duvet & roux)[:, None], C * .82 + np.array(T['gris']) * .03, C)
    court = L < .012
    laine = bool(a.get('duvet'))                                    # le petit n'a pas de jarre : une laine dressée, sans mèches
    k = court
    poser_poil('poil-court', P[k], N[k], G[k], Ld[k], C[k], m['poil'], r, couche=.80, rayon=.00026, k=4, meche=.25, taille=.005, fouillis=.10, tombe=.02, courbe=.15, sol=0)
    k = ~court
    poser_poil('poil-long', P[k], N[k], G[k], Ld[k], C[k], m['poil'], r, couche=np.where(duvet[k], .62, .74) - .20 * laine, rayon=.00036 - .00014 * laine, k=6, meche=.08 if laine else .62, taille=.005 if laine else .012, fouillis=.30 if laine else .13, nuance=.10, tombe=.14, courbe=.28, sol=0)
    griffes(pieds, m)
    poser_tete(a, M, T, m, r, dense)
    if pose == 'porte':
        gestes.baton(a, M)
    v = bpy.data.objects.new('echelle', None)
    lier(v)
    for o in list(bpy.data.objects):
        if o is not v and o.name not in avant and o.parent is None:
            o.parent = v
    v.scale = (e, e, e)
    v['tete'] = tuple(M @ Vector((0, -.012, .010)))
    return v


def matieres():
    m = dict(peau=matiere_peau(), poil=matiere_poil(), cuir=mat('cuir', (.010, .009, .009), .34, var=.1), crin=mat('crin', (.010, .009, .008), .4, var=0),
             truffe=mat('truffe', (.013, .012, .012), .36, bump=.5, scale=900, var=.2), griffe=mat('griffe', (.045, .035, .030), .4, var=.2))
    m['truffe'].node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value = .5
    m['truffe'].node_tree.nodes['Principled BSDF'].inputs['Coat Roughness'].default_value = .22
    return m


def studio(e=1.0):
    """L'aube de l'Atlas : soleil bas et doré, ciel froid à contre-jour. e : échelle de l'animal."""
    monde((.60, .64, .70), .48)
    c = (0, 0, .25 * e)
    k = e * e
    vif = lampe((-.30 * e, -1.9 * e, 1.15 * e), 2.0 * k, (1, .96, .90), .10 * e, c)          # l'éclat dans l'œil
    vif.data.diffuse_factor = 0
    lampe((-1.0 * e, -1.05 * e, .95 * e), 30 * k, (1, .82, .62), .30 * e, c)
    for l in (lampe((1.0 * e, .75 * e, .95 * e), 26 * k, (.86, .90, 1), .6 * e, c), lampe((-.2 * e, 1.3 * e, .55 * e), 12 * k, (1, .80, .58), .6 * e, c)):
        l.visible_glossy = False
    lampe((.9 * e, 1.0 * e, 1.1 * e), 5 * k, (1, .90, .78), .5 * e, c)           # un filet de lumière sur le contour
    for l in (lampe((.5 * e, -1.5 * e, .15 * e), 5 * k, (1, .94, .86), 1.0 * e, c),):
        l.visible_glossy = False


def belvedere(place, e, bas=False, cache=False):
    """Le belvédère du portrait de F23, à hauteur de renard : même relief, même saillie, même soleil. L'animal (place : son vide d'échelle) se tient
    dans l'herbe courte, qui pousse entre ses pattes ; rien n'est ajouté sous lui. Le relief est une image à part (aube.py --loin), posée derrière : le même
    premier plan sert devant tous les paysages. bas : l'animal est couché ou tapi, l'herbe est rase devant lui. cache : elle est haute tout autour, il s'y tient.
    Rend la hauteur du sol."""
    import decors as d
    from scenes import sky, sun
    animal = [o for o in bpy.data.objects if o.parent is place]
    s = d.Sol(touffes=0, graine=11)
    z = s.h(0, 0)
    # il a choisi un replat : la saillie s'aplanit sous lui
    r2 = np.hypot(s.X, s.Y - .10)
    m = np.exp(-(r2 / .62) ** 4)
    Z = s.Z * (1 - m) + z * m
    me = s.o.data
    co = np.empty(len(me.vertices) * 3, np.float32)
    me.vertices.foreach_get('co', co)
    co = co.reshape(-1, 3)
    co[:, 2] = co[:, 2] * (1 - m.ravel()) + z * m.ravel()
    me.vertices.foreach_set('co', co.ravel())
    me.update()
    # un sol fin sous l'herbe : la maille de la saillie est trop large pour un animal de quarante centimètres
    f = lambda X, Y: z + (.0045 * d.bruit2(X, Y, 16, 3, 3) + .0016 * d.bruit2(X, Y, 90, 4, 2)) * 1.0 - .055 * np.clip((np.hypot(X, Y - .10) - .72) / .5, 0, 1) ** 2
    terre = mat('terre-fine', (.085, .066, .045), .95, bump=.6, scale=160, var=.5)
    _, X, Y, W = d.terrain(f, -1.2, 1.2, -1.1, 1.3, 300, terre)
    place.location.z = z + .001
    h = .35 + .65 * e                                              # à la taille de l'animal, pour que le renardeau ne s'y noie pas
    # l'herbe : rase et fournie, plus haute loin de lui ; les brins couchés sous les pattes laissent voir les orteils
    n = d.bruit2(X, Y, 5, 8, 3)
    dist = np.hypot(X / 1.0, (Y - .06 * e) / 1.25) / e
    libre = np.clip((dist - .10) / .16, .10, 1)
    if cache:
        libre = np.ones_like(libre)
    debout = libre
    if bas:
        libre = libre * (1 - .55 * np.exp(-(X / (.25 + .25 * e)) ** 4) * np.clip((.10 * e - Y) / (.10 * e), 0, 1))
    ras = d.touffes('ras', (.105, .110, .030), .009 * h, .026 * h, 34, 5, 21, (.4, 1.3))
    d.semer(ras, X, Y, W, (1.1 + .55 * n) * np.clip(debout * 1.6, .35, 1), 30000, .6, 1.25, 31, .25)
    court = d.touffes('court', (.115, .115, .035), .030 * h, (.070 + .030 * cache) * h, 24, 5, 22, (.25, 1.0 - .4 * cache))
    d.semer(court, X, Y, W, (.9 + .9 * n) * libre ** 2 * np.clip((Y + 1.0) * 1.2, .25, 1), 5200, .55, 1.15, 32, .16)
    haut = d.touffes('haut', (.115, .115, .035), .07, .16, 26, 4, 23)
    g = (np.abs(s.X) < 2.6) & (s.Y > -.9) & (s.Y < 3.2)
    if bas:
        g = g * (1 - np.exp(-(s.X / .55) ** 4) * (s.Y < .05))              # rien entre l'œil et lui
    d.semer(haut, s.X, s.Y, Z, g * (1 - s.rk) * np.clip((np.hypot(s.X, s.Y - .1) - .42) / .35, 0, 1), 5200, .5, 1.05, 33)
    sky(13, 66, .25)
    sun(24, -128, 5.0, (1, .70, .45), .02)
    # deux lampes pour lui seul : un filet de ciel sur le dos, et l'éclat dans l'œil
    lui = bpy.data.collections.new('lui')
    for o in animal:
        lui.objects.link(o)
    c, k = (0, 0, z + .25 * e), e * e
    vif = lampe((-.30 * e, -1.9 * e, z + 1.05 * e), 2.0 * k, (1, .96, .90), .10 * e, c)
    vif.data.diffuse_factor = 0
    doux = [lampe((-.75 * e, -1.7 * e, z + .38 * e), 15 * k, (1, .88, .74), .8 * e, c), lampe((.9 * e, .9 * e, z + .95 * e), 17 * k, (.86, .92, 1), .5 * e, c)]
    for l in doux:
        l.visible_glossy = False
    for l in [vif] + doux:
        l.light_linking.receiver_collection = lui
    return z


if __name__ == '__main__':
    import time
    debut = time.time()
    p = argparse.ArgumentParser()
    p.add_argument('quoi')
    p.add_argument('--spp', type=int, default=32)
    p.add_argument('--taille', type=int, default=600)
    p.add_argument('--dense', type=float, default=1)
    p.add_argument('--angle', type=float, default=None)
    p.add_argument('--age', default='adulte')
    p.add_argument('--sol', action='store_true', help='dans le belvédère, paysage compris')
    p.add_argument('--focale', type=float, default=60)
    p.add_argument('--portrait', action='store_true', help='la tête seule, de près, dans la même scène')
    p.add_argument('--nom', default='')
    for n in ('lacet', 'tangage', 'roulis'):
        p.add_argument('--' + n, type=float, default=0)
    a = p.parse_args()
    vider()
    r = np.random.default_rng(4)
    if a.quoi == 'tete':
        poser_tete(AGES[a.age], Matrix.Identity(4), TEINTES[a.age], matieres(), r, a.dense)
        monde((.60, .62, .66), .50)
        for o in [lampe((-.35, -.5, .5), 5, (1, .84, .66), .20), lampe((.5, .30, .4), 4.4, (.80, .88, 1), .3), lampe((.1, -.8, .0), 1.6, (1, .96, .9), .5)]:
            pass
        reglages_rendu(a.taille, a.taille, a.spp, transparent=True, rebonds=8)
        bpy.context.scene.cycles_curves.shape = 'RIBBONS'
        for g in (a.angle or 28, 0, 82):
            t = math.radians(g)
            camera((.75 * math.sin(t), -.75 * math.cos(t), .06), (0, -.012, .012), 95)
            rendre(travail(f'r-tete-{int(g)}.png'))
        sys.exit()
    c, d, angle, retour = {**gestes.VUES, **amis.VUES}[a.quoi]
    a.lacet += retour
    a.angle = angle if a.angle is None else a.angle
    t = math.radians(a.angle)
    e = AGES[a.age]['ech']
    c = np.array(c, float)
    oeil_ = c + np.array([d * math.sin(t), -d * math.cos(t), d * .06])
    if a.sol:
        d *= 1.10
        oeil_ = c + np.array([0, -d, d * .10])                       # la caméra reste face au relief : c'est l'animal qui se tourne
        q = Matrix.Rotation(-t, 4, 'Z')
        place = animal(dict(AGES[a.age], regard=tuple(q.inverted() @ Vector(oeil_))), a.quoi, TEINTES[a.age], a.lacet, a.tangage, a.roulis, dense=a.dense)
        place.rotation_euler = (0, 0, -t)
        z = belvedere(place, e, a.quoi.endswith(('couche', 'etire', 'guette', 'hermine-assis')), a.quoi == 'attend')
        if a.quoi == 'attend':                                       # on ne voit que ses oreilles et son front
            place.location.z = z - place['tete'][2] * e + .030
        l, h = a.taille, round(a.taille * 1.29)
        v = np.array(q @ Vector((c[0], c[1], 0)))
        from scenes import cam
        cam(tuple((oeil_ + v * [1, 0, 0]) * e + [0, 0, z]), tuple(c * [0, 0, 1] * e + v * [1, 0, 0] * e + [0, 0, z + .055 * e]), a.focale, (l, h))
        if a.portrait:
            h, d = l, 1.45
            t = q @ (Vector(place['tete']) * e) + Vector((0, 0, z))
            bpy.data.objects.remove(bpy.context.scene.camera)
            cam(tuple(t + Vector((0, -d * e, .07 * e))), tuple(t), a.focale, (l, h))
        k = bpy.context.scene.camera.data
        k.dof.use_dof, k.dof.focus_distance, k.dof.aperture_fstop = True, d * e * .985, 18.0 * e
        reglages_rendu(l, h, a.spp, transparent=True, rebonds=8)
    else:
        animal(dict(AGES[a.age], regard=tuple(oeil_)), a.quoi, TEINTES[a.age], a.lacet, a.tangage, a.roulis, dense=a.dense)
        studio(e)
        camera(oeil_ * e, c * e, 100)
        reglages_rendu(a.taille, a.taille, a.spp, transparent=True, rebonds=8)
    bpy.context.scene.cycles_curves.shape = 'RIBBONS'
    print(f'rendu commence après {time.time() - debut:.0f} s')
    rendre(travail(f'{a.nom or f"r-{a.age}-{a.quoi}-{int(a.angle)}"}.png'))
