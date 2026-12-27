"""La coureuse : une vraie course (capture CMU 127_07, 5,3 m/s), à l'instant où le pied arrière quitte le sol. Débardeur et short pris dans le vent, casquette, chaussures de trail."""
import os, sys, math
import numpy as np, bpy
from corps import *; from capture import posture, angles; from atelier import *

CMU = os.environ.get("CMU_BVH", "").rstrip("/") + "/"


def batir(prise="127_07", image=139, graine=3, vide=True):
    if vide: bpy.ops.wm.read_factory_settings(use_empty=True)
    muscles = [(f"legs/{k}-{n}-muscle-incr", v) for k in "lr" for n, v in (("lowerleg", .55), ("upperleg", .35))] + [(f"arms/{k}-{n}-muscle-incr", v) for k in "lr" for n, v in (("upperarm-shoulder", .45), ("upperarm", .30), ("lowerarm", .25))] + [("torso/torso-muscle-dorsi-incr", .35), ("stomach/stomach-tone-incr", .6)]
    c = charger(sexe="female", muscle=1., poids=.12, taille=.58, origines={"caucasian": .55, "african": .45}, vieux=.10, plus=muscles)
    p = posture(f"{CMU}{prise.split("_")[0].zfill(3)}/{prise}.bvh", image); p["tete"] = part(p["tete"], .55)
    # l'image suivante du geste, un rien plus loin : le talon arrière remonte, le genou avant finit de monter
    ax = p["bassin"] @ X; p["jambe.R"] = rot(ax, 44) @ p["jambe.R"]; p["pied.R"] = tuple(rot(ax, 36) @ v for v in p["pied.R"]); p["cuisse.L"] = rot(ax, -9) @ p["cuisse.L"]; p["jambe.L"] = rot(ax, -3) @ p["jambe.L"]
    print("angles", angles(p))
    for k in "LR": p[f"doigts.{k}"] = ((14, 22, 30),) + ((44, 62, 34), (50, 66, 36), (54, 68, 38), (58, 68, 40)); p[f"orteils.{k}"] = 0
    for k in "LR":  # la main prolonge l'avant-bras, pouce vers le haut
        d = unit(p[f"avant.{k}"]); sg = 1 if k == "L" else -1; p[f"paume.{k}"] = (d, unit(np.cross(d, Z)) * sg if abs(d[2]) < .95 else X * -sg); p[f"ecart.{k}"] = -4
    c.poser(p); return c, p


def vitesse(s, prise, image, pas=2, hz=120.):
    """La vitesse réelle de chaque point par rapport au bassin, lue dans la capture : l'objectif suit la coureuse, seuls ses membres filent."""
    from scipy.spatial import cKDTree
    b = batir(prise, image + pas, vide=False)[0]; P = s.c.peau(); W = (b.peau() - P) * hz / pas; W -= (b.T["root"] - s.c.T["root"]) * hz / pas; B = s.c.grp["body"]; t = cKDTree(P[B])
    for o in bpy.data.objects:
        if o.type != "MESH" or o.hide_render or o.name.startswith(("casquette", "visiere", "oeil", "Sphere")): continue
        V = np.array([o.matrix_world @ v.co for v in o.data.vertices]); d, i = t.query(V, k=4); w = 1 / (d + .002); w /= w.sum(1, keepdims=True); a = o.data.attributes.new("velocity", "FLOAT_VECTOR", "POINT"); a.data.foreach_set("vector", (W[B][i] * w[:, :, None]).sum(1).astype(np.float32).ravel())


def habiller(c):
    s = Personne(c, peau((.36, .20, .135), sueur=.30)); V = c.V; ep = c.tete["upperarm01.L"]; ha = c.tete["upperleg01.L"]; co = c.tete["neck01"]; taille = c.tete["spine04"][2]; ch = c.tete["foot.L"][2]
    lime = tissu((.56, .68, .10), "debardeur", transl=.40, maille=900); nuit = tissu((.016, .022, .034), "short", transl=.14, rough=.5, brillant=.2)
    # débardeur ample et léger : dos nageur, encolure basse, ourlet aux hanches
    xe = ep[0] - .022; hem = ha[2] - .035
    deb = s.coupe("debardeur", [((xe, 0, ep[2]), (1, 0, .42)), ((-xe, 0, ep[2]), (-1, 0, .42)), ((0, co[1] - .02, co[2] - .018), (0, -.36, 1)), ((0, 0, hem), (0, 0, -1))],
                  lambda p, n: .004 + .026 * np.clip((ep[2] - .10 - p[2]) / .26, 0, 1), lime, sub=2)
    s.tombe(deb, lambda p: .92 * np.clip((p[2] - (ep[2] - .022)) / .03, 0, 1), masse=.07, raideur=11, pli=.16, q=8, suivi=lambda p: .03 + .25 * np.clip((abs(p[0]) - xe + .05) / .03, 0, 1) * (p[2] > ep[2] - .10))
    zb = ha[2] - .115  # short de course, flottant, par-dessus un cuissard
    sho = s.coupe("short", [((0, 0, taille - .010), (0, .10, 1)), ((0, 0, zb), (0, 0, -1))], lambda p, n: .004 + .020 * np.clip((ha[2] + .04 - p[2]) / .14, 0, 1) * (1 if abs(p[0]) > .03 or n[0] * p[0] > 0 else .3), nuit, sub=2, garde=lambda p: abs(p[0]) < ha[0] + .13)
    s.tombe(sho, lambda p: np.clip((p[2] - (taille - .055)) / .02, 0, 1), masse=.08, raideur=12, pli=.22, q=8, suivi=.10)
    blanc = tissu((.70, .71, .70), "chaussette", transl=0); so = s.coupe("chaussettes", [((0, 0, ch + .062), (0, 0, 1))], lambda p, n: .0018, blanc, sub=1, garde=lambda p: ch - .012 < p[2] < ch + .07); s.moule(so, .0022, 1)
    s.simule(vent=((.12, 1, .10), 6., .25))
    s.dessus(deb, sho, .005, 4); s.repasse(deb); s.repasse(sho); s.ourlet(deb, .0013); s.ourlet(sho, .0013); s.ourlet(so, .0014)
    s.cache(lambda p: p[2] > ch + .045 and (p[2] > ep[2] - .05 or p[2] < zb + .05 or abs(p[0]) > xe - .045))
    for k in "LR":
        s.chaussure(k, matiere((.82, .24, .10), "tige", .7, grain=(420, .6, .0014)), matiere((.84, .83, .78), "mousse", .55, grain=(160, .2, .001)), matiere((.75, .76, .74), "lacet", .8), h=(.036, .027), gomme=matiere((.018, .02, .024), "gomme", .75, grain=(60, .9, .005)))
    # montre au poignet gauche
    w = c.point("lowerarm02.L", c.tete["wrist.L"]); d = unit(c.L["lowerarm02.L"] @ unit(c.bout["lowerarm02.L"] - c.tete["lowerarm02.L"])); e1 = unit(np.cross(d, X)); e2 = np.cross(d, e1); q = w - d * .022; noir = matiere((.015, .016, .018), "montre", .45)
    tube("bracelet", [q + (math.cos(x) * e1 * .0265 + math.sin(x) * e2 * .0215) for x in np.linspace(0, 2 * np.pi, 17)[:-1]], .0040, noir, cyc=True)
    s.yeux(); return s


def casquette(s, c, mat, bord):
    """Une casquette de course : six panneaux, visière courbe, ouverture derrière pour les cheveux. Taillée au repos, portée par la tête."""
    B = c.V[c.grp["body"]]; oe = c.V[c.grp["helper-l-eye"]]; ze = oe[:, 2].mean(); T = B[B[:, 2] > ze - .01]; ctr = np.array([0, (T[:, 1].min() + T[:, 1].max()) / 2 + .004, ze + .035]); q = T - ctr; from scipy.spatial import cKDTree
    rq = np.linalg.norm(q, axis=1); tr = cKDTree(q / rq[:, None]); n, m = 26, 96; P = np.zeros((n, m, 3)); az = np.linspace(0, 2 * np.pi, m, endpoint=False)  # azimut 0 : le front (-Y)
    for j, a in enumerate(az):
        bas_ = .020 - .030 * (1 - math.cos(a)) / 2; ouvre = .040 * math.exp(-((abs(a - np.pi)) / .34) ** 4)
        z0 = bas_ + ouvre
        for i, v in enumerate(np.linspace(0, 1, n)):
            el0 = math.atan2(z0, .095); el = el0 + (np.pi / 2 - el0) * v; d = np.array([-math.sin(a) * math.cos(el) * -1, -math.cos(a) * math.cos(el), math.sin(el)]); _, k = tr.query(d, k=10); r = np.percentile(rq[k], 80) + .0095 + .004 * math.sin(v * np.pi) - .0012 * abs(math.cos(a * 3)) ** 24 * math.sin(v * np.pi) ** .5; P[i, j] = ctr + d * r
    for _ in range(3): P[1:-1] = (P[:-2] + 2 * P[1:-1] + P[2:]) / 4; P = (np.roll(P, 1, 1) + 2 * P + np.roll(P, -1, 1)) / 4
    R = []; o = loft("casquette", P, mat); e = o.modifiers.new("ep", "SOLIDIFY"); e.thickness = .0018; e.offset = -1; subdiv(o, 2); R.append(o); R.append(tube("bord", P[0][::2], .0016, bord, cyc=True, res=2))
    # visière
    arc = np.linspace(-1.02, 1.02, 33); I0 = np.array([[np.interp(a % (2 * np.pi), np.r_[az, 2 * np.pi], np.r_[P[1, :, x], P[1, 0, x]]) for x in range(3)] for a in arc]); G = []
    for v in np.linspace(0, 1, 9): av = .068 * v * np.cos(arc / 1.02 * 1.30) ** .55; G.append(I0 + np.c_[arc * .006 * v, -av, -.30 * av - .012 * v * (arc / 1.02) ** 2 + .004 * math.sin(v * 3.1)])
    vi = loft("visiere", G, mat, ferme=False); e = vi.modifiers.new("ep", "SOLIDIFY"); e.thickness = .0026; subdiv(vi, 2); R.append(vi); bpy.ops.mesh.primitive_uv_sphere_add(radius=.005, location=P[-1].mean(0)); b = bpy.context.object; b.scale = (1, 1, .5); b.data.materials.append(mat); R.append(b); bpy.context.view_layer.update()
    for o in R: s.rigide(o, "head")
    return ctr, ze


def coiffer(s, c, graine=3):
    col = (.040, .019, .010); s.teinte(col); ctr, ze = casquette(s, c, tissu((.72, .73, .71), "casquette", transl=.06, rough=.7), matiere((.05, .06, .075), "bord", .7))
    P, N, r = s.cuir(70000, graine); k = P[:, 2] < ze + .062; P, N = P[k], N[k]; n = len(P); m = 14; th = c.V[c.grp["body"]]; arr = th[(np.abs(th[:, 0]) < .02) & (np.abs(th[:, 2] - (ze + .012)) < .012)][:, 1].max(); tie = np.array([0, arr + .010, ze + .016]); u = np.linspace(0, 1, m); C = np.zeros((n, m, 3)); from scipy.spatial import cKDTree
    q = P - ctr; Q = tie - ctr; a = q / np.linalg.norm(q, axis=1, keepdims=True); b = Q / np.linalg.norm(Q); ang = np.arccos(np.clip(a @ b, -1, 1)); so = np.sin(ang) + 1e-6; ra = np.linalg.norm(q, axis=1); tr = cKDTree(a); lift = .002 + .0065 * r.random(n) ** 1.4
    for i, t in enumerate(u):
        d = (np.sin((1 - t) * ang) / so)[:, None] * a + (np.sin(t * ang) / so)[:, None] * b; d /= np.linalg.norm(d, axis=1, keepdims=True); _, ii = tr.query(d, k=12); R = np.percentile(ra[ii], 60, axis=1); C[:, i] = ctr + d * (R + lift * np.sin(np.pi * min(1, t * 1.1 + .03)) ** .5 + .001)[:, None]
    C[:, -1] = tie + r.normal(0, .0035, (n, 3)); C[:, -2] = C[:, -2] * .5 + C[:, -1] * .5
    brun = poil((.028, .013, .007), "brun", .24); s.meches("cheveux", C, brun, r0=.00011, r1=.00008)
    # la queue : des mèches séparées, de longueurs différentes, qui s'affinent ; elle se soulève avec la foulée puis retombe
    T = c.point("head", tie); ar = unit(c.L["head"] @ unit([0, 1, .10])); g1 = unit(np.cross(ar, Z)); g2 = np.cross(g1, ar); nl = 120; par = 230; m2 = 26; t = np.linspace(0, 1, m2); D = []
    for l in range(nl):
        L_ = .29 * (1 - .62 * r.random() ** 1.2); an = r.uniform(0, 6.28); de = r.random() ** .5; dev = np.array([math.cos(an), math.sin(an)]) * de; on = r.uniform(0, 6.28); amp = r.uniform(.003, .008); tour = r.uniform(5, 9); leve = r.normal(0, .06); cote = r.normal(0, .06)
        axe = np.array([T + ar * (L_ * v * (1 - .30 * v)) + g2 * L_ * (.26 * math.sin(min(1, v * 1.5) * np.pi * .75) * v + leve * v * v) - Z * (.50 + .2 * leve) * L_ * v ** 2.1 + g1 * (cote * L_ * v * v + amp * v * math.sin(on + v * tour)) + g2 * amp * v * math.cos(on + v * tour) + (g1 * dev[0] + g2 * dev[1]) * (.0070 + .013 * math.sin(min(1, v * 1.7) * np.pi * .6) * (1 - .62 * v)) for v in t])
        off = r.normal(0, 1, (par, 3)); ln = r.uniform(.72, 1.06, par); w = (.0034 * (1 - .70 * t ** 1.3) + .0005)[None, :, None]; idx = np.clip(np.outer(ln, t), 0, 1) * (m2 - 1); i0 = np.minimum(idx.astype(int), m2 - 2); f = (idx - i0)[:, :, None]; D.append(axe[i0] * (1 - f) + axe[i0 + 1] * f + off[:, None, :] * w)
    s.meches("queue", np.concatenate(D), poil((.014, .0065, .0035), "brun-queue", .26), r0=.00006, r1=.000015, suit=None)
    # quelques cheveux échappés à la nuque et aux tempes, que le contre-jour attrape
    i = r.choice(np.flatnonzero(P[:, 2] < ze + .03), 260); F = np.zeros((260, 9, 3)); g = r.normal(0, 1, (260, 3)); L_ = r.uniform(.015, .05, (260, 1))
    for j, v in enumerate(np.linspace(0, 1, 9)): F[:, j] = P[i] + (N[i] * .30 + [0, .75, -.1] + g * .22) * L_ * v + [0, 0, -.35] * L_ * v * v
    s.meches("fous", F, brun, r0=.00004, r1=.000015)
    e1, e2 = g1, g2; tube("elastique", [T + ar * .006 + .0095 * (math.cos(x) * e1 + math.sin(x) * e2) for x in np.linspace(0, 2 * np.pi, 13)[:-1]], .0036, matiere((.02, .02, .025), "elastique", .8), cyc=True); s.sourcils(brun)


if __name__ == "__main__":
    from lumiere import *
    pr, im = (sys.argv[2], int(sys.argv[3])) if len(sys.argv) > 3 else ("127_07", 139)
    c, p = batir(pr, im); s = habiller(c); coiffer(s, c); bpy.context.view_layer.update(); vitesse(s, pr, im); s.points(); bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(sys.argv[1]) + ".blend")
