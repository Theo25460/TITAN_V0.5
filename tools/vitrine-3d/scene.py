"""La scène d'accueil : l'aube, une crête, une coureuse, un grimpeur, et derrière eux l'année d'exemple en montagnes.
scene.py dossier_des_modeles sortie.png large|haut [largeur] [échantillons]"""
import sys, math, os
import numpy as np, bpy
from atelier import *; from lumiere import *; from grimpeur import bruit2; from annee import MINUTES, AVANT, RECENT


def fait_venir(blend, sans=()):
    """Amène un modèle entier et l'accroche à un repère, pour le placer d'un geste."""
    with bpy.data.libraries.load(blend) as (a, b): b.objects = list(a.objects)
    e = lie(bpy.data.objects.new("repere", None)); R = []
    for o in b.objects:
        if o is None or o.name.split(".")[0] in sans or o.type == "ARMATURE" or o.hide_render: continue
        lie(o); m = o.matrix_world.copy(); o.parent = e; o.matrix_parent_inverse.identity(); o.matrix_basis = o.matrix_basis; R.append(o)
    return e, R


def bas_de(R):
    bpy.context.view_layer.update(); g = bpy.context.evaluated_depsgraph_get(); return min((o.matrix_world @ v.co).z for o in R if o.type == "MESH" for v in o.data.vertices)


def crete_bruit(x, y, n=6, ech=1., g=0):
    s = 0; a = 1; t = 0
    for k in range(n): v = 1 - np.abs(2 * bruit2(x * ech * 2 ** k + 13.7 * k, y * ech * 2 ** k + 5.1 * k, g + k) - 1); s = s + a * v * v; t += a; a *= .5
    return s / t


def chaine(minutes, large, prof, y0, base, haut, couleur, brume, pas=.13, graine=7, maxi=None, fond=-2.2):
    """Un sommet par semaine. La hauteur de chaque sommet au-dessus du pied est proportionnelle aux minutes."""
    n = len(minutes); d = large / n; X_, Y_ = np.meshgrid(np.arange(-large / 2 - 6, large / 2 + 6, pas), np.arange(0, prof, pas * 1.3)); H = np.zeros_like(X_) - 99; r = np.random.default_rng(graine); wx = (bruit2(X_ * .5, Y_ * .5, 1) - .5) * 1.5; wy = (bruit2(X_ * .5 + 9, Y_ * .5, 2) - .5) * 1.5
    for i, m in enumerate(minutes):
        # chaque montagne a son caractère : aiguille, corne penchée, épaule, double cime, dôme. Seule sa hauteur dit les minutes.
        x, y = -large / 2 + (i + .5) * d, prof * .42 + r.uniform(-4.5, 4.5); h = haut * m / (maxi or max(minutes)); u, v = X_ + wx - x, Y_ + wy - y; a = np.arctan2(v, u); t0 = r.uniform(0, 6.28); c = r.integers(0, 5); sens = r.choice([-1, 1])
        raide = (3.7, 2.7, 2.5, 2.9, 2.2)[c] * r.uniform(.85, 1.15); expo = (.82, .94, .98, .92, 1.12)[c]; ar = .5 + .5 * np.cos(a * (3, 3, 4, 2, 5)[c] + t0); biais = 1 + sens * (.12, .42, .18, .10, .15)[c] * np.cos(a); q = np.sqrt(u * u + (v * .62) ** 2) * biais
        P = h - (raide + .7 * (1 - ar)) * q ** expo
        if c == 2: P = np.maximum(P, np.minimum(h * .68, h * .68 - 1.5 * (np.hypot(u - sens * d * 1.1, v * .6) - .8) ** 1.))
        if c == 3: P = np.maximum(P, h * .86 - raide * 1.1 * np.hypot(u - sens * d * .62, (v - 1.) * .62) ** expo)
        H = np.maximum(H, P)
    H = np.maximum(H, fond + 1.6 * crete_bruit(X_ * .12, Y_ * .12, 3) - 45 * np.clip(1 - Y_ / 9, 0, 1) ** 2); g = crete_bruit(X_ * .42, Y_ * .30, 6, 1, 3); H += (g - .55) * 1.7 * np.clip((H + 3) / 4, .3, 1) - .5; N, M = X_.shape; V = np.stack([X_, Y_ + y0, H + base], -1).reshape(-1, 3); i = np.arange((N - 1) * M).reshape(N - 1, M)[:, :-1].ravel(); F = np.c_[i, i + 1, i + M + 1, i + M]
    me = bpy.data.meshes.new("annee"); me.from_pydata(V.tolist(), [], F.tolist()); me.shade_smooth(); o = lie(bpy.data.objects.new("annee", me)); m, N_, L, b = nodes("massif"); ge = N_.new("ShaderNodeNewGeometry"); sp = N_.new("ShaderNodeSeparateXYZ"); L.new(ge.outputs["Normal"], sp.inputs[0]); po = N_.new("ShaderNodeSeparateXYZ"); L.new(ge.outputs["Position"], po.inputs[0]); tc = N_.new("ShaderNodeTexCoord")
    nei = N_.new("ShaderNodeMath"); nei.operation = "MULTIPLY"; L.new(rampe(N_, L, sp.outputs[2], .42, .62), nei.inputs[0]); L.new(rampe(N_, L, po.outputs[2], base + haut * .30, base + haut * .62), nei.inputs[1]); c = melange(N_, L, nei.outputs[0], couleur, (.62, .67, .74)); L.new(c, b.inputs["Base Color"]); b.inputs["Roughness"].default_value = .95; b.inputs["Specular IOR Level"].default_value = .1; relief(N_, L, b, bruit(N_, L, tc, 1.6, 9, .7), .8, .5)
    voile(m, N_, L, po.outputs[2], base, haut, brume); me.materials.append(m); return o


def piemont(y0, base, haut, brume, arbre=1.):
    """Le pied des montagnes : une vallée boisée, sombre et nette devant, prise dans la brume plus loin."""
    X_, Y_ = np.meshgrid(np.arange(-90, 90, .5), np.arange(26, y0 + 16, .5)); t = (Y_ - 26) / (y0 - 10)
    def z(x, y): return base - 2.2 + 3.4 * crete_bruit(x * .055 + 3, y * .055, 4, 1, 60) * np.clip((y - 40) / 50, .15, 1)
    Z_ = z(X_, Y_); N, M = X_.shape; i = np.arange((N - 1) * M).reshape(N - 1, M)[:, :-1].ravel(); me = bpy.data.meshes.new("piemont"); me.from_pydata(np.stack([X_, Y_, Z_], -1).reshape(-1, 3).tolist(), [], np.c_[i, i + 1, i + M + 1, i + M].tolist()); me.shade_smooth(); o = lie(bpy.data.objects.new("piemont", me)); m, n, L, b = nodes("pre"); tc = n.new("ShaderNodeTexCoord"); L.new(melange(n, L, rampe(n, L, bruit(n, L, tc, .12, 6, .6), .42, .60), (.022, .034, .020), (.085, .082, .040)), b.inputs["Base Color"]); b.inputs["Roughness"].default_value = .95; po = n.new("ShaderNodeSeparateXYZ"); g = n.new("ShaderNodeNewGeometry"); L.new(g.outputs["Position"], po.inputs[0]); lointain(m, n, L, po.outputs[1], y0, brume); me.materials.append(m)
    r = np.random.default_rng(5); k = 26000; x = r.uniform(-85, 85, k); y = 26 + (y0 - 18) * r.random(k) ** .8; g = r.random(k) < np.clip((bruit2(x * .11, y * .11, 70) * .6 + bruit2(x * .4, y * .4, 71) * .4 - .43) * 7, 0, 1); x, y = x[g], y[g]; h = arbre * r.uniform(.45, 1.05, len(x)); V = []; F = []; a = np.linspace(0, 2 * np.pi, 7)[:-1]
    for x1, y1, z1, h1 in zip(x, y, z(x, y), h): j = len(V); V += [(x1 + .19 * h1 * np.cos(q), y1 + .19 * h1 * np.sin(q), z1 - .05) for q in a] + [(x1, y1, z1 + h1)]; F += [(j + q, j + (q + 1) % 6, j + 6) for q in range(6)]
    me = bpy.data.meshes.new("sapins"); me.from_pydata(V, [], F); lie(bpy.data.objects.new("sapins", me)); m, n, L, b = nodes("sapin"); b.inputs["Base Color"].default_value = (.018, .026, .018, 1); b.inputs["Roughness"].default_value = .95; po = n.new("ShaderNodeSeparateXYZ"); g = n.new("ShaderNodeNewGeometry"); L.new(g.outputs["Position"], po.inputs[0]); lointain(m, n, L, po.outputs[1], y0, brume); me.materials.append(m)


def lointain(m, N, L, y, y0, brume):
    e = N.new("ShaderNodeEmission"); e.inputs[0].default_value = (*brume[0], 1); e.inputs[1].default_value = brume[1]; x = N.new("ShaderNodeMixShader"); o = [n for n in N if n.type == "OUTPUT_MATERIAL"][0]; s = o.inputs[0].links[0].from_socket; L.new(rampe(N, L, y, 40, y0 + 8, .0, .34), x.inputs[0]); L.new(s, x.inputs[1]); L.new(e.outputs[0], x.inputs[2]); L.new(x.outputs[0], o.inputs[0])


def voile(m, N, L, z, base, haut, brume):
    """La brume du matin : plus épaisse au pied des montagnes."""
    e = N.new("ShaderNodeEmission"); e.inputs[0].default_value = (*brume[0], 1); e.inputs[1].default_value = brume[1]; x = N.new("ShaderNodeMixShader"); o = [n for n in N if n.type == "OUTPUT_MATERIAL"][0]; s = o.inputs[0].links[0].from_socket; L.new(rampe(N, L, z, base - 1, base + haut * .95, brume[2], brume[3]), x.inputs[0]); L.new(s, x.inputs[1]); L.new(e.outputs[0], x.inputs[2]); L.new(x.outputs[0], o.inputs[0])


def ciel_aube(sx=.35, force=.55):
    """Ce que voit l'objectif : un dégradé d'aube. Ce qui éclaire : la photo de ciel libre de droits."""
    w = ciel("sunrise", force, 200); N, L = w.node_tree.nodes, w.node_tree.links; tc = N.new("ShaderNodeTexCoord"); sp = N.new("ShaderNodeSeparateXYZ"); L.new(tc.outputs["Generated"], sp.inputs[0]); r = N.new("ShaderNodeValToRGB"); L.new(rampe(N, L, sp.outputs[2], -.015, .27), r.inputs[0]); q = r.color_ramp; q.elements[0].color = (.95, .43, .17, 1); q.elements[0].position = 0; q.elements[1].color = (.010, .018, .032, 1); q.elements[1].position = 1
    for p, c in ((.14, (.70, .34, .19)), (.30, (.26, .20, .20)), (.52, (.070, .090, .125)), (.75, (.022, .036, .058))): e = q.elements.new(p); e.color = (*c, 1)
    v = N.new("ShaderNodeVectorMath"); v.operation = "DOT_PRODUCT"; L.new(tc.outputs["Generated"], v.inputs[0]); d = np.array([sx, 1, .06]); v.inputs[1].default_value = tuple(d / np.linalg.norm(d)); ha = N.new("ShaderNodeMath"); ha.operation = "POWER"; ha.inputs[1].default_value = 30; L.new(v.outputs["Value"], ha.inputs[0]); ad = melange(N, L, rampe(N, L, ha.outputs[0], 0, 1, 0, .85), r.outputs[0], (1.7, .85, .36))
    bg = N.new("ShaderNodeBackground"); L.new(ad, bg.inputs[0]); bg.inputs[1].default_value = .66; lp = N.new("ShaderNodeLightPath"); m = N.new("ShaderNodeMixShader"); L.new(lp.outputs["Is Camera Ray"], m.inputs[0]); o = [n for n in N if n.type == "OUTPUT_WORLD"][0]; L.new(N["Background"].outputs[0], m.inputs[1]); L.new(bg.outputs[0], m.inputs[2]); L.new(m.outputs[0], o.inputs[0])


def lisere(l, R):
    """Un contre-jour réservé à une personne : le rocher voisin ne lui fait pas d'ombre."""
    c = bpy.data.collections.new("lisere"); [c.objects.link(o) for o in R]; l.light_linking.receiver_collection = c; l.light_linking.blocker_collection = c; return l


PENTE = math.tan(math.radians(7))
def sol_z(x, y):
    """La crête : un sentier usé au milieu, le vide derrière."""
    f = crete_bruit(x * .55, y * .55, 5, 1, 30); z = x * PENTE + (f - .5) * .34 * np.clip(np.abs(y + .02) / .55 - .35, 0, 1) + .012 * bruit2(x * 9, y * 9, 41); z = z - .55 * np.clip((y - .75) / 1., 0, 9) ** 1.5 - .22 * np.clip((-y - .9) / 1.2, 0, 9) ** 1.4; return z


def crete(pied=None):
    """pied : où la coureuse vient de passer. L'herbe s'y couche, la terre y est tassée, un peu de poussière se lève."""
    X_, Y_ = np.meshgrid(np.arange(-9, 11, .022), np.arange(-4.2, 4.5, .03)); Z_ = sol_z(X_, Y_); n, m = X_.shape; V = np.stack([X_, Y_, Z_], -1).reshape(-1, 3); i = np.arange((n - 1) * m).reshape(n - 1, m)[:, :-1].ravel(); me = bpy.data.meshes.new("sol"); me.from_pydata(V.tolist(), [], np.c_[i, i + 1, i + m + 1, i + m].tolist()); me.shade_smooth(); o = lie(bpy.data.objects.new("sol", me)); mt, N, L, b = nodes("terre"); tc = N.new("ShaderNodeTexCoord"); L.new(melange(N, L, rampe(N, L, bruit(N, L, tc, 3, 9, .65), .4, .62), (.105, .086, .066), (.30, .255, .20)), b.inputs["Base Color"]); b.inputs["Roughness"].default_value = .95; relief(N, L, b, bruit(N, L, tc, 14, 10, .75), .8, .03); relief(N, L, b, bruit(N, L, tc, 90, 6, .7), .5, .004); me.materials.append(mt)
    r = np.random.default_rng(3); k = 120000; x = r.uniform(-8, 9, k); y = r.uniform(-2.6, 2.2, k); d = bruit2(x * 1.7, y * 1.7, 50) * .7 + bruit2(x * 5, y * 5, 51) * .3; g = r.random(k) < np.clip((d - .40) * 4.5, 0, 1) * np.clip((np.abs(y + .02) - .26) / .35, 0, 1); x, y = x[g], y[g]; k = len(x); z = sol_z(x, y); h = r.uniform(.05, .19, k) * (.6 + .8 * d[g]); a = r.uniform(0, 6.28, k); C = np.zeros((k, 7, 3)); vent = np.array([-.55, .12])
    for j, v in enumerate(np.linspace(0, 1, 7)): C[:, j] = np.c_[x + h * v ** 1.7 * (.45 * np.cos(a) + vent[0]), y + h * v ** 1.7 * (.45 * np.sin(a) + vent[1]), z - .004 + h * v * (1 - .25 * v)]
    if pied is not None:
        dx, dy = x - pied[0], y - pied[1]; dd = np.hypot(dx, dy / .8); f = np.clip(1 - (dd - .07) / .26, 0, 1)[:, None] ; e = np.maximum(dd, .02)[:, None]
        for j, v in enumerate(np.linspace(0, 1, 7)): C[:, j] = C[:, j] * (1 - f) + f * (np.c_[x, y, z + .004] + np.c_[dx / e[:, 0], dy / e[:, 0], np.zeros(k)] * (h * v)[:, None] * [1, 1, 1] + [0, 0, 1] * (h * .30 * v * (1 - .5 * v))[:, None])
        poussiere(pied, r)
    hc = bpy.data.hair_curves.new("herbe"); hc.add_curves([7] * k); hc.attributes["position"].data.foreach_set("vector", C.astype(np.float32).ravel()) if "position" in hc.attributes else hc.points.foreach_set("position", C.astype(np.float32).ravel()); at = hc.attributes.get("radius") or hc.attributes.new("radius", "FLOAT", "POINT"); at.data.foreach_set("value", np.tile(np.linspace(.0016, .0003, 7), k).astype(np.float32)); mh, N, L, b = nodes("herbe"); b.inputs["Base Color"].default_value = (.17, .15, .055, 1); b.inputs["Roughness"].default_value = .6; t = N.new("ShaderNodeBsdfTranslucent"); t.inputs[0].default_value = (.42, .32, .10, 1); s = N.new("ShaderNodeMixShader"); s.inputs[0].default_value = .5; o2 = [n for n in N if n.type == "OUTPUT_MATERIAL"][0]; L.new(b.outputs[0], s.inputs[1]); L.new(t.outputs[0], s.inputs[2]); L.new(s.outputs[0], o2.inputs[0]); hc.materials.append(mh); lie(bpy.data.objects.new("herbe", hc)); return o



def poussiere(p, r):
    """La terre que la semelle arrache : des grains qui retombent derrière le pied, et un voile fin que le soleil traverse."""
    k = 700; t = r.random(k) ** 1.7; a = r.normal(0, .55, k); x = p[0] - .05 - .42 * t * np.cos(a); y = p[1] + .22 * t * np.sin(a) + r.normal(0, .03, k); z = sol_z(x, y) + np.abs(r.normal(0, .055, k)) * (1 - t) ** .7 + .003; q = r.uniform(.0007, .0030, k) * (1 - .4 * t); V = []; F = []; B = np.array([(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)]); T = [(0, 2, 4), (2, 1, 4), (1, 3, 4), (3, 0, 4), (2, 0, 5), (1, 2, 5), (3, 1, 5), (0, 3, 5)]
    for i in range(k): j = len(V); V += (np.array([x[i], y[i], z[i]]) + B * q[i] * r.uniform(.6, 1.3, (6, 1))).tolist(); F += [tuple(j + u for u in f) for f in T]
    me = bpy.data.meshes.new("grains"); me.from_pydata(V, [], F); me.materials.append(matiere((.20, .165, .125), "grain", .95)); lie(bpy.data.objects.new("grains", me))
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, radius=1, location=(p[0] - .20, p[1], sol_z(np.array([p[0] - .20]), np.array([p[1]]))[0] + .04)); o = bpy.context.object; o.name = "voile"; o.scale = (.40, .20, .10); m = bpy.data.materials.new("poussiere"); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links; N.clear(); v = N.new("ShaderNodeVolumePrincipled"); v.inputs["Color"].default_value = (.80, .62, .44, 1); v.inputs["Anisotropy"].default_value = .55; tc = N.new("ShaderNodeTexCoord"); n = N.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = 2.6; n.inputs["Detail"].default_value = 5; L.new(tc.outputs["Object"], n.inputs["Vector"]); lg = N.new("ShaderNodeVectorMath"); lg.operation = "LENGTH"; L.new(tc.outputs["Object"], lg.inputs[0]); mu = N.new("ShaderNodeMath"); mu.operation = "MULTIPLY"; L.new(rampe(N, L, lg.outputs["Value"], .95, .10, 0, 1), mu.inputs[0]); L.new(rampe(N, L, n.outputs[0], .46, .72, 0, 2.6), mu.inputs[1]); L.new(mu.outputs[0], v.inputs["Density"]); u = N.new("ShaderNodeOutputMaterial"); L.new(v.outputs[0], u.inputs["Volume"]); o.data.materials.append(m)


def appui(R):
    """Le point le plus bas d'une personne : le bout de sa semelle."""
    bpy.context.view_layer.update(); g = min(((o.matrix_world @ v.co) for o in R if o.type == "MESH" for v in o.data.vertices), key=lambda q: q.z); return np.array(g)


def rudoie(o):
    """La roche vue de loin : cassures et grain, calculés dans l'espace pour ne pas s'étirer sur les côtés."""
    m = o.data.materials[0]; N, L = m.node_tree.nodes, m.node_tree.links; b = N["Principled BSDF"]; tc = N.new("ShaderNodeTexCoord"); mp = N.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (1, 1, 2.1); L.new(tc.outputs["Object"], mp.inputs[0])
    for e, f, d in ((1.9, .9, .22), (5.5, .8, .07)):
        v = N.new("ShaderNodeTexVoronoi"); v.feature = "F1"; v.distance = "CHEBYCHEV"; v.inputs["Scale"].default_value = e; n = N.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = e * 1.3; n.inputs["Detail"].default_value = 7; L.new(mp.outputs[0], n.inputs["Vector"]); a = N.new("ShaderNodeVectorMath"); a.operation = "MULTIPLY_ADD"; a.inputs[1].default_value = (.35, .35, .35); L.new(n.outputs["Color"], a.inputs[0]); L.new(mp.outputs[0], a.inputs[2]); L.new(a.outputs[0], v.inputs["Vector"]); relief(N, L, b, v.outputs["Distance"], f, d)


def court():
    """Un court en dur, usé et marqué de traces, ses lignes, un grillage au fond."""
    bpy.ops.mesh.primitive_plane_add(size=2, location=(6, 0, 0)); s = bpy.context.object; s.scale = (30, 8.2, 1); bpy.ops.object.transform_apply(location=True, scale=True); m = matiere((.026, .058, .074), "resine", .58, grain=(330, .9, .0028), var=.30, ech=1.4); N, L = m.node_tree.nodes, m.node_tree.links; tc = N.new("ShaderNodeTexCoord"); b = N["Principled BSDF"]; mp = N.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (.7, 5, 1); L.new(tc.outputs["Object"], mp.inputs[0]); g = N.new("ShaderNodeTexNoise"); g.inputs["Scale"].default_value = 2.2; g.inputs["Detail"].default_value = 9; g.inputs["Roughness"].default_value = .72; L.new(mp.outputs[0], g.inputs["Vector"]); L.new(rampe(N, L, g.outputs[0], .35, .70, .34, .80), b.inputs["Roughness"]); s.data.materials.append(m)
    bl = matiere((.66, .68, .68), "ligne", .6, grain=(300, .8, .002), var=.18, ech=6)
    for x, y, a, c in ((.66, 0, .05, 7.9), (.71 + 11.8, 4.1, 11.8, .025), (.71 + 11.8, -1.5, 11.8, .025)): bpy.ops.mesh.primitive_plane_add(size=2, location=(x, y, .002)); o = bpy.context.object; o.scale = (a, c, 1); o.data.materials.append(bl)
    # le grillage : des losanges de fil, des poteaux, une lisse en haut et en bas
    bpy.ops.mesh.primitive_plane_add(size=2, location=(6, 8.2, 1.5), rotation=(math.pi / 2, 0, 0)); f = bpy.context.object; f.scale = (30, 1.5, 1); m, N, L, b = nodes("grillage"); b.inputs["Base Color"].default_value = (.02, .035, .03, 1); b.inputs["Roughness"].default_value = .5; g = N.new("ShaderNodeNewGeometry"); sp = N.new("ShaderNodeSeparateXYZ"); L.new(g.outputs["Position"], sp.inputs[0]); R = []
    def op(o, a, c): n = N.new("ShaderNodeMath"); n.operation = o; [L.new(v, n.inputs[i]) if not isinstance(v, (int, float)) else setattr(n.inputs[i], "default_value", v) for i, v in enumerate((a, c))]; return n.outputs[0]
    for sg in ("ADD", "SUBTRACT"): R.append(op("LESS_THAN", op("PINGPONG", op(sg, sp.outputs[0], sp.outputs[2]), .036), .0026))
    tr = N.new("ShaderNodeBsdfTransparent"); mx = N.new("ShaderNodeMixShader"); L.new(op("MAXIMUM", *R), mx.inputs[0]); L.new(tr.outputs[0], mx.inputs[1]); L.new(b.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], [n for n in N if n.type == "OUTPUT_MATERIAL"][0].inputs[0]); f.data.materials.append(m); mt = matiere((.022, .036, .032), "poteau", .45)
    for x in np.arange(-10.6, 24, 2.7): tube("poteau", [(x, 8.22, 0), (x, 8.22, 3.05)], .030, mt)
    for z in (.06, 3.03): tube("lisse", [(-24, 8.22, z), (36, 8.22, z)], .022, mt)
    bpy.ops.mesh.primitive_plane_add(size=120, location=(0, 68.4, -.06)); bpy.context.object.data.materials.append(matiere((.050, .052, .026), "herbe", .95, var=.4, ech=.4))


if __name__ == "__main__":
    D, sortie, forme = sys.argv[1:4]; l = int(sys.argv[4]) if len(sys.argv) > 4 else 960; spp = int(sys.argv[5]) if len(sys.argv) > 5 else 32; bpy.ops.wm.read_factory_settings(use_empty=True); haut = forme == "haut"
    if forme == "tennis":
        court(); e, R = fait_venir(D + "/tennis.blend"); e.rotation_euler[2] = math.radians(18); e.location = (0, 0, -bas_de(R)); Rp = [o for o in R if o.type != "CURVES"]; b = ((.95, .43, .17), .62, .60, .04); chaine(MINUTES, 104, 34, 120, 0, 11, (.085, .098, .115), b); piemont(120, .4, 11, b, 3.2); ciel_aube(-.3, .46); soleil((-.75, 1.35, .42), 5.5, (1, .66, .38), 1.0); lisere(soleil((-1.25, .95, .40), 8, (1, .64, .36), 1.0), Rp); lisere(soleil((1., .85, .50), 4, (1, .74, .52), 3), Rp); soleil((.6, -1, .7), .45, (.62, .74, 1), 20); camera((.35, -9.6, .95), (.12, 0, 1.40), 92, f=2.4, net=(0, 0, 1)); rendu(sortie, l, int(l * 1.5), spp); sys.exit()
    if forme == "cretes":  # deux périodes comparées : 26 semaines devant, au soleil ; les 26 précédentes derrière, dans le bleu
        b = ((.95, .43, .17), .62, .42, .0); M = max(RECENT + AVANT); k = 192 / 134  # même échelle pour l'œil : la chaîne du fond est plus grande d'autant qu'elle est plus loin
        f = chaine(RECENT, 74, 34, 120, -9, 27, (.085, .098, .115), b, .09, maxi=M); d = chaine(AVANT, 74 * k, 34, 178, 7 - 16 * k + 2.5, 27 * k, (.070, .095, .130), ((.36, .36, .44), .46, .84, .46), .12, 11, M); f.location.x = 19; d.location.x = 19 * k - 22; piemont(120, -5.7, 19, b); piemont(178, 7 - 16 * k + 2.5, 27 * k, b); ciel_aube(.55); soleil((1.5, .55, .55), 6, (1, .66, .38), 1.0); soleil((-.6, -1, .7), .5, (.55, .70, 1), 20); camera((0, -9.6, 7), (0, 120, 6.4), 43.5); rendu(sortie, l, int(l * .45), spp); sys.exit()
    if forme == "annee":  # l'année entière, seule : janvier à gauche, décembre à droite
        b = ((.95, .43, .17), .62, .50, .0); chaine(MINUTES, 104, 34, 120, -8, 22, (.085, .098, .115), b, .09); piemont(120, -8, 22, b); ciel_aube(.55); soleil((1.5, .55, .55), 6, (1, .66, .38), 1.0); soleil((-.6, -1, .7), .5, (.55, .70, 1), 20); camera((0, -9.6, 7), (0, 120, 4.4), 43.5); rendu(sortie, l, int(l * .3125), spp); sys.exit()
    e, R = fait_venir(D + "/coureuse.blend"); Rc = R; e.rotation_euler[2] = math.radians(90 + 34); xc = dict(large=-.40, haut=0.).get(forme, -1.02); z = bas_de(R); e.location = (xc, 0, -z + sol_z(np.array([xc - .1]), np.array([0.]))[0] + .034)  # en l'air : c'est la phase de suspension
    crete(appui(R))
    g, R2 = fait_venir(D + "/grimpeur.blend"); g.rotation_euler[2] = math.radians(180 - 26); g.location = dict(large=(.60, 1.5, .60), haut=(1.76, 4.4, .24)).get(forme, (1.02, 1.5, .78))
    [rudoie(o) for o in R2 if o.name.startswith("rocher")]
    if forme == "coureuse": [bpy.data.objects.remove(o) for o in R2]
    chaine(MINUTES, 104 if not haut else 60, 34, 120, -8, 22 if not haut else 17, (.085, .098, .115), ((.95, .43, .17), .66, .98, .08))
    ciel_aube(force=.42); soleil((.95, 1.35, .42), 6.5, (1, .66, .38), 1.0); lisere(soleil((1.25, .95, .34), 9, (1, .64, .36), 1.0), Rc); soleil((-1., .85, .50), 5, (1, .74, .52), 3); soleil((-.6, -1, .7), .30, (.62, .74, 1), 20)
    cam = camera((-.55, -9.6, 1.05), (-.55, 0, 1.36), 40)
    if haut: bpy.data.objects.remove(cam); cam = camera((.72, -9.6, 1.05), (.72, 0, 1.05), 36 * 9.6 / 3.3); cam.data.sensor_fit = "HORIZONTAL"; cam.data.shift_y = .47  # objectif droit, décentré vers le ciel
    if forme == "coureuse": bpy.data.objects.remove(cam); cam = camera((-1.0, -9.6, .80), (-1.02, 0, .98), 150, f=2, net=(-1, 0, 1))
    if forme == "grimpeur": bpy.data.objects.remove(cam); cam = camera((.55, -9.6, 1.0), (1.0, 0, 2.02), 95)
    bpy.ops.wm.save_as_mainfile(filepath=sortie.replace(".png", ".blend")) if "garde" in sys.argv else None
    rendu(sortie, l, int(l * dict(large=.5625, haut=1.95).get(forme, 1.5)), spp, expo=.0, pose=1 / 200)
