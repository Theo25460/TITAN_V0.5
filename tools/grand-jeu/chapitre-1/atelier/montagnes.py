"""Les montagnes autour du lac et la Cime, vues du ponton : le relief creusé par l'eau (relief.py), de la roche, de la neige, de vrais sapins, éclairés par Cycles.
usage : montagnes.py secteur <k> <passes> <finesse>     un douzième du tour, écrit $JEU_TRAVAIL/tour-<k>.npy
        montagnes.py coudre                             recoud le tour : montagnes-1.png (lune | présence et brume), montagnes-2.png (aube | ciel), donnees/cime.json
L'image est serrée vers la Cime : voir plan() ; la même formule est dans CIEL (jeu/lieu.mjs)."""
import json, math, os, sys, time
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates
ICI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, ICI)
from outils import _h, rampe
from relief import CIME, DEMI, T, bruit, fbm, lac
D = os.path.join(ICI, '..', 'donnees'); NS = 12; K = 1.4; AZ = math.atan2(CIME[1], CIME[0]); BAS, HAUT = math.radians(-1.5), math.radians(31.4)
LARG, HAUTEUR = 4096, 1024


def plan(a):
    """angle autour de l'œil (0 vers la Cime) -> place dans l'image, 0 à 1"""
    s = a / math.pi; return .5 + .5 * (1 + K) * s / (1 + K * np.abs(s))


def retour(u):
    w = 2 * u - 1; return math.pi * w / (1 + K - K * np.abs(w))


def terrain(x, z, R):
    d = np.load(os.path.join(T, 'relief.npz')); h, A = d['h'], d['a']; n = h.shape[0]; q = lac(x, z); t = np.maximum(-q, 0)
    e = 230 * rampe(t, 40, 700); wx, wz = x + e * (fbm(x / 900 + 4, z / 900, 3, 71) - .5) * 2, z + e * (fbm(x / 900, z / 900 + 9, 3, 72) - .5) * 2      # l'eau a dessiné des lignes droites : on les tord
    c = [(wz + DEMI) / (2 * DEMI) * (n - 1), (wx + DEMI) / (2 * DEMI) * (n - 1)]
    y = map_coordinates(h, c, order=3, mode='nearest', prefilter=True); dr = map_coordinates(A, c, order=1, mode='nearest')
    # l'eau seule donne des plis réguliers, comme un tissu : la vraie roche a des faces lisses, des bancs couchés, des vires et des éboulis
    pic = rampe(y, 420, 900); lisse = map_coordinates(gaussian_filter(h, 5.0), c, order=1, mode='nearest'); large = map_coordinates(gaussian_filter(h, 1.8), c, order=1, mode='nearest'); n0 = int(np.argmax(h)); gr = np.linspace(-DEMI, DEMI, n); ds = np.hypot(x - gr[n0 % n], z - gr[n0 // n]); som = rampe(ds, 150, 760)
    # le haut de la Cime : on garde le profil de la pointe, on efface les cannelures que l'eau y a creusées tout autour, et de grands pans rompus les remplacent
    gx_, gz_ = np.meshgrid(gr, gr); dg = np.hypot(gx_ - gr[n0 % n], gz_ - gr[n0 // n]); cr = np.minimum((dg / 24).astype(int), 90); moy = np.bincount(cr.ravel(), h.ravel(), 91) / np.maximum(np.bincount(cr.ravel(), minlength=91), 1); prof = np.interp(dg, (np.arange(91) + .5) * 24, moy); pointe = map_coordinates((np.interp(dg, (np.arange(91) + .5) * 24, gaussian_filter(moy, 1.6, mode='nearest')) + gaussian_filter(h - prof, 8.5)).astype(np.float32), c, order=1, mode='nearest')
    hs = rampe(ds, 1150, 520) * pic; y = y + (pointe - y) * hs * .86; som = np.maximum(som, .62)
    X_, Z_ = x - gr[n0 % n], z - gr[n0 // n]; an = np.arctan2(Z_, X_) - math.atan2(-gr[n0 // n], -gr[n0 % n]) + .55 * (fbm(x / 420 + 7, z / 420, 3, 161) - .5) + .30 * (fbm(ds / 170, y / 230, 3, 163) - .5); an = np.angle(np.exp(1j * an))
    for a0_, l0, a1_, d0, d1 in ((-1.22, .36, 300, 60, 1000), (-.50, .27, 330, 20, 640), (.02, .20, 170, 180, 760), (.42, .30, 340, 70, 900), (1.12, .38, 310, 30, 1000), (2.3, .6, 260, 60, 900), (-2.4, .6, 260, 60, 900)):      # de vraies arêtes, sept, d'angles et de hauteurs inégaux ; entre elles, des couloirs
        y = y + a1_ * np.maximum(0, 1 - np.abs(an - a0_) / l0) * rampe(ds, d0, d0 + 240) * rampe(ds, d1 + 260, d1 - 200) * pic
    y = y - 75 * rampe(np.abs(an + .16 + .10 * np.sin(ds / 90)), .11, .02) * rampe(ds, 120, 320) * rampe(ds, 900, 620) * pic - 60 * rampe(np.abs(an - .72 + .08 * np.sin(ds / 70 + 1)), .09, .02) * rampe(ds, 160, 330) * rampe(ds, 1000, 700) * pic
    y = y + 210 * (fbm(x / 170 + y / 420, z / 170 - y / 380, 4, 167) - .5) * hs * rampe(ds, 40, 200)
    arete = lambda u, v, o, g: 1 - np.abs(2 * fbm(u, v, o, g) - 1) * 2.4
    face = rampe(fbm(x / 480 + 2, z / 480 + y / 1100, 3, 131), .47, .56); y = y + (large - y) * pic * .55 * som; y = y + (lisse + 40 * (fbm(x / 130 + y / 260, z / 130, 4, 135) - .5) - y) * pic * face * .85 * som
    y = y + pic * som * (105 * (arete(x / 760 + y / 1500, z / 760 - y / 1900, 4, 137) - .1) + 46 * (arete(x / 210 - y / 420, z / 210 + y / 380, 3, 139) - .1))      # des contreforts en travers des plis
    b0 = y + .62 * x + .25 * z + 420 * (fbm(x / 1300 + 5, z / 1300, 3, 141) - .5); t0 = b0 / 205; t0 = t0 + 1.1 * (bruit(t0 * .61, 0 * t0 + .5, 143) - .5); f0 = t0 - np.floor(t0); g0 = np.where(f0 < .62, f0 * 1.40, .868 + (f0 - .62) * .3474)
    y = y + 205 * (g0 - f0) * pic * som * .85 * rampe(fbm(x / 520, z / 520 + y / 1500, 3, 147), .46, .60)                                                       # des bancs couchés, rompus, jamais d'un bout à l'autre
    y = y + 230 * np.exp(-ds / 190) + 90 * np.exp(-ds / 620)                                                                                                    # la pointe domine
    y = np.maximum(y, 0) * rampe(t, 0, 160) + 5 * rampe(t, 0, 40) + np.minimum(t, 400) * .05
    bord = rampe(np.maximum(np.abs(x), np.abs(z)), DEMI, DEMI - 1500); y = y * bord
    aa = np.abs(np.angle(np.exp(1j * (np.arctan2(z, x) - AZ)))); y = y * (1 - .60 * rampe(aa, .80, 1.6)); f = rampe(aa, .6, .9); y = y * (1 - f * rampe(R, 3600, 6400)); y = y * (1 - f) + f * R * .40 * np.tanh(y / (R * .40))      # dans le dos, des montagnes basses : rien n'écrase le village
    return y, q, dr


def pente(y, R, az):
    gr = np.gradient(y, axis=0) / np.gradient(R, axis=0); ga = np.gradient(y, axis=1) / (R * (az[1] - az[0])); return np.hypot(gr, ga)


def roche(x, z, y, p, R, mini):
    """Le grain de la roche : bancs inclinés, fissures, blocs. Rien de plus fin que ce que l'œil sépare."""
    f = rampe(p, .45, 1.0); s = 0.
    for k, (lam, amp) in enumerate(((150, 9), (74, 4.6), (36, 2.5), (18, 1.3), (9, .65), (4.5, .3))):
        v = rampe(lam, mini * 2.0, mini * 4.0)                                             # mini : la maille, par endroit
        if np.max(v) <= 0: break
        n = bruit(x / lam + y / lam * .7, z / lam + y / lam * .7, 200 + k); s = s + v * amp * (1 - np.abs(2 * n - 1) * 1.6)
    ban = (y + .30 * x + .16 * z + 30 * bruit(x / 200, z / 200, 91)) / 46; ban = ban - np.floor(ban); s = s + 3.2 * (rampe(ban, 0, .75) - rampe(ban, .80, 1)) * rampe(mini, 24, 10)
    return s * f


def main_secteur(k, spp, fin):
    import bpy
    from mathutils import Vector
    t0 = time.time(); rng = np.random.default_rng(k + 11)
    u0, u1 = k / NS, (k + 1) / NS; a0, a1 = float(retour(np.array(u0))), float(retour(np.array(u1))); marge = (a1 - a0) * .04
    pas = (a1 - a0) / (LARG / NS) / fin; na = int((a1 - a0 + 2 * marge) / pas); az = np.linspace(a0 - marge, a1 + marge, na)
    ra = max(1.4 * pas, .0009); nr = int(math.log(12500 / 130) / ra); rr = np.geomspace(130, 12500, nr)
    A, R = np.meshgrid(az, rr); x, z = R * np.cos(A + AZ), R * np.sin(A + AZ)
    y, q, dr = terrain(x, z, R); p = pente(y, R, az); mini = np.maximum(R * ra, 3); y0 = y; y = y + roche(x, z, y, p, R, mini) * rampe(-q, 20, 200); p2 = pente(y, R, az)
    n1, n2 = fbm(x / 520, z / 520, 3, 41), fbm(x / 70, z / 70, 3, 43)
    pf = gaussian_filter(p, (14, 10))
    foret = rampe(-q, 6, 26) * rampe(y0 + 420 * (n1 - .5) + 160 * (n2 - .5), 900, 640) * rampe(pf - .7 * rampe(y0, 420, 160), 1.35, .95) * rampe(n1 + .35 * n2, .30, .44)
    foret *= 1 - .9 * rampe(dr, 10.4, 11.6) * rampe(y0, 90, 260)                              # les couloirs d'avalanche restent nus
    neige = rampe(y + 520 * (n1 - .5) + 260 * (n2 - .5) - 150 * rampe(dr, 9.5, 12), 860, 1180) * rampe(p2, 1.75, 1.0); neige = np.maximum(neige, rampe(y0 + 300 * (n2 - .5), 1150, 1550) * rampe(p, 3.1, 2.0) * rampe(p2, 3.6, 1.9))
    neige = np.maximum(neige, .9 * rampe(dr, 10.2, 11.4) * rampe(y0, 620, 900) * rampe(p2, 1.6, 1.0))   # des névés dans les ravins
    alb = .085 + .10 * bruit(x / 38 + y / 20, z / 38, 51) + .05 * bruit((y + .3 * x + .16 * z) / 23, x / 700, 52)
    couche = np.floor((y0 + .62 * x + .25 * z + 420 * (fbm(x / 1300 + 5, z / 1300, 3, 141) - .5) + 60 * (n2 - .5)) / 88).astype(np.int64); alb = alb * (.72 + .60 * _h(couche, 0 * couche + 3, 0 * couche, 151))   # chaque banc a sa pierre
    herbe = rampe(p, .95, .6) * rampe(y0, 1050, 700); alb = alb * (1 - herbe) + (.050 + .03 * n2) * herbe; alb = alb * (1 - foret * .8) + .022 * foret * .8; alb = alb * (1 - neige) + .80 * neige
    print(k, 'relief', na, nr, round(time.time() - t0, 1), flush=True)
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene
    def nappe(nom, x, y, z, alb):
        h_, l_ = x.shape; V = np.stack([x, -z, y], -1).reshape(-1, 3).astype(np.float32); i = (np.arange(h_ - 1)[:, None] * l_ + np.arange(l_ - 1)[None]).ravel(); F = np.stack([i, i + l_, i + l_ + 1, i + 1], 1).astype(np.int32)
        me = bpy.data.meshes.new(nom); me.vertices.add(len(V)); me.vertices.foreach_set('co', V.ravel()); me.loops.add(F.size); me.loops.foreach_set('vertex_index', F.ravel()); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(0, F.size, 4, dtype=np.int32)); me.update(calc_edges=True)
        at = me.attributes.new('alb', 'FLOAT', 'POINT'); at.data.foreach_set('value', alb.astype(np.float32).ravel()); o = bpy.data.objects.new(nom, me); s.collection.objects.link(o); me.materials.append(mt); return o
    mt = bpy.data.materials.new('m'); mt.use_nodes = True; N, L = mt.node_tree.nodes, mt.node_tree.links; N.clear(); a_, b_, o_ = N.new('ShaderNodeAttribute'), N.new('ShaderNodeBsdfDiffuse'), N.new('ShaderNodeOutputMaterial'); a_.attribute_name = 'alb'; L.new(a_.outputs['Fac'], b_.inputs[0]); L.new(b_.outputs[0], o_.inputs[0])
    nappe('devant', x, y, z, alb)
    # tout le reste du tour, grossier : il porte les ombres
    g = np.linspace(a1 + marge, a0 - marge + 2 * math.pi, 900); G, Q = np.meshgrid(g, np.geomspace(130, 12500, 420)); gx, gz = Q * np.cos(G + AZ), Q * np.sin(G + AZ); gy, _, _ = terrain(gx, gz, Q); nappe('autour', gx, gy, gz, np.full(gx.shape, .12))
    # les sapins : de vrais arbres, posés un par un jusqu'à trois kilomètres
    mb = bpy.data.materials.new('sapin'); mb.use_nodes = True; mb.node_tree.nodes.clear(); d_, o2 = mb.node_tree.nodes.new('ShaderNodeBsdfDiffuse'), mb.node_tree.nodes.new('ShaderNodeOutputMaterial'); d_.inputs[0].default_value = (.030,) * 3 + (1,); mb.node_tree.links.new(d_.outputs[0], o2.inputs[0]); col = bpy.data.collections.new('sapins')
    for e in range(5):
        r = np.random.default_rng(e); V, F = [], []
        for et in range(11):
            v = et / 11; h0 = .10 + .86 * v; ray = (.205 - .03 * (e % 3)) * (1 - v) ** .85 + .012; nb = 9
            for b in range(nb):
                a = (b + r.random()) / nb * 6.283; l = ray * (.65 + .55 * r.random()); w = .30; i = len(V); ca, sa = math.cos(a), math.sin(a)
                V += [(0, 0, h0 + .055), (ca * l - sa * l * w, sa * l + ca * l * w, h0 - .045 * r.random() - .02), (ca * l * 1.12, sa * l * 1.12, h0 - .055), (ca * l + sa * l * w, sa * l - ca * l * w, h0 - .045 * r.random() - .02)]; F += [(i, i + 1, i + 2), (i, i + 2, i + 3)]
        i = len(V); V += [(-.012, 0, 0), (.012, 0, 0), (0, 0, 1.0), (0, -.012, 0), (0, .012, 0)]; F += [(i, i + 1, i + 2), (i + 3, i + 4, i + 2)]
        m = bpy.data.meshes.new('s%d' % e); m.from_pydata(V, [], F); m.materials.append(mb); col.objects.link(bpy.data.objects.new('s%d' % e, m))
    loin = 4200.; surf = (a1 - a0 + 2 * marge) * (loin ** 2 - 130 ** 2) / 2; nb = int(surf / 34); ar = rng.uniform(az[0], az[-1], nb); rrr = np.sqrt(rng.uniform(130 ** 2, loin ** 2, nb))
    ci = [np.log(rrr / 130) / math.log(12500 / 130) * (nr - 1), (ar - az[0]) / (az[-1] - az[0]) * (na - 1)]; f = map_coordinates(foret, ci, order=1); yy = map_coordinates(y, ci, order=1); ok = rng.random(nb) < f * 1.05; ar, rrr, yy, f = ar[ok], rrr[ok], yy[ok], f[ok]
    P = np.stack([rrr * np.cos(ar + AZ), -rrr * np.sin(ar + AZ), yy - .4], 1).astype(np.float32); me = bpy.data.meshes.new('pts'); me.vertices.add(len(P)); me.vertices.foreach_set('co', P.ravel())
    t_ = (8 + 13 * rng.random(len(P)) ** 1.3) * (.55 + .45 * np.clip(f, 0, 1)) * rampe(yy, 900, 420).clip(.45, 1); at = me.attributes.new('taille', 'FLOAT', 'POINT'); at.data.foreach_set('value', t_.astype(np.float32)); at = me.attributes.new('tour', 'FLOAT', 'POINT'); at.data.foreach_set('value', (rng.random(len(P)) * 6.283).astype(np.float32))
    o = bpy.data.objects.new('foret', me); s.collection.objects.link(o); ng = bpy.data.node_groups.new('g', 'GeometryNodeTree'); ng.interface.new_socket('Geometry', in_out='INPUT', socket_type='NodeSocketGeometry'); ng.interface.new_socket('Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry'); N, L = ng.nodes, ng.links
    i_, o3, ins, ci_, t1, t2, cb, m2p = N.new('NodeGroupInput'), N.new('NodeGroupOutput'), N.new('GeometryNodeInstanceOnPoints'), N.new('GeometryNodeCollectionInfo'), N.new('GeometryNodeInputNamedAttribute'), N.new('GeometryNodeInputNamedAttribute'), N.new('ShaderNodeCombineXYZ'), N.new('GeometryNodeMeshToPoints')
    ci_.inputs['Collection'].default_value = col; ci_.inputs['Separate Children'].default_value = True; ci_.inputs['Reset Children'].default_value = True; ins.inputs['Pick Instance'].default_value = True
    t1.data_type = t2.data_type = 'FLOAT'; t1.inputs['Name'].default_value = 'taille'; t2.inputs['Name'].default_value = 'tour'; L.new(i_.outputs[0], m2p.inputs['Mesh']); L.new(m2p.outputs[0], ins.inputs['Points']); L.new(ci_.outputs[0], ins.inputs['Instance']); L.new(t1.outputs['Attribute'], ins.inputs['Scale']); L.new(t2.outputs['Attribute'], cb.inputs['Z']); L.new(cb.outputs[0], ins.inputs['Rotation']); L.new(ins.outputs[0], o3.inputs[0]); mo = o.modifiers.new('g', 'NODES'); mo.node_group = ng
    J = lambda x, y, z: Vector((x, -z, y))
    for nom, c, d, an in (('lune', (1, 0, 0), (-.84, .47, -.10), .01), ('aube', (0, 0, 1), (.86, .27, -.12), .02)):
        l = bpy.data.lights.new(nom, 'SUN'); l.color = c; l.energy = math.pi; l.angle = an; q_ = bpy.data.objects.new(nom, l); s.collection.objects.link(q_); q_.rotation_euler = (-J(*d)).to_track_quat('-Z', 'Y').to_euler()
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0, 1, 0, 1)
    s.render.engine = 'CYCLES'; s.cycles.samples = spp; s.cycles.use_denoising = False; s.cycles.max_bounces = 2; s.render.threads_mode = 'FIXED'; s.render.threads = int(os.environ.get('FILS', '1')); s.render.film_transparent = True; s.cycles.pixel_filter_type = 'BLACKMAN_HARRIS'; s.cycles.filter_width = 1.3
    s.view_layers[0].use_pass_z = True
    c = bpy.data.cameras.new('c'); cam = bpy.data.objects.new('c', c); s.collection.objects.link(cam); s.camera = cam; cam.location = (0, 0, 3.); c.type = 'PANO'; c.clip_end = 40000; c.clip_start = 1; c.panorama_type = 'EQUIRECTANGULAR'
    mi = (a0 + a1) / 2; cam.rotation_euler = (math.pi / 2, 0, -(mi + AZ) - math.pi / 2); de = (a1 - a0) / 2; c.latitude_min, c.latitude_max, c.longitude_min, c.longitude_max = BAS, HAUT, -de, de
    W, H = int(LARG / NS * 1.0), int(HAUTEUR); s.render.resolution_x, s.render.resolution_y = W, H
    import tempfile
    dd = os.path.join(T, 'tour-%d.exr' % k); im_ = s.render.image_settings; im_.file_format = 'OPEN_EXR'; im_.color_mode = 'RGBA'; im_.color_depth = '16'; s.render.filepath = dd; bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(dd); im.colorspace_settings.name = 'Non-Color'; p_ = np.empty(W * H * 4, np.float32); im.pixels.foreach_get(p_); p_ = p_.reshape(H, W, 4)
    # la distance, pour la brume : le premier relief rencontré par chaque rayon, lu sur le même terrain
    el = BAS + (np.arange(H) + .5) / H * (HAUT - BAS); col_ = np.round(np.linspace(marge / pas, na - 1 - marge / pas, W)).astype(int); E = np.maximum.accumulate(np.arctan2(y[:, col_] + 9 * foret[:, col_] - 3, R[:, col_]), 0)
    di = np.stack([rr[np.minimum(np.searchsorted(E[:, j], el), nr - 1)] for j in range(W)], 1); np.save(os.path.join(T, 'tour-%d.npy' % k), np.dstack([p_, di]).astype(np.float32)); print(k, 'sapins', len(P), 'fini', round(time.time() - t0, 1), flush=True)


def coudre():
    from PIL import Image
    from scipy.ndimage import distance_transform_edt
    p = np.concatenate([np.load(os.path.join(T, 'tour-%d.npy' % k)) for k in range(NS)], 1); H, W, _ = p.shape
    for i in range(1, H): m = p[i, :, 4] > 12300; p[i, m, 4] = p[i - 1, m, 4]              # la pointe d'un sapin est aussi loin que la crête où il pousse
    V2 = 1 - (np.arange(HAUTEUR) + .5) / HAUTEUR; li = (np.arcsin(np.clip(V2 * .54 - .02, -1, 1)) - BAS) / (HAUT - BAS) * H - .5
    # dans un douzième, l'angle avance d'un pas égal ; dans l'image, il se serre vers la Cime
    u = (np.arange(LARG) + .5) / LARG; k = np.minimum((u * NS).astype(int), NS - 1); a = retour(u); b0, b1 = retour(k / NS), retour((k + 1) / NS); co = (k + (a - b0) / (b1 - b0)) * (W / NS) - .5
    LI, CO = np.meshgrid(li, co, indexing='ij'); q = np.stack([map_coordinates(p[..., i], [LI, CO], order=1, mode='grid-wrap') for i in range(5)], -1)
    al = np.clip(q[..., 3], 0, 1); pl = q[..., :3] / np.maximum(al[..., None], .05); ix = distance_transform_edt(al < .5, return_distances=False, return_indices=True); pl = pl[ix[0], ix[1]]; di = q[..., 4][ix[0], ix[1]]
    e = np.sqrt(np.clip(pl, 0, 1)); r8 = lambda a: (np.clip(a, 0, 1) * 255 + .5).astype(np.uint8); br = 1 - np.exp(-np.maximum(di - 250, 0) / 8000); pres = al * (1 - .72 * br)
    Image.fromarray(np.dstack([r8(e[..., 0])] * 3 + [r8(pres)])).save(os.path.join(T, 'montagnes-1.png')); Image.fromarray(np.dstack([r8(e[..., 2])] * 3 + [r8(e[..., 1])])).save(os.path.join(T, 'montagnes-2.png'))
    # le sentier des lanternes : il suit la pente, de la rive au sommet
    haut = np.array([np.argmax(al[:, i] > .5) for i in range(LARG)]); c = LARG // 2; som = int(np.argmin(haut[c - 260:c + 260])) + c - 260; ys = haut[som]; pts = []
    g = np.random.default_rng(8); B = [(24, 1.0), (-34, .86), (30, .74), (-16, .64), (34, .52), (-20, .41), (15, .31), (-13, .21), (7, .11), (0, 0.)]; pas_ = np.cumsum(.45 + g.random(36) ** 1.6 * 1.3); pas_ = (pas_ - pas_[0]) / (pas_[-1] - pas_[0])      # des lacets inégaux, des écarts inégaux
    for i in range(36):
        k_ = float(pas_[i]) * (len(B) - 1); j_ = min(int(k_), len(B) - 2); f_ = k_ - j_; (x0_, y0_), (x1_, y1_) = B[j_], B[j_ + 1]; yy = ys + 3 + (y0_ + (y1_ - y0_) * f_ ** 1.25) * (HAUTEUR * .90 - ys); xx = som + x0_ + (x1_ - x0_) * f_ + g.normal() * .8; xx = xx if haut[int(xx)] < yy else som; t = float(retour(np.array(xx / LARG))) + AZ; dy = (1 - yy / HAUTEUR) * .54 - .02; c_ = math.sqrt(1 - dy * dy); pts.append([round(math.cos(t) * c_, 5), round(dy + .001, 5), round(math.sin(t) * c_, 5)])
    json.dump(pts, open(os.path.join(D, 'cime.json'), 'w')); br = br[..., None]; ok = al[..., None]
    n = (pl[..., 0:1] * [.5, .68, 1.] * .9 + pl[..., 1:2] * [.10, .16, .30]) * (1 - br) + np.array([.05, .085, .15]) * br; n = n * ok + np.array([.02, .04, .09]) * (1 - ok); j = (pl[..., 2:3] * [1.5, .95, .6] + pl[..., 1:2] * [.22, .26, .36]) * (1 - br) + np.array([.42, .36, .36]) * br; j = j * ok + np.array([.62, .50, .46]) * (1 - ok)
    Image.fromarray(np.concatenate([r8(np.clip(n, 0, 1) ** .45), r8(np.clip(j, 0, 1) ** .45)])).save(os.path.join(T, 'montagnes-vue.png')); print("recousu")


if __name__ == '__main__':
    if sys.argv[1] == 'coudre': coudre()
    else: main_secteur(int(sys.argv[2]), int(sys.argv[3]), float(sys.argv[4]))
