"""Range les sons finis : copie les MP3, écrit sons.json (lu par le jeu) et REGISTRE.md. python3 ranger.py dossier_des_sons"""
import json, os, re, shutil, sys
D = sys.argv[1]; R = os.environ["SOURCES"]; ICI = os.path.dirname(os.path.abspath(__file__)); BUT = os.path.join(ICI, "../../sons-attaque"); JOUR = "29/12/2026"
f = json.load(open(D + "/fiches.json"))
# gain : place dans le mélange ; ecart : secondes entre deux ; ensemble : combien à la fois ; rang : qui cède sa place (petit = cède) ; hauteur en demi-tons et volume en dB : variation au hasard
REG = dict(cor=(.9, 1, 1, 9, 0, .5), souffle=(.55, .35, 2, 1, 1.2, 2), course=(.5, .2, 2, 1, 1, 2), elan=(.7, .15, 2, 3, 1.2, 1.5), touche=(.6, .08, 3, 3, 1.5, 1.5), tour=(.9, .07, 3, 7, .5, 1), evapore=(.7, .07, 4, 5, 1, 1.5), bois=(.85, .08, 3, 6, 1, 1.5), pierre=(.85, .08, 3, 6, 1, 1.5), casse=(.9, .3, 2, 7, .7, 1), eboulis=(.9, .3, 2, 7, .7, 1), lanternes=(.7, .2, 2, 6, .3, 1), clochettes=(.6, .2, 2, 6, .5, 1), braises=(.75, .2, 2, 6, .7, 1), grand_arrive=(1, 2, 1, 9, 0, 0), grand_fin=(1, 2, 1, 9, 0, 0), fuite=(.55, .25, 2, 2, 1, 2), gagne=(.9, 2, 1, 9, 0, 0), abime=(.9, 2, 1, 9, 0, 0), ambiance=(.55, 0, 1, 9, 0, 0))
MARGE = .58   # le compresseur du village remonte le volume : avec cette marge, une attaque entière ne sature pas
fam = {}
for n, k in f.items():
    q = fam.setdefault(k["famille"], dict(zip(("gain", "ecart", "ensemble", "rang", "hauteur", "volume"), (round(REG[k["famille"]][0] * MARGE, 3), *REG[k["famille"]][1:]))) | dict(defaut="A", propositions={}, notes={})); q["propositions"].setdefault(k["proposition"], []).append(n); q["notes"][k["proposition"]] = k["note"]
    if "debut" in k: q.update(debut=k["debut"], fin=k["fin"])
os.makedirs(BUT, exist_ok=True)
for a in os.listdir(BUT):
    if a.endswith(".mp3") and a[:-4] not in f: os.remove(f"{BUT}/{a}")
for n in f: shutil.copy(f"{D}/{n}.mp3", f"{BUT}/{n}.mp3")
json.dump(dict(version=1, familles=fam), open(BUT + "/sons.json", "w"), ensure_ascii=False, indent=1); open(BUT + "/sons.json", "a").write("\n")
pr = dict(re.findall(r"`:(\w+)`\s*-\s*(\S+)", open(f"{R}/npm/supersonic-scsynth-samples/package/PROVENANCE.md").read())); pr = {re.sub(r"_(\d)$", r"\1", a): b for a, b in pr.items()}
PACK = {"impact-sounds": "Impact Sounds", "rpg-audio": "RPG Audio", "sci-fi-sounds": "Sci-fi Sounds"}
MS = {"60": "French Horns", "57": "Trombone", "58": "Tuba", "70": "Bassoon", "14": "Tubular Bells", "11": "Vibraphone", "9": "Glockenspiel", "112": "Tinker Bell", "47": "Timpani", "52": "Choir Aahs", "53": "Voice Oohs", "48": "Strings Fast", "42": "Cello", "43": "Contrabass", "44": "Strings Tremolo", "49": "Strings Slow", "116": "Taiko Drum"}
def source(c):
    b, n = c.split(":")
    if b == "fd": return n.upper(), "Contributeurs du projet Freedoom", "https://freedoom.github.io/ (paquet Ubuntu `freedoom` 0.13.0-1)", "BSD 3 clauses"
    if b == "kn": p, x = n.split("/"); return x, "Kenney (Kenney Vleugels)", f"https://kenney.nl/assets/{p} ({PACK[p]}, repris du paquet npm `game-sound-effects` 0.2.6)", "CC0 1.0"
    if b == "sp": u = pr[n].replace("http://www.", "https://").replace("http://", "https://"); return n, u.split("/people/")[1].split("/")[0].replace("%20", " "), u + " (repris de Sonic Pi, paquet npm `supersonic-scsynth-samples` 0.107.2)", "CC0 1.0"
    if b == "ms": q, p = n.split("-"); return MS[p] + (" (pupitre séparé)" if q != "0" else ""), "Frank Wen, Michael Cowgill, S. Christian Collins", "https://musescore.org/ (MuseScore General, paquet Ubuntu `musescore-general-soundfont-small` 0.2.1-1)", "MIT"
    return "souffle filtré", "TITAN", "`atelier/sons-attaque/outils.py`", "À nous"
MOD = {"fd": "coupé, hauteur changée, aigus retirés, grain", "kn": "coupé, hauteur changée, grain, mêlé à d'autres", "sp": "coupé, hauteur changée, mêlé à d'autres", "ms": "notes jouées par notre code, filtrées, mêlées", "code": "bruit filtré par le code"}
T = {}
for n, k in f.items():
    for c in k["sources"]: T.setdefault(c, []).append(n)
o = ["# Registre des sons de l'attaque", "", "Écrit par `atelier/sons-attaque/ranger.py` : ne pas modifier à la main. Aucun son fait par une IA, aucune licence « NC ».", "Les textes des licences BSD et MIT, à garder avec les sons, sont dans `LICENCES.txt`. Téléchargements : " + JOUR + ".", "", "Comment les licences ont été lues : dans le fichier de licence livré avec chaque paquet. Les pages de Kenney et de Freesound n'ont pas pu être ouvertes (ces sites refusent les agents automatiques) ; pour Freesound, c'est Sonic Pi qui déclare chaque son CC0 et donne son adresse.", "", "Pour tous les sons : même réponse de lieu, coupe au plus près, volume égalisé, limiteur, MP3 mono à 24 kHz (l'ambiance est en stéréo).", "", "## Les fichiers", "", "| Fichier | Ce que c'est | Fait à partir de |", "|---|---|---|"]
for n, k in f.items(): o.append(f"| `{n}.mp3` | {k['famille'].replace('_', ' ')}, proposition {k['proposition']} : {k['note']} | {', '.join(source(c)[0] for c in k['sources'])} |")
o += ["", "## Les sources", "", "| Titre | Auteur | Adresse | Licence | Modifications | Sert à |", "|---|---|---|---|---|---|"]
for c in sorted(T): t, a, u, l = source(c); o.append(f"| {t} | {a} | {u} | {l} | {MOD[c.split(':')[0]]} | {', '.join(sorted({f[n]['famille'].replace('_', ' ') for n in T[c]}))} |")
open(BUT + "/REGISTRE.md", "w").write("\n".join(o) + "\n")
def lic(p, a, b=None): s = open(p).read(); i = s.index(a); return s[i:s.index(b, i) if b else None].rstrip()
fr = lic(f"{R}/deb/x/freedoom/usr/share/doc/freedoom/copyright", "License: BSD-3-clause\n Redis", "License: CC0-1.0\n On"); ms = lic(f"{R}/deb/x/musescore-general-soundfont-small/usr/share/doc/musescore-general-soundfont-small/copyright", "MuseScore_General SoundFont (MIT")
open(BUT + "/LICENCES.txt", "w").write(re.sub(r" <[^>\s]+@[^>\s]+>", "", "Voix des monstres et quelques bruits : Freedoom\nCopyright (c) 2001-2024 Contributors to the Freedoom project\n\n" + fr + "\n\n" + "=" * 70 + "\n\nInstruments : MuseScore General\n\n" + ms + "\n\n" + "=" * 70 + "\n\nKenney et Sonic Pi (Freesound) : CC0 1.0, https://creativecommons.org/publicdomain/zero/1.0/\n"))
print(len(f), "sons,", len(T), "sources,", sum(os.path.getsize(f"{BUT}/{n}.mp3") for n in f), "octets")
