"""La nageuse, en crawl : le bras gauche allongé devant, le droit qui revient coude haut, la tête encore tournée pour respirer, une joue dans l'eau, le corps long et tourné sur le côté.
Le moment : la toute fin de la respiration. La tête revient avant que le bras passe devant le visage (USA Swimming, conseils aux entraîneurs, 2014) ; ici la main arrive au bonnet, le visage va replonger.
Roulis d'épaules : Psycharakis et Sanders, Medicine & Science in Sports & Exercise, 2008, dix nageurs de niveau national (49 à 57° d'un côté et de l'autre) ; les hanches tournent moins que les épaules.
Le corps se règle debout, bras en l'air ; lac.py le couche dans l'eau. m(avant, gauche, haut) écrit une direction telle qu'on la voit dans l'eau."""
import os, sys, math
import numpy as np, bpy
from corps import *; from atelier import *; from tenues import *
from cycliste import serre

ROULIS, HANCHES = 56., 31.
def m(av, ga, ha): return unit([ga, ha, av])


def corps():
    p = [(f"legs/{k}-{n}-muscle-incr", v) for k in "lr" for n, v in (("lowerleg", .35), ("upperleg", .30))] + [(f"arms/{k}-{n}-muscle-incr", v) for k in "lr" for n, v in (("upperarm-shoulder", .55), ("upperarm", .40), ("lowerarm", .35))] + [("torso/torso-muscle-dorsi-incr", .60), ("stomach/stomach-tone-incr", .5), ("arms/measure-upperarm-length-incr", .6)]
    return charger(sexe="female", muscle=.95, poids=.18, taille=.57, origines={"caucasian": .6, "asian": .4}, vieux=.08, plus=p)


def geste(c, roulis=ROULIS, hanches=HANCHES):
    """Le retour du bras droit, coude au plus haut, pendant que la main gauche s'allonge sous la surface."""
    p = {"bassin": rot(X, -2) @ rot(Z, -hanches), "thorax": rot(X, 3) @ rot(Z, -roulis), "tete": rot(X, -5) @ rot(Z, -114), "bouche": 13}
    p["bras.R"] = m(.45, -.55, .70); p["avant.R"] = m(.83, -.24, -.50); p["paume.R"] = (m(.80, -.12, -.58), m(-.57, .05, -.82)); p["omoplate.R"] = 1.3
    p["bras.L"] = m(.985, .09, .03); p["avant.L"] = m(.99, -.02, .03); p["paume.L"] = (m(.985, .0, -.10), m(-.10, -.10, -.98)); p["omoplate.L"] = 1.5
    p["doigts.R"] = ((10, 10, 10), (16, 22, 12), (18, 24, 14), (20, 26, 14), (20, 26, 14)); p["doigts.L"] = ((4, 4, 4), (3, 7, 4), (2, 6, 4), (2, 6, 4), (3, 7, 4)); p["ecart.R"] = 6; p["ecart.L"] = 9; p["pouce.R"] = 14; p["pouce.L"] = 26
    # le battement : la jambe droite finit de monter, le talon à fleur d'eau ; la gauche descend, genou fléchi
    p["cuisse.R"] = m(-.998, -.035, .005); p["jambe.R"] = m(-.985, -.01, .17); p["genou.R"] = m(0, -.3, -1)
    p["cuisse.L"] = m(-.965, .04, -.26); p["jambe.L"] = m(-.985, .02, -.05); p["genou.L"] = m(0, -.3, -1)
    for k, d in (("R", (-.93, .12, -.22)), ("L", (-.88, -.10, -.42))): f = m(*d); u = m(-.3, -.35 if k == "R" else -.15, -.9); p[f"pied.{k}"] = (f, unit(u - (u @ f) * f)); p[f"orteils.{k}"] = -8
    c.poser(p); return p


def mesures(c):
    a = lambda u, v: math.degrees(math.acos(np.clip(unit(u) @ unit(v), -1, 1))); T = c.T; r = {}
    for n, x in (("roulis épaules", "upperarm01"), ("roulis hanches", "upperleg01")): v = T[x + ".R"] - T[x + ".L"]; r[n] = math.degrees(math.atan2(v[1], abs(v[0])))
    ep = (T["upperarm01.L"] + T["upperarm01.R"]) / 2; ha = (T["upperleg01.L"] + T["upperleg01.R"]) / 2; r["tronc/surface"] = math.degrees(math.atan2((ep - ha)[1], (ep - ha)[2]))
    for k in "RL": r["coude " + k] = a(T[f"lowerarm01.{k}"] - T[f"upperarm01.{k}"], T[f"wrist.{k}"] - T[f"lowerarm01.{k}"]); r["genou " + k] = a(T[f"lowerleg01.{k}"] - T[f"upperleg01.{k}"], T[f"foot.{k}"] - T[f"lowerleg01.{k}"])
    r["battement cm"] = 100 * (T["foot.R"] - T["foot.L"])[1]; return {k: round(float(v), 1) for k, v in r.items()}


def bonnet(s, c, mat):
    """Un bonnet de silicone : tendu sur le crâne, un pli ou deux, le bord roulé au-dessus des oreilles."""
    from scipy.spatial import cKDTree
    B = c.V[c.grp["body"]]; oe = c.V[c.grp["helper-l-eye"]]; ze = oe[:, 2].mean(); T = B[B[:, 2] > ze - .05]; ctr = np.array([0, (T[:, 1].min() + T[:, 1].max()) / 2 + .006, ze + .022]); q = T - ctr; rq = np.linalg.norm(q, axis=1); tr = cKDTree(q / rq[:, None]); n, k = 40, 128; az = np.linspace(0, 2 * np.pi, k, endpoint=False); P = np.zeros((n, k, 3)); D = P.copy()
    for j, a in enumerate(az):  # azimut 0 : le front
        co = abs(math.sin(a)); z0 = .034 * max(0, math.cos(a)) ** 1.2 - .030 * co ** 3 - .042 * max(0, -math.cos(a)) ** .8
        for i, v in enumerate(np.linspace(0, 1, n)):
            e0 = math.atan2(z0, .092); e = e0 + (np.pi / 2 - e0) * v; d = np.array([math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)]); _, w = tr.query(d, k=16); D[i, j] = d; P[i, j] = ctr + d * (np.percentile(rq[w], 78) + .0045 + .0040 * math.sin(v * np.pi) ** .6)
    for _ in range(7): P[1:-1] = (P[:-2] + 2 * P[1:-1] + P[2:]) / 4; P = (np.roll(P, 1, 1) + 2 * P + np.roll(P, -1, 1)) / 4
    v = np.linspace(0, 1, n)[:, None]; u = np.degrees(az)[None]; P += D * (.0011 * np.exp(-(((u - 172 + 9 * np.sin(v * 5)) / 4) ** 2)) * np.sin(v * np.pi) + .0008 * np.exp(-(((u - 205 - 14 * v) / 4) ** 2)) * np.sin(v * np.pi))[:, :, None]
    o = loft("bonnet", P, mat); e = o.modifiers.new("ep", "SOLIDIFY"); e.thickness = .0012; subdiv(o, 2); R = [o, tube("bonnet-bord", P[0][::2], .0011, mat, cyc=True, res=2)]
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.006, location=P[-1].mean(0)); b = bpy.context.object; b.name = "bonnet-haut"; b.scale = (1, 1, .25); b.data.materials.append(mat); R.append(b)
    # les lunettes : deux coques fumées dans leur joint, un élastique double par-dessus le bonnet
    verre = matiere((.012, .014, .018), "verre", .05, coat=1., var=0); joint = matiere((.02, .022, .026), "joint", .5)
    for g in (1, -1):
        x0 = abs(oe[:, 0].mean()) + .002; y0 = oe[:, 1].min(); G = []
        for f, d in ((1.0, -.001), (1.0, -.0075), (.90, -.0125), (.55, -.0150), (.02, -.0158)): G.append([(g * (x0 + .0265 * f * math.copysign(abs(math.cos(t)) ** .8, math.cos(t))), y0 + d + .012 * max(0, math.cos(t)) ** 2 * f, ze + .0165 * f * math.copysign(abs(math.sin(t)) ** .85, math.sin(t))) for t in np.linspace(0, 2 * np.pi, 28, endpoint=False)])
        h = loft("lunettes", G, verre); subdiv(h, 1); R += [h, tube("joint", G[0], .0030, joint, cyc=True, res=2)]
    R.append(tube("pont", [(-.012, oe[:, 1].min() - .006, ze + .002), (0, oe[:, 1].min() - .012, ze + .004), (.012, oe[:, 1].min() - .006, ze + .002)], .0022, joint))
    for dz in (.0, .017):
        L = []
        for a in np.radians(np.linspace(38, 322, 46)):
            t = (1 - math.cos(a - np.pi)) / 2; zz = ze + .004 + (.014 + dz * 1.3) * np.clip(abs(math.sin((a - np.radians(38)) / np.radians(284) * np.pi)), 0, 1); d = unit([math.sin(a) * .1, -math.cos(a) * .1, zz - ctr[2]]); _, w = tr.query(d, k=16); L.append(ctr + d * (np.percentile(rq[w], 80) + .0085))
        L = np.array(L); L[1:-1] = (L[:-2] + 2 * L[1:-1] + L[2:]) / 4; T_ = np.gradient(L, axis=0); O = L - ctr; O /= np.linalg.norm(O, axis=1, keepdims=True); W = np.cross(T_, O); W /= np.linalg.norm(W, axis=1, keepdims=True); e = loft("elastique", np.array([L + W * .0032, L - W * .0032]), joint, ferme=False); q_ = e.modifiers.new("ep", "SOLIDIFY"); q_.thickness = .0014; subdiv(e, 1); R.append(e)
    bpy.context.view_layer.update()
    for o in R: s.rigide(o, "head")
    return R


def habiller(c):
    s = Personne(c, peau((.43, .255, .175), sueur=1., sang=.05)); ep, ha, co = c.tete["upperarm01.L"], c.tete["upperleg01.L"], c.tete["neck01"]; xe = ep[0] - .045; zf = ha[2] - .075
    nuit = tissu((.014, .042, .060), "maillot", transl=0, maille=1500, rough=.34, brillant=.25); lat = lambda g: (lambda p: p[0] * g > 0 and p[2] < ha[2] + .20)
    ma = serre(s, "maillot", [((xe, 0, ep[2]), (1, 0, .30)), ((-xe, 0, ep[2]), (-1, 0, .30)), ((0, co[1], co[2] - .035), (0, -.30, 1)), ((.030, 0, zf), (1.15, 0, -1), lat(1)), ((-.030, 0, zf), (-1.15, 0, -1), lat(-1))], nuit, ecart=.0010, epais=.0011)
    s.simule(); s.repasse(ma, 20); s.ourlet(ma, .0010); s.modele(); s.yeux(); bonnet(s, c, matiere((.80, .20, .045), "silicone", .30, coat=.35, var=.03)); return s


def modele():
    bpy.ops.wm.read_factory_settings(use_empty=True); c = corps(); geste(c); print("angles", mesures(c)); s = habiller(c); s.points(); return s


if __name__ == "__main__":
    modele(); bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(sys.argv[1]) + ".blend")
