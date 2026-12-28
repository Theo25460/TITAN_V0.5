"""Ce que tous les gestes du renard partagent : une patte et ses orteils, ses griffes, la queue."""
from formes import *

ORTEILS = ((-.0098, -.0125), (-.0035, -.0185), (.0035, -.0185), (.0098, -.0125))


def patte(f, pts, bout, teinte, noir, poil=.007, k=.018, e=1.0, pied='noir'):
    """Un membre sec : la chaîne pts (x, y, z, r) descend jusqu'au pied posé en bout, orteils vers -Y. Sous la hauteur « noir », ou pour les tronçons qu'il nomme, le poil est noir et ras."""
    for i, (p, q) in enumerate(zip(pts, pts[1:])):
        t = 'noir' if (noir[i] if isinstance(noir, tuple) else (p[2] + q[2]) / 2 < noir) else teinte
        f.cone(p[:3], q[:3], p[3], q[3], k=k, poil=poil * (.85 if t == 'noir' else 1.4), teinte=t)
    x, y, z = bout
    p = pts[-1]
    f.cone(p[:3], (x, y + .010 * e, z + .0095 * e), p[3], .0112 * e, k=.012 * e, poil=poil * .7, teinte=pied, sens=(0, -.7, -.7))
    f.oeuf((x, y - .002 * e, z + .0088 * e), (.0142 * e, .0205 * e, .0105 * e), k=.011 * e, poil=.0058 * e, teinte=pied, sens=(0, -1, -.15))
    for dx, dy in ORTEILS:
        f.oeuf((x + dx * e, y + dy * e, z + .0075 * e), (.0052 * e, .0098 * e, .0072 * e), k=.0040 * e, poil=.0050 * e, teinte=pied, sens=(0, -1, -.2))
    return f


def griffes(pieds, m, e=1.0):
    for x, y, z in pieds:
        for dx, dy in ORTEILS:
            a = np.array([x + dx * e, y + (dy - .0085) * e, z + .0080 * e])
            tube('griffe', [tuple(a), tuple(a + np.array([0, -.0045, -.0014]) * e), tuple(a + np.array([0, -.0075, -.0050]) * e)], .0009 * e, m['griffe'])


def queue(f, pts, poil, blanc=.24, teintes=('queue', 'clair')):
    """pts : (x, y, z, r) de la croupe au bout ; le poil s'allonge au milieu, le bout est blanc, ou de la seconde teinte"""
    from scipy.interpolate import PchipInterpolator
    Q = np.array(pts, float)                                        # des tronçons courts : sinon chaque articulation se lit comme un anneau
    u = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q[:, :3], axis=0), axis=1))]
    pts = PchipInterpolator(u / u[-1], Q)(np.linspace(0, 1, 23)).tolist()
    n = len(pts) - 1
    for i, (p, q) in enumerate(zip(pts, pts[1:])):
        t = (i + .5) / n
        f.cone(p[:3], q[:3], p[3], q[3], k=.012, poil=poil * (.55 + .62 * math.sin(math.pi * min(1, t * 1.15)) ** .8), teinte=teintes[1] if t > 1 - blanc else teintes[0])
