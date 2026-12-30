"""Comment chacun se tient quand il ne fait rien : le poids sur une jambe, les épaules lâchées, les coudes un peu pliés, la paume vers la cuisse, les doigts détendus. Puis une habitude propre à la personne.

Le souffle, le passage du poids d'une jambe à l'autre et le regard sont ajoutés par le jeu (village/jeu/vivant.mjs) : ici, presque rien ne bouge, pour que rien ne se répète.
"""
import math

import numpy as np

import habitants_village as HV

G = HV.G
rot, X, Y, Z, TAU = G.rot, G.X, G.Y, G.Z, G.TAU
DOIGTS = np.array(((10, 10, 6), (14, 20, 12), (19, 26, 15), (24, 30, 17), (29, 33, 18)))      # la main qui pend : l'index presque droit, l'auriculaire le plus replié


def base(c, t, al, qui=''):
    ch, a = c.tete['foot.L'][2], TAU * t
    r, b = math.sin(a), .10 + .55 * al['ecart']
    p = {'bassin': rot(Y, 4.6) @ rot(Z, 6), 'thorax': rot(Y, -4.4) @ rot(X, 3.4 - .5 * r) @ rot(Z, -5), 'tete': rot(Z, 3) @ rot(Y, 2.6) @ rot(X, 2 + .4 * r), 'origine': (-.030, .004, -.020)}
    for k, sg in (('L', 1), ('R', -1)):
        d = al.get('dehors', 0)
        p[f'bras.{k}'], p[f'avant.{k}'] = (sg * (.115 + d), .07 - .05 * sg, -1), (sg * (.015 + .6 * d), -.33 + .07 * sg - .01 * r, -1)
        p[f'paume.{k}'], p[f'doigts.{k}'], p[f'pouce.{k}'] = ((sg * -.02, -.24 + .05 * sg, -1), (-sg * .94, .30, -.10)), DOIGTS * (1.1 if sg > 0 else .9), 12.
        p[f'genou.{k}'], p[f'omoplate.{k}'] = (sg * .14, -1, 0), .6
    p['pied_vers.R'], p['pied.R'] = (-b * .66, .030, ch), ((-.24, -1, 0), Z)
    p['pied_vers.L'], p['pied.L'], p['genou.L'] = (b * 1.10, -.095, ch), ((.40, -1, 0), Z), (.30, -1, 0)
    return p


def isaure(c, p):
    """Une main posée sur l'autre, devant la ceinture : elle attend, elle écoute."""
    h = c.tete['upperleg01.R'][2]
    p['main_vers.R'], p['coude.R'], p['paume.R'] = (-.105, -.205, h + .085), (-.55, .85, -.6), ((.88, -.12, -.42), (.10, .98, .05))
    p['main_vers.L'], p['coude.L'], p['paume.L'] = (.090, -.232, h + .100), (.55, .85, -.6), ((-.88, -.10, -.46), (-.10, .98, -.05))
    p['doigts.R'], p['doigts.L'] = DOIGTS * .8, DOIGTS * .9


def tomaz(c, p):
    """La main gauche sur la ceinture, l'autre pend : le menuisier regarde son travail."""
    h = c.tete['upperleg01.R'][2]
    p['main_vers.L'], p['coude.L'], p['paume.L'], p['doigts.L'], p['pouce.L'] = (.232, -.085, h + .120), (1, .75, -.10), ((-.52, -.78, -.34), (-.80, .58, .10)), DOIGTS * 1.15, 14.


def hanche(*cotes, serre=1., haut=.120):
    """Une main, ou les deux, à la ceinture."""
    def f(c, p):
        h = c.tete['upperleg01.R'][2]
        for k in cotes:
            sg = 1 if k == 'L' else -1
            p[f'main_vers.{k}'], p[f'coude.{k}'], p[f'paume.{k}'], p[f'doigts.{k}'], p[f'pouce.{k}'] = (sg * .232 * serre, -.085, h + haut), (sg, .75, -.10), ((-.52 * sg, -.78, -.34), (-.80 * sg, .58, .10)), DOIGTS * 1.15, 14.
    return f


def miroir(f=None):
    """La même tenue sur l'autre jambe : à deux, personne ne se tient pareil."""
    S = np.diag((-1., 1, 1))

    def retourne(v):
        a = np.asarray(v, float)
        return S @ a @ S if a.shape == (3, 3) else a * (-1, 1, 1) if a.shape == (3,) else tuple(np.asarray(e, float) * (-1, 1, 1) for e in v) if a.shape == (2, 3) else v

    def g(c, p):
        if f:
            f(c, p)
        q = {k[:-1] + 'RL'[k[-1] == 'R'] if k.endswith(('.L', '.R')) else k: retourne(v) for k, v in p.items()}
        p.clear()
        p.update(q)
    return g


HABITUDES = dict(isaure=isaure, tomaz=tomaz, sacha=miroir(), cyprien=miroir(hanche('L')), anselme=miroir(isaure), ruben=hanche('R'), thais=miroir(hanche('L', 'R', serre=.9)), joren=hanche('L', 'R', serre=1.1), marthe=miroir(hanche('R', serre=.95)),
                 odile=isaure, solene=miroir(isaure), basile=hanche('R', serre=1.08), maia=miroir(), lison=miroir(isaure))              # Gil et Nine gardent la tenue simple


def debout(c, t, al, qui=''):
    p = base(c, t, al, qui)
    if qui in HABITUDES:
        HABITUDES[qui](c, p)
    return p


def prendre():
    """Tous les gestes qui partent de la station debout partent désormais de celle-ci."""
    G.debout = base
    return dict(debout=(debout, 6.0))
