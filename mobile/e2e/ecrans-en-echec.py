#!/usr/bin/env python3
"""Après un parcours Maestro en échec : dit où en était chaque commande et range dans `echec/` la photo de l'échec et celles d'avant.

Maestro garde la photo de l'échec (« ❌ ») et la suite des commandes dans ~/.maestro/tests, les photos demandées par les parcours dans
--test-output-dir. Usage, depuis e2e-out : ecrans-en-echec.py echec
"""
import json, pathlib, re, shutil, sys

sortie = pathlib.Path(sys.argv[1])
sortie.mkdir(exist_ok=True)
dossiers = [pathlib.Path("."), pathlib.Path.home() / ".maestro" / "tests"]
fichiers = [f for d in dossiers if d.exists() for f in d.rglob("*") if f.is_file() and sortie.name not in f.parts]
images = sorted((f for f in fichiers if f.suffix == ".png"), key=lambda f: f.stat().st_mtime)
print("Images :", ", ".join(f.name for f in images) or "aucune")
retenues = [images[j] for k, f in enumerate(images) if "❌" in f.name for j in range(max(0, k - 4), k + 1)] or images[-8:]
for f in dict.fromkeys(retenues):
    shutil.copy(f, sortie / re.sub(r"[^\w.-]+", "-", f.name.replace("❌", "echec")))

def textes(noeud, trouves):
    if isinstance(noeud, dict):
        a = noeud.get("attributes") or {}
        mots = [a.get("resource-id"), a.get("text") or a.get("accessibilityText"), a.get("bounds")]
        if mots[0] or mots[1]:
            trouves.append(" | ".join(str(m) for m in mots if m))
        for v in noeud.values():
            textes(v, trouves)
    elif isinstance(noeud, list):
        for v in noeud:
            textes(v, trouves)

for f in (f for f in fichiers if f.name.startswith("commands-") and f.suffix == ".json"):
    commandes = json.loads(f.read_text())
    if not any((c.get("metadata") or {}).get("status") == "FAILED" for c in commandes):
        continue
    print(f"--- {f.name}")
    for c in commandes:
        m = c.get("metadata") or {}
        print(f'{m.get("status")} {m.get("duration")} ms {json.dumps(c.get("command"), ensure_ascii=False)[:220]}')
        if m.get("status") == "FAILED":
            vus = []
            textes((m.get("error") or {}).get("hierarchyRoot"), vus)
            print("À l'écran :", *vus[:80], sep="\n  ")
