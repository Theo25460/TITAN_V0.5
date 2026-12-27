"""Les insignes : des médailles frappées, une forme et un métal par monde, le signe du chapitre en relief.

Tout part d'une carte de hauteur calculée : le bord, le champ, les crans, le signe. Rien n'est peint.
usage : python insignes.py [--essai] [cle...]     (cles : aube-1 … aurores-9, seances-100, heures-50, distance-100, duree-12, denivele-3000, semaine, mois, tenue, record, expedition)
"""
import argparse
import io

from PIL import Image
from resvg_py import svg_to_bytes
from scipy.ndimage import distance_transform_edt as edt, gaussian_filter

from signes import SIGNES
from socle import *

N = 640                      # points par côté de la carte de hauteur ; le dessin fait 100 unités de large
U = N / 100

XX, YY = np.meshgrid((np.arange(N) + .5) / U - 50, 50 - (np.arange(N) + .5) / U)       # repère : centre (0, 0), haut positif
RR, AA = np.hypot(XX, YY), np.arctan2(YY, XX)

# métal clair, métal du creux, émail, motif gravé
MONDES = {
    "aube": dict(metal=(.62, .36, .10), rug=.25, email=(.002, .034, .026), vif=(.020, .330, .200)),
    "marees": dict(metal=(.50, .50, .50), rug=.22, email=(.002, .024, .062), vif=(.012, .270, .430)),
    "forge": dict(metal=(.66, .25, .105), rug=.27, email=(.016, .011, .011), vif=(.95, .17, .012)),
    "aurores": dict(metal=(.60, .59, .66), rug=.18, email=(.018, .008, .075), vif=(.235, .110, .620)),
}


def raster(svg, n=N):
    return np.asarray(Image.open(io.BytesIO(bytes(svg_to_bytes(svg_string=svg, width=n, height=n, font_files=POLICES, skip_system_fonts=True)))).convert("L"), np.float32) / 255


POLICES = [os.path.join(ICI, "..", "..", "mobile", "assets", "fonts", f) for f in ("TitanDisplay-Heavy.ttf", "TitanFigure-Bold.ttf")]


def dessin(corps):
    return raster(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="-50 -50 100 100" width="{N}" height="{N}"><rect x="-50" y="-50" width="100" height="100" fill="#000"/>{corps}</svg>')


def signe(nom, taille, dy=0.0):
    return dessin(f'<g transform="translate({-taille / 2} {-taille / 2 - dy}) scale({taille / 24})">{SIGNES[nom]}</g>')


def texte(t, taille, dy=0.0, dx=0.0, famille="TitanDisplay"):
    return dessin(f'<text x="{dx}" y="{-dy + taille * .35}" font-family="{famille}" font-size="{taille}" font-weight="800" text-anchor="middle" fill="#fff">{t}</text>')


def distance(masque):
    """Distance signée au bord, positive dedans, en unités du dessin."""
    m = masque > .5
    return (edt(m) - edt(~m)) / U


def polaire(f):
    """Forme dont le rayon dépend de l'angle."""
    return distance((RR < f(AA)).astype(np.float32))


def hexa(a, r=45.5, arrondi=.10):
    k = math.pi / 3
    b = (a + k / 2) % k - k / 2
    return np.minimum(r * .885 / np.cos(b), r * (1 - arrondi * .35))


ANGLES9 = math.pi / 2 - 2 * math.pi * np.arange(9) / 9
CONTOURS = {
    "aube": lambda a: np.full_like(a, 45.5),
    "marees": lambda a: 42.2 + 3.6 * np.abs(np.cos((a - math.pi / 2) * 4.5)) ** .8,          # neuf vagues
    "forge": hexa,
    "aurores": lambda a: 38.6 / np.cos(np.abs(((a - math.pi / 2) + math.pi / 9) % (2 * math.pi / 9) - math.pi / 9) - math.radians(33)) * math.cos(math.radians(33)) * 1.0,
}


def etoile(a):
    """Neuf pointes courtes, entre 40 et 47."""
    k = 2 * math.pi / 9
    b = np.abs((a - math.pi / 2 + k / 2) % k - k / 2) / (k / 2)          # 0 à la pointe, 1 au creux
    p, c = np.array([47.0, 0]), 40.6 * np.array([math.cos(k / 2), math.sin(k / 2)])
    t = b * k / 2
    d = c - p
    return (p[0] * d[1] - p[1] * d[0]) / (np.cos(t) * d[1] - np.sin(t) * d[0])


CONTOURS["aurores"] = etoile


class Piece:
    """Carte de hauteur + matière point par point."""

    def __init__(s, d):
        s.d = d
        s.h = np.zeros((N, N))
        s.c = np.zeros((N, N, 3))
        s.metal = np.zeros((N, N))
        s.rug = np.full((N, N), .5)
        s.email = np.zeros((N, N))
        s.lueur = np.zeros((N, N))

    def peindre(s, k, c, metal=0.0, rug=.4, email=0.0):
        k = np.clip(k, 0, 1)
        s.c = melange(s.c, c, k)
        for n, v in (("metal", metal), ("rug", rug), ("email", email)):
            setattr(s, n, getattr(s, n) * (1 - k) + v * k)

    def relief(s, masque, haut, pente=1.9, arete=.45):
        """Pose un motif : flanc raide, puis une arête douce qui suit son milieu (taille au burin)."""
        d = distance(masque)
        dd = gaussian_filter(np.maximum(d, 0), .35 * U)
        z = haut * (1 - np.exp(-pente * np.maximum(d, 0) * 1.6)) + arete * np.minimum(dd, 3.2) * .62
        s.h += np.where(d > 0, z, 0)
        return np.clip(d * U * .8 + .5, 0, 1), d

    def objet(s, nom, ep=5.0):
        """Maillage : dessus en relief, tranche, dos plat."""
        m = s.d > 0
        h = gaussian_filter(s.h, .55)
        ids = -np.ones((N, N), int)
        ids[m] = np.arange(m.sum())
        k = m[:-1, :-1] & m[1:, :-1] & m[:-1, 1:] & m[1:, 1:]
        i, j = np.nonzero(k)
        F = np.c_[ids[i, j], ids[i + 1, j], ids[i + 1, j + 1], ids[i, j + 1]]
        V = np.c_[XX[m], np.zeros(m.sum()), YY[m]] / 50
        V[:, 1] = -(h[m] + ep) / 50
        # le bord en escalier est ramené sur le vrai contour
        gx, gy = np.gradient(gaussian_filter(s.d, 1.2), axis=1), -np.gradient(gaussian_filter(s.d, 1.2), axis=0)
        g = np.maximum(np.hypot(gx, gy), 1e-6)
        bord = (s.d[m] < 1.6 / U)
        dep = np.where(bord, gaussian_filter(s.d, 1.2)[m], 0) / 50
        V[:, 0] -= dep * (gx / g)[m]
        V[:, 2] -= dep * (gy / g)[m]
        att = [s.c[m], s.metal[m], s.rug[m], s.email[m], s.lueur[m]]
        # tranche
        e = np.r_[F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 3]], F[:, [3, 0]]]
        cle = np.sort(e, 1)
        _, inv, nb = np.unique(cle[:, 0].astype(np.int64) * len(V) + cle[:, 1], return_inverse=True, return_counts=True)
        e = e[nb[inv] == 1]
        L = len(V)
        dos = V.copy()
        dos[:, 1] = 0
        haut = V.copy()
        V2 = np.r_[V, haut, dos]
        F2 = np.r_[F, np.c_[e[:, 1], e[:, 0], e[:, 0] + 2 * L, e[:, 1] + 2 * L] + [L, L, 0, 0], F[:, ::-1] + 2 * L]
        att = [np.concatenate([a, a, a]) for a in att]
        att[4][L:] = 0
        o = objet(nom, V2, F2, frappe(), att[0], att[2])
        for n, v in (("metal", att[1]), ("email", att[3]), ("lueur", att[4])):
            a = o.data.attributes.new(n, "FLOAT", "POINT")
            a.data.foreach_set("value", v.astype(np.float32))
        return o


def frappe():
    m = bpy.data.materials.new("frappe")
    m.use_nodes = True
    N_, L = m.node_tree.nodes, m.node_tree.links
    b = N_["Principled BSDF"]
    for n, e in (("couleur", "Base Color"), ("rugosite", "Roughness"), ("metal", "Metallic"), ("email", "Coat Weight")):
        a = N_.new("ShaderNodeAttribute")
        a.attribute_name = n
        L.new(a.outputs["Color" if n == "couleur" else "Fac"], b.inputs[e])
    b.inputs["Coat Roughness"].default_value = .05
    b.inputs["Coat IOR"].default_value = 1.55
    a, c, k = N_.new("ShaderNodeAttribute"), N_.new("ShaderNodeAttribute"), N_.new("ShaderNodeMath")
    a.attribute_name, c.attribute_name = "lueur", "couleur"
    k.operation, k.inputs[1].default_value = "MULTIPLY", 3.0
    L.new(a.outputs["Fac"], k.inputs[0])
    L.new(k.outputs[0], b.inputs["Emission Strength"])
    L.new(c.outputs["Color"], b.inputs["Emission Color"])
    return m


def bruit2(e, g, oct=4):
    return fbm(np.c_[XX.ravel() / e, YY.ravel() / e, np.full(N * N, g * 3.1)], oct, g).reshape(N, N)


def patine(p, k, metal, rug, g):
    """Métal vivant : plus sombre dans les creux, poli sur les arêtes, fines rayures."""
    creux = gaussian_filter(p.h, 1.1 * U) - p.h
    u = lisse(-.35, 1.0, creux) * .78 + .20 * lisse(-.1, .5, bruit2(9, g))
    c = np.asarray(metal) * (1 - .80 * np.clip(u, 0, 1))[..., None]
    p.c = melange(p.c, c, k)
    p.metal = p.metal * (1 - k) + k
    p.rug = p.rug * (1 - k) + k * np.clip(rug + .30 * u + .05 * bruit2(3, g + 1), .12, .9)


def gravure(monde, d):
    """Le motif sous l'émail, propre à chaque monde (−1 à 1)."""
    if monde == "aube":                                    # rayons du soleil levant
        a = np.arctan2(YY + 15, XX)
        return np.cos(a * 44) * lisse(4, 14, np.hypot(XX, YY + 15))
    if monde == "marees":                                  # écailles de vagues
        y = YY / 4.6
        i = np.floor(y)
        x = XX / 7.4 + .5 * (i % 2)
        u = (x % 1) - .5
        return np.cos(np.hypot(u * 1.5, (y - i)) * 9)
    if monde == "forge":                                   # croûte de métal fendue par la braise
        return bruit2(7, 5) * 2
    a = np.cos(XX / 2.4 + 3.4 * np.sin(YY / 13 + 1) + 1.6 * np.sin(YY / 5.5))   # rideaux d'aurore
    return a


def medaille(monde, n, spec=None):
    M = MONDES[monde]
    p = Piece(polaire(CONTOURS[monde]))
    d = p.d
    g = {"aube": 10, "marees": 20, "forge": 30, "aurores": 40}[monde] + n
    maitre = n == 9
    # Bord roulé, gorge des crans, filet, champ.
    rim = 3.2
    gorge = 8.8
    bord = lisse(0, .9, d) * (1 - lisse(rim - .7, rim, d))
    p.h += 4.6 * bord + 1.0 * np.sin(np.clip(d / rim, 0, 1) * math.pi) * (d < rim)
    filet = lisse(gorge, gorge + .5, d) * (1 - lisse(gorge + 1.3, gorge + 1.8, d))
    p.h += 3.4 * filet
    champ = lisse(gorge + 1.4, gorge + 2.0, d)
    p.h += .5 * (d > rim) * (d < gorge)
    if monde == "forge":                                   # fer martelé
        _, k = np.zeros(0), 0
        p.h += .34 * bruit2(4.2, g, 2) * (1 - champ)
    metal = np.asarray(M["metal"])
    # Émail : le motif gravé se lit à travers, plus clair là où il est mince.
    gr = gravure(monde, d)
    v = np.clip(.5 + .5 * gr, 0, 1)
    halo = np.exp(-(np.hypot(XX, YY - (-14 if monde == "aube" else 4)) / 26) ** 2)
    ec = melange(np.asarray(M["email"]), np.asarray(M["vif"]), (.10 + .50 * v) * (.25 + 1.05 * halo))
    if monde == "forge":
        f = 1 - lisse(.0, .060, np.abs(bruit2(19, 7, 3)))
        f *= lisse(1, .3, RR / 42)
        ec = melange(np.asarray(M["email"]) * (.7 + .8 * v)[..., None], np.asarray(M["vif"]), f)
        p.lueur = f * champ * .42
    # Le signe.
    s = signe(f"{monde}-{n}", 54)
    autour = champ * lisse(0, 1.2, -distance(s))
    p.h += .10 * gr * autour
    if monde == "forge":
        p.h -= .5 * f * autour
    ks, ds = p.relief(s, 3.6, arete=.8)
    p.lueur *= 1 - np.clip(ks + np.exp(-np.maximum(-ds, 0) * .8) * .6, 0, 1)
    patine(p, np.ones((N, N)), metal, M["rug"], g)
    if monde == "forge":
        patine(p, 1 - np.clip(ks + champ, 0, 1), (.115, .105, .105), .46, g)
        patine(p, filet, metal, M["rug"], g)
    p.peindre(champ * (1 - ks), ec, 0, .34, .9)
    ombre = np.exp(-np.maximum(-ds, 0) * 1.1) * champ * (1 - ks)
    p.c *= (1 - .45 * ombre)[..., None]
    # Les crans : la balise n allume n points, dans le sens de la montre.
    f = CONTOURS[monde]
    for i, a in enumerate(ANGLES9):
        r = float(np.asarray(f(np.array([a])))[0]) - 6.0
        if monde == "forge":
            r = min(r, 38.4)
        q = np.hypot(XX - r * math.cos(a), YY - r * math.sin(a))
        rr = 2.35
        if i < n:
            b = np.sqrt(np.clip(1 - (q / rr) ** 2, 0, 1))
            k = np.clip((rr - q) * U * .8 + .5, 0, 1)
            anneau_ = lisse(rr + 1.0, rr + .6, q) * (1 - k)
            p.h += 2.5 * b + 1.1 * anneau_
            p.c = melange(p.c, np.asarray(M["vif"]), k)
            p.metal *= 1 - k
            p.rug = p.rug * (1 - k) + .14 * k
            p.email = np.maximum(p.email, k)
            p.lueur = np.maximum(p.lueur, k * .26)
        else:
            k = lisse(rr * .86, rr * .5, q)
            p.h -= 1.0 * k
            p.c *= (1 - .72 * k)[..., None]
            p.rug += .25 * k
    if maitre:                                             # neuvième balise : bord cordé
        c = np.sin(np.arctan2(YY, XX) * 90 + d * 1.6)
        p.h += .75 * c * bord
    return p


def lumiere_medaille():
    lumiere(cle=.60, froid=.60, ciel=.20)
    # Un grand panneau doux au-dessus : c'est lui qui dessine les reflets du métal.
    l = bpy.data.lights.new("panneau", "AREA")
    l.energy, l.size, l.color = 120, 2.2, (1, .95, .88)
    o = bpy.data.objects.new("panneau", l)
    o.location = (-1.2, -4.2, 4.0)
    o.rotation_euler = (-o.location).to_track_quat("-Z", "Y").to_euler()
    bpy.context.collection.objects.link(o)


def construire(cle):
    m, _, n = cle.rpartition("-")
    if m in MONDES:
        return medaille(m, int(n))
    from familles import famille
    return famille(cle)


def cles():
    from familles import CLES
    return [f"{m}-{i}" for m in MONDES for i in range(1, 10)] + CLES


def main():
    a = argparse.ArgumentParser()
    a.add_argument("cles", nargs="*")
    a.add_argument("--essai", action="store_true")
    a.add_argument("--spp", type=int, default=20)
    o = a.parse_args()
    for k in o.cles or cles():
        vider()
        lumiere_medaille()
        ob = construire(k).objet(k)
        ob.rotation_euler = (math.radians(-6), 0, math.radians(-13))
        camera((0, -.05, 0), 2.12, 6)
        rendre(("essai-" if o.essai else "insigne-") + k, 384 if o.essai else 576, 24 if o.essai else o.spp)


if __name__ == "__main__":
    main()
