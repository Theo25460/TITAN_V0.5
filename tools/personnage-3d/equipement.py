"""Ce que les jours actifs ajoutent au passeur : une cape à capuche, puis des pièces de cuir, de bois, de laiton et de laine.

Chaque pièce se pose sur ce qui est déjà là : un rayon cherche la surface, la sangle la suit. Le corps, lui, ne bouge jamais.
"""
import math

import numpy as np
import bpy
import bmesh
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

from corps_passeur import (A, X, Y, Z, arbre, boucle, bruit, choc, cuir, derouler, drape, etoffe, fige, laine, laiton, loft, maille, matiere, melange,
                           nodes, rampe, relief, rot, ruban, salir, subdiv, tube, unit)


def alea(g):
    return np.random.default_rng(g)


def nouveaux(f):
    """Joue f et rend les objets qu'elle a créés."""
    avant = set(bpy.data.objects)
    f()
    return [o for o in bpy.data.objects if o not in avant]


def place(objs, M):
    M = Matrix(np.asarray(M).tolist())
    for o in objs:
        o.matrix_world = M @ o.matrix_world
    bpy.context.view_layer.update()
    return objs


def pose(p, R=None, k=1.):
    M = np.eye(4)
    M[:3, :3] = (np.eye(3) if R is None else np.asarray(R)) * k
    M[:3, 3] = p
    return M


# ------------------------------------------------------------------ la cape et sa capuche
# Le dossier du fauteuil et ses poignées : centre, demi-tailles, inclinaison.
DOSSIER = (np.array([0, .300, .78]), (.235, .085, .24), np.eye(3))
POIGNEES = np.array([.215, .338, .985])      # la gauche ; la droite est en face


def cape(s, longueur, obstacles=(), graine=3, images=58, ouvert=62, evase=.54, cols=132, rangs=None, vent=(.35, .45, 0), force=9, cotes=1., ouvert_bas=None):
    """Un seul drap, du sommet de la capuche à l'ourlet : c'est le tissu qui tombe et qui fait les plis. longueur : du cou à l'ourlet, dans le dos ; cotes : la part de cette longueur gardée sur les côtés ; ouvert_bas : l'ouverture sous le cou, quand la cape est rejetée derrière les bras."""
    c = s.c
    te, co, ep = c.T['head'], c.T['neck01'], (c.T['upperarm01.L'] + c.T['upperarm01.R']) / 2
    haut = s.pose[:, 2].max()
    ctr = np.array([te[0], te[1] - .008, 0])
    rg = alea(graine)
    a = np.linspace(-math.pi + math.radians(ouvert), math.pi - math.radians(ouvert), cols)   # 0 = le dos (+Y), vers la droite puis la gauche
    zc = co[2] + .045
    # profil : (z, demi-largeur x, demi-profondeur y)
    prof = [(haut + .034, .002, .112), (haut + .030, .030, .116), (haut + .015, .062, .124), (haut - .012, .090, .136), (haut - .055, .110, .146), (haut - .110, .117, .146), (haut - .170, .112, .136), (haut - .225, .100, .122),
            (zc, .088, .108), (zc - .035, .120, .118), (zc - .080, .205, .160), (zc - .130, .275, .205)]
    ico = 8                                                            # la ligne du cou dans ce profil
    pz = np.array([q[0] for q in prof])
    lg = np.r_[0, np.cumsum(np.hypot(np.diff(pz), np.diff([q[1] for q in prof])))]
    bas = lg[-1] + max(.02, longueur - .16)
    rangs = rangs or int(bas / .0155)
    ls = np.linspace(0, bas, rangs)
    phase = np.cumsum(rg.normal(0, .55, cols))
    V = np.zeros((rangs, cols, 3))
    a0, A_ = a, np.zeros((rangs, cols))
    u = np.clip((np.abs(a) - math.radians(34)) / math.radians(36), 0, 1)
    part = 1 - (1 - cotes) * u * u * (3 - 2 * u)                       # l'ourlet remonte sur les côtés : les mains et les roues restent libres
    for i, L in enumerate(ls):
        if L <= lg[-1]:
            z, rx, ry = (np.interp(L, lg, [q[k] for q in prof]) for k in range(3))
        else:
            d = (L - lg[-1]) * part
            z, rx, ry = pz[-1] - d * math.cos(evase), prof[-1][1] + d * math.sin(evase), prof[-1][2] + d * math.sin(evase)
        t = np.clip((L - lg[ico]) / max(.01, bas - lg[ico]), 0, 1)
        a = a0 if ouvert_bas is None else a0 * (1 + (math.radians(180 - ouvert_bas) / a0[-1] - 1) * np.clip((L - lg[ico]) / .14, 0, 1))
        A_[i] = a
        q = 1 + .085 * t * np.sin(a * 9 + .5 * np.sin(phase * .12) + graine) + .035 * t * np.sin(a * 17 + graine * 2)
        V[i] = np.c_[ctr[0] - np.sin(a) * rx * q, ctr[1] + np.cos(a) * ry * q + (.020 if L < lg[ico - 1] else 0), np.broadcast_to(z, (cols,))]
        arriere = np.exp(-(a / .55) ** 2)
        if L < lg[ico]:                                                # la capuche : ronde sur le crâne, elle fuit vers l'arrière et finit en une pointe qui retombe
            y = V[i, :, 1] - ctr[1] - .02
            k = 1 - L / lg[ico]
            V[i, :, 2] -= .115 * k ** .8 * (np.maximum(0, y) / .14) ** 2 + .030 * k * (np.maximum(0, -y) / .11) ** 2
            pointe = np.exp(-(a / .38) ** 2) * math.exp(-((L / lg[ico] - .16) / .22) ** 2)
            V[i, :, 1] += .062 * pointe
            V[i, :, 2] -= .040 * pointe
            V[i, :, 0] *= 1 - .35 * pointe
    # rien ne commence à l'intérieur du corps : le tissu part de dehors, puis il se pose
    ar = arbre([s.corps, s.che, s.pan, *obstacles])
    R = np.hypot(V[..., 0] - ctr[0], V[..., 1] - ctr[1])
    mini = np.zeros_like(R)
    for i in range(3, rangs):
        for j in range(0, cols):
            d = np.array([-math.sin(A_[i, j]), math.cos(A_[i, j]), 0])
            h_ = ar.ray_cast(Vector((ctr[0], ctr[1], V[i, j, 2])) + Vector(d) * .9, Vector(-d), .9)
            if h_[0] is not None:
                mini[i, j] = math.hypot(h_[0][0] - ctr[0], h_[0][1] - ctr[1]) + .016
    for _ in range(3):
        mini[:, 1:-1] = np.maximum(mini[:, 1:-1], (mini[:, :-2] + mini[:, 2:]) / 2)
        mini[1:-1] = np.maximum(mini[1:-1], (mini[:-2] + mini[2:]) / 2)
    k = np.maximum(R, mini) / np.maximum(R, 1e-6)
    k[:3] = 1
    V[..., 0], V[..., 1] = ctr[0] + (V[..., 0] - ctr[0]) * k, ctr[1] + (V[..., 1] - ctr[1]) * k
    F = [[i * cols + j, i * cols + j + 1, (i + 1) * cols + j + 1, (i + 1) * cols + j] for i in range(rangs - 1) for j in range(cols - 1)]
    m = laine('cape', (.12, .62, .5) if longueur > .6 else (.6, 1.1, .12))
    o = maille('cape', V.reshape(-1, 3), F, m)
    tete = [q for q in range(3 * cols)]
    bord = [i * cols + j for i in range(rangs) if ls[i] < lg[ico] for j in (0, 1, cols - 2, cols - 1)]
    cou = [i * cols + j for i in range(rangs) if abs(ls[i] - lg[ico]) < .012 for j in range(cols)]
    drape(o, [(i, .75 - .45 * math.exp(-(a[i % cols] / .7) ** 2)) for i in tete] + [(i, .55) for i in bord] + [(i, .82) for i in cou], images, masse=.34, raideur=22, pli=.9, q=5, auto=False, ecart=.004)
    ob = choc([s.corps, s.che, s.pan, *obstacles], .020, .007)
    v = None
    if force:
        bpy.ops.object.effector_add(type='WIND', location=(0, 0, 1))
        v = bpy.context.object
        v.rotation_euler = Vector(vent).to_track_quat('Z', 'Y').to_euler()
        v.field.strength, v.field.noise, v.field.flow = force, 1.2, .5
    derouler(images)
    fige(o)
    bpy.data.objects.remove(ob)
    if v:
        bpy.data.objects.remove(v)
    degager(o, ar)
    s.cape = o
    if s.aide == 'fauteuil':                                           # la cape passe entre le dos et le dossier, les poignées restent libres
        presser(s, DOSSIER, .03)
        degager(o, arbre([s.corps, s.che, s.pan]), tours=2)
    for q in obstacles:
        bpy.data.objects.remove(q)                                     # des volumes d'essai : ils ne se voient jamais
    o['cols'], o['rangs'], o['cou'] = cols, rangs, int(np.searchsorted(ls, lg[ico]))
    q = o.data.vertices                                                # la couture du dessus : les deux moitiés de la capuche se rejoignent
    for j in range(cols // 2):
        u, v = q[j], q[cols - 1 - j]
        m_ = (u.co + v.co) / 2
        u.co, v.co = m_, m_
    o.data.update()
    s.cape = o
    return o


def epaules(s):
    """Le corps, la chemise et la cape sans sa capuche : ce qui se porte à l'épaule passe dessous."""
    from corps_passeur import jonction
    B, F = jonction([s.corps, s.che])
    B = [tuple(q) for q in B]
    if not getattr(s, 'cape', None):
        return BVHTree.FromPolygons(B, F)
    n = s.cape['cols']
    V = B + [tuple(q.co) for q in s.cape.data.vertices]
    lim = (s.cape['cou'] + 1) * n
    return BVHTree.FromPolygons(V, F + [[i + len(B) for i in p.vertices] for p in s.cape.data.polygons if min(p.vertices) >= lim])


def degager(o, ar, jeu=.009, tours=4):
    """Le drap ne traverse jamais ce qu'il couvre : un point trop près, ou dedans, ressort par la surface la plus proche."""
    me = o.data
    bm = bmesh.new()
    bm.from_mesh(me)
    for k in range(tours):
        bmesh.ops.smooth_vert(bm, verts=[q for q in bm.verts if not q.is_boundary], factor=.35, use_axis_x=True, use_axis_y=True, use_axis_z=True)
        for v in bm.verts:
            p, n, _, d = ar.find_nearest(v.co, .07)
            if p is not None:
                e = (v.co - p).dot(n)
                if e < jeu:
                    v.co += n * (jeu - e)
    bm.to_mesh(me)
    bm.free()


def finir_cape(s, epais=.0042):
    """Après les pressions : l'épaisseur du drap, l'ourlet roulé, la couture du dos."""
    o, n, r = s.cape, s.cape['cols'], s.cape['rangs']
    P = np.array([q.co for q in o.data.vertices]).reshape(r, n, 3)
    fil = s.cape.data.materials[0]
    bords = [P[-1], P[:, 0], P[:, -1]]
    for b in bords:
        q = b.copy()
        for _ in range(4):
            q[1:-1] = (q[:-2] + 2 * q[1:-1] + q[2:]) / 4
        t = tube('cape-ourlet', q[::2], .0046, fil, res=2)
        t['cape'] = True
    q = P[0, :n // 2].copy()
    for _ in range(4):
        q[1:-1] = (q[:-2] + 2 * q[1:-1] + q[2:]) / 4
    t = tube('cape-ourlet', q[::2] + [0, 0, .001], .0034, fil, res=2)
    t['cape'] = True
    e = o.modifiers.new('ep', 'SOLIDIFY')
    e.thickness, e.offset = epais, 0
    subdiv(o, 1)
    return o


def fermail(s):
    """L'attache de la cape : deux lacets de cuir et un anneau de laiton, sous le menton. Elle ne se voit que de face."""
    n, i = s.cape['cols'], s.cape['cou'] + 2
    q = s.cape.data.vertices
    a, b = np.array(q[i * n + 1].co), np.array(q[i * n + n - 2].co)
    m_ = (a + b) / 2 + np.array([0, -.022, -.030])
    ar = epaules(s)
    h_ = ar.ray_cast(Vector(m_ + [0, -.3, 0]), Vector((0, 1, 0)))
    if h_[0] is not None:
        m_[1] = min(m_[1], h_[0][1] - .010)
    for p in (a, b):
        c = (p + m_) / 2 + np.array([0, -.010, -.010])
        for e in (-.0045, .0045):
            tube('fermail-lacet', [p + [0, .004, e], p + [0, -.006, e], c + [0, 0, e], m_ + [0, 0, e * .6]], .0026, s.m['sombre'], res=3)
    tube('fermail', [m_ + np.array([math.cos(t) * .019, -.004, math.sin(t) * .019]) for t in np.linspace(0, 2 * math.pi, 28, endpoint=False)], .0036, s.m['laiton'], cyc=True, res=3)
    tube('fermail', [m_ + [-.021, -.007, -.004], m_ + [0, -.009, 0], m_ + [.022, -.007, .005]], .0020, s.m['laiton'], res=2)


def presser(s, boite, marge=.012, lisse=8):
    """Le sac plaque la cape sur le dos : ce qui passait derrière sa face avant revient devant. boite : (centre, demi-tailles, rotation)."""
    o = s.cape
    c, h, R = (np.asarray(q, float) for q in boite)
    me = o.data
    P = np.array([q.co for q in me.vertices])
    Q = (P - c) @ R
    dedans = np.maximum(np.abs(Q[:, 0]) / (h[0] + marge), np.abs(Q[:, 2]) / (h[2] + marge))
    face = -h[1] - .004
    w = np.clip((1.22 - dedans) / .22, 0, 1)
    w = w * w * (3 - 2 * w)
    cible = np.minimum(Q[:, 1], face)
    pris = (w > 0) & (Q[:, 1] < h[1] + .25) & (Q[:, 1] > face - .20)
    Q[pris, 1] += (cible[pris] - Q[pris, 1]) * w[pris]
    P2 = Q @ R.T + c
    me.vertices.foreach_set('co', P2.astype(np.float32).ravel())
    zone = np.where(pris & (w < .98))[0]
    bm = bmesh.new()
    bm.from_mesh(me)
    bm.verts.ensure_lookup_table()
    vs = [bm.verts[int(i)] for i in zone if not bm.verts[int(i)].is_boundary]
    for _ in range(lisse):
        bmesh.ops.smooth_vert(bm, verts=vs, factor=.4, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    bm.to_mesh(me)
    bm.free()


# ------------------------------------------------------------------ suivre une surface
def suit(ar, pts, axe, n=60, haut=.006, tend=6, recul=.6):
    """Une ligne tendue sur la surface : chaque point est cherché depuis dehors vers l'axe, puis la ligne se tend entre ses appuis."""
    p = np.array(pts, float)
    t = np.linspace(0, 1, n)
    k = np.linspace(0, 1, len(p))
    q = np.stack([np.interp(t, k, p[:, i]) for i in range(3)], 1)
    out, nor = [], []
    for v in q:
        a = np.asarray(axe(v), float)
        d = unit(a - v)
        h = ar.ray_cast(Vector(v - d * recul), Vector(d), recul + np.linalg.norm(a - v) + .05)
        if h[0] is None:
            out.append(v)
            nor.append(-d)
        else:
            out.append(np.array(h[0]) - d * haut)
            nor.append(-d)
    o, nn = np.array(out), np.array(nor)
    for _ in range(tend):                                              # tendue : elle enjambe les creux, elle ne plonge pas dans les plis
        m = o.copy()
        m[1:-1] = (o[:-2] + 2 * o[1:-1] + o[2:]) / 4
        dehors = ((m - o) * nn).sum(1) > -.004
        o[dehors] = m[dehors]
        nn[1:-1] = (nn[:-2] + nn[1:-1] + nn[2:]) / 3
    return o, nn / (np.linalg.norm(nn, axis=1, keepdims=True) + 1e-9)


def coussin(nom, l, p, h, mat, rond=.25, gonfle=.9, n=22, graine=1, images=26, serre=.06, taille=None):
    """Un volume de toile cousu puis rempli : ses coutures tirent, ses faces font de vrais plis. taille(u, v, w) déforme le patron."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=2)
    bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=n, use_grid_fill=True)
    rg = alea(graine)
    for v in bm.verts:
        q = np.array(v.co)
        r = q / max(1e-6, np.abs(q).max())
        s_ = np.sign(q) * np.abs(q)
        sph = q / np.linalg.norm(q) * 1.25
        q = s_ * (1 - rond) + sph * rond
        if taille:
            q = np.asarray(taille(*q))
        v.co = q * [l / 2, p / 2, h / 2] + rg.normal(0, .0007, 3)
    me = bpy.data.meshes.new(nom)
    bm.to_mesh(me)
    bm.free()
    o = A.lie(bpy.data.objects.new(nom, me))
    me.materials.append(mat)
    me.shade_smooth()
    m = o.modifiers.new('tissu', 'CLOTH')
    t = m.settings
    t.quality, t.mass = 6, .3
    t.tension_stiffness = t.compression_stiffness = 30
    t.shear_stiffness, t.bending_stiffness = 12, .5
    t.use_pressure, t.uniform_pressure_force = True, gonfle
    t.shrink_min = -serre
    t.effector_weights.gravity = .15
    t.air_damping = 4
    m.point_cache.frame_start, m.point_cache.frame_end = 1, images
    derouler(images)
    fige(o)
    P = np.array([v.co for v in me.vertices])
    P -= (P.max(0) + P.min(0)) / 2
    P *= np.array([l, p, h]) / (P.max(0) - P.min(0))
    me = o.data
    me.vertices.foreach_set('co', P.astype(np.float32).ravel())
    subdiv(o, 1)
    return o


# ------------------------------------------------------------------ matières
def bois(col=(.150, .088, .044), nom='bois-use', rough=.6, ech=1.):
    """Bois de frêne écorcé : le fil dans la longueur, les arêtes polies par les mains."""
    m, N, L, b = nodes(nom)
    tc, ge = N.new('ShaderNodeTexCoord'), N.new('ShaderNodeNewGeometry')
    mp = N.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (9 * ech, 9 * ech, .9 * ech)
    L.new(tc.outputs['Object'], mp.inputs[0])
    t = N.new('ShaderNodeTexNoise')
    t.inputs['Scale'].default_value, t.inputs['Detail'].default_value, t.inputs['Roughness'].default_value = 5, 10, .7
    L.new(mp.outputs[0], t.inputs['Vector'])
    c = melange(N, L, rampe(N, L, t.outputs[0], .35, .66), tuple(np.array(col) * .55), tuple(np.array(col) * 1.35))
    c = melange(N, L, rampe(N, L, ge.outputs['Pointiness'], .51, .58, 0, .5), c, tuple(np.minimum(1, np.array(col) * 2.3 + .04)))
    L.new(c, b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = rough
    relief(N, L, b, t.outputs[0], .5, .004)
    return m


def rayures(col, bandes, nom, axe='X', ech=1.):
    """Une laine rayée. bandes : (position 0..1, couleur)."""
    m = etoffe(col, nom, .95, 420, .28, None, .5, .016)
    N, L = m.node_tree.nodes, m.node_tree.links
    b = next(n for n in N if n.type == 'BSDF_PRINCIPLED')
    base = b.inputs['Base Color'].links[0].from_socket
    tc = N.new('ShaderNodeTexCoord')
    sp, r = N.new('ShaderNodeSeparateXYZ'), N.new('ShaderNodeValToRGB')
    L.new(tc.outputs['Generated'], sp.inputs[0])
    L.new(sp.outputs[axe], r.inputs[0])
    r.color_ramp.interpolation = 'CONSTANT'
    e = r.color_ramp.elements
    e[0].position, e[0].color = 0, (1, 1, 1, 1)
    e.remove(e[1])
    for p, k in bandes:
        q = e.new(p)
        q.color = (*k, 1)
    x = N.new('ShaderNodeMix')
    x.data_type, x.blend_type = 'RGBA', 'MULTIPLY'
    x.inputs[0].default_value = 1
    L.new(base, x.inputs[6])
    L.new(r.outputs[0], x.inputs[7])
    L.new(x.outputs[2], b.inputs['Base Color'])
    return m


def verre():
    m, N, L, b = nodes('verre')
    b.inputs['Base Color'].default_value = (.95, .90, .78, 1)
    b.inputs['Roughness'].default_value, b.inputs['Transmission Weight'].default_value, b.inputs['IOR'].default_value = .06, 1, 1.12
    return m


def flamme(force=9.):
    m, N, L, b = nodes('flamme')
    b.inputs['Base Color'].default_value = (1, .55, .18, 1)
    b.inputs['Emission Color'].default_value, b.inputs['Emission Strength'].default_value = (1, .46, .12, 1), force
    return m


# ------------------------------------------------------------------ les pièces
def matieres(s):
    s.cuir, s.sombre, s.laiton = getattr(s, 'cuir', None) or cuir(), getattr(s, 'sombre', None) or cuir((.034, .022, .015), 'cuir-sombre', .55, .35), getattr(s, 'laiton', None) or laiton()
    s.m = dict(toile=etoffe((.150, .122, .078), 'toile-sac', .88, 520, .34, (.9, 1.25, .30), .12, .010), cuir=s.cuir, sombre=s.sombre, laiton=s.laiton, bois=bois(),
               corde=matiere((.40, .31, .19), 'corde', .92, grain=(210, .8, .004), var=.35), fer=matiere((.115, .118, .125), 'fer', .42, metal=1, grain=(70, .5, .0015), var=.4),
               acier=matiere((.42, .42, .43), 'acier', .30, metal=1, grain=(90, .3, .001), var=.3))
    return s.m


def sac(s, z=None, l=.33, p=.185, h=.44):
    """Le sac à dos : une toile épaisse, un fond et un rabat de cuir, deux sangles à boucles, une poche de côté, deux bretelles."""
    m, c = s.m, s.c
    zc = (z or (POIGNEES[2] - h / 2 + .015 if s.aide == 'fauteuil' else c.T['upperarm01.L'][2] - .175))
    ar = arbre([s.corps, s.che, s.pan])
    # le dos, sous le sac
    ys = [h_[0][1] for dz in (-.15, 0, .13) for dx in (-.08, 0, .08) if (h_ := ar.ray_cast(Vector((dx, 1, zc + dz)), Vector((0, -1, 0))))[0]]
    if s.aide == 'fauteuil':
        ys = [DOSSIER[0][1] - .055]                                    # le sac s'accroche derrière le dossier
    incline = rot(X, -3)
    centre = np.array([0, max(ys) + .030 + p / 2, zc])
    boite = (centre, (l / 2, p / 2, h / 2), incline)
    corps = coussin('sac', l, p, h, m['toile'], .22, 1.1, 20, 4, 22, .05, lambda u, v, w: (u * (1 + .05 * (w < 0) - .06 * max(0, w)), v * (1.05 - .20 * w), w))
    objs = [corps]

    def garnir():
        dg = bpy.context.evaluated_depsgraph_get()
        dg.update()
        T = arbre([corps])
        def bord(x, z_, d=.004):
            h_ = T.ray_cast(Vector((x, 1, z_)), Vector((0, -1, 0)))
            return np.array(h_[0]) + np.array(h_[1]) * d if h_[0] else np.array([x, p / 2 * .7, z_])
        # fond de cuir : la même forme, un peu plus grande, coupée bas
        for nom, zlim, mat, k in (('fond', -h * .27, m['cuir'], 1), ('rabat', h * .20, m['cuir'], -1)):
            o = corps.copy()
            o.data = corps.data.copy()
            o.name = 'sac-' + nom
            A.lie(o)
            for q in list(o.modifiers):
                o.modifiers.remove(q)
            o.data.materials.clear()
            o.data.materials.append(mat)
            bm = bmesh.new()
            bm.from_mesh(o.data)
            pente = Vector((0, .0 if k > 0 else .55, 1)).normalized()
            bmesh.ops.bisect_plane(bm, geom=[*bm.faces, *bm.edges, *bm.verts], plane_co=(0, 0 if k > 0 else p * .3, zlim), plane_no=pente * k, clear_outer=True)
            for v in bm.verts:
                v.co += v.normal * .0045
            bm.to_mesh(o.data)
            bm.free()
            e = o.modifiers.new('ep', 'SOLIDIFY')
            e.thickness, e.offset = .0042, 1
            subdiv(o, 1)
            bm = bmesh.new()
            bm.from_mesh(o.data)
            B = [q for q in bm.verts if q.is_boundary]
            if B:
                an = sorted(B, key=lambda q: math.atan2(q.co.y, q.co.x))
                tube('sac-surpiqure', [q.co + q.normal * .005 for q in an[::3]], .0019, m['corde'], cyc=True, res=1)
            bm.free()
        # deux sangles, du rabat au fond, avec leur boucle
        for x in (-.085, .085):
            zz = np.linspace(h * .44, -h * .34, 26)
            pts = np.array([bord(x, q, .011) for q in zz])
            for _ in range(3):
                pts[1:-1] = (pts[:-2] + 2 * pts[1:-1] + pts[2:]) / 4
            ruban('sac-sangle', pts, np.tile(Y, (26, 1)), .024, m['sombre'], .0035)
            i = 13
            boucle(pts[i] + Y * .003, Y, Z, .032, .028, m['laiton'], .0026)
            ruban('sac-passant', [pts[i + 3] + Y * .003 + X * d for d in (-.017, -.008, .008, .017)], np.tile(Y, (4, 1)), .009, m['sombre'], .003)
        # poignée
        tube('sac-poignee', [(x, -p * .22 + .0, h / 2 + .002 + .034 * math.sin(math.pi * u)) for u, x in zip(np.linspace(0, 1, 9), np.linspace(-.045, .045, 9))], .0068, m['sombre'], res=3)
        # poche du côté droit
        po = coussin('sac-poche', .058, .115, .175, m['toile'], .35, .8, 10, 9, 14, .04)
        place([po], pose((-l / 2 - .016, .012, -.075)))
        pr = coussin('sac-poche-rabat', .066, .124, .060, m['cuir'], .4, .5, 8, 3, 8, .02)
        place([pr], pose((-l / 2 - .017, .012, .000)))
        boucle(np.array([-l / 2 - .050, .012, -.030]), -X, Z, .020, .022, m['laiton'], .002)
    objs += nouveaux(garnir)
    place(objs, pose(centre, incline))
    s.sac, s.boite = objs, boite
    s.vers_sac = lambda q: incline @ np.asarray(q, float) + centre
    s.sac_t = (l, p, h)
    return objs


def accroches(s):
    """Dans le fauteuil, le sac ne se porte pas : deux sangles passent sur les poignées et redescendent se boucler sur ses côtés."""
    m = s.m
    l, p, h = s.sac_t
    for g in (-1, 1):
        q = POIGNEES * [g, 1, 1]
        haut, cote = s.vers_sac((g * l * .34, -p * .10, h * .475)), s.vers_sac((g * (l / 2 + .006), -p * .05, h * .10))
        tour = [(q + [-g * .020, 0, .004], [-g, 0, .3]), (q + [-g * .013, 0, .017], [-g * .7, 0, .8]), (q + [0, 0, .0215], Z), (q + [g * .013, 0, .017], [g * .7, 0, .8]), (q + [g * .020, 0, .003], [g, 0, .2]), (q + [g * .012, 0, -.030], [g, 0, -.2])]
        pts = [(haut + [0, 0, -.004], Z), ((haut * .6 + tour[0][0] * .4) + [0, 0, .004], [-g * .4, 0, 1]), *tour, ((cote * .45 + q * .55) + [g * .004, 0, -.012], [g, 0, 0]), (cote, [g, 0, 0]), (cote - Z * .085, [g, 0, 0])]
        P, N = np.array([a for a, _ in pts], float), np.array([unit(np.asarray(b, float)) for _, b in pts])
        t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
        u = np.linspace(0, t[-1], 46)
        P, N = np.stack([np.interp(u, t, P[:, i]) for i in range(3)], 1), np.stack([np.interp(u, t, N[:, i]) for i in range(3)], 1)
        P[1:-1] = (P[:-2] + 2 * P[1:-1] + P[2:]) / 4
        ruban('accroche', P, N, .028, m['sombre'], .004)
        boucle(cote + np.array([g * .004, 0, -.030]), np.array([g, 0, 0]), Z, .034, .030, m['laiton'], .0026)


def bretelles(s):
    """Deux bretelles de cuir : du haut du sac, par-dessus l'épaule, sous le bras, jusqu'au bas du sac."""
    c, m = s.c, s.m
    l, p, h = s.sac_t
    ar, dessous = epaules(s), arbre([s.corps, s.che])                   # par-dessus la cape à l'épaule, puis dessous, le long des côtes
    for g in (-1, 1):
        ep = c.T['upperarm01.L' if g > 0 else 'upperarm01.R']
        x = g * .118
        depart, fin = s.vers_sac((g * .075, -p * .40, h * .40)), s.vers_sac((g * .125, -p * .40, -h * .36))
        ay = c.T['neck01'][1]
        axe = np.array([x * 1.05, ay - .02, ep[2] - .10])
        an = np.radians(np.linspace(62, 262, 40))                     # du dos (90) par le dessus (…) vers la poitrine
        pts = []
        for t in np.linspace(0, 1, 40):
            f = math.radians(70 + 188 * t)
            v = axe + np.array([g * (.012 * math.sin(math.pi * t) + .075 * max(0, (t - .62) / .38) ** 1.5), math.sin(math.radians(90) - 0) * math.cos(f - math.radians(0)) * .30, math.sin(f) * .30])
            pts.append(v)
        vers_axe = lambda v: axe + np.array([v[0] - axe[0], 0, 0])
        q, nn = suit(ar, pts, vers_axe, 40, .009, 0, .25)
        q2, n2 = suit(dessous, pts, vers_axe, 40, .009, 0, .25)
        k = np.clip((np.linspace(0, 1, 40) - .50) / .10, 0, 1)[:, None]
        q, nn = q * (1 - k) + q2 * k, nn * (1 - k) + n2 * k
        for _ in range(8):
            q[1:-1] = (q[:-2] + 2 * q[1:-1] + q[2:]) / 4
            nn[1:-1] = (nn[:-2] + 2 * nn[1:-1] + nn[2:]) / 4
        q = np.vstack([depart, q])
        nn = np.vstack([Z, nn])
        ruban('bretelle', q, nn, .038, m['cuir'], .006)
    return


def besace(s):
    """La sacoche : une petite poche de cuir sur la hanche droite, sa sangle en travers du dos."""
    c, m = s.c, s.m
    ar = arbre([s.corps, s.che, s.pan] + ([s.cape] if getattr(s, 'cape', None) else []))
    ep_ = epaules(s)
    ha = c.T['upperleg01.R']
    # les béquilles prennent la place, sur le côté : la sacoche recule un peu sur la hanche
    R = rot(Z, -13 if s.aide == 'bequilles' else 0)
    dehors, long = -R[:, 0], R[:, 1]
    vise = np.array([ha[0] * .5, .045, ha[2] - .015])
    h_ = ar.ray_cast(Vector(vise + dehors), Vector(-dehors))
    ici = np.array(h_[0]) + dehors * .045
    def f():
        coussin('besace', .062, .215, .185, m['cuir'], .30, .7, 14, 5, 16, .03)
        r = coussin('besace-rabat', .074, .222, .120, m['cuir'], .30, .5, 12, 7, 12, .02)
        place([r], pose((-.002, 0, .038)))
        for y in (-.055, .055):
            ruban('besace-sangle', [(-.040, y, z) for z in np.linspace(.055, -.055, 8)], np.tile(-X, (8, 1)), .016, m['sombre'], .003)
            boucle(np.array([-.0425, y, -.012]), -X, Z, .022, .022, m['laiton'], .002)
    if s.aide == 'fauteuil':                                           # elle pend à la poignée droite, à portée de main, loin de la roue
        q = POIGNEES * [-1, 1, 1] + [0, -.004, 0]
        o_ = q + np.array([-.062, 0, -.215])
        s.besace = place(nouveaux(f), pose(o_, rot(X, 3)))
        for y in (-.080, .080):
            pts = [o_ + [.004, y, .060], q + [-.024, y * .22, -.030], q + [-.019, y * .16, .006], q + [0, y * .14, .0225], q + [.019, y * .14, .004], q + [.016, y * .14, -.020]]
            ruban('besace-bandouliere', pts, [-X, -X, unit(Z * .5 - X), Z, unit(X + Z * .3), X], .020, m['sombre'], .0035)
        return s.besace
    objs = place(nouveaux(f), pose((*ici[:2], ha[2] - .035), R @ rot(X, 4) @ rot(Y, 3)))
    # la sangle : de la hanche droite, en travers du dos, jusqu'à l'épaule gauche, puis devant
    ep = c.T['upperarm01.L']
    attache = lambda k: np.array([*(ici - dehors * .01 + long * k)[:2], ha[2] + .055])
    A0, B0 = attache(.075), np.array([.075, .02, ep[2] + .03])
    axe = lambda v: np.array([v[0] * .55, -.02, v[2]])
    q, nn = suit(ep_, [A0, (-.09, .3, ha[2] + .18), (0, .3, ha[2] + .33), B0], axe, 46, .007, 14, .4)
    q[0] = A0
    ruban('besace-bandouliere', q, nn, .026, m['sombre'], .004)
    q, nn = suit(ep_, [B0, (.05, -.3, ep[2] - .10), (-.10, -.3, ha[2] + .20), attache(-.065)], axe, 40, .007, 14, .4)
    ruban('besace-bandouliere', q, nn, .026, m['sombre'], .004)
    s.besace = objs
    return objs


def couverture(s, haut=True):
    """Une couverture de laine rayée, roulée, sanglée sous le sac."""
    m = s.m
    l, p, h = s.sac_t
    L_, R_ = .40, .062
    mat = rayures((.42, .36, .27), [(.10, (.30, .10, .06)), (.16, (1, 1, 1)), (.20, (.30, .10, .06)), (.23, (1, 1, 1)), (.77, (.30, .10, .06)), (.80, (1, 1, 1)), (.84, (.30, .10, .06)), (.90, (1, 1, 1))], 'couverture', 'X')
    def f():
        rg = alea(8)
        n = 96
        tours = 4.2
        a = np.linspace(0, tours * 2 * math.pi, 220)
        r = .006 + (R_ - .006) * a / a[-1] + .0010 * np.sin(a * 3.1)
        xs = np.linspace(-L_ / 2, L_ / 2, 70)
        P = np.zeros((70, 220, 3))
        for i, x in enumerate(xs):
            e = .006 * math.sin(x * 40) + .004 * math.sin(x * 93 + 1)
            serre = 1 - .13 * (math.exp(-((x - .105) / .018) ** 2) + math.exp(-((x + .105) / .018) ** 2))
            rr = r * serre * (1 + .03 * np.sin(a * 2 + x * 25))
            decal = .010 * np.sin(a / tours + 1) * (abs(x) > L_ / 2 - .02)
            P[i] = np.c_[np.full(220, x) + decal, np.cos(a) * rr, np.sin(a) * rr + e * .3]
        o = loft('couverture', P, mat, ferme=False)
        e = o.modifiers.new('ep', 'SOLIDIFY')
        e.thickness, e.offset = .007, -1
        for x in (-.105, .105):
            q = [(x, math.cos(t) * (R_ * .905), math.sin(t) * (R_ * .905)) for t in np.linspace(0, 2 * math.pi, 40)]
            ruban('couverture-sangle', q, [(0, y, z) for _, y, z in q], .020, m['sombre'], .0035)
            boucle(np.array([x, R_ * .92, 0]), Y, Z, .024, .024, m['laiton'], .0022)
    s.couverture = place(nouveaux(f), pose(s.vers_sac((0, .012, -h / 2 - R_ + .006)), s.boite[2]))
    return s.couverture


def corde(s):
    """Un écheveau de corde, noué en huit, pendu au côté gauche du sac."""
    m = s.m
    l, p, h = s.sac_t
    def f():
        rg = alea(12)
        for k in range(9):
            a = np.linspace(0, 2 * math.pi, 46, endpoint=False)
            g, d = rg.normal(0, .005), rg.normal(0, .009)
            rx, rz = .058 + rg.normal(0, .004), .150 + rg.normal(0, .008)
            pts = [(d + (.020 * (k / 8 - .5)) + .006 * math.sin(t * 2 + k), math.cos(t) * rx * (1 - .35 * max(0, math.sin(t)) ** 2) + g, math.sin(t) * rz - .006 * k % .013) for t in a]
            tube('corde', pts, .0054, m['corde'], cyc=True, res=2)
        for i in range(7):
            z = .070 + i * .0098
            tube('corde-noeud', [(math.cos(t) * .030, math.sin(t) * .047, z + .004 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 24, endpoint=False)], .0054, m['corde'], cyc=True, res=2)
        tube('corde-bout', [(-.01, -.03, .075), (-.030, -.045, .02), (-.034, -.040, -.08), (-.028, -.035, -.17)], .0054, m['corde'], res=2)
    s.corde = place(nouveaux(f), pose(s.vers_sac((l / 2 + .038, .035, .005)), s.boite[2] @ rot(X, 5)))
    return s.corde


def lanterne(s, k=1., allume=9., lumiere=2.2):
    """Une lanterne de laiton : un socle, quatre montants, un chapeau percé, un anneau, une vraie flamme."""
    m = s.m
    r = .042
    tour = lambda q, n=40: np.array([[(math.cos(t) * a, math.sin(t) * a, z) for t in np.linspace(0, 2 * math.pi, n, endpoint=False)] for a, z in q])
    loft('lanterne-socle', tour([(.001, 0), (r * 1.08, 0), (r * 1.12, .004), (r * 1.12, .012), (r * .95, .018), (r * .90, .026), (.001, .026)]), m['laiton'])
    loft('lanterne-chapeau', tour([(.001, .165), (.010, .165), (.012, .158), (.020, .152), (.022, .140), (r * .82, .132), (r * 1.10, .122), (r * 1.12, .116), (r * .95, .114), (.001, .114)]), m['laiton'])
    loft('lanterne-verre', tour([(r * .74, .026), (r * .90, .050), (r * .92, .075), (r * .82, .098), (r * .70, .114)]), verre())
    for i in range(4):
        t = math.pi / 4 + i * math.pi / 2
        q = np.array([math.cos(t), math.sin(t)]) * r * 1.02
        tube('lanterne-montant', [(*q, .014), (*(q * 1.04), .065), (*q, .118)], .0026, m['laiton'], res=2)
    for z in (.052, .088):
        tube('lanterne-cercle', [(math.cos(t) * r * 1.05, math.sin(t) * r * 1.05, z) for t in np.linspace(0, 2 * math.pi, 32, endpoint=False)], .0018, m['laiton'], cyc=True, res=2)
    tube('lanterne-anse', [(math.cos(t) * .034, 0, .150 + math.sin(t) * .062) for t in np.linspace(-.1, math.pi + .1, 20)], .0022, m['laiton'], res=2)
    f = loft('lanterne-flamme', tour([(.0005, .036), (.0075, .044), (.0095, .054), (.0065, .068), (.0028, .080), (.0004, .090)], 20), flamme(allume))
    d = bpy.data.lights.new('lanterne-lumiere', 'POINT')
    d.energy, d.color, d.shadow_soft_size = lumiere * k, (1, .55, .22), .012 * k
    o = A.lie(bpy.data.objects.new('lanterne-lumiere', d))
    o.location = (0, 0, .066)


def poser_lanterne(s):
    """Pendue à une lanière de cuir, au coin bas droit du sac."""
    m = s.m
    l, p, h = s.sac_t
    a = s.vers_sac((-l * .36, p / 2 + .040, -.055))
    s.lanterne = place(nouveaux(lambda: lanterne(s)), pose(a - Z * .245, rot(Z, 20)))
    tube('lanterne-laniere', [a + Z * .02 - Y * .02, a, a - Z * .038], .0042, m['sombre'], res=2)
    return s.lanterne


def piolet(s):
    """Le piolet, glissé dans la boucle du sac : la tête d'acier dépasse au-dessus de l'épaule gauche."""
    m = s.m
    l, p, h = s.sac_t
    def f():
        tube('piolet-manche', [(0, 0, z) for z in np.linspace(-.36, .30, 14)], .0125, m['bois'], rayons=[1 - .12 * math.sin(i / 13 * math.pi) for i in range(14)])
        tube('piolet-pique', [(0, 0, -.355), (0, 0, -.40), (0, 0, -.445)], .010, m['fer'], rayons=[1.2, .8, .05])
        n = 26
        P = []
        for i in range(n):
            u = i / (n - 1)
            x = -.155 + .275 * u
            z = .318 - .55 * (x * x) - (.020 if x < 0 else 0) * (x / -.155 if x < 0 else 0)
            hh = np.interp(u, [0, .15, .5, .62, .80, 1], [.003, .011, .021, .019, .016, .011])
            ee = np.interp(u, [0, .5, .65, .85, 1], [.003, .013, .010, .024, .030])
            a = np.linspace(0, 2 * math.pi, 16, endpoint=False)
            P.append([(x, math.copysign(abs(math.cos(t)) ** .6, math.cos(t)) * ee / 1.6, z + math.copysign(abs(math.sin(t)) ** .6, math.sin(t)) * hh) for t in a])
        loft('piolet-tete', np.array(P), m['acier'], bouts=True)
        tube('piolet-dragonne', [(.004, .012, .20), (.03, .03, .10), (.02, .03, .02), (-.01, .02, .08), (0, .012, .19)], .0040, m['sombre'], res=2)
    s.piolet = place(nouveaux(f), pose(s.vers_sac((l * .30, p / 2 + .026, .10)), s.boite[2] @ rot(Y, 9) @ rot(Z, 14)))
    return s.piolet


def hotte(s):
    """Une hotte de portage : deux montants de frêne cintrés, des barreaux tenus à la corde, et sa charge ficelée au-dessus du sac."""
    m = s.m
    l, p, h = s.sac_t
    def f():
        mont = lambda g, z: np.array([g * (.150 + .020 * (z - .1)), -p / 2 + .012 + .055 * max(0, z - .22) ** 1.0 * 1.2, z])
        for g in (-1, 1):
            zs = np.linspace(-.34, .68, 22)
            tube('hotte-montant', [mont(g, z) for z in zs], .0135, m['bois'], rayons=[1 + .10 * math.sin(i * 1.7 + g) for i in range(22)], res=4)
        for z in (-.30, .27, .44, .61):
            a, b = mont(-1, z), mont(1, z)
            tube('hotte-barreau', [a - X * .028, a, (a + b) / 2 + Z * .004, b, b + X * .028], .0105, m['bois'], res=4)
            for q in (a, b):
                for i in range(4):
                    d = (i - 1.5) * .007
                    tube('hotte-lien', [q + rot(X, 45 if i % 2 else -45) @ np.array([math.cos(t) * .0165 + d * .4, math.sin(t) * .018, d]) for t in np.linspace(0, 2 * math.pi, 14, endpoint=False)], .0030, m['corde'], cyc=True, res=2)
        # la charge : une toile roulée en travers et un ballot ficelé
        toile = etoffe((.30, .235, .150), 'ballot', .9, 430, .3, None, .15, .014)
        b1 = coussin('ballot', .300, .165, .190, toile, .42, 1.3, 16, 15, 20, .08)
        place([b1], pose((.004, .040, .345)))
        R_ = .050
        n = 60
        P = [[(x, .035 + math.cos(t) * R_ * (1 + .05 * math.sin(3 * t + x * 30)) * (1 - .16 * math.exp(-((abs(x) - .10) / .016) ** 2)), .495 + math.sin(t) * R_ * (1 - .16 * math.exp(-((abs(x) - .10) / .016) ** 2))) for t in np.linspace(0, 2 * math.pi, 40, endpoint=False)] for x in np.linspace(-.215, .215, n)]
        loft('hotte-rouleau', np.array(P), etoffe((.185, .095, .055), 'rouleau', .93, 380, .3, None, .4, .016), bouts=True)
        T = arbre([b1])
        for x in (-.075, .075):
            q = [(x, .035 + math.cos(t) * .094, .345 + math.sin(t) * .104) for t in np.linspace(0, 2 * math.pi, 40, endpoint=False)]
            r = []
            for v in q:
                d = unit(np.array([x, .04, .345]) - v)
                h_ = T.ray_cast(Vector(np.array(v) - d * .2), Vector(d))
                r.append(np.array(h_[0]) - d * .004 if h_[0] else v)
            tube('ballot-corde', r, .0048, m['corde'], cyc=True, res=2)
        for x in (-.10, .10):
            tube('rouleau-corde', [(x, .035 + math.cos(t) * R_ * .90, .495 + math.sin(t) * R_ * .90) for t in np.linspace(0, 2 * math.pi, 30, endpoint=False)], .0048, m['corde'], cyc=True, res=2)
    s.hotte = place(nouveaux(f), pose(s.boite[0], s.boite[2]))
    return s.hotte


def fanion(s, col=(.52, .10, .045)):
    """Un fanion de laine sur sa hampe, au montant gauche de la hotte. Le vent le tient ouvert."""
    m = s.m
    def f():
        tube('fanion-hampe', [(0, 0, z) for z in np.linspace(0, .62, 12)], .0072, m['bois'], res=3)
        loft('fanion-pomme', np.array([[(math.cos(t) * r, math.sin(t) * r, z) for t in np.linspace(0, 2 * math.pi, 20, endpoint=False)] for r, z in ((.001, .612), (.010, .616), (.013, .626), (.008, .636), (.003, .648), (.0005, .660))]), m['laiton'])
        n, k = 60, 26
        P = np.zeros((n, k, 3))
        for i in range(n):
            u = i / (n - 1)
            for j in range(k):
                v = j / (k - 1) * 2 - 1
                fend = max(0, u - .72) * (1 - abs(v)) * 1.1                 # la queue d'aronde
                x = .008 + (.36 * u - fend * .32)
                w = .088 * (1 - .34 * u)
                P[i, j] = (x, .034 * u ** .7 * math.sin(u * 8.2 + v * .7) + .010 * math.sin(u * 17 + v), .505 + v * w - .055 * u * u + .008 * math.sin(u * 9))
        o = loft('fanion', P, etoffe(col, 'fanion', .92, 480, .28, None, .4, .012, .30), ferme=False)
        e = o.modifiers.new('ep', 'SOLIDIFY')
        e.thickness = .0022
        subdiv(o, 1)
        for z in (.575, .435):
            tube('fanion-lien', [(math.cos(t) * .0105, math.sin(t) * .0105, z) for t in np.linspace(0, 2 * math.pi, 14, endpoint=False)], .0032, m['corde'], cyc=True, res=2)
    s.fanion = place(nouveaux(f), pose(s.boite[0] + s.boite[2] @ np.array([.165, -.05, .36]), rot(Y, 4) @ rot(Z, 28)))
    return s.fanion


def raquettes(s):
    """Une paire de raquettes à neige de frêne et de babiche, croisées sur la charge."""
    m = s.m
    babiche = matiere((.52, .40, .24), 'babiche', .62, grain=(120, .4, .001), var=.25)
    l, p, h = s.sac_t
    def une():
        n = 64
        def bord(t):                                                    # t : 0 en bas (la queue), le tour, retour
            a = t * 2 * math.pi
            z = -math.cos(a)
            w = .098 * math.sin(a) * (1 + .42 * z) * (1 if z > -.55 else 1)
            return np.array([w, .012 * max(0, z) ** 2, z * .235 + .03])
        cadre = [bord(t) for t in np.linspace(0, 1, n, endpoint=False)]
        tube('raquette-cadre', cadre, .0082, m['bois'], cyc=True, res=4)
        tube('raquette-queue', [(0, 0, -.200), (0, 0, -.27), (0, .004, -.335)], .0085, m['bois'], res=3)
        lar = lambda z: max(0, np.interp(z, sorted([q[2] for q in cadre[:n // 2]]), [abs(q[0]) for q in sorted(cadre[:n // 2], key=lambda q: q[2])]))
        for z in (.115, -.075):
            tube('raquette-traverse', [(-lar(z), 0, z), (0, .001, z), (lar(z), 0, z)], .0072, m['bois'], res=3)
        for g in (-1, 1):
            for q in np.arange(-.40, .44, .026):
                pts = []
                for u in np.linspace(-.14, .14, 60):
                    z = q + g * u * 1.25
                    if -.185 < z < .245 and abs(u) < lar(z) - .001:
                        pts.append((u, .0012 * g, z))
                if len(pts) > 3:
                    tube('babiche', [pts[0], pts[len(pts) // 2], pts[-1]], .00165, babiche, res=1)
    c0 = s.boite[0]
    R = s.boite[2]
    objs = []
    for g in (-1, 1):
        objs += place(nouveaux(une), pose(c0 + R @ np.array([g * .055, p / 2 + .060 + .020 * (g > 0), .10]), R @ rot(Y, g * 24) @ rot(Z, 180 * (g > 0))))
    s.raquettes = objs
    return objs


def fanal(s):
    """Le grand fanal du passeur : une crosse de frêne au-dessus de la capuche, une grosse lanterne allumée au bout."""
    m = s.m
    c0, R = s.boite[0], s.boite[2]
    base = c0 + R @ np.array([-.165, -.045, -.30])
    haut = s.pose[:, 2].max()
    H = haut + .42 - base[2]
    pts = [base + np.array([0, .006 * math.sin(u * 7), u * H]) for u in np.linspace(0, 1, 16)]
    fin = pts[-1]
    droit = len(pts)
    pts += [fin + np.array([-.13 * (1 - math.cos(t)), -.02 * math.sin(t), .13 * math.sin(t)]) for t in np.linspace(.25, math.pi * 1.02, 14)]
    n = len(pts)
    def f():
        tube('fanal-crosse', pts, .0165, m['bois'], rayons=[1.08 - .45 * max(0, i - 15) / (n - 16) + .06 * math.sin(i * 2.1) for i in range(n)], res=5)
        for z in (.34, .36, .38, .62, .64, .66):
            q = base + Z * z * H * .9
            tube('fanal-lien', [q + np.array([math.cos(t) * .021, math.sin(t) * .021, .004 * math.sin(t)]) for t in np.linspace(0, 2 * math.pi, 16, endpoint=False)], .0040, m['corde'], cyc=True, res=2)
    s.fanal = nouveaux(f)
    s.crosse = np.array(pts), droit
    b = np.array(pts[-1])
    k = 1.75
    s.fanal += place(nouveaux(lambda: lanterne(s, k, 11., 2.6)), pose(b - Z * (.212 * k - .004), rot(Z, 15), k))
    return s.fanal


def col(s):
    """Un col de laine bouclée, posé sur les épaules de la cape."""
    c = s.c
    ar = arbre([s.cape])
    co = c.T['neck01']
    m = matiere((.50, .42, .31), 'mouton', .95, var=.35, grain=(70, .8, .006))
    m.node_tree.nodes['Principled BSDF'].inputs['Sheen Weight'].default_value = .5 if 'Principled BSDF' in m.node_tree.nodes else 0
    rg = alea(21)
    bm = bmesh.new()
    P = []
    for _ in range(5200):
        a = rg.uniform(-math.pi * .80, math.pi * .80)
        t = rg.beta(1.3, 1.1)
        d = np.array([-math.sin(a), math.cos(a), 0])
        z = co[2] + .058 - .150 * t
        h_ = ar.ray_cast(Vector((co[0], co[1] - .01, z)) + Vector(d) * .6, Vector(-d), .6)
        if h_[0] is None:
            continue
        P.append((np.array(h_[0]) + d * (.006 + .018 * math.sin(math.pi * min(1, t * 1.05)) * rg.uniform(.3, 1)), rg.uniform(.0075, .0135) * (1 - .3 * abs(2 * t - 1))))
    ico = bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1)
    b = bpy.context.object
    base = np.array([v.co for v in b.data.vertices])
    faces = np.array([p_.vertices for p_ in b.data.polygons])
    bpy.data.objects.remove(b)
    V, F = [], []
    for i, (q, r) in enumerate(P):
        M = rot(X, rg.uniform(0, 360)) @ rot(Z, rg.uniform(0, 360))
        V.append((base * (1 + .28 * np.sin(base @ np.array([7, 5, 9]) + i)[:, None]) * [1, .75, .9]) @ M.T * r + q)
        F += (faces + i * len(base)).tolist()
    o = maille('col', np.concatenate(V), F, m)
    s.col = [o]
    return o


def fleurs(nom, chemin, graine=1, dens=1., gros=1.):
    """Une guirlande d'alpage le long d'un chemin : feuilles vernies, edelweiss de laine, gentianes, rhododendrons. Rien n'est posé au hasard de l'écran :
    la graine est fixe, les fleurs regardent dehors."""
    rg = alea(graine)
    P = np.asarray(chemin, float)
    lg = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    ici = lambda d: np.array([np.interp(d, lg, P[:, i]) for i in range(3)])
    sens = lambda d: unit(ici(min(lg[-1], d + .01)) - ici(max(0, d - .01)))
    tas = {k: ([], []) for k in ('feuille', 'jeune', 'edelweiss', 'coeur', 'gentiane', 'rose')}

    def feuille(k, o, axe, haut, l, w, creux=.25, cour=.3, n=7):
        """Une feuille ou un pétale : pliée sur sa nervure, courbée vers la pointe."""
        V, F = tas[k]
        axe, haut = unit(axe), unit(haut - axe * np.dot(haut, unit(axe)))
        cote, i0 = np.cross(axe, haut), sum(len(v) for v in V)
        q = []
        for i in range(n):
            u = i / (n - 1)
            larg = w * math.sin(math.pi * min(1, u * .94 + .05)) ** .8 * (1 - .35 * u)
            c = o + axe * l * u * (1 - .12 * cour * u) + haut * l * (.18 * u - cour * u * u)
            q += [c - cote * larg + haut * larg * creux * 2, c, c + cote * larg + haut * larg * creux * 2]
        V.append(np.array(q))
        F += [[i0 + i * 3 + j, i0 + i * 3 + j + 1, i0 + (i + 1) * 3 + j + 1, i0 + (i + 1) * 3 + j] for i in range(n - 1) for j in (0, 1)]

    def bouton(k, o, r):
        V, F = tas[k]
        i0, n = sum(len(v) for v in V), 8
        q = [(math.cos(t) * math.sin(f) * r, math.sin(t) * math.sin(f) * r, math.cos(f) * r) for f in np.linspace(.12, math.pi - .12, 6) for t in np.linspace(0, 2 * math.pi, n, endpoint=False)]
        V.append(np.array(q) + o)
        F += [[i0 + a * n + b, i0 + a * n + (b + 1) % n, i0 + (a + 1) * n + (b + 1) % n, i0 + (a + 1) * n + b] for a in range(5) for b in range(n)]

    def autour(d):
        t, a = sens(d), rg.uniform(0, 2 * math.pi)
        u = unit(np.cross(t, Z if abs(t[2]) < .9 else X))
        return t, unit(u * math.cos(a) + np.cross(t, u) * math.sin(a))
    for d in np.arange(0, lg[-1], .0042 / dens):
        t, r = autour(d)
        a = unit(r * rg.uniform(.6, 1.1) + t * rg.uniform(-.9, .9))
        feuille('jeune' if rg.random() < .3 else 'feuille', ici(d) + r * .008 * gros, a, r + t * .3, rg.uniform(.026, .042) * gros, rg.uniform(.0075, .0115) * gros, .3, rg.uniform(.1, .5))
    genres = ['edelweiss', 'rose', 'gentiane', 'edelweiss', 'rose']
    for i, d in enumerate(np.arange(.012, lg[-1], .021 / dens)):
        t, r = autour(d)
        r = unit(r + s_vue * .9)                                       # la plupart se tournent vers celui qui regarde
        o, g = ici(d) + r * .024 * gros, genres[i % 5]
        u = unit(np.cross(r, t))
        v = np.cross(r, u)
        if g == 'edelweiss':
            for couche, (m_, l_) in enumerate(((8, .021), (6, .013))):
                for j in range(m_):
                    a = 2 * math.pi * (j + .5 * couche) / m_ + rg.normal(0, .08)
                    feuille(g, o + r * .002 * couche, u * math.cos(a) + v * math.sin(a) + r * (.12 + .25 * couche), r, l_ * gros * rg.uniform(.85, 1.15), .0042 * gros, .15, .15)
            for j in range(6):
                a = j * math.pi / 3
                bouton('coeur', o + r * .005 + (u * math.cos(a) + v * math.sin(a)) * .0036 * gros * (j > 0), .0030 * gros)
        elif g == 'gentiane':
            for j in range(5):
                a = 2 * math.pi * j / 5
                feuille(g, o, u * math.cos(a) + v * math.sin(a) + r * .55, r, .018 * gros, .0075 * gros, .2, .2)
        else:
            for _ in range(6):
                e = unit(r + rg.normal(0, .55, 3))
                for j in range(5):
                    a = 2 * math.pi * j / 5
                    b1 = unit(np.cross(e, t + .01))
                    feuille(g, o - r * .006 + e * .013 * gros, b1 * math.cos(a) + np.cross(e, b1) * math.sin(a) + e * .9, e, .0105 * gros, .0045 * gros, .25, .25, 5)
    mats = dict(feuille=((.030, .075, .022), .42), jeune=((.085, .150, .035), .48), edelweiss=((.74, .72, .62), .95), coeur=((.55, .36, .06), .9), gentiane=((.022, .045, .34), .55), rose=((.52, .040, .075), .6))
    objs = [tube(f'{nom}-lien', P, .0055 * gros, matiere((.12, .10, .05), 'lien-guirlande', .9), res=2)]
    for k, (V, F) in tas.items():
        if V:
            m = bpy.data.materials.get(f'fleur-{k}') or matiere(mats[k][0], f'fleur-{k}', mats[k][1], var=.35)
            o = maille(f'{nom}-{k}', np.concatenate(V), F, m)
            if k not in ('coeur',):
                e = o.modifiers.new('ep', 'SOLIDIFY')
                e.thickness = .0007
            objs.append(o)
    return objs


# D'où l'on regarde, dans le repère de la personne : de trois quarts dos, à sa droite (portrait.py, TOURNE).
s_vue = np.array([-math.sin(math.radians(45)), math.cos(math.radians(45)), 0])


def guirlande(s):
    """Cinq cents jours : la montée à l'alpage se fête. Des fleurs s'enroulent à la crosse et pendent entre les montants de la hotte."""
    q, droit = s.crosse
    lg = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]
    ici = lambda d: np.array([np.interp(d, lg, q[:, i]) for i in range(3)])
    total, spire = lg[-1], []
    for d in np.linspace(total * .40, total * .90, 90):
        t = unit(ici(min(total, d + .01)) - ici(d - .01))
        u = unit(np.cross(t, s_vue))
        a = d / .19 * 2 * math.pi
        spire.append(ici(d) + (u * math.cos(a) + np.cross(t, u) * math.sin(a)) * .021)
    c0, R = s.boite[0], s.boite[2]
    l, p, h = s.sac_t
    g, dr = c0 + R @ np.array([.165, -.005, .655]), c0 + R @ np.array([-.165, .012, .640])
    feston = lambda a, b, creux, avance, n=36: [a * (1 - t) + b * t - Z * creux * 4 * t * (1 - t) + R[:, 1] * avance * math.sin(math.pi * t) for t in np.linspace(0, 1, n)]
    s.guirlande = fleurs('guirlande', spire, 3) + fleurs('guirlande-feston', feston(g, dr, .105, .105), 5, 1.1, 1.1)
    for a, l_, gr in ((dr, .20, 7), (g, .15, 8)):                      # les deux bouts pendent
        s.guirlande += fleurs('guirlande-bout', [a + s_vue * .018 + [0, .012 * math.sin(t * 5), -l_ * t] for t in np.linspace(0, 1, 14)], gr, 1., .9)
    return s.guirlande


def etoile(s, r=.086):
    """Deux ans : une étoile à huit branches, brodée au fil d'or sur le pan de la cape. Elle va là où rien ne la cache, face à celui qui regarde."""
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    sc = bpy.context.scene
    droite = np.array([-math.cos(math.radians(45)), -math.sin(math.radians(45)), 0])
    oeil = s_vue * 4.3 + Z * 1.5

    def touche(x, z):
        p = droite * x + Z * z
        d = unit(p - oeil)
        ok, h_, n_, _, o, _ = sc.ray_cast(dg, Vector(oeil), Vector(d))
        return (np.array(h_), np.array(n_), o.name == s.cape.name) if ok else (None, None, False)
    mieux = None
    for x in np.arange(-.34, .40, .02):
        for z in np.arange(.35, 1.40, .025):
            c = touche(x, z)
            if not c[2]:
                continue
            bord = [touche(x + math.cos(a) * r * 1.12, z + math.sin(a) * r * 1.12) for a in np.linspace(0, 2 * math.pi, 14, endpoint=False)] + [touche(x + math.cos(a) * r * .6, z + math.sin(a) * r * .6) for a in np.linspace(0, 2 * math.pi, 7, endpoint=False)]
            if not all(b[2] for b in bord):
                continue
            N_ = np.array([b[1] for b in bord])
            prof = np.ptp([np.dot(b[0], s_vue) for b in bord])
            note = (N_ @ s_vue).mean() - prof * 3.5 - .15 * abs(z - .62)
            if mieux is None or note > mieux[0]:
                mieux = note, x, z
    if mieux is None:
        raise RuntimeError(f"étoile : aucune place visible sur la cape ({s.aide})")
    _, x0, z0 = mieux
    print('étoile', s.aide, round(x0, 2), round(z0, 2), 'note', round(mieux[0], 2), flush=True)
    fils = {}
    for nom, col in (('or', (.72, .43, .075)), ('ombre', (.54, .29, .050)), ('creme', (.80, .70, .50))):
        m, N, L, b = nodes(f'fil-{nom}')
        tc = N.new('ShaderNodeTexCoord')
        L.new(melange(N, L, rampe(N, L, bruit(N, L, tc, 190, 4, .7), .3, .7, 0, .5), (*col, 1)[:3], tuple(np.array(col) * .55)), b.inputs['Base Color'])
        b.inputs['Roughness'].default_value = .42
        b.inputs['Sheen Weight'].default_value = .4
        relief(N, L, b, bruit(N, L, tc, 420, 2, .6), .6, .0012)
        fils[nom] = m
    drap = arbre([s.cape])

    def sur(x, z):
        """Le point du drap derrière ce point de l'étoile. Le drap seul : un fil ne se pose pas sur un autre fil."""
        p = droite * x + Z * z
        d = unit(p - oeil)
        h_ = drap.ray_cast(Vector(oeil), Vector(d))
        n_ = np.array(h_[1])
        return np.array(h_[0]), unit(n_ if n_ @ s_vue > 0 else -n_)
    tas = {k: ([], []) for k in fils}

    def fil(k, a, b, ep=.0013, leve=.0016):
        """Un fil d'un bord à l'autre : bombé, il rentre dans le drap à ses deux bouts."""
        V, F = tas[k]
        i0, n = len(V), 6
        for i, u in enumerate(np.linspace(0, 1, n)):
            h_, n_ = sur(x0 + a[0] * (1 - u) + b[0] * u, z0 + a[1] * (1 - u) + b[1] * u)
            if i == 0:
                t = unit(sur(x0 + b[0], z0 + b[1])[0] - h_)
            c, l_ = np.cross(n_, t), .0034 + leve * math.sin(math.pi * u) ** .6
            V += [h_ + n_ * (l_ - ep) - c * ep, h_ + n_ * l_ - c * ep * .6, h_ + n_ * (l_ + ep * .6), h_ + n_ * l_ + c * ep * .6, h_ + n_ * (l_ - ep) + c * ep]
        F += [[i0 + i * 5 + j, i0 + i * 5 + j + 1, i0 + (i + 1) * 5 + j + 1, i0 + (i + 1) * 5 + j] for i in range(n - 1) for j in range(4)]
    rg = alea(9)
    for i in range(8):                                                 # point passé : chaque demi-branche est couverte de fils, de la nervure au bord
        a, long_ = math.pi / 2 + i * math.pi / 4, i % 2 == 0
        lon = r if long_ else r * .68
        ici = lambda e_, t_: (math.cos(a) * e_ - math.sin(a) * t_, math.sin(a) * e_ + math.cos(a) * t_)
        for g in (-1, 1):
            k = ('or' if g > 0 else 'ombre') if long_ else ('creme' if g > 0 else 'or')
            for e_ in np.arange(.0045, lon - .002, .0021):
                u = e_ / lon
                w = np.interp(u, [0, .27, 1], [0, .215 * r, .001]) * rg.uniform(.94, 1.06)
                fil(k, ici(e_ + w * .22, 0), ici(e_ - w * .22, g * w))
    for i in range(46):                                                # le cercle, au point arrière
        t = [2 * math.pi * (i + q) / 46 for q in (.06, .90)]
        fil('or', *[(math.cos(q) * r * 1.12, math.sin(q) * r * 1.12) for q in t], .0020, .0012)
    s.etoile = [maille(f'etoile-{k}', np.array(V), F, fils[k]) for k, (V, F) in tas.items() if V]
    return s.etoile


def galon(s, haut=.055, motif='chevron'):
    """Une bande tissée cousue le long de l'ourlet : ocre et crème, elle ne prend pas la couleur de la cape."""
    o, n, r = s.cape, s.cape['cols'], s.cape['rangs']
    P = np.array([q.co for q in o.data.vertices]).reshape(r, n, 3)
    pas = np.linalg.norm(P[-1] - P[-2], axis=1).mean()
    k = max(3, int(round(haut / pas)))
    Q = P[r - 2 - k:r - 1]
    m, N, L, b = nodes('galon')
    uv = N.new('ShaderNodeUVMap')
    uv.uv_map = 'uv'
    img = bpy.data.images.new('galon', 256, 128, float_buffer=False)
    u, v = np.meshgrid(np.arange(256) / 256, np.arange(128) / 128)
    creme, ocre, brun = np.array([.80, .68, .47]), np.array([.62, .27, .07]), np.array([.10, .05, .03])
    zz = np.abs((u * 4) % 1 * 2 - 1)
    px = np.tile(ocre, (128, 256, 1))
    crete = (v > .26 + .38 * zz) & (v < .42 + .38 * zz)                    # une ligne de crêtes
    px[crete] = creme
    px[(v < .10) | (v > .90)] = brun
    px[((v > .13) & (v < .17)) | ((v > .83) & (v < .87))] = creme
    img.pixels = np.dstack([px, np.ones((128, 256))]).astype(np.float32).ravel()
    t = N.new('ShaderNodeTexImage')
    t.image = img
    L.new(uv.outputs[0], t.inputs[0])
    tc = N.new('ShaderNodeTexCoord')
    L.new(melange(N, L, rampe(N, L, bruit(N, L, tc, 30, 7, .7), .35, .7, 0, .45), t.outputs[0], (.09, .06, .04)), b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = .85
    relief(N, L, b, bruit(N, L, tc, 260, 3, .7), .4, .0014)
    bande = maille('galon', Q.reshape(-1, 3), [[i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j] for i in range(k) for j in range(n - 1)], m)
    lon = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q[0], axis=0), axis=1))]
    lon = np.r_[0, np.cumsum(np.full(n - 1, np.linalg.norm(np.diff(P[-1], axis=0), axis=1).mean()))]
    ul = bande.data.uv_layers.new(name='uv')
    for f in bande.data.polygons:
        for li, vi in zip(f.loop_indices, f.vertices):
            ul.data[li].uv = (lon[vi % n] / .22, 1 - (vi // n) / k)
    e = bande.modifiers.new('ep', 'SOLIDIFY')
    e.thickness, e.offset = .0100, 0
    subdiv(bande, 1)
    s.galon = [bande]
    return bande


# ------------------------------------------------------------------ une étape entière
def equiper(s, jours, epais=True):
    """Pose tout ce que porte le passeur après tant de jours actifs. La cape est déjà tombée (cape()), rien d'autre n'est posé."""
    a = lambda n: jours >= n
    if a(10):
        sac(s)
        presser(s, s.boite)
    if a(200):
        col(s)
    if a(80):
        galon(s)
    if a(10):
        (accroches if s.aide == 'fauteuil' else bretelles)(s)
    if a(6):
        besace(s)
    finir_cape(s)
    if a(15):
        couverture(s)
    if a(21):
        corde(s)
    if a(45):
        poser_lanterne(s)
    if a(60):
        piolet(s)
    if a(100):
        hotte(s)
    if a(150):
        fanion(s)
    if a(270):
        raquettes(s)
    if a(365):
        fanal(s)
    if a(500):
        guirlande(s)
    if a(730):
        etoile(s)
    return s


# La longue cape s'arrête plus haut quand elle cacherait l'aide : béquilles, roues et lame font partie de la silhouette.
LONGUE = dict(aucune=1.17, baton=1.17, bequilles=1.04, lame=1.12, fauteuil=.80)
COURTE = .46
COTES = dict(bequilles=.36, fauteuil=.42)     # l'ourlet remonte sur les côtés : les mains sur les poignées, rien dans les roues


def couvrir(s, jours):
    """L'aide, la cape du jour, puis les bottes. L'ordre compte : la cape tombe sur un corps entier, autour de l'aide."""
    from corps_passeur import aider, chausser
    longue = jours >= 30
    cape(s, LONGUE[s.aide] if longue else COURTE, aider(s), cotes=COTES.get(s.aide, 1.) if longue else 1.)
    chausser(s)
    matieres(s)
    return s
