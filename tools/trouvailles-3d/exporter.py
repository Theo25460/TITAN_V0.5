"""Des rendus aux images du carnet : cadre au plus juste, réduit, écrit en webp avec sa transparence.

usage : exporter.py objets trouvaille…             →  assets/atlas/trouvailles/<nom>.webp (480 px, de près) et <nom>-p.webp (240 px, dans la grille)
                                                      et <nom>-o.webp, son ombre
        exporter.py ombres trouvaille…             →  <nom>-o.webp seul (240 px), depuis <nom>.webp, sans rendu : ce qui reste à trouver, en gris, son relief en creux
        exporter.py compagnon nom=rendu…           →  assets/atlas/compagnon/<nom>.webp : un premier plan de renard.py --sol, 640 × 824, sans son paysage
        exporter.py paysages nom=rendu…            →  assets/atlas/compagnon/paysage-<nom>.webp : le lointain seul, de même cadre
        exporter.py planche dossier nom=rendu…     →  dossier/<nom>.webp : premier plan posé sur l'aube, pour regarder
"""
import os
import sys

import numpy as np
from PIL import Image, ImageFilter

T = os.environ.get('ATLAS_TRAVAIL', '')
IMAGES = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/atlas')
SCENE = (640, 824)


def cadrer(im, marge=.04):
    """le plus petit carré qui contient tout l'objet, et un peu d'air"""
    im = im.convert('RGBA')
    b = im.getchannel('A').point(lambda v: 255 if v > 10 else 0).getbbox()
    c = max(b[2] - b[0], b[3] - b[1]) * (1 + 2 * marge)
    x, y = (b[0] + b[2]) / 2, (b[1] + b[3]) / 2
    return im.crop((round(x - c / 2), round(y - c / 2), round(x + c / 2), round(y + c / 2)))


def ecrire(im, nom, taille, qualite, plafond=90_000):
    """plafond : les fines découpes (nervures d'une aile, poils) pèsent surtout par leur transparence ; on la simplifie d'abord, l'image ensuite"""
    os.makedirs(os.path.dirname(nom), exist_ok=True)
    # Ce qui ne se voit pas ne pèse rien : les bords presque transparents d'un poil ou d'une ombre sont vidés.
    if im.mode == 'RGBA':
        im.putalpha(im.getchannel('A').point(lambda v: 0 if v < 4 else v))
    im = im.resize(taille, Image.LANCZOS)
    for bords, q in ((80, qualite), (50, qualite), (25, qualite - 6), (10, qualite - 14)):
        im.save(nom + '.webp', quality=q, alpha_quality=bords, method=6)
        if os.path.getsize(nom + '.webp') <= plafond:
            return
    raise SystemExit(f'{nom} dépasse encore {plafond} octets')


def ombre(im, t=240):
    """Sa forme sans ses couleurs. Une ombre pleine fait un rond d'une monnaie et un carré d'une boussole : le relief reste, à la même force pour toutes."""
    p = np.asarray(im.resize((t, t), Image.LANCZOS), float) / 255
    a, dedans, rayon = p[..., 3], p[..., 3] > .6, 14 * t / 320
    flou = lambda x: np.asarray(Image.fromarray((np.clip(x, 0, 1) * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(rayon)), float) / 255

    def etendre(x):
        bas, haut = np.percentile(x[dedans], (3, 97))
        return np.clip((x - bas) / max(haut - bas, 1e-3), 0, 1)
    lumiere = (p[..., :3] @ [.2126, .7152, .0722]) ** .5
    details = lumiere - flou(lumiere * a) / np.maximum(flou(a), 1e-3)
    g = .3 + .7 * etendre(.35 * etendre(lumiere) + .65 * etendre(details))
    return Image.fromarray(np.dstack([g * 241, g * 243, g * 239, a * 255]).round().astype('uint8'))


def ecrire_ombre(im, nom):
    ombre(im).save(f'{IMAGES}/trouvailles/{nom}-o.webp', quality=40, alpha_quality=40, method=6)


def lire(nom, mode='RGBA'):
    return Image.open(os.path.join(T, nom + '.png')).convert(mode)


def main(genre, *a):
    if genre == 'planche':
        d, *a = a
    for n in a:
        nom, _, rendu = n.partition('=')
        if genre == 'objets':
            c = cadrer(lire(f't-{nom}'))
            ecrire(c, f'{IMAGES}/trouvailles/{nom}', (480, 480), 80, 44_000)
            ecrire(c, f'{IMAGES}/trouvailles/{nom}-p', (240, 240), 78, 14_000)
            ecrire_ombre(c, nom)
        elif genre == 'ombres':
            ecrire_ombre(Image.open(f'{IMAGES}/trouvailles/{nom}.webp').convert('RGBA'), nom)
        elif genre == 'compagnon':
            ecrire(lire(rendu), f'{IMAGES}/compagnon/{nom}', SCENE, 78)
        elif genre == 'paysages':
            ecrire(lire(rendu, 'RGB'), f'{IMAGES}/compagnon/paysage-{nom}', SCENE, 80)
        else:
            f = lire('loin').resize(lire(rendu).size, Image.LANCZOS)
            f.alpha_composite(lire(rendu))
            ecrire(f.convert('RGB'), f'{d}/{nom}', SCENE, 84)


if __name__ == '__main__':
    main(*sys.argv[1:])
