#!/usr/bin/env python3
"""Prints each PNG of a folder as a small JPEG in the job log (THUMB-BEGIN name … THUMB-END), the format of ios-native.yml."""
import base64, io, pathlib, sys, textwrap
from PIL import Image

for f in sorted(pathlib.Path(sys.argv[1]).glob("*.png")):
    image = Image.open(f).convert("RGB")
    image.thumbnail((900, 900))
    out = io.BytesIO()
    image.save(out, "JPEG", quality=50, optimize=True)
    print(f"THUMB-BEGIN {f.name}")
    print("\n".join(textwrap.wrap(base64.b64encode(out.getvalue()).decode(), 1000)))
    print("THUMB-END")
