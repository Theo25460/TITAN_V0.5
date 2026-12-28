"""Décors proches des scènes : arbres, tente, feu, moulin, refuge, pierres levées, porte, ciels. Unités : mètres.

Le relief lointain, la saillie rocheuse et l'herbe viennent du socle (land.py, scene.py).
"""
from communs import *
import bpy
import bmesh
from mathutils import Matrix, Vector
from human import mat, mesh, grid, tube, cyl, weave, solid
import scene as socle_scene
from scene import inst, ledge, tufts, sky, sun, fog, backdrop, cam

PI2 = 2 * math.pi


# ------------------------------------------------------------------ petites aides
def vide(nom, loc=(0, 0, 0), rot=0, ech=1.0, enfants=()):
    e = bpy.data.objects.new(nom, None)
    bpy.context.scene.collection.objects.link(e)
    for o in enfants:
        if o.parent is None:
            o.parent = e
    e.location, e.rotation_euler = loc, (0, 0, math.radians(rot))
    e.scale = (ech,) * 3
    return e


def groupe(f, *a, loc=(0, 0, 0), rot=0, ech=1.0, **k):
    """Exécute f, puis pose tout ce qu'elle a créé à l'endroit voulu."""
    avant = set(bpy.data.objects)
    f(*a, **k)
    return vide(f.__name__, loc, rot, ech, [o for o in bpy.data.objects if o not in avant])


def importer(nom, loc, rot, ech=1.0):
    """Ajoute un modèle enregistré dans travail/blend. Le personnage regarde vers -Y ; rot = 180 le met de dos pour nous."""
    with bpy.data.libraries.load(travail(f'blend/{nom}.blend')) as (a, b):
        b.objects = list(a.objects)
    obs = [o for o in b.objects if o]
    for o in obs:
        bpy.context.scene.collection.objects.link(o)
    e = vide(nom, loc, rot, ech, obs)
    e['objets'] = [o.name for o in obs]
    return e


def boite(p, t, m, rot=(0, 0, 0), biseau=.01, jeu=0.0, r=None):
    """pavé centré en p, de taille t, rotation en degrés, arêtes usées"""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    if jeu and r is not None:
        for v in bm.verts:
            v.co += Vector(r.normal(0, jeu, 3))
    me = bpy.data.meshes.new('boite')
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new('boite', me)
    bpy.context.scene.collection.objects.link(o)
    o.location, o.scale = p, t
    o.rotation_euler = [math.radians(a) for a in rot]
    me.materials.append(m)
    if biseau:
        # l'échelle n'est pas uniforme : on l'applique au maillage pour que le biseau reste régulier
        me.transform(Matrix.Diagonal((*t, 1)))
        o.scale = (1, 1, 1)
        b = o.modifiers.new('b', 'BEVEL')
        b.width, b.segments = biseau, 2
    return o


def collection_cachee(nom, obs):
    co = bpy.data.collections.new(nom)
    bpy.context.scene.collection.children.link(co)
    for o in obs:
        for c in list(o.users_collection):
            c.objects.unlink(o)
        co.objects.link(o)
        o.location = (0, 0, -900)
    return co


def lampe(p, e, col=(1, .56, .24), r=.05, nom='lampe'):
    l = bpy.data.lights.new(nom, 'POINT')
    l.energy, l.color, l.shadow_soft_size = e, col, r
    o = bpy.data.objects.new(nom, l)
    o.location = p
    bpy.context.scene.collection.objects.link(o)
    return o


def panneau(p, vers, e, col, taille, nom='panneau', portee=None):
    l = bpy.data.lights.new(nom, 'AREA')
    l.energy, l.color, l.size = e, col, taille
    o = bpy.data.objects.new(nom, l)
    o.location = p
    o.rotation_euler = (Vector(vers) - Vector(p)).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.collection.objects.link(o)
    return o


def seulement(lampe_, garder):
    """Limite une lampe aux objets retenus par garder(objet)."""
    c = bpy.data.collections.new('vu-' + lampe_.name)
    for o in bpy.data.objects:
        if o.type not in ('LIGHT', 'CAMERA', 'EMPTY') and garder(o):
            c.objects.link(o)
    lampe_.light_linking.receiver_collection = c
    return lampe_


def soleils(loin, el, az, e, c, ang=.02, e_loin=None, el_loin=None, az_loin=None, c_loin=None):
    """Un soleil pour le premier plan, un pour le relief : une paroi hors champ ne met plus les personnages à l'ombre."""
    bpy.context.view_layer.update()
    cl, cp = bpy.data.collections.new('loin'), bpy.data.collections.new('proche')
    for o in bpy.data.objects:
        if o.type in ('LIGHT', 'EMPTY'):
            continue
        (cl if o.name in loin else cp).objects.link(o)
    ex = set(bpy.data.objects)
    sun(el, az, e, c, ang)
    a = (set(bpy.data.objects) - ex).pop()
    a.name = 'soleil-proche'
    a.light_linking.receiver_collection, a.light_linking.blocker_collection = cp, cp
    sun(el_loin or el, az if az_loin is None else az_loin, e_loin or e, c_loin or c, .01)
    b = (set(bpy.data.objects) - ex - {a}).pop()
    b.name = 'soleil-loin'
    b.light_linking.receiver_collection = cl


# ------------------------------------------------------------------ sol
class Sol:
    """La saillie du socle, avec sa hauteur interrogeable."""

    def __init__(s, touffes=5200, graine=3, R=9, plat=None):
        s.o, s.X, s.Y, s.Z, s.rk = ledge(R=R, seed=graine)
        s.herbe = None
        if touffes:
            tufts(s.X, s.Y, s.Z, s.rk, n=touffes)

    def h(s, x, y):
        return float(s.Z[np.argmin(abs(s.Y[:, 0] - y)), np.argmin(abs(s.X[0] - x))])

    def p(s, x, y, dz=0.0):
        return (x, y, s.h(x, y) + dz)


def terrain(f, x0, x1, y0, y1, n=260, m=None, nom='terrain'):
    """Sol sur mesure à partir d'une fonction de hauteur vectorisée f(X, Y)."""
    X, Y = np.meshgrid(np.linspace(x0, x1, n), np.linspace(y0, y1, n))
    Z = f(X, Y)
    o = grid(nom, np.dstack([X, Y, Z]), m)
    return o, X, Y, Z


def bruit2(X, Y, freq, graine=0, oct=4):
    r = np.random.default_rng(graine)
    X, Y = np.asarray(X, float), np.asarray(Y, float)
    s = np.zeros_like(X)
    for o in range(oct):
        f = freq * 2 ** o
        for _ in range(8):
            a = r.uniform(0, PI2)
            s += np.sin((X * math.cos(a) + Y * math.sin(a)) * f + r.uniform(0, PI2)) / 2 ** o / 4
    return s


def semer(co, X, Y, Z, w, n, smin, smax, graine=0, tilt=.12, garde=None):
    """n exemplaires de la collection co, tirés selon la densité w. garde : la part qui reste à chaque endroit, de 0 à 1. Le tirage est le même avec
    ou sans : d'une image à l'autre, chaque touffe garde sa place, et seules celles qui n'ont plus lieu d'être s'en vont."""
    r = np.random.default_rng(graine)
    w = np.clip(w, 0, None).ravel()
    ix = r.choice(w.size, n, p=w / w.sum())
    st = abs(X[0, 1] - X[0, 0])
    P = np.c_[X.ravel()[ix] + r.uniform(-.5, .5, n) * st, Y.ravel()[ix] + r.uniform(-.5, .5, n) * st, Z.ravel()[ix] - .006]
    t = r.uniform(smin, smax, n)
    if garde is not None:
        parti = r.uniform(0, 1, n) >= np.clip(garde, 0, 1).ravel()[ix]
        t[parti], P[parti, 2] = 1e-4, -60
    return inst(P, t, co, tilt)


def touffes(nom='touffes', col=(.115, .115, .035), hmin=.07, hmax=.19, n=26, var=4, graine=1, ouverture=(.15, .75)):
    """Variantes de touffes d'herbe (mêmes proportions que le socle, couleur libre)."""
    r = np.random.default_rng(graine)
    gm = mat(nom, col, .85, var=.35)
    vs = []
    for v in range(var):
        V, F = [], []
        for b in range(n):
            a, l, w = r.uniform(0, 6.28), r.uniform(hmin, hmax), r.uniform(.0012, .0024) * (hmax / .19) ** .5
            bx, by = r.normal(0, .022 * (hmax / .19), 2)
            le, k = r.uniform(*ouverture), len(V)
            for j in range(4):
                t = j / 3
                ww = w * (1 - t * .9)
                cx, cy = bx + math.cos(a) * l * le * t * t, by + math.sin(a) * l * le * t * t
                V += [(cx - math.sin(a) * ww, cy + math.cos(a) * ww, l * t * (1 - .25 * le * t)), (cx + math.sin(a) * ww, cy - math.cos(a) * ww, l * t * (1 - .25 * le * t))]
            F += [(k + 2 * j, k + 2 * j + 1, k + 2 * j + 3, k + 2 * j + 2) for j in range(3)]
        vs.append(mesh(f'{nom}{v}', V, F, gm, smooth=False))
    return collection_cachee(nom, vs)


def fougeres(nom='fougeres', col=(.060, .095, .030), var=3, graine=4):
    r = np.random.default_rng(graine)
    gm = mat(nom, col, .7, var=.35)
    vs = []
    for v in range(var):
        V, F = [], []
        for b in range(9):
            a, l = b / 9 * 6.28 + r.uniform(-.3, .3), r.uniform(.34, .60)
            u, w = np.array([math.cos(a), math.sin(a), 0]), np.array([-math.sin(a), math.cos(a), 0])
            for i in range(24):
                t = (i + 1) / 24
                p = u * l * (.85 * t) + np.array([0, 0, l * (1.0 * t - .75 * t * t)])
                q = .115 * l / .5 * math.sin(math.pi * min(1, .10 + .92 * t)) * (1 - .15 * t)
                for s in (-1, 1):
                    k = len(V)
                    e = p + w * s * q + u * q * .35 - np.array([0, 0, .12 * q])
                    d = u * .010
                    V += [tuple(p - d), tuple(p + d), tuple(e + d * .2), tuple((p + e) / 2 - d * 1.2 + [0, 0, .004])]
                    F.append((k, k + 1, k + 2, k + 3))
        vs.append(mesh(f'{nom}{v}', V, F, gm, smooth=False))
    return collection_cachee(nom, vs)


def cailloux(nom='cailloux', col=(.20, .185, .165), var=4, graine=2):
    r = np.random.default_rng(graine)
    m = mat(nom, col, .92, bump=1, scale=22, var=.32)
    vs = []
    for v in range(var):
        vs.append(roche((0, 0, 0), (1, r.uniform(.7, 1), r.uniform(.45, .75)), m, graine=graine * 10 + v, sub=4))
    return collection_cachee(nom, vs)


def roche(p, t, m, graine=0, sub=5, ampl=.16, facettes=True):
    """Bloc de pierre : sphère subdivisée, coupée par des plans puis bruitée."""
    r = np.random.default_rng(graine)
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=.5)
    P = np.array([v.co[:] for v in bm.verts])
    if facettes:
        for _ in range(11):
            n = r.normal(0, 1, 3)
            n /= np.linalg.norm(n)
            d = r.uniform(.30, .44)
            s = P @ n - d
            P = P - np.outer(np.clip(s, 0, None) * .92, n)
    N = P / np.linalg.norm(P, axis=1, keepdims=True)
    b = sum(np.sin(P @ (lambda w: w / np.linalg.norm(w))(r.normal(0, 1, 3)) * f + r.uniform(0, 6.28)) / f for f in (5, 7, 9, 13, 19, 27, 40, 55, 80) for _ in range(4))
    P = P + N * b[:, None] * ampl * .55
    for v, q in zip(bm.verts, P):
        v.co = Vector(q * np.array(t))
    me = bpy.data.meshes.new('roche')
    bm.to_mesh(me)
    bm.free()
    me.shade_smooth()
    me.materials.append(m)
    o = bpy.data.objects.new('roche', me)
    o.location = p
    bpy.context.scene.collection.objects.link(o)
    return o


# ------------------------------------------------------------------ arbres
def conifere(haut=12, graine=0, col=(.050, .080, .036), tronc_nu=.10, dense=1.0, larg=.20, tombant=.35):
    """Conifère détaillé : tronc, branches retombantes, rameaux garnis d'aiguilles en lamelles. Un seul maillage, deux matières."""
    r = np.random.default_rng(graine)
    V, F, S = [], [], []
    R0 = haut * .0165

    def tuyau(P, rr, n=7):
        k = len(V)
        P = np.array(P)
        T = np.gradient(P, axis=0)
        for i, (p, q) in enumerate(zip(P, rr)):
            t = T[i] / (np.linalg.norm(T[i]) + 1e-9)
            u = np.cross(t, [.31, .11, .94] if abs(t[2]) < .9 else [1, 0, 0])
            u /= np.linalg.norm(u)
            v = np.cross(t, u)
            for j in range(n):
                a = j / n * PI2
                V.append(p + (u * math.cos(a) + v * math.sin(a)) * q)
        for i in range(len(P) - 1):
            for j in range(n):
                F.append((k + i * n + j, k + i * n + (j + 1) % n, k + (i + 1) * n + (j + 1) % n, k + (i + 1) * n + j))
                S.append(0)
    z = np.linspace(-.1, haut, 22)
    ax = np.c_[np.cumsum(r.normal(0, .006 * haut / 12, 22)), np.cumsum(r.normal(0, .006 * haut / 12, 22)), z]
    ray = R0 * (1 - np.clip(z / haut, 0, 1)) ** .85 + .006
    ray[:2] *= [1.7, 1.25]
    tuyau(ax, ray * .8, 12)
    nb = int(haut * 13 * dense)
    for b in range(nb):
        t = tronc_nu + (1 - tronc_nu) * (b + r.random()) / nb
        zz = haut * t
        prof = (1 - (t - tronc_nu) / (1 - tronc_nu)) ** .80 * min(1, .55 + 3 * (t - tronc_nu))
        L = max(.18, haut * larg * prof * r.uniform(.70, 1.15))
        a = b * 2.399 + r.normal(0, .25)
        u = np.array([math.cos(a), math.sin(a), 0])
        w = np.array([-math.sin(a), math.cos(a), 0])
        c = np.array([np.interp(zz, z, ax[:, 0]), np.interp(zz, z, ax[:, 1]), zz])
        s = np.linspace(0, 1, 7)
        dr = tombant * r.uniform(.6, 1.3)
        P = c + np.outer(s, u) * L + np.outer(-dr * s * L * .9 + .32 * dr * s ** 3 * L, [0, 0, 1])
        tuyau(P, .012 * haut / 12 * (1 - s * .85) * (1 + L * .5), 4)
        nr = max(6, int(L / .085))
        for i in range(nr):
            q = .10 + .90 * (i + r.random()) / nr
            p = np.array([np.interp(q, s, P[:, k]) for k in range(3)])
            for sg in (-1, 1):
                l = L * .40 * (1 - q * .70) * r.uniform(.7, 1.2) + .13
                d = u * .62 + w * sg * .78 + np.array([0, 0, -.20 - .35 * r.random()])
                d /= np.linalg.norm(d)
                # rameau : lamelles courtes de part et d'autre
                m = max(3, int(l / .070))
                for j in range(m):
                    o = p + d * l * (j + .5) / m - np.array([0, 0, .16 * l * ((j + .5) / m) ** 2])
                    la = .098 * (1 - .4 * j / m) * r.uniform(.8, 1.35) * (haut / 12) ** .3
                    n1 = np.cross(d, [0, 0, 1.0])
                    n1 /= np.linalg.norm(n1) + 1e-9
                    for g in (-1, 1):
                        k = len(V)
                        e = o + n1 * g * la * 1.45 + d * la * .95 - np.array([0, 0, la * r.uniform(.2, .9)])
                        V.extend([o - d * .020, (o + e) / 2 - d * .030, e, (o + e) / 2 + d * .046 + [0, 0, .012]])
                        F.append((k, k + 1, k + 2, k + 3))
                        S.append(1)
    ec = bpy.data.materials.get('ecorce-sapin') or mat('ecorce-sapin', (.060, .044, .033), .95, bump=1.0, scale=9, var=.35)
    nom = f'aiguilles-{graine}'
    ai = mat(nom, col, .80, var=.30)
    me = bpy.data.meshes.new('conifere')
    me.from_pydata([tuple(v) for v in V], [], F)
    me.materials.append(ec)
    me.materials.append(ai)
    me.polygons.foreach_set('material_index', S)
    me.update()
    o = bpy.data.objects.new(f'conifere{graine}', me)
    bpy.context.scene.collection.objects.link(o)
    return o


def fut(haut=16, r0=.28, graine=0, m=None):
    """Grand tronc de premier plan : écorce crevassée, empattement, moignons de branches."""
    r = np.random.default_rng(graine)
    n, k = 72, 150
    m = m or bpy.data.materials.get('ecorce') or mat('ecorce', (.075, .054, .040), .95, bump=1.0, scale=11, var=.38)
    z = np.linspace(-.25, haut, k)
    a = np.linspace(0, PI2, n, endpoint=False)
    A, Zz = np.meshgrid(a, z)
    R = r0 * (1 - .55 * np.clip(Zz / haut, 0, 1)) * (1 + .75 * np.exp(-np.clip(Zz + .1, 0, None) / .30) * (.55 + .45 * np.sin(A * 5 + graine)))
    cr = np.abs(np.sin(A * 11 + 2.2 * np.sin(Zz * 1.7 + graine) + 1.1 * np.sin(Zz * 4.1)))
    R = R - r0 * .085 * (1 - cr) ** 2 + r0 * .03 * np.sin(A * 3 + Zz * .8) + r.normal(0, r0 * .006, R.shape)
    cx, cy = .10 * np.sin(z * .22 + graine), .08 * np.sin(z * .31 + 2 * graine)
    P = np.dstack([cx[:, None] + R * np.cos(A), cy[:, None] + R * np.sin(A), Zz])
    o = grid('fut', P, m, close=True)
    for i in range(int(haut * .9) if haut > 3 else 0):
        zz, an = r.uniform(2.6, haut), r.uniform(0, PI2)
        l = r.uniform(.2, 1.3)
        c = np.array([np.interp(zz, z, cx), np.interp(zz, z, cy), zz])
        u = np.array([math.cos(an), math.sin(an), r.uniform(-.35, .1)])
        b = tube('moignon', [tuple(c + u * r0 * .4), tuple(c + u * (r0 + l * .5) + [0, 0, .03]), tuple(c + u * (r0 + l) + [0, 0, -.08 * l])], .018 + .012 * l, m)
        for sp in b.data.splines:                 # la branche morte s'effile
            q = sp.bezier_points if sp.type == 'BEZIER' else sp.points
            for j, w in enumerate(q):
                w.radius = 1 - .88 * j / max(1, len(q) - 1)
        b.parent = o
    return o


# ------------------------------------------------------------------ ciels
def ciel_degrade(stops, force=1.0, etoiles=0.0, dens=150, soleil=None, voie=0.0, graine=0):
    """Ciel dégradé selon la hauteur : stops = [(hauteur 0..1, couleur)]. soleil = (azimut°, élévation°, couleur, largeur)."""
    sc = bpy.context.scene
    w = bpy.data.worlds.new('ciel')
    sc.world = w
    w.use_nodes = True
    N, L = w.node_tree.nodes, w.node_tree.links
    b = N['Background']
    tc = N.new('ShaderNodeTexCoord')
    sp = N.new('ShaderNodeSeparateXYZ')
    L.new(tc.outputs['Generated'], sp.inputs[0])
    r = N.new('ShaderNodeValToRGB')
    e = r.color_ramp.elements
    e[0].position, e[0].color = stops[0][0], (*stops[0][1], 1)
    e[1].position, e[1].color = stops[-1][0], (*stops[-1][1], 1)
    for p, c in stops[1:-1]:
        e.new(p).color = (*c, 1)
    L.new(sp.outputs['Z'], r.inputs[0])
    out = r.outputs[0]

    def ajoute(a, c, f=1.0):
        ad = N.new('ShaderNodeMixRGB')
        ad.blend_type = 'ADD'
        ad.inputs[0].default_value = f
        L.new(a, ad.inputs[1])
        L.new(c, ad.inputs[2])
        return ad.outputs[0]
    if soleil:
        az, el, col, la = soleil
        d = Vector((math.sin(math.radians(az)) * math.cos(math.radians(el)), math.cos(math.radians(az)) * math.cos(math.radians(el)), math.sin(math.radians(el))))
        dt = N.new('ShaderNodeVectorMath')
        dt.operation = 'DOT_PRODUCT'
        dt.inputs[1].default_value = d
        nn = N.new('ShaderNodeVectorMath')
        nn.operation = 'NORMALIZE'
        L.new(tc.outputs['Generated'], nn.inputs[0])
        L.new(nn.outputs[0], dt.inputs[0])
        # deux lobes en puissance du cosinus : aucun bord visible
        for n, f in ((math.log(.5) / math.log(math.cos(math.radians(la / 2))), 1.0), (math.log(.5) / math.log(math.cos(math.radians(la * 1.5))), .16)):
            mx = N.new('ShaderNodeMath')
            mx.operation = 'MAXIMUM'
            mx.inputs[1].default_value = 0
            L.new(dt.outputs['Value'], mx.inputs[0])
            po = N.new('ShaderNodeMath')
            po.operation = 'POWER'
            po.inputs[1].default_value = n
            L.new(mx.outputs[0], po.inputs[0])
            te = N.new('ShaderNodeMixRGB')
            te.inputs[1].default_value = (0, 0, 0, 1)
            te.inputs[2].default_value = (*[c * f for c in col], 1)
            L.new(po.outputs[0], te.inputs[0])
            out = ajoute(out, te.outputs[0])
    if etoiles:
        for sc_, ta, f in ((dens, .055, 1.0), (dens * 2.1, .040, .42)):
            v = N.new('ShaderNodeTexVoronoi')
            v.inputs['Scale'].default_value = sc_
            L.new(tc.outputs['Generated'], v.inputs['Vector'])
            m1 = N.new('ShaderNodeMapRange')
            m1.inputs['From Min'].default_value, m1.inputs['From Max'].default_value = 0, ta
            m1.inputs['To Min'].default_value, m1.inputs['To Max'].default_value = etoiles * f, 0
            L.new(v.outputs['Distance'], m1.inputs['Value'])
            # éclats inégaux, plus rares près de l'horizon
            sv = N.new('ShaderNodeSeparateColor')
            L.new(v.outputs['Color'], sv.inputs[0])
            po = N.new('ShaderNodeMath')
            po.operation = 'POWER'
            po.inputs[1].default_value = 3.0
            L.new(sv.outputs[0], po.inputs[0])
            mu = N.new('ShaderNodeMath')
            mu.operation = 'MULTIPLY'
            L.new(po.outputs[0], mu.inputs[0])
            L.new(m1.outputs[0], mu.inputs[1])
            h = N.new('ShaderNodeMapRange')
            h.inputs['From Min'].default_value, h.inputs['From Max'].default_value = .05, .40
            L.new(sp.outputs['Z'], h.inputs['Value'])
            m2 = N.new('ShaderNodeMath')
            m2.operation = 'MULTIPLY'
            L.new(mu.outputs[0], m2.inputs[0])
            L.new(h.outputs[0], m2.inputs[1])
            out = ajoute(out, m2.outputs[0])
    if voie:
        mp = N.new('ShaderNodeMapping')
        mp.inputs['Rotation'].default_value = (math.radians(24), math.radians(38), 0)
        L.new(tc.outputs['Generated'], mp.inputs[0])
        s2 = N.new('ShaderNodeSeparateXYZ')
        L.new(mp.outputs[0], s2.inputs[0])
        ab = N.new('ShaderNodeMath')
        ab.operation = 'ABSOLUTE'
        L.new(s2.outputs['X'], ab.inputs[0])
        no = N.new('ShaderNodeTexNoise')
        no.inputs['Scale'].default_value, no.inputs['Detail'].default_value = 5, 10
        L.new(tc.outputs['Generated'], no.inputs['Vector'])
        m1 = N.new('ShaderNodeMapRange')
        m1.interpolation_type = 'SMOOTHSTEP'
        m1.inputs['From Min'].default_value, m1.inputs['From Max'].default_value = 0, .24
        m1.inputs['To Min'].default_value, m1.inputs['To Max'].default_value = voie, 0
        L.new(ab.outputs[0], m1.inputs['Value'])
        mu = N.new('ShaderNodeMath')
        mu.operation = 'MULTIPLY'
        L.new(m1.outputs[0], mu.inputs[0])
        L.new(no.outputs['Fac'], mu.inputs[1])
        te = N.new('ShaderNodeMixRGB')
        te.blend_type = 'MULTIPLY'
        te.inputs[0].default_value = 1
        te.inputs[2].default_value = (.55, .75, 1, 1)
        L.new(mu.outputs[0], te.inputs[1])
        out = ajoute(out, te.outputs[0])
    L.new(out, b.inputs[0])
    b.inputs[1].default_value = force
    return w


def brume(noms, col, D, h0=-1e4, h1=1e4):
    """Brume de distance (sans bruit de calcul) ajoutée aux matières nommées."""
    for k in noms:
        for m in bpy.data.materials:
            if m.name == k or m.name.startswith(k + '.') or (k.endswith('*') and m.name.startswith(k[:-1])):
                fog(m, col, D, h0, h1)


# ------------------------------------------------------------------ halte d'Osmin
def tente(L=2.5, l=2.2, H=1.75, ouvre=.62):
    """Tente de toile à deux pans, mât de bois, haubans, un pan relevé en auvent. L'ouverture regarde vers -Y."""
    r = np.random.default_rng(3)
    to = weave(mat('toile-tente', (.37, .295, .190), .92, sheen=.15, bump=.30, scale=20, var=.07, dirt=(-.05, .55)), 500, .18)
    N, Lk = to.node_tree.nodes, to.node_tree.links
    to.node_tree.nodes['Principled BSDF'].inputs['Subsurface Weight'].default_value = 0
    bo = mat('mat', (.17, .105, .060), .75, bump=.8, scale=26, var=.35)
    co = mat('hauban', (.36, .28, .17), .9, var=.2)
    nu, nv = 60, 34

    def pan(sg, y0, y1, bas=1.0, releve=0.0):
        P = np.zeros((nv, nu, 3))
        for i in range(nv):
            t = i / (nv - 1)
            for j in range(nu):
                s = j / (nu - 1)
                y = y0 + (y1 - y0) * s
                fleche = -.10 * math.sin(math.pi * s) * (1 - t) * .6 - .075 * math.sin(math.pi * t) * (.55 + .45 * math.sin(math.pi * s))
                x = sg * (l / 2 * t)
                z = H * (1 - t) + fleche
                # plis tendus vers les piquets
                z += .012 * math.sin(s * 22 + 2 * t) * t * (1 - t) * 3 + .010 * math.sin(s * 9 + 1)
                if releve:
                    k = max(0, (t - (1 - releve)) / releve)
                    z += k * (.95 * t) * H * .62 * (1 - .2 * math.sin(math.pi * s))
                    x += sg * k * .42
                P[i, j] = (x, y, max(z, .015))
        o = grid('pan', P, to)
        solid(o, .006, 1)
        return P
    pan(-1, -L / 2, L / 2)
    pan(1, -L / 2, L / 2)
    # fond et rabats de l'entrée
    for sg in (-1, 1):
        P = np.zeros((26, 20, 3))
        for i in range(26):
            t = i / 25
            for j in range(20):
                s = j / 19
                P[i, j] = (sg * l / 2 * t * s, L / 2 - .03 + .04 * math.sin(6 * s + 3 * t), max(H * (1 - t) - .02, .01))
        solid(grid('fond', P, to), .005, 1)
        P = np.zeros((26, 22, 3))
        for i in range(26):
            t = i / 25
            for j in range(22):
                s = j / 21
                larg = l / 2 * t
                k = s * (1 - ouvre * (.35 + .65 * t))      # rabat ouvert, roulé vers le côté
                x = larg - larg * k
                P[i, j] = (sg * x, -L / 2 + .02 - .10 * math.sin(s * 9 + 2 * t) * s * t - .08 * s, max(H * (1 - t) - .02, .01))
        solid(grid('rabat', P, to), .005, 1)
    for y in (-L / 2 - .02, L / 2 + .02):
        tube('mat', [(0, y, -.1), (.004, y, H * .5), (0, y, H + .16)], .026, bo)
    tube('faitiere', [(0, -L / 2 - .22, H + .005), (0, 0, H - .03), (0, L / 2 + .1, H + .005)], .018, bo)
    for sg in (-1, 1):
        for y in np.linspace(-L / 2, L / 2, 4):
            a, b = (sg * l / 2 * .98, y, .06), (sg * (l / 2 + .34), y * 1.05, .02)
            tube('hauban', [a, b], .0055, co)
            tube('piquet', [(b[0] + sg * .02, b[1], .12), (b[0] - sg * .01, b[1], -.12)], .013, bo)
    for y, s in ((-L / 2, -1), (L / 2, 1)):
        for sg in (-1, 1):
            tube('hauban', [(0, y, H + .10), (sg * .55, y + s * 1.05, .02)], .0055, co)
    # couche : couverture roulée et coussin, à peine visibles
    cv = weave(mat('couverture2', (.17, .12, .075), .95, sheen=.3, bump=.5, scale=60, var=.25))
    boite((-.42, .35, .10), (.62, 1.5, .16), cv, biseau=.06)
    boite((.55, .2, .18), (.42, .60, .34), bo, biseau=.02)


def carnet(ouvert=True):
    """Le carnet du passeur : couverture de cuir, pages écrites d'une main illisible, lacet."""
    from objets import image_matiere, uv_grille
    from PIL import ImageDraw
    r = np.random.default_rng(4)
    W, Hh = 700, 900
    im = Image.new('RGB', (W * 2, Hh), (222, 202, 160))
    d = ImageDraw.Draw(im)
    for p in (0, 1):
        for i in range(17):
            y, x = 110 + i * 42, p * W + 90 + r.uniform(-6, 6)
            if p == 1 and 5 <= i <= 10:
                continue
            fin = p * W + W - 80 - (r.uniform(80, 300) if i in (6, 16) else r.uniform(0, 40))
            while x < fin:
                l = r.uniform(30, 90)
                q = [(x + t * l, y - 9 * abs(math.sin(t * l / 5)) - (12 if r.random() < .07 else 0)) for t in np.linspace(0, 1, int(l / 2.2))]
                d.line(q, fill=(46, 38, 44), width=4)
                x += l + 16
    c = [(W + 110, 540), (W + 200, 420), (W + 250, 460), (W + 360, 330), (W + 470, 450), (W + 600, 530)]
    d.line(c, fill=(46, 38, 44), width=6)
    pa = image_matiere('carnet', im, .85, .2)
    cu = mat('cuir-carnet', (.115, .052, .026), .5, bump=.7, scale=60, var=.28)
    tr = mat('tranche', (.52, .44, .31), .9, bump=.6, scale=200, var=.15)
    L, H = .30, .20                # deux pages côte à côte
    nu, nv = 60, 10
    P = np.zeros((nv, nu, 3))
    for j in range(nu):
        s = j / (nu - 1) * 2 - 1
        z = .030 * (1 - math.exp(-abs(s) * 9)) * (1 - .55 * abs(s)) + .012
        for i in range(nv):
            P[i, j] = (s * L / 2 * .97, H / 2 - H * i / (nv - 1), z)
    o = grid('pages', P, pa)
    uv_grille(o, nu, nv)
    for y in (-H / 2, H / 2):
        a = np.array([[(x, y, z * k + .006 * (1 - k)) for x, _, z in P[0]] for k in (0, 1)])
        grid('tranche', a, tr)
    for sg in (-1, 1):
        boite((sg * L / 4 * 1.03, 0, .004), (L / 2 * 1.03, H * 1.06, .007), cu, (0, sg * -1.5, 0), .002)
    tube('lacet', [(.0, -H / 2 - .002, .010), (.02, -H / 2 - .05, .004), (.06, -H / 2 - .07, .003), (.05, -H / 2 - .11, .003)], .0022, cu)


def caisse(L=.62, l=.42, H=.36, graine=0):
    r = np.random.default_rng(graine)
    b = mat('planche', (.23, .150, .088), .82, bump=.9, scale=18, var=.32)
    fe = mat('ferrure', (.07, .066, .062), .5, .8, bump=.4, scale=40)
    n = 4
    for i in range(n):
        z = H * (i + .5) / n
        for s in (-1, 1):
            boite((r.normal(0, .003), s * l / 2, z), (L, .022, H / n - .008), b, biseau=.004)
            boite((s * L / 2, r.normal(0, .003), z), (.022, l, H / n - .008), b, biseau=.004)
    for i in range(4):
        boite((0, -l / 2 + l * (i + .5) / 4, H + .010), (L + .05, l / 4 - .006, .024), b, (0, 0, r.normal(0, .3)), .004)
    for sx in (-1, 1):
        for sy in (-1, 1):
            boite((sx * (L / 2 - .02), sy * (l / 2 + .013), H / 2), (.05, .012, H * .98), fe, biseau=.003)


# ------------------------------------------------------------------ feu
def flamme(m, h=.55, r0=.12, graine=0, ondul=1.0):
    r = np.random.default_rng(graine)
    n, k = 28, 26
    P = np.zeros((k, n, 3))
    ph = r.uniform(0, 6.28, 3)
    for i in range(k):
        t = i / (k - 1)
        rr = r0 * (math.sin(math.pi * min(1, t * .80 + .20)) ** .9) * (1 - t) ** .55 + .001
        cx = ondul * .10 * t * math.sin(3.2 * t + ph[0]) * h
        cy = ondul * .08 * t * math.sin(2.7 * t + ph[1]) * h
        for j in range(n):
            a = j / n * PI2
            q = rr * (1 + .22 * math.sin(3 * a + 5 * t + ph[2]) * t + .12 * math.sin(5 * a - 7 * t))
            P[i, j] = (cx + q * math.cos(a), cy + q * math.sin(a), h * t)
    o = grid('flamme', P, m, close=True)
    for q in (o,):
        q.visible_shadow = False
    return o


def matiere_flamme(force=2.1):
    """Flamme : émission dégradée du jaune clair au rouge, bords transparents."""
    m = bpy.data.materials.new('flamme-feu')
    m.use_nodes = True
    N, L = m.node_tree.nodes, m.node_tree.links
    N.remove(N['Principled BSDF'])
    out = [n for n in N if n.type == 'OUTPUT_MATERIAL'][0]
    tc = N.new('ShaderNodeTexCoord')
    sp = N.new('ShaderNodeSeparateXYZ')
    L.new(tc.outputs['Generated'], sp.inputs[0])
    r = N.new('ShaderNodeValToRGB')
    e = r.color_ramp.elements
    e[0].position, e[0].color = 0, (1, .62, .14, 1)
    e[1].position, e[1].color = 1, (1, .20, .012, 1)
    e.new(.45).color = (1, .46, .05, 1)
    L.new(sp.outputs['Z'], r.inputs[0])
    em = N.new('ShaderNodeEmission')
    em.inputs[1].default_value = force
    L.new(r.outputs[0], em.inputs[0])
    lw = N.new('ShaderNodeLayerWeight')
    lw.inputs['Blend'].default_value = .38
    iv = N.new('ShaderNodeMath')
    iv.operation = 'SUBTRACT'
    iv.inputs[0].default_value = 1
    L.new(lw.outputs['Facing'], iv.inputs[1])
    h = N.new('ShaderNodeMapRange')
    h.inputs['From Min'].default_value, h.inputs['From Max'].default_value = .45, 1.0
    h.inputs['To Min'].default_value, h.inputs['To Max'].default_value = 1, .10
    L.new(sp.outputs['Z'], h.inputs['Value'])
    mu = N.new('ShaderNodeMath')
    mu.operation = 'MULTIPLY'
    L.new(iv.outputs[0], mu.inputs[0])
    L.new(h.outputs[0], mu.inputs[1])
    tr = N.new('ShaderNodeBsdfTransparent')
    mx = N.new('ShaderNodeMixShader')
    L.new(mu.outputs[0], mx.inputs[0])
    L.new(tr.outputs[0], mx.inputs[1])
    L.new(em.outputs[0], mx.inputs[2])
    L.new(mx.outputs[0], out.inputs['Surface'])
    return m


def feu(taille=1.0, puissance=60, gaz=True, vers=(0, -10), instant=.25):
    """Petit feu de camp : cercle de pierres, bûches, braises, flammes et leur lumière. gaz : les flammes calculées de grand-jeu/feu_vif.py, tournées vers « vers »."""
    r = np.random.default_rng(6)
    pi = mat('pierre-feu', (.115, .105, .095), .95, bump=1, scale=26, var=.35)
    bu = mat('buche', (.070, .046, .030), .9, bump=1, scale=22, var=.4)
    br = mat('braise', (.9, .2, .03), 1, emit=((1, .20, .025), 7), var=.3)
    ce = mat('cendre', (.05, .047, .045), 1, bump=1, scale=40, var=.3)
    s = taille
    for i in range(11):
        a = i / 11 * PI2 + r.normal(0, .06)
        t = r.uniform(.13, .19) * s
        roche((.36 * s * math.cos(a), .36 * s * math.sin(a), t * .22), (t * 1.2, t, t * .8), pi, graine=20 + i, sub=4)
    P = np.array([[(k * .30 * s * math.cos(a), k * .30 * s * math.sin(a), .035 * s * (1 - k * k) + .004) for a in np.linspace(0, PI2, 40, endpoint=False)] for k in np.linspace(.01, 1, 8)])
    grid('cendre', P, ce, close=True)
    for i in range(7):
        a = i / 7 * PI2 + r.normal(0, .15)
        u = np.array([math.cos(a), math.sin(a), 0])
        tube('buche', [tuple(u * .30 * s + [0, 0, .045 * s]), tuple(u * .12 * s + [0, 0, .12 * s]), tuple(-u * .03 * s + [0, 0, .23 * s])], .030 * s * r.uniform(.8, 1.2), bu)
    for i in range(46):
        a, d = r.uniform(0, PI2), .19 * s * math.sqrt(r.random())
        t = r.uniform(.018, .042) * s
        roche((d * math.cos(a), d * math.sin(a), .035 * s), (t, t, t * .7), br, graine=60 + i, sub=2)
    if gaz:
        sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'grand-jeu'))
        from feu_vif import Brasier
        b = Brasier((0, 0, .04 * s), .72 * s, vers)
        b.garde = True
        b.poser(instant)                                                    # de toute la boucle, l'instant où les langues sont réunies
    # étincelles
    et = mat('etincelle', (1, .5, .1), 1, emit=((1, .36, .05), 14), var=0)
    for i in range(17):
        z = r.uniform(.5, 1.5) * s
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=.0022, location=(r.normal(0, .05 + .12 * z), r.normal(0, .05 + .12 * z), z))
        bpy.context.object.data.materials.append(et)
    lampe((0, 0, .34 * s), puissance, (1, .47, .16), .13 * s, 'feu')
    lampe((.05, -.05, .62 * s), puissance * .35, (1, .52, .20), .10 * s, 'feu')


# ------------------------------------------------------------------ bâtiments à l'échelle humaine
def matiere_mur():
    """Moellons irréguliers : cellules de Voronoï étirées, joints en creux."""
    m = mat('mur', (.2, .18, .15), .93, bump=0, var=.10)
    N, L = m.node_tree.nodes, m.node_tree.links
    b = N['Principled BSDF']
    tc = N.new('ShaderNodeTexCoord')
    ge = N.new('ShaderNodeNewGeometry')
    sp, cb = N.new('ShaderNodeSeparateXYZ'), N.new('ShaderNodeCombineXYZ')
    L.new(tc.outputs['Object'], sp.inputs[0])
    ad = N.new('ShaderNodeMath')
    ad.operation = 'ADD'
    L.new(sp.outputs['X'], ad.inputs[0])
    L.new(sp.outputs['Y'], ad.inputs[1])
    L.new(ad.outputs[0], cb.inputs['X'])
    my = N.new('ShaderNodeMath')
    my.operation = 'MULTIPLY'
    my.inputs[1].default_value = 1.75
    L.new(sp.outputs['Z'], my.inputs[0])
    L.new(my.outputs[0], cb.inputs['Y'])
    v, e = N.new('ShaderNodeTexVoronoi'), N.new('ShaderNodeTexVoronoi')
    e.feature = 'DISTANCE_TO_EDGE'
    for q in (v, e):
        q.inputs['Scale'].default_value = 3.1
        q.inputs['Randomness'].default_value = .78
        L.new(cb.outputs[0], q.inputs['Vector'])
    no = N.new('ShaderNodeTexNoise')
    no.inputs['Scale'].default_value, no.inputs['Detail'].default_value = 14, 9
    L.new(tc.outputs['Object'], no.inputs['Vector'])
    sv = N.new('ShaderNodeSeparateColor')
    L.new(v.outputs['Color'], sv.inputs[0])
    r = N.new('ShaderNodeValToRGB')
    q = r.color_ramp.elements
    q[0].color, q[1].color = (.135, .120, .100, 1), (.330, .295, .240, 1)
    q.new(.5).color = (.225, .205, .175, 1)
    L.new(sv.outputs[0], r.inputs[0])
    j = N.new('ShaderNodeMapRange')
    j.inputs['From Min'].default_value, j.inputs['From Max'].default_value = .015, .075
    L.new(e.outputs['Distance'], j.inputs['Value'])
    mj = N.new('ShaderNodeMixRGB')
    mj.inputs[1].default_value = (.085, .075, .062, 1)
    L.new(j.outputs[0], mj.inputs[0])
    L.new(r.outputs[0], mj.inputs[2])
    mn = N.new('ShaderNodeMixRGB')
    mn.blend_type = 'OVERLAY'
    mn.inputs[0].default_value = .55
    L.new(mj.outputs[0], mn.inputs[1])
    L.new(no.outputs['Fac'], mn.inputs[2])
    L.new(mn.outputs[0], b.inputs['Base Color'])
    h = N.new('ShaderNodeMath')
    h.operation = 'MULTIPLY_ADD'
    h.inputs[1].default_value = .30
    L.new(no.outputs['Fac'], h.inputs[0])
    L.new(j.outputs[0], h.inputs[2])
    bu = N.new('ShaderNodeBump')
    bu.inputs['Strength'].default_value, bu.inputs['Distance'].default_value = .9, .035
    L.new(h.outputs[0], bu.inputs['Height'])
    L.new(bu.outputs[0], b.inputs['Normal'])
    return m


def matieres_batiment():
    return dict(st=matiere_mur(), bo=mat('poutre', (.150, .092, .054), .85, bump=.9, scale=9, var=.32),
                bc=mat('poutre-claire', (.30, .195, .110), .80, bump=.8, scale=9, var=.26), ba=mat('bardeau', (.165, .125, .092), .85, bump=.8, scale=12, var=.42),
                bn=mat('bardeau-neuf', (.34, .220, .125), .78, bump=.7, scale=12, var=.34), fe=mat('fenetre', (1, .6, .25), 1, emit=((1, .52, .17), 3.4), var=.10),
                no=mat('noir', (.010, .011, .012), .4), pi=mat('pierre-taille', (.33, .305, .26), .92, bump=.9, scale=7, var=.25))


def toit(L, l, H, R, deb=.38, mats=(None, None), neuf=1.0, graine=0, pas=.24, lb=.17):
    """Toit à deux pans couvert de bardeaux un par un. Faîte selon X, bas du toit à la hauteur H."""
    r = np.random.default_rng(graine)
    ang = math.atan2(R, l / 2)
    long = (l / 2 + deb) / math.cos(ang)
    V, F, S = [], [], []
    nx = int((L + 2 * deb) / lb)
    ny = int(long / pas) + 1
    for sg in (-1, 1):
        u = np.array([0, sg * math.cos(ang), -math.sin(ang)])       # vers le bas de la pente
        n = np.array([0, sg * math.sin(ang), math.cos(ang)])
        som = np.array([0, 0, H + R])
        for j in range(ny):
            for i in range(nx + 1):
                x = -L / 2 - deb + (i + (.5 if j % 2 else 0)) * lb + r.normal(0, .006)
                if x > L / 2 + deb:
                    continue
                d0 = j * pas - .05
                lo = pas * 1.55 + r.normal(0, .015)
                w = lb * r.uniform(.84, .97) / 2
                e = .017 * r.uniform(.8, 1.3)
                le = .020 + r.uniform(0, .012)
                k = len(V)
                for dd, z0 in ((d0, .002), (min(d0 + lo, long + .05), le)):
                    for xx, zz in ((-w, 0), (w, 0), (w, e), (-w, e)):
                        V.append(som + u * dd + n * (z0 + zz + .03) + np.array([x + xx, 0, 0]))
                F += [(k + 3, k + 2, k + 6, k + 7), (k + 4, k + 7, k + 6, k + 5), (k, k + 3, k + 7, k + 4), (k + 1, k + 5, k + 6, k + 2)]
                S += [1 if r.random() < neuf else 0] * 4
    me = bpy.data.meshes.new('toit')
    me.from_pydata([tuple(v) for v in V], [], F)
    for m in mats:
        me.materials.append(m)
    me.polygons.foreach_set('material_index', S)
    me.update()
    o = bpy.data.objects.new('toit', me)
    bpy.context.scene.collection.objects.link(o)
    return o, ang, long


def maison(M, L=6.0, l=4.6, H=2.7, R=2.3, allumee=True, neuf=1.0, porte_x=-1.2, fen=(1.2,), etage=True, cheminee=True, graine=0, pignon_bois=True, porte_ouverte=False, fen_pignon=()):
    """Maison de pierre, toit de bardeaux. La façade à la porte regarde vers -Y."""
    r = np.random.default_rng(graine)
    # murs : un pavé et deux pignons
    boite((0, 0, H / 2 - .3), (L, l, H + .6), M['st'], biseau=.02)
    for s in (-1, 1):
        x = s * (L / 2 - .001)
        mesh('pignon', [(x, -l / 2, H), (x, l / 2, H), (x, 0, H + R)], [(0, 1, 2)], M['bo'] if pignon_bois else M['st'], smooth=False)
        if pignon_bois:
            n = int(l / .19)
            for i in range(n):
                y = -l / 2 + (i + .5) * l / n
                h = R * (1 - abs(y) / (l / 2)) - .03
                if h > .05:
                    boite((s * (L / 2 + .018), y, H + h / 2), (.03, l / n - .014, h), M['bo'], biseau=.004)
    _, ang, long = toit(L, l, H, R, mats=(M['ba'], M['bn']), neuf=neuf, graine=graine)
    # sous-face, chevrons, rives, faîtage
    for sg in (-1, 1):
        for x in np.linspace(-L / 2 - .30, L / 2 + .30, int(L / .55) + 1):
            m = Vector((x, sg * (l / 2 + .30) / 2 + sg * .0, H + R - (R + .30 * math.tan(ang)) / 2 - .06))
            boite(m, (.09, long * .985, .11), M['bo'], (-sg * math.degrees(ang), 0, 0), .008)
        for x in (-L / 2 - .39, L / 2 + .39):
            boite((x, sg * (l / 2 + .32) / 2, H + R - (R + .32 * math.tan(ang)) / 2 - .01), (.05, long * 1.0, .20), M['bc'] if neuf > .5 else M['bo'], (-sg * math.degrees(ang), 0, 0), .008)
    boite((0, 0, H + R + .055), (L + .82, .20, .07), M['bc'] if neuf > .5 else M['bo'], biseau=.02)
    for s in (-1, 1):
        for t in (-1, 1):
            for i in range(int(H / .30)):          # chaînage d'angle
                w = .42 if i % 2 else .28
                boite((s * (L / 2 - w / 2 + .025), t * (l / 2 - (.70 - w) / 2 + .025), .15 + i * .30), (w, .70 - w, .27), M['pi'], biseau=.02, jeu=.012, r=r)
    # fenêtres et porte de la façade
    y = -l / 2

    def fenetre(x, z, w=.80, h=.92, face='y', s=-1, lum=allumee):
        q = (lambda a, b, c: (x + a, s * (l / 2) + s * b, z + c)) if face == 'y' else (lambda a, b, c: (s * (L / 2) + s * b, x + a, z + c))
        d = (lambda a, b, c: (a, b, c)) if face == 'y' else (lambda a, b, c: (b, a, c))
        boite(q(0, .004, 0), d(w, .02, h), M['fe'] if lum else M['no'], biseau=0)
        for a in (-w / 2, w / 2):
            boite(q(a, .035, 0), d(.09, .10, h + .14), M['bo'], biseau=.008)
        for c in (-h / 2, h / 2):
            boite(q(0, .040, c), d(w + .26, .12, .10), M['bo'], biseau=.008)
        boite(q(0, .022, 0), d(.035, .035, h), M['bo'], biseau=.004)
        for c in (-h / 6, h / 6):
            boite(q(0, .022, c), d(w, .030, .030), M['bo'], biseau=.004)
        boite(q(0, .07, -h / 2 - .09), d(w + .34, .20, .09), M['pi'], biseau=.015)
        for a in (-1, 1):                       # volets
            boite(q(a * (w / 2 + .30), .045, 0), d(.44, .045, h + .06), M['bo'], biseau=.006)
            for c in (-h * .3, h * .3):
                boite(q(a * (w / 2 + .30), .075, c), d(.42, .025, .08), M['bc'], biseau=.004)
        if lum:
            c = q(0, .75, -.05)
            lampe(c, 26, (1, .54, .22), .30, 'fenetre')
    for x in fen:
        fenetre(x, 1.45)
    boite((porte_x, y - .010, 1.02), (1.04, .03, 2.06), M['fe'] if porte_ouverte and allumee else M['bo'], biseau=0)
    if porte_ouverte:
        o = boite((porte_x - .52 - .42, y - .30, 1.02), (1.0, .06, 2.02), M['bo'], (0, 0, 38), .01)
        lampe((porte_x, y - .8, 1.2), 40, (1, .54, .22), .4, 'porte')
    else:
        for i in range(6):
            boite((porte_x - .52 + 1.04 * (i + .5) / 6, y - .045, 1.02), (.165, .045, 2.04), M['bo'], biseau=.008)
        for z in (.45, 1.62):
            boite((porte_x, y - .075, z), (.96, .025, .10), M['no'], biseau=.004)
    for a in (-.62, .62):
        boite((porte_x + a, y - .05, 1.05), (.20, .16, 2.16), M['pi'], biseau=.02)
    boite((porte_x, y - .06, 2.24), (1.70, .20, .26), M['bo'], biseau=.02)
    boite((porte_x, y - .42, -.02), (1.5, .75, .18), M['pi'], biseau=.03)
    for s, x, z in fen_pignon:
        fenetre(x, z, .74, .84, 'x', s)
    if etage:
        for s in (-1, 1):
            fenetre(0, H + R * .34, .62, .72, 'x', s)
    if cheminee:
        cx = L * .27
        boite((cx, l * .12, H + R * .78), (.72, .72, R * 1.35), M['st'], biseau=.03)
        boite((cx, l * .12, H + R * .78 + R * .675 + .05), (.90, .90, .12), M['pi'], biseau=.03)
    return fenetre


def roue_a_aubes(M, R=1.75, larg=.80, pales=16):
    """Roue du moulin, axe selon X, centrée à l'origine."""
    b, c = M['bo'], M['bc']
    for x in (-larg / 2, larg / 2):
        n = 16
        for i in range(n):
            a = (i + .5) / n * PI2
            w = 2 * R * math.tan(math.pi / n) * 1.02
            for rr, h in ((R, .20), (R * .62, .13)):
                boite((x, rr * math.cos(a) * .985, rr * math.sin(a) * .985), (.085, h, w * rr / R), b, (math.degrees(a), 0, 0), .010)
        for i in range(4):
            a = i / 4 * math.pi + .2
            boite((x + .055 * np.sign(x), 0, 0), (.075, 2 * R * .97, .15), c, (math.degrees(a), 0, 0), .010)
    for i in range(pales):
        a = i / pales * PI2
        q = R * .86
        boite((0, q * math.cos(a), q * math.sin(a)), (larg * .98, .36, .045), b, (math.degrees(a) - 14, 0, 0), .008)
        q2 = R * .74
        boite((0, q2 * math.cos(a + .12), q2 * math.sin(a + .12)), (larg * .98, .04, .30), b, (math.degrees(a + .12) + 12, 0, 0), .006)
    tube('essieu', [(-larg / 2 - .75, 0, 0), (0, 0, 0), (larg / 2 + .55, 0, 0)], .125, b)
    fer = mat('fer', (.075, .070, .065), .5, .85, bump=.4, scale=30)
    for x in (-larg / 2 - .12, larg / 2 + .12):
        tube('frette', [(x, .135 * math.cos(t), .135 * math.sin(t)) for t in np.linspace(0, PI2, 24)], .022, fer, True)


def roue_et_auge(M, R=1.55, larg=.78, haut=2.78):
    """La roue (axe X, au ras de l'eau), l'auge qui amène l'eau par l'amont (+Y) et l'eau qui tombe sur les aubes."""
    e = groupe(roue_a_aubes, M, R, larg, 16, loc=(0, 0, 1.05))
    e.rotation_euler[0] = math.radians(7)
    b = M['bc']
    for sg in (-1, 1):
        boite((sg * .30, 3.1, haut + .10), (.05, 5.8, .26), b, biseau=.01)
    boite((0, 3.1, haut), (.62, 5.8, .05), b, biseau=.01)
    for y in (1.75, 3.6, 5.5):
        for sg in (-1, 1):
            boite((sg * .36, y, 1.2), (.12, .12, 3.3), M['bo'], (0, sg * -2, 0), .01)
        boite((0, y, haut - .10), (.95, .12, .12), M['bo'], biseau=.01)
        boite((0, y, 1.45), (.85, .09, .09), M['bo'], (0, 0, 0), .01)
    vo = mat('voile', (.80, .84, .86), .35, var=.05)
    vo.node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value = .60
    P = np.array([[(k * .27, .22 - .75 * t - .35 * t * t + .02 * math.sin(9 * k + 5 * t), haut + .10 - .20 * t - 1.05 * t * t) for k in np.linspace(-1, 1, 18)] for t in np.linspace(0, 1, 26)])
    grid('chute', P, vo)
    ea = np.array([[(k * .27, y, haut + .13 + .008 * math.sin(5 * y + 3 * k)) for k in np.linspace(-1, 1, 8)] for y in np.linspace(.2, 5.9, 60)])
    grid('auge', ea, vo)


def pierre_levee(p, h, w, graine=0, rot=0.0, inclin=0.0, m=None, veine=False):
    """Pierre levée détaillée ; veine=True y creuse une faille dont l'émission est la matière « lueur-pierre »."""
    r = np.random.default_rng(100 + graine)
    n, k = 180, 220
    T = np.linspace(0, PI2, n, endpoint=False)
    z = np.linspace(-.12, 1, k)
    A, Z = np.meshgrid(T, z)
    # section presque rectangulaire, sommet cassé
    e = 3.2
    c, s = np.cos(A), np.sin(A)
    q = (np.abs(c) ** e + np.abs(s / .58) ** e) ** (-1 / e)
    top = 1 - .13 * r.uniform(.3, 1) * (1 + np.cos(A - r.uniform(0, 6)) * q) / 2
    ta = np.clip(Z / top, 0, 1)
    prof = (1 - r.uniform(.12, .34) * ta ** 1.5) * np.clip(1 - np.clip((ta - .86) / .14, 0, 1) ** 3.5, 0, 1) ** .5
    X, Y = c * q * prof * w / 2, s * q * prof * w / 2
    # vers le centre du sommet, toutes les génératrices montent à la même hauteur : une tête bombée, jamais un trou
    tt = np.clip((ta - .86) / .14, 0, 1)
    ZZ = np.where(ta < .86, Z, .86 * top + (top.max() * .985 - .86 * top) * tt ** .8) * h
    P = np.dstack([X, Y, ZZ])
    N = np.dstack([c, s, np.zeros_like(c)])
    b = 0
    for f in (1.3, 2.1, 3.3, 5.2, 8.5, 14, 23, 38):
        for _ in range(4):
            d = r.normal(0, 1, 3) * [1, 1, .55]
            b = b + np.sin((P @ d) * f * 1.6 / w + r.uniform(0, 6.28)) / f
    st = np.sin(ZZ * 9 + 1.6 * np.sin(X * 6 + graine) + r.uniform(0, 6)) * .010
    # le relief s'efface au sommet, où la section se referme : sinon la surface se croise et fait une encoche
    P = P + N * ((b * .022 * w + st * .7) * np.clip(prof * 1.8, 0, 1))[..., None]
    # la masse a éclaté par pans : des faces presque planes, des arêtes vives, rien d'un galet
    for _ in range(26):
        t_, ph = r.uniform(0, 6.28), r.normal(0, .30)
        d = np.array([math.cos(t_) * math.cos(ph), math.sin(t_) * math.cos(ph), math.sin(ph)])
        k = P @ d
        ici = np.exp(-((ZZ / h - r.uniform(.05, 1.0)) / r.uniform(.12, .34)) ** 2)
        lim = np.percentile(k, r.uniform(80, 95)) + r.uniform(0, .02) * w
        P = P - (np.maximum(0, k - lim) * np.clip(ici * 1.8, 0, 1) * .86)[..., None] * d
    if not m:
        m = bpy.data.materials.get('menhir-pres')
        if not m:
            from roc import pierre_brute
            m = pierre_brute(mat('menhir-pres', (.225, .212, .190), .95, bump=None, var=.10))
    if veine:
        m = m.copy()
        m.name = 'menhir-chaud'
    o = grid('pierre', P, m, close=True)
    if veine:
        zz, aa = ZZ / h, (A - veine[0] + np.pi) % PI2 - np.pi
        mil = .16 * np.sin(zz * 7.5 + 1) + .07 * np.sin(zz * 19) + .03 * np.sin(zz * 43)
        v = np.exp(-((aa - mil) / (.050 + .035 * np.sin(zz * 11 + 2))) ** 2) * np.clip((zz - .12) / .1, 0, 1) * np.clip((.90 - zz) / .1, 0, 1)
        for z0, sg, l in ((.36, 1, .75), (.55, -1, .85), (.70, 1, .55)):
            t = np.clip(sg * (aa - mil), 0, l)
            v = np.maximum(v, np.exp(-((zz - z0 - .16 * t - .015 * np.sin(aa * 14)) / .0085) ** 2) * (sg * (aa - mil) > 0) * (sg * (aa - mil) < l) * (1 - t / l) ** .5)
        ha = np.exp(-np.abs(aa - mil) / .42) * np.clip((zz - .04) / .2, 0, 1) * np.clip((.98 - zz) / .15, 0, 1)
        for nom, val in (('veine', v), ('halo', ha)):
            o.data.attributes.new(nom, 'FLOAT', 'POINT').data.foreach_set('value', val.astype(np.float32).ravel())
        Nn, L = m.node_tree.nodes, m.node_tree.links
        bs = Nn['Principled BSDF']
        at, ah = Nn.new('ShaderNodeAttribute'), Nn.new('ShaderNodeAttribute')
        at.attribute_name, ah.attribute_name = 'veine', 'halo'
        rp = Nn.new('ShaderNodeValToRGB')
        el = rp.color_ramp.elements
        el[0].position, el[0].color = 0, (0, 0, 0, 1)
        el[1].position, el[1].color = 1, (1, .56, .16, 1)
        el.new(.45).color = (.55, .14, .012, 1)
        L.new(at.outputs['Fac'], rp.inputs[0])
        ml = Nn.new('ShaderNodeMixRGB')
        ml.blend_type = 'MULTIPLY'
        ml.inputs[0].default_value = 1
        ml.inputs[2].default_value = (.040, .013, .003, 1)
        L.new(ah.outputs['Fac'], ml.inputs[1])
        ad = Nn.new('ShaderNodeMixRGB')
        ad.blend_type = 'ADD'
        ad.inputs[0].default_value = 1
        L.new(rp.outputs[0], ad.inputs[1])
        L.new(ml.outputs[0], ad.inputs[2])
        L.new(ad.outputs[0], bs.inputs['Emission Color'])
        bs.inputs['Emission Strength'].default_value = 1.0
    o.location = p
    o.rotation_euler = (math.radians(inclin), math.radians(inclin * .6), math.radians(rot))
    return o


def anneau_de_pierre(R=3.2, larg=.85, ep=1.3, n=26, m=None, bz=None, graine=0):
    """La porte : grand anneau de voussoirs, axe selon Y, centre à l'origine ; filet de bronze gravé à l'intérieur."""
    r = np.random.default_rng(graine)
    for i in range(n):
        a0, a1 = i / n * PI2, (i + 1) / n * PI2
        g = .006
        nn = 7
        rr = [R + r.normal(0, .010), R + larg + r.normal(0, .045)]
        bm = bmesh.new()
        S = []
        for y in (-ep / 2 + r.normal(0, .025), ep / 2):
            l = []
            for q, sens in ((rr[0], 1), (rr[1], -1)):
                for t in (np.linspace(a0 + g, a1 - g, nn) if sens > 0 else np.linspace(a1 - g, a0 + g, nn)):
                    l.append(bm.verts.new((q * math.cos(t), y, q * math.sin(t))))
            S.append(l)
        k = len(S[0])
        bm.faces.new(S[0])
        bm.faces.new(S[1][::-1])
        for j in range(k):
            bm.faces.new((S[0][j], S[1][j], S[1][(j + 1) % k], S[0][(j + 1) % k]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        me = bpy.data.meshes.new('voussoir')
        bm.to_mesh(me)
        bm.free()
        me.materials.append(m)
        o = bpy.data.objects.new('voussoir', me)
        bpy.context.scene.collection.objects.link(o)
        b = o.modifiers.new('b', 'BEVEL')
        b.width, b.segments, b.limit_method = .035, 3, 'ANGLE'
        s = o.modifiers.new('s', 'SUBSURF')
        s.subdivision_type = 'SIMPLE'
        s.levels = s.render_levels = 4
        d = o.modifiers.new('d', 'DISPLACE')
        t = bpy.data.textures.get('pierre-porte') or bpy.data.textures.new('pierre-porte', 'CLOUDS')
        t.noise_scale, t.noise_depth = .32, 6
        d.texture, d.strength, d.texture_coords = t, .075, 'GLOBAL'
    # le mortier : les joints sont pleins, un peu en retrait ; le ciel ne passe plus entre les blocs
    t, y = np.linspace(0, PI2, 361), np.array([-ep / 2 + .055, -ep / 2 + .055, ep / 2 - .055, ep / 2 - .055])
    q = np.array([R + .055, R + larg - .085, R + larg - .085, R + .055])
    q = q[None, :] + .012 * np.sin(t * 61)[:, None] + .008 * np.sin(t * 143 + 1)[:, None]
    q[-1] = q[0]
    M = np.stack([q * np.cos(t)[:, None], np.broadcast_to(y, q.shape), q * np.sin(t)[:, None]], 2)
    M = np.concatenate([M, M[:, :1]], 1)
    grid('mortier', M, bpy.data.materials.get('mortier') or mat('mortier', (.105, .096, .082), .97, bump=1, scale=60, var=.22))
    if bz:
        for q, w in ((R - .02, .045), (R + larg * .5, .030)):
            for y in (-ep / 2 - .015,) if q > R else (-ep / 2 + .03,):
                tube('filet', [(q * math.cos(t), y, q * math.sin(t)) for t in np.linspace(0, PI2, 120)], w, bz, True)
        for i in range(6):                  # six repères, un par balise
            a = math.radians(90 + (i - 2.5) * 24)
            o = cyl('repere', (0, 0, 0), .145, .08, bz, seg=36)
            o.location = ((R + larg * .5) * math.cos(a), -ep / 2 - .03, (R + larg * .5) * math.sin(a))
            o.rotation_euler = (math.radians(90), 0, 0)
