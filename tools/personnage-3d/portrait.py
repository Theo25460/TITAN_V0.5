"""Le portrait du passeur : le belvédère de l'Atlas, sa lumière du matin, et la personne de trois quarts dos, tournée vers la vallée."""
import math
import os
import sys

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [ICI, os.path.join(ICI, '..', 'atlas-3d')]
import bmesh
import bpy
from mathutils import Matrix

TOURNE = 135          # degrés : 180 serait plein dos
CADRE = dict(de=(.02, -4.3, 1.52), vers=(.02, 0, 1.10), mm=40)
SOLEIL = (25, -132, 5.6, (1, .66, .40))      # à gauche : il rase le sac et creuse les plis
LOIN = (5.6, 22, -128)


def decor(personne, l=720, h=960, tourne=TOURNE, places=()):
    """Pose la vallée derrière les objets de la personne, qui sont déjà dans la scène. Rend le sol.
    places : (x, y, rayon), là où l'herbe est couchée pour les objets des sports."""
    from scenes import Sol, cam, relief, sky, soleils
    avant = set(bpy.data.objects)
    loin = relief('vigie', 282, 190, (.60, .51, .46), 24000, 6)
    s = Sol(graine=11)
    for o in bpy.data.objects:                                         # l'herbe s'ouvre là où la personne se tient : ses bottes se voient
        if o not in avant and o.type == 'MESH' and o.data.name.startswith('p') and 'sc' in o.data.attributes and o.name not in loin:
            b = bmesh.new()
            b.from_mesh(o.data)
            bmesh.ops.delete(b, geom=[v for v in b.verts if math.hypot(v.co.x * .8, v.co.y + .12) < .42 or (abs(v.co.x) < .34 and -1.25 < v.co.y < 0 and v.index % 5) or any(math.hypot(v.co.x - x, (v.co.y - y) * .8 + r * .25) < r for x, y, r in places)], context='VERTS')
            b.to_mesh(o.data)
            b.free()
    z = max(s.h(x, y) for x in (-.12, 0, .12) for y in (-.12, 0, .12)) - .004
    M = Matrix.Translation((0, 0, z)) @ Matrix.Rotation(math.radians(tourne), 4, 'Z')
    for o in personne:
        if o.parent is None:
            o.matrix_world = M @ o.matrix_world
    sky(13, 66, .25)
    el, az, e, c = SOLEIL
    soleils(loin, el, az, e, c, .02, *LOIN)
    cam(CADRE['de'], CADRE['vers'], CADRE['mm'], (l, h))
    return s, loin, [o for o in bpy.data.objects if o not in avant]
