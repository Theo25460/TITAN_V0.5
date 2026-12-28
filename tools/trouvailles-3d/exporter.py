"""Des rendus aux images du carnet : cadre au plus juste, réduit, écrit en webp avec sa transparence.

usage : exporter.py objets trouvaille…             →  assets/atlas/trouvailles/<nom>.webp (480 px, de près) et <nom>-p.webp (240 px, dans la grille)
        exporter.py compagnon nom=rendu…           →  assets/atlas/compagnon/<nom>.webp : un premier plan de renard.py --sol, 640 × 824, sans son paysage
        exporter.py paysages nom=rendu…            →  assets/atlas/compagnon/paysage-<nom>.webp : le lointain seul, de même cadre
        exporter.py planche dossier nom=rendu…     →  dossier/<nom>.webp : premier plan posé sur l'aube, pour regarder
"""
import os
import sys

from PIL import Image

T = os.environ['ATLAS_TRAVAIL']
IMAGES = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/atlas')
SCENE = (640, 824)


def cadrer(im, marge=.04):
    """le plus petit carré qui contient tout l'objet, et un peu d'air"""
    im = im.convert('RGBA')
    b = im.getchannel('A').point(lambda v: 255 if v > 10 else 0).getbbox()
    c = max(b[2] - b[0], b[3] - b[1]) * (1 + 2 * marge)
    x, y = (b[0] + b[2]) / 2, (b[1] + b[3]) / 2
    return im.crop((round(x - c / 2), round(y - c / 2), round(x + c / 2), round(y + c / 2)))


def ecrire(im, nom, taille, qualite):
    os.makedirs(os.path.dirname(nom), exist_ok=True)
    # Ce qui ne se voit pas ne pèse rien : les bords presque transparents d'un poil ou d'une ombre sont vidés.
    if im.mode == 'RGBA':
        im.putalpha(im.getchannel('A').point(lambda v: 0 if v < 4 else v))
    im.resize(taille, Image.LANCZOS).save(nom + '.webp', quality=qualite, alpha_quality=80, method=6)


def lire(nom, mode='RGBA'):
    return Image.open(os.path.join(T, nom + '.png')).convert(mode)


def main(genre, *a):
    if genre == 'planche':
        d, *a = a
    for n in a:
        nom, _, rendu = n.partition('=')
        if genre == 'objets':
            c = cadrer(lire(f't-{nom}'))
            ecrire(c, f'{IMAGES}/trouvailles/{nom}', (480, 480), 80)
            ecrire(c, f'{IMAGES}/trouvailles/{nom}-p', (240, 240), 78)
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
