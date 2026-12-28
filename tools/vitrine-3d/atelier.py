"""Du corps posé (corps.py) à une personne habillée dans Blender : tissu simulé sur le geste, chaussures, cheveux, matières.
Aucune texture téléchargée : tout est écrit ici."""
import json, gzip, math
import bpy, bmesh
import numpy as np
from mathutils import Matrix, Vector, Quaternion
from corps import MH, X, Y, Z, unit, rot, vers, part

POSE, FIN = 34, 62  # le corps quitte le repos à l'image 1, tient le geste à l'image POSE, le tissu se pose jusqu'à FIN


# ---------------------------------------------------------------- matières
def nodes(nom):
    m = bpy.data.materials.new(nom); m.use_nodes = True; N = m.node_tree.nodes; return m, N, m.node_tree.links, N["Principled BSDF"]


def bruit(N, L, tc, ech, detail=6, rough=.55, sortie="Object"):
    n = N.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = ech; n.inputs["Detail"].default_value = detail; n.inputs["Roughness"].default_value = rough
    L.new(tc.outputs[sortie], n.inputs["Vector"]); return n.outputs["Fac"]


def relief(N, L, b, h, force, dist):
    q = N.new("ShaderNodeBump"); q.inputs["Strength"].default_value = force; q.inputs["Distance"].default_value = dist
    ancien = b.inputs["Normal"].links
    if ancien: L.new(ancien[0].from_socket, q.inputs["Normal"])
    L.new(h, q.inputs["Height"]); L.new(q.outputs["Normal"], b.inputs["Normal"])


def melange(N, L, fac, a, c):
    m = N.new("ShaderNodeMix"); m.data_type = "RGBA"
    for i, v in ((6, a), (7, c)):
        if isinstance(v, tuple): m.inputs[i].default_value = (*v, 1)
        else: L.new(v, m.inputs[i])
    L.new(fac, m.inputs[0]) if not isinstance(fac, float) else setattr(m.inputs[0], "default_value", fac); return m.outputs[2]


def rampe(N, L, v, a, b, x=0., y=1.):
    r = N.new("ShaderNodeMapRange"); r.inputs[1].default_value = a; r.inputs[2].default_value = b; r.inputs[3].default_value = x; r.inputs[4].default_value = y; L.new(v, r.inputs[0]); return r.outputs[0]


def peau(ton=(.42, .235, .16), nom="peau", sueur=.35, sang=.10):
    """sang : la lumière qui traverse la peau. Trop forte, elle fait rougeoyer les doigts et les oreilles à contre-jour."""
    m, N, L, b = nodes(nom); tc = N.new("ShaderNodeTexCoord"); rouge = tuple(np.array(ton) * (1.06, .80, .74)); brun = tuple(np.array(ton) * (.80, .74, .70))
    c = melange(N, L, rampe(N, L, bruit(N, L, tc, 9), .42, .68, 0, .55), ton, rouge); c = melange(N, L, rampe(N, L, bruit(N, L, tc, 55, 3), .56, .74, 0, .45), c, brun)
    c = melange(N, L, rampe(N, L, bruit(N, L, tc, 240, 4, .7), .36, .70, 0, .40), c, tuple(np.array(ton) * (.70, .62, .58))); c = melange(N, L, rampe(N, L, bruit(N, L, tc, 3.2, 3), .40, .66, 0, .35), c, tuple(np.array(ton) * (1.16, 1.02, .92)))
    L.new(c, b.inputs["Base Color"]); b.inputs["Subsurface Weight"].default_value = sang; b.inputs["Subsurface Radius"].default_value = (.011, .0042, .0022); b.inputs["Subsurface Scale"].default_value = 1
    L.new(rampe(N, L, bruit(N, L, tc, 26, 4), .35, .7, .54 - .22 * sueur, .60), b.inputs["Roughness"]); b.inputs["Specular IOR Level"].default_value = .48; b.inputs["Coat Roughness"].default_value = .22
    # la sueur : un film par plaques, surtout là où l'effort la fait couler (attribut « effort », posé par Personne.modele)
    at = N.new("ShaderNodeAttribute"); at.attribute_name = "effort"; mu = N.new("ShaderNodeMath"); mu.operation = "MULTIPLY"; L.new(at.outputs["Fac"], mu.inputs[0]); L.new(rampe(N, L, bruit(N, L, tc, 34, 6, .7), .40, .62, .15, 1.0 * sueur), mu.inputs[1]); ad = N.new("ShaderNodeMath"); ad.inputs[1].default_value = .10 * sueur; L.new(mu.outputs[0], ad.inputs[0]); L.new(ad.outputs[0], b.inputs["Coat Weight"])
    v = N.new("ShaderNodeTexVoronoi"); v.inputs["Scale"].default_value = 620; L.new(tc.outputs["Object"], v.inputs["Vector"]); relief(N, L, b, v.outputs["Distance"], .40, .0007); relief(N, L, b, bruit(N, L, tc, 90, 5), .20, .0014); return m


def tissu(col, nom="tissu", rough=.72, transl=.25, maille=1100, brillant=0., bandes=None, ourlet=None, motif=None):
    """Maille de sport : fines côtes, un peu de lumière au travers. motif : (couleur, sortie de nœud) laissé aux tenues."""
    m, N, L, b = nodes(nom); tc = N.new("ShaderNodeTexCoord"); uv = "UV"
    c = melange(N, L, rampe(N, L, bruit(N, L, tc, 14, 5), .3, .75, 0, .5), col, tuple(np.array(col) * .80))
    if bandes:
        at = N.new("ShaderNodeAttribute"); at.attribute_name = "bande"; c = melange(N, L, at.outputs["Fac"], c, bandes)
    L.new(c, b.inputs["Base Color"]); b.inputs["Roughness"].default_value = rough; b.inputs["Sheen Weight"].default_value = .22; b.inputs["Sheen Roughness"].default_value = .4; b.inputs["Specular IOR Level"].default_value = .25 + brillant
    w = N.new("ShaderNodeTexVoronoi"); w.inputs["Scale"].default_value = maille; L.new(tc.outputs["Object"], w.inputs["Vector"]); relief(N, L, b, w.outputs["Distance"], .25, .0004); relief(N, L, b, bruit(N, L, tc, 38, 4), .10, .004)
    if transl:
        t = N.new("ShaderNodeBsdfTranslucent"); L.new(c, t.inputs["Color"]); x = N.new("ShaderNodeMixShader"); x.inputs[0].default_value = transl; o = [n for n in N if n.type == "OUTPUT_MATERIAL"][0]; L.new(b.outputs[0], x.inputs[1]); L.new(t.outputs[0], x.inputs[2]); L.new(x.outputs[0], o.inputs["Surface"])
    return m


def matiere(col, nom="matiere", rough=.5, metal=0., grain=None, var=.12, ech=30, coat=0.):
    m, N, L, b = nodes(nom); tc = N.new("ShaderNodeTexCoord"); L.new(melange(N, L, rampe(N, L, bruit(N, L, tc, ech), .3, .7), tuple(np.array(col) * (1 - var)), tuple(np.minimum(1, np.array(col) * (1 + var)))), b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metal; b.inputs["Coat Weight"].default_value = coat
    if grain: relief(N, L, b, bruit(N, L, tc, grain[0], 5), grain[1], grain[2])
    return m


def poil(col, nom="cheveux", rough=.32):
    m = bpy.data.materials.new(nom); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links; N.clear(); h = N.new("ShaderNodeBsdfHairPrincipled"); h.parametrization = "COLOR"; h.inputs["Color"].default_value = (*col, 1); h.inputs["Roughness"].default_value = rough; h.inputs["Radial Roughness"].default_value = .45
    for k, v in (("Random Roughness", .25),):
        if k in h.inputs: h.inputs[k].default_value = v
    o = N.new("ShaderNodeOutputMaterial"); L.new(h.outputs[0], o.inputs[0]); return m


# ---------------------------------------------------------------- outils de maillage
def lie(o):
    bpy.context.scene.collection.objects.link(o); return o


def maille(nom, V, F, mat=None, lisse=True):
    me = bpy.data.meshes.new(nom); me.from_pydata([tuple(map(float, v)) for v in V], [], [list(map(int, f)) for f in F]); me.update(); o = lie(bpy.data.objects.new(nom, me))
    if lisse: me.shade_smooth()
    if mat: me.materials.append(mat)
    return o


def loft(nom, P, mat=None, ferme=True, bouts=False):
    """P : (anneaux, points, 3)."""
    P = np.asarray(P, float); n, m = P.shape[:2]; F = [[i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j] for i in range(n - 1) for j in range(m if ferme else m - 1)]
    if bouts: F += [list(range(m))[::-1], [(n - 1) * m + j for j in range(m)]]
    return maille(nom, P.reshape(-1, 3), F, mat)


def tube(nom, pts, r, mat, cyc=False, res=4, rayons=None):
    c = bpy.data.curves.new(nom, "CURVE"); c.dimensions = "3D"; c.bevel_depth = r; c.bevel_resolution = res; c.resolution_u = 8; s = c.splines.new("BEZIER"); s.bezier_points.add(len(pts) - 1)
    for i, (p, q) in enumerate(zip(s.bezier_points, pts)):
        p.co = tuple(map(float, q)); p.handle_left_type = p.handle_right_type = "AUTO"
        if rayons is not None: p.radius = rayons[i]
    s.use_cyclic_u = cyc; c.use_fill_caps = True; c.materials.append(mat); return lie(bpy.data.objects.new(nom, c))


def fige(o):
    """Applique tous les modificateurs à l'image courante."""
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()), preserve_all_data_layers=True, depsgraph=bpy.context.evaluated_depsgraph_get()); o.modifiers.clear(); o.data = me; o.parent = None; return o


def subdiv(o, n=1):
    s = o.modifiers.new("s", "SUBSURF"); s.levels = 0; s.render_levels = n; return o


# ---------------------------------------------------------------- la personne
class Personne:
    def __init__(s, corps, peau_mat, geste=True):
        s.c = corps; c = corps; sc = bpy.context.scene; sc.frame_start = 1; sc.frame_end = FIN
        ar = bpy.data.armatures.new("os"); s.rig = lie(bpy.data.objects.new("os", ar)); bpy.context.view_layer.objects.active = s.rig; bpy.ops.object.mode_set(mode="EDIT")
        for k in c.os:
            b = ar.edit_bones.new(k); b.head = c.tete[k]; t = c.bout[k]; b.tail = t if np.linalg.norm(t - c.tete[k]) > .004 else c.tete[k] + .01 * Z
            if c.par[k]: b.parent = ar.edit_bones[c.par[k]]
        bpy.ops.object.mode_set(mode="OBJECT")
        for k in c.os:
            pb = s.rig.pose.bones[k]; M0 = np.array(ar.bones[k].matrix_local)[:3, :3]; Rl = (c.L[c.par[k]].T if c.par[k] else np.eye(3)) @ c.L[k]; pb.rotation_mode = "QUATERNION"
            q = Matrix((M0.T @ Rl @ M0).tolist()).to_quaternion(); q.normalize()
            if q.w < 0: q.negate()
            pb.rotation_quaternion = Quaternion((1, 0, 0, 0)); pb.keyframe_insert("rotation_quaternion", frame=1); pb.rotation_quaternion = q; pb.keyframe_insert("rotation_quaternion", frame=POSE)
            if not c.par[k]: pb.location = (0, 0, 0); pb.keyframe_insert("location", frame=1); pb.location = Vector(M0.T @ (c.T[k] - c.tete[k])); pb.keyframe_insert("location", frame=POSE)
        s.peau_mat = peau_mat; s.fini = []; s.tissus = []
        s.corps = s._piece("corps", "body", c.V, peau_mat); s.collants = s._piece("collants", "helper-tights", c.V, None); s.collants.hide_render = True; s.collants.hide_viewport = True

    def _piece(s, nom, groupe, V, mat):
        c = s.c; fi = [i for i, g in enumerate(c.G) if g == groupe]; u = np.array(sorted({v for i in fi for v in c.F[i]})); mp = {a: b for b, a in enumerate(u)}
        o = maille(nom, V[u], [[mp[v] for v in c.F[i]] for i in fi], mat); o["idx"] = [int(x) for x in u]
        uv = o.data.uv_layers.new(name="uv"); k = 0
        for i in fi:
            for t in c.FT[i]: uv.data[k].uv = c.UV[t]; k += 1
        for os_, q in c.poids.items():
            q = [(mp[a], w) for a, w in q if a in mp]
            if not q: continue
            g = o.vertex_groups.new(name=os_)
            for a, w in q: g.add([a], w, "REPLACE")
        mains = {mp[a] for os_, q in c.poids.items() if os_.startswith(("finger", "metacarpal", "toe")) for a, w in q if a in mp and w > .15}; g = o.vertex_groups.new(name="lissable"); g.add([i for i in range(len(u)) if i not in mains], 1, "REPLACE")
        s.arme(o); return o

    def arme(s, o, lisse=True):
        a = o.modifiers.new("os", "ARMATURE"); a.object = s.rig; a.use_deform_preserve_volume = True
        if lisse: q = o.modifiers.new("lisse", "CORRECTIVE_SMOOTH"); q.factor = .5; q.iterations = 6; q.use_only_smooth = False; q.vertex_group = "lissable"
        return o

    # --- vêtements
    def coupe(s, nom, plans, ecart, mat, source="collants", sub=1, garde=None):
        """Un vêtement taillé dans l'enveloppe du corps. plans : (point, normale) ; on garde le côté opposé à la normale. ecart(p, n) : distance à la peau, en mètres, au repos."""
        o = getattr(s, source).copy(); o.data = o.data.copy(); o.name = nom; o.hide_render = o.hide_viewport = False; lie(o); bm = bmesh.new(); bm.from_mesh(o.data)
        for p in plans:
            pt, n = p[:2]; zone = p[2] if len(p) > 2 else None
            geo = [f for f in bm.faces if zone is None or zone(np.array(f.calc_center_median()))]; geo = list({x for f in geo for x in (f, *f.edges, *f.verts)})
            r = bmesh.ops.bisect_plane(bm, geom=geo, plane_co=tuple(pt), plane_no=tuple(unit(n)), clear_outer=False, clear_inner=False, dist=1e-5)
            tue = [f for f in bm.faces if (zone is None or zone(np.array(f.calc_center_median()))) and (np.array(f.calc_center_median()) - pt) @ unit(n) > 1e-6]; bmesh.ops.delete(bm, geom=tue, context="FACES")
        if garde: bmesh.ops.delete(bm, geom=[f for f in bm.faces if not garde(np.array(f.calc_center_median()))], context="FACES")
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS")
        if sub: bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=2 ** sub - 1, use_grid_fill=True, smooth=.0)
        for _ in range(3): bmesh.ops.smooth_vert(bm, verts=[v for v in bm.verts if not v.is_boundary], factor=.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
        bm.normal_update(); q = [(v, np.array(v.co), np.array(v.normal)) for v in bm.verts]
        for v, p, n in q: v.co = tuple(p + n * ecart(p, n))
        bm.to_mesh(o.data); bm.free(); o.data.materials.clear(); o.data.materials.append(mat); o.data.shade_smooth(); o.modifiers.clear(); s.arme(o, lisse=False); return o

    def tombe(s, o, tenu, masse=.16, raideur=12, pli=.12, auto=True, epais=.0011, air=1., q=7, gonfle=0., sub=1, friction=8, serre=0., suivi=0.):
        """Simule un vêtement souple. tenu(p) : de 0 (libre) à 1 (cousu au corps), au repos."""
        g = o.vertex_groups.new(name="tenu"); P = np.array([v.co for v in o.data.vertices])
        for i, p in enumerate(P):
            w = float(np.clip(max(tenu(p), suivi(p) if callable(suivi) else suivi), 0, 1))
            if w > 0: g.add([i], w, "REPLACE")
        m = o.modifiers.new("tissu", "CLOTH"); t = m.settings; t.quality = q; t.mass = masse; t.tension_stiffness = t.compression_stiffness = raideur; t.shear_stiffness = raideur * .35; t.bending_stiffness = pli; t.tension_damping = t.compression_damping = 6; t.shear_damping = 4; t.air_damping = air; t.vertex_group_mass = "tenu"; t.pin_stiffness = 6; t.shrink_min = serre
        if gonfle: t.use_pressure = True; t.uniform_pressure_force = gonfle
        k = m.collision_settings; k.distance_min = .003; k.collision_quality = 3; k.use_self_collision = auto; k.self_distance_min = .0025; m.point_cache.frame_start = 1; m.point_cache.frame_end = FIN
        s.tissus.append((o, epais, sub)); s.frott = friction; return o

    def moule(s, o, epais=.0012, sub=2):
        """Un vêtement près du corps : il suit la peau, sans simulation."""
        q = o.modifiers.new("lisse", "CORRECTIVE_SMOOTH"); q.factor = .5; q.iterations = 8; q.use_only_smooth = False; s.fini.append((o, epais, sub)); return o

    def simule(s, vent=None, sol=None):
        col = s.corps.copy(); col.data = s.corps.data.copy(); col.name = "choc"; lie(col); col.hide_render = True; c = col.modifiers.new("choc", "COLLISION"); col.collision.thickness_outer = .004; col.collision.cloth_friction = getattr(s, "frott", 8); col.collision.damping = .4
        if vent:
            d, f, b = vent; bpy.ops.object.effector_add(type="WIND", location=(0, 0, 1)); w = bpy.context.object; w.rotation_euler = Vector(d).to_track_quat("Z", "Y").to_euler(); w.field.strength = f; w.field.noise = b; w.field.flow = .4; s.vent = w
        sc = bpy.context.scene
        for f in range(1, FIN + 1): sc.frame_set(f)
        bpy.data.objects.remove(col); s.corps_fige()
        for o, e, sub in s.tissus + s.fini:
            fige(o)
            if o in [t[0] for t in s.tissus]:
                bm = bmesh.new(); bm.from_mesh(o.data)
                for _ in range(2): bmesh.ops.smooth_vert(bm, verts=[v for v in bm.verts if not v.is_boundary], factor=.35, use_axis_x=True, use_axis_y=True, use_axis_z=True)
                bm.to_mesh(o.data); bm.free()
            t = o.modifiers.new("ep", "SOLIDIFY"); t.thickness = e; t.offset = 1; t.use_rim = True; subdiv(o, sub)
        if vent: bpy.data.objects.remove(s.vent)
        bpy.data.objects.remove(s.collants)

    def dessus(s, haut, bas, jeu=.006, lisse=6):
        """Le vêtement « haut » passe par-dessus « bas » : ce qui s'enfonce ressort, puis se lisse."""
        from mathutils.bvhtree import BVHTree
        t = BVHTree.FromObject(bas, bpy.context.evaluated_depsgraph_get()) if False else BVHTree.FromPolygons([v.co for v in bas.data.vertices], [p.vertices for p in bas.data.polygons]); bm = bmesh.new(); bm.from_mesh(haut.data)
        for tour in range(lisse):
            for v in bm.verts:
                p, n, i, d = t.find_nearest(v.co, .05)
                if p is None: continue
                k = (v.co - p).dot(n)
                if k < jeu and (v.co - p).length < .045: v.co += n * (jeu - k)
            if tour < lisse - 1: bmesh.ops.smooth_vert(bm, verts=bm.verts[:], factor=.25, use_axis_x=True, use_axis_y=True, use_axis_z=True)
        bm.to_mesh(haut.data); bm.free()

    def glisse(s, bas, haut, marge=.022):
        """Ce que le vêtement du haut couvre disparaît : ni la taille du short ni sa couture ne percent le maillot."""
        n = len(haut.data.vertices); k = np.zeros(n); E = {}
        for p in haut.data.polygons:
            for e in p.edge_keys: E[e] = E.get(e, 0) + 1
        bord = np.array(sorted({i for e, q in E.items() if q == 1 for i in e})); V = np.array([v.co for v in haut.data.vertices])[bord]; V = V[V[:, 2] < V[:, 2].min() + .14]; c = V[:, :2].mean(0); a = np.arctan2(V[:, 1] - c[1], V[:, 0] - c[0])
        for o in [bas] + [o for o in bpy.data.objects if o.name.startswith(bas.name + "-ourlet") and o.type == "MESH"]:
            bm = bmesh.new(); bm.from_mesh(o.data); D = []
            for v in bm.verts:
                da = np.abs((a - math.atan2(v.co.y - c[1], v.co.x - c[0]) + np.pi) % (2 * np.pi) - np.pi)
                if v.co.z > V[da < max(.10, da.min() + .02), 2].max() + marge: D.append(v)
            bmesh.ops.delete(bm, geom=D, context="VERTS"); bm.to_mesh(o.data); bm.free()

    def repasse(s, o, n=10):
        """Un bord cousu ne se déchiquette pas : il se lisse le long de lui-même."""
        bm = bmesh.new(); bm.from_mesh(o.data); B = [v for v in bm.verts if v.is_boundary]
        for _ in range(n):
            q = {v: sum((e.other_vert(v).co for e in v.link_edges if e.is_boundary), Vector()) / max(1, sum(e.is_boundary for e in v.link_edges)) for v in B}
            for v, c in q.items(): v.co = v.co.lerp(c, .5)
            bmesh.ops.smooth_vert(bm, verts=[v for v in bm.verts if not v.is_boundary and any(e.other_vert(v).is_boundary for e in v.link_edges)], factor=.4, use_axis_x=True, use_axis_y=True, use_axis_z=True)
        bm.to_mesh(o.data); bm.free()

    def ourlet(s, o, r=.0011, mat=None):
        """Un bord cousu : un fin bourrelet le long des bords libres."""
        bm = bmesh.new(); bm.from_mesh(o.data); E = {e for e in bm.edges if e.is_boundary}; n = 0
        while E:
            e = E.pop(); ch = [e.verts[0], e.verts[1]]
            while True:
                f = next((x for x in ch[-1].link_edges if x in E), None)
                if not f: break
                E.discard(f); ch.append(f.other_vert(ch[-1]))
            if len(ch) > 12: tube(o.name + "-ourlet", [v.co for v in (ch[:-1] if ch[0] == ch[-1] else ch)], r, mat or o.data.materials[0], cyc=ch[0] == ch[-1], res=2); n += 1
        bm.free(); return n

    def corps_fige(s):
        fige(s.corps); s.corps.data.shade_smooth(); subdiv(s.corps, 2); s.pose = np.array([v.co for v in s.corps.data.vertices]); s.de = {int(a): b for b, a in enumerate(s.corps["idx"])}

    def modele(s):
        """Ce que l'effort dessine : tendon d'Achille, creux du genou, et où la peau brille."""
        c = s.c; V = c.V[np.array(s.corps["idx"])]; me = s.corps.data; P = np.array([v.co for v in me.vertices]); N = np.array([v.normal for v in me.vertices]); d = np.zeros(len(V)); e = np.zeros(len(V)); g = lambda x, m, w: np.exp(-((x - m) / w) ** 2)
        for k, sg in (("L", 1), ("R", -1)):
            ch, ge, ep = c.tete[f"foot.{k}"], c.tete[f"lowerleg01.{k}"], c.tete[f"upperarm01.{k}"]; cote = V[:, 0] * sg > 0; x = np.abs(V[:, 0] - ch[0]); ar = np.clip((V[:, 1] - ch[1] - .004) / .012, 0, 1) * cote; h = g(V[:, 2], ch[2] + .070, .042); d += ar * h * (.0022 * g(x, 0, .007) - .0050 * g(x, .018, .009))
            x = np.abs(V[:, 0] - ge[0]); ar = np.clip((V[:, 1] - ge[1] - .010) / .015, 0, 1) * cote; h = g(V[:, 2], ge[2], .040); d += ar * h * (.0035 * g(x, .034, .010) - .0060 * g(x, 0, .017)); mo = ge[2] - (ge[2] - ch[2]) * .30; d += .0025 * np.clip((V[:, 1] - ge[1]) / .02, 0, 1) * cote * g(V[:, 2], mo, .05) * (g(x, .026, .014) - .8 * g(x, 0, .007))
            e = np.maximum(e, cote * np.maximum.reduce([g(np.linalg.norm(V - ep, axis=1), .03, .075), g(V[:, 2], mo, .10) * (V[:, 2] < ge[2]) * .9, .55 * g(V[:, 2], (ge[2] + c.tete[f"upperleg01.{k}"][2]) / 2, .13)]))
        e = np.maximum(e, .8 * g(V[:, 2], c.tete["neck01"][2] + .02, .05) * (np.abs(V[:, 0]) < .08)); me.vertices.foreach_set("co", (P + N * d[:, None]).ravel()); a = me.attributes.new("effort", "FLOAT", "POINT"); a.data.foreach_set("value", e.astype(np.float32)); me.update()

    def cache(s, garde):
        """Retire la peau couverte (et le pied dans la chaussure), pour qu'elle ne traverse jamais le tissu. garde(p au repos) : la peau reste."""
        V = s.c.V[np.array(s.corps["idx"])]; bm = bmesh.new(); bm.from_mesh(s.corps.data); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[f for f in bm.faces if not any(garde(V[v.index]) for v in f.verts)], context="FACES"); bm.to_mesh(s.corps.data); bm.free()

    def rigide(s, o, os_):
        """Attache un objet modelé au repos à un os, dans la posture finale."""
        M = np.eye(4); M[:3, :3] = s.c.L[os_]; M[:3, 3] = s.c.T[os_] - s.c.L[os_] @ s.c.tete[os_]; o.matrix_world = Matrix(M.tolist()) @ o.matrix_world; return o

    # --- yeux
    def yeux(s, iris=(.10, .055, .03), vers=None, blanc=(.50, .455, .42)):
        """vers : le point que la personne regarde ; l'œil tourne de 24 degrés au plus, la tête fait le reste."""
        for c in "lr":
            i = s.c.grp[f"helper-{c}-eye"]; V = s.c.V[i]; ctr = (V.max(0) + V.min(0)) / 2; r = np.ptp(V, axis=0).max() / 2 * .985; m, N, L, b = nodes("oeil"); tc = N.new("ShaderNodeTexCoord"); sp = N.new("ShaderNodeSeparateXYZ"); L.new(tc.outputs["Object"], sp.inputs[0])
            ir = rampe(N, L, sp.outputs[1], -.905, -.885); pu = rampe(N, L, sp.outputs[1], -.985, -.975); c2 = melange(N, L, ir, iris, blanc); L.new(melange(N, L, pu, (.004, .004, .004), c2), b.inputs["Base Color"]); b.inputs["Roughness"].default_value = .08; b.inputs["Coat Weight"].default_value = 1
            bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=24, radius=1); o = bpy.context.object; o.scale = (r,) * 3; o.location = ctr
            if vers is not None:
                d = unit(s.c.L["head"].T @ (np.array(vers) - s.c.point("head", ctr))); a = math.acos(np.clip(-d[1], -1, 1)); f = min(1, math.radians(24) / max(a, 1e-6)); d = unit(np.array([0, -1, 0]) * math.sin((1 - f) * a) + d * math.sin(f * a)) if a > 1e-3 else d; o.rotation_mode = "QUATERNION"; o.rotation_quaternion = Vector(d).to_track_quat("-Y", "Z")
            o.data.materials.append(m); o.data.shade_smooth(); bpy.context.view_layer.update(); s.rigide(o, "head")

    # --- chaussures
    def chaussure(s, c, dessus, semelle, lacet=None, h=(.030, .022), marge=.005, tige=.078, langue=.018, bout=.012, bas=None, nom="chaussure", gomme=None, renfort=None, plate=False):
        """Une chaussure lissée autour du pied réel : tranches convexes, col ouvert, semelle à bascule (ou plate), lacets. h : épaisseur au talon et à l'avant."""
        co = s.c; sg = 1 if c == "L" else -1; B = co.grp["body"]; P = co.V[B]; P = P[(P[:, 0] * sg > 0) & (P[:, 2] < .16)]; pied = P[P[:, 2] < .10]; y0, y1 = pied[:, 1].max(), pied[:, 1].min(); chev = co.tete[f"foot.{c}"]
        from scipy.spatial import ConvexHull
        n, m = 34, 40; S = []; t = np.linspace(0, 1, n); ys = y0 + marge + (y1 - bout - y0 - marge) * (t + .035 * np.sin(2 * np.pi * t) * -1); th = np.linspace(-np.pi, np.pi, m, endpoint=False)
        def tranche(y):
            y = np.clip(y, y1 + .006, y0 - .004); q = P[(np.abs(P[:, 1] - y) < .0075)]
            col = tige + .020 * np.clip((y - chev[1] - .02) / .04, 0, 1) + .016 * np.clip((chev[1] - .012 - y) / .04, 0, 1); q = q[q[:, 2] < max(col, .02)]; return np.r_[q[:, [0, 2]]], col
        for y in ys:
            q, col = tranche(y); q = np.r_[q, [[q[:, 0].mean(), 0]]]; cx, cz = (q[:, 0].max() + q[:, 0].min()) / 2, .030; hz = q[:, 1].max(); hu = ConvexHull(q); H = q[hu.vertices]; o0 = np.array([cx, min(cz, hz * .5)])
            k = (y - y1) / .045; av = math.sqrt(max(0, 1 - (1 - np.clip((y - (y1 - bout)) / (.034 + bout), 0, 1)) ** 2)); ar = math.sqrt(max(0, 1 - (1 - np.clip((y0 + marge - y) / .026, 0, 1)) ** 2)); f = max(.05, av * max(.35, ar)); lz = []
            for a in th:
                d = np.array([math.sin(a), math.cos(a)]); r = np.max((H - (cx, min(cz, hz * .5))) @ d) + marge; r = r if not plate else np.min([-(e_[:2] @ o0 + e_[2]) / (e_[:2] @ d) for e_ in hu.equations if e_[:2] @ d > 1e-3]) + marge; lz.append(r)
            lz = np.array(lz); pt = np.array([[cx + math.sin(a) * r * f, y, max(min(cz, hz * .5) + math.cos(a) * r * (f if y < chev[1] else max(f, .8)), -.001)] for a, r in zip(th, lz)]); pt[:, 2] = np.minimum(pt[:, 2], col + marge)
            if renfort and f > .06:                                      # le bout est bombé, jamais fendu : la tranche est son enveloppe convexe
                e2 = ConvexHull(pt[:, [0, 2]] + np.random.default_rng(0).normal(0, 1e-6, (m, 2))).equations; o2 = np.array([cx, (pt[:, 2].max() + pt[:, 2].min()) / 2]); D2 = np.c_[np.sin(th), np.cos(th)]; q2 = D2 @ e2[:, :2].T; r2 = np.where(q2 > 1e-6, -(e2[:, :2] @ o2 + e2[:, 2])[None] / np.maximum(q2, 1e-6), 9).min(1); pt[:, 0], pt[:, 2] = o2[0] + D2[:, 0] * r2, o2[1] + D2[:, 1] * r2
            S.append(pt)
        S = np.array(S); S[1:-1] = (S[:-2] + 2 * S[1:-1] + S[2:]) / 4; S[2:-2] = (S[1:-3] + 2 * S[2:-2] + S[3:-1]) / 4; S[2:-2] = (S[1:-3] + 2 * S[2:-2] + S[3:-1]) / 4; S = (np.roll(S, 1, 1) + 2 * S + np.roll(S, -1, 1)) / 4
        zz, uu = S[:, :, 2], (y0 - S[:, :, 1]) / (y0 - y1)
        if renfort: S[:, :, 1] += np.clip(1 - uu / .22, 0, 1) * (.0065 * np.exp(-((zz - .036) / .015) ** 2) - .0050 * np.exp(-((zz - .064) / .013) ** 2))  # le talon galbé : plein en bas, serré sous la cheville
        o = loft(nom, S, dessus, bouts=True); bm = bmesh.new(); bm.from_mesh(o.data); bm.normal_update(); yo = chev[1] - .030
        ouv = [f for f in bm.faces if f.normal.z > .75 and f.calc_center_median().y > yo and f.calc_center_median().z > tige - .012 and f.calc_center_median().y < y0 - .004]; bmesh.ops.delete(bm, geom=ouv, context="FACES"); bm.to_mesh(o.data); bm.free(); o.data.shade_smooth()
        e = o.modifiers.new("ep", "SOLIDIFY"); e.thickness = .0035; e.offset = -1; subdiv(o, 2); R = [o]
        if renfort:
            # l'empeigne en deux matières : pare-pierres, contrefort, œillets et brides, cousus par-dessus la maille
            for q in o.modifiers: q.show_viewport = True
            o.modifiers["s"].levels = 3; bpy.context.view_layer.update(); fige(o); me = o.data; me.materials.append(renfort); Q = np.array([v.co for v in me.vertices]); Nq = np.array([v.normal for v in me.vertices]); u = (y0 - Q[:, 1]) / (y0 - y1); z = Q[:, 2]; ax = np.interp(Q[:, 1], ys[::-1], ((S[:, :, 0].max(1) + S[:, :, 0].min(1)) / 2)[::-1]); hx = np.interp(Q[:, 1], ys[::-1], S[:, :, 2].max(1)[::-1]); x = np.abs(Q[:, 0] - ax); uo = (y0 - yo) / (y0 - y1); K = lambda v, l: np.clip(v / l + .5, 0, 1); l = .0022
            M = np.maximum.reduce([K(u - .845 - .9 * np.clip(z - .012, 0, .05), .012) * K(.050 - z, l), K(.215 - u - .8 * (z - .02), .012) * K(z - .004, l), K(.012 - z, .003), K(x - .0135, l) * K(.0245 - x, l) * K(z - hx + .020, .003) * K(u - uo + .06, .01) * K(uo + .29 - u, .01), *[K(.017 - np.abs((u - a_) * .24 + (z - .012) * p_), l) * K(z - .008, l) * K(x - .014, l) for a_, p_ in ((.40, -.42), (.60, .30))]])
            me.vertices.foreach_set("co", (Q + Nq * (.0013 * M)[:, None]).ravel()); mi = np.array([M[list(p.vertices)].mean() > .5 for p in me.polygons]); me.polygons.foreach_set("material_index", mi.astype(np.int32)); me.shade_smooth(); me.update()
            # la languette, le long du cou-de-pied
            G = []; za = np.interp(yo - .040, ys[::-1], S[:, :, 2].max(1)[::-1])
            for v in np.linspace(0, 1, 9):
                if v < .5: yy_ = yo - .040 + .036 * v * 2; zc = np.interp(yy_, ys[::-1], S[:, :, 2].max(1)[::-1]) + .001; ligne = [(q_ * .017, yy_, zc - 9 * (q_ * .017) ** 2) for q_ in np.linspace(-1, 1, 9)]
                else:
                    zc = za0 + (tige + .030 - za0) * (v - .5) * 2; j = P[(np.abs(P[:, 2] - zc) < .008)]; jx = (j[:, 0].max() + j[:, 0].min()) / 2; yf = j[np.abs(j[:, 0] - jx) < .012][:, 1].min() - .0065; ligne = [(q_ * .019, yf + 10 * (q_ * .019) ** 2, zc) for q_ in np.linspace(-1, 1, 9)]
                za0 = zc if v < .5 else za0; cxx = np.interp(ligne[4][1], ys[::-1], ((S[:, :, 0].max(1) + S[:, :, 0].min(1)) / 2)[::-1]); G.append([(cxx + a_, b_, c_) for a_, b_, c_ in ligne])
            G = np.array(G); G[1:-1] = (G[:-2] + 2 * G[1:-1] + G[2:]) / 4; la = loft(nom + "-languette", G, dessus, ferme=False); e = la.modifiers.new("ep", "SOLIDIFY"); e.thickness = .0045; subdiv(la, 2); R.append(la)
        # semelle : l'empreinte agrandie, relevée à la pointe, biseautée au talon
        g = S[:, :, 0]; xa, xb = [np.array([S[i][S[i][:, 2] < .032][:, 0].__getattribute__(f)() for i in range(n)]) for f in ("min", "max")]; yy = ys; k = np.linspace(0, 1, 70); Yk = np.interp(k, np.linspace(0, 1, n), yy); A = np.interp(k, np.linspace(0, 1, n), xa); Bx = np.interp(k, np.linspace(0, 1, n), xb)
        L_ = abs(yy[-1] - yy[0]); u = (yy[0] - Yk) / L_; prof = []
        for dz, dx in ((1.0, .0005), (.86, .0035), (.55, .0048), (.25, .0030), (.06, .0020), (0, -.003)):
            ta = h[0] + (h[1] - h[0]) * np.clip(u / .75, 0, 1); leve = (.012 if renfort else .016) * np.clip((u - .68) / .32, 0, 1) ** 1.8 + (.017 if renfort else .010) * np.clip((.19 - u) / .19, 0, 1) ** 1.6; leve = leve * (.35 if plate else 1); haut = .010 + .004 * np.cos(u * 6) * (u < .6) + .003 * np.clip((u - .8) / .2, 0, 1); zb = -ta + leve; z = zb + (haut - zb) * dz; ell = np.sqrt(np.clip(1 - (1 - np.clip(np.minimum(u, 1 - u) / .05, 0, 1)) ** 2, .0, 1)); cx = (A + Bx) / 2; w = (Bx - A) / 2
            w2 = np.maximum((w + dx + (.0035 * (1 - dz) - .0050 * np.exp(-((u - .42) / .13) ** 2) * (1 - dz) if renfort and not plate else 0)) * np.maximum(ell, .12), .003); y2 = Yk + np.where(u > .5, -1, 1) * dx * (np.abs(u - .5) > .4); prof.append(np.r_[np.c_[cx + w2, y2, z], np.c_[cx - w2, y2, z][::-1]])
        so = loft(nom + "-semelle", np.array(prof), semelle, bouts=True); subdiv(so, 2); R.append(so)
        if gomme:
            pr = np.array([prof[-2] + [0, 0, .0006], prof[-2] + [0, 0, -.0015], prof[-1] + [0, 0, -.0022]]); go = loft(nom + "-gomme", pr, gomme, bouts=True); R.append(go)
        if lacet:
            for i in range(7 if renfort else 6):
                f = i / (6 if renfort else 5); y = yo - .004 - .052 * f; q = S[np.argmin(np.abs(ys - y))]; top = q[:, 2].max(); cx = (q[:, 0].max() + q[:, 0].min()) / 2; w = .017 - .003 * f; arc = [(cx + a * w, y + .004 * (a * (1 if i % 2 else -1)), np.interp(cx + a * w, *(lambda z: (z[np.argsort(z[:, 0])][:, 0], z[np.argsort(z[:, 0])][:, 2]))(q[q[:, 2] > top - .02])) + (.0088 if plate else .0032 if renfort else .0008)) for a in np.linspace(-1, 1, 7)]; R.append(tube("lacet", arc, .0021 if renfort else .0017, lacet))
            if renfort:  # le nœud : deux boucles et deux brins qui retombent
                q = S[np.argmin(np.abs(ys - yo - .001))]; cx = (q[:, 0].max() + q[:, 0].min()) / 2; o3 = np.array([cx, yo - .004, q[:, 2].max() + (.0115 if plate else .0065)])
                for g_ in (1, -1):
                    R.append(tube("lacet", [o3 + np.array(v_) * [g_, 1, 1] for v_ in ((0, 0, 0), (.012, -.004, .006), (.026, -.007, .001), (.028, -.002, -.007), (.014, .001, -.003), (0, 0, .001))], .0017, lacet)); R.append(tube("lacet", [o3 + np.array(v_) * [g_, 1, 1] for v_ in ((0, 0, 0), (.010, -.010, .002), (.019, -.020, -.008), (.024, -.024, -.019))], .0016, lacet))
                R.append(tube("lacet", [o3 + [-.004, 0, .001], o3 + [0, -.001, .003], o3 + [.004, 0, .001]], .0030, lacet))
        # suit le pied, plie aux orteils
        yb = co.tete[f"toe2-1.{c}"][1]
        for q in R:
            if q.type == "CURVE": me = bpy.data.meshes.new_from_object(q.evaluated_get(bpy.context.evaluated_depsgraph_get())); q2 = bpy.data.objects.new(q.name, me); bpy.data.objects.remove(q); q = lie(q2)
            for v in q.data.vertices:
                p = np.array(v.co); w = np.clip((yb + .012 - p[1]) / .03, 0, 1); a = co.T[f"foot.{c}"] + co.L[f"foot.{c}"] @ (p - co.tete[f"foot.{c}"]); b = co.T[f"toe2-1.{c}"] + co.L[f"toe2-1.{c}"] @ (p - co.tete[f"toe2-1.{c}"]); v.co = tuple(a * (1 - w) + b * w)
            q.data.update()
        return R

    # --- cheveux
    def implante(s, P, recul=0.):
        """De 0 (peau) à 1 (cheveux) : le front reste dégagé, les tempes rentrent, une patte descend devant l'oreille."""
        V = s.c.V; oe = V[s.c.grp["helper-l-eye"]]; ze = oe[:, 2].mean(); yf = oe[:, 1].min(); P = np.atleast_2d(P); u = np.clip((P[:, 1] - yf) / .098, 0, 1); ax = np.abs(P[:, 0])
        ligne = ze + .058 + recul + .006 * np.clip((ax - .025) / .02, 0, 1) - .085 * np.clip((u - .46) / .36, 0, 1) - .2 * (u > .97); return np.clip((P[:, 2] - ligne) / .007 + .5, 0, 1)

    def sourcils(s, mat, n=420, graine=5, epais=.0042):
        """Des sourcils poil par poil, posés sur l'arcade."""
        from scipy.spatial import cKDTree
        V, N = s.c.V, s.c.N; B = s.c.grp["body"]; t = cKDTree(V[B]); r = np.random.default_rng(graine)
        for c, sg in (("l", 1), ("r", -1)):
            e = V[s.c.grp[f"helper-{c}-eye"]]; m = e.mean(0); C = np.zeros((n, 6, 3)); u = r.random(n) ** .9; x = abs(m[0]) - .019 + .044 * u; z = m[2] + .0180 + .0032 * np.sin(np.clip(u / .66, 0, 1) * np.pi / 2) - .0050 * np.clip((u - .62) / .38, 0, 1) ** 1.3 + r.normal(0, 1, n) * epais * .42 * (1 - .75 * u)
            for i in range(n):
                q = np.array([sg * x[i], e[:, 1].min() - .004, z[i]]); d, k = t.query(q, k=6); w = 1 / (d + 1e-4) ** 2; w /= w.sum(); p = (V[B][k] * w[:, None]).sum(0); nn = unit((N[B][k] * w[:, None]).sum(0)); p = q + nn * ((p - q) @ nn); dr = unit([sg * (.55 + .5 * u[i]), 0, .75 - 1.25 * u[i]]); dr = unit(dr - (dr @ nn) * nn); L = .0075 * r.uniform(.7, 1.2)
                for j in range(6): v = j / 5; C[i, j] = p + dr * L * v + nn * (.0003 + .0011 * math.sin(v * 2.6))
            s.meches("sourcils", C, mat, r0=.0001, r1=.00004)

    def cuir(s, n, graine=1, zone=None):
        """n racines tirées au hasard sur le cuir chevelu, au repos : places et normales."""
        Q = [s.c.F[int(k)] for k in json.load(gzip.open(MH + "uv_layers/scalp_solid.json.gz"))]; V, N = s.c.V, s.c.N  # clés : numéros de faces du corps
        T = [t for f in Q for t in ([f[:3], [f[0], f[2], f[3]]] if len(f) > 3 else [f])]
        T = np.array(T); a, b, c = V[T[:, 0]], V[T[:, 1]], V[T[:, 2]]; ar = np.linalg.norm(np.cross(b - a, c - a), axis=1); r = np.random.default_rng(graine); i = r.choice(len(T), n, p=ar / ar.sum()); u, v = r.random(n), r.random(n); k = u + v > 1; u[k], v[k] = 1 - u[k], 1 - v[k]; w = np.c_[1 - u - v, u, v][:, :, None]
        P = (V[T[i]] * w).sum(1); M = (N[T[i]] * w).sum(1); M /= np.linalg.norm(M, axis=1, keepdims=True)
        if zone is None: zone = lambda p: s.implante(p)[0]
        k = np.array([zone(p) for p in P]) > r.random(n); P, M = P[k], M[k]
        return P, M, r

    def meches(s, nom, C, mat, r0=.00004, r1=.000012, suit="head"):
        """C : (mèches, points, 3)."""
        n, m = C.shape[:2]; h = bpy.data.hair_curves.new(nom); h.add_curves([m] * n)
        if suit: C = s.c.T[suit] + (C - s.c.tete[suit]) @ s.c.L[suit].T
        h.attributes["position"].data.foreach_set("vector", C.astype(np.float32).ravel()) if "position" in h.attributes else h.points.foreach_set("position", C.astype(np.float32).ravel())
        a = h.attributes.get("radius") or h.attributes.new("radius", "FLOAT", "POINT"); a.data.foreach_set("value", np.tile(np.linspace(r0, r1, m), n).astype(np.float32)); h.materials.append(mat); return lie(bpy.data.objects.new(nom, h))

    def teinte(s, col, force=.93, recul=0.):
        """Le cuir chevelu prend la couleur des racines : sans cela on voit la peau entre les mèches."""
        ids = {v for k in json.load(gzip.open(MH + "uv_layers/scalp_solid.json.gz")) for v in s.c.F[int(k)]}; me = s.corps.data; idx = [s.corps["idx"][i] for i in range(len(s.corps["idx"]))]; V = s.c.V
        from scipy.spatial import cKDTree
        t = cKDTree(s.pose if hasattr(s, "pose") else V[idx]); _, j = t.query(np.array([v.co for v in me.vertices])); a = me.attributes.new("cuir", "FLOAT", "POINT"); a.data.foreach_set("value", (np.array([1. if idx[q] in ids else 0. for q in j]) * s.implante(V[np.array(idx)[j]] + [0, 0, .004], recul)).astype(np.float32))
        N, L = s.peau_mat.node_tree.nodes, s.peau_mat.node_tree.links; b = N["Principled BSDF"]; src = b.inputs["Base Color"].links[0].from_socket; at = N.new("ShaderNodeAttribute"); at.attribute_name = "cuir"; tc = N.new("ShaderNodeTexCoord"); k = N.new("ShaderNodeMath"); k.operation = "MULTIPLY"; k.inputs[1].default_value = force; L.new(rampe(N, L, at.outputs["Fac"], .35, .95), k.inputs[0]); L.new(melange(N, L, k.outputs[0], src, col), b.inputs["Base Color"])

    def points(s): bpy.context.scene["points"] = json.dumps({k: list(map(float, s.c.T[k])) for k in s.c.os})
