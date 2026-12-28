"""Regarder un modèle : voir.py modele.blend sortie.png vue[,vue] [largeur] [spp]. Vues : cote, dos, face, trois, tete, pied. « jour » ou « contre » en dernier argument, « velo » pour un cadre large."""
import sys, os, json, bpy, numpy as np, math
from lumiere import *
from mathutils import Vector
a = sys.argv; bpy.ops.wm.open_mainfile(filepath=a[1]); vues = a[3].split(","); l = int(a[4]) if len(a) > 4 else 420; spp = int(a[5]) if len(a) > 5 else 32; contre = len(a) > 6 and a[6] == "contre"
pts = np.array([o.matrix_world @ Vector(v) for o in bpy.data.objects if o.type in ("MESH", "CURVES") and o.name != "rocher" and not o.hide_render for v in o.bound_box]); lo, hi = pts.min(0), pts.max(0); m = (lo + hi) / 2; h = max(hi[2] - lo[2], (hi - lo)[:2].max())
bpy.ops.mesh.primitive_plane_add(size=60, location=(m[0], m[1], lo[2] - (.12 if "vol" in a else 0))); g = bpy.data.materials.new("sol"); g.use_nodes = True; g.node_tree.nodes["Principled BSDF"].inputs[0].default_value = (.18, .17, .16, 1); bpy.context.object.data.materials.append(g)
ciel("sunrise" if contre else "forest", .5 if contre else .8, 0); D = {"cote": (1, 0, .05), "gauche": (1, 0, .05), "droite": (-1, 0, .05), "dos": (.25, 1, .1), "face": (.2, -1, .05), "trois": (.8, -.7, .1), "arriere": (.75, .75, .15), "avantd": (-.8, -.7, .1), "arriered": (-.75, .75, .15)}
im = []
for v in vues:
    if v in D: d = Vector(D[v]).normalized(); c = Vector(m); r = h * 2.9; mm = 85; asp = 1. if "velo" in a else 1.3
    elif v.startswith("@"):  # @os:vue:taille
        k, w, t = v[1:].split(":"); c = Vector(json.loads(bpy.context.scene["points"])[k]); d = Vector(D[w]).normalized(); r = float(t) * 6; mm = 200; asp = 1
    else:
        nom = {"tete": "cheveux", "pied": "chaussure", "buste": "debardeur"}[v.split("-")[0]]; o = [x for x in bpy.data.objects if x.name.startswith(nom)][0]; b = np.array([o.matrix_world @ Vector(x) for x in o.bound_box]); c = Vector(b.mean(0)); d = Vector(D[v.split("-")[1] if "-" in v else "cote"]).normalized(); r = max(np.ptp(b, axis=0)) * 5; mm = 110; asp = 1
    cam = camera(c + d * r, c, mm); s = soleil((-d.x + .35, -d.y + .2, .45) if contre else (d.x + .7, d.y - .5, 1), 5 if contre else 3); rendu(a[2].replace(".png", f"-{v.replace(chr(58), chr(95))}.png"), l, int(l * asp), spp); im.append(a[2].replace(".png", f"-{v.replace(chr(58), chr(95))}.png")); bpy.data.objects.remove(cam); bpy.data.objects.remove(s)
from PIL import Image
I = [Image.open(x).convert("RGB") for x in im]; W = sum(i.width for i in I); P = Image.new("RGB", (W, max(i.height for i in I))); x = 0
for i in I: P.paste(i, (x, 0)); x += i.width
P.save(a[2])
