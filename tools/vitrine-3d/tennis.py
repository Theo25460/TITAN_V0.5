"""Le service au tennis, à l'armé. Angles de référence : buste incliné de 25°, genou avant fléchi de 64° (Jacquier-Bret et Gorce, 2024)."""
import os, sys, math
import numpy as np, bpy
from corps import *; from capture import angles; from atelier import *; from tenues import *


def batir():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    c = charger(sexe="male", muscle=.80, poids=.28, taille=.66, origines={"african": 1.}, vieux=.0)
    ch = c.tete["foot.L"][2]; ha = c.tete["upperleg01.L"]; p = {}
    p["bassin"] = rot(Z, 14) @ rot(Y, -7) @ rot(X, 4); p["thorax"] = rot(Z, 4) @ rot(Y, -25) @ rot(X, -9)   # +X : vers le filet ; la gauche monte
    p["tete"] = rot(Z, 26) @ rot(Y, -30) @ rot(X, -34); p["origine"] = (.10, -.03, -.118)
    p["pied_vers.L"] = (.235, .055, ch + .075); p["pied_vers.R"] = (-.115, .085, ch + .070); p["genou.L"] = (.60, -1, .1); p["genou.R"] = (.55, -1, .1)
    for k, d in (("L", (.52, -.80, -.42)), ("R", (.30, -.92, -.42))): d = unit(d); p[f"pied.{k}"] = (d, Z); p[f"orteils.{k}"] = 27
    # bras de lancer : tendu vers la balle ; bras armé : coude à hauteur d'épaule, avant-bras dressé
    p["bras.L"] = (.40, -.20, .92); p["avant.L"] = (.30, -.22, .97); d = unit([.26, -.28, .96]); p["paume.L"] = (d, unit(np.array([.75, -.30, .20]))); p["doigts.L"] = ((4, 6, 8), (6, 10, 6), (4, 8, 5), (5, 10, 6), (10, 14, 8)); p["ecart.L"] = 1
    p["bras.R"] = unit(p["thorax"] @ np.array([-.94, .30, -.02])); p["avant.R"] = unit(np.array([-.36, -.24, .90])); d = unit([-.05, -.32, .94]); p["paume.R"] = (d, unit(np.array([.80, -.55, -.35]))); p["doigts.R"] = ((22, 26, 22), (52, 56, 26), (62, 60, 30), (66, 62, 30), (68, 60, 32)); p["ecart.R"] = -4
    c.poser(p); q = dict(p); 
    for k in "LR": q[f"cuisse.{k}"] = c.T[f"lowerleg01.{k}"] - c.T[f"upperleg01.{k}"]; q[f"jambe.{k}"] = c.T[f"foot.{k}"] - c.T[f"lowerleg01.{k}"]
    print("angles", angles(q), "épaule", round(math.degrees(math.acos(np.clip(unit(p["bras.R"]) @ (p["thorax"] @ -Z), -1, 1))))); return c, p


def habiller(c, p):
    s = Personne(c, peau((.150, .072, .042), sueur=.55)); r = reperes(c); blanc = tissu((.78, .79, .80), "tee", transl=.30); nuit = tissu((.022, .030, .046), "short", transl=.08)
    sh = bas(s, nuit, .36, .030, -.012, "short"); t = tee(s, blanc, .56, -.045, .024); so = chaussettes(s, tissu((.76, .77, .78), "chaussette", transl=0), .115)
    s.simule(vent=((-1, .2, .1), 1.2, .2)); s.dessus(t, sh); s.ourlet(t, .0015); s.ourlet(sh, .0017)
    zc = r["ch"][2]; ep = r["ep"]; s.cache(lambda q: q[2] > zc + .10 and not (r["ha"][2] - .22 < q[2] < ep[2] - .10 and abs(q[0]) < ep[0] - .05))
    for k in "LR": s.chaussure(k, matiere((.80, .81, .82), "tige", .55, grain=(420, .4, .0010)), matiere((.72, .73, .74), "mousse", .6), matiere((.60, .62, .64), "lacet", .8), h=(.026, .016), gomme=matiere((.03, .10, .13), "gomme", .7), marge=.007)
    s.yeux((.035, .018, .010)); noir = (.012, .009, .008); courts(s, noir, 90000, .010, boucle=.0016, r0=.00007); s.sourcils(poil(noir, "sourcil")); barbe(s, noir, 5000, .0016)
    # la raquette dans la main fermée
    k = "wrist.R"; W = c.L[k]; m2, m5 = c.tete["finger2-1.R"], c.tete["finger5-1.R"]; h0 = unit(c.tete["finger3-1.R"] - c.tete[k]); pal = W @ c.paume0; lon = W @ h0; tra = unit(W @ (m2 - m5)); ce = c.point(k, (m2 + m5) / 2) + pal * .030 - lon * .004
    ax = unit(tra * .84 + lon * .52); face = unit(np.cross(ax, pal)); R = np.c_[unit(np.cross(face, ax)), face, ax]; o3 = raquette(matiere((.035, .045, .055), "cadre", .28, coat=.6), matiere((.80, .82, .70), "cordes", .5), matiere((.05, .05, .055), "grip", .85, grain=(260, .5, .001)))
    print("raquette vers", ax.round(2))
    for o in o3: monte(o, (R, ce - ax * .085))
    b = c.point("finger3-3.L", c.bout["finger3-3.L"]) + np.array([.26, -.10, .62]); bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=.0335, location=b); o = bpy.context.object; o.name = "balle"; o.data.shade_smooth(); o.data.materials.append(matiere((.62, .78, .08), "balle", .95, grain=(500, .8, .002)))
    return s


if __name__ == "__main__":
    c, p = batir(); s = habiller(c, p); s.points(); bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(sys.argv[1]) + ".blend")
