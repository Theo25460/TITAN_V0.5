# Les quatre ombres du brouillard : un cerf, une personne qui porte sa barque sur l'épaule, une personne voûtée, un chien. Tout est tracé par ce fichier, sans modèle ni image d'ailleurs.
# Une forme = des volumes fondus ensemble (distance signée), une peau posée dessus, puis allégée. Chaque point sait à quel membre il tient et sa vraie couleur, celle que le faisceau lui rend.
# usage : python ombres.py <dossier donnees>
import sys, json, gzip, struct, os
import numpy as np
import bpy
E = 1e-9
def capsule(P, a, b, ra, rb):
    a, b = np.array(a, float), np.array(b, float); ab = b - a; t = np.clip(((P - a) @ ab) / (ab @ ab + E), 0, 1); return np.linalg.norm(P - a - t[:, None] * ab, axis=1) - (ra + (rb - ra) * t)
def boule(P, c, r):
    q = (P - np.array(c, float)) / np.array(r, float); k = np.linalg.norm(q, axis=1); return (k - 1) * min(r) * np.clip(k, .3, 1.6)
def lame(P, c, d, rond=.02):
    q = np.abs(P - np.array(c, float)) - (np.array(d, float) - rond); return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(axis=1), 0) - rond
def fondre(D, k):
    m = D.min(axis=0); return m - k * np.log(np.exp(-(D - m) / k).sum(axis=0))
class Forme:
    def __init__(s, k=.035): s.L = []; s.k = k; s.yeux = []; s.trous = []; s.tord = None
    def c(s, a, b, ra, rb, teinte, m=(0, 0, 0, 0)): s.L.append((lambda P: capsule(P, a, b, ra, rb), teinte, m)); return s
    def b(s, c, r, teinte, m=(0, 0, 0, 0)): s.L.append((lambda P: boule(P, c, r), teinte, m)); return s
    def l(s, c, d, teinte, m=(0, 0, 0, 0)): s.L.append((lambda P: lame(P, c, d), teinte, m)); return s
    def ligne(s, pts, r0, r1, teinte, m=(0, 0, 0, 0)):
        n = len(pts) - 1
        for i in range(n): s.c(pts[i], pts[i + 1], r0 + (r1 - r0) * i / n, r0 + (r1 - r0) * (i + 1) / n, teinte, m)
        return s
    def tous(s, P): return np.array([f(P if s.tord is None else s.tord(P)) for f, _, _ in s.L])
    def d(s, P):
        q = fondre(s.tous(P), s.k)
        for t, k in s.trous: q = np.maximum(q, -t(P if s.tord is None else s.tord(P)) + k)
        return q
# la peau : chaque petit cube coupé en six pyramides
TETS = [(0, 5, 1, 6), (0, 1, 2, 6), (0, 2, 3, 6), (0, 3, 7, 6), (0, 7, 4, 6), (0, 4, 5, 6)]; COINS = np.array([(0, 0, 0), (1, 0, 0), (1, 1, 0), (0, 1, 0), (0, 0, 1), (1, 0, 1), (1, 1, 1), (0, 1, 1)])
def peau(f, lo, hi, pas):
    lo = np.array(lo, float); n = np.ceil((np.array(hi) - lo) / pas).astype(int) + 1; G = np.stack(np.meshgrid(*[np.arange(k) for k in n], indexing="ij"), -1).reshape(-1, 3)
    D = np.concatenate([f.d(lo + g * pas) for g in np.array_split(G, max(1, len(G) // 200000))]).reshape(n); S = np.array([n[1] * n[2], n[2], 1]); fl = D.ravel()
    C = np.stack(np.meshgrid(*[np.arange(k - 1) for k in n], indexing="ij"), -1).reshape(-1, 3); ids = (C[:, None] + COINS[None]) @ S; v = fl[ids]; ids = ids[(v.min(1) < 0) & (v.max(1) > 0)]; T = []
    for a, b, c, d in TETS:
        q = ids[:, [a, b, c, d]]; s = fl[q] < 0
        for masque in range(1, 15):
            dedans = [i for i in range(4) if masque >> i & 1]; hors = [i for i in range(4) if i not in dedans]; L = q[(s == [bool(masque >> i & 1) for i in range(4)]).all(1)]
            if not len(L): continue
            ar = lambda i, j: np.stack([L[:, i], L[:, j]], -1)
            if len(dedans) == 1: T.append(np.stack([ar(dedans[0], h) for h in hors], 1))
            elif len(dedans) == 3: T.append(np.stack([ar(h, hors[0]) for h in dedans], 1))
            else: (i, j), (k, l) = dedans, hors; T += [np.stack([ar(i, k), ar(i, l), ar(j, l)], 1), np.stack([ar(i, k), ar(j, l), ar(j, k)], 1)]
    T = np.sort(np.concatenate(T), -1); cle = T[..., 0].astype(np.int64) * len(fl) + T[..., 1]; u, inv = np.unique(cle, return_inverse=True); inv = inv.reshape(-1, 3); i, j = u // len(fl), u % len(fl); t = (fl[i] / (fl[i] - fl[j]))[:, None]; Pi, Pj = [lo + np.stack(np.unravel_index(x, n), -1) * pas for x in (i, j)]; P = Pi + (Pj - Pi) * t
    N = pente(f, P); a, b, c = P[inv[:, 0]], P[inv[:, 1]], P[inv[:, 2]]; faux = (np.cross(b - a, c - a) * N[inv].mean(1)).sum(1) < 0; inv[faux] = inv[faux][:, ::-1]; return P, inv
def pente(f, P, e=.006):
    g = np.stack([f.d(P + e * np.eye(3)[k]) - f.d(P - e * np.eye(3)[k]) for k in range(3)], -1); return g / (np.linalg.norm(g, axis=1)[:, None] + E)
def alleger(P, I, but):
    m = bpy.data.meshes.new("f"); m.from_pydata(P.tolist(), [], I.tolist()); o = bpy.data.objects.new("f", m); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.objects.active = o; w = o.modifiers.new("s", "WELD"); w.merge_threshold = .004; d = o.modifiers.new("d", "DECIMATE"); d.ratio = min(1, but / len(I)); d.use_collapse_triangulate = True
    q = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); q.calc_loop_triangles(); return np.array([v.co for v in q.vertices]), np.array([t.vertices for t in q.loop_triangles])
# membre : (genre, départ dans le pas, hauteur du pivot, profondeur du pivot). Genres : 0 corps, 1 patte, 2 tête et cou, 3 traîne d'étoffe, 4 rame, 5 queue
def cerf():
    f, g = Forme(.04), Forme(.018); R, V, B, C, S = (.30, .115, .040), (.50, .33, .18), (.72, .62, .46), (.50, .37, .20), (.07, .045, .03); T = (2, 0, 1.42, .52)
    f.c((0, 1.32, -.60), (0, 1.38, .46), .26, .29, R).b((0, 1.18, -.05), (.22, .22, .55), V).b((0, 1.36, -.66), (.24, .26, .27), R).c((0, 1.44, -.90), (0, 1.24, -1.02), .07, .03, B, (5, 0, 1.44, -.88))
    f.c((0, 1.46, .56), (0, 2.02, .98), .20, .115, R, T).c((0, 1.26, .62), (0, 1.80, 1.00), .13, .07, B, T).b((0, 2.10, 1.06), (.105, .125, .15), R, T).c((0, 2.06, 1.14), (0, 1.90, 1.46), .085, .045, V, T).b((0, 1.89, 1.49), (.045, .04, .03), S, T)
    for s in (-1, 1):
        f.c((s * .09, 2.17, 1.0), (s * .36, 2.24, .92), .055, .02, V, T)
        g.ligne([(s * .05, 2.16, 1.03), (s * .20, 2.46, .86), (s * .46, 2.80, .74), (s * .66, 3.14, .84), (s * .64, 3.50, 1.06)], .044, .026, C, T)
        for a, b in (((.10, 2.28, .98), (.14, 2.52, 1.42)), ((.33, 2.64, .81), (.36, 2.92, 1.24)), ((.54, 2.94, .78), (.90, 3.10, .92)), ((.66, 3.14, .84), (.94, 3.42, .92))): g.c((s * a[0], a[1], a[2]), (s * b[0], b[1], b[2]), .034, .020, C, T)
        for z, h, dz, ph in ((.40, 1.20, .03, 0 if s > 0 else .5), (-.62, 1.24, -.10, .75 if s > 0 else .25)): m = (1, ph, h, z); f.c((s * .15, h, z), (s * .16, .64, z + dz), .125, .058, R, m).c((s * .16, .64, z + dz), (s * .16, .16, z + .03), .050, .036, S, m).c((s * .16, .13, z + .035), (s * .165, .035, z + .075), .046, .066, (.03, .022, .018), m)
        f.yeux.append((s * .088, 2.10, 1.15, 2, 1.42, .52))
    f.plus = (g, ((-1.05, 2.05, .6), (1.05, 3.6, 1.55)), 300, .022)
    return f, ((-.5, -.05, -1.15), (.5, 2.45, 1.65)), 720
def chien():
    f = Forme(.035); R, V, S = (.27, .115, .035), (.60, .46, .28), (.09, .055, .035); T = (2, .3, .92, .36)
    f.c((0, .86, -.44), (0, .88, .32), .15, .20, R).b((0, .78, .20), (.17, .19, .25), V).c((0, .94, -.56), (0, .74, -.98), .055, .03, R, (5, 0, .94, -.54)).c((0, .74, -.98), (0, .80, -1.22), .035, .02, V, (5, 0, .94, -.54))
    f.c((0, .94, .40), (0, 1.12, .68), .14, .11, R, T).b((0, 1.14, .76), (.115, .115, .14), R, T).c((0, 1.10, .84), (0, 1.02, 1.12), .072, .042, V, T)
    for s in (-1, 1):
        f.c((s * .07, 1.21, .70), (s * .13, 1.42, .62), .045, .014, S, T)
        for z, h, dz, ph in ((.28, .80, .02, 0 if s > 0 else .5), (-.46, .82, -.10, .75 if s > 0 else .25)): m = (1, ph, h, z); f.c((s * .12, h, z), (s * .13, .42, z + dz), .095, .048, R, m).c((s * .13, .42, z + dz), (s * .13, .10, z + .02), .044, .036, V, m).c((s * .13, .06, z + .03), (s * .13, .045, z + .10), .052, .044, V, m)
        f.yeux.append((s * .068, 1.17, .86, 2, .92, .36))
    return f, ((-.4, -.05, -1.35), (.4, 1.55, 1.25)), 560
def voutee():
    f = Forme(.045); M, G, P, B = (.045, .125, .27), (.40, .075, .035), (.55, .33, .20), (.26, .16, .08); T = (2, .2, 1.40, .10)
    f.c((0, .16, -.10), (0, .95, -.16), .40, .32, M, (3, 0, 1.0, 0)).c((0, .95, -.16), (0, 1.42, -.08), .32, .25, M).b((0, 1.50, -.12), (.30, .24, .28), G)
    for i in range(7): a = i / 7 * 6.283 + .3; f.c((np.cos(a) * .30, .55, -.12 + np.sin(a) * .28), (np.cos(a) * .47, .02 + .05 * (i % 2), -.14 + np.sin(a) * .46), .10, .035, M, (3, i / 7, 1.0, 0))
    f.b((0, 1.56, .22), (.185, .20, .21), G, T).c((0, 1.52, .33), (0, 1.47, .37), .10, .09, P, T).c((0, 1.68, .08), (0, 1.62, -.22), .13, .04, G, T)
    f.c((-.24, 1.36, .02), (-.36, 1.12, .40), .10, .07, G, (4, 0, 1.36, 0)).c((-.36, 1.12, .40), (-.37, 1.10, .50), .05, .05, P, (4, 0, 1.36, 0)).c((-.37, .02, .60), (-.37, 1.62, .50), .024, .030, B, (4, 0, 1.36, 0)).c((.22, 1.34, .0), (.24, 1.02, .22), .10, .06, G)
    for s in (-1, 1): f.yeux.append((s * .06, 1.53, .43, 2, 1.40, .10))
    return f, ((-.75, -.08, -.75), (.75, 1.95, .75)), 520
def porteur():
    # quelqu'un qui porte sa barque sur l'épaule, couchée sur le côté : longue, pointue des deux bouts, ouverte vers le dehors. La tête, le corps et les deux jambes restent libres : d'en haut on voit une personne et une barque, pas un parapluie
    f = Forme(.040); H, C, P, B, S = (.10, .17, .24), (.42, .30, .17), (.55, .33, .20), (.20, .13, .08), (.07, .045, .03)
    f.c((-.03, .90, -.02), (-.05, 1.32, .02), .165, .185, H).b((-.05, 1.10, .13), (.12, .16, .09), C).b((-.09, 1.62, .10), (.115, .14, .13), P).c((-.07, 1.38, .04), (-.09, 1.52, .08), .072, .068, P)
    for s in (-1, 1):
        m = (1, 0 if s > 0 else .5, .88, 0); x = -.03 + s * .11; f.c((x, .88, 0), (x + s * .03, .47, .04), .098, .066, B, m).c((x + s * .03, .47, .04), (x + s * .03, .08, -.02), .062, .050, B, m).c((x + s * .03, .05, -.03), (x + s * .04, .045, .15), .055, .045, S, m)
        f.yeux.append((-.09 + s * .055, 1.64, .24, 0, 0, 0))
    f.c((.13, 1.31, .02), (.34, 1.10, .20), .078, .058, H).c((.34, 1.10, .20), (.56, 1.16, .34), .054, .046, P).b((.59, 1.18, .36), (.055, .06, .055), P)      # un bras passe dessous
    f.c((-.23, 1.31, .02), (-.20, 1.30, .30), .076, .058, H).c((-.20, 1.30, .30), (.14, 1.60, .46), .052, .044, P).b((.18, 1.64, .47), (.055, .06, .055), P)     # l'autre tient le bord du haut
    Q, N, K, M, I = coque(bancs=(-.95, -.10, .85), creux=(.115, .060, .028)); k, t = np.array([.62, .62, .80]), .95                                 # t : comme la barque penche vers le dehors
    q, n = (Q - [0, .80, 0]) * k, N / k; n /= np.linalg.norm(n, axis=1)[:, None] + E; R = np.array([[np.cos(t), np.sin(t), 0], [-np.sin(t), np.cos(t), 0], [0, 0, 1]]); f.deja = (q @ R.T + [.44, 1.42, .04], n @ R.T, K, M, I)
    return f, ((-.6, -.08, -.45), (.8, 1.95, .7)), 480
# une vraie barque : creuse, pointue des deux bouts ; le dehors, le dedans, le bord
def coque(nz=14, nv=8, bancs=(), creux=None):
    B, D, R = (.17, .085, .035), creux or (.34, .21, .10), (.46, .07, .03); Q = (.40, .25, .12); P, C, I = [], [], []
    def pt(i, j, e):
        z = -1 + 2 * i / nz; l = max(.62 * (1 - abs(z) ** 2.3) - e, .0); a = (j / nv - .5) * np.pi; h = .60 * abs(z) ** 2.4; fond = .50 + e + h * 1.05; haut = 1.10 + h; return (np.sin(a) * l, haut - (haut - fond) * np.cos(a) ** .62, z * (2.12 - e))
    for e, T_, sens in ((0, B, 1), (.05, D, -1)):
        b = len(P)
        for i in range(nz + 1):
            for j in range(nv + 1): P.append(pt(i, j, e)); C.append(R if e == 0 and j in (0, nv) else Q if creux and e and i % 3 == 1 else T_)
        for i in range(nz):
            for j in range(nv): q = [b + i * (nv + 1) + j, b + (i + 1) * (nv + 1) + j, b + (i + 1) * (nv + 1) + j + 1, b + i * (nv + 1) + j + 1]; I += [[q[0], q[1], q[2]], [q[0], q[2], q[3]]] if sens < 0 else [[q[0], q[2], q[1]], [q[0], q[3], q[2]]]
    P, I = np.array(P), np.array(I); n = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]); N = np.zeros_like(P); [np.add.at(N, I[:, k], n) for k in range(3)]
    dehors = np.arange(len(P)) < len(P) // 2; faux = (N * (P - np.array([0, 1.1, 0]))).sum(1)[dehors].sum() < 0
    if faux: I = I[:, ::-1]; N = -N
    k, m = (nz + 1) * (nv + 1), nv + 1; bord = []
    for j, s in ((0, 1), (nv, -1)):
        for i in range(nz): a, b_ = i * m + j, (i + 1) * m + j; t = [[a, b_, b_ + k], [a, b_ + k, a + k]]; bord += t if s > 0 else [x[::-1] for x in t]
    L = np.array(bord); up = np.cross(P[L[:, 1]] - P[L[:, 0]], P[L[:, 2]] - P[L[:, 0]])[:, 1]; L[up < 0] = L[up < 0][:, ::-1]; I = np.concatenate([I, L])
    for z in bancs:                                                                             # une planche en travers, vue des deux côtés
        l = .62 * (1 - abs(z / 2.12) ** 2.3) - .04; b = len(P); y = .92; P = np.concatenate([P, [(x * l, y, z + d) for x, d in ((-1, -.13), (1, -.13), (1, .13), (-1, .13))]]); N = np.concatenate([N, [(0, 1, 0)] * 4]); C += [Q] * 4; I = np.concatenate([I, [[b, b + 2, b + 1], [b, b + 3, b + 2], [b, b + 1, b + 2], [b, b + 2, b + 3]]])
    return P, N / (np.linalg.norm(N, axis=1)[:, None] + E), np.array(C), np.zeros((len(P), 4)), I
def partie(f, boite, but, pas=.03):
    P, I = peau(f, *boite, pas); P, I = alleger(P, I, but); D = f.tous(P); W = np.exp(-(D - D.min(0)) / .02); W /= W.sum(0); col = np.einsum("ij,ik->jk", W, np.array([t for _, t, _ in f.L])); qui = np.array([m for _, _, m in f.L], float)[D.argmin(0)]; return P, pente(f, P), col, qui, I
def main(ou):
    bpy.ops.wm.read_factory_settings(use_empty=True); sortie, brut = {"formes": []}, b""
    for nom, fait in (("cerf", cerf), ("porteur", porteur), ("voutee", voutee), ("chien", chien)):
        f, boite, but = fait(); L = [partie(f, boite, but)]
        if hasattr(f, "plus"): L.append(partie(*f.plus))
        if hasattr(f, "deja"): L.append(f.deja)
        b, A = 0, [[], [], [], [], []]
        for P, N, C, Q, I in L:
            for k, x in enumerate((P, N, C, Q)): A[k].append(x)
            A[4].append(I + b); b += len(P)
        P, N, C, Q, I = [np.concatenate(x) for x in A]; Q = Q.copy(); Q[:, 2] = np.round(Q[:, 2], 3)
        t = {"nom": nom, "points": len(P), "triangles": len(I), "yeux": f.yeux, "ou": len(brut)}; brut += np.concatenate([P, Q[:, 2:4]], 1).astype("<f4").tobytes() + np.concatenate([np.round(N * 127), np.zeros((len(P), 1))], 1).astype("i1").tobytes() + np.concatenate([np.round(np.sqrt(np.clip(C, 0, 1)) * 255), np.zeros((len(P), 1))], 1).astype("u1").tobytes() + np.stack([Q[:, 0] * 25, np.round(Q[:, 1] * 200)], 1).astype("u1").tobytes() + (b"\0\0" if len(P) % 2 else b"") + I.astype("<u2").tobytes(); brut += b"\0" * (-len(brut) % 4); sortie["formes"].append(t); print(nom, len(P), "points", len(I), "triangles", P.min(0).round(2), P.max(0).round(2))
    j = json.dumps(sortie, separators=(",", ":")).encode(); j += b" " * (-len(j) % 4); z = gzip.compress(struct.pack("<I", len(j)) + j + brut, 9); open(os.path.join(ou, "ombres.bin"), "wb").write(z); print(len(z) // 1024, "Ko")
main(sys.argv[1])
