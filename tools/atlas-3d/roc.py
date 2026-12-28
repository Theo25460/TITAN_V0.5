"""La roche des versants. Le relief réel n'a qu'un point tous les 82 m : de près, il ressemble à du plâtre.

Ici, la matière du sol reçoit ce qui manque entre deux points : couloirs, piliers, strates, fissures, dalles et éboulis. Seules les pentes raides en ont ;
l'herbe des replats garde sa douceur, avec un peu de relief. Tout se calcule dans la matière, sans texture et sans un sommet de plus.
Unités de l'objet : 1 = 100 m. Les épaisseurs du relief sont en mètres.
"""
import bpy


def escarper(m, force=1.0):
    N, K = m.node_tree.nodes, m.node_tree.links
    b = N['Principled BSDF']

    def n(genre, entrees=(), **k):
        q = N.new('ShaderNode' + genre)
        for a, v in k.items():
            setattr(q, a, v)
        for i, v in dict(entrees).items():
            if hasattr(v, 'is_output'):
                K.new(v, q.inputs[i])
            else:
                q.inputs[i].default_value = v
        return q
    calc = lambda op, x, y=0., z=0.: n('Math', {0: x, 1: y, 2: z}, operation=op).outputs[0]
    entre = lambda x, a, b_, c=0., d=1.: n('MapRange', {0: x, 1: a, 2: b_, 3: c, 4: d}, interpolation_type='SMOOTHSTEP').outputs[0]

    pos = n('TexCoord').outputs['Object']
    etire = lambda *e: n('VectorMath', {0: pos, 1: e}, operation='MULTIPLY').outputs[0]
    bruit = lambda v, s, d=6., r=.55, **k: n('TexNoise', {'Vector': v, 'Scale': s, 'Detail': d, 'Roughness': r}, **k).outputs['Fac']

    nz = n('SeparateXYZ', {0: n('NewGeometry').outputs['Normal']}).outputs[2]
    tache = bruit(pos, 3.2, 7)
    pente = calc('ADD', nz, calc('MULTIPLY', calc('SUBTRACT', tache, .5), .34))
    roc = entre(pente, .86, .70)                                             # 1 sur la paroi, 0 sur le replat

    # la pierre : piliers et couloirs verticaux, strates presque plates, puis fissures en dalles
    # une paroi casse droit : des fissures presque verticales, à peine gauchies ; trop tordues, elles faisaient des plis de peau
    tord = lambda *e: n('VectorMath', {0: n('TexNoise', {'Vector': pos, 'Scale': 1.6, 'Detail': 3.}).outputs['Color'], 1: e}, operation='MULTIPLY').outputs[0]
    gauchi = n('VectorMath', {0: etire(1, 1, .16), 1: tord(.30, .30, .08)}, operation='ADD').outputs[0]
    couloir = calc('ABSOLUTE', calc('SUBTRACT', bruit(gauchi, 2.6, 4, .48), .5))
    couloir = entre(couloir, 0, .20)                                         # creux étroits, piliers larges
    droit = n('VectorMath', {0: etire(1, 1, .42), 1: tord(.10, .10, .06)}, operation='ADD').outputs[0]
    pan = n('TexVoronoi', {'Vector': droit, 'Scale': 5.5, 'Randomness': .9}, feature='F1', distance='CHEBYCHEV')
    pan = n('SeparateXYZ', {0: pan.outputs['Color']}).outputs[0]              # chaque pan avance ou recule d'un bloc
    couche = bruit(etire(.35, .35, 7.5), 1.5, 8, .62)
    dalle = n('TexVoronoi', {'Vector': droit, 'Scale': 9., 'Randomness': .9}, feature='DISTANCE_TO_EDGE').outputs['Distance']
    fente = calc('MAXIMUM', entre(dalle, 0, .055), entre(bruit(pos, 7., 5), .40, .54))      # une fissure s'interrompt : fermée partout, on dirait de la boue sèche
    fente = calc('SUBTRACT', 1., calc('MULTIPLY', calc('SUBTRACT', 1., fente), calc('POWER', roc, 4.)))      # et jamais dans l'herbe
    grain = bruit(etire(1, 1, 1.8), 26., 8, .66)

    h1 = calc('MULTIPLY_ADD', pan, 3.2, calc('MULTIPLY', couloir, 14.))
    h1 = calc('MULTIPLY_ADD', couche, 13., h1)
    h1 = calc('MULTIPLY_ADD', fente, 1.7, h1)
    h1 = calc('MULTIPLY_ADD', grain, 5.5, h1)
    h2 = calc('MULTIPLY', bruit(pos, 11., 8, .6), 5.)
    haut = n('Mix', {0: roc, 2: h2, 3: h1}, data_type='FLOAT').outputs[0]
    avant = b.inputs['Normal'].links
    bu = n('Bump', {'Strength': .85, 'Distance': force, 'Height': haut})
    if avant:
        K.new(avant[0].from_socket, bu.inputs['Normal'])
    K.new(bu.outputs[0], b.inputs['Normal'])

    # la couleur suit la forme : l'ombre reste dans les creux, la roche fraîche est claire, l'eau laisse des coulures
    creux = calc('MULTIPLY', calc('MULTIPLY_ADD', couloir, .42, .60), calc('MULTIPLY_ADD', fente, .22, .78))
    creux = calc('MULTIPLY', creux, calc('MULTIPLY_ADD', couche, .90, .62))
    creux = calc('MULTIPLY', creux, calc('MULTIPLY_ADD', grain, .60, .72))
    coulure = entre(bruit(etire(1, 1, .05), 7., 6, .6), .56, .72, 1., .62)
    creux = calc('MULTIPLY', calc('MULTIPLY', creux, coulure), 1.38)                # l'albédo moyen reste celui du relief
    pre = calc('MULTIPLY_ADD', bruit(pos, 14., 7, .62), .9, .55)
    ton = n('Mix', {0: roc, 2: pre, 3: creux}, data_type='FLOAT').outputs[0]
    fond = b.inputs['Base Color'].links[0].from_socket
    teinte = n('Mix', data_type='RGBA')
    K.new(tache, teinte.inputs[0])
    teinte.inputs[6].default_value, teinte.inputs[7].default_value = (.94, 1.0, 1.07, 1), (1.04, 1.0, .91, 1)
    c1 = n('VectorMath', {0: fond, 3: ton}, operation='SCALE').outputs[0]
    c2 = n('VectorMath', {0: c1, 1: teinte.outputs[2]}, operation='MULTIPLY').outputs[0]
    K.new(c2, b.inputs['Base Color'])
    return m


def pierre_brute(m, ech=1.0, lichen=1.0):
    """Une pierre dressée ou taillée, vue de près : grain, éclats, fissures qui s'arrêtent, coulures et lichens. Unité de l'objet : le mètre."""
    N, K = m.node_tree.nodes, m.node_tree.links
    b = N['Principled BSDF']

    def n(genre, entrees=(), **k):
        q = N.new('ShaderNode' + genre)
        for a, v in k.items():
            setattr(q, a, v)
        for i, v in dict(entrees).items():
            if hasattr(v, 'is_output'):
                K.new(v, q.inputs[i])
            else:
                q.inputs[i].default_value = v
        return q
    calc = lambda op, x, y=0., z=0.: n('Math', {0: x, 1: y, 2: z}, operation=op).outputs[0]
    entre = lambda x, a, b_, c=0., d=1.: n('MapRange', {0: x, 1: a, 2: b_, 3: c, 4: d}, interpolation_type='SMOOTHSTEP').outputs[0]
    obj = n('ObjectInfo').outputs['Random']                                    # deux pierres voisines n'ont pas les mêmes taches
    pos = n('VectorMath', {0: n('TexCoord').outputs['Object'], 1: n('CombineXYZ', {0: calc('MULTIPLY', obj, 37.), 1: calc('MULTIPLY', obj, 11.), 2: 0.}).outputs[0]}, operation='ADD').outputs[0]
    pos = n('VectorMath', {0: pos, 3: 1 / ech}, operation='SCALE').outputs[0]
    etire = lambda *e: n('VectorMath', {0: pos, 1: e}, operation='MULTIPLY').outputs[0]
    bruit = lambda v, s, d=6., r=.55: n('TexNoise', {'Vector': v, 'Scale': s, 'Detail': d, 'Roughness': r}).outputs['Fac']

    tors = n('VectorMath', {0: pos, 1: n('VectorMath', {0: n('TexNoise', {'Vector': pos, 'Scale': 2.2, 'Detail': 4.}).outputs['Color'], 1: (.30, .30, .20)}, operation='MULTIPLY').outputs[0]}, operation='ADD').outputs[0]
    eclat = n('TexVoronoi', {'Vector': tors, 'Scale': 6.5, 'Randomness': 1.}, feature='F1').outputs['Distance']
    joint = n('TexVoronoi', {'Vector': n('VectorMath', {0: tors, 1: (1, 1, .55)}, operation='MULTIPLY').outputs[0], 'Scale': 2.6, 'Randomness': 1.}, feature='DISTANCE_TO_EDGE').outputs['Distance']
    fente = calc('MAXIMUM', entre(joint, .002, .022), entre(bruit(pos, 3.1, 4), .43, .53))
    grain = bruit(pos, 34., 9, .70)
    gros = bruit(etire(1, 1, 1.5), 7., 9, .62)
    trou = entre(bruit(pos, 58., 3, .5), .30, .42)                             # piqûres de la pluie

    h = calc('MULTIPLY', gros, .050)
    h = calc('MULTIPLY_ADD', eclat, .030, h)
    h = calc('MULTIPLY_ADD', fente, .014, h)
    h = calc('MULTIPLY_ADD', grain, .012, h)
    h = calc('MULTIPLY_ADD', trou, .003, h)
    bu = n('Bump', {'Strength': .95, 'Distance': 1.0 * ech, 'Height': h})
    K.new(bu.outputs[0], b.inputs['Normal'])

    ton = calc('MULTIPLY', calc('MULTIPLY_ADD', fente, .45, .55), calc('MULTIPLY_ADD', grain, .80, .60))
    ton = calc('MULTIPLY', ton, calc('MULTIPLY_ADD', gros, .90, .55))
    ton = calc('MULTIPLY', ton, entre(bruit(etire(1, 1, .10), 6., 6, .6), .54, .72, 1., .66))                     # l'eau coule du sommet
    fond = b.inputs['Base Color'].links[0].from_socket if b.inputs['Base Color'].links else None
    c = n('VectorMath', {0: fond if fond else tuple(b.inputs['Base Color'].default_value[:3]), 3: calc('MULTIPLY', ton, 1.06)}, operation='SCALE').outputs[0]
    haut = n('SeparateXYZ', {0: n('NewGeometry').outputs['Normal']}).outputs[2]
    for col, e, a, d in (((.235, .240, .190, 1), 4.6, .57, .72), ((.300, .190, .060, 1), 9.0, .66, .50), ((.050, .062, .024, 1), 3.4, .60, .80)):      # lichen gris, lichen orangé, mousse
        k = entre(calc('MULTIPLY_ADD', bruit(pos, 40., 5, .7), .16, calc('SUBTRACT', bruit(pos, e, 5, .6), .08)), a, a + .035)
        if col[1] < .1:
            k = calc('MULTIPLY', k, entre(haut, -.1, .55))
        c = n('Mix', {0: calc('MULTIPLY', k, d * lichen), 6: c, 7: col}, data_type='RGBA').outputs[2]
    K.new(c, b.inputs['Base Color'])
    return m
