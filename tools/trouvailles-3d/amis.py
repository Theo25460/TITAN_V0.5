"""Les autres compagnons : l'hermine en robe d'hiver, la loutre. Même mécanique que le renard (renard.py) : ici, leurs têtes, leurs robes et leurs poses."""
from formes import *
from membres import patte, queue

BLANC = dict(blanc=(.64, .60, .525), roux=(.64, .60, .525), dos=(.58, .535, .455), flanc=(.63, .59, .515), clair=(.68, .645, .58), queue=(.63, .59, .515), noir=(.004, .0035, .003), larme=(.16, .11, .085), gris=(.5, .47, .42), rose=(.46, .235, .180))
BRUN = dict(roux=(.120, .066, .032), dos=(.082, .045, .023), flanc=(.112, .063, .032), clair=(.470, .375, .265), queue=(.078, .043, .022), noir=(.030, .020, .014), larme=(.030, .020, .014), gris=(.3, .26, .2), rose=(.10, .06, .045))
TEINTES = dict(hermine=BLANC, loutre=BRUN)


# ------------------------------------------------------------------ les têtes, dans le repère du crâne : museau vers -Y, yeux à la hauteur 0

def tete_hermine(a):
    """Long crâne plat, museau court et rond, oreilles basses en demi-lune."""
    f = Champ()
    y0, yb, p = -.030, -.030 - a['museau'], a['poil']
    f.oeuf((0, .012, .003), (.0315, .0430, .0275), poil=.0085 * p, teinte='dos', sens=(0, 1, .05))
    f.cone((0, .030, .000), (0, .056, -.016), .0285, .0310, k=.02, poil=.0125 * p, teinte='dos', sens=(0, .9, -.4))
    f.cone((0, yb + .0100, -.0130), (0, y0 + .006, -.0020), .0112, .0195, k=.012, poil=.0042 * p, teinte='dos')
    f.paire('cone', (.0056, yb + .0095, -.0185), (.0140, y0 + .004, -.0150), .0090, .0125, k=.007, poil=.0050 * p, teinte='clair', sens=(.18, .95, -.15))
    f.cone((0, yb + .0145, -.0262), (0, y0 + .022, -.0240), .0066, .0135, k=.005, poil=.0055 * p, teinte='clair', sens=(0, 1, -.15))
    f.paire('cone', (.0190, y0 + .012, -.0080), (.0265, .016, -.0100), .0125, .0170, k=.016, poil=.0095 * p, teinte='clair', sens=(.35, .9, -.25))
    # l'oreille : une coquille ronde, ourlée
    R = Matrix.Rotation(-.55, 3, 'Z') @ Matrix.Rotation(-.22, 3, 'X')
    f.oeuf((.0275, .0130, .0235), (.0125, .0062, .0125), k=.005, poil=.0045 * p, teinte='dos', sens=(.3, .5, .8), rot=R)
    f.oeuf((-.0275, .0130, .0235), (.0125, .0062, .0125), k=.005, poil=.0045 * p, teinte='dos', sens=(-.3, .5, .8), rot=R.inverted())
    f.paire('oeuf', (.0290, .0070, .0235), (.0078, .0055, .0078), k=.003, poil=.0022 * p, teinte='rose', sens=(0, -.4, 1), creux=True)
    return f


def masque_hermine(P, C, T, tire=.5):
    """blanche, à peine grisée sur le chanfrein, l'intérieur de l'oreille rosé, un trait pour la bouche"""
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    yb = -.060
    C = C * (1 - .16 * np.exp(-(x / .009) ** 2 - ((z + .004) / .010) ** 2) * (y < -.020))[:, None]
    q = np.exp(-((x - .0290) / .0065) ** 2 - ((z - .0232) / .0065) ** 2) * (y < .0125) * .85
    C = C * (1 - q[:, None]) + np.array(T['rose']) * q[:, None]
    k = np.clip((y - yb - .006) / .028, 0, 1)
    d = np.abs(z - (-.0238 + .0020 * k + .0050 * k ** 3)) + np.clip(y + .030, 0, None) + np.clip(yb + .005 - y, 0, None)
    q = (np.exp(-(d / .0012) ** 2) * .62)[:, None]
    return C * (1 - q) + np.array(T['larme']) * q


def tete_loutre(a):
    """Crâne large et plat, joues pleines, gros coussins à moustaches, oreilles minuscules."""
    f = Champ()
    y0, yb, p = -.030, -.030 - a['museau'], a['poil']
    f.oeuf((0, .014, .002), (.0430, .0480, .0310), poil=.0070 * p, teinte='dos', sens=(0, 1, .05))
    f.cone((0, .030, .000), (0, .060, -.020), .0400, .0430, k=.025, poil=.0095 * p, teinte='dos', sens=(0, .9, -.4))
    f.cone((0, yb + .0130, -.0100), (0, y0 + .008, .0000), .0150, .0255, k=.014, poil=.0040 * p, teinte='dos')
    f.paire('cone', (.0095, yb + .0120, -.0190), (.0230, y0 + .006, -.0160), .0130, .0165, k=.009, poil=.0050 * p, teinte='roux', sens=(.3, .95, -.1))
    f.cone((0, yb + .0175, -.0300), (0, y0 + .024, -.0270), .0090, .0190, k=.006, poil=.0055 * p, teinte='clair', sens=(0, 1, -.15))
    f.paire('cone', (.0270, y0 + .012, -.0120), (.0360, .018, -.0140), .0160, .0220, k=.020, poil=.0080 * p, teinte='roux', sens=(.35, .9, -.2))
    f.paire('oeuf', (.0385, .0200, .0190), (.0075, .0045, .0078), k=.004, poil=.0034 * p, teinte='dos', sens=(.4, .6, .5))
    f.paire('oeuf', (.0405, .0158, .0190), (.0042, .0034, .0044), k=.002, poil=.0018 * p, teinte='rose', sens=(0, 0, 1), creux=True)
    return f


def masque_loutre(P, C, T, tire=.5):
    """brune au-dessus, la lèvre, le menton et la gorge crème"""
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
    yb = -.060
    n = bruit(P, 220, 3) * .0018 + bruit(P, 80, 11) * .0030
    ligne = np.interp(y, [yb, -.045, -.028, .0, .03, .06], [-.0260, -.0195, -.0145, -.0150, -.0200, -.0290])
    b = np.clip((ligne + n - z) / .011 + .5, 0, 1)
    b = (b * .4 + (tire < b) * .6) * np.clip((.020 - y) / .030, 0, 1)
    C = C * (1 - b[:, None]) + np.array(T['clair']) * b[:, None]
    k = np.clip((y - yb - .006) / .030, 0, 1)
    d = np.abs(z - (-.0288 + .0024 * k + .0060 * k ** 3)) + np.clip(y + .030, 0, None) + np.clip(yb + .004 - y, 0, None)
    q = (np.exp(-(d / .0014) ** 2) * .75)[:, None]
    return C * (1 - q) + np.array(T['larme']) * q


# deux grands yeux noirs chez l'une comme chez l'autre
AMIS = {
    'hermine': dict(ech=.62, museau=.030, bout=.0068, nez=-.0125, crane=(.0315, .0430, .0275), oeil=.0092, ecart=.0186, ouv=1.12, bride=.10, pup=1.75, iris=(.050, .026, .012), poil=1.0, tete=1.30, corps=1.0, pelage=1.0, queue=1.0,
                    forme=tete_hermine, masque=masque_hermine),
    'loutre': dict(ech=.95, museau=.030, bout=.0112, nez=-.0110, crane=(.0430, .0480, .0310), oeil=.0098, ecart=.0262, orbite=np.array([0, -.0062, .0072]), ouv=1.15, bride=.08, pup=1.60, iris=(.070, .036, .015), poil=1.0, tete=1.32, corps=1.0, pelage=.42, queue=1.0,
                   forme=tete_loutre, masque=masque_loutre),
}
sans = lambda P, N, C, T: C


def echine(f, pts, poil, teinte='dos', k=.05):
    """le dos d'un animal souple : une suite de points (y, z, rayon), de la croupe à la nuque ; le poil va vers la queue"""
    for (y0, z0, r0), (y1, z1, r1) in zip(pts, pts[1:]):
        s = norme(np.array([0, y0 - y1, z0 - z1]))
        f.cone((0, y0, z0), (0, y1, z1), r0, r1, k=k, poil=poil, teinte=teinte, sens=tuple(norme(s + [0, 0, -.25])))


def bout_noir(f, pts):
    queue(f, pts, .017, blanc=.44, teintes=('queue', 'noir'))


# ------------------------------------------------------------------ l'hermine

def hermine_guette(a):
    """Dressée comme un cierge, les mains sur la poitrine : elle surveille l'horizon."""
    f = Champ()
    f.oeuf((0, .034, .086), (.064, .070, .080), k=.05, poil=.0165, teinte='dos', sens=(0, .3, -.95))
    echine(f, [(.030, .100, .058), (.014, .190, .051), (-.004, .285, .049), (-.014, .355, .046), (-.022, .425, .041)], .0165)
    f.cone((0, -.034, .345), (0, -.030, .120), .034, .040, k=.04, poil=.0150, teinte='clair', sens=(0, -.1, -1))
    f.paire('oeuf', (.044, .006, .058), (.031, .055, .044), k=.03, poil=.0120, teinte='flanc', sens=(.1, -.2, -1))
    f.paire('cone', (.034, -.026, .350), (.036, -.060, .296), .0215, .0150, k=.02, poil=.0110, teinte='flanc', sens=(0, -.2, -1))
    f.paire('cone', (.036, -.060, .296), (.026, -.082, .250), .0145, .0105, k=.012, poil=.0075, teinte='blanc', sens=(0, -.3, -1))
    f.paire('oeuf', (.0245, -.088, .238), (.0100, .0105, .0150), k=.008, poil=.0050, teinte='blanc', sens=(0, -.3, -1))
    pieds = []
    for sg in (1, -1):
        b = (sg * .050, -.062, 0)
        patte(f, [(sg * .050, .040, .020, .0170), (sg * .050, -.026, .016, .0140)], b, 'blanc', -1, pied='blanc')
        pieds.append(b)
    bout_noir(f, [(0, .092, .040, .018), (.050, .128, .030, .019), (.116, .134, .028, .020), (.176, .106, .028, .020), (.222, .058, .028, .019), (.250, .004, .028, .013), (.262, -.034, .028, .005)])
    return f, Matrix.Translation(Vector((0, -.036, .466))), pieds, sans


def hermine_assis(a):
    """Posée sur ses quatre pattes, le cou levé."""
    f = Champ()
    f.oeuf((0, .176, .094), (.056, .076, .062), k=.05, poil=.0165, teinte='dos', sens=(0, .8, -.6))
    echine(f, [(.190, .105, .052), (.110, .142, .056), (.020, .138, .055), (-.060, .122, .053), (-.108, .178, .044), (-.128, .236, .040)], .0165)
    f.cone((0, -.104, .150), (0, -.142, .214), .036, .032, k=.035, poil=.0145, teinte='clair', sens=(0, -.4, -.9))
    f.paire('oeuf', (.042, .168, .068), (.029, .058, .052), k=.03, poil=.0120, teinte='flanc', sens=(.1, .3, -1))
    pieds = []
    for sg in (1, -1):
        b = (sg * .035, -.112 + .016 * (sg < 0), 0)
        f.cone((sg * .034, -.070, .115), (sg * .036, -.080, .070), .026, .0175, k=.03, poil=.0110, teinte='flanc', sens=(0, .1, -1))
        patte(f, [(sg * .036, -.080, .072, .0170), (sg * .035, -.090, .034, .0120)], b, 'blanc', -1, pied='blanc')
        c = (sg * .050, .100 + .020 * (sg < 0), 0)
        patte(f, [(sg * .048, .160, .022, .0165), (sg * .050, .126, .016, .0135)], c, 'blanc', -1, pied='blanc')
        pieds += [b, c]
    bout_noir(f, [(0, .240, .086, .018), (.010, .290, .066, .019), (.024, .340, .058, .020), (.040, .388, .068, .020), (.054, .430, .096, .018), (.062, .458, .130, .012), (.064, .470, .156, .004)])
    return f, Matrix.Translation(Vector((0, -.146, .276))), pieds, sans


def hermine_bondit(a):
    """En l'air, le dos en arc : c'est ainsi qu'elle court."""
    f = Champ()
    echine(f, [(.196, .196, .050), (.140, .272, .054), (.056, .318, .053), (-.030, .306, .053), (-.098, .270, .050), (-.150, .292, .042), (-.186, .318, .039)], .0165)
    f.oeuf((0, .186, .206), (.050, .062, .056), k=.05, poil=.0160, teinte='dos', sens=(0, .8, -.5))
    f.cone((0, -.112, .240), (0, -.186, .292), .036, .030, k=.03, poil=.0140, teinte='clair', sens=(0, .3, -.95))
    f.paire('oeuf', (.036, .206, .178), (.026, .056, .044), k=.03, poil=.0120, teinte='flanc', sens=(0, .8, -.6), rot=Matrix.Rotation(.7, 3, 'X'))
    pieds = []
    for sg in (1, -1):
        d = .020 * (sg < 0)
        f.cone((sg * .032, -.098, .250), (sg * .034, -.140 + d, .208), .0250, .0165, k=.03, poil=.0110, teinte='flanc', sens=(0, -.5, -.8))
        b = (sg * .034, -.262 + d, .148)
        patte(f, [(sg * .034, -.140 + d, .208, .0165), (sg * .034, -.196 + d, .176, .0125), (sg * .034, -.236 + d, .160, .0105)], b, 'blanc', -1, pied='blanc')
        c = (sg * .038, .356 - d, .060)
        patte(f, [(sg * .038, .232, .160, .0200), (sg * .038, .284 - d, .124, .0150), (sg * .038, .336 - d, .094, .0110)], c, 'blanc', -1, pied='blanc')
        pieds += [b, c]
    bout_noir(f, [(0, .240, .222, .018), (.004, .292, .250, .019), (.010, .346, .290, .020), (.016, .392, .334, .020), (.020, .428, .376, .018), (.022, .452, .410, .012), (.022, .464, .432, .004)])
    return f, Matrix.Translation(Vector((0, -.212, .338))) @ Matrix.Rotation(math.radians(6), 4, 'X'), pieds, sans


# ------------------------------------------------------------------ la loutre : fuselée, la queue épaisse à la racine

def gorge(z0, y1, l=.052):
    def bavette(P, N, C, T):
        x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
        k = np.clip((l + bruit(P, 60, 2) * .010 - x) / .024 + .5, 0, 1) * np.clip((-N[:, 1] - .05) / .45, 0, 1) * np.clip((z - z0) / .08, 0, 1) * (y < y1) * .80
        return C * (1 - k[:, None]) + np.array(T['clair']) * k[:, None]
    return bavette


def loutre_assis(a):
    """Assise, le buste droit, les mains posées devant elle."""
    f = Champ()
    f.oeuf((0, .074, .098), (.094, .104, .092), k=.06, poil=.0140, teinte='dos', sens=(0, .3, -.95))
    echine(f, [(.052, .120, .084), (.016, .205, .076), (-.014, .290, .068), (-.032, .362, .063), (-.040, .415, .061)], .0140, k=.06)
    f.cone((0, -.050, .330), (0, -.022, .130), .048, .062, k=.05, poil=.0130, teinte='flanc', sens=(0, -.1, -1))
    f.paire('oeuf', (.066, .034, .072), (.044, .078, .062), k=.04, poil=.0125, teinte='flanc', sens=(.1, -.2, -1))
    pieds = []
    for sg in (1, -1):
        f.cone((sg * .046, -.034, .285), (sg * .054, -.066, .190), .036, .0250, k=.04, poil=.0120, teinte='flanc', sens=(0, 0, -1))
        b = (sg * .042, -.122, 0)
        patte(f, [(sg * .054, -.066, .192, .0245), (sg * .048, -.090, .110, .0190), (sg * .043, -.102, .040, .0150)], b, 'roux', -1, pied='roux', e=1.30)
        c = (sg * .088, -.066, 0)
        patte(f, [(sg * .082, .050, .024, .0240), (sg * .086, -.020, .019, .0190)], c, 'roux', -1, pied='roux', e=1.45)
        pieds += [b, c]
    queue(f, [(0, .150, .062, .056), (.070, .186, .050, .050), (.146, .180, .042, .042), (.208, .136, .036, .034), (.252, .074, .031, .026), (.280, .010, .026, .017), (.296, -.046, .021, .006)], .0125, teintes=('queue', 'queue'))
    return f, Matrix.Translation(Vector((0, -.072, .448))), pieds, gorge(.17, .0)


def loutre_etire(a):
    """À plat ventre, étirée de tout son long, le menton sur l'herbe."""
    f = Champ()
    echine(f, [(.235, .066, .066), (.120, .080, .076), (.000, .082, .073), (-.100, .080, .066), (-.166, .090, .056), (-.204, .098, .051)], .0140, k=.06)
    f.paire('oeuf', (.056, .222, .052), (.036, .070, .044), k=.04, poil=.0125, teinte='flanc', sens=(.2, .8, -.4))
    pieds = []
    for sg in (1, -1):
        d = .034 * (sg < 0)
        f.cone((sg * .046, -.105, .066), (sg * .070, -.160 + d, .036), .032, .0230, k=.03, poil=.0120, teinte='flanc', sens=(0, -.6, -.6))
        b = (sg * .076, -.284 + d, 0)
        patte(f, [(sg * .070, -.160 + d, .036, .0230), (sg * .076, -.216 + d, .024, .0185), (sg * .076, -.258 + d, .020, .0150)], b, 'roux', -1, pied='roux', e=1.30)
        patte(f, [(sg * .070, .270, .034, .0260), (sg * .086, .330 - d, .024, .0200)], (sg * .090, .366 - d, 0), 'roux', -1, pied='roux', e=1.40)
        pieds.append(b)
    queue(f, [(0, .280, .058, .054), (.006, .350, .048, .046), (.018, .425, .040, .037), (.036, .500, .034, .028), (.060, .570, .028, .018), (.082, .625, .022, .006)], .0125, teintes=('queue', 'queue'))
    return f, Matrix.Translation(Vector((0, -.236, .104))) @ Matrix.Rotation(math.radians(4), 4, 'X'), pieds, gorge(-.02, -.10)


def loutre_couche(a):
    """En rond, le menton posé sur la queue."""
    f = Champ()
    t = np.linspace(0, 1, 9)
    A = np.radians(np.interp(t, [0, 1], [-20, 204]))
    R = .128
    dos = np.stack([R * np.cos(A) * 1.12, .046 + R * np.sin(A) * .94, np.interp(t, [0, .3, .7, 1], [.074, .082, .080, .074])], 1)
    ep = np.interp(t, [0, .2, .5, .8, 1], [.072, .070, .066, .064, .060])
    for i in range(8):
        f.cone(tuple(dos[i]), tuple(dos[i + 1]), ep[i], ep[i + 1], k=.05, poil=.0140, teinte='dos', sens=tuple(norme(dos[i] - dos[i + 1] + [0, 0, -.030])))
    f.oeuf((R * .98, -.026, .058), (.048, .064, .054), k=.035, poil=.0125, teinte='flanc', sens=(-.25, -.6, -.7))
    tx, ty, tz = -.030, -.112, .112
    f.cone((-R * .98, -.030, .080), (tx - .024, ty + .040, tz - .016), .058, .052, k=.04, poil=.0140, teinte='dos', sens=(-.5, .5, -.6))
    f.cone((-R * .90, -.064, .052), (tx - .012, ty + .012, .058), .040, .040, k=.035, poil=.0130, teinte='clair', sens=(.4, -.5, -.6))
    b = (tx + .060, ty - .046, .046)
    f.cone((tx - .050, ty + .020, .040), (tx + .020, ty - .030, .046), .026, .0200, k=.025, poil=.0110, teinte='flanc', sens=(1, -.3, -.4))
    f.oeuf((tx + .040, ty - .040, .046), (.0240, .0200, .0125), k=.012, poil=.0060, teinte='roux', sens=(1, -.2, -.2))
    queue(f, [(R * 1.10, -.046, .046, .052), (R * 1.04, -.112, .038, .044), (R * .70, -.164, .032, .037), (R * .20, -.190, .029, .031), (-R * .34, -.188, .026, .024), (-R * .80, -.160, .023, .015), (-R * 1.06, -.128, .021, .005)], .0120, teintes=('queue', 'queue'))
    M = Matrix.Translation(Vector((tx, ty, tz))) @ Matrix.Rotation(math.radians(30), 4, 'Z') @ Matrix.Rotation(math.radians(10), 4, 'X') @ Matrix.Rotation(math.radians(-4), 4, 'Y')
    return f, M, [], sans


POSES = {'hermine-assis': hermine_assis, 'hermine-guette': hermine_guette, 'hermine-bondit': hermine_bondit, 'loutre-assis': loutre_assis, 'loutre-couche': loutre_couche, 'loutre-etire': loutre_etire}
# où regarde la caméra, son recul, de combien l'animal se tourne, de combien sa tête revient vers nous
VUES = {'hermine-assis': ((0, .10, .20), 2.35, 46, 24), 'hermine-guette': ((0, .02, .27), 2.35, 24, 0), 'hermine-bondit': ((0, .08, .26), 2.5, 52, 18), 'loutre-assis': ((0, .02, .26), 2.35, 26, 0), 'loutre-couche': ((0, .02, .14), 2.05, 8, 0),
        'loutre-etire': ((0, .02, .17), 2.45, 40, 20)}


# ------------------------------------------------------------------ la chouette effraie : un cœur blanc, un manteau d'or perlé de gris

def vriller(objets, z0, z1, angle, axe=.002):
    """tourne la tête : entre z0 et z1 la rotation augmente, au-dessus elle est entière"""
    def f(P):
        t = np.clip((P[:, 2] - z0) / (z1 - z0), 0, 1)
        t = np.radians(angle) * t * t * (3 - 2 * t)
        x, y = P[:, 0], P[:, 1] - axe
        return np.stack([x * np.cos(t) - y * np.sin(t), x * np.sin(t) + y * np.cos(t) + axe, P[:, 2]], 1).astype(np.float32)
    for o in objets:
        a = o.data.attributes.get('position') if o.data is not None else None
        if a is None:
            continue
        M = np.array(o.matrix_world)
        v = np.empty(len(a.data) * 3, np.float32)
        a.data.foreach_get('vector', v)
        P = f(v.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3])
        I = np.array(o.matrix_world.inverted())
        a.data.foreach_set('vector', (P @ I[:3, :3].T + I[:3, 3]).astype(np.float32).ravel())
        o.data.update_tag()


COEUR = np.array([(0, .0765), (.0060, .0828), (.0140, .0850), (.0225, .0815), (.0282, .0735), (.0295, .0640), (.0262, .0530), (.0195, .0425), (.0105, .0345), (0, .0305)])


def coeur(x, z):
    """distance signée au bord du disque de la face, vue de devant : négative dedans"""
    T = np.concatenate([COEUR, COEUR[-2:0:-1] * [-1, 1]])
    P = np.stack([x, z], -1).reshape(-1, 2)
    d, dans = np.full(len(P), 1.0), np.zeros(len(P), bool)
    for p, q in zip(T, np.roll(T, -1, 0)):
        t = np.clip((P - p) @ (q - p) / ((q - p) @ (q - p)), 0, 1)
        d = np.minimum(d, np.linalg.norm(P - p - t[:, None] * (q - p), axis=1))
        k = (p[1] > P[:, 1]) != (q[1] > P[:, 1])
        dans[k] ^= P[k, 0] < p[0] + (P[k, 1] - p[1]) / (q[1] - p[1]) * (q[0] - p[0])
    return np.where(dans, -d, d).reshape(np.shape(x))


AILE = [((.0270, .004, .0190), (.0325, .010, -.0300), .0165, .0150), ((.0325, .010, -.0300), (.0185, .033, -.0980), .0150, .0060)]      # l'aile repliée, de l'épaule à la main


def chouette(tourne=0, dense=1.0):
    from outils import boite, champ_objet, melanger, oeil_noir, plumage, remige, segment, teinter, toucher, volume
    r = np.random.default_rng(52)
    T = dict(or_=(.360, .178, .048), blanc=(.500, .460, .390), face=(.530, .495, .430), aile=(.320, .155, .042), patte=(.540, .490, .405))
    f = Champ()
    f.oeuf((0, .008, -.022), (.0370, .0345, .0600), k=.024, poil=.0120, teinte='or_', sens=(0, .22, -1), rot=Matrix.Rotation(.16, 3, 'X'))
    f.cone((0, .004, -.040), (0, .013, -.0900), .0300, .0125, k=.022, poil=.0120, teinte='or_', sens=(0, .16, -1))      # le corps s'effile : le ventre recouvre les cuisses
    f.oeuf((0, .006, .0555), (.0385, .0335, .0345), k=.030, poil=.0080, teinte='or_', sens=(0, .8, -.4))
    f.paire('oeuf', (.0140, -.0185, .0580), (.0190, .0130, .0265), k=.010, poil=.0040, teinte='face', sens=(.75, .15, -.2))
    f.paire('oeuf', (.0150, -.0470, .0585), (.0175, .0185, .0230), k=.007, poil=.0040, teinte='face', sens=(.75, .15, -.2), creux=True)      # la face est une paire d'assiettes creuses
    f.paire('oeuf', (.0148, -.0315, .0600), (.0078, .0070, .0070), k=.004, poil=.0040, teinte='face', sens=(.75, .15, -.2), creux=True)      # l'orbite : l'œil est dedans, pas dessus
    f.cone((0, -.0245, .0760), (0, -.0330, .0480), .0030, .0050, k=.007, poil=.0040, teinte='face', sens=(0, -.3, -1))
    for A, B, ra, rb in AILE:
        f.paire('cone', A, B, ra, rb, k=.011, poil=.0115, teinte='aile', sens=(-.16, .30, -.95))
    f.paire('cone', (.0115, .0010, -.0780), (.0130, -.0070, -.1075), .0085, .0040, k=.010, poil=.0050, teinte='patte', sens=(0, -.1, -1))
    yeux = [toucher(f, (s * .0148, -.0120, .0600), (s * .20, -1, .02)) for s in (1, -1)]

    def robe(P, C):
        x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]
        w = np.minimum(*[segment(np.stack([x, y, z], 1), *k) for k in AILE])
        w = np.clip((.0075 - w) / .003, 0, 1) * (z < .034)                       # l'aile, jusqu'à son bord
        dos = np.maximum(y > -.012, w)
        g = np.clip(bruit(P * [1, 1, .55], 420, 3) * 2.2 + .30, 0, 1) * np.clip(bruit(P, 60, 6) * 1.2 + .75, .25, 1)      # le manteau : un voile de cendre fin sur l'or, jamais des taches
        C = melanger(C, (.215, .195, .185), g * .62 * dos)
        k = np.stack([P[:, 0] + .5 * P[:, 1], P[:, 1] * .5, P[:, 2] * .62], 1)
        go = np.clip(bruit(k, 560, 8) * 5.0 - 3.3, 0, 1) * dos                                    # des perles blanches, chacune au bout d'une goutte sombre
        so = np.clip(bruit(k + [0, 0, .0011], 560, 8) * 5.0 - 3.1, 0, 1) * dos
        C = melanger(C, (.060, .042, .034), so * .85)
        C = melanger(C, (.66, .62, .55), go)
        dev = np.clip((-y + .004) / .010, 0, 1) * (z < .026) * (1 - w)                     # le ventre blanc, semé de points
        C = melanger(C, T['blanc'], dev * .96)
        pt = np.clip(bruit(P, 430, 5) * 5.0 - 3.55, 0, 1)
        C = melanger(C, (.16, .10, .055), dev * pt * .9)
        q = coeur(P[:, 0], z)
        av = y < -.012
        C = melanger(C, T['face'], np.clip(.5 - q / .0016, 0, 1) * av)
        C = melanger(C, (.330, .150, .040), np.exp(-((q - .0016) / .0022) ** 2) * av * .95)     # la collerette
        d = np.linalg.norm(np.stack([x, y, z], 1) - np.abs(yeux[0]) * [1, -1, 1], axis=1)
        C = melanger(C, (.260, .140, .070), np.exp(-(np.hypot((x - .0098) / .0042, (z - .0530) / .0068)) ** 2) * av * .62)    # la larme, entre l'œil et le bec
        return melanger(C, (.060, .036, .024), np.clip((.0082 - d) / .0016, 0, 1) * .8)

    def ras(P, L):
        g = np.ones(len(P), bool)
        for e in yeux:
            d = np.linalg.norm(P - e, axis=1)
            g &= d > .0060
            L = L * np.clip((d - .003) / .012, .30, 1)
        bord = np.abs(coeur(P[:, 0], P[:, 2])) + np.clip(P[:, 1] + .010, 0, None)       # ras sur la collerette, pour que le cœur reste net
        return g, L * np.clip(bord / .010, .42, 1)
    plumage(f, T, r, robe, ras, n=int(20000 * max(.5, dense)), nb=int(130000 * dense))
    pm = teinter(mat('remige', (.1, .07, .04), .6, sheen=.4, var=0))

    def aile(v, s):
        b = melanger(np.array([.400, .205, .058]), np.array([.205, .180, .165]), np.clip(.30 + .55 * (s > -.1) + .35 * math.sin(v * 71 + s * 9) * math.sin(v * 43 - s * 17), 0, 1)) * (1.12 - .35 * abs(s))
        b = b * (1 - .13 * (math.sin((v * 1.2 - abs(s) * .10) * 330) > .2))                          # les barbes
        k = max(max(0, 1 - ((v - .04 * abs(s) - v0) / .036) ** 2) for v0 in (.22, .42, .61, .79, .94))
        return melanger(b, np.array([.085, .052, .030]), k * .80)
    for s in (1, -1):                                               # longues, plaquées contre le flanc, elles dépassent la queue et se croisent derrière
        sort = lambda bas, n: np.repeat(np.interp(np.linspace(0, 1, n), [0, .16, .40, 1], [-.0060, -.0030, bas, bas]), 9)      # elle sort peu à peu de dessous les autres
        for i in range(9):
            t = i / 8
            remige((s * (.0465 - .0135 * t), .004 + .031 * t, -.016 - .016 * t), (-s * (.26 + .02 * t), .25 - .10 * t, -.93), (s * (1 - .55 * t), .20 + .8 * t, .1), .104 - .010 * t, .0070, pm, aile, sort(.0014 + .00035 * (8 - i), 46), f, pointe=1.6, larg=1.0, serre=.86, nv=46)
    for i in range(7):
        k = i - 3
        remige((k * .0034, .036, -.074), (k * .035, .16, -.98), (0, .9, .3), .046, .0070, pm, aile, nv=40)
    be = mat('bec', (.640, .480, .370), .34, var=.12)
    nz = toucher(f, (0, -.034, .0455), (0, -1, 0))
    champ_objet('bec', Champ().cone(nz + [0, .004, .0030], nz + [0, -.0030, -.0020], .0036, .0028, k=.002).cone(nz + [0, -.0030, -.0020], nz + [0, -.0026, -.0098], .0027, .0006, k=.003), .0005, be)
    cil = mat('paupiere', (.115, .075, .055), .7, var=.2)
    noir = mat('oeil', (.006, .004, .003), .16, var=0)                      # un peu mat, comme chez le renard : poli, il reflète l'horizon et l'œil se coupe en deux
    for s, e in zip((1, -1), yeux):
        oeil_noir(e + np.array([0, .0041, 0]), .0064, noir)
        for haut, ouv in ((1, .62), (-1, .86)):                              # les paupières : deux coquilles de peau sombre, l'œil devient une amande penchée vers le bec
            R = Matrix.Rotation(-s * .30, 3, 'Y')
            P = np.array([[np.array(R @ Vector((.0068 * math.sin(a) * math.cos(b), -.0068 * math.cos(a) * math.cos(b), haut * .0068 * math.sin(b)))) + e + [0, .0041, 0] for b in np.linspace(ouv * .8 * math.cos(a * .95), 1.5, 9)] for a in np.linspace(-1.5, 1.5, 25)])
            grid('paupiere', P, cil, sub=1).modifiers.new('t', 'SOLIDIFY').thickness = .0007
    vriller([o for o in bpy.data.objects if o.type != 'EMPTY'], .006, .040, tourne)
    pa = mat('doigt', (.400, .300, .220), .5, bump=.6, scale=350, var=.2)
    for s in (1, -1):
        for a, l in ((-.45, .017), (0, .020), (.45, .017)):
            b0 = np.array([s * .0132, -.0085, -.1095])
            e = b0 + np.array([math.sin(a) * l, -math.cos(a) * l, 0])
            tube('doigt', [tuple(b0), tuple((b0 + e) / 2 + [0, 0, .0030]), tuple(e)], .0026, pa)
            tube('griffe', [tuple(e), tuple(e + np.array([math.sin(a) * .003, -math.cos(a) * .004, .0004])), tuple(e + np.array([math.sin(a) * .005, -math.cos(a) * .006, -.0042]))], .0011, mat('gr', (.030, .024, .02), .3))
    # un vieux piquet de clôture, gris et fendu
    bois = teinter(mat('piquet', (.3, .27, .23), .92, var=0, bump=.6, scale=170))

    def piquet(P):
        x, y, z = P[..., 0], P[..., 1] + .004, P[..., 2]
        t = np.arctan2(y, x)
        R = .0325 + .0012 * np.sin(3 * t + 1) + .0030 * bruit(np.stack([np.cos(t) * .05, np.sin(t) * .05, z * .06], -1), 110, 4) + .0016 * bruit(np.stack([np.cos(t) * .05, np.sin(t) * .05, z * .03], -1), 420, 5) + .04 * np.clip(-.150 - z, 0, 1)
        fente = .0075 * np.exp(-(np.sin(t * .5 - 1.1) / .035) ** 2) + .0045 * np.exp(-(np.sin(t * .5 + .55) / .025) ** 2)
        return boite([np.hypot(x, y) - R + fente, z + .1125 + .0016 * np.sin(np.hypot(x - .006, y) * 700) * .35 + .06 * x * .5, -.240 - z], .003) + .0009 * bruit(P * [1, 1, .15], 240, 6)
    V, F = volume(piquet, (-.058, -.060, -.224), (.058, .056, -.106), .0018)
    t = np.arctan2(V[:, 1], V[:, 0])
    C = melanger((.080, .064, .050), (.250, .215, .175), .5 + .5 * bruit(np.stack([np.cos(t) * .05, np.sin(t) * .05, V[:, 2] * .05], 1), 330, 3))
    C = melanger(C, (.300, .315, .170), np.clip(bruit(V, 150, 9) * 3.0 - 1.35, 0, .55))                     # le lichen
    objet('piquet', V, F, bois, C)
    v = bpy.data.objects.new('echelle', None)
    lier(v)
    q, e = 2.20, AMIS['chouette']['ech']
    for o in list(bpy.data.objects):
        if o is not v and o.parent is None:
            o.parent = v
            o.location.z += .200                                    # le pied du piquet est au sol
    v.scale = (e * q,) * 3
    v['tete'] = (0, -.03 * q, .255 * q)
    return v


AMIS['chouette'] = dict(ech=.80)
TEINTES['chouette'] = None
VUES.update({'chouette-assis': ((0, 0, .29), 2.4, 30, 0), 'chouette-guette': ((0, 0, .29), 2.4, -46, 0)})
