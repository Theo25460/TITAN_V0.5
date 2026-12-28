"""Des rendus aux images du carnet : cadre au plus juste, réduit, écrit en webp.

usage : exporter.py dossier trouvaille…            →  dossier/<nom>.webp (520 px) et dossier/<nom>-64.webp (128 px, montrée à 64)
        exporter.py dossier --ages nom=rendu…      →  dossier/age-<nom>.webp : le premier plan de renard.py --sol posé sur le relief d'aube.py --loin
        exporter.py dossier --tetes nom=rendu…     →  dossier/tete-<nom>.webp : le portrait, devant le même relief, plus flou
"""
import os
import sys

from PIL import Image, ImageFilter

T = os.environ['ATLAS_TRAVAIL']


def cadrer(im, marge=.04):
    """le plus petit carré qui contient tout l'objet, et un peu d'air"""
    im = im.convert('RGBA')
    b = im.getchannel('A').point(lambda v: 255 if v > 10 else 0).getbbox()
    c = max(b[2] - b[0], b[3] - b[1]) * (1 + 2 * marge)
    x, y = (b[0] + b[2]) / 2, (b[1] + b[3]) / 2
    return im.crop((round(x - c / 2), round(y - c / 2), round(x + c / 2), round(y + c / 2)))


def poser(rendu, zone=None, flou=0):
    im = Image.open(os.path.join(T, rendu + '.png')).convert('RGBA')
    f = Image.open(os.path.join(T, 'loin.png')).convert('RGB')
    f = (f.crop(zone) if zone else f).resize(im.size, Image.LANCZOS).filter(ImageFilter.GaussianBlur(flou)).convert('RGBA')
    f.alpha_composite(im)
    return f.convert('RGB')


def main(d, *a):
    os.makedirs(d, exist_ok=True)
    genre = a[0] if a[0].startswith('--') else ''
    for n in a[1:] if genre else a:
        nom, _, rendu = n.partition('=')
        if genre == '--ages':
            poser(rendu).resize((640, 824), Image.LANCZOS).save(f'{d}/age-{nom}.webp', quality=84, method=6)
        elif genre == '--tetes':
            poser(rendu, (90, 190, 560, 660), 7).resize((520, 520), Image.LANCZOS).save(f'{d}/tete-{nom}.webp', quality=86, method=6)
        else:
            c = cadrer(Image.open(os.path.join(T, f't-{nom}.png')))
            c.resize((520, 520), Image.LANCZOS).save(f'{d}/{nom}.webp', quality=84, method=6)
            c.resize((128, 128), Image.LANCZOS).save(f'{d}/{nom}-64.webp', quality=82, method=6)


if __name__ == '__main__':
    main(*sys.argv[1:])
