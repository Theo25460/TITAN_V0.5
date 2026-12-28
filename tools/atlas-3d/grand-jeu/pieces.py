"""Isaure en pièces : le corps, la tête et l'avant-bras, rendus à part, pour comparer avec une suite d'images et une vidéo.

usage : pieces.py            écrit les pièces dans travail/pieces/ et leurs places dans pieces.json
Le navigateur ou l'application ne fait que tourner chaque pièce autour de son articulation.
"""
import json
from isaure import *
from decors import panneau

LP, HP = 560, 800


def garder(o, noms, seuil=.5, autres=False):
    """Ne montre que ce que portent les os nommés (ou tout le reste)."""
    import bmesh
    nom = o.p.R.names
    ix = [i for i, k in enumerate(nom) if k in noms or (k.split('_')[0] in ('index', 'middle', 'ring', 'pinky', 'thumb') and k.endswith('_l') and 'hand_l' in noms)]
    caches = []
    for q, V, W in o.lies:
        f = W[:, ix].sum(1)
        if q.name.startswith('cape') and 'head' not in noms:
            f = f * 0
        m = (f > seuil) != autres
        if m.all():
            continue
        g = q.vertex_groups.new(name='piece')
        g.add([int(i) for i in np.where(m)[0]], 1, 'REPLACE')
        d = q.modifiers.new('piece', 'MASK')
        d.vertex_group = 'piece'
        while q.modifiers[0] != d:
            bpy.context.view_layer.objects.active = q
            bpy.ops.object.modifier_move_up(modifier='piece')
        caches.append((q, d, g))
    return caches


if __name__ == '__main__':
    D_ = travail('pieces')
    os.makedirs(D_, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    o = Isaure()
    o.poser(.62)
    tr = cyl('tronc', (0, .04, .17), TRONC, 1.35, mat('ecorce-tronc', (.115, .080, .054), .95, bump=1, scale=14, var=.45), seg=60)
    tr.rotation_euler = (0, math.radians(90), 0)
    panneau((-1.4, -1.9, .5), (0, -.1, .9), 60, (1, .60, .32), .7)
    panneau((1.7, -1.6, 2.4), (0, -.1, .9), 70, (.70, .84, 1), 1.4)
    panneau((1.6, 1.8, 2.4), (0, 0, 1), 80, (.55, .76, 1), 1.2)
    cam((.35, -4.6, 1.25), (.05, 0, .70), 62, (LP, HP))
    tete, bras = ('head', 'neck_01'), ('lowerarm_l', 'hand_l')
    for nom, noms, autres in (('corps', tete + bras, True), ('tete', tete, False), ('bras', bras, False)):
        c = garder(o, noms, .5, autres)
        for q in (o.ch, o.so):
            q.hide_render = nom != 'tete'
        for q in o.objets:                                                  # ce qui n'est lié à aucun os reste avec le corps
            if q not in (o.ch, o.so) and (q.type != 'MESH' or q.name.startswith('tisonnier')):
                q.hide_render = nom != 'corps'
        tr.hide_render = nom != 'corps'
        reglages_rendu(LP, HP, 32, transparent=True)
        rendre(os.path.join(D_, nom + '.png'))
        for q, d, g in c:
            q.modifiers.remove(d)
            q.vertex_groups.remove(g)
    # les articulations, lues sur l'image : la base du cou et le coude
    json.dump(dict(tete=[256, 257], bras=[395, 265]), open(os.path.join(D_, 'pieces.json'), 'w'))
