"""Des rendus aux images du site : publier.py dossier_des_rendus. Tailles et poids sont ceux que lit tools/lib/vitrine.mjs."""
import os, sys
from PIL import Image

R = sys.argv[1]; D = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../image/vitrine"); os.makedirs(D, exist_ok=True)
for source, nom, l, ko in (("large", "aube-1600", 1600, 84), ("large", "aube-800", 800, 40), ("haut", "aube-haut-780", 780, 40), ("annee", "annee-800", 800, 6), ("cretes", "cretes-1200", 1200, 60), ("cretes", "cretes-780", 780, 36), ("velo-large", "velo-1600", 1600, 58), ("velo-large", "velo-800", 800, 23), ("velo-haut", "velo-haut-780", 780, 25), ("nage-large", "nage-1600", 1600, 48), ("nage-large", "nage-800", 800, 23), ("nage-haut", "nage-haut-780", 780, 25), ("force-large", "force-1600", 1600, 48), ("force-large", "force-800", 800, 23), ("force-haut", "force-haut-780", 780, 25)):
    p = f"{R}/{source}.png"
    if not os.path.exists(p): print("absent", source); continue
    im = Image.open(p).convert("RGB")
    if nom == "cretes-780": im = im.crop((int(im.width * .16), int(im.height * .13), im.width, int(im.height * .96)))  # au téléphone, les deux crêtes seules
    im = im.resize((l, round(l * im.height / im.width)), Image.LANCZOS); f = os.path.join(D if source != "annee" else os.path.dirname(os.path.abspath(__file__)), nom + ".webp")
    for q in range(82, 40, -2):
        im.save(f, quality=q, method=6)
        if os.path.getsize(f) <= ko * 1024: break
    print(nom, im.size, "qualité", q, round(os.path.getsize(f) / 1024, 1), "Ko")
