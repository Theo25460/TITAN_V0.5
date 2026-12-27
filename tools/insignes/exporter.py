"""Réduit les rendus à 512 et 256 px, en webp transparent, et dit leur poids.

    python tools/insignes/exporter.py RENDUS SORTIE

RENDUS : le dossier des « grade-*.png » et « insigne-*.png » finis (grades.py, insignes.py).
La réduction se fait sur la couleur déjà multipliée par la transparence : sans cela, un liseré sombre borde chaque objet.
"""
import pathlib
import sys

import numpy as np
from PIL import Image


def reduire(image, cote):
    a = np.asarray(image.convert("RGBA"), dtype=np.float32) / 255
    a[..., :3] *= a[..., 3:]
    plans = [Image.fromarray(a[..., i]).resize((cote, cote), Image.Resampling.LANCZOS) for i in range(4)]
    b = np.clip(np.stack([np.asarray(p) for p in plans], -1), 0, 1)
    b[..., :3] = np.clip(b[..., :3] / np.maximum(b[..., 3:], 1e-4), 0, 1)
    return Image.fromarray((b * 255 + .5).astype(np.uint8), "RGBA")


def main():
    rendus, sortie = map(pathlib.Path, sys.argv[1:3])
    sortie.mkdir(parents=True, exist_ok=True)
    poids = {}
    for f in sorted([*rendus.glob("grade-*.png"), *rendus.glob("insigne-*.png")]):
        image = Image.open(f)
        for cote in (512, 256):
            cible = sortie / f"{f.stem}-{cote}.webp"
            reduire(image, cote).save(cible, "WEBP", quality=86, alpha_quality=92, method=6)
            poids.setdefault((f.stem.split("-")[0], cote), []).append(cible.stat().st_size)
    for (genre, cote), p in sorted(poids.items()):
        print(f"{genre} {cote} px : {len(p)} fichiers, {sum(p) / 1024:.0f} Ko, {sum(p) / len(p) / 1024:.0f} Ko en moyenne, {max(p) / 1024:.0f} Ko au plus")


if __name__ == "__main__":
    main()
