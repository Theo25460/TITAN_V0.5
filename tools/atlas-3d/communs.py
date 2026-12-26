"""Outils communs aux familles d'images de l'Atlas.

Chemins (variables d'environnement, avec une valeur par défaut relative à ce dossier) :
  MPFB2_DATA      données de corps MakeHuman / MPFB2 (CC0)
  ATLAS_DONNEES   relief calculé et aube.region.json       (défaut : donnees)
  ATLAS_TRAVAIL   images de travail en PNG, scènes .blend   (défaut : travail)
  ATLAS_SORTIE    images finales                            (défaut : out)
  ATLAS_PROTOTYPE images déjà finies, pour la planche et le raccord du pont
  ATLAS_FILS      nombre de fils de calcul                  (défaut : 3)
"""
import io
import math
import os
import sys
import time

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(ICI, 'socle'))
RACINE = ICI
TRAVAIL = os.environ.get('ATLAS_TRAVAIL', os.path.join(RACINE, 'travail'))
SORTIE = os.environ.get('ATLAS_SORTIE', os.path.join(RACINE, 'out'))
PROTOTYPE = os.environ.get('ATLAS_PROTOTYPE', os.path.join(RACINE, 'prototype'))
FILS = int(os.environ.get('ATLAS_FILS', '3'))
for d in (TRAVAIL, SORTIE):
    os.makedirs(d, exist_ok=True)

import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None


def travail(nom):
    return os.path.join(TRAVAIL, nom)


def sortie(nom):
    return os.path.join(SORTIE, nom)


def reglages_rendu(largeur, hauteur, echantillons, transparent=False, exposition=0.0, rebonds=5,
                   contraste='AgX - Medium High Contrast'):
    """Cycles sur processeur, débruitage, nombre de fils borné."""
    import bpy
    sc = bpy.context.scene
    r = sc.render
    r.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    r.threads_mode = 'FIXED'
    r.threads = FILS
    sc.cycles.samples = echantillons
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = .05
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = rebonds
    r.film_transparent = transparent
    r.resolution_x, r.resolution_y = largeur, hauteur
    r.resolution_percentage = 100
    r.image_settings.file_format = 'PNG'
    r.image_settings.color_mode = 'RGBA' if transparent else 'RGB'
    sc.view_settings.view_transform = 'AgX'
    sc.view_settings.look = contraste
    sc.view_settings.exposure = exposition
    return sc


def rendre(chemin):
    import bpy
    t = time.time()
    bpy.context.scene.render.filepath = os.path.abspath(chemin)
    bpy.ops.render.render(write_still=True)
    print('rendu', os.path.basename(chemin), round(time.time() - t, 1), 's', flush=True)
    return chemin


def webp(image, nom, ko_max, qmax=92, qmin=20, alpha_q=90, dossier=None):
    """Écrit la meilleure qualité webp qui tient dans le poids demandé (Ko = 1000 octets)."""
    lo, hi, best = qmin, qmax, None
    while lo <= hi:
        q = (lo + hi) // 2
        b = io.BytesIO()
        image.save(b, 'WEBP', quality=q, method=6, alpha_quality=alpha_q, exact=False)
        if b.tell() <= ko_max * 1000:
            best = (q, b.getvalue())
            lo = q + 1
        else:
            hi = q - 1
    if best is None:
        raise SystemExit(f'{nom} : ne tient pas dans {ko_max} Ko')
    p = os.path.join(dossier or SORTIE, nom)
    with open(p, 'wb') as f:
        f.write(best[1])
    print(f'{nom} {image.size[0]}x{image.size[1]} {len(best[1]) / 1000:.1f} Ko (qualité {best[0]})', flush=True)
    return p
