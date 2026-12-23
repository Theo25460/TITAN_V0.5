#!/usr/bin/env python3
"""Static instances of the Archivo variable font (OFL) for the Android and iOS apps, which cannot use variable axes reliably.
One family, three widths: text (100), titles (84) and figures (62). The list comes from design/jetons.json (« polices »).
Usage: python3 tools/fonts/build-archivo-instances.py   (needs fonttools and brotli)"""
import json
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "css/fonts/archivo-latin-variable.woff2"
OUT = ROOT / "mobile/assets/fonts"
INSTANCES = [(*p["fichier"].split("-"), p["graisse"], p["largeur"]) for p in json.loads((ROOT / "design/jetons.json").read_text("utf-8"))["polices"].values()]
for family, style, weight, width in INSTANCES:
    font = instantiateVariableFont(TTFont(SOURCE, recalcTimestamp=False), {"wght": weight, "wdth": width})
    font.flavor = None
    full = f"{family} {style}"
    for record in font["name"].names:
        if record.nameID in (1, 16): record.string = family
        elif record.nameID in (2, 17): record.string = style
        elif record.nameID in (3, 4): record.string = full
        elif record.nameID == 6: record.string = f"{family}-{style}"
    font["OS/2"].usWeightClass = weight
    target = OUT / f"{family}-{style}.ttf"
    font.save(target)
    print(target.relative_to(ROOT), target.stat().st_size)
