"""Les trois coupes de l'aventurier du joueur, sur la même tête : court, noué, carré. Mèche par mèche, pour le rendu ; coques.py en tire le volume du jeu.
Tout part des outils de voyageurs.py et d'isaure_corps.py. Une seule coupe est visible à la fois : montrer(nom)."""
import bpy
import numpy as np
import isaure_corps as I
from isaure_corps import A

COUPES = ('court', 'noue', 'carre')
TON = (.090, .050, .027)                                                       # un châtain moyen : on l'éclaircit ou on le fonce sans perdre les mèches


def matiere(ton=TON, nom='poil-coupe'):
    """Des cheveux qui gardent leurs mèches : chacun a sa teinte, plus claire ou plus sombre que sa voisine, et la lumière glisse dessus."""
    m = A.poil(ton, nom, .42)
    N, L = m.node_tree.nodes, m.node_tree.links
    h, o = next(n for n in N if n.type == 'BSDF_HAIR_PRINCIPLED'), next(n for n in N if n.type == 'OUTPUT_MATERIAL')
    i, r, d, x, bo = (N.new('ShaderNode' + k) for k in ('HairInfo', 'ValToRGB', 'BsdfDiffuse', 'MixShader', 'NewGeometry'))
    t = np.array(ton)
    e = r.color_ramp.elements
    e[0].color, e[1].color = (*(t * .35), 1), (*np.minimum(1, t * 2.9), 1)
    k = e.new(.60)
    k.color = (*(t * 1.05), 1)
    L.new(i.outputs['Random'], r.inputs[0])
    # chaque mèche a aussi son ombre et son reflet, et la racine est plus sombre que la pointe
    b, ra, mu, rc = (N.new('ShaderNode' + k) for k in ('TexNoise', 'MapRange', 'VectorMath', 'MapRange'))
    b.inputs['Scale'].default_value, b.inputs['Detail'].default_value = 75, 1.5
    L.new(bo.outputs['Position'], b.inputs['Vector'])
    for q, v in enumerate((.36, .64, .50, 1.45)):
        ra.inputs[q + 1].default_value = v
    L.new(b.outputs[0], ra.inputs[0])
    for q, v in enumerate((0, .55, .55, 1.12)):
        rc.inputs[q + 1].default_value = v
    L.new(i.outputs['Intercept'], rc.inputs[0])
    f = N.new('ShaderNodeMath')
    f.operation = 'MULTIPLY'
    L.new(ra.outputs[0], f.inputs[0])
    L.new(rc.outputs[0], f.inputs[1])
    mu.operation = 'SCALE'
    L.new(r.outputs[0], mu.inputs[0])
    L.new(f.outputs[0], mu.inputs['Scale'])
    L.new(mu.outputs[0], d.inputs[0])
    L.new(mu.outputs[0], h.inputs['Color'])
    x.inputs[0].default_value = .46
    L.new(h.outputs[0], x.inputs[1])
    L.new(d.outputs[0], x.inputs[2])
    L.new(x.outputs[0], o.inputs[0])
    return m


def faire(s, qui):
    """Pose les trois coupes sur la personne. Chaque pièce s'appelle cheveux~coupe."""
    from gens import chignon
    from voyageurs import cheveux_courts, cheveux_tires
    m = matiere()
    for c in COUPES:
        avant = set(bpy.data.objects)
        if c == 'court':
            cheveux_courts(s, TON, 90000, .066 if qui == 2 else .060, .70, 4 if qui == 2 else 9, touffe=420, lien=.52, arriere=.12, pres=0 if qui == 2 else .40)
        elif c == 'noue':
            te, haut = s.c.T['head'], s.pose[:, 2].max()
            arriere = s.pose[s.pose[:, 2] > haut - .16][:, 1].max()
            cheveux_tires(s, TON, 90000, np.array([te[0], arriere + .014, haut - .080]))
            chignon(s, TON, .044, 9000, (0, .020, .024))
        else:
            I.cheveux(s, m, 90000, .150)
        for o in set(bpy.data.objects) - avant:
            if o.type == 'CURVES' or o.name.startswith(('cheveux', 'chignon')):
                o.name = 'cheveux~' + c
                o.data.materials.clear()
                o.data.materials.append(m)


def reteindre():
    """La matière des trois coupes, refaite : on la règle sans recoudre la personne."""
    m = matiere()
    for o in bpy.data.objects:
        if '~' in o.name:
            o.data.materials.clear()
            o.data.materials.append(m)


def montrer(coupe):
    for o in bpy.data.objects:
        if '~' in o.name:
            o.hide_render = o.name.split('~')[1].split('.')[0] != coupe
