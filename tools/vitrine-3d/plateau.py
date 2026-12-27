"""Le soulevé de terre sur un plateau de bois posé sur la crête, à l'aube : le même ciel, le même soleil et la même chaîne de montagnes que l'accueil.
plateau.py dossier_des_modeles sortie.png large|haut|silhouette|vue=x,y,z,largeur[,hauteur visée] [largeur] [échantillons]
Le plateau : 2,44 m de côté, du bois au milieu, des dalles de caoutchouc sous les disques, dans un cadre d'acier."""
import sys, math
import numpy as np, bpy
from atelier import *; from lumiere import *; from grimpeur import bruit2; from annee import MINUTES
from tenues import boite
from scene import fait_venir, chaine, ciel_aube, lisere, crete_bruit
from route import nappe, herbe, terre

CAP = 43.  # l'athlète de trois quarts : le visage, la barre et les deux piles de disques
COTE, BOIS, HAUT = 2.44, 1.22, .040


def loin(x, y):
    """À quelle distance du plateau on se trouve."""
    c, s = math.cos(math.radians(CAP)), math.sin(math.radians(CAP)); u, v = np.abs(x * c + y * s), np.abs(-x * s + y * c); return np.maximum(u, v) - COTE / 2 - .03


def profil(x, y):
    """Une terrasse à peu près plane, le vide derrière et la pente devant."""
    d = np.clip(loin(x, y), 0, 99); r = np.clip((d - .05) / .8, 0, 1); f = crete_bruit(x * .5 + 9, y * .5, 5, 1, 30) - .5
    return -HAUT - .004 + r * f * .26 + np.clip(d / .15, 0, 1) * .016 * (bruit2(x * 11, y * 11, 41) - .5) - .40 * np.clip((y - 2.6) / 1.2, 0, 9) ** 1.5 - .12 * np.clip((-y - 2.6) / 1.2, 0, 9) ** 1.4


def bois():
    """Des lames de bouleau huilé : le fil dans la longueur, un ton par lame, l'usure sous les pieds."""
    m, N, L, b = nodes("bois-plateau"); tc = N.new("ShaderNodeTexCoord"); at = N.new("ShaderNodeObjectInfo"); mp = N.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (14, .8, 14); L.new(tc.outputs["Object"], mp.inputs[0]); dec = N.new("ShaderNodeVectorMath"); dec.operation = "ADD"; mu = N.new("ShaderNodeMath"); mu.operation = "MULTIPLY"; mu.inputs[1].default_value = 40; L.new(at.outputs["Random"], mu.inputs[0]); L.new(mp.outputs[0], dec.inputs[0]); L.new(mu.outputs[0], dec.inputs[1])
    n = N.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = 2.2; n.inputs["Detail"].default_value = 9; n.inputs["Roughness"].default_value = .62; n.inputs["Distortion"].default_value = .6; L.new(dec.outputs[0], n.inputs["Vector"]); c = melange(N, L, rampe(N, L, n.outputs[0], .36, .66), (.145, .082, .042), (.30, .19, .105)); c = melange(N, L, rampe(N, L, at.outputs["Random"], 0, 1, 0, .38), c, (.11, .062, .034)); c = melange(N, L, rampe(N, L, bruit(N, L, tc, 5, 8, .7), .55, .75, 0, .35), c, (.36, .33, .29)); L.new(c, b.inputs["Base Color"])
    L.new(rampe(N, L, bruit(N, L, tc, 7, 7), .3, .7, .38, .62), b.inputs["Roughness"]); relief(N, L, b, n.outputs[0], .12, .0006); return m


def caoutchouc():
    """Des dalles de granulés noirs, marquées par les disques."""
    m, N, L, b = nodes("dalle"); tc = N.new("ShaderNodeTexCoord"); v = N.new("ShaderNodeTexVoronoi"); v.inputs["Scale"].default_value = 210; L.new(tc.outputs["Object"], v.inputs["Vector"]); s = N.new("ShaderNodeSeparateColor"); L.new(v.outputs["Color"], s.inputs[0]); c = melange(N, L, rampe(N, L, s.outputs[0], .90, .93), (.017, .018, .020), (.10, .10, .11)); c = melange(N, L, rampe(N, L, bruit(N, L, tc, 3.5, 8, .7), .5, .75, 0, .5), c, (.075, .070, .064)); L.new(c, b.inputs["Base Color"]); b.inputs["Roughness"].default_value = .82; relief(N, L, b, v.outputs["Distance"], .5, .0016); return m


def plateau():
    r = np.random.default_rng(8); b, g = bois(), caoutchouc(); fer = matiere((.045, .048, .054), "cadre", .45, grain=(300, .3, .0004)); O = []; n = 8; l = BOIS / n
    for i in range(n): o = boite("lame", (l - .0016, COTE - .004, HAUT), b, .0012); o.location = (-BOIS / 2 + l * (i + .5), 0, -HAUT / 2 + r.uniform(-.0004, .0004)); O.append(o)
    c = (COTE - BOIS) / 2
    for sg in (1, -1):
        for j in range(2): o = boite("dalle", (c - .002, COTE / 2 - .003, HAUT), g, .003); o.location = (sg * (BOIS + c) / 2, (j - .5) * COTE / 2, -HAUT / 2 - .0008); O.append(o)
    for x, y, a, d in ((COTE / 2 + .014, 0, .026, COTE + .054), (-COTE / 2 - .014, 0, .026, COTE + .054), (0, COTE / 2 + .014, COTE, .026), (0, -COTE / 2 - .014, COTE, .026)): o = boite("cadre", (a, d, HAUT + .006), fer, .002); o.location = (x, y, -HAUT / 2 + .001); O.append(o)
    return O


def craie(k=420):
    """Un peu de magnésie tombée des mains sur le bois."""
    r = np.random.default_rng(12); a = r.uniform(0, 6.28, k); d = np.abs(r.normal(0, .10, k)); sg = r.choice([-1, 1], k); P = np.c_[sg * .31 + d * np.cos(a), -.062 + d * np.sin(a), np.full(k, .0004)]; P = P[np.abs(P[:, 0]) < BOIS / 2]; q = r.uniform(.0006, .0022, len(P)); t = np.linspace(0, 6.28, 7)[:-1]; V = (P[:, None] + np.stack([np.cos(t), np.sin(t), 0 * t], -1)[None] * (q[:, None] * r.uniform(.5, 1.4, (len(P), 6)))[:, :, None]).reshape(-1, 3); F = np.arange(len(P) * 6).reshape(-1, 6)
    return maille("craie", V, F, matiere((.62, .61, .58), "craie", .95), False)


if __name__ == "__main__":
    D, sortie, forme = sys.argv[1:4]; l = int(sys.argv[4]) if len(sys.argv) > 4 else 960; spp = int(sys.argv[5]) if len(sys.argv) > 5 else 32; bpy.ops.wm.read_factory_settings(use_empty=True)
    b = lie(bpy.data.objects.new("base", None)); b.rotation_euler = (0, 0, math.radians(CAP)); e, R = fait_venir(D + "/souleve.blend"); e.parent = b; bpy.context.view_layer.update(); g = bpy.context.evaluated_depsgraph_get()
    e.location.z = -min((o.matrix_world @ v.co).z for o in R if o.name.startswith("chaussure") and o.type == "MESH" for v in o.evaluated_get(g).data.vertices) + .0002
    vise = .74
    if forme == "silhouette":  # la forme seule, vue du même endroit : elle doit dire le sport sans rien d'autre
        m, N, L, _ = nodes("ombre"); k = N.new("ShaderNodeEmission"); k.inputs[0].default_value = (.0022, .0031, .0045, 1); L.new(k.outputs[0], [n for n in N if n.type == "OUTPUT_MATERIAL"][0].inputs[0]); bpy.context.view_layer.material_override = m; w = bpy.data.worlds.new("blanc"); w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (.9, .9, .88, 1); bpy.context.scene.world = w
        camera((0, -9.6, 1.05), (0, 0, vise), 36 * 9.6 / 2.3); rendu(sortie, l, l, spp, look="None"); sys.exit()
    haut = forme == "haut"
    for o in plateau() + [craie()]: o.parent = b
    t = terre(); r = np.random.default_rng(3); nappe("terrasse", -9, 10, .035, -5.2, 7, .035, t, profil=profil); herbe(230000, -8, 9, [(-4.2, 5.)], r, profil, loin)
    chaine(MINUTES, 104 if not haut else 60, 34, 120, -8, 20 if not haut else 16, (.085, .098, .115), ((.95, .43, .17), .66, .98, .08)); ciel_aube(force=.42)
    soleil((.95, 1.35, .42), 6.5, (1, .66, .38), 1.0); lisere(soleil((1.25, .95, .34), 7, (1, .64, .36), 1.0), R); soleil((-1., .85, .50), 5, (1, .74, .52), 3); soleil((-.6, -1, .7), .42, (.62, .74, 1), 20); lisere(soleil((.9, -1, .55), .55, (1, .80, .64), 25), R)  # le visage et la barre se lisent, le décor ne change pas
    if forme.startswith("vue="):
        v = [float(x) for x in forme[4:].split(",")]; c = np.array([0, 0, v[4] if len(v) > 4 else vise]); d = np.array(v[:3]); camera(c + d, c, 36 * np.linalg.norm(d) / v[3]); rendu(sortie, l, int(l * .6), spp); sys.exit()
    if haut: camera((0, -9.6, 1.05), (0, 0, .92), 36 * 9.6 / 2.25).data.sensor_fit = "HORIZONTAL"
    else: camera((.25, -9.6, 1.05), (.25, 0, 1.29), 36 * 9.6 / 6.2)
    rendu(sortie, l, int(l * dict(large=.5, haut=1.1)[forme]), spp)
