"""Les habitants du village vu de haut : quatre personnes qu'on reconnaît à leur silhouette, au format demandé par le jeu.

Le format (jeu, 29/12) : un squelette de 28 os commun à tous, une seule image de couleur de 512 où les plis et les creux sont peints, moins de 6 000 triangles, l'outil à part,
deux nœuds vides prise_R et prise_L au creux des mains, 20 images par seconde. Les 21 gestes sont ceux du jeu (village/atelier/habitants.py), posés sur le corps de chacun.
Les corps et les habits sont ceux de gens.py et d'isaure_corps.py, cousus par gens_cousus.py (corps MakeHuman, CC0).

usage : habitants_village.py cuire <nom>…     le maillage léger et l'image ($ATLAS_TRAVAIL/3d/v-<nom>.npz)
        habitants_village.py gestes <nom>…    <nom>.glb et <nom>.png, dans $VILLAGE_SORTIE
"""
import math
import os
import sys

import numpy as np
from scipy.spatial import cKDTree

import temps_reel as TR
from corps import rot, X, Z

ICI = os.path.dirname(os.path.abspath(__file__))
os.environ.setdefault('FINITION', os.path.join(ICI, '..', '..'))
import gestes_metiers as M
import visage_age as AG
import habitants_du_jeu as H_                                                  # le squelette et les gestes du jeu : une seule source pour les deux

G, NOMS, PARENTS, PRIS, VERS, POING, POUCE = H_.G, H_.NOMS, H_.PARENTS, H_.PRIS, H_.VERS, H_.POING, H_.POUCE
TAU = math.tau
SORTIE = os.environ.get('VILLAGE_SORTIE', os.path.join(ICI, '..', '..', 'grand-jeu', 'village-habitants'))
TAILLE = dict(isaure=1.70, joren=1.80, marthe=1.76, lison=1.58, tomaz=1.84, odile=1.66, sacha=1.60, gil=1.82, anselme=1.63, ruben=1.87, solene=1.70, basile=1.76, thais=1.75, cyprien=1.80, maia=1.58, nine=1.23, aventurier_1=1.70, aventurier_2=1.79, voutee=1.62)               # du sol au sommet de la coiffe
TEXTURE = 512


# ------------------------------------------------------------------ ce que chacun porte, et comment il le tient
def bras_(p, k, b, a, paume, q=1., doigts=POING):
    """Un bras tenu par rapport au buste."""
    T = p['thorax']
    for n, v in (('bras', b), ('avant', a)):
        v = T @ (np.asarray(v, float) / np.linalg.norm(v))
        o = np.asarray(p.get(f'{n}.{k}', v), float)
        p[f'{n}.{k}'] = o / np.linalg.norm(o) * (1 - q) + v * q
    p.pop(f'main_vers.{k}', None)
    p[f'paume.{k}'], p[f'doigts.{k}'], p[f'pouce.{k}'] = tuple(T @ np.asarray(v, float) for v in paume), doigts, POUCE
    return p


# Le bâton : la longueur sous la main (m), l'écart sur le côté, et où il se plante devant soi, à l'arrêt puis en marchant.
BATON = dict(isaure=(1.02, .40, .30, .46), odile=(1.00, .40, .30, .46), anselme=(.89, .36, .27, .40), gil=(1.12, .42, .30, None), ruben=(1.16, .42, .30, .46), voutee=(.92, .34, .34, .40))
POING_BATON = POING * np.array([[.8], [.78], [.78], [.78], [.78]])              # les doigts font le tour du bois, sans se refermer sur eux-mêmes
CREUX_BATON = np.array([-.006, .026, 0.])                                      # de là où la main se place au milieu de la boucle des doigts, en mètres, dans le geste « debout »
MONDE = {}                                                                     # par personne : combien de mètres vaut une unité, et la hauteur du sol


def planter(qui, c, p, t, va):
    """Le bout du bâton est posé par terre et n'en bouge plus ; c'est la main qui suit. En marche il part avec le pied gauche, se lève, et revient devant."""
    import isaure_corps as I
    ech, sol = MONDE.get(qui, (1., 0.))
    lg, cote, arret, avance = BATON[qui]
    lg, x = lg / ech, -cote / ech
    leve = 0.
    if va:
        A_, vit, y0 = .46, 1.34 * G.ALLURE[qui].get('pas', 1.) / ech, -avance / ech                           # la part du pas où il est planté ; la vitesse du sol sous la personne
        u = (t - .5) % 1
        if u < A_:
            y = y0 + vit * u
        else:                                                                  # le retour part et arrive à la vitesse du sol : aucun à-coup
            q, y1, m = (u - A_) / (1 - A_), y0 + vit * A_, vit * (1 - A_)
            y = (2 * q ** 3 - 3 * q ** 2 + 1) * y1 + (q ** 3 - 2 * q ** 2 + q) * m + (3 * q ** 2 - 2 * q ** 3) * y0 + (q ** 3 - q ** 2) * m
            leve = .085 / ech * math.sin(math.pi * q) ** 2
        ym = y0 + vit * A_ / 2
        main = ym - .02 / ech + (y - ym) * .42                                 # la main balance moins que le bout : le bâton penche en avant puis en arrière
    else:
        y = -arret / ech
        main = y
    d = main - y
    if qui in M.NEUFS:
        bout, poing = np.array([x, y, sol + leve]), np.array([x, main, sol + leve + math.sqrt(lg ** 2 - d ** 2)])
        u_ = (poing - bout) / lg
        return M.saisir(c, p, 'R', qui, M.en_metres(qui, poing), (u_[0], u_[2], -u_[1]), (.05, -.1, 1), (-.8, -.6, -.8), doigts=POING_BATON if qui == 'voutee' else None)
    bout, poing = np.array([x, y, sol + leve]), np.array([x, main, sol + leve + math.sqrt(lg ** 2 - d ** 2)])
    u_ = (poing - bout) / lg
    n = np.array([1., 0, 0])
    p['paume.R'] = (np.cross(n, u_), n)
    p['coude.R'] = (-.8, .8, -.6)
    p['main_vers.R'] = poing + [0, .08, 0]
    for _ in range(3):
        c.poser(p)
        p['main_vers.R'] = p['main_vers.R'] + poing - I.poignee(c, 'R')
    return p


def tenir(qui, p, t, va=False):
    e = math.sin(TAU * t)
    if qui == 'joren':                                                         # un seau plein dans chaque main : les bras tendus, écartés, qui ne balancent presque pas
        for k, sg in (('L', 1), ('R', -1)):
            bras_(p, k, (sg * .30, .02 + .05 * e * sg * va, -1), (sg * .20, -.10 + .05 * e * sg * va, -1), ((0, -.10, -1), (-sg, 0, 0)))
    if qui in ('odile', 'gil', 'anselme'):                                     # un bâton, une rame, une canne : debout à droite
        bas = qui == 'anselme'
        bras_(p, 'R', (-.42 if bas else -.55, -.25, -1), (-.25, -.80 if bas else -1, -.42 if bas else .02 + .05 * e * va), ((-.10, -1, -.05 if bas else .05), (1, -.05, 0)))
    if qui == 'odile':                                                         # le panier de pommes au bras gauche
        bras_(p, 'L', (.36, -.10 + .03 * e * va, -1), (.10, -.72, -.62), ((-.05, -.75, -.66), (-1, 0, 0)))
    if qui == 'anselme':                                                       # le cahier contre la poitrine
        bras_(p, 'L', (.34, -.16, -1), (-.62, -.62, .22), ((-.95, -.25, .15), (.10, .80, .10)), doigts=G.REPOS)
    if qui == 'sacha':                                                         # la lanterne levée devant
        bras_(p, 'R', (-.70, -.66, -.10), (-.30, -.42, .86), ((-.10, -.45, .88), (1, 0, 0)))
    if qui == 'tomaz':                                                         # la poutre sur l'épaule, une main dessus
        bras_(p, 'R', (-.40, -.80, -.30), (.16, -.42, .90), ((.10, -.75, .66), (.60, .55, -.55)), doigts=G.REPOS)
    if qui in ('marthe', 'gil') and va:                                                 # la bêche, ou la rame, sur l'épaule
        bras_(p, 'R', (-.42, -.18, -1), (.02, -.62, .80), ((0, -.61, .79), (1, 0, 0)))
    elif qui == 'marthe':                                                      # au repos, le fer à terre, la main posée en haut du manche
        bras_(p, 'R', (-.50, -.22, -1), (-.22, -1, -.12), ((-.10, -1, -.05), (1, -.05, 0)))
    if qui == 'isaure':                                                        # le bâton, planté à côté d'elle
        bras_(p, 'R', (-.55, -.30, -1), (-.28, -1, .02 + .05 * e * va), ((-.10, -1, .05), (1, -.05, 0)))
    if qui == 'lison':                                                         # la corbeille devant elle, à deux mains
        for k, sg in (('L', 1), ('R', -1)):
            bras_(p, k, (sg * .34, -.18, -1), (-sg * .06, -1, .06), ((-sg * .35, -.95, .05), (-sg * .85, .30, .35)), doigts=G.REPOS)
    return p


def outil(c, t, al, qui=''):
    p = tenir(qui, G.debout(c, t, al), t)
    return planter(qui, c, voute_(qui, p), t, False) if qui in BATON else p


def outil_marche(c, t, al, qui=''):
    p = tenir(qui, G.foulee(c, t, al, 'marcher'), t, True)
    return planter(qui, c, voute_(qui, p), t, True) if BATON.get(qui, (None,))[-1] else p


def sous_la_cape(f):
    """Isaure garde les bras un peu devant elle quand elle avance : sa cape est trop grande, un coude lancé en arrière la percerait."""
    def g(c, t, al, qui=''):
        if qui != 'isaure':
            return f(c, t, al, qui)
        p = f(c, t, {**al, 'bras': 9}, qui)
        for k in 'LR':
            for n, y in (('bras', -.20), ('avant', -.45)):
                if f'{n}.{k}' in p and f'main_vers.{k}' not in p:
                    q = np.asarray(p[f'{n}.{k}'], float) + p['thorax'] @ np.array([0, y, 0])
                    p[f'{n}.{k}'] = q / np.linalg.norm(q)
        return p
    return g


LISTE = {**H_.LISTE, 'outil': (outil, 3.6), 'outil_marche': (outil_marche, 1.0)}      # les deux derniers : chacun avec l'outil qui le fait reconnaître


# ------------------------------------------------------------------ cuire
base = lambda n: n.split('.')[0]
BOTTE = ('chaussure', 'tige', 'chaussure-semelle', 'chaussure-languette', 'tige-bord', 'sangle', 'tirette', 'couture', 'boucle', 'ardillon', 'lacet')
# pièce : (d'où vient la forme, ce qui est cuit dessus, triangles)
PIECES = dict(
    isaure=dict(cape=(('cape',), ('cape', 'cape-ourlet', 'fermail', 'fermail-lacet'), 1300), haut=(('tee',), ('tee', 'tee-ourlet'), 620), gilet=(('gilet',), ('gilet', 'gilet-ourlet', 'lacet', 'oeillet', 'ceinture'), 420), pantalon=(('pantalon',), ('pantalon',), 520)),
    joren=dict(haut=(('tee',), ('tee', 'tee-ourlet'), 760), gilet=(('gilet',), ('gilet', 'gilet-ourlet', 'lacet', 'oeillet', 'ceinture'), 560), pantalon=(('pantalon',), ('pantalon',), 600), coiffe=(('bonnet', 'revers'), ('bonnet', 'revers'), 420)),
    marthe=dict(haut=(('tee',), ('tee', 'tee-ourlet'), 620), revers=(('revers',), ('revers',), 160), pantalon=(('pantalon',), ('pantalon',), 560), tablier=(('tablier',), ('tablier', 'tablier-ourlet'), 420), lien=(('lien',), ('lien',), 160), coiffe=(('chapeau',), ('chapeau', 'chapeau-ruban'), 460)),
    lison=dict(haut=(('tee',), ('tee',), 680), jupe=(('jupe',), ('jupe', 'jupe-ourlet'), 900), tablier=(('tablier',), ('tablier', 'tablier-ourlet'), 420), lien=(('lien',), ('lien',), 160), coiffe=(('foulard', 'foulard-noeud', 'foulard-pan'), ('foulard', 'foulard-bord', 'foulard-noeud', 'foulard-pan'), 420)),
    tomaz=dict(haut=(('tee',), ('tee', 'tee-ourlet'), 700), revers=(('revers',), ('revers',), 160), gilet=(('gilet',), ('gilet', 'gilet-ourlet', 'lacet', 'oeillet', 'ceinture'), 520), pantalon=(('pantalon',), ('pantalon',), 560)),
    odile=dict(haut=(('tee',), ('tee', 'tee-ourlet'), 560), gilet=(('gilet',), ('gilet', 'gilet-ourlet'), 320), jupe=(('jupe',), ('jupe', 'jupe-ourlet'), 900), chale=(('chale',), ('chale', 'chale-frange', 'chale-fibule'), 640), ceinture=(('ceinture',), ('ceinture',), 130)),
    sacha=dict(haut=(('tee',), ('tee', 'tee-ourlet'), 660), revers=(('revers',), ('revers',), 160), pantalon=(('pantalon',), ('pantalon',), 600), ceinture=(('ceinture',), ('ceinture', 'boucle'), 130)),
    gil=dict(haut=(('tee',), ('tee', 'tee-ourlet'), 660), revers=(('revers',), ('revers',), 160), gilet=(('gilet',), ('gilet', 'gilet-ourlet', 'lacet', 'oeillet', 'ceinture'), 480), pantalon=(('pantalon',), ('pantalon',), 560), coiffe=(('chapeau',), ('chapeau', 'chapeau-ruban'), 460)),
    ruben=dict(haut=(('tee',), ('tee', 'tee-ourlet'), 620), gilet=(('gilet',), ('gilet', 'gilet-ourlet', 'ceinture'), 460), pantalon=(('pantalon',), ('pantalon',), 540), chale=(('chale',), ('chale', 'chale-fibule'), 620)),
    solene=dict(haut=(('tee',), ('tee', 'tee-ourlet'), 560), gilet=(('gilet',), ('gilet', 'gilet-ourlet'), 300), jupe=(('jupe',), ('jupe', 'jupe-ourlet'), 820), tablier=(('tablier',), ('tablier', 'tablier-ourlet'), 380), lien=(('lien',), ('lien',), 160), ceinture=(('ceinture',), ('ceinture',), 130), tresse=(('tresse',), ('tresse',), 440)),
    basile=dict(haut=(('tee',), ('tee', 'tee-ourlet'), 640), revers=(('revers',), ('revers',), 160), pantalon=(('pantalon',), ('pantalon',), 560), tablier=(('tablier',), ('tablier', 'tablier-ourlet'), 460), lien=(('lien',), ('lien',), 160)),
    thais=dict(haut=(('tee',), ('tee', 'tee-ourlet'), 620), pantalon=(('pantalon',), ('pantalon',), 560), tablier=(('tablier',), ('tablier', 'tablier-ourlet'), 480), bretelle=(('bretelle',), ('bretelle',), 200), lien=(('lien',), ('lien',), 160), foulard=(('foulard',), ('foulard',), 120)),
    cyprien=dict(haut=(('tee',), ('tee', 'tee-ourlet'), 660), gilet=(('gilet',), ('gilet', 'gilet-ourlet', 'lacet', 'oeillet', 'ceinture'), 500), pantalon=(('pantalon',), ('pantalon',), 560), coiffe=(('chapeau',), ('chapeau', 'chapeau-ruban'), 440)),
    maia=dict(haut=(('tee',), ('tee', 'tee-ourlet'), 560), gilet=(('gilet',), ('gilet', 'gilet-ourlet'), 320), jupe=(('jupe',), ('jupe', 'jupe-ourlet'), 860), ceinture=(('ceinture',), ('ceinture',), 130)),
    aventurier_1=dict(cape=(('cape',), ('cape', 'cape-ourlet', 'fermail', 'fermail-lacet'), 900), haut=(('tee',), ('tee', 'tee-ourlet'), 640), gilet=(('gilet',), ('gilet', 'gilet-ourlet', 'lacet', 'oeillet', 'ceinture'), 480), pantalon=(('pantalon',), ('pantalon',), 540)),
    aventurier_2=dict(cape=(('cape',), ('cape', 'cape-ourlet', 'fermail', 'fermail-lacet'), 900), haut=(('tee',), ('tee', 'tee-ourlet'), 640), gilet=(('gilet',), ('gilet', 'gilet-ourlet', 'lacet', 'oeillet', 'ceinture'), 480), pantalon=(('pantalon',), ('pantalon',), 540)),
    voutee=dict(cape=(('cape',), ('cape', 'cape-ourlet', 'fermail', 'fermail-lacet'), 1150), haut=(('tee',), ('tee', 'tee-ourlet'), 420), gilet=(('gilet',), ('gilet', 'gilet-ourlet'), 200), jupe=(('jupe',), ('jupe', 'jupe-ourlet'), 460), ceinture=(('ceinture',), ('ceinture',), 80)),
    nine=dict(haut=(('tee',), ('tee', 'tee-ourlet'), 540), gilet=(('gilet',), ('gilet', 'gilet-ourlet'), 280), jupe=(('jupe',), ('jupe', 'jupe-ourlet'), 760), tablier=(('tablier',), ('tablier', 'tablier-ourlet'), 460), lien=(('lien',), ('lien',), 160), ceinture=(('ceinture',), ('ceinture',), 120), tresse=(('tresse',), ('tresse',), 560)),
    anselme=dict(haut=(('tee',), ('tee', 'tee-ourlet'), 680), gilet=(('gilet',), ('gilet', 'gilet-ourlet', 'lacet', 'oeillet', 'ceinture'), 520), pantalon=(('pantalon',), ('pantalon',), 560)))
CHEVEUX = dict(isaure=(.085, .034, .014), joren=(.250, .085, .022), marthe=(.100, .085, .075), lison=(.105, .052, .024), tomaz=(.062, .034, .018), odile=(.022, .016, .013), sacha=(.018, .014, .013), gil=(.34, .32, .29), anselme=(.60, .58, .54),
               ruben=(.015, .012, .011), solene=(.022, .017, .015), basile=(.085, .066, .055), thais=(.060, .032, .018), cyprien=(.50, .48, .45), maia=(.060, .032, .019), nine=(.270, .160, .078), aventurier_1=(.090, .050, .027), aventurier_2=(.090, .050, .027), voutee=(.60, .58, .54))
RAS = ('ruben',)                                                               # cheveux et barbe ras : peints sur la peau, sans volume posé dessus
IRIS = dict(ruben=(.040, .020, .011), solene=(.036, .018, .010), basile=(.058, .030, .015), thais=(.070, .034, .015), cyprien=(.038, .020, .012), maia=(.075, .040, .018), nine=(.095, .070, .038), aventurier_1=(.110, .062, .030), aventurier_2=(.110, .062, .030), voutee=(.030, .019, .012))
COUPE = dict(ruben=.15, cyprien=.24, anselme=.20, aventurier_1=.24, aventurier_2=.13)                                           # la manche retroussée s'arrête là, entre le coude (0) et le poignet (1)
TETE_NUE = ('tomaz', 'odile', 'sacha', 'anselme', 'ruben', 'solene', 'basile', 'thais', 'maia', 'nine', 'aventurier_1', 'aventurier_2')                             # ceux-là n'ont rien sur la tête : leurs cheveux sont une vraie masse
# La lumière du village est forte : chaque pièce est ramenée à sa valeur au soleil, et les quatre personnes n'ont aucune grande tache de la même couleur.
TEINTES = dict(isaure=dict(cape=(.76, 1.0, 1.25), haut=(.80, .74, .62), gilet=(.9, .9, .8), pantalon=(.9, .9, .85)), joren=dict(haut=(.66, .56, .42), gilet=(.26, .42, .78), pantalon=(1.05, .92, .74), coiffe=(.46, .66, .82), barbe=(.50, .50, .62)),
               marthe=dict(haut=(.60, .64, .66), revers=(.60, .64, .66), tablier=(.46, .40, .38), lien=(.46, .40, .34), coiffe=(.84, .78, .92), pantalon=(.8, .75, .6)),
               lison=dict(haut=(.235, .25, .15), tablier=(.74, .68, .58), lien=(.74, .68, .58), coiffe=(1.0, .95, .84), jupe=(.92, .70, .56)),
               tomaz=dict(haut=(.20, .235, .36), revers=(.26, .30, .44), gilet=(2.6, 1.85, 1.45), pantalon=(.95, .97, .82)),
               odile=dict(chale=(.66, .76, 1.35), haut=(.8, .78, .72), jupe=(.80, .72, .70), gilet=(.80, .72, .70)),
               sacha=dict(haut=(.92, .58, .52), revers=(.92, .58, .52), pantalon=(1.25, 1.05, .90)),
               gil=dict(coiffe=(.40, .44, .62), gilet=(1.00, .80, .46), pantalon=(.95, .78, .66), haut=(.72, .72, .74), revers=(.72, .72, .74)),
               ruben={}, solene={}, basile={}, thais={}, cyprien={}, maia={}, nine={}, aventurier_1={}, aventurier_2={}, voutee={},
               anselme=dict(gilet=(.52, .72, 1.05), haut=(.78, .74, .66), cheveux=(.62, .62, .64), barbe=(.62, .62, .64)))


def sous_le_chapeau(f):
    """Les chapeaux de Marthe et de Gil sont larges : leurs mains passent devant ou au-dessus du bord, jamais au travers."""
    def g(c, t, al, qui=''):
        p = f(c, t, al, qui)
        if qui not in ('marthe', 'gil', 'cyprien'):
            return p
        c.poser(p)
        o, R = c.T['head'] + c.L['head'] @ np.array([0, -.01, .13]), c.L['head']
        for k in 'LR':
            m = p.get(f'main_vers.{k}')
            if m is None:
                continue
            q = R.T @ (np.asarray(m, float) - o)                               # dans le repère de la tête : le bord est un disque
            r = math.hypot(q[0], q[1])
            if q[2] > -.12 and r < .30:
                q[:2] *= (.30 / max(r, .02)) if r > .02 else 1
                p[f'main_vers.{k}'] = o + R @ q
        return p
    return g


LISTE.update({n: (sous_le_chapeau(LISTE[n][0]), LISTE[n][1]) for n in ('fendre', 'marteau', 'saluer', 'joie', 'guette', 'etendre', 'abri')})
def voute(f):
    """Anselme est voûté : le haut du dos s'arrondit, la tête se relève pour regarder devant."""
    def g(c, t, al, qui=''):
        p = f(c, t, al, qui)
        return voute_(qui, p)
    return g


def voute_(qui, p):
    if qui == 'anselme':
        p['thorax'] = rot(X, VOUTE) @ np.asarray(p.get('thorax', np.eye(3)))
        p['tete'] = rot(X, -VOUTE * .6) @ np.asarray(p.get('tete', np.eye(3)))
    return p


VOUTE = 13


# ------------------------------------------------------------------ la personne voûtée du brouillard : trois gestes seulement
def dos_rond(p, dos, tete):
    p['thorax'] = np.asarray(p.get('thorax', np.eye(3))) @ rot(X, dos)
    p['tete'] = np.asarray(p.get('tete', np.eye(3))) @ rot(X, tete)
    return p


def bras_voutee(p, serre=1.):
    """Le bras droit porte le bâton ; la main gauche ferme la cape sur la poitrine."""
    bras_(p, 'R', (-.42, -.25, -1), (-.25, -.80, -.42), ((-.10, -1, -.05), (1, -.05, 0)))
    return bras_(p, 'L', (.30, -.22 - .10 * serre, -1), (-.55, -.62, -.10 + .42 * serre), ((-.85, -.30, .30), (.20, .85, .10)), doigts=G.REPOS * 1.25)


def voutee_debout(c, t, al, qui=''):
    """Elle s'appuie, respire, cherche des yeux par terre, d'un côté puis de l'autre."""
    a = TAU * t
    p = dos_rond(G.debout(c, t, al), 27 + .8 * math.sin(2 * a), -4 + 2 * math.sin(a))
    p['tete'] = rot(Z, 9 * math.sin(a - .4)) @ p['tete']
    return planter(qui, c, bras_voutee(p), t, False)


def voutee_marche(c, t, al, qui=''):
    """De petits pas, le bâton d'abord ; à chaque appui elle s'affaisse un peu, et la tête va d'un côté à l'autre."""
    a = TAU * t
    p = dos_rond(G.foulee(c, t, al, 'marcher'), 21 + 1.4 * math.cos(a - 1.1), -6 + 1.5 * math.cos(2 * a))
    p['tete'] = rot(Z, 7 * math.sin(a - .8)) @ p['tete']
    return planter(qui, c, bras_voutee(p), t, True)


def voutee_leve(c, t, al, qui=''):
    """La lumière la touche : elle s'arrête, le dos se redresse un peu, puis le visage sort de la capuche et monte vers la tour ; la main gauche quitte la cape et s'ouvre."""
    k, n, m = (G.lisse(np.clip((t - a) / b, 0, 1)) for a, b in ((.06, .46), (.14, .50), (.30, .45)))
    p = dos_rond(G.debout(c, .25 * t, al), 27 - 13 * k, -4 - 33 * n - 2 * math.sin(math.pi * min(1, t / .75)) ** 2)
    p['tete'] = rot(Z, -7 * n) @ p['tete']
    return planter(qui, c, bras_voutee(p, 1 + .55 * m), t, False)


VOUTEE = dict(debout=(voutee_debout, 4.4), marche=(voutee_marche, 1.12), leve=(voutee_leve, 2.4))
LISTE.update({n: (voute(LISTE[n][0]), LISTE[n][1]) for n in LISTE if n not in ('pencher', 'tirer', 'abri', 'fendre', 'outil', 'outil_marche')})
LISTE.update({n: (sous_la_cape(LISTE[n][0]), LISTE[n][1]) for n in ('marche', 'course', 'seau', 'outil_marche')})


def teinter(nom, c, d):
    """Multiplie la couleur de chaque pièce, repérée par ses triangles dans l'image."""
    from PIL import Image, ImageDraw, ImageFilter
    n = len(c)
    parts, U, F_, P_ = list(d['parts']), d['U'], d['F'], d['P']
    im = Image.new('L', (n * 2, n * 2), 0)
    dr = ImageDraw.Draw(im)
    for f in F_:
        q = [(U[i, 0] * n * 2, (1 - U[i, 1]) * n * 2) for i in f]
        dr.polygon(q, fill=int(P_[f[0]]) + 1, outline=int(P_[f[0]]) + 1)
    for _ in range(4):
        im2 = im.filter(ImageFilter.MaxFilter(3))
        im.paste(im2, mask=im.point(lambda v: 255 if v == 0 else 0))
    m = np.asarray(im.resize((n, n), 0))
    for k, t in TEINTES[nom].items():
        for i, q in enumerate(parts):
            if q.startswith(k):
                c = np.where((m == i + 1)[..., None], c * np.asarray(t, np.float32), c)
    return c


CARRURE = dict(isaure=(.98, .98), joren=(1.17, 1.16), marthe=(1.02, 1.0), lison=(1.18, 1.16), tomaz=(1.05, 1.0), odile=(1.0, 1.0), sacha=(.95, .94), gil=(.96, .94), anselme=(1.03, 1.08), ruben=(1., 1.), solene=(1., 1.), basile=(1., 1.), thais=(1., 1.), cyprien=(1., 1.), maia=(1., 1.), nine=(1., 1.), aventurier_1=(1., 1.), aventurier_2=(1., 1.), voutee=(1., 1.))      # largeur et épaisseur du corps, sous le cou


def elargir(nom, Q, cou, ctr):
    """Le corps s'élargit autour de sa colonne ; la tête garde sa taille."""
    k = np.clip((cou + .02 - Q[..., 2]) / .10, 0, 1)
    k = (k * k * (3 - 2 * k))[..., None]
    e = np.array([CARRURE[nom][0] - 1, CARRURE[nom][1] - 1, 0])
    return Q + (Q - ctr) * e * k


COUPES_AU_CHOIX = ('aventurier_1', 'aventurier_2')


def poils(v):
    """Les poils de chaque sorte, en points dans la posture de la couture."""
    r = {}
    for h in v.tetes:
        me = h.data
        P_ = np.zeros(len(me.points) * 3, np.float32)
        me.points.foreach_get('position', P_)
        q = P_.reshape(-1, 3)
        q = q @ np.array(h.matrix_world)[:3, :3].T + np.array(h.matrix_world)[:3, 3]
        n = h.name.lower()
        k = 'chignon' if 'chignon' in n else 'barbe' if 'barbe' in n or 'moustache' in n else None if 'cil' in n and 'sourcil' not in n else 'sourcil' if 'sourcil' in n else 'cheveux'
        if k:
            r.setdefault(k, []).append(q)
    return {k: np.concatenate(q) for k, q in r.items()}


def corde(V, F, c):
    """La corde de Sacha : trois tours en travers du buste, de l'épaule gauche à la hanche droite, posés sur la chemise."""
    import cuisson as K
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    ar = BVHTree.FromPolygons(V.tolist(), F)
    e, h = c.T['upperarm01.L'], c.T['upperleg01.R']
    a_, b_ = np.array([e[0] - .055, e[1], e[2] + .055]), np.array([h[0] - .045, h[1], h[2] + .115])
    ctr, u = (a_ + b_) / 2, (a_ - b_) / np.linalg.norm(a_ - b_)
    w = np.array([0, -1., 0])
    n = np.cross(u, w)
    m, k = 40, 5
    P_, Fq = [], []
    for tour in range(3):
        L = []
        for q in np.linspace(0, TAU, m, endpoint=False):
            d = u * math.cos(q) + w * math.sin(q)
            o = ctr + n * (tour - 1) * .017
            x = ar.ray_cast(Vector(o + d * .8), Vector(-d), .8)
            L.append((.8 - x[3] if x[0] is not None else .12, d, o))
        r = np.array([q[0] for q in L])
        for _ in range(3):
            r = np.maximum(r, (np.roll(r, 1) + np.roll(r, -1)) / 2)
        X_ = np.array([q[2] + q[1] * (z + .012 + .004 * (tour == 1)) for q, z in zip(L, r)])
        for i in range(m):
            for j in range(k):
                t = TAU * j / k
                P_.append(X_[i] + (L[i][1] * math.cos(t) + n * math.sin(t)) * .0125)
        b = tour * m * k
        Fq += [[b + i * k + j, b + ((i + 1) % m) * k + j, b + ((i + 1) % m) * k + (j + 1) % k, b + i * k + (j + 1) % k] for i in range(m) for j in range(k)]
    return K.reduire('corde', [(np.array(P_), Fq)], 760)


def morceaux_bas(o, q, haut, bras):
    """Sous l'aisselle, chaque morceau de l'étoffe est tout entier manche ou tout entier tronc : celui que dit la majorité de ses points."""
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    E = np.array([e.vertices[:] for e in o.data.edges])
    for creux in np.arange(.06, .36, .015):
        sous = q[:, 2] < haut - creux
        e = E[sous[E].all(1)]
        m, lot = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (len(q), len(q))), False)
        j = np.flatnonzero(sous)
        part = np.bincount(lot[j], bras[j] > .5, m) / np.maximum(1, np.bincount(lot[j], minlength=m))
        gros = np.bincount(lot[j], minlength=m) > 12
        if gros.sum() >= 3 and not ((part > .22) & (part < .78) & gros).any() and (part[gros] > .5).sum() >= 2 and (part[gros] < .5).any():
            print('   séparés à', round(float(creux), 3), flush=True)
            return sous & (part[lot] <= .5), sous & (part[lot] > .5)
    return None


def manche_et_tronc(o, W, c, A, Wa):
    """Là où la manche touche le flanc, le maillage léger confondait les deux : la manche ne prend que les os de la manche, le tronc que ceux du tronc."""
    from types import SimpleNamespace
    from gens import en_bas
    q = np.array([v.co for v in o.data.vertices])
    bras = np.array([k.startswith(('upper_arm', 'forearm', 'hand', 'thumb', 'fingers')) for k in NOMS])
    G.droit(c, .22)
    ba = Wa[:, bras].sum(1)
    tronc, manche = morceaux_bas(o, q, c.T['upperarm01.R'][2], ba[cKDTree(A).query(q)[1]]) or en_bas(SimpleNamespace(c=c), o)
    n = 0
    for ici, la in ((tronc, ba < .5), (manche, ba >= .5)):
        b = W[ici][:, bras].sum(1)
        n += int(((b >= .5) == (ici is tronc)).sum())
        d, j = cKDTree(A[la]).query(q[ici], 4)
        w = 1 / (d + .002) ** 2
        W[ici] = np.einsum('vk,vkj->vj', w / w.sum(1, keepdims=True), Wa[la][j])
    print('   manche et tronc', int(manche.sum()), int(tronc.sum()), 'rendus à leur place', n, flush=True)
    return W


def cuire(nom):
    import bpy
    import cuisson as K
    G.TAILLE[nom] = TAILLE[nom]
    v = G.Vivant(nom)
    c = v.c
    Wd = {n: v.D['W:' + n].astype(np.float32) for n in v.O}
    VS = {n: v.D['V:' + n].astype(float) for n in v.O}
    Gg = TR.reunir(c.os) @ VERS
    from scipy.sparse import csr_matrix
    for n in v.O:                                                              # pas d'os de jupe : elle suit les deux cuisses, un quart seulement du mollet, sinon elle se soulève avec le talon
        if base(n) in ('jupe', 'tablier'):
            W = G.sur_les_cuisses(v, VS[n], csr_matrix(Wd[n].astype(float))).toarray()
            for k in 'LR':
                m = W[:, c.os.index(f'lowerleg01.{k}')] * .72
                W[:, c.os.index(f'lowerleg01.{k}')] -= m
                W[:, c.os.index(f'upperleg01.{k}')] += m
            if base(n) == 'tablier' and nom in M.NEUFS:                        # la bavette tient au buste : elle ne monte pas avec les bras
                b = np.array([k.startswith(('upperarm', 'lowerarm', 'wrist', 'finger', 'metacarpal', 'shoulder', 'clavicle')) for k in c.os])
                W[:, c.os.index('spine02')] += W[:, b].sum(1)
                W[:, b] = 0
            Wd[n] = W.astype(np.float32)
    F = {n: [tuple(p.vertices) for p in v.O[n].data.polygons] for n in v.O}
    cl = lambda k: [n for n in v.O if base(n) in k]
    # la barbe et les cheveux deviennent un volume : la peau, dessous, gonfle jusqu'à eux
    H = poils(v)
    if nom in COUPES_AU_CHOIX:                                                 # la coiffure se choisit : elle ne gonfle pas le crâne et n'est pas dans l'image du corps
        import coques
        N0 = K.normales(VS['corps'], F['corps'])
        lots_ = {k: coques.volume(k, q, VS['corps'], F['corps'], N0, 760 if k == 'carre' else 620) for k, q in coques.ranger(v).items()}
        np.savez(TR.dossier(f'v-{nom}-coupes.npz'), **{f'{k}:{a}': x for k, q in lots_.items() for a, x in zip('VFUN', q)})
        K.dit(nom, 'coupes', {k: len(q[1]) for k, q in lots_.items()})
        H = {k: q for k, q in H.items() if k == 'sourcil'}
    K.dit(nom, {k: len(q) for k, q in H.items()})
    V = VS['corps']
    N_ = K.normales(V, F['corps'])
    gonfle = np.zeros(len(V))
    for k in ('cheveux', 'barbe'):
        if k not in H or nom == 'voutee':
            continue
        T_ = cKDTree(H[k][::3])
        d, j = T_.query(V, 24, distance_upper_bound=.030)
        for i in np.flatnonzero(np.isfinite(d[:, 3])):
            q = H[k][::3][j[i][np.isfinite(d[i])]] - V[i]
            h = q @ N_[i]
            la = np.linalg.norm(q - h[:, None] * N_[i], axis=1)
            h = h[la < .012]
            if len(h) > 3:
                gonfle[i] = max(gonfle[i], np.clip(np.quantile(h, .85), 0, .030))
    E = np.array([(f[i], f[(i + 1) % len(f)]) for f in F['corps'] for i in range(len(f))])
    for _ in range(3):
        gonfle = .5 * gonfle + .5 * np.bincount(E[:, 0], gonfle[E[:, 1]], len(V)) / np.maximum(np.bincount(E[:, 0], minlength=len(V)), 1)
    VS['corps'] = V + N_ * gonfle[:, None]
    for n in cl(('foulard',)) if nom == 'thais' else []:                       # le bandeau serre les cheveux : il passe devant leur volume
        q = VS[n] - c.T['head'] - [0, .02, 0]
        q[:, 2] = 0
        VS[n] = VS[n] + q / np.linalg.norm(q, axis=1, keepdims=True) * .013
    for n, o in v.O.items():
        o.data.vertices.foreach_set('co', VS[n].astype(np.float32).ravel())
        o.data.update()
        o.parent = None
    bpy.context.view_layer.update()
    Wc = Wd['corps'] @ Gg
    qui = lambda *p: Wc[:, [i for i, k in enumerate(NOMS) if k.startswith(p)]].sum(1)
    main, crane = qui(*('hand', 'thumb', 'fingers') + (() if nom == 'joren' else ('forearm', 'upper_arm') if nom == 'thais' else ('forearm',))), qui('head', 'neck')
    if nom == 'nine':                                                          # sous ses longues manches, seul le poignet se voit : le coude, lui, perçait la toile
        for k in 'LR':
            e, d = c.T[f'lowerarm01.{k}'], c.T[f'wrist.{k}'] - c.T[f'lowerarm01.{k}']
            q = VS['corps'] - e
            main[((q @ d) / (d @ d) < .62) & (VS['corps'][:, 0] * e[0] > 0)] = 0
    arb = cKDTree(VS['corps'])
    ze = VS[cl(('oeil',))[0]][:, 2].mean()
    haut = ze + (.075 if nom not in ('isaure', 'voutee', *TETE_NUE) else .5)                              # sous une coiffe, le crâne ne se voit pas
    etroit = dict(lison=.185, solene=.165, nine=.150).get(nom)                                         # un tablier plus étroit laisse voir la jupe : pas de grande tache blanche
    G.droit(c, .22)
    if nom in COUPE:                                                           # la manche a glissé jusqu'au coude pendant la chute du tissu : une lanière en restait pendue
        from types import SimpleNamespace
        from gens import en_bas
        tee = cl(('tee',))[0]
        manche_ = en_bas(SimpleNamespace(c=c), v.O[tee])[1]
        arbre_ = cKDTree(VS[tee])

    def pas_de_laniere(q, n):
        if not manche_[arbre_.query(q)[1]]:
            return True
        k = 'L' if q[0] * c.T['lowerarm01.L'][0] > 0 else 'R'
        e, d = c.T[f'lowerarm01.{k}'], c.T[f'wrist.{k}'] - c.T[f'lowerarm01.{k}']
        return (q - e) @ d / (d @ d) < COUPE[nom]
    lots = [(a, cl(f), cl(b), n, (lambda q, n: abs(q[0]) < etroit) if a == 'tablier' and etroit else pas_de_laniere if a == 'haut' and nom in COUPE else None) for a, (f, b, n) in PIECES[nom].items()]
    lots += [('tete', ['corps'], ['corps'], 940 if nom in COUPES_AU_CHOIX else 620, lambda q, n: crane[arb.query(q)[1]] > .45 and q[2] < haut), ('mains', ['corps'], ['corps'], 1000 if nom == 'voutee' else 520, lambda q, n: main[arb.query(q)[1]] > .5), ('oeil', cl(('oeil',)), cl(('oeil',)), 90, None)]
    for k, sg in (('G', 1), ('D', -1)):
        cote = lambda m: [n for n in cl(m) if VS[n][:, 0].mean() * sg > 0 and VS[n][:, 2].mean() < .4]
        lots.append((f'botte-{k}', cote(('chaussure', 'tige', 'chaussure-semelle')), cote(BOTTE), 200, None))
    parts, paires, WL = [], [], []
    for a, b, f, n, g in lots:
        if nom == 'voutee' and a in ('tete', 'oeil'):                          # on la regarde de près : visage_age.py
            o = AG.tete(K, VS['corps'], F['corps'], lambda q, n: crane[arb.query(q)[1]] > .10, (VS[cl(('tee',))[0]], F[cl(('tee',))[0]])) if a == 'tete' else AG.yeux()
        else:
            o = K.reduire(a, [(VS[k], F[k]) for k in b], n, g)
        if a == 'haut' and nom in COUPE:                                       # les miettes de la lanière coupée
            import bmesh
            m_ = bmesh.new()
            m_.from_mesh(o.data)
            reste = set(m_.verts)
            while reste:
                pile, lot = [reste.pop()], []
                while pile:
                    w_ = pile.pop()
                    lot.append(w_)
                    for e_ in w_.link_edges:
                        x_ = e_.other_vert(w_)
                        if x_ in reste:
                            reste.discard(x_)
                            pile.append(x_)
                if len(lot) < 40:
                    bmesh.ops.delete(m_, geom=lot, context='VERTS')
            m_.to_mesh(o.data)
            m_.free()
        A = np.concatenate([VS[k] for k in b])
        NA = np.concatenate([K.normales(VS[k], F[k]) for k in b])
        WL.append(K.verser(o, A, NA, np.concatenate([Wd[k] @ Gg for k in b])))
        if a == 'haut':
            WL[-1] = manche_et_tronc(o, WL[-1], c, A, np.concatenate([Wd[k] @ Gg for k in b]))
        parts.append(o)
        paires.append((o, K.reunir([K.fige(v.O[k]) for k in f])))
        K.dit(a, K.triangles(o), 'triangles')
    if 'chignon' in H:
        o = K.enveloppe('chignon', H['chignon'][::11], 110)
        W = np.zeros((len(K.pts(o)), len(NOMS)), np.float32)
        W[:, NOMS.index('head')] = 1
        parts.append(o); WL.append(W); paires.append((o, [K.fige(o)]))
    if 'cheveux' in H and nom in TETE_NUE and nom not in RAS:
        o = K.reduire('cheveux', [H_.coque('cheveux', H['cheveux'][::3], 0, .0095, 6)], 460)
        W = np.zeros((len(K.pts(o)), len(NOMS)), np.float32)
        W[:, NOMS.index('head')] = 1
        parts.append(o); WL.append(W); paires.append((o, [K.fige(o)]))
    if nom == 'voutee':
        o, VM, AM = AG.meches(VS['corps'], F['corps'], K.pts(next(q for q in parts if q['part'] == 'cape')), [tuple(p.vertices) for p in next(q for q in parts if q['part'] == 'cape').data.polygons])
        W = np.zeros((len(K.pts(o)), len(NOMS)), np.float32)
        W[:, NOMS.index('head')] = 1
        parts.append(o); WL.append(W); paires.append((o, [K.fige(o)]))
    if nom == 'sacha':
        o = corde(VS[cl(('tee',))[0]], F[cl(('tee',))[0]], c)
        W = np.zeros((len(K.pts(o)), len(NOMS)), np.float32)
        z = np.clip((K.pts(o)[:, 2] - c.T['spine04'][2] - .06) / .16, 0, 1)
        W[:, NOMS.index('chest')], W[:, NOMS.index('spine')] = z, 1 - z
        parts.append(o); WL.append(W); paires.append((o, [K.fige(o)]))
    if 'barbe' in H and nom not in RAS:                                        # une barbe drue : une vraie masse, qui se voit de haut
        q = H['barbe'][::2]
        o = K.reduire('barbe', [H_.coque('barbe', q, 0, .0065, 6)], 300)
        W = np.zeros((len(K.pts(o)), len(NOMS)), np.float32)
        W[:, NOMS.index('head')] = 1
        parts.append(o); WL.append(W); paires.append((o, [K.fige(o)]))
    K.deplier(parts, .006, dict(tete=2.6, mains=1.0, oeil=5., cheveux=2.6) if nom == 'voutee' else dict(tete=3.0 if nom in COUPES_AU_CHOIX else 1.5, mains=1.0))
    n, fois = (TEXTURE * 2, 2) if nom == 'voutee' else (TEXTURE, 4)
    gf = {o['part']: .018 for o in parts}
    gf.update({k: .003 for k in gf if k in ('chignon', 'barbe', 'cheveux', 'corde')}, mains=.006, oeil=.004, lien=.006)
    R = dict(c=K.cuire('EMIT', 'c', n * fois, paires, 1, .012, gf), n=K.cuire('NORMAL', 'n', n * fois, paires, 1, .012, gf), a=K.cuire('AO', 'a', n, paires, 24, .012, gf))
    V, U, W, F_, P_ = K.souder(list(zip(parts, WL)))
    noms = [o['part'] for o in parts]
    r_ = np.random.default_rng(2)
    N = R['c'].shape[0]
    from scipy.ndimage import gaussian_filter

    sourcils_ = np.zeros((N, N))

    def peindre(piece, X_, portee, couleur, fort=1., garde=None):
        """La couleur du poil là où il pousse, avec des mèches."""
        f = F_[P_[F_[:, 0]] == noms.index(piece)]
        ar = np.linalg.norm(np.cross(V[f[:, 1]] - V[f[:, 0]], V[f[:, 2]] - V[f[:, 0]]), axis=1)
        nb = np.maximum(60, (ar / ar.sum() * 900000).astype(int))
        q = np.repeat(np.arange(len(f)), nb)
        w = r_.dirichlet((1, 1, 1), len(q))
        Q, B = np.einsum('sk,ska->sa', w, V[f][q]), np.einsum('sk,ska->sa', w, U[f][q])
        e = np.zeros(len(Q)) if X_ is None else cKDTree(X_).query(Q)[0]
        h = np.zeros((N, N))
        k = e < portee
        np.maximum.at(h, (np.clip(((1 - B[k, 1]) * N).astype(int), 0, N - 1), np.clip((B[k, 0] * N).astype(int), 0, N - 1)), 1)
        h = np.clip(gaussian_filter(h, N / 500) * 4, 0, fort)[..., None]
        br = gaussian_filter(r_.normal(0, 1, (N, N)), (N / 70, N / 700))[..., None]
        if garde is not None:
            garde += h[..., 0]
        R['c'] = R['c'] * (1 - h) + h * np.array(couleur) * np.clip(1 + br / br.std() * .30, .4, 1.9)

    def sourcils_fins(X_, couleur, garde):
        """Deux sourcils en amande, poil par poil : épais au départ, effilés vers la tempe, plus clairs sur les bords. X_ : les poils du modèle, dont on ne garde que la ligne du milieu."""
        f = F_[P_[F_[:, 0]] == noms.index('tete')]
        G_ = V[f].mean(1)
        f = f[cKDTree(X_).query(G_)[0] < .03]
        q = np.repeat(np.arange(len(f)), 400000 // len(f))
        w = r_.dirichlet((1, 1, 1), len(q))
        Q, B = np.einsum('sk,ska->sa', w, V[f][q]), np.einsum('sk,ska->sa', w, U[f][q])
        val, x0 = np.zeros(len(Q)), c.T['head'][0]
        for sg in (-1, 1):
            j = X_[(X_[:, 0] - x0) * sg > 0]
            a = (j[:, 0] - x0) * sg
            lo, hi = np.percentile(a, (3, 97))
            t = (a - lo) / (hi - lo)
            ligne = np.polyfit(t, j[:, 2], 3)                                  # le milieu du sourcil, lissé
            u = ((Q[:, 0] - x0) * sg - lo) / (hi - lo)
            z = np.polyval(ligne, np.clip(u, 0, 1))
            ep = .0034 * np.clip((u + .06) / .16, 0, 1) ** .6 * np.clip((1.04 - u) / .80, 0, 1) ** .7
            poil = .82 + .18 * np.sin((u * 46 + (Q[:, 2] - z) * 900) * 1.7)
            val = np.maximum(val, np.clip(1.25 - np.abs(Q[:, 2] - z) / np.maximum(ep, 1e-6), 0, 1) * poil * (Q[:, 1] < j[:, 1].max() + .012) * (u > -.06) * (u < 1.04))
        A_, N_ = np.zeros((N, N)), np.zeros((N, N))
        ij = np.clip(((1 - B[:, 1]) * N).astype(int), 0, N - 1), np.clip((B[:, 0] * N).astype(int), 0, N - 1)
        np.add.at(A_, ij, val)
        np.add.at(N_, ij, 1)
        h = gaussian_filter(A_, 1.6) / np.maximum(gaussian_filter(N_, 1.6), .05)
        garde += h * .62
        R['c'] = R['c'] * (1 - .72 * h[..., None]) + .72 * h[..., None] * np.array(couleur)
    ton = CHEVEUX[nom]
    if nom == 'voutee':
        AG.peindre(R, V, U, F_, P_, noms, AM[cKDTree(VM).query(V)[1]])
        H = {}
    if 'cheveux' in H:
        peindre('tete', H['cheveux'][::5], .006, ton, .88 if nom in RAS else 1.)
    if 'barbe' in H:
        q = H['barbe'][::5]
        if nom in RAS:                                                         # rase : la peau se devine dessous, et la bouche reste nette
            ze_, y_ = ze - .077, VS['corps'][np.abs(VS['corps'][:, 0]) < .01][:, 1].min()
            q = q[(np.hypot(q[:, 0] / 1.5, q[:, 2] - ze_) > .015) & (q[:, 2] < ze_ + .028)]
        peindre('tete', q, .0045 if nom in RAS else .006, ton, .34 if nom in RAS else 1.)
    if 'sourcil' in H:
        fin = nom in M.NEUFS                        # un trait fin, sinon le visage se durcit de loin
        if nom in COUPES_AU_CHOIX:
            sourcils_fins(np.asarray(H['sourcil'], float), tuple(q * .6 for q in ton), sourcils_)
        else:
            peindre('tete', H['sourcil'], .0018 if fin else .0035, tuple(q * .6 for q in ton), .55 if fin else .85)
    if nom in IRIS and nom != 'voutee':                                                            # l'iris, trop petit pour la cuisson, blanchissait le regard
        fronts = []
        for k in cl(('oeil',)):
            q = VS[k]
            for sg in (-1, 1):
                j = q[(q[:, 0] - c.T['head'][0]) * sg > 0]
                if len(j):
                    fronts.append(j[j[:, 1] < j[:, 1].min() + .0006].mean(0))
        peindre('oeil', np.array(fronts), 0.0062, IRIS[nom])
    if 'chignon' in H:
        peindre('chignon', None, 1, ton)
    if 'barbe' in H:
        if 'barbe' in noms:
            peindre('barbe', None, 1, ton)
    if 'cheveux' in noms and nom != 'voutee':
        peindre('cheveux', None, 1, ton)
    if 'corde' in noms:
        peindre('corde', None, 1, (.40, .30, .17))
    moitie = lambda A: (A[::2, ::2] + A[1::2, ::2] + A[::2, 1::2] + A[1::2, 1::2]) / 4
    for _ in range(2 if fois == 4 else 1):
        R['c'], R['n'] = moitie(R['c']), moitie(R['n'])
    R['n'] = K.redresser(R['n'])
    if nom in COUPES_AU_CHOIX:
        R['poil'] = moitie(moitie(sourcils_)) if fois == 4 else moitie(sourcils_)
    np.savez(TR.dossier(f'v-{nom}.npz'), **R, V=V, U=U, W=W, F=F_, P=P_, parts=np.array(noms))
    K.dit('fini', nom, len(F_), 'triangles')


# ------------------------------------------------------------------ gestes
IPS = 20
MANCHE = dict(marthe=(0, 0, 1), isaure=(0, 0, 1), odile=(0, 0, 1), gil=(0, 0, 1), anselme=(0, 0, 1))                            # au repos, le bâton et la bêche sont debout


def sans_miettes(d, piece, mini):
    """Les triangles sans les îlots de moins de mini triangles d'une pièce."""
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    F = d['F']
    ici = d['P'][F[:, 0]] == list(d['parts']).index(piece)
    u, i = np.unique(d['V'].round(5), axis=0, return_inverse=True)
    f = i.ravel()[F]
    lot = connected_components(coo_matrix((np.ones(2 * len(f)), (f[:, :2].ravel(), f[:, 1:].ravel())), (len(u), len(u))), False)[1][f[:, 0]]
    return F[~(ici & (np.bincount(lot)[lot] < mini))]


def cacher(d):
    """Le tronc de la chemise que le gilet cache s'en va : il le perçait en pointes blanches dès que le buste pliait. À l'épaule, la chemise rentre sous la cape."""
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    parts, F, V = [str(q) for q in d['parts']], d['F'], d['V'].astype(float).copy()
    P3 = d['P'][F[:, 0]] if len(d['P']) == len(V) else d['P']
    arbre = lambda q: BVHTree.FromPolygons(V.tolist(), F[P3 == parts.index(q)].tolist())
    gi, ca, N = arbre('gilet'), arbre('cape'), TR.normales(V, F)
    bras = d['W'][:, [i for i, k in enumerate(NOMS) if k.startswith(('upper_arm', 'forearm', 'hand', 'shoulder'))]].sum(1)
    haut = np.unique(F[P3 == parts.index('haut')])
    ctr, sous, n = V[haut].mean(0), np.zeros(len(V), bool), 0
    for i in haut:
        r = (V[i] - ctr) * [1, 1, 0]
        r /= np.linalg.norm(r) + 1e-9
        if bras[i] < .30:                                                      # couvert : le gilet est devant, au-dessus et au-dessous
            sous[i] = all(gi.ray_cast(Vector(V[i] - r * .05 + [0, 0, z]), Vector(r), .10)[0] is not None for z in (-.022, 0, .022))
        q = ca.ray_cast(Vector(V[i] - N[i] * .03), Vector(N[i]), .05)
        if q[0] is not None and V[i][2] > ctr[2] + .10:
            V[i] -= N[i] * np.clip(.05 - q[3], 0, .022)
            n += 1
    k = (P3 == parts.index('haut')) & sous[F].all(1)
    print('  chemise : cachée', int(k.sum()), 'triangles ; rentrée sous la cape', n, 'points')
    d['F'], d['V'] = F[~k], V
    if len(d['P']) != len(V):
        d['P'] = d['P'][~k]
    return d


def revers(d, c, n=14, bas=.016):
    """La manche s'arrête juste au-dessus du coude, sur un revers roulé que le haut du bras porte seul : coupée dans le pli, elle se déchirait dès que le bras pliait."""
    parts, V, F, W, U = [str(q) for q in d['parts']], d['V'].astype(float).copy(), d['F'], d['W'].astype(float).copy(), d['U'].astype(float)
    P = d['P']
    ha = parts.index('haut')
    for k in 'LR':
        b1, b2 = NOMS.index('upper_arm_' + k), NOMS.index('forearm_' + k)
        e = c.T['lowerarm01.' + k]
        u = c.T['upperarm01.' + k] - e
        u /= np.linalg.norm(u)
        x = np.cross(u, [0, 1., 0])
        x /= np.linalg.norm(x)
        y = np.cross(u, x)
        q = V - e
        t, a, r = q @ u, np.arctan2(q @ y, q @ x), np.linalg.norm(q - (q @ u)[:, None] * u, axis=1)
        bras = (P == ha) & (V[:, 0] * e[0] > 0) & (W[:, [b1, b2, NOMS.index('hand_' + k)]].sum(1) > .5) & (r < .13)
        th = np.arange(n + 1) / n * 2 * np.pi
        pres = np.where(bras & (t > bas) & (t < .075))[0]
        R = np.array([np.average(r[pres], weights=np.exp(-(np.angle(np.exp(1j * (a[pres] - h))) / .45) ** 2)) for h in th])      # le tour de la manche, adouci
        F = F[~(bras[F].all(1) & (t[F] < bas).all(1))]
        z = bras & (t < .10)                                                   # le bout de la manche suit le haut du bras, comme son revers
        m = np.clip((.10 - t[z]) / .05, 0, 1)[:, None]
        plein = np.zeros(W.shape[1])
        plein[b1] = 1
        W[z] = W[z] * (1 - m) + plein * m
        j = z & (t < bas)
        V[j] += (bas + .008 - t[j])[:, None] * u
        dr, dt = np.array([-.030, -.020, -.002, .009, .010, .001]), np.array([.020, .002, -.006, .004, .022, .034])      # le profil du rouleau, du dedans vers le dehors
        pli = 1 + .035 * np.sin(3 * th + 1) + .02 * np.sin(5 * th)
        pli[-1] = pli[0]
        G_ = np.array([[e + u * (h + .004 * np.sin(2 * o + 1)) + (x * np.cos(o) + y * np.sin(o)) * (rr * pp + g_) for o, rr, pp in zip(th, R, pli)] for g_, h in zip(dr, dt)]).reshape(-1, 3)
        T = np.array([w for i in range(5) for s in range(n) for w in ((i * (n + 1) + s, i * (n + 1) + s + 1, (i + 1) * (n + 1) + s + 1), (i * (n + 1) + s, (i + 1) * (n + 1) + s + 1, (i + 1) * (n + 1) + s))])
        A, B, C = (G_[T[:, i]] for i in range(3))
        ax = e + u * .014
        dehors = A - ax - ((A - ax) @ u)[:, None] * u
        if (np.einsum('ij,ij->i', np.cross(B - A, C - A), dehors)[-4 * n:]).sum() < 0:
            T = T[:, ::-1]
        fa = F[(P[F] == ha).all(1) & bras[F].all(1)]                           # la couleur : un coin uni de la manche, dans le plus grand de ses triangles
        ab, ac = U[fa[:, 1]] - U[fa[:, 0]], U[fa[:, 2]] - U[fa[:, 0]]
        g = fa[np.argmax(np.abs(ab[:, 0] * ac[:, 1] - ab[:, 1] * ac[:, 0]))]
        p, h = np.tile(np.abs(np.arange(n + 1) / n * 2 - 1), 6) * .3 + .15, np.repeat(np.linspace(.15, .45, 6), n + 1)
        Un = U[g[0]] * (1 - p - h)[:, None] + U[g[1]] * p[:, None] + U[g[2]] * h[:, None]
        F = np.concatenate([F, T + len(V)])
        V, U = np.concatenate([V, G_]), np.concatenate([U, Un])
        W, P = np.concatenate([W, np.tile(plein, (len(G_), 1))]), np.concatenate([P, np.full(len(G_), ha)])
    d.update(V=V, F=F, W=W, U=U.astype(np.float32), P=P)
    return d


def cape_vivante(d, tient=.62, ecart=.030):
    """La cape n'a pas d'os : près des manches elle suit les bras, en bas elle suit un peu chaque cuisse ; elle s'écarte assez pour qu'aucun coude ne la perce."""
    doux = lambda q: q * q * (3 - 2 * q)
    V, W, P_, parts = d['V'].astype(float).copy(), d['W'].copy(), d['P'], list(d['parts'])
    k, m = np.flatnonzero(P_ == parts.index('cape')), np.flatnonzero(P_ == parts.index('haut'))
    r = [NOMS.index(q + c) for q in ('upper_arm', 'forearm') for c in ('_L', '_R')]
    m = m[W[m][:, r].sum(1) > .6]
    e, j = cKDTree(V[m]).query(V[k], 6)
    a = doux(np.clip(1.25 - e.mean(1) / .13, 0, 1)) * np.clip((V[k][:, 2] - .70) / .20, 0, 1) * tient
    a[W[k][:, NOMS.index('head')] > .3] = 0
    W[k] = W[k] * (1 - a)[:, None] + W[m][j].mean(1) * a[:, None]
    b = doux(np.clip((.92 - V[k][:, 2]) / .45, 0, 1)) * .42                  # le bas
    g = doux(np.clip((V[k][:, 0] + .16) / .32, 0, 1))
    W[k] *= (1 - b)[:, None]
    W[k, NOMS.index('thigh_L')] += b * g
    W[k, NOMS.index('thigh_R')] += b * (1 - g)
    q = V[k] * [1, 1, 0]
    q[:, 1] -= .02
    n = q / np.maximum(np.linalg.norm(q, axis=1, keepdims=True), 1e-6)
    V[k] += n * (ecart * np.clip((1.42 - V[k][:, 2]) / .20, 0, 1))[:, None]
    d['V'], d['W'] = V, W
    return d


def couleur_de(d, c, piece):
    """La couleur moyenne d'une pièce dans l'image."""
    n = len(c)
    P3 = d['P'][d['F'][:, 0]] if len(d['P']) == len(d['V']) else d['P']
    u = d['U'][d['F'][P3 == list(d['parts']).index(piece)]].mean(1)
    return np.median(c[np.clip(((1 - u[:, 1]) * n).astype(int), 0, n - 1), np.clip((u[:, 0] * n).astype(int), 0, n - 1)], axis=0)


def masque(d, n, quoi=('haut', 'cape')):
    """Où est la tenue (rouge) et où est la cape (vert) dans l'image : c'est là que la couleur choisie se pose."""
    from PIL import Image, ImageDraw, ImageFilter
    parts, L = list(d['parts']), []
    P3 = d['P'][d['F'][:, 0]] if len(d['P']) == len(d['V']) else d['P']
    for q in quoi:
        m = Image.new('L', (n, n), 0)
        D = ImageDraw.Draw(m)
        for f in d['F'][np.isin(P3, [parts.index(p) for p in np.atleast_1d(q)])]:
            D.polygon([(float(x * n), float((1 - y) * n)) for x, y in d['U'][f]], fill=255)
        L.append(m.filter(ImageFilter.MaxFilter(5)))
    return Image.merge('RGB', (*L, Image.new('L', (n, n), 0))).resize((256, 256), Image.BOX)


def lisiere(V, F):
    """Les points du bord libre d'une étoffe, serrés, et sa ligne d'épaules exclue."""
    V0, i = np.unique(np.round(V, 5), axis=0, return_inverse=True)
    T = i.reshape(-1)[F]
    E = np.sort(np.concatenate([T[:, [k, (k + 1) % T.shape[1]]] for k in range(T.shape[1])]), 1)
    E, n = np.unique(E[E[:, 0] != E[:, 1]], axis=0, return_counts=True)
    E = V0[E[n == 1]]
    return (E[:, None, 0] + (E[:, 1] - E[:, 0])[:, None] * np.linspace(0, 1, 9)[None, :, None]).reshape(-1, 3)


LARGE = .020                                                                   # la bande du bord de la cape


def bord_de_cape(d, im):
    """Le bleu du masque : la bande qui longe le bord de la cape."""
    from PIL import Image
    from scipy.ndimage import grey_dilation
    P3 = d['P'][d['F'][:, 0]] if len(d['P']) == len(d['V']) else d['P']
    F, V = d['F'][P3 == list(d['parts']).index('cape')], d['V'].astype(float)
    B = lisiere(V, F)
    q = np.random.default_rng(0).integers(0, len(F), 900000)
    w = np.random.default_rng(1).dirichlet((1, 1, 1), len(q))
    e = cKDTree(B).query(np.einsum('sk,ska->sa', w, V[F][q]))[0]
    U = np.einsum('sk,ska->sa', w, d['U'][F][q])
    n = im.size[0]
    m = np.zeros((n, n))
    k = e < LARGE
    np.maximum.at(m, (np.clip(((1 - U[k, 1]) * n).astype(int), 0, n - 1), np.clip((U[k, 0] * n).astype(int), 0, n - 1)), 1)
    r = np.array(im)
    r[..., 2] = np.minimum(grey_dilation(m, 3) * 255, r[..., 1])
    return Image.fromarray(r)


def branche(v, d, c, R):
    """Un bâton de marche, dans la posture de pose : il suit la main droite, dont le geste « debout » le tient droit."""
    from ombres_village import endroit, ligne, tube
    i, ech = NOMS.index('hand_R'), v.c.ech
    v.c.poser(G.droit(v.c))
    L0, T0 = (q[PRIS][i] for q in TR.etat(v.c))
    M0, o = L0, T0 + L0 @ M.FIN['voutee']['off']['R']                            # le creux du poing fermé, là où la main vient se placer ; pas celui de la main ouverte
    bas = BATON['voutee'][0]
    P_, t = ligne([(0, 0, -bas), (.010, .004, -.55), (-.008, -.006, -.15), (.006, .004, .10), (.016, .010, .30), (.050, .016, .385)], 9)
    V, N, F = tube(P_ / ech, np.interp(t, [0, .5, .9, 1], [.0125, .0142, .019, .026]) / ech, 6)
    Q = M0 @ R.T
    P3 = d['P'][d['F'][:, 0]] if len(d['P']) == len(d['V']) else d['P']
    u = d['U'][d['F'][P3 == list(d['parts']).index('ceinture')]].reshape(-1, 2)
    u = np.repeat(np.median(u, 0)[None], len(V), 0)
    W = np.zeros((len(V), len(NOMS)), np.float32)
    W[:, i] = 1
    V, N = o + (V + CREUX_BATON / ech) @ Q.T, N @ Q.T
    return V, N, np.c_[u[:, 0], 1 - u[:, 1]], endroit(V, N, F), W


def alleger_voutee(V, F, W, baton, tete):
    """L'ombre : les mêmes os et les mêmes gestes, 800 triangles au plus, sans image. Le dedans des habits s'en va, la capuche et le bâton restent nets."""
    import bpy
    def reduire(V_, F_, n, poids=None):
        u_, F_ = np.unique(F_, return_inverse=True)
        V_, F_ = V_[u_], F_.reshape(-1, 3)
        _, a, b = np.unique(np.round(V_, 3), axis=0, return_index=True, return_inverse=True)
        P_, F_ = V_[a], b.ravel()[F_]
        F_ = F_[(F_[:, 0] != F_[:, 1]) & (F_[:, 1] != F_[:, 2]) & (F_[:, 0] != F_[:, 2])]
        me = bpy.data.meshes.new('o')
        me.from_pydata(P_.tolist(), [], F_.tolist())
        o = bpy.data.objects.new('o', me)
        bpy.context.scene.collection.objects.link(o)
        bpy.context.view_layer.objects.active = o
        q = o.modifiers.new('d', 'DECIMATE')
        q.ratio = n / len(F_)
        if poids is not None:
            g_ = o.vertex_groups.new(name='g')
            for i, p in enumerate(poids(P_)):
                g_.add([i], float(p), 'REPLACE')
            q.vertex_group, q.invert_vertex_group, q.vertex_group_factor = 'g', True, .8
        bpy.ops.object.modifier_apply(modifier='d')
        me = o.data
        me.calc_loop_triangles()
        return np.array([v_.co[:] for v_ in me.vertices]), np.array([t.vertices[:] for t in me.loop_triangles])
    A, C_, B = reduire(V, F[~tete], 560, lambda P_: np.clip((P_[:, 2] - 1.25) / .1, 0, 1)), reduire(V, F[tete], 180), reduire(baton[0], baton[3], 26)
    A = np.concatenate([A[0], C_[0]]), np.concatenate([A[1], C_[1] + len(A[0])])
    WA, WB = W[cKDTree(V).query(A[0])[1]], np.repeat(baton[4][:1], len(B[0]), 0)
    V2, F2 = np.concatenate([A[0], B[0]]), np.concatenate([A[1], B[1] + len(A[0])])
    return V2, F2, np.concatenate([WA, WB])


def gestes(nom):
    from glb import Glb
    from PIL import Image
    from scipy.ndimage import median_filter
    import isaure_corps as I
    G.TAILLE[nom] = TAILLE[nom]
    v = G.Vivant(nom, False)
    d = dict(np.load(TR.dossier(f'v-{nom}.npz')))
    if nom in COUPE:
        d['F'] = sans_miettes(d, 'haut', 60 if nom in COUPES_AU_CHOIX else 30)
    if nom in COUPES_AU_CHOIX:
        d = cacher(d)
        G.droit(v.c, .22)
        d = revers(d, v.c)
    d = H_.dessous(d)                  # ce qui est dessous rentre un peu : rien ne perce
    if nom == 'thais':                                                         # le bas du tablier se soulève avec la cuisse la plus proche, comme une vraie toile posée dessus
        pt = lambda k: np.unique(d['F'][d['P'][d['F'][:, 0]] == list(d['parts']).index(k)])
        ta, pa = pt('tablier'), pt('pantalon')
        e_, k_ = cKDTree(d['V'][pa]).query(d['V'][ta], 6)
        fk = np.zeros(len(d['V']), bool)                                       # ce que le cuir cache toujours, le devant des cuisses, s'en va : il le perçait à chaque pas
        z_, x_ = d['V'][pa][:, 2], np.abs(d['V'][pa][:, 0])
        fk[pa] = (cKDTree(d['V'][ta][:, [0, 2]]).query(d['V'][pa][:, [0, 2]])[0] < .10) & (z_ > .51) & (z_ < 1.02) & (x_ < .20) & (d["V"][pa][:, 1] < d["V"][pa][:, 1].mean() + .035)
        d['F'] = d['F'][~fk[d['F']].all(1)]
        d['V'][ta, 1] -= .042 * np.clip((.66 - d['V'][ta][:, 2]) / .14, 0, 1) * (d['V'][ta][:, 1] < d['V'][pa][:, 1].mean())
        d['V'][pa, 1] += .035 * np.clip((z_ - .40) / .06, 0, 1) * np.clip((.60 - z_) / .06, 0, 1)
        m_ = (.88 * np.clip((.80 - d['V'][ta][:, 2]) / .22, 0, 1) * np.clip((.19 - e_.mean(1)) / .06, 0, 1))[:, None]
        d['W'][ta] = d['W'][ta] * (1 - m_) + d['W'][pa][k_].mean(1) * m_
    if nom == 'odile':                                                         # le châle passe franchement par-dessus les manches
        k = d['P'] == list(d['parts']).index('chale')
        d['V'][k] += TR.normales(d['V'], d['F'])[k] * .011
    if nom in ('isaure', 'voutee') or nom.startswith('aventurier'):
        d = cape_vivante(d) if nom == 'isaure' else cape_vivante(d, .96, .050 if nom == 'voutee' else .045)      # une cape courte : elle suit le coude qui pousse sur la béquille
    if nom.startswith('aventurier'):                                           # une main ouverte, qui balance : aucun de ses points ne tient à la cuisse qu'il touchait au repos, ni à l'autre main
        k = np.unique(d['F'][d['P'][d['F'][:, 0]] == list(d['parts']).index('mains')])
        for c_, sg in (('_L', 1), ('_R', -1)):
            i = k[d['V'][k][:, 0] * sg > 0]
            w = d['W'][i] * np.array([q.endswith(c_) and q.startswith(('upper_arm', 'forearm', 'hand', 'fingers', 'thumb')) for q in NOMS])
            t = w.sum(1)
            bon = t > .2
            print('  mains', c_, 'points mal tenus', int((d['W'][i].sum(1) - t > .05).sum()), 'perdus', int((~bon).sum()))
            j = cKDTree(d['V'][i[bon]]).query(d['V'][i], 1)[1]
            w = np.where(bon[:, None], w, w[bon][j])
            d['W'][i] = w / w.sum(1, keepdims=True)
    ech, sol = MONDE[nom] = v.c.ech, v.sol
    v.c.poser(G.droit(v.c))
    LB, TB = TR.etat(v.c)
    M.preparer(sys.modules[__name__], v, LB[PRIS], TB[PRIS])
    jambe = None
    if nom.startswith('aventurier'):
        import platre
        jambe = platre.tibia(v.c, nom)
        platre.caler(v.c, v.al, nom)
    clips = {}
    for n, (f, duree) in ({**LISTE, **M.liste(nom)} if nom != 'voutee' else VOUTEE).items():
        if n in ('marche', 'course', 'porte', 'seau', 'papillon', 'imiter', 'outil_marche'):      # des jambes courtes font des pas plus courts, et plus de pas : la vitesse au sol reste celle du jeu
            duree *= G.ALLURE[nom].get('pas', 1.)
        ni = max(12, int(round(duree * IPS)))
        G.GESTES[n] = f
        L, T_ = [], []
        for i in range(ni + 1):
            v.matrices(n, (i / ni) % 1 if n != 'leve' else i / ni)
            l, p = TR.etat(v.c)
            L.append(l[PRIS]); T_.append(p[PRIS] - [0, 0, sol])
        clips[n] = np.array(L), np.array(T_), ni / duree
    v.c.poser(G.droit(v.c))
    LB, TB = TR.etat(v.c)
    LB, TB = LB[PRIS], TB[PRIS]
    # la carrure : mêmes rotations, os plus écartés
    cou, ctr = TB[NOMS.index('neck')][2], TB[NOMS.index('spine')] * [1, 1, 0]
    B1 = elargir(nom, TB, cou, ctr)
    B1[:2] = TB[:2]
    for n, (L, T_, ips) in clips.items():
        T2 = T_.copy()
        for i, p in enumerate(PARENTS):
            if p is not None and NOMS[i] != 'hips':
                T2[:, i] = T2[:, p] + np.einsum('fab,b->fa', L[:, p] @ LB[p].T, B1[i] - B1[p])
        clips[n] = L, T2, ips
    V, U, W, F_ = elargir(nom, d['V'].astype(float), cou, ctr), d['U'], d['W'], d['F']
    s = np.array([0, 0, sol])
    J, Wq = TR.quatre(W)
    N_ = TR.normales(V, F_)
    # une seule image : les plis et les creux y sont peints
    ao, pli = np.clip(d['a'][..., :1] * 1.12, 0, 1), np.clip(d['n'][..., 2:3] * 2 - 1, 0, 1)
    if nom in COUPES_AU_CHOIX:                                                 # quelques rayons d'ombre se perdaient sous la peau : ils laissaient des traits noirs sur la mâchoire et au coin des yeux
        pe = np.array(masque(d, len(ao), (('tete', 'mains', 'oeil'), 'haut')).resize((len(ao),) * 2))[..., :1] / 255
        ao = ao * (1 - pe) + pe * np.clip(median_filter(ao, (3, 3, 1)), .62, 1)
    c = teinter(nom, d['c'], d) * (.30 + .70 * ao) * (.50 + .50 * pli ** 2.2)
    os.makedirs(SORTIE, exist_ok=True)
    Image.fromarray((TR.srgb(np.clip(c, 0, 1)) * 255 + .5).astype(np.uint8)).save(os.path.join(SORTIE, nom + '.png'), optimize=True)
    g = Glb('TITAN, atelier de finition')
    g.squelette(NOMS, PARENTS, LB, (B1 - s) * ech)
    if jambe is None:
        g.maillage(nom, (V - s) * ech, N_, np.c_[U[:, 0], 1 - U[:, 1]], F_, J, Wq, g.matiere(nom, (1., 1., 1.), double=True))
    else:                                                                      # trois maillages sur le même squelette : tout le monde, la botte droite, le plâtre. Le jeu montre l'un ou l'autre des deux derniers
        import platre_formes as FO
        parts = list(d['parts'])
        q = (V - jambe[1]) @ jambe[0] * ech
        cache = (V[:, 0] < 0) & (np.hypot(q[:, 0], q[:, 1]) < .16) & (q[:, 2] < .305)
        P3 = d['P'][F_[:, 0]] if len(d['P']) == len(V) else d['P']
        bt = (P3 == parts.index('botte-D')) | ((P3 == parts.index('pantalon')) & cache[F_].any(1))
        m = g.matiere(nom, (1., 1., 1.), double=True)
        for n_, k in ((nom, ~bt), ('botte', bt)):
            i, F2 = np.unique(F_[k], return_inverse=True)
            g.maillage(n_, ((V - s) * ech)[i], N_[i], np.c_[U[:, 0], 1 - U[:, 1]][i], F2.reshape(-1, 3), J[i], Wq[i], m)
        Vp, Fp, Up, im = FO.pour_le_jeu(couleur_de(d, c, 'mains'), couleur_de(d, c, 'pantalon'))
        im.save(os.path.join(SORTIE, nom + '-platre.png'), optimize=True)
        pm = Image.new('RGB', (128, 128))                                       # les orteils qui dépassent : la seule peau de cette image, en bas à gauche ; le même masque pour les deux
        pm.paste((255, 0, 0), (0, round(128 * .94), 64, 128))
        pm.save(os.path.join(SORTIE, 'aventurier-platre-peau.png'), optimize=True)
        pm = Image.new('RGB', (128, 128))                                       # le revers du pantalon, en bas à droite
        pm.paste((0, 255, 0), (64, round(128 * .94), 128, 128))
        pm.save(os.path.join(SORTIE, 'aventurier-platre-habits.png'), optimize=True)
        Np = TR.normales(Vp, Fp) @ jambe[0].T
        Wp = np.zeros((len(Vp), len(NOMS)), np.float32)
        Wp[:, NOMS.index('shin_R')] = 1
        g.maillage('platre', (Vp / ech @ jambe[0].T + jambe[1] - s) * ech, Np, np.c_[Up[:, 0], 1 - Up[:, 1]], Fp, *TR.quatre(Wp), g.matiere('platre', (1., 1., 1.), double=True))
        bord_de_cape(d, masque(d, len(c))).save(os.path.join(SORTIE, nom + '-teintes.png'), optimize=True)
        pe = np.array(masque(d, len(c), (('tete', 'mains'), 'haut')).resize((256, 256)))      # la peau (rouge), les yeux (bleu) ; les sourcils, là où l'image s'assombrit sur le front
        so = Image.fromarray((np.clip(d['poil'], 0, 1) * 255).astype(np.uint8)).resize((512, 512), Image.BOX)
        ha = np.array(masque(d, len(c), ('gilet', 'pantalon')).resize((512, 512), Image.BILINEAR))                 # le gilet (rouge), le pantalon (vert), les sourcils (bleu)
        ha[..., 2] = np.minimum(np.array(so), np.array(Image.fromarray(pe[..., 0]).resize((512, 512))))
        Image.fromarray(ha).save(os.path.join(SORTIE, nom + '-habits.png'), optimize=True)
        pe[..., 1], pe[..., 2] = 0, np.array(masque(d, len(c), ('oeil', 'haut')))[..., 0]
        Image.fromarray(pe).save(os.path.join(SORTIE, nom + '-peau.png'), optimize=True)
        import coques
        q = np.load(TR.dossier(f'v-{nom}-coupes.npz'))
        mc = g.matiere('cheveux', (1., 1., 1.), double=True)
        for k in coques.COUPES:
            Vh = elargir(nom, q[k + ':V'].astype(float), cou, ctr)
            Wh = np.zeros((len(Vh), len(NOMS)), np.float32)
            Wh[:, NOMS.index('head')] = 1
            g.maillage('cheveux_' + k, (Vh - s) * ech, q[k + ':N'], q[k + ':U'], q[k + ':F'], *TR.quatre(Wh), mc)
        Image.fromarray((TR.srgb(coques.image()) * 255 + .5).astype(np.uint8)).save(os.path.join(SORTIE, 'aventurier-cheveux.png'), optimize=True)
        print('botte', int(bt.sum()), 'plâtre', len(Fp), 'triangles')
    if nom == 'voutee':                                                        # son bâton fait partie d'elle : une branche un peu tordue, tenue par la main droite
        baton = branche(v, d, c, clips['debout'][0][0, NOMS.index('hand_R')])
        g.maillage('baton', *(baton[0] * ech - s * ech, baton[1]), *baton[2:4], *TR.quatre(baton[4]), g.matiere(nom, (1., 1., 1.), double=True))
    for k in 'RL':
        g.vide('prise_' + k, 'hand_' + k, (v.c.L[f'wrist.{k}'].T @ (I.poignee(v.c, k) - v.c.T[f'wrist.{k}'])) * ech)
    if nom in MANCHE:                                                          # un long manche : l'axe vertical du nœud suit le manche quand la personne tient son outil
        u = np.array(MANCHE[nom]) / np.linalg.norm(MANCHE[nom])
        x = np.cross([0, -1., 0], u) if abs(u[1]) < .5 else np.cross(Z, u)
        x /= np.linalg.norm(x)
        g.vide('manche_R', 'hand_R', (v.c.L['wrist.R'].T @ (I.poignee(v.c, 'R') - v.c.T['wrist.R'])) * ech, clips['outil'][0][0, NOMS.index('hand_R')].T @ np.stack([x, np.cross(u, x), u], 1))
    if 'bequille' in M.FIN[nom]:                                               # l'axe vertical du nœud suit la béquille, son axe avant la poignée
        g.vide('bequille_R', 'hand_R', M.FIN[nom]['bequille'][0] * ech, M.FIN[nom]['bequille'][1])
    for k, R_ in M.FIN[nom]['N'].items():                                      # les six derniers : un nœud par main, dont l'axe vertical suit tout ce qu'elle serre
        g.vide('manche_' + k, 'hand_' + k, M.FIN[nom]['off'][k] * ech, R_)
    if 'luth' in M.FIN[nom]:
        g.vide('luth', 'chest', M.FIN[nom]['luth'][0] * ech, M.FIN[nom]['luth'][1])
    if nom in ('tomaz', 'cyprien'):                                            # l'épaule droite, où la poutre se pose
        i = NOMS.index('chest')
        g.vide('epaule_R', 'chest', (LB[i].T @ (B1[NOMS.index('upper_arm_R')] * [.80, 1, 1] + [0, 0, .085] - B1[i])) * ech, LB[i].T)
    if nom == 'anselme':
        i = NOMS.index('chest')
        z = B1[NOMS.index('upper_arm_L')][2] - .22
        k = np.abs(V[:, 2] - z) < .05
        k &= np.abs(V[:, 0] - .05) < .06
        g.vide('poitrine', 'chest', (LB[i].T @ (np.array([.045, V[k][:, 1].min() - .020, z]) - B1[i])) * ech, LB[i].T @ rot(X, -8))
    for n, (L, T_, ips) in clips.items():
        g.geste(n, L, T_ * ech, ips=ips)
    if nom in M.METIERS:
        import json
        json.dump({k: [round(float(x), 4) for x in q] for k, q in M.TOUCHE.items()}, open(TR.dossier(f'v-{nom}-touche.json'), 'w'))
    if nom == 'voutee':
        visible = ~np.isin(d['P'][F_[:, 0]] if len(d['P']) == len(V) else d['P'], [list(d['parts']).index(q) for q in ('oeil', 'gilet', 'ceinture', 'cheveux')])
        rang = d['P'][F_[:, 0]] if len(d['P']) == len(V) else d['P']
        V2, F2, W2 = alleger_voutee(V, F_[visible], W, baton, (rang == list(d['parts']).index('tete'))[visible])
        h = Glb('TITAN, atelier de finition')
        h.squelette(NOMS, PARENTS, LB, (B1 - s) * ech)
        h.maillage(nom, (V2 - s) * ech, TR.normales(V2, F2), np.zeros((len(V2), 2)), F2, *TR.quatre(W2), h.matiere(nom, (1., 1., 1.), double=True))
        for n, (L, T_, ips) in clips.items():
            h.geste(n, L, T_ * ech, ips=ips)
        print(nom, 'ombre', h.ecrire(os.path.join(SORTIE, nom + '-ombre.glb')), 'octets,', len(F2), 'triangles')
    print(nom, g.ecrire(os.path.join(SORTIE, nom + '.glb')), 'octets,', len(F_), 'triangles,', len(NOMS), 'os,', len(clips), 'gestes', flush=True)


if __name__ == '__main__':
    for n_ in sys.argv[2:]:
        import bpy
        bpy.ops.wm.read_factory_settings(use_empty=True)
        dict(cuire=cuire, gestes=gestes)[sys.argv[1]](n_)
