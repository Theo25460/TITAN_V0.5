"""L'aube derrière le compagnon : le belvédère de l'Atlas à hauteur de renard, même relief et même soleil que le portrait de F23.

usage : aube.py [--spp 64] [--taille 720] [--large]   →  $ATLAS_TRAVAIL/aube.png ou aube-large.png
"""
import argparse
import math

from formes import *                                                    # met aussi tools/atlas-3d sur le chemin
from scenes import Sol, cam, relief, sky, soleils

if __name__ == '__main__':
    p = argparse.ArgumentParser()
    p.add_argument('--spp', type=int, default=64)
    p.add_argument('--taille', type=int, default=720)
    p.add_argument('--large', action='store_true', help='le panorama : même hauteur, quatre fois plus large')
    a = p.parse_args()
    vider()
    loin = relief('vigie', 282, 190, (.60, .51, .46), 24000, 6)
    s = Sol(graine=11)
    z = s.h(0, 0)
    sky(13, 66, .25)
    soleils(loin, 25, -132, 5.6, (1, .66, .40), .02, 5.6, 22, -128)
    l, h = (a.taille, int(a.taille * .36)) if a.large else (a.taille, int(a.taille * 1.1))
    cam((0, -3.6, z + .74), (0, 0, z + .44), 26 if a.large else 52, (l, h))
    c = bpy.context.scene.camera.data
    c.dof.use_dof, c.dof.focus_distance, c.dof.aperture_fstop = True, 3.6, 1.1
    reglages_rendu(l, h, a.spp, transparent=False, rebonds=6)
    rendre(travail('aube-large.png' if a.large else 'aube.png'))
