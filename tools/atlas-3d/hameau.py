"""Le hameau de l'Aube (mission F24) : un seul lieu, une seule caméra, dix états, des saisons et des heures.

usage : hameau.py fond ambiance...                 le lointain (montagnes, lac, ciel), une fois par ambiance, dans travail/
        hameau.py village etat-ambiance[-habitant] [--echelle E] [--spp N] [--zone x0,y0,x1,y1]
Le lointain est un panorama calculé sur le vrai relief ; le village proche le voit et le reflète. Ainsi un essai du village ne recharge pas
la montagne. D'un état à l'autre, rien ne bouge sauf ce qui a été bâti : même terrain, même graine, même caméra. Unités : mètres.
La caméra est au-dessus du chemin, à OEIL mètres du sol du village, et regarde vers +Y, vers le lac. Aucune image générée par une IA, aucune photo.
"""
from communs import *
import json

import bpy
import bmesh
from mathutils import Vector
from human import mat, tube, mesh, grid
from decors import *
from amenager import DECORS, amenager
from ouvrages import matiere_fenetre, fumee, salir, tas_de_pierres, tas_de_bois, bucher, guirlande
from scipy.ndimage import gaussian_filter

L, H = 1080, 1350
OEIL, RECUL, LAC = 13.6, -8.0, -3.1
LON, LAT = (-46, 46), (-4, 40)                       # ce que couvre le panorama, en degrés

# ------------------------------------------------------------------ les ambiances : d'où vient la lumière, et sa couleur
# soleil : élévation, azimut (0 devant nous, 90 à droite, 180 dans le dos), force, couleur, diamètre
# vitres : l'éclat des fenêtres. De jour, une lampe se devine derrière le carreau, elle n'éclaire pas la façade.
AMB = {
    'matin': dict(soleil=(21, 118, 9.4, (1, .70, .44), .03), ciel=[(0, (.86, .66, .52)), (.10, (.62, .60, .62)), (.35, (.34, .45, .60)), (1, (.12, .22, .40))],
                  fond=1.0, appoint=.82, brume=(.62, .60, .60), portee=21000, pres=4200, expo=.75, saison='printemps', vitres=.55),
    'jour': dict(soleil=(40, 138, 5.4, (1, .86, .68), .02), ciel=[(0, (.66, .74, .82)), (.12, (.44, .60, .80)), (.4, (.22, .40, .70)), (1, (.08, .20, .46))],
                 fond=1.0, appoint=.85, brume=(.55, .64, .74), portee=30000, pres=6000, expo=.25, saison='ete', vitres=.32),
    'soir': dict(soleil=(15, 66, 5.6, (1, .52, .25), .03), ciel=[(0, (1.0, .56, .28)), (.09, (.80, .47, .33)), (.26, (.44, .38, .44)), (.6, (.17, .22, .36)), (1, (.07, .11, .22))],
                 fond=.86, appoint=1.75, brume=(.62, .42, .34), portee=19000, pres=3800, expo=1.12, saison='automne'),
    'nuit': dict(soleil=(34, 118, .85, (.55, .70, 1), .03), ciel=[(0, (.050, .078, .125)), (.15, (.026, .046, .085)), (.5, (.010, .020, .046)), (1, (.004, .009, .026))],
                 fond=1.35, appoint=2.3, brume=(.030, .050, .080), portee=19000, pres=4500, expo=1.38, saison='ete', etoiles=.9),
    'hiver': dict(soleil=(13, 108, 4.0, (1, .70, .48), .03), ciel=[(0, (.88, .72, .64)), (.10, (.66, .66, .72)), (.35, (.40, .50, .66)), (1, (.16, .26, .46))],
                  fond=.95, appoint=.85, brume=(.66, .67, .72), portee=19000, pres=3800, expo=.20, saison='hiver', vitres=.55),
    # La neige sous la lune : elle renvoie la lumière, la nuit est plus claire et plus bleue qu'en été.
    'neige': dict(soleil=(38, 122, .62, (.58, .72, 1), .03), ciel=[(0, (.056, .082, .130)), (.15, (.030, .050, .090)), (.5, (.012, .022, .050)), (1, (.005, .010, .028))],
                  fond=1.15, appoint=1.7, brume=(.036, .056, .088), portee=19000, pres=4500, expo=1.12, saison='hiver', etoiles=.9),
}
# Les fonds du jeu jouable : le soleil et la lune y sont exactement là où le jeu les place (jeu/monde.js, ASTRES), pour que gens et montagnes aient la même lumière.
for _n, _s in (('matin', (18, 112, 9.0, (1, .72, .46), .02)), ('jour', (50, 212, 5.6, (1, .93, .82), .01)), ('soir', (13, 258, 7.4, (1, .55, .27), .02)), ('nuit', (36, 236, .85, (.55, .70, 1), .02))):
    AMB['jeu-' + _n] = dict(AMB[_n], soleil=_s)
NUITS = ('nuit', 'neige', 'jeu-nuit')


# ------------------------------------------------------------------ le lointain
def fond(amb):
    from scenes import relief
    A = AMB[amb]
    neige = A['saison'] == 'hiver'
    bpy.ops.wm.read_factory_settings(use_empty=True)
    relief('ponton', 277, 15, A['brume'], A['portee'], 4.0)
    import land
    # le terrain à moins de 330 m gênerait la rive modélisée : il disparaît
    o = bpy.data.objects['sol']
    W = np.array(o.matrix_world)
    bpy.context.view_layer.update()
    W = np.array(o.matrix_world)
    bm = bmesh.new()
    bm.from_mesh(o.data)
    P = np.array([v.co[:] for v in bm.verts]) @ W[:3, :3].T + W[:3, 3]
    d = np.hypot(P[:, 0], P[:, 1])
    bmesh.ops.delete(bm, geom=[v for v, q in zip(bm.verts, d) if q < 330], context='VERTS')
    # le bord de la coupe devient une rive : posé sur le cercle, adouci, puis descendu dans l'eau
    Wi = np.linalg.inv(W)
    bord = [v for v in bm.verts if v.is_boundary and math.hypot(*(np.array(v.co) @ W[:2, :3].T + W[:2, 3])) < 460]
    Q = {v: np.array(v.co) @ W[:3, :3].T + W[:3, 3] for v in bord}
    eau = float(bpy.data.objects['eau'].matrix_world.translation.z + bpy.data.objects['eau'].data.vertices[0].co.z * bpy.data.objects['eau'].matrix_world[2][2])
    for v, q in Q.items():
        q[:2] *= 330 / math.hypot(q[0], q[1])
        q[2] = max(q[2], eau - 14)
    for _ in range(12):
        N = {v: np.mean([Q[e.other_vert(v)] for e in v.link_edges if e.is_boundary and e.other_vert(v) in Q] or [Q[v]], 0) for v in bord}
        for v in bord:
            Q[v] = Q[v] * .5 + N[v] * .5
    for v in bord:
        v.co = Q[v] @ Wi[:3, :3].T + Wi[:3, 3]
    bas = bmesh.ops.extrude_edge_only(bm, edges=[e for e in bm.edges if e.is_boundary and e.verts[0] in Q and e.verts[1] in Q])
    for v in bas['geom']:
        if isinstance(v, bmesh.types.BMVert):
            q = np.array(v.co) @ W[:3, :3].T + W[:3, 3]
            q[:2] *= 1 - min(.22, .05 + max(0, q[2] - eau) / 700)
            q[2] = eau - 25
            v.co = q @ Wi[:3, :3].T + Wi[:3, 3]
    bm.to_mesh(o.data)
    bm.free()
    q = bpy.data.objects.get('foret')
    if q:
        W = np.array(q.matrix_world)
        me = q.data
        P = np.zeros(len(me.vertices) * 3)
        me.vertices.foreach_get('co', P)
        P = P.reshape(-1, 3)
        S = np.zeros(len(P))
        me.attributes['sc'].data.foreach_get('value', S)
        D = P @ W[:3, :3].T + W[:3, 3]
        S[np.hypot(D[:, 0], D[:, 1]) < 420] = 0
        me.attributes['sc'].data.foreach_set('value', S)
    if neige:
        enneiger(['sol', 'sapin'], {'sapin': .35}, force=.95)
    ciel_degrade(A['ciel'], 1.0, etoiles=A.get('etoiles', 0), voie=.10 if A.get('etoiles') else 0)
    el, az, e, c, a = A['soleil']
    sun(el, az, e, c, a)
    co = bpy.data.cameras.new('pano')
    co.type, co.panorama_type = 'PANO', 'EQUIRECTANGULAR'
    co.longitude_min, co.longitude_max, co.latitude_min, co.latitude_max = (math.radians(v) for v in (*LON, *LAT))
    co.clip_end = 60000
    ob = bpy.data.objects.new('pano', co)
    ob.rotation_euler = (math.radians(90), 0, 0)
    bpy.context.scene.collection.objects.link(ob)
    bpy.context.scene.camera = ob
    k = int(os.environ.get('FOND_FINESSE', 30))                                # 8 pour un essai
    sc = reglages_rendu((LON[1] - LON[0]) * k, (LAT[1] - LAT[0]) * k, 24)
    sc.render.image_settings.file_format = 'OPEN_EXR'
    sc.render.image_settings.color_depth = '16'
    rendre(travail(f'hameau-fond-{amb}{"" if k == 30 else "-essai"}.exr'))


def detailler(m):
    """La paroi vue de loin : veines, fissures et éboulis que le relief mesuré ne donne pas."""
    N, K = m.node_tree.nodes, m.node_tree.links
    b = N['Principled BSDF']
    e = b.inputs['Base Color']
    tc, mp, n1, n2, r1, mu, bu = [N.new('ShaderNode' + k) for k in ('TexCoord', 'Mapping', 'TexNoise', 'TexNoise', 'ValToRGB', 'MixRGB', 'Bump')]
    mp.inputs['Scale'].default_value = (1, 1, .38)
    mp.inputs['Rotation'].default_value = (.10, .16, 0)
    K.new(tc.outputs['Object'], mp.inputs[0])
    n1.inputs['Scale'].default_value, n1.inputs['Detail'].default_value, n1.inputs['Roughness'].default_value = 5.5, 14, .68
    n1.inputs['Distortion'].default_value = .5
    K.new(mp.outputs[0], n1.inputs['Vector'])
    c = r1.color_ramp.elements
    c[0].position, c[1].position = .33, .66
    c[0].color, c[1].color = (.34, .36, .40, 1), (1.45, 1.40, 1.32, 1)
    K.new(n1.outputs['Fac'], r1.inputs[0])
    mu.blend_type = 'MULTIPLY'
    mu.inputs[0].default_value = .85
    K.new(e.links[0].from_socket, mu.inputs[1])
    K.new(r1.outputs[0], mu.inputs[2])
    K.new(mu.outputs[0], e)
    n2.inputs['Scale'].default_value, n2.inputs['Detail'].default_value, n2.inputs['Roughness'].default_value = 3.0, 14, .66
    K.new(mp.outputs[0], n2.inputs['Vector'])
    bu.inputs['Strength'].default_value, bu.inputs['Distance'].default_value = 1.0, .42
    K.new(n2.outputs['Fac'], bu.inputs['Height'])
    K.new(b.inputs['Normal'].links[0].from_socket, bu.inputs['Normal'])
    K.new(bu.outputs[0], b.inputs['Normal'])


def laver_cascade(im):
    """La cascade du relief a la couleur d'un lac ; une eau qui tombe est blanche, à peine bleue."""
    a = np.empty(len(im.pixels), np.float32)
    im.pixels.foreach_get(a)
    a = a.reshape(im.size[1], im.size[0], 4)
    r, v, b = a[..., 0], a[..., 1], a[..., 2]
    g = r * .3 + v * .59 + b * .11
    k = np.clip((np.minimum(v, b) / np.maximum(r, 1e-6) - 1.18) / .22, 0, 1) * (np.abs(v - b) < .24 * b) * np.clip(g / np.median(g) * 1.6 - .5, 0, 1)
    k = gaussian_filter(k.astype(np.float32), .8)[..., None]
    a[..., :3] = a[..., :3] * (1 - k) + g[..., None] * np.array([1.22, 1.30, 1.34], np.float32) * k
    print('cascade :', round(float((k > .5).mean() * 100), 2), '% du lointain')
    im.pixels.foreach_set(a.ravel())
    im.update()


def monde(A, amb):
    """Le ciel du village : dégradé pour la lumière diffuse, panorama pour l'œil et pour les reflets."""
    w = ciel_degrade(A['ciel'], A['appoint'], etoiles=0)
    N, K = w.node_tree.nodes, w.node_tree.links
    out = [n for n in N if n.type == 'OUTPUT_WORLD'][0]
    b0 = N['Background']
    tc, sp = N.new('ShaderNodeTexCoord'), N.new('ShaderNodeSeparateXYZ')
    K.new(tc.outputs['Generated'], sp.inputs[0])

    def calc(op, a, b=0.0, c=0.0):
        n = N.new('ShaderNodeMath')
        n.operation = op
        for i, v in enumerate((a, b, c)):
            if hasattr(v, 'links'):
                K.new(v, n.inputs[i])
            else:
                n.inputs[i].default_value = v
        return n.outputs[0]
    lon = calc('ARCTAN2', sp.outputs['X'], sp.outputs['Y'])
    lat = calc('ARCSINE', sp.outputs['Z'])
    u = calc('DIVIDE', calc('SUBTRACT', lon, math.radians(LON[0])), math.radians(LON[1] - LON[0]))
    v = calc('DIVIDE', calc('SUBTRACT', lat, math.radians(LAT[0])), math.radians(LAT[1] - LAT[0]))
    cb = N.new('ShaderNodeCombineXYZ')
    K.new(u, cb.inputs[0])
    K.new(v, cb.inputs[1])
    im = N.new('ShaderNodeTexImage')
    im.image = bpy.data.images.load(travail(f'hameau-fond-{amb}.exr'))
    im.extension = 'EXTEND'
    laver_cascade(im.image)
    K.new(cb.outputs[0], im.inputs[0])
    b1 = N.new('ShaderNodeBackground')
    K.new(im.outputs[0], b1.inputs[0])
    b1.inputs[1].default_value = A['fond']
    lp, mx = N.new('ShaderNodeLightPath'), N.new('ShaderNodeMixShader')
    K.new(calc('MAXIMUM', lp.outputs['Is Camera Ray'], calc('MAXIMUM', lp.outputs['Is Glossy Ray'], lp.outputs['Is Transmission Ray'])), mx.inputs[0])
    K.new(b0.outputs[0], mx.inputs[1])
    K.new(b1.outputs[0], mx.inputs[2])
    K.new(mx.outputs[0], out.inputs[0])


# ------------------------------------------------------------------ matières
def enneiger(noms, part=None, force=1.0, seuil=(.42, .72)):
    """La neige se pose sur ce qui regarde le ciel : mélange selon la normale du monde, bord rongé par le bruit."""
    for m in list(bpy.data.materials):
        base = m.name.split('.')[0]
        if base.startswith('dedans-'):
            continue
        if not (noms is None or base in noms or any(k.endswith('*') and base.startswith(k[:-1]) for k in noms)) or not m.use_nodes:
            continue
        b = m.node_tree.nodes.get('Principled BSDF')
        if not b:
            continue
        N, K = m.node_tree.nodes, m.node_tree.links
        e = b.inputs['Base Color']
        ge, sp, tc, no, mr, ad, mu, mx = [N.new('ShaderNode' + k) for k in ('NewGeometry', 'SeparateXYZ', 'TexCoord', 'TexNoise', 'MapRange', 'Math', 'Math', 'MixRGB')]
        K.new(ge.outputs['Normal'], sp.inputs[0])
        no.inputs['Scale'].default_value, no.inputs['Detail'].default_value = 1.3, 8
        K.new(ge.outputs['Position'], no.inputs['Vector'])
        ad.operation = 'MULTIPLY_ADD'
        K.new(no.outputs['Fac'], ad.inputs[0])
        ad.inputs[1].default_value = .55
        K.new(sp.outputs['Z'], ad.inputs[2])
        mr.interpolation_type = 'SMOOTHSTEP'
        mr.inputs['From Min'].default_value, mr.inputs['From Max'].default_value = seuil[0] + .27, seuil[1] + .27
        K.new(ad.outputs[0], mr.inputs['Value'])
        mu.operation = 'MULTIPLY'
        mu.inputs[1].default_value = (part or {}).get(base, force)
        K.new(mr.outputs[0], mu.inputs[0])
        if e.links:
            K.new(e.links[0].from_socket, mx.inputs['Color1'])
        else:
            mx.inputs['Color1'].default_value = e.default_value
        mx.inputs['Color2'].default_value = (.80, .84, .90, 1)
        K.new(mu.outputs[0], mx.inputs['Fac'])
        K.new(mx.outputs[0], e)


def voiler(m, col, echelle, seuil, larg=.12, detail=9, haut=None, relief=0.0):
    """Une seconde matière par-dessus la première, là où le bruit dépasse le seuil : enduit qui s'écaille, mousse, lichen.
    haut=(z0, z1) : la couche gagne vers le haut (z1 > z0) ou vers le bas."""
    N, K = m.node_tree.nodes, m.node_tree.links
    b = N['Principled BSDF']
    e = b.inputs['Base Color']
    tc, no, mr, mx = [N.new('ShaderNode' + k) for k in ('TexCoord', 'TexNoise', 'MapRange', 'MixRGB')]
    K.new(tc.outputs['Object'], no.inputs['Vector'])
    no.inputs['Scale'].default_value, no.inputs['Detail'].default_value, no.inputs['Roughness'].default_value = echelle, detail, .62
    v = no.outputs['Fac']
    if haut:
        sp, mh, ad = N.new('ShaderNodeSeparateXYZ'), N.new('ShaderNodeMapRange'), N.new('ShaderNodeMath')
        K.new(tc.outputs['Object'], sp.inputs[0])
        mh.inputs['From Min'].default_value, mh.inputs['From Max'].default_value = haut
        mh.inputs['To Min'].default_value, mh.inputs['To Max'].default_value = -.34, .10
        K.new(sp.outputs['Z'], mh.inputs['Value'])
        ad.operation = 'ADD'
        K.new(v, ad.inputs[0])
        K.new(mh.outputs[0], ad.inputs[1])
        v = ad.outputs[0]
    mr.interpolation_type = 'SMOOTHSTEP'
    mr.inputs['From Min'].default_value, mr.inputs['From Max'].default_value = seuil - larg / 2, seuil + larg / 2
    K.new(v, mr.inputs['Value'])
    n2, r2 = N.new('ShaderNodeTexNoise'), N.new('ShaderNodeValToRGB')
    n2.inputs['Scale'].default_value, n2.inputs['Detail'].default_value = 3.4, 10
    K.new(tc.outputs['Object'], n2.inputs['Vector'])
    r2.color_ramp.elements[0].position, r2.color_ramp.elements[1].position = .30, .70
    r2.color_ramp.elements[0].color = (*[c * .66 for c in col], 1)
    r2.color_ramp.elements[1].color = (*[min(1, c * 1.18) for c in col], 1)
    K.new(n2.outputs['Fac'], r2.inputs[0])
    K.new(mr.outputs[0], mx.inputs['Fac'])
    K.new(e.links[0].from_socket, mx.inputs['Color1'])
    K.new(r2.outputs[0], mx.inputs['Color2'])
    K.new(mx.outputs[0], e)
    if relief:
        bu = N.new('ShaderNodeBump')
        bu.inputs['Strength'].default_value, bu.inputs['Distance'].default_value = .8, relief
        K.new(mr.outputs[0], bu.inputs['Height'])
        av = b.inputs['Normal'].links
        if av:
            K.new(av[0].from_socket, bu.inputs['Normal'])
        K.new(bu.outputs[0], b.inputs['Normal'])
    return m


def piece(m, bas=.42, haut=1.62):
    """Chaque bardeau a sa teinte."""
    N, K = m.node_tree.nodes, m.node_tree.links
    e = N['Principled BSDF'].inputs['Base Color']
    q = [n for n in N if n.type == 'TEX_NOISE'][0]
    q.inputs['Scale'].default_value = .9
    ge, mr, mu = [N.new('ShaderNode' + k) for k in ('NewGeometry', 'MapRange', 'MixRGB')]
    K.new(ge.outputs['Random Per Island'], mr.inputs['Value'])
    mr.inputs['To Min'].default_value, mr.inputs['To Max'].default_value = bas, haut
    mu.blend_type = 'MULTIPLY'
    mu.inputs[0].default_value = 1
    K.new(e.links[0].from_socket, mu.inputs[1])
    K.new(mr.outputs[0], mu.inputs[2])
    K.new(mu.outputs[0], e)


def stries(m):
    """Le chaume : des brins dans le sens de la pente, des coulées plus sombres."""
    N, K = m.node_tree.nodes, m.node_tree.links
    tc = [n for n in N if n.type == 'TEX_COORD'][0]
    for n in [n for n in N if n.type == 'TEX_NOISE']:
        mp = N.new('ShaderNodeMapping')
        fin = n.inputs['Scale'].default_value > 20
        mp.inputs['Scale'].default_value = (1, .06, .06) if fin else (1.0, .16, .16)
        n.inputs['Scale'].default_value = 70 if fin else 2.2
        K.new(tc.outputs['Object'], mp.inputs[0])
        K.new(mp.outputs[0], n.inputs['Vector'])
    b = [n for n in N if n.type == 'BUMP'][0]
    b.inputs['Distance'].default_value = .02


def matieres(A):
    M = matieres_batiment()
    M['fe'], M['vitres'] = matiere_fenetre(A.get('vitres', 1.0)), A.get('vitres', 1.0)
    M['bo'].node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .8
    M['tete'] = voiler(mat('moellon', (.265, .240, .200), .94, bump=1, scale=12, var=.30), (.090, .100, .040), 2.2, .58)
    M['ruine'] = matiere_mur()
    M['ruine'].name = 'mur-ruine'
    voiler(voiler(M['ruine'], (.070, .082, .030), 1.1, .57, .16), (.36, .35, .29), 7, .66, .08)
    for k, c, s in (('enduit', (.56, .47, .34), .43), ('enduit-ocre', (.52, .33, .17), .42), ('enduit-blanc', (.62, .57, .48), .40)):
        M[k] = matiere_mur()
        M[k].name = k
        voiler(M[k], c, 1.15, s, .035, 10, (-1.6, -.2), .018)
    M['ba'], M['bn'] = (mat(k, v, .86, bump=.8, scale=12, var=.14) for k, v in (('bardeau', (.112, .096, .080)), ('bardeau-neuf', (.215, .150, .092))))
    for k in ('ba', 'bn'):
        piece(M[k])
    M['paille'] = mat('paille', (.205, .162, .100), .95, bump=1, scale=40, var=.17)
    M['paille-neuve'] = mat('paille-neuve', (.350, .255, .130), .92, bump=1, scale=40, var=.15)
    for k in ('paille', 'paille-neuve'):
        stries(M[k])
    voiler(M['paille'], (.085, .098, .036), .75, .60, .20)                 # la mousse gagne le vieux chaume
    M['pave'] = mat('pave', (.250, .230, .200), .88, bump=1, scale=9, var=.30)
    M['terre'] = mat('terre', (.095, .066, .042), .97, bump=1, scale=16, var=.4)
    M['noirci'] = mat('noirci', (.045, .036, .030), .95, bump=1, scale=9, var=.4)
    return M


# ------------------------------------------------------------------ le terrain
CHEMIN = [(2.6, 3), (1.5, 9), (-.4, 15), (-.7, 20), (.2, 26), (.5, 31), (-.4, 38), (-.9, 46), (-6.2, 52.5), (-12.6, 57.4)]
BRANCHES = [[(.4, 28), (3.0, 29.0), (4.7, 29.6)], [(-.4, 25.5), (-2.4, 26.2), (-4.2, 26.0)], [(-1.0, 42), (-3.0, 42.6), (-4.8, 42.4)], [(-.4, 38), (1.8, 42.5), (4.6, 43.6), (7.6, 43.2)], [(-.8, 45), (-.4, 48.2)]]
PLACE = (.5, 29.5)
PONTON = (-14.0, 57.0)
TERTRES = [(-6.0, 25.6, 5.6, .25), (6.7, 31.0, 5.0, .10), (-4.6, 45.0, 4.6, -.95), (9.6, 46.6, 5.2, 1.0), (.8, 50.6, 2.8, -1.5)]


def distance(X, Y, P):
    d = np.full(np.shape(X), 1e9)
    for (x0, y0), (x1, y1) in zip(P, P[1:]):
        t = np.clip(((X - x0) * (x1 - x0) + (Y - y0) * (y1 - y0)) / ((x1 - x0) ** 2 + (y1 - y0) ** 2), 0, 1)
        d = np.minimum(d, np.hypot(X - x0 - t * (x1 - x0), Y - y0 - t * (y1 - y0)))
    return d


def hauteur(X, Y):
    X, Y = np.asarray(X, float), np.asarray(Y, float)
    z = np.interp(Y, [-5, 6, 12, 19, 27, 34, 46, 55, 59.5, 63, 90], [3.6, 2.7, 1.5, .5, .1, -.15, -1.35, -2.35, -2.95, -4.2, -9])
    cote = 1 - .82 * np.clip((Y - 44) / 10, 0, 1)                             # les talus s'effacent vers la rive : le ponton se voit
    z = z + (np.clip(-X - 9.5, 0, 40) ** 1.25 * .20 + np.clip(X - 10, 0, 40) ** 1.25 * .17) * cote
    z = z + (.10 * bruit2(X, Y, .42, 3) + .035 * bruit2(X, Y, 1.7, 8)) * np.clip((62 - Y) / 6, 0, 1)
    for x, y, r, h in TERTRES:
        w = np.exp(-(np.clip(np.hypot(X - x, Y - y) - r * .72, 0, 99) / 1.3) ** 2)
        z = z * (1 - w) + h * w
    w = np.exp(-(np.clip(np.hypot(X - PLACE[0], Y - PLACE[1]) - 2.6, 0, 99) / 1.6) ** 2)
    z = z * (1 - w) + 0 * w
    return z - .07 * np.exp(-(distance(X, Y, CHEMIN) / .8) ** 4)


def h(x, y):
    return float(hauteur(np.array([x]), np.array([y]))[0])


# ------------------------------------------------------------------ végétation
def limbes(c, a, b, long_, large, forme=((.0, .20, .52, .80), (.62, 1., .62)), graine=0):
    """De vraies feuilles : un limbe ovale et pointu, plié sur sa nervure et arqué, au lieu d'un losange plat. c : centres ; a, b : axes ; onze points par feuille."""
    r = np.random.default_rng(7000 + graine)
    n = len(c)
    nn = np.cross(a, b)
    nn *= np.where(nn[:, 2:] < 0, -1, 1)
    pli, arc = r.uniform(.12, .45, (n, 1)), r.uniform(.05, .55, (n, 1))
    tors = r.normal(0, .18, (n, 1))
    ligne = lambda u: c + a * long_ * (2 * u - 1) - nn * long_ * arc * (2 * u - .7) ** 2
    V = [ligne(forme[0][0])]
    for u, w in zip(forme[0][1:], forme[1]):
        m = ligne(u)
        l = large * w
        V += [m + b * l * (1 + tors) + nn * l * pli, m, m - b * l * (1 - tors) + nn * l * pli]
    V.append(ligne(1.))
    V = np.stack(V, 1).reshape(-1, 3)
    G = [(0, 2, 1), (0, 3, 2), (1, 2, 5, 4), (2, 3, 6, 5), (4, 5, 8, 7), (5, 6, 9, 8), (7, 8, 10), (8, 9, 10)]
    return V, [tuple(11 * i + q for q in f) for i in range(n) for f in G], len(G)


def feuillus(haut=7.5, graine=0, feuilles=(.090, .130, .035), dense=1.0, etale=1.0, nom='feuillu', fleurs=None):
    """Arbre à feuilles : charpente récursive, rameaux, feuilles en petites lames. dense=0 : l'arbre nu."""
    r = np.random.default_rng(graine)
    V, F, S, bouts = [], [], [], []

    def tuyau(P, rr, n):
        k = len(V)
        P = np.array(P)
        T = np.gradient(P, axis=0)
        for i, (p, q) in enumerate(zip(P, rr)):
            t = T[i] / (np.linalg.norm(T[i]) + 1e-9)
            u = np.cross(t, [.31, .11, .94] if abs(t[2]) < .9 else [1, 0, 0])
            u /= np.linalg.norm(u)
            v = np.cross(t, u)
            for j in range(n):
                a = j / n * PI2
                V.append(p + (u * math.cos(a) + v * math.sin(a)) * q)
        for i in range(len(P) - 1):
            for j in range(n):
                F.append((k + i * n + j, k + i * n + (j + 1) % n, k + (i + 1) * n + (j + 1) % n, k + (i + 1) * n + j))
                S.append(0)

    def pousse(p, d, lo, ra, niv):
        m = 7 if niv < 2 else 5
        P, q = [p], d.copy()
        for i in range(m - 1):
            q = q + r.normal(0, .10 + .035 * niv, 3) + np.array([0, 0, .055 if niv < 3 else -.02])
            q /= np.linalg.norm(q)
            P.append(P[-1] + q * lo / (m - 1))
        P = np.array(P)
        tuyau(P, ra * (1 - np.linspace(0, .45, m)), (12, 9, 6, 4, 3, 3)[niv])
        if niv >= 4:
            bouts.extend(P[1:])
            return
        for i in range((5, 5, 5, 4)[niv]):
            t = r.uniform(.42, 1) if niv else r.uniform(.62, 1)
            o = np.array([np.interp(t, np.linspace(0, 1, m), P[:, k]) for k in range(3)])
            a = i * 2.4 + r.uniform(-.5, .5)
            u = np.cross(q, [.3, .2, .9])
            u /= np.linalg.norm(u)
            v = np.cross(q, u)
            ou = r.uniform(.55, 1.0) * etale
            e = q * math.cos(ou) + (u * math.cos(a) + v * math.sin(a)) * math.sin(ou)
            pousse(o, e / np.linalg.norm(e), lo * r.uniform(.56, .78), ra * r.uniform(.42, .58), niv + 1)
        pousse(P[-1], q, lo * .66, ra * .54, niv + 1)
    R0 = haut * .028
    tuyau([(0, 0, -.2), (0, 0, .05), (0, 0, .5)], [R0 * 1.8, R0 * 1.5, R0 * 1.06], 12)
    pousse(np.array([0, 0, .45]), np.array([r.normal(0, .05), r.normal(0, .05), 1.0]), haut * .33, R0, 0)
    B = np.array(bouts)
    n = int(len(B) * 5 * dense)
    if n:
        c = B[r.integers(0, len(B), n)] + r.normal(0, .085 * haut / 7, (n, 3))
        a, b = r.normal(0, 1, (n, 3)), r.normal(0, 1, (n, 3))
        a /= np.linalg.norm(a, axis=1, keepdims=True)
        b = np.cross(a, b)
        b /= np.linalg.norm(b, axis=1, keepdims=True)
        t = r.uniform(.050, .085, (n, 1)) * (haut / 7) ** .5
        k = len(V)
        v_, f_, g_ = limbes(c, a, b, t * 1.08, t * .60, graine=graine)
        V.extend(v_)
        F.extend(tuple(k + q for q in f) for f in f_)
        S.extend(np.repeat([(2 if fleurs and x < fleurs[1] else 1) for x in r.random(n)], g_).tolist())
    me = bpy.data.meshes.new(nom)
    me.from_pydata([tuple(v) for v in V], [], F)
    me.materials.append(bpy.data.materials.get('ecorce') or mat('ecorce', (.115, .088, .064), .95, bump=1, scale=8, var=.35))
    me.materials.append(feuillage(f'feuilles-{nom}', feuilles))
    if fleurs:
        me.materials.append(feuillage(f'petales-{nom}', fleurs[0]))
    me.polygons.foreach_set('material_index', S)
    me.update()
    o = bpy.data.objects.new(nom, me)
    bpy.context.scene.collection.objects.link(o)
    return o


def feuillage(nom, col):
    """Feuille : couleur inégale et lumière qui traverse."""
    m = mat(nom, col, .65, var=.34)
    b = m.node_tree.nodes['Principled BSDF']
    n = [q for q in m.node_tree.nodes if q.type == 'TEX_NOISE'][0]
    n.inputs['Scale'].default_value = 2.2
    N, K = m.node_tree.nodes, m.node_tree.links
    tr, mx = N.new('ShaderNodeBsdfTranslucent'), N.new('ShaderNodeMixShader')
    K.new(b.inputs['Base Color'].links[0].from_socket, tr.inputs[0])
    mx.inputs[0].default_value = .38
    out = [q for q in N if q.type == 'OUTPUT_MATERIAL'][0]
    K.new(b.outputs[0], mx.inputs[1])
    K.new(tr.outputs[0], mx.inputs[2])
    K.new(mx.outputs[0], out.inputs[0])
    return m


def lierre(P, N_, taille=.075, m=None, nom='lierre'):
    """Des feuilles plaquées sur des points P de normales N_."""
    r = np.random.default_rng(len(P))
    n = len(P)
    P = P + N_ * r.uniform(.01, .10, (n, 1))
    a = np.cross(N_, r.normal(0, 1, (n, 3)))
    a /= np.linalg.norm(a, axis=1, keepdims=True) + 1e-9
    b = np.cross(a, N_ + r.normal(0, .45, (n, 3)))
    b /= np.linalg.norm(b, axis=1, keepdims=True) + 1e-9
    t = r.uniform(.5, 1.1, (n, 1)) * taille
    V, F, _ = limbes(P, a, b, t * 1.02, t * .80, ((.0, .16, .42, .74), (.85, 1., .55)), n % 97)
    return mesh(nom, V, F, m, smooth=False)


def fleurs_de_pre(nom, col, haut=.32, graine=0, n=6, r0=.021):
    r = np.random.default_rng(graine)
    tige, pet = mat(nom + '-tige', (.085, .110, .035), .85), mat(nom, col, .7, var=.12)
    vs = []
    for v in range(3):
        V, F, S = [], [], []
        for i in range(n):
            x, y, z = r.normal(0, .10), r.normal(0, .10), haut * r.uniform(.6, 1.1)
            k = len(V)
            V += [(x * .4 - .003, y * .4, 0), (x * .4 + .003, y * .4, 0), (x + .002, y, z), (x - .002, y, z)]
            F.append((k, k + 1, k + 2, k + 3))
            S.append(0)
            q, inc = r0 * r.uniform(.7, 1.2), r.normal(0, .5, 2)
            k = len(V)
            V += [(x + q * math.cos(a), y + q * math.sin(a), z + q * (inc[0] * math.cos(a) + inc[1] * math.sin(a)) + .4 * q * (j % 2)) for j, a in enumerate(np.linspace(0, PI2, 8, endpoint=False))]
            F.append(tuple(range(k, k + 8)))
            S.append(1)
        o = mesh(f'{nom}{v}', V, F, tige, smooth=False)
        o.data.materials.append(pet)
        o.data.polygons.foreach_set('material_index', S)
        vs.append(o)
    return collection_cachee(nom, vs)


# ------------------------------------------------------------------ bâtir
def mur_libre(p0, p1, ht, M, ep=.46, z0=0.0, trous=(), graine=0, coiffe=True, m=None, nx=.17, nz=.15):
    """Un mur de moellons au sommet libre. ht(s) : hauteur au point s (mètres depuis p0) ; trous : (s0, s1, z0, z1), avec leurs pierres d'encadrement."""
    r = np.random.default_rng(graine)
    p0, p1 = np.array(p0, float), np.array(p1, float)
    lg = np.linalg.norm(p1 - p0)
    d = (p1 - p0) / lg
    n = np.array([-d[1], d[0]])
    ns = max(2, int(round(lg / nx)))
    S = np.linspace(0, lg, ns + 1)
    hs = np.array([max(0, ht((a + b) / 2) + r.normal(0, .05)) for a, b in zip(S, S[1:])])
    nk = int(math.ceil(hs.max() / nz)) + 1
    plein = np.zeros((ns, nk + 1), bool)
    for i in range(ns):
        s = (S[i] + S[i + 1]) / 2
        for k in range(nk):
            z = (k + .5) * nz
            plein[i, k] = z < hs[i] and not any(a < s < b and c < z < e for a, b, c, e in trous)
    V, F, idx = [], [], {}

    def v(i, k, c):
        if (i, k, c) not in idx:
            j = r.normal(0, .012, 3)
            q = p0 + d * (S[i] + j[0]) + n * (c * ep / 2 + j[1])
            idx[i, k, c] = len(V)
            V.append((q[0], q[1], z0 - (.35 if k == 0 else 0) + k * nz + j[2]))
        return idx[i, k, c]
    g = lambda i, k: 0 <= i < ns and 0 <= k < nk and plein[i, k]
    for i in range(ns):
        for k in range(nk):
            if not plein[i, k]:
                continue
            F += [(v(i, k, -1), v(i + 1, k, -1), v(i + 1, k + 1, -1), v(i, k + 1, -1)), (v(i + 1, k, 1), v(i, k, 1), v(i, k + 1, 1), v(i + 1, k + 1, 1))]
            if not g(i, k + 1):
                F.append((v(i, k + 1, -1), v(i + 1, k + 1, -1), v(i + 1, k + 1, 1), v(i, k + 1, 1)))
            if not g(i - 1, k):
                F.append((v(i, k, 1), v(i, k, -1), v(i, k + 1, -1), v(i, k + 1, 1)))
            if not g(i + 1, k):
                F.append((v(i + 1, k, -1), v(i + 1, k, 1), v(i + 1, k + 1, 1), v(i + 1, k + 1, -1)))
            if k and not g(i, k - 1):
                F.append((v(i, k, 1), v(i + 1, k, 1), v(i + 1, k, -1), v(i, k, -1)))
    o = mesh('mur', V, F, m or M['ruine'], smooth=False)
    if coiffe:
        for i in range(ns):
            if hs[i] > .12 and r.random() < .72 and not any(a < (S[i] + S[i + 1]) / 2 < b and e >= hs[i] - .2 for a, b, c, e in trous):
                q = p0 + d * (S[i] + S[i + 1]) / 2 + n * r.normal(0, .07)
                t = r.uniform(.20, .34)
                k = max(j for j in range(nk) if plein[i, j]) + 1
                roche((q[0], q[1], z0 + k * nz + t * .16), (t * 1.15, ep * r.uniform(.6, .95), t * .72), M['tete'], graine * 97 + i, 3, .12)
    for a, b, c, e in trous:
        for s in (a, b):
            q = p0 + d * s
            boite((q[0], q[1], z0 + (c + e) / 2), (.17, ep + .05, e - c), M['pi'], (0, 0, math.degrees(math.atan2(d[1], d[0]))), .02)
    return o


def ruine(M, L_, l_, H_, R_, graine=0, porte=-1.2, fen=(1.2,), pignon=(1, 0), usure=.5, poutres=True):
    """Une maison sans toit : murs rongés, un pignon encore debout, deux ou trois pannes, des gravats dedans et dehors."""
    r = np.random.default_rng(graine)
    a = r.uniform(0, 6, 4)
    ronge = lambda s, k, lg: H_ * (1 - usure * (.5 + .5 * math.sin(s * 1.15 + a[k])) - .18 * math.sin(s * 3.1 + a[k] * 2) ** 2)
    x0, y0 = L_ / 2, l_ / 2
    tf = [(x + x0 - .42, x + x0 + .42, .95, 1.95) for x in fen]
    mur_libre((-x0, -y0), (x0, -y0), lambda s: max(ronge(s, 0, L_), .3), M, trous=[(porte + x0 - .54, porte + x0 + .54, -.1, 2.0)] + tf, graine=graine + 1)
    mur_libre((-x0, y0), (x0, y0), lambda s: ronge(s, 1, L_) * .95, M, trous=[(x0 - .4, x0 + .4, 1.0, 1.9)], graine=graine + 2)
    for s, k in ((-1, 2), (1, 3)):
        haut = pignon[0 if s < 0 else 1]
        tri = lambda q: H_ + R_ * (1 - abs(q - l_ / 2) / (l_ / 2))
        mur_libre((s * x0, -y0), (s * x0, y0), (lambda q, t=tri, u=k: min(t(q), H_ + R_ * .84 + .15 * math.sin(q * 5)) - .10 * math.sin(q * 4) ** 2) if haut else (lambda q, u=k: ronge(q, u, l_) * .9),
                  M, trous=[(l_ / 2 - .36, l_ / 2 + .36, H_ - .1, H_ + .8)] if haut else (), graine=graine + 3 + k)
    if poutres:
        s = -1 if pignon[0] else 1
        boite((s * (x0 - 1.6), .15, H_ + R_ * .52), (3.6, .17, .18), M['noirci'], (0, s * -26, 6), .02)
        boite((s * (x0 - 1.2), -y0 * .55, H_ * .98), (3.0, .15, .15), M['noirci'], (0, s * -14, -9), .02)
        boite((-s * .6, .4, .75), (3.4, .16, .16), M['noirci'], (0, 24, 34), .02)
    for i in range(46):
        q = r.uniform(.16, .40)
        x, y = r.uniform(-x0 - .7, x0 + .7), (r.uniform(-y0, y0) if i % 3 else (-y0 - abs(r.normal(0, .5)) - .2))
        if abs(x - porte) < .7 and y < -y0 + 1:
            continue
        roche((x, y, q * .15), (q * 1.2, q, q * .75), M['tete'], graine * 300 + i, 3, .13)


def chaume(L_, l_, H_, R_, M, deb=.52, ep=.30, neuf=False, graine=0):
    """Toit de chaume : nappe épaisse et arrondie au faîte, coupée net à l'égout, brins qui dépassent, faîtage lié de baguettes de noisetier."""
    r = np.random.default_rng(graine)
    m = M['paille-neuve' if neuf else 'paille']
    X0 = L_ / 2 + deb * .8
    ang = math.atan2(R_, l_ / 2)
    y1 = l_ / 2 + deb
    pente = lambda y: H_ + R_ - abs(y) * math.tan(ang)
    # section : la pente, adoucie au faîte et relevée d'un rien à l'égout
    q = np.linspace(-1, 1, 90)
    Y_ = q * y1
    Z_ = np.array([H_ + R_ + ep - math.tan(ang) * (math.sqrt(y * y + .30 ** 2) - .12) + .10 * (abs(y) / y1) ** 6 for y in Y_])
    nx = int(2 * X0 / .06)
    X_ = np.linspace(-X0, X0, nx)
    G = np.zeros((nx, 90, 3))
    creux = .10 * (1 - np.cos(np.linspace(0, PI2, nx))) / 2
    st = gaussian_filter(r.normal(0, 1, (nx, 90)), (.8, 6)) * .034 + gaussian_filter(r.normal(0, 1, (nx, 90)), (5, 7)) * .26
    for i, x in enumerate(X_):
        bord = np.clip((X0 - abs(x)) / .22, 0, 1)
        G[i, :, 0] = x
        G[i, :, 1] = Y_
        G[i, :, 2] = Z_ - creux[i] - .13 * (1 - bord) ** 2 + st[i]
    o = grid('chaume', G, m)
    s = o.modifiers.new('t', 'SOLIDIFY')
    s.thickness, s.offset = ep, -1 if o.data.polygons[0].normal.z > 0 else 1
    # brins : le long de la pente, plus nombreux à l'égout et aux rives
    n = 15000
    u = r.uniform(0, 1, n)
    y = np.where(u < .32, y1 - np.abs(r.normal(0, .10, n)), r.uniform(0, y1, n)) * np.where(r.random(n) < .5, -1, 1)
    x = np.where((u > .32) & (u < .42), np.sign(r.normal(0, 1, n)) * (X0 - np.abs(r.normal(0, .05, n))), r.uniform(-X0, X0, n))
    z = np.interp(y, Y_, Z_) - np.interp(x, X_, creux) - .13 * (1 - np.clip((X0 - abs(x)) / .22, 0, 1)) ** 2
    z = np.where(u < .16, z - r.uniform(0, ep * .9, n), z)
    sg = np.sign(y)
    lo = r.uniform(.12, .34, n)
    dy, dz = sg * math.cos(ang) * lo, -math.sin(ang) * lo
    dx, w = r.normal(0, .05, n), r.uniform(.004, .009, n)
    P = np.c_[x, y, z]
    D = np.c_[dx, dy, dz + r.uniform(.0, .035, n)]
    V = np.stack([P + np.c_[-w, 0 * w, .012 + 0 * w], P + np.c_[w, 0 * w, .012 + 0 * w], P + D], 1).reshape(-1, 3)
    mesh('brins', V, [(3 * i, 3 * i + 1, 3 * i + 2) for i in range(n)], m, smooth=False)
    # le faîtage : un bourrelet et son croisillon
    t = np.linspace(-1, 1, 26)
    fa = np.array([[(x_, .62 * v, H_ + R_ + ep + .10 - creux[i] - .62 * abs(v) ** 1.35 * math.tan(ang) * .92 + .02 * math.sin(x_ * 9 + v * 3) - (.05 if abs(v) > .93 else 0)) for v in t] for i, x_ in enumerate(X_)])
    f = grid('faitage', fa, M['paille'])
    f.modifiers.new('t', 'SOLIDIFY').thickness = .07
    no = M['bo']
    zf = lambda x_, v: float(np.interp(x_, X_, H_ + R_ + ep + .125 - creux)) - .62 * abs(v) ** 1.35 * math.tan(ang) * .92
    for s_ in (-1, 1):
        for v in (.42, .86):
            tube('baguette', [(x_, s_ * .62 * v, zf(x_, v)) for x_ in np.linspace(-X0 + .05, X0 - .05, 14)], .013, no)
        for i in range(int(2 * X0 / .34)):
            a, b = -X0 + i * .34, -X0 + (i + 1) * .34
            for p in ((a, b), (b, a)):
                tube('croix', [(p[0] + (p[1] - p[0]) * k, s_ * .62 * (.42 + .44 * k), zf(a, .42 + .44 * k) + .008) for k in (0, .5, 1)], .009, no)
    return ang


def fenetre(M, p, rot, w=.78, hh=.92, lum=True, volets=True, fleurs=None, force=22):
    """Fenêtre à petits carreaux posée au nu du mur ; p : son centre, rot : la façade (0 = vers -Y)."""
    def f():
        boite((0, -.004, 0), (w, .02, hh), M['fe'] if lum else M['no'], biseau=0)
        for a in (-w / 2, w / 2):
            boite((a, -.035, 0), (.08, .10, hh + .12), M['bo'], biseau=.008)
        for c in (-hh / 2, hh / 2):
            boite((0, -.040, c), (w + .20, .12, .09), M['bo'], biseau=.008)
        boite((0, -.022, 0), (.032, .035, hh), M['bo'], biseau=.004)
        for c in (-hh / 6, hh / 6):
            boite((0, -.022, c), (w, .030, .026), M['bo'], biseau=.004)
        boite((0, -.07, -hh / 2 - .09), (w + .30, .20, .09), M['pi'], biseau=.015)
        if volets:
            for a in (-1, 1):
                x = a * (w / 2 + .27)
                for i in range(3):
                    boite((x + (i - 1) * .135, -.045, 0), (.125, .035, hh + .05), M[volets if isinstance(volets, str) else 'bc'], biseau=.006)
                for c in (-hh * .3, hh * .3):
                    boite((x, -.07, c), (.40, .022, .07), M['bo'], biseau=.004)
        if fleurs:
            boite((0, -.20, -hh / 2 - .02), (w + .10, .20, .17), M['bo'], biseau=.01)
            r = np.random.default_rng(int(abs(p[0] * 100)))
            n = 420
            P = np.c_[r.uniform(-w / 2 - .06, w / 2 + .06, n), -.22 + r.normal(0, .075, n), -hh / 2 + .10 + np.abs(r.normal(0, .085, n)) - .10 * (r.random(n) < .3)]
            lierre(P[:260], r.normal(0, 1, (260, 3)) / 1.7, .034, M['feuille'], 'jardiniere')
            lierre(P[260:], r.normal(0, 1, (n - 260, 3)) / 1.7, .034, M[fleurs], 'jardiniere-fleurs')
        if lum:
            lampe((0, -.80, -.05), force * M['vitres'] ** 1.5, (1, .54, .22), .28, 'fenetre')
    return groupe(f, loc=p, rot=rot)


def porte(M, p, rot, ouverte=False, m='bo'):
    def f():
        boite((0, -.01, 1.0), (1.0, .03, 2.02), M['fe'] if ouverte else M['no'], biseau=0)
        if ouverte:
            boite((-.50 - .38, -.33, 1.0), (.94, .06, 1.98), M[m], (0, 0, 41), .01)
            lampe((0, -.8, 1.2), 34, (1, .54, .22), .35, 'porte')
        else:
            for i in range(6):
                boite((-.5 + (i + .5) / 6, -.045, 1.0), (.158, .045, 2.0), M[m], biseau=.008)
            for z in (.45, 1.6):
                boite((0, -.075, z), (.92, .025, .09), M['no'], biseau=.004)
        for a in (-.60, .60):
            boite((a, -.05, 1.03), (.20, .16, 2.12), M['pi'], biseau=.02)
        boite((0, -.06, 2.20), (1.62, .20, .24), M['bo'], biseau=.02)
        boite((0, -.44, -.03), (1.5, .80, .17), M['pi'], biseau=.03)
        boite((.05, -1.05, -.14), (1.2, .55, .15), M['pi'], (0, 0, 4), .03)
    return groupe(f, loc=p, rot=rot)


def colombage(M, L_, l_, z0, z1, R_, enduit):
    """Étage à pans de bois : enduit clair, poteaux, sablières et décharges, un rien plus large que la pierre dessous."""
    hh = z1 - z0
    boite((0, 0, (z0 + z1) / 2), (L_, l_, hh), M[enduit], biseau=.02)
    for s in (-1, 1):
        x = s * (L_ / 2)
        mesh('pignon', [(x, -l_ / 2, z1), (x, l_ / 2, z1), (x, 0, z1 + R_)], [(0, 1, 2)], M[enduit], smooth=False)
        for y in np.linspace(-l_ / 2 + .07, l_ / 2 - .07, 5):
            boite((x, y, (z0 + z1) / 2), (.10, .14, hh), M['bo'], biseau=.012)
        for y in (-l_ / 4, 0, l_ / 4):
            q = R_ * (1 - abs(y) / (l_ / 2))
            boite((x, y, z1 + q / 2), (.10, .13, q), M['bo'], biseau=.012)
        for z in (z0 + .06, z1, z1 + R_ * .45):
            boite((x, 0, z), (.12, l_ * (1 if z <= z1 else .56), .15), M['bo'], biseau=.012)
        y = s * l_ / 2
        n = int(L_ / 1.05)
        for i in range(n + 1):
            boite((-L_ / 2 + .07 + i * (L_ - .14) / n, y, (z0 + z1) / 2), (.14, .10, hh), M['bo'], biseau=.012)
        for z in (z0 + .06, z1 - .02):
            boite((0, y, z), (L_ + .06, .12, .15), M['bo'], biseau=.012)
        for i, u in ((0, 1), (n - 1, -1)):
            x = -L_ / 2 + (i + .5) * L_ / n
            boite((x, y, (z0 + z1) / 2), (.12, .09, math.hypot(hh, L_ / n) * .93), M['bo'], (0, u * math.degrees(math.atan2(L_ / n, hh)), 0), .012)


def cheminee(M, x, y, z0, z1, t=.74):
    boite((x, y, (z0 + z1) / 2), (t, t, z1 - z0), M['st'], biseau=.03)
    boite((x, y, z1 + .04), (t + .16, t + .16, .11), M['pi'], biseau=.03)
    for a in (-1, 1):
        boite((x + a * t * .33, y, z1 + .20), (.13, t * .8, .22), M['pi'], biseau=.02)
    boite((x, y, z1 + .34), (t + .06, t + .06, .08), M['pi'], biseau=.02)


def chaine(M, L_, l_, H_, graine=0):
    r = np.random.default_rng(graine)
    for s in (-1, 1):
        for t in (-1, 1):
            for i in range(int(H_ / .30)):
                w = .44 if i % 2 else .27
                boite((s * (L_ / 2 - w / 2 + .03), t * (l_ / 2 - (.71 - w) / 2 + .03), .15 + i * .30), (w, .71 - w, .28), M['pi'], biseau=.025, jeu=.014, r=r)


def charpente_visible(M, L_, l_, H_, R_, deb=.38):
    ang = math.atan2(R_, l_ / 2)
    lo = (l_ / 2 + deb) / math.cos(ang)
    for sg in (-1, 1):
        for x in np.linspace(-L_ / 2 - .28, L_ / 2 + .28, int(L_ / .55) + 1):
            boite((x, sg * (l_ / 2 + .30) / 2, H_ + R_ - (R_ + .30 * math.tan(ang)) / 2 - .06), (.09, lo * .98, .11), M['bo'], (-sg * math.degrees(ang), 0, 0), .008)
        for x in (-L_ / 2 - .39, L_ / 2 + .39):
            boite((x, sg * (l_ / 2 + .32) / 2, H_ + R_ - (R_ + .32 * math.tan(ang)) / 2 - .01), (.05, lo, .20), M['bo'], (-sg * math.degrees(ang), 0, 0), .008)


def bardeaux(M, L_, l_, H_, R_, neuf, graine):
    toit(L_, l_, H_, R_, mats=(M['ba'], M['bn']), neuf=neuf, graine=graine)
    charpente_visible(M, L_, l_, H_, R_)
    boite((0, 0, H_ + R_ + .06), (L_ + .82, .22, .08), M['bo'], biseau=.02)


# ------------------------------------------------------------------ les bâtiments du hameau : (place, sens, ce qu'ils étaient, ce qu'ils deviennent)
A_, B_, C_, D_, T_ = (-6.1, 25.8), (6.9, 31.2), (-4.7, 45.2), (9.6, 46.8), (.8, 50.6)
SENS = dict(A=36, B=-40, C=20, D=-24)


def maison_a(M, n, A):
    """La maison du passeur : pierre et enduit, bardeaux, trois fenêtres sur la place."""
    L_, l_, H_, R_ = 7.0, 5.0, 2.9, 2.7
    if n == 0:
        return ruine(M, L_, l_, H_, R_, 11, porte=-.6, fen=(1.5, -2.4), pignon=(1, 0), usure=.42)
    boite((0, 0, H_ / 2 - .3), (L_, l_, H_ + .6), M['enduit'], biseau=.03)
    for s in (-1, 1):
        x = s * (L_ / 2 - .001)
        mesh('pignon', [(x, -l_ / 2, H_), (x, l_ / 2, H_), (x, 0, H_ + R_)], [(0, 1, 2)], M['enduit'], smooth=False)
    chaine(M, L_, l_, H_, 1)
    bardeaux(M, L_, l_, H_, R_, .42, 5)
    cheminee(M, L_ * .27, .5, H_ + .8, H_ + R_ + 1.05)
    y = -l_ / 2
    fl = lambda k: k if n >= 3 and A['saison'] in ('ete', 'printemps') else None
    porte(M, (-.6, y, 0), 0, m='porte-verte')
    fenetre(M, (1.5, y, 1.55), 0, volets='volet-vert', fleurs=fl('rouge'))
    fenetre(M, (-2.4, y, 1.55), 0, .70, volets='volet-vert', fleurs=fl('rouge'))
    fenetre(M, (L_ / 2, 0, 1.55), 90, .74, .84, volets='volet-vert')
    fenetre(M, (L_ / 2, 0, H_ + .85), 90, .60, .72, volets=False, force=12)
    r = np.random.default_rng(3)
    if n >= 2 and A['saison'] != 'hiver':
        # le rosier grimpant de l'angle, au-dessus de la porte
        k = 4200
        t = r.uniform(0, 1, k)
        x = -.6 + 1.25 - t * 3.0 + r.normal(0, .12, k)
        z = np.where(t < .2, r.uniform(0, 2.4, k), 2.42 + .32 * np.sin(t * 7) + r.normal(0, .15, k))
        x = np.where(t < .2, .82 + r.normal(0, .13 + .04 * z), x)
        P = np.c_[x, np.full(k, y - .05) - np.abs(r.normal(0, .07, k)), z]
        N_ = np.tile([0, -1.0, .25], (k, 1))
        lierre(P[:3500], N_[:3500], .055, M['feuille'], 'rosier')
        lierre(P[3500:], N_[3500:], .062, M['rose'], 'roses')
    if n >= 2:
        boite((1.6, y - .62, .43), (1.7, .38, .07), M['bc'], biseau=.012)
        for a in (-.65, .65):
            boite((1.6 + a, y - .62, .20), (.09, .32, .42), M['bo'], biseau=.01)


def dedans(M, *noms):
    """Les mêmes matières, à l'abri : enneiger() les laisse de côté."""
    D = {}
    for k in noms:
        D[k] = M[k].copy()
        D[k].name = 'dedans-' + k
    return D


def maison_b(M, n, A):
    """L'atelier : grand toit de chaume, porte charretière ouverte, établi dehors."""
    L_, l_, H_, R_ = 7.6, 5.4, 2.4, 3.3
    if n == 0:
        return ruine(M, L_, l_, H_, R_, 23, porte=.8, fen=(-2.2,), pignon=(1, 0), usure=.62)
    e = .45
    for x0, x1, z0, z1 in ((-L_ / 2, -.18, -.6, H_), (2.18, L_ / 2, -.6, H_), (-.18, 2.18, 2.1, H_)):
        boite(((x0 + x1) / 2, -l_ / 2 + e / 2, (z0 + z1) / 2), (x1 - x0, e, z1 - z0), M['st'], biseau=.02)
    boite((0, l_ / 2 - e / 2, H_ / 2 - .3), (L_, e, H_ + .6), M['st'], biseau=.02)
    for s in (-1, 1):
        x = s * (L_ / 2 - .001)
        boite((s * (L_ / 2 - e / 2), 0, H_ / 2 - .3), (e, l_ - .02, H_ + .6), M['st'], biseau=.02)
        mesh('pignon', [(x, -l_ / 2, H_), (x, l_ / 2, H_), (x, 0, H_ + R_)], [(0, 1, 2)], M['st'], smooth=False)
    boite((0, 0, H_ + .05), (L_ - .3, l_ - .3, .08), M['bo'], biseau=0)
    D = dedans(M, 'terre', 'bc', 'bo', 'argile', 'pi', 'bn')
    boite((0, 0, -.02), (L_ - .3, l_ - .3, .06), D['terre'], biseau=0)
    chaine(M, L_, l_, H_, 2)
    rn = np.random.default_rng(6)
    boite((1.0, 1.1, .86), (2.6, .7, .10), D['bc'], biseau=.01)
    boite((1.0, 1.1, .42), (2.4, .5, .8), D['bo'], biseau=.01)
    for z in (1.45, 1.85):
        boite((1.0, l_ / 2 - .62, z), (2.8, .26, .05), D['bc'], biseau=.005)
        for i in range(9):
            q = rn.uniform(.10, .24)
            boite((-.2 + i * .30, l_ / 2 - .62, z + q / 2 + .02), (rn.uniform(.08, .2), .16, q), D[('argile', 'bo', 'pi', 'bn')[i % 4]], (0, 0, rn.uniform(-20, 20)), .01)
    lampe((.7, .2, 1.95), 60, (1, .56, .24), .10, 'atelier')
    chaume(L_, l_, H_, R_, M, neuf=n == 1, graine=4)
    cheminee(M, -L_ * .24, .6, H_ + 1.0, H_ + R_ + 1.15)
    y = -l_ / 2
    # la baie : on voit dedans, l'établi et la lampe
    for a in (-1.18, 1.18):
        boite((1.0 + a, y - .05, 1.07), (.24, .18, 2.2), M['pi'], biseau=.02)
    boite((1.0, y - .06, 2.26), (2.9, .24, .28), M['bo'], biseau=.02)
    for a, g in ((-1.62, 34), (1.62, -28)):
        boite((1.0 + a * 1.02, y - .38, 1.03), (1.05, .06, 2.0), M['bc'], (0, 0, g), .01)
    lampe((1.0, y - .9, 1.5), 46, (1, .55, .23), .3, 'atelier')
    fenetre(M, (-2.2, y, 1.42), 0, .84, .84, volets='bc')
    fenetre(M, (-L_ / 2, 0, 1.45), -90, .74, .80, volets='bc')
    fenetre(M, (-L_ / 2, 0, H_ + 1.0), -90, .62, .70, volets=False, force=12)
    # dehors : établi, planches debout, copeaux
    boite((-.95, y - 1.35, .82), (1.9, .62, .10), M['bc'], biseau=.012)
    for a in (-.8, .8):
        for b in (-.22, .22):
            boite((-.95 + a, y - 1.35 + b, .38), (.10, .10, .80), M['bo'], biseau=.01)
    boite((-1.2, y - 1.30, .91), (1.1, .16, .07), M['bn'], (0, 0, 5), .006)
    r = np.random.default_rng(8)
    for i in range(6):
        boite((-3.35 + i * .13, y - .28 - .03 * i, 1.15), (.11, .04, 2.3 + r.normal(0, .12)), M['bn' if i % 2 else 'bc'], (-9, r.normal(0, 2), 0), .006)


def maison_c(M, n, A):
    """La petite maison du bord de l'eau : enduit ocre, chaume."""
    L_, l_, H_, R_ = 6.2, 4.7, 2.3, 2.9
    if n == 0:
        return ruine(M, L_, l_, H_, R_, 37, porte=.9, fen=(-1.3,), pignon=(0, 1), usure=.66, poutres=False)
    boite((0, 0, H_ / 2 - .3), (L_, l_, H_ + .6), M['enduit-ocre'], biseau=.03)
    for s in (-1, 1):
        x = s * (L_ / 2 - .001)
        mesh('pignon', [(x, -l_ / 2, H_), (x, l_ / 2, H_), (x, 0, H_ + R_)], [(0, 1, 2)], M['enduit-ocre'], smooth=False)
    chaine(M, L_, l_, H_, 3)
    chaume(L_, l_, H_, R_, M, neuf=n == 1, graine=9)
    cheminee(M, -L_ * .26, .5, H_ + 1.0, H_ + R_ + 1.05, .66)
    y = -l_ / 2
    porte(M, (.9, y, 0), 0, m='porte-bleue')
    fenetre(M, (-1.3, y, 1.4), 0, .80, .84, volets='volet-bleu')
    fenetre(M, (2.35, y, 1.4), 0, .52, .70, volets=False, force=12)
    fenetre(M, (L_ / 2, 0, 1.4), 90, .70, .80, volets='volet-bleu')
    fenetre(M, (L_ / 2, 0, H_ + .95), 90, .56, .66, volets=False, force=10)


def maison_d(M, n, A):
    """La grande maison : pierre en bas, pans de bois à l'étage, bardeaux."""
    L_, l_, H1, H_, R_ = 6.6, 5.2, 2.6, 4.7, 2.6
    if n == 0:
        return ruine(M, L_, l_, 3.3, R_, 51, porte=1.0, fen=(-1.5,), pignon=(1, 0), usure=.55)
    boite((0, 0, H1 / 2 - .3), (L_, l_, H1 + .6), M['st'], biseau=.03)
    chaine(M, L_, l_, H1, 4)
    colombage(M, L_ + .36, l_ + .36, H1, H_, R_, 'enduit-blanc')
    bardeaux(M, L_ + .36, l_ + .36, H_, R_, .55 if n == 1 else .25, 15)
    cheminee(M, L_ * .25, .4, H_ + .9, H_ + R_ + 1.0)
    y = -l_ / 2
    porte(M, (1.0, y, 0), 0, m='porte-rouge')
    fenetre(M, (-1.5, y, 1.5), 0, .86, .86, volets='volet-rouge')
    for x in (-2.0, -.05, 1.95):
        fenetre(M, (x, y - .20, 3.75), 0, .66, .84, volets=False, fleurs='jaune' if n >= 2 and A['saison'] == 'ete' else None)
    fenetre(M, (-L_ / 2, .2, 1.5), -90, .72, .82, volets='volet-rouge')
    for q in (-1.15, 1.15):
        fenetre(M, (-L_ / 2 - .20, q, 3.75), -90, .60, .80, volets=False, force=10)
    fenetre(M, (-L_ / 2 - .20, 0, H_ + .95), -90, .50, .60, volets=False, force=8)


def tour(M, n, A, feu_allume=True):
    """La tour du passage : une souche au début, puis la chambre du feu sous son toit pointu."""
    r = np.random.default_rng(77)
    R0, H_ = 1.75, 8.4

    def fut_(haut):
        na, nz = 44, int(H_ / .16)
        V, F, k = [], [], {}
        hs = [haut(i / na * PI2) for i in range(na)]

        def v(i, j, c):
            i %= na
            if (i, j, c) not in k:
                a = i / na * PI2
                R = (R0 - .035 * j * .16 - (.42 if c else 0)) + r.normal(0, .014)
                k[i, j, c] = len(V)
                V.append((R * math.cos(a), R * math.sin(a), j * .16 - (.5 if j == 0 else 0) + r.normal(0, .012)))
            return k[i, j, c]
        p = lambda i, j: j < nz and (j + .5) * .16 < hs[i % na]
        for i in range(na):
            for j in range(nz):
                if not p(i, j):
                    continue
                F.append((v(i, j, 0), v(i + 1, j, 0), v(i + 1, j + 1, 0), v(i, j + 1, 0)))
                F.append((v(i + 1, j, 1), v(i, j, 1), v(i, j + 1, 1), v(i + 1, j + 1, 1)))
                if not p(i, j + 1):
                    F.append((v(i, j + 1, 0), v(i + 1, j + 1, 0), v(i + 1, j + 1, 1), v(i, j + 1, 1)))
                for q, w in ((i - 1, i), (i + 1, i + 1)):
                    if not p(q, j):
                        F.append((v(w, j, 0), v(w, j, 1), v(w, j + 1, 1), v(w, j + 1, 0)))
        mesh('tour', V, F, M['ruine' if n == 0 else 'st'], smooth=False)
        return hs
    if n == 0:
        hs = fut_(lambda a: 3.9 + 1.5 * math.sin(a + 2.6) + .35 * math.sin(a * 5) + r.normal(0, .10))
        for i in range(0, 44, 2):
            a = i / 44 * PI2
            t = r.uniform(.24, .40)
            roche(((R0 - .2) * math.cos(a), (R0 - .2) * math.sin(a), hs[i] + .06), (t, t, t * .7), M['tete'], 7000 + i, 3, .12)
        for i in range(30):
            a, d, t = r.uniform(math.pi, PI2), R0 + abs(r.normal(0, .8)) + .2, r.uniform(.2, .45)
            roche((d * math.cos(a), d * math.sin(a), t * .1), (t * 1.2, t, t * .75), M['tete'], 7100 + i, 3, .13)
        return
    fut_(lambda a: H_)
    R1 = R0 - .035 * H_
    for z, q, e in ((H_, .26, .26), (H_ * .52, .09, .16)):
        P = [((R0 - .035 * z + q) * math.cos(a), (R0 - .035 * z + q) * math.sin(a)) for a in np.linspace(0, PI2, 40, endpoint=False)]
        mesh('cordon', [(*p, z) for p in P] + [(*p, z + e) for p in P], [tuple(range(39, -1, -1)), tuple(range(40, 80))] + [(i, (i + 1) % 40, 40 + (i + 1) % 40, 40 + i) for i in range(40)], M['pi'], smooth=False)
    for i in range(8):
        a = (i + .5) / 8 * PI2
        boite((R1 * .98 * math.cos(a), R1 * .98 * math.sin(a), H_ + 1.05), (.17, .17, 1.8), M['bo'], (0, 0, math.degrees(a)), .015)
        b = a + PI2 / 16
        boite((R1 * .93 * math.cos(b), R1 * .93 * math.sin(b), H_ + .82), (.07, R1 * .76, .08), M['bo'], (0, 0, math.degrees(b)), .008)
        boite((R1 * .93 * math.cos(b), R1 * .93 * math.sin(b), H_ + 1.92), (.14, R1 * .80, .16), M['bo'], (0, 0, math.degrees(b)), .012)
    # le toit pointu, écaille par écaille
    V, F, S = [], [], []
    Rt, Ht = R1 + .55, 2.7
    for j in range(15):
        t0, t1 = j / 15, min(1, (j + 1.6) / 15)
        ra, rb = Rt * (1 - t0 * .985), Rt * (1 - t1 * .985)
        m_ = max(7, int(PI2 * ra / .19))
        for i in range(m_):
            a = (i + (.5 if j % 2 else 0)) / m_ * PI2
            w = PI2 / m_ * .46
            z0, z1 = H_ + 1.96 + Ht * t0 + r.normal(.03, .012), H_ + 1.96 + Ht * t1
            k = len(V)
            V += [(ra * math.cos(a - w), ra * math.sin(a - w), z0), (ra * math.cos(a + w), ra * math.sin(a + w), z0), (rb * math.cos(a + w), rb * math.sin(a + w), z1), (rb * math.cos(a - w), rb * math.sin(a - w), z1)]
            F.append((k, k + 1, k + 2, k + 3))
            S.append(0 if r.random() < .6 else 1)
    o = mesh('fleche', V, F, M['ba'], smooth=False)
    o.data.materials.append(M['bn'])
    o.data.polygons.foreach_set('material_index', S)
    o.modifiers.new('t', 'SOLIDIFY').thickness = .025
    tube('epi', [(0, 0, H_ + 4.5), (0, 0, H_ + 5.3)], .03, M['no'])
    for z, a in ((2.6, -112), (5.6, -75)):
        q = R0 - .035 * z
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        fenetre(M, (q * c, q * s, z), a + 90, .46, .74, volets=False, force=9)
    a = math.radians(-128)
    porte(M, (R0 * math.cos(a) * 1.01, R0 * math.sin(a) * 1.01, 0), -38)
    if feu_allume:
        f = matiere_flamme(2.4)
        for i, (x, y, q) in enumerate(((0, 0, .95), (.16, -.08, .70), (-.17, .02, .75))):
            flamme(f, q, q * .28, 40 + i).location = (x, y, H_ + .62)
        P = [(.42 * math.cos(b), .42 * math.sin(b)) for b in np.linspace(0, PI2, 20, endpoint=False)]
        mesh('vasque', [(p[0] * .5, p[1] * .5, H_ + .3) for p in P] + [(*p, H_ + .66) for p in P], [(i, (i + 1) % 20, 20 + (i + 1) % 20, 20 + i) for i in range(20)] + [tuple(range(20, 40))], M['no'], smooth=False)
        lampe((0, 0, H_ + 1.35), 420, (1, .50, .18), .22, 'balise')


# ------------------------------------------------------------------ la place et les abords
def puits(M, n, A):
    r = np.random.default_rng(5)
    rangs = 1 if n == 0 else 4
    for k in range(rangs):
        for i in range(15):
            a = i / 15 * PI2 + k * .21
            if n == 0 and r.random() < .35:
                continue
            o = roche((.92 * math.cos(a), .92 * math.sin(a), .10 + k * .22), (.36, .42, .25), M['tete'], 500 + k * 20 + i, 4, .07)
            o.rotation_euler = (0, 0, a)
    if n == 0:
        for i in range(12):
            a, d, t = r.uniform(0, PI2), r.uniform(1.0, 1.9), r.uniform(.2, .36)
            roche((d * math.cos(a), d * math.sin(a), t * .1), (t * 1.2, t, t * .7), M['tete'], 560 + i, 3, .12)
        boite((.4, -.3, .42), (.13, .13, 2.0), M['noirci'], (62, 0, 40), .02)
        return
    mesh('eau-puits', [(.8 * math.cos(a), .8 * math.sin(a), .55) for a in np.linspace(0, PI2, 24, endpoint=False)], [tuple(range(24))], M['no'], smooth=False)
    for i in range(14):
        a = i / 14 * PI2
        boite((.92 * math.cos(a), .92 * math.sin(a), .97), (.46, .44, .11), M['pi'], (0, 0, math.degrees(a)), .02, .01, r)
    for s in (-1, 1):
        boite((s * 1.0, 0, 1.45), (.15, .15, 2.2), M['bo'], biseau=.015)
        boite((s * 1.0, 0, 2.55), (.14, 1.35, .14), M['bo'], biseau=.012)
    tube('treuil', [(-1.0, 0, 1.75), (1.0, 0, 1.75)], .075, M['bc'])
    tube('manivelle', [(1.05, 0, 1.75), (1.25, 0, 1.75), (1.25, .1, 1.45), (1.42, .1, 1.45)], .022, M['no'])
    tube('corde-puits', [(.1, -.07, 1.75), (.1, -.08, 1.3), (.1, -.08, 1.22)], .016, M['corde'])
    groupe(seau, M, loc=(.1, -.08, .98))
    toit(2.3, 1.5, 2.6, .78, .16, (M['ba'], M['bn']), .5, 31, .20, .15)
    boite((0, 0, 2.6 + .78 + .05), (2.7, .14, .06), M['bo'], biseau=.01)


def seau(M):
    P = [(math.cos(a), math.sin(a)) for a in np.linspace(0, PI2, 18, endpoint=False)]
    mesh('seau', [(.12 * x, .12 * y, 0) for x, y in P] + [(.16 * x, .16 * y, .28) for x, y in P] + [(.14 * x, .14 * y, .27) for x, y in P] + [(.11 * x, .11 * y, .03) for x, y in P],
         [(i + 18 * k, (i + 1) % 18 + 18 * k, 18 + (i + 1) % 18 + 18 * k, 18 + i + 18 * k) for k in range(3) for i in range(18)] + [tuple(range(54, 72))], M['bc'], smooth=False)
    for z in (.06, .22):
        q = .12 + .04 * z / .28 + .004
        tube('cercle', [(q * x, q * y, z) for x, y in P], .008, M['no'], True)
    tube('anse', [(.155 * math.cos(t), 0, .27 + .20 * math.sin(t)) for t in np.linspace(0, math.pi, 12)], .007, M['no'])


def barriere(P, M, pas=1.55, haut=.95, graine=0):
    """Clôture de bois fendu : poteaux et deux lisses, jamais droits."""
    r = np.random.default_rng(graine)
    for (x0, y0), (x1, y1) in zip(P, P[1:]):
        lg = math.hypot(x1 - x0, y1 - y0)
        k = max(1, round(lg / pas))
        Q = [(x0 + (x1 - x0) * i / k + r.normal(0, .03), y0 + (y1 - y0) * i / k + r.normal(0, .03)) for i in range(k + 1)]
        for x, y in Q:
            boite((x, y, h(x, y) + haut / 2 - .12), (.11, .11, haut + .24), M['bg'], (r.normal(0, 3), r.normal(0, 3), r.uniform(0, 90)), .02)
        for a, b in zip(Q, Q[1:]):
            for z in (.36, .74):
                A1, B1 = np.array([*a, h(*a) + z + r.normal(0, .03)]), np.array([*b, h(*b) + z + r.normal(0, .03)])
                d = (B1 - A1) / np.linalg.norm(B1 - A1)
                tube('lisse', [tuple(A1 - d * .12), tuple((A1 + B1) / 2 + r.normal(0, .02, 3)), tuple(B1 + d * .12)], .038, M['bg'])


def muret(P, M, haut=.62, graine=0):
    """Mur de pierres sèches : deux rangs de gros blocs, une couverture de pierres plates."""
    r = np.random.default_rng(graine)
    i = 0
    for (x0, y0), (x1, y1) in zip(P, P[1:]):
        lg = math.hypot(x1 - x0, y1 - y0)
        ux, uy = (x1 - x0) / lg, (y1 - y0) / lg
        an = math.atan2(uy, ux)
        for k in range(3):
            s = r.uniform(0, .2)
            while s < lg:
                t = r.uniform(.30, .58) * (1 if k < 2 else 1.15)
                x, y = x0 + ux * (s + t / 2) + r.normal(0, .03), y0 + uy * (s + t / 2) + r.normal(0, .03)
                o = roche((x, y, h(x, y) + haut * (k + .45) / 3), (t * 1.10, .46 + r.normal(0, .04), haut / 3 * (1.35 if k < 2 else .95)), M['tete'], graine * 1000 + i, 4, .08)
                o.rotation_euler = (r.normal(0, .06), r.normal(0, .05), an)
                s += t
                i += 1


def potager(M, A, n):
    """Quatre planches, des choux, des tuteurs, une allée ; le bois et la terre restent en hiver."""
    r = np.random.default_rng(14)
    x0, y0, x1, y1 = 4.0, 16.2, 8.9, 22.2
    barriere([(x0, y0), (x1, y0 + .3), (x1 + .5, y1), (x0 + .5, y1 + .3)], M, graine=2)
    barriere([(x0, y0), (x0 + .2, y0 + 2.2)], M, graine=3)
    barriere([(x0 + .35, y0 + 3.9), (x0 + .5, y1 + .3)], M, graine=4)
    vif = A['saison'] != 'hiver'
    for j in range(4):
        y = y0 + 1.0 + j * 1.35
        P = []
        for u in np.linspace(0, 1, 40):
            x = x0 + .75 + u * 3.7
            P.append([(x, y + v * .46, h(x, y + v * .46) + .17 * (1 - abs(v) ** 3) * min(1, 8 * u, 8 * (1 - u)) + .02 * r.normal()) for v in np.linspace(-1, 1, 11)])
        grid('planche', np.array(P), M['terre'])
        if not vif:
            continue
        for i in range(8 if j != 2 else 6):
            x = x0 + 1.05 + i * (.46 if j != 2 else .62)
            z = h(x, y) + .16
            if j in (0, 3):
                chou((x, y + r.normal(0, .04), z), M['chou' if j == 0 else 'feuille'], r.uniform(.19, .27), 60 + j * 10 + i)
            elif j == 1:
                k = 90
                a, t = r.uniform(0, PI2, k), r.uniform(.05, .34, k)
                p = np.c_[x + .13 * np.cos(a) * t / .3, y + .13 * np.sin(a) * t / .3, z + t]
                lierre(p, np.c_[np.cos(a), np.sin(a), .4 + 0 * a], .05, M['feuille'], 'fanes')
            else:
                for q in range(3):
                    b = q / 3 * PI2
                    tube('tuteur', [(x + .24 * math.cos(b), y + .24 * math.sin(b), z - .1), (x, y, z + 1.55)], .014, M['bg'])
                k = 520
                t = r.uniform(0, 1.45, k) ** 1.0
                a = r.uniform(0, PI2, k)
                q = .25 * (1 - t / 1.6) + .03
                p = np.c_[x + q * np.cos(a), y + q * np.sin(a), z + t]
                lierre(p, np.c_[np.cos(a), np.sin(a), .3 + 0 * a], .062, M['feuille'], 'haricots')
                lierre(p[:26], np.c_[np.cos(a), np.sin(a), .3 + 0 * a][:26], .045, M['rouge'], 'fleurs-haricots')
    if vif:
        # les tournesols du fond
        for i in range(7):
            x = x0 + .9 + i * .58 + r.normal(0, .06)
            y = y1 - .15 + .05 * i
            z, t = h(x, y), r.uniform(1.5, 2.1)
            tube('tige', [(x, y, z), (x + .04, y, z + t * .6), (x + .02, y - .08, z + t)], .016, M['feuille'])
            p = np.array([[x + r.normal(0, .12), y + r.normal(0, .12), z + q] for q in np.linspace(.4, t - .25, 9)])
            lierre(p, r.normal(0, 1, p.shape), .17, M['feuille'], 'feuilles-tournesol')
            c = np.array([x + .02, y - .12, z + t])
            pet = np.array([[c + .17 * np.array([math.cos(a + e), -.10, math.sin(a + e)]) * s for e, s in ((-.16, .45), (0, 1), (.16, .45), (0, .2))] for a in np.linspace(0, PI2, 14, endpoint=False)]).reshape(-1, 3)
            mesh('petales', pet, [(4 * k, 4 * k + 1, 4 * k + 2, 4 * k + 3) for k in range(14)], M['jaune'], smooth=False)
            roche(tuple(c + [0, -.03, 0]), (.17, .07, .17), M['bo'], 900 + i, 3, .03, False)
    for i in range(3):
        ruche((x1 - .55 - i * .05, y0 + 1.6 + i * 1.15), M)


def chou(p, m, t, graine):
    r = np.random.default_rng(graine)
    V, F = [], []
    for k in range(3):
        for i in range(7):
            a = i / 7 * PI2 + k * .5 + r.normal(0, .1)
            inc, lo = (.35, .8, 1.2)[k], t * (1.1, .9, .6)[k]
            u, w = np.array([math.cos(a), math.sin(a), 0]), np.array([-math.sin(a), math.cos(a), 0])
            b = len(V)
            for q, la in ((0, .12), (.5, .52), (1, .40)):
                c = np.array(p) + u * lo * q * math.cos(inc * (1 - .2 * q)) + np.array([0, 0, lo * q * math.sin(inc)])
                V += [tuple(c - w * lo * la + [0, 0, .03]), tuple(c), tuple(c + w * lo * la + [0, 0, .03])]
            F += [(b + 3 * j + i_, b + 3 * j + i_ + 1, b + 3 * j + i_ + 4, b + 3 * j + i_ + 3) for j in range(2) for i_ in range(2)]
    mesh('chou', V, F, m)


def ruche(p, M):
    x, y = p
    z = h(x, y)
    boite((x, y, z + .34), (.60, .50, .06), M['bg'], biseau=.01)
    for a in (-.22, .22):
        for b in (-.18, .18):
            boite((x + a, y + b, z + .15), (.06, .06, .36), M['bg'], biseau=.008)
    P = []
    for k in range(60):
        t = k / 59
        R = .25 * math.sqrt(max(0, 1 - (t * .98) ** 2.6)) + .012 * math.sin(t * 60)
        P.append([(x + R * math.cos(a), y + R * math.sin(a), z + .37 + .46 * t) for a in np.linspace(0, PI2, 24, endpoint=False)])
    grid('ruche', np.array(P), M['paille-neuve'], close=True)
    boite((x, y - .245, z + .42), (.10, .04, .05), M['no'], biseau=0)


def ponton(M, n, A):
    """Le ponton : quelques pieux au début ; puis les planches, les bornes, les barques."""
    r = np.random.default_rng(19)
    x0, y0, lg, la = 0.0, 0.0, 17.0, 2.3
    zt = LAC + .62
    for i in range(7):
        for s in (-1, 1):
            y = y0 + 1.0 + i * (lg - 1.4) / 6
            if n == 0 and r.random() < .40:
                continue
            t = zt + (.45 if n else r.uniform(-.35, .4))
            o = tube('pieu', [(x0 + s * la * .52, y, LAC - 2), (x0 + s * la * .52 + r.normal(0, .03 if n else .16), y + r.normal(0, .03 if n else .12), t)], .095, M['bg' if n else 'noirci'])
    if n == 0:
        for i in range(5):
            boite((x0 + r.normal(0, .2), y0 + .6 + i * .5, zt - .12 - .04 * i), (la, .20, .05), M['noirci'], (r.normal(0, 5), r.normal(0, 7), r.normal(0, 9)), .01)
        return
    for s in (-1, 1):
        boite((x0 + s * la * .42, y0 + lg / 2, zt - .10), (.14, lg, .16), M['bg'], biseau=.012)
    for i in range(int(lg / .235)):
        boite((x0 + r.normal(0, .025), y0 + .12 + i * .235, zt + r.normal(0, .006)), (la + r.normal(0, .05), .205, .055), M['bg' if r.random() < .7 else 'bc'], (0, 0, r.normal(0, .8)), .008)
    barque(M, (x0 - 2.1, y0 + 6.0), 8, 'volet-bleu')
    if n >= 2:
        barque(M, (x0 + 2.4, y0 + 8.6), -11, 'volet-rouge')
    boite((x0 + .62, y0 + 9.0, zt + .30), (.52, .42, .44), M['bc'], (0, 0, 12), .012)
    boite((x0 + .66, y0 + 8.3, zt + .22), (.46, .36, .30), M['bo'], (0, 0, -8), .012)


def barque(M, p, rot, couleur):
    def f():
        m_ = 25
        C, B = [], []
        for t in np.linspace(-1, 1, m_):
            w = .72 * (1 - abs(t) ** 2.3) ** .75 + .015
            z1 = .46 + .20 * t * t
            sec = [(-w, z1), (-w * .96, z1 * .55), (-w * .70, .10), (0, .0), (w * .70, .10), (w * .96, z1 * .55), (w, z1)]
            C.append([(x, t * 2.35, z + .10 * t ** 4 - .16) for x, z in sec])
        o = grid('coque', np.array(C), M[couleur])
        o.modifiers.new('t', 'SOLIDIFY').thickness = .045
        o.modifiers.new('s', 'SUBSURF').render_levels = 1
        for k in (0, -1):
            tube('plat-bord', [tuple(np.array(c[k]) + [0, 0, .02]) for c in C], .035, M['bc'])
        for y, w in ((-1.1, 1.15), (0, 1.36), (1.1, 1.15)):
            boite((0, y, .20), (w, .26, .045), M['bc'], biseau=.008)
        for s in (-1, 1):
            tube('rame', [(s * .20, -1.5, .30), (s * .28, 1.3, .34)], .022, M['bn'])
            boite((s * .29, 1.62, .345), (.15, .62, .025), M['bn'], (1, 0, -s * 1.6), .008)
    return groupe(f, loc=(*p, LAC + .06), rot=rot)


def voilier(M, p, rot, toile, couleur):
    """Une barque de pêche sous voile, au large : le ponton se voit de loin, même derrière les toits. Une voile au tiers, reprisée, sur un mât court."""
    barque(M, p, rot, couleur)

    def f():
        tube('mat', [(0, .75, .1), (.02, .74, 2.6), (.05, .70, 4.9)], .055, M['bo'])
        tube('vergue', [(-.05, -.95, 3.55), (.05, .35, 4.45), (.10, 1.35, 5.05)], .038, M['bo'])
        tube('ecoute', [(.10, -1.45, 1.0), (.05, -1.75, .55), (0, -1.9, .32)], .012, M['corde'])
        n, P = 16, []
        for i in range(n + 1):                                               # du bas de la voile jusqu'à la vergue
            t = i / n
            av, ar = np.array([.06, 1.10 + .25 * t, .95 + 4.05 * t]), np.array([.10, -1.45 + .50 * t, 1.0 + 2.52 * t])
            P.append([tuple(av * (1 - s) + ar * s + [.42 * math.sin(math.pi * s) * (1 - .55 * t) + .012 * math.sin(i * 2.1 + s * 9), 0, 0]) for s in np.linspace(0, 1, 15)])
        grid('voile', np.array(P), M[toile])
    return groupe(f, loc=(*p, LAC + .06), rot=rot)


def four_a_pain(M, A, allume=True):
    r = np.random.default_rng(12)
    B = .92
    for k in range(4):
        for i in range(17):
            a = i / 17 * PI2 + k * .37
            o = roche((1.22 * math.cos(a), 1.22 * math.sin(a), .12 + k * .22), (.42, .47, .26), M['tete'], 1000 + k * 40 + i, 4, .08)
            o.rotation_euler = (0, 0, a)
    P = [(1.12 * math.cos(a), 1.12 * math.sin(a)) for a in np.linspace(0, PI2, 40, endpoint=False)]
    mesh('coeur', [(*p, 0) for p in P] + [(*p, B - .02) for p in P], [tuple(range(40, 80))] + [(i, (i + 1) % 40, 40 + (i + 1) % 40, 40 + i) for i in range(40)], M['tete'], smooth=False)
    # la voûte s'ouvre devant : on enlève les facettes de la bouche
    ar = M['argile']
    A_n, T_n = np.linspace(0, PI2, 72, endpoint=False), np.linspace(.02, math.pi / 2, 20)
    V = [((1.10 * math.cos(t) + .02 * math.sin(5 * a + t * 3)) * math.cos(a), (1.10 * math.cos(t) + .02 * math.sin(5 * a + t * 3)) * math.sin(a), B + 1.02 * math.sin(t)) for t in T_n for a in A_n]
    F = []
    for i in range(19):
        for j in range(72):
            q = [(i * 72 + j), (i * 72 + (j + 1) % 72), ((i + 1) * 72 + (j + 1) % 72), ((i + 1) * 72 + j)]
            c = np.mean([V[k] for k in q], 0)
            if not (c[1] < 0 and abs(c[0]) < .36 and c[2] < B + .46 + .1 * math.cos(c[0] * 4)):
                F.append(q)
    o = mesh('voute', V, F, ar)
    o.modifiers.new('t', 'SOLIDIFY').thickness = .16
    for a in np.linspace(.05, math.pi - .05, 8):
        o = roche((.42 * math.cos(a), -1.04, B + .04 + .47 * math.sin(a)), (.20, .30, .19), M['pi'], 2000 + int(a * 10), 4, .06)
        o.rotation_euler = (0, -a, 0)
    boite((0, -1.36, B + .02), (1.35, .55, .12), M['pi'], biseau=.03)
    boite((0, .5, B + 1.15), (.34, .34, .60), M['st'], biseau=.02)
    pain = mat('pain', (.42, .215, .080), .75, bump=.6, scale=24, var=.4)
    for i, x in enumerate((-.48, -.20, .46)):
        roche((x, -1.42, B + .13), (.25, .22, .14), pain, 3100 + i, 5, .03, False)
    if allume:
        br = mat('braise-four', (.9, .22, .03), 1, emit=((1, .24, .03), 7), var=.4)
        for i in range(22):
            a, d, t = r.uniform(0, PI2), .38 * math.sqrt(r.random()), r.uniform(.05, .11)
            roche((d * math.cos(a), -.62 + d * math.sin(a) * .8, B + .06), (t, t, t * .7), br, 3000 + i, 3)
        f = matiere_flamme()
        for i, (x, y, q) in enumerate(((0, -.55, .36), (.12, -.50, .28), (-.13, -.52, .30))):
            flamme(f, q, q * .26, i).location = (x, y, B + .05)
        lampe((0, -1.25, B + .34), 40, (1, .46, .15), .12, 'four')


def linge(M, p0, p1, graine=0):
    r = np.random.default_rng(graine)
    a, b = np.array([*p0, h(*p0)]), np.array([*p1, h(*p1)])
    for q in (a, b):
        boite(tuple(q + [0, 0, 1.05]), (.09, .09, 2.3), M['bg'], (0, 0, 20), .012)
    d = (b - a) / np.linalg.norm(b - a)
    pt = lambda t: a + (b - a) * t + np.array([0, 0, 2.05 - .55 * t * (1 - t)])
    tube('fil', [tuple(pt(t)) for t in np.linspace(0, 1, 15)], .008, M['corde'])
    t, i = .08, 0
    lg = np.linalg.norm(b - a)
    while t < .90:
        w, hh = r.uniform(.45, .95), r.uniform(.55, 1.15)
        G = []
        for v in np.linspace(0, 1, 14):
            G.append([tuple(pt(t + u * w / lg) + np.array([0, -.12 * v * math.sin(u * 7 + i) - .16 * v * v, -hh * v])) for u in np.linspace(0, 1, 16)])
        grid('drap', np.array(G), M[('toile-blanche', 'toile-bleue', 'toile-blanche', 'toile-ocre')[i % 4]])
        t += (w + r.uniform(.08, .2)) / lg
        i += 1


def table(M, p, rot, lg=2.6, servie=True, graine=0):
    r = np.random.default_rng(graine)

    def f():
        for i in range(4):
            boite((0, -.36 + i * .24, .76), (lg, .225, .05), M['bc'], biseau=.008)
        for a in (-1, 1):
            for s in (-1, 1):
                boite((a * (lg / 2 - .3), s * .26, .37), (.08, .08, .82), M['bo'], (s * 14, 0, 0), .008)
            boite((0, a * .78, .44), (lg, .27, .05), M['bc'], biseau=.008)
            for b in (-1, 1):
                boite((b * (lg / 2 - .35), a * .78, .21), (.07, .22, .44), M['bo'], biseau=.008)
        if servie:
            grid('nappe', np.array([[(x, y * .30, .795 + .004 * math.sin(x * 9)) for y in np.linspace(-1, 1, 5)] for x in np.linspace(-lg / 2 - .02, lg / 2 + .02, 30)]), M['toile-blanche'])
            for i in range(int(lg / .30)):
                x, y = -lg / 2 + .22 + i * .30, r.normal(0, .10)
                k = i % 4
                if k == 0:
                    roche((x, y, .86), (.30, .20, .15), M['pain'], 60 + i, 4, .03, False)
                elif k == 1:
                    for q in range(5):
                        roche((x + r.normal(0, .05), y + r.normal(0, .05), .84 + .03 * (q > 2)), (.085,) * 3, M['rouge' if q % 2 else 'jaune'], 80 + q, 3, .01, False)
                elif k == 2:
                    boite((x, y, .90), (.10, .10, .20), M['argile'], (0, 0, 30), .03)
                else:
                    boite((x, y, .855), (.05, .05, .13), M['bougie'], biseau=.01)
                    if servie == 'bougies':
                        lampe((x, y, 1.02), 3.0, (1, .55, .22), .03, 'bougie')
    return groupe(f, loc=(*p, h(*p)), rot=rot)


# ------------------------------------------------------------------ le hameau entier
TEINTES = {
    'printemps': dict(herbe=(.095, .135, .038), haute=(.115, .140, .045), feuilles=(.115, .165, .045), pre=(.075, .088, .036)),
    'ete': dict(herbe=(.090, .118, .036), haute=(.165, .150, .058), feuilles=(.070, .108, .028), pre=(.078, .080, .036)),
    'automne': dict(herbe=(.135, .115, .042), haute=(.215, .150, .060), feuilles=(.42, .165, .028), pre=(.090, .074, .036)),
    'hiver': dict(herbe=(.150, .125, .070), haute=(.200, .160, .095), feuilles=(.1, .1, .05), pre=(.080, .070, .045)),
}


def etat(n):
    """Ce qui est bâti à l'état n, de 1 (la ruine) à 10 (la fête). 0 : en ruine ou absent ; plus grand : fini, puis habité."""
    k = lambda depuis, *plus: sum(n >= s for s in (depuis, *plus))
    return dict(a=k(2, 3, 5), puits=k(3), b=k(4, 6), jardin=k(5), ponton=k(6, 8), c=k(7, 9), four=k(7), d=k(8, 9), tour=k(9), fete=k(10), net=k(3, 6, 9), n=n)


def village(n, amb, proche=None, vide=False, decor=None):
    """proche : le nom d'un habitant de PROCHES, vu de près, chez lui. vide : le village sans ses habitants, pour les couches (calques.py)."""
    A = AMB[amb]
    S = A['saison']
    c = TEINTES[S]
    E = etat(n)
    nuit = amb in NUITS
    M = matieres(A)
    M['corde'] = mat('corde', (.46, .38, .26), .9, var=.2)
    M['bg'] = mat('bois-gris', (.205, .170, .132), .88, bump=1, scale=10, var=.34)
    M['argile'] = mat('argile', (.40, .255, .155), .92, bump=.9, scale=9, var=.22)
    M['pain'] = mat('pain-table', (.42, .215, .080), .75, bump=.6, scale=24, var=.4)
    M['dedans'] = mat('dedans', (.12, .07, .04), .9, emit=((.80, .33, .09), .55), var=.42)
    M['bougie'] = mat('bougie', (.8, .7, .5), .6, emit=((1, .55, .2), 1.6))
    for k, v in {'volet-vert': (.060, .105, .080), 'porte-verte': (.050, .092, .070), 'volet-bleu': (.070, .125, .165), 'porte-bleue': (.060, .110, .150),
                 'volet-rouge': (.230, .060, .036), 'porte-rouge': (.200, .052, .032)}.items():
        M[k] = voiler(mat(k, v, .72, bump=.8, scale=14, var=.24), (.20, .165, .125), 6, .63, .06)
    for k, v in {'toile-blanche': (.62, .58, .50), 'toile-bleue': (.10, .17, .25), 'toile-ocre': (.46, .27, .10)}.items():
        M[k] = feuillage(k, v)
    M['feuille'] = feuillage('feuille', tuple(q * (1.0 if S != 'automne' else .8) for q in (.075, .115, .032)))
    M['chou'] = feuillage('chou', (.135, .195, .125))
    M['vigne'] = feuillage('vigne', {'automne': (.36, .075, .025)}.get(S, (.060, .090, .026)))
    for k, v in {'rouge': (.52, .045, .030), 'rose': (.62, .20, .20), 'jaune': (.78, .46, .045)}.items():
        M[k] = feuillage(k, v)

    # le sol : pré, terre des sentiers, pavés de la place
    sol = mat('pre', c['pre'], .97, bump=1, scale=11, var=.35)
    o_sol, X, Y, Z = terrain(hauteur, -26, 26, 0, 64, 620, sol, 'pre')
    b1, b2, b3 = bruit2(X, Y, .55, 21), bruit2(X, Y, 1.9, 22), bruit2(X, Y, 5, 23)
    dc = distance(X, Y, CHEMIN) + .16 * b1 + .07 * b2
    db = np.min([distance(X, Y, q) for q in BRANCHES], 0) + .12 * b1 + .08 * b2
    dp = np.hypot((X - PLACE[0]) * .92, Y - PLACE[1]) + .28 * b1

    def pas(net):
        """Le sentier et la place, selon ce que les pas ont marqué."""
        use = {0: .34, 1: .80, 2: 1, 3: 1}[net]
        ch = np.exp(-(np.clip(dc, 0, 99) / (.62 + .32 * use)) ** 4) * use
        ch = np.maximum(ch, np.exp(-(np.clip(db, 0, 99) / (.42 + .20 * use)) ** 4) * use * (.92 if net else .5))
        return ch, np.exp(-(dp / 3.9) ** 6) * (.95 if net else .25)
    chem, place = pas(E['net'])
    pieds = np.zeros_like(X)
    for (x, y), s, (L_, l_) in ((A_, 36, (7, 5)), (B_, -40, (7.6, 5.4)), (C_, 20, (6.2, 4.7)), (D_, -24, (6.6, 5.2))):
        a = math.radians(s)
        u, v = (X - x) * math.cos(a) + (Y - y) * math.sin(a), -(X - x) * math.sin(a) + (Y - y) * math.cos(a)
        q = np.hypot(np.clip(abs(u) - L_ / 2, 0, None), np.clip(abs(v) - l_ / 2, 0, None))
        pieds = np.maximum(pieds, np.exp(-q / .42))
    fouler = lambda ch, pl: np.clip(np.maximum(np.maximum(ch, pl), pieds * .9), 0, 1)
    foule = fouler(chem, place)
    rive = np.clip((Y - 56.8 + .5 * b1) / 1.6, 0, 1)
    ter, cla = ((.165, .122, .078), (.215, .168, .112)) if S != 'automne' else ((.135, .095, .060), (.180, .135, .088))
    salir(o_sol, [(np.clip(b1 * .8 + .1, 0, .7), tuple(q * 1.25 for q in c['pre'])), (np.clip(bruit2(X, Y, 1.0, 26) - .2, 0, .6), tuple(q * .62 for q in c['pre'])),
                  (foule * np.clip(.86 + .25 * b2, 0, 1), ter), (np.maximum(chem, place) * np.clip(.35 + .5 * b3, 0, .7), cla), (pieds * .75 * np.clip(.8 + .3 * b2, 0, 1), (.050, .040, .028)),
                  (rive, (.155, .140, .115))])
    if E['tour'] or E['four']:
        paver(M, E)

    # l'eau : la montagne s'y reflète, car le panorama est vu par les reflets
    eau = mat('eau', (.010, .034, .040), .05)
    b = eau.node_tree.nodes['Principled BSDF']
    b.inputs['Specular IOR Level'].default_value = .55
    N, K = eau.node_tree.nodes, eau.node_tree.links
    tc, mp, t1, bu = [N.new('ShaderNode' + k) for k in ('TexCoord', 'Mapping', 'TexNoise', 'Bump')]
    mp.inputs['Scale'].default_value = (.35, 1.1, 1)
    t1.inputs['Scale'].default_value, t1.inputs['Detail'].default_value = 1.15, 7
    K.new(tc.outputs['Object'], mp.inputs[0])
    K.new(mp.outputs[0], t1.inputs['Vector'])
    bu.inputs['Strength'].default_value, bu.inputs['Distance'].default_value = .16, .05
    K.new(t1.outputs['Fac'], bu.inputs['Height'])
    K.new(bu.outputs[0], b.inputs['Normal'])
    mesh('lac', [(-900, 54, LAC), (900, 54, LAC), (2600, 3600, LAC), (-2600, 3600, LAC)], [(0, 1, 2, 3)], eau, smooth=False)

    # les bâtiments
    pose = lambda q, z: (*q, z)
    groupe(maison_a, M, E['a'], A, loc=pose(A_, .27), rot=SENS['A'])
    groupe(maison_b, M, E['b'], A, loc=pose(B_, .12), rot=SENS['B'])
    groupe(maison_c, M, E['c'], A, loc=pose(C_, -.93), rot=SENS['C'])
    groupe(maison_d, M, E['d'], A, loc=pose(D_, 1.02), rot=SENS['D'])
    groupe(tour, M, E['tour'], A, loc=pose(T_, -1.48))
    groupe(puits, M, E['puits'], A, loc=(2.0, 27.0, .02), rot=24)
    groupe(ponton, M, E['ponton'], A, loc=(*PONTON, 0), rot=9)
    if E['ponton'] >= 1:
        voilier(M, (-6.6, 102), -108, 'toile-blanche', 'volet-bleu')
    if E['ponton'] >= 2:
        voilier(M, (-33, 152), -74, 'toile-ocre', 'volet-rouge')
    if E['jardin']:
        potager(M, A, E['jardin'])
    if E['four']:
        groupe(four_a_pain, M, A, loc=(-3.4, 33.6, h(-3.4, 33.6)), rot=28, ech=.92)
        table(M, (-1.7, 34.6), 24, 2.0, False)
    if E['b']:
        tas_de_bois((9.3, 25.3), h, M['bc'], 7, 3.0, 62, 5, .16)
        bucher((3.35, 33.6), h, 1.5, 1.0, -40 + 90, 4)
    if E['a'] >= 2:
        bucher((-1.95, 28.4), h, 1.7, 1.15, 36 + 90, 6)
    if E['d'] >= 1:
        linge(M, (2.2, 44.6), (5.4, 45.6), 3)
    vent = .35
    for cle, (q, z0, sens, dx, dy, zt) in dict(a=(A_, .27, 36, 7 * .27, .5, 6.95), b=(B_, .12, -40, -7.6 * .24, .6, 7.2), c=(C_, -.93, 20, -6.2 * .26, .5, 6.55), d=(D_, 1.02, -24, 6.6 * .25, .4, 8.55)).items():
        if E[cle]:
            a = math.radians(sens)
            clair = (.075, .09, .13) if nuit else (1.0, .80, .66) if amb == 'soir' else (.86, .84, .82)
            fumee((q[0] + dx * math.cos(a) - dy * math.sin(a), q[1] + dx * math.sin(a) + dy * math.cos(a), z0 + zt), 4.6, .22, vent, .30 if not nuit else .5, ord(cle), clair)
    if n == 1:
        bivouac(M)

    vegetation(M, A, E, c, X, Y, Z, foule, rive, (np.maximum(chem, place), np.maximum(*pas(3))), fouler(*pas(0)))
    if S == 'hiver':
        enneiger(None, {'pre': 1.0, 'mur': .8, 'peau': 0, 'eau': 0, 'terre': .9, 'corde': 0, 'aiguilles-40': .8, 'aiguilles-41': .8, 'aiguilles-42': .8})
    if E['fete']:
        fete(M, A)
    peupler(E, amb, proche, vide)
    if not nuit:
        # de jour, une fenêtre habitée se voit sans éclairer la rue
        for o in bpy.data.objects:
            if o.type == 'LIGHT' and o.data.type == 'POINT':
                o.data.energy *= .55 if amb in ('soir', 'hiver') else .30

    monde(A, amb)
    el, az, e, col, dia = A['soleil']
    sun(el, az, e, col, dia)
    if nuit:
        panneau((-14, 4, 16), (0, 32, 0), 420, (.40, .56, 1), 12)
    brume([m.name for m in bpy.data.materials if m.name.split('.')[0] not in ('eau', 'fumee', 'flamme', 'fenetre-habitee')], A['brume'], A['pres'], -4, 26)
    if proche:
        _, de, vers, mm = PROCHES[proche]
        cam((de[0], de[1], h(*de[:2]) + de[2]), (vers[0], vers[1], h(*vers[:2]) + vers[2]), mm, (L, H))
        return dict(exposition=A['expo'], rebonds=6)
    cam((.2, RECUL, OEIL), (.2, RECUL + 30, OEIL - 30 * math.tan(math.radians(13.4))), 28.5, (L, H))
    if decor:
        amenager(M, decor, h, hauteur, nuit)
    return dict(exposition=A['expo'], rebonds=6)


# Qui est dehors, et où : (nom, x, y, sens, à partir de l'état). Sens : 0 nous regarde, 180 regarde le lac, 90 regarde vers la droite.
DEHORS = [('odile', .55, 19.4, 158, 2), ('joren', .4, 26.1, 60, 3), ('tomaz', 3.9, 26.9, -62, 4), ('marthe', 5.0, 19.9, 35, 5), ('gil', -12.4, 56.2, -20, 6),
          ('sacha', -.2, 29.2, -35, 4), ('lison', 1.2, 31.4, 10, 7), ('perrine', -1.7, 22.7, 48, 8), ('ilde', -2.55, 21.55, 36, 9), ('anselme', -.6, 33.9, -30, 9)]
FETE = [('danse_a', -.35, 27.6, 62, 10), ('danse_b', .75, 27.9, -118, 10), ('odile', 0.9, 18.6, -176, 10), ('sacha', -1.75, 22.3, 160, 10), ('lison', -1.35, 24.3, 155, 10), ('joren', 3.9, 24.2, -133, 10),
        ('perrine', 3.5, 21.6, -152, 10), ('tomaz_libre', 3.2, 25.9, -121, 10), ('gil', -3.4, 20.6, 153, 10), ('marthe_libre', 2.45, 24.7, -143, 10), ('ilde', 0.2, 21.3, 180, 10), ('anselme', -1.0, 30.7, 22, 10)]


# Vus de près : (x, y, sens), puis d'où l'on regarde, ce que l'on regarde, et la focale. La personne occupe la moitié du cadre, jamais plus.
PROCHES = {
    'odile': ((.1, 18.6, 12), (1.5, 13.9, 1.55), (-.35, 19.5, 1.05), 36),
    'tomaz': ((3.2, 26.3, -28), (.6, 21.6, 1.55), (3.7, 27.2, 1.25), 34),
    'perrine': ((-2.6, 22.5, 22), (-.7, 18.2, 1.50), (-2.9, 23.2, 1.10), 38),
}


def dehors(amb):
    """Où se tient chacun, un jour ordinaire. L'hiver le jardin dort, et la nuit aussi : Marthe a rangé la bêche."""
    return [('marthe_libre', 2.7, 24.3, -52, d) if q == 'marthe' and (AMB[amb]['saison'] == 'hiver' or amb in NUITS) else (q, x, y, s, d) for q, x, y, s, d in DEHORS]


def ou_sont_ils(amb, fete=False):
    """Les pieds et la tête de chacun, en pour cent de l'image : calques.py s'en sert pour découper les habitants un par un."""
    from bpy_extras.object_utils import world_to_camera_view
    sc = bpy.context.scene
    bpy.context.view_layer.update()
    vu = lambda x, y, z: (lambda v: [round(v.x * 100, 2), round((1 - v.y) * 100, 2)])(world_to_camera_view(sc, sc.camera, Vector((x, y, z))))
    return {q.split('_')[0]: [vu(x, y, h(x, y)), vu(x, y, h(x, y) + 1.8)] for q, x, y, _, _ in (FETE if fete else dehors(amb)) if not q.startswith('danse')}


def peupler(E, amb, proche=None, vide=False):
    """Les habitants sont dehors selon l'état : la ruine est vide, puis le village se remplit."""
    if proche:
        x, y, sens = PROCHES[proche][0]
        importer(f'h-{proche}', (x, y, h(x, y) + .01), sens, 1.04)
        return
    for nom, x, y, sens, depuis in (FETE if E['fete'] else dehors(amb)):
        if vide and not nom.startswith('danse'):                            # les danseurs sont la fête elle-même ; les autres ont chacun leur calque
            continue
        if E['n'] >= depuis and os.path.exists(travail(f'blend/h-{nom}.blend')):
            importer(f'h-{nom}', (x, y, h(x, y) + .01), sens, 1.04)


def paver(M, E):
    """La place : des pierres plates serrées, plus rares vers le bord."""
    r = np.random.default_rng(61)
    P = []
    for j in range(-13, 14):
        for i in range(-13, 14):
            x, y = PLACE[0] + (i + (.5 if j % 2 else 0)) * .40 + r.normal(0, .045), PLACE[1] + j * .37 + r.normal(0, .045)
            d = math.hypot(x - PLACE[0], y - PLACE[1])
            if d > (3.3 if E['tour'] else 2.3) + r.normal(0, .55) or math.hypot(x - 2.0, y - 27.0) < 1.05:
                continue
            P.append((x, y))
    vs = [roche((0, 0, 0), (.45, .40, .16), M['pave'], 5000 + k, 4, .07) for k in range(6)]
    co = collection_cachee('paves', vs)
    inst(np.array([(x, y, h(x, y) - .035) for x, y in P]), r.uniform(.88, 1.08, len(P)), co, .03)


def bivouac(M):
    """Le premier soir : une toile tendue contre le mur, un feu, une lanterne. La ruine n'est déjà plus vide."""
    groupe(feu, .85, 90, loc=(-1.3, 24.0, h(-1.3, 24.0)))
    groupe(tente, 2.3, 2.0, 1.55, loc=(-2.4, 26.9, h(-2.4, 26.9)), rot=22)


def vegetation(M, A, E, c, X, Y, Z, foule, rive, sol, avant):
    """foule, sol : le sol de cet état. avant : le sol foulé du premier jour. Tout est semé comme au premier jour, puis ce que les pas et le potager ont
    pris s'en va : le reste du pré ne bouge pas d'un état à l'autre, et les couches de calques.py restent petites."""
    S = A['saison']
    hiver = S == 'hiver'
    friche = {0: 1.0, 1: .45, 2: .22, 3: .16}[E['net']]                       # les herbes hautes reculent quand on revient vivre ici
    jardin = ((X > 3.8) & (X < 9.6) & (Y > 16) & (Y < 22.8)) if E['jardin'] else np.zeros_like(X, bool)
    dist = np.hypot(X, Y - RECUL)
    vu = (abs(X - .2) < 1.5 + (Y - RECUL) * .42) & (Y > 1.5)
    pre = lambda f: np.clip(1 - f * 1.15, 0, 1) * (1 - rive) * vu
    lib0 = np.maximum(pre(avant), avant * .28 * vu)
    lib = lib0 if friche > .9 else pre(foule) * ~jardin
    reste = lib / np.maximum(lib0, 1e-6)
    b1, b2 = bruit2(X, Y, .8, 5), bruit2(X, Y, .35, 6)
    court = touffes('herbe', c['herbe'], .07, .20, 26, 5, 1)
    semer(court, X, Y, Z, lib0 * (.35 + np.clip(b1 + .6, 0, 2)) * np.exp(-dist / 26), 60000, .7, 1.5, 1, garde=reste)
    loin_ = touffes('herbe-large', tuple(q * .95 for q in c['herbe']), .14, .30, 40, 4, 3, (.3, .9))
    for v in loin_.objects:
        v.data.transform(__import__('mathutils').Matrix.Diagonal((1.8, 1.8, .8, 1)))
    semer(loin_, X, Y, Z, lib0 * (Y > 17) * (.5 + np.clip(b1 + .5, 0, 2)), 42000, .7, 1.3, 2, garde=reste)
    haut_ = touffes('herbe-haute', c['haute'], .35, .80, 34, 4, 7, (.12, .55))
    herbes = lambda li, seuil: li * np.clip(b2 + b1 * .5 + seuil, 0, 1.5) * (.25 + (Y < 14) * .5 + (abs(X) > 5) * .6)
    au_debut, ici = herbes(lib0, .5), herbes(lib, .5 if friche > .9 else -.25)
    part = (9000 * friche + 1400) / 10400 * au_debut.sum() / ici.sum()
    semer(haut_, X, Y, Z, au_debut, 10400, .5, 1.05, 3, garde=part * ici / np.maximum(au_debut, 1e-6))
    if not hiver and S != 'automne':
        for i, (nom, col, k, g) in enumerate((('marguerites', (.72, .70, .62), 620, 3), ('boutons-d-or', (.80, .55, .05), 420, 4), ('bleuets', (.10, .16, .46), 300, 5), ('pavots', (.60, .060, .030), 230, 6))):
            semer(fleurs_de_pre(nom, col, .34, g), X, Y, Z, lib0 * np.clip(bruit2(X, Y, .6, 70 + i) - .25, 0, 1) * (Y < 40), k, .6, 1.2, 80 + i, garde=reste)
    ca = cailloux('cailloux-sentier', (.255, .230, .195))
    use, plus = sol
    semer(ca, X, Y, Z, plus * (Y < 48) * np.clip(b1 + .4, .05, 1), 900, .02, .085, 10, .4, garde=use / np.maximum(plus, 1e-6))
    semer(ca, X, Y, Z, rive * (Y < 61.5), 1500, .05, .30, 11, .4)
    # les arbres : la forêt au bord, le grand tilleul de la place, les pommiers
    ce = collection_cachee('sapins-proches', [conifere(12, 40 + i, (.040, .064, .034), .06, .8, .22, .28) for i in range(3)])
    r = np.random.default_rng(31)
    P = [(-11.5, 21, 1.0), (-13.6, 27, 1.15), (-10.9, 33.5, .95), (-13.0, 37.5, 1.2), (-16.5, 43, 1.1), (-19.5, 51, 1.2), (-22, 56, 1.0), (12.0, 24.5, .9), (13.6, 29.5, 1.15), (12.6, 36, 1.0),
         (11.4, 40.5, .8), (14.4, 43.5, 1.2), (12.4, 51, .95), (15.0, 54, 1.1), (-17, 34, 1.25), (17, 37, 1.3), (18.5, 49, 1.25)]
    inst(np.array([(x, y, h(x, y) - .1) for x, y, _ in P]), np.array([q * r.uniform(.9, 1.1) for *_, q in P]), ce, .015)
    dens = {'hiver': 0, 'automne': .75, 'printemps': .8, 'ete': 1.1}[S]
    fl = ((.70, .50, .50), .55) if S == 'printemps' else None
    t = feuillus(12.5, 3, c['feuilles'], dens * 1.3, .92, 'tilleul')
    t.location = (3.6, 38.6, h(3.6, 38.6) - .1)
    if E['jardin'] or E['net'] == 0 and False:
        for i, (x, y) in enumerate(((-8.0, 18.2), (-5.4, 16.2))):
            q = feuillus(3.9, 20 + i, c['feuilles'], dens * .9, 1.15, f'pommier{i}', fl or (((.55, .06, .03), .035) if S in ('automne', 'ete') else None))
            q.location = (x, y, h(x, y))
    # la ronce et le lierre tiennent les ruines
    r = np.random.default_rng(9)
    if not hiver:
        for cle, q, z0, sens, (L_, l_), hh in (('a', A_, .27, 36, (7, 5), 2.6), ('b', B_, .12, -40, (7.6, 5.4), 1.9), ('c', C_, -.93, 20, (6.2, 4.7), 1.8), ('d', D_, 1.02, -24, (6.6, 5.2), 2.4)):
            if E[cle]:
                continue
            a = math.radians(sens)
            for k in range(3):
                s, u0 = (-1, r.uniform(-L_ * .42, -L_ * .15)) if k == 0 else (-1, r.uniform(L_ * .2, L_ * .45)) if k == 1 else (1, 0)
                m_ = 2600
                w = np.abs(r.normal(0, 1, m_))
                u = u0 + r.normal(0, .55, m_) * (1 + .3 * np.sin(w * 5))
                z = np.clip(hh * (1 - w * .5) + r.normal(0, .15, m_), 0, hh)
                if k < 2:
                    x_, y_, nx, ny = u, np.full(m_, -l_ / 2 - .24), 0, -1
                else:
                    x_, y_, nx, ny = np.full(m_, (L_ / 2 + .24) * (1 if sens > 0 else -1)), u * 1.2, (1 if sens > 0 else -1), 0
                P = np.c_[q[0] + x_ * math.cos(a) - y_ * math.sin(a), q[1] + x_ * math.sin(a) + y_ * math.cos(a), z0 + z]
                lierre(P, np.tile([nx * math.cos(a) - ny * math.sin(a), nx * math.sin(a) + ny * math.cos(a), .25], (m_, 1)), .085, M['vigne'])
    # le premier plan : muret à gauche, buissons au pied
    muret([(-7.6, 14.6), (-4.6, 13.3), (-2.6, 12.9)], M, .62, 4)


def fete(M, A):
    """Le soir de la fête : la place tendue de lanternes et de fanions, les tables, les lampions du ponton."""
    mats_ = [((-3.4, 29.6), 4.4), ((4.0, 32.0), 4.2), ((3.4, 24.0), 4.0), ((-2.4, 22.6), 4.0)]
    for (x, y), t in mats_:
        boite((x, y, h(x, y) + t / 2), (.11, .11, t), M['bc'], biseau=.012)
    s = lambda i: (*mats_[i][0], h(*mats_[i][0]) + mats_[i][1] - .1)
    for i, (a, b, d) in enumerate(((0, 1, 'lanternes'), (1, 2, 'fanions'), (2, 3, 'lanternes'), (3, 0, 'fanions'), (0, 2, 'lanternes'), (1, 3, 'lanternes'))):
        guirlande(s(a), s(b), d, .55, .62, 1.0, i)
    guirlande(s(1), (4.6, 41.9, 3.6), 'lanternes', .6, .75, 1.0, 9)
    # ce que toutes ces lanternes donnent ensemble : une nappe chaude sur la place et le bas des murs
    for x, y, e in ((.2, 27.2, 260), (1.6, 31.0, 200), (-1.2, 23.6, 150)):
        lampe((x, y, 3.3), e, (1, .56, .24), .9, 'nappe')
    table(M, (-1.0, 31.6), 8, 3.0, 'bougies', 1)
    table(M, (2.4, 31.9), -14, 2.6, 'bougies', 2)
    for i in range(5):
        u, v = (1.2 if i % 2 else -1.2), 1.4 + i * 3.6
        x, y = PONTON[0] + u * math.cos(.157) - v * math.sin(.157), PONTON[1] + u * math.sin(.157) + v * math.cos(.157)
        boite((x, y, LAC + 1.3), (.07, .07, 1.5), M['bg'], biseau=.01)
        roche((x, y, LAC + 2.0), (.24, .24, .30), mat('lampion', (.60, .28, .09), .6, emit=((1, .36, .070), 2.2)), 4900 + i, 4, .02)
        lampe((x, y, LAC + 2.3), 12, (1, .54, .22), .10, 'lampion')


def finir(png, bloom=.40, seuil=.74, contraste=.34, vif=1.14):
    a = np.asarray(Image.open(png).convert('RGB')).astype(np.float32) / 255
    a = a + contraste * a * (1 - a) * (2 * a - .82)                         # un peu de noir dans les ombres, sans brûler les clairs
    g = a @ np.array([.30, .59, .11], np.float32)
    a = np.clip(g[..., None] + (a - g[..., None]) * vif, 0, 1)
    k = a.shape[0] / 1350
    s = np.clip((a.max(2, keepdims=True) - seuil) / (1 - seuil), 0, 1) * a * np.clip((a[..., :1] - a[..., 2:]) * 3, 0, 1)      # seules les lumières chaudes rayonnent
    g = sum(gaussian_filter(s, (9 * k * q, 9 * k * q, 0)) * p for q, p in ((1, .5), (3, .32), (8, .26)))
    a = 1 - (1 - a) * (1 - np.clip(g * bloom, 0, 1))
    return Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8))


def produire(n, amb, echelle=1.0, spp=0, zone=None, proche=None, vide=False, decor=None):
    t = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    k = village(n, amb, proche, vide, decor)
    sc = reglages_rendu(int(L * echelle), int(H * echelle), spp or (110 if echelle == 1 else 32), **k)
    sc.cycles.volume_bounces = 0
    if zone:
        sc.render.use_border = sc.render.use_crop_to_border = True
        sc.render.border_min_x, sc.render.border_max_x = zone[0], zone[2]
        sc.render.border_min_y, sc.render.border_max_y = 1 - zone[3], 1 - zone[1]
    print('scène', round(time.time() - t, 1), 's', flush=True)
    p = rendre(travail(f'hameau-{n}-{amb}{"-" + proche if proche else ""}{"-vide" if vide else ""}{"-" + decor if decor else ""}{"" if echelle == 1 and not zone else "-essai"}.png'))
    if n in (9, 10) and not (vide or proche or zone):
        with open(travail(f'hameau-{"gens" if n == 9 else "fete"}-{amb}.json'), 'w') as f:
            json.dump(ou_sont_ils(amb, n == 10), f)
    q = p[:-4] + '-fini.png'
    finir(p).save(q)
    return q


if __name__ == '__main__':
    import argparse
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument('quoi', choices=('fond', 'village'))
    a.add_argument('noms', nargs='*')
    a.add_argument('--echelle', type=float, default=1.0)
    a.add_argument('--spp', type=int, default=0)
    a.add_argument('--zone')
    a.add_argument('--vide', action='store_true')
    a.add_argument('--decor', choices=DECORS)
    o = a.parse_args()
    if o.quoi == 'fond':
        for x in o.noms or AMB:
            fond(x)
    else:
        for x in o.noms:
            n, b, *p = x.split('-')
            produire(int(n), b, o.echelle, o.spp, tuple(float(v) for v in o.zone.split(',')) if o.zone else None, p[0] if p else None, o.vide, o.decor)
