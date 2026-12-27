"""Le passeur : un corps neutre sous ses vêtements, sa posture pour chacune des cinq aides à la marche, sa tenue de base.

Le corps ne change jamais d'une étape à l'autre : seul l'équipement évolue. Repère : le corps regarde vers -Y, sa droite est vers -X. Mètres.
Le corps, les tissus et les matières viennent de l'atelier de la vitrine (tools/vitrine-3d) ; les aides, de l'Atlas (tools/atlas-3d).
"""
import math
import os
import pickle
import sys
import time

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.environ.get('VITRINE', os.path.join(ICI, '..', 'vitrine-3d')), os.path.join(ICI, '..', 'atlas-3d')]
import numpy as np
import bpy
import bmesh
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
import corps as C
from corps import X, Y, Z, rot, unit
import atelier as A
from atelier import maille, loft, tube, fige, subdiv, lie, nodes, bruit, relief, melange, rampe, matiere, tissu
import tenues as T

AIDES = ('aucune', 'baton', 'bequilles', 'fauteuil', 'lame')


# ------------------------------------------------------------------ matières
def cuir(col=(.115, .058, .028), nom='cuir', rough=.50, use=.5, ech=1.0):
    """Cuir gras : grain fin, plis, arêtes claires là où il a frotté."""
    m, N, L, b = nodes(nom)
    tc, ge = N.new('ShaderNodeTexCoord'), N.new('ShaderNodeNewGeometry')
    c = melange(N, L, rampe(N, L, bruit(N, L, tc, 7 * ech, 8), .32, .70), tuple(np.array(col) * .62), tuple(np.array(col) * 1.25))
    c = melange(N, L, rampe(N, L, bruit(N, L, tc, 42 * ech, 6, .7), .52, .74, 0, .55), c, tuple(np.array(col) * .45))
    c = melange(N, L, rampe(N, L, ge.outputs['Pointiness'], .505, .56, 0, use), c, tuple(np.minimum(1, np.array(col) * 2.6 + .03)))
    L.new(c, b.inputs['Base Color'])
    L.new(rampe(N, L, bruit(N, L, tc, 19 * ech, 5), .3, .7, rough - .10, rough + .16), b.inputs['Roughness'])
    b.inputs['Coat Weight'].default_value, b.inputs['Coat Roughness'].default_value = .12, .35
    v = N.new('ShaderNodeTexVoronoi')
    v.inputs['Scale'].default_value = 330
    L.new(tc.outputs['Object'], v.inputs['Vector'])
    relief(N, L, b, v.outputs['Distance'], .35, .0009)
    relief(N, L, b, bruit(N, L, tc, 30 * ech, 7, .65), .45, .006)
    return m


def etoffe(col, nom='etoffe', rough=.9, trame=700, var=.30, sale=None, poil=.25, bosse=.010, transl=0.):
    """Toile ou laine tissée : trame croisée, fils inégaux, terre qui monte du bas (sale = (z bas, z haut, dose))."""
    m, N, L, b = nodes(nom)
    tc, ge = N.new('ShaderNodeTexCoord'), N.new('ShaderNodeNewGeometry')
    c = melange(N, L, rampe(N, L, bruit(N, L, tc, 5, 9, .62), .30, .72), tuple(np.array(col) * (1 - var)), tuple(np.minimum(1, np.array(col) * (1 + var))))
    c = melange(N, L, rampe(N, L, bruit(N, L, tc, 160, 3, .7), .40, .68, 0, .35), c, tuple(np.array(col) * .55))
    c = melange(N, L, rampe(N, L, ge.outputs['Pointiness'], .51, .58, 0, .30), c, tuple(np.minimum(1, np.array(col) * 1.7 + .02)))
    if sale:
        c = salir(N, L, tc, ge, c, *sale)
    L.new(c, b.inputs['Base Color'])
    b.inputs['Roughness'].default_value, b.inputs['Specular IOR Level'].default_value = rough, .18
    b.inputs['Sheen Weight'].default_value, b.inputs['Sheen Roughness'].default_value = poil, .5
    for d in ('X', 'Z'):
        w = N.new('ShaderNodeTexWave')
        w.bands_direction = d
        w.inputs['Scale'].default_value, w.inputs['Distortion'].default_value, w.inputs['Detail'].default_value = trame / 6.28, 2.2, 2
        L.new(tc.outputs['Object'], w.inputs['Vector'])
        relief(N, L, b, w.outputs['Fac'], .30, .0012)
    relief(N, L, b, bruit(N, L, tc, 46, 6, .6), .35, bosse * .5)
    if transl:
        t, x = N.new('ShaderNodeBsdfTranslucent'), N.new('ShaderNodeMixShader')
        L.new(c, t.inputs['Color'])
        x.inputs[0].default_value = transl
        o = next(n for n in N if n.type == 'OUTPUT_MATERIAL')
        L.new(b.outputs[0], x.inputs[1])
        L.new(t.outputs[0], x.inputs[2])
        L.new(x.outputs[0], o.inputs['Surface'])
    return m


def salir(N, L, tc, ge, c, z0, z1, dose, terre=(.105, .078, .052)):
    s, p = N.new('ShaderNodeSeparateXYZ'), N.new('ShaderNodeMath')
    L.new(ge.outputs['Position'], s.inputs[0])
    p.operation = 'MULTIPLY'
    L.new(rampe(N, L, s.outputs[2], z0, z1, dose, 0), p.inputs[0])
    L.new(rampe(N, L, bruit(N, L, tc, 12, 8, .68), .30, .62, .15, 1), p.inputs[1])
    return melange(N, L, p.outputs[0], c, terre)


def laine(nom='laine', sale=(.20, .75, .55)):
    """Le drap de la cape : la seule matière que la personne colore. Le nœud « couleur » porte la teinte, « garde » ce qui n'est pas teint."""
    m, N, L, b = nodes(nom)
    tc, ge = N.new('ShaderNodeTexCoord'), N.new('ShaderNodeNewGeometry')
    k = N.new('ShaderNodeRGB')
    k.name = 'couleur'
    k.outputs[0].default_value = (.2, .2, .2, 1)
    g = N.new('ShaderNodeValToRGB')                                   # les irrégularités du feutrage, sans teinte
    g.color_ramp.elements[0].color, g.color_ramp.elements[1].color = (.66, .66, .66, 1), (1.12, 1.12, 1.12, 1)
    g.color_ramp.elements[0].position, g.color_ramp.elements[1].position = .30, .72
    L.new(bruit(N, L, tc, 4.5, 10, .66), g.inputs[0])
    x = N.new('ShaderNodeMix')
    x.data_type, x.blend_type = 'RGBA', 'MULTIPLY'
    x.inputs[0].default_value = 1
    L.new(k.outputs[0], x.inputs[6])
    L.new(g.outputs[0], x.inputs[7])
    c = salir(N, L, tc, ge, x.outputs[2], *sale)
    L.new(c, b.inputs['Base Color'])
    b.inputs['Roughness'].default_value, b.inputs['Specular IOR Level'].default_value = .93, .12
    b.inputs['Sheen Weight'].default_value, b.inputs['Sheen Roughness'].default_value = .30, .45
    for d in ('X', 'Z'):
        w = N.new('ShaderNodeTexWave')
        w.bands_direction = d
        w.inputs['Scale'].default_value, w.inputs['Distortion'].default_value = 620 / 6.28, 2.6
        L.new(tc.outputs['Object'], w.inputs['Vector'])
        relief(N, L, b, w.outputs['Fac'], .28, .0014)
    relief(N, L, b, bruit(N, L, tc, 210, 4, .7), .35, .0016)
    relief(N, L, b, bruit(N, L, tc, 24, 6, .6), .30, .008)
    return m


def laiton(nom='laiton'):
    return matiere((.42, .27, .10), nom, .34, metal=1, grain=(60, .3, .0015), var=.35)


# ------------------------------------------------------------------ corps et postures
def corps_neutre():
    """La moyenne de deux corps : rien, sous les vêtements, ne dit un sexe, un poids ou un âge."""
    a = C.charger(sexe='male', muscle=.55, poids=.42, origines={'caucasian': .5, 'african': .5})
    b = C.charger(sexe='female', muscle=.55, poids=.42, origines={'caucasian': .5, 'asian': .5})
    V = a.V * .55 + b.V * .45
    V[:, 2] -= V[a.grp['body'], 2].min()
    return C.Corps(V, a.F, a.G, a.grp, a.UV, a.FT)


def posture(c, aide):
    """Debout, le poids sur la jambe droite, le regard vers la vallée. La même posture à chaque étape."""
    ch = c.tete['foot.L'][2]
    p = {'bassin': rot(Y, 2.5), 'thorax': rot(Y, -2) @ rot(X, 3), 'tete': rot(Z, 9) @ rot(X, 2), 'origine': (0, 0, -.012)}
    poing = ((18, 20, 16), (38, 48, 26), (42, 52, 28), (44, 54, 28), (46, 52, 28))
    repos = ((10, 10, 8), (20, 24, 14), (24, 28, 16), (27, 30, 16), (30, 30, 16))
    for k, sg in (('L', 1), ('R', -1)):
        p[f'bras.{k}'], p[f'avant.{k}'] = (sg * .235, .06, -1), (sg * .06, -.22, -1)
        p[f'doigts.{k}'] = repos
        p[f'genou.{k}'] = (sg * .12, -1, 0)
    p['pied_vers.R'], p['pied.R'] = (-.100, .035, ch), ((-.18, -1, 0), Z)
    p['pied_vers.L'], p['pied.L'] = (.125, -.115, ch), ((.24, -1, 0), Z)
    if aide == 'baton':
        p['main_vers.R'], p['coude.R'], p['doigts.R'] = (-.335, -.255, 1.075), (-.55, .75, -.55), poing
        p['paume.R'] = ((-.10, -.80, .30), (.95, -.10, .10))
    if aide == 'bequilles':
        p['thorax'], p['origine'] = rot(X, 6), (0, -.01, -.016)
        for k, sg in (('L', 1), ('R', -1)):
            p[f'main_vers.{k}'], p[f'coude.{k}'], p[f'doigts.{k}'] = (sg * .325, -.085, .905), (sg * .40, 1, -.1), poing
            p[f'paume.{k}'] = ((0, -.72, -.62), (-sg * 1, 0, 0))
    if aide == 'lame':
        p['pied_vers.R'], p['pied.R'] = (-.105, .055, ch), ((-.05, -1, 0), Z)
    if aide == 'fauteuil':
        p.update(bassin=rot(X, -4), thorax=rot(X, 3), tete=rot(Z, 9) @ rot(X, 3), origine=(0, .055, .585 - c.tete['upperleg01.L'][2]))
        for k, sg in (('L', 1), ('R', -1)):
            p[f'pied_vers.{k}'], p[f'pied.{k}'], p[f'genou.{k}'] = (sg * .110, -.555, .150 + ch), ((sg * .08, -1, -.06), Z), (sg * .10, -1, .8)
            p[f'main_vers.{k}'], p[f'coude.{k}'], p[f'doigts.{k}'] = (sg * .345, -.050, .745), (sg * .45, 1, .1), poing
            p[f'paume.{k}'] = ((0, -.72, -.62), (-sg * 1, 0, 0))
    c.poser(p)
    return p


class Repere:
    """Ce que les aides de l'Atlas demandent à un personnage, lu sur le squelette de la vitrine."""
    NOMS = {'lowerarm': 'lowerarm01', 'hand': 'wrist', 'calf': 'lowerleg01', 'foot': 'foot', 'upperarm': 'upperarm01'}

    def __init__(s, c, cuir_):
        s.c, s.cuir = c, cuir_

    def os(s, k, bout='head'):
        n, cote = k.rsplit('_', 1)
        return np.array(s.c.T[f'{s.NOMS[n]}.{cote.upper()}'])

    def main(s, c):
        return (s.c.T[f'finger3-1.{c.upper()}'] + s.c.T[f'finger3-2.{c.upper()}']) / 2


# ------------------------------------------------------------------ outils
def jonction(objs, pas=None):
    """Un seul maillage, dans le monde, à partir de plusieurs objets : collisions et rayons."""
    dg = bpy.context.evaluated_depsgraph_get()
    V, F, n = [], [], 0
    for o in objs:
        e = o.evaluated_get(dg)
        me = e.to_mesh()
        me.transform(o.matrix_world)
        v = np.zeros(len(me.vertices) * 3, np.float32)
        me.vertices.foreach_get('co', v)
        V.append(v.reshape(-1, 3))
        F += [[i + n for i in p.vertices] for p in me.polygons]
        n += len(me.vertices)
        e.to_mesh_clear()
    return np.concatenate(V), F


def choc(objs, voxel=.012, jeu=.005, gonfle=.0):
    """Un volume simple et fermé qui enveloppe plusieurs objets : le tissu s'y pose sans le traverser."""
    V, F = jonction(objs)
    o = maille('choc', V, F)
    r = o.modifiers.new('r', 'REMESH')
    r.mode, r.voxel_size = 'VOXEL', voxel
    if gonfle:
        d = o.modifiers.new('d', 'DISPLACE')
        d.strength, d.mid_level = gonfle, 0
    fige(o)
    o.hide_render = True
    return obstacle(o, jeu)


def obstacle(o, jeu=.005):
    o.modifiers.new('choc', 'COLLISION')
    o.collision.thickness_outer, o.collision.cloth_friction, o.collision.damping = jeu, 10, .5
    return o


def drape(o, tenu, images, masse=.30, raideur=16, pli=.6, q=8, auto=True, vent=0., ecart=.004):
    g = o.vertex_groups.new(name='tenu')
    for i, w in tenu:
        g.add([int(i)], float(w), 'REPLACE')
    m = o.modifiers.new('tissu', 'CLOTH')
    t = m.settings
    t.quality, t.mass = q, masse
    t.tension_stiffness = t.compression_stiffness = raideur
    t.shear_stiffness, t.bending_stiffness = raideur * .35, pli
    t.tension_damping = t.compression_damping = 8
    t.shear_damping, t.air_damping, t.vertex_group_mass, t.pin_stiffness = 5, 1.2, 'tenu', 4
    k = m.collision_settings
    k.distance_min, k.collision_quality = ecart, 4
    k.use_self_collision, k.self_distance_min = auto, .004
    m.point_cache.frame_start, m.point_cache.frame_end = 1, images
    return o


def derouler(images):
    sc = bpy.context.scene
    sc.frame_start, sc.frame_end = 1, images
    t = time.time()
    for f in range(1, images + 1):
        sc.frame_set(f)
        if images > 40 and f % 10 == 0:
            print('tissu', f, round(time.time() - t, 1), flush=True)


def arbre(objs):
    V, F = jonction(objs)
    return BVHTree.FromPolygons([tuple(v) for v in V], F)


def ruban(nom, pts, normales, large, mat, ep=.0035):
    """Une sangle à plat : elle suit des points, tournée vers des normales, avec ses bords arrondis."""
    p, n = np.array(pts, float), np.array(normales, float)
    t = np.gradient(p, axis=0)
    t /= np.linalg.norm(t, axis=1, keepdims=True) + 1e-9
    b = np.cross(t, n)
    b /= np.linalg.norm(b, axis=1, keepdims=True) + 1e-9
    o = loft(nom, np.stack([p + b * large * k for k in (-.5, -.42, -.15, .15, .42, .5)], 0), mat, ferme=False)
    e = o.modifiers.new('ep', 'SOLIDIFY')
    e.thickness, e.offset = ep, 0
    return subdiv(o, 1)


def boucle(p, n, haut, l, h, mat, r=.0022):
    """Une boucle de laiton : un cadre et son ardillon, à plat sur la surface de normale n."""
    n, u = unit(n), unit(np.cross(haut, n))
    v = np.cross(n, u)
    q = np.asarray(p) + n * (r + .001)
    tube('boucle', [q + u * a * l / 2 + v * b_ * h / 2 for a, b_ in ((-1, -.8), (-1, .8), (-.8, 1), (.8, 1), (1, .8), (1, -.8), (.8, -1), (-.8, -1))], r, mat, cyc=True, res=2)
    tube('ardillon', [q + v * h * .5, q - v * h * .55 + n * r], r * .7, mat, res=2)


# ------------------------------------------------------------------ la tenue de base
def vetir(aide='aucune', bottes=True):
    """Chemise et pantalon, le tissu tombé sur la posture. C'est la partie lente : garder() la met de côté."""
    c = corps_neutre()
    p = posture(c, aide)
    s = A.Personne(c, A.peau((.34, .19, .125), sueur=.05))
    r = T.reperes(c)
    ha, ge, ch, ep = r['ha'], r['ge'], r['ch'], r['ep']
    assis = aide == 'fauteuil'
    s.toile = etoffe((.105, .088, .068), 'pantalon', .92, 560, .28, (0., .55, .35))
    s.lin = etoffe((.36, .30, .22), 'chemise', .88, 820, .16, None, .18, .006)
    haut = .80 if bottes else .955
    pan = T.bas(s, s.toile, haut, .026, .012, 'pantalon', 12, .55, serre_bas=True, suivi=.10)
    che = T.tee(s, s.lin, 1.86, -.055, .026, .012, 11, .30)
    s.simule(vent=((1, .2, .1), .8, .3))
    s.dessus(che, pan)
    s.ourlet(che, .0016)
    s.ourlet(pan, .0018)
    s.pan, s.che, s.aide, s.p, s.assis, s.bottes = pan, che, aide, p, assis, bottes
    s.r, s.fini, s.tissus = r, [], []
    return s


def garder(s, fichier):
    """Met de côté la personne vêtue : la scène, et de quoi retrouver ses objets."""
    noms, reste = {}, {}
    for k, v in s.__dict__.items():
        try:
            if isinstance(v, bpy.types.ID):
                noms[k] = (v.name, type(v).__name__)
            else:
                pickle.dumps(v)
                reste[k] = v
        except (ReferenceError, TypeError, AttributeError, pickle.PicklingError):
            pass                                                       # un objet retiré par la simulation
    with open(fichier + '.pkl', 'wb') as g:
        pickle.dump((noms, reste), g)
    bpy.ops.wm.save_as_mainfile(filepath=fichier + '.blend')


def reprendre(fichier):
    bpy.ops.wm.open_mainfile(filepath=fichier + '.blend')
    with open(fichier + '.pkl', 'rb') as g:
        noms, reste = pickle.load(g)
    s = A.Personne.__new__(A.Personne)
    s.__dict__.update(reste)
    for k, (n, genre) in noms.items():
        o = (bpy.data.materials if genre == 'Material' else bpy.data.objects).get(n)
        if o:
            setattr(s, k, o)
    return s


def cuirs(s):
    if 'cuir' not in s.__dict__:
        s.cuir = cuir()
        s.sombre = cuir((.034, .022, .015), 'cuir-sombre', .55, .35)


def chausser(s):
    """Bottes ou souliers, puis ce qu'ils cachent du corps est retiré : la cape doit déjà être tombée, elle a besoin du corps entier."""
    ge, ch, ep = s.r['ge'], s.r['ch'], s.r['ep']
    aide, bottes = s.aide, s.bottes
    cuirs(s)
    s.gomme = matiere((.020, .018, .016), 'gomme', .82, grain=(90, .5, .003))
    s.laiton = laiton()
    pieds = 'L' if aide == 'lame' else 'LR'
    if aide == 'lame':
        couper_jambe(s, ge, ch)
    for k in pieds:
        if bottes:
            botte(s, k)
        else:
            soulier(s, k)
    s.cache(lambda q: q[2] > ch[2] + .04 and not (ge[2] - .30 < q[2] < ep[2] - .06 and abs(q[0]) < ep[0] + .02))
    return s


def couper_jambe(s, ge, ch):
    """La jambe droite s'arrête sous le genou : la lame prend la suite."""
    zc = ge[2] - .115
    V = s.c.V[np.array(s.corps['idx'])]
    bm = bmesh.new()
    bm.from_mesh(s.corps.data)
    bm.verts.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if all(V[v.index][0] < 0 and V[v.index][2] < zc and abs(V[v.index][0]) < .35 for v in f.verts)], context='FACES')
    bm.to_mesh(s.corps.data)
    bm.free()
    # le pantalon : retroussé sous le genou, dans la posture
    k, a = s.c.T['lowerleg01.R'], s.c.T['foot.R']
    d = unit(a - k)
    for o in [s.pan] + [o for o in bpy.data.objects if o.name.startswith('pantalon-ourlet')]:
        if o.type == 'CURVE':
            if np.mean([q.co.x for q in o.data.splines[0].bezier_points]) < 0:
                bpy.data.objects.remove(o)
            continue
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bmesh.ops.bisect_plane(bm, geom=[*bm.faces, *bm.edges, *bm.verts], plane_co=tuple(k + d * .10), plane_no=tuple(d))
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_center_median().x < 0 and (np.array(f.calc_center_median()) - k) @ d > .10], context='FACES')
        bm.to_mesh(o.data)
        bm.free()


def soulier(s, k):
    """Le premier jour : des souliers bas, en toile et en cuir souple."""
    d = cuir((.155, .098, .058), 'soulier', .72, .25)
    s.chaussure(k, d, s.gomme, tube_lacet(), h=(.016, .012), marge=.006, tige=.082)


def tube_lacet():
    return bpy.data.materials.get('lacet') or matiere((.23, .19, .13), 'lacet', .9)


def botte(s, k):
    """Une botte de marche : pied, tige plissée à la cheville, revers, deux sangles à boucle."""
    c = s.c
    sg = 1 if k == 'L' else -1
    s.chaussure(k, s.cuir, s.gomme, tube_lacet(), h=(.030, .022), marge=.0075, tige=.085)
    V, F = c.V, np.array([f for f in c.F if len(f) == 4 and max(f) < 13380 and all(c.V[i][0] * sg > 0 and c.V[i][2] < c.tete['lowerleg01.L'][2] for i in f)])
    a0, a1 = V[F.ravel()], V[np.roll(F, -1, 1).ravel()]                # les arêtes de la jambe, coupées à chaque hauteur
    ch, ge = c.tete[f'foot.{k}'], c.tete[f'lowerleg01.{k}']
    z0, z1 = ch[2] - .012, ge[2] - .085
    th = np.linspace(0, 2 * np.pi, 48, endpoint=False)
    R = []
    n = 34
    for i, t in enumerate(np.linspace(0, 1, n)):
        z = z0 + (z1 - z0) * t
        cp = (a0[:, 2] - z) * (a1[:, 2] - z) < 0
        u = ((z - a0[cp, 2]) / (a1[cp, 2] - a0[cp, 2]))[:, None]
        q = a0[cp] * (1 - u) + a1[cp] * u
        cx, cy = q[:, 0].mean(), (q[:, 1].max() + q[:, 1].min()) / 2
        a = np.arctan2(q[:, 1] - cy, q[:, 0] - cx)
        d = np.hypot(q[:, 0] - cx, q[:, 1] - cy)
        rr = np.array([d[np.abs((a - u + np.pi) % (2 * np.pi) - np.pi) < .5].max(initial=np.median(d)) for u in th])
        for _ in range(5):
            rr = (np.roll(rr, 1) + 2 * rr + np.roll(rr, -1)) / 4
        rr = rr + .0105 + .012 * t ** 2 + .010 * np.clip((t - .90) / .06, 0, 1)
        pli = .0052 * np.exp(-((t - .20) / .20) ** 2) * np.sin(t * 62 + 1.1 * np.sin(th * 2 + sg)) + .0024 * np.sin(t * 31 + 2 * np.sin(th + .5)) * (t > .4)
        R.append(np.c_[cx + np.cos(th) * (rr + pli), cy + np.sin(th) * (rr + pli), np.full(48, z)])
    R = np.array(R)
    o = loft('tige', R, s.cuir)
    e = o.modifiers.new('ep', 'SOLIDIFY')
    e.thickness, e.offset = .0045, -1
    subdiv(o, 1)
    objs = [o]
    ourlet = tube('tige-bord', R[-1][::2], .0036, s.sombre, cyc=True, res=2)
    objs.append(ourlet)
    for i in (13, 27):
        ce = R[i].mean(0)
        pts = np.vstack([R[i], R[i][:2]]) + unit([0, 0, 1]) * 0
        nn = pts - ce
        pts = pts + np.array([unit(v) for v in nn]) * .0035
        pts[:, 2] += .004 * np.sin(np.linspace(0, 2 * np.pi, len(pts)))
        objs.append(ruban('sangle', pts, nn, .021, s.sombre, .003))
        j = int((.5 + .5 * (0 if sg > 0 else 1)) * 48) % 48
        j = 0 if sg > 0 else 24
        avant = set(bpy.data.objects)
        boucle(pts[j], nn[j], Z, .022, .027, s.laiton)
        objs += list(set(bpy.data.objects) - avant)
    bpy.context.view_layer.update()
    for q in objs:
        s.rigide(q, f'lowerleg01.{k}')


# ------------------------------------------------------------------ aides à la marche
def aider(s):
    """Pose l'aide dans la scène, avant la cape. Rend les volumes que la cape doit contourner."""
    import personnages as P
    cuirs(s)
    q = Repere(s.c, s.cuir)
    if s.aide == 'baton':
        h = q.main('r')
        bois = matiere((.125, .072, .036), 'bois', .62, grain=(26, .8, .006), var=.4)
        pts = [(h[0] + .010 + .008 * math.sin(u * 8), h[1] - .012 + .010 * math.cos(u * 6), .004 + u * 1.70) for u in np.linspace(0, 1, 22)]
        tube('baton', pts, .0150, bois, rayons=[1 + .10 * math.sin(i * 2.3) + .12 * (i > 19) for i in range(22)])
        tube('lien', [(h[0] + .010 + .0185 * math.cos(a), h[1] - .012 + .0185 * math.sin(a), h[2] + .055 + a * .0019) for a in np.linspace(0, 44, 150)], .0023, s.sombre)
    if s.aide == 'bequilles':
        P.bequilles(q)
    if s.aide == 'lame':
        P.lame(q)
    obst = P.fauteuil() if s.aide == 'fauteuil' else []
    for o in obst:                                                     # le dossier est une feuille : sans épaisseur, le tissu ne sait pas de quel côté il est
        if o.dimensions.y < .12 and not o.modifiers:
            o.modifiers.new('t', 'SOLIDIFY').thickness = .03
            fige(o)
    return obst
