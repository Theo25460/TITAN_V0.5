"""Un cairn de sentier, monté comme on le fait : un petit cône complet, puis des manteaux de pierres plates posés en couronnes, de bas en haut. À tout
moment il est plein, rond, et environ aussi large que haut : aucune colonne, aucun tas à l'écart. Le premier petit cône est bas, l'œil passe au-dessus :
toutes ses pierres se comptent. Ensuite, seules celles de la face se comptent ; le dos, qu'on ne voit pas, se remplit tout seul (« dos »). Une pierre
posée se voit donc toujours. La face regarde vers -y ; le pied touche le sol (« pied »). Mesures en mètres."""
import json
import sys

import numpy as np


def formes(k=18, graine=5):
    r = np.random.default_rng(graine)
    out = []
    for i in range(k):
        t = i / (k - 1)                                      # des grandes, puis des petites
        l = (.50 - .17 * t) * r.uniform(.93, 1.07)
        out.append(dict(l=float(l), p=float(l * r.uniform(.62, .80)), h=float((.150 - .040 * t) * r.uniform(.85, 1.15)), g=int(r.integers(1, 9999))))
    return out


# Le rayon du pied et la pente (hauteur / rayon), manteau après manteau : fins, pour que le cône reste un cône. Le premier est bas et large, ses
# pierres se voient toutes ; à la fin, le cairn est environ aussi haut que large.
MANTEAUX = ((.64, 1.14), (.705, 1.52), (.77, 1.86), (.835, 2.14), (.90, 2.30))


def rangs(H=2.6):
    """La hauteur de chaque couronne, la même pour tous les manteaux : de grosses pierres en bas, de fines en haut."""
    z, out = 0.0, []
    while z < H:
        h = .148 - .030 * min(1, z / 1.6)
        out.append((z, h)); z += h * .87
    return out


def empiler(total=138, graine=3):
    r = np.random.default_rng(graine)
    F, L, faces = formes(), [], 0
    ecart = lambda a: abs((a + np.pi / 2 + np.pi) % (2 * np.pi) - np.pi)          # l'angle à la face
    for tour, (R, pente) in enumerate(MANTEAUX):
        H, tous = R * pente, rangs()
        for c, (z, hc) in enumerate(tous):
            bord = R * max(0, 1 - z / H) ** .82
            sommet = R * max(0, 1 - tous[c + 1][0] / H) ** .82 < .215          # au-dessus, il n'y aurait plus la place d'une couronne
            lot, t = [], 0.0
            while t < 2 * np.pi:
                k = int(np.clip(r.normal(3 + 9 * min(1, z / 1.5), 3.2), 0, len(F) - 1))
                f = F[k]
                ech = float(np.clip(hc / f['h'], .80, 1.22)) * r.uniform(.97, 1.03)
                large, prof = f['l'] * ech, f['p'] * ech
                if sommet:                                   # une dalle ferme le cône, posée au milieu
                    lot = [(-np.pi / 2, k, ech, prof, 0.0)]
                    break
                rho = max(bord - prof / 2, .11)
                da = 2 * np.arcsin(min(.95, large * .46 / (rho + prof * .22)))
                lot.append((t + da / 2, k, ech, prof, rho)); t += da
            serre, phase = (2 * np.pi / t if not sommet else 1), r.uniform(0, 2 * np.pi) if not sommet else 0
            lot = sorted(((a * serre + phase, *q) for a, *q in lot), key=lambda q: ecart(q[0]))
            debut, face = len(L), 0
            for a, k, ech, prof, rho in lot:
                f = F[k]
                a += r.normal(0, .02)
                rho = max(0, rho + r.normal(0, .013) + (.030 if not sommet and r.random() < .14 else 0))      # quelques pierres dépassent un peu
                x, y = rho * np.cos(a) + r.normal(0, .010), rho * np.sin(a) + r.normal(0, .010)
                penche = -.035 + r.normal(0, .028)           # le dessus rentre un peu vers le cœur
                dos = bool(tour) and ecart(a) > np.radians(96)
                face += ecart(a) <= np.radians(80)
                L.append(dict(x=round(float(x), 4), y=round(float(y), 4), z=round(float(z + (hc - f['h'] * ech) / 2 + .017 * np.sin(2 * a + tour + c) + r.normal(0, .004)), 4),
                              a=round(float(a + np.pi / 2 + r.normal(0, .075)) if not sommet else float(r.uniform(-.4, .4)), 4),
                              gx=round(float(penche * np.cos(a)), 4), gy=round(float(penche * np.sin(a)), 4), f=k, e=round(ech, 4), dos=dos, pied=c == 0))
                faces += not dos
                if faces >= total:
                    return F, L, max(p['z'] for p in L)
            # Le premier cône n'a pas encore de cœur : une dalle le ferme, dès que sa face est posée. Sans elle, on dirait un foyer.
            if tour == 0 and not sommet:
                k = int(r.integers(0, 4)); ech = float(np.clip(hc / F[k]['h'], .80, 1.22)) * 1.15
                L.insert(debut + face, dict(x=round(float(r.normal(0, .02)), 4), y=round(float(r.normal(.02, .02)), 4), z=round(float(z + (hc - F[k]['h'] * ech) / 2 - .012), 4), a=round(float(r.uniform(-.5, .5)), 4), gx=0.0, gy=0.0, f=k, e=round(ech, 4), dos=False, pied=c == 0))
                faces += 1
            if sommet:
                break
    return F, L, max(p['z'] for p in L)


def silhouette(F, L, n, taille=360, trait=False):
    """Vue de face, noir sur blanc : ce que l'œil reconnaît avant de lire."""
    from PIL import Image, ImageDraw
    im = Image.new('L', (taille * 2,) * 2, 255)
    d = ImageDraw.Draw(im)
    vus, face = [], 0
    for p in L:
        if not p['dos']:
            face += 1
            if face > n:
                break
        vus.append(p)
    ech = taille * 2 / 2.75
    for p in sorted(vus, key=lambda p: -p['y']):
        f = F[p['f']]
        a, b, h = f['l'] * p['e'] / 2, f['p'] * p['e'] / 2, f['h'] * p['e']
        u, v = np.meshgrid(np.linspace(0, 2 * np.pi, 28), np.linspace(-np.pi / 2, np.pi / 2, 9))
        s = lambda x, e: np.sign(x) * np.abs(x) ** e
        X, Y, Z = a * s(np.cos(u), .5) * np.cos(v) ** .25, b * s(np.sin(u), .5) * np.cos(v) ** .25, h / 2 * np.sin(v)
        c, q = np.cos(p['a']), np.sin(p['a'])
        x, y = X * c - Y * q, X * q + Y * c
        z = Z + h / 2 + p['z'] + p['gx'] * x + p['gy'] * y
        x, y = x + p['x'], y + p['y']
        k = 5.6 / (y + 5.6)
        px, py = taille + x * k * ech, taille * 1.80 - ((z - 1.30) * k + 1.30) * ech
        P = np.c_[px.ravel(), py.ravel()]
        from scipy.spatial import ConvexHull
        d.polygon([tuple(w) for w in P[ConvexHull(P).vertices]], fill=0 if not trait else 215, outline=0)
    return im.resize((taille, taille))


if __name__ == '__main__':
    from PIL import Image, ImageDraw
    g = int(sys.argv[2]) if len(sys.argv) > 2 else 3
    F, L, h = empiler(graine=g)
    json.dump(dict(formes=F, pierres=L), open(sys.argv[1] + '.json', 'w'))
    ns = (7, 20, 38, 60, 80, 138)
    pl = Image.new('L', (360 * 6, 720), 255)
    for i, n in enumerate(ns):
        pl.paste(silhouette(F, L, n), (360 * i, 0)); pl.paste(silhouette(F, L, n, trait=True), (360 * i, 360))
        ImageDraw.Draw(pl).text((360 * i + 12, 10), str(n), fill=0)
    pl.save(sys.argv[1] + '.png')
    print(len(L), 'pierres dont', sum(p['dos'] for p in L), 'au dos, hauteur', round(h, 2))
