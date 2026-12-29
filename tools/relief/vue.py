"""La vue de l'entrée : le lac d'Annecy et la Tournette, dessinés par le calcul depuis un relief ouvert. Aucune image peinte, aucune IA.
   python3 tools/relief/vue.py <dossier des tuiles> <dossier de sortie> [mondes]   (numpy, scipy, pillow)
   Relief : Terrain Tiles (Tilezen), EU-DEM, Copernicus. Le trait est un parcours inventé : le chemin le moins raide entre quelques points."""
import math, os, sys, time, urllib.request
import numpy as np
from PIL import Image
from scipy import ndimage as nd
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra

TUILES, SORTIE = sys.argv[1], sys.argv[2]
Z, X0, X1, Y0, Y1 = 13, 4231, 4243, 2915, 2928
HEX = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], np.float32) / 255

def tuile(x, y):
    f = f"{TUILES}/d-{Z}-{x}-{y}.png"
    if not os.path.exists(f):
        for essai in range(6):
            try: d = urllib.request.urlopen(f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{x}/{y}.png", timeout=30).read(); break
            except OSError:
                if essai == 5: raise
                time.sleep(2 ** essai)
        open(f, "wb").write(d)
    return np.asarray(Image.open(f).convert("RGB")).astype(np.float32)

lignes = [np.concatenate([tuile(x, y) for x in range(X0, X1 + 1)], 1) for y in range(Y0, Y1 + 1)]
brut = np.concatenate(lignes, 0)
alt = brut[..., 0] * 256 + brut[..., 1] + brut[..., 2] / 256 - 32768
LAT = 45.85
PAS = 40075016.7 * math.cos(math.radians(LAT)) / 2 ** Z / 256      # mètres par case
def case(lat, lon):
    n = 2 ** Z; r = math.radians(lat)
    return ((lon + 180) / 360 * n - X0) * 256, ((1 - math.log(math.tan(r) + 1 / math.cos(r)) / math.pi) / 2 * n - Y0) * 256

# Le lac : la grande étendue plate au niveau de son milieu.
qx, qy = case(45.862, 6.168); NIVEAU = float(np.median(alt[int(qy) - 8:int(qy) + 8, int(qx) - 8:int(qx) + 8]))
lac = np.abs(alt - NIVEAU) < 1.6
et, n = nd.label(nd.binary_opening(lac, iterations=2)); lac = et == (np.argmax(np.bincount(et.ravel())[1:]) + 1)
lac = nd.binary_fill_holes(nd.binary_dilation(lac, iterations=2))
print("niveau du lac", NIVEAU, "part", lac.mean())
alt = np.where(lac, NIVEAU, nd.gaussian_filter(alt, 1.1))
K = 1                                                                # une grille deux fois plus fine, lissée
fin = alt.astype(np.float32); lacf = nd.gaussian_filter(lac.astype(np.float32), 0.8); pas = PAS / K
H, L = fin.shape

gy, gx = np.gradient(fin, pas)
def ombrage(az, h):
    a, h = math.radians(az), math.radians(h)
    v = np.array([math.sin(a) * math.cos(h), -math.cos(a) * math.cos(h), math.sin(h)])
    return np.clip((-gx * v[0] - gy * v[1] + v[2]) / np.sqrt(gx ** 2 + gy ** 2 + 1), 0, 1), v
soleil, v = ombrage(255, 30)
# Les ombres portées : on remonte vers le soleil, pas à pas.
portee = np.zeros_like(fin); yy, xx = np.mgrid[0:H, 0:L].astype(np.float32)
for k in range(1, 130):
    d = k * 1.6
    s = nd.map_coordinates(fin, [yy + v[1] / np.hypot(v[0], v[1]) * d, xx + v[0] / np.hypot(v[0], v[1]) * d], order=1, mode="nearest")
    portee = np.maximum(portee, s - fin - d * pas * v[2] / np.hypot(v[0], v[1]))
portee = nd.gaussian_filter(np.clip(portee / 50, 0, 1), 1.0)
creux = np.clip((nd.gaussian_filter(fin, 22) - fin) / 260, -0.5, 1)    # le fond des vallées reçoit moins de ciel
pente = np.hypot(gx, gy)
bruit = nd.gaussian_filter(np.random.default_rng(7).normal(size=fin.shape), 3); bruit /= bruit.std()
arbres = nd.gaussian_filter(np.random.default_rng(11).normal(size=fin.shape), 0.8); arbres /= arbres.std()

def melange(a, b, t): return a + (b - a) * np.clip(t, 0, 1)[..., None]
def peindre(c, courbes=True):
    z = fin + bruit * 45
    s = np.broadcast_to(HEX(c["pre"]), fin.shape + (3,)).copy()
    foret = np.clip((pente - 0.16) / 0.16, 0, 1) * np.clip((1650 - z) / 260, 0, 1) * np.clip((z - 455) / 60, 0, 1)
    s = melange(s, HEX(c["foret"]), foret * (0.84 + 0.1 * bruit))
    s *= (1 + 0.05 * arbres * foret)[..., None]
    s = melange(s, HEX(c["alpage"]), np.clip((z - 1450) / 320, 0, 1))
    s = melange(s, HEX(c["roche"]), np.clip((pente - 0.72) / 0.35, 0, 1) * np.clip((z - 950) / 350, 0, 1))
    s = melange(s, HEX(c["neige"]), np.clip((z - 1760) / 260, 0, 1) * np.clip(1.35 - pente * 0.6, 0.25, 1))
    lum = (0.30 + 1.12 * soleil) * (1 - 0.42 * portee) * (1 - 0.34 * np.clip(creux, 0, 1))
    s = s * lum[..., None] ** c["force"] + HEX(c["ombre"]) * np.clip(1 - lum, 0, 1)[..., None] * c["bleu"]
    # Les courbes de niveau, tous les 100 m, comme sur la carte d'une séance.
    for ecart, ep, fo in ((100, 0.8, 0.18), (500, 1.2, 0.26)) if courbes else ():
        q = np.abs((fin + ecart / 2) % ecart - ecart / 2) / np.maximum(pente * pas, 0.6)
        s = melange(s, HEX(c["courbe"]), np.clip(ep - q, 0, 1) * fo * (fin > 460))
    eau = HEX(c["eau"]) * (1 - 0.10 * portee[..., None])
    return melange(s, eau, np.clip((lacf - 0.35) / 0.3, 0, 1))

# Le parcours : du bord du lac au sommet du Veyrier, puis la crête.
def chemin(points):
    p = alt; h, l = p.shape; idx = np.arange(h * l).reshape(h, l); A, B, C = [], [], []
    for dy, dx in ((0, 1), (1, 0), (1, 1), (1, -1), (1, 2), (2, 1), (1, -2), (2, -1)):
        ya, xa = slice(0, h - dy), slice(max(0, -dx), l - max(0, dx)); yb, xb = slice(dy, h), slice(max(0, dx), l - max(0, -dx))
        d = math.hypot(dx, dy) * PAS; pe = np.abs(p[yb, xb] - p[ya, xa]) / d
        A.append(idx[ya, xa].ravel()); B.append(idx[yb, xb].ravel()); C.append((d * (1 + (pe * 5) ** 2 + 60 * (lac[ya, xa] | lac[yb, xb]))).ravel())
    g = coo_matrix((np.concatenate(C), (np.concatenate(A), np.concatenate(B))), shape=(h * l, h * l)).tocsr(); r = []
    for (a, b) in zip(points, points[1:]):
        (xa, ya), (xb, yb) = case(*a), case(*b); s, t = int(ya) * l + int(xa), int(yb) * l + int(xb)
        _, prec = dijkstra(g, directed=False, indices=s, return_predecessors=True); suite = [t]
        while suite[-1] != s: suite.append(prec[suite[-1]])
        r += [(q % l, q // l) for q in suite[::-1]]
    r = np.array(r, float); q = np.linspace(0, len(r) - 1, len(r) * 6)
    return np.stack([nd.gaussian_filter1d(np.interp(q, np.arange(len(r)), r[:, i]), 9, mode="nearest") for i in (0, 1)], 1) * K

def vue(nom, sol, trait, cam, vers, alt_cam, ouverture, horizon, W, HT, c, qualite):
    S = 2; w, ht = W * S, HT * S; cx, cy = (q * K for q in case(*cam)); tx, ty = (q * K for q in case(*vers))
    cap = math.atan2(ty - cy, tx - cx); foc = w / 2 / math.tan(math.radians(ouverture / 2))
    cols = np.arange(w) - w / 2 + 0.5; dirx = np.cos(cap) - np.sin(cap) * cols / foc; diry = np.sin(cap) + np.cos(cap) * cols / foc
    # On avance du plus près au plus loin : chaque colonne garde la plus haute ligne atteinte. Un point de l'image montre le premier sol qui la touche.
    hz = horizon * ht; ds = [700.0]
    while ds[-1] < 32000: ds.append(ds[-1] * (1.0012 if ds[-1] > 2500 else 1.0016))
    ds = np.array(ds, np.float32); hauts = np.empty((len(ds), w), np.int32); cour = np.full(w, ht, np.int32)
    for k, d in enumerate(ds):
        px, py = cx + dirx * d / pas, cy + diry * d / pas
        z = nd.map_coordinates(fin, [py, px], order=1, mode="nearest") * c["relief"] - d * d / 1.27e7
        y = np.where((px > 1) & (px < L - 2) & (py > 1) & (py < H - 2), np.ceil(hz - (z - alt_cam * c["relief"]) * foc / d), ht)
        cour = np.minimum(cour, np.clip(y, 0, ht).astype(np.int32)); hauts[k] = cour
    rang = np.empty((ht, w), np.int32); lig = -np.arange(ht)
    for q in range(w): rang[:, q] = np.searchsorted(-hauts[:, q], lig)
    ciel = rang >= len(ds); dist = ds[np.minimum(rang, len(ds) - 1)]; loin = np.where(ciel, 1e9, dist)
    px, py = cx + dirx[None] * dist / pas, cy + diry[None] * dist / pas
    img = np.stack([nd.map_coordinates(sol[..., q], [py, px], order=1, mode="nearest") for q in range(3)], 2)
    brume = np.minimum(c["brume"], np.clip((dist - 7000) / 27000, 0, 1) ** 0.8)[..., None]
    bas = np.clip(1 - (hz - np.arange(ht)) / (0.34 * w), 0, 1)[:, None, None] ** 1.6
    fond = HEX(c["ciel"]) + (HEX(c["horizon"]) - HEX(c["ciel"])) * bas
    img = np.where(ciel[..., None], fond, img * (1 - brume) + HEX(c["voile"]) * brume)
    # Le trait, posé sur le sol, caché derrière les crêtes.
    if trait is None: trait = np.empty((0, 2))
    vx, vy = trait[:, 0] - cx, trait[:, 1] - cy; av = (vx * math.cos(cap) + vy * math.sin(cap)) * pas; co = (-vx * math.sin(cap) + vy * math.cos(cap)) * pas
    z = nd.map_coordinates(fin, [trait[:, 1], trait[:, 0]], order=1) * c["relief"] + 14; ok = av > 500
    X, Y = w / 2 + co * foc / np.maximum(av, 1), hz - (z - av * av / 1.27e7 - alt_cam * c["relief"]) * foc / np.maximum(av, 1)
    from PIL import ImageDraw
    pil = Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8)); des = ImageDraw.Draw(pil)
    def vu(i):
        a, b = int(X[i]), int(Y[i]); return ok[i] and 0 <= a < w and 0 <= b < ht and loin[b, a] > av[i] * 0.965
    seg, bouts = [], []
    for i in range(len(X)):
        if vu(i): seg.append((X[i], Y[i]))
        elif seg: bouts.append(seg); seg = []
    if seg: bouts.append(seg)
    e = c["trait"] * w / 1440
    for ep, cou in ((e * 2.1, c["bord"]), (e, c["accent"])):
        for b in bouts:
            if len(b) > 6: des.line(b, fill=cou, width=round(ep), joint="curve"); [des.ellipse((x - ep / 2, y - ep / 2, x + ep / 2, y + ep / 2), fill=cou) for x, y in (b[0], b[-1])]
    if len(X) and vu(len(X) - 1):
        for r, cou in ((e * 2.6, c["bord"]), (e * 1.75, c["accent"])): des.ellipse((X[-1] - r, Y[-1] - r, X[-1] + r, Y[-1] + r), fill=cou)
    pil.resize((W, HT), Image.LANCZOS).save(f"{SORTIE}/{nom}.webp", quality=qualite, method=6)
    print(nom, W, HT, os.path.getsize(f"{SORTIE}/{nom}.webp") // 1024, "Ko")

# Vus de dessus : les quatre mondes de l'Aventure, quatre massifs autour du lac. Le chemin et les balises se posent dessus, sans courbe ni nom.
def dessus(nom, sol, lat, lon, km, W, HT, qualite):
    cx, cy = case(lat, lon); w = km * 1000 / PAS; yy, xx = np.mgrid[0:HT * 2, 0:W * 2].astype(np.float32); e = w / (W * 2)
    px, py = cx + (xx - W) * e, cy + (yy - HT) * e
    img = np.stack([nd.map_coordinates(sol[..., q], [py, px], order=1, mode="reflect") for q in range(3)], 2)
    grand = Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8))
    for suffixe, l in (("", W), ("-small", 800), ("-xs", 240)):
        f = f"{SORTIE}/{nom}{suffixe}.webp"; grand.resize((l, round(l * HT / W)), Image.LANCZOS).save(f, quality=qualite, method=6); print(nom + suffixe, os.path.getsize(f) // 1024, "Ko")

NUIT = dict(pre="#22333B", foret="#141F26", alpage="#33454E", roche="#53646E", neige="#B4C2C8", ombre="#05080B", courbe="#9DB2BA", eau="#0A1419", ciel="#090C10", horizon="#16262E", voile="#18272F",
            force=1.0, bleu=0.25, brume=0.55, relief=1.6, accent="#3DD9E8", bord="#090C10", trait=7)
POINTS = [(45.8890, 6.1690), (45.8640, 6.1900), (45.8330, 6.2560), (45.8300, 6.2868)]   # le bord du lac, Talloires, la Tournette
VUES = [("entree-large", 1440, 1800, 44, 0.40), ("entree", 780, 560, 50, 0.42), ("accueil-large", 2400, 1350, 62, 0.56)]
SANS_TRAIT = [("lac", 1200, 640, 62, 0.52)]                        # une fiche publique, une image d'année : aucun parcours, il passerait pour celui de la personne
MONDES = [("valley", 45.905, 6.335, 17), ("archipelago", 45.850, 6.185, 20), ("forge", 45.690, 6.200, 17), ("aurora", 45.868, 6.405, 13)]
CAMERA = ((45.8850, 6.1350), (45.8350, 6.2450), 1600)
if __name__ == "__main__":
    os.makedirs(SORTIE, exist_ok=True)
    plan = peindre(dict(NUIT, pre="#2A3D46", foret="#1B2A32", eau="#0D2E38", force=0.9), courbes=False)
    for m, lat, lon, km in MONDES: dessus(m, plan, lat, lon, km, 1600, 900, 74)
    if "mondes" in sys.argv[3:]: sys.exit()
    trait = chemin(POINTS)
    sol = peindre(NUIT)
    for nom, W, HT, ouv, hz in VUES: vue(nom, sol, trait, *CAMERA, ouv, hz, W, HT, NUIT, 82)
    for nom, W, HT, ouv, hz in SANS_TRAIT: vue(nom, sol, None, *CAMERA, ouv, hz, W, HT, NUIT, 80)
