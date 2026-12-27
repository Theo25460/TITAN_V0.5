"""Versions plates, sur une grille de 24 : les sept grades et tous les insignes, en SVG.

Deux encres par dessin, données par la page : --i (le dessin) et --a (l'accent). Sans elles, le dessin prend la couleur du texte.
usage : python plats.py DOSSIER     écrit un fichier .svg par dessin
"""
import math
import os
import sys

import numpy as np
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

from signes import SIGNES

ICI = os.path.dirname(os.path.abspath(__file__))
I, A = 'fill="var(--i,currentColor)"', 'fill="var(--a,currentColor)"'
TI = 'fill="none" stroke="var(--i,currentColor)" stroke-linecap="round" stroke-linejoin="round"'
TA = 'fill="none" stroke="var(--a,currentColor)" stroke-linecap="round" stroke-linejoin="round"'

# Le contour du bouquetin vient de la sculpture elle-même (voir silhouette_bouquetin), arrondi au dixième.
BOUQUETIN = open(os.path.join(ICI, "bouquetin.path")).read().strip() if os.path.exists(os.path.join(ICI, "bouquetin.path")) else "M0 0"

GRADES = {
    "eclaireur": f'<path {I} d="M9.5 3.9C9.7 2.4 11 1.7 12.3 1.8 13.8 1.9 14.8 2.8 14.7 4.1 14.6 5.3 13.4 5.8 12 5.8 10.5 5.8 9.4 5.1 9.5 3.9ZM7.2 8.6C7.5 7.2 9.6 6.7 11.8 6.8 14.2 6.8 16 7.5 15.9 8.9 15.8 10.3 13.8 10.7 11.4 10.6 8.9 10.6 6.9 10 7.2 8.6ZM6.2 13.7C6.4 12.1 9.2 11.6 12.2 11.7 15.4 11.7 18.2 12.4 18.1 13.9 18 15.5 15.2 16 12 15.9 8.7 15.9 6 15.3 6.2 13.7ZM3 19.6C3.2 17.6 7.2 16.9 11.6 17 16.4 17 20.7 17.7 20.6 19.8 20.6 21.8 16.4 22.3 11.8 22.3 7.2 22.3 2.8 21.8 3 19.6Z"/>',
    "explorateur": f'<path {I} d="M10.8 1.4H13.2V3.2H18.6L22 6.1 18.6 9H13.2V10.6H18V16.4H13.2V20H16.6L18.4 22.4H5.6L7.4 20H10.8V16.4H5.4L2 13.5 5.4 10.6H10.8V9H6V3.2H10.8Z"/>',
    "sentinelle": f'<path {A} d="M12.3.4C14.8 2.8 14.9 4.7 14.2 6.4H9.9C9.2 5.1 9.5 4 10.3 3.2 10.6 3.9 10.9 4.1 11.3 4.1 12 3.1 11.8 1.7 12.3.4Z"/><path {I} d="M5.6 7.6H8.2V9.2H10.7V7.6H13.3V9.2H15.8V7.6H18.4V12.4L16.6 14 17.4 20.4H19.6L20.6 22.6H3.4L4.4 20.4H6.6L7.4 14 5.6 12.4ZM11.1 14.4V18H12.9V14.4Z" fill-rule="evenodd"/>',
    "gardien": f'<path {I} d="M10.6 1.2H13.4L13.2 2.5C18 3 21.2 6.6 21.2 11.2V19.8H22.8V22.4H1.2V19.8H2.8V11.2C2.8 6.6 6 3 10.8 2.5ZM12 6C8.8 6 6.6 8.2 6.6 11.4V19.8H17.4V11.4C17.4 8.2 15.2 6 12 6Z" fill-rule="evenodd"/><path {A} d="M11.3 7.2H12.7V8.4C14.4 8.8 15 10.2 15.1 12 15.2 13.4 15.6 14 16 14.8H8C8.4 14 8.8 13.4 8.9 12 9 10.2 9.6 8.8 11.3 8.4ZM10.8 15.6H13.2A1.2 1.2 0 0 1 10.8 15.6Z"/>',
    "champion": f'<path {A} d="{BOUQUETIN}"/><path {I} d="M1.6 22.8 4 19.9 10.6 19.6 12.9 17.7 17.6 17.5 22.4 22.8Z"/>',
    "titan": f'<circle cx="12" cy="5.4" r="4.3" {TA} stroke-width="1.5"/><path d="M7.9 4.2 16.1 6.6M12 1.2C10.4 3.6 10.4 7.2 12 9.6" {TA} stroke-width="1.2"/><circle cx="12" cy="12.2" r="2" {I}/><path d="M7.7 8.2 4 11.7 8 15M16.3 8.2 20 11.7 16 15" {TI} stroke-width="2.4"/><path {I} d="M7.4 14.2C9 13.7 10 14.6 12 14.6S15 13.7 16.6 14.2L15.4 18 22 22.7H2L8.6 18Z"/>',
    "legende": f'<path d="M5.2 13.4A7.1 7.1 0 1 1 18.8 13.4" {TA} stroke-width="1.5"/><path {A} d="M12-.2 13 3H11ZM5 1.9 7.4 4.3 5.9 5.6ZM19 1.9 16.6 4.3 18.1 5.6ZM.7 7.4 4.2 8.2 3.8 10ZM23.3 7.4 19.8 8.2 20.2 10Z"/><path {I} d="M12.7 6.4 15.6 12 17 11.2 22.8 22.6H1.2L6.4 13.4 8.2 14.6Z"/>',
}

# ---------------------------------------------------------------- insignes
VIVES = {"aube": "#5FCB9B", "marees": "#58B9DC", "forge": "#F08A4B", "aurores": "#A98BF2"}


def point(angle, r):
    """Angle en degrés depuis le haut, dans le sens de la montre."""
    a = math.radians(angle)
    return f"{12 + r * math.sin(a):.2f} {12 - r * math.cos(a):.2f}"


def contour(monde, k):
    """Même forme que la médaille, réduite de k. Le tracé part du haut : les neuf crans s'y comptent en neuvièmes."""
    if monde == "aube":
        r = 11.1 * k
        return f"M{point(0, r)}A{r:.2f} {r:.2f} 0 0 1 {point(180, r)}A{r:.2f} {r:.2f} 0 0 1 {point(0, r)}Z"
    if monde == "marees":                                    # neuf vagues
        creux, haut = 10.1 * k, 11.25 * k
        corde, fleche = creux * math.sin(math.radians(20)), haut - creux * math.cos(math.radians(20))
        r = (corde ** 2 + fleche ** 2) / (2 * fleche)
        return f"M{point(0, haut)}" + "".join(f"A{r:.2f} {r:.2f} 0 0 1 {point(20 + 40 * i, creux)}" for i in range(9)) + f"A{r:.2f} {r:.2f} 0 0 1 {point(0, haut)}Z"
    if monde == "forge":                                     # six pans, coins adoucis
        r, plat = 11.05 * k, 11.4 * .885 * k
        d = 30 - math.degrees(math.acos(plat / r))
        return f"M{point(0, r)}" + "".join(f"A{r:.2f} {r:.2f} 0 0 1 {point(60 * i + d, r)}L{point(60 * i + 60 - d, r)}" for i in range(6)) + f"A{r:.2f} {r:.2f} 0 0 1 {point(0, r)}Z"
    return "M" + " ".join(point(20 * i, (9.9 if i % 2 else 11.6) * k) for i in range(18)) + "Z"      # étoile à neuf branches


def decoupe(corps):
    """Le signe, en encre : le blanc devient l'encre, le noir laisse voir le champ."""
    return corps.replace("#fff", "var(--e,#0B1014)").replace("#000", "var(--i,currentColor)")


def crans(monde, debut, combien, pale=""):
    """Crans du bord : des tirets de .8 neuvième, centrés sur chaque neuvième."""
    tirets = ".8 .2 " * (combien - 1) + f".8 {9.2 - combien:.1f}"
    return f'<path d="{contour(monde, .945)}" pathLength="9" fill="none" stroke="var(--i,currentColor)" stroke-width="1.35" stroke-dasharray="{tirets}" stroke-dashoffset="{.4 - debut:.1f}"{pale}/>' if combien else ""


def insigne(monde, n):
    return crans(monde, 0, n) + crans(monde, n, 9 - n, ' opacity=".28"') + f'<path {I} d="{contour(monde, .79)}"/><g transform="translate(5.1 5.1) scale(.575)">{decoupe(SIGNES[f"{monde}-{n}"])}</g>'


_P = {}


def nombre(t, cx, cy, h, large):
    """Chiffres en tracés : hauteur h, largeur au plus large."""
    if not _P:
        f = TTFont(os.path.join(ICI, "..", "..", "mobile", "assets", "fonts", "TitanFigure-Bold.ttf"))
        _P.update(f=f, g=f.getGlyphSet(), c=f.getBestCmap(), u=f["OS/2"].sCapHeight or 700)
    g, c = _P["g"], _P["c"]
    L = sum(g[c[ord(x)]].width for x in t)
    e = h / _P["u"]
    ex = min(e, large / L)
    p, x = SVGPathPen(g, ntos=lambda v: f"{v:.2f}".rstrip("0").rstrip(".")), cx - L * ex / 2
    for q in t:
        g[c[ord(q)]].draw(TransformPen(p, (ex, 0, 0, -e, x, cy + h / 2)))
        x += g[c[ord(q)]].width * ex
    return f'<path fill="var(--e,#0B1014)" d="{p.getCommands()}"/>'


def objet(f, n):
    n = str(n)
    if f == "seances":
        return f'<path {A} d="M4.6 8.2A7.4 7.4 0 0 1 19.4 8.2Z"/><path {I} d="M4.6 9.2H19.4V20H21.4V22.8H2.6V20H4.6Z"/>' + nombre(n, 12, 14.8, 7.4, 13)
    if f == "heures":
        return f'<path d="M12 .9a2 1.9 0 1 1-.01 0Z" {TA} stroke-width="1.3"/><circle cx="12" cy="14" r="9.2" {TA} stroke-width="1.6"/><circle cx="12" cy="14" r="7.6" {I}/>' + nombre(n, 12, 14, 7, 12)
    if f == "distance":
        return f'<path {I} d="M1 5.6H16.6L23.4 12 16.6 18.4H1Z"/>' + nombre(n, 10, 12, 8, 14.6)
    if f == "duree":
        a = 2 * math.pi * min(int(n), 23.999) / 24
        x, y = 12 + 9.2 * math.sin(a), 12 - 9.2 * math.cos(a)
        arc = f'<circle cx="12" cy="12" r="9.2" {TA} stroke-width="2.4"/>' if n == "24" else f'<circle cx="12" cy="12" r="9.2" {TI} stroke-width="2.4" opacity=".28"/><path d="M12 2.8A9.2 9.2 0 {int(a > math.pi)} 1 {x:.2f} {y:.2f}" {TA} stroke-width="2.4" style="stroke-linecap:butt"/>'
        return arc + nombre(n, 12, 12, 8.4, 12).replace("var(--e,#0B1014)", "var(--i,currentColor)")
    h = {"1000": 5.6, "3000": 3.9, "5000": 2.4, "8848": .8}[n]
    return f'<path {A} d="M1.6 11.8 5.2 {8.4 - (5.6 - h) * .3:.1f} 7 {9.4 - (5.6 - h) * .3:.1f} 11.8 {h} 15.4 {7.6 - (5.6 - h) * .4:.1f} 17 {7.2 - (5.6 - h) * .3:.1f} 22.4 11.8Z"/><path {I} d="M1 12.8H23V22.6H1Z"/>' + nombre(n, 12, 17.7, 6.6, 18)


def compte(nom):
    return f'<circle cx="12" cy="12" r="10.9" {TA} stroke-width="1.7" stroke-dasharray="1.5 .78" style="stroke-linecap:butt"/><circle cx="12" cy="12" r="9" {I}/><g transform="translate(5.4 5.4) scale(.55)">{decoupe(SIGNES[nom])}</g>'


def tous():
    from familles_noms import PALIERS, COMPTES
    d = {f"grade-{k}": v for k, v in GRADES.items()}
    d.update({f"{m}-{n}": insigne(m, n) for m in VIVES for n in range(1, 10)})
    d.update({f"{f}-{n}": objet(f, n) for f, l in PALIERS.items() for n in l})
    d.update({k: compte(k) for k in COMPTES})
    return d


def silhouette_bouquetin():
    """Calcule bouquetin.path : l'ombre de la sculpture, un peu épaissie pour tenir à 24 px. Demande bpy."""
    from grades import bouquetin
    from scipy.ndimage import binary_dilation, gaussian_filter
    from skimage.measure import approximate_polygon, find_contours
    v, t = bouquetin(1, .012)
    e = 400
    m = np.zeros((int(1.75 * e), int(1.6 * e)), bool)
    m[((1.62 - v[:, 2]) * e).astype(int), ((v[:, 0] + .8) * e).astype(int)] = True
    from scipy.ndimage import binary_closing, binary_fill_holes
    m = binary_closing(m, iterations=3)
    m = gaussian_filter(binary_dilation(m, iterations=5).astype(float), 5)
    d = ""
    for c in find_contours(m, .5):
        if len(c) < 200:
            continue
        c = approximate_polygon(c, 2.2)
        x, y = c[:, 1] / e - .8, 1.62 - c[:, 0] / e
        k = 11.6
        d += "M" + " ".join(f"{11.5 + a * k:.1f} {19.4 - b * k:.1f}" for a, b in zip(x[:-1], y[:-1])) + "Z"
    open(os.path.join(ICI, "bouquetin.path"), "w").write(d + "\n")
    print(len(d))


if __name__ == "__main__":
    if sys.argv[1] == "--bouquetin":
        silhouette_bouquetin()
    else:
        os.makedirs(sys.argv[1], exist_ok=True)
        for k, v in tous().items():
            with open(os.path.join(sys.argv[1], k + ".svg"), "w") as f:
                f.write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">{v}</svg>\n')
