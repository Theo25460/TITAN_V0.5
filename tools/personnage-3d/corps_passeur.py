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
TIGE = .205       # la hauteur des bottes au-dessus de la cheville : à mi-mollet


def pantalon(s, mat, bottes):
    """Une coupe droite, dans une toile un peu plus longue que la jambe : c'est ce surplus qui fait les plis du genou et de la cheville."""
    r = T.reperes(s.c)
    ha, ge, ch = r['ha'], r['ge'], r['ch']
    zt, zh = r['taille'] - .026, ch[2] + TIGE
    zb = zh - .07 if bottes else ch[2] - .006

    def ecart(p, n):
        z = p[2]
        e = .004 + .021 * np.clip((ha[2] + .06 - z) / .16, 0, 1) * (1 if abs(p[0]) > .035 or n[0] * p[0] > 0 else .35)
        k = np.clip((ge[2] + .12 - z) / .14, 0, 1)                     # du genou au bas : un tube droit, il ne suit pas le mollet
        if k:
            t = np.clip((ge[2] - z) / (ge[2] - ch[2]), 0, 1)
            a = np.array(ge) + (np.array(ch) - ge) * t
            d = max(.007, .083 - .006 * t - math.hypot(abs(p[0]) - a[0], p[1] - a[1]))
            if bottes:
                d = .006 + (d - .006) * np.clip((z - zh - .004) / .05, 0, 1)
            e = e * (1 - k) + d * k
        return e
    o = s.coupe('pantalon', [((0, 0, zt), (0, .10, 1)), ((0, 0, zb), (0, 0, -1))], ecart, mat, sub=1, garde=lambda p: abs(p[0]) < ha[0] + .13 or p[2] < ge[2])      # sous le genou, tout est à la jambe, même chez une personne large
    tenu = lambda p: max(np.clip((p[2] - (zt - .05)) / .02, 0, 1), .92 * (p[2] < zh + .004) if bottes else 0)
    s.tombe(o, tenu, masse=.22, raideur=22, pli=.22, q=8, serre=-.05 if bottes else -.02, suivi=.035)
    return o


def froisser(s, o, plis, finesse=1):
    """Les plis d'un tissu porté, là où le corps plie. plis : (de, vers, distance, pente, côté, profondeur, largeur, étendue).

    de, vers : deux os ; distance : en mètres depuis le premier ; côté : 0 derrière, 90 vers l'extérieur, 180 devant."""
    me = o.data
    bm = bmesh.new()
    bm.from_mesh(me)
    c = s.c
    pres = [(np.array(c.T[a]), unit(np.array(c.T[b]) - c.T[a]), np.linalg.norm(np.array(c.T[b]) - c.T[a])) for a, b, *_ in plis]
    zone = [e for e in bm.edges if any(-.12 < (np.array(e.verts[0].co) - a) @ d < l + .1 and np.linalg.norm(np.cross(np.array(e.verts[0].co) - a, d)) < .16 for a, d, l in pres)]
    if finesse:
        bmesh.ops.subdivide_edges(bm, edges=zone, cuts=finesse, use_grid_fill=True, smooth=.4)
    bm.normal_update()
    P, N = np.array([v.co for v in bm.verts]), np.array([v.normal for v in bm.verts])
    D = np.zeros(len(P))
    rg = np.random.default_rng(6)
    for (de, vers, h, pente, ou, prof, large, etend), (a, d, l) in zip(plis, pres):
        sg = 1 if de.endswith('L') else -1
        q = P - a
        t = q @ d
        rad = q - t[:, None] * d
        dist = np.linalg.norm(rad, axis=1)
        y = unit(Y - (Y @ d) * d)
        x = np.cross(d, y)
        x = x if x[0] * sg > 0 else -x                                 # vers l'extérieur du corps
        th = np.arctan2(rad @ x, rad @ y) - math.radians(ou)
        w1, w2, f = rg.uniform(0, 6.28), rg.uniform(0, 6.28), rg.uniform(.8, 1.2)
        ici = h + pente * np.sin(th) + .006 * np.sin(th * 3 * f + w1)
        v = (t - ici) / (large * (1 + .35 * np.sin(th * 2 + w2)))
        ecart = np.abs((th + np.pi) % (2 * np.pi) - np.pi) / math.radians(etend)
        ouvre = np.exp(-ecart ** 2.6) * (dist < .16) * (P[:, 0] * sg > -.005)
        D += prof * ouvre * (np.exp(-((v - 1.05) / .75) ** 2) - 1.05 * np.exp(-(v / .42) ** 2) + .55 * np.exp(-((v + 1.0) / .8) ** 2))
    bord = np.array([v.co for v in bm.verts if v.is_boundary])
    if len(bord):
        from scipy.spatial import cKDTree
        D *= np.clip(cKDTree(bord).query(P)[0] / .022, 0, 1)
    D = np.maximum(D, -.009)
    for v, p, n, k in zip(bm.verts, P, N, D):
        v.co = tuple(p + n * k)
    bm.to_mesh(me)
    bm.free()
    me.shade_smooth()
    me.update()


def plis_porte(s):
    """Genoux, chevilles, coudes et poignets : les deux côtés du corps ne plissent pas pareil."""
    jambe, bras = [], []
    for k, z in (('L', 0), ('R', 1)):
        cu, ge, ch = f'upperleg01.{k}', f'lowerleg01.{k}', f'foot.{k}'
        lg = np.linalg.norm(np.array(s.c.T[ch]) - s.c.T[ge])
        fin = lg - TIGE if s.bottes else lg
        jambe += [(ge, ch, -.050 + .010 * z, .020, -10 + 25 * z, .0075, .017, 95), (ge, ch, -.008, -.022, 15 - 30 * z, .0085, .015, 88), (ge, ch, .034 + .008 * z, .018, -20 + 30 * z, .0070, .018, 85),
                  (ge, ch, -.10, -.030, 40 - 20 * z, .0050, .024, 90), (ge, ch, .085, -.026, 30 - 50 * z, .0045, .022, 95)]
        jambe += [(ge, ch, fin - .024, .012, 20 + 60 * z, .0080, .015, 120), (ge, ch, fin - .060, -.018, -40 + 40 * z, .0080, .017, 110), (ge, ch, fin - .102, .022, 60 - 80 * z, .0060, .020, 105)]
        if not s.bottes:
            jambe += [(ge, ch, fin - .150, -.026, 170, .0050, .024, 90)]
        jambe += [(cu, ge, .085, .055, 20 + 20 * z, .0055, .022, 80), (cu, ge, .150, .070, -5 + 30 * z, .0045, .026, 80), (cu, ge, .06, -.060, 175, .0050, .024, 70)]
        co, po = f'lowerarm01.{k}', f'wrist.{k}'
        bras += [(co, po, -.040, .018, 170, .0065, .015, 105), (co, po, -.004, -.018, 200 - 30 * z, .0075, .014, 100), (co, po, .034, .016, 160, .0060, .016, 100), (co, po, .085, -.020, 60 * z, .0040, .020, 100),
                 (co, po, .150, .016, 90, .0050, .017, 130), (co, po, .185, -.014, -30, .0055, .015, 130)]
    froisser(s, s.pan, jambe)
    froisser(s, s.che, bras)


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
    pan = pantalon(s, s.toile, bottes)
    che = T.tee(s, s.lin, 1.86, -.055, .026, .012, 11, .30)
    che.modifiers['tissu'].settings.shrink_min = -.02
    s.simule(vent=((1, .2, .1), .8, .3))
    s.dessus(che, pan)
    s.ourlet(che, .0016)
    s.ourlet(pan, .0018)
    s.pan, s.che, s.aide, s.p, s.assis, s.bottes = pan, che, aide, p, assis, bottes
    s.r, s.fini, s.tissus = r, [], []
    plis_porte(s)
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
    """Le premier jour : des chaussures de marche basses, en toile et en cuir, déjà portées."""
    toile = etoffe((.17, .125, .075), 'soulier-toile', .9, 420, .22, (-.02, .10, .5), .10)
    peau_ = cuir((.150, .078, .040), 'soulier', .62, .7)
    creme = matiere((.27, .22, .155), 'semelle', .8, grain=(120, .5, .002), var=.25)
    s.chaussure(k, toile, creme, tube_lacet(), h=(.030, .021), marge=.0055, tige=.074, gomme=s.gomme, renfort=peau_)


def tube_lacet():
    return bpy.data.materials.get('lacet') or matiere((.23, .19, .13), 'lacet', .9)


def botte(s, k):
    """Une botte de marche à mi-mollet : un pied cousu, une tige qui casse à la cheville, une seule sangle, une tirette derrière."""
    c = s.c
    sg = 1 if k == 'L' else -1
    g = 11 if sg > 0 else 5
    rg = np.random.default_rng(g)
    s.chaussure(k, s.cuir, s.gomme, None, h=(.034, .023), marge=.0070, tige=.088, renfort=s.sombre)           # une sangle, pas de lacets
    F = np.array([f for f in c.F if len(f) == 4 and max(f) < 13380 and all(c.V[i][0] * sg > 0 and c.V[i][2] < c.tete['lowerleg01.L'][2] for i in f)])
    a0, a1 = c.V[F.ravel()], c.V[np.roll(F, -1, 1).ravel()]            # les arêtes de la jambe, coupées à chaque hauteur
    ch = c.tete[f'foot.{k}']
    z0, z1 = ch[2] - .016, ch[2] + TIGE
    m, n = 72, 64
    th = np.linspace(0, 2 * np.pi, m, endpoint=False)
    # les cassures du cuir : peu nombreuses, penchées, marquées devant ou derrière, jamais des anneaux
    plis = [(.10, .9, -np.pi / 2, .0062, .050), (.19, -.8, np.pi / 2 + .5, .0058, .045), (.29, .7, -np.pi / 2 - .6, .0050, .050), (.40, -.5, np.pi / 2 - .5, .0034, .060), (.62, .5, .3, .0020, .07)]
    plis = [(h + rg.normal(0, .012), p, a + rg.normal(0, .25), d, l) for h, p, a, d, l in plis]
    R = []
    for t in np.linspace(0, 1, n):
        z = z0 + (z1 - z0) * t
        cp = (a0[:, 2] - z) * (a1[:, 2] - z) < 0
        u = ((z - a0[cp, 2]) / (a1[cp, 2] - a0[cp, 2]))[:, None]
        q = a0[cp] * (1 - u) + a1[cp] * u
        cx, cy = q[:, 0].mean(), (q[:, 1].max() + q[:, 1].min()) / 2
        a = np.arctan2(q[:, 1] - cy, q[:, 0] - cx)
        d = np.hypot(q[:, 0] - cx, q[:, 1] - cy)
        rr = np.array([d[np.abs((a - v + np.pi) % (2 * np.pi) - np.pi) < .5].max(initial=np.median(d)) for v in th])
        for _ in range(8):
            rr = (np.roll(rr, 1) + 2 * rr + np.roll(rr, -1)) / 4
        rr = rr + .0110 + .014 * t ** 1.6
        for h, pente, ou, prof, large in plis:
            ici = h + pente * .055 * np.sin(th - ou)
            v = (t - ici) / large
            cote = np.clip(.35 + .65 * np.cos(th - ou), .08, 1)
            rr = rr + prof * cote * (.9 * np.exp(-((v - .8) / .8) ** 2) - 1.5 * np.exp(-(v / .32) ** 2) + .5 * np.exp(-((v + .9) / .6) ** 2))
        R.append(np.c_[cx + np.cos(th) * rr, cy + np.sin(th) * rr, np.full(m, z)])
    R = np.array(R)
    R[-6:, :, 2] += (.010 * np.cos(th + np.pi / 2) - .004 * np.cos(2 * th))[None] * np.linspace(0, 1, 6)[:, None]       # le haut : creusé derrière, relevé devant
    o = loft('tige', R, s.cuir)
    e = o.modifiers.new('ep', 'SOLIDIFY')
    e.thickness, e.offset = .0040, -1
    subdiv(o, 1)
    objs = [o, tube('tige-bord', R[-1][::2], .0030, s.sombre, cyc=True, res=2)]
    dehors = lambda i, j, h: R[i, j] + unit([R[i, j, 0] - R[i, :, 0].mean(), R[i, j, 1] - R[i, :, 1].mean(), 0]) * h
    # la couture et la tirette de derrière (le dos est vers +Y), puis une sangle sous le bord
    jd = m // 4
    objs.append(tube('couture', [dehors(i, jd, .0012) for i in range(6, n)], .0019, s.sombre, res=2))
    q = np.array([dehors(n - 8, jd, .003), dehors(n - 4, jd, .003), dehors(n - 1, jd, .004) + Z * .014, dehors(n - 1, jd, -.004) + Z * .012, dehors(n - 3, jd, -.006)])
    objs.append(ruban('tirette', q, np.array([Y, Y, Y + Z * .5, Z - Y * .5, -Y]), .017, s.sombre, .0025))
    i = int(n * .83)
    pts = np.array([dehors(i, j % m, .0032) for j in range(m + 3)])
    ce = R[i].mean(0)
    nn = np.array([unit((v - ce) * [1, 1, 0]) for v in pts])
    pts[:, 2] += .006 * np.sin(np.linspace(0, 2 * np.pi, len(pts)) + 1)
    objs.append(ruban('sangle', pts, nn, .019, s.sombre, .0028))
    j = 0 if sg > 0 else m // 2
    avant = set(bpy.data.objects)
    boucle(pts[j], nn[j], Z, .021, .025, s.laiton)
    objs += list(set(bpy.data.objects) - avant)
    bpy.context.view_layer.update()
    for q in objs:
        s.rigide(q, f'lowerleg01.{k}')


def visage(s, vers=None):
    """Pour une pose de face : des yeux, des sourcils et des cheveux sombres. Le visage reste celui du corps neutre."""
    noir = (.020, .013, .009)
    s.yeux((.060, .032, .016), vers=vers, blanc=(.42, .38, .34))
    botte_ = s.__dict__.pop('cuir')                                    # ici « cuir » veut dire cuir chevelu, comme dans l'atelier de la vitrine
    T.courts(s, noir, 60000, .030, recul=-.004, couche=.80)
    s.cuir = botte_
    s.sourcils(A.poil(noir, 'sourcil'))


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
        axe = lambda z: (h[0] + .010 + .008 * math.sin((z - .004) / 1.70 * 8), h[1] - .012 + .010 * math.cos((z - .004) / 1.70 * 6))      # le bâton est courbe : le lien en suit l'axe
        tours = [(a, h[2] + .055 + a * .00082) for a in np.linspace(0, 44, 220)]
        tube('lien', [(axe(z)[0] + .0178 * math.cos(a), axe(z)[1] + .0178 * math.sin(a), z) for a, z in tours], .0025, s.sombre)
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
