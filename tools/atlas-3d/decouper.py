"""Découpe la carte peinte de la région 1 en pièces à poser sur la nuit, une par lieu et par état.

Une grande image par état pèserait 700 Ko chacune et se masquerait mal au téléphone. Ici, chaque lieu a sa pièce aux bords fondus :
« explore » (en couleurs, en ruine) et « releve » (refait, éclairé), avec une variante par manière de bâtir. Le site et l'application posent
les mêmes fichiers, aux positions écrites dans js/core/atlas-aube.js (carte.places), sans rien calculer.

    ATLAS_IMAGES=<dossier des rendus> python3 tools/atlas-3d/decouper.py

Entrées : r-nuit.webp, r-ruine.webp, r-releve.webp (2560 x 1707), et si elles existent pont-cordes.png et pont-bois.png (même caméra).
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


def teinter(image, base, couleur, force, clair=1.0):
    """Change la matière d'un toit : la couleur suit la lumière du rendu, seulement là où le relevé diffère de la ruine."""
    ecart = np.abs(image - base).mean(axis=2)
    masque = np.clip((ecart - 10) / 26, 0, 1)[..., None] * force
    lum = image @ np.array([0.299, 0.587, 0.114], np.float32)
    # Les fenêtres et les lampes gardent leur lumière.
    masque = masque * (1 - np.clip((lum - 150) / 60, 0, 1))[..., None]
    neuf = (lum[..., None] / 105) * np.array(couleur, np.float32) * clair
    return image * (1 - masque) + np.clip(neuf, 0, 255) * masque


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
    print(json.dumps(pieces, separators=(",", ":")))
    texte = (RACINE / "js/core/atlas-aube.js").read_text()
    ligne = f'      places: {json.dumps(pieces, separators=(", ", ": "))},\n'
    texte = re.sub(r"      places: .*\n", ligne, texte) if "      places: " in texte else texte.replace("    carte: {\n", "    carte: {\n" + ligne, 1)
    (RACINE / "js/core/atlas-aube.js").write_text(texte)


main()
