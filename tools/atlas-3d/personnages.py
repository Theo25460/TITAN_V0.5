"""Personnages de l'Atlas : corps MakeHuman (CC0) posé par cinématique inverse, vêtements modélisés, cape en tissu simulé.

Le personnage regarde vers -Y ; +Y est son dos ; sa droite est du côté des X négatifs. Unités : mètres.
usage : personnages.py nom...   écrit travail/blend/<nom>.blend (sans nom : tous)
"""
from communs import *
import bpy
import bmesh
from mathutils import Matrix, Quaternion, Vector
import human
from human import mat, mesh, grid, tube, cyl, weave, lantern, cloth, bake, solid

CAPES = {'sarcelle': (.030, .074, .078), 'garance': (.20, .035, .022), 'ocre': (.27, .145, .035), 'grisbleu': (.115, .155, .205),
         'gris': (.20, .20, .20)}
X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)


# ------------------------------------------------------------------ squelette
class Squelette(human.Rig):
    """Pose par rotations directes ou par cinématique inverse à deux os (bras, jambes)."""
    CHAINES = {'bras_r': ('upperarm_r', 'lowerarm_r', 'hand_r'), 'bras_l': ('upperarm_l', 'lowerarm_l', 'hand_l'),
               'jambe_r': ('thigh_r', 'calf_r', 'foot_r'), 'jambe_l': ('thigh_l', 'calf_l', 'foot_l')}

    def poser(s, V, rot, ik=None, monde=None, decal=(0, 0, 0)):
        """rot : os -> [(axe, degrés)] dans le repère du parent ; ik : chaîne -> (cible, pôle) ; monde : os -> [(axe, degrés)] absolu."""
        M, ik, monde = {}, ik or {}, monde or {}
        coude = {}
        base = Matrix.Translation(Vector(decal))
        vers = {}
        for nom, (a, b, c) in s.CHAINES.items():
            if nom in ik:
                vers[a] = (nom, 0)
                vers[b] = (nom, 1)

        def tourne(P, k, R):
            """matrice locale qui donne à l'os k la rotation absolue supplémentaire R (3x3, repère du monde)"""
            h = P @ Vector(s.head[k])
            return Matrix.Translation(h) @ R.to_4x4() @ Matrix.Translation(-h) @ P

        def m(k):
            if k in M:
                return M[k]
            P = m(s.par[k]) if s.par.get(k) else base
            h = Vector(s.head[k])
            if k in vers:
                nom, i = vers[k]
                a, b, c = s.CHAINES[nom]
                l1 = (Vector(s.head[b]) - Vector(s.head[a])).length
                l2 = (Vector(s.head[c]) - Vector(s.head[b])).length
                if i == 0:
                    A = P @ h
                    T = Vector(ik[nom][0])
                    d = T - A
                    D = min(d.length, (l1 + l2) * .999)
                    u = d.normalized()
                    p = Vector(ik[nom][1])
                    p = (p - u * p.dot(u)).normalized()
                    x = (l1 * l1 - l2 * l2 + D * D) / (2 * D)
                    e = A + u * x + p * math.sqrt(max(0, l1 * l1 - x * x))
                    coude[nom] = (e, A + u * D)
                    but = (e - A).normalized()
                    r0 = P.to_3x3() @ (Vector(s.head[b]) - h)
                else:
                    e, T = coude[nom]
                    but = (T - e).normalized()
                    r0 = P.to_3x3() @ (Vector(s.head[c]) - h)
                M[k] = tourne(P, k, r0.rotation_difference(but).to_matrix())
                if k in rot:  # torsion de l'os sur lui-même
                    for ax, an in rot[k]:
                        M[k] = tourne(M[k], k, Quaternion(but, math.radians(an)).to_matrix())
            elif k in monde:
                R = Matrix.Identity(3)
                for ax, an in monde[k]:
                    R = R @ Matrix.Rotation(math.radians(an), 3, Vector(ax))
                M[k] = tourne(P, k, R @ P.to_3x3().inverted())
            else:
                L = Matrix()
                if k in rot:
                    L = Matrix.Translation(h)
                    for ax, an in rot[k]:
                        L = L @ Matrix.Rotation(math.radians(an), 4, Vector(ax))
                    L = L @ Matrix.Translation(-h)
                M[k] = P @ L
            return M[k]

        A = np.array([np.array(m(k)) for k in s.names])
        P = np.c_[V, np.ones(len(V))]
        Q = np.einsum('vj,jab,vb->va', s.W, A, P)[:, :3]
        z = s.W.sum(1) < .01
        Q[z] = V[z] + np.array(decal)
        s.M = M
        return Q

    def suivre(s, P, os_):
        """points du repos emportés rigidement par un os"""
        return np.asarray([tuple(s.M[os_] @ Vector(p)) for p in P])


def poing(rot, cote, k=1.0):
    for f in ('index', 'middle', 'ring', 'pinky'):
        for j in ('01', '02', '03'):
            rot[f'{f}_{j}_{cote}'] = [(X, (42 if j == '01' else 55) * k)]
    return rot


# ------------------------------------------------------------------ corps vêtu
class Personne:
    def __init__(s, sexe='male', muscle='averagemuscle', poids='averageweight', melange=(.6, .4)):
        V, F, G, grp = human.load([(f'macrodetails/caucasian-{sexe}-young', melange[0]), (f'macrodetails/african-{sexe}-young', melange[1]),
                                   (f'macrodetails/universal-{sexe}-young-{muscle}-{poids}', 1)])
        s.V, s.grp = V, grp
        s.H = V[list(grp['body']), 2].max()
        s.R = Squelette(V, grp)
        s.corps = [f for f, g in zip(F, G) if g == 'body']
        s.moule = [f for f, g in zip(F, G) if g == 'helper-tights']
        s.bod = np.array(sorted(grp['body']))
        s.objets = {}

    # --- géométrie
    def normales(s, P):
        N = np.zeros_like(P)
        for f in s.moule + s.corps:
            n = np.cross(P[f[1]] - P[f[0]], P[f[2]] - P[f[0]])
            for i in f:
                N[i] += n
        return N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-12)

    def poser(s, rot, ik=None, monde=None, decal=(0, 0, 0)):
        s.Q = s.R.poser(s.V, rot, ik, monde, decal)
        s.NQ, s.NV = s.normales(s.Q), s.normales(s.V)
        return s

    def os(s, k, bout='head'):
        return np.array(s.R.M[k] @ Vector(getattr(s.R, bout)[k]))

    def main(s, c):
        return (s.os(f'middle_01_{c}') + s.os(f'middle_02_{c}')) / 2

    def cz(s, f):
        return np.mean([s.V[i, 2] for i in f])

    def ax(s, f):
        return np.mean([s.V[i, 0] for i in f])

    # --- vêtements
    def vetir(s, sans_jambe=None, manches=None, pantalon=(.045, .042, .038), chemise=(.33, .29, .22), cuir=(.085, .042, .022)):
        """sans_jambe : 'r' ou 'l' coupe sous le genou ; manches : longueur de manche en abscisse de repos (None = entière)."""
        H, V, Q = s.H, s.V, s.Q
        coupe = lambda f: sans_jambe and s.ax(f) * (1 if sans_jambe == 'l' else -1) > 0 and s.cz(f) < .30 * H and abs(s.ax(f)) < .30
        peau = mat('peau', (.30, .155, .09), .5, sss=.12, bump=.12, scale=300, var=.05)
        toile = mat('toile', pantalon, .92, sheen=.2, bump=.5, scale=90, dirt=(0, .6))
        s.lin = mat('lin', chemise, .9, sheen=.2, bump=.4, scale=120)
        s.cuir = mat('cuir', cuir, .52, bump=.55, scale=130, var=.25, dirt=(0, .25))
        s.noir = mat('semelle', (.022, .018, .014), .7, bump=.4, scale=90)
        s.peau = mesh('corps', Q, [f for f in s.corps if not coupe(f)], peau)
        # sous l'étoffe de la chemise, la peau est masquée par le décalage
        s.pant = mesh('pantalon', Q + s.NQ * .013, [f for f in s.moule if s.cz(f) < .60 * H and abs(s.ax(f)) < .25 and not coupe(f)], toile, sub=1)
        ok = lambda f: s.cz(f) >= .57 * H and (manches is None or abs(s.ax(f)) < manches)
        s.chem = mesh('chemise', Q + s.NQ * .011, [f for f in s.moule if ok(f)], s.lin, sub=1)
        for c in ('r', 'l'):
            if c != sans_jambe:
                s.botte(c)
        return s

    def botte(s, c):
        """Botte construite sur la jambe au repos, puis emportée par le mollet et le pied."""
        V, N, H, sg = s.V, s.NV, s.H, (1 if c == 'l' else -1)
        lea, blk = s.cuir, s.noir

        def coque(sel, off, nom, plat=True, ecrase=None):
            bm = bmesh.new()
            for i in sel:
                p = V[i] + N[i] * off
                p[2] = max(p[2], .016) if plat else p[2]
                bm.verts.new(p)
            r = bmesh.ops.convex_hull(bm, input=bm.verts)
            bmesh.ops.delete(bm, geom=list({e for e in r['geom_interior'] if isinstance(e, bmesh.types.BMVert)}), context='VERTS')
            bmesh.ops.dissolve_limit(bm, angle_limit=.09, verts=bm.verts, edges=bm.edges)
            if ecrase:
                for v in bm.verts:
                    v.co.z = .0 if v.co.z < .012 else .021
            bm.transform(s.R.M[f'foot_{c}'])
            me = bpy.data.meshes.new(nom)
            bm.to_mesh(me)
            bm.free()
            o = bpy.data.objects.new(nom, me)
            bpy.context.collection.objects.link(o)
            x = o.modifiers.new('r', 'REMESH')
            x.mode = 'VOXEL'
            x.voxel_size = .0065
            x.use_smooth_shade = True
            y = o.modifiers.new('sm', 'SMOOTH')
            y.iterations, y.factor = 9, .6
            return o
        pied = [i for i in s.bod if V[i, 2] < .095 and V[i, 0] * sg > 0]
        coque(pied, .011, 'pied').data.materials.append(lea)
        coque([i for i in pied if V[i, 2] < .03], .012, 'semelle', False, True).data.materials.append(blk)
        mol = [i for i in s.bod if V[i, 0] * sg > 0 and .07 < V[i, 2] < .30 * H]

        def anneau(zz, plus):
            n = [i for i in mol if abs(V[i, 2] - zz) < .022]
            if len(n) < 16:
                n = sorted(mol, key=lambda i: abs(V[i, 2] - zz))[:16]
            c0 = V[n].mean(0)
            d, an = np.hypot(V[n, 0] - c0[0], V[n, 1] - c0[1]), np.arctan2(V[n, 1] - c0[1], V[n, 0] - c0[0])
            r1 = np.array([d[np.abs((an - t + np.pi) % (2 * np.pi) - np.pi) < .45].max(initial=np.median(d)) for t in t2])
            for _ in range(4):
                r1 = (np.roll(r1, 1) + 2 * r1 + np.roll(r1, -1)) / 4
            return c0, np.minimum(r1, np.percentile(d, 82) * 1.25) + plus
        rg, t2 = [], np.linspace(0, 2 * np.pi, 40, endpoint=False)
        for q, zz in enumerate(np.linspace(.075, .19 * H, 16)):
            c0, rr = anneau(zz, .012 + .012 * (q / 15) ** 2)
            cr = 1 + .022 * np.sin(q * 1.9 + 2 * t2) * (q < 9)
            rg.append(np.c_[c0[0] + np.cos(t2) * rr * cr, c0[1] + np.sin(t2) * rr * 1.05 * cr, np.full(40, zz)])
        P = s.R.suivre(np.array(rg).reshape(-1, 3), f'calf_{c}').reshape(16, 40, 3)
        o = grid('tige', P, lea, close=True)
        o.modifiers.new('t', 'SOLIDIFY').thickness = .005
        o.modifiers.new('s', 'SUBSURF').render_levels = 1
        c0, r0 = anneau(.09, .016)
        c1, r1 = anneau(.19 * H, .030)
        cone = [[(c[0] + q * math.cos(t), c[1] + q * math.sin(t), z) for t in np.linspace(0, 6.2832, 20, endpoint=False)]
                for c, q, z in ((c0, .002, .02), (c0, r0.max(), .03), (c1, r1.max(), .19 * H), (c1, r1.max() * .8, .23 * H), (c1, .002, .24 * H))]
        k = grid('obs', s.R.suivre(np.array(cone).reshape(-1, 3), f'calf_{c}').reshape(5, 20, 3), lea, close=True)
        k.hide_render = True
        s.objets.setdefault('tiges', []).append(k)
        for zz in (.10, .17, .25):
            c0, rr = anneau(zz, .018)
            tube('sangle', s.R.suivre([(c0[0] + q * math.cos(t), c0[1] + q * 1.05 * math.sin(t), zz + .004 * math.sin(t)) for t, q in zip(t2, rr)],
                                      f'calf_{c}').tolist(), .0045, blk, True)

    # --- cape simulée : corps de cape et mantelet (avec ou sans capuche)
    def cape(s, couleur='sarcelle', bas=.17, ouverture=157, capuche=True, vent=0, graine=0, obstacles=(), images=36, terre=(.12, .62), ampleur=1.0,
             uni=False):
        R, H, V, Q = s.R, s.H, s.V, s.Q
        ne = s.os('neck_01')
        ha = s.os('head', 'tail')
        zt, xc, yc = ne[2] - .005, ne[0], ne[1] + .012
        nu, nv = 112, 60
        U = np.radians(np.linspace(-ouverture, ouverture, nu))
        C = np.zeros((nv, nu, 3))
        L = zt - bas
        for i, q in enumerate(np.linspace(0, 1, nv) * L):
            a, b = min(q, .20), max(0, q - .20)
            inc = 66 if L > .8 else 58
            r = .088 + a * math.cos(math.radians(14)) + b * math.cos(math.radians(inc)) * ampleur
            z = zt + .02 - a * math.sin(math.radians(14)) - b * math.sin(math.radians(inc))
            rip = 1 + .02 * np.sin(9 * U + graine) * min(1, q / .4)
            C[i, :, 0] = xc + np.sin(U) * r * 1.12 * rip
            C[i, :, 1] = yc + np.cos(U) * r * .92 * rip
            C[i, :, 2] = z
        laine = weave(mat('laine', CAPES[couleur], .95, sheen=.28, bump=.6, scale=48, var=.06 if uni else .20, dirt=None if uni else terre))
        ca = grid('cape', C, laine)
        pin = [(j, 1) for j in range(nu)] + [(nu + j, .6) for j in range(nu)]
        hc = Q[s.bod]
        tete = np.array([i for i in s.bod if V[i, 2] > R.head['neck_01'][2] + .12])
        hc = Q[tete]
        hx, hy, top = hc[:, 0].mean(), hc[:, 1].mean(), hc[:, 2].max()
        nu2, nv2 = 76, 50
        U2 = np.radians(np.linspace(-min(138, ouverture), min(138, ouverture), nu2))
        T = np.zeros((nv2, nu2, 3))
        prof = [(.0, .265, -.115), (.16, .22, -.045), (.30, .135, .03), (.42, .140, .10), (.60, .168, .185), (.76, .162, .270), (.86, .132, None), (.94, .078, None), (1, .004, None)]
        sv, rv = [p[0] for p in prof], [p[1] for p in prof]
        zv = [zt + p[2] if p[2] is not None else (top + {.86: .028, .94: .056}.get(p[0], .068)) for p in prof]
        for i, q in enumerate(np.linspace(0, 1, nv2)):
            r, z = np.interp(q, sv, rv), np.interp(q, sv, zv)
            kk = np.clip((q - .25) / .3, 0, 1)
            # au-dessus du front, l'ouverture se referme : le bord fait une arche, sans pointe
            ov = np.clip((q - .78) / .10, 0, 1)
            Uq = U2 * (1 + (math.pi / U2[-1] - 1) * ov * ov * (3 - 2 * ov))
            T[i, :, 0] = xc * (1 - kk) + hx * kk + np.sin(Uq) * r * (1.12 - .14 * kk)
            T[i, :, 1] = yc * (1 - kk) + (hy + .012) * kk + np.cos(Uq) * r * (1 + .20 * kk) * .94
            T[i, :, 2] = z
        n0 = nv2 if capuche else 18
        ho = grid('capuche', T[:n0], laine)
        pn = []
        for i in range(n0):
            q = i / (nv2 - 1)
            for j in range(nu2):
                if .29 < q < .36:
                    pn.append((i * nu2 + j, .55))
                if q > .55 and (j < 3 or j > nu2 - 4):
                    pn.append((i * nu2 + j, .85))
                if q > .97:
                    pn.append((i * nu2 + j, .8))
        # collisions : un moule simplifié du corps, plus les obstacles donnés
        px = mesh('proxy', Q + s.NQ * .012, [f for f in s.moule if abs(s.ax(f)) < .62] + [f for f in s.corps if s.cz(f) > .86 * H or s.cz(f) < .1 * H])
        px.modifiers.new('d', 'DECIMATE').ratio = .28
        me = bpy.data.meshes.new_from_object(px.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        px.modifiers.clear()
        px.data = me
        cache = [o for o in bpy.data.objects if o not in (ca, ho, px) and o not in obstacles and o not in s.objets.get('tiges', [])]
        etat = [o.hide_viewport for o in cache]
        for o in cache:
            o.hide_viewport = True
        cols = [px, *obstacles, *s.objets.get('tiges', [])]
        cloth(ca, pin, cols, frames=images)
        cloth(ho, pn, cols, frames=images, mass=.18, bend=7, tens=30)
        w = None
        if vent:
            bpy.ops.object.effector_add(type='WIND', location=(-3, -1, 1))
            w = bpy.context.object
            w.rotation_euler = (0, math.radians(80), math.radians(12))
            w.field.strength, w.field.noise = vent, 1.5
        bake([ca, ho], images)
        if capuche:
            s.arrondir(ho, n0, nu2, nv2, np.array([hx, hy + .012, top]))
        bpy.data.objects.remove(px)
        if w:
            bpy.data.objects.remove(w)
        for o in obstacles:
            for m in [m for m in o.modifiers if m.type == 'COLLISION']:
                o.modifiers.remove(m)
        for o in s.objets.pop('tiges', []):
            bpy.data.objects.remove(o)
        for o, e in zip(cache, etat):
            o.hide_viewport = e
        solid(ca, .0045)
        solid(ho, .005)
        s.ca, s.ho, s.laine, s.hx, s.hy, s.top, s.zt, s.yc = ca, ho, laine, hx, hy, top, zt, yc
        return s

    def arrondir(s, ho, n0, nu2, nv2, sommet):
        """Couche la pointe de la capuche : lissage du haut seulement, puis calotte tenue au-dessus du crâne."""
        me = ho.data
        P = np.array([v.co[:] for v in me.vertices]).reshape(n0, nu2, 3)
        q = np.linspace(0, 1, nv2)[:n0]
        w = np.clip((q - .70) / .16, 0, 1)[:, None, None]
        w = w * w * (3 - 2 * w)
        X = P.copy()
        for _ in range(36):
            h = np.concatenate([X[:1], X[:-1]])
            b = np.concatenate([X[1:], np.broadcast_to(X[-1:].mean(1, keepdims=True), X[:1].shape)])
            g = np.concatenate([X[:, :1], X[:, :-1]], 1)
            d = np.concatenate([X[:, 1:], X[:, -1:]], 1)
            # en haut, les deux bords de l'ouverture se rejoignent : on les lisse ensemble
            haut = (q > .875)[:, None]
            g[:, 0] = np.where(haut, X[:, -1], g[:, 0])
            d[:, -1] = np.where(haut, X[:, 0], d[:, -1])
            X = X * (1 - w * .5) + (h + b + g + d) / 4 * w * .5
        k = q > .875                              # couture du dessus : un seul point de chaque côté
        m_ = (X[k, 0] + X[k, -1]) / 2
        X[k, 0], X[k, -1] = m_, m_
        # le crâne ne doit pas percer : ellipsoïde un peu plus grand que la tête
        c, r = sommet - [0, 0, .118], np.array([.098, .118, .138])
        e = (X - c) / r
        n = np.linalg.norm(e, axis=2, keepdims=True)
        X = np.where((n < 1) & (w > 0), c + e / np.maximum(n, 1e-6) * r, X)
        if n0 == nv2:
            X[-1] = X[-2].mean(0)
        me.vertices.foreach_set('co', X.astype(np.float32).ravel())
        bm = bmesh.new()                             # couture et sommet soudés
        bm.from_mesh(me)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-4)
        bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-5)
        bm.to_mesh(me)
        bm.free()
        me.update()

    def tete(s):
        hc = s.Q[[i for i in s.bod if s.V[i, 2] > s.R.head['neck_01'][2] + .12]]
        return hc[:, 0].mean(), hc[:, 1].mean(), hc[:, 2].max()

    # --- accessoires
    def sac(s, by=None, z0=1.17, x0=0, rouleau=True, cordage=True, ech=1.0):
        avant = set(bpy.data.objects)
        by_ = 0 if by is not None else max(v.co.y for v in s.ca.data.vertices if abs(v.co.x) < .1 and 1.05 < v.co.z < 1.30)
        bg = mat('sacoche', (.105, .055, .028), .55, bump=.7, scale=70, var=.28)
        blk = s.noir

        def box(p, sz, m, bv=.03, rot=0):
            bpy.ops.mesh.primitive_cube_add(size=1, location=p)
            o = bpy.context.object
            o.scale = sz
            o.rotation_euler = (rot, 0, 0)
            bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
            x = o.modifiers.new('b', 'BEVEL')
            x.width, x.segments = bv, 6
            o.data.materials.append(m)
            o.data.shade_smooth()
            o.modifiers.new('s', 'SUBSURF').render_levels = 2
            t = bpy.data.textures.new('n', 'CLOUDS')
            t.noise_scale = .09
            q = o.modifiers.new('d', 'DISPLACE')
            q.texture, q.strength = t, .016
            return o
        z = z0 if by is None else 0
        b = by_
        box((0, b + .055, z), (.27, .13, .33), bg, .045, .05)
        box((0, b + .066, z + .10), (.285, .142, .17), bg, .04, .07)
        box((0, b + .135, z - .07), (.17, .05, .13), bg, .02, .05)
        for x in (-.085, .085):
            box((x, b + .142, z + .06), (.022, .012, .17), blk, .004, .07)
            box((x, b + .150, z), (.03, .008, .026), mat('boucle', (.30, .21, .10), .35, 1), .003, .05)
        if rouleau:
            bl = weave(mat('couverture', (.17, .12, .075), .95, sheen=.3, bump=.5, scale=60, var=.25))
            sp = [((.018 + .0024 * a) * math.cos(a), (.018 + .0024 * a) * math.sin(a)) for a in np.linspace(0, 2 * np.pi * 3.2, 120)]
            o = grid('rouleau', np.array([[(x, b + .05 + p[0], z + .235 + p[1] + .004 * math.sin(x * 30)) for p in sp] for x in np.linspace(-.20, .20, 14)]), bl)
            o.modifiers.new('t', 'SOLIDIFY').thickness = .007
            for x in (-.085, .085):
                tube('sg', [(x, b + .05 + .075 * math.cos(t), z + .235 + .075 * math.sin(t)) for t in np.linspace(0, 6.28, 30)], .0055, blk, True)
        if cordage:
            rp = mat('corde', (.33, .26, .15), .9, bump=.8, scale=160, var=.2)
            for i in range(5):
                tube('co', [(-.172 - .006 * i + .012 * math.sin(3 * t + i), b + .045 + .052 * math.cos(t) + .004 * i, z - .03 + .115 * math.sin(t))
                            for t in np.linspace(0, 6.28, 44)], .0062, rp, True)
            tube('co2', [(-.186 + .028 * math.cos(t), b + .05 + .02 * math.sin(t), z + .075 + .0016 * t) for t in np.linspace(0, 25, 90)], .006, rp)
        if by is not None or ech != 1 or x0:
            e = bpy.data.objects.new('sac', None)
            bpy.context.collection.objects.link(e)
            for o in set(bpy.data.objects) - avant - {e}:
                o.parent = e
            e.location = (x0, by or 0, z0 if by is not None else 0)
            e.scale = (ech,) * 3
        return s

    def baton(s, c='r'):
        h = s.main(c)
        wd = mat('bois', (.12, .07, .038), .7, bump=.8, scale=26, var=.35)
        tube('baton', [(h[0] - .012 + .006 * math.sin(q * 9), h[1] - .01 + .007 * math.cos(q * 7), q * 1.86) for q in np.linspace(0, 1, 26)], .0145, wd)
        tube('lien', [(h[0] - .012 + .018 * math.cos(a), h[1] - .01 + .018 * math.sin(a), h[2] + .05 + a * .0021) for a in np.linspace(0, 40, 120)], .0024, s.cuir)
        return s

    def chapeau(s):
        hx, hy, top = s.tete()
        fe = mat('feutre', (.085, .062, .042), .95, sheen=.35, bump=.5, scale=70, var=.25)
        prof = [(.255, -.012), (.235, -.004), (.17, .012), (.118, .018), (.112, .03), (.110, .075), (.100, .118), (.075, .140), (.035, .138), (.002, .128)]
        hh = top - .085
        P = np.array([[(hx + math.cos(t) * r, hy + .005 + math.sin(t) * r * 1.08,
                        hh + z + (.020 * math.sin(2 * t + .6) + .010 * math.sin(5 * t)) * max(0, (r - .12) / .13) - (.03 * max(0, math.cos(2 * t)) * (z > .11)))
                       for t in np.linspace(0, 6.283, 72, endpoint=False)] for r, z in prof])
        o = grid('chapeau', P, fe, close=True)
        o.modifiers.new('t', 'SOLIDIFY').thickness = .005
        o.modifiers.new('s', 'SUBSURF').render_levels = 2
        tube('ruban', [(hx + .1135 * math.cos(t), hy + .005 + .1135 * 1.08 * math.sin(t), hh + .034) for t in np.linspace(0, 6.28, 40)], .008, s.noir, True)
        rn = np.random.default_rng(4)
        hm = mat('cheveux', (.42, .40, .37), .7, bump=1, scale=200, var=.3)
        for i in range(420):
            t = rn.uniform(0, 3.14)
            r0 = .088 + rn.normal(0, .004)
            x0, y0 = hx + math.cos(t) * r0 * .98, hy + .005 + math.sin(t) * r0 * 1.12
            l, q = .10 + .07 * rn.random(), rn.normal(0, .010, 2)
            tube('ch', [(x0, y0, hh + .02), (x0 + (x0 - hx) * .10, y0 + (y0 - hy) * .10, hh - .03),
                        (x0 + (x0 - hx) * .10 + q[0], y0 + (y0 - hy) * .12 + q[1], hh + .02 - l)], .0011, hm)
        return s


def pose_debout(p, mains=True, decal=0):
    rot = {'upperarm_r': [(Y, -27), (X, 6)], 'lowerarm_r': [(X, 14)], 'upperarm_l': [(Y, 27), (X, 8)], 'lowerarm_l': [(X, 18)], 'neck_01': [(X, 4)],
           'head': [(X, 4), (Z, -8)], 'thigh_r': [(X, 5)], 'calf_r': [(X, -6)], 'thigh_l': [(X, -3)], 'spine_02': [(X, 2)]}
    poing(rot, 'r')
    poing(rot, 'l')
    return rot


# ------------------------------------------------------------------ aides à la marche
def tuyau(pts, r, m, cyc=False):
    return tube('tuyau', [tuple(q) for q in pts], r, m, cyc)


def bequilles(p):
    """Béquilles d'avant-bras : fût de frêne, poignée de cuir, brassard cousu, embout de laiton."""
    bois = mat('frene', (.26, .155, .075), .55, bump=.5, scale=40, var=.28)
    lai = mat('laiton', (.35, .22, .09), .34, 1, bump=.25, scale=60, var=.3)
    gom = mat('gomme', (.03, .028, .026), .8)
    for c, sg in (('r', -1), ('l', 1)):
        h, e = p.main(c), p.os(f'lowerarm_{c}')
        w = p.os(f'hand_{c}')
        av = (e - w) / np.linalg.norm(e - w)
        pied = np.array([h[0] + sg * .075, h[1] - .03, .0])
        noeud = h + np.array([sg * .012, .030, -.012])
        haut = w + av * .165 + np.array([sg * .035, .046, .010])
        tuyau([pied + [0, 0, .03], pied * .5 + noeud * .5, noeud, noeud * .55 + haut * .45 + [0, .012, 0], haut], .0125, bois)
        cyl('embout', tuple(pied + [0, 0, .022]), .021, .044, gom, seg=24, r2=.016)
        tuyau([pied + [0, 0, .045], pied + (noeud - pied) * .09], .0148, lai)
        for q in (.55, .60):
            tuyau([pied + (noeud - pied) * q, pied + (noeud - pied) * (q + .012)], .0142, lai)
        tuyau([noeud, h + [0, -.075, .004]], .0150, p.cuir)          # poignée vers l'avant
        # brassard ouvert autour de l'avant-bras
        c0 = w + av * .150
        u = np.cross(av, [0, 0, 1.0])
        u /= np.linalg.norm(u)
        v = np.cross(av, u)
        P = [[tuple(c0 + av * t + (u * math.cos(a) + v * math.sin(a)) * .058) for a in np.linspace(-2.5, 2.5, 26)] for t in np.linspace(-.032, .032, 5)]
        o = grid('brassard', np.array(P), p.cuir)
        o.modifiers.new('t', 'SOLIDIFY').thickness = .006
        o.modifiers.new('s', 'SUBSURF').render_levels = 2


def lame(p, c='r'):
    """Prothèse de course : emboîture sous le genou et lame de carbone en J."""
    carb = mat('carbone', (.018, .019, .021), .26, .3, bump=.08, scale=300, var=.2)
    carb.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value = .7
    lai = mat('laiton', (.35, .22, .09), .34, 1, bump=.25, scale=60, var=.3)
    gom = mat('gomme', (.03, .028, .026), .8)
    k = p.os(f'calf_{c}')
    a = p.os(f'foot_{c}')
    d = (a - k) / np.linalg.norm(a - k)
    # emboîture : cône lisse à partir du genou
    prof = [(.000, .066), (.02, .070), (.07, .069), (.14, .062), (.19, .052), (.215, .040), (.222, .020), (.223, .002)]
    u = np.array([1.0, 0, 0])
    v = np.cross(d, u)
    P = np.array([[tuple(k + d * (z + .015) + (u * math.cos(t) + v * math.sin(t)) * r) for t in np.linspace(0, 6.2832, 48, endpoint=False)] for z, r in prof])
    grid('emboiture', P, p.cuir, close=True, sub=2)
    for z, r in ((.035, .0725), (.150, .064)):
        tuyau([k + d * (z + .015) + (u * math.cos(t) + v * math.sin(t)) * r for t in np.linspace(0, 6.28, 40)], .0048, lai, True)
    # lame : profil en J, fixé derrière l'emboîture, pointe vers l'avant (-Y)
    k0 = k + d * .10
    prof = [(.078, k0[2]), (.080, k0[2] - .10), (.084, k0[2] - .17), (.115, .175), (.128, .115), (.100, .055), (.040, .018), (-.030, .006), (-.085, .010), (-.118, .024)]
    from scipy.interpolate import splprep, splev
    t, _ = splprep(np.array(prof).T, s=0, k=3)
    yz = np.array(splev(np.linspace(0, 1, 70), t)).T
    la = np.interp(np.linspace(0, 1, 70), [0, .35, .7, 1], [.026, .030, .036, .034])
    ep = np.interp(np.linspace(0, 1, 70), [0, .5, 1], [.007, .0062, .0045])
    tg = np.gradient(yz, axis=0)
    tg /= np.linalg.norm(tg, axis=1, keepdims=True)
    nn = np.c_[-tg[:, 1], tg[:, 0]]
    x0 = k[0] + (a[0] - k[0]) * .5
    V = []
    for i in range(70):
        for sx, sn in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            q = yz[i] + nn[i] * sn * ep[i]
            V.append((x0 + sx * la[i], k0[1] + q[0], max(q[1], .002)))
    F = [(i * 4 + j, i * 4 + (j + 1) % 4, (i + 1) * 4 + (j + 1) % 4, (i + 1) * 4 + j) for i in range(69) for j in range(4)] + [(3, 2, 1, 0), (276, 277, 278, 279)]
    o = mesh('lame', V, F, carb)
    b = o.modifiers.new('b', 'BEVEL')
    b.width, b.segments, b.limit_method = .003, 3, 'ANGLE'
    for z in (.02, .075):
        q = k0 + d * z
        cyl('vis', (x0, q[1] + .089, q[2]), .010, .010, lai, seg=20).rotation_euler = (math.radians(90), 0, 0)
    # semelle de gomme sous l'avant
    i0 = 44
    V = [(x0 + sx * (la[i] + .001), k0[1] + yz[i, 0] + nn[i, 0] * e, max(.0, yz[i, 1] + nn[i, 1] * e)) for i in range(i0, 70) for sx, e in ((-1, -.007), (1, -.007), (1, .002), (-1, .002))]
    n = 70 - i0
    mesh('semelle', V, [(i * 4 + j, i * 4 + (j + 1) % 4, (i + 1) * 4 + (j + 1) % 4, (i + 1) * 4 + j) for i in range(n - 1) for j in range(4)], gom)


def fauteuil():
    """Fauteuil tout-terrain : gros pneus crantés, cadre d'acier sombre, toile et cuir. L'assise est centrée en x = 0, l'essieu en y = +.03."""
    ac = mat('cadre', (.045, .048, .052), .38, .85, bump=.15, scale=90, var=.2)
    lai = mat('laiton', (.35, .22, .09), .34, 1, bump=.25, scale=60, var=.3)
    gom = mat('pneu', (.026, .024, .022), .85, bump=.5, scale=60, var=.25, dirt=(-.05, .45))
    toi = weave(mat('toile-siege', (.13, .095, .060), .9, sheen=.2, bump=.4, scale=70, var=.2))
    cu = mat('cuir-siege', (.10, .050, .026), .55, bump=.6, scale=60, var=.25)
    acier = mat('rayon', (.40, .41, .42), .3, 1, var=.1)
    R0 = .325
    obst = []

    def roue(x, y, R, larg, cambre, rayons, crans, main_courante=True):
        av = set(bpy.data.objects)
        r = larg / 2
        P = np.array([[((R - r + r * math.cos(b)) * math.cos(a), r * 1.0 * math.sin(b), (R - r + r * math.cos(b)) * math.sin(a))
                       for b in np.linspace(0, 6.2832, 20, endpoint=False)] for a in np.linspace(0, 6.2832, 97)])
        grid('pneu', P, gom, close=True)
        for i in range(crans):
            for b in (-.75, 0, .75):
                a = (i + (.5 if b == 0 else 0)) / crans * 6.2832
                bpy.ops.mesh.primitive_cube_add(size=1)
                o = bpy.context.object
                rr = R - r + r * math.cos(b) + .002
                o.scale = (.012, r * .62, 6.2832 * R / crans * .55)
                o.matrix_world = Matrix.Translation((rr * math.cos(a), r * math.sin(b), rr * math.sin(a))) @ Matrix.Rotation(-a, 4, 'Y') @ Matrix.Rotation(b * .9, 4, 'Z') @ Matrix.Diagonal((*o.scale, 1))
                o.data.materials.append(gom)
        tuyau([((R - 2 * r - .004) * math.cos(a), 0, (R - 2 * r - .004) * math.sin(a)) for a in np.linspace(0, 6.2832, 80)], .011, ac, True)
        if main_courante:
            tuyau([((R - 2 * r - .012) * math.cos(a), .052, (R - 2 * r - .012) * math.sin(a)) for a in np.linspace(0, 6.2832, 80)], .0085, lai, True)
            for i in range(6):
                a = i / 6 * 6.2832
                rr = R - 2 * r - .010
                tuyau([(rr * math.cos(a), .0, rr * math.sin(a)), (rr * math.cos(a), .052, rr * math.sin(a))], .004, ac)
        for i in range(rayons):
            a, b = i / rayons * 6.2832, (i + (3 if i % 2 else -3)) / rayons * 6.2832
            rr = R - 2 * r - .006
            tuyau([(.026 * math.cos(b), .026 * (1 if i % 2 else -1), .026 * math.sin(b)), (rr * math.cos(a), 0, rr * math.sin(a))], .0014, acier)
        o = cyl('moyeu', (0, 0, 0), .028, .085, ac, seg=28)
        o.rotation_euler = (math.radians(90), 0, 0)
        o = cyl('cache', (0, .046, 0), .017, .012, lai, seg=24)
        o.rotation_euler = (math.radians(90), 0, 0)
        e = bpy.data.objects.new('roue', None)
        bpy.context.collection.objects.link(e)
        for o in set(bpy.data.objects) - av - {e}:
            o.parent = e
        e.rotation_euler = (0, math.radians(cambre) * (1 if x > 0 else -1), math.radians(-90 if x > 0 else 90))
        e.location = (x, y, R + .002)
        # cylindre simple pour les collisions de la cape
        c = cyl('obs', (x, y, R), R + .012, .10, ac, seg=40, bev=0)
        c.rotation_euler = (0, math.radians(90), 0)
        obst.append(c)
        return e
    for sg in (-1, 1):
        roue(sg * .325, .05, R0, .058, 5, 28, 34)
        roue(sg * .215, -.50, .095, .052, 0, 10, 14, False)
        x = sg * .215
        tuyau([(x, .255, .985), (x, .235, .90), (x, .195, .62), (x, .165, .47), (x, .05, .40), (x, -.22, .415), (x, -.42, .47), (x, -.505, .40), (x, -.52, .24), (x, -.53, .14)], .0125, ac)
        tuyau([(x, .165, .47), (x, -.05, .475), (x, -.36, .485)], .0125, ac)
        tuyau([(x, -.505, .33), (x, -.50, .20), (x, -.50, .10)], .010, ac)
        tuyau([(x, .245, .965), (x, .30, .985), (x, .375, .985)], .0125, ac)
        tuyau([(x, .305, .986), (x, .385, .985)], .0165, cu)
        tuyau([(x * .80, -.53, .15), (x * .80, -.62, .115)], .008, ac)
    for y, z in ((.05, .327), (-.30, .43)):
        tuyau([(-.30 if y > 0 else -.215, y, z), (.30 if y > 0 else .215, y, z)], .012, ac)
    tuyau([(-.172, -.57, .13), (.172, -.57, .13)], .0090, ac)
    tuyau([(-.172, -.65, .115), (.172, -.65, .115)], .0090, ac)
    n = 20
    sg = np.linspace(-1, 1, n)
    rep = np.array([[(x * .165, -.55 - .11 * q, .128 - .012 * q) for x in sg] for q in np.linspace(0, 1, 5)])
    grid('repose', rep, cu).modifiers.new('t', 'SOLIDIFY').thickness = .010
    ass = np.array([[(x * .212, .17 - .53 * q, .475 + .012 * q - .022 * (1 - x * x)) for x in sg] for q in np.linspace(0, 1, 14)])
    o = grid('assise', ass, toi)
    o.modifiers.new('t', 'SOLIDIFY').thickness = .045
    dos = np.array([[(x * .216, np.interp(z, [.50, .62, .90], [.170, .192, .232]) + .030 * (1 - x * x), z) for x in sg] for z in np.linspace(.50, .90, 14)])
    o = grid('dossier', dos, toi)
    o.modifiers.new('t', 'SOLIDIFY').thickness = .016
    o2 = grid('obs', dos + [0, .012, 0], toi)
    obst.append(o2)
    for z in (.60, .78):
        tuyau([(x * .222, np.interp(z, [.50, .62, .90], [.170, .192, .232]) + .032 * (1 - x * x) + .012, z) for x in sg], .0075, cu)
    # sacoche et couverture sous l'assise
    return obst


# ------------------------------------------------------------------ le porteur et ses cinq aides
def porteur(aide='aucune', couleur='sarcelle', lanterne=None, uni=False, graine=0):
    p = Personne()
    if aide in ('aucune', 'baton'):
        rot = pose_debout(p)
        ik = {}
        if aide == 'baton':
            rot['upperarm_r'], rot['lowerarm_r'] = [(Y, -24), (X, 24)], [(X, 58), (Z, -18)]
        p.poser(rot).vetir().cape(couleur, uni=uni, graine=graine)
        if aide == 'baton':
            p.baton()
        if lanterne:
            h = (p.os('middle_01_l') + p.os('middle_03_l')) / 2
            lantern((h[0], h[1], h[2] - .012), 1.12)
        return p.sac()
    if aide == 'bequilles':
        rot = pose_debout(p)
        rot['spine_02'] = [(X, -5)]
        rot['head'] = [(X, 0), (Z, -6)]
        ik = {'bras_r': ((-.375, .045, .845), (-.35, 1, .1)), 'bras_l': ((.375, .045, .845), (.35, 1, .1))}
        monde = {'hand_r': [(Z, -14), (X, 34)], 'hand_l': [(Z, 14), (X, 34)]}
        p.poser(rot, ik, monde).vetir()
        bequilles(p)
        return p.cape(couleur, ouverture=128, bas=.22, uni=uni, graine=1).sac()
    if aide == 'lame':
        rot = pose_debout(p)
        rot['thigh_r'] = [(X, -9), (Y, 3)]
        rot['calf_r'] = [(X, 8)]
        rot['thigh_l'] = [(X, 5)]
        rot['calf_l'] = [(X, 2)]
        rot['foot_l'] = [(X, -7)]
        p.poser(rot).vetir(sans_jambe='r')
        q = min(v[2] for v in p.R.suivre(p.V[[i for i in p.bod if p.V[i, 2] < .03 and p.V[i, 0] > 0]], 'foot_l'))
        lame(p)
        return p.cape(couleur, bas=.50, uni=uni, graine=3).sac()
    if aide == 'fauteuil':
        obst = fauteuil()
        # bassin posé sur l'assise : la hanche au repos est à z = .948
        dz = .575 - .948
        rot = {'spine_01': [(X, 4)], 'spine_02': [(X, 2)], 'neck_01': [(X, 2)], 'head': [(X, 3), (Z, -10)]}
        poing(rot, 'r')
        poing(rot, 'l')
        ik = {'jambe_r': ((-.115, -.545, .215), (0, -1, .8)), 'jambe_l': ((.115, -.545, .215), (0, -1, .8)),
              'bras_r': ((-.345, -.060, .700), (-.5, 1, .1)), 'bras_l': ((.345, -.060, .700), (.5, 1, .1))}
        monde = {'foot_r': [(X, -4)], 'foot_l': [(X, -4)], 'hand_r': [(Z, 10), (X, 30)], 'hand_l': [(Z, -10), (X, 30)]}
        p.poser(rot, ik, monde, decal=(0, .050, dz)).vetir()
        p.cape(couleur, bas=.52, ouverture=140, uni=uni, terre=(.0, .3), obstacles=obst, graine=2, images=44)
        for o in obst:
            bpy.data.objects.remove(o)
        yb = max(v.co.y for v in p.ca.data.vertices if abs(v.co.x) < .12 and .62 < v.co.z < .95)
        p.sac(by=yb + .004, z0=.735, ech=.86, cordage=True)
        return p
    raise ValueError(aide)


def osmin(baton=True):
    p = Personne()
    rot = pose_debout(p)
    rot['upperarm_r'], rot['lowerarm_r'] = [(Y, -24), (X, 24)], [(X, 58), (Z, -18)]
    p.poser(rot).vetir().cape('ocre', capuche=False, graine=2).chapeau()
    return p.baton()


# ------------------------------------------------------------------ poils et cheveux
def poils(nom, P, m, rayon=.0004):
    """Mèches en courbes : P est un tableau (mèches, points, 3)."""
    n, k = P.shape[:2]
    c = bpy.data.hair_curves.new(nom)
    c.add_curves([k] * n)
    c.attributes['position'].data.foreach_set('vector', P.astype(np.float32).ravel())
    a = c.attributes.new('radius', 'FLOAT', 'POINT')
    a.data.foreach_set('value', np.tile(rayon * np.linspace(1, .25, k), n).astype(np.float32))
    c.materials.append(m)
    o = bpy.data.objects.new(nom, c)
    bpy.context.collection.objects.link(o)
    return o


def semis(P, F, n, r):
    """n points tirés sur des faces (quadrilatères ou triangles), avec leur normale."""
    F = np.asarray(F)
    T = np.vstack([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]) if F.shape[1] == 4 else F
    P = np.asarray(P)
    A, B, C = P[T[:, 0]], P[T[:, 1]], P[T[:, 2]]
    N = np.cross(B - A, C - A)
    ar = np.linalg.norm(N, axis=1)
    i = r.choice(len(T), n, p=ar / ar.sum())
    u = r.random((n, 2))
    u = np.where(u.sum(1, keepdims=True) > 1, 1 - u, u)
    return A[i] + u[:, :1] * (B - A)[i] + u[:, 1:] * (C - A)[i], N[i] / ar[i][:, None]


def cuir_chevelu(p, marge=0.0):
    """faces du crâne, au-dessus d'une ligne qui descend du front vers la nuque"""
    V = p.V
    h0 = p.R.head['head'][2]
    def dedans(f):
        c = V[f].mean(0)
        return (c[2] - h0 - .030) + .95 * (c[1] + .045) > marge and c[2] > h0 - .045 and c[2] > p.R.head['neck_01'][2] + .05
    return [f for f in p.corps if dedans(f)]


def cheveux_courts(p, col=(.055, .034, .020), n=14000, longueur=.017):
    r = np.random.default_rng(3)
    F = cuir_chevelu(p)
    m = mat('cheveux', col, .55, var=.25)
    mesh('calotte', p.Q + p.NQ * .004, F, m, sub=1)
    P, N = semis(p.Q, F, n, r)
    d = N * .42 + np.array([0, .30, -.85]) + r.normal(0, .15, (n, 3))
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    l = longueur * r.uniform(.6, 1.35, n)[:, None]
    t = [0, .35, .7, 1.0]
    return poils('ch', np.stack([P + N * .002 + d * l * q + N * l * .42 * q * (1 - q * .55) + np.array([0, 0, -.25]) * l * q * q for q in t], 1), m, .00075)


def chignon(p, col=(.085, .060, .045), n=5200):
    """Cheveux tirés vers un chignon bas."""
    from mathutils.bvhtree import BVHTree
    r = np.random.default_rng(6)
    F = cuir_chevelu(p, -.005)
    m = mat('cheveux', col, .48, var=.30)
    mesh('calotte', p.Q + p.NQ * .006, F, m, sub=1)
    arbre = BVHTree.FromPolygons([tuple(v) for v in p.Q], p.corps)
    hx, hy, top = p.tete()
    nuque = np.array([hx, hy + .098, top - .150])
    P, N = semis(p.Q, F, n, r)
    k = 9
    L = np.zeros((n, k, 3))
    L[:, 0] = P + N * .003
    ep = r.uniform(.006, .015, n)
    for i in range(n):
        q = Vector(P[i])
        but = Vector(nuque + r.normal(0, .014, 3))
        D = (but - q).length
        for j in range(1, k):
            u = (but - q)
            q = q + u.normalized() * min(u.length, D * 1.18 / (k - 1))
            c, nn, _, _ = arbre.find_nearest(q)
            if c is not None:
                h = (q - c).dot(nn)
                if h < ep[i]:
                    q = c + nn * ep[i]
            L[i, j] = q
    poils('ch', L, m, .0011)
    # chignon : pelote de mèches enroulées
    c0 = nuque + np.array([0, .022, -.002])
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.039, location=tuple(c0))
    o = bpy.context.object
    o.scale = (1.12, .78, .95)
    o.data.materials.append(m)
    M = []
    for i in range(900):
        a0, z0, inc = r.uniform(0, 6.28), r.uniform(-.92, .92), r.normal(0, .35)
        t = np.linspace(0, 1, 9)
        a = a0 + t * r.uniform(1.0, 2.4)
        z = np.clip(z0 + inc * np.sin(a), -.96, .96)
        R = .0405 + r.normal(0, .0012)
        q = np.sqrt(1 - z * z)
        M.append(np.c_[R * q * np.cos(a) * 1.12, R * z * .78 + 0, R * q * np.sin(a) * .95] + c0)
    poils('ch', np.array(M), m, .0011)
    # mèches folles
    fl = []
    for i in range(70):
        q = nuque + np.array([r.normal(0, .035), -.012 + r.normal(0, .008), r.uniform(-.045, .02)])
        d = np.array([r.normal(0, .5), .5, -.5])
        fl.append([q + d * t * .045 + np.array([.01 * math.sin(3 * t + i), 0, -.02 * t * t]) for t in np.linspace(0, 1, 9)])
    poils('ch', np.array(fl), m, .0006)
    lai = mat('laiton', (.35, .22, .09), .34, 1, bump=.25, scale=60, var=.3)
    tube('pique', [tuple(c0 + np.array([-.070, .020, .030])), tuple(c0 + np.array([.066, .018, -.026]))], .0028, lai)


def capuche_baissee(p):
    """Capuche rabattue sur les épaules : un bourrelet de laine autour du cou."""
    zt, yc, xc = p.zt, p.yc, p.os('neck_01')[0]
    U = np.radians(np.linspace(-128, 128, 90))
    prof = np.array([(.086, .030), (.100, .062), (.128, .070), (.160, .046), (.190, .000), (.205, -.052), (.200, -.105), (.180, -.135), (.158, -.120)])
    from scipy.interpolate import splprep, splev
    t, _ = splprep(prof.T, s=0, k=3)
    q = np.array(splev(np.linspace(0, 1, 34), t)).T
    r = np.random.default_rng(2)
    P = np.zeros((34, 90, 3))
    for j, u in enumerate(U):
        k = .5 + .5 * math.cos(u * .95)            # ample derrière, mince devant
        for i in range(34):
            v = i / 33
            rr = .088 + (q[i, 0] - .088) * (.45 + .55 * k)
            zz = q[i, 1] * (.55 + .45 * k) - .012 * (1 - k)
            pli = .007 * math.sin(7 * u + 5 * v) * math.sin(math.pi * v) + .005 * math.sin(13 * u + 2) * v
            P[i, j] = (xc + math.sin(u) * (rr + pli) * 1.14, yc + math.cos(u) * (rr + pli) * .98, zt + zz + pli * .8)
    o = grid('capuche-baissee', P, p.laine)
    solid(o, .006, 1)
    return o


# ------------------------------------------------------------------ Balt, Solenne, le porteur assis
def ruban(pts, larg, m, normales, ep=.004):
    """Bande souple qui suit des points, à plat contre une surface dont on donne les normales."""
    p, n = np.array(pts, float), np.array(normales, float)
    t = np.gradient(p, axis=0)
    t /= np.linalg.norm(t, axis=1, keepdims=True)
    b = np.cross(t, n)
    b /= np.linalg.norm(b, axis=1, keepdims=True)
    o = grid('ruban', np.stack([p + b * larg / 2 * k for k in (-1, -.5, 0, .5, 1)], 0), m)
    x = o.modifiers.new('t', 'SOLIDIFY')
    x.thickness, x.offset = ep, 0
    o.modifiers.new('s', 'SUBSURF').render_levels = 1
    return o


def balt():
    from mathutils.bvhtree import BVHTree
    p = Personne(muscle='maxmuscle', poids='averageweight', melange=(.75, .25))
    rot = pose_debout(p)
    rot['spine_02'] = [(X, 1)]
    rot['head'] = [(X, -4), (Z, 12)]
    rot['thigh_r'], rot['thigh_l'] = [(X, 4), (Y, 2)], [(X, -4), (Y, -4)]
    poing(rot, 'l', .95)
    ik = {'bras_r': ((-.335, -.02, .87), (-.3, 1, 0)), 'bras_l': ((.345, -.03, .875), (.35, 1, 0))}
    p.poser(rot, ik)
    p.vetir(manches=.375, pantalon=(.060, .052, .044), chemise=(.40, .35, .26))
    dp = p.chem.modifiers.new('pli', 'DISPLACE')
    tx = bpy.data.textures.new('pli', 'CLOUDS')
    tx.noise_scale = .11
    dp.texture, dp.strength, dp.mid_level = tx, .030, .35
    pp = p.pant.modifiers.new('pli', 'DISPLACE')
    t2 = bpy.data.textures.new('pli2', 'CLOUDS')
    t2.noise_scale = .085
    pp.texture, pp.strength, pp.mid_level = t2, .050, .18
    # le pantalon reste serré dans la botte, ample au-dessus
    vg = p.pant.vertex_groups.new(name='ample')
    for v in p.pant.data.vertices:
        vg.add([v.index], float(np.clip((v.co.z - .37) / .16, 0, 1)), 'REPLACE')
    pp.vertex_group = 'ample'
    # manches retroussées
    for c in ('r', 'l'):
        e, w = p.os(f'lowerarm_{c}'), p.os(f'hand_{c}')
        d = (w - e) / np.linalg.norm(w - e)
        u = np.cross(d, [0, 1.0, 0])
        u /= np.linalg.norm(u)
        v = np.cross(d, u)
        for q, rr, ep in ((.010, .0545, .0105), (.026, .0535, .010), (.040, .052, .009)):
            tube('revers', [tuple(e + d * (q + .003 * math.sin(3 * t)) + (u * math.cos(t) + v * math.sin(t)) * rr) for t in np.linspace(0, 6.28, 30)], ep, p.lin, True)
    cu = mat('tablier', (.150, .078, .040), .50, bump=.7, scale=36, var=.30)
    cl = mat('sangle', (.060, .032, .018), .55, bump=.5, scale=70, var=.2)
    lai = mat('laiton', (.35, .22, .09), .34, 1, bump=.25, scale=60, var=.3)
    dg = bpy.context.evaluated_depsgraph_get()
    A = BVHTree.FromObject(p.chem, dg)
    B = BVHTree.FromObject(p.pant, dg)

    def dos(x, z, off=.009):
        """point du dos (rayon venu de l'arrière)"""
        best = None
        for t in (A, B):
            c, n, _, d = t.ray_cast(Vector((x, 1.2, z)), Vector((0, -1, 0)))
            if c is not None and (best is None or c.y > best[0].y):
                best = (c, n)
        c, n = best
        return np.array(c + n * off), np.array(n)

    def tour(z, an, off=.012):
        c0 = Vector((0, .015, z))
        d = Vector((math.sin(an), math.cos(an), 0))
        best = None
        for t in (A, B):
            c, n, _, _ = t.ray_cast(c0 + d * 1.0, -d)
            if c is not None and (best is None or (c - c0).length > (best[0] - c0).length) and abs((c - c0).length) < .30:
                best = (c, n)
        if best is None:
            return np.array(c0 + d * .17), np.array(d)
        return np.array(best[0] + d * off), np.array(d)
    # bretelles croisées
    for s1 in (-1, 1):
        q = [dos(s1 * (.115 - .245 * t), 1.455 - .375 * t, .010 + (.004 if s1 > 0 else 0)) for t in np.linspace(0, 1, 26)]
        P = np.array([a for a, _ in q])
        for _ in range(3):
            P[1:-1] = (P[:-2] + 2 * P[1:-1] + P[2:]) / 4
        # passage sur l'épaule
        ep = [(P[0] + np.array([0, -.030 * k, .018 * math.sin(k * 1.2)]), np.array([0, 1 - k * .5, k * .5])) for k in (3, 2, 1)]
        ruban([a for a, _ in ep] + list(P), .040, cu, [b for _, b in ep] + [b for _, b in q], .005)
    x = dos(0, 1.265, .020)[0]
    cyl('boucle', tuple(x), .026, .008, lai, seg=28).rotation_euler = (math.radians(90), 0, 0)
    # tablier : enveloppe l'avant et les côtés, ceinture nouée dans le dos
    an = np.linspace(math.radians(66), math.radians(294), 60)
    G = []
    for z in np.linspace(1.095, .43, 26):
        ev = 1 + .26 * max(0, (1.0 - z)) ** 1.1
        l = []
        for a in an:
            q, d = tour(max(z, .98), a, .026)
            q = np.array([q[0] * ev, q[1] * ev, z]) + d * .012 * math.sin(6 * a) * max(0, 1 - z)
            l.append(q)
        G.append(l)
    G = np.array(G)
    for _ in range(3):
        G[:, 1:-1] = (G[:, :-2] + 2 * G[:, 1:-1] + G[:, 2:]) / 4
    solid(grid('tablier', G, cu), .006, 1)
    c = [tour(1.075, a, .020) for a in np.linspace(0, 6.2832, 70)]
    P = np.array([a for a, _ in c])
    for _ in range(4):
        P = (np.roll(P, 1, 0) + 2 * P + np.roll(P, -1, 0)) / 4
    ruban(np.vstack([P, P[:2]]), .040, cl, [b for _, b in c] + [c[0][1], c[1][1]], .006)
    k = dos(0, 1.075, .030)[0]
    for s1 in (-1, 1):
        tube('noeud', [tuple(k), tuple(k + [s1 * .035, .012, .022]), tuple(k + [s1 * .062, .010, .004]), tuple(k + [s1 * .035, .010, -.012]), tuple(k)], .0075, cl)
        tube('bout', [tuple(k), tuple(k + [s1 * .018, .012, -.050]), tuple(k + [s1 * .030, .010, -.120]), tuple(k + [s1 * .026, .012, -.185])], .0070, cl)
    tube('centre', [tuple(k + [-.012, .010, 0]), tuple(k + [0, .018, .004]), tuple(k + [.012, .010, 0])], .014, cl)
    # maillet dans la main droite
    h = p.main('r')
    bo = mat('manche', (.20, .12, .06), .6, bump=.6, scale=40, var=.3)
    fer = mat('fer', (.10, .10, .10), .45, .9, bump=.4, scale=40, var=.3)
    d = np.array([-.06, -.50, -.86])
    d /= np.linalg.norm(d)
    tube('manche', [tuple(h - d * .10), tuple(h + d * .10), tuple(h + d * .29)], .0140, bo)
    o = cyl('tete', tuple(h + d * .30), .036, .125, fer, seg=8, bev=.006)
    o.rotation_mode = 'QUATERNION'
    o.rotation_quaternion = Vector((.96, 0, -.10)).to_track_quat('Z', 'Y')
    cheveux_courts(p)
    return p


def solenne():
    p = Personne(sexe='female')
    rot = pose_debout(p)
    rot['head'] = [(X, 2), (Z, 14)]
    rot['thigh_r'], rot['calf_r'] = [(X, 2)], [(X, -2)]
    ik = {'bras_r': ((-.455, -.05, 1.095), (-.45, .8, -.5))}
    p.poser(rot, ik, {'hand_r': [(Z, 20), (X, 38)]}).vetir(pantalon=(.05, .055, .065), chemise=(.34, .33, .30))
    p.cape('grisbleu', bas=.075, capuche=False, graine=5, terre=(.02, .42), images=44, ampleur=1.12)
    capuche_baissee(p)
    chignon(p)
    h = (p.os('middle_01_r') + p.os('middle_03_r')) / 2
    lantern((h[0], h[1], h[2] - .012), 1.30)
    return p


def assis(couleur='sarcelle', sac=False):
    """Le porteur assis sur un tronc, penché vers le feu ; le tronc est modélisé dans la scène."""
    p = Personne()
    dz = .515 - .948
    rot = {'spine_01': [(X, 10)], 'spine_02': [(X, 8)], 'spine_03': [(X, 6)], 'neck_01': [(X, -2)], 'head': [(X, 4), (Z, -14)]}
    poing(rot, 'r')
    poing(rot, 'l')
    ik = {'jambe_r': ((-.17, -.46, .078), (-.15, -1, .9)), 'jambe_l': ((.20, -.40, .078), (.15, -1, .9)),
          'bras_r': ((-.12, -.50, .60), (-1, .3, -.3)), 'bras_l': ((.13, -.47, .60), (1, .3, -.3))}
    p.poser(rot, ik, {'foot_r': [(Z, 0)], 'foot_l': [(Z, 0)]}, decal=(0, .02, dz)).vetir()
    m = mat('obs', (.1, .1, .1))
    sol = grid('obs', np.array([[(x, y, .0) for x in np.linspace(-1.6, 1.6, 30)] for y in np.linspace(-1.6, 1.6, 30)]), m)
    tr = cyl('obs', (0, .04, .20), .215, 1.7, m, seg=40, bev=0)
    tr.rotation_euler = (0, math.radians(90), 0)
    p.cape(couleur, bas=.02, ouverture=140, obstacles=[sol, tr], graine=4, images=50, terre=(-.02, .42), ampleur=1.0)
    for o in (sol, tr):
        bpy.data.objects.remove(o)
    return p


def main():
    noms = sys.argv[1:]
    os.makedirs(travail('blend'), exist_ok=True)
    for k in noms or MODELES:
        t = time.time()
        bpy.ops.wm.read_factory_settings(use_empty=True)
        MODELES[k]()
        bpy.ops.wm.save_as_mainfile(filepath=travail(f'blend/{k}.blend'), compress=True)
        print('modèle', k, round(time.time() - t, 1), 's', flush=True)


MODELES = {f'porteur-{a}': (lambda a=a: porteur(a)) for a in ('aucune', 'baton', 'bequilles', 'fauteuil', 'lame')}
MODELES.update({f'gris-{a}': (lambda a=a: porteur(a, 'gris', uni=True)) for a in ('aucune', 'baton', 'bequilles', 'fauteuil', 'lame')})
MODELES.update(osmin=osmin, balt=balt, solenne=solenne, assis=assis)

if __name__ == '__main__':
    main()
