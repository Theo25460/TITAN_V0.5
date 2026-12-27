"""Les habitants du hameau : silhouettes naturelles, petites dans le décor, chacune occupée à quelque chose.

  python3 habitants.py [nom…]      modèles, dans travail/blend/h-<nom>.blend
  python3 habitants.py --voir      planche de contrôle, travail/habitants.png

Le corps vient de MPFB2 (CC0), comme pour les personnages de l'histoire (personnages.py) ; les habits sont construits ici.
"""
import math
import os
import sys
import time

import bpy
import numpy as np
from communs import travail
from decors import boite, ciel_degrade, importer, roche
from personnages import Personne, chignon, cheveux_courts, cuir_chevelu, pose_debout, poing, semis, poils
from human import grid, mat, mesh, tube
from scene import cam, sun
import human

X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)


class Habitant(Personne):
    """Un corps ordinaire : âge, carrure et teint varient d'une personne à l'autre."""

    def __init__(s, sexe='female', age=0.0, muscle='averagemuscle', poids='averageweight', teint=(.7, .3, 0), peau=(.36, .20, .125)):
        cibles = []
        for a, w in (('young', 1 - age), ('old', age)):
            if w > 0:
                cibles += [(f'macrodetails/{o}-{sexe}-{a}', w * t) for o, t in zip(('caucasian', 'african', 'asian'), teint) if t] + [(f'macrodetails/universal-{sexe}-{a}-{muscle}-{poids}', w)]
        V, F, G, grp = human.load(cibles)
        s.V, s.grp, s.teinte = V, grp, peau
        s.H = V[list(grp['body']), 2].max()
        from personnages import Squelette
        s.R = Squelette(V, grp)
        s.corps = [f for f, g in zip(F, G) if g == 'body']
        s.moule = [f for f, g in zip(F, G) if g == 'helper-tights']
        s.bod = np.array(sorted(grp['body']))
        s.objets = {}

    def draper(s, tours=26):
        """L'étoffe ne suit pas les muscles : elle se tend d'une bosse à l'autre. On lisse le corps, sans jamais passer sous la peau."""
        n = len(s.Q)
        A = np.concatenate([np.array([(f[i], f[(i + 1) % len(f)]) for i in range(len(f))]) for f in s.moule])
        A = np.concatenate([A, A[:, ::-1]])
        d = np.maximum(np.bincount(A[:, 0], minlength=n), 1)[:, None]
        moyenne = lambda P: np.stack([np.bincount(A[:, 0], P[A[:, 1], i], n) for i in range(3)], 1) / d
        la = np.bincount(A[:, 0], minlength=n) > 0
        P, N = s.Q.copy(), s.NQ.copy()
        for _ in range(tours):
            P[la] = (.35 * P + .65 * moyenne(P))[la]
            P += N * np.maximum(0, ((s.Q - P) * N).sum(1))[:, None]
        for _ in range(3):
            P[la] = (.5 * P + .5 * moyenne(P))[la]
            N[la] = moyenne(N)[la]
        N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-6)
        s.D, s.ND = P, N

    def habiller(s, **k):
        s.vetir(**k)
        s.draper()
        # la chemise et le pantalon sont refaits sur l'étoffe tendue : manches et jambes un peu larges
        for o in (s.chem, s.pant):
            bpy.data.objects.remove(o)
        H, manches = s.H, k.get('manches')
        s.pant = mesh('pantalon', s.D + s.ND * .012, [f for f in s.moule if s.cz(f) < .60 * H and abs(s.ax(f)) < .25], bpy.data.materials['toile'], sub=1)
        s.chem = mesh('chemise', s.D + s.ND * .015, [f for f in s.moule if s.cz(f) >= .57 * H and (manches is None or abs(s.ax(f)) < manches)], s.lin, sub=1)
        b = s.peau.data.materials[0].node_tree.nodes['Principled BSDF']
        for l in list(b.inputs['Base Color'].links):
            s.peau.data.materials[0].node_tree.links.remove(l)
        b.inputs['Base Color'].default_value = (*s.teinte, 1)
        return s

    def bassin(s):
        return s.os('pelvis')

    def jupe(s, col, bas=.17, ampl=.27, avant=0.0, nom='jupe', plis=13, graine=0, ouvre=None, recul=0.0, taille=.615, jeu=.016, bande=True):
        """Une jupe froncée, montée sur une ceinture qui épouse la taille ; ouvre=(a0, a1) n'en garde qu'un secteur : c'est un tablier."""
        r = np.random.default_rng(graine)
        q = s.bassin()
        z0 = q[2] + taille * s.H - s.R.head['pelvis'][2]
        n, k = 160, 34
        a = np.linspace(*(ouvre or (0, 2 * math.pi)), n, endpoint=bool(ouvre))
        T = s.D[np.unique(np.concatenate([np.asarray(f) for f in s.moule if abs(s.ax(f)) < .2]))]
        T = T[np.abs(T[:, 2] - z0) < .035]
        c = (T[:, :2].max(0) + T[:, :2].min(0)) / 2                            # le tour de taille de cette personne, dans cette pose
        d, b = np.hypot(T[:, 0] - c[0], T[:, 1] - c[1]), np.arctan2(T[:, 1] - c[1], T[:, 0] - c[0])
        tour = np.array([d[np.abs((b - t + np.pi) % (2 * np.pi) - np.pi) < .32].max(initial=np.median(d)) for t in a])
        for _ in range(6):
            v = np.pad(tour, 1, mode='edge' if ouvre else 'wrap')
            tour = (v[:-2] + 2 * v[1:-1] + v[2:]) / 4
        tour = tour + .016 + jeu
        ph = r.uniform(0, 6.28, 4)
        P = np.zeros((k, n, 3))
        for i, t in enumerate(np.linspace(0, 1, k)):
            f = .62 * (1 - (1 - min(1, t * 1.6)) ** 2) + .38 * t
            pl = (.003 + .024 * t) * (np.sin(plis * a + ph[0] + .8 * np.sin(3 * a + ph[1])) + .5 * np.sin(5 * a + ph[2]))
            P[i, :, 0] = c[0] + (q[0] - c[0]) * t + np.cos(a) * (tour + (ampl * 1.10 - tour) * f + pl)
            P[i, :, 1] = c[1] + (q[1] - c[1]) * t + np.sin(a) * (tour + (ampl * .92 - tour) * f + pl) - avant * t ** 1.4 + recul * t
            P[i, :, 2] = z0 + (bas - z0) * t + .006 * t * np.sin(2 * a + ph[3])
        m = mat(nom, col, .92, sheen=.25, bump=.5, scale=110, dirt=(0, .30), var=.14)
        o = grid(nom, P, m, close=not ouvre)
        o.modifiers.new('t', 'SOLIDIFY').thickness = .005
        o.modifiers.new('s', 'SUBSURF').render_levels = 1
        if bande:
            tube(nom + '-ceinture', [tuple(p + np.array([0, 0, .004])) for p in P[0]], .013, m, not ouvre)
        return s

    def tablier(s, col, bas=.34, bavette=True, nom='tablier', ampl=.30, graine=5, ouvre=(-2.60, -.54), **k):
        """Posé sur une jupe : la même graine donne les mêmes plis, le tablier les suit."""
        s.jupe(col, bas, ampl, nom=nom, ouvre=ouvre, graine=graine, jeu=.036, **k)
        if bavette:
            m = bpy.data.materials.get(nom) or mat(nom, col, .9)
            ok = lambda f: .60 * s.H < s.cz(f) < .765 * s.H and abs(s.ax(f)) < .105 and np.mean([s.NV[i, 1] for i in f]) < -.35
            mesh(nom + '-bavette', s.D + s.ND * .030, [f for f in s.moule if ok(f)], m, sub=1)
        return s

    def gilet(s, col, bas=.56, nom='gilet', ouvert=.028):
        ok = lambda f: bas * s.H < s.cz(f) < .815 * s.H and abs(s.ax(f)) < .165 and not (abs(s.ax(f)) < ouvert and np.mean([s.NV[i, 1] for i in f]) < -.2)
        o = mesh(nom, s.D + s.ND * .027, [f for f in s.moule if ok(f)], mat(nom, col, .93, sheen=.3, bump=.6, scale=80, var=.15), sub=1)
        o.modifiers.new('t', 'SOLIDIFY').thickness = .006
        return s

    def chale(s, col, nom='chale'):
        """Châle noué : les épaules couvertes, la pointe dans le dos."""
        ok = lambda f: (s.cz(f) > .715 * s.H + abs(s.ax(f)) * .10 if np.mean([s.NV[i, 1] for i in f]) < 0 else s.cz(f) > .60 * s.H + abs(s.ax(f)) * .85) and abs(s.ax(f)) < .27 and s.cz(f) < .845 * s.H
        o = mesh(nom, s.D + s.ND * .040, [f for f in s.moule if ok(f)], mat(nom, col, .96, sheen=.5, bump=.9, scale=60, var=.2), sub=1)
        o.modifiers.new('t', 'SOLIDIFY').thickness = .010
        return s

    def ceinture(s, col=(.07, .035, .018)):
        ok = lambda f: .585 * s.H < s.cz(f) < .612 * s.H and abs(s.ax(f)) < .2
        mesh('ceinture', s.D + s.ND * .030, [f for f in s.moule if ok(f)], mat('ceinture', col, .5), sub=1)
        return s

    def foulard(s, col, nom='foulard'):
        """Un carré noué sur la nuque : il couvre les cheveux."""
        F = cuir_chevelu(s, -.012)
        P = s.Q + s.NQ * .014
        m = mat(nom, col, .92, sheen=.3, bump=.5, scale=90, var=.18)
        mesh(nom, P, F, m, sub=1).modifiers.new('t', 'SOLIDIFY').thickness = .004
        hx, hy, top = s.tete()
        for g in (-1, 1):
            tube('noeud', [(hx + g * .01, hy + .098, top - .165), (hx + g * .035, hy + .125, top - .185), (hx + g * .045, hy + .13, top - .235)], .011, m)
        return s

    def paille(s, col=(.52, .38, .18), bord=.215, ruban=(.12, .04, .03)):
        """Chapeau de paille, large, un peu déformé."""
        hx, hy, top = s.tete()
        prof = [(bord, -.022), (bord * .82, -.004), (.125, .010), (.110, .022), (.106, .062), (.088, .092), (.05, .104), (.002, .102)]
        hh = top - .086
        P = np.array([[(hx + math.cos(t) * r, hy + .006 + math.sin(t) * r * 1.07, hh + z + (.018 * math.sin(2 * t + 1) + .008 * math.sin(5 * t)) * max(0, (r - .12) / .1))
                       for t in np.linspace(0, 6.283, 64, endpoint=False)] for r, z in prof])
        o = grid('chapeau-paille', P, mat('chapeau-paille', col, .9, bump=.9, scale=120, var=.2), close=True)
        o.modifiers.new('t', 'SOLIDIFY').thickness = .005
        o.modifiers.new('s', 'SUBSURF').render_levels = 1
        tube('ruban', [(hx + .112 * math.cos(t), hy + .006 + .112 * 1.07 * math.sin(t), hh + .032) for t in np.linspace(0, 6.28, 40)], .010, mat('ruban', ruban, .8), True)
        return s

    def bonnet(s, col, nom='bonnet'):
        F = cuir_chevelu(s, .012)
        o = mesh(nom, s.Q + s.NQ * .017, F, mat(nom, col, .98, sheen=.5, bump=1, scale=55, var=.2), sub=1)
        o.modifiers.new('t', 'SOLIDIFY').thickness = .006
        return s

    def barbe(s, col, n=5200, longueur=.035):
        """La barbe : des poils courts sur les joues et le menton."""
        h = s.R.head['head'][2]
        ok = lambda f: s.V[f].mean(0)[2] < h + .032 - .35 * max(0, -(s.V[f].mean(0)[1] + .10)) and s.V[f].mean(0)[2] > h - .062 and s.V[f].mean(0)[1] < -.035 and abs(s.V[f].mean(0)[0]) < .085
        F = [f for f in s.corps if ok(f)]
        m = mat('barbe', col, .7, var=.3)
        r = np.random.default_rng(8)
        P, N = semis(s.Q, F, n, r)
        d = N * .5 + np.array([0, -.12, -.8]) + r.normal(0, .16, (n, 3))
        d /= np.linalg.norm(d, axis=1, keepdims=True)
        l = longueur * r.uniform(.5, 1.2, n)[:, None]
        poils('barbe', np.stack([P + d * l * q for q in (0, .4, .75, 1)], 1), m, .0008)
        return s


# ------------------------------------------------------------------ ce qu'ils portent
def panier(p, r=.17, h=.17, plein=None):
    m = mat('osier', (.30, .185, .085), .85, bump=1, scale=70, var=.3)
    x, y, z = p
    P = np.array([[(x + math.cos(t) * r * (.78 + .22 * q) * (1 + .012 * (-1) ** (i + j)), y + math.sin(t) * r * .8 * (.78 + .22 * q) * (1 + .012 * (-1) ** (i + j)), z + h * q)
                   for j, t in enumerate(np.linspace(0, 6.283, 40, endpoint=False))] for i, q in enumerate(np.linspace(0, 1, 14))])
    grid('panier', P, m, close=True).modifiers.new('t', 'SOLIDIFY').thickness = .008
    tube('bord', [(x + math.cos(t) * r, y + math.sin(t) * r * .8, z + h) for t in np.linspace(0, 6.283, 40)], .011, m, True)
    tube('anse', [(x + math.cos(t) * r * .98, y, z + h + math.sin(t) * r * 1.05) for t in np.linspace(0, math.pi, 20)], .010, m)
    g = np.random.default_rng(3)
    c = {'pommes': (.42, .06, .03), 'pain': (.42, .21, .075), 'herbes': (.09, .16, .05)}.get(plein)
    if c:
        mm = mat('plein-' + plein, c, .6, var=.35, bump=.3, scale=30)
        for i in range(22):
            a, q = g.uniform(0, 6.28), math.sqrt(g.uniform(0, .72))
            t = (.07, .07, .065) if plein == 'pommes' else (.19, .09, .08) if plein == 'pain' else (.05, .13, .05)
            roche((x + math.cos(a) * r * q, y + math.sin(a) * r * .8 * q, z + h * .93 + g.uniform(-.01, .035)), t, mm, i, 3, .02)


def seau(p, main):
    m = mat('douelle', (.20, .125, .065), .8, bump=.8, scale=20, var=.3)
    fer = mat('fer-seau', (.05, .048, .045), .5, .8)
    x, y, z = p
    P = np.array([[(x + math.cos(t) * r, y + math.sin(t) * r, z + q) for t in np.linspace(0, 6.283, 28, endpoint=False)] for r, q in ((.002, .01), (.115, .0), (.145, .27), (.130, .27), (.128, .22), (.002, .22))])
    grid('seau', P, m, close=True)
    for q, r in ((.05, .123), (.20, .140)):
        tube('cercle', [(x + math.cos(t) * r, y + math.sin(t) * r, z + q) for t in np.linspace(0, 6.283, 28)], .006, fer, True)
    tube('anse', [(x + math.cos(t) * .14, y, z + .26 + math.sin(t) * (main[2] - z - .26)) for t in np.linspace(0, math.pi, 18)], .005, fer)


def manche(a, b, r=.015, col=(.16, .10, .055)):
    m = mat('manche', col, .75, bump=.7, scale=26, var=.3)
    a, b = np.array(a, float), np.array(b, float)
    tube('manche', [tuple(a + (b - a) * q) for q in np.linspace(0, 1, 12)], r, m)


# ------------------------------------------------------------------ poses
def marche(p, k=1.0, bras=True):
    rot = {'spine_01': [(X, 3)], 'spine_02': [(X, 2), (Z, 3 * k)], 'neck_01': [(X, 2)], 'head': [(X, 1)], 'thigh_r': [(X, 20 * k)], 'calf_r': [(X, -8 * k)], 'foot_r': [(X, 4)],
           'thigh_l': [(X, -15 * k)], 'calf_l': [(X, -22 * k)], 'foot_l': [(X, -12 * k)]}
    if bras:
        rot.update(upperarm_r=[(Y, -38), (X, -16 * k)], lowerarm_r=[(X, 14)], upperarm_l=[(Y, 38), (X, 18 * k)], lowerarm_l=[(X, 26)])
    poing(rot, 'r', .5)
    poing(rot, 'l', .5)
    return rot


def debout(p, tete=0, hanche=2):
    """Debout, le poids sur une jambe : bassin penché, épaules qui compensent."""
    rot = pose_debout(p)
    rot.update(pelvis=[(Y, hanche)], spine_01=[(Y, -hanche * .8)], spine_03=[(Y, -hanche * .6), (X, 2)], thigh_l=[(Y, -5 - hanche), (X, 8), (Z, 10)], calf_l=[(X, -10)], thigh_r=[(Y, 2 - hanche), (X, 0)], calf_r=[],
               upperarm_r=[(Y, -36), (X, 4)], upperarm_l=[(Y, 36), (X, 6)], head=[(X, 3), (Z, tete), (Y, hanche * .8)])
    poing(rot, 'r', .45)
    poing(rot, 'l', .45)
    return rot


# ------------------------------------------------------------------ les dix
def odile():
    """Celle qui part tôt et revient à pied : tunique courte sur un pantalon et des bottes, panier au bras, bâton."""
    p = Habitant('female', .15, teint=(.6, .4, 0), peau=(.22, .115, .065))
    rot = marche(p, .5)
    ik = {'bras_l': ((.235, -.17, 1.06), (1, .6, -.4)), 'bras_r': ((-.36, -.20, 1.02), (-.6, 1, -.2))}
    p.poser(rot, ik).habiller(pantalon=(.085, .070, .052), chemise=(.46, .42, .34))
    p.jupe((.075, .125, .150), .52, .215, nom='tunique', plis=9).gilet((.075, .125, .150), .58, ouvert=0).chale((.30, .165, .045))
    chignon(p, (.028, .020, .016))
    h = p.main('r')
    manche((h[0] - .01, h[1] - .10, .0), (h[0] - .005, h[1] + .02, 1.42), .014)
    m = p.os('lowerarm_l')
    q = (p.os('lowerarm_l') + p.os('hand_l')) / 2
    panier((q[0] + .02, q[1], q[2] - .36), .17, .16, 'pommes')


def tomaz():
    """Le charpentier : une poutrelle sur l'épaule."""
    p = Habitant('male', .1, 'maxmuscle', 'averageweight', (.8, .2, 0), (.34, .18, .105))
    rot = marche(p, .8)
    rot['head'] = [(Z, 14), (X, 3)]
    ik = {'bras_r': ((-.235, -.36, 1.50), (-1, -.4, -.8)), 'bras_l': ((.30, -.22, 1.02), (.6, 1, 0))}
    p.poser(rot, ik).habiller(manches=.40, pantalon=(.105, .085, .062), chemise=(.40, .34, .25)).gilet((.080, .062, .042)).ceinture()
    cheveux_courts(p, (.060, .034, .018))
    p.barbe((.075, .042, .022))
    s_ = p.os('upperarm_r')
    boite((s_[0] - .015, s_[1] - .20, s_[2] + .115), (.15, 2.7, .09), mat('poutrelle', (.40, .26, .13), .8, bump=.8, scale=18, var=.25), (-4, 0, 3), .008)


def perrine():
    """L'aînée : elle connaît les plantes et prend son temps."""
    p = Habitant('female', 1.0, 'minmuscle', 'averageweight', (.9, .1, 0), (.40, .24, .165))
    rot = debout(p, -16)
    rot['spine_02'], rot['neck_01'] = [(X, 7)], [(X, 6)]
    ik = {'bras_l': ((.12, -.28, 1.0), (1, .5, -.3)), 'bras_r': ((-.08, -.29, 1.03), (-1, .5, -.3))}
    p.poser(rot, ik).habiller(chemise=(.32, .30, .29)).jupe((.105, .060, .085), .15, .29, graine=3).tablier((.44, .41, .35), .36, False, ampl=.325, graine=3).chale((.16, .20, .15))
    chignon(p, (.46, .45, .43))
    panier((.03, -.27, .84), .15, .13, 'herbes')


def gil():
    """Le pêcheur : chapeau de paille, la rame à la main."""
    p = Habitant('male', .55, 'averagemuscle', 'averageweight', (.7, .1, .2), (.30, .155, .09))
    rot = debout(p, 12, -2.5)
    ik = {'bras_r': ((-.40, -.16, 1.28), (-1, .4, -.6))}
    p.poser(rot, ik).habiller(manches=.42, pantalon=(.070, .085, .100), chemise=(.46, .43, .36)).gilet((.105, .115, .120))
    cheveux_courts(p, (.26, .24, .22))
    p.barbe((.34, .32, .30)).paille()
    h = p.main('r')
    manche((h[0], h[1] - .01, .35), (h[0], h[1] - .01, 2.15), .019, (.28, .19, .11))
    boite((h[0], h[1] - .01, .28), (.13, .028, .55), mat('pale', (.28, .19, .11), .75, bump=.6, scale=18, var=.3), (0, 0, 20), .012)


def lison():
    """La boulangère : foulard, tablier fariné, une planche de pains."""
    p = Habitant('female', .35, 'averagemuscle', 'maxweight', (1, 0, 0), (.42, .235, .16))
    rot = debout(p, 10, 2)
    ik = {'bras_l': ((.215, -.36, 1.08), (1, .5, -.6)), 'bras_r': ((-.215, -.36, 1.08), (-1, .5, -.6))}
    p.poser(rot, ik).habiller(manches=.43, chemise=(.50, .45, .37)).jupe((.24, .115, .060), .17, .33, graine=6).tablier((.62, .58, .50), .34, ampl=.37, graine=6)
    p.foulard((.52, .47, .38))
    boite((0, -.44, 1.075), (.62, .30, .022), mat('planche-pain', (.33, .22, .12), .8, bump=.6, scale=18, var=.2))
    m = mat('pain', (.42, .20, .070), .7, var=.3, bump=.4, scale=26)
    for i, (x, y) in enumerate(((-.2, -.46), (0, -.42), (.2, -.46), (-.1, -.36), (.11, -.52))):
        roche((x, y, 1.125), (.18, .14, .095), m, i, 3, .02)


def sacha():
    """Celui qui organise les jeux et les fêtes : une lanterne levée, une corde roulée sur l'épaule."""
    p = Habitant('male', 0, 'averagemuscle', 'minweight', (.2, .1, .7), (.38, .215, .13))
    rot = debout(p, 14, -3)
    ik = {'bras_r': ((-.30, -.36, 1.44), (-1, .3, -.6))}
    p.poser(rot, ik).habiller(manches=.44, pantalon=(.12, .10, .075), chemise=(.13, .22, .19)).ceinture()
    cheveux_courts(p, (.020, .015, .013), longueur=.028)
    h, fer = p.main('r'), mat('fer-lanterne', (.05, .046, .042), .5, .8)
    x, y, z = h[0], h[1] - .02, h[2] - .34
    boite((x, y, z), (.13, .13, .02), fer, biseau=.004)
    boite((x, y, z + .20), (.14, .14, .025), fer, biseau=.006)
    boite((x, y, z + .10), (.085, .085, .16), mat('flamme-lanterne', (.9, .5, .16), .6), biseau=.01)
    for a in (-.055, .055):
        for b in (-.055, .055):
            tube('montant', [(x + a, y + b, z), (x + a, y + b, z + .20)], .006, fer)
    tube('anse', [(x + .05 * math.cos(t), y, z + .21 + .11 * math.sin(t)) for t in np.linspace(0, math.pi, 14)], .005, fer)
    e = p.os('upperarm_l')
    corde = mat('corde', (.34, .26, .15), .9, bump=.8, scale=80, var=.2)
    for k in range(4):
        tube('corde', [(e[0] - .03 + .012 * k + .10 * math.sin(t) * .5, e[1] + (.15 + .006 * k) * math.cos(t), e[2] - .10 + .19 * math.sin(t)) for t in np.linspace(0, 6.283, 40)], .010, corde, True)


def marthe():
    """La jardinière : chapeau, bêche, manches relevées."""
    p = Habitant('female', .4, 'maxmuscle', 'averageweight', (.5, .5, 0), (.20, .10, .058))
    rot = debout(p, -10, 3)
    ik = {'bras_r': ((-.15, -.32, 1.12), (-1, .3, -.5)), 'bras_l': ((-.06, -.33, .99), (1, .4, -.4))}
    p.poser(rot, ik).habiller(manches=.42, pantalon=(.080, .070, .050), chemise=(.30, .38, .42)).tablier((.30, .24, .15), .60, ampl=.20, ouvre=(-2.35, -.79)).paille(bord=.235, ruban=(.06, .09, .12))
    chignon(p, (.03, .022, .018))
    h = p.main('r')
    manche((h[0] + .03, h[1], .22), (h[0] + .01, h[1], 1.18), .016)
    boite((h[0] + .03, h[1], .12), (.18, .02, .26), mat('beche', (.07, .068, .065), .45, .8), (0, 0, 0), .006)


def joren():
    """Celui qui puise : deux seaux, bonnet de laine."""
    p = Habitant('male', .25, 'maxmuscle', 'maxweight', (1, 0, 0), (.42, .23, .155))
    rot = marche(p, .6, False)
    rot.update(upperarm_r=[(Y, -30)], upperarm_l=[(Y, 30)], lowerarm_r=[(X, 6)], lowerarm_l=[(X, 6)])
    poing(rot, 'r')
    poing(rot, 'l')
    p.poser(rot).habiller(pantalon=(.055, .050, .048), chemise=(.36, .40, .42)).gilet((.115, .070, .040)).bonnet((.075, .11, .13)).barbe((.22, .11, .045))
    for c in 'rl':
        h = p.main(c)
        seau((h[0], h[1], h[2] - .50), h)


def assise(sexe, haut, bas, teint=(.8, .2, 0), peau=(.36, .20, .125), cheveux=(.05, .03, .02), age=.2, geste=0):
    """Assis sur un banc de 45 cm, tourné vers la conversation."""
    p = Habitant(sexe, age, teint=teint, peau=peau)
    pz = p.R.head['pelvis'][2]
    dz = .55 - pz
    rot = {'spine_01': [(X, 6)], 'spine_02': [(X, 5)], 'spine_03': [(X, 3)], 'head': [(X, -2), (Z, 26 if geste else -20)]}
    poing(rot, 'r', .4)
    poing(rot, 'l', .4)
    ik = {'jambe_r': ((-.14, -.46, .085), (-.12, -1, .9)), 'jambe_l': ((.15, -.40, .085), (.12, -1, .9)),
          'bras_r': ((-.24, -.44, .92) if geste else (-.13, -.38, .66), (-1, .3, -.4)), 'bras_l': ((.14, -.36, .66), (1, .3, -.4))}
    p.poser(rot, ik, {'foot_r': [(Z, 0)], 'foot_l': [(Z, 0)]}, decal=(0, 0, dz)).habiller(pantalon=bas, chemise=haut)
    if sexe == 'female':
        chignon(p, cheveux)
    else:
        cheveux_courts(p, cheveux)
    return p


def tomaz_libre():
    """Le charpentier sans sa poutre, une chope à la main."""
    p = Habitant('male', .1, 'maxmuscle', 'averageweight', (.8, .2, 0), (.34, .18, .105))
    rot = debout(p, 14, 3)
    p.poser(rot, {'bras_r': ((-.16, -.34, 1.22), (-1, .4, -.6))}).habiller(manches=.40, pantalon=(.105, .085, .062), chemise=(.40, .34, .25)).gilet((.080, .062, .042)).ceinture()
    cheveux_courts(p, (.060, .034, .018))
    p.barbe((.075, .042, .022))
    h = p.main('r')
    tube('chope', [(h[0], h[1] - .05, h[2] - .05), (h[0], h[1] - .05, h[2] + .08)], .040, mat('chope', (.20, .12, .06), .7))


def marthe_libre():
    """La jardinière un soir de fête : jupe, châle, sans outil."""
    p = Habitant('female', .4, 'maxmuscle', 'averageweight', (.5, .5, 0), (.20, .10, .058))
    p.poser(debout(p, -12, 3), {'bras_l': ((.10, -.27, 1.10), (1, .4, -.5)), 'bras_r': ((-.10, -.25, 1.06), (-1, .4, -.5))}).habiller(chemise=(.42, .35, .26)).jupe((.10, .15, .11), .17, .31, graine=11).chale((.42, .27, .08))
    chignon(p, (.03, .022, .018))


def danse(sexe, haut, bas, sens, **k):
    p = Habitant(sexe, .1, **k)
    rot = marche(p, .55 * sens, False)
    rot['spine_03'] = [(Y, 5 * sens)]
    rot['head'] = [(Z, 18 * sens), (Y, -6 * sens)]
    ik = {'bras_r': ((-.52, -.24, 1.32), (-.6, .4, -1)), 'bras_l': ((.52, -.24, 1.32), (.6, .4, -1))}
    p.poser(rot, ik).habiller(manches=.44, pantalon=bas, chemise=haut)
    return p


def danse_a():
    p = danse('female', (.50, .44, .34), (.05, .05, .05), 1, teint=(.4, .6, 0), peau=(.17, .088, .052))
    p.jupe((.34, .085, .050), .26, .37, graine=8)
    chignon(p, (.025, .018, .015))


def danse_b():
    p = danse('male', (.44, .40, .33), (.075, .070, .065), -1, teint=(1, 0, 0), peau=(.42, .24, .16))
    p.gilet((.07, .11, .13))
    cheveux_courts(p, (.16, .085, .035))


HABITANTS = dict(odile=odile, tomaz=tomaz, perrine=perrine, gil=gil, lison=lison, sacha=sacha, marthe=marthe, joren=joren,
                 ilde=lambda: assise('female', (.16, .20, .24), (.13, .10, .070), (.3, 0, .7), (.40, .235, .15), (.018, .014, .013), .1, 1).gilet((.20, .055, .045)),
                 anselme=lambda: assise('male', (.38, .32, .23), (.085, .070, .055), (1, 0, 0), (.42, .25, .175), (.50, .49, .47), 1.0).gilet((.14, .055, .035)).barbe((.52, .51, .49), 7000, .06),
                 tomaz_libre=tomaz_libre, marthe_libre=marthe_libre, danse_a=danse_a, danse_b=danse_b)


def fabriquer(nom):
    t = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    HABITANTS[nom]()
    for m in bpy.data.materials:
        m.name = f'hab-{nom}-{m.name}'
    os.makedirs(travail('blend'), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=travail(f'blend/h-{nom}.blend'), compress=True)
    print('habitant', nom, round(time.time() - t, 1), 's', flush=True)


def voir(noms):
    """Tout le monde sur une ligne, pour contrôler les silhouettes."""
    from communs import reglages_rendu, rendre
    bpy.ops.wm.read_factory_settings(use_empty=True)
    n = len(noms)
    c = math.ceil(n / 2) if n > 4 else n
    for i, k in enumerate(noms):
        importer(f'h-{k}', ((i % c - (c - 1) / 2) * 1.35, 0, -(i // c) * 2.35), -22)
    ciel_degrade([(0, (.5, .5, .52)), (1, (.6, .65, .75))], .8)
    sun(38, 140, 4, (1, .9, .78), .05)
    L = 2 if n > 4 else 1
    cam((0, -14, 1.0 - (L - 1) * 1.17), (0, 0, 1.0 - (L - 1) * 1.17), 36 * 14 / (c * 1.4), (int(c * 1.4 * 190), int(L * 2.35 * 190)))
    reglages_rendu(int(c * 1.4 * 190), int(L * 2.35 * 190), 24)
    rendre(travail('habitants.png'))


if __name__ == '__main__':
    noms = [a for a in sys.argv[1:] if not a.startswith('-')] or list(HABITANTS)
    if '--voir' not in sys.argv:
        for k in noms:
            fabriquer(k)
    voir(noms)
