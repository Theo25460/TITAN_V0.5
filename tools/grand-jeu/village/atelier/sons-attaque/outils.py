"""Outils de l'atelier des sons de l'attaque : lire une source, la couper, la colorer, la placer dans le même espace que les autres."""
import json, os, struct, subprocess, tempfile
import numpy as np
from functools import lru_cache
from scipy.fft import next_fast_len
from scipy.signal import butter, sosfilt, sosfiltfilt, fftconvolve, resample
from scipy.ndimage import minimum_filter1d, uniform_filter1d
SR = 32000
RACINE = os.environ["SOURCES"]  # dossier des sources téléchargées : voir LISEZ-MOI.md
BANQUE = {
    "fd": ("fd", ".wav"), "sp": ("sp", ".flac"), "kn": ("kn", ".mp3"),
}
vues = []          # sources lues depuis le dernier son rendu
hasard = np.random.default_rng(29)
def seme(nom):
    """Même nom, même hasard : on refait un son sans changer les autres."""
    global hasard; hasard = np.random.default_rng(list(nom.encode()))

def lire(cle):
    b, n = cle.split(":"); d, x = BANQUE[b]; vues.append(cle)
    return coupe(brut(f"{RACINE}/{d}/{n}{x}"))
@lru_cache(None)
def brut(p):
    r = subprocess.run(["ffmpeg", "-v", "error", "-i", p, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(r, "<f4").astype(float)
def enveloppe(x, ms=8): return np.sqrt(np.maximum(0, uniform_filter1d(x * x, max(1, int(SR * ms / 1000)), mode="constant")))
def coupe(x, seuil=0.04):
    """Enlève le silence des deux bouts."""
    e = enveloppe(x, 4); k = np.where(e > e.max() * seuil)[0]; return x[max(0, k[0] - 16):k[-1] + 1].copy()
def vif(x, part=0.35, avant=0.02):
    """Part juste avant le moment où le son devient fort : un cri doit frapper tout de suite."""
    e = enveloppe(x); k = np.where(e > e.max() * part)[0][0]; return x[max(0, k - int(avant * SR)):].copy()
def hauteur(x, r):
    n = next_fast_len(len(x)); m = next_fast_len(max(8, int(n / r))); return resample(np.pad(x, (0, n - len(x))), m)[:max(8, int(len(x) * m / n))]   # r < 1 : plus grave et plus long
def bas(x, f, o=2): return sosfilt(butter(o, f, "low", fs=SR, output="sos"), x)
def haut(x, f, o=2): return sosfilt(butter(o, f, "high", fs=SR, output="sos"), x)
def grain(x, d):
    """Chaleur légère : ajoute des harmoniques, pour que les graves s'entendent sur un haut-parleur de téléphone."""
    x = x / (np.abs(x).max() + 1e-9); return np.tanh(x * d) / np.tanh(d)
def fondu(x, a=0.002, f=0.06):
    x = x.copy(); n = min(len(x), int(a * SR)); x[:n] *= np.linspace(0, 1, n); m = min(len(x), int(f * SR)); x[-m:] *= np.cos(np.linspace(0, np.pi / 2, m)) ** 2; return x
def dure(x, s, f=None): return fondu(x[:int(s * SR)], 0.002, f if f else min(0.35, s * 0.45))
def unite(x): return x / (np.abs(x).max() + 1e-9)
def mele(*c):
    """Couches (son, volume, retard en secondes)."""
    n = max(int(r * SR) + len(x) for x, _, r in c); y = np.zeros(n)
    for x, g, r in c: i = int(r * SR); y[i:i + len(x)] += unite(x) * g
    return y
def souffle(s, f0, f1, a=0.01, chute=4.0):
    """Bruit filtré qui descend de f0 à f1 : la fumée, le vent. Fabriqué ici."""
    vues.append("code:souffle"); n = int(s * SR); b = hasard.standard_normal(n); t = np.linspace(0, 1, n); y = np.zeros(n); fs = np.geomspace(f0, f1, 7)
    for i, f in enumerate(fs): y += bas(b, f) * np.clip(1 - np.abs(t * 6 - i), 0, 1)
    e = np.minimum(1, np.arange(n) / (a * SR)) * np.exp(-chute * t); return fondu(haut(y, 180) * e, 0.001, 0.1)
def piece():
    """Le même lieu pour tous : une clairière au bord du lac, réponse courte et sombre."""
    r = np.random.default_rng(7); n = int(0.55 * SR); t = np.arange(n) / SR; h = bas(r.standard_normal(n), 2600) * np.exp(-t * 11); h[:int(0.012 * SR)] = 0
    for d, g in ((0.019, 5), (0.031, -4), (0.047, 3), (0.083, 2)): h[int(d * SR)] += g
    return h / np.sqrt((h * h).sum())
PIECE = piece()
def lieu(x, g=0.16): y = fftconvolve(x, PIECE)[:len(x) + int(0.25 * SR)]; y *= g; y[:len(x)] += x; return y
def joue(prog, notes, banque=0, queue=1.0, vibr=0):
    """Instruments réels de la banque MuseScore General. notes : (début, durée, note, force)."""
    vues.append(f"ms:{banque}-{prog}"); ev = [(0, bytes([0xB0, 0, banque])), (0, bytes([0xC0, prog])), (0, bytes([0xB0, 1, vibr]))]
    for t, d, k, v in notes: ev += [(t, bytes([0x90, k, v])), (t + d, bytes([0x80, k, 0]))]
    fin = max(t + d for t, d, _, _ in notes) + queue; ev.append((fin, b"\xff\x2f\x00")); ev.sort(key=lambda e: (e[0], e[1][0] == 0x90)); c = b""; t0 = 0
    for t, m in ev:
        k = round(t * 1000); d = k - t0; t0 = k; v = [d & 127]; d >>= 7
        while d: v.insert(0, (d & 127) | 128); d >>= 7
        c += bytes(v) + m
    mid = b"MThd" + struct.pack(">IHHH", 6, 0, 1, 500) + b"MTrk" + struct.pack(">I", len(c)) + c   # 500 par noire à 120 : un pas vaut une milliseconde
    with tempfile.TemporaryDirectory() as p:
        open(p + "/a.mid", "wb").write(mid)
        subprocess.run(["fluidsynth", "-q", "-ni", "-R", "0", "-C", "0", "-g", "0.5", "-o", "synth.dynamic-sample-loading=1", "-r", str(SR), "-O", "s16", "-T", "wav", "-F", p + "/a.wav", RACINE + "/banque.sf3", p + "/a.mid"], check=True, capture_output=True)
        r = subprocess.run(["ffmpeg", "-v", "error", "-i", p + "/a.wav", "-ac", "1", "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(r, "<f4").astype(float)
def force(x):
    """Volume ressenti sur un téléphone : au-dessus de 180 Hz, le quart de seconde le plus fort (dB)."""
    y = haut(x, 180); return 20 * np.log10(np.sqrt(max(0, uniform_filter1d(y * y, int(0.12 * SR), mode="constant").max())) + 1e-9)
def limite(x, c):
    """Limiteur qui voit venir la crête : baisse le volume, n'écrase pas l'onde."""
    n = int(0.004 * SR); g = np.minimum(1, c / (np.abs(x) + 1e-9)); g = minimum_filter1d(g, 2 * n + 1); g = uniform_filter1d(g, n, mode="nearest"); return x * np.minimum(g, 1)
def fini(x, s, but=-15.5, crete=0.74, esp=0.16, dessous=9500, clair=0.0, bord=0.012):
    """Dernière étape, la même pour tous : même lieu, mêmes bornes de fréquences, même volume, coupe nette."""
    x = lieu(unite(x), esp); x = bas(haut(x, 65), dessous); x = x * (1 - clair) + haut(x, 320, 1) * clair * 1.6; x = coupe(x, bord)   # clair : moins de graves, pour un haut-parleur de téléphone
    x = dure(x, s)
    for _ in range(3): x = limite(x * 10 ** ((but - force(x)) / 20), crete)
    return x
