"""Le Grand Héron, au format téléphone : il approche, traverse, la cloche l'arrête, il s'apaise. Un seul plan, le même cadre que l'image 5 de l'ouverture.

usage : heron_passe.py lieu nuit|matin      (fond et premier plan, sans la bête)
        heron_passe.py bete nuit|matin [debut fin pas] [--spp N]
        heron_passe.py compose [debut fin pas]
Avant : `ouverture.py garance` et `tient.py`.
Trois temps, coupables sans raccord : APPROCHE, TRAVERSE, APAISE (numéros de la première image de chacun).
"""
from types import SimpleNamespace
from decor import *
from scene import cam
from decors import sun
from marche import FOULEE, poser as marcher, Heron, EFFACE
from heron import APAISE as COULEURS
from anime_heron import bruit_boucle

L, H, IPS, CYCLE = 780, 1688, 24, 48
APPROCHE, TRAVERSE, APAISE, FIN = 0, 128, 252, 420
ECH, CREUX, PETIT = 5.3, .70, 3.2
CAM = ((.05, -5.4, 1.95), (.05, 20, 3.0), 30)
CHEMIN = [(3.0, 27.6), (.9, 24.2), (-1.6, 20.8), (-3.0, 17.6), (-2.9, 15.2), (-1.7, 13.7), (-.25, 13.2)]
CLOCHE = (-5.5, 9.0)
D = os.path.join(TRAVAIL, 'heron-passe')
os.makedirs(os.path.join(D, 'f'), exist_ok=True)

_C = courbe([(x, y, 0) for x, y in CHEMIN], 1200)
_S = np.r_[0, np.cumsum(np.linalg.norm(np.diff(_C, axis=0), axis=1))]


def ou(i):
    """Place, cap et phase du pas à l'image i. Il marche d'un pas égal, puis s'arrête net."""
    n = APAISE
    f = 26                                                                    # images de freinage
    v = _S[-1] / (n - f / 2)
    s = v * i if i < n - f else v * (n - f) + v * f * .5 * (1 - (1 - min(1, (i - n + f) / f)) ** 2)
    s = min(s, _S[-1])
    g = lambda q: np.array([np.interp(q, _S, _C[:, k]) for k in range(2)])
    d = g(min(s + .5, _S[-1])) - g(max(0, min(s, _S[-1] - .05) - .5))
    return g(s), math.degrees(math.atan2(d[0], -d[1])), s / (FOULEE * ECH)


def etat(i):
    """Ce qui change pendant l'apaisement : arrêt, sursaut, fonte des proportions, retour des couleurs, jour."""
    j = i - APAISE
    e = lambda a, b: float(lisse((j - a) / (b - a)))
    return dict(arret=e(-18, 4), sursaut=e(-4, 8) * (1 - e(34, 66)), fonte=e(40, 118), couleur=e(34, 104), jour=e(26, 128), calme=e(96, 140))


def pose(o, i):
    E = etat(i)
    (x, y), cap, p = ou(i)
    k = {}
    marcher(SimpleNamespace(poser=lambda **q: k.update(q)), p)
    m = E['arret']
    r = lambda a, b: np.asarray(a, float) * (1 - m) + np.asarray(b, float) * m
    t = i / IPS
    vit = math.sin(math.tau * t / 3.4)
    su, ca = E['sursaut'], E['calme']
    repos = {-1: (o.pied_repos(-1), 0), 1: (o.pied_repos(1), 0)}
    F = {c: (r(k['pieds'][c][0], repos[c][0]), float(r(k['pieds'][c][1], 0))) for c in (-1, 1)}
    tete = r(k['tete'], (0, .055 * su - .030 * ca, .030 * su - .070 * ca + .004 * vit))
    regard = r(k['regard'], (38 * su - 14 * ca, -10 * su + 16 * ca + 1.5 * vit))
    f = E['fonte']
    a = lambda n: np.asarray(EFFACE[n], float) * (1 - f) + np.asarray(COULEURS[n], float) * f
    o.M = dict(o.M, **{n: a(n) for n in ('cou', 'tibia', 'tarse', 'corps', 'tangage', 'tete')})
    ech = ECH * (1 - f) + PETIT * f
    o.poser(pieds=F, corps=r(k['corps'], (0, 0, .003 * vit)), tangage=float(r(k['tangage'], -3 * su + 2 * ca)), roulis=float(r(k['roulis'], 0)), tete=tete, regard=tuple(regard), temps=p + .35 * m * t)
    o.e.location = (x, y, -CREUX * ech / ECH)
    o.e.rotation_euler = (0, 0, math.radians(cap))
    o.e.scale = [ech] * 3


def lumiere(amb, A):
    """Nuit : la lune de derrière et un peu de ciel. Matin : le soleil bas du hameau."""
    c = (-.6, 17.5, 2.6)
    if amb == 'nuit':
        panneau((-9, 27, 11), c, 1250, (.55, .76, 1), 3)
        panneau((8, 24, 7), c, 330, (.55, .76, 1), 3)
        panneau((3, 2, 7), c, 260, (.50, .68, 1), 4)
    else:
        el, az, en, col, dia = A['soleil']
        sun(el, az, en, col, dia)


def lieu(amb):
    from effaces import rive
    nuit = amb == 'nuit'
    for part in ('fond', 'devant'):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        A = ciel(amb, **(dict(fond=1.1, appoint=1.9) if nuit else dict(fond=1.05)))
        cam(*CAM, (L, H))
        if part == 'fond':
            eau_du_lac(0, *(((.010, .030, .036), .09) if nuit else ((.012, .040, .044), .09)))
            C = ((.105, .155, .200), (.125, .180, .228), (.095, .140, .182)) if nuit else ((.80, .68, .58), (.84, .70, .58), (.86, .72, .60))
            for i, ((y, ht, la, d, s), c) in enumerate(zip(((62, 20, 120, 1.0, .035), (40, 10, 80, 1.0, .06), (29, 2.2, 60, .70, .15)), C)):
                nappe(0, y, 0, ht, la, c, d * (1 if nuit else .5), s, i + 2, (.30, .72))
            if not nuit:
                lumiere(amb, A)
        else:
            f = lambda X, Y: np.interp(Y + .4 * np.sin(X * .6) + .06 * X, [-8, 0, 3.0, 4.6, 12], [.80, .46, .08, -.25, -1.5]) + .05 * bruit2(X, Y, .8, 3) + .015 * bruit2(X, Y, 3.5, 6)
            hh, X, Y, Z = rive(f) if nuit else rive(f, (.095, .078, .054), (.095, .135, .038))
            semer(roseaux(col=(.105, .105, .072) if nuit else (.165, .170, .062)), X, Y, Z, ((X < -1.9) | (X > 2.2)) * (Y > 1.2) * (Y < 6.5) * 1.0, 60, .7, 1.1, 4, .05)
            importer('isaure-debout', (.52, 1.2, hh(.52, 1.2)), 186)
            importer('porteur-tient', (-.78, .9, hh(-.78, .9)), 170)
            bpy.ops.mesh.primitive_plane_add(size=300, location=(0, 150, 0))
            bpy.context.object.is_holdout = True
            bpy.ops.mesh.primitive_plane_add(size=40, location=(0, 0, -.001))
            bpy.context.object.is_holdout = True
            if nuit:
                panneau((-3.5, -7, 6), (0, 3, 1.4), 210, (.50, .68, 1), 4)
                lampe((-.1, 2.1, 1.15), 5, (1, .56, .24), .08)
            else:
                lumiere(amb, A)
        sc = reglages_rendu(L, H, 80, exposition=.80 if nuit else .35, rebonds=6, **(dict(transparent=True) if part == 'devant' else {}))
        sc.cycles.transparent_max_bounces = 24
        rendre(os.path.join(D, f'{part}-{amb}.png'))
        print('rendu', part, amb, flush=True)


def bete(amb, a=0, b=FIN, pas=1, spp=18):
    nuit = amb == 'nuit'
    A = ciel(amb, **(dict(fond=1.0, appoint=2.2) if nuit else dict(fond=1.05)))
    o = Heron(dict(EFFACE if nuit else COULEURS), (0, 0, 0), 0, 1)
    lumiere(amb, A)
    bpy.ops.mesh.primitive_plane_add(size=300, location=(0, 60, 0))
    eau = bpy.context.object
    eau.is_holdout = True
    c = cam(*CAM, (L, H))
    sc = reglages_rendu(L, H, spp, exposition=.80 if nuit else .35, rebonds=3, transparent=True)
    sc.cycles.transparent_max_bounces = 16
    sc.render.use_persistent_data = True
    loc, look, _ = CAM
    vise = lambda q, w: (Vector(w) - Vector(q)).to_track_quat('-Z', 'Y').to_euler()
    m = lambda q: (q[0], q[1], -q[2])
    for i in range(a, b, pas):
        k = etat(i)['couleur']
        if (nuit and k >= 1) or (not nuit and k <= 0):
            continue
        t = time.time()
        pose(o, i)
        eau.hide_render = False
        c.location, c.rotation_euler = loc, vise(loc, look)
        sc.cycles.samples, sc.render.resolution_percentage = spp, 100
        rendre(os.path.join(D, f'b-{amb}-{i:03}.png'))
        eau.hide_render = True
        c.location, c.rotation_euler = m(loc), vise(m(loc), m(look))
        sc.cycles.samples, sc.render.resolution_percentage = 8, 50
        rendre(os.path.join(D, f'r-{amb}-{i:03}.png'))
        print('image', i, round(time.time() - t, 1), 's', flush=True)


def garance(I):
    """En plein soleil, la cape rouge resterait trop vive : on assourdit le seul rouge profond."""
    r, v, b = I[..., 0], I[..., 1], I[..., 2]
    k = lisse((r - np.maximum(v, b)) / np.maximum(r, .02) / .15 - 2) * lisse(2.0 - np.abs(v - b) / np.maximum(r, .02) / .12)
    return I * (1 - k[..., None] * np.array([.40, .30, .22]))


def compose(debut=0, fin_=FIN, pas=1):
    from PIL import Image
    from scipy.ndimage import gaussian_filter, map_coordinates
    lin = lambda a: np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4)
    srgb = lambda a: np.where(a <= .0031308, a * 12.92, 1.055 * np.clip(a, 0, None) ** (1 / 2.4) - .055)
    lire = lambda n: np.asarray(Image.open(os.path.join(D, n + '.png')).convert('RGBA').resize((L, H), Image.BICUBIC)).astype(np.float32) / 255
    Fn, Fm, Vn, Vm = (lire(n) for n in ('fond-nuit', 'fond-matin', 'devant-nuit', 'devant-matin'))
    Vm[..., :3] = garance(Vm[..., :3])
    Fn, Fm = lin(Fn[..., :3]), lin(Fm[..., :3])
    ciel_ = np.clip((.148 * H - np.arange(H)) / (.03 * H), 0, 1)[:, None, None]  # le panorama du matin a un trait dans le ciel : on le fond
    Fm = Fm * (1 - ciel_) + gaussian_filter(Fm, (.05 * H, 12, 0), mode='nearest') * ciel_
    Y, X = np.mgrid[0:H, 0:L].astype(np.float32)
    # chaque pixel d'eau retrouve sa place sur le lac
    d_ = np.array(CAM[1], float) - CAM[0]
    pente = math.atan2(d_[2], d_[1])
    hy, hx = (H / 2 - Y - .5) / H * .8, (X + .5 - L / 2) / H * .8            # 24 mm de haut, 30 mm de focale
    vz, vy = hy * math.cos(pente) + math.sin(pente), math.cos(pente) - hy * math.sin(pente)
    loin = np.where(vz < -.004, -CAM[0][2] / np.minimum(vz, -.004), 500)
    Wx, Wy = CAM[0][0] + hx * loin, CAM[0][1] + vy * loin
    eau = np.clip((-.012 - vz) / .012, 0, 1)
    prof = np.clip(-vz / .30, 0, 1)
    ligne = lambda y: H * (.5 - (math.tan(math.atan2(-CAM[0][2], y - CAM[0][1]) - pente)) / .8)
    g = .5 + .5 * bruit_boucle(H, L, (3, 5), 12, 0, 0, 5)
    rc = np.hypot(Wx - CLOCHE[0], Wy - CLOCHE[1])
    rng = np.random.default_rng(5)
    np_ = 230
    pq = dict(u=rng.normal(0, 1, np_), v=rng.random(np_), t=rng.random(np_), w=rng.normal(0, 1, np_), s=rng.uniform(.8, 2.0, np_))
    for i in range(debut, fin_, pas):
        E = etat(i)
        T = i / IPS
        t = i / 144.
        (x, y), cap, _ = ou(i)
        jour, ck = E['jour'], E['couleur']
        jb = i - APAISE + 6                                                   # la cloche
        onde = 0
        if jb > 0:
            for q in (0, 5, 10, 16, 23):
                u = (jb - q) * .34
                if u > 0:
                    onde = onde + np.exp(-((rc - u) / (.07 + .012 * u)) ** 2) * math.exp(-u / 10) * (1 - .10 * q ** .7)
        onde = onde * eau * np.clip(.55 + .9 * g, .3, 1.3)
        dx = eau * (.6 + 5 * prof) * (np.sin(Y * .42 / (1 + 2 * prof) + math.tau * 5 * t) * .5 + np.sin(Y * .19 / (1 + 2 * prof) + X * .012 - math.tau * 3 * t) * .8)
        dy = eau * (.4 + 3 * prof) * np.sin(X * .021 + Y * .16 + math.tau * 4 * t) + onde * 6
        w = lambda A, k=1.0: np.stack([map_coordinates(A[..., c], [Y + dy * k, X + dx * k], order=1, mode='nearest') for c in range(A.shape[2])], -1)
        # la nuit devient le jour d'abord au loin et en haut
        J = lisse(np.clip(jour * 1.5 - .5 * np.clip(Y / H, 0, 1), 0, 1))[..., None]
        F = Fn * (1 - J) + Fm * J
        A = w(F) + (onde * (.050 + .05 * jour))[..., None] * np.array([.7, .9, 1.0])
        haut_, bas_ = ligne(y) - .40 * H, ligne(y)
        front = np.clip(np.abs(bas_ - Y) / (bas_ - haut_), 0, 1.2)                  # la couleur monte des pattes vers l'œil
        kc = lisse(np.clip((ck * 1.55 - front * .95 - g * .42 + .12) / .16, 0, 1)) if 0 < ck < 1 else np.full((H, L), float(ck >= 1), np.float32)
        loin_ = 1 - np.clip(i / 92, 0, 1) ** .85                             # au début, la brume le tient presque entier
        voile = .10 + .85 * loin_
        lb = 0
        for amb, k, br in (('nuit', 1 - kc, np.array([.078, .132, .182])), ('matin', kc, np.array([.50, .43, .37]))):
            if not os.path.exists(os.path.join(D, f'b-{amb}-{i:03}.png')):
                continue
            b, r = lire(f'b-{amb}-{i:03}'), w(lire(f'r-{amb}-{i:03}')[::-1], 1.0)
            ra = gaussian_filter(r[..., 3], (2.4, .9)) * .60 * eau * k * (1 - .7 * loin_)
            A = A * (1 - ra[..., None]) + lin(np.clip(r[..., :3], 0, 1)) * ra[..., None] * .8
            ba = b[..., 3] * k * (1 - .75 * loin_ * np.clip(.4 + g, 0, 1)) * (1 - loin_ ** 6)
            vo = voile if amb == 'nuit' else .06
            A = A * (1 - ba[..., None]) + (lin(b[..., :3]) * (1 - vo) + br * vo) * ba[..., None]
            if amb == 'nuit':
                lb = np.clip(b[..., :3].min(-1) - .80, 0, 1) * 5 * b[..., 3] * k * (Y < bas_ - .12 * H) * (1 - .6 * loin_)
            else:                                                             # la limite brille un instant
                bord = np.clip(4 * kc * (1 - kc), 0, 1) * b[..., 3] * (1 if ck < 1 else 0)
                A = A + bord[..., None] * np.array([1.0, .74, .42]) * .38
        if np.ndim(lb):
            for s_, q in ((3, 1.2), (10, 2.2), (30, 3.2)):
                A = A + gaussian_filter(lb, s_)[..., None] * q * np.array([.55, .80, 1.0])
        # ce qui le couvrait se détache et monte, gris puis doré
        a_ = i - APAISE - 30
        if a_ > 0:
            P = np.zeros((H, L), np.float32)
            age = a_ / 118. * 1.9 - pq['t'] * .95
            on = (age > 0) & (age < 1)
            m_ = L / 7.4
            px = L * .5 + (x - .05) * m_ * .9 + pq['u'] * .85 * m_ + age * 1.1 * m_ + np.sin(age * 7 + pq['w'] * 3) * 12
            py = bas_ - pq['v'] * .30 * H - age ** 1.2 * .17 * H
            for n in np.where(on)[0]:
                xi, yi = int(px[n]), int(py[n])
                if 2 < xi < L - 3 and 2 < yi < H - 3:
                    z = int(pq['s'][n] > 1.5)
                    P[yi:yi + 2 + z, xi:xi + 2] += math.sin(math.pi * age[n]) * pq['s'][n] * .5
            P = gaussian_filter(P, .7) * 1.0 + gaussian_filter(P, 4) * 5
            A = A + P[..., None] * (np.array([.55, .72, .85]) * (1 - ck) + np.array([1.0, .72, .38]) * ck) * .8
        # brume au ras de l'eau, à ses pattes et devant nous
        n1, n2 = bruit_boucle(H, L, (1, 3), 3, t, 1), bruit_boucle(H, L, (1, 2), 8, t, -1)
        m = np.exp(-((Y - bas_ - .004 * H) / (.022 * H)) ** 2) * np.clip(.42 + .38 * n1, 0, 1) * .55 + np.exp(-((Y - bas_ + .05 * H) / (.07 * H)) ** 2) * np.clip(.20 + .40 * n2, 0, 1) * (.34 + .4 * loin_)
        m = np.clip(m * (1 - .45 * jour), 0, .9)[..., None]
        A = A * (1 - m) + (np.array([.074, .128, .180]) * (1 - J) + np.array([.56, .47, .39]) * J) * m
        # les deux voyageurs et la berge : l'air les fait vivre un peu
        V = Vn * (1 - J) + Vm * J
        bas = np.clip((Y - .60 * H) / (.25 * H), 0, 1) * np.clip((.90 * H - Y) / (.06 * H), 0, 1)
        sx = bas * (1.5 * np.sin(math.tau * T / 3.1 + X * .018 + Y * .006) + .8 * np.sin(math.tau * T / 1.7 + X * .045))
        sy = .8 * np.clip((.80 * H - Y) / (.3 * H), 0, 1) * np.sin(math.tau * T / 3.8 + (X > .5 * L) * 1.7)
        V = np.stack([map_coordinates(V[..., c], [Y + sy, X + sx], order=1, mode='nearest') for c in range(4)], -1)
        A = A * (1 - V[..., 3:]) + lin(V[..., :3]) * V[..., 3:]
        a = np.clip(srgb(np.clip(A, 0, 1)), 0, 1)
        q = os.path.join(D, 'f', f'{i:03}.png')
        Image.fromarray((a * 255 + .5).astype(np.uint8)).save(q)
        hameau.finir(q, bloom=.5 - .2 * jour, seuil=.62 + .18 * jour).save(q)
    print('composé', debut, fin_, flush=True)


if __name__ == '__main__':
    a = sys.argv[1:]
    spp = 18
    if '--spp' in a:
        spp = int(a[a.index('--spp') + 1])
        del a[a.index('--spp'):a.index('--spp') + 2]
    t = time.time()
    if a[0] == 'compose':
        compose(*map(int, a[1:]))
    elif a[0] == 'lieu':
        lieu(a[1])
    else:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bete(a[1], *map(int, a[2:]), spp=spp)
    print(*a[:2], round(time.time() - t, 1), 's', flush=True)
