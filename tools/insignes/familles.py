"""Les autres insignes : ce qu'on gagne en faisant du sport, hors de l'aventure.

Chaque famille a son objet, donc sa silhouette : la borne (séances), la montre (heures), la flèche (distance), le cadran (durée),
le profil de montagne (dénivelé), et la pièce cordée pour ce qui se compte sans fin.
"""
from insignes import *

from familles_noms import COMPTES, PALIERS

CLES = [f"{f}-{n}" for f, l in PALIERS.items() for n in l] + COMPTES

ACIER, BRONZE, OR = (.46, .47, .49), (.42, .215, .085), (.66, .39, .11)
IVOIRE, ENCRE = (.70, .64, .50), (.012, .016, .020)
SARCELLE = (.004, .110, .125)


def rang(f, n):
    """Le métal monte avec le palier : acier, bronze, laiton."""
    l = PALIERS[f]
    t = l.index(n) / (len(l) - 1)
    return ACIER if t < .34 else BRONZE if t < .67 else OR


def forme(d):
    return distance(dessin(f'<path d="{d}" fill="#fff" fill-rule="evenodd"/>'))


def corps(n, long):
    """Taille du nombre pour qu'il tienne dans la largeur donnée."""
    return long / (len(str(n)) * .56 + .05)


def grave(p, k, coul, prof=.9):
    p.h -= prof * gaussian_filter(k, .4)
    p.peindre(k, coul, 0, .5)


def cadre(p, metal, rim=3.0, g=1, rug=.25):
    d = p.d
    b = lisse(0, .9, d) * (1 - lisse(rim - .6, rim, d))
    p.h += 3.6 * b + .9 * np.sin(np.clip(d / rim, 0, 1) * math.pi) * (d < rim)
    patine(p, np.ones((N, N)), metal, rug, g)
    return lisse(rim, rim + .5, d)


def email(p, k, sombre, vif, haut=0.0, etendue=30):
    halo = np.exp(-(np.hypot(XX, YY - haut) / etendue) ** 2)
    p.peindre(k, melange(np.asarray(sombre), np.asarray(vif), .15 + .75 * halo), 0, .30, .9)


def borne(n):
    p = Piece(distance(dessin('<path d="M-27 46 V-14 A27 31 0 0 1 27 -14 V46 Z M-34 37 H34 V47 H-34 Z" fill="#fff"/>')))
    d, m = p.d, rang("seances", n)
    g = 60 + n % 37
    grain = bruit2(2.0, g, 4)
    p.h += 4.5 * (1 - np.exp(-np.maximum(d, 0) * .55)) + .55 * bruit2(9, g, 4) + .22 * grain
    socle_ = lisse(-36.2, -37.2, YY)
    p.h += 2.4 * socle_
    pierre_ = melange((.20, .195, .185), (.40, .385, .36), lisse(-.5, .5, bruit2(11, g + 1, 5))) * (1 + .30 * grain)[..., None]
    p.c, p.rug[:] = np.clip(pierre_, 0, 1), .85
    # Le chapeau peint, un peu écaillé, comme sur une vraie borne.
    use = lisse(-.62, -.42, bruit2(6, g + 2, 5) + .10 * np.minimum(d, 4) - .18)
    k = lisse(13.4, 14.0, YY) * use
    p.peindre(k, np.asarray(SARCELLE) * (1 + .25 * grain)[..., None] if m is not OR else np.asarray((.52, .27, .045)) * (1 + .25 * grain)[..., None], 0, .55, .25)
    k = lisse(11.0, 11.5, YY) * (1 - lisse(13.0, 13.5, YY)) * (d > 0)
    p.h -= .9 * k
    p.c *= (1 - .5 * k)[..., None]
    t = texte(n, min(corps(n, 45), 40), -13)
    grave(p, t, ENCRE, 1.5)
    s = dessin('<path d="M-10 -20 L-2.6 -32.4 L.6 -28 L3 -31 L10 -20 Z" fill="#fff"/>')
    p.peindre(s * use, (.62, .60, .55), 0, .6)
    return p


def montre(n):
    p = Piece(distance(dessin('<path d="M0 -29 A37.5 37.5 0 1 1 -.01 -29 Z M-4.4 -38 H4.4 V-27 H-4.4 Z" fill="#fff"/><path d="M0 -50 a8 7.4 0 1 1 -.01 0 Z M0 -46.6 a4.6 4.1 0 1 0 .01 0 Z" fill="#fff" fill-rule="evenodd"/>')))
    m, cy = rang("heures", n), -8.5
    r = np.hypot(XX, YY - cy)
    d = p.d
    p.h += 2.6 * (1 - np.exp(-np.maximum(d, 0) * 1.4))
    lun = lisse(37.5, 36.2, r) * lisse(30.4, 31.6, r)
    p.h += 2.8 * lun + .9 * np.sin(np.clip((37.5 - r) / 7, 0, 1) * math.pi) * (r < 37.5)
    ca = (np.abs(XX) < 4.4) & (YY > 29)
    p.h += ca * .7 * np.abs(np.sin(XX * 2.6))
    patine(p, np.ones((N, N)), m, .22, 70 + n % 31)
    k = lisse(30.6, 30.2, r)
    p.h -= 1.4 * k
    p.peindre(k, np.asarray(IVOIRE) * (1 - .10 * lisse(18, 30, r) + .04 * bruit2(8, 71))[..., None], 0, .30, .7)
    a = np.arctan2(XX, YY - cy)
    for div, r0, w in ((60, 27.4, .34), (12, 25.2, .85)):
        b = (a + math.pi / div) % (2 * math.pi / div) - math.pi / div
        q = lisse(w + .12, w - .12, np.abs(b * r)) * lisse(r0 - .15, r0 + .15, r) * lisse(29.0, 28.7, r)
        p.peindre(q, ENCRE, 0, .4, .5)
    t = texte(n, min(corps(n, 40), 27), cy)
    p.peindre(t, ENCRE, 0, .35, .6)
    p.h += .35 * t
    return p


def fleche_(n):
    p = Piece(forme("M-47 -25 H22 L48 0 L22 25 H-47 Z"))
    m = rang("distance", n)
    k = cadre(p, m, 3.0, 80 + n % 29)
    email(p, k, (.40, .27, .035), (.86, .60, .09), 6, 60)
    p.h += .06 * bruit2(5, 81) * k
    t = np.maximum(texte(n, corps(n, 48 if n > 99 else 44), 0, -13.5), texte("km", 11.5, -5, 22.5 if n > 99 else 20))
    p.relief(t, .7, arete=0)
    p.peindre(t, ENCRE, 0, .3, .8)
    for x, y in ((-41, 19), (-41, -19)):
        vis(p, x, y, m)
    return p


def vis(p, x, y, m, r=2.3):
    q = np.hypot(XX - x, YY - y)
    k = lisse(r, r - .3, q)
    p.h += 1.5 * np.sqrt(np.clip(1 - (q / r) ** 2, 0, 1)) - 1.0 * k * (np.abs((XX - x) * .8 + (YY - y) * .6) < .38)
    p.peindre(k, np.asarray(m) * .8, 1, .3)


def cadran(n):
    p = Piece(forme("M-34 -45 H34 A11 11 0 0 1 45 -34 V34 A11 11 0 0 1 34 45 H-34 A11 11 0 0 1 -45 34 V-34 A11 11 0 0 1 -34 -45 Z"))
    m = rang("duree", n)
    k = cadre(p, m, 3.2, 90 + n)
    email(p, k, (.004, .012, .030), (.012, .075, .150), 0, 40)
    a = (np.arctan2(XX, YY)) % (2 * math.pi)
    i = np.floor(a / (2 * math.pi) * 24)
    b = (a / (2 * math.pi) * 24) % 1 - .5
    sect = lisse(27.2, 27.6, RR) * lisse(37.4, 37.0, RR) * lisse(.41, .38, np.abs(b))
    on = sect * (i < n)
    p.h += 1.5 * on - .7 * sect * (i >= n)
    p.peindre(on, (.90, .47, .06), 0, .2, .9)
    p.lueur = np.maximum(p.lueur, on * .30)
    p.c *= (1 - .55 * sect * (i >= n))[..., None]
    t = np.maximum(texte(n, 33, 3), texte("h", 14, -17))
    ks, _ = p.relief(t, 1.6, arete=.5)
    patine(p, ks, m, .22, 91)
    p.email *= 1 - ks
    for x in (-37.4, 37.4):
        for y in (-37.4, 37.4):
            vis(p, x, y, m, 2.2)
    return p


def profil(n):
    haut = {1000: .62, 3000: .78, 5000: .90, 8848: 1.0}[n]
    y = lambda v: 8 - (8 + 0) * 0 - v * 53 * haut
    pts = [(-48, 45), (-48, 12), (-39, y(.16)), (-33, y(.34)), (-27, y(.30)), (-17, y(.62)), (-12, y(.60)), (-1, y(1.0)), (3, y(.93)), (9, y(.70)), (15, y(.66)), (24, y(.38)), (30, y(.43)), (39, y(.15)), (48, 12), (48, 45)]
    p = Piece(forme("M" + " L".join(f"{a} {b:.1f}" for a, b in pts) + " Z"))
    m = rang("denivele", n)
    d = p.d
    # Deux versants : lumière à gauche, ombre à droite, arêtes vives.
    haut_ = lisse(-9.5, -8.5, YY)
    ar = np.abs(((XX + 1) * .9 + 3.2 * bruit2(7, 100, 3)) / 7.5 % 2 - 1)
    p.h += 2.4 * (1 - np.exp(-np.maximum(d, 0) * 1.1)) + haut_ * (3.2 * np.exp(-np.abs(XX + 1 + 2.2 * bruit2(9, 101, 3)) / 13) + 1.5 * ar) + .3 * bruit2(3, 102, 4) * haut_
    patine(p, np.ones((N, N)), m, .28, 100 + n % 17)
    ligne = 8 - y(1.0)
    nei = lisse(-1.2, 1.2, YY - (ligne - 8 - 17 * haut) - 5.0 * bruit2(5.5, 103, 4) + 0) * haut_
    p.peindre(nei, (.74, .78, .84), 0, .5)
    k = lisse(2.4, 2.9, d) * lisse(-10.4, -11.0, YY)
    p.h -= .8 * k
    email(p, k, (.006, .014, .026), (.020, .060, .110), -28, 40)
    t = np.maximum(texte(n, 27, -27, -5.5), texte("m", 14, -30.2, 33.5))
    ks, _ = p.relief(t, 1.5, arete=.5)
    patine(p, ks, m if m is not BRONZE else (.60, .33, .14), .22, 104)
    p.email *= 1 - ks
    return p


def piece_cordee(nom):
    """Pièce ronde bordée d'une vraie corde : pour ce qui se compte (semaines, mois, records, expéditions)."""
    p = Piece(polaire(lambda a: 46.0 + .55 * np.abs(np.sin(a * 24))))
    m = {"record": OR, "expedition": BRONZE}.get(nom, ACIER)
    coul = {"semaine": ((.004, .040, .046), (.010, .270, .300)), "mois": ((.004, .010, .040), (.025, .070, .260)), "tenue": ((.030, .006, .004), (.360, .055, .025)),
            "record": ((.050, .020, .002), (.560, .250, .020)), "expedition": ((.004, .026, .020), (.020, .190, .120))}[nom]
    r = RR
    k = lisse(38.6, 39.0, r)
    t = np.clip((r - 38.8) / 7.4, 0, 1)
    brin = np.abs(np.sin(AA * 24 + (t - .5) * 2.4)) ** .55
    p.h += k * (4.2 * np.sin(t * math.pi) ** .6 * (.62 + .38 * brin))
    fil = lisse(34.6, 35.2, r) * lisse(38.2, 37.8, r)
    p.h += 2.8 * fil
    champ = lisse(34.7, 34.3, r)
    s = signe(nom, 47)
    autour = champ * lisse(0, 1.2, -distance(s))
    g = np.cos(r * 2.1)
    p.h += .10 * g * autour
    ks, ds = p.relief(s, 3.4, arete=.8)
    patine(p, np.ones((N, N)), m, .23, 110 + len(nom))
    corde = np.array([.36, .27, .155]) if nom != "record" else np.array([.40, .30, .17])
    p.peindre(k, corde * (.35 + .75 * brin + .30 * bruit2(1.2, 111, 3))[..., None], 0, .9)
    halo = np.exp(-(np.hypot(XX, YY - 6) / 26) ** 2)
    p.peindre(champ * (1 - ks), melange(np.asarray(coul[0]), np.asarray(coul[1]), (.15 + .35 * (.5 + .5 * g)) * (.3 + 1.1 * halo)), 0, .3, .9)
    p.c *= (1 - .45 * np.exp(-np.maximum(-ds, 0) * 1.1) * champ * (1 - ks))[..., None]
    return p


def famille(cle):
    if cle in COMPTES:
        return piece_cordee(cle)
    f, n = cle.split("-")
    return {"seances": borne, "heures": montre, "distance": fleche_, "duree": cadran, "denivele": profil}[f](int(n))
