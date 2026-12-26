"""Découpe la carte peinte de la région 1 en pièces à poser sur la nuit, une par lieu et par état.

Une grande image par état pèserait 700 Ko chacune et se masquerait mal au téléphone. Ici, chaque lieu a sa pièce aux bords fondus :
« explore » (en couleurs, en ruine) et « releve » (refait, éclairé), avec une variante par manière de bâtir. Le site et l'application posent
les mêmes fichiers, aux positions écrites dans js/core/atlas-aube.js (carte.places), sans rien calculer.

    ATLAS_IMAGES=<dossier des rendus> python3 tools/atlas-3d/decouper.py

Entrées : r-nuit.webp, r-ruine.webp, r-releve.webp (2560 x 1707), et si elles existent pont-cordes.png et pont-bois.png (même caméra).
Les toits du refuge et de l'archive changent de matière ici même, sans nouveau rendu : ils sont dessinés par ce script.
"""
import json, os, re, subprocess
from pathlib import Path
import numpy as np
from PIL import Image

RACINE = Path(__file__).resolve().parents[2]
SOURCE = Path(os.environ["ATLAS_IMAGES"])
SORTIE = RACINE / "assets/atlas/carte"
F = 1.25  # les coordonnées de la région sont en 2048 x 1366, les rendus en 2560 x 1707
QUALITE = int(os.environ.get("ATLAS_QUALITE", 58))

aube = json.loads(subprocess.run(["node", "-e", "const a=require('./js/core/atlas-aube.js');console.log(JSON.stringify({lieux:a.lieux,carte:a.carte}))"],
                                 cwd=RACINE, capture_output=True, text=True, check=True).stdout)


def ouvrir(nom):
    return np.asarray(Image.open(SOURCE / nom).convert("RGB")).astype(np.float32)


def fondu(largeur, hauteur, cx, cy, rayon, plein=0.45):
    y, x = np.mgrid[0:hauteur, 0:largeur]
    d = np.hypot(x - cx, y - cy) / rayon
    t = np.clip((1 - d) / (1 - plein), 0, 1)
    return t * t * (3 - 2 * t)


def piece(image, centre, rayon, nom, hauteur=0.0):
    """Une pièce ronde aux bords fondus. Rend sa boîte dans les coordonnées de la région."""
    cx, cy = centre[0] * F, (centre[1] + hauteur) * F
    x0, y0 = max(0, int(cx - rayon)), max(0, int(cy - rayon))
    x1, y1 = min(image.shape[1], int(cx + rayon)), min(image.shape[0], int(cy + rayon))
    alpha = fondu(x1 - x0, y1 - y0, cx - x0, cy - y0, rayon)
    rgba = np.dstack([image[y0:y1, x0:x1], alpha * 255]).round().astype(np.uint8)
    Image.fromarray(rgba, "RGBA").save(SORTIE / f"{nom}.webp", quality=QUALITE, alpha_quality=70, method=6)
    return [round(v / F, 1) for v in (x0, y0, x1 - x0, y1 - y0)]


# Les pans de toit, relevés à la main sur la pièce « releve » (250 points de côté) : faîte gauche, faîte droit, bas droit, bas gauche.
PANS = {
    "refuge": [((98, 117), (163, 101), (170, 137), (107, 151)), ((98, 117), (163, 101), (158, 94), (97, 109))],
    "archive": [((70, 119), (184, 79), (193, 117), (83, 157)), ((70, 119), (184, 79), (170, 66), (55, 103))],
}
# La matière du toit quand la personne en choisit une autre que celle du rendu.
TOITS = ["refuge-ardoises", "refuge-mousse", "archive-verre", "archive-chaume"]


def dans_le_pan(pan, taille, finesse=3):
    """Position de chaque point dans le pan : u le long du faîte, v vers le bas, et ce qui est dedans (bords adoucis)."""
    y, x = (np.mgrid[0:taille * finesse, 0:taille * finesse] + 0.5) / finesse
    a, b = [], []
    for (px, py), (u, v) in zip(pan, ((0, 0), (1, 0), (1, 1), (0, 1))):
        a += [[px, py, 1, 0, 0, 0, -u * px, -u * py], [0, 0, 0, px, py, 1, -v * px, -v * py]]
        b += [u, v]
    h = np.append(np.linalg.solve(np.array(a, float), np.array(b, float)), 1).reshape(3, 3)
    w = h[2, 0] * x + h[2, 1] * y + 1
    u, v = (h[0, 0] * x + h[0, 1] * y + h[0, 2]) / w, (h[1, 0] * x + h[1, 1] * y + h[1, 2]) / w
    return u, v, ((u >= 0) & (u <= 1) & (v >= 0) & (v <= 1)).astype(float)


def matiere(genre, u, v, long):
    """La couleur d'un point du toit, avant la lumière du rendu. « long » : combien le pan est plus long que haut."""
    hasard = np.random.default_rng(5)

    def taches(n, m):
        g = hasard.random((m + 1, n + 1))
        a, b = np.clip(u, 0, 1) * (n - 1e-6), np.clip(v, 0, 1) * (m - 1e-6)
        i, j = a.astype(int), b.astype(int)
        s, t = a - i, b - j
        s, t = s * s * (3 - 2 * s), t * t * (3 - 2 * t)
        return (g[j, i] * (1 - s) + g[j, i + 1] * s) * (1 - t) + (g[j + 1, i] * (1 - s) + g[j + 1, i + 1] * s) * t

    def couleur(c, k):
        return np.array(c, float) * k[..., None]

    if genre == "ardoises":
        rang = v * 7
        plaque = (u * 7 * long + 0.5 * (rang.astype(int) % 2)) % 1
        joint = 1 - 0.34 * ((rang % 1) < 0.16) - 0.2 * (plaque < 0.1)
        return couleur((104, 113, 130), joint * (0.86 + 0.28 * taches(int(7 * long), 7)))
    if genre == "mousse":
        t = taches(int(5 * long), 5) * 0.6 + taches(int(13 * long), 13) * 0.4
        return couleur((106, 118, 68), 0.7 + 0.6 * t) * (t > 0.3)[..., None] + couleur((112, 98, 84), 0.8 + 0.4 * t) * (t <= 0.3)[..., None]
    if genre == "verre":
        barre = ((u * 5 * long) % 1 < 0.11) | ((v * 3) % 1 < 0.08)
        vitre = couleur((112, 150, 156), 0.86 + 0.3 * taches(int(5 * long), 3)) + np.array((58, 34, 4), float) * (v ** 2)[..., None]
        return np.where(barre[..., None], np.array((66, 62, 56), float), vitre)
    if genre == "chaume":
        brins = taches(int(34 * long), 2) * 0.6 + taches(int(70 * long), 3) * 0.4
        return couleur((186, 156, 104), (0.66 + 0.62 * brins) * (1 - 0.26 * ((v * 3) % 1 < 0.1)))
    raise ValueError(genre)


def couvrir(chemin, cle):
    """Pose une autre matière sur les pans de toit d'une pièce déjà découpée. La lumière et les pierres du rendu restent."""
    piece_, genre, finesse = cle.split("-")[0], cle.split("-")[1], 3
    image = np.asarray(Image.open(chemin).convert("RGBA")).astype(float)
    rvb, taille = image[..., :3], image.shape[0]
    lum = rvb @ np.array([0.299, 0.587, 0.114])
    for pan in PANS[piece_]:
        cotes = np.array(pan, float)
        u, v, dedans = dans_le_pan(pan, taille, finesse)
        long = np.linalg.norm(cotes[1] - cotes[0]) / max(1, np.linalg.norm(cotes[3] - cotes[0]))
        neuf = matiere(genre, u, v, long) * dedans[..., None]
        reduire = lambda z: z.reshape(taille, finesse, taille, finesse, -1).mean(axis=(1, 3))
        part, neuf = reduire(dedans), reduire(neuf)
        neuf = neuf / np.maximum(part, 1e-6)
        milieu = np.median(lum[part[..., 0] > 0.99])
        # Un créneau ou une lampe est bien plus clair que le toit, une cheminée bien plus sombre : ils restent.
        garde = np.clip((np.abs(lum / milieu - 1) - 0.34) / 0.2, 0, 1)[..., None]
        eclat = (0.62 + 0.38 * np.clip(lum / milieu, 0.6, 1.5))[..., None] * (milieu / 128) ** 0.45
        part = part * (1 - garde)
        rvb = rvb * (1 - part) + np.clip(neuf * eclat, 0, 255) * part
    Image.fromarray(np.dstack([rvb, image[..., 3]]).round().astype(np.uint8), "RGBA").save(chemin.with_name(f"{cle}.webp"), quality=QUALITE + 12, alpha_quality=70, method=6)


def main():
    SORTIE.mkdir(parents=True, exist_ok=True)
    ruine, releve = ouvrir("r-ruine.webp"), ouvrir("r-releve.webp")
    Image.open(SOURCE / "r-nuit.webp").save(SORTIE / "nuit.webp", quality=60, method=6)
    pieces = {}
    for nom, lieu in aube["lieux"].items():
        centre = aube["carte"]["lieux"][nom]
        pieces[nom] = piece(ruine, centre, 330 if lieu["type"] == "village" else 270, nom)
        if lieu.get("releve"):
            r = 165 if lieu["type"] == "village" else 170 if lieu["type"] in ("porte", "pont") else 125
            pieces[f"{nom}-r"] = piece(releve, centre, r, f"{nom}-r", hauteur=-8)
            for cle in (c for c in TOITS if c.startswith(f"{nom}-")):
                couvrir(SORTIE / f"{nom}-r.webp", cle)
                pieces[cle] = pieces[f"{nom}-r"]
            for cle in ("pont-cordes", "pont-bois"):
                if nom == "pont" and (SOURCE / f"{cle}.png").exists():
                    pieces[cle] = piece(ouvrir(f"{cle}.png"), centre, r, cle, hauteur=-8)
    print(json.dumps(pieces, separators=(",", ":")))
    texte = (RACINE / "js/core/atlas-aube.js").read_text()
    ligne = f'      places: {json.dumps(pieces, separators=(", ", ": "))},\n'
    texte = re.sub(r"      places: .*\n", ligne, texte) if "      places: " in texte else texte.replace("    carte: {\n", "    carte: {\n" + ligne, 1)
    (RACINE / "js/core/atlas-aube.js").write_text(texte)


main()
