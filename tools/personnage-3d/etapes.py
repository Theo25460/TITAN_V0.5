"""Les images du personnage qui grandit (F23) : dix-huit étapes, cinq aides, cinq objets, un seul paysage.

    python etapes.py corps  <aide>...                la tenue seule, avec et sans bottes (lent, une fois)
    python etapes.py decor                           le paysage vide, une fois pour toutes
    python etapes.py modele <aide> [rang...]         la personne équipée, étape par étape
    python etapes.py rendu  <aide> [rang...]         son image dans le paysage, sa cape dans une autre couleur, et leurs marques
    python etapes.py objets                          chaque objet de sport, seul dans le paysage
    python etapes.py pieces                          la silhouette de chaque pièce
    python etapes.py calques                         les images de l'application et leurs places

Le paysage est commun : une étape n'est que la partie de l'image qui change (la personne et son ombre). Elle se pose sur le
paysage sans couture : son ombre est une teinte transparente.
Travail dans $ATLAS_TRAVAIL/etapes.
"""
import json
import math
import os
import sys
import time

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [ICI, os.path.join(ICI, '..', 'atlas-3d')]
import numpy as np

RACINE = os.path.join(ICI, '..', '..')
TRAVAIL = os.path.join(os.environ.get('ATLAS_TRAVAIL') or os.path.join(ICI, 'travail'), 'etapes')
JOURS = [0, 1, 3, 6, 10, 15, 21, 30, 45, 60, 80, 100, 150, 200, 270, 365, 500, 730]      # rang 0 à 17 : js/core/personnage.js, PIECES
PIECES = ['chaperon', 'bottes', 'sacoche', 'sac', 'couverture', 'corde', 'cape', 'lanterne', 'piolet', 'galon', 'hotte', 'fanion', 'col', 'raquettes', 'fanal', 'guirlande', 'etoile']
AIDES = ['aucune', 'baton', 'bequilles', 'fauteuil', 'lame']
L, H, SPP, SPP_CAPE = 600, 800, 30, 14
TEMOINS = dict(sarcelle='#1F5560', garance='#7A2A2A')      # deux capes opposées : tout ce qui change entre elles est la teinte, le reste est la lumière
RECUL = dict(fauteuil=.34)                 # le fauteuil avance plus que des pieds : il recule d'autant, ses roues tiennent dans l'image
EXPO = .55
f_ = lambda *n: os.path.join(TRAVAIL, *n)


def rangs(a):
    return [int(x) for x in a] or list(range(len(JOURS)))


# ------------------------------------------------------------------ Blender
def corps(aides):
    from corps_passeur import bpy, garder, vetir
    for a in aides:
        for b in (0, 1):
            bpy.ops.wm.read_factory_settings(use_empty=True)
            garder(vetir(a, bool(b)), f_(f'corps-{a}-{b}'))


def decor():
    import bpy
    import objets_sport as O
    import portrait as PO
    from communs import reglages_rendu
    bpy.ops.wm.read_factory_settings(use_empty=True)
    place = {'mobilite': .17, 'force': .24, 'jeu': .17, 'endurance': .15, 'technique': .13}
    sol, loin, _ = PO.decor([], L, H, places=[(x, y, place[k]) for k, (x, y, _) in O.PLACES.items()])
    bpy.context.scene['sol'] = json.dumps(dict(pied=max(sol.h(x, y) for x in (-.12, 0, .12) for y in (-.12, 0, .12)) - .004, **{k: sol.h(x, y) for k, (x, y, _) in O.PLACES.items()},
                                               fauteuil=max(sol.h(x, RECUL['fauteuil'] + y) for x in (-.3, 0, .3) for y in (-.3, -.1, .1)) - .004))
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=f_('decor.blend'))
    reglages_rendu(L, H, SPP * 2, False, EXPO)
    rendre(f_('decor.png'))


def modele(aide, rgs):
    import bpy
    import equipement as Q
    from corps_passeur import aider, chausser, reprendre, T
    for r in rgs:
        t, j = time.time(), JOURS[r]
        s = reprendre(f_(f'corps-{aide}-{int(j >= 3)}'))
        avant = {o.name for o in bpy.data.objects}
        if j:
            Q.couvrir(s, j)
            Q.equiper(s, j)
        else:                                                          # avant la première séance : tête nue, pas de cape
            for o in aider(s):                                         # des volumes d'essai pour la cape : ils ne se voient jamais
                bpy.data.objects.remove(o)
            c = s.__dict__.pop('cuir')
            T.courts(s, (.020, .013, .009), 60000, .030, recul=-.004, couche=.80)
            s.cuir = c
            chausser(s)
        for o in list(bpy.data.objects):
            if o.type == 'ARMATURE' or o.name in ('Cube', 'Light', 'Camera'):
                bpy.data.objects.remove(o)
        for im in bpy.data.images:
            if im.source == 'GENERATED' and im.has_data and not im.packed_file:
                im.pack()
        cape = getattr(s, 'cape', None)
        if cape:
            cape.data.materials[0].name = 'laine-cape'
            cape.data.materials[0].use_fake_user = True
        bpy.context.scene['personne'] = aide
        bpy.ops.wm.save_as_mainfile(filepath=f_(f'{aide}-{r}.blend'), compress=True)
        print('MODELE', aide, r, j, round(time.time() - t), 's', flush=True)


def lin(c):
    return (*[(int(c[i:i + 2], 16) / 255) ** 2.2 for i in (1, 3, 5)], 1)


def apporter(fichier):
    import bpy
    with bpy.data.libraries.load(fichier, link=False) as (a, b):
        b.objects = a.objects
    objs = [o for o in b.objects if o]
    proche = bpy.data.collections['proche']
    for o in objs:
        bpy.context.scene.collection.objects.link(o)
        if o.type != 'LIGHT' and o.type != 'EMPTY':
            proche.objects.link(o)                                     # le soleil de près l'éclaire
    bpy.context.view_layer.update()
    return objs


def cadre(objs, ombre=True):
    """Le rectangle à calculer : la personne et, à droite, son ombre."""
    import bpy
    from bpy_extras.object_utils import world_to_camera_view as vue
    from mathutils import Vector
    sc, dg = bpy.context.scene, bpy.context.evaluated_depsgraph_get()
    P = np.array([vue(sc, sc.camera, o.matrix_world @ Vector(c))[:2] for o in objs if o.type in ('MESH', 'CURVE') for c in o.evaluated_get(dg).bound_box])
    x0, y0, x1, y1 = *P.min(0), *P.max(0)
    g = sc.render
    g.use_border, g.use_crop_to_border = True, False
    g.border_min_x, g.border_max_x = max(0, x0 - .03), 1 if ombre else min(1, x1 + .16)
    g.border_min_y, g.border_max_y = max(0, y0 - .03), min(1, y1 + .02)
    return [g.border_min_x, 1 - g.border_max_y, g.border_max_x, 1 - g.border_min_y]


def ouvrir(l=L, spp=SPP):
    """Le paysage, une fois : ses arbres et son herbe restent en mémoire d'une image à l'autre."""
    import bpy
    from communs import reglages_rendu
    bpy.ops.wm.open_mainfile(filepath=f_('decor.blend'))
    reglages_rendu(l, l * 4 // 3, spp, False, EXPO)
    bpy.context.scene.render.use_persistent_data = True
    return json.loads(bpy.context.scene['sol'])


def retirer(objs):
    import bpy
    for o in objs:
        bpy.data.objects.remove(o)
    bpy.data.orphans_purge(do_recursive=True)


def marquer(objs):
    """Deux marques écrites pendant le calcul même : la part de chaque pixel qui montre la personne, et celle qui montre sa cape."""
    import bpy
    for m in {q.material for o in objs if o.type in ('MESH', 'CURVE') for q in o.material_slots if q.material}:
        N = m.node_tree.nodes
        if 'marque-corps' in N:
            continue
        for nom in ['corps'] + (['cape'] if m.name.startswith('laine-cape') else []):
            n = N.new('ShaderNodeOutputAOV')
            n.name, n.aov_name = 'marque-' + nom, nom
            n.inputs['Value'].default_value = 1


def rendre(chemin, marques=False):
    """L'image, et à côté ses deux marques si on les demande."""
    import bpy
    import communs
    sc, v = bpy.context.scene, bpy.context.view_layer
    if not marques:
        return communs.rendre(chemin)
    import OpenEXR
    for nom in ('corps', 'cape'):
        if nom not in [a.name for a in v.aovs]:
            a = v.aovs.add()
            a.name, a.type = nom, 'VALUE'
    im = sc.render.image_settings
    im.media_type = 'MULTI_LAYER_IMAGE'
    im.file_format, im.color_depth = 'OPEN_EXR_MULTILAYER', '16'
    communs.rendre(chemin[:-4] + '.exr')
    im.media_type = 'IMAGE'
    im.file_format, im.color_mode, im.color_depth = 'PNG', 'RGB', '8'
    bpy.data.images['Render Result'].save_render(chemin, scene=sc)
    from PIL import Image
    with OpenEXR.File(chemin[:-4] + '.exr', separate_channels=True) as x:
        c = {k: v for q in x.parts for k, v in q.channels.items()}
        for nom in ('corps', 'cape'):
            Image.fromarray((np.clip(next(v for k, v in c.items() if f'.{nom}.' in k).pixels, 0, 1) * 255 + .5).astype(np.uint8)).save(chemin.rsplit('-', 1)[0] + f'-{nom}.png')
    os.remove(chemin[:-4] + '.exr')
    return chemin


def rendu(aide, rgs, l=None, spp=None, temoins=TEMOINS, suffixe=''):
    import bpy
    import portrait as PO
    from mathutils import Matrix
    sol = ouvrir(l or L, spp or SPP)
    for r in rgs:
        nom_ = f'{aide}-{r}{suffixe}'
        if os.path.exists(f_(f'{nom_}-fini')):
            continue
        t = time.time()
        objs = apporter(f_(f'{aide}-{r}.blend'))
        M = Matrix.Translation((0, RECUL.get(aide, 0), sol.get(aide, sol['pied']))) @ Matrix.Rotation(math.radians(PO.TOURNE), 4, 'Z')
        for o in objs:
            if o.parent is None:
                o.matrix_world = M @ o.matrix_world
        bpy.context.view_layer.update()
        marquer(objs)
        laine = [m for m in bpy.data.materials if m.name.startswith('laine-cape') and m.users > int(m.use_fake_user)]
        zone = cadre(objs)
        teintes = [*temoins.items()] if laine else [('nue', None)]
        for i, (nom, c) in enumerate(teintes):
            for m in laine:
                m.node_tree.nodes['couleur'].outputs[0].default_value = lin(c)
            if i == 1:                                                 # l'autre couleur ne sert qu'à la cape
                cadre([o for o in objs if o.type in ('MESH', 'CURVE') and any(q.material in laine for q in o.material_slots)], False)
            bpy.context.scene.cycles.samples = SPP_CAPE if i else spp or SPP
            rendre(f_(f'{nom_}-{nom}.png'), not i)
        json.dump(zone, open(f_(f'{nom_}-fini'), 'w'))
        for m in laine:
            m.use_fake_user = False
        retirer(objs)
        print('RENDU', aide, r, round(time.time() - t), 's', flush=True)


def capes():
    """Les douze capes sur une même étape, en petit : ce que chaque couleur devient dans la lumière du soir."""
    import perso as F
    rendu('aucune', [7], 300, 24, F.CAPES, '-capes')


def objets():
    import bpy
    import objets_sport as O
    sol = ouvrir(spp=SPP * 2)
    for k in O.PLACES:
        objs = O.objet(k, lambda x, y: sol[k])
        for o in objs:
            if o.type != 'LIGHT':
                bpy.data.collections['proche'].objects.link(o)
        bpy.context.view_layer.update()
        json.dump(cadre(objs, False), open(f_(f'objet-{k}-fini'), 'w'))
        marquer(objs)
        rendre(f_(f'objet-{k}-vu.png'), True)
        retirer(objs)


def pieces(quoi=()):
    """L'ombre de chaque pièce : les seuls objets qu'elle ajoute, cadrés au plus près, sous l'angle où on les verra portés."""
    import bpy
    import portrait as PO
    from communs import reglages_rendu
    from mathutils import Matrix, Vector
    vus = set()
    for i, nom in enumerate(PIECES):
        if quoi and nom not in quoi:
            continue
        bpy.ops.wm.read_factory_settings(use_empty=True)
        with bpy.data.libraries.load(f_(f'aucune-{i + 1}.blend'), link=False) as (a, b):
            b.objects = a.objects
        with bpy.data.libraries.load(f_(f'aucune-{i}.blend'), link=True) as (a, _):
            vus = set(a.objects)
        objs = [o for o in b.objects if o and o.type in ('MESH', 'CURVE') and (o.name not in vus or o.name.startswith(PROPRE.get(nom, ('-',))))
                and not o.name.startswith(ETRANGER.get(nom, ('-',)))]
        for o in objs:
            bpy.context.scene.collection.objects.link(o)
        bpy.context.view_layer.update()                                # avant cela, chaque objet se croit à l'origine
        for o in objs:
            if o.parent is None:
                o.matrix_world = Matrix.Rotation(math.radians(TOURNER.get(nom, PO.TOURNE)), 4, 'Z') @ o.matrix_world
        bpy.context.view_layer.update()
        dg = bpy.context.evaluated_depsgraph_get()
        if nom == 'fanal':                                             # deux lanternes portent les mêmes noms : la grande est la plus haute
            haut = lambda o: max((o.matrix_world @ Vector(c)).z for c in o.evaluated_get(dg).bound_box)
            petits = [o for o in objs if o.name.startswith('lanterne-') and haut(o) < HAUT_FANAL]
            objs = [o for o in objs if o not in petits]
            for o in petits:
                o.hide_render = True
        P = np.array([o.matrix_world @ Vector(c) for o in objs for c in o.evaluated_get(dg).bound_box])
        m, k = (P.min(0) + P.max(0)) / 2, max(np.ptp(P[:, 0]), np.ptp(P[:, 2])) * 1.04
        c = bpy.data.cameras.new('c')
        c.type, c.ortho_scale = 'ORTHO', k
        o = bpy.data.objects.new('c', c)
        o.location, o.rotation_euler = (m[0], m[1] - 6, m[2]), (math.pi / 2, 0, 0)
        bpy.context.scene.collection.objects.link(o)
        bpy.context.scene.camera = o
        reglages_rendu(1200, 1200, 8, True, 0)
        sc = bpy.context.scene
        sc.cycles.max_bounces, sc.cycles.use_denoising, sc.render.filepath = 0, False, f_(f'piece-{nom}.png')
        bpy.ops.render.render(write_still=True)
        print('PIECE', nom, [o.name for o in objs], flush=True)


# ------------------------------------------------------------------ les calques
def lu(nom, mode='RGB'):
    from PIL import Image
    return np.asarray(Image.open(f_(nom)).convert(mode)).astype(np.float32) / 255


def poser(v, d, corps_, zone, portee=None):
    """Le calque qui, posé sur le paysage d, redonne l'image v. Plein sur la personne ; ailleurs, une teinte sombre et transparente : son ombre.
    portee : jusqu'où garder l'ombre, en points. Un objet se pose après la personne ; son ombre ne doit pas courir sur elle."""
    from scipy.ndimage import distance_transform_edt, gaussian_filter, label
    h, l = d.shape[:2]
    x0, y0, x1, y1 = [round(k * n) for k, n in zip(zone, (l, h, l, h))]
    dedans = np.zeros((h, l), bool)
    dedans[y0 + 1:y1 - 1, x0 + 1:x1 - 1] = True
    lisse = lambda q: np.dstack([gaussian_filter(q[..., i], 1.0) for i in range(3)])
    # sur la personne, rien à chercher : elle est pleine
    o = np.clip(1 - lisse(v) / np.maximum(lisse(d), .02), 0, 1).max(2) * dedans
    n, k = label(o > SEUIL)                                            # le grain du calcul reste au paysage
    t = np.bincount(n.ravel())
    t[0] = 0
    franc = np.isin(n, np.nonzero(t > 90)[0]).astype(np.float32)
    o = o * np.clip(gaussian_filter(franc, 1.2) * 1.6 - .1, 0, 1)
    if portee:
        o = o * np.clip(1 - distance_transform_edt(corps_ < .5) / portee, 0, 1) ** .7
    m = corps_ * dedans
    a = np.maximum(m, np.minimum(o, .92))
    a = np.where(a < .03, 0, a)
    return np.clip((v - (1 - a[..., None]) * d) / np.maximum(a, 1e-3)[..., None], 0, 1), a


def boite(a, l, h, marge=2):
    I, J = np.nonzero(a > .004)
    return max(0, J.min() - marge), max(0, I.min() - marge), min(l, J.max() + 1 + marge), min(h, I.max() + 1 + marge)


def webp(im, nom, q, qa=80):
    p = os.path.join(SORTIE, nom + '.webp')
    os.makedirs(os.path.dirname(p), exist_ok=True)
    im.save(p, 'WEBP', quality=q, method=6, alpha_quality=qa)
    return os.path.getsize(p)


def coupe(v, a, b):
    """Le calque : couleur là où il sert, rien ailleurs, pour ne rien peser."""
    from PIL import Image
    x0, y0, x1, y1 = b
    al = np.round(np.clip(a, 0, 1) * 32) / 32
    return Image.fromarray((np.dstack([v * (al > 0)[..., None], al])[y0:y1, x0:x1] * 255 + .5).astype(np.uint8), 'RGBA')


OPACITES = np.linspace(0, 1, 49)


def plis(teintes, vus):
    """Pour chaque pixel, l'opacité a et la teinte prémultipliée p qui, posées sur chaque couleur éclairée L, redonnent au mieux ce qu'on a vu :
    T = L (1 - a) + p. teintes : (n, 3) ; vus : (n, pixels, 3)."""
    e0, a0, p0 = None, None, None
    for a in OPACITES:
        r = vus - teintes[:, None] * (1 - a)
        p = np.clip(r.mean(0), 0, a)
        e = ((r - p) ** 2).sum((0, 2))
        if e0 is None:
            e0, a0, p0 = e, np.full(e.shape, a), p
        else:
            k = e < e0
            e0[k], a0[k], p0[k] = e[k], a, p[k]
    return e0, a0, p0


def eclairer():
    """Ce que chaque couleur de cape devient dans la lumière du soir : la teinte que le jeu pose sous les plis. Calculé une fois, sur les douze capes."""
    import perso as F
    from scipy.optimize import minimize
    m = lu('aucune-7-capes-cape.png', 'L').ravel() > .985
    vus = {k: lu(f'aucune-7-capes-{k}.png').reshape(-1, 3)[m] for k in F.CAPES}
    deux = np.stack([vus[k] for k in TEMOINS])[:, ::max(1, m.sum() // 3000)]
    x0 = np.stack([F.rgb(c) for c in TEMOINS.values()])
    b = minimize(lambda x: plis(x.reshape(-1, 3), deux)[0].mean() + 1e-3 * ((x.reshape(-1, 3) - x0) ** 2).sum(), x0.ravel(), method='Powell', bounds=[(0, 1)] * 6, options=dict(maxiter=8))
    _, a, p = plis(b.x.reshape(-1, 3), np.stack([vus[k] for k in TEMOINS]))
    w, t = (1 - a)[:, None], {}
    for k, v in vus.items():
        c = np.clip(((v - p) * w).sum(0) / (w * w).sum(0), 0, 1)
        t[k] = [int(round(q * 255)) for q in c]
        print(f'   cape {k} : {t[k]}, écart moyen {np.abs(np.array(t[k]) / 255 * w + p - v).mean() * 255:.1f} sur 255', flush=True)
    json.dump(t, open(f_('teintes.json'), 'w'))
    return t


def silhouette(nom, fichier):
    """L'ombre d'une pièce, au plus près dans un carré de 160 points. Deux se redessinent : une sacoche sans bandoulière et un galon vu seul ne se
    reconnaissent pas."""
    from PIL import Image, ImageDraw
    al = Image.open(fichier).convert('RGBA').getchannel('A')
    if nom == 'galon':
        al = Image.new('L', (640, 640), 0)
        t = ImageDraw.Draw(al)
        t.rectangle((20, 210, 620, 430), fill=255)
        t.line([(20 + 60 * i, 370 if i % 2 else 270) for i in range(11)], fill=0, width=26, joint='curve')
    x0, y0, x1, y1 = al.point(lambda v: 255 * (v > 100)).getbbox()
    if nom == 'sacoche':
        l, h = x1 - x0, y1 - y0
        neuf = Image.new('L', (l * 2, h * 3), 0)
        t = ImageDraw.Draw(neuf)
        t.arc((l * .52, h * .15, l * 1.48, h * 4.1), 180, 360, fill=255, width=max(3, round(l * .07)))
        neuf.paste(al.crop((x0, y0, x1, y1)), (l // 2, round(h * 1.55)))
        t.line((l * .56, h * 2.08, l * 1.44, h * 2.08), fill=0, width=max(2, round(l * .04)))
        al = neuf
        x0, y0, x1, y1 = al.point(lambda v: 255 * (v > 100)).getbbox()
    c, x, y = max(x1 - x0, y1 - y0) * 1.06, (x0 + x1) / 2, (y0 + y1) / 2
    return al.crop([round(q) for q in (x - c / 2, y - c / 2, x + c / 2, y + c / 2)]).resize((160, 160), Image.LANCZOS)


def calques(aides=AIDES, rgs=None):
    """Deux calques par étape. La personne : sous la cape, elle porte déjà les plis, l'ombre froide et le reflet chaud. La cape : un masque qui dit
    combien de sa couleur se voit en chaque point, bords et broderies compris."""
    from PIL import Image
    d = lu('decor.png')
    h, l = d.shape[:2]
    teintes = json.load(open(f_('teintes.json'))) if os.path.exists(f_('teintes.json')) else eclairer()
    L_ = np.array([teintes[k] for k in TEMOINS], np.float32) / 255
    places, poids = {}, dict(fond=webp(Image.fromarray((d * 255 + .5).astype(np.uint8)), 'fond', 80))
    for aide in aides:
        for r in rgs or range(len(JOURS)):
            nom = f'{aide}-{r}'
            f = lu(f'{nom}-{"sarcelle" if r else "nue"}.png')
            zone, cor = json.load(open(f_(f'{nom}-fini'))), lu(f'{nom}-corps.png', 'L')
            if r:
                k = lu(f'{nom}-cape.png', 'L') > .004
                _, a, p = plis(L_, np.stack([lu(f'{nom}-{q}.png')[k] for q in TEMOINS]))
                f[k] = p / np.maximum(a, 1e-3)[:, None]
                w = np.zeros((h, l), np.float32)
                w[k] = 1 - a
                cor = np.maximum(cor, k * lu(f'{nom}-cape.png', 'L'))
            v, a = poser(f, d, cor, zone)
            b = boite(a, l, h)
            if r:
                x0, y0, x1, y1 = b
                al = Image.fromarray((w * 255 + .5).astype(np.uint8)[y0:y1, x0:x1])
                im = Image.new('RGBA', al.size, (255, 255, 255, 0))
                im.putalpha(al)
                poids[nom + '-cape'] = webp(im, nom + '-cape', 40, 90)
            poids[nom] = webp(coupe(v, a, b), nom, 66, 70)
            places[nom] = [int(b[0]), int(b[1]), int(b[2] - b[0]), int(b[3] - b[1])]
    for k in OBJETS:
        v = lu(f'objet-{k}-vu.png')
        v, a = poser(v, d, lu(f'objet-{k}-corps.png', 'L'), json.load(open(f_(f'objet-{k}-fini'))), 45)
        b = boite(a, l, h)
        poids[k] = webp(coupe(v, a, b), k, 82)
        places[k] = [int(b[0]), int(b[1]), int(b[2] - b[0]), int(b[3] - b[1])]
    for k in PIECES:
        p = f_(f'piece-{k}.png')
        if os.path.exists(p):
            al = silhouette(k, p)
            im = Image.new('RGBA', al.size, (0, 0, 0, 0))
            im.putalpha(al)
            poids['piece-' + k] = webp(im, 'piece-' + k, 40, 60)
    json.dump(dict(poids=poids, places=places), open(f_('calques.json'), 'w'))
    if len(places) == len(AIDES) * len(JOURS) + len(OBJETS) and 'PERSONNAGE_SORTIE' not in os.environ:
        import re
        js = os.path.join(RACINE, 'js', 'core', 'personnage-calques.js')
        ligne = 'const PLACES = Object.freeze({ ' + ', '.join(f'"{k}": [{", ".join(map(str, v))}]' for k, v in places.items()) + ' });'
        capes_ = 'const TEINTES = Object.freeze({ ' + ', '.join(f'{k}: "#{r:02X}{g:02X}{b:02X}"' for k, (r, g, b) in teintes.items()) + ' });'
        texte = re.sub(r'const TEINTES = Object\.freeze\(\{.*?\}\);', capes_, open(js).read(), flags=re.S)
        texte = re.sub(r'const PLACES = Object\.freeze\(\{.*?\}\);', ligne, texte, flags=re.S)
        open(js, 'w').write(texte)
    print(f'{len(poids)} images, {sum(poids.values()) / 1e6:.2f} Mo ; la plus lourde personne : {max(sum(v for n, v in poids.items() if n == k or n.startswith(k + "-")) for k in places) / 1000:.0f} Ko')
    return places


SEUIL = .07
OBJETS = ['endurance', 'force', 'technique', 'jeu', 'mobilite']
SORTIE = os.environ.get('PERSONNAGE_SORTIE') or os.path.join(RACINE, 'assets', 'atlas', 'personnage')
HAUT_FANAL = 1.4
TOURNER = dict(bottes=205)                  # de trois quarts, elles se cachent l'une l'autre
PROPRE = dict(cape=('cape',), fanal=('lanterne-',))              # une pièce dont l'objet portait déjà ce nom
ETRANGER = dict(sacoche=('besace-band',), sac=('bretelle', 'boucle', 'ardillon'), couverture=('boucle', 'ardillon'), lanterne=('lanterne-laniere',), fanal=('lanterne-laniere',))   # des sangles que le corps cache à moitié : seules, elles flottent
FAIRE = dict(rendu=rendu, modele=modele)
if __name__ == '__main__':
    os.makedirs(TRAVAIL, exist_ok=True)
    quoi, reste = sys.argv[1], sys.argv[2:]
    if quoi in FAIRE:
        FAIRE[quoi](reste[0], rangs(reste[1:]))
    elif quoi == 'pieces':
        pieces(reste)
    elif quoi == 'corps':
        corps(reste or AIDES)
    else:
        globals()[quoi]()
