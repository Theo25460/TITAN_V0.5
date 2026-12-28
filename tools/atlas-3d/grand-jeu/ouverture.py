"""La première ouverture, en six images clés au format téléphone. Mêmes lieux que le jeu : le hameau de F24, Isaure et le Grand Héron.

usage : ouverture.py 1a 1b 2 3 4 5 6 [--essai] [--spp N] | effacer
1a et 1b sont le même cadre, habité puis en ruine ; `effacer` fait passer l'un dans l'autre.
Avant : `hameau.py fond matin nuit`, `grand-jeu/voyageurs.py porteur`, `grand-jeu/voyageurs.py isaure`.
"""
from decor import *
from scene import cam
import hameau
from hameau import h
from decors import sun

L, H = 780, 1688


def vue_du_pays(n):
    k = hameau.village(n, 'matin', vide=True)
    cam((3.2, 2.5, 12.8), (-.8, 34, 4.4), 27, (L, H))
    return dict(k, exposition=.55), dict(bloom=.3, seuil=.80)


def usure(fort=1.0):
    """Une cape qui a voyagé : la teinte passe sur les épaules et le long des plis, la poussière du chemin monte de l'ourlet."""
    for m in {q.material for o in bpy.data.objects if o.type == 'MESH' and o.name.startswith('cape') for q in o.material_slots if q.material and q.material.node_tree.nodes.get('couleur')}:
        N, L = m.node_tree.nodes, m.node_tree.links
        k = N['couleur']
        vers = [l.to_socket for l in k.outputs[0].links]
        tc, ma = N.new('ShaderNodeTexCoord'), N.new('ShaderNodeMapping')
        L.new(tc.outputs['Object'], ma.inputs[0])
        ma.inputs['Scale'].default_value = (6, 6, 1.3)                          # la trame s'use en longues traînées verticales
        c = np.array(k.outputs[0].default_value[:3])
        if c[0] > 2.5 * c[1]:                                                  # la cape d'Isaure est grenat, jamais vermillon
            c = c * np.array([.60, .72, .80])
            k.outputs[0].default_value = (*c, 1)
        teinte = k.outputs[0]
        for e, d, a, b, col, dose in ((1.0, 6, .42, .66, c * 1.35 + np.array([.016, .013, .010]), .75), (2.6, 8, .46, .70, c * .52, .70), (5.5, 9, .52, .72, c * .8 + np.array([.030, .024, .018]), .45)):
            n = N.new('ShaderNodeTexNoise')
            n.inputs['Scale'].default_value, n.inputs['Detail'].default_value, n.inputs['Roughness'].default_value = e, d, .62
            L.new(ma.outputs[0], n.inputs[0])
            r = N.new('ShaderNodeMapRange')
            r.inputs[1].default_value, r.inputs[2].default_value, r.inputs[4].default_value = a, b, dose * fort
            L.new(n.outputs[0], r.inputs[0])
            x = N.new('ShaderNodeMix')
            x.data_type = 'RGBA'
            L.new(r.outputs[0], x.inputs[0])
            L.new(teinte, x.inputs[6])
            x.inputs[7].default_value = (*np.minimum(col, 1), 1)
            teinte = x.outputs[2]
        for v in vers:
            L.new(teinte, v)


def sans_fleurs(zone):
    """Aucune fleur là où zone(X, Y) vaut 1 : au ras de l'image, une fleur sans tige semble flotter."""
    semer = hameau.semer

    def f(c, X, Y, Z, dens, *a, **k):
        if c.name.split('.')[0] in ('marguerites', 'boutons-d-or', 'bleuets', 'pavots'):
            g = 1 - np.clip(zone(X, Y), 0, 1)
            k['garde'] = g if k.get('garde') is None else k['garde'] * g
        return semer(c, X, Y, Z, dens, *a, **k)
    hameau.semer = f
    return semer


def ruine():
    from effaces import village
    from isaure import Isaure, BRAISE, TRONC
    import bois
    semer = sans_fleurs(lambda X, Y: Y < 15.5)
    k, _ = village(1, 'nuit')
    hameau.semer = semer
    # Isaure est assise au feu, de l'autre côté : on la devine, elle ne nous a pas encore vus
    fx, fy, r = -1.3, 24.0, math.radians(14)
    ix, iy = fx - (BRAISE[0] * math.cos(r) - BRAISE[1] * math.sin(r)), fy - (BRAISE[0] * math.sin(r) + BRAISE[1] * math.cos(r))
    o = Isaure((ix, iy, h(ix, iy)), 14)
    for q in bois.tronc(TRONC, 1.75):
        q.location, q.rotation_euler = (ix, iy + .04, h(ix, iy) + .17), (0, 0, r)
    o.poser(.06)
    feuilles = lambda q: q.name.startswith(('tilleul', 'lierre', 'ronce', 'feuill'))
    seulement(panneau((-7, 15, 15), (4, 37, 6), 2600, (.50, .70, 1), 5), feuilles)      # un peu de lune dans le grand tilleul
    x, y = .95, 16.4
    importer('porteur-tient', (x, y, h(x, y)), 176)
    lampe((x - .55, y + .35, h(x, y) + 1.05), 12, (1, .56, .24), .08)
    for i, (yy, ht, de, c) in enumerate(((46, 5.0, .85, (.090, .135, .175)), (33, 2.2, .65, (.075, .115, .150)), (22, 1.0, .45, (.060, .095, .128)))):
        nappe(0, yy, h(0, yy) - .2, ht, 60, c, de, .12 + .07 * i, 11 + i, (.32, .74))
    cam((.35, 9.4, h(.35, 9.4) + 1.9), (.15, 30, 3.3), 27, (L, H))
    return dict(k, exposition=1.45), dict(bloom=.5, seuil=.66)


def isaure_au_feu(t, de, vers, mm, puiss=1.0, feu=.55):
    import isaure as I
    from effaces import fleurs_closes
    with fleurs_closes():
        k, o, fl, la = I.lieu()
    o.poser(t)
    fl.garde = True
    fl.poser(feu)
    for q in la:
        q.data.energy *= puiss
    x, y = I.FEU
    z = h(x, y)
    if mm > 34:                                                              # de près, le cadre suit Isaure : le feu est un peu plus loin d'elle
        x, y = x + .146, y + .017
    cam((x + de[0], y + de[1], z + de[2]), (x + vers[0], y + vers[1], z + vers[2]), mm, (L, H))
    for q in bpy.data.objects:                                               # de près, une braise tomberait sur son visage
        if mm > 34 and q.type == 'MESH' and any(m and m.name.startswith('etincelle') for m in q.data.materials):
            q.hide_render = True
    return k, dict(bloom=.45, seuil=.66)


def heron_au_loin():
    """Isaure et le porteur, de dos, au bord de l'eau ; lui passe au fond du lac."""
    from heron import Heron, EFFACE
    from effaces import rive
    A = ciel('nuit', fond=1.1, appoint=1.9)
    f = lambda X, Y: np.interp(Y + .4 * np.sin(X * .6) + .06 * X, [-8, 0, 3.0, 4.6, 12], [.80, .46, .08, -.25, -1.5]) + .05 * bruit2(X, Y, .8, 3) + .015 * bruit2(X, Y, 3.5, 6)
    hh, X, Y, Z = rive(f)
    eau_du_lac(0, rides=.09)
    semer(roseaux(col=(.105, .105, .072)), X, Y, Z, ((X < -1.9) | (X > 2.2)) * (Y > 1.2) * (Y < 6.5) * 1.0, 60, .7, 1.1, 4, .05)
    importer('isaure-debout', (.52, 1.2, hh(.52, 1.2)), 186)
    importer('porteur-tient', (-.70, .95, hh(-.70, .95)), 170)
    usure(.8)
    e, hx, hy = 5.3, .6, 27.0
    o = Heron(EFFACE, (hx, hy, -.70), 82, e)
    o.poser(pieds={-1: (np.array([-.040, -.20, .05]), .0), 1: (np.array([.036, .15, .005]), 0)}, corps=(0, .0, -.03), tangage=-2, tete=(0, -.085, -.055), regard=(-4, 9), temps=.15)
    for i, (y, ht, la, d, s, c) in enumerate(((62, 20, 120, 1.0, .035, (.105, .155, .200)), (40, 10, 80, 1.0, .06, (.125, .180, .228)), (24.5, 1.7, 60, .70, .15, (.095, .140, .182)), (10, 1.1, 44, .5, .3, (.070, .105, .140)))):
        nappe(0, y, 0, ht, la, c, d, s, i + 2, (.30, .72))
    pas_eau = lambda q: q.name != 'lac'
    seulement(panneau((-9, 36, 11), (hx, hy, 3.6), 1500, (.55, .76, 1), 3), pas_eau)
    panneau((-3.5, -7, 6), (0, 3, 1.4), 330, (.50, .68, 1), 4)
    seulement(panneau((4.5, -3.0, 3.2), (0, 1.0, .5), 150, (.56, .72, 1), 2.5), pas_eau)      # la lune rase la berge : l'herbe et les bottes se lisent
    lampe((-.1, 2.1, 1.15), 5, (1, .56, .24), .08)
    lampe((hx - .05, hy, 2.75), 9, (.62, .82, 1), .12, 'vide')
    cam((.05, -5.4, 1.95), (.05, 20, 3.0), 30, (L, H))
    return dict(exposition=.80, rebonds=6), dict(bloom=.55, seuil=.62)


def premiere_lumiere():
    """Le jour vient : le feu brûle, une fenêtre s'est rallumée, le puits est relevé ; ils regardent le chemin s'ouvrir."""
    semer = sans_fleurs(lambda X, Y: Y < 13.7)
    k = hameau.village(3, 'matin', vide=True)
    hameau.semer = semer
    for n, x, y, a in (('porteur-tient', -.35, 13.6, 176), ('isaure-debout', .95, 13.9, 190)):
        importer(n, (x, y, h(x, y)), a)
    usure()
    for i, (yy, ht, de) in enumerate(((46, 4.5, .60), (33, 1.6, .35))):
        nappe(0, yy, h(0, yy) - .2, ht, 60, (.80, .66, .54), de, .12 + .07 * i, 11 + i, (.34, .76))
    cam((.35, 8.2, h(.35, 8.2) + 1.8), (.3, 30, 3.0), 27, (L, H))
    return dict(k, exposition=.60), dict(bloom=.45, seuil=.74)


SCENES = {'1a': lambda: vue_du_pays(9), '1b': lambda: vue_du_pays(1), '2': ruine,
          '3': lambda: isaure_au_feu(.06, (.55, -5.4, 1.75), (.22, 0, 1.25), 34, 1.55),
          '4': lambda: isaure_au_feu(.66, (.86, -2.05, 1.24), (.26, 1.0, 1.02), 36, 1.15),
          '5': heron_au_loin, '6': premiere_lumiere}


def garance_sourde(p):
    """En plein soleil, la garance resterait trop vive : on assourdit le seul rouge profond."""
    from PIL import Image
    I = np.asarray(Image.open(p).convert('RGB')).astype(np.float32) / 255
    r, v, b = I[..., 0], I[..., 1], I[..., 2]
    from scipy.ndimage import gaussian_filter
    k = lisse((r - np.maximum(v, b)) / np.maximum(r, .02) / .15 - 2) * lisse(2.75 - np.abs(v - b) / np.maximum(r, .02) / .12)
    k = gaussian_filter(k, 1.2)[..., None]                                    # sans quoi le bord du masque se lit dans la trame
    I = I * (1 - k) + np.stack([r * .67, v * .78 + .006, b * .92 + .012], -1) * k
    Image.fromarray((I * 255 + .5).astype(np.uint8)).save(p)


def ciel_uni(p, haut=.062):
    """Le bord du voile de brume traçait un arc net en haut du ciel : au-dessus des montagnes, un simple dégradé le remplace."""
    from PIL import Image
    I = np.asarray(Image.open(p).convert('RGB')).astype(np.float32)
    n = int(I.shape[0] * haut)
    a, b = I[:4].mean((0, 1)), I[n:n + 4].mean(0, keepdims=True)
    from scipy.ndimage import gaussian_filter1d
    b = gaussian_filter1d(b, 40, axis=1, mode='nearest')
    t = (np.linspace(0, 1, n) ** .8)[:, None, None]
    f = lisse(np.clip((n - np.arange(n)) / (n * .15), 0, 1))[:, None, None]
    grain = np.random.default_rng(1).normal(0, .55, (n, I.shape[1], 1))       # sans lui, le dégradé ferait des marches
    I[:n] = (a * (1 - t) + b * t + grain) * f + I[:n] * (1 - f)
    Image.fromarray((np.clip(I, 0, 255) + .5).astype(np.uint8)).save(p)


def effacer(essai=False):
    """Du pays vivant à la ruine : la couleur s'en va, puis la matière, par plaques, comme une encre qui pâlit."""
    from PIL import Image
    s = '-essai' if essai else ''
    A, B = (np.asarray(Image.open(travail(f'gj-ouv-{k}{s}-fini.png')).convert('RGB')).astype(np.float32) / 255 for k in ('1a', '1b'))
    h_, l_ = A.shape[:2]
    X, Y = np.meshgrid(np.linspace(0, 1, l_), np.linspace(0, h_ / l_, h_))
    q = 1.05 * X + .42 * (Y / (h_ / l_)) + .13 * bruit2(X, Y, 2.2, 3) + .06 * bruit2(X, Y, 7, 4)
    q = np.maximum.accumulate(q - .45 * X, 1) + .45 * X                      # la limite avance toujours : aucune île, donc aucune figure dans le blanc
    q += .016 * bruit2(X, Y, 26, 5) + .010 * bruit2(X, Y, 90, 3)
    s_ = lambda a, b: lisse((q - a) / (b - a))[..., None]
    papier = np.array([.62, .68, .72])
    A = A + .085 * np.exp(-A.max(-1, keepdims=True) / .10) * np.array([.92, 1.0, 1.06]) * (A.max(-1, keepdims=True) / .10 + .25) / 1.25      # le chaume et le sol à l'ombre gardent leur matière
    gris = lambda I: (I @ np.array([.30, .59, .11]))[..., None] * np.array([.93, .99, 1.05])
    A = A * (1 - s_(.40, .66)) + gris(A) * s_(.40, .66)                       # la couleur part d'abord
    B = gris(B) * .78 + papier * .22
    fin_ = bruit2(X, Y, 210, 7)
    k = lisse((q + .030 * fin_ - .690) / .075)[..., None]                    # ni ligne ni bord : la matière s'égrène
    brume = np.exp(-((q + .05 * bruit2(X, Y, 5, 8) - .745) / .075) ** 2)[..., None] * (.62 + .38 * bruit2(X, Y, 9, 9)[..., None])
    O = A * (1 - k) + B * k
    O = O * (1 - .26 * brume) + papier * .26 * brume * 1.10
    # la poussière : des grains clairs, serrés à la limite, que le vent emmène vers la droite
    r = np.random.default_rng(4)
    P = np.zeros((h_, l_), np.float32)
    n = int(5200 * l_ / 780)
    yi = r.integers(0, h_, n)
    au = np.array([np.argmin(np.abs(q[y] - .725)) for y in yi])
    xi = (au + r.exponential(.050, n) * l_ + r.normal(0, .010, n) * l_).astype(int)
    ok = (xi > 0) & (xi < l_ - 1)
    np.maximum.at(P, (yi[ok], xi[ok]), (r.uniform(.25, 1, n) ** 2)[ok].astype(np.float32))
    from scipy.ndimage import gaussian_filter
    g = np.clip(gaussian_filter(P, .55 * l_ / 780) * 2.2 + gaussian_filter(P, 1.5 * l_ / 780) * 2.0, 0, 1)[..., None] * .55
    O = O * (1 - g) + papier * 1.12 * g
    loin = s_(.95, 1.45) * .40
    O = O * (1 - loin) + papier * loin
    Image.fromarray((np.clip(O, 0, 1) * 255 + .5).astype(np.uint8)).save(travail(f'gj-ouv-1{s}-fini.png'))


if __name__ == '__main__':
    a = sys.argv[1:]
    v = lambda k, d: a[a.index(k) + 1] if k in a else d
    ess = '--essai' in a
    for n in [x for x in a if x in SCENES and a[a.index(x) - 1] != '--spp']:
        t = time.time()
        bpy.ops.wm.read_factory_settings(use_empty=True)
        k, fin = SCENES[n]()
        e = .5 if ess else 1
        k.pop('transparent', 0)
        sc = reglages_rendu(int(L * e), int(H * e), int(v('--spp', 14 if ess else 70)), **k)
        sc.cycles.volume_bounces = 0
        if '--garder' in a:                                                  # la scène montée, pour régler une lumière sans tout reconstruire
            bpy.ops.wm.save_as_mainfile(filepath=travail(f'blend/ouv-{n}.blend'))
        p = rendre(travail(f'gj-ouv-{n}{"-essai" if ess else ""}.png'))
        finir(p, **fin).save(p[:-4] + '-fini.png')
        if n == '6':
            garance_sourde(p[:-4] + '-fini.png')
            ciel_uni(p[:-4] + '-fini.png')
        print('rendu', n, round(time.time() - t, 1), 's', flush=True)
    if 'effacer' in a:
        effacer(ess)
