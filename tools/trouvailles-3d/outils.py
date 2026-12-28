"""Les gestes communs à toutes les trouvailles : surfaces, volumes, matières teintées, mousse, plumes."""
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


def couleurs(o, C, nom='teinte'):
    c = o.data.color_attributes.new(nom, 'FLOAT_COLOR', 'POINT')
    c.data.foreach_set('color', np.c_[np.clip(C, 0, 1), np.ones(len(C))].astype(np.float32).ravel())


def sommets(o):
    V = np.zeros(len(o.data.vertices) * 3, np.float32)
    o.data.vertices.foreach_get('co', V)
    return V.reshape(-1, 3)


def champ_objet(nom, f, pas, m, couleur=None):
    V, F = f.peau(pas)
    return objet(nom, V, F, m, None if couleur is None else couleur(V, f.normale(V)))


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


def tige(pts, r, m):
    if len(pts) < 4:                                                     # la courbe lisse demande quatre points
        pts = [pts[0], tuple((np.array(pts[0]) + np.array(pts[1])) / 2), *pts[1:]]
    return tube('tige', smooth(pts, 40).tolist(), r, m)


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


# ------------------------------------------------------------------ formes simples
def boite(q, r=0.0):
    """distance à une boîte : q, liste des écarts à ses faces ; r, l'arrondi"""
    q = np.stack(q, -1) + r
    return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - r


def fondre(a, b, k):
    """union douce de deux distances"""
    h = np.clip(.5 + .5 * (a - b) / k, 0, 1)
    return a * (1 - h) + b * h - k * h * (1 - h)


def segment(P, a, b, ra, rb=None):
    """distance à un cône arrondi"""
    a, b = np.array(a, float), np.array(b, float)
    ab = b - a
    t = np.clip(((P - a) @ ab) / (ab @ ab), 0, 1)
    return np.linalg.norm(P - a - t[..., None] * ab, axis=-1) - (ra + ((ra if rb is None else rb) - ra) * t)


def bouler(c, q, m, ech=(1, 1, 1), seg=32, rot=None):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=q, location=tuple(c), segments=seg, ring_count=seg // 2)
    o = bpy.context.object
    o.scale = ech
    if rot is not None:
        o.rotation_euler = rot
    o.data.materials.append(m)
    o.data.shade_smooth()
    return o


def melanger(a, b, k):
    """de la couleur a à la couleur b, k entre 0 et 1 pour chaque point"""
    k = np.clip(np.asarray(k, float), 0, 1)[..., None]
    return np.asarray(a, float) * (1 - k) + np.asarray(b, float) * k


def bandes(n, lo, hi):
    return np.linspace(lo, hi, n)


def translucide(nom, rug=.5, part=.35, bosse=None, echelle=120, brillant=0, attribut='teinte'):
    """Pétale ou feuille : une part de la lumière passe au travers et ressort teintée."""
    m = teinter(mat(nom, (.5, .5, .5), rug, var=0, bump=bosse, scale=echelle), attribut)
    N, L = m.node_tree.nodes, m.node_tree.links
    b = N['Principled BSDF']
    b.inputs['Coat Weight'].default_value = brillant
    b.inputs['Coat Roughness'].default_value = .25
    out = [x for x in N if x.type == 'OUTPUT_MATERIAL'][0]
    t, x = N.new('ShaderNodeBsdfTranslucent'), N.new('ShaderNodeMixShader')
    a = b.inputs['Base Color'].links[0].from_socket
    L.new(a, t.inputs['Color'])
    x.inputs[0].default_value = part
    L.new(b.outputs[0], x.inputs[1])
    L.new(t.outputs[0], x.inputs[2])
    L.new(x.outputs[0], out.inputs['Surface'])
    return m


def fer_rouille(nom='fer', bosse=.45):
    return teinter(mat(nom, (.2, .1, .05), .58, .55, bump=bosse, scale=150, var=0))


def rouille(V, g=5, poli=None):
    """la couleur d'un vieux fer : brun noir, rouille par plaques, clair là où la main ou la route l'a frotté"""
    q = np.clip(.5 + .75 * bruit(V, 34, g) + .30 * bruit(V, 130, g + 4), 0, 1)
    C = melanger((.075, .050, .038), (.255, .098, .034), q)
    return C if poli is None else melanger(C, (.34, .30, .265), np.clip(poli, 0, 1) * .8)


def panneau(loc, vers, l, h, c, f, diffus=False):
    """un panneau de lumière ou d'ombre que l'on ne voit que dans les reflets et au travers du verre"""
    m = bpy.data.materials.new('panneau')
    m.use_nodes = True
    N = m.node_tree.nodes
    N.clear()
    e, out = N.new('ShaderNodeEmission'), N.new('ShaderNodeOutputMaterial')
    e.inputs[0].default_value, e.inputs[1].default_value = (*c, 1), f
    m.node_tree.links.new(e.outputs[0], out.inputs['Surface'])
    q = (Vector(vers) - Vector(loc)).to_track_quat('-Z', 'Y')
    o = mesh('panneau', [tuple(Vector(loc) + q @ Vector((x * l / 2, y * h / 2, 0))) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [(0, 1, 2, 3)], m, smooth=False)
    o.visible_camera = o.visible_shadow = False
    o.visible_diffuse = diffus
    return o


def studio(chaud=1.0):
    """de quoi faire vivre un métal poli : une grande fenêtre à gauche, une lueur chaude à droite, un plafond clair, un sol et des côtés sombres"""
    return [panneau((-.55, -.30, .45), (0, 0, 0), .42, .60, (.93, .97, 1), 3.2), panneau((.62, -.25, .10), (0, 0, 0), .16, .70, (1, .84, .62), 1.9 * chaud),
            panneau((0, .10, .80), (0, 0, 0), .9, .30, (1, .98, .94), 1.6), panneau((0, -.5, -.55), (0, 0, 0), 1.4, .7, (.10, .085, .07), .5),
            panneau((-.75, .10, -.10), (0, 0, 0), .22, .9, (.02, .022, .025), .4), panneau((.30, -.80, .52), (0, 0, 0), .26, .5, (.015, .017, .02), .4)]


# ------------------------------------------------------------------ feuilles
def feuille(base, d, n, lon, prof, m, col, veine=None, nerfs=8, incl=.35, creux=.18, courbe=.0, ondule=0.0, vrille=0.0, graine=0, nu=25, nv=70, ep=.0009, sub=1, relief=.0009, part=1.25):
    """Une feuille : part de base vers d, sa face regarde n. prof : demi-largeur (part de la longueur) à pas réguliers, ou fonction de v.
    veine : couleur des nervures ; incl : leur pente ; courbe : elle retombe ; ondule : bord ondulé."""
    r = np.random.default_rng(graine)
    base, d = np.array(base, float), norme(np.array(d, float))
    n = norme(np.array(n, float) - d * (np.array(n, float) @ d))
    c = np.cross(n, d)
    v, u = np.linspace(0, 1, nv)[:, None], np.linspace(-1, 1, nu)[None]
    w = (prof(v) if callable(prof) else np.interp(v, np.linspace(0, 1, len(prof)), prof)) * lon
    t0 = r.uniform(0, 6)
    a = np.zeros_like(v)
    x, h = np.zeros(nv), np.zeros(nv)                                  # la ligne médiane, qui retombe sans s'allonger
    for i in range(1, nv):
        t = courbe * (i / (nv - 1)) ** 1.2
        x[i], h[i] = x[i - 1] + math.cos(t) * lon / (nv - 1), h[i - 1] - math.sin(t) * lon / (nv - 1)
    q = v * nerfs - np.abs(u) * incl * nerfs
    k = np.abs(q - np.round(q))
    ner = np.exp(-(k / .085) ** 2) * (1 - .55 * np.abs(u)) * (np.abs(u) > .02)
    mid = np.exp(-(u * np.maximum(w, 1e-4) / (.0016 * part)) ** 2)
    v2 = np.maximum(ner * .75, mid)
    tw = vrille * v
    z = creux * w * (np.abs(u) ** 1.6) + ondule * lon * np.sin(17 * v + 2.5 * np.sign(u) + t0) * np.abs(u) ** 2.2 * w / max(w.max(), 1e-6) - relief * v2 + relief * .8 * np.cos(q * PI2) * (1 - mid)
    X = base + d * x[:, None, None] + n * h[:, None, None] + (c * np.cos(tw)[..., None] + n * np.sin(tw)[..., None]) * (u * w)[..., None] + (n * np.cos(tw)[..., None] - c * np.sin(tw)[..., None]) * z[..., None]
    o = grid('feuille', X, m, sub=sub)
    col = np.array(col, float)
    B = .5 + .5 * bruit(X.reshape(-1, 3), 45, graine)
    C = col * (.72 + .55 * B)[:, None]
    ve = np.array(veine if veine is not None else np.minimum(col * 1.9 + .03, 1), float)
    couleurs(o, melanger(C, ve, np.broadcast_to(v2 * .62, X.shape[:2]).reshape(-1)))
    o.modifiers.new('t', 'SOLIDIFY').thickness = ep
    return o


def ovale(l=.30, haut=.42, pointe=1.0):
    """profil d'une feuille simple : demi-largeur l, la plus large à « haut », pointe plus ou moins fine"""
    e = math.log(.5) / math.log(haut)
    return lambda v: l * np.sin(np.pi * np.clip(v, 0, 1) ** e) ** (.80 * pointe) + .004 * (1 - v)


# ------------------------------------------------------------------ pelage et yeux
def fourrure(f, T, r, robe=None, ras=None, n=(60000, 90000), rayon=(.00024, .00030), couche=(.74, .66), meche=.55, taille=.007, pas=.0032, m=None, doux=.006, nuance=.10, dense=None, sol=None):
    """La peau d'un champ, puis un duvet serré et des jarres. robe(P, N, C) retouche la couleur ; ras(P, L) rend ce qui reste et la longueur."""
    V, F = f.peau(pas)
    _, _, C = f.guide(V, T, doux)
    if robe:
        C = robe(V, f.normale(V), C)
    objet('corps', V, F, matiere_peau(), np.asarray(C) * .40)
    m = m or matiere_poil('poil', .45, .55, .58)
    for i, nb in enumerate(n):
        P, N = semis(V, F, nb, r)
        N = f.normale(P)
        G, L, C = f.guide(P, T, doux)
        if robe:
            C = robe(P, N, C)
        g = np.ones(len(P), bool)
        if ras:
            g, L = ras(P, L)
        C = np.clip(C * (1 + r.normal(0, .12, (len(P), 1))), .003, .95)
        L = L * (.62 if i == 0 else 1.0)
        poser_poil('poil', P[g], N[g], G[g], L[g], C[g], m, r, couche=couche[i], rayon=rayon[i], k=5, meche=.25 if i == 0 else meche, taille=taille, fouillis=.12, tombe=.05, courbe=.2, nuance=nuance, sol=sol)
    return V, F


def oeil_noir(c, q, m=None):
    if m is None:
        m = mat('oeil', (.006, .004, .003), .03, var=0)
        m.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value = 1
    return bouler(c, q, m)


def oeil(c, d, q, iris, pupille=(.45, .45), haut=(0, 0, 1), bord=.92):
    """Œil : une bille humide, iris coloré, pupille ovale (largeur, hauteur) en part du rayon, tournée vers d."""
    d = norme(np.array(d, float))
    h = norme(np.array(haut, float) - d * (np.array(haut, float) @ d))
    c2 = np.cross(h, d)
    o = bouler(c, q, None or teinter(mat('iris', (.5, .5, .5), .05, var=0)), seg=96)
    b = o.data.materials[0].node_tree.nodes['Principled BSDF']
    b.inputs['Coat Weight'].default_value = 1
    b.inputs['Coat Roughness'].default_value = .02
    V = sommets(o) / q
    x, y, z = V @ c2, V @ h, V @ d
    t = np.arctan2(y, x)
    e = np.sqrt((x / pupille[0]) ** 2 + (y / pupille[1]) ** 2)
    ray = np.hypot(x, y)
    C = np.array(iris) * (1.15 - .55 * np.clip(ray, 0, 1) + .14 * np.sin(23 * t) + .10 * np.sin(41 * t + 1))[:, None]
    C = melanger(C, (.004, .003, .003), np.clip((1 - e) / .10 + .5, 0, 1))
    C = melanger(C, (.006, .005, .004), np.clip((ray - bord) / .05 + .5, 0, 1) + (z < 0))
    couleurs(o, C)
    return o


# ------------------------------------------------------------------ oiseaux
def plumage(f, T, r, robe, ras, pas=.0022, n=15000, nb=60000, doux=.004, taille=(.62, .78), couche=.86, rayon=.00017, meche=.72, ecart=.0052, sens=1):
    """Les plumes d'un corps d'oiseau : des plumes de contour posées comme des tuiles, puis leurs barbes qui débordent."""
    V, F = f.peau(pas)
    _, _, C = f.guide(V, T, doux)
    objet('corps', V, F, matiere_peau(), robe(V, C) * .4)
    P, N = semis(V, F, n, r)
    N = f.normale(P)
    G, L, C = f.guide(P, T, doux)
    g, L = ras(P, L)
    C = robe(P, C) * (1 + r.normal(0, .10, (len(P), 1)))
    couverture(P[g], N[g], G[g], L[g] * taille[0] * r.uniform(.85, 1.15, g.sum()), C[g], r)
    P, N = semis(V, F, nb, r)
    N = f.normale(P)
    G, L, C = f.guide(P, T, doux)
    g, L = ras(P, L)
    C = robe(P, C) * (1 + r.normal(0, .12, (len(P), 1)))
    poser_poil('barbes', P[g], N[g], G[g], L[g] * taille[1], C[g], matiere_poil('plume', .5, .6, .62), r, couche=couche, rayon=rayon, k=4, meche=meche, taille=ecart, fouillis=.06, tombe=.02, courbe=.16, nuance=.10)
    return V, F


def remige(a, d, n_, lon, lar, m, motif, colle=0, champ=None, courbe=.06, pointe=2.2, larg=.92, nv=22, serre=0):
    """Une plume plate de l'aile ou de la queue. motif(v, s) : sa couleur, v le long, s en travers. colle : elle épouse le champ à cette distance ;
    serre : elle y revient aussi quand elle s'en éloigne, sur cette part de sa longueur."""
    a, d = np.array(a, float), norme(np.array(d, float))
    n_ = norme(np.array(n_, float) - d * (np.array(n_, float) @ d))
    c = np.cross(d, n_)
    X, K = np.zeros((nv, 9, 3)), np.zeros((nv, 9, 3))
    for i, v in enumerate(np.linspace(0, 1, nv)):
        w = lar * (1 - max(0, (v - .72) / .28) ** pointe * larg) * min(1, .45 + 2 * v)
        for j, s in enumerate(np.linspace(-1, 1, 9)):
            X[i, j] = a + d * lon * v + c * s * w - n_ * (.35 * w * s * s + courbe * lon * v * v)
            K[i, j] = motif(v, s)
    if np.any(colle):                                                 # un nombre, ou un par point : la plume peut sortir peu à peu de dessous les autres
        Q = X.reshape(-1, 3)
        for _ in range(3):
            e = colle - champ.champ(Q)
            if serre:
                e = np.where(e < 0, e * np.clip((serre - np.repeat(np.linspace(0, 1, nv), 9)) / .25 + (serre >= 1), 0, 1), e)
            Q = Q + champ.normale(Q) * (e if serre else np.clip(e, 0, None))[:, None]
        X = Q.reshape(X.shape)
    o = grid('plume', X, m)
    couleurs(o, K.reshape(-1, 3))
    o.modifiers.new('t', 'SOLIDIFY').thickness = .0006
    return o


def patte_oiseau(genou, pied, m, doigts=((-.30, -1), (0, -1), (.30, -1), (0, .9)), l=.012, q=.0015, serre=True):
    a, b = np.array(genou, float), np.array(pied, float)
    tube('patte', [tuple(a), tuple((a + b) / 2 + [0, .003, 0]), tuple(b)], q, m)
    for dx, dy in doigts:
        e = b + np.array([dx * l, dy * l, 0])
        if serre:
            tube('doigt', [tuple(b), tuple((b + e) / 2 + [0, 0, l * .25]), tuple(e + [0, 0, -l * .29]), tuple(e + [0, dy * .002, -l * .79])], q * .8, m)
        else:
            tube('doigt', [tuple(b), tuple((b + e) / 2 + [0, 0, q]), tuple(e)], q * .8, m)


def grande_plume(lon, lar, motif, courbe=.16, n=420, gauche=1.0, droite=1.0, duvet=.16, pente=(.95, .55), graine=0, fentes=5, tuyau=(.62, .52, .36), larg=None, hampe=(.10, .075, .055), rh=.0021):
    """Une plume seule, face à nous, le tuyau en bas : chaque barbe est un ruban, avec quelques fentes. motif(v, s, k) : couleur, v le long de la hampe, s en travers (négatif à gauche)."""
    r = np.random.default_rng(graine)
    m = teinter(mat('barbe', (.5, .5, .5), .62, var=0, sheen=.25))
    ax = lambda v: np.stack([courbe * lon * ((v - .5) ** 2 - .25), 0 * v, lon * (v - .5)], -1)
    prof = larg or (lambda v: np.interp(v, [0, .10, .22, .45, .72, .90, .97, 1], [.18, .50, .80, 1, .96, .66, .36, .10]))
    k, V, F, C = 13, [], [], []
    for sg, part in ((-1, gauche), (1, droite)):
        coupe = np.sort(r.uniform(.15, .97, fentes))
        for i in range(n):
            v = .10 + .90 * (i + .5) / n + r.normal(0, .0004)
            p = ax(np.array(v))
            t = norme(ax(np.array(v + .01)) - ax(np.array(v - .01)))
            c = np.array([t[2], 0, -t[0]]) * sg
            w = lar * part * prof(v) * r.uniform(.975, 1.02)
            b = np.searchsorted(coupe, v)
            dv = np.min(np.abs(coupe - v)) if fentes else 1
            ec = .10 * math.exp(-(dv / .010) ** 2) * (1 if (coupe[min(b, fentes - 1)] - v) > 0 else -1) if fentes else 0
            a0, a1 = pente[0], pente[1]
            q = np.zeros((k, 3))
            pos, l = p.copy(), w / .82
            for j in range(k):
                s = j / (k - 1)
                a = a0 * (1 - s) + a1 * s + ec * s + .10 * (v - .5)
                dir_ = c * math.cos(math.pi / 2 - a) + t * math.sin(math.pi / 2 - a)
                q[j] = pos + [0, -.16 * w * math.sin(math.pi * min(1, s)) + .10 * w * s * s, 0]
                pos = pos + dir_ * l / (k - 1)
            e = lon * .90 / n * 1.30
            o = len(V) and sum(len(x) for x in V)
            bas, haut = q - t * e * .72, q + t * e * .72 + [0, -.0004, 0]
            V.append(np.stack([bas, haut], 1).reshape(-1, 3))
            F += [(o + 2 * j, o + 2 * j + 1, o + 2 * j + 3, o + 2 * j + 2) for j in range(k - 1)]
            ton = r.normal(1, .07)
            for j in range(k):
                c_ = np.array(motif(v, sg * j / (k - 1), r)) * ton
                C += [c_ * .82, c_ * 1.12]
    objet('barbes', np.concatenate(V), F, m, np.clip(C, 0, 1))
    # la hampe, plus large en bas, creuse et claire au tuyau
    vs = np.linspace(-.13, .985, 90)
    Q = ax(vs)
    q = np.interp(vs, [-.13, -.115, .06, .5, 1], [.35, 1.15, 1.10, .62, .14]) * rh
    X = np.array([[Q[i] + np.array([math.cos(a) * q[i], math.sin(a) * q[i] * .8 - q[i] * .3, 0]) for a in np.linspace(0, PI2, 14, endpoint=False)] for i in range(90)])
    h = teinter(mat('hampe', (.5, .5, .5), .32, var=0))
    o = grid('hampe', X, h, close=True, sub=1)
    couleurs(o, np.repeat(melanger(np.array(tuyau), np.array(hampe), np.clip((vs - .02) / .25, 0, 1)), 14, 0))
    # le duvet du pied
    nb = 1500
    v = r.uniform(.035, .20, nb)
    P = ax(v)
    sg = r.choice([-1, 1], nb)[:, None]
    D = norme(sg * [1, 0, 0] + r.normal(0, .28, (nb, 3)) + [0, 0, .45])
    poser_poil('duvet', P, norme(np.tile([0, -1, 0], (nb, 1)) + r.normal(0, .3, (nb, 3))), D, np.full(nb, lar * duvet * 5) * r.uniform(.5, 1.1, nb) * np.interp(v, [.03, .09, .20], [.55, 1, .75]),
               np.tile([.55, .52, .48], (nb, 1)) * r.uniform(.7, 1.1, (nb, 1)), matiere_poil('duvet', .5, .6, .8), r, couche=.93, rayon=.00016, k=9, meche=.30, taille=.006, fouillis=.22, tombe=.16, courbe=.45)


def toucher(f, p, d, pas=.0006):
    """du point p, on avance vers d jusqu'à sortir de la peau du champ f : pour poser un œil ou une oreille juste dessus"""
    p, d = np.array(p, float), norme(np.array(d, float))
    for _ in range(400):
        if f.champ(p[None])[0] >= 0:
            break
        p = p + d * pas
    return p
