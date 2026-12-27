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
