"""Alléger des pièces fines et cuire leurs détails dans des textures : ce que temps_reel.py et joueur_reel.py ont en commun."""
import math
import os
import time

import numpy as np

DEBUT = time.time()


def dit(*a):
    print(*a, round(time.time() - DEBUT, 1), 's', flush=True)


def pts(o):
    V = np.zeros(len(o.data.vertices) * 3, np.float32)
    o.data.vertices.foreach_get('co', V)
    return V.reshape(-1, 3).astype(float)


def triangles(o):
    return sum(len(f.vertices) - 2 for f in o.data.polygons)


def fige(o):
    """Une copie où l'épaisseur et les ourlets sont devenus de vraies facettes."""
    import bpy
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    me.transform(o.matrix_world)
    q = bpy.data.objects.new('fin-' + o.name, me)
    bpy.context.scene.collection.objects.link(q)
    return q


def reunir(objs):
    """Une seule pièce fine : la cuisson relit chaque objet pour chaque point de l'image."""
    import bpy
    objs = list(objs)
    if len(objs) < 2:
        return objs
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:                                                             # les coordonnées de texture portent le même nom partout, sinon l'union en perd
        for i, l in enumerate(o.data.uv_layers):
            l.name = f'uv{i}'
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    return [objs[0]]


def reduire(nom, morceaux, n, garde=None):
    """morceaux : [(V, F)]. Un seul maillage, soudé, réduit à n triangles."""
    import bmesh
    import bpy
    bm = bmesh.new()
    for V, F in morceaux:
        v = [bm.verts.new(q) for q in V]
        for f in F:
            try:
                bm.faces.new([v[i] for i in f])
            except ValueError:
                pass
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    if garde:
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if not garde(np.array(f.calc_center_median()), np.array(f.normal))], context='FACES')
    me = bpy.data.meshes.new('leger-' + nom)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(me.name, me)
    bpy.context.scene.collection.objects.link(o)
    q = o.modifiers.new('d', 'DECIMATE')
    q.ratio = min(1, n / max(1, triangles(o)))
    me2 = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    o.modifiers.clear()
    o.data = me2
    for f in me2.polygons:
        f.use_smooth = True
    o['part'] = nom
    return o


def deplier(objs, marge=.004, tailles=None, angle=78):
    """Déplie toutes les pièces ensemble. tailles : {pièce: facteur} pour donner plus de texture à ce qu'on regarde. Une pièce qui a déjà 'grille' garde ses coordonnées."""
    import bpy
    bpy.ops.object.select_all(action='DESELECT')
    gardes = {}
    for o in objs:
        o.select_set(True)
        if o.get('grille'):
            A = np.zeros(len(o.data.loops) * 2, np.float32)
            o.data.uv_layers.active.uv.foreach_get('vector', A)
            gardes[o.name] = A
        elif not o.data.uv_layers:
            o.data.uv_layers.new(name='UV')
    bpy.context.view_layer.objects.active = objs[0]

    def edite(*f):
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.uv.select_all(action='SELECT')
        for q in f:
            q()
        bpy.ops.object.mode_set(mode='OBJECT')
    edite(lambda: bpy.ops.uv.smart_project(angle_limit=math.radians(angle), island_margin=marge, area_weight=.3))
    for o in objs:
        if o.name in gardes:
            o.data.uv_layers.active.uv.foreach_set('vector', gardes[o.name])
    edite(bpy.ops.uv.average_islands_scale)
    for o in objs:
        k = (tailles or {}).get(o['part'])
        if k:
            A = np.zeros(len(o.data.loops) * 2, np.float32)
            o.data.uv_layers.active.uv.foreach_get('vector', A)
            o.data.uv_layers.active.uv.foreach_set('vector', A * k)
    edite(lambda: bpy.ops.uv.pack_islands(margin=marge, rotate=True))


def seul(m_):
    """La couleur de base d'une matière, sans aucune lumière. Rend de quoi défaire."""
    N, L = m_.node_tree.nodes, m_.node_tree.links
    b = next((q for q in N if q.type == 'BSDF_PRINCIPLED'), None)
    out = next(q for q in N if q.type == 'OUTPUT_MATERIAL')
    if b is None:
        return lambda: None
    e = N.new('ShaderNodeEmission')
    b_ = b.inputs['Base Color']
    if b_.links:
        L.new(b_.links[0].from_socket, e.inputs[0])
    else:
        e.inputs[0].default_value = b_.default_value
    vieux = out.inputs['Surface'].links[0].from_socket
    L.new(e.outputs[0], out.inputs['Surface'])
    return lambda: (L.new(vieux, out.inputs['Surface']), N.remove(e))


def cuire(quoi, nom, n, paires, echant, gonfle=.010, gonfles=None):
    """paires : [(pièce légère, [pièces fines])]. Rend l'image, première ligne en haut."""
    import bpy
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.render.threads_mode, sc.render.threads = 'FIXED', int(os.environ.get('ATLAS_FILS', 4))
    if not sc.world:
        sc.world = bpy.data.worlds.new('m')
    sc.world.light_settings.distance = .16
    im = bpy.data.images.new(nom, n, n, float_buffer=quoi != 'NORMAL', alpha=False)
    im.colorspace_settings.name = 'Non-Color'
    sc.cycles.samples = echant
    for i, (bas, hauts) in enumerate(paires):
        if not bas.data.materials:
            m = bpy.data.materials.new('cuit')
            m.use_nodes = True
            bas.data.materials.append(m)
        N = bas.data.materials[0].node_tree.nodes
        q = N.get('cible') or N.new('ShaderNodeTexImage')
        q.name, q.image = 'cible', im
        N.active = q
        defaire = [seul(m_) for m_ in {m_ for h in hauts for m_ in h.data.materials if m_}] if quoi == 'EMIT' else []
        for o in bpy.data.objects:                                             # chaque morceau est cuit seul : la cape n'écrit pas sur la chemise
            if o.type in ('MESH', 'CURVES', 'CURVE'):
                o.hide_render = o.hide_viewport = not (o in hauts or o is bas)
        bpy.ops.object.select_all(action='DESELECT')
        for h in hauts:
            h.select_set(True)
        bas.select_set(True)
        bpy.context.view_layer.objects.active = bas
        g = (gonfles or {}).get(bas['part'], gonfle)
        bpy.ops.object.bake(type=quoi, use_selected_to_active=True, cage_extrusion=g, max_ray_distance=g * 3, margin=6, use_clear=i == 0, normal_space='TANGENT')
        for f in defaire:
            f()
    A = np.zeros(n * n * 4, np.float32)
    im.pixels.foreach_get(A)
    dit(quoi, nom)
    return A.reshape(n, n, 4)[::-1, :, :3].copy()


def redresser(n):
    """Dans un pli serré, le rayon touche l'envers du drap d'en face : un relief qui regarde vers l'intérieur n'a pas de sens, on le remplace par celui d'à côté."""
    from scipy.ndimage import gaussian_filter
    v = n.astype(np.float32) * 2 - 1
    bon = (v[..., 2] > .30).astype(np.float32)
    p = gaussian_filter(bon, 4)[..., None]
    m = np.stack([gaussian_filter(v[..., i] * bon, 4) for i in range(3)], -1) + np.array([0, 0, .02], np.float32) * (1 - p)
    v = np.where(bon[..., None] > 0, v, m)
    v /= np.maximum(np.linalg.norm(v, axis=2, keepdims=True), 1e-6)
    return v * .5 + .5


def normales(V, F):
    n = np.zeros_like(V)
    t = np.array([(f[0], f[i], f[i + 1]) for f in F for i in range(1, len(f) - 1)])
    k = np.cross(V[t[:, 1]] - V[t[:, 0]], V[t[:, 2]] - V[t[:, 0]])
    for i in range(3):
        np.add.at(n, t[:, i], k)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)


def verser(o, A, NA, W, k=16):
    """Les poids des pièces fines vers la pièce légère : seulement depuis une étoffe tournée du même côté (une manche ne prend rien au flanc qu'elle touche)."""
    from scipy.spatial import cKDTree
    L = pts(o)
    N = np.zeros(len(L) * 3, np.float32)
    o.data.vertices.foreach_get('normal', N)
    e, j = cKDTree(A).query(L, k)
    d = np.einsum('vka,va->vk', NA[j], N.reshape(-1, 3))
    w = 1 / (e + 1e-3) ** 2 * np.clip(d, 0, 1) ** 2 + 1e-6 / (e + 1e-3) ** 2
    return np.einsum('vk,vkj->vj', w / w.sum(1, keepdims=True), W[j])


def enveloppe(nom, V, n):
    """La coque tendue autour d'une pièce compliquée (une couverture roulée)."""
    import bmesh
    bm = bmesh.new()
    for q in V:
        bm.verts.new(q)
    r = bmesh.ops.convex_hull(bm, input=bm.verts)
    bmesh.ops.delete(bm, geom=[g for g in r['geom_interior'] if isinstance(g, bmesh.types.BMVert)], context='VERTS')
    bm.verts.index_update()
    P, F = np.array([v.co[:] for v in bm.verts]), [[v.index for v in f.verts] for f in bm.faces]
    bm.free()
    return reduire(nom, [(P, F)], n)


def nu(o):
    me = o.data
    me.calc_loop_triangles()
    T_ = np.zeros(len(me.loop_triangles) * 3, int)
    me.loop_triangles.foreach_get('loops', T_)
    lv = np.zeros(len(me.loops), int)
    me.loops.foreach_get('vertex_index', lv)
    U = np.zeros(len(me.loops) * 2, np.float32)
    me.uv_layers.active.uv.foreach_get('vector', U)
    return pts(o), U.reshape(-1, 2), lv, T_.reshape(-1, 3)


def souder(L):
    """[(pièce, poids par sommet)] → V, U, W, F et le rang de la pièce : un point par (sommet, coordonnée de texture)."""
    V, U, W, F, P, b = [], [], [], [], [], 0
    for k, (o, w) in enumerate(L):
        v, uu, lv, f = nu(o)
        _, a, inv = np.unique(np.c_[lv, np.round(uu * 16384).astype(int)], axis=0, return_index=True, return_inverse=True)
        V.append(v[lv[a]]); U.append(uu[a]); W.append(w[lv[a]]); P.append(np.full(len(a), k))
        F.append(inv.ravel()[f] + b)
        b += len(a)
    return [np.concatenate(q) for q in (V, U, W, F, P)]


# ------------------------------------------------------------------ un tissu simulé, rejoué par quelques os
def os_du_drap(V0, films, base, tenu, centres, uv, tours=10):
    """Les os qui rejouent au mieux un drap simulé.

    V0 : le drap cousu ; films : [images, points, 3] ; base : [images, points, 3], le drap s'il ne suivait que le corps ; tenu : part du corps par point ; centres, uv : dans le plan du drap.
    Rend les poids (points, os) et, par image et par os, la rotation et la place.
    """
    d = np.linalg.norm(uv[:, None] - centres[None], axis=2)
    l = np.sort(np.linalg.norm(centres[:, None] - centres[None], axis=2), axis=1)[:, 1].mean()
    H = np.exp(-(d / (.62 * l)) ** 2)
    k = np.argsort(-H, 1)[:, 3:]                                               # trois os de drap et un du corps : quatre en tout
    np.put_along_axis(H, k, 0, 1)
    H /= H.sum(1, keepdims=True)
    H *= (1 - tenu)[:, None]
    p0 = (H.T @ V0) / H.sum(0)[:, None]
    n, m = len(films), len(centres)
    R, T_ = np.tile(np.eye(3), (n, m, 1, 1)), np.zeros((n, m, 3))
    for i in range(n):
        for j in range(m):
            w = H[:, j]
            T_[i, j] = (w @ films[i]) / w.sum()
    X0 = V0[None] - p0[:, None]                                                # (os, points, 3)
    for _ in range(tours):
        for j in range(m):
            w = H[:, j]
            s = w > .02
            tout = np.einsum('sk,fkab,ksb->fsa', H[s], R, X0[:, s]) + np.einsum('sk,fka->fsa', H[s], T_) + base[:, s] * tenu[s][None, :, None]
            moi = np.einsum('fab,sb->fsa', R[:, j], X0[j, s]) + T_[:, j, None]
            but = (films[:, s] - tout) / np.maximum(w[s], .15)[None, :, None] * .6 + moi      # ce que cet os devrait faire pour effacer l'erreur
            g = w[s] ** 1.0
            cb, c0 = np.einsum('s,fsa->fa', g, but) / g.sum(), (g @ X0[j, s]) / g.sum()
            M = np.einsum('s,fsa,sb->fab', g, but - cb[:, None], X0[j, s] - c0)
            U_, _, Vt = np.linalg.svd(M)
            D = np.tile(np.eye(3), (n, 1, 1))
            D[:, 2, 2] = np.sign(np.linalg.det(U_ @ Vt))
            R[:, j] = U_ @ D @ Vt
            T_[:, j] = cb - np.einsum('fab,b->fa', R[:, j], c0)
    fini = np.einsum('sk,fkab,ksb->fsa', H, R, X0) + np.einsum('sk,fka->fsa', H, T_) + base * tenu[None, :, None]
    e = np.linalg.norm(fini - films, axis=2)
    print('drap :', m, 'os, écart moyen', round(float(e.mean()) * 1000, 1), 'mm, pire centième', round(float(np.percentile(e, 99)) * 1000, 1), 'mm', flush=True)
    return H, p0, R, T_
