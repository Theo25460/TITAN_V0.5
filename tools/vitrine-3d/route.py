"""Le cycliste sur une route de crête, à l'aube : le même ciel, le même soleil et la même chaîne de montagnes que l'accueil.
route.py dossier_des_modeles sortie.png large|haut|silhouette [largeur] [échantillons]
Repère de la route : x devant le cycliste, y vers l'autre voie, z en haut. On roule à droite : le bord est du côté de l'objectif."""
import sys, math
import numpy as np, bpy
from mathutils import Matrix, Vector
from atelier import *; from lumiere import *; from grimpeur import bruit2; from annee import MINUTES
from scene import fait_venir, bas_de, chaine, piemont, ciel_aube, lisere, crete_bruit
import velo as V_

VITESSE = 9.2  # m/s, soit 33 km/h
POSE = 1 / 160
CAP, PENTE = 17., 2.5  # la route vient vers l'objectif de 17 degrés et monte de 4 %
BORD, AXE, FOND = -.92, 2.35, 5.45  # le bord du goudron, la ligne du milieu, l'autre bord


def anime(o, prop, i, d):
    """Un mouvement régulier autour de l'image 1 : l'objectif en garde le filé, la pose reste celle du modèle."""
    v = getattr(o, prop)
    for f, k in ((0, -1), (2, 1)):
        w = v.copy(); w[i] = v[i] + k * d; setattr(o, prop, w); o.keyframe_insert(prop, index=i, frame=f)
    setattr(o, prop, v); a = o.animation_data.action
    for c in (a.fcurves if hasattr(a, "fcurves") else a.layers[0].strips[0].channelbags[0].fcurves):
        for q in c.keyframe_points: q.interpolation = "LINEAR"


def roule(R, e):
    """Les roues tournent autour de leur moyeu."""
    fps = bpy.context.scene.render.fps; H = {1: V_.AV, 2: V_.ARR}
    for k, c in H.items():
        h = lie(bpy.data.objects.new("moyeu", None)); h.parent = e; h.location = c
        for o in R:
            if o.get("tourne") == k: o.parent = h; o.matrix_parent_inverse = Matrix.Translation(-Vector(c))
        anime(h, "rotation_euler", 0, VITESSE / V_.ROUE / fps)


def profil(x, y):
    """La hauteur du terrain : la chaussée bombée, l'accotement, le talus devant, le vide derrière."""
    d = np.where(y < BORD, BORD - y, np.where(y > FOND, y - FOND, 0)); h = -.035 * np.clip(d / .10, 0, 1) - .012 * ((y - AXE) / 3.1) ** 2 * (d == 0) - .012 * (d > 0)
    f = crete_bruit(x * .5, y * .5, 5, 1, 30) - .5; r = np.clip((d - .25) / .9, 0, 1); h = h + r * f * .34 + np.clip(d / .2, 0, 1) * .020 * (bruit2(x * 11, y * 11, 41) - .5)
    return h - .20 * np.clip((BORD - .9 - y) / 1.2, 0, 9) ** 1.4 - .42 * np.clip((y - FOND - 1.2) / 1.2, 0, 9) ** 1.5


def nappe(nom, x0, x1, dx, y0, y1, dy, mat, z=0., profil=profil):
    X_, Y_ = np.meshgrid(np.arange(x0, x1, dx), np.arange(y0, y1 + dy / 2, dy)); n, m = X_.shape; i = np.arange((n - 1) * m).reshape(n - 1, m)[:, :-1].ravel(); me = bpy.data.meshes.new(nom); me.from_pydata(np.stack([X_, Y_, profil(X_, Y_) + z], -1).reshape(-1, 3).tolist(), [], np.c_[i, i + 1, i + m + 1, i + m].tolist()); me.shade_smooth(); me.materials.append(mat); return lie(bpy.data.objects.new(nom, me))


def goudron():
    """Un enrobé qui a vécu : gravillons, bandes de roulement polies, fissures reprises au bitume."""
    m, N, L, b = nodes("goudron"); tc = N.new("ShaderNodeTexCoord"); sp = N.new("ShaderNodeSeparateXYZ"); L.new(tc.outputs["Object"], sp.inputs[0]); mp = N.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (.16, 1, 1); L.new(tc.outputs["Object"], mp.inputs[0])
    v = N.new("ShaderNodeTexVoronoi"); v.inputs["Scale"].default_value = 125; L.new(tc.outputs["Object"], v.inputs["Vector"]); gr = N.new("ShaderNodeSeparateColor"); L.new(v.outputs["Color"], gr.inputs[0]); c = melange(N, L, rampe(N, L, gr.outputs[0], .25, 1.), (.030, .031, .034), (.115, .112, .108))
    tr = N.new("ShaderNodeTexNoise"); tr.inputs["Scale"].default_value = 1.1; tr.inputs["Detail"].default_value = 6; L.new(mp.outputs[0], tr.inputs["Vector"]); c = melange(N, L, rampe(N, L, tr.outputs[0], .42, .66, 0, .55), c, (.085, .082, .078))
    f = N.new("ShaderNodeTexVoronoi"); f.feature = "DISTANCE_TO_EDGE"; f.inputs["Scale"].default_value = .55; wa = N.new("ShaderNodeVectorMath"); wa.operation = "MULTIPLY_ADD"; wa.inputs[1].default_value = (.5, .5, .5); n = N.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = 1.7; n.inputs["Detail"].default_value = 8; L.new(tc.outputs["Object"], n.inputs["Vector"]); L.new(n.outputs["Color"], wa.inputs[0]); L.new(tc.outputs["Object"], wa.inputs[2]); L.new(wa.outputs[0], f.inputs["Vector"]); fi = rampe(N, L, f.outputs["Distance"], .012, .006); c = melange(N, L, fi, c, (.010, .010, .011)); L.new(c, b.inputs["Base Color"])
    L.new(rampe(N, L, tr.outputs[0], .35, .7, .78, .55), b.inputs["Roughness"]); b.inputs["Specular IOR Level"].default_value = .4; relief(N, L, b, v.outputs["Distance"], .7, .0032); relief(N, L, b, bruit(N, L, tc, 5, 6), .3, .010); return m


def peinture():
    """Une ligne blanche usée : le gravillon ressort."""
    m, N, L, b = nodes("peinture"); tc = N.new("ShaderNodeTexCoord"); b.inputs["Base Color"].default_value = (.56, .56, .53, 1); b.inputs["Roughness"].default_value = .6; v = N.new("ShaderNodeTexVoronoi"); v.inputs["Scale"].default_value = 125; L.new(tc.outputs["Object"], v.inputs["Vector"]); relief(N, L, b, v.outputs["Distance"], .5, .0022)
    u = N.new("ShaderNodeTexNoise"); u.inputs["Scale"].default_value = 26; u.inputs["Detail"].default_value = 9; u.inputs["Roughness"].default_value = .75; L.new(tc.outputs["Object"], u.inputs["Vector"]); t = N.new("ShaderNodeBsdfTransparent"); x = N.new("ShaderNodeMixShader"); L.new(rampe(N, L, u.outputs[0], .55, .66), x.inputs[0]); L.new(b.outputs[0], x.inputs[1]); L.new(t.outputs[0], x.inputs[2]); L.new(x.outputs[0], [n for n in N if n.type == "OUTPUT_MATERIAL"][0].inputs[0]); return m


def terre():
    m, N, L, b = nodes("accotement"); tc = N.new("ShaderNodeTexCoord"); L.new(melange(N, L, rampe(N, L, bruit(N, L, tc, 3, 9, .65), .4, .62), (.090, .074, .056), (.26, .22, .17)), b.inputs["Base Color"]); b.inputs["Roughness"].default_value = .95; relief(N, L, b, bruit(N, L, tc, 14, 10, .75), .8, .03); relief(N, L, b, bruit(N, L, tc, 90, 6, .7), .6, .005); return m


def herbe(k, x0, x1, bandes, r, profil=profil, loin=lambda x, y: np.where(y < AXE, BORD - y, y - FOND)):
    """Des touffes sèches sur les deux accotements, plus hautes en s'éloignant du goudron."""
    x = r.uniform(x0, x1, k); w = np.array([b - a for a, b in bandes]); q = r.choice(len(bandes), k, p=w / w.sum()); A = np.array(bandes)[q]; y = r.uniform(A[:, 0], A[:, 1]); d = loin(x, y); t = bruit2(x * 1.7 + 40, y * 1.7 + 40, 50) * .65 + bruit2(x * 5 + 40, y * 5 + 40, 51) * .35; g = r.random(k) < np.clip((t - .36) * 4.5, 0, 1) * np.clip((d - .10) / .45, 0, 1); x, y, d, t = x[g], y[g], d[g], t[g]; k = len(x); z = profil(x, y); h = r.uniform(.05, .20, k) * (.55 + .8 * t) * np.clip(.5 + d, .5, 1.1); a = r.uniform(0, 6.28, k); C = np.zeros((k, 7, 3))
    for j, v in enumerate(np.linspace(0, 1, 7)): C[:, j] = np.c_[x + h * v ** 1.7 * (.45 * np.cos(a) - .40), y + h * v ** 1.7 * (.45 * np.sin(a) + .15), z - .004 + h * v * (1 - .25 * v)]
    hc = bpy.data.hair_curves.new("herbe"); hc.add_curves([7] * k); at = hc.attributes.get("position"); (at.data if at else hc.points).foreach_set("vector" if at else "position", C.astype(np.float32).ravel()); at = hc.attributes.get("radius") or hc.attributes.new("radius", "FLOAT", "POINT"); at.data.foreach_set("value", np.tile(np.linspace(.0017, .0003, 7), k).astype(np.float32))
    m, N, L, b = nodes("herbe"); b.inputs["Base Color"].default_value = (.17, .15, .055, 1); b.inputs["Roughness"].default_value = .6; t = N.new("ShaderNodeBsdfTranslucent"); t.inputs[0].default_value = (.42, .32, .10, 1); s = N.new("ShaderNodeMixShader"); s.inputs[0].default_value = .5; L.new(b.outputs[0], s.inputs[1]); L.new(t.outputs[0], s.inputs[2]); L.new(s.outputs[0], [n for n in N if n.type == "OUTPUT_MATERIAL"][0].inputs[0]); hc.materials.append(m); return lie(bpy.data.objects.new("herbe", hc))


def graviers(k, r):
    """Les gravillons que les voitures poussent au bord."""
    y = np.where(r.random(k) < .75, BORD + r.normal(-.06, .10, k), FOND + r.normal(.05, .12, k)); x = r.uniform(-7, 9, k); z = profil(x, y); q = r.uniform(.002, .008, k); B = np.array([(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, .7), (0, 0, -.7)]); T = np.array([(0, 2, 4), (2, 1, 4), (1, 3, 4), (3, 0, 4), (2, 0, 5), (1, 2, 5), (3, 1, 5), (0, 3, 5)])
    V = (np.stack([x, y, z + q * .3], -1)[:, None] + B[None] * (q[:, None] * r.uniform(.6, 1.3, (k, 6)))[:, :, None]).reshape(-1, 3); F = (T[None] + 6 * np.arange(k)[:, None, None]).reshape(-1, 3); me = bpy.data.meshes.new("graviers"); me.from_pydata(V.tolist(), [], F.tolist()); me.materials.append(matiere((.20, .18, .155), "gravier", .9)); return lie(bpy.data.objects.new("graviers", me))


def jalons(r):
    """Les piquets à neige du bord extérieur : ils donnent l'échelle et la vitesse."""
    b = matiere((.16, .115, .075), "bois", .85, grain=(60, .8, .004)); return [tube("jalon", [(x + r.uniform(-.1, .1), FOND + .55, profil(np.array([x]), np.array([FOND + .55]))[0] - .1), (x + r.uniform(-.04, .04), FOND + .55 + r.uniform(-.03, .03), 1.15)], .032, b) for x in np.arange(-33.4, 46, 9.)]


def route(r):
    e = lie(bpy.data.objects.new("route", None)); p = peinture(); O = [nappe("chaussee", -30, 45, .25, BORD, FOND, .06, goudron()), nappe("rive", -30, 45, .25, BORD + .16, BORD + .28, .06, p, .0015), nappe("rive2", -30, 45, .25, FOND - .28, FOND - .16, .06, p, .0015)]
    O += [nappe("axe", x, x + 3.01, .25, AXE - .06, AXE + .06, .06, p, .0015) for x in np.arange(-26.5, 40, 6.5)]; t = terre(); O += [nappe("bas-cote", -30, 45, .035, -5.2, BORD, .03, t), nappe("bas-cote2", -30, 45, .06, FOND, FOND + 5, .06, t), herbe(150000, -8, 12, [(-3.6, BORD)], r), herbe(110000, -26, 40, [(FOND, FOND + 2.2)], r), graviers(9000, r)] + jalons(r)
    for o in O: o.parent = e
    return e


def pose(D):
    """Le cycliste sur sa route, avec le filé du sol et des roues."""
    bpy.context.scene.render.fps = 24; bpy.context.scene.frame_set(1); b = lie(bpy.data.objects.new("base", None)); b.rotation_euler = (0, math.radians(-PENTE), math.radians(-CAP)); e, R = fait_venir(D + "/cycliste.blend"); e.rotation_euler[2] = math.radians(90); z = bas_de([o for o in R if o.get("tourne")]); e.location.z = -z + .001 + float(profil(np.array([0.]), np.array([0.]))[0]); e.parent = b; roule(R, e); return b, R


if __name__ == "__main__":
    D, sortie, forme = sys.argv[1:4]; l = int(sys.argv[4]) if len(sys.argv) > 4 else 960; spp = int(sys.argv[5]) if len(sys.argv) > 5 else 32; bpy.ops.wm.read_factory_settings(use_empty=True); b, R = pose(D)
    if forme == "silhouette":  # la forme seule, vue du même endroit : elle doit dire le sport sans rien d'autre
        m, N, L, _ = nodes("ombre"); k = N.new("ShaderNodeEmission"); k.inputs[0].default_value = (.0022, .0031, .0045, 1); L.new(k.outputs[0], [n for n in N if n.type == "OUTPUT_MATERIAL"][0].inputs[0]); bpy.context.view_layer.material_override = m; w = bpy.data.worlds.new("blanc"); w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (.9, .9, .88, 1); bpy.context.scene.world = w
        camera((.09, -9.6, .95), (.09, 0, .86), 36 * 9.6 / 2.3); rendu(sortie, l, l, spp, look="None"); sys.exit()
    haut = forme == "haut"; s = route(np.random.default_rng(3)); s.parent = b; anime(s, "location", 0, -VITESSE / 24)
    chaine(MINUTES, 104 if not haut else 60, 34, 120, -8, 20 if not haut else 16, (.085, .098, .115), ((.95, .43, .17), .66, .98, .08)); ciel_aube(force=.42)
    soleil((.95, 1.35, .42), 6.5, (1, .66, .38), 1.0); lisere(soleil((1.25, .95, .34), 7, (1, .64, .36), 1.0), R); soleil((-1., .85, .50), 5, (1, .74, .52), 3); soleil((-.6, -1, .7), .42, (.62, .74, 1), 20)
    # le cycliste tient dans le bas de l'image : le haut est du ciel, pour le texte de la page
    if haut: camera((.09, -9.6, .95), (.09, 0, .94), 36 * 9.6 / 2.2).data.sensor_fit = "HORIZONTAL"
    else: camera((.34, -9.6, .95), (.34, 0, 1.29), 36 * 9.6 / 6.2)
    rendu(sortie, l, int(l * dict(large=.5, haut=1.1)[forme]), spp, pose=POSE)
