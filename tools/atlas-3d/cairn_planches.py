"""Des rendus de cairn.py aux images que l'on sert : pour chaque lumière, un lieu vide et quatorze planches, plus la place de chaque morceau.
Une planche porte le cairn déjà monté (0, 10, 20… pierres) et les neuf pierres suivantes, chacune découpée par différence avec un bord doux.
Écrit assets/atlas/cairn/*.webp et js/core/cairn-calques.js ; recopier ensuite dans l'application (mobile/scripts/sync-web-core.mjs et sync-atlas-images.mjs).
Usage : cairn_planches.py [lumière,…]"""
import io, json, os, sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, binary_dilation, label
RACINE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
TRAVAIL = os.path.join(os.environ.get('ATLAS_TRAVAIL', 'travail'), 'cairn')
L, H, MAX, PAS = 780, 980, 138, 10
Q_FOND, Q_PLANCHE, Q_ALPHA, VIDE = 76, 62, 50, 4

def finir(a, bloom=.40, seuil=.74, contraste=.34, vif=1.14):
    """La même finition que hameau.py, sur un tableau."""
    a = a / 255
    a = a + contraste * a * (1 - a) * (2 * a - .82)
    g = a @ np.array([.30, .59, .11], np.float32)
    a = np.clip(g[..., None] + (a - g[..., None]) * vif, 0, 1)
    k = a.shape[0] / 1350
    s = np.clip((a.max(2, keepdims=True) - seuil) / (1 - seuil), 0, 1) * a * np.clip((a[..., :1] - a[..., 2:]) * 3, 0, 1)
    g = sum(gaussian_filter(s, (9 * k * q, 9 * k * q, 0)) * p for q, p in ((1, .5), (3, .32), (8, .26)))
    return np.clip(1 - (1 - a) * (1 - np.clip(g * bloom, 0, 1)), 0, 1) * 255

def lire(amb, n):
    p = os.path.join(TRAVAIL, f'{amb}-{n}.png')
    return np.asarray(Image.open(p).convert('RGB')).astype(np.float32) if os.path.exists(p) else None

def masque(a, b, seuil=7.0, petit=40):
    """Ce qui a changé entre deux images, au bord adouci : 0 hors du morceau, 1 dedans."""
    net = gaussian_filter(np.abs(b - a).max(2), .8) > seuil
    t, n = label(net, structure=np.ones((3, 3)))
    if n:
        net &= np.isin(t, 1 + np.where(np.bincount(t.ravel(), minlength=n + 1)[1:] >= petit)[0])
    return np.clip(gaussian_filter(binary_dilation(net, iterations=2).astype(np.float32), 1.2) * 1.5 - .25, 0, 1)

def bords(al, x0, y0, x1, y1, fondu=12, loin=64):
    """Une ombre plus longue que la zone calculée s'éteint au bord : jamais un trait droit sur le sol. Elle part toujours vers la gauche."""
    gauche = loin if al[:, :3].max() > .5 else fondu
    rampe = lambda n, a, b: np.minimum((np.arange(n) + .5) / a if a else 1, (np.arange(n)[::-1] + .5) / b if b else 1).clip(0, 1)
    doux = lambda t: t * t * (3 - 2 * t)
    return doux(np.minimum.outer(rampe(y1 - y0, fondu * (y0 > 0), fondu * (y1 < H)), rampe(x1 - x0, gauche * (x0 > 0), fondu * (x1 < L)))).astype(np.float32)

def decouper(image, al):
    ys, xs = np.where(al > .02)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    c = np.dstack([image, al * 255])[y0:y1, x0:x1].copy()
    c[c[..., 3] < 2] = 0
    return (int(x0), int(y0)), (c + .5).clip(0, 255).astype(np.uint8)

def ranger(morceaux):
    """[(pierre, (x, y), image)] : la planche, et [pierre, x, y, l, h, dx, dy] de chacun. Le plus grand d'abord, le reste en étagères."""
    ordre = sorted(range(len(morceaux)), key=lambda i: -morceaux[i][2].shape[0])
    large = max(max(m[2].shape[1] for m in morceaux), 420)
    x = y = haut = 0; places = {}
    for i in ordre:
        h, l = morceaux[i][2].shape[:2]
        if x and x + l > large:
            x, y, haut = 0, y + haut + VIDE, 0
        places[i] = (x, y); x += l + VIDE; haut = max(haut, h)
    toile = np.zeros((y + haut, max(places[i][0] + morceaux[i][2].shape[1] for i in places), 4), np.uint8)
    sortie = []
    for i, (n, (px, py), im) in enumerate(morceaux):
        dx, dy = places[i]; h, l = im.shape[:2]
        toile[dy:dy + h, dx:dx + l] = im
        sortie.append([n, px, py, l, h, dx, dy])
    return toile, sortie

def webp(im, p, q):
    f = io.BytesIO(); im.save(f, 'WEBP', quality=q, method=6, alpha_quality=Q_ALPHA)
    open(p, 'wb').write(f.getvalue())
    return len(f.getvalue())

def lumiere(amb, dossier):
    """Les fichiers d'une lumière, et la liste de ses planches."""
    boites = json.load(open(os.path.join(TRAVAIL, f'{amb}.json')))
    vide = lire(amb, 0)
    bande = lire(amb, '0b')                                       # le lieu vide calculé comme les dizaines : même grain, donc rien d'autre que le cairn ne change
    if bande is not None:
        y0, y1 = boites['0b'][1], boites['0b'][3]
        t = np.clip(np.minimum(np.arange(y1 - y0), np.arange(y1 - y0)[::-1]) / 12, 0, 1)[:, None, None]
        vide[y0:y1] += (bande - vide[y0:y1]) * t
    fond = finir(vide)
    total = webp(Image.fromarray((fond + .5).astype(np.uint8)), os.path.join(dossier, f'{amb}-fond.webp'), Q_FOND)
    planches, faibles, ecarts, pire = [], [], [], 0
    for k in range(MAX // PAS + 1):
        etat = vide.copy()
        if k:
            z = lire(amb, k * PAS)
            if z is None: break
            x0, y0, x1, y1 = boites[str(k * PAS)]
            etat[y0:y1, x0:x1] = z
        morceaux = []
        if k:
            f = finir(etat); al = masque(fond, f, 5.0, 120); y0, y1 = boites[str(k * PAS)][1::2]
            al[:y0 + 14] = al[y1 - 14:] = 0
            morceaux.append((k * PAS, *decouper(f, al)))
        for n in range(k * PAS + 1, min((k + 1) * PAS, MAX + 1)):
            z = lire(amb, n)
            if z is None: continue
            x0, y0, x1, y1 = boites[str(n)]
            avant = etat[y0:y1, x0:x1]; al = masque(avant, z)
            if al.max() < .5: al = masque(avant, z, 2.5, 12); faibles.append(n)
            al = al * bords(al, x0, y0, x1, y1)
            if al.max() < .5: al[...] = 0; al[al.shape[0] // 2 - 3:al.shape[0] // 2 + 3, al.shape[1] // 2 - 3:al.shape[1] // 2 + 3] = .1
            etat[y0:y1, x0:x1] = avant + (z - avant) * al[..., None]
            plein = np.zeros((H, L), np.float32); plein[y0:y1, x0:x1] = al
            morceaux.append((n, *decouper(finir(etat), plein)))
        z = lire(amb, (k + 1) * PAS) if k < MAX // PAS else None
        if z is not None and len(morceaux) == 9 + bool(k):          # la dixième pierre posée d'un coup : l'image ne doit pas sauter ailleurs
            x0, y0, x1, y1 = boites[str((k + 1) * PAS)]
            d = np.abs(etat[y0:y1, x0:x1] - z).max(2); ecarts.append(round(float((gaussian_filter(d, 2) > 14).mean() * 100), 1))
        if not morceaux:
            planches.append([1, 1]); continue
        toile, places = ranger(morceaux)
        p = webp(Image.fromarray(toile, 'RGBA'), os.path.join(dossier, f'{amb}-{k}.webp'), Q_PLANCHE); total += p; pire = max(pire, p)
        planches.append([toile.shape[1], toile.shape[0], *places])
    print(amb, len(planches), 'planches,', round(total / 1024), 'Ko, la plus lourde', round(pire / 1024), 'Ko ; pierres peu visibles', faibles, '; saut à la dizaine, % de la zone', ecarts, flush=True)
    return planches

MODELE = """/* Fichier produit par tools/atlas-3d/cairn_planches.py avec les images de assets/atlas/cairn. Ne pas le modifier à la main.
   Une planche : sa largeur, sa hauteur, puis ses morceaux [pierre, x, y, largeur, hauteur, place dans la planche en x, en y]. */
(function (root) {
  "use strict";
  const api = {
    largeur: 780, hauteur: 980, max: 138,
%s
  };
  root.TitanCairnCalques = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window === "undefined" ? globalThis : window);
"""

if __name__ == '__main__':
    dossier = os.path.join(RACINE, 'assets', 'atlas', 'cairn')
    os.makedirs(dossier, exist_ok=True)
    tout = {a: lumiere(a, dossier) for a in (sys.argv[1].split(',') if len(sys.argv) > 1 else ('jour', 'soir', 'hiver'))}
    lignes = [f'    {a}: [\n' + ',\n'.join('      ' + json.dumps(p, separators=(', ', ': ')) for p in l) + ',\n    ],' for a, l in tout.items()]
    open(os.path.join(RACINE, 'js', 'core', 'cairn-calques.js'), 'w').write(MODELE % '\n'.join(lignes))
