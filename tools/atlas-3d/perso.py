"""Le personnage recolorable : cinq aides à la marche, portrait et pion, chacun en trois calques alignés, plus le renard seul.

usage : perso.py [--essai] [--spp N] [portrait|pion|renard|capes]... [--aides aucune,baton,...]
Calques :  …-fond.webp   l'image entière, cape gris neutre
           …-cape.webp   blanc opaque sur la cape, bords adoucis
           …-ombre.webp  noir, alpha = 1 - luminance normalisée de la cape grise, seulement sur la cape
Recoloration : fond, puis la couleur découpée par -cape, puis -ombre par-dessus, en opacité normale.
Avant : personnages.py gris-aucune gris-baton gris-bequilles gris-fauteuil gris-lame ; animaux.py renard-dos
"""
from communs import *
import bpy
from mathutils import Vector
from human import mat
import land
from land import U, KM, NY, wz, LAKE
from decors import backdrop, Sol, importer, sky, sun, cam
from scipy.ndimage import gaussian_filter, binary_erosion

AIDES = ('aucune', 'baton', 'bequilles', 'fauteuil', 'lame')
# orientation du modèle : 180 = plein dos
CAP = {'aucune': (162, 150), 'baton': (170, 158), 'bequilles': (168, 154), 'fauteuil': (150, 142), 'lame': (126, 138)}
# portrait : médiane visée pour la luminance de la cape, puis facteur appliqué à l'alpha de -ombre. « aucune » et « baton » ont été calés sur
# une étoffe plus sombre ; le facteur 0,64 les ramène au ton des trois autres, pour que la cape ne change pas de teinte avec l'aide.
OMBRE = {'aucune': (.35, .64), 'baton': (.35, .64), 'bequilles': (.64, 1), 'fauteuil': (.64, 1), 'lame': (.64, 1)}
CAPES = {'sarcelle': '#1F5560', 'garance': '#7A2A2A', 'ocre': '#9A6B22', 'mousse': '#46562E', 'ardoise': '#3A4657', 'ivoire': '#B9AE96'}


HASARD = land.rng.bit_generator.state          # pour retrouver les mêmes arbres à chaque portrait


def neuf():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    land.rng.bit_generator.state = HASARD


def degager(x0=-.42, x1=.42, y0=-.95, y1=.25, part=.80):
    """Éclaircit l'herbe devant les pieds, pour que bottes, roues et lame se voient."""
    r = np.random.default_rng(1)
    for o in bpy.data.objects:
        if o.type == 'MESH' and o.data.name.split('.')[0] == 'p' and any(m.type == 'NODES' for m in o.modifiers):
            P = np.array([v.co[:] for v in o.data.vertices])
            sc = np.array([q.value for q in o.data.attributes['sc'].data])
            k = (P[:, 0] > x0) & (P[:, 0] < x1) & (P[:, 1] > y0) & (P[:, 1] < y1) & (r.random(len(P)) < part)
            sc[k] *= .22
            o.data.attributes['sc'].data.foreach_set('value', sc.astype(np.float32))


def decor_portrait(aide=None, renard=False):
    """Même lieu, même lumière et même caméra que sc-perso."""
    neuf()
    J, I, DH, CAP_R = 560, 960, 140, -22
    land.DENS = 5
    backdrop(((J + .5) * U - KM * 5, -((I + .5) * U - NY * U / 2), wz(LAKE + DH)), CAP_R, (.52, .44, .40), D=16000)
    s = Sol(graine=3)
    degager()
    e = r = None
    if aide:
        e = importer(f'gris-{aide}', s.p(0, .1), CAP[aide][0])
    if renard:
        r = importer('renard-dos', s.p(.86, -.30), 205, 1.30)
    sky(9, 66, .24)
    sun(17, 66, 6.2, (1, .58, .32))
    cam((.25, -4.3, 1.55), (.12, 0, .98), 36, (600, 800))
    return e, r


def decor_pion(aide):
    """Même prise de vue que le pion d'origine : trois quarts plongeant, sans perspective, fond transparent."""
    neuf()
    e = importer(f'gris-{aide}', (0, 0, 0), CAP[aide][1])
    sc = bpy.context.scene
    w = bpy.data.worlds.new('w')
    sc.world = w
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (.45, .6, .85, 1)
    w.node_tree.nodes['Background'].inputs[1].default_value = .9
    sun(36, -64, 6, (1, .80, .56))
    c = bpy.data.cameras.new('c')
    c.type, c.ortho_scale = 'ORTHO', 2.15
    o = bpy.data.objects.new('c', c)
    sc.collection.objects.link(o)
    t = math.radians(58)
    o.location = (0, -math.sin(t) * 9, math.cos(t) * 9 + .92)
    o.rotation_euler = (t, 0, 0)
    sc.camera = o
    return e


def decoupe(garde, l, h, nom):
    """Masque exact d'un ensemble de matières : elles deviennent blanches, tout le reste perce l'image. Rend l'alpha (0..1)."""
    sc = bpy.context.scene
    for m in bpy.data.materials:
        if not m.use_nodes:
            continue
        N, L = m.node_tree.nodes, m.node_tree.links
        out = next((n for n in N if n.type == 'OUTPUT_MATERIAL'), None)
        if not out:
            continue
        n = N.new('ShaderNodeEmission' if garde(m.name) else 'ShaderNodeHoldout')
        L.new(n.outputs[0], out.inputs['Surface'])
        for q in list(out.inputs['Displacement'].links):
            L.remove(q)
    for o in bpy.data.objects:
        if o.name.startswith('eau') or o.type == 'LIGHT':
            o.hide_render = True
    reglages_rendu(l, h, 64, True, 0, 0)
    sc.cycles.use_denoising = False
    p = rendre(travail(nom))
    return np.asarray(Image.open(p).convert('RGBA'))[..., 3].astype(np.float32) / 255


def calques(png, masque, vise=.64):
    """Alpha de l'ombre : luminance de la cape grise, prolongée jusqu'au bord, normalisée (médiane ramenée à `vise`)."""
    a = np.asarray(Image.open(png).convert('RGBA')).astype(np.float32) / 255
    y = a[..., :3] @ np.array([.2126, .7152, .0722], np.float32)
    coeur = masque > .985
    c = coeur.astype(np.float32)
    # près du bord, la luminance mélange le décor : on prolonge celle de l'intérieur
    k = c.copy()
    v = y * c
    for s in (1.0, 2.0, 4.0):
        g, d = gaussian_filter(y * c, s), gaussian_filter(c, s)
        t = (k < .5) & (d > .02)
        v[t], k[t] = g[t] / d[t], 1
    haut = np.percentile(y[coeur], 98.5)
    n = np.clip(v / haut, 0, 1)
    g = math.log(vise) / math.log(max(1e-3, float(np.median(n[coeur]))))
    n = n ** np.clip(g, .45, 2.2)
    print('   luminance haute %.3f, puissance %.2f' % (haut, g))
    return (1 - n) * masque


def ecrire_alpha(alpha, teinte, nom, niveaux, flou=0, masque=None):
    """Calque d'une seule teinte. L'alpha est réduit à quelques dizaines de niveaux puis gardé sans perte : léger, sans marches visibles."""
    alpha = np.clip(alpha, 0, 1)
    if flou:
        # flou borné à la cape : sans cela l'ombre s'éclaircit au bord et cerne la silhouette
        d = gaussian_filter(masque, flou)
        alpha = np.where(masque > 0, gaussian_filter(alpha, flou) / np.maximum(d, 1e-3), 0) * masque
    al = Image.fromarray((np.round(alpha * niveaux) / niveaux * 255 + .5).astype(np.uint8))
    im = Image.new('RGBA', al.size, (*teinte, 0))
    im.putalpha(al)
    p = sortie(nom)
    im.save(p, 'WEBP', quality=40, method=6, alpha_quality=100)
    ko = os.path.getsize(p) / 1000
    print(f'{nom} {ko:.1f} Ko', flush=True)
    return ko


def recolorer(base, couleur, ombre=1):
    """Ce que fera le jeu : fond + couleur sous -cape + -ombre. ombre : facteur d'opacité appliqué à la troisième couche."""
    f, c, o = (Image.open(sortie(f'{base}-{k}.webp')).convert('RGBA') for k in ('fond', 'cape', 'ombre'))
    t = Image.new('RGBA', f.size, couleur)
    t.putalpha(c.getchannel('A'))
    if ombre != 1:
        o.putalpha(o.getchannel('A').point(lambda q: int(q * ombre + .5)))
    return Image.alpha_composite(Image.alpha_composite(f, t), o)


def faire(genre, aide, essai, spp, calcul=True):
    t = time.time()
    l, h = (600, 800) if genre == 'portrait' else (240, 340)
    if essai and genre == 'portrait':
        l, h = l // 2, h // 2
    base = ('perso-' if genre == 'portrait' else 'pion-') + aide
    p = travail(f'{"essai-" if essai else ""}{base}.png')
    if calcul:
        if genre == 'portrait':
            decor_portrait(aide)
            reglages_rendu(l, h, spp or (24 if essai else 60), False, .55)
        else:
            decor_pion(aide)
            reglages_rendu(l, h, spp or (32 if essai else 96), True, 0)
        rendre(p)
        if essai:
            return
        decoupe(lambda n: n.split('.')[0] == 'laine', l, h, f'{base}-masque.png')
    m = np.asarray(Image.open(travail(f'{base}-masque.png')).convert('RGBA'))[..., 3].astype(np.float32) / 255
    m = np.clip((m - .02) / .96, 0, 1)
    portrait = genre == 'portrait'
    vise, facteur = OMBRE[aide] if portrait else (.64, 1)
    o = calques(p, m, vise) * facteur
    ko = ecrire_alpha(m, (255, 255, 255), f'{base}-cape.webp', 16)
    ko += ecrire_alpha(o, (0, 0, 0), f'{base}-ombre.webp', 60 if portrait else 40, .8 if portrait else .6, m)
    # sur le bord de la cape, le gris clair est foncé pour ne pas cerner d'un liseré la couleur posée dessus
    a = np.asarray(Image.open(p).convert('RGBA' if genre == 'pion' else 'RGB')).astype(np.float32)
    k = np.clip(gaussian_filter(4 * m * (1 - m), .5), 0, 1)
    a[..., :3] *= 1 - (.24 if portrait else .50) * k[..., None]
    im = Image.fromarray((a + .5).clip(0, 255).astype(np.uint8))
    webp(im.convert('RGB') if genre == 'portrait' else im, f'{base}-fond.webp', max(22, 44.5 - ko) if genre == 'portrait' else max(4.5, 11.8 - ko), 90, 20, 70)
    print(base, round(time.time() - t), 's en tout', flush=True)


def renard(spp):
    """Le renard et son ombre portée, sur la même toile 600 x 800 que le portrait."""
    l, h = 600, 800
    P = {}
    for k in (False, True):
        decor_portrait('aucune', k)
        sc = reglages_rendu(l, h, spp or 60, False, .55)
        sc.render.use_border = True
        sc.render.border_min_x, sc.render.border_max_x, sc.render.border_min_y, sc.render.border_max_y = .45, 1, 0, .45
        P[k] = np.asarray(Image.open(rendre(travail(f'renard-{int(k)}.png'))).convert('RGB')).astype(np.float32) / 255
    bpy.context.scene.render.use_border = False
    m = decoupe(lambda n: n.split('.')[0] in ('poil', 'truffe', 'oeil-renard', 'pupille', 'paupiere'), l, h, 'renard-masque.png')
    y = {k: gaussian_filter(v @ np.array([.2126, .7152, .0722], np.float32), 1.6) for k, v in P.items()}
    o = np.clip(1 - y[True] / np.maximum(y[False], .02), 0, .85)
    o = np.clip((o - .10) / .90, 0, 1) * (1 - m)
    X, Y = np.meshgrid(np.arange(l), np.arange(h))
    o *= np.clip((X - .47 * l) / 30, 0, 1) * np.clip((Y - .56 * h) / 30, 0, 1)
    a = m + o * (1 - m)
    c = P[True] * m[..., None] / np.maximum(a, 1e-3)[..., None]
    im = Image.fromarray((np.dstack([np.clip(c, 0, 1), a]) * 255 + .5).astype(np.uint8), 'RGBA')
    im.save(travail('perso-renard.png'))
    webp(im, 'perso-renard.webp', 20, 90, 20, 70)
    b = Image.fromarray((m > .1).astype(np.uint8) * 255).getbbox()
    print('renard : toile 600 x 800, boîte du renard', b, flush=True)


def essai_capes():
    """Preuve : six couleurs de cape sur les cinq aides, portraits puis pions."""
    from PIL import ImageDraw, ImageFont
    lp, hp = 200, 267
    W = Image.new('RGB', (150 + len(AIDES) * (lp + 100), 30 + len(CAPES) * (hp + 6)), (20, 24, 26))
    d = ImageDraw.Draw(W)
    f = ImageFont.load_default(16)
    for j, (nom, c) in enumerate(CAPES.items()):
        y = 30 + j * (hp + 6)
        d.rectangle((14, y + 20, 74, y + 80), fill=c)
        d.text((14, y + 90), f'{nom}\n{c}', fill=(225, 220, 205), font=f)
        for i, a in enumerate(AIDES):
            x = 150 + i * (lp + 100)
            if j == 0:
                d.text((x + 4, 6), a, fill=(225, 220, 205), font=f)
            for base, dx, t in ((f'perso-{a}', 0, (lp, hp)), (f'pion-{a}', lp + 2, (92, 130))):
                if os.path.exists(sortie(f'{base}-fond.webp')):
                    im = recolorer(base, c).resize(t, Image.LANCZOS)
                    W.paste(im, (x + dx, y + (hp - t[1]) // 2), im)
    W.save(sortie('essai-capes.jpg'), quality=88)
    print('essai-capes.jpg', round(os.path.getsize(sortie('essai-capes.jpg')) / 1000), 'Ko')


if __name__ == '__main__':
    import argparse
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument('quoi', nargs='*', default=['portrait', 'pion', 'renard', 'capes'])
    a.add_argument('--aides', default=','.join(AIDES))
    a.add_argument('--essai', action='store_true')
    a.add_argument('--spp', type=int, default=0)
    a.add_argument('--calques', action='store_true', help='reprend les PNG déjà calculés : découpe et webp seulement')
    o = a.parse_args()
    for q in o.quoi:
        if q == 'renard':
            renard(o.spp)
        elif q == 'capes':
            essai_capes()
        else:
            for k in o.aides.split(','):
                faire(q, k, o.essai, o.spp, not o.calques)
