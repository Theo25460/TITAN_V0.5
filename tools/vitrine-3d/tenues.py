"""Vêtements et matériel partagés : tee-shirt, short ample, pantalon, chaussettes, cheveux courts, baudrier, raquette."""
import math
import numpy as np, bpy, bmesh
from corps import *; from atelier import *


def reperes(c):
    return dict(ep=c.tete["upperarm01.L"], co=c.tete["lowerarm01.L"], ha=c.tete["upperleg01.L"], ge=c.tete["lowerleg01.L"], ch=c.tete["foot.L"], cou=c.tete["neck01"], taille=c.tete["spine04"][2])


def tee(s, mat, manche=.52, long=-.03, ample=.020, col=.0, raideur=14, pli=.30):
    r = reperes(s.c); ep, co, ha, cou = r["ep"], r["co"], r["ha"], r["cou"]; plans = [((0, cou[1] - .02, cou[2] + .004 + col), (0, -.45, 1)), ((0, 0, ha[2] + long), (0, 0, -1), lambda p: abs(p[0]) < ep[0] + .06)]
    for g in (1, -1):
        a, b = ep * [g, 1, 1], co * [g, 1, 1]; plans.append((a + (b - a) * manche, unit(b - a), lambda p, g=g: p[0] * g > ep[0] - .03))
    d = unit(co - ep)
    def ecart(p, n):
        q = np.array([abs(p[0]), p[1], p[2]]); m = np.clip((q - ep) @ d / (np.linalg.norm(co - ep) * manche), 0, 1) if q[0] > ep[0] - .02 else 0; return .005 + ample * max(np.clip((ep[2] - .09 - p[2]) / .28, 0, 1) if q[0] < ep[0] + .01 else 0, .8 * m)
    o = s.coupe("tee", plans, ecart, mat, sub=2 if raideur < 12 else 1); s.tombe(o, lambda p: .95 * np.clip((p[2] - (ep[2] - .012)) / .03, 0, 1) * (abs(p[0]) < ep[0] + .01), masse=.12 if raideur >= 12 else .09, raideur=raideur, pli=pli, suivi=lambda p: .06 + .22 * (abs(p[0]) > ep[0] - .03)); return o


def bas(s, mat, jusqu=.80, ample=.020, taille=-.02, nom="bas", raideur=14, pli=.35, serre_bas=False, suivi=.07):
    """Short ou pantalon. jusqu : part de la jambe couverte, de la hanche (0) à la cheville (1)."""
    r = reperes(s.c); ha, ge, ch = r["ha"], r["ge"], r["ch"]; zb = ha[2] + (ch[2] - ha[2]) * jusqu; zt = r["taille"] + taille
    o = s.coupe(nom, [((0, 0, zt), (0, .10, 1)), ((0, 0, zb), (0, 0, -1))], lambda p, n: .004 + ample * np.clip((ha[2] + .06 - p[2]) / .16, 0, 1) * (np.clip((p[2] - zb) / .10, .25, 1) if serre_bas else 1) * (1 if abs(p[0]) > .035 or n[0] * p[0] > 0 else .35), mat, sub=1, garde=lambda p: abs(p[0]) < ha[0] + .13)  # sans les poignets, à la même hauteur que la taille
    s.tombe(o, lambda p: max(np.clip((p[2] - (zt - .05)) / .02, 0, 1), .9 * (p[2] < zb + .012) if serre_bas else 0), masse=.16, raideur=raideur, pli=pli, suivi=suivi); return o


def chaussettes(s, mat, haut=.10, epais=.0009):
    z = reperes(s.c)["ch"][2]; o = s.coupe("chaussettes", [((0, 0, z + haut), (0, 0, 1))], lambda p, n: .0006, mat, source="collants", sub=2, garde=lambda p: z - .012 < p[2] < z + haut + .01); s.moule(o, epais, 1); return o


def courts(s, col, n=70000, long=.012, boucle=0., recul=0., graine=2, gris=0., r0=.00008, couche=.75, nuque=0.):
    """Cheveux courts. boucle : tour des frisures en mètres. gris : part de cheveux blancs."""
    s.teinte(col, .9, recul); P, N, r = s.cuir(n, graine, lambda p: s.implante(p, recul)[0]); n = len(P); m = 12 if boucle else 8; u = np.linspace(0, 1, m); C = np.zeros((n, m, 3)); L = long * r.uniform(.65, 1.15, n); ze = P[:, 2].max(); bas_ = np.clip((ze - .045 - P[:, 2]) / .09, 0, 1); L *= 1 - .72 * bas_
    dr = np.c_[np.sign(P[:, 0]) * .25, np.full(n, .45), np.full(n, -.55)] + r.normal(0, .22, (n, 3)); dr -= (dr * N).sum(1, keepdims=True) * N; dr /= np.linalg.norm(dr, axis=1, keepdims=True); t2 = np.cross(N, dr); ph = r.uniform(0, 6.28, n)
    for i, v in enumerate(u):
        C[:, i] = P + N * (L * (v if boucle else (1 - couche) * v + couche * .45 * math.sin(v * 1.9)))[:, None] + (0 if boucle else 1) * dr * (L * couche * v ** 1.3)[:, None]
        if boucle: C[:, i] += boucle * min(1, v * 3) * (np.cos(ph + v * 13)[:, None] * dr + np.sin(ph + v * 13)[:, None] * t2)
    if gris:
        k = r.random(n) < gris; s.meches("cheveux", C[~k], poil(col, "poil"), r0=r0, r1=r0 * .6); s.meches("cheveux-gris", C[k], poil((.62, .60, .57), "gris"), r0=r0, r1=r0 * .6)
    else: s.meches("cheveux", C, poil(col, "poil"), r0=r0, r1=r0 * .6)


def barbe(s, col, n=9000, long=.004, gris=0., graine=4):
    from scipy.spatial import cKDTree
    V, N = s.c.V, s.c.N; oe = V[s.c.grp["helper-l-eye"]]; ze = oe[:, 2].mean(); yf = oe[:, 1].min(); r = np.random.default_rng(graine); F = [f for f, g in zip(s.c.F, s.c.G) if g == "body"]; T = [t for f in F for t in ([f[:3], [f[0], f[2], f[3]]] if len(f) > 3 else [f])]; T = np.array(T); ce = V[T].mean(1); bz = V[s.c.grp["body"]]; menton = bz[(np.abs(bz[:, 0]) < .01) & (bz[:, 1] < yf + .02) & (bz[:, 2] < ze - .09)]
    zone = (ce[:, 2] < ze - .052 - .35 * np.clip(-(ce[:, 1] - yf - .03), -.05, .02)) & (ce[:, 2] > ze - .135) & (ce[:, 1] < yf + .095) & (np.abs(ce[:, 0]) < .085); T = T[zone]; a, b, c = V[T[:, 0]], V[T[:, 1]], V[T[:, 2]]; ar = np.linalg.norm(np.cross(b - a, c - a), axis=1); i = r.choice(len(T), n, p=ar / ar.sum()); w = r.dirichlet((1, 1, 1), n)[:, :, None]; P = (V[T[i]] * w).sum(1); M = (N[T[i]] * w).sum(1); M /= np.linalg.norm(M, axis=1, keepdims=True)
    lev = (np.abs(P[:, 0]) < .027) & (np.abs(P[:, 2] - (ze - .077)) < .0095) & (P[:, 1] < yf + .02); P, M = P[~lev], M[~lev]; n = len(P); d = np.array([0, -.1, -1.]) + r.normal(0, .3, (n, 3)); C = np.stack([P + (M * .55 * v + unit(d) * 0 + d * .6 * v ** 1.4) * long * r.uniform(.6, 1.2, (n, 1)) for v in np.linspace(0, 1, 6)], 1); k = r.random(n) < gris
    if (~k).any(): s.meches("barbe", C[~k], poil(col, "barbe"), r0=.00006, r1=.00003)
    if k.any(): s.meches("barbe-grise", C[k], poil((.60, .58, .55), "barbe-g"), r0=.00006, r1=.00003)


def jugulaire(B, oe, ze, ctr, hauts, sangle_):
    """Les deux brins de chaque côté de l'oreille, puis la boucle sous le menton. hauts(g) : où ils partent du casque."""
    R = []; peau_ = lambda y, z, g: max((abs(p[0]) for p in B if abs(p[1] - y) < .010 and abs(p[2] - z) < .010 and p[0] * g > 0), default=.05) * g
    me = B[(np.abs(B[:, 0]) < .012) & (B[:, 1] < oe[:, 1].min() + .05) & (B[:, 2] < ze - .085) & (B[:, 2] > ze - .15)]; bas_ = me[np.argmin(me[:, 2])] + [0, .012, -.004]
    for g in (1, -1):
        jo = np.array([0, ctr[1] - .012, ze - .062]); jo[0] = peau_(jo[1], jo[2], g) + .004 * g
        for h in hauts(g): mi = (h + jo) / 2; mi[0] = max(abs(peau_(mi[1], mi[2], g)) + .004, abs(mi[0])) * g; R.append(tube("casque-jugulaire", [h, mi, jo], .0028, sangle_, res=2))
        mi = (jo + bas_) / 2; mi[0] = peau_(mi[1], mi[2], g) + .003 * g; R.append(tube("casque-jugulaire", [jo, mi, bas_], .0028, sangle_, res=2))
    return R


def casque_route(s, c, couleur, interieur, sangle_):
    """Un casque de vélo de route : des nervures d'avant en arrière, de longues ouïes percées, l'arrière qui se prolonge."""
    from scipy.spatial import cKDTree
    B = c.V[c.grp["body"]]; oe = c.V[c.grp["helper-l-eye"]]; ze = oe[:, 2].mean(); T = B[B[:, 2] > ze - .02]; ctr = np.array([0, (T[:, 1].min() + T[:, 1].max()) / 2 + .002, ze + .022]); q = T - ctr; rq = np.linalg.norm(q, axis=1); tr = cKDTree(q / rq[:, None])
    # ouïes : (milieu et demi-largeur en degrés sur le côté, début et fin d'avant en arrière)
    ou = [(0, 6.2, ((14, 62), (74, 118), (128, 160))), (19.5, 5.6, ((10, 70), (80, 126), (134, 163))), (38.5, 5.4, ((14, 74), (84, 150))), (56.5, 4.8, ((26, 84), (94, 146)))]; bandes = sorted([(-a, w, r) for a, w, r in ou if a] + ou); be = np.linspace(4, 183, 130); n = len(be)
    def larg(b, r):  # une ouïe s'affine à ses deux bouts
        for x, y in r:
            if x - 6 <= b <= y + 6: t = np.clip((b - x) / (y - x), 0, 1); return .30 + .70 * math.sin(np.pi * t) ** .55
        return .30
    P = []; vide = []
    for b in be:
        bord = [-78]; [bord.extend((a - w * larg(b, r), a + w * larg(b, r))) for a, w, r in bandes]; bord.append(78); L = []; v = []
        for i in range(len(bord) - 1): k = 3; L += list(np.linspace(bord[i], bord[i + 1], k, endpoint=False)); v += [bandes[i // 2][2] if i % 2 else None] * k
        L.append(bord[-1]); ligne = []
        for a in L:
            f = math.radians(b); g = math.radians(a); d = np.array([math.sin(g), -math.cos(g) * math.cos(f), math.cos(g) * math.sin(f)]); d = unit(d); _, k = tr.query(d, k=30); ligne.append((d, np.percentile(rq[k], 60)))
        P.append(ligne); vide.append(v)
    D = np.array([[d for d, _ in l] for l in P]); H = np.array([[r for _, r in l] for l in P])
    for _ in range(25): H[1:-1] = (H[:-2] + 2 * H[1:-1] + H[2:]) / 4; H[:, 1:-1] = (H[:, :-2] + 2 * H[:, 1:-1] + H[:, 2:]) / 4
    bb = be[:, None]; ext = .026 + .006 * np.sin(np.radians(np.clip(bb, 0, 180))) + .017 * np.exp(-((bb - 158) / 24) ** 2) - .008 * np.clip((bb - 165) / 18, 0, 1); lat = np.degrees(np.arcsin(np.clip(D[:, :, 0], -1, 1))); ext = ext - .010 * np.clip((np.abs(lat) - 55) / 25, 0, 1)
    nerv = np.zeros_like(H)
    for a, w, r in bandes: nerv = np.maximum(nerv, np.exp(-((lat - a) / (w * 1.25)) ** 2))
    Q = ctr + D * (H + ext + .0035 * (1 - nerv))[:, :, None]; m = Q.shape[1]; F = []
    for i in range(n - 1):
        for j in range(m - 1):
            r = vide[i][j]; b = (be[i] + be[i + 1]) / 2
            if r and any(x < b < y for x, y in r): continue
            F.append((i * m + j, (i + 1) * m + j, (i + 1) * m + j + 1, i * m + j + 1))
    o = maille("casque", Q.reshape(-1, 3), F, matiere(couleur, "coque-route", .26, coat=.55, var=.03)); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS"); k = max(bm.faces, key=lambda f: f.calc_center_median().z)
    if k.normal.z < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
    bm.to_mesh(o.data); bm.free(); o.data.shade_smooth(); o.data.materials.append(interieur); e = o.modifiers.new("ep", "SOLIDIFY"); e.thickness = .019; e.offset = -1; e.material_offset = 1; e.material_offset_rim = 1; e.edge_crease_outer = .5; subdiv(o, 1); R = [o]
    ar = Q[-1][m // 2]; bpy.ops.mesh.primitive_cylinder_add(radius=.010, depth=.010, location=ar + [0, -.014, -.022], rotation=(np.pi / 2, 0, 0)); b = bpy.context.object; b.name = "casque-molette"; b.data.materials.append(interieur); R.append(b)
    nu = [Q[-1][m // 2 + k] * [1, 1, 0] + [0, -.018, ar[2] - .020 + .02 * (abs(k) / 12) ** 2] for k in range(-12, 13, 4)]; R.append(tube("casque-serrage", nu, .0042, interieur, res=3)); bas = Q[:, [0, -1]]
    R += jugulaire(B, oe, ze, ctr, lambda g: [Q[int(n * t)][-1 if (Q[0][-1][0] > 0) == (g > 0) else 0] - [0, 0, .004] for t in (.40, .66)], sangle_)
    bpy.context.view_layer.update()
    for o in R: s.rigide(o, "head")
    return R


def lunettes(s, c, verre, monture):
    """Un écran de sport : une seule visière courbe devant les deux yeux, échancrée au nez, deux branches droites."""
    B = c.V[c.grp["body"]]; oe = c.V[c.grp["helper-l-eye"]]; ze = oe[:, 2].mean(); yf = oe[:, 1].min(); G = []; ang = np.linspace(-66, 66, 45); r0 = .072; cy = yf - .017 + r0
    for v in np.linspace(0, 1, 9):
        L = []
        for a in ang:
            t = math.radians(a); h = .021 - .006 * (abs(a) / 66) ** 2; bas_ = -.026 + .013 * (abs(a) / 66) ** 2 + .017 * math.exp(-(a / 9.5) ** 2); z = ze + bas_ + (h - bas_) * v; L.append((math.sin(t) * r0 * 1.02, cy - math.cos(t) * r0 - .003 * (v - .5), z))
        G.append(L)
    o = loft("lunettes", G, verre, ferme=False); e = o.modifiers.new("ep", "SOLIDIFY"); e.thickness = .0018; subdiv(o, 1); R = [o, tube("monture", G[-1][::4], .0021, monture, res=3)]
    for g in (1, -1): p = np.array(G[6][-1 if g > 0 else 0]); x = max((abs(q[0]) for q in B if abs(q[1] - (cy + .035)) < .01 and abs(q[2] - ze) < .012), default=.07) + .004; R.append(tube("branche", [p, (g * max(x, abs(p[0])), cy + .010, ze + .012), (g * x, cy + .060, ze + .008), (g * (x - .002), cy + .085, ze - .004)], .0022, monture, res=3))
    bpy.context.view_layer.update()
    for o in R: s.rigide(o, "head")
    return R


def casque(s, c, couleur, jonc, sangle_):
    """Un casque d'escalade : coque lisse à fentes d'aération, jonc, serrage à la nuque, jugulaire. Moulé au repos sur la tête, porté par elle."""
    from scipy.spatial import cKDTree
    B = c.V[c.grp["body"]]; oe = c.V[c.grp["helper-l-eye"]]; ze = oe[:, 2].mean(); T = B[B[:, 2] > ze - .01]; ctr = np.array([0, (T[:, 1].min() + T[:, 1].max()) / 2 + .004, ze + .030]); q = T - ctr; rq = np.linalg.norm(q, axis=1); tr = cKDTree(q / rq[:, None]); n, m = 44, 168; az = np.linspace(0, 2 * np.pi, m, endpoint=False); P = np.zeros((n, m, 3)); D = np.zeros((n, m, 3)); noir = np.zeros((n, m))
    for j, a in enumerate(az):  # azimut 0 : le front ; le bord remonte aux oreilles et descend à la nuque
        z0 = .016 + .010 * math.cos(a) - .012 * math.exp(-((a - np.pi) / .7) ** 2) + .010 * math.exp(-((abs(math.sin(a)) - 1) / .25) ** 2)
        for i, v in enumerate(np.linspace(0, 1, n)):
            e0 = math.atan2(z0, .10); e = e0 + (np.pi / 2 - e0) * v; d = np.array([math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)]); _, k = tr.query(d, k=24); D[i, j] = d; P[i, j] = ctr + d * (np.percentile(rq[k], 70) + .021 + .005 * math.sin(v * np.pi))
    for _ in range(14): P[1:-1] = (P[:-2] + 2 * P[1:-1] + P[2:]) / 4; P = (np.roll(P, 1, 1) + 2 * P + np.roll(P, -1, 1)) / 4
    u = np.degrees(az)[None]; v = np.linspace(0, 1, n)[:, None]
    for ca, cv, la, lv in [(180 + g * x, y, w, h) for g in (1, -1) for x, y, w, h in ((17, .40, 7, .17), (47, .36, 8, .15), (80, .34, 8, .13), (133, .38, 8, .15))]: r = np.hypot(((u - ca + 180) % 360 - 180) / la, (v - cv) / lv); noir = np.maximum(noir, np.clip((1.12 - r) / .22, 0, 1))
    P = P - D * (.0105 * noir)[:, :, None] + D * (.0022 * np.exp(-((((u + 15) % 30 - 15) / 2.2) ** 2)) * np.sin(v * np.pi) * (1 - noir))[:, :, None]
    coque = matiere(couleur, "coque", .34, coat=.25, var=.05); o = loft("casque", P, coque); o.data.materials.append(matiere((.012, .013, .015), "mousse-casque", .9)); f = (noir + np.roll(noir, -1, 1))[:-1] + (noir + np.roll(noir, -1, 1))[1:]; o.data.polygons.foreach_set("material_index", (f > 2.4).ravel().astype(np.int32)); e = o.modifiers.new("ep", "SOLIDIFY"); e.thickness = .006; e.offset = -1; subdiv(o, 1); R = [o, tube("casque-jonc", P[0][::3], .0030, jonc, cyc=True, res=3)]
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.008, location=P[-1].mean(0)); b = bpy.context.object; b.name = "casque-haut"; b.scale = (1, 1, .3); b.data.materials.append(coque); R.append(b)
    # serrage à la nuque, puis les deux brins de la jugulaire de chaque côté de l'oreille
    nu = [P[0, m // 2 + k] * [1, 1, 0] + [0, -.012, P[0, m // 2][2] - .016 - .010 * math.cos(k / 16 * np.pi / 2)] for k in range(-16, 17, 4)]; R.append(tube("casque-serrage", nu, .0045, jonc, res=3)); mo = P[0, m // 2] + [0, -.004, -.026]; bpy.ops.mesh.primitive_cylinder_add(radius=.011, depth=.012, location=mo, rotation=(np.pi / 2, 0, 0)); b = bpy.context.object; b.name = "casque-molette"; b.data.materials.append(jonc); R.append(b)
    R += jugulaire(B, oe, ze, ctr, lambda g: [P[0, int((a if g > 0 else 360 - a) / 360 * m)] for a in (62, 118)], sangle_)
    bpy.context.view_layer.update()
    for o in R: s.rigide(o, "head")
    return R


def sangle(s, nom, plans, mat, ecart=.012, epais=.004, source="collants", garde=None):
    o = s.coupe(nom, plans, lambda p, n: ecart, mat, source=source, sub=1, garde=garde); s.moule(o, epais, 1); return o


def boite(nom, l, mat, r=.002):
    bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.object; o.name = nom; o.scale = l; bpy.ops.object.transform_apply(scale=True, location=False, rotation=False); b = o.modifiers.new("b", "BEVEL"); b.width = r; b.segments = 3; o.data.materials.append(mat); o.data.shade_smooth(); return o


def monte(o, M):
    """Place un objet par une matrice 3×3 et un point."""
    R, t = M; A = np.eye(4); A[:3, :3] = R; A[:3, 3] = t; o.matrix_world = Matrix(A.tolist()) @ o.matrix_world; return o


def raquette(cadre, cordes, grip):
    """Une vraie raquette : 68,5 cm, tamis de 26 × 33 cm, cœur ouvert. Axe Z du talon vers la tête, tamis dans le plan XZ, main à z = 0,09."""
    R = []; a, b, zc = .130, .167, .518; t = np.linspace(0, 2 * np.pi, 41)[:-1]; prof = [(-.006, -.0115), (.004, -.0115), (.0065, -.006), (.0065, .006), (.004, .0115), (-.006, .0115), (-.0045, 0)]
    A = []
    for x in t:
        d = np.array([math.sin(x), 0, math.cos(x)]); c = np.array([a * math.sin(x) * (1 - .05 * math.cos(x)), 0, zc + b * math.cos(x)]); n = unit([math.sin(x) / a, 0, math.cos(x) / b]); A.append([c + n * p + Y * q for p, q in prof])
    A = np.array(A); F = [[i * 7 + j, i * 7 + (j + 1) % 7, ((i + 1) % 40) * 7 + (j + 1) % 7, ((i + 1) % 40) * 7 + j] for i in range(40) for j in range(7)]; o = maille("cadre", A.reshape(-1, 3), F, cadre); subdiv(o, 2); R.append(o)
    for g in (1, -1): R.append(tube("coeur", [(g * .006, 0, .205), (g * .016, 0, .245), (g * .045, 0, .310), (g * .080, 0, .378), (g * .101, 0, .418)], .0088, cadre))
    P = []
    for z, r in ((0, .0178), (.004, .0182), (.012, .0166), (.10, .0160), (.195, .0156), (.200, .0148), (.225, .0145)): P.append([(r * math.cos(k * math.pi / 4 + math.pi / 8), r * .86 * math.sin(k * math.pi / 4 + math.pi / 8), z) for k in range(8)])
    R.append(loft("manche", P, grip, bouts=True)); V = []
    for i in range(-7, 8): x = i * .0162; h = b * .985 * math.sqrt(max(0, 1 - (x / a) ** 2)); R.append(tube("corde", [(x, .0008, zc - h), (x, .0008, zc + h)], .00068, cordes, res=1)) if h > .02 else None
    for i in range(-8, 9): z = i * .0182; w = a * .985 * math.sqrt(max(0, 1 - (z / b) ** 2)); R.append(tube("corde", [(-w, -.0008, zc + z), (w, -.0008, zc + z)], .00068, cordes, res=1)) if w > .02 else None
    return R
