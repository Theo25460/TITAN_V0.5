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
RETENUE = .11                                                                  # en mètres
FOULEE = dict(foulee=(.555, .30, 15, 58, .030), talon=(.15, .48), rebond=.012)  # sa marche à elle, le genou qui se tend et se plie comme dans la vraie vie


def brancher():
    G.GESTES['r_marche'] = lambda c, t, al, qui='': G.foulee(c, t, {**al, **FOULEE}, 'marcher')
    G.DUREE['r_marche'], G.AIR['r_marche'] = 1., (0, 1.34, 0)
    if not any(p[0] == 'r_marche' for p in G.PLAN['isaure']):
        G.PLAN['isaure'].append(('r_marche', (45,), 15))


def tissu():
    """Sa cape pendant cette marche ($ATLAS_TRAVAIL/jouable/isaure-r_marche.npz)."""
    brancher()
    G.bouger('isaure', 'r_marche')


def matrices(L, T_, LB, TB):
    A = np.einsum('jab,jcb->jac', L, LB)
    return A, T_ - np.einsum('jab,jb->ja', A, TB)


def melee(J, W, A, t):
    return np.einsum('vk,vkab->vab', W, A[J]), np.einsum('vk,vka->va', W, t[J])


class Debout:
    def __init__(s, d, LB, TB, assise):
        brancher()
        s.v = v = G.Vivant('isaure', False)
        s.LB, s.TB, s.sans, s.d = LB, TB, d['pantalon_sans'].astype(float), d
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
        s.cape_au_feu(d, assise)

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
        s.L0, s.T0 = L, T_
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
            Vp = s.sans
            A = d['A:' + nom].astype(float)
            St = s.v.D['V:' + nom].astype(float)
            if len(A) != len(St):
                print('coupes différentes :', nom)
                continue
            import corps  # noqa: F401
            Ab = s.assis(d, nom)
            import isaure_finition as Fi
            _, inv, M = Fi.voisins(s.d, i)
            a = np.unique(inv, return_index=True)[1]
            e, j = cKDTree(Ab).query(Vp[a], 40)
            j = Fi.accorder(M, Vp[a], j, e * 1.2, St)
            R, _ = melee(s.J[k], s.W[k], *matrices(L, T_, s.LB, s.TB))
            reste = np.einsum('vab,vb->va', R, Vp - Ab[j][inv])
            x = np.zeros((len(a), 3))
            x[inv] = St[j][inv] + reste
            x = s.deplisser(x, Vp[a], M, inv, k, d['F:' + nom] if 'F:' + nom in d else None, St, Fi)
            But[k] = x[inv]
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
        # le devant de chemise neuf suit le gilet et la chemise, passe derrière l'un et devant l'autre
        from mathutils.bvhtree import BVHTree
        from scipy.ndimage import gaussian_filter, maximum_filter
        q = np.flatnonzero(s.P == s.P.max())
        k = np.flatnonzero(np.isin(s.P, (1, 2)))
        But[q] = S0[q] + (But - S0)[k][cKDTree(S0[k]).query(S0[q], 20)[1]].mean(1)
        arbre = lambda i: BVHTree.FromPolygons(But.tolist(), s.F[(s.P[s.F] == i).all(1)].tolist())
        for B, jeu, doux in ((arbre(1), .008, 1), (arbre(s.P.max() - 3), .003, 0)):      # le gilet, puis le col
            e = np.zeros(len(q))
            for i, x in enumerate(But[q]):
                h = B.ray_cast((x[0], x[1] - .3, x[2]), (0, 1, 0), .6)[0]
                if h is not None and abs(h[1] - x[1]) < .06:
                    e[i] = max(h[1] + jeu - x[1], 0)
            e = e.reshape(-1, 21)
            if not doux:                                                       # le col ne chasse que le coin qui le traversait, vers l'épaule
                e = e * np.clip((np.arange(len(e)) - 7) / 3, 0, 1)[:, None]
            e = np.maximum(e, gaussian_filter(maximum_filter(e, 3), 1., mode='nearest'))
            But[q, 1] += e.ravel()
        B, n = arbre(s.P.max()), 0
        for i in np.flatnonzero((s.P == 2) & (tronc.sum(1) > .5)):
            x = But[i]
            h = B.ray_cast((x[0], x[1] - .3, x[2]), (0, 1, 0), .6)[0]
            if h is not None and -.05 < x[1] - h[1] < .005:
                But[i, 1], n = h[1] + .005, n + 1
        print('gilet debout :', n, 'points repassés derrière le devant neuf, devant reculé de', round(float(e.max()) * 1000), 'mm')
        import isaure_finition as Fi
        k, inv, M = Fi.voisins(s.d, Fi.TEE)                                    # le bras tendu : les plis du coude s'ouvrent au lieu de faire des dents
        x = np.zeros((M.shape[0], 3))
        x[inv] = But[k]
        e = np.min([np.linalg.norm(x - T_[TR.NOMS.index(f'forearm_{c}')], axis=1) for c in 'LR'], 0)
        w = (.6 * np.exp(-(e / .10) ** 4))[:, None]
        for t in range(16):
            x += (w if t % 2 == 0 else -w * .94) * (M @ x - x)
        But[k] = x[inv]
        Fi.poser_col(But, s.F, s.P)
        h = TR.NOMS.index('head')
        Fi.loger(s.d, But, (s.d['cheveux_V'] - s.TB[h]) @ s.LB[h] @ L[h].T + T_[h])
        return Fi.taille(s.d, But)

    def deplisser(s, x, x0, M, inv, k, Fs, St, Fi):
        """Le pli de l'aine s'ouvre : on détend la toile et on la repose sur le pantalon cousu debout, plusieurs fois."""
        f = inv[s.F[(s.P[s.F] == Fi.PANTALON).all(1)] - k[0]]
        E = np.sort(np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]), 1)
        e, n = np.unique(E, axis=0, return_counts=True)
        bord = np.isin(np.arange(len(x)), e[n == 1])
        haut = bord & (x0[:, 2] > .46)
        c = s.V[s.P == Fi.CEINTURE]
        But = s.suit(s.V, s.L0, s.T0)[s.P == Fi.CEINTURE]
        cz, cc = But[:, 2].mean(), But.mean(0)
        # le bord du haut va se cacher sous la ceinture, chaque point de son côté
        th = np.arctan2(*(x0[haut] - c.mean(0))[:, 1::-1].T)
        tc = np.arctan2(*(c - c.mean(0))[:, 1::-1].T)
        j = np.abs((th[:, None] - tc[None] + np.pi) % (2 * np.pi) - np.pi).argmin(1)
        but = But[j].copy()
        but[:, :2] = cc[:2] + (but[:, :2] - cc[:2]) * .93
        but[:, 2] = cz + .004
        m = np.clip((x[:, 2] - .60) / .10, 0, 1)[:, None]
        fixe = bord & ~haut
        arbre = cKDTree(St)
        Ns = np.zeros_like(St)                                                 # le dehors, vu de l'axe de la jambe ou du bassin
        for h in np.arange(St[:, 2].min(), St[:, 2].max() + .01, .01):
            for sg in (-1, 1):
                a = (np.abs(St[:, 2] - h) < .012) & ((St[:, 0] * sg > 0) | (h > .84))
                b = np.abs(St[:, 2] - h) <= .0051
                b &= (St[:, 0] * sg > 0)
                if a.any():
                    Ns[b] = (St[b] - St[a].mean(0)) * [1, 1, 0]
        print('debout de', St[:, 2].min().round(2), 'à', St[:, 2].max().round(2), end=' ')
        fc = f

        def replies(x):
            n_ = np.cross(x[fc[:, 1]] - x[fc[:, 0]], x[fc[:, 2]] - x[fc[:, 0]])
            r_ = (n_ * Ns[arbre.query(x[fc].mean(1))[1]]).sum(1)
            if (r_ > 0).mean() < .5:
                r_ = -r_
            return r_ < 0
        print('pantalon replié avant', int(replies(x).sum()), end=' ')
        for tour in range(120):
            x[haut] = but
            y = x * .4 + (M @ x) * .6
            y = np.where(fixe[:, None], x, x * (1 - m) + y * m)
            if 50 < tour < 112:
                d_, j_ = arbre.query(y, 6)
                w = 1 / (d_ + .004)
                p = (St[j_] * (w / w.sum(1, keepdims=True))[..., None]).sum(1)
                y += (p - y) * m * .25 * (~haut)[:, None] * np.clip((cz - .03 - y[:, 2:]) / .06, 0, 1)
            x = y
        x[haut] = but
        for tour in range(40):                                                 # les derniers replis : on ne détend que là
            rp = replies(x) & (m[fc, 0].min(1) > 0)
            if not rp.any():
                break
            z_ = np.zeros(len(x))
            z_[fc[rp]] = 1
            z_ = np.minimum(1, z_ + (M @ z_) * 2)[:, None] * ~(bord[:, None])
            x = x * (1 - z_ * .7) + (M @ x) * z_ * .7
        print('après', int(replies(x).sum()), 'sur', len(fc))
        return x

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
        for nom, g, n in (('marche', 'r_marche', 30), ('debout_repos', 'debout', 180)):
            E = []
            for i in range(n):
                v.matrices(g, i / n)
                L, T_ = s.etat()
                T_ = T_ - [0, 0, v.sol]
                Q = v.tissu(g, 'cape', i / n)
                E.append((s.inverse(s.lire(np.asarray(Q, float)), L, T_, s.k) - s.D[s.k]).ravel())
            E = np.array(E).reshape(n, -1, 3)                                  # un coin qui se retrousse retombe : l'écart est retenu en douceur
            q = np.linalg.norm(E, axis=2, keepdims=True) + 1e-9
            print('cape', nom, 'écart avant', np.percentile(q, (50, 90, 99, 100)).round(3), flush=True)
            E = (E * (RETENUE * np.tanh(q / RETENUE) / q)).reshape(n, -1)
            s.films[nom] = E
            R.append(E * (1 if nom == 'marche' else .4))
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

    def cape_au_feu(s, d, c):
        """Assise, penchée vers le feu : la cape passe par-dessus les cuisses et le dos au lieu de les laisser percer."""
        import isaure_finition as Fi
        k, inv, M = Fi.voisins(d, Fi.CAPE)
        F, n = s.F, M.shape[0]
        zb = np.zeros(n)
        zb[inv] = s.V[k, 2]
        detend = (Fi.lisse(.40, .56, zb) * Fi.lisse(1.02, .86, zb))[:, None]     # la taille : c'est là que l'étoffe se pinçait
        D = np.zeros_like(s.V)
        droite = dict(TR.BASE, bassin=(4, 0, 0), thorax=(12, 2, 1), tete=(14, 3, 8))
        for q, (pose, tours) in enumerate(((TR.BASE, 26), (droite, 8), (TR.BASE, 5), (droite, 3))):
            c.poser(TR.posture_assise(c, {a: np.asarray(b, float) for a, b in pose.items()}))
            L, T_ = TR.etat(c)
            for e in 'LR':
                i, h = TR.NOMS.index(f'eye_{e}'), TR.NOMS.index('head')
                L[i], T_[i] = L[h], T_[h]
            S = s.suit(s.V + D, L, T_)
            x = np.zeros((n, 3))
            x[inv] = S[k]
            x0, obst = x.copy(), []
            for piece in (Fi.PANTALON, Fi.GILET, Fi.CEINTURE):
                f = F[(s.P[F] == piece).all(1)]
                a = np.unique(f)
                rg = np.zeros(len(S), int)
                rg[a] = np.arange(len(a))
                obst.append((S[a], rg[f]))
            from mathutils import Vector
            from mathutils.bvhtree import BVHTree
            tout = [BVHTree.FromPolygons(V_.tolist(), f.tolist()) for V_, f in obst]
            b0 = S[(s.P == Fi.CEINTURE)].mean(0)                               # l'axe du corps, de la ceinture vers la poitrine
            hanches, buste = b0 + [0, 0, -.16], b0 + [0, -.10, .26]
            u = (buste - hanches) / np.linalg.norm(buste - hanches)

            def rayonne(x):
                """Le dos et les flancs : jamais plus près de l'axe que le corps lui-même, aussi profond que soit l'enfoncement."""
                h = np.clip((x - hanches) @ u, 0, .42)
                o = hanches + h[:, None] * u
                e = x - o
                R = np.linalg.norm(e, axis=1)
                e = e / R[:, None]
                y = x.copy()
                for i in np.flatnonzero((detend[:, 0] > .02) & (e[:, 1] > -.10) & (np.abs((x - o) @ u) < .06) & (R < .30)):
                    m = 0.
                    for B in tout:
                        q_, dq = Vector(o[i]), 0.
                        for _ in range(4):
                            p_, _, _, g = B.ray_cast(q_, Vector(e[i]), .26 - dq)
                            if p_ is None:
                                break
                            dq += g + 1e-4
                            m = max(m, dq)
                            q_ = p_ + Vector(e[i]) * 1e-4
                    if m and R[i] < m + .040:                       # le drap n'a qu'un point tous les 4 cm : la marge couvre la corde de l'arc
                        y[i] = o[i] + e[i] * (m + .040)
                return y

            for t in range(tours):
                if q == 0:
                    for _ in range(2):                                         # lisser puis regonfler : l'étoffe se détend sans rétrécir
                        x = x * (1 - detend * .60) + (M @ x) * detend * .60
                        x = x * (1 + detend * .56) - (M @ x) * detend * .56
                y = x
                if t % 3 == 2 or t > tours - 4:
                    for V_, f in obst:
                        y = Fi.dehors(y, V_, f, .020, 1)
                    y = rayonne(y)
                dx = y - x0
                for _ in range(2):                                             # le drap suit en entier, pas point par point
                    dx = np.where(np.linalg.norm(y - x0, axis=1, keepdims=True) > .004, dx * .7 + (M @ dx) * .3, M @ dx)
                x = x0 + dx
            for _ in range(2):
                for V_, f in obst:
                    x = Fi.dehors(x, V_, f, .012, 1)
                x = rayonne(x)
            But = S.copy()
            But[k] = x[inv]
            D[k] = s.inverse(But, L, T_)[k]
            s.feu = L, T_
            e = np.linalg.norm(x - x0, axis=1)
            print('cape au feu :', q, 'déplacée de', round(float(e.max()) * 1000), 'mm au plus,', int((e > .004).sum()), 'points')
        s.formes.append(('cape_feu', D))

    def corps_formes(s):
        n0 = TR.normales(s.V, s.F)

        def posees(D, L, T_):
            """La normale vraie dans la pose, ramenée au repos : le squelette la rend telle quelle, sans tache dans les plis."""
            n_ = TR.normales(s.suit(s.V + D, L, T_), s.F)
            R, _ = melee(s.J, s.W, *matrices(L, T_, s.LB, s.TB))
            n_ = np.linalg.solve(R, n_[..., None])[..., 0]
            return n_ / (np.linalg.norm(n_, axis=1, keepdims=True) + 1e-9)
        R = []
        deb = posees(s.D, s.L0, s.T0)
        for n, D in s.formes:
            if n == 'debout':
                N = deb - n0
            elif n == 'cape_feu':
                N = posees(D, *s.feu) - n0
            else:
                N = posees(s.D + D, s.L0, s.T0) - deb
            R.append((n, D, N))
        return R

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
                M = v.matrices('r_marche' if nom == 'marche' else 'debout', t)
                L, T_ = s.etat()
                T_ = T_ - [0, 0, v.sol]
                a = TAU * t
                s.visage(L, T_, (2, 2 * math.sin(a)) if nom == 'marche' else (2 * math.sin(a + 1), 5 * math.sin(a - .3)))
                R.append((L, T_, [1.] + (s.films[nom][i % n]).tolist() + [0.], F(cligne=max(.12, cl[i]), sourire=.06)))
        else:
            n = 60
            tt = np.arange(n + 1) / 30
            cl = TR.cligner(tt, 2., (.95,), False)
            for i in range(n + 1):
                L, T_, q = s.leve(tt[i])
                k = G.lisse((tt[i] - 1.45) / .55)
                R.append((L, T_, [q] + (s.films['debout_repos'][0] * k).tolist() + [1 - q], F(cligne=max(.12, cl[i]), sourcils_haut=.12 * k, souffle=.25 * math.exp(-((tt[i] - .75) / .25) ** 2))))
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


if __name__ == '__main__':
    tissu()                                                                    # isaure_debout.py : à lancer une fois avant temps_reel.py gestes
