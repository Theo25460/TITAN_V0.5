"""Le soulevé de terre, barre juste sous le genou : le moment le plus dur. Dos neutre, bras tendus, barre à l'aplomb du milieu du pied.
Angle du buste : Hales, Johnson et Johnson, Journal of Strength and Conditioning Research, 2009, 25 athlètes en compétition (58,3° ± 7,2 au point le plus dur du soulevé).
Barre et disques : cotes des règles de force athlétique (barre 2,20 m, 28 mm, 1,31 m entre les bagues ; disques de 450 mm)."""
import os, sys, math
import numpy as np, bpy
from mathutils import Matrix
from corps import *; from atelier import *; from tenues import *

PIED = .165  # écart des pieds, du milieu à la cheville
MAIN = .315  # les mains, juste à l'extérieur des genoux
HAUT = .44  # le centre de la barre, sous le genou
MILIEU = .062  # du centre de la cheville au milieu du pied
BUSTE = 54.5
DISQUES, EPAIS = 3, .054  # trois disques de 20 kg par côté : 140 kg avec la barre
RAIDE = 200e9 * math.pi / 64 * .028 ** 4  # l'acier d'une barre de 28 mm


def fleche(x):
    """De combien la barre descend, à x mètres du milieu : une poutre tenue aux mains et chargée aux deux bouts."""
    x = abs(x); P = DISQUES * 20 * 9.81; b = .685 + DISQUES * EPAIS / 2 - MAIN; k = P * b / RAIDE; u = max(0., x - MAIN); v = min(u, b); z = k * min(x, MAIN) ** 2 / 2 + k * MAIN * u + P * v * v * (3 * b - v) / (6 * RAIDE)
    return -(z + (P * b * b / (2 * RAIDE)) * (u - v))


def corps():
    m = [(f"legs/{k}-{n}-muscle-incr", v) for k in "lr" for n, v in (("lowerleg", .45), ("upperleg", .85))] + [(f"arms/{k}-{n}-muscle-incr", v) for k in "lr" for n, v in (("upperarm-shoulder", .7), ("upperarm", .6), ("lowerarm", .7))] + [("torso/torso-muscle-dorsi-incr", .8), ("arms/measure-upperarm-length-incr", .8), ("neck/neck-back-scale-depth-incr", .7), ("neck/measure-neck-circ-incr", .5), ("neck/neck-trans-backward", .4)]
    return charger(sexe="male", muscle=.98, poids=.42, taille=.46, origines={"african": .6, "caucasian": .4}, vieux=.05, plus=m)


def geste(c):
    """Le bassin se cherche tout seul : il se place pour que les bras soient tendus et les épaules à peine devant la barre."""
    zc = c.tete["foot.L"][2] + .012; by = -MILIEU; p = {"bassin": rot(X, BUSTE), "thorax": rot(X, BUSTE - 6), "tete": rot(X, BUSTE - 10), "dos": [rot(X, BUSTE + a) for a in (0, 0, -3, -5, -6)], "origine": np.zeros(3)}
    for k, sg in (("L", 1), ("R", -1)):
        p[f"pied_vers.{k}"] = np.array([sg * PIED, 0, zc]); p[f"pied.{k}"] = (unit([sg * .16, -1, 0]), Z); p[f"orteils.{k}"] = 0; p[f"genou.{k}"] = (sg * .30, -1, .1)
        d = unit([sg * .10, .02, -1]); n = unit(np.array([0, 1, .02]) - d * d[1]); l = np.linalg.norm(c.tete[f"finger3-1.{k}"] - c.tete[f"wrist.{k}"]); p[f"paume.{k}"] = (d, n); p[f"main_vers.{k}"] = np.array([sg * MAIN, by, HAUT + fleche(MAIN)]) - d * (l + .006) - n * .023; p[f"coude.{k}"] = (sg * .5, .8, 0)
        p[f"pouce.{k}"] = -14; p[f"doigts.{k}"] = ((30, 42, 38), (50, 90, 52), (54, 92, 52), (56, 92, 52), (58, 90, 50)); p[f"ecart.{k}"] = -2; p[f"omoplate.{k}"] = -.8  # les épaules restent basses et en arrière
    L = sum(np.linalg.norm(c.tete[a + ".L"] - c.tete[b + ".L"]) for a, b in (("lowerarm01", "upperarm01"), ("wrist", "lowerarm01")))
    for _ in range(80):
        c.poser(p); e = c.T["upperarm01.L"]; m = p["main_vers.L"]; dy = (by - .035) - e[1]; dz = m[2] + math.sqrt((L * .9995) ** 2 - (e[1] - m[1]) ** 2 - (e[0] - m[0]) ** 2) - e[2]; p["origine"] = p["origine"] + np.array([0, dy, dz]) * .8
    but = {k: np.array(p[k]) for k in ("main_vers.L", "main_vers.R", "pied_vers.L", "pied_vers.R")}; os_ = {"main": "wrist", "pied": "foot"}
    for _ in range(60):  # les tissus de l'épaule et de la cheville décalent un peu la chaîne : on vise à côté pour tomber juste
        c.poser(p); r = {k: v - c.T[f"{os_[k[:4]]}.{k[-1]}"] for k, v in but.items()}
        for k, v in r.items(): p[k] = p[k] + .5 * np.clip(v, -.01, .01)
        a = c.T["lowerarm01.L"] - c.T["upperarm01.L"]; b = c.T["wrist.L"] - c.T["lowerarm01.L"]; p["origine"] = p["origine"] + np.array([0, 0, .004 * np.clip(math.degrees(math.acos(np.clip(unit(a) @ unit(b), -1, 1))) - 9.2, -3, 3) / 3])
    p["but"] = but
    return p


def mesures(c, p):
    a = lambda u, v: math.degrees(math.acos(np.clip(unit(u) @ unit(v), -1, 1))); T = c.T; ep = (T["upperarm01.L"] + T["upperarm01.R"]) / 2; ha = (T["upperleg01.L"] + T["upperleg01.R"]) / 2; b = ep - ha; r = {"buste/verticale": a(b, Z), "épaule devant barre cm": 100 * (-MILIEU - ep[1]), "hanche haut": ha[2] * 100}
    for k in "L": ge = T[f"lowerleg01.{k}"]; r["genou"] = a(ge - T[f"upperleg01.{k}"], T[f"foot.{k}"] - ge); r["cuisse/verticale"] = a(T[f"upperleg01.{k}"] - ge, Z); r["tibia/verticale"] = a(ge - T[f"foot.{k}"], Z); r["hanche"] = a(b, ge - T[f"upperleg01.{k}"]); r["coude"] = a(T[f"lowerarm01.{k}"] - T[f"upperarm01.{k}"], T[f"wrist.{k}"] - T[f"lowerarm01.{k}"]); r["genou haut"] = 100 * ge[2]; r["genou devant barre cm"] = 100 * (-MILIEU - ge[1]); r["écart pied mm"] = 1000 * np.linalg.norm(T[f"foot.{k}"] - p["but"][f"pied_vers.{k}"]); r["écart main mm"] = 1000 * np.linalg.norm(T[f"wrist.{k}"] - p["but"][f"main_vers.{k}"])
    r["barre dans le poing mm"] = [round(1000 * float(np.linalg.norm(np.array([0, -MILIEU, HAUT + fleche(MAIN)])[1:] - T[f"finger{i}-{j}.L"][1:]))) for i in (2, 4) for j in (1, 2, 3)]; r["barre cm"] = -100 * fleche(.9); return {k: v if isinstance(v, list) else round(float(v), 1) for k, v in r.items()}


def tourne(nom, prof, mat, n=96):
    """Une pièce tournée autour de l'axe de la barre : prof = (x, rayon)."""
    a = np.linspace(0, 2 * np.pi, n, endpoint=False); o = loft(nom, np.array([[(x, r * math.cos(t), r * math.sin(t)) for t in a] for x, r in prof]), mat); o.data.set_sharp_from_angle(angle=math.radians(24)); return o  # les faces restent planes


def barre():
    """La barre, ses manchons, trois disques de caoutchouc par côté et leurs serre-disques."""
    acier = matiere((.42, .43, .45), "acier", .30, metal=1, var=.06); mol = matiere((.30, .31, .33), "moletage", .52, metal=1, grain=(1500, .9, .0004), var=.05); gomme = matiere((.017, .018, .020), "disque", .62, grain=(260, .35, .0005), var=.10); bleu = matiere((.020, .085, .24), "liston", .50, var=.06); chrome = matiere((.62, .63, .65), "bague", .20, metal=1, var=.03); R = []
    def poutre(nom, x0, x1, r, m, k=24):
        a = np.linspace(0, 2 * np.pi, 28, endpoint=False); return loft(nom, np.array([[(x, -MILIEU + r * math.cos(t), HAUT + fleche(x) + r * math.sin(t)) for t in a] for x in np.linspace(x0, x1, k)]), m)
    R += [poutre("fut", -.655, .655, .0140, acier, 80)]
    for a, b in ((.18, .425), (.43, .64)): R += [poutre("moletage", s * a, s * b, .01425, mol) for s in (1, -1)]
    R.append(poutre("moletage", -.06, .06, .01425, mol))
    for sg in (1, -1):
        x0 = .655; e = 1e-3; pente = math.atan((fleche(.86) - fleche(.80)) / .06); M = Matrix.Translation((sg * x0, -MILIEU, HAUT + fleche(x0))) @ Matrix.Rotation(-sg * pente, 4, "Y") @ Matrix.Diagonal((sg, 1, 1, 1)); G = [tourne("manchon", [(0, .014), (0, .030), (.002, .038), (.024, .038), (.028, .036), (.030, .0252), (.430, .0252), (.4335, .0235), (.434, .001)], chrome)]
        for i in range(DISQUES):
            u = .031 + i * (EPAIS + .0006); w = EPAIS; G.append(tourne("disque", [(u + .004, .026), (u + .004, .060), (u + .0135, .066), (u + .0135, .158), (u + .001, .170), (u, .176), (u, .216), (u + .003, .2225), (u + .008, .2250), (u + w - .008, .2250), (u + w - .003, .2225), (u + w, .216), (u + w, .176), (u + w - .001, .170), (u + w - .0135, .158), (u + w - .0135, .066), (u + w - .004, .060), (u + w - .004, .026)], gomme, 160))
            for v, s in ((u, -1), (u + w, 1)): G += [tourne("moyeu", [(v - s * .0036, .0258), (v - s * .0032, .046), (v - s * .0045, .047)], chrome), tourne("liston", [(v + s * .0004, .186), (v + s * .0010, .1875), (v + s * .0010, .1995), (v + s * .0004, .201)], bleu, 160)]
        u = .034 + DISQUES * (EPAIS + .0006); G.append(tourne("serre", [(u, .0255), (u, .040), (u + .003, .043), (u + .034, .043), (u + .037, .040), (u + .037, .0255)], matiere((.03, .032, .036), "serre", .45, coat=.2)))
        for o in G: o.matrix_world = M @ o.matrix_world
        R += G
    for o in R: o["barre"] = 1
    return R


def ceinture(s, tissus, z, mat, haut=.050, epais=.010):
    """Une ceinture de force : dix centimètres de haut, un centimètre de cuir. Elle épouse le tronc et ne plie pas."""
    from scipy.spatial import ConvexHull
    c = s.c; q = c.tete["spine04"]; R = c.L["spine04"]; t0 = c.point("spine04", q); P = c.V[c.grp["body"]]  # la taille, au repos
    P = P[(np.abs(P[:, 2] - z) < haut) & (np.abs(P[:, 0]) < c.tete["upperleg01.L"][0] + .13)]; ce = P[:, :2].mean(0); H = P[ConvexHull(P[:, :2]).vertices, :2]; n = 160; a = np.linspace(0, 2 * np.pi, n, endpoint=False); D = np.c_[np.cos(a), np.sin(a)]; r = np.zeros(n)
    for i, d in enumerate(D):
        for u, v in zip(H, np.roll(H, -1, 0)):
            M = np.c_[d, u - v]
            if abs(np.linalg.det(M)) > 1e-9:
                k, w = np.linalg.solve(M, u - ce)
                if k > 0 and -1e-6 <= w <= 1 + 1e-6: r[i] = max(r[i], k)
    r = np.convolve(np.r_[r[-6:], r, r[:6]], np.ones(13) / 13, "valid") + .004; A = []
    for o in tissus:  # le tissu est serré dessous, et bouffe à peine au-dessus
        V = np.array([v.co for v in o.data.vertices]); X = (V - t0) @ R + q; u = X[:, :2] - ce; k = np.linalg.norm(u, axis=1); m = np.interp(np.arctan2(u[:, 1], u[:, 0]) % (2 * np.pi), np.r_[a, 2 * np.pi], np.r_[r, r[0]]) - .002; h = np.abs(X[:, 2] - z); w = np.clip((haut + .030 - h) / .030, 0, 1); w = w * w * (3 - 2 * w); f = np.where((k > m) & (k < m + .05), 1 - w * (1 - m / np.maximum(k, 1e-6)), 1); X[:, :2] = ce + u * f[:, None]; o.data.vertices.foreach_set("co", ((X - q) @ R.T + t0).ravel()); o.data.update()
    for e, h in ((0, -haut), (epais * .7, -haut), (epais, -haut + .003), (epais, haut - .003), (epais * .7, haut), (0, haut)): A.append([(*(ce + d * (k + e)), z + h) for d, k in zip(D, r)])
    G = [loft("ceinture", A, mat)]; av = int(np.argmin(D[:, 1])); f = lambda i, h, e: (*(ce + np.array([np.cos(a[av] + i * a[1]), np.sin(a[av] + i * a[1])]) * (np.interp((a[av] + i * a[1]) % (2 * np.pi), a, r, period=2 * np.pi) + epais + e)), z + h); fer = matiere((.50, .50, .52), "boucle", .28, metal=1)
    x, y = 4, .033; G.append(tube("boucle", [f(a, h, .004) for a, h in ((-x, -y + .004), (-x + .4, -y), (0, -y), (x - .4, -y), (x, -y + .004), (x, 0), (x, y - .004), (x - .4, y), (0, y), (-x + .4, y), (-x, y - .004), (-x, 0))], .0026, fer, cyc=True)); G += [tube("ardillon", [f(x, h, .005), f(0, h, .0075), f(-x, h, .006)], .0021, fer) for h in (-.014, .014)]
    G.append(loft("bout", np.array([[f(-u, h, .0012 + e) for h, e in ((-haut + .004, 0), (haut - .004, 0), (haut - .004, .004), (-haut + .004, .004))] for u in np.linspace(4, 22, 14)]), mat, bouts=True))
    for o in G: o.matrix_world = Matrix(np.r_[np.c_[R, t0 - R @ q], [[0, 0, 0, 1]]].tolist()) @ o.matrix_world


def plis(o, a, b, dehors, large, haut, graine=1):
    """Des plis tirés de a vers b, en éventail, sur le côté du tissu qui regarde « dehors ». Ils ne font que sortir : la peau ne perce jamais."""
    me = o.data; n = len(me.vertices); V = np.empty(n * 3); me.vertices.foreach_get("co", V); V = V.reshape(-1, 3); N = np.empty(n * 3); me.vertices.foreach_get("normal", N); N = N.reshape(-1, 3); d = b - a; L = np.linalg.norm(d); d = d / L; cote = unit(np.cross(d, dehors)); q = V - a; x = q @ d / L; u = q @ cote; r = np.random.default_rng(graine); h = np.zeros(n)
    for k in range(3): f = 1 / (large * r.uniform(.6, 1.5)); ph = r.uniform(0, 6.28); w = np.sin(u / (.5 + .6 * np.clip(x, 0, 1.3)) * f * 2 * np.pi + ph + 1.3 * np.sin(x * r.uniform(2, 5) + ph)); h += r.uniform(.4, 1) * (1 - np.abs(w)) ** 2.4 * np.clip(1.15 - np.abs(x - r.uniform(.2, .8)) * 1.5, 0, 1)
    F = {}
    for p in me.polygons:
        for e in p.edge_keys: F[e] = F.get(e, 0) + 1
    from scipy.spatial import cKDTree
    bord = np.array(sorted({i for e, c in F.items() if c == 1 for i in e})); loin = np.clip((cKDTree(V[bord]).query(V)[0] - .012) / .045, 0, 1)  # un bord cousu reste droit
    env = loin * np.clip(x * 5 + .4, 0, 1) * np.clip((1.25 - x) * 3, 0, 1) * np.exp(-(u / .11) ** 2) * np.clip((N @ dehors - .05) * 2.2, 0, 1); me.vertices.foreach_set("co", (V + N * (haut * h * env)[:, None]).ravel()); me.update()


def lisse(s, o, tours=120, large=.035, jeu=.009):
    """Un ourlet cousu ne tremble pas : chaque bord libre est adouci le long de lui-même, et le tissu voisin suit. Près du bord, il reste à « jeu » de la peau."""
    from scipy.spatial import cKDTree
    me = o.data; V = np.array([v.co for v in me.vertices]); F = {}
    for p in me.polygons:
        for e in p.edge_keys: F[e] = F.get(e, 0) + 1
    vois = {}
    for (a, b), c in F.items():
        if c == 1: vois.setdefault(a, []).append(b); vois.setdefault(b, []).append(a)
    k = [i for i, q in vois.items() if len(q) == 2]; g = np.array([vois[i] for i in k]); k = np.array(k)
    def adoucit(V, tours):
        W = V.copy()
        for _ in range(tours): W[k] = W[k] * .5 + W[g].mean(1) * .5
        D = W[k] - V[k]; d, j = cKDTree(V[k]).query(V, k=6); w = 1 / (d + 1e-4); w /= w.sum(1, keepdims=True); return V + (D[j] * w[:, :, None]).sum(1) * np.clip(1 - d[:, :1] / large, 0, 1) ** 1.5
    V = adoucit(V, tours)
    b = s.corps.data; P = np.array([v.co for v in b.vertices]); N = np.array([v.normal for v in b.vertices]); arbre = cKDTree(P); pres = np.clip(1.6 - cKDTree(V[k]).query(V)[0] / .05, 0, 1)
    paires = np.array([list(e.vertices) for e in me.edges]); nb = np.bincount(paires.ravel(), minlength=len(V))[:, None]
    for _ in range(6):
        d, j = arbre.query(V, k=5); n = N[j].mean(1); n /= np.linalg.norm(n, axis=1, keepdims=True); h = ((V[:, None] - P[j]) * N[j]).sum(2).mean(1); q = np.clip(jeu - h, 0, .03) * pres
        for _ in range(4): m = np.zeros(len(V)); np.add.at(m, paires[:, 0], q[paires[:, 1]]); np.add.at(m, paires[:, 1], q[paires[:, 0]]); q = np.maximum(q, m / nb[:, 0] * .96)
        V += n * q[:, None]
    V = adoucit(V, tours // 2); me.vertices.foreach_set("co", V.ravel()); me.update()


def droit(s, o, repli=.09):
    """L'ourlet du short fait le tour de la cuisse d'un trait : un seul plan incliné, sans marche."""
    c = s.c; me = o.data; V = np.array([v.co for v in me.vertices]); E = {}
    for f in me.polygons:
        for e in f.edge_keys: E[e] = E.get(e, 0) + 1
    lien = {}; tours = []
    for (i, j), q in E.items():
        if q == 1: lien.setdefault(i, []).append(j); lien.setdefault(j, []).append(i)
    while lien:  # les bords libres, tour par tour : la taille passe d'un côté à l'autre du corps, un ourlet non
        file = [next(iter(lien))]; tour = []
        while file:
            i = file.pop()
            if i in lien: tour.append(i); file += lien.pop(i)
        if np.abs(V[tour, 0].mean()) > .06: tours += tour
    bord = np.array(tours)
    for k, sg in (("L", 1), ("R", -1)):
        h, g = c.T[f"upperleg01.{k}"], c.T[f"lowerleg01.{k}"]; ax = unit(g - h); u = unit(np.cross(ax, Z)); v = np.cross(ax, u); q = V - h; s_ = q @ ax; t = np.arctan2(q @ v, q @ u); B = bord[(V[bord, 0] * sg > 0) ]; F = lambda t: np.c_[np.ones_like(t), np.cos(t), np.sin(t)]; m = F(t[B]) @ np.linalg.lstsq(F(t[B]), s_[B], rcond=None)[0]; o_ = np.argsort(t[B]); tb = t[B][o_]; d = (m - s_[B])[o_]; sb = s_[B][o_]; n = len(tb)
        tb = np.r_[tb - 2 * np.pi, tb, tb + 2 * np.pi]; d, sb = np.tile(d, 3), np.tile(sb, 3); w = np.clip(1 - (np.interp(t, tb, sb) - s_) / repli, 0, 1) * (V[:, 0] * sg > 0) * (s_ > .02); w = w * w * (3 - 2 * w); V += np.outer(w * np.interp(t, tb, d), ax)
    me.vertices.foreach_set("co", V.ravel()); me.update()


def habiller(c, p):
    s = Personne(c, peau((.235, .122, .074), sueur=.75, sang=.03)); r = reperes(c); ha, ge, ch, ep = r["ha"], r["ge"], r["ch"], r["ep"]; zt = r["taille"] + .022
    craie = tissu((.52, .50, .46), "tee", transl=.10, maille=1000, rough=.92, brillant=-.15); noir = tissu((.020, .022, .027), "short", transl=.03, maille=1500, rough=.95, brillant=-.18); chau = tissu((.030, .032, .038), "chaussette", transl=0, maille=700, bandes=(.50, .12, .05))
    sh = bas(s, noir, .42, .030, .025, "short", raideur=8, pli=.10); t = tee(s, craie, .50, .055, .017, raideur=7, pli=.05); so = chaussettes(s, chau, ge[2] - ch[2] - .085, .0012)
    cuir = matiere((.040, .075, .125), "cuir", .62, grain=(420, .5, .0006))
    s.simule(); s.dessus(t, sh); s.repasse(t, 8)
    for g in (1, -1):  # le tissu tire de l'aisselle vers les reins et vers l'épaule, et de l'aine vers le dehors de la cuisse
        k = "L" if g > 0 else "R"; B, D = c.L["root"], c.L["spine02"]; ais = c.T[f"upperarm01.{k}"] + D @ np.array([-.02 * g, 0, -.11]); h, q = c.T[f"upperleg01.{k}"], c.T[f"lowerleg01.{k}"]; ax = unit(q - h)
        plis(t, ais, c.T["spine05"] + c.L["spine05"] @ np.array([-.05 * g, 0, 0]), D @ unit([.45 * g, 1, 0]), .120, .005, graine=2 + g); plis(t, ais, c.T[f"upperarm01.{k}"] + unit(c.T[f"lowerarm01.{k}"] - c.T[f"upperarm01.{k}"]) * .06 + D @ np.array([.06 * g, 0, .03]), D @ unit([g, -.5, 0]), .080, .008, graine=5 + g); plis(t, ais, c.T[f"upperarm01.{k}"] + D @ np.array([.06 * g, 0, 0]), D @ unit([g, .7, 0]), .100, .004, graine=8 + g)
        for n_, m_ in ((B @ unit([.35 * g, -1, 0]), 11), (B @ unit([.25 * g, 1, .1]), 14), (B @ unit([g, 0, 0]), 17)): plis(sh, h + B @ np.array([-.05 * g, 0, 0]) + n_ * .06, h + ax * .19 + B @ np.array([.10 * g, 0, 0]) + n_ * .06, n_, .085, .011, graine=m_ + g)
        plis(t, c.T["spine04"] + c.L["spine04"] @ np.array([.01 * g, -.12, .03]), c.T["spine02"] + D @ np.array([.10 * g, -.14, -.04]), D @ unit([.3 * g, -1, 0]), .085, .010, graine=20 + g)
    s.repasse(sh, 30); droit(s, sh); s.repasse(sh, 6); lisse(s, sh); ceinture(s, [t, sh], zt, cuir); s.ourlet(t, .0014); s.ourlet(sh, .0016); s.ourlet(so, .0010)
    s.modele(); s.cache(lambda q: q[2] > ge[2] - .10 and not (ha[2] - .28 < q[2] < ep[2] - .10 and abs(q[0]) < (ha[0] + .13 if q[2] < zt else ep[0] - .04)) or ge[2] - .10 < q[2] < ge[2] + .1)
    toile = tissu((.30, .058, .028), "toile", transl=0, maille=620, rough=.9, brillant=-.1); creme = matiere((.60, .57, .51), "gomme", .75)
    for k in "LR": s.chaussure(k, toile, creme, matiere((.70, .67, .61), "lacet", .85), h=(.013, .012), marge=.005, tige=.076, gomme=matiere((.075, .045, .028), "gomme-semelle", .8), renfort=matiere((.040, .034, .032), "renfort", .8, grain=(500, .5, .0006)), plate=True)
    s.yeux((.045, .025, .015)); poils = (.012, .009, .007); racines, ze = s.implante, c.V[c.grp["helper-l-eye"]][:, 2].mean(); s.implante = lambda P, recul=0.: racines(P, recul) * np.clip((np.atleast_2d(P)[:, 2] - ze + .058) / .030, 0, 1)  # la nuque rasée en dégradé
    courts(s, poils, 130000, .0045, r0=.00007, couche=.3); s.sourcils(poil(poils, "sourcil")); barbe(s, poils, 14000, .0030); return s


def modele(nu=False):
    bpy.ops.wm.read_factory_settings(use_empty=True); c = corps(); p = geste(c); print("angles", mesures(c, p))
    if nu: s = Personne(c, peau((.235, .122, .074))); s.simule(); s.modele()
    else: s = habiller(c, p)
    barre(); s.points(); return s


if __name__ == "__main__":
    modele("nu" in sys.argv); bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(sys.argv[1]) + ".blend")
