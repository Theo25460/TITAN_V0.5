"""Le Renard de brume des scènes : le corps, le poil et le visage du renard du carnet (tools/trouvailles-3d/renard.py), dans son gris bleuté d'origine.

usage : renard_scenes.py renard-couche renard-dos…      enregistre travail/blend/<nom>.blend, à la place des renards d'animaux.py
        renard_scenes.py essai [spp] nom…               un rendu de contrôle
Le nom, l'orientation (museau vers -Y) et la taille d'emploi (importer(..., ech=1.42)) ne changent pas : les scènes n'ont rien à savoir.
"""
import os
import sys

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
sys.path.insert(0, os.path.join(ICI, '..', 'trouvailles-3d'))
from communs import *
import bpy
from mathutils import Matrix
import renard as R
from formes import camera, lampe, monde, vider

ECH = 1.12 / 1.42                                                           # les scènes agrandissent leur renard d'autant
# le gris de brume d'animaux.py, réparti comme la robe du carnet
BRUME = dict(R.ROUX, queue=(.150, .178, .210), roux=(.215, .245, .275), dos=(.140, .166, .198), flanc=(.240, .268, .296), clair=(.43, .455, .475), noir=(.020, .023, .028), brun=(.085, .098, .115),
             gris=(.26, .28, .30), larme=(.045, .054, .066))
#                geste    lacet, tangage, roulis de la tête, ce qu'il regarde
POSES = {'renard-couche': ('couche', 0, 0, 0, (0, -3, .4)),
         'renard-face': ('assis', -14, 2, 0, (0, -4, .5)),
         'renard-dos': ('assis', -30, 6, 0, (1.6, -3, .8)),                 # vu de dos, il tourne la tête : on lit son profil
         'renard-clairiere': ('assis', -10, -6, 0, (0, -4, 1.0))}


def faire(nom, dense=.8):
    geste, la, ta, ro, vu = POSES[nom]
    vider()
    R.animal(dict(R.AGES['adulte'], regard=vu), geste, BRUME, la, ta, ro, dense=dense)
    return [o for o in bpy.data.objects if o.parent is None]


if __name__ == '__main__':
    a = sys.argv[1:]
    if a[0] == 'essai':
        for n in a[2:]:
            faire(n, .5)
            monde((.30, .34, .40), .6)
            lampe((-1.2, -1.6, 1.8), 60, (1, .9, .8), .4)
            lampe((1.4, 1.2, 1.4), 40, (.8, .9, 1), .4)
            camera((.3, -2.3, .55), (0, 0, .24), 70)
            reglages_rendu(500, 500, int(a[1]), transparent=True, rebonds=6)
            bpy.context.scene.cycles_curves.shape = 'RIBBONS'
            rendre(travail(f'e-{n}.png'))
        sys.exit()
    os.makedirs(travail('blend'), exist_ok=True)
    for n in a:
        for v in faire(n):                                                   # importer() reparente tout : chaque pièce porte elle-même son échelle
            if v.type == 'EMPTY':
                for o in list(v.children):
                    o.parent = None
                    o.matrix_world = Matrix.Scale(ECH * v.scale[0], 4) @ o.matrix_basis
                bpy.data.objects.remove(v)
        bpy.ops.wm.save_as_mainfile(filepath=travail(f'blend/{n}.blend'), compress=True)
        print('modèle', n, flush=True)
