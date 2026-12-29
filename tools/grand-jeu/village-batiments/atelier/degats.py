"""Les dégâts d'un bâtiment, tirés du modèle sain. Deux états : 1, abîmé ; 2, ravagé.
Chaque sommet du bâtiment porte une classe, rangée dans la place libre de l'octet de matière (_M.x = matière * 16 + classe) : le fichier sain n'a pas un octet de plus.
  0 tient toujours   1 part dès l'état 1   2 part à l'état 2
Un second fichier, nom-N-degats.glb, n'est chargé que pour une attaque : ce que la casse découvre (l'intérieur, le bord des brèches) et ce qui est tombé.
  3 se voit à l'état 1 seulement   4 aux deux   5 à l'état 2 seulement
Le même maillage porte trois à cinq morceaux qui volent : l'attribut _piece vaut 0 pour ce qui ne vole pas, 1 à 5 pour eux. Ils y sont posés par terre ; eclats.mjs dit d'où ils partent.
Dans un script de bâtiment :  DEGATS = {niveau: {1: [brèche…], 2: [brèche…]}},  une brèche : (x, y, z, rayon[, matières]) ou une fonction (milieu, matière[, longueur de la pièce]) -> bool, dans le repère du site
                              DEBRIS = lambda d, m, g, n: …      dessine ce qui est tombé, avec d.etat(3 | 4 | 5) avant chaque pièce ; d.deplace(…) remploie un morceau du modèle sain
                              ECLATS = {niveau: [(état, (x, y, z), combien de pièces)]}"""
import json, math, os
import numpy as np
from outils import rot


def tuile(x0, x1, z0, z1, y0=1.5, y1=99., t0=1.75):
    """Les tuiles et les planches d'un toit, sans sa charpente : du bois de moins de t0 mètres."""
    return lambda c, mat, t: mat == 'bois' and t < t0 and x0 < c[0] < x1 and z0 < c[2] < z1 and y0 < c[1] < y1


def boite(x0, x1, y0, y1, z0, z1, mats=None): return lambda c, mat: x0 < c[0] < x1 and y0 < c[1] < y1 and z0 < c[2] < z1 and (not mats or mat in mats)


class Casse:
    def __init__(s, m, sain, classe, site): s.m, s.sain, s.classe, s.c = m, sain, classe, 5; s.K = []; s.site = site
    def etat(s, c): s.fin(); s.c = c
    def fin(s): s.K += [s.c] * (len(s.m.F) - len(s.K))
    def effondre(s, m0, y0, sol=.12, part=.5, tas=.30, bosse=.40, etats=(1, 2), serre=.94, de=(0, 0, 0)):
        """Un toit tombé droit dedans : ses pièces, à plat, en vagues, une partie perdue. m0 : ce qu'on reprend (milieu, matière) -> bool ; y0 : la hauteur de l'égout."""
        return s.deplace(lambda c, mat, k: k in etats and m0(c, mat), (0, 0, 0), (0, 1, 0), .06, de, aussi=lambda p: (p[0] * serre, sol + tas * max(0, p[1] - y0) + bosse * max(0, math.sin(p[0] * 1.9 + p[2] * 1.1)) + .06 * math.sin(p[0] * 7 + p[2] * 5), p[2] * serre), dos=False, trous=part)
    def deplace(s, prend, pivot, axe, angle, de=(0, 0, 0), aussi=None, dos=True, trous=0):
        """Reprend les pièces du bâtiment dont le milieu plaît à prend(milieu, matière, classe), les fait tourner autour du pivot et les pousse. aussi : une déformation des points, après. dos=False : les tuiles qui tournent alors le dos à la caméra ne sont pas reprises. trous : la part des pièces perdues en route."""
        S, m = s.sain, s.m; R = np.asarray(rot(list(axe), angle)); V = S.L; n = 0; vus = {}
        for i, f in enumerate(S.F):
            if not prend(S.C[i], S.m[i], s.classe[i]) or trous and bruit(np.round(S.C[S.G.index(S.G[i])] * 3)) < trous: continue
            if not dos:
                w = np.cross(V[f[1]] - V[f[0]], V[f[-1]] - V[f[0]]); w = R @ (w if w[1] > 0 else -w)
                if (w / (np.linalg.norm(w) + 1e-9)) @ (0, .66, -.75) < -.02: continue
            if S.m[i] == 'chaume' and np.cross(V[f[1]] - V[f[0]], V[f[-1]] - V[f[0]])[1] < 0: continue      # le dessous d'une botte tombée ne se voit pas
            q = (V[f] - pivot) @ R.T + pivot + de; q = np.array([aussi(p) for p in q]) if aussi else q; b = len(m.V); m.V += q.tolist(); m.T += [S.T[k] for k in f]; m.O += [0.] * len(f); m.F.append(list(range(b, b + len(f)))); m.m.append(S.m[i]); m.lisse.append(False); m.U.append(S.U[i]); m.n += 1; m.G.append(m.n); m.nappes.add(len(m.F) - 1); n += 1
        return n


def bruit(p, k=0): return math.modf(abs(math.sin(p[0] * 127.1 + p[1] * 311.7 + p[2] * 74.7 + k) * 43758.5453))[0]


def classer(m, B, pose):
    """La classe de chaque face. Une planche, un bardeau, une poutre part en entier ; une maçonnerie se défait pierre par pierre. pose : du monde vers le repère du site."""
    m.L = np.array([pose(p) for p in m.V]); C = m.C = np.array([m.L[f].mean(0) for f in m.F]); G = {}
    for i, g in enumerate(m.G): G.setdefault(g, []).append(i)
    K = np.zeros(len(m.F), int)
    def dans(b, c, mat, t):
        if callable(b): return b(c, mat, t) if b.__code__.co_argcount == 3 else b(c, mat)
        x, y, z, r = b[:4]
        return (len(b) < 5 or mat in b[4]) and np.linalg.norm(c - (x, y, z)) < r * (.80 + .40 * bruit(np.round(c * 1.7)))
    for g, L in G.items():
        mur = m.m[L[0]] in ('mur', 'roche', 'chaume', 'ecorce', 'toile') and len(L) > 20; milieu = m.C[L].mean(0); q = m.L[[k for i in L for k in m.F[i]]]; t = np.linalg.norm(np.ptp(q, 0))
        for i in L if mur else [None]:
            c, mat = (C[i], m.m[i]) if mur else (milieu, m.m[L[0]]); k = 1 if any(dans(b, c, mat, t) for b in B.get(1, ())) else 2 if any(dans(b, c, mat, t) for b in B.get(2, ())) else 0
            if k: K[[i] if mur else L] = k
    return K


def marquer(m, K):
    """Écrit la classe dans la matière ; un sommet n'appartient qu'à des faces de même classe."""
    for i, k in enumerate(K):
        if k and '#' not in m.m[i]:
            b = len(m.V)
            for j in m.F[i]: m.V.append(m.V[j]); m.T.append(m.T[j]); m.O.append(m.O[j])
            m.F[i] = list(range(b, len(m.V))); m.m[i] += '#%d' % k


class Matieres(list):
    def index(s, ma): n, _, c = ma.partition('#'); return list.index(s, n) + (int(c) * 16 / 255 if c else 0)


LEVRES = [1]                                                                       # 0 : le bâtiment dessine lui-même les bords de ses brèches (terre, coupole)


def levres(d, sain, K, g, pierre, etat):
    """Le bord d'une brèche dans un mur : des pierres à moitié sorties, là où une face qui tient touchait une face partie."""
    M = [i for i in range(len(K)) if sain.m[i] in ('mur', 'roche')]; P = [i for i in M if 0 < K[i] <= etat]; R = [i for i in M if not 0 < K[i] <= etat]
    if not P or not R or not LEVRES[0]: return
    A, B = sain.C[P], sain.C[R]; T_ = [sain.T[sain.F[i][0]] for i in R]; faits = []; d.etat(5 if etat == 2 else 4)
    for j in np.argsort(sain.C[R][:, 1]):
        e = np.linalg.norm(A - B[j], axis=1); i = e.argmin()
        if .02 < e[i] < .62 and all(np.linalg.norm(B[j] - f) > .26 for f in faits) and len(faits) < 34:
            faits.append(B[j]); d.m.t = tuple(np.array(T_[j]) * g.uniform(.80, 1.08)); q = B[j] * .62 + A[i] * .38; pierre(d.m, q * [.985, 1, .985] + g.uniform(-.03, .03, 3), g.uniform((.24, .14, .20), (.40, .24, .32)), g, 1, .16, .06, 'mur', rot([0, 1, 0], g.uniform(0, 3)))


def franges(d, sain, K, g, nappe, etat):
    """Le bord d'un trou dans le chaume : des poignées de paille qui dépassent et retombent, là où la botte a cédé."""
    M = [i for i in range(len(K)) if sain.m[i] == 'chaume' and len(sain.F[i]) == 4]; bord = {}
    for i in M:
        for a, b in zip(sain.F[i], sain.F[i][1:] + sain.F[i][:1]): bord.setdefault((min(a, b), max(a, b)), []).append(i)
    d.etat(5 if etat == 2 else 3); haut = lambda i: np.cross(sain.L[sain.F[i][1]] - sain.L[sain.F[i][0]], sain.L[sain.F[i][3]] - sain.L[sain.F[i][0]])[1] > 0
    for (a, b), L in bord.items():
        if len(L) != 2: continue
        p = [0 < K[i] <= etat for i in L]
        if p[0] == p[1] or not haut(L[0]): continue
        A, B = sain.L[a], sain.L[b]; v = sain.C[L[p.index(True)]] - (A + B) / 2; v /= np.linalg.norm(v); n = max(3, round(np.linalg.norm(B - A) / .15)); te = np.array(sain.T[a])
        for q in range(n):
            u, w = (q + g.uniform(-.1, .1)) / n, g.uniform(.10, .22) / np.linalg.norm(B - A); l = g.uniform(.14, .62); s = A + (B - A) * u; e = A + (B - A) * min(1, u + w); f = (s + e) / 2 + v * l + (B - A) / np.linalg.norm(B - A) * g.uniform(-.12, .12); f[1] -= .30 * l; c = g.uniform(0, 5)
            d.m.t = tuple(te * g.uniform(.70, 1.12)); b0 = len(d.m.V); o = np.cross(e - s, f - s)[1] > 0; nappe(d.m, [s + [0, .012, 0], e + [0, .012, 0], f], [[0, 1, 2] if o else [0, 2, 1]], 'chaume', [[(c, 0), (c + .2, 0), (c + .1, l)] if o else [(c, 0), (c + .1, l), (c + .2, 0)]]); d.m.T[b0 + 2] = tuple(te * .55)


def ranger(ici, nom, n, table):
    """La table des morceaux qui volent, dans eclats.mjs : engendrée, on ne la modifie pas à la main."""
    f = os.path.join(ici, '..', 'eclats.mjs'); T = json.loads(open(f).read().split('ECLATS = ', 1)[1].rstrip().rstrip(';')) if os.path.exists(f) else {}; T.setdefault(nom, {})[str(n)] = table; T = {k: {q: T[k][q] for q in sorted(T[k])} for k in sorted(T)}
    L = ',\n'.join('  "%s": {\n%s\n  }' % (k, ',\n'.join('    "%s": %s' % (q, json.dumps(v)) for q, v in d.items())) for k, d in T.items()); open(f, 'w').write('// Les morceaux qui volent quand un bâtiment est frappé, par niveau. de : le milieu du morceau en place ; vers : son milieu par terre, où il est dans nom-N-degats.glb. Fichier engendré par atelier/degats.py.\nexport const ECLATS = {\n%s\n};\n' % L)
