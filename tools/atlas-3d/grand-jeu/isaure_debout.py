"""Isaure debout, pour temps_reel.py : les mêmes habits, assis puis debout, par une forme ; la cape qui marche, par quelques formes tirées du tissu simulé."""
import math
import os
import sys

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [ICI, os.path.join(ICI, '..', '..', 'grand-jeu', 'jouable', 'rendu')]
import numpy as np
from scipy.spatial import cKDTree

import gens_cousus as G
import temps_reel as TR
from corps import X, Y, Z, part, rot

TAU = math.tau
NC = 5


def matrices(L, T_, LB, TB):
    A = np.einsum('jab,jcb->jac', L, LB)
    return A, T_ - np.einsum('jab,jb->ja', A, TB)


def melee(J, W, A, t):
    return np.einsum('vk,vkab->vab', W, A[J]), np.einsum('vk,vka->va', W, t[J])


class Debout:
    def __init__(s, d, LB, TB):
        s.v = v = G.Vivant('isaure', False)
        s.LB, s.TB = LB, TB
        s.pas = G.PAS['marcher'] / v.c.ech
        V, F = d['corps_V'].astype(float), d['corps_F']
        J, W = TR.quatre(d['corps_W'])
        s.J, s.W, s.V, s.F = J, W, V, F
        # les morceaux se suivent : le rang des sommets repart de zéro à chacun
        s.P = np.r_[0, np.cumsum(np.diff(d['corps_I']) < 0)]
        v.c.poser(G.droit(v.c))
        L, T_ = s.etat()
        assert np.abs(np.diff(T_ - T_[1], axis=0)).max() < 5
        But = s.but = s.debout(L, T_)
        s.D = s.inverse(But, L, T_)
        s.formes = [('debout', s.D)]
        s.films = {}
        s.cape_qui_bouge()

    def etat(s):
        """Les os du jeu ; les yeux suivent la tête."""
        L, T_ = TR.etat(s.v.c)
        h = TR.NOMS.index('head')
        for k in 'LR':
            i = TR.NOMS.index(f'eye_{k}')
            L[i], T_[i] = L[h], T_[h] + L[h] @ (s.LB[h].T @ (s.TB[i] - s.TB[h]))
        return L, T_

    def suit(s, V, L, T_):
        R, t = melee(s.J, s.W, *matrices(L, T_, s.LB, s.TB))
        return np.einsum('vab,vb->va', R, V) + t

    def inverse(s, But, L, T_, sel=slice(None)):
        R, t = melee(s.J[sel], s.W[sel], *matrices(L, T_, s.LB, s.TB))
        return np.linalg.solve(R, (But - t)[..., None])[..., 0] - s.V[sel]

    def debout(s, L, T_):
        import isaure_vive as IV
        from communs import travail
        S0 = s.suit(s.V, L, T_)
        But = S0.copy()
        K_ = np.load(travail(os.environ.get('ISAURE_CAPE', 'isaure-cape-i.npz')))
        n, ca = int(K_['cols']), int(K_['cou'])
        k = np.flatnonzero(s.P == 0)
        j = cKDTree(K_['V']).query(s.V[k])[1]
        Vs = s.v.D['V:cape'].astype(float)
        ns = 132
        rs, ra = len(Vs) // ns, len(K_['V']) // n
        cs = int(s.cou_debout(Vs.reshape(rs, ns, 3)))
        r, c = j // n, (j % n) / (n - 1) * (ns - 1)
        s.u = np.where(r <= ca, r * cs / ca, cs + (r - ca) * (rs - 1 - cs) / (ra - 1 - ca)), c
        s.k = k
        But[k] = s.lire(Vs)
        # le pantalon a la même coupe assis et debout, point pour point
        d = np.load(travail('isaure-vive.npz'))
        for i, nom in ((3, 'pantalon'),):
            k = np.flatnonzero(s.P == i)
            A = d['A:' + nom].astype(float)
            St = s.v.D['V:' + nom].astype(float)
            if len(A) != len(St):
                print('coupes différentes :', nom)
                continue
            import corps  # noqa: F401
            Ab = s.assis(d, nom)
            e, j = cKDTree(Ab).query(s.V[k], 4)
            w = 1 / (e + 1e-3) ** 2
            w /= w.sum(1, keepdims=True)
            R, _ = melee(s.J[k], s.W[k], *matrices(L, T_, s.LB, s.TB))
            reste = np.einsum('vab,vb->va', R, s.V[k] - (Ab[j] * w[..., None]).sum(1))
            But[k] = (St[j] * w[..., None]).sum(1) + reste
        # le buste : il glisse jusqu'à l'étoffe cousue debout
        tronc = s.W * np.isin(s.J, [TR.NOMS.index(q) for q in ('hips', 'spine', 'chest')])
        for i, nom in ((1, 'gilet'), (2, 'tee')):
            k = np.flatnonzero(s.P == i)
            St = s.v.D['V:' + nom].astype(float)
            e, j = cKDTree(St).query(S0[k], 4)
            w = 1 / (e + 1e-3) ** 2
            w /= w.sum(1, keepdims=True)
            q = np.clip((tronc[k].sum(1) - .55) / .35, 0, 1) * np.clip((.055 - e[:, 0]) / .02, 0, 1)
            m = (St[j] * w[..., None]).sum(1) - S0[k]
            g = cKDTree(S0[k]).query(S0[k], 24)[1]                              # adouci : la couture ne casse pas
            m = (m * q[:, None])[g].mean(1)
            But[k] = S0[k] + m * (.9 if nom == 'gilet' else .75)
        return But

    def cou_debout(s, Gs):
        import bpy  # noqa: F401
        f = G.dossier('isaure-cou.txt')
        if os.path.exists(f):
            return int(open(f).read())
        import bpy
        with bpy.data.libraries.load(G.dossier('isaure.blend')) as (a, b):
            b.objects = [q for q in a.objects if q == 'cape' or q.startswith('cape.')][:1]
        n = int(b.objects[0]['cou'])
        open(f, 'w').write(str(n))
        return n

    def assis(s, d, nom):
        import isaure_vive as IV
        import isaure_corps as I
        import pickle
        from communs import travail
        c = pickle.load(open(travail('isaure-corps.pickle'), 'rb'))
        p, _ = I.posture(c, 1, 0)
        p['tete'] = rot(X, 4)
        c.poser(p)
        M = np.array([np.c_[c.L[k], c.T[k]] for k in c.os])
        return IV.suivre(d['A:' + nom].astype(float), d['W:' + nom].astype(float), IV.ailleurs(M, d['M0']))

    def lire(s, Q, ns=132):
        g = Q.reshape(-1, ns, 3)
        r, c = s.u
        r0, c0 = np.minimum(r.astype(int), len(g) - 2), np.minimum(c.astype(int), ns - 2)
        a, b = (r - r0)[:, None], (c - c0)[:, None]
        return g[r0, c0] * (1 - a) * (1 - b) + g[r0 + 1, c0] * a * (1 - b) + g[r0, c0 + 1] * (1 - a) * b + g[r0 + 1, c0 + 1] * a * b

    def cape_qui_bouge(s):
        """Le tissu simulé pendant qu'elle marche et se tient debout, résumé en quelques formes."""
        v, R = s.v, []
        for nom, g, n in (('marche', 'marcher', 30), ('debout_repos', 'debout', 180)):
            E = []
            for i in range(n):
                v.matrices(g, i / n)
                L, T_ = s.etat()
                T_ = T_ - [0, 0, v.sol]
                Q = v.tissu(g, 'cape', i / n)
                E.append((s.inverse(s.lire(np.asarray(Q, float)), L, T_, s.k) - s.D[s.k]).ravel())
            s.films[nom] = np.array(E)
            R.append(np.array(E) * (1 if nom == 'marche' else .4))
        R = np.concatenate(R)
        U, S, Vt = np.linalg.svd(R, full_matrices=False)
        B = Vt[:NC]
        for nom, E in s.films.items():
            w = E @ B.T
            e = np.linalg.norm((E - w @ B).reshape(len(E), -1, 3), axis=2)
            print('cape', nom, ': écart moyen', round(float(e.mean()) * 1000, 1), 'mm, pire', round(float(np.percentile(e, 99)) * 1000, 1), flush=True)
            s.films[nom] = w
        m = np.abs(np.concatenate(list(s.films.values()))).max(0) + 1e-9
        for i in range(NC):
            D = np.zeros_like(s.V)
            D[s.k] = B[i].reshape(-1, 3) * m[i]
            s.formes.append((f'cape_{i + 1}', D))
        s.films = {k: w / m for k, w in s.films.items()}

    def corps_formes(s):
        n0 = TR.normales(s.V, s.F)
        return [(n, D, TR.normales(s.V + D, s.F) - n0) for n, D in s.formes]

    # -------------------------------------------------------------- gestes
    def visage(s, L, T_, oeil):
        for k in 'LR':
            j = TR.NOMS.index(f'eye_{k}')
            L[j] = L[j] @ rot(Z, oeil[1]) @ rot(X, oeil[0])

    def geste(s, nom):
        """Rend (L, T, formes du corps, formes du visage) image par image."""
        v, c, al = s.v, s.v.c, s.v.al
        noms = list(TR.FORMES)
        F = lambda **k: [k.get(q, 0.) for q in noms]
        R = []
        if nom in ('marche', 'debout_repos'):
            n = 30 if nom == 'marche' else 180
            tt = np.arange(n + 1) / 30
            cl = TR.cligner(tt, n / 30, (.4,) if nom == 'marche' else (1.2, 3.9), True)
            for i in range(n + 1):
                t = (i % n) / n
                M = v.matrices('marcher' if nom == 'marche' else 'debout', t)
                L, T_ = s.etat()
                T_ = T_ - [0, 0, v.sol]
                a = TAU * t
                s.visage(L, T_, (2, 2 * math.sin(a)) if nom == 'marche' else (2 * math.sin(a + 1), 5 * math.sin(a - .3)))
                R.append((L, T_, [1.] + (s.films[nom][i % n]).tolist(), F(cligne=max(.12, cl[i]), sourire=.06)))
        else:
            n = 60
            tt = np.arange(n + 1) / 30
            cl = TR.cligner(tt, 2., (.95,), False)
            for i in range(n + 1):
                L, T_, q = s.leve(tt[i])
                k = G.lisse((tt[i] - 1.45) / .55)
                R.append((L, T_, [q] + (s.films['debout_repos'][0] * k).tolist(), F(cligne=max(.12, cl[i]), sourcils_haut=.12 * k, souffle=.25 * math.exp(-((tt[i] - .75) / .25) ** 2))))
        return [np.stack([np.asarray(r[k]) for r in R]) for k in range(4)]

    AVANCE = .40                                                               # assise, ses pieds sont devant ses hanches : debout, elle est au-dessus d'eux

    def leve(s, t):
        """Elle se penche, pousse sur ses genoux, ses hanches quittent le tronc, elle replace un pied puis l'autre et se redresse."""
        v, c = s.v, s.v.c
        l = lambda a, b: G.lisse((t - a) / (b - a))
        p0 = s.assise_pose(c)
        c.poser(p0)
        z0 = -.0 
        m0 = {k: c.T[f'wrist.{k}'].copy() for k in 'LR'}
        p1 = G.debout(c, 0., v.al)
        c.poser(p1)
        dec = np.array([0, -s.AVANCE, 0])
        m1 = {k: c.T[f'wrist.{k}'] + dec for k in 'LR'}
        d1 = {k: c.L[f'wrist.{k}'].copy() for k in 'LR'}
        c.poser(p0)
        d0 = {k: c.L[f'wrist.{k}'].copy() for k in 'LR'}
        pen, mont, dr = l(0, .75), l(.42, 1.45), l(.85, 1.85)
        p = {}
        plie = {'bassin': 24., 'thorax': 21., 'tete': 8.}
        for k in ('bassin', 'thorax', 'tete'):
            A, B = np.asarray(p0[k], float), np.asarray(p1[k], float)
            q = l(.70, 1.80) if k != 'tete' else l(.55, 1.95)
            R = A @ part(A.T @ B, q)
            p[k] = rot(X, plie[k] * pen * (1 - dr)) @ R
        o0, o1 = np.asarray(p0['origine'], float), np.asarray(p1['origine'], float) + dec
        av = l(.12, 1.25)
        p['origine'] = np.array([o0[0] + (o1[0] - o0[0]) * l(.8, 1.9), o0[1] + (o1[1] - o0[1]) * av, o0[2] + (o1[2] - o0[2]) * mont])
        for k, a, b in (('L', .82, 1.28), ('R', 1.25, 1.72)):
            q = l(a, b)
            f0, f1 = np.asarray(p0[f'pied_vers.{k}'], float), np.asarray(p1[f'pied_vers.{k}'], float) + dec
            p[f'pied_vers.{k}'] = f0 + (f1 - f0) * q + np.array([0, 0, .045]) * math.sin(math.pi * q)
            p[f'pied.{k}'] = (G.melange(p0[f'pied.{k}'][0], p1[f'pied.{k}'][0], q), Z)
            p[f'genou.{k}'] = G.melange(p0[f'genou.{k}'], p1[f'genou.{k}'], mont)
        for k, sg in (('L', 1), ('R', -1)):
            q = l(.80, 1.75) if k == 'L' else l(.72, 1.65)
            app = np.array([-sg * .010, .030, -.012]) * pen                    # les mains appuient sur les cuisses
            p[f'main_vers.{k}'] = (m0[k] + app) * (1 - q) + m1[k] * q + np.array([sg * .05, -.05, 0]) * math.sin(math.pi * q)
            p[f'coude.{k}'] = G.melange(p0[f'coude.{k}'], (sg * .35, 1, -.2), q)
            R = d0[k] @ part(d0[k].T @ d1[k], q)
            a, b = np.asarray(p0[f'paume.{k}'][0], float), np.asarray(p0[f'paume.{k}'][1], float)
            p[f'paume.{k}'] = (R @ d0[k].T @ a, R @ d0[k].T @ b)
            p[f'doigts.{k}'] = G.melange(p0[f'doigts.{k}'], G.REPOS, q)
        if t >= 1.95:                                                          # la dernière image est celle du repos debout, décalée
            pass
        c.poser(p)
        L, T_ = s.etat()
        fin = l(1.55, 2.0)
        if fin > 0:
            c.poser(p1)
            L1, T1 = s.etat()
            T1 = T1 + dec
            L = np.stack([L[i] @ part(L[i].T @ L1[i], fin) for i in range(len(L))])
            T_ = T_ * (1 - fin) + T1 * fin
        s.visage(L, T_, (5 * (1 - dr) + 2 * math.sin(1) * dr, 5 * math.sin(-.3) * dr))
        return L, T_ - np.array([0, 0, v.sol]) * mont, l(.45, 1.55)

    def assise_pose(s, c):
        """La même que l'image 0 des gestes assis."""
        B = {k: np.asarray(q, float) for k, q in TR.BASE.items()}
        return TR.posture_assise(c, B)
