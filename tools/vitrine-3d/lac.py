"""La nageuse dans un lac de montagne, à l'aube : le même ciel, le même soleil et la même chaîne de montagnes que l'accueil.
lac.py dossier_des_modeles sortie.png large|haut|silhouette|entier|vue=x,y,z,largeur [largeur] [échantillons]
Repère du lac : x devant la nageuse, y vers la rive, z = 0 à la surface au repos. L'eau est calculée : ondes de gravité et de capillarité, levées par le corps qui avance."""
import sys, math
import numpy as np, bpy
from mathutils import Matrix, Vector
from atelier import *; from lumiere import *; from annee import MINUTES
from scene import fait_venir, chaine, piemont, ciel_aube, lisere

VITESSE = 1.5  # m/s : 100 m en 1 min 07
ASSIETTE, FLOTTE = 6.5, -.092  # le corps monte de 4 degrés vers la tête ; hauteur du milieu des hanches
GRAV, TENSION = 9.81, 7.3e-5
CAP = 12.  # elle vient vers l'objectif de 12 degrés
VUE = (0., 0.)  # décale une vue rapprochée, en largeurs d'image
M, COTE = 768, 11.52  # la grille du calcul : 15 mm


def coucher():
    """Du corps réglé debout au corps dans l'eau : la tête devant (x), le dos en haut (z), la gauche vers la rive (y)."""
    return Matrix.Rotation(math.radians(-ASSIETTE), 4, "Y") @ Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))


def points(R):
    g = bpy.context.evaluated_depsgraph_get(); bpy.context.view_layer.update()
    return np.concatenate([np.array([o.matrix_world @ v.co for v in o.data.vertices]) for o in R if o.type == "MESH" and o.name.split(".")[0] in ("corps", "maillot", "bonnet")])


def sillage(P, pieds, main, r, duree=7., dt=.02):
    """La surface autour d'une nageuse qui avance, dans son repère : équation des ondes en eau profonde, résolue par fréquences.
    Le corps pèse sur l'eau par le volume qu'il y enfonce ; les pieds et la main ajoutent leurs coups."""
    from scipy.ndimage import gaussian_filter
    h = COTE / M; ax = (np.arange(M) - M * .62) * h; ay = (np.arange(M) - M / 2) * h; k = 2 * np.pi * np.fft.fftfreq(M, h); KX, KY = np.meshgrid(k, k); K = np.hypot(KX, KY); K[0, 0] = 1e-9; w = np.sqrt(GRAV * K + TENSION * K ** 3)
    T = np.zeros((M, M)); q = P[P[:, 2] < 0]; i = np.clip(((q[:, 0] - ax[0]) / h).round().astype(int), 0, M - 1); j = np.clip(((q[:, 1] - ay[0]) / h).round().astype(int), 0, M - 1); np.minimum.at(T, (j, i), q[:, 2]); T = gaussian_filter(-T, 3.2)  # le tirant d'eau
    p = np.fft.fft2(T) * GRAV * .13; X_, Y_ = np.meshgrid(ax, ay); bord = np.clip(np.minimum.reduce([X_ - ax[0], ax[-1] - X_, Y_ - ay[0], ay[-1] - Y_]) / 1.6, 0, 1); bord = 1 - .10 * (1 - bord) ** 2
    A = np.zeros((M, M), complex); B = A.copy(); c, s = np.cos(w * dt), np.sin(w * dt); av = np.exp(1j * KX * VITESSE * dt); mou = np.exp(-(K * .006) ** 2 * .5)
    def coup(x, y, l, f): return f * np.exp(-((X_ - x) ** 2 + (Y_ - y) ** 2) / (2 * l * l))
    n = int(duree / dt)
    for t in range(n):
        S = 0
        if t > n - 150:
            for q in pieds:
                for _ in range(5): S = S + coup(q[0] + r.normal(-.06, .10), q[1] + r.normal(0, .07), r.uniform(.018, .045), r.normal(0, .26))
            if n - 60 < t < n - 34: S = S + coup(main[0] + VITESSE * 0, main[1], .06, .35)
        B = B - dt * (p * min(1, t * dt / 2) + (np.fft.fft2(S) if np.ndim(S) else 0)); A, B = A * c + B * K / w * s, -A * w / K * s + B * c; A, B = A * av * mou, B * av * mou
        if t % 5 == 4: A, B = np.fft.fft2(np.fft.ifft2(A).real * bord), np.fft.fft2(np.fft.ifft2(B).real * bord)
    return ax, ay, np.fft.ifft2(A).real


def clapot(l0, l1, rms, graine, vent=.5):
    """Les rides d'un matin calme : des ondes de longueurs l0 à l1, surtout dans le sens du vent."""
    r = np.random.default_rng(graine); h = COTE / M; k = 2 * np.pi * np.fft.fftfreq(M, h); KX, KY = np.meshgrid(k, k); K = np.hypot(KX, KY) + 1e-9; L = 2 * np.pi / K; a = np.arctan2(KY, KX) - vent; E = ((L > l0) & (L < l1)) * L ** 1.5 * (.12 + np.cos(a) ** 2); f = np.fft.ifft2(E * np.exp(2j * np.pi * r.random((M, M)))).real; return f / f.std() * rms


def lit(f, x, y, x0, y0, tour=True):
    from scipy.ndimage import map_coordinates
    h = COTE / M; return map_coordinates(f, [(y - y0) / h, (x - x0) / h], order=3, mode="grid-wrap" if tour else "constant", prefilter=True)


def lit2(f, x, y, h):
    from scipy.ndimage import map_coordinates
    return map_coordinates(f, [(y + 2.1) / h, (x + 2.1) / h], order=1, mode="nearest")


def axe(a, b, c0, c1, pas, g=1.035):
    """Des abscisses serrées entre c0 et c1, qui s'écartent ensuite."""
    m = list(np.arange(c0, c1, pas)); d = pas
    while m[-1] < b: d *= g; m.append(m[-1] + d)
    d = pas; q = [c0]
    while q[-1] > a: d *= g; q.append(q[-1] - d)
    return np.array(q[1:][::-1] + m)


def miroir(_):
    w = bpy.context.scene.world.node_tree; m = [n for n in w.nodes if n.type == "OUTPUT_WORLD"][0].inputs[0].links[0].from_node; l = [n for n in w.nodes if n.type == "LIGHT_PATH"][0]; a = w.nodes.new("ShaderNodeMath"); a.operation = "MAXIMUM"; w.links.new(l.outputs["Is Camera Ray"], a.inputs[0]); k = w.nodes.new("ShaderNodeMath"); k.operation = "MULTIPLY"; k.inputs[1].default_value = .62; w.links.new(l.outputs["Is Glossy Ray"], k.inputs[0]); w.links.new(k.outputs[0], a.inputs[1]); w.links.new(a.outputs[0], m.inputs[0])


def eau():
    """L'eau : miroir au ras de la surface, claire vue de haut, verte et sombre en profondeur. « ecume » : l'eau battue, pleine d'air."""
    m, N, L, b = nodes("eau"); b.inputs["Base Color"].default_value = (1, 1, 1, 1); b.inputs["Transmission Weight"].default_value = 1; b.inputs["Roughness"].default_value = .012; b.inputs["IOR"].default_value = 1.333; o = [n for n in N if n.type == "OUTPUT_MATERIAL"][0]
    tc = N.new("ShaderNodeTexCoord"); relief(N, L, b, bruit(N, L, tc, 9, 5, .6), .16, .012)
    e = N.new("ShaderNodeBsdfDiffuse"); e.inputs[0].default_value = (.80, .84, .86, 1); at = N.new("ShaderNodeAttribute"); at.attribute_name = "ecume"; mp = N.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (.45, 1, 1); L.new(tc.outputs["Object"], mp.inputs[0]); v = N.new("ShaderNodeTexNoise"); v.inputs["Scale"].default_value = 15; v.inputs["Detail"].default_value = 12; v.inputs["Roughness"].default_value = .74; v.inputs["Distortion"].default_value = .6; L.new(mp.outputs[0], v.inputs["Vector"])
    u = N.new("ShaderNodeMath"); u.operation = "ADD"; L.new(at.outputs["Fac"], u.inputs[0]); L.new(v.outputs[0], u.inputs[1]); x = N.new("ShaderNodeMixShader"); L.new(rampe(N, L, u.outputs[0], 1.02, 1.24, 0, .92), x.inputs[0]); L.new(b.outputs[0], x.inputs[1]); L.new(e.outputs[0], x.inputs[2])
    # la lumière passe : les rayons d'ombre traversent la surface, sinon le corps serait noir dessous
    lp = N.new("ShaderNodeLightPath"); t = N.new("ShaderNodeBsdfTransparent"); t.inputs[0].default_value = (.80, .88, .88, 1); y = N.new("ShaderNodeMixShader"); L.new(lp.outputs["Is Shadow Ray"], y.inputs[0]); L.new(x.outputs[0], y.inputs[1]); L.new(t.outputs[0], y.inputs[2]); L.new(y.outputs[0], o.inputs["Surface"])
    va = N.new("ShaderNodeVolumeAbsorption"); va.inputs["Color"].default_value = (.46, .76, .78, 1); va.inputs["Density"].default_value = 2.4; L.new(va.outputs[0], o.inputs["Volume"]); return m


def surface(ax, ay, S, P, pieds, mat):
    x = axe(-150, 150, -2.3, 1.9, .012); y = axe(-9, 165, -1.0, 1.0, .012); X_, Y_ = np.meshgrid(x, y); dx = np.maximum(np.gradient(x)[None], np.gradient(y)[:, None]); f = lambda c: np.clip(1.6 - dx / c, 0, 1)
    d = (X_ > ax[2]) & (X_ < ax[-3]) & (Y_ > ay[2]) & (Y_ < ay[-3]); Z_ = np.zeros_like(X_); Z_[d] = lit(S, X_[d], Y_[d], ax[0], ay[0], False)
    for (l0, l1, a, g), c in zip(((.10, .30, .0011, 1), (.30, .9, .0035, 2), (.9, 3.5, .009, 3)), (.05, .14, .5)): Z_ += lit(clapot(l0, l1, a, g), X_, Y_, 0, 0) * f(c)
    e = np.zeros_like(X_)
    for q in pieds: e = np.maximum(e, np.exp(-((X_ - q[0] + .10) / .26) ** 2 - ((Y_ - q[1]) / .15) ** 2)); e = np.maximum(e, .62 * np.exp(-((Y_ - q[1]) / .20) ** 2) * (X_ < q[0]) * np.exp((X_ - q[0]) / .7))
    # l'eau qui monte sur la peau : un bourrelet étroit là où le corps perce la surface, plus fort devant la tête
    from scipy.ndimage import distance_transform_edt
    h = COTE / M / 2; g = np.zeros((560, 560), bool); q = P[np.abs(P[:, 2]) < .030]; g[np.clip(((q[:, 1] + 2.1) / h).astype(int), 0, 559), np.clip(((q[:, 0] + 2.1) / h).astype(int), 0, 559)] = True; from scipy.ndimage import binary_closing; g = binary_closing(g, iterations=3); D = distance_transform_edt(~g) * h; w = (np.abs(X_) < 2.) & (np.abs(Y_) < 2.); di = np.full_like(X_, 9.); di[w] = lit2(D, X_[w], Y_[w], h); Z_ += (.010 * np.exp(-di / .022) + .0035 * np.exp(-di / .10) * np.cos(di / .030 * np.pi)) * (1 + .9 * np.exp(-((X_ - .72) / .10) ** 2))
    e = np.maximum(e, .52 * np.exp(-di / .018) * np.clip((X_ + .2) / .6, 0, 1))
    # l'eau battue par les pieds : un bouillon court, haut de quelques centimètres
    q = np.array(pieds[0]); b = np.exp(-((X_ - q[0] + .13) / .17) ** 2 - ((Y_ - q[1]) / .11) ** 2); t = clapot(.035, .22, 1., 8) + .6 * clapot(.10, .4, 1., 9); Z_ += b * (.022 + .020 * np.abs(lit(t, X_, Y_, 0, 0)))
    n, k = X_.shape; i = np.arange((n - 1) * k).reshape(n - 1, k)[:, :-1].ravel(); me = bpy.data.meshes.new("lac"); me.from_pydata(np.stack([X_, Y_, Z_], -1).reshape(-1, 3).tolist(), [], np.c_[i, i + 1, i + k + 1, i + k].tolist()); me.shade_smooth(); me.materials.append(mat); a = me.attributes.new("ecume", "FLOAT", "POINT"); a.data.foreach_set("value", e.astype(np.float32).ravel()); return lie(bpy.data.objects.new("lac", me)), (x, y, Z_)


def gouttes(r, T, pieds, mat):
    """Des gouttes en vol, chacune sur sa trajectoire : celles du battement, celles qui tombent du bras."""
    C, Q = [], []
    for q in pieds:
        n = 5200; t = r.uniform(.01, .27, n); jet = r.integers(0, 14, n); d = r.normal(0, 1, (14, 3)) * [.50, .42, .30] + [-.35, 0, 1.25]; v = d[jet] * r.uniform(.35, 1.15, n)[:, None] + r.normal(0, .14, (n, 3)); p = np.array([q[0], q[1], .01]) + np.c_[r.normal(-.05, .055, n), r.normal(0, .045, n), np.zeros(n)] + v * t[:, None] - np.c_[np.zeros(n), np.zeros(n), .5 * GRAV * t * t]; k = p[:, 2] > .003; C.append(p[k]); Q.append(np.clip(r.lognormal(-6.45, .52, n), .0006, .0065)[k])
    for a, b, n in ((T["lowerarm01.R"], T["wrist.R"], 130), (T["wrist.R"], T["finger3-3.R"], 220), (T["upperarm01.R"] + [-.02, -.05, -.05], T["upperarm01.R"] + [.10, -.03, -.07], 160)):
        u = r.random(n)[:, None]; t = r.uniform(0, .17, n); p = a * (1 - u) + b * u + r.normal(0, .012, (n, 3)) - np.c_[VITESSE * -.15 * t, 0 * t, .5 * GRAV * t * t + .035]; k = p[:, 2] > .003; C.append(p[k]); Q.append(np.clip(r.lognormal(-6.5, .35, n), .0008, .0032)[k])
    C, Q = np.concatenate(C), np.concatenate(Q); bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1); g = bpy.context.object; B = np.array([v.co for v in g.data.vertices]); F = np.array([p.vertices[:] for p in g.data.polygons]); bpy.data.objects.remove(g); n = len(C); et = 1 + r.uniform(-.2, .25, (n, 1, 3)); V = (C[:, None] + B[None] * Q[:, None, None] * et).reshape(-1, 3); me = bpy.data.meshes.new("gouttes"); me.from_pydata(V.tolist(), [], (F[None] + len(B) * np.arange(n)[:, None, None]).reshape(-1, 3).tolist()); me.shade_smooth(); me.materials.append(mat); return lie(bpy.data.objects.new("gouttes", me))


def pose(D):
    import json
    e, R = fait_venir(D + "/nageuse.blend"); R = [o for o in R if o.name.split(".")[0] != "choc"]
    with bpy.data.libraries.load(D + "/nageuse.blend") as (a, b): b.scenes = a.scenes[:1]
    T = {k: Vector(v) for k, v in json.loads(b.scenes[0]["points"]).items()}; bpy.data.scenes.remove(b.scenes[0]); W = coucher(); ha = W @ ((T["upperleg01.L"] + T["upperleg01.R"]) / 2); W = Matrix.Translation(Vector((-.10 - ha.x, -ha.y, FLOTTE - ha.z))) @ W; e.matrix_world = W; bpy.context.view_layer.update(); return e, R, {k: np.array(W @ v) for k, v in T.items()}


if __name__ == "__main__":
    D, sortie, forme = sys.argv[1:4]; l = int(sys.argv[4]) if len(sys.argv) > 4 else 960; spp = int(sys.argv[5]) if len(sys.argv) > 5 else 32; bpy.ops.wm.read_factory_settings(use_empty=True); r = np.random.default_rng(4); e, R, T = pose(D); P = points(R); print("corps", P.min(0).round(3), P.max(0).round(3), "tete", T["head"].round(3), "mains", T["wrist.R"].round(3), T["wrist.L"].round(3), "pieds", T["foot.R"].round(3), T["foot.L"].round(3))
    if forme in ("silhouette", "entier"):  # la forme seule, vue du même endroit que l'image ; la surface la coupe, sauf « entier »
        def plat(c): m, N, L, _ = nodes("plat"); k = N.new("ShaderNodeEmission"); k.inputs[0].default_value = (*c, 1); L.new(k.outputs[0], [n for n in N if n.type == "OUTPUT_MATERIAL"][0].inputs[0]); return m
        o1, o2 = plat((.0022, .0031, .0045)), plat((.9, .9, .88)); q = [T["toe2-1.R"]]; go = gouttes(r, T, q, o1); la = surface(*sillage(P, q, T["finger3-3.L"], r), P, q, o2)[0]; b0 = lie(bpy.data.objects.new("base", None)); b0.rotation_euler[2] = math.radians(-CAP)
        for o in (e, go, la): o.parent = b0; o.matrix_parent_inverse.identity(); o.hide_render = forme == "entier" and o is not e
        for o in R: [setattr(q, "material", o1) for q in o.material_slots]
        w = bpy.data.worlds.new("blanc"); w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (.9, .9, .88, 1); bpy.context.scene.world = w; camera((.10, -4.3, .86), (-.02, 0, .10), 36 * 4.3 / 2.75); rendu(sortie, l, l // 2, spp, look="None"); sys.exit()
    if forme.startswith("sec="):  # le corps hors de l'eau, pour juger le geste
        x, y, z, la = map(float, forme[4:].split(",")); d = math.hypot(x, y, z); bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, -.62)); bpy.context.object.data.materials.append(matiere((.18, .17, .16), "sol", .9)); ciel("forest", .8, 0); soleil((x / d + .7, y / d - .5, 1), 3); camera((x, y, z), (0, 0, 0), 36 * d / la); rendu(sortie, l, int(l * .6), spp); sys.exit()
    pieds = [T["toe2-1.R"]]; mat = eau(); ax, ay, S = sillage(P, pieds, T["finger3-3.L"], r); print("sillage cm", (100 * S.min()).round(1), (100 * S.max()).round(1)); la = surface(ax, ay, S, P, pieds, mat)[0]; go = gouttes(r, T, pieds, mat); b0 = lie(bpy.data.objects.new("base", None)); b0.rotation_euler[2] = math.radians(-CAP if not forme.startswith("vue=") else 0)
    for o in (e, la, go): o.parent = b0; o.matrix_parent_inverse.identity()
    bpy.ops.mesh.primitive_plane_add(size=400, location=(0, 100, -4)); f = bpy.context.object; m, N, L, b = nodes("fond"); k = N.new("ShaderNodeEmission"); k.inputs[0].default_value = (.030, .105, .115, 1); L.new(k.outputs[0], [n for n in N if n.type == "OUTPUT_MATERIAL"][0].inputs[0]); f.data.materials.append(m)
    # l'eau reflète le ciel que l'on voit, pas la photo qui éclaire
    haut = forme == "haut"; br = ((.95, .43, .17), .66, .98, .08); chaine(MINUTES, 150 if not haut else 104, 58, 112, -1.5, 22 if not haut else 24, (.085, .098, .115), br, fond=3.4); miroir(ciel_aube(force=.42))
    soleil((.95, 1.35, .42), 6.5, (1, .66, .38), 1.0); lisere(soleil((1.25, .95, .34), 7, (1, .64, .36), 1.0), R); soleil((-1., .85, .50), 5, (1, .74, .52), 3); soleil((-.6, -1, .7), .42, (.62, .74, 1), 20)
    if forme.startswith("vue="): x, y, z, la = map(float, forme[4:].split(",")); d = math.hypot(x, y, z); camera((x, y, z), (0, 0, .05), 36 * d / la); a = .6; bpy.context.scene.camera.data.shift_x = VUE[0]; bpy.context.scene.camera.data.shift_y = VUE[1]
    elif haut: camera((.40, -3.2, .42), (.40, 0, .26), 36 * 3.2 / 1.55).data.sensor_fit = "HORIZONTAL"; a = 1.1
    else: camera((.12, -3.2, .42), (.12, 0, .22), 36 * 3.2 / 2.6); a = .5
    rendu(sortie, l, int(l * a), spp)
