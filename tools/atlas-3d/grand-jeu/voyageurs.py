"""Le porteur et Isaure debout, de dos, pour toutes les planches : le corps, les habits et le matériel du personnage de l'application (tools/personnage-3d).

Deux personnes, deux façons de se tenir. Lui est chargé, planté, appuyé sur son bâton. Elle est plus petite, sans sac, le poids sur une hanche, la tête tournée vers lui.
usage : voyageurs.py porteur | isaure      enregistre travail/blend/porteur-tient.blend ou isaure-debout.blend
        voyageurs.py porteur porteur-aucune aucune      le même sans bâton, pour les scènes de l'application
        voyageurs.py essai [spp]           les deux, de dos et de trois quarts
"""
import math
import os
import sys
import time

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [ICI, os.path.join(ICI, '..'), os.path.join(ICI, '..', '..', 'personnage-3d'), os.path.join(ICI, '..', '..', 'vitrine-3d')]
import bpy
import numpy as np
import corps_passeur as P
import equipement as Q
import isaure_corps as I
from isaure_corps import A, T, X, Y, Z, rot
from communs import travail

TEINTES = dict(porteur=(.030, .074, .078), isaure=(.105, .017, .013))


def enregistrer(s, nom, teinte):
    for o in list(bpy.data.objects):
        if o.type == 'ARMATURE' or o.name in ('Cube', 'Light', 'Camera') or o.name.startswith(('choc', 'obs')):
            bpy.data.objects.remove(o)
    m = s.cape.data.materials[0]
    m.node_tree.nodes['couleur'].outputs[0].default_value = (*teinte, 1)
    for im in bpy.data.images:
        if im.source == 'GENERATED' and im.has_data and not im.packed_file:
            im.pack()
    os.makedirs(travail('blend'), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=travail(f'blend/{nom}.blend'), compress=True)


def cousu(nom, f):
    """La chute du tissu est la partie longue : la personne vêtue est gardée, et reprise ensuite."""
    q = travail(f'voyageur-{nom}')
    if not os.path.exists(q + '.pkl'):
        P.garder(f(), q)
        bpy.ops.wm.read_factory_settings(use_empty=True)
    return P.reprendre(q)


def porteur(nom='porteur-tient', aide='baton', teinte='porteur', graine='3'):
    """Le voyageur chargé : le corps, la cape et le sac du personnage de l'application."""
    s = cousu('porteur' if aide == 'baton' else f'porteur-{aide}', lambda: P.vetir(aide, True))
    Q.cape(s, 1.12, P.aider(s), graine=int(graine))
    P.chausser(s)
    Q.matieres(s)
    Q.sac(s)
    Q.presser(s, s.boite)
    Q.bretelles(s)
    Q.finir_cape(s)
    Q.couverture(s)
    Q.corde(s)
    enregistrer(s, nom, TEINTES[teinte])


def vetir_isaure():
    """Le poids sur la jambe gauche, l'autre genou relâché, le buste qui compense, la tête vers celui qui l'accompagne (à sa gauche quand on les voit de dos)."""
    c = I.charger()
    ch = c.tete['foot.L'][2]
    p = {'bassin': rot(Y, -4.5) @ rot(Z, -6), 'thorax': rot(Y, 3.5) @ rot(X, 2) @ rot(Z, 4), 'tete': rot(Z, -34) @ rot(Y, -4) @ rot(X, 3), 'origine': (.022, 0, -.016)}
    repos = ((10, 10, 8), (20, 24, 14), (24, 28, 16), (27, 30, 16), (30, 30, 16))
    for k, sg in (('L', 1), ('R', -1)):
        p[f'bras.{k}'], p[f'avant.{k}'], p[f'doigts.{k}'] = (sg * .16, .05, -1), (sg * .02, -.30, -1), repos
        p[f'genou.{k}'] = (sg * .14, -1, 0)
    p['pied_vers.L'], p['pied.L'] = (.075, .020, ch), ((.20, -1, 0), Z)
    p['pied_vers.R'], p['pied.R'] = (-.150, -.105, ch), ((-.36, -1, 0), Z)
    c.poser(p)
    s = A.Personne(c, I.peau())
    s.toile = P.etoffe((.078, .064, .050), 'pantalon', .92, 1500, .30, (0., .42, .45))
    s.lin = P.etoffe((.40, .345, .26), 'chemise', .88, 1700, .14, None, .18, .006)
    s.pan = P.pantalon(s, s.toile, True)
    s.che = T.tee(s, s.lin, 1.86, -.055, .026, .012, 13, .30)
    s.che.modifiers['tissu'].settings.shrink_min = -.02
    s.simule(vent=((1, .2, .1), .5, .3))
    s.dessus(s.che, s.pan)
    s.ourlet(s.che, .0016)
    s.r, s.bottes, s.aide, s.assis, s.fini, s.tissus = T.reperes(c), True, 'aucune', False, [], []
    P.plis_porte(s)
    return s


def isaure():
    s = cousu('isaure', vetir_isaure)
    Q.cape(s, .93, [], graine=8, evase=.40, vent=(.30, .45, 0), force=7, ouvert=60, ouvert_bas=66)
    P.chausser(s)
    Q.matieres(s)
    Q.finir_cape(s)
    enregistrer(s, 'isaure-debout', TEINTES['isaure'])


def essai(spp=14):
    from communs import reglages_rendu, rendre
    from scene import cam
    from decors import vide
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for n, x, a in (('porteur-tient', -.62, 176), ('isaure-debout', .62, 190)):
        f = travail(f'blend/{n}.blend')
        if not os.path.exists(f):
            continue
        with bpy.data.libraries.load(f) as (a_, b):
            b.objects = a_.objects
        for o in b.objects:
            bpy.context.scene.collection.objects.link(o)
        vide(n, (x, 0, 0), a, 1, list(b.objects))
    bpy.ops.mesh.primitive_plane_add(size=12)
    I.scene_neutre()
    k = np.array([0, 0, .88])
    I.aire(k + [-2.6, -2.4, 2.4], k, 260, (1, .9, .78), 1.2)
    I.aire(k + [2.6, 2.0, 1.6], k, 200, (.66, .82, 1), 1.0)
    for i, d in enumerate(((0, -5.4, .5), (3.8, -3.6, .5))):
        cam(tuple(k + d), tuple(k), 52, (760, 640))
        reglages_rendu(760, 640, int(spp))
        rendre(travail(f'voy-{i}.png'))


if __name__ == '__main__':
    t = time.time()
    if sys.argv[1] != 'essai':
        bpy.ops.wm.read_factory_settings(use_empty=True)
    dict(porteur=porteur, isaure=isaure, essai=essai)[sys.argv[1]](*sys.argv[2:])
    print(sys.argv[1], round(time.time() - t, 1), 's', flush=True)
