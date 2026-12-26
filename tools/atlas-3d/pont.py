"""Les deux variantes du pont relevé, raccordées au pixel dans r-releve (2560 x 1707, même caméra, même état de la carte).

usage : pont.py [--essai] [--spp N] [cordes] [bois]
On refait la carte de r-releve en remplaçant seulement l'ouvrage, on ne calcule que son rectangle, puis on le fond dans l'image d'origine.
Écrit pont-<variante>.png (image entière), pont-<variante>-crop.webp et pont-position.json (position exacte du rectangle).
"""
from communs import *
import json
import bpy
import land
import places
from human import mat, tube
from scipy.ndimage import gaussian_filter

L, H = 2560, 1707
ZONE = (1590, 1150, 1930, 1410)          # rectangle recalculé, en pixels de r-releve
DECOUPE = (1674, 1210, 1862, 1360)       # rectangle livré : tout ce qui change (x 1690 à 1843, y 1226 à 1343) et une marge
ETAT = {"lit": ["hameau", "pont", "halte", "refuge", "ilot", "montee", "atelier", "cercle"],
        "works": {"puits": 1, "salle": 1, "forge": 1, "pont": "pierre", "refuge": 1, "barque": 1, "tour": 1, "roue": 1, "archive": 1}, "open": True}
arches0 = places.arches
HASARD = land.rng.bit_generator.state, places.rn.bit_generator.state


def ouvrage(variante):
    """Remplace le pont de pierre : culées gardées, travée du milieu en cordes ou en bois. x le long du pont, unité = 100 m de la carte."""
    def arches(p, a, travees, larg, haut, m, gap=None):
        arches0(p, a, travees, larg, haut, m, gap=1)
        T, box = places.T, places.box
        r = np.random.default_rng(3)
        if variante == 'cordes':
            bo = mat('planche-cordes', (.36, .235, .125), .8, bump=.6, scale=14, var=.25)
            co = mat('corde', (.46, .36, .215), .9, var=.15)
            po = mat('poteau', (.20, .12, .065), .8, bump=.6, scale=12, var=.3)
            fl = lambda x: -.46 * (1 - (x / 1.02) ** 2)
            for x in np.linspace(-.98, .98, 21):
                box(T([(x, 0, haut + .03 + fl(x))], p, a)[0], (.062, .50, .030), bo, a + r.normal(0, .035), dz=.001)
            for s in (-1, 1):
                for dz, w in ((.36, .026), (.05, .020)):
                    tube('corde', T([(x, s * .27, haut + dz + fl(x) * (.86 if dz > .1 else 1)) for x in np.linspace(-1.04, 1.04, 24)], p, a), w, co)
                for x in np.linspace(-.90, .90, 13):
                    tube('suspente', T([(x, s * .27, haut + .05 + fl(x)), (x, s * .27, haut + .36 + fl(x) * .86)], p, a), .010, co)
                for q in (-1, 1):
                    tube('poteau', T([(q * 1.06, s * .29, haut - .10), (q * 1.08, s * .30, haut + .52)], p, a), .050, po)
                    tube('ancrage', T([(q * 1.07, s * .29, haut + .40), (q * 1.62, s * .30, haut + .10)], p, a), .020, co)
        else:
            bo = mat('tablier-bois', (.43, .280, .145), .78, bump=.7, scale=14, var=.22)
            ch = mat('charpente', (.27, .165, .085), .8, bump=.7, scale=12, var=.25)
            for i, x in enumerate(np.linspace(-1.22, 1.22, 27)):
                box(T([(x, 0, haut + .02)], p, a)[0], (.084, .84, .045), bo, a + r.normal(0, .012), dz=.001)
            for s in (-1, 1):
                tube('longeron', T([(-1.2, s * .30, haut - .05), (1.2, s * .30, haut - .05)], p, a), .070, ch)
                # ferme à poinçon et croix de garde-corps
                tube('lisse', T([(-1.24, s * .40, haut + .36), (1.24, s * .40, haut + .36)], p, a), .034, ch)
                for x in np.linspace(-1.2, 1.2, 7):
                    tube('montant', T([(x, s * .40, haut + .02), (x, s * .40, haut + .42)], p, a), .032, ch)
                for x0, x1 in zip(np.linspace(-1.2, 1.2, 7)[:-1], np.linspace(-1.2, 1.2, 7)[1:]):
                    tube('croix', T([(x0, s * .40, haut + .05), (x1, s * .40, haut + .34)], p, a), .018, ch)
                    tube('croix', T([(x0, s * .40, haut + .34), (x1, s * .40, haut + .05)], p, a), .018, ch)
                for q in (-1, 1):
                    tube('jambe', T([(q * .90, s * .30, haut - .95), (q * .20, s * .30, haut - .08)], p, a), .058, ch)
    return arches


def carte(variante, spp, essai):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    land.rng.bit_generator.state, places.rn.bit_generator.state = HASARD     # mêmes arbres, mêmes pierres que r-releve
    places.arches = ouvrage(variante) if variante else arches0
    land.scene(objects=True, state=ETAT)
    land.light()
    land.camera(L, H)
    sc = reglages_rendu(L, H, spp, False, .55)
    r = sc.render
    r.use_border = r.use_crop_to_border = True
    x0, y0, x1, y1 = ZONE
    r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = x0 / L, x1 / L, 1 - y1 / H, 1 - y0 / H
    return rendre(travail(f'pont-{variante or "pierre"}.png'))


def decalage(a, b, n=6):
    """Décalage entier (dx, dy) qui superpose le mieux a sur b, et sa corrélation."""
    a, b = (gaussian_filter(q.mean(2), 1) for q in (a, b))
    m = {}
    for dy in range(-n, n + 1):
        for dx in range(-n, n + 1):
            u = a[n:-n, n:-n]
            v = b[n + dy:b.shape[0] - n + dy, n + dx:b.shape[1] - n + dx]
            m[dx, dy] = np.corrcoef(u.ravel(), v.ravel())[0, 1]
    k = max(m, key=m.get)
    return k, m[k]


if __name__ == '__main__':
    import argparse
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument('variantes', nargs='*')
    a.add_argument('--spp', type=int, default=0)
    a.add_argument('--essai', action='store_true')
    o = a.parse_args()
    base = Image.open(os.path.join(PROTOTYPE, 'r-releve.webp')).convert('RGB')
    x0, y0, x1, y1 = ZONE
    ref = np.asarray(base.crop(ZONE)).astype(np.float32)
    spp = o.spp or (24 if o.essai else 64)
    # témoin : le pont de pierre recalculé doit se superposer à l'original
    t = np.asarray(Image.open(carte(None, spp, o.essai)).convert('RGB')).astype(np.float32)
    k, c = decalage(t, ref)
    print(f'témoin de pierre : décalage {k}, corrélation {c:.4f}, écart moyen {np.abs(t - ref).mean():.2f}/255', flush=True)
    for v in o.variantes or ('cordes', 'bois'):
        n = np.asarray(Image.open(carte(v, spp, o.essai)).convert('RGB')).astype(np.float32)
        # ne remplacer que ce qui change (ouvrage et ombre), bord fondu
        d = gaussian_filter(np.abs(n - t).max(2), 2.0)
        m = np.clip(gaussian_filter((d > 7).astype(np.float32), 4) * 2.4, 0, 1)
        Y, X = np.mgrid[0:n.shape[0], 0:n.shape[1]]
        m *= np.clip(np.minimum.reduce([X, Y, n.shape[1] - 1 - X, n.shape[0] - 1 - Y]) / 14, 0, 1)
        im = ref * (1 - m[..., None]) + n * m[..., None]
        im = Image.fromarray((np.clip(im, 0, 255) + .5).astype(np.uint8))
        if o.essai:
            im.save(travail(f'essai-pont-{v}.png'))
            continue
        plein = base.copy()
        plein.paste(im, (x0, y0))
        plein.save(sortie(f'pont-{v}.png'), optimize=True)
        hors = np.abs(np.asarray(plein).astype(int) - np.asarray(base)).max(2)
        hors[DECOUPE[1]:DECOUPE[3], DECOUPE[0]:DECOUPE[2]] = 0
        assert not hors.any(), 'le rectangle livré ne couvre pas tout le changement'
        plein.crop(DECOUPE).save(sortie(f'pont-{v}-crop.webp'), 'WEBP', quality=88, method=6)
        for f in (f'pont-{v}.png', f'pont-{v}-crop.webp'):
            print(f, round(os.path.getsize(sortie(f)) / 1000, 1), 'Ko', flush=True)
    if not o.essai:
        json.dump({'image': 'r-releve.webp', 'taille': [L, H], 'x': DECOUPE[0], 'y': DECOUPE[1], 'largeur': DECOUPE[2] - DECOUPE[0], 'hauteur': DECOUPE[3] - DECOUPE[1]}, open(sortie('pont-position.json'), 'w'))
