"""La coureuse : une vraie foulée (capture CMU), débardeur et short pris dans le vent, chaussures de trail, queue de cheval."""
import os, sys, math
import numpy as np, bpy
from corps import *; from capture import posture, angles; from atelier import *

CMU = os.environ.get("CMU_BVH", "").rstrip("/") + "/"


def batir(prise="127_33", image=196, graine=3):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    c = charger(sexe="female", muscle=.86, poids=.22, taille=.56, origines={"caucasian": .7, "african": .3}, vieux=.12, plus=[("breast/female-young-maxmuscle-minweight-mincup-averagefirmness", .5)] if False else ())
    p = posture(f"{CMU}{prise.split("_")[0].zfill(3)}/{prise}.bvh", image); p["tete"] = part(p["tete"], .55); print("angles", angles(p))
    for k in "LR": p[f"doigts.{k}"] = ((14, 22, 30),) + ((44, 62, 34), (50, 66, 36), (54, 68, 38), (58, 68, 40)); p[f"orteils.{k}"] = 0
    for k in "LR":  # la main prolonge l'avant-bras, pouce vers le haut
        d = unit(p[f"avant.{k}"]); sg = 1 if k == "L" else -1; p[f"paume.{k}"] = (d, unit(np.cross(d, Z)) * sg if abs(d[2]) < .95 else X * -sg); p[f"ecart.{k}"] = -4
    c.poser(p); return c, p


def habiller(c):
    s = Personne(c, peau((.50, .30, .21), sueur=.35)); V = c.V; ep = c.tete["upperarm01.L"]; ha = c.tete["upperleg01.L"]; ge = c.tete["lowerleg01.L"]; co = c.tete["neck01"]; taille = c.tete["spine04"][2]
    lime = tissu((.60, .74, .10), "debardeur", transl=.34); nuit = tissu((.018, .024, .034), "short", transl=.10, rough=.6)
    # débardeur : emmanchures, encolure, ourlet aux hanches
    xe = ep[0] - .012
    hem = ha[2] - .01
    deb = s.coupe("debardeur", [((xe, 0, ep[2]), (1, 0, .30)), ((-xe, 0, ep[2]), (-1, 0, .30)), ((0, co[1] - .02, co[2] - .012), (0, -.42, 1)), ((0, 0, hem), (0, 0, -1))],
                  lambda p, n: .005 + .017 * np.clip((ep[2] - .10 - p[2]) / .28, 0, 1), lime, sub=1)
    s.tombe(deb, lambda p: .92 * np.clip((p[2] - (ep[2] - .022)) / .03, 0, 1), masse=.09, raideur=14, pli=.35)
    zb = ha[2] - .105  # un cuissard court, près du corps
    sho = s.coupe("short", [((0, 0, taille - .010), (0, .10, 1)), ((0, 0, zb), (0, 0, -1))], lambda p, n: .0028, nuit, sub=1); s.moule(sho, .0014, 1)
    s.simule(vent=((.10, 1, .06), 4.5, .25))
    s.dessus(deb, sho); s.ourlet(deb, .0014); s.ourlet(sho, .0016)
    s.cache(lambda p: p[2] > .062 and (p[2] > ep[2] - .05 or p[2] < zb + .03 or abs(p[0]) > xe - .035))
    # chaussures, chaussettes, montre
    for k in "LR":
        s.chaussure(k, matiere((.80, .30, .16), "tige", .75, grain=(420, .5, .0012)), matiere((.86, .85, .80), "mousse", .6, grain=(160, .15, .001)), matiere((.05, .05, .06), "lacet", .8), gomme=matiere((.02, .02, .022), "gomme", .8, grain=(90, .6, .003)))
        z = c.tete[f"foot.{k}"][2]; ch = s.coupe("chaussette", [((0, 0, z + .045), (0, 0, 1))], lambda p, n: .0016, tissu((.75, .76, .74), "chaussette", transl=0), source="corps", sub=0, garde=lambda p, k=k: p[0] * (1 if k == "L" else -1) > 0 and p[2] < z + .05) if False else None
    s.yeux(); return s


def coiffer(s, c, graine=3):
    s.teinte((.055, .026, .012))
    P, N, r = s.cuir(60000, graine); n = len(P); m = 16; ctr = c.V[c.grp["helper-hair"]].mean(0) * [0, 1, 1]; th = c.V[c.grp["body"]]; h = c.tete["head"]
    haut = c.H; tie = np.array([0, P[:, 1].max() + .012, haut - .075]); q = P - ctr; Q = tie - ctr; C = np.zeros((n, m, 3)); u = np.linspace(0, 1, m); lift = .003 + .006 * r.random(n)
    a = q / np.linalg.norm(q, axis=1, keepdims=True); b = Q / np.linalg.norm(Q); ang = np.arccos(np.clip(a @ b, -1, 1)); from scipy.spatial import cKDTree
    ra = np.linalg.norm(q, axis=1); tr = cKDTree(a); so = np.sin(ang)
    for i, t in enumerate(u):
        d = (np.sin((1 - t) * ang) / so)[:, None] * a + (np.sin(t * ang) / so)[:, None] * b; d /= np.linalg.norm(d, axis=1, keepdims=True); dd, ii = tr.query(d, k=12); R = np.percentile(ra[ii], 60, axis=1); R = np.where(dd[:, 0] > .10, np.maximum(R, ra * (1 - t) + np.linalg.norm(Q) * t), R); C[:, i] = ctr + d * (R + lift * np.sin(np.pi * min(1, t * 1.15 + .02)) ** .5 + .002)[:, None]
    C[:, -1] = tie + r.normal(0, .0045, (n, 3)); C[:, -2] = C[:, -2] * .5 + C[:, -1] * .5
    brun = poil((.055, .026, .012), "brun"); s.meches("cheveux", C, brun, r0=.00009, r1=.00006)
    # la queue : dans le monde, elle suit la course (vers l'arrière) et retombe
    T = c.point("head", tie); ar = c.L["head"] @ unit([0, 1, .15]); k = 16000; m2 = 22; t = np.linspace(0, 1, m2); L_ = r.uniform(.62, 1.05, k) * .27; off = r.normal(0, 1, (k, 3)); off /= np.maximum(1, np.linalg.norm(off, axis=1, keepdims=True) / 1.6); D = np.zeros((k, m2, 3)); ph = r.uniform(0, 6.28, k); lat = r.normal(0, .06, k)
    for i, v in enumerate(t):
        e = L_ * v; ax = T + ar * (e * (1 - .35 * v))[:, None] + np.array([0, .25, -1.0]) * (.52 * e * v ** .9)[:, None] + np.array([0, .3, 1]) * (.030 * math.sin(v * 3.1)); w = .010 + .026 * math.sin(min(1, v * 1.25) * math.pi * .62) ** 1.2; D[:, i] = ax + off * w * (1 - .25 * v) + np.c_[np.sin(ph + v * 7) * .003 * v + lat * e * v, 0 * ph, np.cos(ph + v * 8) * .003 * v]
    s.meches("queue", D, brun, r0=.00009, r1=.00003, suit=None)
    t = np.linspace(0, 2 * np.pi, 13)[:-1]; ax = ar; e1 = unit(np.cross(ax, X)); e2 = np.cross(ax, e1); tube("elastique", [T + ax * .004 + .0125 * (math.cos(x) * e1 + math.sin(x) * e2) for x in t], .0042, matiere((.02, .02, .025), "elastique", .8), cyc=True)
    # quelques cheveux fous que le contre-jour attrape
    i = r.choice(n, 500); F = np.zeros((500, 8, 3)); g = r.normal(0, 1, (500, 3)); 
    for j, v in enumerate(np.linspace(0, 1, 8)): F[:, j] = C[i, 4] + (N[i] * .016 + [0, .020, .004] + g * .006) * v ** 1.3 * r.uniform(.6, 1.6, (500, 1)) * 1.1
    s.sourcils(brun); s.meches("fous", F, brun, r0=.00005)


if __name__ == "__main__":
    from lumiere import *
    pr, im = (sys.argv[2], int(sys.argv[3])) if len(sys.argv) > 3 else ("127_33", 196)
    c, p = batir(pr, im); s = habiller(c); coiffer(s, c); s.points(); bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(sys.argv[1]) + ".blend")
