"""Outils communs des matières : bruit périodique, amas de maillages, rendu orthographique, occlusion, écriture.

Tout est calculé ici : aucune image extérieure. Lancer avec /opt/bvenv/bin/python.
"""
import json
import os
import sys
import tempfile
import time

import cv2
import numpy as np
from scipy.spatial import cKDTree

ICI = os.path.dirname(os.path.abspath(__file__))
SORTIE = os.path.join(ICI, "matieres")
TEMP = os.environ.get("MATIERES_TEMP", tempfile.gettempdir())
cv2.setNumThreads(2)
F = np.float32
T0 = time.time()


def dire(*a):
    print(f"[{time.time() - T0:6.1f}s]", *a, flush=True)


# ---------------------------------------------------------------- bruit périodique
def spectre(n, lo, hi, pente=1.8, graine=0, etire=(1.0, 1.0)):
    """Bruit gaussien périodique, bande lo..hi (cycles par tuile), amplitude en f^-pente, écart type 1.
    etire=(ex, ey) : >1 allonge les formes le long de l'axe."""
    r = np.random.default_rng(graine)
    fy = np.fft.fftfreq(n, 1 / n)[:, None] * etire[1]
    fx = np.fft.rfftfreq(n, 1 / n)[None, :] * etire[0]
    f = np.sqrt(fx * fx + fy * fy)
    f[0, 0] = 1
    a = f ** -pente
    a *= 1 / (1 + (lo / f) ** 6) * np.exp(-((f / hi) ** 4))
    a[0, 0] = 0
    s = np.fft.rfft2(r.standard_normal((n, n)).astype(F))
    g = np.fft.irfft2(s * a, s=(n, n)).astype(F)
    return g / g.std()


def cellules(n, nb, graine=0, etire=(1.0, 1.0), k=2, wx=None, wy=None, jitter=None):
    """Cellules périodiques : distances aux k plus proches germes (en fraction de tuile) et numéro."""
    r = np.random.default_rng(graine)
    if jitter is None:
        p = r.random((nb, 2))
    else:
        c = int(round(np.sqrt(nb)))
        gx, gy = np.meshgrid(np.arange(c), np.arange(c))
        p = (np.stack([gx.ravel(), gy.ravel()], 1) + 0.5 + jitter * (r.random((c * c, 2)) - 0.5)) / c % 1
    boite = np.array([1 / etire[0], 1 / etire[1]])
    arbre = cKDTree(np.minimum(p * boite, boite * (1 - 1e-9)), boxsize=boite)
    y, x = np.mgrid[0:n, 0:n].astype(F) / n
    if wx is not None:
        x = (x + wx) % 1
    if wy is not None:
        y = (y + wy) % 1
    q = np.stack([x.ravel() * boite[0], y.ravel() * boite[1]], 1)
    q = np.minimum(q % boite, boite * (1 - 1e-9))
    d, i = arbre.query(q, k=k, workers=2)
    if k == 1:
        return d.reshape(n, n).astype(F), i.reshape(n, n), p
    return [d[:, j].reshape(n, n).astype(F) for j in range(k)], i[:, 0].reshape(n, n), p


def doux(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def melange(a, b, t):
    t = np.asarray(t)
    if t.ndim == 2:
        t = t[..., None]
    return a * (1 - t) + b * t


def flou(h, s):
    k = int(s * 3) | 1
    p = min(k, h.shape[0] - 1)
    e = np.pad(h, ((p, p), (p, p)) + ((0, 0),) * (h.ndim - 2), mode="wrap")
    return cv2.GaussianBlur(e, (0, 0), s)[p:-p, p:-p]


def reduire(a, n):
    k = a.shape[0] // n
    return a if k == 1 else cv2.resize(a, (n, n), interpolation=cv2.INTER_AREA)


# ---------------------------------------------------------------- relief -> normale, occlusion
# Convention d'image : ligne 0 = haut de la tuile. h en pixels.
def normales(h):
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / 2
    gy = (np.roll(h, 1, 0) - np.roll(h, -1, 0)) / 2  # dérivée vers le haut
    nz = 1 / np.sqrt(1 + gx * gx + gy * gy)
    return np.stack([-gx * nz, -gy * nz, nz], -1).astype(F)


def occlusion(h, portee=48, dirs=12):
    pas = [1, 2, 3, 4, 6, 8, 11, 15, 20, 27, 36, 48, 64]
    pas = [p for p in pas if p <= portee]
    s = np.zeros_like(h)
    for d in range(dirs):
        a = 2 * np.pi * (d + 0.5) / dirs
        t = np.zeros_like(h)
        for p in pas:
            dx, dy = int(round(np.cos(a) * p)), int(round(np.sin(a) * p))
            L = np.hypot(dx, dy)
            np.maximum(t, (np.roll(h, (dy, dx), (0, 1)) - h) / L, out=t)
        s += 1 / (1 + t * t)
    return s / dirs


# ---------------------------------------------------------------- écriture
def srgb(l):
    l = np.clip(l, 0, 1)
    return np.where(l <= 0.0031308, l * 12.92, 1.055 * l ** (1 / 2.4) - 0.055)


def lin(s):
    return np.where(s <= 0.04045, s / 12.92, ((s + 0.055) / 1.055) ** 2.4)


def ecrire_png(chemin, rgb):
    a = np.clip(rgb * 255 + 0.5, 0, 255).astype(np.uint8)
    code = cv2.COLOR_RGBA2BGRA if a.shape[2] == 4 else cv2.COLOR_RGB2BGR
    cv2.imwrite(chemin, cv2.cvtColor(a, code), [cv2.IMWRITE_PNG_COMPRESSION, 9])


def finir(nom, alb, nor, h_m, taille, ao=None, force=0.6, portee=48, borne=(0.035, 0.36)):
    """alb linéaire (n,n,3) sans lumière, nor (n,n,3), h_m hauteur en mètres."""
    n = alb.shape[0]
    if ao is None:
        ao = occlusion(h_m * n / taille, portee)
    c = np.clip(alb, borne[0] * 0.6, borne[1]) * (1 - force * (1 - ao))[..., None]
    bas, haut = np.percentile(h_m, 0.05), np.percentile(h_m, 99.95)
    hh = np.clip((h_m - bas) / (haut - bas), 0, 1)
    nn = nor / np.linalg.norm(nor, axis=-1, keepdims=True)
    ecrire_png(f"{SORTIE}/{nom}-couleur.png", srgb(c))
    ecrire_png(f"{SORTIE}/{nom}-relief.png", np.stack([nn[..., 0] * 0.5 + 0.5, nn[..., 1] * 0.5 + 0.5, hh], -1))
    fiche = f"{SORTIE}/matieres.json"
    j = json.load(open(fiche)) if os.path.exists(fiche) else {}
    j[nom] = {"tailleMetres": taille, "reliefMetres": round(float(haut - bas), 4),
              "albedoMoyen": [round(float(v), 3) for v in c.mean((0, 1))]}
    json.dump(j, open(fiche, "w"), indent=1, ensure_ascii=False, sort_keys=True)
    dire(nom, "albédo moyen", c.mean((0, 1)).round(3), "min/max", np.percentile(c, [1, 99]).round(3),
         "relief m", round(float(haut - bas), 4), "ao", ao.mean().round(3))
    return c, nn, hh


def apercu(nom, rep=2, sortie=None, taille_px=1024, feu=True):
    """Assemblage rep x rep éclairé par un feu rasant, pour juger à l'oeil (jamais livré)."""
    c = cv2.cvtColor(cv2.imread(f"{SORTIE}/{nom}-couleur.png"), cv2.COLOR_BGR2RGB).astype(F) / 255
    r = cv2.cvtColor(cv2.imread(f"{SORTIE}/{nom}-relief.png"), cv2.COLOR_BGR2RGB).astype(F) / 255
    c, r = np.tile(lin(c), (rep, rep, 1)).astype(F), np.tile(r, (rep, rep, 1))
    if feu:
        nx, ny = r[..., 0] * 2 - 1, r[..., 1] * 2 - 1
        nz = np.sqrt(np.clip(1 - nx * nx - ny * ny, 0, 1))
        H, W = nx.shape
        y, x = np.mgrid[0:H, 0:W].astype(F)
        lx, ly, lz = (0.22 * W - x), (y - 0.75 * H), 0.30 * W
        d = np.sqrt(lx * lx + ly * ly + lz * lz)
        nl = np.clip((nx * lx + ny * ly + nz * lz) / d, 0, 1)
        i = 4.2 * nl / (1 + (d / (0.45 * W)) ** 2)
        ciel = 0.35 * (0.5 + 0.5 * ny)
        img = c * (i[..., None] * np.array([1.0, 0.62, 0.32]) + ciel[..., None] * np.array([0.45, 0.6, 0.9]))
        img = img * 1.6
        img = img / (1 + img * 0.6)
    else:
        img = c
    img = cv2.resize(srgb(img).astype(F), (taille_px, taille_px), interpolation=cv2.INTER_AREA)
    s = sortie or f"{TEMP}/apercu-{nom}.png"
    ecrire_png(s, img)
    return s


# ---------------------------------------------------------------- amas de maillages (numpy) -> Blender
class Amas:
    def __init__(self):
        self.v, self.c, self.q, self.t, self.n = [], [], [], [], 0

    def ajoute(self, v, c, quads=None, tris=None):
        v = np.asarray(v, F).reshape(-1, 3)
        c = np.broadcast_to(np.asarray(c, F), v.shape)
        if quads is not None and len(quads):
            self.q.append(np.asarray(quads, np.int32).reshape(-1, 4) + self.n)
        if tris is not None and len(tris):
            self.t.append(np.asarray(tris, np.int32).reshape(-1, 3) + self.n)
        self.v.append(v)
        self.c.append(c)
        self.n += len(v)

    def lot(self, V, C, quads=None, tris=None):
        """V (m, k, 3) : m copies de même topologie."""
        m, k = V.shape[:2]
        dec = (np.arange(m) * k)[:, None, None]
        q = None if quads is None else (np.asarray(quads)[None] + dec).reshape(-1, 4)
        t = None if tris is None else (np.asarray(tris)[None] + dec).reshape(-1, 3)
        self.ajoute(V.reshape(-1, 3), np.broadcast_to(C, V.shape).reshape(-1, 3), q, t)


def grille_quads(nu, nv, ferme_u=False):
    """Indices d'une grille nu (colonnes) x nv (lignes), sommets rangés ligne par ligne."""
    i = np.arange(nv - 1)[:, None] * nu
    j = np.arange(nu if ferme_u else nu - 1)[None]
    j2 = (j + 1) % nu
    return np.stack([i + j, i + j2, i + nu + j2, i + nu + j], -1).reshape(-1, 4)


def repeter(V, taille, marge=0.0):
    """Copies périodiques en x et y des éléments (m, k, 3) qui dépassent de la tuile 0..taille.
    Renvoie V étendu et les indices d'origine."""
    lo, hi = V[..., :2].min(1) - marge, V[..., :2].max(1) + marge
    vs, ids = [], []
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            m = ((lo[:, 0] + dx * taille < taille) & (hi[:, 0] + dx * taille > 0)
                 & (lo[:, 1] + dy * taille < taille) & (hi[:, 1] + dy * taille > 0))
            k = np.nonzero(m)[0]
            if len(k):
                vs.append(V[k] + np.array([dx * taille, dy * taille, 0], F))
                ids.append(k)
    return np.concatenate(vs), np.concatenate(ids)


def sol(h_m, alb, taille):
    """Grille dense du sol : une maille par pixel, avec bord dupliqué. Rangées d'image -> y vers le haut."""
    n = h_m.shape[0]
    b = 2
    H = np.pad(h_m[::-1], b, mode="wrap")
    A = np.pad(alb[::-1], ((b, b), (b, b), (0, 0)), mode="wrap")
    k = (np.arange(n + 2 * b) - b + 0.5) * taille / n
    x, y = np.meshgrid(k, k)
    return np.stack([x, y, H], -1).reshape(-1, 3).astype(F), A.reshape(-1, 3), grille_quads(n + 2 * b, n + 2 * b)


def echantillon(img, x, y, taille):
    """Valeur (n,n) au point monde (x,y), y vers le haut."""
    n = img.shape[0]
    return img[(n - 1 - np.floor(y / taille * n).astype(int)) % n, np.floor(x / taille * n).astype(int) % n]


def rendre(amas, largeur, hauteur, nx, ny, ech=16, centre=None, axe="z", lisse=True, transparent=False):
    """Rend l'amas en vue orthographique : renvoie albédo (ny,nx,3), alpha, normale (vue), profondeur vers l'oeil (m).
    axe 'z' : vue de dessus, x à droite, y en haut. axe 'y' : vue de face depuis -y, x à droite, z en haut."""
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    V = np.concatenate(amas.v)
    C = np.concatenate(amas.c)
    if axe == "y":
        V = np.stack([V[:, 0], V[:, 2], -V[:, 1]], -1)
    me = bpy.data.meshes.new("amas")
    q = np.concatenate(amas.q) if amas.q else np.zeros((0, 4), np.int32)
    t = np.concatenate(amas.t) if amas.t else np.zeros((0, 3), np.int32)
    me.vertices.add(len(V))
    me.vertices.foreach_set("co", V.astype(F).ravel())
    me.loops.add(q.size + t.size)
    me.loops.foreach_set("vertex_index", np.concatenate([q.ravel(), t.ravel()]).astype(np.int32))
    me.polygons.add(len(q) + len(t))
    dep = np.concatenate([np.arange(len(q)) * 4, q.size + np.arange(len(t)) * 3]).astype(np.int32)
    me.polygons.foreach_set("loop_start", dep)
    me.update(calc_edges=True)
    if lisse:
        me.polygons.foreach_set("use_smooth", np.ones(len(me.polygons), bool))
    at = me.attributes.new("Col", "FLOAT_COLOR", "POINT")
    at.data.foreach_set("color", np.concatenate([C, np.ones((len(C), 1), F)], 1).astype(F).ravel())
    ob = bpy.data.objects.new("amas", me)
    sc.collection.objects.link(ob)
    zmin, zmax = float(V[:, 2].min()), float(V[:, 2].max())
    cam = bpy.data.cameras.new("cam")
    cam.type = "ORTHO"
    cam.ortho_scale = max(largeur, hauteur)
    cam.sensor_fit = "AUTO"
    cam.clip_start, cam.clip_end = 0.01, zmax - zmin + 4
    co = bpy.data.objects.new("cam", cam)
    cx, cy = centre if centre is not None else (largeur / 2, hauteur / 2)
    co.location = (cx, cy, zmax + 1)
    sc.collection.objects.link(co)
    sc.camera = co
    mats = []
    for passe in ("alb", "geo"):
        m = bpy.data.materials.new(passe)
        m.use_nodes = True
        nt = m.node_tree
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        em = nt.nodes.new("ShaderNodeEmission")
        nt.links.new(em.outputs[0], out.inputs[0])
        if passe == "alb":
            a = nt.nodes.new("ShaderNodeAttribute")
            a.attribute_name = "Col"
            nt.links.new(a.outputs["Color"], em.inputs[0])
        else:
            g = nt.nodes.new("ShaderNodeNewGeometry")
            s1 = nt.nodes.new("ShaderNodeSeparateXYZ")
            s2 = nt.nodes.new("ShaderNodeSeparateXYZ")
            cb = nt.nodes.new("ShaderNodeCombineColor")
            nt.links.new(g.outputs["Normal"], s1.inputs[0])
            nt.links.new(g.outputs["Position"], s2.inputs[0])
            for k in range(2):
                ad = nt.nodes.new("ShaderNodeMath")
                ad.operation = "ADD"
                ad.inputs[1].default_value = 2.0
                nt.links.new(s1.outputs[k], ad.inputs[0])
                nt.links.new(ad.outputs[0], cb.inputs[k])
            ad = nt.nodes.new("ShaderNodeMath")
            ad.operation = "SUBTRACT"
            ad.inputs[1].default_value = zmin - 1.0
            nt.links.new(s2.outputs[2], ad.inputs[0])
            nt.links.new(ad.outputs[0], cb.inputs[2])
            nt.links.new(cb.outputs[0], em.inputs[0])
        mats.append(m)
    me.materials.append(mats[0])
    sc.render.engine = "CYCLES"
    cy_ = sc.cycles
    cy_.device = "CPU"
    cy_.samples = ech
    cy_.use_adaptive_sampling = False
    cy_.use_denoising = False
    cy_.max_bounces = 0
    cy_.pixel_filter_type = "BOX"
    cy_.filter_width = 1.0
    sc.render.threads_mode = "FIXED"
    sc.render.threads = 2
    sc.render.resolution_x, sc.render.resolution_y = nx, ny
    sc.render.resolution_percentage = 100
    sc.render.film_transparent = True
    sc.view_settings.view_transform = "Raw"
    sc.render.image_settings.file_format = "OPEN_EXR"
    sc.render.image_settings.color_mode = "RGBA"
    sc.render.image_settings.color_depth = "32"
    res = []
    for m in mats:
        me.materials[0] = m
        f = f"{TEMP}/_rendu_{os.getpid()}_{m.name}.exr"
        sc.render.filepath = f
        bpy.ops.render.render(write_still=True)
        im = bpy.data.images.load(f)
        im.colorspace_settings.name = "Non-Color"
        px = np.empty(nx * ny * 4, F)
        im.pixels.foreach_get(px)
        bpy.data.images.remove(im)
        os.remove(f)
        res.append(px.reshape(ny, nx, 4)[::-1])
    al = res[0][..., 3]
    d = np.maximum(al, 1e-4)[..., None]
    alb = res[0][..., :3] / d
    g = res[1][..., :3] / d
    nor = np.stack([g[..., 0] - 2, g[..., 1] - 2], -1)
    nz = np.sqrt(np.clip(1 - (nor ** 2).sum(-1), 0.01, 1))
    return alb, al, np.concatenate([nor, nz[..., None]], -1), g[..., 2] + zmin - 1.0


# ---------------------------------------------------------------- peaux vivantes, partagées par le mur, la roche et l'écorce
def lichens(alb, rel, permis, moyen, fin, especes, graine=61, craquele=42000):
    """Rosettes de lichen crustacé, craquelées, à bord marqué. especes : (nombre, rayon en fraction de tuile, teinte, seuil, relief mm)."""
    n = rel.shape[0]
    amasl = spectre(n, 2, 8, 1.6, graine)
    w1, w2 = spectre(n, 20, 200, 1.4, graine + 1) * 0.0017, spectre(n, 20, 200, 1.4, graine + 2) * 0.0017
    [a1, a2], _, _ = cellules(n, craquele, graine + 3)
    areole = doux(0.02, 0.32, (a2 - a1) * np.sqrt(craquele))
    for e, (nbp, rayon, teinte, seuil, relief) in enumerate(especes):
        g = graine + 10 + e
        d1, i1, p = cellules(n, nbp, g, k=1, wx=w1, wy=w2)
        rr = np.random.default_rng(g + 500)
        ray = rayon * rr.lognormal(-0.35, 0.45, nbp)
        zone = amasl[(p[:, 1] * n).astype(int) % n, (p[:, 0] * n).astype(int) % n] > seuil
        ray = np.where((rr.random(nbp) < 0.62) & zone, ray, 0)
        q = d1 / np.maximum(ray[i1], 1e-6)
        m = doux(1.0, 0.86, q + 0.13 * moyen) * permis
        anneau = 0.72 + 0.38 * doux(0.45, 0.92, q) + 0.10 * np.cos(q * 26)
        ton = rr.uniform(0.82, 1.12, nbp)[i1]
        m = m * (0.35 + 0.65 * areole) * (0.70 + 0.30 * doux(-1, 0.6, fin))
        alb = melange(alb, np.array(teinte, F) * (anneau * ton * (1 + 0.13 * fin))[..., None], m * 0.86)
        rel = rel + relief * 0.9 * m * (0.6 + 0.4 * areole)
    return alb, rel


def mousse(alb, rel, masque, graine=71, epais=1.0, grain1=30000, grain2=160000):
    """Coussins de mousse : bosses, touffes et pointes. masque 0..1, rel en mm."""
    n = rel.shape[0]
    [b1, _], bi, _ = cellules(n, grain1, graine)
    [e1, _], ei, _ = cellules(n, grain2, graine + 1)
    pres = np.random.default_rng(graine + 5).uniform(0.04, 0.96, grain1)[bi]
    masque = np.clip(masque, 0, 1)
    masque = doux(-0.10, 0.12, masque - pres) * doux(0.0, 0.10, masque)     # le bord se défait en touffes
    dome = np.sqrt(np.clip(1 - (b1 * np.sqrt(grain1) * 0.95) ** 2, 0, 1))
    masque = masque * np.where(masque < 0.999, doux(0.0, 0.45, dome + 0.3 * masque), 1)
    brin = np.clip(1 - e1 * np.sqrt(grain2) * 1.2, 0, 1)
    br = np.random.default_rng(graine).random(grain2)[ei]
    rel = rel + epais * masque * (4 + 6.5 * dome + 3.0 * brin * (0.5 + br))
    vert = melange(np.array([.036, .039, .018], F) * np.ones((n, n, 1), F), np.array([.098, .102, .046], F), np.clip(0.55 * dome * brin + 0.55 * brin * br, 0, 1))
    sec = doux(-0.2, 1.4, spectre(n, 5, 50, 1.4, graine + 2))
    vert = melange(vert, vert * np.array([1.70, 1.22, 1.15], F), sec * 0.8)
    return melange(alb, vert, np.clip(masque * 1.25, 0, 1)), rel
