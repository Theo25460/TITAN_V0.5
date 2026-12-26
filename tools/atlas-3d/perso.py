"""Le personnage recolorable : cinq aides à la marche, portrait et pion, chacun en trois calques alignés, plus le renard seul.

usage : perso.py [--essai] [--spp N] [portrait|pion|renard|capes]... [--aides aucune,baton,...]
Calques :  …-fond.webp   l'image entière, cape gris neutre ; au bord de la cape, le décor est prolongé dessous
           …-cape.webp   blanc opaque sur la cape, bords adoucis
           …-ombre.webp  les plis : ombre froide, reflet chaud, laine et poussière, seulement sur la cape
Recoloration : fond, puis la couleur découpée par -cape, puis -ombre par-dessus, en opacité normale.
La cape est calculée pour de vrai dans quatre couleurs (TEMOINS). -ombre est la couche unique qui, posée sur l'aplat de chacune,
s'approche le plus de son rendu ; une cinquième couleur (CONTROLE) est calculée sur « aucune » pour mesurer l'écart.
Avant : personnages.py gris-aucune gris-baton gris-bequilles gris-fauteuil gris-lame ; animaux.py renard-dos
"""
from communs import *
import bpy
from mathutils import Vector
from human import mat
import land
from land import U, KM, NY, wz, LAKE
from decors import backdrop, Sol, importer, sky, sun, cam
from scipy.ndimage import binary_dilation, distance_transform_edt, gaussian_filter

AIDES = ('aucune', 'baton', 'bequilles', 'fauteuil', 'lame')
# orientation du modèle : 180 = plein dos
CAP = {'aucune': (162, 150), 'baton': (170, 158), 'bequilles': (168, 154), 'fauteuil': (150, 142), 'lame': (126, 138)}
# les douze couleurs de js/core/atlas-aube.js
CAPES = {'sarcelle': '#1F5560', 'garance': '#7A2A2A', 'ocre': '#9A6B22', 'mousse': '#46562E', 'ardoise': '#3A4657', 'ivoire': '#B9AE96',
         'soleil': '#B5762A', 'vague': '#2F6B7E', 'tresse': '#6B5236', 'cedre': '#5A3A28', 'braise': '#8C3B1E', 'aube': '#A8596A'}
TEMOINS, CONTROLE = ('sarcelle', 'garance', 'ocre', 'ivoire'), 'braise'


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
    w.node_tree.nodes['Background'].inputs[0].default_value = (.55, .64, .80, 1)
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


def lineaire(c):
    return [((int(c[i:i + 2], 16) / 255 + .055) / 1.055) ** 2.4 for i in (1, 3, 5)]


def teindre(couleur, var=.07, terre=(.10, .50), dose=.42, lavage=.28, profondeur=.74):
    """Teint la laine : la couleur, un peu passée, ses irrégularités, et la poussière du chemin qui monte de l'ourlet."""
    lin = lineaire(couleur)
    gris = .2126 * lin[0] + .7152 * lin[1] + .0722 * lin[2]
    lin = [(q + (gris - q) * lavage) * profondeur for q in lin]
    for m in bpy.data.materials:
        if m.name.split('.')[0] != 'laine':
            continue
        N, L = m.node_tree.nodes, m.node_tree.links
        rampe = next(n for n in N if n.type == 'VALTORGB')
        rampe.color_ramp.elements[0].color = (*[q * (1 - var * 2.4) for q in lin], 1)
        rampe.color_ramp.elements[1].color = (*[min(1, q * (1 + var * 2)) for q in lin], 1)
        if 'terre' in N:
            continue
        b, bruit = N['Principled BSDF'], next(n for n in N if n.type == 'TEX_NOISE')
        geo, axe, d, p = N.new('ShaderNodeNewGeometry'), N.new('ShaderNodeSeparateXYZ'), N.new('ShaderNodeMapRange'), N.new('ShaderNodeMath')
        x = N.new('ShaderNodeMixRGB')
        x.name, p.operation = 'terre', 'MULTIPLY'
        L.new(geo.outputs['Position'], axe.inputs[0])
        z = min((o.matrix_world @ Vector(c)).z for o in bpy.data.objects if o.name.split('.')[0] == 'cape' for c in o.bound_box)
        for k, v in (('From Min', z + terre[0] - .10), ('From Max', z + terre[1]), ('To Min', dose), ('To Max', 0)):
            d.inputs[k].default_value = v
        x.inputs['Color2'].default_value = (.09, .065, .045, 1)
        L.new(axe.outputs['Z'], d.inputs['Value'])
        L.new(d.outputs['Result'], p.inputs[0])
        L.new(bruit.outputs['Fac'], p.inputs[1])
        L.new(p.outputs[0], x.inputs['Fac'])
        L.new(rampe.outputs['Color'], x.inputs['Color1'])
        L.new(x.outputs['Color'], b.inputs['Base Color'])


def rasante(e, azimut=-10, hauteur=26, force=3.0):
    """Le soleil du soir, rasant, pour le personnage seul : il révèle les plis sans rien changer au décor."""
    d = bpy.data.lights.new('rasante', 'SUN')
    d.energy, d.color, d.angle = force, (1, .70, .46), math.radians(6)
    o = bpy.data.objects.new('rasante', d)
    bpy.context.scene.collection.objects.link(o)
    a, h = math.radians(azimut), math.radians(hauteur)
    o.rotation_euler = Vector((math.cos(h) * math.cos(a), math.cos(h) * math.sin(a), math.sin(h))).to_track_quat('Z', 'Y').to_euler()
    c = bpy.data.collections.new('eclaires')
    for q in (e, *e.children_recursive):
        if q.type in ('MESH', 'CURVE'):
            c.objects.link(q)
    o.light_linking.receiver_collection = c


def lire(nom, mode='RGB'):
    return np.asarray(Image.open(travail(nom)).convert(mode)).astype(np.float32) / 255


def rgb(c):
    return np.array([int(c[i:i + 2], 16) for i in (1, 3, 5)], np.float32) / 255


def prolonger(v, garde, s=(1.0, 2.0, 4.0, 8.0)):
    """Prolonge v hors de `garde`, de proche en proche."""
    k = garde.astype(np.float32)
    v = np.where(garde[..., None], v, 0)
    fait, src, poids = garde.copy(), v.copy(), k.copy()
    for q in s:
        d = gaussian_filter(poids, q)
        g = np.dstack([gaussian_filter(src[..., i], q) for i in range(v.shape[2])]) / np.maximum(d, 1e-4)[..., None]
        t = ~fait & (d > .02)
        v[t] = g[t]
        fait |= t
    return v


def plis(rendus, masque):
    """La couche unique (teinte prémultipliée p, opacité a) qui s'approche le plus de chaque rendu T, posée sur son aplat C : T = C (1 - a) + p."""
    C = np.stack([rgb(CAPES[k]) for k in rendus])
    T = np.stack(list(rendus.values()))
    dc, dt = C - C.mean(0), T - T.mean(0)
    a = 1 - (dt * dc[:, None, None]).sum((0, 3)) / (dc ** 2).sum()
    a = np.clip(a, 0, 1)
    p = np.clip(T.mean(0) - (1 - a)[..., None] * C.mean(0), 0, a[..., None])
    coeur = masque > .985
    x = prolonger(np.dstack([p, a]), coeur)
    return x[..., :3], np.clip(x[..., 3], 0, 1)


def bord_juste(p, a, masque, decor, etoffe=.42):
    """Part de l'opacité à garder sur un pixel de bord, à demi décor et à demi cape. La couche des plis passe aussi sur le décor : sans ce
    calcul, un liseré clair cerne la cape devant l'herbe, et un liseré sombre devant la neige. `etoffe` : clarté d'une cape moyenne."""
    y = np.array([.2126, .7152, .0722], np.float32)
    o, b = (p @ y) / np.maximum(a, 1e-3), decor
    k = np.clip(masque * (etoffe - o) / np.maximum((1 - masque) * b + masque * etoffe - o, .02), 0, 1)
    return np.where((masque < .985) & (o < etoffe - .08), k, masque)          # un reflet plus clair que l'étoffe ne cerne rien


def ecrire_plis(p, a, masque, part, nom, ko_max):
    """La teinte varie lentement : adoucie, elle ne pèse presque rien. L'opacité porte les plis : 64 niveaux, gardés sans perte."""
    d = np.maximum(gaussian_filter(masque, .6), 1e-3)
    a = np.where(masque > 0, gaussian_filter(a * masque, .6) / d, 0)
    g = np.maximum(gaussian_filter(a, 2.2), 1e-3)
    teinte = np.clip(np.dstack([gaussian_filter(p[..., i], 2.2) for i in range(3)]) / g[..., None], 0, 1)
    alpha = np.round(np.clip(a, 0, 1) * part * 64) / 64
    im = Image.fromarray((np.dstack([teinte, alpha]) * 255 + .5).astype(np.uint8), 'RGBA')
    return webp(im, nom, ko_max, 80, 10, 100)


def sous_la_cape(a, masque, bord=3):
    """Au bord de la cape, le décor voisin est prolongé dessous : la couleur posée ensuite se fond en lui sans liseré."""
    touche = binary_dilation(masque > .004)
    d, (I, J) = distance_transform_edt(touche, return_indices=True)
    v = a[I, J]
    v = np.dstack([gaussian_filter(v[..., i], .7) for i in range(a.shape[2])])
    k = (touche * np.clip((bord + 2 - d) / 2, 0, 1))[..., None]
    return a * (1 - k) + v * k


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


def recolorer(base, couleur):
    """Ce que fait le jeu : fond, couleur sous -cape, puis -ombre."""
    f, c, o = (Image.open(sortie(f'{base}-{k}.webp')).convert('RGBA') for k in ('fond', 'cape', 'ombre'))
    t = Image.new('RGBA', f.size, couleur)
    t.putalpha(c.getchannel('A'))
    return Image.alpha_composite(Image.alpha_composite(f, t), o)


def cadrer(masque, marge=6):
    """Ne calcule que le rectangle de la cape : les témoins servent à la cape seule."""
    h, l = masque.shape
    I, J = np.nonzero(masque > 0)
    g = bpy.context.scene.render
    g.use_border, g.use_crop_to_border = True, False
    g.border_min_x, g.border_max_x = max(0, J.min() - marge) / l, min(l, J.max() + marge) / l
    g.border_min_y, g.border_max_y = 1 - min(h, I.max() + marge) / h, 1 - max(0, I.min() - marge) / h


def faire(genre, aide, essai, spp, calcul=True):
    t = time.time()
    portrait = genre == 'portrait'
    l, h = (600, 800) if portrait else (240, 340)
    if essai:
        l, h = l // 2, h // 2
    base = ('perso-' if portrait else 'pion-') + aide
    p = f'{"essai-" if essai else ""}{base}'
    couleurs = [*TEMOINS, *([CONTROLE] if aide == 'aucune' else [])]

    def monter():
        if not portrait:
            return decor_pion(aide)
        e, _ = decor_portrait(aide)
        rasante(e)
        return e
    if calcul:
        monter()
        decoupe(lambda n: n.split('.')[0] == 'laine', l, h, f'{p}-masque.png')
        monter()
        bpy.context.scene.render.use_persistent_data = True
        reglages_rendu(l, h, spp or (24 if essai else 60 if portrait else 96), not portrait, .55 if portrait else 0)
        teindre('#8A8A8A')
        rendre(travail(f'{p}.png'))
        cadrer(lire(f'{p}-masque.png', 'RGBA')[..., 3])
        for k in couleurs:
            teindre(CAPES[k])
            rendre(travail(f'{p}-{k}.png'))
        bpy.context.scene.render.use_border = False
    m = np.clip((lire(f'{p}-masque.png', 'RGBA')[..., 3] - .02) / .96, 0, 1)
    q, a = plis({k: lire(f'{p}-{k}.png') for k in TEMOINS}, m)
    if CONTROLE in couleurs:
        v, C = lire(f'{p}-{CONTROLE}.png'), rgb(CAPES[CONTROLE])
        e = np.abs(C * (1 - a[..., None]) + q - v)[m > .985]
        print(f'   contrôle {CONTROLE} : écart moyen {e.mean() * 255:.1f} sur 255, 95 % sous {np.percentile(e, 95) * 255:.1f}', flush=True)
    if essai:
        base = p
    ko = ecrire_alpha(m, (255, 255, 255), f'{base}-cape.webp', 16)
    f = lire(f'{p}.png', 'RGB' if portrait else 'RGBA')
    if not portrait:
        f[..., :3] *= f[..., 3:]
    f = sous_la_cape(f, m)
    # derrière le pion, la carte : la nuit, ou une clairière
    decor = f[..., :3] @ np.array([.2126, .7152, .0722], np.float32) + (0 if portrait else .16 * (1 - f[..., 3]))
    ko += os.path.getsize(ecrire_plis(q, a, m, bord_juste(q, a, m, decor), f'{base}-ombre.webp', 26 if portrait else 16)) / 1000
    if not portrait:
        f[..., :3] /= np.maximum(f[..., 3:], 1e-3)
    im = Image.fromarray((f * 255 + .5).clip(0, 255).astype(np.uint8))
    webp(im, f'{base}-fond.webp', max(26, 56 - ko) if portrait else max(6, 22 - ko), 90, 20, 70)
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
    """Preuve : les douze couleurs de cape sur les cinq aides, portraits puis pions."""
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
