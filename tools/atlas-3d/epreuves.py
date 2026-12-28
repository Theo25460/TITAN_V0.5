"""Les trois épreuves, chacune en deux lumières superposables : même scène, même caméra, seuls les yeux ou la lueur changent.

usage : epreuves.py [--essai] [--spp N] [--zone x0,y0,x1,y1] [renard] [cerf] [pierres]
        epreuves.py --eclaircir image.webp resultat.webp
Écrit ep-<nom>.webp (au repos) et ep-<nom>-regard.webp (les yeux ou la lueur s'allument).
--zone calcule un détail à la taille finale (travail/zone-ep-*.png), sans rien livrer.
"""
from communs import *
import json
import bpy
from mathutils import Vector
from human import mat
from decors import *
from scenes import finir, relief, L, H

NUIT = [(0, (.060, .098, .125)), (.10, (.036, .066, .094)), (.45, (.0085, .019, .037)), (1, (.0030, .0070, .017))]


def emission(nom, col, force):
    for m in bpy.data.materials:
        if m.name.split('.')[0] == nom:
            b = m.node_tree.nodes['Principled BSDF']
            for q in ('Base Color', 'Emission Color'):
                for l in list(b.inputs[q].links):
                    m.node_tree.links.remove(l)
            b.inputs['Base Color'].default_value = (*[c * .6 for c in col], 1) if force else (*col, 1)
            b.inputs['Emission Color'].default_value = (*col, 1)
            b.inputs['Emission Strength'].default_value = force


def sous_bois(FOG, D, graine=12, ouverture=.09, gros=(), sol_col=(.040, .036, .026)):
    """Sous-bois de nuit, ouvert au milieu. Rend la fonction de hauteur."""
    ec = mat('ecorce', (.080, .058, .043), .95, bump=1.0, scale=11, var=.35)
    so = mat('humus', sol_col, .96, bump=1, scale=14, var=.4)
    f = lambda X, Y: .09 * bruit2(X, Y, .55, 2) + .028 * bruit2(X, Y, 2.6, 5) + .012 * bruit2(X, Y, 9, 6) + np.clip(np.abs(X) - 2.2, 0, 9) * .05 - np.clip(-3.0 - Y, 0, 9) * .30
    _, X, Y, Z = terrain(f, -13, 13, -6, 40, 420, so, 'humus')
    h = lambda x, y: float(f(np.array([[x]]), np.array([[y]]))[0, 0])
    r = np.random.default_rng(graine)
    P = list(gros)
    while len(P) < len(gros) + 46:
        x, y = r.uniform(-11, 11), r.uniform(7, 36)
        if abs(x) > .9 + ouverture * y:
            P.append((x, y, r.uniform(.18, .34)))
    for i, (x, y, q) in enumerate(P):
        o = fut(18, q, 60 + i, ec)
        o.name = 'arbre'
        o.location = (x, y, h(x, y) - .05)
        o.rotation_euler = (r.normal(0, .015), r.normal(0, .02), 0)
    cour = collection_cachee('couronnes', [conifere(18, 30 + i, (.045, .070, .034), .40, .8, .20) for i in range(2)])
    Q = np.array([(x, y, h(x, y)) for x, y, _ in P[:34]])
    inst(Q, r.uniform(.9, 1.15, len(Q)), cour, .02).name = 'arbre-couronnes'
    semer(touffes('herbe', (.080, .095, .036), .08, .26, 26, 4, 1), X, Y, Z, np.clip(bruit2(X, Y, 1.1, 9) + .9, .05, 2) * (Y > -4.6) * (Y < 14) * np.exp(-np.clip(Y - 2, 0, 99) / 7), 9000, .5, 1.25, 1)
    semer(fougeres('fougeres', (.070, .110, .040)), X, Y, Z, (np.abs(X) > 1.25 + .05 * Y) * (Y > -3) * (Y < 13) * 1.0, 210, .6, 1.15, 2, .15)
    for k in ('humus', 'ecorce*', 'aiguilles*', 'herbe', 'fougeres', 'cailloux'):
        brume([k], FOG, D)
    return h


def renard():
    """Le renard, tout près, sur une pierre. Au repos, ses yeux sont deux billes sombres."""
    FOG = (.022, .040, .052)
    h = sous_bois(FOG, 26, 21, .05, [(-1.55, 2.6, .30), (1.75, 1.9, .27), (-2.7, 5.5, .3), (2.9, 5.2, .3)])
    pi = mat('cailloux', (.115, .118, .108), .95, bump=1, scale=20, var=.30)
    # pierre large, enfoncée d'un tiers ; le renard est posé sur son sommet réel
    ro = roche((0, .34, .02), (2.55, 1.9, 1.42), pi, 9, 6, .09)
    V = np.array([v.co[:] for v in ro.data.vertices]) + np.array(ro.location)
    haut = np.median(V[(np.abs(V[:, 0]) < .30) & (np.abs(V[:, 1] - .10) < .30) & (V[:, 2] > .02), 2])
    print('sommet de la pierre', round(float(haut), 3))
    importer('renard-face', (0, .16, float(haut) - .015), 0, 2.70)
    ciel_degrade(NUIT, 1.0, etoiles=3.0, dens=120)
    # lune derrière à gauche : liseré froid ; peu de lumière de face
    panneau((-2.6, 2.6, 3.4), (0, .1, 1.2), 150, (.52, .74, 1), 1.1)
    panneau((2.7, 2.2, 2.6), (0, .1, 1.1), 55, (.55, .75, 1), 1.0)
    panneau((-1.2, -4.6, 3.6), (0, 0, 1.0), 40, (.52, .70, 1), 2.6)
    cam((0, -5.0, 1.42), (0, 0, .93), 30, (L, H))
    # lumière des yeux
    g = [lampe((sg * .12, -.50, 2.02), 0, (1, .60, .20), .10, 'regard') for sg in (-1, 1)] + [lampe((0, -1.5, 1.45), 0, (1, .58, .22), .30, 'regard')]

    def lumiere(on):
        for m in bpy.data.materials:                                          # l'iris s'allume par sa propre couleur : la pupille reste noire
            if m.name.split('.')[0] == 'iris':
                N, K = m.node_tree.nodes, m.node_tree.links
                b = N['Principled BSDF']
                if b.inputs['Base Color'].links:
                    K.new(b.inputs['Base Color'].links[0].from_socket, b.inputs['Emission Color'])
                b.inputs['Emission Strength'].default_value = 16 if on else 0
        for o, e in zip(g, (1.5, 1.5, 12)):
            o.data.energy = e if on else 0
    return lumiere, dict(exposition=.45, bloom=.8, seuil=.62, force=.55, rayon=11)


def cerf():
    """Le cerf des racines, immobile au fond de la clairière ; le porteur donne l'échelle."""
    FOG = (.040, .064, .076)
    h = sous_bois(FOG, 34, 33, .11, [(-2.3, .8, .30), (2.45, 1.6, .32), (-3.6, 5.0, .32), (3.9, 6.0, .32)])
    e = importer('cerf', (.72, 5.2, h(.5, 5.2) - .03), -50, 1.0)
    importer('porteur-tient', (-.68, -.15, h(-.68, -.15)), 176, 1.07)
    ciel_degrade([(0, (.110, .150, .165)), (.12, (.070, .105, .130)), (.45, (.014, .028, .046)), (1, (.004, .009, .020))], 1.15, etoiles=2.0, dens=120)
    # la lune cerne le cerf et le porteur, pas les troncs voisins, qui brûleraient
    for p, v, w, c, t in (((-3.4, 9.0, 6.6), (.3, 5, 2.4), 620, (.55, .76, 1), 2.4), ((4.2, 8.0, 5.0), (.3, 5, 2.6), 300, (.60, .78, 1), 2.0)):
        seulement(panneau(p, v, w, c, t), lambda o: not o.name.startswith('arbre'))
    panneau((-2.4, -5.0, 5.0), (.2, 4, 2.0), 150, (.52, .70, 1), 3.2)
    cam((.03, -6.2, 1.55), (0, 0, 1.52), 25, (L, H))
    bpy.context.view_layer.update()
    y = [o for o in bpy.data.objects if o.name.split('.')[0] == 'oeil' and o.parent and o.parent.name.startswith('cerf')]
    g = []
    p = [o.matrix_world.translation.copy() for o in y]
    c, u = (p[0] + p[1]) / 2, (p[1] - p[0]).normalized()
    av = Vector((u.y, -u.x, 0)).normalized()                 # vers où regarde la tête, côté spectateur
    av = av if av.y < 0 else -av
    for q in p:
        g.append(lampe(q + (q - c).normalized() * .07 + av * .06, 0, (1, .58, .20), .05, 'regard'))
    g.append(lampe(c + av * 1.3 + Vector((0, 0, -.4)), 0, (1, .56, .20), .35, 'regard'))

    def lumiere(on):
        emission('oeil-cerf', (1, .46, .08) if on else (.012, .012, .010), 11 if on else 0)
        for o, k in zip(g, (5, 5, 70)):
            o.data.energy = k if on else 0
    return lumiere, dict(exposition=.55, bloom=1.0, seuil=.60, force=.60, rayon=11)


def pierres():
    """Les dix pierres, la nuit ; la lueur monte dans une seule."""
    from scenes import cercle_de_pierres
    FOG = (.016, .030, .042)
    relief('cercle', 225, 60, FOG, 9000)
    so = mat('lande', (.050, .050, .038), .96, bump=1, scale=11, var=.35)
    f = lambda X, Y: .06 * bruit2(X, Y, .55, 7) + .014 * bruit2(X, Y, 4, 8) - np.clip(-2.8 - Y, 0, 9) * .6 - np.clip(Y - 11, 0, 60) * .06 + .85 * bruit2(X, Y, .22, 11) * np.clip((Y - 10) / 7, 0, 1)
    _, X, Y, Z = terrain(f, -11, 11, -6, 24, 400, so, 'lande')
    P = cercle_de_pierres(5, (.10, 5.4), 2.62, .94, 9)
    semer(touffes('herbe', (.095, .100, .048), .07, .21, 26, 4, 1), X, Y, Z, (Y > -3.6) * np.exp(-np.clip(Y - 2, 0, 99) / 7) * (.35 + np.clip(bruit2(X, Y, 1.1, 5) + .8, 0, 2)), 11500, .5, 1.2, 1)
    semer(cailloux('cailloux', (.17, .165, .15)), X, Y, Z, (Y > -3.5) * (Y < 12) * 1.0, 60, .05, .22, 3, .4)
    ciel_degrade(NUIT, 1.0, etoiles=7.0, dens=120, voie=.10)
    sun(36, -48, 1.7, (.60, .78, 1), .01)
    panneau((3.8, -4.2, 4.0), (0, 4, 1), 60, (.50, .70, 1), 3)
    # d'un peu haut : les dix pierres se comptent, celle qui s'allume est au fond, dégagée
    cam((0, -8.5, 5.0), (0, 0, 3.50), 26, (L, H))
    q = P[5].location
    g = [lampe((q.x, q.y - .75, 1.25), 0, (1, .52, .16), .30, 'regard'), lampe((q.x, q.y - 2.2, .9), 0, (1, .52, .18), .5, 'regard')]

    def lumiere(on):
        for m in bpy.data.materials:
            if m.name.startswith('menhir-chaud'):
                m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 9 if on else 0
        for o, k in zip(g, (70, 95)):
            o.data.energy = k if on else 0
    return lumiere, dict(exposition=.75, bloom=.8, seuil=.62, force=.58)


EPREUVES = {f.__name__: f for f in (renard, cerf, pierres)}
POIDS = {'renard': 41.5}         # Ko au plus par image ; 43 pour les autres


def attenuer_joue(im, force=.40):
    """Renard : baisse de 40 % la tache de lune de la joue éloignée (contour en pixels de l'image finale), sans toucher à l'œil ni à la truffe."""
    from PIL import ImageDraw
    from scipy.ndimage import gaussian_filter
    m = Image.new('L', im.size, 0)
    d = ImageDraw.Draw(m)
    d.polygon([(346, 511), (369, 506), (371, 520), (360, 533), (357, 548), (350, 558), (345, 574), (335, 584), (322, 584), (314, 577), (327, 556), (331, 540), (336, 522)], fill=255)
    d.ellipse((333, 538, 351, 556), fill=0)       # œil
    d.ellipse((319, 582, 341, 600), fill=0)       # truffe
    a = np.asarray(im.convert('RGB')).astype(np.float32)
    clair = np.clip((a.max(2) - 60) / 45, 0, 1)   # seul le poil clair baisse : le relief du pelage reste
    froid = np.clip((a[..., 2] - a[..., 0]) / 25, 0, 1)      # seulement la lune : ni l'œil allumé ni le poil qu'il éclaire
    a *= 1 - (force * gaussian_filter(np.asarray(m) / 255.0, 1.8) * clair * froid)[..., None]
    return Image.fromarray((a + .5).clip(0, 255).astype(np.uint8))


RETOUCHE = {}                    # attenuer_joue visait la joue de l'ancien renard, en pixels : le nouveau n'en a pas besoin


def eclaircir_ombres(im, gamma=1.35, plein=.35, nul=.70):
    """Remonte les ombres sans toucher aux lumières : gain l^(1/gamma)/l (l = canal le plus fort), entier sous « plein », nul au-dessus de « nul »."""
    a = np.asarray(im.convert('RGB')).astype(np.float32) / 255
    m = np.maximum(a.max(2, keepdims=True), 1 / 255)
    part = np.clip((nul - m) / (nul - plein), 0, 1)
    a = a * (1 + (m ** (1 / gamma) / m - 1) * part)
    return Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8))


def livrer(n, suf, fin):
    """PNG calculé -> retouche éventuelle -> finition -> webp."""
    p = travail(f'ep-{n}{suf}.png')
    if n in RETOUCHE:
        q = travail(f'ep-{n}{suf}-retouche.png')
        RETOUCHE[n](Image.open(p)).save(q)
        p = q
    webp(finir(p, **fin), f'ep-{n}{suf}.webp', POIDS.get(n, 43))


if __name__ == '__main__':
    import argparse
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument('noms', nargs='*')
    a.add_argument('--essai', action='store_true')
    a.add_argument('--spp', type=int, default=0)
    a.add_argument('--zone', type=lambda t: [int(v) for v in t.split(',')], help='x0,y0,x1,y1 en pixels : ne calcule que ce détail')
    a.add_argument('--finir', action='store_true', help='reprend les PNG déjà calculés : retouche, finition et webp seulement')
    a.add_argument('--eclaircir', nargs=2, metavar=('IMAGE', 'RESULTAT'), help='remonte les ombres d une image déjà calculée')
    o = a.parse_args()
    if o.finir:
        for n in o.noms or EPREUVES:
            for suf in ('', '-regard'):
                livrer(n, suf, json.load(open(travail(f'ep-{n}.json'))))
        sys.exit()
    if o.eclaircir:
        eclaircir_ombres(Image.open(o.eclaircir[0])).save(o.eclaircir[1], 'WEBP', quality=82, method=6)
        sys.exit()
    for n in o.noms or EPREUVES:
        t = time.time()
        bpy.ops.wm.read_factory_settings(use_empty=True)
        lumiere, k = EPREUVES[n]()
        fin = {q: k.pop(q) for q in ('bloom', 'seuil', 'force', 'rayon', 'bas') if q in k}
        q = .4 if o.essai else 1
        rd = reglages_rendu(int(L * q), int(H * q), o.spp or (24 if o.essai else 60), **k).render
        rd.use_persistent_data = True
        if o.zone:
            x0, y0, x1, y1 = o.zone
            rd.use_border = rd.use_crop_to_border = True
            rd.border_min_x, rd.border_max_x, rd.border_min_y, rd.border_max_y = x0 / L, x1 / L, 1 - y1 / H, 1 - y0 / H
        for suf, on in (('', False), ('-regard', True)):
            lumiere(on)
            if o.zone:
                rendre(travail(f'zone-ep-{n}{suf}.png'))
                continue
            p = rendre(travail(f'{"essai-" if o.essai else ""}ep-{n}{suf}.png'))
            if o.essai:
                finir(p, **fin).save(p)
            else:
                json.dump(fin, open(travail(f'ep-{n}.json'), 'w'))
                livrer(n, suf, fin)
        print('ep', n, round(time.time() - t), 's en tout', flush=True)
