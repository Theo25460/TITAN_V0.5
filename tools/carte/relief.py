"""N3 : relief ombré et courbes de niveau, tirés de Copernicus GLO-30 (30 m).

    python -I tools/carte/relief.py --zone zone.geojson --sortie dossier --version 202612261400 [--taches 4]

Lancé par tools/carte/carte.mjs. Écrit deux fichiers : relief-….pmtiles (altitudes « terrarium », WebP sans perte, 512 px, zooms 8 à 11) et courbes-….pmtiles (couche
« courbes », zoom 11 tous les 100 m, zoom 12 tous les 20 m ; au-delà, la carte agrandit le zoom 12).
Le calcul se fait par pavé de zoom 8 (environ 110 km) : une seule grille par pavé, donc des courbes qui se rejoignent d'une tuile à l'autre.
GLO-30 est un modèle de SURFACE : la cime des arbres et les toits comptent. Un léger flou retire le bruit, pas ce biais.
"""
import argparse, gzip, io, math, os, time, urllib.request
from concurrent.futures import ProcessPoolExecutor, as_completed

import mapbox_vector_tile
import numpy as np
import rasterio
import shapely
from contourpy import contour_generator
from PIL import Image
from pmtiles.tile import Compression, TileType, zxy_to_tileid
from pmtiles.writer import Writer
from rasterio.transform import from_origin
from rasterio.warp import Resampling, reproject
from rasterio.windows import Window

SOURCE = "https://copernicus-dem-30m.s3.amazonaws.com"
CREDIT = ("Relief : produit à partir de Copernicus WorldDEM-30 © DLR e.V. 2010-2014 et © Airbus Defence and Space GmbH 2014-2018, "
          "fourni dans le cadre de COPERNICUS par l’Union européenne et l’ESA ; tous droits réservés")
PAVE, FIN, PX, MARGE = 8, 11, 512, 64
MONDE = 2 * math.pi * 6378137.0
SECONDE = 1 / 3600


def lon(x, z): return x / 2 ** z * 360 - 180
def lat(y, z): return math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * y / 2 ** z))))
def boite(z, x, y): return shapely.box(lon(x, z), lat(y + 1, z), lon(x + 1, z), lat(y, z))


def tuiles(zone, z):
    """Les tuiles d'un zoom qui touchent la zone."""
    shapely.prepare(zone)
    for morceau in getattr(zone, "geoms", [zone]):
        o, s, e, n = morceau.bounds
        colonne = lambda v: int((v + 180) / 360 * 2 ** z)
        ligne = lambda v: int((1 - math.asinh(math.tan(math.radians(v))) / math.pi) / 2 * 2 ** z)
        for x in range(colonne(o), colonne(e) + 1):
            for y in range(ligne(n), ligne(s) + 1):
                if morceau.intersects(boite(z, x, y)):
                    yield x, y


def nom(la, lo):
    return f"Copernicus_DSM_COG_10_{'N' if la >= 0 else 'S'}{abs(la):02d}_00_{'E' if lo >= 0 else 'W'}{abs(lo):03d}_00_DEM"


def lire(url, essais=4):
    for n in range(essais):
        try:
            return rasterio.open(url)
        except rasterio.errors.RasterioIOError:
            if n == essais - 1: raise
            time.sleep(2 ** n)


def altitudes(ouest, sud, est, nord, existe):
    """La grille géographique au pas d'une seconde d'arc. La mer n'a pas de feuille : elle vaut 0. Une feuille annoncée mais illisible arrête tout."""
    i0, i1, j0, j1 = math.floor(ouest * 3600), math.ceil(est * 3600), math.floor(sud * 3600), math.ceil(nord * 3600)
    grille = np.zeros((j1 - j0 + 1, i1 - i0 + 1), np.float32)
    for la in range(math.floor(j0 / 3600), math.floor(j1 / 3600) + 1):
        for lo in range(math.floor(i0 / 3600), math.floor(i1 / 3600) + 1):
            if nom(la, lo) not in existe: continue
            with lire(f"{SOURCE}/{nom(la, lo)}/{nom(la, lo)}.tif") as f:
                pas = round(f.transform.a * 3600, 6)   # 1 seconde sous 50° de latitude, 1,5 au-dessus
                # Le centre du premier pixel est au coin nord-ouest de la feuille ; ses lignes vont de la+1 à la + 1 seconde.
                lignes = range(max(j0, la * 3600 + 1), min(j1, (la + 1) * 3600) + 1)
                colonnes = np.arange(max(i0, lo * 3600), min(i1, (lo + 1) * 3600 - 1) + 1)
                if not len(lignes) or not len(colonnes): continue
                haut = (la + 1) * 3600 - lignes[-1]
                c = (colonnes - lo * 3600) / pas
                g, d = int(c[0]), min(f.width, int(math.ceil(c[-1])) + 2)
                a = f.read(1, window=Window(g, haut, d - g, len(lignes)))
                k = np.minimum(c.astype(int) - g, a.shape[1] - 1); r = np.minimum(k + 1, a.shape[1] - 1); t = (c - np.floor(c)).astype(np.float32)
                grille[j1 - lignes[-1]: j1 - lignes[0] + 1, colonnes[0] - i0: colonnes[-1] - i0 + 1] = a[:, k] * (1 - t) + a[:, r] * t
    return grille, from_origin((i0 - .5) * SECONDE, (j1 + .5) * SECONDE, SECONDE, SECONDE)


def flou(a, sigma):
    r = math.ceil(3 * sigma); n = np.exp(-np.arange(-r, r + 1) ** 2 / (2 * sigma ** 2)); n = (n / n.sum()).astype(np.float32)
    for axe in (0, 1):
        p = np.pad(a, [(r, r) if k == axe else (0, 0) for k in (0, 1)], mode="edge")
        a = sum(n[i] * (p[i: i + a.shape[0], :] if axe == 0 else p[:, i: i + a.shape[1]]) for i in range(2 * r + 1))
    return a


def terrarium(h):
    """Au quart de mètre : assez fin pour un ombrage sans marches, assez rond pour peser peu."""
    q = np.round((h + 32768) * 4).astype(np.uint32)
    image = np.dstack([q >> 10, (q >> 2) & 255, (q & 3) << 6]).astype(np.uint8)
    sortie = io.BytesIO(); Image.fromarray(image, "RGB").save(sortie, "WEBP", lossless=True, quality=60, method=4)
    return sortie.getvalue()


def courbes(h, x0, y0, cote, pas):
    """Une tuile vectorielle : une ligne par altitude, `m` pour les courbes maîtresses."""
    bord = 8
    a = h[y0 - bord: y0 + cote + bord + 1, x0 - bord: x0 + cote + bord + 1]
    bas, haut = math.floor(a.min() / pas) + 1, math.ceil(a.max() / pas) - 1
    if haut < bas or a.max() <= 0: return None
    u = 4096 / cote; generateur = contour_generator(z=a); couches = []
    for n in range(max(1, bas) if a.min() >= -5 else bas, haut + 1):
        # Le demi-pixel : une valeur est au centre de son pixel. Le minuscule écart évite les plateaux posés pile sur l'altitude (lacs).
        lignes = [shapely.LineString((l - bord + .5) * u) for l in generateur.lines(n * pas + .01) if len(l) > 1]
        lignes = [l for l in lignes if not (l.is_ring and l.length < 90)]
        if not lignes: continue
        formes = shapely.clip_by_rect(shapely.simplify(np.array(lignes), 3), -64, -64, 4160, 4160)
        formes = [f for f in formes if not f.is_empty]
        if not formes: continue
        traits = [t for f in formes for t in getattr(f, "geoms", [f])]
        couches.append({"geometry": shapely.MultiLineString(traits), "properties": {"alt": n * pas, "m": 1} if n * pas % 100 == 0 else {"alt": n * pas}})
    return gzip.compress(mapbox_vector_tile.encode({"name": "courbes", "features": couches}, default_options={"y_coord_down": True}), mtime=0) if couches else None


def pave(x, y, zone, existe):
    n = 2 ** (FIN - PAVE); taille = n * PX; m = MONDE / 2 ** PAVE / taille
    d = MARGE / taille
    grille, origine = altitudes(lon(x - d, PAVE) - .01, lat(y + 1 + d, PAVE) - .01, lon(x + 1 + d, PAVE) + .01, lat(y - d, PAVE) + .01, existe)
    h = np.zeros((taille + 2 * MARGE,) * 2, np.float32)
    reproject(grille, h, src_transform=origine, src_crs="EPSG:4326", dst_crs="EPSG:3857", resampling=Resampling.bilinear,
              dst_transform=from_origin(-MONDE / 2 + (x - d) * MONDE / 2 ** PAVE, MONDE / 2 - (y - d) * MONDE / 2 ** PAVE, m, m))
    zone = shapely.from_geojson(zone); relief, traits = [], []
    a = flou(h, .8)[MARGE:-MARGE, MARGE:-MARGE]
    for z in range(FIN, PAVE - 1, -1):
        k = 2 ** (z - PAVE)
        for i in range(k):
            for j in range(k):
                if zone.intersects(boite(z, x * k + i, y * k + j)):
                    relief.append((zxy_to_tileid(z, x * k + i, y * k + j), terrarium(a[j * PX:(j + 1) * PX, i * PX:(i + 1) * PX])))
        a = (a[::2, ::2] + a[1::2, ::2] + a[::2, 1::2] + a[1::2, 1::2]) / 4
    lisse = flou(h, 2)
    for z, cote, pas in ((11, PX, 100), (12, PX // 2, 20)):
        k = 2 ** (z - PAVE)
        for i in range(k):
            for j in range(k):
                if not zone.intersects(boite(z, x * k + i, y * k + j)): continue
                t = courbes(lisse, MARGE + i * cote, MARGE + j * cote, cote, pas)
                if t: traits.append((zxy_to_tileid(z, x * k + i, y * k + j), t))
    return relief, traits


class Archive:
    """Les tuiles arrivent dans le désordre : elles attendent dans un fichier, puis sont écrites dans l'ordre du format."""
    def __init__(self, chemin): self.chemin, self.index, self.attente = chemin, [], open(chemin + ".tmp", "wb+")
    def ajouter(self, tuiles):
        for t, donnees in tuiles: self.index.append((t, self.attente.tell(), len(donnees))); self.attente.write(donnees)
    def fermer(self, genre, compression, zooms, bornes, meta):
        if not self.index: raise SystemExit(f"{self.chemin} : aucune tuile, la zone est-elle en mer ?")
        with open(self.chemin, "wb") as f:
            w = Writer(f)
            for t, debut, taille in sorted(self.index): self.attente.seek(debut); w.write_tile(t, self.attente.read(taille))
            o, s, e, n = (round(v * 1e7) for v in bornes)
            w.finalize({"tile_type": genre, "tile_compression": compression, "min_zoom": zooms[0], "max_zoom": zooms[1], "min_lon_e7": o, "min_lat_e7": s,
                        "max_lon_e7": e, "max_lat_e7": n, "center_zoom": zooms[0], "center_lon_e7": (o + e) // 2, "center_lat_e7": (s + n) // 2}, {**meta, "attribution": CREDIT})
        self.attente.close(); os.remove(self.chemin + ".tmp")
        print(f"{os.path.basename(self.chemin)} : {len(self.index)} tuiles, {os.path.getsize(self.chemin) / 1e6:.1f} Mo", flush=True)


def main():
    p = argparse.ArgumentParser(); p.add_argument("--zone", required=True); p.add_argument("--sortie", required=True); p.add_argument("--version", default="0"); p.add_argument("--taches", type=int, default=os.cpu_count())
    o = p.parse_args(); os.makedirs(o.sortie, exist_ok=True)
    os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR", CPL_VSIL_CURL_ALLOWED_EXTENSIONS=".tif", GDAL_HTTP_MAX_RETRY="5", GDAL_HTTP_RETRY_DELAY="2", VSI_CACHE="TRUE")
    zone = shapely.from_geojson(open(o.zone, encoding="utf-8").read())
    with urllib.request.urlopen(f"{SOURCE}/tileList.txt", timeout=60) as r: existe = frozenset(r.read().decode().split())
    paves = sorted(set(tuiles(zone, PAVE))); debut = time.time()
    relief, traits = Archive(os.path.join(o.sortie, f"relief-{o.version}.pmtiles")), Archive(os.path.join(o.sortie, f"courbes-{o.version}.pmtiles"))
    with ProcessPoolExecutor(o.taches) as equipe:
        travaux = {equipe.submit(pave, x, y, shapely.to_geojson(zone), existe): (x, y) for x, y in paves}
        for n, t in enumerate(as_completed(travaux), 1):
            r, c = t.result(); relief.ajouter(r); traits.ajouter(c)
            print(f"pavé {n}/{len(paves)} · {time.time() - debut:.0f} s", flush=True)
    relief.fermer(TileType.WEBP, Compression.NONE, (PAVE, FIN), zone.bounds, {"name": "TITAN relief", "encoding": "terrarium"})
    traits.fermer(TileType.MVT, Compression.GZIP, (11, 12), zone.bounds, {"name": "TITAN courbes", "vector_layers": [{"id": "courbes", "minzoom": 11, "maxzoom": 12, "fields": {"alt": "Number", "m": "Number"}}]})


if __name__ == "__main__":
    main()
