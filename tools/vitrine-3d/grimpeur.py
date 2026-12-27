"""Le grimpeur, vu de dos : ses mains et ses pieds sont posés sur de vraies prises, le bassin est près du mur."""
import os, sys, math
import numpy as np, bpy
from corps import *; from capture import angles; from atelier import *; from tenues import *

MUR = -.36  # le rocher moyen, devant le bassin
PRISES = {"R": (-.24, MUR + .035, 1.985), "L": (.33, MUR + .035, 1.43), "pR": (-.20, MUR + .07, .02), "pL": (.40, MUR + .08, .47)}


def batir():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    c = charger(sexe="male", muscle=.78, poids=.24, taille=.52, origines={"caucasian": 1.}, vieux=.42); p = {}; ch = c.tete["foot.L"][2]
    p["bassin"] = rot(Z, -8) @ rot(Y, 7) @ rot(X, -4); p["thorax"] = rot(Z, -15) @ rot(Y, 11) @ rot(X, -7); p["tete"] = rot(Z, -16) @ rot(Y, 6) @ rot(X, -36); p["origine"] = (-.02, .015, .015)
    for k, sg in (("L", 1), ("R", -1)):
        q = np.array(PRISES[k]); d = unit([.10 * -sg, -.50, .86]); n = unit([0, -.86, -.50]); p[f"paume.{k}"] = (d, n); p[f"main_vers.{k}"] = q - d * .105 + np.array([0, .030, -.012]); p[f"doigts.{k}"] = ((10, 14, 20), (20, 58, 22), (18, 62, 24), (20, 60, 24), (24, 54, 22)); p[f"ecart.{k}"] = -3
    p["coude.L"] = (.55, .35, -1); p["coude.R"] = (-.75, .55, -.6)
    for k, f, dr in (("R", "pR", (-.22, -1, .16)), ("L", "pL", (.45, -1, .10))): d = unit(dr); q = np.array(PRISES[f]); p[f"pied.{k}"] = (d, Z); p[f"pied_vers.{k}"] = q - d * .135 + np.array([0, 0, ch + .010]); p[f"orteils.{k}"] = 4
    p["genou.R"] = (-.35, -1, 0); p["genou.L"] = (1.1, -.75, .35); c.poser(p); q = dict(p)
    for k in "LR": q[f"cuisse.{k}"] = c.T[f"lowerleg01.{k}"] - c.T[f"upperleg01.{k}"]; q[f"jambe.{k}"] = c.T[f"foot.{k}"] - c.T[f"lowerleg01.{k}"]; q[f"bras.{k}"] = c.T[f"lowerarm01.{k}"] - c.T[f"upperarm01.{k}"]; q[f"avant.{k}"] = c.T[f"wrist.{k}"] - c.T[f"lowerarm01.{k}"]; print(k, "écart main", np.round(np.linalg.norm(c.T[f"wrist.{k}"] - p[f"main_vers.{k}"]), 3), "pied", np.round(np.linalg.norm(c.T[f"foot.{k}"] - p[f"pied_vers.{k}"]), 3))
    print("angles", angles(q)); return c, p


def bruit2(x, z, graine=0):
    """Bruit de valeur lissé, vectorisé."""
    i, j = np.floor(x).astype(int), np.floor(z).astype(int); u, v = x - i, z - j; u, v = u * u * (3 - 2 * u), v * v * (3 - 2 * v)
    h = lambda a, b: np.modf(np.abs(np.sin(a * 127.1 + b * 311.7 + graine * 74.7) * 43758.5453))[0]
    return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v


def roche_y(x, z, prises=PRISES):
    """Le relief du mur : grandes facettes, strates, fissure, et une bosse sous chaque appui."""
    f = sum(bruit2(x * 1.6 * 2 ** k + 3.1, z * 1.1 * 2 ** k + 7.7, k) / 2 ** k for k in range(3)) / 1.75; st = np.abs(bruit2(x * .9 + 5, z * 5 + .6 * bruit2(x * 2, z * 2, 9), 4) - .5) * 2; fin = sum(bruit2(x * 9 * 2 ** k, z * 9 * 2 ** k, 20 + k) / 2 ** k for k in range(4)) / 1.9
    y = MUR - .30 + .42 * f - .10 * (1 - st) ** 6 + .05 * fin; fi = np.abs(x + .52 + .05 * np.sin(z * 3) + .03 * bruit2(z * 6, z * 0, 3)); y -= .14 * np.exp(-(fi / .022) ** 2); corps = np.exp(-((x - .03) / .55) ** 4 - ((z - 1.05) / 1.15) ** 4); y = y * (1 - .75 * corps) + (MUR - .06 + .05 * fin + .05 * f - .03 * (1 - st) ** 6) * .75 * corps
    bord = np.abs(x - .05 + .10 * (bruit2(z * 1.7, z * 0, 12) - .5) * 2) + .16 * np.clip(z - 1, -2, 3) * .5; y -= 3.4 * np.clip((bord - .60) / .62, 0, 9) ** 1.5 + 1.5 * np.clip((z - 2.55) / .8, 0, 3) ** 1.7 * (1 + .8 * f)  # un éperon : les bords fuient
    for k, (a, b, h) in prises.items():
        L, H = (.085, .030) if k[0] != "p" else (.09, .035); u = (x - a) / L; dz = z - h; g = np.exp(-u ** 4) * np.where(dz > 0, np.exp(-(dz / .010) ** 2), np.exp(-(dz / (H * 2.2)) ** 2)); y = np.maximum(y, y * (1 - g) + (b + .012) * g)
    return y


def rocher(l=(-2.3, 2.4), h=(-3.2, 4.3), pas=.0135):
    X_, Z_ = np.meshgrid(np.arange(*l, pas), np.arange(*h, pas)); Y_ = roche_y(X_, Z_); n, m = X_.shape; V = np.stack([X_, Y_, Z_], -1).reshape(-1, 3); i = np.arange((n - 1) * m).reshape(n - 1, m)[:, :-1].ravel(); F = np.c_[i, i + 1, i + m + 1, i + m][:, ::-1]
    me = bpy.data.meshes.new("rocher"); me.from_pydata(V.tolist(), [], F.tolist()); me.shade_smooth(); o = lie(bpy.data.objects.new("rocher", me)); mt, N, L, b = nodes("calcaire"); tc = N.new("ShaderNodeTexCoord"); c = melange(N, L, rampe(N, L, bruit(N, L, tc, 2.2, 8), .35, .65), (.30, .275, .245), (.46, .43, .39)); c = melange(N, L, rampe(N, L, bruit(N, L, tc, 5, 10, .7), .55, .72, 0, .7), c, (.17, .15, .135)); c = melange(N, L, rampe(N, L, bruit(N, L, tc, 1.4, 6), .60, .75, 0, .45), c, (.42, .29, .17))
    L.new(c, b.inputs["Base Color"]); b.inputs["Roughness"].default_value = .92; relief(N, L, b, bruit(N, L, tc, 26, 10, .72), .75, .012); relief(N, L, b, bruit(N, L, tc, 140, 6, .7), .4, .003); me.materials.append(mt); return o


def habiller(c, p):
    s = Personne(c, peau((.46, .27, .185), sueur=.3)); r = reperes(c); ha, ge, ch, ep = r["ha"], r["ge"], r["ch"], r["ep"]
    pan = bas(s, tissu((.115, .125, .115), "pantalon", rough=.85, transl=.03, maille=1700), .84, .022, .0, "pantalon", 16, .5, serre_bas=True, suivi=.22); t = tee(s, tissu((.33, .085, .045), "tee", transl=.18), .60, .012, .017)
    # baudrier : ceinture et tours de cuisse
    noir = tissu((.030, .033, .038), "sangle", rough=.7, transl=0, maille=2400); zt = r["taille"] - .035; bas_ = lambda k, dz: [((0, 0, zt + k), (0, .12, 1)), ((0, 0, zt - k), (0, -.12, -1))]
    ce = sangle(s, "ceinture", bas_(.032, 0), noir, .019, .007, garde=lambda q: abs(q[0]) < .27); cu = []
    for g in (1, -1): zc = ha[2] - .070; cu.append(sangle(s, "cuisse", [((ha[0] * g, 0, zc + .024), (-g * .55, 0, 1), lambda q, g=g: q[0] * g > 0), ((ha[0] * g, 0, zc - .024), (g * .55, 0, -1), lambda q, g=g: q[0] * g > 0)], noir, .022, .006, garde=lambda q, g=g: .004 < q[0] * g < ha[0] + .13))  # sans la main, à la même hauteur au repos
    s.simule(vent=((1, 0, .1), .8, .3)); s.dessus(t, pan); s.ourlet(t, .0015); s.ourlet(pan, .0016)
    s.dessus(ce, t, .004, 3); s.dessus(ce, pan, .004, 3); [s.dessus(q, pan, .004, 3) for q in cu]
    s.modele(); s.cache(lambda q: q[2] > .055 and not (ha[2] - .30 < q[2] < ep[2] - .10 and abs(q[0]) < ep[0] - .05))
    for k in "LR": s.chaussure(k, matiere((.055, .16, .20), "daim", .85, grain=(300, .5, .001)), matiere((.02, .02, .022), "gomme", .75), None, h=(.005, .004), marge=.0025, tige=.066)
    s.yeux((.10, .14, .16)); ch_ = (.10, .075, .055); courts(s, ch_, 70000, .024, gris=.5, recul=.006, couche=.72); casque(s, c, (.66, .67, .65), matiere((.05, .06, .07), "jonc", .6), noir); s.sourcils(poil((.13, .10, .08), "sourcil")); barbe(s, (.10, .075, .055), 9000, .006, gris=.6)
    # sac à magnésie, dans le dos, et matériel sur les porte-matériel
    tis = tissu((.07, .19, .22), "sac", rough=.8, transl=0); n = 40; A = []
    for z, q in ((-.075, .012), (-.074, .036), (-.066, .046), (-.02, .049), (.050, .050), (.062, .0505), (.066, .0485), (.060, .046), (.0, .044)): A.append([(q * math.cos(a), q * .82 * math.sin(a), z) for a in np.linspace(0, 2 * np.pi, n, endpoint=False)])
    sac = loft("sac", A, tis); dos = c.V[c.grp["body"]]; yb = dos[(np.abs(dos[:, 2] - zt) < .02) & (np.abs(dos[:, 0]) < .05)][:, 1].max(); sac.location = (.035, yb + .072, zt - .085); bpy.context.view_layer.update(); s.rigide(sac, "spine05"); subdiv(sac, 1); w = tube("cordon", [(-.012, 0, 0), (0, .004, .034), (.012, 0, 0)], .0016, noir); w.location = (.035, yb + .040, zt - .034); bpy.context.view_layer.update(); s.rigide(w, "spine05")
    alu = matiere((.62, .64, .66), "alu", .28, metal=1, var=.04); orange = matiere((.75, .26, .05), "sangle-degaine", .8)
    for i, (x, y) in enumerate(((.150, .055), (.158, .020), (.160, -.015), (-.150, .055), (-.158, .02))):  # dégaines
        g = 1 if x > 0 else -1
        for dz in (0, -.115):
            m = tube("mousqueton", [(0, .010, -.002), (0, .013, -.030), (0, .004, -.050), (0, -.008, -.046), (0, -.011, -.012), (0, -.002, .004)], .0042, alu, cyc=True); m.location = (x + g * .012, y, zt - .045 + dz); bpy.context.view_layer.update(); s.rigide(m, "root")
        d = boite("degaine", (.0035, .015, .072), orange); d.location = (x + g * .012, y, zt - .045 - .082); bpy.context.view_layer.update(); s.rigide(d, "root")
    # la corde part du nœud d'encordement et pend
    f = c.point("root", (0, dos[(np.abs(dos[:, 2] - zt) < .02)][:, 1].min() - .035, zt - .07)); cor = matiere((.62, .74, .12), "corde", .85, grain=(700, .6, .0012)); tube("corde", [f, f + [.01, -.015, -.10], f + [.07, .03, -.42], f + [.085, .05, -.9], f + [.07, .06, -1.6], f + [.10, .05, -2.4]], .0049, cor); return s


if __name__ == "__main__":
    c, p = batir(); s = habiller(c, p); rocher(); s.points(); bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(sys.argv[1]) + ".blend")
