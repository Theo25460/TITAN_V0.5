"""La marche du Grand Héron : un cycle de deux pas, calculé pour n'importe quelle phase (0 à 1). Le corps avance sans à-coup, le pied posé ne glisse pas,
la tête reste en arrière puis se projette, comme chez l'oiseau.

usage : marche.py essai   (huit phases vues de côté)
"""
from heron import *

FOULEE = .56            # longueur d'un cycle, en unités du héron
APPUI = .64             # part du cycle où un pied porte


def pied(p, cote):
    p = p % 1
    d = FOULEE * APPUI / 2
    if p < APPUI:
        q = p / APPUI
        return np.array([cote * .030, -d + 2 * d * q + .02, .008]), 0.0
    q = (p - APPUI) / (1 - APPUI)
    s = q * q * (3 - 2 * q)
    s = .35 * q + .65 * s
    haut = math.sin(math.pi * q ** .82) ** 1.15
    return np.array([cote * (.030 - .008 * haut), d - 2 * d * s + .02, .008 + .175 * haut]), min(1.0, 1.25 * math.sin(math.pi * q ** .75))


def poser(o, p, temps=None):
    """p : phase du cycle. Le socle du héron doit avancer de FOULEE × échelle par cycle."""
    q = (p * 2 + .12) % 1                                       # un hochement de tête par pas
    # la tête recule doucement par rapport au corps (elle est fixe dans le monde), puis se projette
    r = q / .70 if q < .70 else 1 - (lambda u: u * u * (3 - 2 * u))((q - .70) / .30)
    t = math.tau * p
    corps = np.array([.006 * math.sin(t), .006 * math.sin(2 * t), .009 * math.cos(2 * t + .7)])
    tete = np.array([.004 * math.sin(t + .4), -.075 + .105 * r, -.050 + .012 * math.sin(math.pi * r) + .004 * math.cos(2 * t)])
    o.poser(pieds={1: pied(p, 1), -1: pied(p + .5, -1)}, corps=corps, tangage=-1.5 + 1.2 * math.sin(2 * t + .5), roulis=1.8 * math.sin(t), tete=tete,
            regard=(3 * math.sin(t), 8 - 4 * r), temps=p if temps is None else temps)


if __name__ == '__main__':
    from commun_essai import planche
    bpy.ops.wm.read_factory_settings(use_empty=True)
    o = Heron(EFFACE, (0, 0, 0), 0, 1)
    planche(lambda i: poser(o, i / 8), 8, (3.2, -.02, .52), (0, -.06, .52), 60, (260, 400), 'gj-marche')
