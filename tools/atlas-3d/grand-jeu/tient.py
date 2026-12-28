"""Le porteur tient vraiment son bâton : même corps, même cape que personnages.py, les doigts refermés sur le bois.

usage : tient.py            enregistre travail/blend/porteur-tient.blend
        tient.py essai      la main vue de près
"""
import math
import os
import sys
sys.path[:0] = [os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."), os.path.dirname(os.path.abspath(__file__))]
from personnages import *
from decors import travail


def porteur_tient(couleur='sarcelle', graine=0):
    p = Personne()
    rot = pose_debout(p)
    rot['upperarm_r'], rot['lowerarm_r'] = [(Y, -24), (X, 24)], [(X, 58), (Z, -18)]
    poing(rot, 'r', 1.12)
    rot['thumb_01_r'], rot['thumb_02_r'], rot['thumb_03_r'] = [(Z, -38), (X, 18)], [(X, 34)], [(X, 34)]
    monde = {}
    p.poser(rot, {}, monde).vetir().cape(couleur, graine=graine)
    # le bâton passe au creux de la main, entre la paume et les doigts repliés
    a, b = p.os('middle_01_r'), p.os('middle_03_r')
    k = (np.array(p.os('index_02_r')) + np.array(p.os('pinky_02_r')) + np.array(a) * 1.3 + np.array(b) * .8) / 4.1
    wd = mat('bois', (.12, .07, .038), .7, bump=.8, scale=26, var=.35)
    tube('baton', [(k[0] + .006 * math.sin(q * 9) - .006 * math.sin(k[2] / 1.86 * 9), k[1] + .007 * math.cos(q * 7) - .007 * math.cos(k[2] / 1.86 * 7), q * 1.86) for q in np.linspace(0, 1, 26)], .0145, wd)
    tube('lien', [(k[0] + .018 * math.cos(a_), k[1] + .018 * math.sin(a_), k[2] + .10 + a_ * .0021) for a_ in np.linspace(0, 40, 120)], .0024, p.cuir)
    p.sac()
    return p, k


if __name__ == '__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True)
    p, k = porteur_tient()
    if 'essai' in sys.argv:
        from scene import cam
        from decors import reglages_rendu, rendre, panneau
        from PIL import Image
        panneau((2, 4, 3), tuple(k), 120, (1, 1, 1), 1.5)
        panneau((-3, 3, 1), tuple(k), 80, (.8, .9, 1), 1.5)
        for i, (d, mm) in enumerate((((-.75, 1.0, .25), 60), ((-1.1, -.35, .2), 60), ((.3, 5.2, .3), 50))):
            v = tuple(k) if i < 2 else (0, 0, .95)
            cam((v[0] + d[0], v[1] + d[1], v[2] + d[2]), v, mm, (420, 520))
            sc = reglages_rendu(420, 520, 20)
            rendre(travail(f'gj-main-{i}.png'))
    else:
        bpy.ops.wm.save_as_mainfile(filepath=travail('blend/porteur-tient.blend'))
