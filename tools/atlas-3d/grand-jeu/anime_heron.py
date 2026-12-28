"""Le Grand Héron approche du village : boucle de 4,8 s. Trois couches : le décor (une image), la bête et son reflet (une image chacun par pas de temps),
la brume et l'eau (calculées ici, elles bouclent d'elles-mêmes).

usage : anime_heron.py fond | bete [debut fin] | compose
"""
from decor import *
from scene import cam
from marche import *
import hameau

L, H, IPS, CYCLE, N = 864, 1080, 24, 58, 116
ECH, NIVEAU, CREUX = 6.0, -3.1, .8                   # taille, niveau du lac, profondeur sous l'eau
CAP, DEPART = 52, (-7.6, 79.6)
CAM = ((-2.5, 92, -1.0), (-.6, 60, 3.2), 29)
D = os.path.join(TRAVAIL, 'anime-heron')
os.makedirs(D, exist_ok=True)


def tourner_panorama():
    """Le village vu du lac : l'autre versant n'est pas dans le panorama, on y remet la même montagne."""
    w = bpy.context.scene.world.node_tree
    sp = next(n for n in w.nodes if n.type == 'MATH' and n.operation == 'ARCTAN2').inputs[0].links[0].from_node
    f, m = sp.inputs[0].links[0].from_socket, w.nodes.new('ShaderNodeVectorMath')
    m.operation = 'MULTIPLY'
    m.inputs[1].default_value = (-1, -1, 1)
    w.links.new(f, m.inputs[0])
    w.links.new(m.outputs[0], sp.inputs[0])


def fond(spp=96):
    k = hameau.village(8, 'nuit', vide=True)
    tourner_panorama()
    for i, (x, y, z, ht, la, d, s, c) in enumerate(((0, 29, -1, 13, 96, 1.0, .06, (.090, .135, .176)), (0, 57.5, -3.2, 4.4, 80, .85, .13, (.090, .136, .178)), (-6, 66, -3.15, 3.0, 70, .7, .15, (.085, .128, .168)))):
        nappe(x, y, z, ht, la, c, d, s, i + 2, (.30, .72))
    cam(*CAM, (L, H))
    sc = reglages_rendu(L, H, spp, **k)
    sc.view_settings.exposure = .85
    sc.cycles.transparent_max_bounces = 24
    rendre(os.path.join(D, 'fond.png'))


def bete(a=0, b=N, spp=20):
    ciel('nuit', fond=1.0, appoint=2.2)
    o = Heron(EFFACE, (0, 0, 0), CAP, ECH)
    cible = (-4.4, 76, 1.5)
    panneau((-13, 67, 9), cible, 1000, (.55, .76, 1), 3)
    panneau((10, 88, 6), cible, 330, (.55, .76, 1), 3)
    panneau((2, 60, 1.5), cible, 90, (1, .60, .30), 3)                      # la lueur des fenêtres, devant lui
    bpy.ops.mesh.primitive_plane_add(size=300, location=(0, 60, NIVEAU))
    eau = bpy.context.object
    eau.is_holdout = True
    c = cam(*CAM, (L, H))
    droit = c.matrix_world.copy()
    sc = reglages_rendu(L, H, spp, transparent=True)
    sc.view_settings.exposure = .85
    sc.cycles.transparent_max_bounces = 16
    sc.render.use_persistent_data = True
    bpy.context.view_layer.update()
    loc, look, f = CAM
    sens = np.array([math.sin(math.radians(CAP)), -math.cos(math.radians(CAP))])
    for i in range(a, b):
        t = time.time()
        p = i / CYCLE
        x, y = np.array(DEPART) + sens * p * FOULEE * ECH
        o.e.location = (x, y, NIVEAU - CREUX)
        poser(o, p)
        eau.hide_render = False
        c.location = loc
        c.rotation_euler = (Vector(look) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
        rendre(os.path.join(D, f'b-{i:03}.png'))
        # le reflet : la même bête vue d'une caméra symétrique sous l'eau, puis retournée
        eau.hide_render = True
        m = lambda q: (q[0], q[1], 2 * NIVEAU - q[2])
        c.location = m(loc)
        c.rotation_euler = (Vector(m(look)) - Vector(m(loc))).to_track_quat('-Z', 'Y').to_euler()
        sc.cycles.samples = 8
        sc.render.resolution_percentage = 50
        rendre(os.path.join(D, f'r-{i:03}.png'))
        sc.cycles.samples = spp
        sc.render.resolution_percentage = 100
        print('image', i, round(time.time() - t, 1), 's', flush=True)


def bruit_boucle(h_, l_, ech, graine, t, derive=0, octaves=4):
    """Bruit doux qui revient à lui-même quand t passe de 0 à 1 ; il glisse d'un nombre entier de tours."""
    r = np.random.default_rng(graine)
    X, Y = np.meshgrid(np.arange(l_) / l_, np.arange(h_) / h_)
    s, a, tot = 0, 1.0, 0
    for o in range(octaves):
        for _ in range(4):
            kx, ky = r.integers(1, 3) * 2 ** o * ech[0], r.normal(0, 1) * 2 ** o * ech[1]
            s = s + a * np.sin(math.tau * (X * kx + Y * ky + r.random() + t * derive * r.integers(1, 3)))
            tot += a * .7
        a *= .55
    return s / tot


def compose(debut=0, fin_=N, pas=1):
    from PIL import Image
    from scipy.ndimage import gaussian_filter, map_coordinates, zoom
    lin = lambda a: np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4)
    srgb = lambda a: np.where(a <= .0031308, a * 12.92, 1.055 * np.clip(a, 0, None) ** (1 / 2.4) - .055)
    F = lin(np.asarray(Image.open(os.path.join(D, 'fond.png')).convert('RGB')) / 255.)
    lire = lambda p: np.asarray(Image.open(p).convert('RGBA').resize((L, H), Image.BICUBIC)) / 255.
    Y, X = np.mgrid[0:H, 0:L].astype(np.float32)
    # la ligne d'eau du premier plan, à l'écran : tout ce qui est plus bas ondule
    rive_ = .775 * H
    eau = np.clip((Y - rive_) / (.02 * H), 0, 1)
    prof = np.clip((Y - rive_) / (H - rive_), 0, 1)
    I = []
    os.makedirs(os.path.join(D, 'f'), exist_ok=True)
    g = .5 + .5 * bruit_boucle(H, L, (3, 4), 12, 0, 0, 5)
    for i in range(debut, fin_, pas):
        t = i / N
        # rides : elles boucle avec t
        dx = eau * (1.2 + 5 * prof) * (np.sin(Y * .42 / (1 + 2 * prof) + math.tau * 5 * t) * .5 + np.sin(Y * .19 / (1 + 2 * prof) + X * .012 - math.tau * 3 * t) * .8)
        dy = eau * (.8 + 3 * prof) * np.sin(X * .021 + Y * .16 + math.tau * 4 * t)
        w = lambda A, k=1.0: np.stack([map_coordinates(A[..., c], [Y + dy * k, X + dx * k], order=1, mode='nearest') for c in range(A.shape[2])], -1)
        A = w(F)
        # apparition : il sort du bord ; disparition : il se défait dans la brume, du bas vers le haut
        fin = np.clip((t - .74) / .23, 0, 1)
        fin = fin * fin * (3 - 2 * fin)
        fin = max(fin, 1 - np.clip(t / .13, 0, 1) ** .8)                       # il sort de la nuit, et la boucle se referme sur le lac vide
        b = lire(os.path.join(D, f'b-{i:03}.png'))
        r = lire(os.path.join(D, f'r-{i:03}.png'))[::-1]
        reste = np.clip((g * .75 + .25 * (1 - Y / H) - fin * 1.35 + .28) / .28, 0, 1)
        r = w(r, 1.6)
        ra = gaussian_filter(r[..., 3], (2.2, .8)) * .62 * (1 - fin) * eau
        A = A * (1 - ra[..., None]) + lin(np.clip(r[..., :3], 0, 1)) * ra[..., None] * .8
        ba = b[..., 3] * reste
        # l'air qui le sépare de nous le voile un peu, davantage quand il s'efface
        c = lin(b[..., :3]) * (1 - .55 * fin) + np.array([.060, .105, .150]) * .55 * fin
        A = A * (1 - ba[..., None]) + c * ba[..., None]
        # l'œil éclaire
        l_ = np.clip(b[..., :3].min(-1) - .80, 0, 1) * 5 * ba * (Y < .55 * H)
        for s_, k in ((3, 1.2), (10, 2.2), (30, 3.2)):
            A = A + gaussian_filter(l_, s_)[..., None] * k * np.array([.55, .80, 1.0])
        # brume au ras de l'eau, devant ses pattes, et celle qui reste quand il s'efface
        n1, n2 = bruit_boucle(H, L, (1, 3), 3, t, 1), bruit_boucle(H, L, (1, 2), 8, t, -1)
        m = np.exp(-((Y - .79 * H) / (.050 * H)) ** 2) * np.clip(.42 + .38 * n1, 0, 1) * .55 + np.exp(-((Y - .70 * H) / (.10 * H)) ** 2) * np.clip(.20 + .40 * n2, 0, 1) * .40
        fu = gaussian_filter(b[..., 3], 26) * np.sin(math.pi * np.clip((t - .72) / .28, 0, 1)) * np.clip(.5 + .5 * n2, 0, 1) * .55
        m = np.clip(m + fu, 0, .9)[..., None]
        A = A * (1 - m) + np.array([.074, .128, .180]) * m
        a = np.clip(srgb(np.clip(A, 0, 1)), 0, 1)
        q = os.path.join(D, 'f', f'{i:03}.png')
        Image.fromarray((a * 255 + .5).astype(np.uint8)).save(q)
        hameau.finir(q, bloom=.5 * (1 + .06 * math.sin(math.tau * 3 * t) + .05 * math.sin(math.tau * 7 * t)), seuil=.62).save(q)
    print('composé', N, flush=True)


if __name__ == '__main__':
    a = sys.argv[1:]
    if a[0] != 'compose':
        bpy.ops.wm.read_factory_settings(use_empty=True)
    t = time.time()
    dict(fond=fond, bete=bete, compose=compose)[a[0]](*map(int, a[1:]))
    print(a[0], round(time.time() - t, 1), 's', flush=True)
