"""Ce qui calcule les couches : même caméra, un objet à la fois, une lumière à la fois. Voir LISEZMOI.md."""
from pieces import *                                            # atelier des bâtiments, décors de l'Atlas
import json
import time
import bmesh
import hameau
import OpenEXR
from cadre import *

SORTIE_EXR = os.environ.get('JEU_EXR', os.path.join(TRAVAIL, 'jeu'))
os.makedirs(SORTIE_EXR, exist_ok=True)

# les lumières calculées à part : élévation, azimut (0 devant nous, 90 à droite, 180 dans le dos), diamètre. Leur couleur se choisit après (etalonner.py).
SOLEILS = {'matin': (17, 112, .035), 'jour': (46, 150, .02), 'soir': (12, 262, .035), 'lune': (36, 236, .03)}
PASSES = ('ciel', 'matin', 'soir', 'lune')                    # le plein jour se tire du matin, avec une lumière plus blanche


def ciel_neutre():
    ciel_degrade([(0, (.78, .80, .82)), (.25, (.90, .95, 1.0)), (1, (1.0, 1.05, 1.12))], 1.0)


class Couches:
    """Range ce que la scène contient, puis montre à la caméra une seule couche, éclairée par une seule lumière."""

    def __init__(s):
        s.c, s.lampes, s.emis = {}, {}, None

    def ajoute(s, nom, f, *a, **k):
        avant = set(bpy.data.objects)
        r = f(*a, **k)
        nv = [o for o in bpy.data.objects if o not in avant]
        s.c.setdefault(nom, []).extend(o for o in nv if o.type not in ('LIGHT', 'EMPTY'))
        s.lampes.setdefault(nom, []).extend(o for o in nv if o.type == 'LIGHT')
        print('  posé', nom, len(nv), flush=True)
        return r

    def fini(s):
        s.soleil = {}
        for n, (el, az, dia) in SOLEILS.items():
            avant = set(bpy.data.objects)
            sun(el, az, 1.0, (1, 1, 1), dia)
            s.soleil[n] = (set(bpy.data.objects) - avant).pop()
        ciel_neutre()
        s.monde = bpy.context.scene.world.node_tree.nodes['Background']
        s.emis = []
        for m in bpy.data.materials:
            if not m.use_nodes:
                continue
            for q in m.node_tree.nodes:
                i = q.inputs.get('Emission Strength') if q.type == 'BSDF_PRINCIPLED' else q.inputs.get('Strength') if q.type == 'EMISSION' else None
                if i is not None and (i.links or i.default_value > 0):
                    s.emis.append((m.node_tree, i, i.default_value, [l.from_socket for l in i.links]))
        c = bpy.data.cameras.new('oeil')
        c.sensor_fit, c.sensor_width, c.lens = 'HORIZONTAL', 36, 36 * FOCALE / LARG
        c.shift_y = (HORIZON - HAUT / 2) / LARG
        c.clip_start, c.clip_end = .5, 5000
        o = bpy.data.objects.new('oeil', c)
        o.location, o.rotation_euler = OEIL, (math.radians(90), 0, 0)
        bpy.context.scene.collection.objects.link(o)
        bpy.context.scene.camera = o

    def eclaire(s, passe, ours=()):
        for n, o in s.soleil.items():
            o.hide_render = n != passe
        s.monde.inputs[1].default_value = 1.0 if passe == 'ciel' else 0
        feux = passe in ('feux', 'foyer')
        for nom, L in s.lampes.items():
            for l in L:
                l.hide_render = not (feux and nom in ours)
        for t, i, v, liens in s.emis:
            if liens:
                for l in list(i.links):
                    t.links.remove(l)
                if feux:
                    for q in liens:
                        t.links.new(q, i)
            i.default_value = v if feux else 0

    def montre(s, vues, presentes):
        """vues : les couches vues par la caméra. presentes : celles qui font de l'ombre. Le sol cache le pied des objets."""
        for nom, L in s.c.items():
            for o in L:
                o.hide_render = nom not in presentes and nom not in vues
                o.visible_camera = nom in vues or nom == 'sol'
                o.is_holdout = nom == 'sol' and 'sol' not in vues

    def boite(s, noms, marge=.35):
        if 'avant' in noms:                                               # des touffes semées : leur support plat ne dit rien de leur hauteur
            return [0, 1090, LARG, HAUT]
        from mathutils import Vector
        bpy.context.view_layer.update()
        P = [pixel(*(o.matrix_world @ Vector(q))) for n in noms for o in s.c[n] if o.type in ('MESH', 'CURVE') for q in o.bound_box]
        P = np.array(P)
        m = marge * FOCALE / 40
        x0, y0 = np.maximum(P.min(0) - m, 0)
        x1, y1 = np.minimum(P.max(0) + m, (LARG, HAUT))
        return [int(x0), int(y0), int(x1), int(y1)]

    def grouper(s, noms, marge=.35):
        """Range les objets en groupes dont les cadres ne se touchent pas : un seul calcul pour tout un groupe."""
        G = []
        aire = lambda q: (q[2] - q[0]) * (q[3] - q[1])
        for n in noms:
            b = s.boite([n], marge)
            for g in G:
                L = [*g.values(), b]
                tout = [min(q[0] for q in L), min(q[1] for q in L), max(q[2] for q in L), max(q[3] for q in L)]
                if aire(tout) < 1.35 * sum(map(aire, L)) + 90000 and all(b[2] < q[0] or b[0] > q[2] or b[3] < q[1] or b[1] > q[3] for q in g.values()):
                    g[n] = b
                    break
            else:
                G.append({n: b})
        return G

    def calcule(s, nom, passe, cadre, echelle=.5, spp=32, rebonds=4, boites=None):
        """cadre : x0, y0, x1, y1 dans l'image entière. Écrit couleur linéaire + alpha, et la position du monde pour la passe du ciel."""
        p = os.path.join(SORTIE_EXR, f'{nom}@{passe}.exr')
        bpy.context.scene.render.image_settings.media_type = 'IMAGE'
        sc = reglages_rendu(round(LARG * echelle), round(HAUT * echelle), spp, transparent=True, rebonds=rebonds)
        sc.cycles.adaptive_threshold = .06
        sc.cycles.transparent_max_bounces = 16
        sc.cycles.sample_clamp_indirect = 4
        sc.render.use_persistent_data = True
        im = sc.render.image_settings
        im.media_type = 'MULTI_LAYER_IMAGE'
        im.file_format = 'OPEN_EXR_MULTILAYER'
        im.color_depth = '32'
        bpy.context.view_layer.use_pass_position = passe == 'ciel'
        sc.render.use_border = sc.render.use_crop_to_border = True
        sc.render.border_min_x, sc.render.border_max_x = cadre[0] / LARG, cadre[2] / LARG
        sc.render.border_min_y, sc.render.border_max_y = 1 - cadre[3] / HAUT, 1 - cadre[1] / HAUT
        t = time.time()
        sc.render.filepath = p
        bpy.ops.render.render(write_still=True)
        if boites:                                                        # plusieurs objets sur la même image : chacun garde l'adresse de son morceau
            for n, b in boites.items():
                json.dump(dict(cadre=b, echelle=echelle, source=os.path.basename(p), source_cadre=cadre), open(os.path.join(SORTIE_EXR, f'{n}@{passe}.json'), 'w'))
        else:
            json.dump(dict(cadre=cadre, echelle=echelle), open(p[:-4] + '.json', 'w'))
        print('rendu', nom, passe, cadre, round(time.time() - t, 1), 's', flush=True)
        return p


def lire(p):
    """Rend (couleur linéaire prémultipliée HxWx4, position HxWx3 ou None)."""
    f = OpenEXR.File(p)
    A = P = None
    for part in f.parts:
        for n, c in part.channels.items():
            if n.endswith('Combined') or '.Combined.' in n:
                A = c.pixels if c.pixels.ndim == 3 else A
            if n.endswith('Position'):
                P = c.pixels
    if A is None or (P is None and 'ciel' in p):
        C = {}
        for part in f.parts:
            for n, c in part.channels.items():
                C[n] = c.pixels
        g = lambda k, q: np.stack([next(v for n, v in C.items() if n.endswith(f'{k}.{x}')) for x in q], 2)
        A = g('Combined', 'RGBA') if A is None else A
        try:
            P = g('Position', 'XYZ')
        except StopIteration:
            pass
    return np.asarray(A, np.float32), None if P is None else np.asarray(P, np.float32)
