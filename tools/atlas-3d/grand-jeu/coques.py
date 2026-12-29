"""Les trois coupes de l'aventurier, pour le jeu : chacune devient un petit volume de mèches, accroché à la tête. Le jeu en montre une seule.
Une seule petite image de mèches, neutre, pour les trois : la couleur choisie la multiplie."""
import numpy as np
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree
TAU = 2 * np.pi
COUPES = ('court', 'noue', 'carre')


def ranger(v):
    """Les mèches de chaque coupe, en points, dans la posture de la couture."""
    r = {}
    for h in v.tetes:
        if '~' not in h.name:
            continue
        P = np.zeros(len(h.data.points) * 3, np.float32)
        h.data.points.foreach_get('position', P)
        A = np.array(h.matrix_world)
        r.setdefault(h.name.split('~')[1].split('.')[0], []).append(P.reshape(-1, 3) @ A[:3, :3].T + A[:3, 3])
    return r


def volume(nom, H, VC, FC, NC, n):
    """H : les points des mèches ; VC, FC, NC : la peau. Rend V, F, U."""
    import bmesh
    import bpy
    import cuisson as K
    import habitants_du_jeu as H_
    tous = np.concatenate(H)
    ar = cKDTree(VC)
    if nom == 'carre':                                                         # rien devant les yeux : dans le jeu la mèche est un volume plein, elle masquerait le regard
        h, y0 = VC[:, 2].max(), np.median(VC[VC[:, 2] > VC[:, 2].max() - .10][:, 1])
        tous = tous[tous[:, 2] > h - .222]                                     # rien sous le col : deux mèches perçaient la cape
        tous = tous[~((tous[:, 2] < h - .078) & (tous[:, 1] < y0 - .035) & (np.abs(tous[:, 0]) < .066))]

    def dehors(q, _):
        i = ar.query(q)[1]
        return (q - VC[i]) @ NC[i] > .0012
    lots = [H_.coque(nom, tous[::max(1, len(tous) // 260000)], 0, .0092 if nom == 'carre' else .0062, 5)]
    o = K.reduire(nom, lots, n, dehors)
    V, F = K.pts(o), [list(p.vertices) for p in o.data.polygons]
    bpy.data.objects.remove(o)
    F = np.array([(f[0], f[i], f[i + 1]) for f in F for i in range(1, len(f) - 1)])
    if nom == 'carre':                                                         # il tombe droit : sous l'oreille il ne s'évase pas plus que le crâne
        c0 = np.array([0, np.median(VC[VC[:, 2] > VC[:, 2].max() - .10][:, 1])])
        z0, e = VC[:, 2].max() - .100, V[:, :2] - c0
        r, a = np.linalg.norm(e, axis=1), np.arctan2(e[:, 1], e[:, 0])
        la = np.abs(V[:, 2] - z0) < .018
        lim = np.array([np.percentile(r[la][np.abs(np.angle(np.exp(1j * (a[la] - t)))) < .35], 50) if (np.abs(np.angle(np.exp(1j * (a[la] - t)))) < .35).any() else np.median(r[la]) for t in a]) * (1.03 - .7 * np.clip(z0 - V[:, 2], 0, .15))
        V[:, :2] = c0 + e * np.where((V[:, 2] < z0) & (r > lim), (lim + (r - lim) * .08) / np.maximum(r, 1e-6), 1)[:, None]
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    _, g = connected_components(coo_matrix((np.ones(len(F) * 2), (np.r_[F[:, 0], F[:, 1]], np.r_[F[:, 1], F[:, 2]])), (len(V),) * 2), False)
    F = F[np.bincount(g[F[:, 0]], minlength=g.max() + 1)[g[F[:, 0]]] >= 30]      # les brins détachés s'en vont
    # les mèches partent d'un pôle : le haut du crâne, ou le nœud
    ctr = np.array([0, np.median(VC[VC[:, 2] > VC[:, 2].max() - .10][:, 1]), VC[:, 2].max() - .095])
    ax = np.array([0, .88, .30]) if nom == 'noue' else np.array([.10, .22, 1.])
    ax = ax / np.linalg.norm(ax)
    x = np.cross(ax, [0, 1., 0] if abs(ax[1]) < .8 else [1., 0, 0])
    x /= np.linalg.norm(x)
    y = np.cross(ax, x)
    d = V - ctr
    r = np.linalg.norm(d, axis=1)
    a, p = np.arctan2(d @ y, d @ x) / TAU % 1, np.arccos(np.clip(d @ ax / r, -1, 1)) / np.pi
    if nom == 'carre':                                                         # sous l'oreille, la mèche tombe droit : la place le long suit la hauteur
        p = np.where(d[:, 2] < 0, p.clip(.35) * .5 + .5 * (.5 - d[:, 2] / .30), p)
    # la couture de l'image : on dédouble les points des triangles qui la traversent
    U = np.stack([a, p], 1)[F]
    k = np.ptp(U[..., 0], axis=1) > .5
    U[k, :, 0] = np.where(U[k][..., 0] < .5, U[k][..., 0] + 1, U[k][..., 0])
    cle = np.round(np.c_[F.reshape(-1, 1), U.reshape(-1, 2) * 4096]).astype(int)
    _, i, j = np.unique(cle, axis=0, return_index=True, return_inverse=True)
    N = K.normales(V, [tuple(f) for f in F])
    return V[F.reshape(-1)[i]], j.reshape(-1, 3), U.reshape(-1, 2)[i] * [3, 1], N[F.reshape(-1)[i]]


def image(n=256, graine=3):
    """Des mèches de haut en bas, qui se referment d'un bord à l'autre ; plus sombres à la racine du bas. Teinte moyenne : celle de coupes.TON."""
    from coupes import TON
    r = np.random.default_rng(graine)
    fin = gaussian_filter(r.normal(0, 1, (n, n)), (60, .6), mode='wrap')
    gros = gaussian_filter(r.normal(0, 1, (n, n)), (70, 5.), mode='wrap')
    m = 1 + fin / fin.std() * .10 + gros / gros.std() * .13
    v = np.linspace(0, 1, n)[:, None]
    m = np.clip(m, .55, 1.5) * (1.10 - .34 * np.clip((v - .55) / .40, 0, 1))
    return np.clip(m[..., None] * np.array(TON), 0, 1)
