"""Le compagnon : un renard, du renardeau au grand renard d'hiver.

usage : renard.py age pose [--essai] …   voir main()
"""
import argparse

from formes import *

# teintes du pelage (valeurs linéaires)
ROUX = dict(queue=(.36, .078, .014), roux=(.47, .108, .017), dos=(.32, .058, .008), flanc=(.42, .092, .014), clair=(.80, .72, .60), noir=(.016, .013, .012), brun=(.13, .055, .020),
            gris=(.26, .22, .18), larme=(.085, .040, .020))

# Une tête : tout est dans le repère du crâne, museau vers -Y, yeux à la hauteur 0.
AGES = {
    # six semaines : laine brune, museau court, grands yeux, petite queue pointue
    'renardeau': dict(ech=.55, museau=.054, bout=.0084, crane=(.0350, .0430, .0340), front=.0235, joue=.90, oeil=.0112, ecart=.0232, oreille=(.068, .0265), ouv=1.0, pup=1.12,
                      iris=(.190, .085, .024), poil=1.0, tete=1.50, corps=.92, pelage=.95, queue=.72),
    # quatre mois : tout en pattes et en oreilles
    'jeune': dict(ech=.78, museau=.062, bout=.0082, crane=(.0345, .0440, .0325), front=.0230, joue=.94, oeil=.0116, ecart=.0236, oreille=(.090, .0300), ouv=.98, pup=1.18,
                  iris=(.26, .115, .022), poil=.85, tete=1.24, corps=.88, pelage=.72, queue=.78, haut=1.10),
    'adulte': dict(ech=1.0, museau=.073, bout=.0080, crane=(.0345, .0460, .0325), front=.0225, joue=1.0, oeil=.0106, ecart=.0240, oreille=(.080, .0275), ouv=.94, pup=1.10,
                   iris=(.31, .105, .013), poil=1.0, tete=1.14, corps=1.0, pelage=1.0, queue=1.0),
    # le grand manteau d'hiver : collerette, queue immense
    'hiver': dict(ech=1.10, museau=.072, bout=.0082, crane=(.0350, .0465, .0330), front=.0230, joue=1.10, oeil=.0106, ecart=.0240, oreille=(.072, .0275), ouv=.92, pup=1.10,
                  iris=(.33, .110, .012), poil=1.45, tete=1.14, corps=1.13, pelage=1.45, queue=1.34),
}
LAINE = dict(ROUX, queue=(.135, .050, .018), roux=(.270, .082, .020), dos=(.105, .046, .021), flanc=(.140, .062, .027), clair=(.50, .39, .28), noir=(.026, .019, .015), larme=(.05, .028, .018))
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
    f.oeuf((0, .014, .006), (cx, cy, cz), poil=.010 * p, teinte='roux', sens=(0, 1, .1))
    f.cone((0, -.014, .012), (0, .020, .022), a['front'], a['front'] * .9, k=.02, poil=.007 * p, teinte='roux')
    j = a['joue']
    # arcade et pommette
    f.paire('cone', (.011, y0 + .002, .0125), (.025, y0 + .015, .0150), .0055, .0080, k=.014, poil=.0045 * p, teinte='roux')
    f.paire('cone', (.019, y0 + .006, -.013), (.036 * j, .010, -.016), .0120, .0175, k=.016, poil=.013 * p, teinte='clair', sens=(.40, .8, -.40))
    f.paire('cone', (.033 * j, .008, -.018), (.041 * j, .034, -.030), .0150, .0120, k=.018, poil=.036 * p, teinte='clair', sens=(.36, .60, -.72))
    f.paire('cone', (.032, .012, .004), (.039, .036, -.006), .0150, .0125, k=.018, poil=.027 * p, teinte='roux', sens=(.42, .80, -.42))
    # museau : chanfrein, babines, mâchoire
    f.cone((0, yb + .006, -.0255), (0, y0 - .002, -.0050), b * .95, .0125, k=.010, poil=.0030 * p, teinte='roux')
    f.cone((0, y0 - .006, -.0035), (0, y0 + .018, .012), .0115, .0210, k=.012, poil=.0045 * p, teinte='roux')
    f.paire('cone', (.0042, yb + .009, -.0322), (.0130, y0 + .004, -.0225), b * .74, .0105, k=.009, poil=.0036 * p, teinte='clair')
    f.cone((0, yb + .017, -.0415), (0, y0 + .022, -.0365), b * .56, .0125, k=.007, poil=.0050 * p, teinte='clair', sens=(0, 1, -.15))
    f.cone((0, y0 + .015, -.036), (0, .030, -.044), .016, .022, k=.02, poil=.026 * p, teinte='clair', sens=(0, .55, -.85))
    return f


def oeil(a, sg):
    """centre et regard de l'œil"""
    c = np.array([sg * (a['ecart'] - .0008), -.0268 + (a['oeil'] - .0094) * .9 + .0012, .0010])
    d = norme(np.array([sg * .52, -.84, .07]))
    return c, d


def matiere_iris(col, R, pup=1.0):
    """Iris ambré, pupille verticale, limbe sombre, cornée brillante. Le regard est -Y dans le repère de l'œil."""
    m = bpy.data.materials.new('iris')
    m.use_nodes = True
    N, L = m.node_tree.nodes, m.node_tree.links
    b = N['Principled BSDF']
    b.inputs['Roughness'].default_value = .30
    b.inputs['Specular IOR Level'].default_value = 0
    b.inputs['Coat Weight'].default_value = 1
    b.inputs['Coat Roughness'].default_value = .02
    b.inputs['Coat IOR'].default_value = 1.6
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
    v = v + .24 * u + np.where(u < -.6, (u + .6) * .45, 0)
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
    f = tete(a)
    V, F = f.peau(.0014)
    y0, yb = -.030, -.030 - a['museau']
    p = a['poil']
    R3 = np.array(M.to_3x3())
    P_ = lambda q: np.asarray(q) @ R3.T + np.array(M.translation)

    def couleur(P, C):
        """le masque : blanc sous la ligne babine-joue, larme sombre, chanfrein roux"""
        x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
        n = bruit(P, 260, 3) * .0016
        ligne = np.interp(y, [yb, y0 - .030, y0 - .004, y0 + .014, .02, .05], [-.0275, -.0225, -.0155, -.0140, -.0175, -.0340])
        blanc = np.clip((ligne + n - z) / .004 + .5, 0, 1)
        blanc = blanc * np.clip((.060 - y) / .02, 0, 1)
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
        q = np.exp(-(d / .0013) ** 2)[:, None] * .94
        C2 = C2 * (1 - q) + np.array(T['noir']) * q
        # sourcils plus clairs, nuque plus sombre
        q = (np.exp(-((x - .017) / .006) ** 2 - ((z - .0165) / .005) ** 2) * (y < 0) * .12)[:, None]
        C2 = C2 * (1 - q) + np.array(T['clair']) * q
        return C2
    G, L, C = f.guide(V, T)
    peau = objet('tete', P_(V), F, m['peau'], couleur(V, C) * .45)
    n = int(150000 * dense)
    P, N = semis(V, F, n, r)
    N = f.normale(P)
    G, L, C = f.guide(P, T, .005)
    C = couleur(P, C)
    # poil ras autour des yeux et de la truffe
    q = P * [1, 1, 1]
    ras = np.ones(len(P))
    garde = np.ones(len(P), bool)
    for sg in (1, -1):
        c, d = oeil(a, sg)
        e = np.linalg.norm(q - c, axis=1)
        ras = np.minimum(ras, np.clip((e - a['oeil'] * 1.02) / .012, .10, 1))
        garde &= e > a['oeil'] * 1.06
        bord = np.exp(-(np.clip(e - a['oeil'] * 1.1, 0, None) / .0032) ** 2)[:, None] * .85
        C = C * (1 - bord) + np.array(T['noir']) * bord
    e = np.linalg.norm(P - [0, yb - .002, -.0250], axis=1)
    ras = np.minimum(ras, np.clip((e - .006) / .02, .25, 1))
    garde &= e > .0088
    L = L * ras
    C = C * (1 + r.normal(0, .13, (len(P), 1)))
    long_ = L > .008
    k = garde & ~long_
    poser_poil('poil-face', P_(P[k]), N[k] @ R3.T, G[k] @ R3.T, L[k], C[k], m['poil'], r, couche=.80, rayon=.00020, k=4, meche=.25, taille=.004, fouillis=.10, tombe=.0, courbe=.15)
    k = garde & long_
    poser_poil('poil-tete', P_(P[k]), N[k] @ R3.T, G[k] @ R3.T, L[k], C[k], m['poil'], r, couche=.70, rayon=.00026, k=6, meche=.55, taille=.0075, fouillis=.14, tombe=.08, courbe=.25)
    # yeux
    iris = matiere_iris(a['iris'], a['oeil'], a.get('pup', 1))
    for sg in (1, -1):
        c, d = oeil(a, sg)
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
    oreilles(a, M, T, m, r, dense)
    # moustaches
    for sg in (1, -1):
        for i in range(9):
            x, y, z = .0088 + .0008 * (i % 3), yb + .014 + .0045 * (i // 3), -.0270 - .0030 * (i % 3)
            u = np.array([sg * (.055 + .010 * r.random()), .020 + .010 * (i // 3) + .010 * r.random(), .012 - .012 * (i % 3) + .008 * r.random()]) * a['ech']
            a0 = np.array([sg * x, y, z])
            tube('moustache', [tuple(P_(a0)), tuple(P_(a0 + u * .5 + [0, 0, .004])), tuple(P_(a0 + u))], .00013, m['crin'])
    return peau


def truffe(a, M, m):
    """La truffe : cuir noir, deux narines en virgule, sillon."""
    yb = -.030 - a['museau']
    b = a['bout'] / .0088
    f = Champ()
    c = np.array([0, yb - .0005, -.0250])
    f.oeuf(c + [0, 0, .0006], (.0078 * b, .0062 * b, .0058 * b), k=.002)
    f.paire('oeuf', tuple(c + [.0042 * b, -.0008, -.0006]), (.0040 * b, .0052 * b, .0046 * b), k=.0025)
    f.oeuf(c + [0, .0012, -.0052 * b], (.0036 * b, .0045 * b, .0038 * b), k=.003)
    f.paire('cone', tuple(c + np.array([.0036, -.0068, .0004]) * b), tuple(c + np.array([.0066, -.0048, -.0018]) * b), .0013 * b, .0011 * b, k=.0012, creux=True)
    f.cone(tuple(c + np.array([0, -.0075, .0025]) * b), tuple(c + np.array([0, -.0058, -.0090]) * b), .0005, .0005, k=.0012, creux=True)
    V, F = f.peau(.00035)
    R3 = np.array(M.to_3x3())
    objet('truffe', V @ R3.T + np.array(M.translation), F, m['truffe'])


def oreilles(a, M, T, m, r, dense):
    H, W = a['oreille']
    R3 = np.array(M.to_3x3())
    P_ = lambda q: np.asarray(q) @ R3.T + np.array(M.translation)
    for sg in (1, -1):
        base = np.array([sg * .0275, .012, .024])
        ax = norme(np.array([sg * .30, .06, .95]))
        av = np.array([sg * .22, -.97, .0])
        av = norme(av - ax * (av @ ax))
        la = np.cross(ax, av) * sg                       # vers l'extérieur
        nu, nv = 41, 30
        V = np.zeros((nv, nu, 3))
        for i in range(nv):
            q = i / (nv - 1)
            w = W * (np.interp(q, [0, .12, .3, .55, .8, .94, 1], [.82, .97, 1, .80, .44, .18, .02]))
            for j in range(nu):
                t = math.radians(-112 + 224 * j / (nu - 1))
                prof = .62 * (1 - .55 * q)
                V[i, j] = base + ax * (H * q - .010) + la * math.sin(t) * w - av * (math.cos(t) * w * prof - w * .16) - av * .010 * q * q
        F = np.array([[i * nu + j, i * nu + j + 1, (i + 1) * nu + j + 1, (i + 1) * nu + j] for i in range(nv - 1) for j in range(nu - 1)])
        X = V.reshape(-1, 3)
        qv = np.repeat(np.linspace(0, 1, nv), nu)
        o = objet('oreille', P_(X), F, m['peau'], np.tile([.22, .13, .095], (len(X), 1)))
        o.modifiers.new('t', 'SOLIDIFY').thickness = .0012
        n = int(26000 * dense)
        u, v = r.random(n) ** .9, r.random(n)
        i, j = np.minimum((u * (nv - 1)).astype(int), nv - 2), np.minimum((v * (nu - 1)).astype(int), nu - 2)
        fu, fv = (u * (nv - 1) - i)[:, None], (v * (nu - 1) - j)[:, None]
        P = (V[i, j] * (1 - fv) + V[i, j + 1] * fv) * (1 - fu) + (V[i + 1, j] * (1 - fv) + V[i + 1, j + 1] * fv) * fu
        N = norme(np.cross(V[i, j + 1] - V[i, j], V[i + 1, j] - V[i, j]))
        axe = base + ax * (H * u[:, None]) + av * W * .30
        N = N * np.sign(((P - axe) * N).sum(1))[:, None]        # vers le dos
        bord = np.abs(v - .5) * 2
        # dos : noir velouté, roux vers la base
        noir = np.clip((u - .16 + bruit(P, 160, 5) * .05) / .16, 0, 1)[:, None]
        C = np.array(T['roux']) * .8 * (1 - noir) + np.array(T['noir']) * 1.3 * noir
        poser_poil('poil-oreille', P_(P), N @ R3.T, np.tile(R3 @ ax, (n, 1)), np.full(n, .0055) * (1 - .35 * u), C * (1 + r.normal(0, .15, (n, 1))), m['poil'], r,
                   couche=.82, rayon=.00020, k=4, meche=.2, taille=.004, fouillis=.10, tombe=0, courbe=.1)
        # intérieur : longs poils crème qui partent des bords et se croisent
        k = r.random(n) < .95
        k &= u < .97
        Pi, Ni, ui, bi, vi = P[k], -N[k], u[k], bord[k], v[k]
        vers = -np.sign(vi - .5)[:, None] * la * (sg if False else 1)
        G = norme(ax * .80 + vers * (.75 * bi[:, None]))
        L = np.interp(bi, [0, .45, .75, .9, 1], [.010, .012, .022, .013, .006]) * (1.08 - .66 * ui) * (H / .08)
        C = np.array(T['clair']) * (.86 + .22 * bi[:, None])
        poser_poil('creme', P_(Pi), Ni @ R3.T, G @ R3.T, L, C * (1 + r.normal(0, .10, (len(Pi), 1))), m['poil'], r, couche=.70, rayon=.00020, k=5, meche=.45, taille=.006,
                   fouillis=.14, tombe=0, courbe=.2)


# ------------------------------------------------------------------ le corps
def patte(f, pts, bout, teinte, noir, poil=.008, k=.018, orteils=True, e=1.0):
    """Un membre : la chaîne pts (x, y, z, r) descend jusqu'au pied posé en bout, orteils vers -Y. Sous la hauteur « noir », le poil est noir."""
    for p, q in zip(pts, pts[1:]):
        t = 'noir' if (p[2] + q[2]) / 2 < noir else teinte
        f.cone(p[:3], q[:3], p[3], q[3], k=k, poil=poil * (1 if t == 'noir' else 1.5), teinte=t)
    x, y, z = bout
    p = pts[-1]
    f.cone(p[:3], (x, y + .012 * e, z + .010 * e), p[3], .0125 * e, k=.012 * e, poil=poil * .7, teinte='noir', sens=(0, -.7, -.7))
    f.oeuf((x, y, z + .010 * e), (.0165 * e, .021 * e, .0125 * e), k=.012 * e, poil=.0050 * e, teinte='noir', sens=(0, -1, -.15))
    if orteils:
        for i, (dx, dy) in enumerate(((-.0110, -.012), (-.0040, -.0190), (.0040, -.0190), (.0110, -.012))):
            f.oeuf((x + dx * e, y + dy * e, z + .0082 * e), (.0056 * e, .0098 * e, .0080 * e), k=.0030 * e, poil=.0040 * e, teinte='noir', sens=(0, -1, -.2))
    return f


def griffes(pieds, m, e=1.0):
    for x, y, z in pieds:
        for dx, dy in ((-.0110, -.012), (-.0040, -.0190), (.0040, -.0190), (.0110, -.012)):
            a = np.array([x + dx * e, y + (dy - .0085) * e, z + .0085 * e])
            tube('griffe', [tuple(a), tuple(a + np.array([0, -.0050, -.0014]) * e), tuple(a + np.array([0, -.0085, -.0052]) * e)], .0011 * e, m['griffe'])


def queue(f, pts, poil, blanc=.24):
    """pts : (x, y, z, r) de la croupe au bout ; le poil s'allonge au milieu, le bout est blanc"""
    n = len(pts) - 1
    for i, (p, q) in enumerate(zip(pts, pts[1:])):
        t = (i + .5) / n
        f.cone(p[:3], q[:3], p[3], q[3], k=.03, poil=poil * (.55 + .62 * math.sin(math.pi * min(1, t * 1.15)) ** .8), teinte='clair' if t > 1 - blanc else 'queue')


def assis(a):
    """Assis, dressé, pattes avant jointes, la queue ramenée sur le côté."""
    p = a['pelage']
    g = a['corps']                    # embonpoint du pelage et du corps
    f = Champ()
    f.oeuf((0, .085, .115), (.088 * g, .098, .100), k=.05, poil=.034 * p, teinte='dos', sens=(0, .35, -.9))                                   # croupe
    f.oeuf((0, .030, .205), (.074 * g, .080, .098), k=.06, poil=.034 * p, teinte='flanc', sens=(0, .35, -.9), rot=Matrix.Rotation(.42, 3, 'X'))     # flancs
    f.oeuf((0, -.022, .292), (.066 * g, .070, .088), k=.05, poil=.034 * p, teinte='dos', sens=(0, .30, -.92), rot=Matrix.Rotation(.30, 3, 'X'))    # poitrail
    f.cone((0, -.040, .432), (0, -.028, .330), .052, .062 * g, k=.04, poil=.034 * p, teinte='roux', sens=(0, .25, -.95))                    # cou
    f.cone((0, -.066, .418), (0, -.082, .335), .041, .044 * g, k=.035, poil=.044 * p, teinte='clair', sens=(0, -.10, -1))                  # jabot
    f.cone((0, -.082, .335), (0, -.070, .245), .040 * g, .030, k=.035, poil=.040 * p, teinte='clair', sens=(0, -.04, -1))
    f.cone((0, -.055, .240), (0, .010, .110), .034, .040, k=.03, poil=.022 * p, teinte='clair', sens=(0, 0, -1))
    # cuisses repliées, pieds arrière
    f.paire('oeuf', (.064, .050, .098), (.046 * g, .078, .076), k=.030, poil=.028 * p, teinte='flanc', sens=(.12, -.10, -1), rot=Matrix.Rotation(-.35, 3, 'X'))
    f.paire('cone', (.078, -.010, .080), (.082, -.052, .050), .044, .030, k=.03, poil=.018 * p, teinte='roux', sens=(.05, -.3, -.9))
    for sg in (1, -1):
        patte(f, [(sg * .080, .030, .022, .018), (sg * .080, -.048, .020, .0165)], (sg * .080, -.088, 0), 'roux', .1, k=.02)
    # épaules et pattes avant
    f.paire('cone', (.040, -.040, .312), (.046, -.050, .205), .036 * g, .026, k=.03, poil=.020 * p, teinte='roux', sens=(0, .1, -1))
    for sg in (1, -1):
        patte(f, [(sg * .044, -.050, .215, .0245), (sg * .037, -.066, .150, .0180), (sg * .032, -.082, .088, .0146), (sg * .030, -.090, .040, .0130)], (sg * .030, -.106, 0), 'roux', .130)
    s = a.get('cote', 1)
    q = a['queue']
    pts = [(0, .150, .070, .026), (s * .060, .178, .055, .034 * q), (s * .125, .155, .052, .043 * q), (s * .165, .085, .052, .049 * q), (s * .172, .000, .052, .048 * q), (s * .150, -.075, .048, .040 * q),
           (s * .112, -.128, .040, .028 * q), (s * .072, -.158, .030, .012)]
    queue(f, pts, .046 * p)
    M = Matrix.Translation(Vector((0, -.066, .462)))
    pieds = [(sg * .080, -.088, 0) for sg in (1, -1)] + [(sg * .030, -.106, 0) for sg in (1, -1)]

    def bavette(P, N, C, T):
        """le jabot blanc déborde un peu, avec un bord irrégulier"""
        x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
        n = bruit(P, 70, 2) * .009
        l = np.interp(z, [.13, .20, .28, .36, .42], [.016, .022, .034, .040, .040])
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
    f.cone((0, -.128, z0 + .005), (0, -.060, z0 - .040), .050 * g, .046 * g, k=.05, poil=.036 * p, teinte='clair', sens=(0, .35, -.9))                    # poitrail
    f.cone((0, -.050, z0 - .055), (0, .160, z0 - .030), .030, .026, k=.04, poil=.020 * p, teinte='clair', sens=(0, 1, -.3))                            # ventre
    f.cone((0, -.236, z0 + .132), (0, -.130, z0 + .050), .050, .062 * g, k=.045, poil=.034 * p, teinte='roux', sens=(0, .80, -.55))                     # cou
    f.cone((0, -.250, z0 + .110), (0, -.166, z0 + .018), .040, .046 * g, k=.035, poil=.042 * p, teinte='clair', sens=(0, .35, -.92))                    # jabot
    pieds = []
    for sg in (1, -1):
        lev = a.get('leve') and sg == a['leve']
        dy = a.get('pas', (0, 0))[0 if sg > 0 else 1]
        f.cone((sg * .040, -.105, z0 + .015), (sg * .046, -.088, .225 * h), .042 * g, .026, k=.035, poil=.022 * p, teinte='roux', sens=(0, .3, -.95))
        if lev:
            pts = [(sg * .046, -.088, .228 * h, .0255), (sg * .044, -.150, .165 * h, .0160), (sg * .040, -.172, .150 * h, .0135), (sg * .038, -.158, .098 * h, .0122)]
            b = (sg * .038, -.160, .066 * h)
        else:
            pts = [(sg * .046, -.088, .228 * h, .0255), (sg * .042, -.108 + dy * .5, .150 * h, .0168), (sg * .040, -.118 + dy * .9, .088 * h, .0140), (sg * .038, -.116 + dy, .040, .0126)]
            b = (sg * .038, -.134 + dy, 0)
        patte(f, pts, b, 'roux', .175 * h)
        pieds.append(b)
        dy = a.get('pas_ar', (0, 0))[0 if sg > 0 else 1]
        f.oeuf((sg * .036, .222, z0 - .058), (.038 * g, .066, .090), k=.040, poil=.026 * p, teinte='flanc', sens=(0, .35, -.95), rot=Matrix.Rotation(.30, 3, 'X'))
        pts = [(sg * .046, .190 + dy * .3, .215 * h, .040), (sg * .046, .238 + dy * .7, .160 * h, .0265), (sg * .045, .290 + dy, .112 * h, .0150), (sg * .044, .288 + dy, .070 * h, .0128), (sg * .043, .272 + dy, .036, .0125)]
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
    f.cone((0, -.022, .290), (0, -.014, .200), .054, .064 * g, k=.04, poil=.028 * p, teinte='dos', sens=(0, .2, -1))
    f.cone((0, -.048, .280), (0, -.056, .190), .042, .046 * g, k=.035, poil=.034 * p, teinte='clair', sens=(0, -.05, -1))
    f.cone((0, -.056, .190), (0, -.020, .100), .044 * g, .044, k=.035, poil=.024 * p, teinte='clair', sens=(0, 0, -1))
    f.paire('oeuf', (.064, .022, .074), (.044 * g, .070, .062), k=.030, poil=.024 * p, teinte='flanc', sens=(.12, -.10, -1), rot=Matrix.Rotation(-.3, 3, 'X'))
    for sg in (1, -1):
        patte(f, [(sg * .076, .010, .024, .021), (sg * .074, -.050, .021, .0195)], (sg * .076, -.086, 0), 'roux', .1, k=.02, e=1.16)
    f.paire('cone', (.040, -.030, .190), (.042, -.044, .125), .032 * g, .026, k=.03, poil=.018 * p, teinte='flanc', sens=(0, .1, -1))
    for sg in (1, -1):
        patte(f, [(sg * .040, -.044, .135, .0260), (sg * .034, -.066, .085, .0200), (sg * .031, -.080, .042, .0175)], (sg * .031, -.098, 0), 'flanc', .110, e=1.16)
    s, q = a.get('cote', 1), a['queue']
    pts = [(0, .135, .050, .026), (s * .062, .158, .038, .034 * q), (s * .122, .128, .034, .038 * q), (s * .150, .062, .032, .036 * q), (s * .150, -.004, .029, .028 * q), (s * .134, -.052, .024, .018 * q), (s * .118, -.084, .019, .007)]
    queue(f, pts, .034 * p, blanc=.18)
    M = Matrix.Translation(Vector((0, -.050, .322)))
    pieds = [(sg * .076, -.086, 0) for sg in (1, -1)] + [(sg * .031, -.098, 0) for sg in (1, -1)]

    def bavette(P, N, C, T):
        x, z = np.abs(P[:, 0]), P[:, 2]
        k = np.clip((np.interp(z, [.10, .18, .26], [.020, .034, .040]) + bruit(P, 70, 2) * .010 - x) / .014 + .5, 0, 1) * np.clip((-N[:, 1] - .10) / .25, 0, 1) * (z > .11) * (P[:, 1] < -.01) * .8
        return C * (1 - k[:, None]) + np.array(T['clair']) * k[:, None]
    return f, M, pieds, bavette


POSES = dict(assis=assis, debout=debout, petit=petit)


def renard(a, pose, T, lacet=0, tangage=0, roulis=0, graine=4, dense=1.0):
    r = np.random.default_rng(graine)
    m = matieres()
    e = a['ech']
    f, M, pieds, bavette = POSES[pose](a)
    t = a['tete']
    M = M @ Matrix.Rotation(math.radians(lacet), 4, 'Z') @ Matrix.Rotation(math.radians(tangage), 4, 'X') @ Matrix.Rotation(math.radians(roulis), 4, 'Y') @ Matrix.Scale(t, 4)
    # la nuque rejoint le crâne, où que la tête se tourne
    n0, n1 = np.array(M @ Vector((0, .012, -.012))), np.array(M @ Vector((0, .020, -.050)))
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
    k = tete(a).champ(q) > .0035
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
    k = court
    poser_poil('poil-court', P[k], N[k], G[k], Ld[k], C[k], m['poil'], r, couche=.80, rayon=.00026, k=4, meche=.25, taille=.005, fouillis=.10, tombe=.02, courbe=.15, sol=0)
    k = ~court
    poser_poil('poil-long', P[k], N[k], G[k], Ld[k], C[k], m['poil'], r, couche=np.where(duvet[k], .62, .74), rayon=.00036, k=6, meche=.62, taille=.012, fouillis=.13, tombe=.14, courbe=.28, sol=0)
    griffes(pieds, m)
    poser_tete(a, M, T, m, r, dense)
    if e != 1:
        v = bpy.data.objects.new('echelle', None)
        lier(v)
        for o in list(bpy.data.objects):
            if o.parent is None and o is not v:
                o.parent = v
        v.scale = (e, e, e)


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


def tertre(e, r, c=(0, .06, 0), rx=.30, ry=.34, dense=1.0):
    """L'herbe couchée où il se tient, clairsemée au bord : elle se fond dans celle du belvédère (aube.py). z = 0 sous les pattes."""
    f = Champ()
    c = np.array(c, float)
    f.oeuf((c + [0, 0, -.030]) * e, (rx * 1.25 * e, ry * 1.25 * e, .030 * e), k=.02 * e)
    V, F = f.peau(.010 * e)
    o = objet('butte', V, F, matiere_peau('terre', .95), np.tile((.030, .027, .010), (len(V), 1)))
    o.visible_camera = False                                        # elle ne fait que porter l'ombre et renvoyer la lumière
    h = matiere_poil('herbe', .55, .5, .35)
    for nom, n, l, ray, k in (('ras', 26000, .020, .0011, 4), ('brins', 5200, .050, .0012, 5)):
        P, N = semis(V, F, int(n * 2 * dense), r)
        bord = np.hypot((P[:, 0] / e - c[0]) / rx, (P[:, 1] / e - c[1]) / ry) + .16 * bruit(P / e, 9, 8)
        g = (P[:, 2] > -.022 * e) & (r.random(len(P)) < np.clip((1.15 - bord) / .75, 0, 1) ** 1.3 * (1 if nom == 'ras' else np.clip((bord - .50) * 2.2, .015, 1)))
        P, bord = P[g], bord[g]
        b = (.5 + .5 * bruit(P / e, 11, 8))[:, None]
        C = np.array([.0150, .0135, .0014]) * (1 - b) + np.array([.042, .030, .0040]) * b
        N = np.tile([0, 0, 1.0], (len(P), 1))
        poser_poil(nom, P, N, r.normal(0, 1, P.shape), r.uniform(.5, 1.25, len(P)) * l * e, C * r.uniform(.6, 1.4, (len(P), 1)), h, r, couche=.30, rayon=ray * e, k=k, meche=.30, taille=.010 * e, fouillis=.30, tombe=.12)


if __name__ == '__main__':
    p = argparse.ArgumentParser()
    p.add_argument('quoi')
    p.add_argument('--spp', type=int, default=32)
    p.add_argument('--taille', type=int, default=600)
    p.add_argument('--dense', type=float, default=1)
    p.add_argument('--angle', type=float, default=28)
    p.add_argument('--age', default='adulte')
    p.add_argument('--sol', action='store_true')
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
        for g in (a.angle, 0, 82):
            t = math.radians(g)
            camera((.75 * math.sin(t), -.75 * math.cos(t), .06), (0, -.012, .012), 95)
            rendre(travail(f'r-tete-{int(g)}.png'))
        sys.exit()
    t = math.radians(a.angle)
    e = AGES[a.age]['ech']
    c = np.array((0, 0, .21) if a.quoi == 'petit' else (0, 0, .28) if a.quoi == 'assis' else (0, .12, .26))
    d = 1.75 if a.quoi == 'petit' else 2.35 if a.quoi == 'assis' else 3.0
    oeil_ = c + np.array([d * math.sin(t), -d * math.cos(t), d * .06])
    renard(dict(AGES[a.age], regard=tuple(oeil_)), a.quoi, TEINTES[a.age], a.lacet, a.tangage, a.roulis, dense=a.dense)
    if a.sol:
        tertre(e, r, *(((0, .06, 0), .24, .25) if a.quoi == 'petit' else ((0, .07, 0), .27, .30) if a.quoi == 'assis' else ((0, .12, 0), .30, .44)), dense=a.dense)
        c = c - [0, 0, .02]
    studio(e)
    camera(oeil_ * e, c * e, 88 if a.sol else 100)
    reglages_rendu(a.taille, a.taille, a.spp, transparent=True, rebonds=8)
    bpy.context.scene.cycles_curves.shape = 'RIBBONS'
    rendre(travail(f'{a.nom or f"r-{a.age}-{a.quoi}-{int(a.angle)}"}.png'))
