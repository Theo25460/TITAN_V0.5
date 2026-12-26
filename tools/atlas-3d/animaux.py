"""Le renard de brume et le cerf des racines, entièrement modélisés en code.

Renard : capsules effilées à union lisse (champ de distance), maillage par « marching cubes », puis fourrure en courbes qui suit les membres.
Cerf : squelette de racines torsadées, bois ramifiés, mousse. Les yeux portent les matières « oeil-renard » et « oeil-cerf » (éteintes ici,
allumées par epreuves.py). Les animaux regardent vers -Y.
usage : animaux.py nom...   écrit travail/blend/<nom>.blend
"""
from communs import *
import bpy
from mathutils import Matrix, Vector
from human import mat, mesh, grid, tube
from personnages import semis


# ------------------------------------------------------------------ champ de distance
class Forme:
    def __init__(s):
        s.c = []

    def os(s, a, b, ra, rb, k=.03, poil=.02, teinte=0, lisse=True):
        """capsule effilée de a vers b ; le poil se couche de a vers b"""
        s.c.append((np.array(a, float), np.array(b, float), ra, rb, k, poil, teinte))
        return s

    def chaine(s, pts, k=.03, poil=.02, teinte=0):
        """pts : liste de (x, y, z, r)"""
        for p, q in zip(pts, pts[1:]):
            s.os(p[:3], q[:3], p[3], q[3], k, poil, teinte)
        return s

    def paire(s, pts, **o):
        for sg in (-1, 1):
            s.chaine([(sg * p[0], *p[1:]) for p in pts], **o)
        return s

    @staticmethod
    def capsule(P, a, b, ra, rb):
        ab = b - a
        t = np.clip(((P - a) @ ab) / max(ab @ ab, 1e-9), 0, 1)
        return np.linalg.norm(P - a - t[..., None] * ab, axis=-1) - (ra + (rb - ra) * t)

    def champ(s, P):
        d = None
        for a, b, ra, rb, k, *_ in s.c:
            e = s.capsule(P, a, b, ra, rb)
            if d is None:
                d = e
            else:
                h = np.clip(.5 + .5 * (d - e) / k, 0, 1)
                d = d * (1 - h) + e * h - k * h * (1 - h)
        return d

    def maillage(s, pas=.006):
        from skimage.measure import marching_cubes
        lo = np.min([np.minimum(c[0] - c[2], c[1] - c[3]) for c in s.c], 0) - .05
        hi = np.max([np.maximum(c[0] + c[2], c[1] + c[3]) for c in s.c], 0) + .05
        ax = [np.arange(l, h, pas, dtype=np.float32) for l, h in zip(lo, hi)]
        G = np.stack(np.meshgrid(*ax, indexing='ij'), -1)
        D = np.concatenate([s.champ(g) for g in np.array_split(G, 8)])
        v, f, _, _ = marching_cubes(D, 0, spacing=(pas,) * 3)
        return v + lo, f[:, ::-1]

    def guide(s, P):
        """direction, longueur de poil et teinte de la capsule la plus proche, fondues entre voisines"""
        W, D, L, T = 0, 0, 0, 0
        for a, b, ra, rb, k, po, te in s.c:
            w = np.exp(-np.clip(s.capsule(P, a, b, ra, rb), 0, None) / .012)[:, None] + 1e-9
            u = (b - a) / (np.linalg.norm(b - a) + 1e-9)
            W, D, L = W + w, D + w * u, L + w * po
            T = T + w * np.eye(4)[te]
        D = D / W
        return D / (np.linalg.norm(D, axis=1, keepdims=True) + 1e-9), (L / W)[:, 0], T / W


def objet(nom, V, F, m, lisse=True):
    me = bpy.data.meshes.new(nom)
    me.from_pydata(np.asarray(V).tolist(), [], np.asarray(F).tolist())
    me.update()
    if lisse:
        me.shade_smooth()
    me.materials.append(m)
    o = bpy.data.objects.new(nom, me)
    bpy.context.collection.objects.link(o)
    return o


# ------------------------------------------------------------------ renard
BRUME = np.array([(.185, .218, .254),    # dos : gris de brume
                  (.640, .655, .665),    # poitrail, joues, bout de queue
                  (.075, .084, .096),    # pattes, dos des oreilles
                  (.285, .315, .345)])   # flancs


def matiere_poil(nom='poil'):
    m = mat(nom, (.4, .42, .43), .62, sheen=.0, var=0)
    N, L = m.node_tree.nodes, m.node_tree.links
    a = N.new('ShaderNodeAttribute')
    a.attribute_name = 'teinte'
    L.new(a.outputs['Color'], N['Principled BSDF'].inputs['Base Color'])
    return m


def fourrure(nom, P, Nn, G, L, C, m, r, couche=.62, rayon=.00062, k=5, ebouriffe=.13):
    n = len(P)
    G = G - Nn * (G * Nn).sum(1, keepdims=True)
    G /= np.linalg.norm(G, axis=1, keepdims=True) + 1e-9
    d = Nn * (1 - couche) + G * couche + r.normal(0, ebouriffe, (n, 3))
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    l = (L * r.uniform(.65, 1.3, n))[:, None]
    t = np.linspace(0, 1, k)
    X = np.stack([P + d * l * q + (G * .30 + np.array([0, 0, -.16])) * l * q * q - Nn * l * .10 * q * q for q in t], 1)
    X[..., 2] = np.maximum(X[..., 2], .002)
    c = bpy.data.hair_curves.new(nom)
    c.add_curves([k] * n)
    c.attributes['position'].data.foreach_set('vector', X.astype(np.float32).ravel())
    a = c.attributes.new('radius', 'FLOAT', 'POINT')
    ep = rayon * np.clip(L / .025, .55, 1.25)[:, None] * np.array([1, .95, .8, .5, .12])[None]
    a.data.foreach_set('value', ep.astype(np.float32).ravel())
    a = c.attributes.new('teinte', 'FLOAT_COLOR', 'CURVE')
    a.data.foreach_set('color', np.c_[C, np.ones(n)].astype(np.float32).ravel())
    c.materials.append(m)
    o = bpy.data.objects.new(nom, c)
    bpy.context.collection.objects.link(o)
    return o


# Deux têtes, dans le même repère local (museau vers -Y). « ronde » : les renards des scènes, vus de dos ou de loin. « fine » : le gros plan de l'épreuve,
# museau long et mince, joues claires en pointe, yeux en amande rapprochés, oreilles basses et écartées.
# segments : (a, b, rayon a, rayon b, fondu, poil, teinte, en paire)
TETES = {
    'ronde': dict(
        segments=[((0, -.035, .020), (0, .035, .006), .050, .056, .03, .014, 0, False),          # crâne
                  ((0, -.060, .012), (0, -.020, .032), .034, .044, .02, .010, 0, False),         # front
                  ((0, -.128, -.022), (0, -.055, -.004), .0135, .031, .018, .006, 3, False),     # museau
                  ((0, -.118, -.034), (0, -.045, -.026), .0100, .026, .012, .007, 1, False),     # mâchoire
                  ((.022, -.055, -.012), (.047, .010, -.020), .025, .029, .022, .021, 1, True)], # joues
        truffe=((0, -.141, -.0165), .0125), oeil=(.0285, -.0755, .0165), regard=(.34, -.92, .10), biais=16,
        paupiere=(.0190, .0080, .0130), iris=(.0134, .0065, .0090), pupille=(.0034, .0030, .0080),
        oreille=((.036, .004, .050), (.30, .10, .95), .098, .0365), larmier=((.022, -.082, .010), (.011, -.118, -.010)),
        moustache=(.012, -.118, -.026, .060, -.105), blanc=False),
    'fine': dict(
        segments=[((0, -.030, .006), (0, .040, .000), .040, .046, .03, .010, 0, False),          # crâne plat
                  ((.020, -.022, .004), (.026, .020, .002), .030, .034, .03, .010, 0, True),     # tempes
                  ((0, -.098, -.006), (0, -.045, .018), .0165, .030, .024, .006, 0, False),      # chanfrein en pente douce
                  ((0, -.186, -.036), (0, -.080, -.010), .0088, .0215, .016, .0035, 3, False),   # museau
                  ((0, -.172, -.046), (0, -.055, -.032), .0070, .0190, .010, .0045, 1, False),   # mâchoire
                  ((.007, -.165, -.040), (.024, -.070, -.024), .0070, .0190, .012, .0050, 1, True),   # babines claires
                  ((.026, -.062, -.018), (.060, .006, -.022), .0215, .0150, .020, .017, 1, True),     # pommettes
                  ((.048, -.012, -.026), (.074, .030, -.044), .0140, .0045, .014, .018, 1, True)],    # pointe des joues
        truffe=((0, -.196, -.0355), .0098), oeil=(.0245, None, .0095), regard=(.50, -.84, .10), biais=17,
        paupiere=(.0186, .0068, .0104), iris=(.0140, .0062, .0080), pupille=(.0030, .0030, .0074),
        oreille=((.045, .016, .028), (.44, .12, .88), .100, .0375), larmier=((.0175, -.088, .003), (.0085, -.160, -.027)),
        moustache=(.008, -.160, -.038, .060, -.128), blanc=True)}


def tete_renard(f, c, lacet=0, tangage=0, tete='ronde'):
    """Ajoute la tête (repère local, museau vers -Y) au point c, tournée ; rend la matrice de passage."""
    M = Matrix.Translation(Vector(c)) @ Matrix.Rotation(math.radians(lacet), 4, 'Z') @ Matrix.Rotation(math.radians(tangage), 4, 'X')
    for a, b, ra, rb, k, poil, teinte, paire in TETES[tete]['segments']:
        for sg in ((-1, 1) if paire else (1,)):
            f.os(tuple(M @ Vector((sg * a[0], *a[1:]))), tuple(M @ Vector((sg * b[0], *b[1:]))), ra, rb, k, poil, teinte)
    return M


def finir_tete(M, m, r, t, oeil_y):
    """Oreilles, yeux, truffe."""
    P = lambda q: np.array(M @ Vector(q))
    R3 = np.array(M.to_3x3())
    truffe = mat('truffe', (.012, .012, .013), .30, var=.1)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=t['truffe'][1], location=tuple(P(t['truffe'][0])))
    o = bpy.context.object
    o.scale = (1.05, .85, .80)
    o.data.materials.append(truffe)
    o.data.shade_smooth()
    oeil = mat('oeil-renard', (.42, .20, .035), .08, var=.1)
    oeil.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value = 1
    pup = mat('pupille', (.004, .004, .004), .1, var=0)
    pau = mat('paupiere', (.012, .012, .014), .5, var=0)
    for sg in (-1, 1):
        c = np.array((sg * t['oeil'][0], oeil_y, t['oeil'][2]))
        d = np.array((sg * t['regard'][0], *t['regard'][1:]))
        d /= np.linalg.norm(d)
        for nom, off, e, mm in (('paupiere', -.0015, t['paupiere'], pau), ('oeil', .0030, t['iris'], oeil), ('pupille', .0070, t['pupille'], pup)):
            bpy.ops.mesh.primitive_uv_sphere_add(radius=1, segments=32, ring_count=16)
            o = bpy.context.object
            o.name = nom
            q = Vector(d).to_track_quat('-Y', 'Z').to_matrix().to_4x4() @ Matrix.Rotation(math.radians(sg * -t['biais'] * (.35 if nom == 'pupille' and t['blanc'] else 1)), 4, 'Y')
            o.matrix_world = M @ Matrix.Translation(Vector(c + d * off)) @ q @ Matrix.Diagonal((*e, 1))
            o.data.materials.append(mm)
            o.data.shade_smooth()
    # oreilles : cornets ouverts vers l'avant, dos sombre, intérieur clair
    PP, NN, GG, LL, CC = [], [], [], [], []
    for sg in (-1, 1):
        (bx, by, bz), (ox, oy, oz), lo, la_ = t['oreille']
        base = np.array((sg * bx, by, bz))
        ax = np.array((sg * ox, oy, oz))
        ax /= np.linalg.norm(ax)
        av = np.array((sg * .30, -.95, .0))
        av -= ax * (av @ ax)
        av /= np.linalg.norm(av)
        la = np.cross(ax, av)
        nu, nv = 25, 16
        V = np.zeros((nv, nu, 3))
        for i in range(nv):
            q = i / (nv - 1)
            w = la_ * (1 - q) ** .74 * (1 + .60 * q * (1 - q)) + .0004
            for j in range(nu):
                a = math.radians(-100 + 200 * j / (nu - 1))
                V[i, j] = base + ax * (lo * q - .012) + la * math.sin(a) * w - av * (math.cos(a) * w * .46 - w * .10)
        F = [[i * nu + j, i * nu + j + 1, (i + 1) * nu + j + 1, (i + 1) * nu + j] for i in range(nv - 1) for j in range(nu - 1)]
        W = np.array([P(q) for q in V.reshape(-1, 3)])
        o = objet('oreille', W, F, m)
        c = o.data.color_attributes.new('teinte', 'FLOAT_COLOR', 'POINT')
        c.data.foreach_set('color', np.tile([.20, .21, .23, 1], len(W)).astype(np.float32))
        o.modifiers.new('t', 'SOLIDIFY').thickness = .0022
        q, n = semis(W, F, 2600, r)
        ce = P(base + ax * .035 + av * .02)
        deh = np.sign(((q - ce) * n).sum(1))
        n = n * deh[:, None]
        for face, cou, lg in ((1, BRUME[2] * 1.15, .0075), (-1, BRUME[1] * .85, .0110)):
            k = slice(0, 1700) if face > 0 else slice(1700, 2600)
            PP.append(q[k]); NN.append(n[k] * face); GG.append(np.tile(R3 @ ax, (len(q[k]), 1)))
            LL.append(np.full(len(q[k]), lg)); CC.append(np.tile(cou, (len(q[k]), 1)))
    CC = np.concatenate(CC) * r.uniform(.75, 1.25, (sum(map(len, PP)), 1))
    fourrure('poil-oreille', np.concatenate(PP), np.concatenate(NN), np.concatenate(GG), np.concatenate(LL), CC, m, r, .80, .0006)
    # moustaches
    for sg in (-1, 1):
        for i in range(5):
            x, y, z, xb, yb = t['moustache']
            a = P((sg * x, y + .004 * i, z + .003 * (i % 3)))
            b = P((sg * (xb + .008 * (i % 3)), yb + .016 * i, z - .004 + .012 * (i - 2)))
            tube('moustache', [tuple(a), tuple((a + b) / 2 + [0, 0, .006]), tuple(b)], .00035, m)


def habiller(f, M, n, graine=0, pas=.006, ventre=None, tete='ronde'):
    """Maille la forme, colore, pose la fourrure."""
    r = np.random.default_rng(graine)
    V, F = f.maillage(pas)
    m = matiere_poil()
    o = objet('renard', V, F, m)
    P, N = semis(V, F, n, r)
    if (N * (P - P.mean(0))).sum() < 0:
        N = -N
    G, L, T = f.guide(P)
    # zone des yeux et de la truffe : poil très court
    I = M.inverted()
    q = np.array([tuple(I @ Vector(p)) for p in P])
    t = TETES[tete]
    ox, oy, oz = t['oeil']
    if oy is None:           # l'œil se pose sur la surface réelle de la tête
        k = (np.abs(np.abs(q[:, 0]) - ox) < .005) & (np.abs(q[:, 2] - oz) < .005) & (q[:, 1] < 0)
        oy = float(np.median(q[k, 1])) + .0015
    for sg in (-1, 1):
        d = np.linalg.norm((q - [sg * ox, oy - .001, oz]) / [1.35, 1, 1], axis=1)
        L = L * np.clip((d - .013) / .013, .05, 1)
    L = L * np.clip((np.linalg.norm(q - np.array(t['truffe'][0]), axis=1) - .010) / .02, .08, 1)
    C = T @ BRUME
    if ventre is not None:
        k = ventre(P, N)[:, None]
        C = C * (1 - k) + BRUME[1] * k
    if t['blanc']:           # joues, babines et menton clairs, sous une ligne qui monte du museau vers la pointe des joues
        x, y, z = np.abs(q[:, 0]), q[:, 1], q[:, 2]
        k = np.clip((np.interp(y, [-.19, -.09, -.04, .04], [-.036, -.018, -.004, .004]) - z) / .007, 0, 1) * np.clip((.060 - y) / .02, 0, 1) * (z > -.085)
        haut = np.clip((.070 - y) / .03, 0, 1) * np.clip((z + .03) / .02, 0, 1)      # front et tempes plus sombres : les joues ressortent
        C = C * (1 - .48 * (haut * (1 - k))[:, None])
        C = C * (1 - k[:, None]) + BRUME[1] * 1.25 * k[:, None]
        k = np.clip(1 - np.abs(x) / .012, 0, 1) * (y < -.06) * (z > -.034) * .5      # arête du museau plus sombre
        C = C * (1 - k[:, None]) + BRUME[0] * .8 * k[:, None]
    # masque : larmier sombre devant l'œil, chanfrein plus gris
    for sg in (-1, 1):
        a, b = (np.array([sg * v[0], v[1], v[2]]) for v in t['larmier'])
        d = Forme.capsule(q, a, b, .002, .001)
        k = np.exp(-np.clip(d, 0, None) / .005)[:, None] * .75
        C = C * (1 - k) + BRUME[2] * k
    def ombre_loin(p):
        """Tête fine : la joue éloignée (x < 0) est assombrie de 40 %, sinon la lune y pose une tache claire près de l'œil."""
        return 1 - .40 * np.clip((-p[:, 0] - .004) / .008, 0, 1) * np.clip((.060 - p[:, 1]) / .02, 0, 1) * np.clip((p[:, 2] + .085) / .02, 0, 1) if t['blanc'] else np.ones(len(p))
    C = C * ombre_loin(q)[:, None]
    C = C * (1 + r.normal(0, .16, (len(P), 1)))
    pointe = r.random(len(P)) < .10
    C[pointe] = C[pointe] * .45 + BRUME[1] * .55 * ombre_loin(q)[pointe][:, None]
    C = np.clip(C, .01, .9)
    fourrure('poil', P, N, G, L, C, m, r)
    # la peau reprend la teinte de la fourrure
    _, _, Tv = f.guide(V)
    c = o.data.color_attributes.new('teinte', 'FLOAT_COLOR', 'POINT')
    Vl = np.array([tuple(I @ Vector(p)) for p in V])
    c.data.foreach_set('color', np.c_[Tv @ BRUME * .55 * ombre_loin(Vl)[:, None], np.ones(len(V))].astype(np.float32).ravel())
    finir_tete(M, m, r, t, oy)


def queue(f, pts, poil=.052):
    n = len(pts)
    for i, (p, q) in enumerate(zip(pts, pts[1:])):
        f.os(p[:3], q[:3], p[3], q[3], .03, poil * (.75 + .5 * math.sin(math.pi * i / n)), 1 if i >= n - 3 else 0)


def renard_assis(lacet=0, tangage=0, n=170000, cote=1, tete='ronde'):
    """Assis, dressé, les pattes avant jointes ; lacet et tangage orientent la tête."""
    f = Forme()
    f.chaine([(0, -.060, .425, .044 if tete == 'fine' else .050), (0, -.055, .360, .070), (0, -.020, .285, .083), (0, .045, .190, .098), (0, .095, .110, .105)], k=.05, poil=.030)
    f.chaine([(0, -.085, .425, .034), (0, -.105, .345, .046), (0, -.080, .255, .050)], k=.04, poil=.036, teinte=1)
    f.paire([(.070, .080, .150, .070), (.092, .000, .105, .064), (.095, -.055, .060, .038)], k=.035, poil=.024, teinte=3)
    f.paire([(.095, .020, .024, .022), (.092, -.080, .020, .021), (.090, -.115, .017, .016)], k=.018, poil=.008, teinte=2)
    f.paire([(.050, -.065, .315, .042), (.046, -.070, .215, .029), (.034, -.095, .110, .0195), (.031, -.108, .045, .0170)], k=.025, poil=.011, teinte=3)
    f.paire([(.033, -.100, .120, .0190), (.031, -.110, .035, .0175), (.031, -.140, .016, .0160)], k=.015, poil=.006, teinte=2)
    s = cote
    queue(f, [(0, .170, .060, .030), (s * .060, .215, .050, .042), (s * .140, .185, .052, .054), (s * .195, .095, .055, .060), (s * .200, -.010, .054, .057), (s * .165, -.095, .048, .046),
              (s * .110, -.150, .038, .030), (s * .060, -.178, .028, .012)])
    fin = tete == 'fine'
    M = tete_renard(f, (0, -.088, .508) if fin else (0, -.078, .492), lacet, tangage, tete)
    f.os((0, -.050, .485 if fin else .470), (0, -.045, .400), .040 if fin else .050, .054 if fin else .058, .03, .017 if fin else .024, 0)
    habiller(f, M, n, 1, tete=tete, ventre=lambda P, N: np.clip((-P[:, 1] - .075) / .03, 0, 1) * (P[:, 2] > .14) * (P[:, 2] < .44) * (np.abs(P[:, 0]) < .05))


def renard_couche(n=170000):
    """Couché en rond, la tête posée sur les pattes, la queue ramenée devant."""
    f = Forme()
    R = .165
    a = np.radians(np.linspace(205, 20, 9))
    r = [.060, .078, .090, .094, .092, .094, .100, .098, .085]
    z = [.105, .100, .100, .098, .096, .098, .102, .098, .088]
    f.chaine([(R * math.cos(t), R * 1.05 * math.sin(t), q, w) for t, q, w in zip(a, z, r)], k=.05, poil=.030)
    # cuisse repliée, pattes avant
    f.chaine([(.165, .045, .105, .070), (.120, -.055, .070, .052), (.050, -.050, .030, .024)], k=.035, poil=.024, teinte=3)
    f.chaine([(-.150, -.050, .070, .040), (-.080, -.150, .032, .022), (.010, -.165, .020, .017)], k=.025, poil=.010, teinte=2)
    M = tete_renard(f, (-.045, -.225, .148), 64, 10)
    f.os((-.075, -.205, .145), (-.150, -.090, .108), .046, .062, .03, .024, 0)
    queue(f, [(.190, .010, .070, .034), (.215, -.080, .062, .046), (.185, -.170, .058, .056), (.115, -.245, .052, .054), (.020, -.285, .046, .046), (-.070, -.295, .038, .034), (-.135, -.280, .028, .014)])
    habiller(f, M, n, 2)


# ------------------------------------------------------------------ cerf de racines
def ruissele(pts, r0, r1, m, graine=0, tors=.0, pas=6):
    """Racine : courbe effilée, ondulante, de section irrégulière."""
    r = np.random.default_rng(graine)
    p = np.array(pts, float)
    c = bpy.data.curves.new('racine', 'CURVE')
    c.dimensions = '3D'
    c.bevel_depth = 1
    c.bevel_resolution = 3
    c.resolution_u = pas
    s = c.splines.new('NURBS')
    s.points.add(len(p) - 1)
    n = len(p)
    for i, (q, w) in enumerate(zip(s.points, p)):
        t = i / (n - 1)
        q.co = (*w, 1)
        q.radius = (r0 + (r1 - r0) * t) * r.uniform(.80, 1.25)
        q.tilt = r.uniform(0, 3)
    s.use_endpoint_u = True
    s.order_u = 4
    o = bpy.data.objects.new('racine', c)
    bpy.context.collection.objects.link(o)
    c.materials.append(m)
    return o


def cerf(graine=7):
    r = np.random.default_rng(graine)
    ec = mat('ecorce', (.105, .072, .047), .92, bump=1.0, scale=26, var=.38)
    ec2 = mat('ecorce-claire', (.170, .125, .085), .90, bump=1.0, scale=34, var=.32)
    fond = mat('terre', (.028, .020, .014), .95, bump=1, scale=12, var=.4)
    bois = mat('bois-cerf', (.230, .180, .130), .80, bump=.8, scale=30, var=.30)
    mou = mat('mousse', (.062, .088, .026), .9, sheen=.3, var=.35)
    fe = mat('feuille', (.115, .135, .030), .7, var=.4)
    cr = lambda a, b, t: tuple(np.array(a) * (1 - t) + np.array(b) * t)

    def lisse(P, n):
        from scipy.interpolate import splprep, splev
        t, _ = splprep(np.array(P, float).T, s=0, k=min(3, len(P) - 1))
        return np.array(splev(np.linspace(0, 1, n), t)).T
    # âme sombre du corps
    f = Forme()
    f.chaine([(0, 1.00, 2.00, .205), (0, .55, 2.02, .215), (0, .0, 2.00, .232), (0, -.50, 2.05, .250), (0, -.78, 2.20, .190)], k=.10)
    f.chaine([(0, .95, 1.96, .17), (0, .0, 1.90, .20), (0, -.55, 1.92, .22)], k=.10)
    cou = [(0, -.72, 2.20, .19), (0, -.95, 2.52, .130), (0, -1.10, 2.86, .088), (0, -1.16, 3.05, .076)]
    f.chaine(cou, k=.10)
    te = [(0, -1.14, 3.10, .082), (0, -1.32, 3.05, .064), (0, -1.52, 2.95, .046), (0, -1.66, 2.87, .036)]
    f.chaine(te, k=.04)
    pattes = {}
    for sg in (-1, 1):
        pattes['av', sg] = [(sg * .17, -.52, 1.95, .17), (sg * .185, -.50, 1.50, .095), (sg * .180, -.56, 1.05, .060), (sg * .175, -.52, .55, .044), (sg * .172, -.55, .20, .046), (sg * .172, -.60, .03, .060)]
        pattes['ar', sg] = [(sg * .16, .92, 1.95, .22), (sg * .195, .80, 1.45, .135), (sg * .190, 1.02, 1.02, .070), (sg * .180, 1.12, .92, .058), (sg * .178, 1.00, .50, .044), (sg * .176, .96, .18, .046), (sg * .176, .90, .03, .060)]
    pattes['av', 1] = [(x, y - .10 * (z < 1.3), z, w) for x, y, z, w in pattes['av', 1]]
    for p in pattes.values():
        f.chaine([(x, y, z, w * .82) for x, y, z, w in p], k=.06)
    V, F = f.maillage(.022)
    corps = objet('ame', V, F, fond)

    # racines du tronc, de la croupe vers le poitrail et l'encolure
    axe = lisse([(0, 1.18, 1.90), (0, 1.00, 2.02), (0, .5, 2.03), (0, 0, 2.00), (0, -.5, 2.06), (0, -.78, 2.24), (0, -.96, 2.54), (0, -1.10, 2.86), (0, -1.15, 3.06)], 60)
    ray = np.interp(np.linspace(0, 1, 60), [0, .08, .30, .50, .62, .72, .82, .93, 1], [.10, .285, .30, .325, .355, .285, .195, .135, .110])
    tg = np.gradient(axe, axis=0)
    tg /= np.linalg.norm(tg, axis=1, keepdims=True)
    for i in range(230):
        t0 = r.uniform(0, .72)
        t1 = min(1, t0 + r.uniform(.22, .55))
        ph, tw = r.uniform(0, 6.28), r.normal(0, 1.5)
        gros = i < 44
        pts = []
        for t in np.linspace(t0, t1, 11):
            j = min(59, int(t * 59))
            u = np.array([1.0, 0, 0])
            v = np.cross(tg[j], u)
            a = ph + tw * (t - t0) + .16 * math.sin(9 * t + i)
            k = ray[j] * (1.0 + (.02 if gros else r.uniform(-.02, .09)))
            bas = 1 - .10 * max(0, math.sin(a)) if j < 40 else 1
            pts.append(axe[j] + (u * math.cos(a) * .86 + v * math.sin(a)) * k * bas + r.normal(0, .012, 3))
        w = r.uniform(.034, .058) if gros else r.uniform(.010, .026)
        ruissele(pts, w, w * .45, ec if i % 3 else ec2, i)
    # pattes torsadées, qui s'enracinent dans le sol
    for (nom, sg), p in pattes.items():
        p = np.array(p)
        ax_ = lisse(p[:, :3], 24)
        ra = np.interp(np.linspace(0, 1, 24), np.linspace(0, 1, len(p)), p[:, 3])
        for i in range(17):
            ph, tw = r.uniform(0, 6.28), r.choice([-1, 1]) * r.uniform(1.2, 4.2)
            j0 = 0 if i < 9 else r.integers(0, 9)
            pts = []
            for j in range(j0, 24, 2):
                a = ph + tw * j / 24
                pts.append(ax_[j] + np.array([math.cos(a), math.sin(a), 0]) * ra[j] * .86 + r.normal(0, .006, 3))
            if i < 11:           # la racine continue dans l'herbe
                a = ph + tw + r.normal(0, .5)
                q = pts[-1]
                l = r.uniform(.25, .85)
                for s in np.linspace(.25, 1, 5):
                    pts.append(np.array([q[0] + math.cos(a + .5 * s) * l * s, q[1] + math.sin(a + .5 * s) * l * s, max(.012, .055 * (1 - s) + .02 * math.sin(7 * s + i))]))
            w = r.uniform(.020, .034) if i < 8 else r.uniform(.010, .018)
            ruissele(pts, w * (1.35 if nom == 'ar' else 1.15), w * .42, ec if i % 2 else ec2, 300 + i)
    # tête : racines fines du front au museau
    at = lisse([(0, -1.05, 3.12), (0, -1.16, 3.13), (0, -1.34, 3.07), (0, -1.52, 2.95), (0, -1.70, 2.86)], 24)
    rt = np.interp(np.linspace(0, 1, 24), [0, .2, .5, .8, 1], [.095, .122, .098, .066, .046])
    dt = np.gradient(at, axis=0)
    dt /= np.linalg.norm(dt, axis=1, keepdims=True)
    for i in range(96):
        ph, tw = r.uniform(0, 6.28), r.normal(0, .5)
        j0, j1 = r.integers(0, 8), r.integers(15, 24)
        pts = []
        for j in np.linspace(j0, j1, 8).astype(int):
            u = np.array([1.0, 0, 0])
            v = np.cross(dt[j], u)
            a = ph + tw * j / 24
            q = at[j] + (u * math.cos(a) * .86 + v * math.sin(a)) * rt[j] * 1.02
            # orbites laissées libres
            for sg in (-1, 1):
                e = q - np.array([sg * .092, -1.300, 3.105])
                d = np.linalg.norm(e)
                if d < .052:
                    q = q + e / (d + 1e-6) * (.052 - d)
            pts.append(q)
        w = r.uniform(.009, .020)
        ruissele(pts, w, w * .5, ec2 if i % 2 else ec, 600 + i)
    ruissele([(-.032, -1.735, 2.868), (0, -1.752, 2.880), (.032, -1.735, 2.868)], .034, .034, mat('nez', (.016, .013, .011), .5), 1)
    orb = mat('orbite', (.004, .0035, .003), 1, var=0)
    oe = mat('oeil-cerf', (.020, .014, .008), .15, var=0)
    for sg in (-1, 1):
        for nom, rr, x, mm in (('orbite', .046, .074, orb), ('oeil', .0270, .102, oe)):
            bpy.ops.mesh.primitive_uv_sphere_add(radius=rr, segments=32, ring_count=16, location=(sg * x, -1.305 if nom == 'oeil' else -1.300, 3.105))
            o = bpy.context.object
            o.name = nom
            o.scale = (.75, 1.10, .80)
            o.data.materials.append(mm)
            o.data.shade_smooth()
        # arcade
        ruissele([(sg * .070, -1.215, 3.135), (sg * .108, -1.260, 3.150), (sg * .108, -1.320, 3.140), (sg * .082, -1.375, 3.095)], .017, .011, ec, 5)
        # oreilles : feuilles de lame de bois
        b = np.array([sg * .100, -1.10, 3.13])
        P = []
        for t in np.linspace(0, 1, 9):
            w = .055 * math.sin(math.pi * (.12 + .88 * t) ** .8) + .002
            c = b + np.array([sg * .24 * t, .05 * t, .07 * t - .05 * t * t])
            P.append([c + np.array([0, -.35 * w * k * k, w * k]) for k in np.linspace(-1, 1, 7)])
        o = grid('oreille', np.array(P), ec2)
        o.modifiers.new('t', 'SOLIDIFY').thickness = .008
    # bois ramifiés
    def branche(p, d, l, w, niv, g):
        rr = np.random.default_rng(g)
        pts, q, v = [np.array(p, float)], np.array(p, float), np.array(d, float) / np.linalg.norm(d)
        n = 7
        for i in range(n):
            v = v + rr.normal(0, .10, 3) + np.array([0, 0, .055])
            v /= np.linalg.norm(v)
            q = q + v * l / n
            pts.append(q.copy())
        ruissele(pts, w, w * .30, bois, g)
        ruissele([a + rr.normal(0, w * .55, 3) for a in pts], w * .45, w * .12, ec2, g + 1)
        if niv > 0:
            for k in range(3 if niv > 1 else 2):
                i = rr.integers(2, n + 1)
                dd = (pts[i] - pts[i - 1]) / np.linalg.norm(pts[i] - pts[i - 1])
                e = rr.normal(0, 1, 3)
                e -= dd * (e @ dd)
                e /= np.linalg.norm(e)
                e[2] = abs(e[2]) * .8
                branche(pts[i], dd * .75 + e * .75, l * rr.uniform(.42, .62), w * .52, niv - 1, g * 3 + k + 1)
        elif rr.random() < .8:
            for k in range(3):
                feuilles.append(pts[-1 - k] + rr.normal(0, .02, 3))
        return pts
    feuilles = []
    for sg in (-1, 1):
        P = lisse([(sg * .062, -1.13, 3.19), (sg * .16, -1.02, 3.40), (sg * .42, -.92, 3.68), (sg * .70, -.98, 4.02), (sg * .80, -1.14, 4.42), (sg * .72, -1.26, 4.78)], 13)
        ruissele(P, .066, .028, bois, 40 + sg)
        for k in range(4):
            ruissele([q + r.normal(0, .020, 3) for q in P[:r.integers(8, 13)]], .022, .008, ec2 if k % 2 else ec, 60 + k)
        for i, l, d in ((1, .52, (sg * .20, -1, .55)), (3, .55, (sg * .30, -.8, .9)), (5, .62, (sg * 1.0, .1, .75)), (7, .66, (-sg * .45, -.25, 1.0)), (9, .60, (sg * 1.0, -.1, .8)), (11, .46, (-sg * .6, .1, 1.0)), (12, .40, (sg * .5, .2, 1))):
            branche(P[i], d, l, .038 - .0016 * i, 2 if l > .5 else 1, 700 + i * 7 + (sg > 0) * 100)
    # radicelles pendantes au poitrail, au ventre et sous les bois
    for i in range(130):
        t = r.uniform(.18, .93)
        j = int(t * 59)
        a = r.normal(0, .55)
        q = axe[j] + np.array([math.sin(a) * ray[j] * .7, 0, -ray[j] * .85 * math.cos(a) - .01]) if j < 42 else axe[j] + np.array([r.normal(0, .05), -ray[j] * .9, -ray[j] * .3])
        l = r.uniform(.10, .42)
        ruissele([q, q + [r.normal(0, .02), r.normal(0, .02), -l * .4], q + [r.normal(0, .05), r.normal(0, .05), -l]], r.uniform(.004, .009), .0015, ec2, 900 + i)
    # mousse sur le dos, l'encolure et le haut des membres
    n = 52000
    P, N = semis(V, F, n * 2, r)
    if (N * (P - P.mean(0))).sum() < 0:
        N = -N
    b = np.sin(P[:, 0] * 9 + 1) + np.sin(P[:, 1] * 7) + np.sin(P[:, 2] * 8 + 2) + r.normal(0, .5, len(P))
    k = (N[:, 2] > .35) & (P[:, 2] > 1.75) & (b > .15) & (P[:, 1] > -1.12)
    P, N = P[k], N[k]
    c = bpy.data.hair_curves.new('mousse')
    d = N * .8 + r.normal(0, .5, P.shape)
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    l = r.uniform(.02, .055, len(P))[:, None]
    X = np.stack([P + N * .085, P + N * .085 + d * l * .5, P + N * .085 + d * l + [0, 0, -.01]], 1)
    c.add_curves([3] * len(P))
    c.attributes['position'].data.foreach_set('vector', X.astype(np.float32).ravel())
    c.attributes.new('radius', 'FLOAT', 'POINT').data.foreach_set('value', np.tile([.0032, .0028, .0008], len(P)).astype(np.float32))
    c.materials.append(mou)
    o = bpy.data.objects.new('mousse', c)
    bpy.context.collection.objects.link(o)
    # quelques feuilles
    Vf, Ff = [], []
    for q in feuilles:
        for _ in range(2):
            u, v = r.normal(0, 1, 3), r.normal(0, 1, 3)
            u /= np.linalg.norm(u)
            v -= u * (u @ v)
            v /= np.linalg.norm(v)
            s = r.uniform(.020, .038)
            i = len(Vf)
            Vf += [q, q + u * s + v * s * .45, q + u * s * 2, q + u * s - v * s * .45]
            Ff.append((i, i + 1, i + 2, i + 3))
    mesh('feuilles', [tuple(q) for q in Vf], Ff, fe, smooth=False)


def tourner_encolure(angle, z0=2.25, z1=2.95, axe=(0, -1.02)):
    """Fait pivoter l'encolure du cerf, puis toute la tête et les bois, sans toucher au corps : angle en degrés, progressif de z0 à z1."""
    def f(P):
        P = np.array(P, float).reshape(-1, 3)
        t = np.clip((P[:, 2] - z0) / (z1 - z0), 0, 1) * np.clip((-.45 - P[:, 1]) / .35, 0, 1) ** (P[:, 2] < z1)
        a = math.radians(angle) * t * t * (3 - 2 * t)
        x, y = P[:, 0] - axe[0], P[:, 1] - axe[1]
        return np.c_[axe[0] + x * np.cos(a) - y * np.sin(a), axe[1] + x * np.sin(a) + y * np.cos(a), P[:, 2]]
    for o in list(bpy.data.objects):
        d = o.data
        if o.type == 'CURVE':
            for s in d.splines:
                X = f([p.co[:3] for p in s.points])
                for p, q in zip(s.points, X):
                    p.co = (*q, 1)
        elif o.type == 'CURVES':
            n = len(d.points)
            X = np.zeros(n * 3, np.float32)
            d.attributes['position'].data.foreach_get('vector', X)
            d.attributes['position'].data.foreach_set('vector', f(X).astype(np.float32).ravel())
        elif o.type == 'MESH' and o.location.length > 1e-6:      # yeux et orbites
            o.location = f(o.location)[0]
            o.rotation_euler[2] += math.radians(angle)
        elif o.type == 'MESH':
            X = np.zeros(len(d.vertices) * 3, np.float32)
            d.vertices.foreach_get('co', X)
            d.vertices.foreach_set('co', f(X).astype(np.float32).ravel())
            d.update()


def cerf_regard():
    """Le cerf de l'épreuve : le corps de trois quarts, la tête et les bois tournés vers nous."""
    cerf()
    tourner_encolure(38)


BETES = {'renard-face': lambda: renard_assis(-19, 2, tete='fine'), 'renard-dos': lambda: renard_assis(-24, 4), 'renard-couche': renard_couche, 'cerf': cerf_regard,
         'renard-clairiere': lambda: renard_assis(-10, -6, cote=-1)}

if __name__ == '__main__':
    os.makedirs(travail('blend'), exist_ok=True)
    for k in sys.argv[1:] or BETES:
        t = time.time()
        bpy.ops.wm.read_factory_settings(use_empty=True)
        BETES[k]()
        bpy.ops.wm.save_as_mainfile(filepath=travail(f'blend/{k}.blend'), compress=True)
        print('modèle', k, round(time.time() - t, 1), 's', flush=True)
