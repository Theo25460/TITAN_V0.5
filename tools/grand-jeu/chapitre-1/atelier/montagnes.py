"""Les montagnes autour du lac et la Cime : un relief calculé (bruit érodé), éclairé par Cycles, rendu en panorama.
usage : montagnes.py [largeur] [passes]     écrit $JEU_TRAVAIL/montagnes-1.png (lune | présence) et montagnes-2.png (aube | ciel), et donnees/cime.json (le sentier des lanternes)
"""
import json, math, os, sys, time
import numpy as np
ICI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, ICI)
from outils import _h, rampe
T = os.environ.get('JEU_TRAVAIL', '/tmp/jeu'); D = os.path.join(ICI, '..', 'donnees')
LARG = int(sys.argv[1]) if len(sys.argv) > 1 else 4096
SPP = int(sys.argv[2]) if len(sys.argv) > 2 else 24
NA, NR = LARG, LARG // 6
CIME = (900., 5600.)                                                              # x, z du sommet, en mètres


def bd(x, z, s):
    """Bruit de valeur et ses deux pentes."""
    i, j = np.floor(x).astype(np.int64), np.floor(z).astype(np.int64)
    fx, fz = x - i, z - j
    u, v = fx ** 3 * (fx * (fx * 6 - 15) + 10), fz ** 3 * (fz * (fz * 6 - 15) + 10)
    du, dv = 30 * fx * fx * (fx * (fx - 2) + 1), 30 * fz * fz * (fz * (fz - 2) + 1)
    a, b, c, d = (_h(i + p, j + q, 0 * i, s) for p, q in ((0, 0), (1, 0), (0, 1), (1, 1)))
    k1, k2, k3 = b - a, c - a, a - b - c + d
    return a + k1 * u + k2 * v + k3 * u * v, du * (k1 + k3 * v), dv * (k2 + k3 * u)


def erode(x, z, o, s, crete=False):
    """Une montagne usée : là où c'est déjà raide, le détail fin s'efface ; les crêtes restent vives."""
    r, a, dx, dz = 0., 1., 0., 0.
    for k in range(o):
        n, px, pz = bd(x, z, s + k * 13)
        if crete:
            m = np.abs(n * 2 - 1); g = -np.sign(n * 2 - 1) * 2; n = 1 - m; px, pz = px * g, pz * g
        dx, dz = dx + px * (.55 if crete else 1), dz + pz * (.55 if crete else 1)
        r = r + a * n / (1 + dx * dx + dz * dz)
        a *= .49
        x, z = 1.62 * x - 1.18 * z + 3.1, 1.18 * x + 1.62 * z - 7.7
    return r


def lac(x, z):
    """Distance signée grossière à la rive (>0 dans l'eau) : un bras de lac vers la Cime."""
    ax = CIME[0] / CIME[1] * z + 170 * np.sin(z / 760.)
    w = 300 + 330 * rampe(z, 60, 800) - 1300 * rampe(z, 1500, 3400)
    d = w - np.abs(x - ax) + 60 * np.sin(z / 170.) + 34 * np.sin(z / 61. + x / 90.) + 90 * (bd(x / 210, z / 210, 33)[0] - .5)
    return np.minimum(d, z + 60)


def relief(x, z):
    r = np.hypot(x, z)
    q = lac(x, z)
    t = np.maximum(-q, 0)
    e = erode(x / 1500 + 5.3, z / 1500 + 1.7, 10, 3)
    c = erode(x / 1250 + 9.1, z / 1250 - 4.2, 10, 91, True)
    da = np.angle(np.exp(1j * (np.arctan2(z, x) - math.atan2(CIME[1], CIME[0]))))
    amp = np.minimum(r, 5200) * .235 * (1 - .72 * np.exp(-(da / .20) ** 2) * (1 - rampe(r, 3600, 4600))) * (.72 + .5 * bd(np.cos(np.arctan2(z, x)) * 2.2 + 7, np.sin(np.arctan2(z, x)) * 2.2, 29)[0])
    monte = rampe(t, 0, 1500)
    y = 16 * rampe(t, 0, 60) + np.minimum(t, 700) * .10 + monte * amp * (.38 * e + 1.02 * c ** 1.3)
    # la Cime : une pyramide à quatre arêtes, plus haute que tout, une épaule à droite
    X, Z = x - CIME[0], z - CIME[1]
    a = np.arctan2(Z, X)
    R = np.hypot(X, Z)
    ar = 1 + .27 * np.cos(4 * (a + .45 + .22 * np.sin(R / 520))) + .09 * np.sin(7 * a + 2) + .06 * np.sin(13 * a + R / 200)
    k = R / ar
    p = 2950 * (.50 * np.clip(1 - k / 1050, 0, 1) + .50 * np.exp(-k / 1500))
    X2, Z2 = X + 760, Z + 260
    k2 = np.hypot(X2, Z2) / (1 + .25 * np.cos(3 * np.arctan2(Z2, X2) + 1))
    p = np.maximum(p, 1600 * (.5 * np.clip(1 - k2 / 700, 0, 1) + .5 * np.exp(-k2 / 1300)))
    w = rampe(R, 3300, 1700)
    f = (420 * (c - .55) + 170 * (e - .4)) * rampe(k, 30, 600)
    y = y * (1 - w) + w * np.maximum(p + f, 0) * rampe(t, -100, 700)
    y = np.where(q > 0, -8, y)
    return y, q


def sapins(x, z, y, q, pente):
    """Des sapins : un cône par case, sur les pentes basses et le bord du lac."""
    P = 7.5
    i, j = np.floor(x / P).astype(np.int64), np.floor(z / P).astype(np.int64)
    h = np.zeros(x.shape)
    for a in (-1, 0, 1):
        for b in (-1, 0, 1):
            u, v, s = _h(i + a, j + b, 0 * i, 5), _h(i + a, j + b, 0 * i, 6), _h(i + a, j + b, 0 * i, 7)
            d = np.hypot(x - (i + a + u) * P, z - (j + b + v) * P)
            h = np.maximum(h, (9 + 11 * s) * np.clip(1 - d / (2.0 + 1.6 * s), 0, 1))
    n = bd(x / 160, z / 160, 77)[0]
    m = rampe(-q, 4, 22) * (1 - rampe(y + 260 * n, 480, 660)) * (1 - rampe(pente, .85, 1.25)) * rampe(n, .22, .40)
    return h * m, m


def main():
    import bpy
    from mathutils import Vector
    t0 = time.time()
    az = np.linspace(0, 2 * math.pi, NA + 1)
    rr = np.geomspace(140, 15000, NR)
    A, R = np.meshgrid(az, rr)
    x, z = R * np.cos(A), R * np.sin(A)
    y, q = relief(x, z)
    gy = np.hypot(np.gradient(y, axis=0) / np.gradient(R, axis=0), np.gradient(y, axis=1) / (R * (az[1] - az[0])))
    h, m = sapins(x, z, y, q, gy)
    neige = rampe(y * (1 + .25 * rampe(R, 3500, 2000)) + 330 * bd(x / 420, z / 420, 41)[0] + 140 * bd(x / 60, z / 60, 43)[0], 880, 1180) * (1 - rampe(gy, .80, 1.5) * .92)
    roc = .15 + .13 * bd(x / 55, y / 16, 51)[0] * bd(x / 300, z / 300, 52)[0] * 2
    alb = roc * (1 - m) + .030 * m
    herbe = (1 - m) * (1 - rampe(y, 500, 900)) * (1 - rampe(gy, .5, .9))
    alb = alb * (1 - herbe) + .085 * herbe
    alb = alb * (1 - neige) + .82 * neige
    y = y + h
    print('relief', round(time.time() - t0, 1), 's ; sommet', y.max().round(), flush=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    V = np.stack([x, -z, y], -1).reshape(-1, 3).astype(np.float32)
    n1 = NA + 1
    k = (np.arange(NR - 1)[:, None] * n1 + np.arange(NA)[None]).ravel()
    F = np.stack([k, k + n1, k + n1 + 1, k + 1], 1).astype(np.int32)
    me = bpy.data.meshes.new('m')
    me.vertices.add(len(V)); me.vertices.foreach_set('co', V.ravel())
    me.loops.add(F.size); me.loops.foreach_set('vertex_index', F.ravel())
    me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(0, F.size, 4, dtype=np.int32))
    me.update(calc_edges=True)
    at = me.attributes.new('alb', 'FLOAT', 'POINT'); at.data.foreach_set('value', alb.astype(np.float32).ravel())
    o = bpy.data.objects.new('m', me); s.collection.objects.link(o)
    mt = bpy.data.materials.new('m'); mt.use_nodes = True; N, K = mt.node_tree.nodes, mt.node_tree.links; N.clear()
    a_, b_, o_ = N.new('ShaderNodeAttribute'), N.new('ShaderNodeBsdfDiffuse'), N.new('ShaderNodeOutputMaterial'); a_.attribute_name = 'alb'
    K.new(a_.outputs['Fac'], b_.inputs[0]); K.new(b_.outputs[0], o_.inputs[0]); me.materials.append(mt)
    J = lambda x, y, z: Vector((x, -z, y))
    import cuire_const as C
    for nom, c, d, an in (('lune', (1, 0, 0), C.LUNE, .01), ('aube', (0, 0, 1), C.SOLEIL, .02)):
        l = bpy.data.lights.new(nom, 'SUN'); l.color = c; l.energy = math.pi; l.angle = an; q_ = bpy.data.objects.new(nom, l); s.collection.objects.link(q_); q_.rotation_euler = (-J(*d)).to_track_quat('-Z', 'Y').to_euler()
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0, 1, 0, 1)
    s.render.engine = 'CYCLES'; s.cycles.samples = SPP; s.cycles.use_denoising = False; s.cycles.max_bounces = 2; s.render.threads_mode = 'FIXED'; s.render.threads = 3
    s.render.film_transparent = True
    c = bpy.data.cameras.new('c'); cam = bpy.data.objects.new('c', c); s.collection.objects.link(cam); s.camera = cam; cam.location = (0, 0, 3.); cam.rotation_euler = (math.pi / 2, 0, 0)
    c.type = 'PANO'; c.clip_end = 40000; c.clip_start = 1
    c.panorama_type = 'EQUIRECTANGULAR'
    BAS, HAUT = math.radians(-1.5), math.radians(31)
    c.latitude_min, c.latitude_max, c.longitude_min, c.longitude_max = BAS, HAUT, -math.pi, math.pi
    HA = 640 * LARG // 4096
    s.render.resolution_x, s.render.resolution_y = LARG, HA
    s.render.image_settings.file_format = 'OPEN_EXR'; s.render.image_settings.color_mode = 'RGBA'; s.render.image_settings.color_depth = '16'
    s.render.filepath = os.path.join(T, 'montagnes.exr'); bpy.ops.render.render(write_still=True)
    print('rendu', round(time.time() - t0, 1), flush=True)
    im = bpy.data.images.load(s.render.filepath); im.colorspace_settings.name = 'Non-Color'
    p = np.empty(LARG * HA * 4, np.float32); im.pixels.foreach_get(p); p = p.reshape(HA, LARG, 4)     # ligne 0 en bas
    # vers le repère du jeu : u = atan2(z,x)/2pi + .5 ; v = (sin(élévation) + .02) / .52, haut en premier
    from scipy.ndimage import map_coordinates
    H2 = 512 * LARG // 4096
    u = (np.arange(LARG) + .5) / LARG; th = (u - .5) * 2 * math.pi
    phi = np.arctan2(np.cos(th), -np.sin(th)); col = (phi / (2 * math.pi) + .5) * LARG - .5
    v = 1 - (np.arange(H2) + .5) / H2; el = np.arcsin(np.clip(v * .52 - .02, -1, 1)); li = (el - BAS) / (HAUT - BAS) * HA - .5
    LI, CO = np.meshgrid(li, col, indexing='ij')
    q = np.stack([map_coordinates(p[..., i], [LI, CO], order=1, mode='grid-wrap') for i in range(4)], -1)
    al = np.clip(q[..., 3], 0, 1); pl = q[..., :3] / np.maximum(al[..., None], .05)
    dessus = np.maximum.accumulate(al, 0)                                            # sous la première montagne, toujours de la montagne
    al_ = np.where(dessus > .98, 1, al)
    # la couleur s'étale sous le bord, pour que le ciel ne fasse pas de liseré
    from scipy.ndimage import distance_transform_edt
    ix = distance_transform_edt(al < .5, return_distances=False, return_indices=True); pl = pl[ix[0], ix[1]]
    al = al_
    e = np.sqrt(np.clip(pl, 0, 1))
    from PIL import Image
    r8 = lambda a: (np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)
    # l'eau du lac n'est pas une montagne : on la rend transparente
    Image.fromarray(np.dstack([r8(e[..., 0])] * 3 + [r8(al)])).save(os.path.join(T, 'montagnes-1.png'))
    Image.fromarray(np.dstack([r8(e[..., 2])] * 3 + [r8(e[..., 1])])).save(os.path.join(T, 'montagnes-2.png'))
    # le sentier des lanternes : de la rive au sommet, en lacets, sur la face que l'on voit
    ac = math.atan2(CIME[1], CIME[0]); cx = int((ac / (2 * math.pi) + .5) * LARG)
    haut = np.array([np.argmax(al[:, (cx + d) % LARG] > .5) for d in range(-LARG // 60, LARG // 60)]); som = int(np.argmin(haut)) - LARG // 60 + cx; ys = haut.min()
    pts = []
    for i in range(30):
        k = i / 29
        yy = ys + (1 - k) ** 1.1 * (H2 * .93 - ys); xx = som + math.sin(k * 11) * (1 - k) * LARG * .012 + (1 - k) * LARG * .010
        t_ = (xx / LARG - .5) * 2 * math.pi; dy = (1 - yy / H2) * .52 - .02; c_ = math.sqrt(1 - dy * dy)
        pts.append([round(math.cos(t_) * c_, 5), round(dy + .001, 5), round(math.sin(t_) * c_, 5)])
    json.dump(pts, open(os.path.join(D, 'cime.json'), 'w'))
    vue = np.clip(pl * np.array([1.0, 1, 1]), 0, 1); g = (pl[..., 0:1] * np.array([.5, .68, 1.]) * .8 + pl[..., 1:2] * np.array([.08, .13, .24])) ; g = np.where(al[..., None] > .5, g, np.array([.02, .04, .09]))
    a_ = (pl[..., 2:3] * np.array([1., .62, .38]) + pl[..., 1:2] * np.array([.22, .26, .36])); a_ = np.where(al[..., None] > .5, a_, np.array([.55, .45, .42]))
    Image.fromarray(np.concatenate([r8(np.clip(g, 0, 1) ** .45), r8(np.clip(a_, 0, 1) ** .45)])).save(os.path.join(T, 'montagnes-vue.png'))
    print('fini', round(time.time() - t0, 1), flush=True)


main()
