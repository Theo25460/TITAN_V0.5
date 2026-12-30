"""Déplier une personne en grands morceaux, comme un patron de couture : quelques coutures bien placées au lieu de centaines de miettes. L'image sert presque en entier et le modèle a moins de points en double."""
import heapq
import math

import numpy as np


def patrons(P, F, k, tours=7):
    """Range les triangles en k morceaux au plus par îlot de matière, chacun à peu près plat et d'un seul tenant. Rend le numéro du morceau de chaque triangle."""
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    T = P[F]
    n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0])
    a = np.linalg.norm(n, axis=1)
    n, c = n / np.maximum(a, 1e-14)[:, None], T.mean(1)
    aretes, vois = {}, [[] for _ in F]
    for i, f in enumerate(F):
        for p, q in ((f[0], f[1]), (f[1], f[2]), (f[2], f[0])):
            aretes.setdefault((min(p, q), max(p, q)), []).append(i)
    for (p, q), L in aretes.items():
        if len(L) == 2:
            l = float(np.linalg.norm(P[p] - P[q]))
            vois[L[0]].append((L[1], l))
            vois[L[1]].append((L[0], l))
    E = np.array([L for L in aretes.values() if len(L) == 2] or np.zeros((0, 2), int)).reshape(-1, 2)
    nc, ilot = connected_components(coo_matrix((np.ones(len(E)), (E[:, 0], E[:, 1])), (len(F), len(F))), False)
    aire = np.bincount(ilot, a, nc)
    lot, m = np.full(len(F), -1), 0
    for i in range(nc):
        ici = np.flatnonzero(ilot == i)
        ki = max(1, min(int(round(k * aire[i] / aire.sum() + .35)), len(ici) // 8)) if aire[i] > .04 * aire.sum() else 1
        if ki == 1:
            lot[ici] = m
            m += 1
            continue
        taille = math.sqrt(aire[i])
        gr = [ici[np.argmin(n[ici, 1])]]                                       # le premier part du devant : pas de couture au milieu du visage ni de la poitrine
        while len(gr) < ki:
            d = np.min([(1 - n[ici] @ n[g]) + .8 * np.linalg.norm(c[ici] - c[g], axis=1) / taille for g in gr], 0)
            gr.append(ici[np.argmax(d)])
        for _ in range(tours):
            N_, C_ = n[gr].copy(), c[gr].copy()
            if _:
                for j in range(ki):
                    s = ici[lot[ici] == m + j]
                    N_[j] = (n[s] * a[s, None]).sum(0)
                    N_[j] /= np.linalg.norm(N_[j]) + 1e-12
                    C_[j] = (c[s] * a[s, None]).sum(0) / a[s].sum()
                    gr[j] = s[np.argmin((1 - n[s] @ N_[j]) + np.linalg.norm(c[s] - C_[j], axis=1) / taille)]
            lot[ici] = -1
            tas = [(0., j, g) for j, g in enumerate(gr)]
            heapq.heapify(tas)
            while tas:
                w, j, f = heapq.heappop(tas)
                if lot[f] >= 0:
                    continue
                lot[f] = m + j
                for v, l in vois[f]:
                    if lot[v] < 0:
                        heapq.heappush(tas, (.35 * w + (1 - n[v] @ N_[j]) + .55 * np.linalg.norm(c[v] - C_[j]) / taille, j, v))
        for _ in range(4):                                                     # un bord en dents de scie coûte des points : chaque triangle suit ses voisins
            for f in ici:
                if len(vois[f]) >= 2:
                    s = {}
                    for v, l in vois[f]:
                        s[lot[v]] = s.get(lot[v], 0) + l
                    b = max(s, key=s.get)
                    if b != lot[f] and s[b] > 1.6 * s.get(lot[f], 0) and n[f] @ N_[b - m] > -.2:
                        lot[f] = b
        m += ki
    return lot


def lisser(F, m, mini=14):
    """Les petits îlots rejoignent ce qui les entoure."""
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    a = {}
    for i, f in enumerate(F):
        for p, q in ((f[0], f[1]), (f[1], f[2]), (f[2], f[0])):
            a.setdefault((min(p, q), max(p, q)), []).append(i)
    E = np.array([L for L in a.values() if len(L) == 2])
    m = m.copy()
    for _ in range(3):
        e = E[m[E[:, 0]] == m[E[:, 1]]]
        l = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (len(F),) * 2), False)[1]
        m = np.where(np.bincount(l)[l] < mini, ~m, m)
    return m


def deplier(objs, morceaux, tailles, marge=.0035):
    import bmesh
    import bpy
    for o in objs:
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bmesh.ops.triangulate(bm, faces=bm.faces)
        bm.to_mesh(o.data)
        P = np.array([v.co for v in bm.verts])
        F = np.array([[v.index for v in f.verts] for f in bm.faces])
        rond = None
        if o['part'] == 'tete':                                                # le visage se déroule autour de la tête, d'une seule pièce ; seuls les replis (oreilles, dessous du menton) sont à part
            n = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
            n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
            haut = P[:, 2] > np.quantile(P[:, 2], .5)
            o_ = np.array([0, P[haut][:, 1].min() + .095, 0])
            c = P[F].mean(1) - o_
            ra = c * [1, 1, 0]
            ra /= np.linalg.norm(ra, axis=1, keepdims=True)
            an = np.arctan2(P[F][:, :, 0], -(P[F][:, :, 1] - o_[1]))
            tour = (np.abs(an).max(1) < 2.9) & (np.ptp(an, axis=1) < 1.5)         # la couture est derrière
            plat = ((n * ra).sum(1) > .16) & tour
            plat = lisser(F, plat) & tour
            lot = patrons(P, F[~plat], 4) if (~plat).any() else np.zeros(0, int)
            L_ = np.zeros(len(F), int)
            L_[~plat] = lot + 1
            lot, rond = L_, plat
        elif 'natte' in o:                                                     # une tresse : une bande par côté de chaque brin, sinon chaque facette aurait sa couture
            an, co = o['natte']
            k = np.arange(len(F))
            lot = k // (an * co * 2) * 1000 + k // (co * 2) % an // 12 * 10 + k // 2 % co
        else:
            lot = patrons(P, F, morceaux.get(o['part'], 3))
        bm.edges.ensure_lookup_table()
        for e in bm.edges:
            L = e.link_faces
            e.seam = bool(len(L) != 2 or lot[L[0].index] != lot[L[1].index])
        for f in bm.faces:
            f.smooth = True
        bm.to_mesh(o.data)
        bm.free()
        while o.data.uv_layers:
            o.data.uv_layers.remove(o.data.uv_layers[0])
        o.data.uv_layers.new(name='UV')
        if rond is not None:
            tete_ = (o, rond, o_)
        print('  patron', o['part'], len(np.unique(lot)), 'morceaux', flush=True)
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]

    def edite(f):
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.uv.select_all(action='SELECT')
        f()
        bpy.ops.object.mode_set(mode='OBJECT')
    edite(lambda: bpy.ops.uv.unwrap(method='ANGLE_BASED', fill_holes=True, margin=.001))
    o, rond, o_ = tete_
    A = np.zeros(len(o.data.loops) * 2, np.float32)
    o.data.uv_layers.active.uv.foreach_get('vector', A)
    A = A.reshape(-1, 2)
    for f in o.data.polygons:
        if rond[f.index]:
            for l in f.loop_indices:
                q = np.array(o.data.vertices[o.data.loops[l].vertex_index].co) - o_
                A[l] = [math.atan2(q[0], -q[1]) * .085 * 2, q[2] * 2]
    o.data.uv_layers.active.uv.foreach_set('vector', A.ravel())
    edite(bpy.ops.uv.average_islands_scale)
    for o in objs:
        k = tailles.get(o['part'])
        if k:
            A = np.zeros(len(o.data.loops) * 2, np.float32)
            o.data.uv_layers.active.uv.foreach_get('vector', A)
            o.data.uv_layers.active.uv.foreach_set('vector', A * k)
    edite(lambda: bpy.ops.uv.pack_islands(margin=marge, rotate=True, shape_method='CONCAVE', margin_method='FRACTION'))
