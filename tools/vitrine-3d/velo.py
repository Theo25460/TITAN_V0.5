"""Un vélo de route complet, taille 56, écrit à partir de vraies cotes : cadre, roues à rayons, transmission à deux plateaux, freins à disque, cintre à cocottes.
Repère du corps : le vélo avance vers -Y, le côté transmission est vers -X. Origine au sol, à l'aplomb du boîtier de pédalier. Mètres."""
import math
import numpy as np, bpy, bmesh
from corps import X, Y, Z, unit, rot
from atelier import lie, maille, loft, tube, subdiv, matiere, tissu, nodes, bruit, melange, rampe, relief

# Cotes d'un cadre taille 56 de série (Trek Émonda SL 2022) : hauteur 563, portée 391, direction 73,5°, tube de selle 73,3°, bases 410, boîtier 70 sous les axes, empattement 983
STACK, REACH, DIRECTION, SELLE, BASES, BB_BAS, EMPATTEMENT = .563, .391, 73.5, 73.3, .410, .070, .983
ROUE, PNEU, MANIVELLE = .339, .028, .1725   # 700 × 28C
DOUILLE = .151                               # longueur de la douille de direction
BB = np.array([0, 0, ROUE - BB_BAS])
ARR = BB + [0, math.sqrt(BASES ** 2 - BB_BAS ** 2), BB_BAS]
AV = ARR - [0, EMPATTEMENT, 0]
AXE = np.array([0, math.cos(math.radians(DIRECTION)), math.sin(math.radians(DIRECTION))])  # l'axe de direction, vers le haut
HAUT = BB + [0, -REACH, STACK]; BAS = HAUT - AXE * DOUILLE
TIGE = np.array([0, math.cos(math.radians(SELLE)), math.sin(math.radians(SELLE))])
ENTRETOISES, POTENCE, PENTE_POTENCE = .030, .110, -6
SELLE_AVANCE = -.007  # la selle un peu avancée sur ses rails : bec à 60 mm derrière l'axe du pédalier, une valeur courante pour une selle courte
_c = HAUT + AXE * (ENTRETOISES + .020)
CINTRE = _c + POTENCE * (rot(X, PENTE_POTENCE) @ np.array([0, -AXE[2], AXE[1]]))
PEDALE_X, CHAINE_X = .126, -.0445
# le demi-cintre vu de gauche : (largeur, avancée, hauteur). 420 mm d'axe en axe, 75 mm d'avancée, 125 mm de creux
GUIDON = [(0, 0, 0), (.055, 0, 0), (.125, 0, 0), (.172, .001, 0), (.197, .012, -.001), (.208, .036, -.004), (.210, .060, -.011), (.2105, .074, -.032), (.211, .073, -.060), (.212, .058, -.092), (.214, .030, -.115), (.216, -.005, -.123), (.219, -.045, -.126)]


def guidon(p, sg=1): return CINTRE + np.array([p[0] * sg, -p[1], p[2]])


def pedalier(angle):
    """Le bout des deux manivelles. angle : manivelle droite, 0 en haut, 90 vers l'avant, 180 en bas."""
    a = math.radians(angle); d = np.array([0, -math.sin(a), math.cos(a)]) * MANIVELLE
    return {"R": BB + d - [PEDALE_X, 0, 0], "L": BB - d + [PEDALE_X, 0, 0]}


# ---------------------------------------------------------------- formes
def bezier(P, n=8):
    """Une courbe lisse qui passe par les points (Catmull-Rom centripète)."""
    P = np.asarray(P, float); Q = np.r_[[2 * P[0] - P[1]], P, [2 * P[-1] - P[-2]]]; R = []
    for i in range(1, len(Q) - 2):
        a, b, c, d = Q[i - 1:i + 3]; t0 = 0; t1 = t0 + np.linalg.norm(b - a) ** .5; t2 = t1 + np.linalg.norm(c - b) ** .5; t3 = t2 + np.linalg.norm(d - c) ** .5
        for t in np.linspace(t1, t2, n, endpoint=False):
            A1 = (t1 - t) / (t1 - t0) * a + (t - t0) / (t1 - t0) * b; A2 = (t2 - t) / (t2 - t1) * b + (t - t1) / (t2 - t1) * c; A3 = (t3 - t) / (t3 - t2) * c + (t - t2) / (t3 - t2) * d
            B1 = (t2 - t) / (t2 - t0) * A1 + (t - t0) / (t2 - t0) * A2; B2 = (t3 - t) / (t3 - t1) * A2 + (t - t1) / (t3 - t1) * A3; R.append((t2 - t) / (t2 - t1) * B1 + (t - t1) / (t2 - t1) * B2)
    return np.array(R + [P[-1]])


def fuseau(nom, P, A, B, mat, lat=X, m=28, carre=2.0, n=None, bouts=True):
    """Un tube de section variable le long de P. A : demi-largeur vers lat ; B : demi-hauteur ; carre : 2 rond, plus grand vers le carré."""
    P = np.asarray(P, float); k = len(P); A = np.broadcast_to(np.interp(np.linspace(0, 1, k), np.linspace(0, 1, np.size(A)), np.atleast_1d(A)), k); B = np.broadcast_to(np.interp(np.linspace(0, 1, k), np.linspace(0, 1, np.size(B)), np.atleast_1d(B)), k)
    T = np.gradient(P, axis=0); S = []; th = np.linspace(0, 2 * np.pi, m, endpoint=False); c, s = np.cos(th), np.sin(th); e = 2 / carre; cc, ss = np.sign(c) * np.abs(c) ** e, np.sign(s) * np.abs(s) ** e
    for i in range(k):
        t = unit(T[i]); l = unit(np.asarray(lat, float) - (np.asarray(lat, float) @ t) * t); h = np.cross(t, l); S.append(P[i] + np.outer(cc * A[i], l) + np.outer(ss * B[i], h))
    return loft(nom, S, mat, bouts=bouts)


def droite(a, b, n=9): return np.array([np.asarray(a) + (np.asarray(b) - a) * t for t in np.linspace(0, 1, n)])


def tour(nom, prof, ctr, mats, qui=None, seg=128, ferme=True):
    """Une pièce tournée autour d'un axe parallèle à X. prof : (x, rayon). qui : la matière de chaque tronçon du profil."""
    prof = np.asarray(prof, float); a = np.linspace(0, 2 * np.pi, seg, endpoint=False); k = len(prof); V = np.stack([np.stack([np.full(seg, x), r * np.cos(a), r * np.sin(a)], -1) for x, r in prof], 1) + ctr
    F = []; I = []
    for i in range(seg):
        for j in range(k if ferme else k - 1): F.append((i * k + j, ((i + 1) % seg) * k + j, ((i + 1) % seg) * k + (j + 1) % k, i * k + (j + 1) % k)); I.append(qui[j] if qui else 0)
    o = maille(nom, V.reshape(-1, 3), F, None); [o.data.materials.append(x) for x in (mats if isinstance(mats, (list, tuple)) else [mats])]; o.data.polygons.foreach_set("material_index", np.array(I, np.int32)); o.data.update()
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.to_mesh(o.data); bm.free(); return o


def plat(nom, C, x, ep, mat, trous=()):
    """Une plaque découpée dans le plan YZ. C : contour (y, z) absolu ; trous : contours."""
    c = bpy.data.curves.new(nom, "CURVE"); c.dimensions = "2D"; c.fill_mode = "BOTH"; c.extrude = ep / 2
    for q in (C, *trous):
        s = c.splines.new("POLY"); s.points.add(len(q) - 1); s.use_cyclic_u = True
        for p, (a, b) in zip(s.points, q): p.co = (a, b, 0, 1)
    o = lie(bpy.data.objects.new(nom, c)); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o); V = np.array([v.co for v in me.vertices]); me.vertices.foreach_set("co", np.c_[x + V[:, 2], V[:, 0], V[:, 1]].ravel()); me.materials.clear(); me.materials.append(mat); me.update(); o = lie(bpy.data.objects.new(nom, me)); o.data.shade_flat(); return o


def cercle(c, r, n=48, r2=None, dents=0, phase=0.):
    """Contour rond, ou denté : r au creux, r2 à la pointe."""
    if not dents: a = np.linspace(0, 2 * np.pi, n, endpoint=False); return [(c[1] + r * math.cos(x), c[2] + r * math.sin(x)) for x in a]
    R = []
    for i in range(dents):
        for u, k in ((-.30, 0), (-.16, .55), (-.05, 1), (.05, 1), (.16, .55), (.30, 0)): x = (i + u) * 2 * np.pi / dents + phase; q = r + (r2 - r) * k; R.append((c[1] + q * math.cos(x), c[2] + q * math.sin(x)))
    return R


def fond(nom, pieces, mat, voxel=.0016, lisse=10):
    """Des tubes qui se rejoignent deviennent une seule coque de carbone, aux raccords fondus."""
    bpy.context.view_layer.update(); g = bpy.context.evaluated_depsgraph_get(); bm = bmesh.new()
    for o in pieces: me = bpy.data.meshes.new_from_object(o.evaluated_get(g)); me.transform(o.matrix_world); bm.from_mesh(me)
    for o in pieces: bpy.data.objects.remove(o)
    me = bpy.data.meshes.new(nom); bm.to_mesh(me); bm.free(); o = lie(bpy.data.objects.new(nom, me)); r = o.modifiers.new("fond", "REMESH"); r.mode = "VOXEL"; r.voxel_size = voxel; r.use_smooth_shade = True; q = o.modifiers.new("lisse", "SMOOTH"); q.factor = .5; q.iterations = lisse
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); o.modifiers.clear(); o.data = me; me.materials.clear(); me.materials.append(mat); me.shade_smooth(); return o


# ---------------------------------------------------------------- pièces
def roue(c, M, arriere=False, phase=0.):
    """Pneu de 28 à flancs beiges, jante carbone de 35 mm, 24 rayons croisés, moyeu, disque de 160."""
    R = []; r = PNEU / 2; rc = ROUE - r; n = 40; a = np.linspace(-np.pi * .80, np.pi * .80, n); prof = [(r * math.sin(x) * (1 if abs(x) < 2 else .96), rc + r * math.cos(x)) for x in a]
    o = tour("pneu", prof, c, [M["bande"], M["flanc"]], [0 if abs(a[j] + a[1] / 2 - a[0] / 2) < .92 else 1 for j in range(n - 1)] + [1], 220); o.data.shade_smooth(); R.append(o)
    b = rc - r * .62; prof = [(-.0112, b + .0035), (-.0128, b - .001), (-.0136, b - .010), (-.0130, b - .020), (-.0098, b - .029), (-.0045, b - .0345), (0, b - .0355), (.0045, b - .0345), (.0098, b - .029), (.0130, b - .020), (.0136, b - .010), (.0128, b - .001), (.0112, b + .0035)]
    o = tour("jante", prof, c, M["jante"], seg=220); o.data.shade_smooth(); R.append(o); rj = b - .0345
    # le moyeu et ses joues ; à l'arrière, la joue de droite rentre pour laisser la place à la cassette
    jd, jg = (-.0185, .0350) if arriere else (-.0365, .0245); l = .060 if arriere else .046
    prof = [(-l, .0001), (-l, .0085), (jd - .004, .0095), (jd - .0015, .0225), (jd + .0015, .0225), (jd + .005, .0135), (0, .0115), (jg - .005, .0135), (jg - .0015, .0225), (jg + .0015, .0225), (jg + .004, .0110), (l, .0085), (l, .0001)]
    o = tour("moyeu", prof, c, M["noir"], seg=48, ferme=False); o.data.shade_smooth(); R.append(o); S = []; N = 24
    for i in range(N):
        cote = i % 2; x = jd if cote else jg; k = i // 2; t = (k // 1) * 2 * np.pi / (N / 2); s = 1 if k % 2 else -1; am = t + phase + cote * np.pi / N * 2; aj = am + s * math.radians(62) * -1 + s * .02
        p = c + [x, .0215 * math.cos(aj), .0215 * math.sin(aj)]; q = c + [(-.0025 if cote else .0025), rj * math.cos(am), rj * math.sin(am)]; S.append((p, q)); e = unit(q - p); R.append(tube("rayon-ecrou", [q - e * .013, q + e * .002], .0017, M["noir"], res=2))
    V = []; F = []
    for p, q in S:  # rayons plats, 2,2 × 0,9 mm
        e = unit(q - p); la = unit(np.cross(e, X)); ep = np.cross(e, la); j = len(V); V += [w + la * .0011 * u + ep * .00045 * v for w in (p, q) for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; F += [(j + i, j + (i + 1) % 4, j + 4 + (i + 1) % 4, j + 4 + i) for i in range(4)]
    R.append(maille("rayons", V, F, M["rayon"], lisse=False))
    va = c + [0, .024 * math.cos(phase + .13) * 0 + (rj + .001) * math.cos(phase + .13), (rj + .001) * math.sin(phase + .13)]; e = unit(c - va); R.append(tube("valve", [va, va + e * .030], .0030, M["noir"], res=3)); R.append(tube("valve", [va + e * .030, va + e * .040], .0019, M["acier"], res=2))
    xd = .0405 if arriere else .0365; aj = np.linspace(0, 2 * np.pi, 24, endpoint=False)  # le disque : piste percée, araignée noire
    trous = [cercle(c + [0, (.0735 + .0035 * (-1) ** i) * math.cos(t), (.0735 + .0035 * (-1) ** i) * math.sin(t)], .0024, 10) for i, t in enumerate(np.linspace(0, 2 * np.pi, 36, endpoint=False))]
    R.append(plat("disque", cercle(c, .080, 120), xd, .0018, M["acier"], [cercle(c, .0655, 90)] + trous))
    for t in np.linspace(0, 2 * np.pi, 6, endpoint=False): d1 = np.array([0, math.cos(t + phase), math.sin(t + phase)]); d2 = np.array([0, math.cos(t + phase + .5), math.sin(t + phase + .5)]); R.append(fuseau("disque-bras", [c + [xd, 0, 0] + d1 * .014, c + [xd, 0, 0] + (d1 + d2) * .024, c + [xd, 0, 0] + d2 * .067], [.0012], [.006, .0045, .0055], M["noir"], m=12))
    for o in R: o["tourne"] = 1 if not arriere else 2
    return R


def dent(nom, c, z, x, ep, mat, creux=None):
    """Une couronne ou un plateau : le pas de 12,7 mm donne le rayon."""
    rp = .0127 / (2 * math.sin(math.pi / z)); return rp, plat(nom, cercle(c, rp - .0038, r2=rp + .0036, dents=z), x, ep, mat, [cercle(c, creux or rp - .012, 64)])


def courroie(C, pas=.0127):
    """Le chemin de la chaîne autour de cercles (centre yz, rayon, sens). Renvoie des points au pas de la chaîne."""
    n = len(C); T = []
    for i in range(n):
        (a, r1, s1), (b, r2, s2) = C[i], C[(i + 1) % n]; d = b - a; L = np.linalg.norm(d); u = d / L; v = np.array([-u[1], u[0]]); k = (s1 * r1 - s2 * r2) / L; h = math.sqrt(1 - k * k); m = u * k + v * -h if False else None
        nrm = np.array([u[0] * k - v[0] * h, u[1] * k - v[1] * h]); T.append((a + nrm * s1 * r1, b + nrm * s2 * r2))
    P = []
    for i in range(n):
        a, r, s = C[i]; p, q = T[i - 1][1], T[i][0]; t0 = math.atan2(*(p - a)[::-1]); t1 = math.atan2(*(q - a)[::-1]); dt = (t1 - t0) % (2 * np.pi) if s > 0 else -((t0 - t1) % (2 * np.pi))
        P += [a + r * np.array([math.cos(t0 + dt * w), math.sin(t0 + dt * w)]) for w in np.linspace(0, 1, 24)]
    P = np.array(P + [P[0]]); l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; N = int(round(l[-1] / pas / 2)) * 2; s = np.linspace(0, l[-1], N + 1)[:-1]; return np.c_[np.interp(s, l, P[:, 0]), np.interp(s, l, P[:, 1])]


def chaine(P, xs, mat, rouleau):
    """Maillons alternés, plaques galbées et rouleaux."""
    V = []; F = []; G = []; H = []; n = len(P); a = np.linspace(0, 2 * np.pi, 9)[:-1]
    for i in range(n):
        p, q = np.r_[xs[i], P[i]], np.r_[xs[(i + 1) % n], P[(i + 1) % n]]; e = unit(q - p); h = np.cross(X, e); L = np.linalg.norm(q - p); d = .0027 if i % 2 else .0019
        prof = [(-.0040, 0), (-.0028, .0030), (.0, .0041), (L * .5, .0029), (L, .0041), (L + .0028, .0030), (L + .0040, 0), (L + .0028, -.0030), (L, -.0041), (L * .5, -.0029), (0, -.0041), (-.0028, -.0030)]
        for sg in (1, -1):
            j = len(V); k = len(prof); V += [p + e * u + h * w + X * sg * (d + t) for t in (0, .0009) for u, w in prof]; F += [tuple(range(j, j + k)), tuple(range(j + k, j + 2 * k))] + [(j + b, j + (b + 1) % k, j + k + (b + 1) % k, j + k + b) for b in range(k)]
        j = len(G); G += [p + X * sg * .0036 + (h * math.cos(t) + e * math.sin(t)) * .0021 for sg in (-1, 1) for t in a]; H += [(j + b, j + (b + 1) % 8, j + 8 + (b + 1) % 8, j + 8 + b) for b in range(8)] + [tuple(range(j, j + 8)), tuple(range(j + 8, j + 16))]
    return [maille("chaine", V, F, mat, lisse=False), maille("chaine-rouleaux", G, H, rouleau, lisse=False)]


def selle(pt, mat, M):
    """Une selle courte de 255 × 143 mm : bec étroit, creux central, ailes arrondies. pt : le milieu du dessus."""
    n, m = 40, 33; G = []; y0, y1 = pt[1] - .150, pt[1] + .105
    for t in np.linspace(0, 1, n):
        y = y0 + (y1 - y0) * t; la = np.interp(t, [0, .04, .12, .35, .55, .75, .90, .97, 1], [.006, .014, .0185, .023, .036, .063, .0715, .066, .050]); zc = pt[2] + np.interp(t, [0, .06, .2, .5, .75, .92, 1], [-.013, -.004, .001, -.001, .001, .008, .004]); tb = np.interp(t, [0, .1, .4, .7, 1], [.016, .026, .034, .026, .018]); L = []
        for u in np.linspace(-1, 1, m):
            x = math.sin(u * np.pi / 2) if abs(u) < .75 else math.copysign(math.sin(.75 * np.pi / 2) + (abs(u) - .75) * .30, u); x *= la; f = abs(u); z = zc - .012 * f ** 3 * (la / .07) - tb * np.clip((f - .62) / .38, 0, 1) ** 1.6 - .0065 * math.exp(-(x / .008) ** 2) * np.clip((t - .12) / .2, 0, 1) * np.clip((.97 - t) / .1, 0, 1); L.append((x, y, z))
        G.append(L)
    o = loft("selle", G, mat, ferme=False); e = o.modifiers.new("ep", "SOLIDIFY"); e.thickness = .009; e.offset = -1; subdiv(o, 2); R = [o]
    for s in (1, -1): R.append(tube("selle-rail", bezier([(s * .008, y0 + .030, pt[2] - .024), (s * .020, y0 + .075, pt[2] - .044), (s * .022, pt[1] - .02, pt[2] - .048), (s * .022, pt[1] + .045, pt[2] - .046), (s * .040, y1 - .020, pt[2] - .018)], 5), .0036, M["acier"]))
    return R


def velo(mats=None, selle_haut=.735, angle=150., recul=.0):
    """selle_haut : du boîtier au dessus de la selle, le long du tube. angle : manivelle droite. Renvoie les objets et les repères utiles."""
    M = dict(cadre=matiere((.020, .040, .046), "cadre", .30, coat=.75, var=.06), noir=matiere((.014, .015, .017), "noir", .42, var=.10), jante=matiere((.017, .018, .020), "jante", .36, coat=.25, var=.08), rayon=matiere((.05, .052, .056), "rayon", .35, metal=.8), acier=matiere((.52, .53, .55), "acier", .28, metal=1., var=.06), chaine=matiere((.42, .42, .43), "chaine", .30, metal=1.),
             bande=matiere((.016, .016, .017), "bande", .82, grain=(420, .5, .0008)), flanc=matiere((.33, .185, .085), "flanc", .74, grain=(600, .4, .0004)), ruban=matiere((.016, .017, .019), "ruban", .80, grain=(520, .6, .0010)), gomme=matiere((.022, .023, .025), "cocotte", .70, grain=(700, .5, .0006)), selle=matiere((.018, .018, .020), "selle", .62, grain=(460, .5, .0005)), gris=matiere((.10, .105, .112), "gris", .34, metal=.6, var=.06), bidon=matiere((.64, .65, .62), "bidon", .45, var=.04), **(mats or {})); R = []
    # --- cadre : coque de carbone fondue
    sc = BB + TIGE * .505; tt = HAUT - AXE * .030; hd = BAS + AXE * .040; C = []
    C.append(fuseau("t", droite(HAUT - AXE * .004, BAS + AXE * .004), [.0225, .021, .0225, .0265], [.024, .0225, .024, .028], M["cadre"]))
    C.append(fuseau("t", bezier([tt, tt * .5 + (sc - TIGE * .030) * .5 + [0, 0, .004], sc - TIGE * .030]), [.0190, .0165, .0140], [.0215, .0165, .0150], M["cadre"], carre=2.6))
    C.append(fuseau("t", droite(hd, BB + [0, -.010, .012]), [.0215, .0225, .0300], [.0285, .0270, .0290], M["cadre"], carre=2.6))
    C.append(fuseau("t", droite(BB, sc), [.030, .0190, .0165, .0165], [.026, .0195, .0190, .0190], M["cadre"], carre=2.3)); C.append(fuseau("t", droite(BB - [.043, 0, 0], BB + [.043, 0, 0]), [.0235], [.0235], M["cadre"], lat=Y))
    for s in (1, -1):
        C.append(fuseau("t", bezier([BB + [s * .026, .028, -.004], BB + [s * .036, .110, .010], ARR + [s * .055, -.150, -.022], ARR + [s * .067, -.030, -.006]]), [.010, .0075, .0070, .0060], [.0190, .0155, .0120, .0110], M["cadre"], carre=2.5)); C.append(fuseau("t", bezier([sc - TIGE * .098 + [s * .010, .010, 0], (sc - TIGE * .098) * .55 + ARR * .45 + [s * .044, .004, -.002], ARR + [s * .066, -.004, .026], ARR + [s * .067, 0, -.002]]), [.0070, .0062, .0062, .0060], [.0098, .0080, .0085, .0125], M["cadre"], carre=2.3)); C.append(fuseau("t", droite(ARR + [s * .060, 0, 0], ARR + [s * .073, 0, 0]), [.0135], [.0135], M["cadre"], lat=Y))
    R.append(fond("cadre", C, M["cadre"])); C = []; cou = BAS - AXE * .006
    for s in (1, -1): C.append(fuseau("t", bezier([cou + [s * .004, 0, 0], cou - AXE * .022 + [s * .026, -.002, 0], cou - AXE * .075 + [s * .0400, -.006, 0], AV * .5 + cou * .5 + [s * .0470, -.010, -.02], AV + [s * .054, .004, .030], AV + [s * .056, 0, -.004]]), [.016, .0140, .0100, .0085, .0080, .0070], [.0215, .0230, .0205, .0165, .0130, .0125], M["cadre"], carre=2.4)); C.append(fuseau("t", droite(AV + [s * .049, 0, 0], AV + [s * .062, 0, 0]), [.0125], [.0125], M["cadre"], lat=Y))
    C.append(fuseau("t", droite(cou + AXE * .003, cou - AXE * .020), [.0265], [.0275], M["cadre"])); R.append(fond("fourche", C, M["cadre"]))
    R += [tube("axe", [c + [s * .062, 0, 0], c + [s * (.0655 if c is AV else .0755), 0, 0]], .0075, M["noir"]) for c in (AV, ARR) for s in (1, -1)]
    # --- direction, potence, cintre, ruban
    t = _c + AXE * .020; e = [HAUT + AXE * k for k in (0, .0005)]
    R.append(fuseau("jeu", droite(HAUT - AXE * .002, HAUT + AXE * .008), [.0235, .0195], [.0245, .0195], M["noir"]))
    for k in range(2): R.append(fuseau("entretoise", droite(HAUT + AXE * (.0085 + k * .0108), HAUT + AXE * (.0188 + k * .0108)), [.0172], [.0172], M["noir"]))
    d = unit(CINTRE - _c); po = [fuseau("t", droite(_c - AXE * .020, _c + AXE * .020), [.0190], [.0190], M["noir"]), fuseau("t", droite(_c, CINTRE), [.0170, .0155, .0185], [.0180, .0150, .0185], M["noir"], carre=2.8), fuseau("t", droite(CINTRE - X * .024, CINTRE + X * .024), [.0200], [.0200], M["noir"], lat=Y)]
    R.append(fond("potence", po, M["noir"], .0013, 6)); R.append(fuseau("capuchon", droite(t, t + AXE * .004), [.0180, .0150], [.0180, .0150], M["noir"]))
    for s in (1, -1):
        G = bezier([guidon(p, s) for p in GUIDON], 14); l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(G, axis=0), axis=1))]; r0 = np.interp(np.abs(G[:, 0]), [0, .04, .075, .1], [.0159, .0159, .0125, .0120]); R.append(fuseau("cintre", G, r0, r0, M["noir"], lat=Z if False else np.array([.3, .5, 1.])))
        k = np.abs(G[:, 0]) > .082; Q = G[k]; q = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]; u = np.arange(0, q[-1], .0011); Q = np.c_[[np.interp(u, q, Q[:, i]) for i in range(3)]].T; dents_ = (u % .026) / .026; r1 = .0152 + .0010 * dents_ - .0007 * np.exp(-((dents_ - 1) / .08) ** 2); R.append(fuseau("ruban", Q, r1, r1, M["ruban"], lat=np.array([.3, .5, 1.]), m=24)); f = unit(Q[-1] - Q[-6]); R.append(fuseau("bouchon", droite(Q[-1], Q[-1] + f * .006), [.0150, .0120], [.0150, .0120], M["noir"], lat=X))
        # la cocotte : une poignée de caoutchouc qui prolonge le cintre, relevée au bout ; puis son levier
        h = lambda a, b, x=0.: guidon((.2105 + x, a, b), s); co = [fuseau("t", bezier([h(.052, -.006), h(.078, -.004), h(.102, 0), h(.124, .006), h(.138, .018), h(.142, .033)]), [.0145, .0155, .0145, .0150, .0140, .0095], [.0175, .0185, .0170, .0190, .0140, .0085], M["gomme"], carre=2.4, m=32), fuseau("t", bezier([h(.080, -.012), h(.108, -.013), h(.130, -.010)]), [.0140, .0135, .0120], [.0150, .0155, .0130], M["gomme"], carre=2.4)]
        R.append(fond("cocotte", co, M["gomme"], .0011, 8)); R.append(fuseau("levier-tete", bezier([h(.120, -.010), h(.138, -.008), h(.146, .004)]), [.0125, .0115, .0075], [.013, .012, .007], M["noir"], carre=3)); R.append(fuseau("levier", bezier([h(.139, -.006), h(.146, -.026, .002), h(.146, -.060, .005), h(.136, -.092, .008), h(.127, -.112, .011), h(.128, -.122, .012)]), [.0080, .0088, .0080, .0078, .0085, .0060], [.0060, .0040, .0032, .0030, .0032, .0026], M["noir"], carre=2.6)); R.append(fuseau("palette", bezier([h(.128, -.032, .004), h(.128, -.058, .007), h(.120, -.080, .010)]), [.0085, .0100, .0070], [.0022], M["gris"], carre=2.6))
        R.append(tube("gaine", bezier([h(.085, -.020), h(.060, -.028, -.012), guidon((.186, .012, -.018), s), guidon((.12, .010, -.018), s), guidon((.045, .020, -.022), s), HAUT + AXE * .012 + [s * .008, -.022, 0], HAUT - AXE * .012 + [s * .010, -.020, 0]], 6)[14:], .0024, M["noir"], res=3))
    # --- tige de selle, selle
    ps = BB + TIGE * selle_haut + [0, recul, 0]; sb = BB + TIGE * (selle_haut - .062)
    R.append(fuseau("collier", droite(sc - TIGE * .006, sc + TIGE * .008), [.0185], [.0205], M["noir"])); R.append(fuseau("tige", droite(sc - TIGE * .02, sb), [.0136], [.0136], M["noir"])); R.append(fuseau("chariot", droite(sb + [0, -.024, .010], sb + [0, .026, .010]), [.0275], [.0085], M["noir"], carre=3.4)); R += selle(ps + [0, SELLE_AVANCE, 0], M["selle"], M)
    # --- roues
    R += roue(AV, M, False, .35); R += roue(ARR, M, True, .10)
    # --- freins : étriers posés à plat
    R.append(fuseau("etrier", bezier([ARR + [.043, -.104, .006], ARR + [.043, -.078, .014], ARR + [.043, -.052, .020]]), [.014, .016, .012], [.012, .016, .012], M["noir"], carre=3)); R.append(fuseau("etrier", bezier([AV + [.040, .040, .052], AV + [.040, .052, .078], AV + [.040, .058, .108]]), [.014, .016, .012], [.012, .016, .012], M["noir"], carre=3))
    # --- transmission : 50/34, cassette 11-34, dérailleurs
    r50, o = dent("plateau", BB, 50, CHAINE_X - .0035, .0032, M["gris"], .0830); T = [o]; T.append(dent("petit-plateau", BB, 34, CHAINE_X + .0040, .0028, M["gris"], .0520)[1]); a = math.radians(angle); dm = np.array([0, -math.sin(a), math.cos(a)])
    for i in range(4):
        q = rot(X, 45 + 90 * i + (18 if i % 2 else -18)) @ dm; T.append(fuseau("etoile", [BB + [-.052, 0, 0] + q * .012, BB + [-.051, 0, 0] + q * .050, BB + [-.0485, 0, 0] + q * .092], [.0042, .0036, .0028], [.017, .0105, .0125], M["noir"], carre=2.8))
    for s, d in ((-1, dm), (1, -dm)):
        p = BB + d * MANIVELLE; T.append(fond("manivelle", [fuseau("t", bezier([BB + [s * .0560, 0, 0] - d * .014, BB + [s * .0590, 0, 0] + d * .05, BB + [s * .0640, 0, 0] + d * .110, p + [s * .0665, 0, 0] + d * .010]), [.0085, .0075, .0065, .0060], [.0190, .0145, .0125, .0125], M["noir"], carre=2.8), fuseau("t", droite(BB + [s * .045, 0, 0], BB + [s * .063, 0, 0]), [.0185], [.0185], M["noir"], lat=Y), fuseau("t", droite(p + [s * .061, 0, 0], p + [s * .072, 0, 0]), [.0140], [.0140], M["noir"], lat=Y)], M["noir"], .0014, 6)); T.append(tube("pedale-axe", [p + [s * .070, 0, 0], p + [s * .090, 0, 0]], .0065, M["acier"]))
    xk = np.linspace(-.0225, -.0585, 11); Zk = (34, 30, 27, 24, 21, 19, 17, 15, 13, 12, 11); K = []
    for x, z in zip(xk, Zk): K.append(dent("couronne", ARR, z, x, .0017, M["acier"], max(.0145, .0127 / (2 * math.sin(math.pi / z)) - .016))[1])
    K.append(tube("corps-cassette", [ARR + [-.020, 0, 0], ARR + [-.0605, 0, 0]], .0150, M["gris"], res=8))
    for o in K: o["tourne"] = 2
    z = 7; xr = xk[z - 1]; rk = .0127 / (2 * math.sin(math.pi / Zk[z - 1])); g1, g2 = ARR + [xr, .002, -.066], ARR + [xr, -.020, -.128]; rg = .0127 / (2 * math.sin(math.pi / 12))
    yz = lambda p: np.array(p[1:]); CH = [(yz(BB), r50, 1), (yz(ARR), rk, 1), (yz(g1), rg, -1), (yz(g2), rg, 1)]  # sens direct dans (y, z) : la chaîne rentre par le haut du plateau
    P = courroie([(np.array(c), r, s) for c, r, s in CH]); xs = np.interp(P[:, 0], [BB[1] + .02, ARR[1] - .02], [CHAINE_X - .0035, xr]); R += chaine(P, xs, M["chaine"], M["gris"])
    for g in (g1, g2): R.append(plat("galet", cercle(g, rg - .0034, r2=rg + .0026, dents=12), xr, .0026, M["noir"])); R.append(tube("galet-vis", [g + [-.0075, 0, 0], g + [.0075, 0, 0]], .0042, M["gris"]))
    for dx in (-.0068, .0062): R.append(fuseau("chape", bezier([g1 + [dx, -.004, .012], g1 + [dx, .004, -.012], (g1 + g2) / 2 + [dx, .010, 0], g2 + [dx, .004, .008], g2 + [dx, 0, -.012]]), [.0011], [.0085, .0120, .0095, .0100, .0060], M["noir"], carre=2.6))
    R.append(fuseau("derailleur", bezier([ARR + [-.074, .006, -.020], ARR + [-.080, .016, -.040], g1 + [-.022, .012, .010], g1 + [-.010, .002, .002]]), [.0080, .0100, .0110, .0080], [.0110, .0130, .0140, .0120], M["noir"], carre=2.8)); R.append(fuseau("patte", droite(ARR + [-.0715, 0, -.004], ARR + [-.0735, .008, -.026]), [.004], [.0105, .0085], M["noir"]))
    R.append(tube("gaine", bezier([ARR + [-.066, -.060, -.012], ARR + [-.072, .020, -.004], ARR + [-.076, .040, -.026], ARR + [-.078, .024, -.044]], 6), .0022, M["noir"], res=3))
    fd = BB + TIGE * .128; R.append(fuseau("derailleur-av", droite(fd + [-.034, -.030, .000], fd + [-.030, .000, .012]), [.007, .009], [.010, .013], M["noir"], carre=3)); th = np.linspace(math.radians(94), math.radians(58), 10)
    for x in (CHAINE_X - .0105, CHAINE_X + .0035): R.append(fuseau("fourchette", [BB + [x, (r50 + .013) * math.cos(t), (r50 + .013) * math.sin(t)] for t in th], [.0008], [.0085], M["gris"]))
    # --- bidons dans leurs porte-bidons
    for a_, b_, k, plein in ((hd, BB + [0, -.010, .012], .60, 1), (sc, BB, .60, 0)):
        d = unit(np.array(a_) - b_); n = unit(np.cross(X, d)); n = n if n[2] > 0 else -n; n = n if plein else -np.cross(X, d) if (-np.cross(X, d))[1] < 0 else np.cross(X, d); L_ = np.linalg.norm(np.array(a_) - b_); b0 = np.array(b_) + d * (.120 if plein else .135) + n * .064
        pr = [(0, .030), (.004, .0355), (.05, .0365), (.110, .0365), (.118, .0330), (.128, .0330), (.136, .0365), (.158, .0360), (.170, .0300), (.176, .0305), (.190, .0290), (.194, .0140), (.196, .0095), (.212, .0090), (.214, .0115), (.222, .0100)]; q = bezier([(u, r, 0) for u, r in pr], 4)
        o = fuseau("bidon", [b0 + d * u for u, r, _ in q], q[:, 1], q[:, 1], M["bidon"], m=40); me = o.data; me.materials.append(M["noir"]); f = np.array([(np.array(p.center) - b0) @ d for p in me.polygons]); me.polygons.foreach_set("material_index", (f > .171).astype(np.int32)); R.append(o)
        for s in (1, -1): R.append(tube("porte-bidon", bezier([b0 - n * .038 + d * .118 + X * s * .010, b0 - n * .020 + d * .125 + X * s * .034, b0 + n * .018 + d * .108 + X * s * .0365, b0 + n * .036 + d * .070 + X * s * .014, b0 + n * .036 + d * .020 + X * s * .010, b0 + n * .022 - d * .003 + X * s * .010, b0 - n * .036 + d * .001 + X * s * .010], 6), .0030, M["noir"])); 
        R.append(fuseau("porte-bidon-dos", droite(b0 - n * .0415 + d * .005, b0 - n * .0415 + d * .125), [.011], [.0035], M["noir"], carre=3))
    R += T; return R, dict(selle=ps, pedales=pedalier(angle), prise={k: guidon((.2105, .100, 0), 1 if k == "L" else -1) for k in "LR"})
