"""Isaure, la seule restée au village : assise près du feu, elle le tisonne, lève la tête et salue. Boucle de 4,5 s.

La personne vient d'isaure_vive.py (corps, habits, cape), le feu de feu_vif.py, le tronc de bois.py.
Avant : `isaure_vive.py coudre`, puis `isaure_vive.py cape`.
usage : isaure.py fond | images [debut fin] | compose
"""
from decor import *
from scene import cam
from human import tube, cyl, grid
from isaure_vive import Isaure, BRAISE, TRONC, geste
from feu_vif import Brasier
import bois

IPS, N = 24, 108


L, H = 864, 1080
D = os.path.join(TRAVAIL, 'anime-isaure')
FEU = (.15, 26.2)
CADRE = (.04, .20, .90, .93)                                                  # la part de l'image où quelque chose bouge


def vie(t):
    """La force du feu : elle respire et revient à elle-même."""
    s = lambda k, p: math.sin(math.tau * (k * t + p))
    return 1 + .085 * s(5, .1) + .07 * s(8, .4) + .055 * s(13, .7) + .04 * s(21, .2)


def lieu(pres=False):
    """Le village en ruine de F24, de nuit, son feu, un tronc, et Isaure. pres : seulement ce qui peut la cacher, à la même place."""
    import hameau
    from decors import feu
    hameau.bivouac = lambda M: None                                          # le même feu, déplacé sur la place, devant les ruines et le lac
    semer_, h = hameau.semer, hameau.h

    def semer(c, X, Y, Z, dens, *a, **k):                                    # l'herbe est foulée autour du feu et vers nous
        d = np.minimum(np.hypot(X - FEU[0] - .3, Y - FEU[1] - .3) / 1.75, np.hypot((X - .9) / 1.1, np.clip(Y - FEU[1], 0, 9) + np.clip(18 - Y, 0, 9)) / 1.0)
        if pres:                                                             # le tirage ne change pas : chaque touffe reste où elle est
            g = (np.hypot(X - FEU[0] - .4, Y - FEU[1] + .6) < 2.9) * 1.0
            k['garde'] = g if k.get('garde') is None else k['garde'] * g
        return semer_(c, X, Y, Z, dens * np.clip((d - .8) / .5, .03, 1), *a, **k)
    hameau.semer = semer
    k = hameau.village(1, 'nuit', vide=True)
    hameau.semer = semer_
    groupe(feu, .80, 11, gaz=False, loc=(*FEU, h(*FEU)))
    r = math.radians(14)
    b = np.array([BRAISE[0] * math.cos(r) - BRAISE[1] * math.sin(r), BRAISE[0] * math.sin(r) + BRAISE[1] * math.cos(r)])
    x, y = FEU[0] - b[0], FEU[1] - b[1]
    z = h(x, y)
    o = Isaure((x, y, z), 14)
    for q in bois.tronc(TRONC, 1.75):
        q.location, q.rotation_euler = (x, y + .04, z + .17), (0, 0, math.radians(14))
    for i, (x_, y_, ht, la, d, sc_, c_) in enumerate(((0, 43.5, 5.0, 50, .9, .10, (.070, .108, .142)), (2, 35, 2.0, 40, .6, .20, (.060, .092, .122)))):
        nappe(x_, y_, h(0, y_) - .2, ht, la, c_, d, sc_, i + 3, (.32, .74))
    bois.sol_foule(h, FEU)
    for q in [q for q in bpy.data.objects if q.type == 'MESH' and any(m and m.name.startswith('flamme-feu') for m in q.data.materials)]:
        bpy.data.objects.remove(q)                                           # les cônes pleins laissent la place à de vrais gaz
    fl = Brasier((*FEU, h(*FEU)), .47, vers=(1.55, y - 4.75), force=.9)
    for m in bpy.data.materials:                                             # une étincelle est orange, pas blanche
        if m.name.startswith('etincelle'):
            for n in m.node_tree.nodes:
                if n.type == 'BSDF_PRINCIPLED':
                    n.inputs['Emission Color'].default_value, n.inputs['Emission Strength'].default_value = (1, .22, .02, 1), 3.2
    la = [q for q in bpy.data.objects if q.type == 'LIGHT' and q.name.startswith('feu')]
    for q in la:                                                              # tout le feu éclaire, pas un point : la peau garde sa couleur et les ombres sont douces
        q.data.color, q.data.shadow_soft_size = (1, .59, .29), .20
        q.data.energy *= .95
    # la lune la détoure par derrière, le feu fait le reste
    p = panneau((x + 2.4, y + 2.6, z + 3.0), (x, y, z + .9), 110, (.55, .76, 1), 1.4)
    seulement(p, lambda q: q in o.objets)
    seulement(panneau((-9, 30, 12), (1, 44, 1), 1500, (.55, .76, 1), 5), lambda q: q not in o.objets and not q.name.startswith(('nappe', 'pre', 'lac')))
    cam((1.55, y - 4.75, h(1.55, y - 4.75) + 1.40), (x - .26, y, z + .84), 40, (L, H))
    k['exposition'] = .85
    return k, o, fl, la


def fond(ech=100, spp=110):
    k, o, fl, la = lieu()
    for q in [*fl.objets, *o.objets]:
        q.visible_camera = False                                             # leur ombre et leur lueur restent
    sc = reglages_rendu(L, H, spp, **k)
    sc.render.resolution_percentage = ech
    rendre(os.path.join(D, 'fond.png'))


def images(a=0, b=N, spp=40, pas=1):
    k, o, fl, la = lieu(True)
    garde = {q.name for q in [*fl.objets, *o.objets]}
    for q in bpy.data.objects:                                               # les maisons et les arbres lointains ne la cachent jamais
        if q.type == 'MESH' and q.name not in garde and q.name not in ('pre',) and not q.instance_type != 'NONE':
            c = np.array([q.matrix_world @ Vector(v) for v in q.bound_box])
            d = np.maximum(np.maximum(c.min(0)[:2] - FEU, np.array(FEU) - c.max(0)[:2]), 0)
            if np.hypot(*d) > 3.4 and c.min(0)[2] > -100:
                q.hide_render = True
    for q in bpy.data.objects:
        if q.type in ('MESH', 'CURVE', 'CURVES') and q.name not in garde:
            q.is_holdout = True
    e = [q.data.energy for q in la]
    k['rebonds'] = 3                                                          # des bonds en plus ne changent rien à un personnage au feu
    k.pop('transparent', 0)
    sc = reglages_rendu(L, H, spp, transparent=True, **k)
    sc.render.use_persistent_data = True
    sc.render.use_border = True
    sc.render.border_min_x, sc.render.border_max_x, sc.render.border_min_y, sc.render.border_max_y = CADRE[0], CADRE[2], 1 - CADRE[3], 1 - CADRE[1]
    for i in range(a, b, pas):
        t0 = time.time()
        t = i / N
        o.poser(t)
        fl.poser(t)
        for q, w in zip(la, e):
            q.data.energy = w * vie(t)
        rendre(os.path.join(D, f'i-{i:03}.png'))
        print('image', i, round(time.time() - t0, 1), 's', flush=True)


def compose(debut=0, fin=N, pas=1):
    from PIL import Image
    from hameau import finir
    lin = lambda a: np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4)
    srgb = lambda a: np.where(a <= .0031308, a * 12.92, 1.055 * np.clip(a, 0, None) ** (1 / 2.4) - .055)
    F = lin(np.asarray(Image.open(os.path.join(D, 'fond.png')).convert('RGB')) / 255.)
    # les étincelles figées dans le décor s'en vont : les nôtres montent
    from scipy.ndimage import median_filter, maximum_filter
    md = np.stack([median_filter(F[..., c], 11) for c in range(3)], -1)
    pt = maximum_filter(((F[..., 0] - md[..., 0]) > .06) & (F[..., 0] > F[..., 2] * 1.5), 5)
    pt[int(.70 * H):] = False
    pt[:int(.40 * H)] = False
    F = np.where(pt[..., None], md, F)
    chaud = np.clip((F[..., 0] - F[..., 2]) / np.maximum(F[..., 0], 1e-4), 0, 1)[..., None]
    os.makedirs(os.path.join(D, 'f'), exist_ok=True)
    r = np.random.default_rng(8)
    E = [(r.uniform(-1, 1), r.random(), r.integers(1, 3), r.uniform(.5, 1), r.uniform(0, 6.28)) for _ in range(22)]
    Y_, X_ = np.mgrid[0:H, 0:L]
    x0, y0 = pied_du_feu()
    for i in range(debut, fin, pas):
        t = i / N
        b = np.asarray(Image.open(os.path.join(D, f'i-{i:03}.png')).convert('RGBA')) / 255.
        A = F * (1 + (vie(t) - 1) * 1.25 * chaud)
        A = A * (1 - b[..., 3:]) + lin(b[..., :3]) * b[..., 3:]
        for x, p, n, v, f in E:                                              # étincelles : elles montent, dérivent et meurent
            q = (t * n + p) % 1
            px, py = x0 + x * 16 + 46 * q * math.sin(3 * q + f) + 30 * q * x, y0 - 40 - 430 * v * q ** .9
            d = ((X_ - px) / 1.25) ** 2 + ((Y_ - py) / 1.7) ** 2
            A = A + (np.exp(-d) * 1.5 * (1 - q) ** 1.5 * min(1, q * 8))[..., None] * np.array([1, .42, .10])
        q = os.path.join(D, 'f', f'{i:03}.png')
        Image.fromarray((np.clip(srgb(np.clip(A, 0, 1)), 0, 1) * 255 + .5).astype(np.uint8)).save(q)
        finir(q, bloom=.42 * vie(t), seuil=.66).save(q)
    print('composé', N, flush=True)


def pied_du_feu():
    """Où est le feu dans l'image, en pixels."""
    f = os.path.join(D, 'feu.txt')
    return [float(q) for q in open(f).read().split()]


if __name__ == '__main__':
    a = sys.argv[1:]
    os.makedirs(D, exist_ok=True)
    t0 = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    if a[0] == 'essai':
        from commun_essai import planche
        o = Isaure()
        tr = cyl('tronc', (0, .04, .20), TRONC, 1.7, mat('tronc', (.12, .085, .06), .9), seg=40)
        tr.rotation_euler = (0, math.radians(90), 0)
        bpy.ops.mesh.primitive_plane_add(size=8)
        n = int(a[1]) if len(a) > 1 else 8
        planche(lambda i: o.poser(i / n), n, (.55, -3.6, 1.15), (.0, -.1, .62), 46, (380, 400), 'gj-isaure', colonnes=4)
    else:
        dict(fond=fond, images=images, compose=compose)[a[0]](*map(int, a[1:]))
        if a[0] == 'fond':
            import hameau
            from bpy_extras.object_utils import world_to_camera_view
            sc = bpy.context.scene
            q = world_to_camera_view(sc, sc.camera, Vector((*FEU, hameau.h(*FEU) + .1)))
            open(os.path.join(D, 'feu.txt'), 'w').write(f'{q.x * L} {(1 - q.y) * H}')
    print(a[0], round(time.time() - t0, 1), 's', flush=True)
