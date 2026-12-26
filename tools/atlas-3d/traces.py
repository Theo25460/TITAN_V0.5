"""Les chemins de la carte : chaque point du sentier, posé sur le relief à sa vraie hauteur, puis vu par la caméra de la carte.

usage : traces.py [sortie.json]      puis : node ../atlas/poser-traces.mjs sortie.json   (écrit js/core/atlas-aube.js)
Sur l'eau, le sentier laisse place à la barque : une courbe simple entre les deux rives. `eau` donne les rangs de ses points.
"""
from communs import *
import json
from land import A, WA, LAKE, NX, NY, OY, RG, W0, world, project
from scipy.ndimage import gaussian_filter1d

L, H, BORD = 2048, 1366, 16


def sur_eau(x, y):
    return bool(WA[int(np.clip(y / W0 * NX + OY, 0, NY - 1)), int(np.clip(x / W0 * NX, 0, NX - 1))])


def vue(x, y):
    return project(world(x, y, LAKE if sur_eau(x, y) else None), L, H)


def pas_egal(p, pas=4.0):
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
    t = np.linspace(0, d[-1], max(2, int(round(d[-1] / pas)) + 1))
    return np.stack([np.interp(t, d, p[:, i]) for i in (0, 1)], 1)


def lisser(p, sigma=11.0, pas=4.0):
    """Adoucit le sentier sans déplacer ses bouts : l'écart à la corde est lissé, puis rendu."""
    if len(p) < 4:
        return p
    q = pas_egal(p, pas)
    t = np.linspace(0, 1, len(q))[:, None]
    corde = q[0] * (1 - t) + q[-1] * t
    e = q - corde
    miroir = np.vstack([-e[:0:-1], e, -e[-2::-1]])          # impair : nul aux deux bouts, sans crochet
    return corde + gaussian_filter1d(miroir, sigma / pas, axis=0)[len(e) - 1:2 * len(e) - 1]


def sans_boucle(p, rayon=26.0):
    """Près d'un lieu, le sentier peut se replier sur lui-même : on repart du dernier point qui touche encore le lieu."""
    for _ in range(2):
        d = np.hypot(*(p - p[0]).T)
        k = int(np.argmax(d > rayon)) if (d > rayon).any() else 0
        plie = k > 1 and np.hypot(*np.diff(p[:k + 1], axis=0).T).sum() > 1.35 * d[k]
        p = (np.vstack([p[:1], p[k:]]) if plie else p)[::-1]
    return p


def simplifier(p, tolerance=.8):
    if len(p) < 3:
        return p
    a, b = p[0], p[-1]
    n = np.hypot(*(b - a)) or 1
    d = np.abs((b[0] - a[0]) * (a[1] - p[:, 1]) - (a[0] - p[:, 0]) * (b[1] - a[1])) / n
    k = int(d.argmax())
    return np.vstack([simplifier(p[:k + 1], tolerance)[:-1], simplifier(p[k:], tolerance)]) if d[k] > tolerance else np.vstack([a, b])


def barque(a, b, n=9):
    """La route de la barque : un arc léger d'une rive à l'autre, du côté où il n'y a que de l'eau."""
    a, b = np.asarray(a, float), np.asarray(b, float)
    t, v = np.linspace(0, 1, n)[:, None], b - a
    arcs = [a + v * t + np.array([-v[1], v[0]]) * f * np.sin(np.pi * t) for f in (.12, -.12, .07, -.07, .03, -.03, 0)]
    return np.array([vue(*q) for q in max(arcs, key=lambda c: sum(sur_eau(*q) for q in c))])


def traces():
    lieux = {p['id']: np.array(project(world(p['x'], p['y']), L, H)) for p in RG['places']}
    out, eau = {}, {}
    for e in RG['paths']:
        nom = f"{e['a']}~{e['b']}"
        q = [(x, y) for i, (x, y) in enumerate(e['pts']) if i == 0 or (x, y) != tuple(e['pts'][i - 1])]
        v = np.array([vue(x, y) for x, y in q])
        v[:, 0] = v[:, 0].clip(BORD, L - BORD)          # un sentier ne sort pas de la carte
        v[0], v[-1] = lieux[e['a']], lieux[e['b']]
        mouille = [sur_eau(x, y) for x, y in q] if e.get('water') else [False] * len(q)
        if not any(mouille):
            out[nom] = simplifier(lisser(sans_boucle(v)))
            continue
        i, j = mouille.index(True), len(mouille) - 1 - mouille[::-1].index(True)
        avant, apres = simplifier(lisser(sans_boucle(v[:i + 1]))) if i else v[:1], simplifier(lisser(sans_boucle(v[j:]))) if j < len(v) - 1 else v[-1:]
        out[nom] = np.vstack([avant, barque(q[i], q[j])[1:-1], apres])
        eau[nom] = [len(avant) - 1, len(out[nom]) - len(apres)]
    return dict(traces={k: np.round(p, 1).tolist() for k, p in out.items()}, eau=eau)


if __name__ == '__main__':
    r = traces()
    json.dump(r, open(sys.argv[1] if len(sys.argv) > 1 else travail('traces.json'), 'w'))
    print(sum(map(len, r['traces'].values())), 'points ;', 'sur l\'eau', r['eau'])
