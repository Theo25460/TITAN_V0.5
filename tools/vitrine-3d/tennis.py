"""Le service au tennis, à l'armé. Angles de référence : buste incliné de 25°, genou avant fléchi de 64° (Jacquier-Bret et Gorce, 2024)."""
import os, sys, math
import numpy as np, bpy
from corps import *; from capture import angles; from atelier import *; from tenues import *


def batir():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    c = charger(sexe="male", muscle=.95, poids=.28, taille=.66, origines={"african": 1.}, vieux=.0)
    ch = c.tete["foot.L"][2]; ha = c.tete["upperleg01.L"]; p = {}
    p["bassin"] = rot(Z, 14) @ rot(Y, -7) @ rot(X, 4); p["thorax"] = rot(Z, 4) @ rot(Y, -25) @ rot(X, -9)   # +X : vers le filet ; la gauche monte
    p["tete"] = rot(Z, 26) @ rot(Y, -30) @ rot(X, -34); p["origine"] = (.10, -.03, -.118)
    p["pied_vers.L"] = (.235, .055, ch + .075); p["pied_vers.R"] = (-.070, .110, ch + .118); p["genou.L"] = (.60, -1, .1); p["genou.R"] = (.55, -1, .1)
    for k, d in (("L", (.52, -.80, -.42)), ("R", (.26, -.62, -.80))): d = unit(d); p[f"pied.{k}"] = (d, Z); p[f"orteils.{k}"] = 27 if k == "L" else 50
    # bras de lancer : tendu vers la balle ; bras armé : coude à hauteur d'épaule, avant-bras dressé
    p["bras.L"] = (.40, -.20, .92); p["avant.L"] = (.30, -.22, .97); d = unit([.26, -.28, .96]); p["paume.L"] = (d, unit(np.array([.75, -.30, .20]))); p["doigts.L"] = ((4, 6, 8), (6, 10, 6), (4, 8, 5), (5, 10, 6), (10, 14, 8)); p["ecart.L"] = 1
    p["bras.R"] = unit(p["thorax"] @ np.array([-.94, .30, -.02])); p["avant.R"] = unit(np.array([-.36, -.24, .90])); d = unit([-.05, -.32, .94]); p["paume.R"] = (d, unit(np.array([.80, -.55, -.35]))); p["doigts.R"] = ((22, 26, 22), (52, 56, 26), (62, 60, 30), (66, 62, 30), (68, 60, 32)); p["ecart.R"] = -4
    c.poser(p); q = dict(p); 
    for k in "LR": q[f"cuisse.{k}"] = c.T[f"lowerleg01.{k}"] - c.T[f"upperleg01.{k}"]; q[f"jambe.{k}"] = c.T[f"foot.{k}"] - c.T[f"lowerleg01.{k}"]
    print("angles", angles(q), "épaule", round(math.degrees(math.acos(np.clip(unit(p["bras.R"]) @ (p["thorax"] @ -Z), -1, 1))))); return c, p


def tension(o, a, b, large=.115, creux=.022):
    """Les plis d'un maillot tiré entre deux points : ils partent en éventail du bras levé vers la hanche opposée, et se creusent dans la maille."""
    me = o.data; n = len(me.vertices); V = np.empty(n * 3); me.vertices.foreach_get("co", V); V = V.reshape(-1, 3); N = np.empty(n * 3); me.vertices.foreach_get("normal", N); N = N.reshape(-1, 3); d = b - a; L = np.linalg.norm(d); d = d / L; cote = unit(np.cross(d, [0, 1, 0])); q = V - a; t = q @ d / L; u = q @ cote; r = np.random.default_rng(2)
    ouvre = .45 + .75 * np.clip(t, 0, 1.2); h = np.zeros(n)
    for k in range(5): f = 1 / (large * r.uniform(.55, 1.5)); ph = r.uniform(0, 6.28); w = np.sin(u / ouvre * f * 2 * np.pi + ph + 1.6 * np.sin(t * r.uniform(2, 5) + ph) + (2.2 if N[:, 1].mean() > 9 else 0)); h += r.uniform(.5, 1) * (1 - np.abs(w)) ** 2.2
    h = h / 3.2 - .25; env = np.exp(-((t - .35) / .55) ** 2) * np.exp(-(u / .22) ** 2) * np.clip(t * 6 + .3, 0, 1); bas_ = .55 * np.exp(-((V[:, 2] - V[:, 2].min() - .07) / .07) ** 2) * (1 - np.abs(np.sin(np.arctan2(V[:, 1], V[:, 0]) * 7 + V[:, 2] * 22))) ** 1.6
    E = np.empty(len(me.edges) * 2, int); me.edges.foreach_get("vertices", E); E = E.reshape(-1, 2); val = np.bincount(E.ravel(), minlength=n).clip(1)[:, None]
    def lisse(x, k):  # adoucit de proche en proche, sans toucher aux bords cousus
        for _ in range(k): y = np.zeros_like(x); np.add.at(y, E[:, 0], x[E[:, 1]]); np.add.at(y, E[:, 1], x[E[:, 0]]); x = .5 * x + .5 * y / val
        return x
    W = lisse(V, 60); creve = np.linalg.norm(V - W, axis=1); g = np.clip((creve - .010) / .006, 0, 1)[:, None]; g = np.clip(lisse(g, 6) * 2, 0, 1); seul = np.zeros(n); faces = {}
    for p in me.polygons:
        for k in p.edge_keys: faces[k] = faces.get(k, 0) + 1
    for (i, j), k in faces.items(): seul[[i, j]] = np.maximum(seul[[i, j]], k == 1)
    g = g * (1 - np.clip(lisse(seul[:, None], 40) * 8, 0, 1)); V = V * (1 - g) + W * g  # un pli replié sur lui-même s'ouvre
    V = V + lisse(N, 8) * lisse((creux * (h * env + bas_))[:, None], 3); me.vertices.foreach_set("co", V.ravel()); me.update()


def habiller(c, p):
    s = Personne(c, peau((.150, .072, .042), sueur=.45, sang=.02)); r = reperes(c); blanc = tissu((.78, .79, .80), "tee", transl=.30); nuit = tissu((.022, .030, .046), "short", transl=.08)
    sh = bas(s, nuit, .36, .030, -.012, "short"); t = tee(s, blanc, .56, -.045, .034, raideur=9, pli=.10); so = chaussettes(s, tissu((.76, .77, .78), "chaussette", transl=0), .062)
    s.simule(vent=((-1, .2, .1), 1.2, .2)); s.dessus(t, sh); s.repasse(t); s.repasse(sh); tension(t, c.T["upperarm01.L"] + [.0, 0, -.05], c.T["upperleg01.R"] + [-.04, 0, .06]); s.ourlet(t, .0015); s.ourlet(sh, .0017)
    zc = r["ch"][2]; ep = r["ep"]; s.modele(); s.cache(lambda q: q[2] > zc + .10 and not (r["ha"][2] - .22 < q[2] < ep[2] - .10 and abs(q[0]) < ep[0] - .05))
    for k in "LR": s.chaussure(k, tissu((.76, .77, .78), "tige", transl=0, maille=520, rough=.7), matiere((.72, .73, .74), "mousse", .6, grain=(90, .5, .0012), var=.08), matiere((.62, .64, .66), "lacet", .8), h=(.026, .017), gomme=matiere((.03, .10, .13), "gomme", .7), marge=.006, renfort=matiere((.10, .30, .36), "renfort", .45, coat=.2))
    balle = c.point("finger3-3.L", c.bout["finger3-3.L"]) + np.array([.26, -.10, .62]); s.yeux((.035, .018, .010), vers=balle, blanc=(.40, .36, .33)); noir = (.012, .009, .008); courts(s, noir, 90000, .010, boucle=.0016, r0=.00007); s.sourcils(poil(noir, "sourcil")); barbe(s, noir, 5000, .0016)
    # la raquette dans la main fermée
    k = "wrist.R"; W = c.L[k]; m2, m5 = c.tete["finger2-1.R"], c.tete["finger5-1.R"]; h0 = unit(c.tete["finger3-1.R"] - c.tete[k]); pal = W @ c.paume0; lon = W @ h0; tra = unit(W @ (m2 - m5)); ce = c.point(k, (m2 + m5) / 2) + pal * .030 - lon * .004
    ax = unit(tra * .84 + lon * .52); face = unit(np.cross(ax, pal)); R = np.c_[unit(np.cross(face, ax)), face, ax]; o3 = raquette(matiere((.035, .045, .055), "cadre", .28, coat=.6), matiere((.80, .82, .70), "cordes", .5), matiere((.05, .05, .055), "grip", .85, grain=(260, .5, .001)))
    print("raquette vers", ax.round(2))
    for o in o3: monte(o, (R, ce - ax * .085))
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=.0335, location=balle); o = bpy.context.object; o.name = "balle"; o.data.shade_smooth(); o.data.materials.append(matiere((.62, .78, .08), "balle", .95, grain=(500, .8, .002)))
    return s


if __name__ == "__main__":
    c, p = batir(); s = habiller(c, p); s.points(); bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(sys.argv[1]) + ".blend")
