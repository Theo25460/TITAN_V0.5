# Le monstre du brouillard. Il est tracé par ce fichier, sans modèle ni image d'ailleurs.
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
# membre : (genre, départ dans le pas, hauteur du pivot, profondeur du pivot). Genres : 0 corps, 1 jambe, 2 tête, 3 pan de cape, 4 bras
def monstre():
    # voûté, large d'épaules, une capuche à cornes, des bras trop longs qui finissent en griffes, une cape en lambeaux. Vu de trente mètres de haut, ce sont les cornes, les épaules et les griffes que l'on reconnaît
    f, g = Forme(.045), Forme(.016); C, D, O, N, K = (.036, .036, .050), (.022, .021, .031), (.58, .54, .46), (.060, .062, .080), (.66, .70, .74); T = (2, 0, 1.42, .22)
    f.c((0, .86, -.12), (0, 1.30, .14), .25, .33, C).c((-.36, 1.36, .12), (.36, 1.36, .12), .20, .20, C).b((0, 1.40, -.10), (.34, .22, .26), C)
    f.c((0, 1.18, -.12), (0, .48, -.36), .34, .33, C, (3, 0, 1.15, -.1))
    for i in range(7): x = (i - 3) / 3; f.c((x * .30, .56, -.34 + abs(x) * .14), (x * .44, .12 + .16 * (i % 2), -.52 + abs(x) * .20), .12, .025, D, (3, i / 7, 1.15, -.1))
    f.b((0, 1.60, .40), (.20, .22, .23), C, T).c((0, 1.72, .32), (0, 1.80, -.06), .13, .035, C, T).trous.append((lambda P: boule(P, (0, 1.55, .66), (.125, .145, .17)), 0))
    for s in (-1, 1):
        m, l = (4, 0 if s > 0 else .5, 1.36, .12), (1, .5 if s > 0 else 0, .88, -.04); f.c((s * .42, 1.36, .12), (s * .60, 1.02, .34), .125, .085, N, m).c((s * .60, 1.02, .34), (s * .52, .74, .74), .082, .066, N, m).b((s * .52, .71, .80), (.095, .07, .10), N, m)
        f.c((s * .15, .88, -.04), (s * .20, .48, .12), .14, .085, D, l).c((s * .20, .48, .12), (s * .19, .10, -.08), .078, .058, D, l).c((s * .19, .06, -.06), (s * .20, .04, .20), .062, .040, D, l)
        for k in (-1, 0, 1): g.ligne([(s * .52 + k * .065, .71, .84), (s * .52 + k * .10, .72, 1.02), (s * .52 + k * .115, .62, 1.17)], .034, .008, K, m)
        g.ligne([(s * .11, 1.72, .38), (s * .27, 1.90, .32), (s * .35, 2.12, .40), (s * .30, 2.32, .54)], .055, .012, O, T)
        f.yeux.append((s * .068, 1.565, .60, 2, 1.42, .22))
    for y, z, h in ((1.60, -.16, .20), (1.46, -.34, .24), (1.24, -.42, .20)): g.c((0, y - .08, z + .06), (0, y + h * .55, z - h), .055, .008, O)
    f.plus = (g, ((-.95, .45, -.75), (.95, 2.45, 1.30)), 330, .020)
    return f, ((-.85, -.05, -.85), (.85, 2.05, 1.05)), 620
def partie(f, boite, but, pas=.03):
    P, I = peau(f, *boite, pas); P, I = alleger(P, I, but); D = f.tous(P); W = np.exp(-(D - D.min(0)) / .02); W /= W.sum(0); col = np.einsum("ij,ik->jk", W, np.array([t for _, t, _ in f.L])); qui = np.array([m for _, _, m in f.L], float)[D.argmin(0)]; return P, pente(f, P), col, qui, I
def main(ou):
    bpy.ops.wm.read_factory_settings(use_empty=True); sortie, brut = {"formes": []}, b""
    for nom, fait in (("monstre", monstre),):
        f, boite, but = fait(); L = [partie(f, boite, but)]
        if hasattr(f, "plus"): L.append(partie(*f.plus))
        b, A = 0, [[], [], [], [], []]
        for P, N, C, Q, I in L:
            for k, x in enumerate((P, N, C, Q)): A[k].append(x)
            A[4].append(I + b); b += len(P)
        P, N, C, Q, I = [np.concatenate(x) for x in A]; Q = Q.copy(); Q[:, 2] = np.round(Q[:, 2], 3)
        t = {"nom": nom, "points": len(P), "triangles": len(I), "yeux": f.yeux, "ou": len(brut)}; brut += np.concatenate([P, Q[:, 2:4]], 1).astype("<f4").tobytes() + np.concatenate([np.round(N * 127), np.zeros((len(P), 1))], 1).astype("i1").tobytes() + np.concatenate([np.round(np.sqrt(np.clip(C, 0, 1)) * 255), np.zeros((len(P), 1))], 1).astype("u1").tobytes() + np.stack([Q[:, 0] * 25, np.round(Q[:, 1] * 200)], 1).astype("u1").tobytes() + (b"\0\0" if len(P) % 2 else b"") + I.astype("<u2").tobytes(); brut += b"\0" * (-len(brut) % 4); sortie["formes"].append(t); print(nom, len(P), "points", len(I), "triangles", P.min(0).round(2), P.max(0).round(2))
    j = json.dumps(sortie, separators=(",", ":")).encode(); j += b" " * (-len(j) % 4); z = gzip.compress(struct.pack("<I", len(j)) + j + brut, 9); open(os.path.join(ou, "monstres.bin"), "wb").write(z); print(len(z) // 1024, "Ko")
main(sys.argv[1])
