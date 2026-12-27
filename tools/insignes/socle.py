"""Socle commun des grades et des insignes : bruit, pierre, bois, herbe, neige, lumière et rendu.

Tout est calculé ici (NumPy, puis Blender par le paquet Python bpy). Aucune image extérieure, aucune image générée.
Les couleurs et le relief fin sont portés par les sommets des maillages : à 512 px, ils suffisent largement.

  TITAN_TRAVAIL   dossier des rendus de travail (défaut : travail, à côté de ce fichier)
  TITAN_FILS      nombre de fils de calcul       (défaut : tous)
"""
import math
import os
import time

import bpy
import numpy as np
from mathutils import Vector
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes

ICI = os.path.dirname(os.path.abspath(__file__))
TRAVAIL = os.environ.get("TITAN_TRAVAIL", os.path.join(ICI, "travail"))
FILS = int(os.environ.get("TITAN_FILS", os.cpu_count() or 4))
os.makedirs(TRAVAIL, exist_ok=True)


# ---------------------------------------------------------------- bruit
def _hash(ix, iy, iz, graine):
    n = (ix.astype(np.int64) * 374761393 + iy.astype(np.int64) * 668265263 + iz.astype(np.int64) * 2147483647 + graine * 144665) & 0xFFFFFFFF
    n = ((n ^ (n >> 13)) * 1274126177) & 0xFFFFFFFF
    n = ((n ^ (n >> 16)) * 2246822519) & 0xFFFFFFFF
    return (n ^ (n >> 15)) & 0xFFFFFFFF


def bruit(p, graine=0):
    """Bruit de gradient, à peu près dans [-1, 1]. p : (n, 3)."""
    i = np.floor(p).astype(np.int64)
    f = p - i
    u = f * f * f * (f * (f * 6 - 15) + 10)
    r = 0.0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                h = _hash(i[:, 0] + dx, i[:, 1] + dy, i[:, 2] + dz, graine)
                a = (h & 1023) / 1024 * 2 * math.pi
                z = ((h >> 10) & 1023) / 511.5 - 1
                s = np.sqrt(np.maximum(0, 1 - z * z))
                g = (f[:, 0] - dx) * np.cos(a) * s + (f[:, 1] - dy) * np.sin(a) * s + (f[:, 2] - dz) * z
                w = (u[:, 0] if dx else 1 - u[:, 0]) * (u[:, 1] if dy else 1 - u[:, 1]) * (u[:, 2] if dz else 1 - u[:, 2])
                r = r + g * w
    return r * 1.6


def fbm(p, oct=5, graine=0, gain=.5, crete=False):
    a, t, r = 1.0, 0.0, 0.0
    for o in range(oct):
        n = bruit(p * 2 ** o + o * 17.3, graine + o)
        r = r + a * ((1 - 2 * np.abs(n)) if crete else n)
        t += a
        a *= gain
    return r / t


def facettes(p, taille, graine=0):
    """Cassures planes : chaque cellule de Voronoï coupe la pierre selon son propre plan. Rend (relief, fissure)."""
    rng = np.random.default_rng(graine)
    a, b = p.min(0) - 2 * taille, p.max(0) + 2 * taille
    n = np.maximum(1, ((b - a) / taille).astype(int))
    q = np.stack(np.meshgrid(*[np.arange(k) for k in n], indexing="ij"), -1).reshape(-1, 3)
    c = a + (q + rng.random(q.shape)) * taille
    d = rng.normal(size=c.shape)
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    dist, k = cKDTree(c).query(p, k=2, workers=-1)
    k1 = k[:, 0]
    rel = ((p - c[k1]) * d[k1]).sum(1) / taille
    return rel, np.clip((dist[:, 1] - dist[:, 0]) / taille, 0, 1)


def lisse(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def melange(c, d, k):
    k = np.asarray(k)[..., None]
    return np.asarray(c) * (1 - k) + np.asarray(d) * k


# ---------------------------------------------------------------- volumes (distances signées)
def smin(a, b, k):
    h = np.clip(.5 + .5 * (b - a) / k, 0, 1)
    return b * (1 - h) + a * h - k * h * (1 - h)


def capsule(p, a, b, ra, rb=None):
    """Tronc entre deux points, de rayon variable."""
    rb = ra if rb is None else rb
    a, b = np.asarray(a, float), np.asarray(b, float)
    v = b - a
    t = np.clip(((p - a) @ v) / (v @ v), 0, 1)
    return np.linalg.norm(p - a - t[:, None] * v, axis=1) - (ra + (rb - ra) * t)


def ellipsoide(p, c, r, axes=None):
    q = p - np.asarray(c, float)
    if axes is not None:
        q = q @ np.asarray(axes).T
    r = np.asarray(r, float)
    k0 = np.linalg.norm(q / r, axis=1)
    k1 = np.linalg.norm(q / r ** 2, axis=1)
    return k0 * (k0 - 1) / np.maximum(k1, 1e-9)


def boite(p, c, demi, rayon=.02, axes=None):
    q = p - np.asarray(c, float)
    if axes is not None:
        q = q @ np.asarray(axes).T
    d = np.abs(q) - (np.asarray(demi, float) - rayon)
    return np.linalg.norm(np.maximum(d, 0), axis=1) + np.minimum(d.max(1), 0) - rayon


def rot(rx=0, ry=0, rz=0):
    """Axes locaux (lignes) après rotation en degrés."""
    x, y, z = (math.radians(v) for v in (rx, ry, rz))
    X = np.array([[1, 0, 0], [0, math.cos(x), -math.sin(x)], [0, math.sin(x), math.cos(x)]])
    Y = np.array([[math.cos(y), 0, math.sin(y)], [0, 1, 0], [-math.sin(y), 0, math.cos(y)]])
    Z = np.array([[math.cos(z), -math.sin(z), 0], [math.sin(z), math.cos(z), 0], [0, 0, 1]])
    return (Z @ Y @ X).T


def surface(f, bas, haut, pas):
    """Maillage de f = 0. Rend (sommets, faces)."""
    bas, haut = np.asarray(bas, float), np.asarray(haut, float)
    n = np.ceil((haut - bas) / pas).astype(int) + 1
    # On interroge d'abord le centre de cubes de 8 pas : seuls ceux que la surface peut traverser sont calculés finement.
    K = 8
    m = -(-n // K)
    c = np.stack(np.meshgrid(*[bas[i] + (np.arange(m[i]) * K + (K - 1) / 2) * pas for i in range(3)], indexing="ij"), -1).reshape(-1, 3)
    gros = f(c)
    v = np.repeat(np.repeat(np.repeat(gros.reshape(m).astype(np.float32), K, 0), K, 1), K, 2)
    pres = np.flatnonzero(np.abs(gros) < 1.9 * (K / 2) * pas * math.sqrt(3) + pas)
    ici = np.stack(np.meshgrid(*[np.arange(K)] * 3, indexing="ij"), -1).reshape(-1, 3)
    coins = np.stack(np.unravel_index(pres, m), -1) * K
    for i in range(0, len(pres), 2500):
        g = (coins[i:i + 2500, None] + ici[None]).reshape(-1, 3)
        v[g[:, 0], g[:, 1], g[:, 2]] = f(bas + g * pas)
    v = v[:n[0], :n[1], :n[2]]
    s, t, _, _ = marching_cubes(v, 0, spacing=(pas,) * 3)
    return s + bas, t


def normales(v, f):
    n = np.zeros_like(v)
    w = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    for i in range(3):
        np.add.at(n, f[:, i], w)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)


def adoucir(v, f, masque, tours=10, k=.6):
    """Lissage laplacien là où le masque vaut 1 (la neige arrondit ce qu'elle couvre)."""
    from scipy.sparse import coo_matrix
    e = np.r_[f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]
    e = np.r_[e, e[:, ::-1]]
    m = coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(len(v),) * 2).tocsr()
    d = np.maximum(np.asarray(m.sum(1)).ravel(), 1)
    v = v.copy()
    for _ in range(tours):
        v += (np.c_[tuple(m @ v[:, i] / d for i in range(3))] - v) * (k * masque)[:, None]
    return v


# ---------------------------------------------------------------- maillages et matières
def objet(nom, v, f, matiere, couleur=None, rugosite=None, doux=True):
    me = bpy.data.meshes.new(nom)
    v, f = np.asarray(v, np.float32), np.asarray(f, np.int32)
    k = f.shape[1]
    me.vertices.add(len(v))
    me.vertices.foreach_set("co", v.ravel())
    me.loops.add(f.size)
    me.loops.foreach_set("vertex_index", f.ravel())
    me.polygons.add(len(f))
    me.polygons.foreach_set("loop_start", np.arange(0, f.size, k, dtype=np.int32))
    me.update(calc_edges=True)
    if couleur is not None:
        c = np.broadcast_to(np.asarray(couleur, np.float32), (len(v), 3))
        a = me.color_attributes.new("couleur", "FLOAT_COLOR", "POINT")
        a.data.foreach_set("color", np.c_[c, np.ones(len(v))].astype(np.float32).ravel())
    if rugosite is not None:
        a = me.attributes.new("rugosite", "FLOAT", "POINT")
        a.data.foreach_set("value", np.broadcast_to(np.asarray(rugosite, np.float32), (len(v),)).copy())
    if doux:
        me.shade_smooth()
    me.materials.append(matiere)
    o = bpy.data.objects.new(nom, me)
    bpy.context.collection.objects.link(o)
    return o


def matiere(nom, couleur=None, rug=.85, metal=0.0, bosse=0.0, echelle=60, emission=None, sss=0.0, vernis=0.0, etire=(1, 1, 1), usure=0.0):
    """Sans couleur : la couleur des sommets. Bosse : grain fin ajouté par l'ombrage. Usure : le métal s'assombrit par plaques."""
    m = bpy.data.materials.get(nom)
    if m:
        return m
    m = bpy.data.materials.new(nom)
    m.use_nodes = True
    N, L = m.node_tree.nodes, m.node_tree.links
    b = N["Principled BSDF"]
    b.inputs["Metallic"].default_value = metal
    b.inputs["Roughness"].default_value = rug
    b.inputs["Specular IOR Level"].default_value = .35 if not metal else .5
    if couleur is None:
        a = N.new("ShaderNodeAttribute")
        a.attribute_name = "couleur"
        L.new(a.outputs["Color"], b.inputs["Base Color"])
    else:
        b.inputs["Base Color"].default_value = (*couleur, 1)
    tc = N.new("ShaderNodeTexCoord")
    mp = N.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = etire
    L.new(tc.outputs["Object"], mp.inputs["Vector"])
    if bosse:
        t = N.new("ShaderNodeTexNoise")
        t.inputs["Scale"].default_value = echelle
        t.inputs["Detail"].default_value = 6
        L.new(mp.outputs[0], t.inputs["Vector"])
        h = N.new("ShaderNodeBump")
        h.inputs["Strength"].default_value = bosse
        h.inputs["Distance"].default_value = .01
        L.new(t.outputs["Fac"], h.inputs["Height"])
        L.new(h.outputs["Normal"], b.inputs["Normal"])
    if usure and couleur is not None:
        t = N.new("ShaderNodeTexNoise")
        t.inputs["Scale"].default_value = 5
        t.inputs["Detail"].default_value = 9
        t.inputs["Roughness"].default_value = .68
        L.new(tc.outputs["Object"], t.inputs["Vector"])
        r = N.new("ShaderNodeValToRGB")
        r.color_ramp.elements[0].position = .36
        r.color_ramp.elements[1].position = .60
        r.color_ramp.elements[0].color = (*[c * (1 - usure) for c in couleur], 1)
        r.color_ramp.elements[1].color = (*couleur, 1)
        L.new(t.outputs["Fac"], r.inputs["Fac"])
        L.new(r.outputs["Color"], b.inputs["Base Color"])
        q = N.new("ShaderNodeMapRange")
        q.inputs["From Min"].default_value, q.inputs["From Max"].default_value = .36, .62
        q.inputs["To Min"].default_value, q.inputs["To Max"].default_value = min(1, rug + .28), rug
        L.new(t.outputs["Fac"], q.inputs["Value"])
        L.new(q.outputs[0], b.inputs["Roughness"])
    if emission:
        b.inputs["Emission Color"].default_value = (*emission[0], 1)
        b.inputs["Emission Strength"].default_value = emission[1]
    if sss:
        b.inputs["Subsurface Weight"].default_value = sss
        b.inputs["Subsurface Radius"].default_value = (.03, .035, .05)
        b.inputs["Subsurface Scale"].default_value = 1
    if vernis:
        b.inputs["Coat Weight"].default_value = vernis
        b.inputs["Coat Roughness"].default_value = .08
    return m


GRANIT = (np.array([.235, .228, .218]), np.array([.115, .118, .125]))
OCRE = np.array([.27, .205, .135])
LICHEN = np.array([.30, .31, .17])
ROUILLE = np.array([.33, .17, .055])
MOUSSE = np.array([.065, .095, .022])
NEIGE = np.array([.80, .84, .90])
LAITON = (.66, .40, .125)


def casser(v, f, force=.05, taille=.35, graine=0, etage=0.0):
    """Donne à une forme lisse la peau d'une roche : grandes cassures, petites cassures, grain. Rend (sommets, creux)."""
    n = normales(v, f)
    q = v * np.array([1, 1, 1.35]) + .10 * taille * np.c_[bruit(v * 4 / taille, graine), bruit(v * 4 / taille + 9, graine), bruit(v * 4 / taille + 31, graine)]
    a, fa = facettes(q, taille, graine)
    b, fb = facettes(q, taille * .42, graine + 1)
    c, fc = facettes(q, taille * .17, graine + 2)
    d = force * (1.15 * a + .50 * b + .20 * c) + force * .12 * fbm(v * 9 / taille * .35, 4, graine)
    creux = (1 - lisse(0, .10, fa)) * .9 + (1 - lisse(0, .10, fb)) * .45
    d -= force * .42 * creux
    if etage:
        d += etage * np.sin((v[:, 2] + .06 * bruit(v * 2.2, graine + 5)) * 46)
    return adoucir(v + n * d[:, None], f, np.ones(len(v)), 2, .5), creux


def teinte_roche(v, n, creux, graine=0, ocre=.35, lichen=.3, ton=1.0, froid=0.0):
    k = lisse(-.35, .45, fbm(v * 3.1, 5, graine + 40))
    c = melange(GRANIT[1], GRANIT[0], k)
    c = melange(c, OCRE, ocre * lisse(.05, .5, fbm(v * 2.3 + 7, 4, graine + 41)))
    c = melange(c, c * np.array([.66, .74, .86]), froid)
    g = bruit(v * 90, graine + 42)
    c = c * (1 + .22 * g)[:, None]
    li = lisse(.16, .30, fbm(v * 8, 4, graine + 43)) * lisse(-.1, .5, n[:, 2]) * lichen
    c = melange(c, LICHEN, li * .8)
    li = lisse(.27, .36, fbm(v * 13 + 5, 3, graine + 44)) * lisse(-.3, .3, n[:, 2]) * lichen
    c = melange(c, ROUILLE, li * .75)
    c = c * (1 - .55 * np.clip(creux, 0, 1))[:, None]
    return np.clip(c * ton, 0, 1)


def roche(nom, f, bas, haut, pas=.012, force=.05, taille=.35, graine=0, neige=0.0, mousse=0.0, ocre=.35, lichen=.3, ton=1.0, etage=0.0, plat=None, froid=0.0):
    """Rocher complet : volume lisse, cassures, teinte, puis mousse ou neige sur ce qui regarde le ciel."""
    v, t = surface(f, bas, haut, pas)
    v, creux = casser(v, t, force, taille, graine, etage)
    if plat is not None:
        v[:, 2] = np.maximum(v[:, 2], plat)
    n = normales(v, t)
    c = teinte_roche(v, n, creux, graine, ocre, lichen, ton, froid)
    r = np.full(len(v), .86)
    if mousse:
        k = lisse(.95 - .75 * mousse, 1.15 - .75 * mousse, n[:, 2] + .55 * fbm(v * 5, 4, graine + 50))
        c = melange(c, MOUSSE * (1 + .5 * bruit(v * 40, 3))[:, None], k)
        v = v + n * (.012 * k * (1 + bruit(v * 55, 8)))[:, None]
    if neige:
        n2 = normales(adoucir(v, t, np.ones(len(v)), 10), t)
        k = lisse(1.06 - .60 * neige, 1.13 - .60 * neige, n2[:, 2] + .22 * fbm(v * 2.6, 4, graine + 60))
        v = adoucir(v, t, k, 30)
        v[:, 2] += .022 * k
        c = melange(c, NEIGE, k)
        r = r * (1 - k) + .55 * k
    o = objet(nom, v, t, matiere("roche", bosse=.35, echelle=70), c, r)
    return o, v, t


def pierre(nom, centre, demi, graine, axes=None, rayon=.35, force=.10, pas=None, ton=1.0, galet=False, lichen=.3, neige=0.0, ocre=.35, mousse=0.0, coin=0.0):
    """Une seule pierre, taillée (bloc) ou roulée (galet)."""
    demi = np.asarray(demi, float)
    m = demi.min()
    pas = pas or max(demi.max() / 26, .006)
    if galet:
        f = lambda p: ellipsoide(p, (0, 0, 0), demi) + .10 * m * bruit(p / m * .9, graine)
    else:
        f = lambda p: boite(p, (0, 0, 0), demi, m * rayon)
    v, t = surface(f, -demi * 1.25 - pas, demi * 1.25 + pas, pas)
    v, creux = casser(v, t, m * force, m * 1.9, graine)
    if coin:                      # claveau : plus large vers l'extérieur de l'arc
        v[:, 2] *= 1 + v[:, 0] * coin
    axes = np.eye(3) if axes is None else np.asarray(axes)
    v = v @ axes + np.asarray(centre)
    n = normales(v, t)
    rng = np.random.default_rng(graine)
    c = teinte_roche(v, n, creux * .7, graine, ocre, lichen, ton * rng.uniform(.80, 1.18))
    r = np.full(len(v), .85)
    if mousse:
        k = lisse(1.0 - .7 * mousse, 1.2 - .7 * mousse, n[:, 2] + .5 * fbm(v * 6, 4, graine + 50))
        c = melange(c, MOUSSE, k)
    if neige:
        k = lisse(1.02 - .7 * neige, 1.14 - .7 * neige, n[:, 2] + .30 * fbm(v * 4, 3, graine + 60))
        v = adoucir(v, t, k, 8)
        v[:, 2] += .024 * k
        c = melange(c, NEIGE, k)
    return objet(nom, v, t, matiere("roche", bosse=.35, echelle=70), c, r)


def bois(nom, centre, demi, graine, axes=None, ton=1.0, neuf=0.0):
    """Planche ou poteau : la fibre suit le plus grand côté."""
    demi = np.asarray(demi, float)
    k = int(np.argmax(demi))
    m = np.sort(demi)[0]
    pas = max(demi.max() / 90, .005)
    v, t = surface(lambda p: boite(p, (0, 0, 0), demi, m * .30), -demi - 2 * pas, demi + 2 * pas, pas)
    e = np.ones(3) * 34
    e[k] = 2.2
    fibre = fbm(v * e, 4, graine)
    n = normales(v, t)
    v = v + n * (.055 * m * fibre + .03 * m * np.minimum(0, fbm(v * e * .4, 2, graine + 3)))[:, None]
    gris = np.array([.245, .205, .165]) * (1 - neuf) + np.array([.34, .20, .095]) * neuf
    c = melange(gris * .42, gris * 1.15, lisse(-.35, .35, fibre))
    c = c * (1 + .25 * fbm(v * 5, 3, graine + 9))[:, None] * ton
    v = v @ (np.eye(3) if axes is None else np.asarray(axes)) + np.asarray(centre)
    return objet(nom, v, t, matiere("bois", rug=.78, bosse=.2, echelle=90), np.clip(c, 0, 1), .78)


def herbe(v, f, densite, graine=0, haut=.085, seuil=.62, garder=None, teintes=((.065, .115, .018), (.17, .185, .045))):
    """Brins posés sur les faces tournées vers le ciel. densite : brins par unité de surface."""
    rng = np.random.default_rng(graine)
    a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]
    w = np.cross(b - a, c - a)
    s = np.linalg.norm(w, axis=1) / 2
    nz = w[:, 2] / np.maximum(2 * s, 1e-12)
    ct = (a + b + c) / 3
    p = s * lisse(seuil - .1, seuil + .1, nz) * lisse(-.35, .05, fbm(ct * 3, 3, graine))
    if garder is not None:
        p = p * garder(ct)
    n = int(densite * p.sum())
    k = rng.choice(len(f), n, p=p / p.sum())
    q = ct[k] + rng.normal(0, .004, (n, 3)) * [1, 1, 0]
    ang = rng.uniform(0, 2 * np.pi, n)
    l = haut * rng.uniform(.45, 1.25, n)
    lar = .0052 * rng.uniform(.7, 1.3, n)
    pl = l * rng.uniform(.15, .75, n)
    dx, dy = np.cos(ang), np.sin(ang)
    V, C = [], []
    base, bout = np.array(teintes[0]), np.array(teintes[1])
    var = rng.random(n)[:, None]
    sec = (rng.random(n) < .22)[:, None]
    for t in (0, .4, .75, 1):
        x = q[:, 0] + dx * pl * t ** 2
        y = q[:, 1] + dy * pl * t ** 2
        z = q[:, 2] + l * (t - .25 * t ** 2) - .004
        e = lar * (1 - t ** 1.6 * .92)
        for g in (-1, 1):
            V.append(np.c_[x - dy * e * g, y + dx * e * g, z])
            col = (base * (1 - t) + bout * t) * (.65 + .7 * var)
            C.append(np.where(sec, col * [1.9, 1.35, 1.2], col))
    V = np.stack(V, 1).reshape(-1, 3)
    C = np.stack(C, 1).reshape(-1, 3)
    o = np.arange(n)[:, None] * 8
    F = np.concatenate([np.c_[o + i, o + i + 1, o + i + 3, o + i + 2] for i in (0, 2, 4)])
    return objet("herbe", V, F, matiere("herbe", rug=.6), np.clip(C, 0, 1), .6)


# ---------------------------------------------------------------- lumière, cadre, rendu
def vider():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def lumiere(cle=1.0, froid=1.0, ciel=.34):
    """La lumière de l'Atlas : soleil chaud en haut à gauche, contre-jour froid à droite, ciel bleuté."""
    sc = bpy.context.scene
    w = bpy.data.worlds.new("ciel")
    sc.world = w
    w.use_nodes = True
    N, L = w.node_tree.nodes, w.node_tree.links
    bg = N["Background"]
    bg.inputs[1].default_value = ciel
    tc, sp, r = N.new("ShaderNodeTexCoord"), N.new("ShaderNodeSeparateXYZ"), N.new("ShaderNodeValToRGB")
    L.new(tc.outputs["Generated"], sp.inputs[0])
    mr = N.new("ShaderNodeMapRange")
    mr.inputs["From Min"].default_value = -1
    L.new(sp.outputs["Z"], mr.inputs["Value"])
    L.new(mr.outputs[0], r.inputs["Fac"])
    r.color_ramp.elements[0].color = (.16, .15, .14, 1)
    r.color_ramp.elements[1].color = (.42, .60, .95, 1)
    e = r.color_ramp.elements.new(.52)
    e.color = (.85, .82, .78, 1)
    L.new(r.outputs[0], bg.inputs[0])
    for loc, en, c, s in (((-5.0, -3.6, 5.2), 1500 * cle, (1, .77, .52), 1.1), ((5.0, 2.6, 3.4), 900 * froid, (.45, .68, 1), 2.0), ((1.0, -7.0, .4), 60, (1, .97, .93), 5.0)):
        l = bpy.data.lights.new("l", "AREA")
        l.energy, l.color, l.size = en, c, s
        o = bpy.data.objects.new("l", l)
        o.location = loc
        o.rotation_euler = (Vector((0, 0, .9)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        sc.collection.objects.link(o)


def camera(centre=(0, 0, 1.0), champ=2.3, haut=9, cote=0):
    """Vue de face, un peu au-dessus. champ : largeur vue au centre."""
    cd = bpy.data.cameras.new("c")
    cd.lens = 100
    d = champ * 100 / 36
    a, b = math.radians(haut), math.radians(cote)
    o = bpy.data.objects.new("c", cd)
    c = Vector(centre)
    o.location = c + Vector((d * math.sin(b) * math.cos(a), -d * math.cos(b) * math.cos(a), d * math.sin(a)))
    o.rotation_euler = (c - o.location).to_track_quat("-Z", "Y").to_euler()
    bpy.context.collection.objects.link(o)
    bpy.context.scene.camera = o
    return o


def rendre(nom, taille=1024, spp=96, exposition=.0):
    sc = bpy.context.scene
    r = sc.render
    r.engine = "CYCLES"
    sc.cycles.device = "CPU"
    r.threads_mode, r.threads = "FIXED", FILS
    sc.cycles.samples = spp
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = .04
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 6
    r.film_transparent = True
    r.resolution_x = r.resolution_y = taille
    r.image_settings.file_format = "PNG"
    r.image_settings.color_mode = "RGBA"
    sc.view_settings.view_transform = "AgX"
    sc.view_settings.look = "AgX - Medium High Contrast"
    sc.view_settings.exposure = exposition
    p = os.path.join(TRAVAIL, nom + ".png")
    r.filepath = p
    t = time.time()
    bpy.ops.render.render(write_still=True)
    print("rendu", nom, round(time.time() - t, 1), "s", flush=True)
    return p
