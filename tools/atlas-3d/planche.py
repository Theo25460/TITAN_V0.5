"""Planche de toutes les images de la région 1, anciennes et nouvelles : planche-region1.jpg.

usage : planche.py      (lit ATLAS_PROTOTYPE et ATLAS_SORTIE ; une image absente est simplement sautée)
"""
from communs import *
from PIL import ImageDraw, ImageFont

FOND, TEXTE, DOUX = (19, 24, 26), (232, 226, 210), (150, 152, 146)
LARG = 2400


def cherche(nom):
    for d in (SORTIE, PROTOTYPE):
        for e in ('.webp', '.png', '.jpg'):
            p = os.path.join(d, nom + e)
            if os.path.exists(p):
                return p, d == SORTIE
    return None, None


def police(t):
    """Une police du système qui a les accents ; à défaut celle de Pillow, qui ne les a pas."""
    for n in ('DejaVuSans.ttf', 'LiberationSans-Regular.ttf', 'NotoSans-Regular.ttf', 'Arial.ttf'):
        try:
            return ImageFont.truetype(n, t)
        except OSError:
            pass
    return ImageFont.load_default(t)


def bande(titre, noms, h, damier=False):
    """Une rangée d'images de même hauteur, repliée sur la largeur de la planche."""
    ims = []
    for n in noms:
        im, neuf = (n[1], True) if isinstance(n, tuple) else (None, None)
        nom = n[0] if isinstance(n, tuple) else n
        if im is None:
            p, neuf = cherche(nom)
            if not p:
                continue
            im = Image.open(p)
        im = im.convert('RGBA')
        ims.append((nom, im.resize((max(1, round(im.width * h / im.height)), h), Image.LANCZOS), neuf))
    rangs, x = [[]], 0
    for q in ims:
        if x + q[1].width > LARG - 60 and rangs[-1]:
            rangs.append([])
            x = 0
        rangs[-1].append(q)
        x += q[1].width + 14
    B = Image.new('RGB', (LARG, 56 + len(rangs) * (h + 34)), FOND)
    d = ImageDraw.Draw(B)
    d.text((30, 14), titre, fill=TEXTE, font=police(26))
    for j, r in enumerate(rangs):
        x, y = 30, 56 + j * (h + 34)
        for nom, im, neuf in r:
            if damier:
                d.rectangle((x, y, x + im.width - 1, y + h - 1), fill=(44, 52, 54))
            B.paste(im, (x, y), im)
            d.text((x, y + h + 6), nom + ('' if neuf else '  (déjà faite)'), fill=TEXTE if neuf else DOUX, font=police(14))
            x += im.width + 14
    return B


def main():
    from perso import recolorer, AIDES, CAPES
    def pers(genre, c):
        return [(f'{genre}-{a}', recolorer(f'{genre}-{a}', CAPES[c[i % len(c)]])) for i, a in enumerate(AIDES) if os.path.exists(sortie(f'{genre}-{a}-fond.webp'))]
    couleurs = list(CAPES)
    pers_ = pers('perso', couleurs) + (['perso-renard'] if os.path.exists(sortie('perso-renard.webp')) else [])
    B = [bande('Carte', ['r-ruine', 'r-nuit', 'r-releve', 'pont-cordes', 'pont-bois'], 470),
         bande('Le pont : pierre, cordes, bois (détail)', ponts(), 300),
         bande('Scènes', ['sc-debut', 'sc-pont', 'sc-porte0', 'sc-porte', 'sc-clairiere', 'sc-halte', 'sc-bivouac', 'sc-atelier', 'sc-belvedere', 'sc-cercle', 'sc-ouvert', 'sc-refuge'], 800),
         bande('Épreuves : au repos, puis le regard', [f'ep-{n}{s}' for n in ('renard', 'cerf', 'pierres') for s in ('', '-regard')], 800),
         bande('Personnage : fond, cape et ombre recomposés avec six couleurs', ['sc-perso'] + pers_, 430, True),
         bande('Pions', ['token'] + pers('pion', couleurs), 240, True),
         bande('Objets', ['o-cloche', 'o-corde', 'o-gourde', 'o-lanterne', 'o-boussole', 'o-longuevue', 'o-lettres', 'o-engrenage', 'o-page', 'o-bocal', 'o-graine', 'o-broche', 'o-pierre', 'o-cle'], 210, True)]
    W = Image.new('RGB', (LARG, 90 + sum(b.height for b in B) + 20), FOND)
    ImageDraw.Draw(W).text((30, 26), 'Atlas, région 1 : la vallée de l’Aube', fill=TEXTE, font=police(40))
    y = 90
    for b in B:
        W.paste(b, (0, y))
        y += b.height
    p = sortie('planche-region1.jpg')
    W.save(p, quality=86)
    print('planche-region1.jpg', W.size, round(os.path.getsize(p) / 1000), 'Ko')


def ponts():
    z = (1560, 1120, 1960, 1440)
    r = []
    for n in ('r-releve', 'pont-cordes', 'pont-bois'):
        p, neuf = cherche(n)
        if p:
            r.append((n, Image.open(p).convert('RGB').crop(z)))
    return r


if __name__ == '__main__':
    main()
