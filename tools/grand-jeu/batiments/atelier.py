"""L'atelier des huit bâtiments : pierres posées une à une, bois taillé avec son fil, bardeaux que l'on peut percer puis remplacer.

Rien n'est une texture : chaque moellon, chaque planche est une petite forme, et sa matière est calculée. Tout ce qui partage une matière est réuni dans
un seul maillage (Chantier.poser), pour que la scène entière tienne en mémoire. Repère d'un bâtiment : la façade regarde -Y, X va vers la droite, mètres.
"""
import os
import sys

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(ICI, '..', '..', 'atlas-3d'))
from communs import *
import bpy
import hameau
from hameau import feuillage
from mathutils import Vector
from human import mat, tube, mesh, grid
from decors import *
from ouvrages import fumee
from scipy.ndimage import gaussian_filter

V3 = lambda *p: np.array(p, float)
uni = lambda v: np.asarray(v, float) / (np.linalg.norm(v) + 1e-12)


# ------------------------------------------------------------------ matières
class Noeuds:
    """Écrire un matériau sans répéter trente fois les mêmes lignes."""

    def __init__(s, m):
        m.use_nodes = True
        s.m, s.N, s.K = m, m.node_tree.nodes, m.node_tree.links
        s.b = s.N.get('Principled BSDF')

    def n(s, k, **e):
        q = s.N.new('ShaderNode' + k)
        for c, v in e.items():
            i = q.inputs[c.replace('_', ' ')]
            if hasattr(v, 'links'):
                s.K.new(v, i)
            else:
                i.default_value = v
        return q

    def calc(s, op, a, b=0.0, c=0.0):
        q = s.N.new('ShaderNodeMath')
        q.operation = op
        for i, v in enumerate((a, b, c)):
            if hasattr(v, 'links'):
                s.K.new(v, q.inputs[i])
            else:
                q.inputs[i].default_value = v
        return q.outputs[0]

    def attribut(s, nom, sortie='Vector'):
        q = s.N.new('ShaderNodeAttribute')
        q.attribute_name = nom
        return q.outputs[sortie]

    def bruit(s, v, ech, detail=8, rug=.6, etire=(1, 1, 1), tors=0.0):
        mp = s.n('Mapping', Vector=v, Scale=etire)
        return s.n('TexNoise', Vector=mp.outputs[0], Scale=ech, Detail=detail, Roughness=rug, Distortion=tors).outputs['Fac']

    def rampe(s, v, arrets):
        q = s.n('ValToRGB', Fac=v)
        e = q.color_ramp.elements
        for i, (p, col) in enumerate(arrets):
            x = e[i] if i < 2 else e.new(p)
            x.position, x.color = p, (*col, 1)
        return q.outputs[0]

    def fourchette(s, v, a, b, c=0.0, d=1.0, lisse=True):
        q = s.n('MapRange', Value=v, From_Min=a, From_Max=b, To_Min=c, To_Max=d)
        if lisse:
            q.interpolation_type = 'SMOOTHSTEP'
        return q.outputs[0]

    def mele(s, f, a, b, mode='MIX'):
        q = s.N.new('ShaderNodeMixRGB')
        q.blend_type = mode
        for i, v in enumerate((f, a, b)):
            if hasattr(v, 'links'):
                s.K.new(v, q.inputs[i])
            else:
                q.inputs[i].default_value = v if i == 0 else (*v, 1) if hasattr(v, '__len__') else (v, v, v, 1)
        return q.outputs[0]

    def relief(s, *couches):
        """couches : (hauteur, force, distance), de la plus large à la plus fine."""
        av = None
        for hh, f, d in couches:
            q = s.n('Bump', Height=hh, Strength=f, Distance=d)
            if av:
                s.K.new(av, q.inputs['Normal'])
            av = q.outputs[0]
        s.K.new(av, s.b.inputs['Normal'])

    def fini(s, col, rug=.85, metal=0.0):
        for k, v in (('Base Color', col), ('Roughness', rug), ('Metallic', metal)):
            if hasattr(v, 'links'):
                s.K.new(v, s.b.inputs[k])
            else:
                s.b.inputs[k].default_value = v
        return s.m


def matiere_bois(nom, sombre, clair, gris=.0, teinte=(.66, 1.28), fente=.8, mousse=0.0, rug=.84):
    q = Noeuds(bpy.data.materials.new(nom))
    f, t = q.attribut('fil'), q.attribut('teinte', 'Fac')
    o = q.n('TexCoord').outputs['Object']
    fil = q.bruit(f, 1.0, 9, .62, (1.3, 20, 20), .35)
    veine = q.bruit(f, 1.0, 5, .5, (.30, 5, 5), .9)
    cr = q.bruit(f, 1.0, 4, .5, (.55, 34, 34), .2)
    fe = q.fourchette(cr, .60, .67)
    c = q.rampe(q.calc('MULTIPLY_ADD', fil, .55, q.calc('MULTIPLY', veine, .45)), ((.34, sombre), (.66, clair)))
    c = q.mele(1, c, q.fourchette(t, 0, 1, *teinte, False), 'MULTIPLY')
    if gris:
        g = q.fourchette(q.bruit(o, 1.4, 6), .40, .62, 0, gris)
        c = q.mele(g, c, q.mele(1, (.215, .200, .180), q.fourchette(fil, .25, .75, .55, 1.35), 'MULTIPLY'))
    if mousse:
        nz = q.n('SeparateXYZ', Vector=q.n('NewGeometry').outputs['Normal']).outputs['Z']
        k = q.calc('MULTIPLY', q.fourchette(q.bruit(o, .85, 9, .66), .54, .66), q.fourchette(nz, .15, .6, 0, mousse))
        c = q.mele(k, c, q.rampe(q.bruit(o, 11, 6), ((.3, (.040, .050, .016)), (.7, (.105, .118, .040)))))
    c = q.mele(q.calc('MULTIPLY', fe, fente), c, tuple(x * .22 for x in sombre))
    q.relief((fil, .55, .010), (q.calc('SUBTRACT', 1, fe), .7, .012))
    return q.fini(c, rug)


def matiere_pierre(nom, cols, mousse=.4, lichen=.5, grain=1.0, suie=0.0, bas=None):
    """cols : trois ou quatre teintes, tirées pierre par pierre. mousse : sur ce qui regarde le ciel. suie : noirci, pour le foyer."""
    q = Noeuds(bpy.data.materials.new(nom))
    t = q.attribut('teinte', 'Fac')
    o = q.n('TexCoord').outputs['Object']
    n = len(cols)
    c = q.rampe(t, [(i / (n - 1), k) for i, k in enumerate(cols)])
    g1, g2, g3 = q.bruit(o, 3.2, 10, .62), q.bruit(o, 17, 8, .65), q.bruit(o, 70, 4, .6)
    c = q.mele(1, c, q.fourchette(g1, .28, .72, .62, 1.36), 'MULTIPLY')
    c = q.mele(.75, c, q.fourchette(g2, .30, .72, .60, 1.35), 'MULTIPLY')
    if lichen:
        k = q.fourchette(q.bruit(o, 6.5, 10, .72), .60, .65, 0, lichen)
        c = q.mele(k, c, q.rampe(q.bruit(o, 2.0, 2), ((.42, (.43, .42, .35)), (.60, (.40, .30, .10)))))
    if mousse:
        nz = q.n('SeparateXYZ', Vector=q.n('NewGeometry').outputs['Normal']).outputs['Z']
        k = q.calc('MULTIPLY', q.fourchette(q.bruit(o, 1.5, 9, .66), .47, .62), q.fourchette(nz, .05, .75, 0, mousse))
        c = q.mele(k, c, q.rampe(g2, ((.3, (.040, .052, .016)), (.7, (.110, .125, .040)))))
    if suie:
        c = q.mele(suie, c, (.018, .015, .013))
    q.relief((g1, .5, .05), (g2, .65, .016 * grain), (g3, .4, .004 * grain))
    return q.fini(c, .93)


def matiere_enduit(nom, col, sale=(.16, .13, .09), z=(-.1, 1.5)):
    """Chaux passée à la main : nuages, coulures, bas sali par la pluie."""
    q = Noeuds(bpy.data.materials.new(nom))
    o = q.n('TexCoord').outputs['Object']
    g1, g2 = q.bruit(o, 1.1, 9, .6), q.bruit(o, 9, 9, .6)
    co = q.bruit(o, 1.0, 6, .6, (5, 5, .5))
    c = q.mele(1, col, q.fourchette(g1, .3, .7, .74, 1.16), 'MULTIPLY')
    c = q.mele(.6, c, q.fourchette(g2, .3, .7, .72, 1.18), 'MULTIPLY')
    c = q.mele(q.fourchette(co, .52, .78, 0, .55), c, sale)
    zz = q.n('SeparateXYZ', Vector=o).outputs['Z']
    k = q.calc('MULTIPLY', q.fourchette(zz, z[1], z[0], 0, .85), q.fourchette(g1, .30, .62))
    c = q.mele(k, c, sale)
    q.relief((g1, .4, .05), (g2, .5, .012))
    return q.fini(c, .95)


def matiere_fer(nom='fer', rouille=.45, clair=.10):
    q = Noeuds(bpy.data.materials.new(nom))
    o = q.n('TexCoord').outputs['Object']
    g, f = q.bruit(o, 7, 9, .66), q.bruit(o, 46, 5)
    k = q.fourchette(g, .50, .64, 0, rouille)
    c = q.mele(k, (clair, clair * .97, clair * .93), q.rampe(f, ((.3, (.085, .034, .014)), (.7, (.20, .088, .034)))))
    q.relief((f, .5, .006),)
    return q.fini(c, q.fourchette(k, 0, .4, .46, .92), q.calc('SUBTRACT', .9, k))


def matiere_verre(nom='verre-clair'):
    m = mat(nom, (.62, .74, .70), .06, var=.02)
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Alpha'].default_value = .20
    b.inputs['Specular IOR Level'].default_value = .9
    return m


def matieres(A):
    """Les matières du hameau, telles quelles, puis celles du grand jeu."""
    M = hameau.matieres(A)
    S = A['saison']
    M['corde'] = mat('corde', (.46, .38, .26), .9, var=.2)
    M['bg'] = mat('bois-gris', (.205, .170, .132), .88, bump=1, scale=10, var=.34)
    M['argile'] = mat('argile', (.40, .255, .155), .92, bump=.9, scale=9, var=.22)
    M['pain'] = mat('pain-table', (.42, .215, .080), .75, bump=.6, scale=24, var=.4)
    M['dedans'] = mat('dedans', (.12, .07, .04), .9, emit=((.80, .33, .09), .55), var=.42)
    M['bougie'] = mat('bougie', (.8, .7, .5), .6, emit=((1, .55, .2), 1.6))
    for k, v in {'volet-vert': (.060, .105, .080), 'porte-verte': (.050, .092, .070), 'volet-bleu': (.070, .125, .165), 'porte-bleue': (.060, .110, .150),
                 'volet-rouge': (.230, .060, .036), 'porte-rouge': (.200, .052, .032), 'volet-ocre': (.34, .20, .065)}.items():
        M[k] = hameau.voiler(mat(k, v, .72, bump=.8, scale=14, var=.24), (.20, .165, .125), 6, .63, .06)
    for k, v in {'toile-blanche': (.62, .58, .50), 'toile-bleue': (.10, .17, .25), 'toile-ocre': (.46, .27, .10), 'toile-sarcelle': (.085, .215, .205), 'toile-ecrue': (.50, .43, .32),
                 'toile-prune': (.17, .085, .13)}.items():
        M[k] = feuillage(k, v)
    M['feuille'] = feuillage('feuille', tuple(q * (1.0 if S != 'automne' else .8) for q in (.075, .115, .032)))
    M['chou'] = feuillage('chou', (.135, .195, .125))
    M['sauge'] = feuillage('sauge', (.165, .195, .135))
    M['vigne'] = feuillage('vigne', {'automne': (.36, .075, .025)}.get(S, (.060, .090, .026)))
    for k, v in {'rouge': (.52, .045, .030), 'rose': (.62, .20, .20), 'jaune': (.78, .46, .045), 'lavande': (.30, .21, .50), 'blanc': (.72, .70, .62)}.items():
        M[k] = feuillage(k, v)
    # le grand jeu
    M['bois'] = matiere_bois('gj-bois', (.052, .032, .019), (.168, .108, .064), .38)
    M['bois-clair'] = matiere_bois('gj-bois-clair', (.135, .080, .042), (.350, .222, .122), .16)
    M['bois-neuf'] = matiere_bois('gj-bois-neuf', (.300, .185, .090), (.590, .405, .215), 0, (.82, 1.14), .45)
    M['bois-gris'] = matiere_bois('gj-bois-gris', (.075, .062, .050), (.235, .200, .160), .75, mousse=.35)
    M['bois-brule'] = matiere_bois('gj-bois-brule', (.010, .009, .008), (.060, .046, .036), .15)
    M['ecorce-b'] = matiere_bois('gj-ecorce', (.045, .034, .025), (.170, .128, .092), .5, fente=1, mousse=.5)
    M['bardeau'] = matiere_bois('gj-bardeau', (.070, .054, .042), (.195, .158, .124), .55, (.52, 1.55), .6, mousse=.9)
    M['bardeau-neuf'] = matiere_bois('gj-bardeau-neuf', (.240, .150, .080), (.460, .310, .172), .10, (.70, 1.25), .4)
    M['planche-verte'] = matiere_bois('gj-planche-verte', (.030, .058, .046), (.078, .130, .100), .22, (.8, 1.2), .5)
    M['planche-bleue'] = matiere_bois('gj-planche-bleue', (.034, .066, .088), (.090, .155, .195), .22, (.8, 1.2), .5)
    M['planche-ocre'] = matiere_bois('gj-planche-ocre', (.190, .100, .030), (.400, .245, .090), .22, (.8, 1.2), .5)
    M['chaume'] = matiere_bois('gj-chaume', (.085, .066, .038), (.270, .210, .125), .55, (.45, 1.55), .5, mousse=.55, rug=.95)
    P = ((.150, .132, .112), (.255, .222, .178), (.205, .196, .182), (.345, .305, .238))
    M['moellon'] = matiere_pierre('gj-moellon', P)
    M['moellon-neuf'] = matiere_pierre('gj-moellon-neuf', ((.400, .355, .275), (.480, .430, .340), (.430, .400, .340)), 0, .08)
    M['taille'] = matiere_pierre('gj-taille', ((.290, .262, .218), (.375, .340, .280), (.330, .310, .272)), .35, .30, .7)
    M['taille-neuve'] = matiere_pierre('gj-taille-neuve', ((.460, .420, .340), (.540, .490, .400)), 0, .05, .7)
    M['moellon-r'] = matiere_pierre('gj-moellon-r', ((.120, .108, .094), (.300, .262, .208), (.190, .186, .178), (.250, .226, .186), (.395, .350, .275), (.165, .158, .150)), .95, .55)      # les remparts : dehors toute l'année, plus de mousse
    M['moellon-b'] = matiere_pierre('gj-moellon-b', ((.300, .225, .155), (.385, .320, .240), (.250, .205, .160)), .8, .4)                       # une reprise, tirée d'une autre carrière
    M['mortier-r'] = mat('gj-mortier-r', (.285, .255, .205), .97, bump=1, scale=30, var=.35)
    M['suie'] = matiere_pierre('gj-suie', P, 0, 0, suie=.80)
    M['ardoise'] = matiere_pierre('gj-ardoise', ((.070, .078, .086), (.115, .122, .128), (.088, .096, .112), (.150, .148, .140)), .45, .35, .6)
    M['mortier'] = mat('gj-mortier', (.165, .145, .115), .97, bump=1, scale=30, var=.25)
    M['mortier-neuf'] = mat('gj-mortier-neuf', (.420, .375, .295), .97, bump=1, scale=30, var=.12)
    for k, v in {'chaux': (.600, .540, .430), 'chaux-ocre': (.540, .365, .200), 'chaux-rose': (.545, .400, .300), 'chaux-neuve': (.72, .68, .59)}.items():
        M[k] = matiere_enduit('gj-' + k, v)
    M['fer'], M['fer-neuf'] = matiere_fer('gj-fer'), matiere_fer('gj-fer-neuf', .06, .20)
    M['laiton'] = mat('gj-laiton', (.42, .27, .10), .36, .9, bump=.3, scale=40, var=.25)
    M['cuir'] = mat('gj-cuir', (.130, .062, .030), .62, bump=.9, scale=26, var=.35)
    M['charbon'] = mat('gj-charbon', (.018, .017, .017), .62, bump=1, scale=22, var=.4)
    M['foin'] = mat('gj-foin', (.360, .275, .125), .95, bump=1, scale=40, var=.22)
    M['braise'] = mat('gj-braise', (.9, .22, .03), 1, emit=((1, .24, .03), 9), var=.4)
    M['sac'] = mat('gj-sac', (.330, .265, .175), .95, bump=1, scale=70, var=.18)
    M['verre'] = matiere_verre()
    M['terreau'] = mat('gj-terreau', (.060, .042, .028), .97, bump=1, scale=18, var=.4)
    return M


# ------------------------------------------------------------------ le chantier : tout ce qui partage une matière devient un seul maillage
def _pave_arrondi(n=4, p=5.0):
    """Surface d'un cube découpée en n x n, arrondie : le gabarit de toutes les pierres."""
    idx, V, F = {}, [], []

    def v(q):
        if q not in idx:
            idx[q] = len(V)
            V.append(q)
        return idx[q]
    for ax in range(3):
        for s in (0, n):
            for i in range(n):
                for j in range(n):
                    f = []
                    for a, b in ((0, 0), (1, 0), (1, 1), (0, 1)):
                        q = [0, 0, 0]
                        q[ax], q[(ax + 1) % 3], q[(ax + 2) % 3] = s, i + a, j + b
                        f.append(v(tuple(q)))
                    F.append(f if s else f[::-1])
    P = np.array(V, float) / n * 2 - 1
    if n == 3:
        P = np.where(np.abs(P) < .5, np.sign(P) * .80, P)                      # peu de points : on les met près des arêtes, sinon l'ombrage lissé fait un tonneau
    P = np.sign(P) * np.abs(P) ** .8
    R = P / (np.abs(P) ** p).sum(1, keepdims=True) ** (1 / p)
    return R, np.array(F)


GABARIT, GAB_F = _pave_arrondi()
GAB_VIF, GAB_VF = _pave_arrondi(4, 14.0)


def pierres_de_loin(n=2):
    """Le village entier se regarde à quarante mètres : une pierre y fait six pixels, vingt-six points lui suffisent au lieu de quatre-vingt-dix-huit. Sans cela, le niveau 3 demande quatorze gigaoctets."""
    global GABARIT, GAB_VIF, GAB_F, GAB_VF
    GABARIT, GAB_F = _pave_arrondi(n, 9.0)                                      # si peu de points arrondissent trop : la pierre aurait l'air d'un galet
    GAB_VIF, GAB_VF = _pave_arrondi(3, 14.0)


class Chantier:
    LISSES = ('moellon', 'moellon-r', 'moellon-b', 'moellon-neuf', 'taille', 'taille-neuve', 'suie', 'ardoise', 'chaux', 'chaux-ocre', 'chaux-rose', 'chaux-neuve', 'cuir', 'sac', 'fer', 'fer-neuf', 'laiton', 'charbon', 'braise')

    def __init__(s, M, A, graine=0):
        s.M, s.A, s.r, s.lots = M, A, np.random.default_rng(graine), {}

    def ajoute(s, m, V, F, fil=None, teinte=None, lisse=None):
        V = np.asarray(V, float)
        n = len(V)
        fil = V if fil is None else np.asarray(fil, float)
        t = np.full(n, s.r.random()) if teinte is None else np.broadcast_to(np.asarray(teinte, float), (n,)) if np.ndim(teinte) == 0 else np.asarray(teinte, float)
        s.lots.setdefault((m, (m in s.LISSES) if lisse is None else lisse), []).append((V, np.asarray(F, int), fil, t))

    def poser(s):
        """Passe des listes aux maillages, puis vide les listes."""
        for (m, lisse), L in s.lots.items():
            k = np.cumsum([0] + [len(q[0]) for q in L])
            V = np.concatenate([q[0] for q in L])
            Fs = {}
            for d, q in zip(k, L):
                Fs.setdefault(q[1].shape[1], []).append(q[1] + d)
            lp = np.concatenate([np.concatenate(f).ravel() for f in Fs.values()])
            sz = np.concatenate([np.full(sum(len(x) for x in f), c) for c, f in Fs.items()])
            me = bpy.data.meshes.new('gj-' + m)
            me.vertices.add(len(V))
            me.vertices.foreach_set('co', V.astype(np.float32).ravel())
            me.loops.add(len(lp))
            me.loops.foreach_set('vertex_index', lp.astype(np.int32))
            me.polygons.add(len(sz))
            me.polygons.foreach_set('loop_start', np.concatenate([[0], np.cumsum(sz)[:-1]]).astype(np.int32))
            me.update(calc_edges=True)
            a = me.attributes.new('fil', 'FLOAT_VECTOR', 'POINT')
            a.data.foreach_set('vector', np.concatenate([q[2] for q in L]).astype(np.float32).ravel())
            a = me.attributes.new('teinte', 'FLOAT', 'POINT')
            a.data.foreach_set('value', np.concatenate([q[3] for q in L]).astype(np.float32))
            (me.shade_smooth if lisse else me.shade_flat)()
            me.materials.append(s.M[m])
            o = bpy.data.objects.new('gj-' + m, me)
            bpy.context.scene.collection.objects.link(o)
        s.lots = {}

    def poser_en(s, p, rot=0):
        """Le même chantier, posé ailleurs dans le bâtiment."""
        s_, o = s, V3(*p)
        R = rotation(rot)
        s.lots = {k: [(q[0] @ R.T + o, *q[1:]) for q in L] for k, L in s.lots.items()}
        s_.poser()

    # -------------------------------------------------------------- bois
    def bois(s, a, b, w, h_, m='bois', haut=None, ch=.12, seg=.42, usure=None, fleche=0.0, bout=1.0, casse=0):
        """Une pièce de bois de a à b, large de w, haute de h_. bout : ce qu'il reste de section au bout. casse : 1, le bout b est éclaté."""
        a, b = np.asarray(a, float), np.asarray(b, float)
        r = s.r
        x = b - a
        L = np.linalg.norm(x)
        x = x / L
        ref = np.asarray(haut, float) if haut is not None else V3(0, 0, 1) if abs(x[2]) < .92 else V3(0, 1, 0)
        y = uni(np.cross(ref, x))
        z = np.cross(x, y)
        q = ch * min(w, h_)
        u = usure if usure is not None else .035 * min(w, h_)
        S = np.array([(-w / 2 + q, -h_ / 2), (w / 2 - q, -h_ / 2), (w / 2, -h_ / 2 + q), (w / 2, h_ / 2 - q), (w / 2 - q, h_ / 2), (-w / 2 + q, h_ / 2), (-w / 2, h_ / 2 - q), (-w / 2, -h_ / 2 + q)])
        n = max(2, int(math.ceil(L / seg)) + 1)
        T = np.linspace(0, 1, n)
        k = (1 - (1 - bout) * T)[:, None, None]
        P = S[None] * k + r.normal(0, u, (n, 8, 2)) * .6 + r.normal(0, u, (n, 1, 2)) * (T * (1 - T) * 4)[:, None, None]
        tt = np.broadcast_to(T[:, None] * L, (n, 8)).copy()
        if casse:
            tt[-1] += r.uniform(-.9, .35, 8) * min(w, h_) * 2.2
            P[-1] *= r.uniform(.25, .9, (8, 1))
        V = a + x * tt[..., None] + y * P[..., :1] + z * P[..., 1:] + ref * (fleche * (T * (1 - T) * 4))[:, None, None] * -1
        i, j = np.meshgrid(np.arange(n - 1), np.arange(8), indexing='ij')
        i, j = i.ravel(), j.ravel()
        F = np.c_[i * 8 + j, i * 8 + (j + 1) % 8, (i + 1) * 8 + (j + 1) % 8, (i + 1) * 8 + j]
        e = (n - 1) * 8
        F = np.r_[F, [(3, 2, 1, 0), (7, 4, 3, 0), (7, 6, 5, 4), (e, e + 1, e + 2, e + 3), (e, e + 3, e + 4, e + 7), (e + 4, e + 5, e + 6, e + 7)]]
        of = r.uniform(0, 60, 3)
        fil = np.dstack([tt, P[..., 0], P[..., 1]]) + of
        s.ajoute(m, V.reshape(-1, 3), F, fil.reshape(-1, 3))

    def rond(s, P, r0, r1=None, m='bois-clair', n=9, usure=.05, bouts=True):
        """Bois rond, perche ou branche, le long des points P."""
        P = np.asarray(P, float)
        r1 = r0 if r1 is None else r1
        k = len(P)
        if k == 2:
            c = max(3, int(np.linalg.norm(P[1] - P[0]) / .4) + 1)
            P = P[0] + (P[1] - P[0]) * np.linspace(0, 1, c)[:, None]
            P[1:-1] += s.r.normal(0, r0 * .16, (c - 2, 3))
            k = c
        T = np.gradient(P, axis=0)
        T /= np.linalg.norm(T, axis=1, keepdims=True)
        ref = V3(.31, .17, .94) if abs(T[0, 2]) < .8 else V3(1, .1, 0)
        A_ = np.linspace(0, PI2, n, endpoint=False)
        R = np.linspace(r0, r1, k)
        V, fil = [], []
        lo = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
        of = s.r.uniform(0, 60, 3)
        for i in range(k):
            u = uni(np.cross(ref, T[i]))
            v = np.cross(T[i], u)
            q = R[i] * (1 + s.r.normal(0, usure, n))
            V.append(P[i] + np.outer(np.cos(A_) * q, u) + np.outer(np.sin(A_) * q, v))
            fil.append(np.c_[np.full(n, lo[i]), np.cos(A_) * q, np.sin(A_) * q] + of)
        F = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(k - 1) for j in range(n)]
        V, fil = np.concatenate(V), np.concatenate(fil)
        t = s.r.random()
        s.ajoute(m, V, F, fil, t, True)
        if bouts:
            for i, g in ((0, 1), (k - 1, -1)):
                W = np.r_[V[i * n:i * n + n], [P[i]]]
                s.ajoute(m, W, [(j, (j + 1) % n, n)[::g * -1] for j in range(n)], np.r_[fil[i * n:i * n + n], [fil[i * n:i * n + n].mean(0)]], t, False)

    def planches(s, a, b, haut, larg, m='bois-clair', ep=.03, w=.17, jeu=.012, dents=.03, manque=0.0):
        """Des planches côte à côte : chacune va de a vers b ; elles se suivent le long de « haut » (un vecteur unité) sur « larg » mètres."""
        a, b, u = np.asarray(a, float), np.asarray(b, float), uni(haut)
        nn = uni(np.cross(b - a, u))
        q = 0.0
        d = uni(b - a)
        while q < larg - .02:
            l = min(w * s.r.uniform(.78, 1.22), larg - q)
            if s.r.random() >= manque:
                o = u * (q + l / 2) + nn * s.r.normal(0, ep * .12)
                s.bois(a + o + d * s.r.uniform(-dents, dents), b + o + d * s.r.uniform(-dents, dents), ep, l - jeu, m, u, .10, .9, .002)
            q += l

    # -------------------------------------------------------------- pierre
    def blocs(s, C, X, T, m, vif=False, jeu=.10, bosse=.05):
        """N pierres d'un coup : centres C, repères X (N, 3, 3 : colonnes = axes), tailles T."""
        C, T = np.asarray(C, float), np.asarray(T, float)
        N = len(C)
        if not N:
            return
        X = np.broadcast_to(np.asarray(X, float), (N, 3, 3))
        r = s.r
        G = (GAB_VIF if vif else GABARIT)
        c = np.stack([(1 + G[:, 0] * a) * (1 + G[:, 1] * b) * (1 + G[:, 2] * d) / 8 for a in (-1, 1) for b in (-1, 1) for d in (-1, 1)], 1)      # poids des huit coins
        P = G[None] + np.einsum('vk,nkd->nvd', c, r.normal(0, jeu * (.4 if vif else 1), (N, 8, 3)))
        w, ph = r.normal(0, 2.1, (N, 5, 3)), r.uniform(0, 6.28, (N, 5, 1))
        b = np.sin(np.einsum('nkd,vd->nkv', w, G) + ph).sum(1) * bosse * (.35 if vif else 1)
        P = P * (1 + b[..., None] * .5)
        V = C[:, None] + np.einsum('nij,nvj->nvi', X, P * T[:, None] / 2)
        F = ((GAB_VF if vif else GAB_F)[None] + (np.arange(N) * len(G))[:, None, None]).reshape(-1, 4)
        s.ajoute(m, V.reshape(-1, 3), F, None, np.repeat(r.random(N), len(G)), True)

    def pave(s, p, t, m, rot=0.0, jeu=.03, incl=(0, 0)):
        """Une pierre taillée seule : seuil, dalle, corbeau."""
        s.blocs([p], [rotation(rot, *incl)], [t], m, True, jeu)

    def mur(s, p0, p1, z0, plein, hmax, ep=.5, m='moellon', mort='mortier', rang=(.17, .30), lg=(.24, .60), neuf=None, pied=.35, faces=(True, True), chaines=True, varie=0.0, autre=None, creux=.07, taillee=False, arase=False):
        """Un mur de moellons, assise par assise, de p0 à p1. plein(s, z) dit où il y a de la pierre : pignons, baies, brèches. neuf(s, z) : ce qui a été remonté.
        varie : part des places tenues par deux petites pierres au lieu d'une ; autre(s, z) : une reprise ancienne, d'une autre pierre ; creux : retrait du mortier ; taillee : des pierres dégrossies au marteau, arêtes vives, au lieu de galets ; arase : la dernière assise finit pile à hmax, pour porter un couronnement."""
        r = s.r
        p0, p1 = np.asarray(p0, float)[:2], np.asarray(p1, float)[:2]
        L = np.linalg.norm(p1 - p0)
        d = (p1 - p0) / L
        n = np.array([-d[1], d[0]])
        X = np.array([[d[0], n[0], 0], [d[1], n[1], 0], [0, 0, 1]])
        S = np.arange(.02, L, .04)
        z = -pied
        G = {}
        B = {}
        while z < hmax:
            hr = r.uniform(*rang)
            if arase and hmax - z - hr < rang[0]:
                hr = hmax - z if hmax - z <= rang[1] else (hmax - z) / 2
            ok = plein(S, np.full_like(S, z + hr * .55)) & (S < L)
            k = np.flatnonzero(np.diff(np.r_[0, ok.astype(int), 0]))
            for a, b in zip(k[::2], k[1::2]):
                sa, sb = max(0, S[a] - .02), min(L, S[min(b, len(S)) - 1] + .02)
                if sb - sa < .10:
                    continue
                q = p0 + d * (sa + sb) / 2
                g = 'n' if neuf is not None and neuf((sa + sb) / 2, z + hr / 2) else 'v'
                B.setdefault(g, []).append((q[0], q[1], z0 + z + hr / 2, sb - sa - .05, ep - creux, hr + .01))
                bouts = []
                t0 = min(r.uniform(.24, .50), (sb - sa) / 2) if chaines else 0
                t1 = min(r.uniform(.24, .50), (sb - sa) / 2) if chaines else 0
                if chaines:
                    bouts = [(sa, sa + t0, 0), (sb - t1, sb, 0)]
                for f in (-1, 1):
                    if not faces[(f + 1) // 2]:
                        continue
                    x = sa + t0
                    while x < sb - t1 - .02:
                        l = r.uniform(*lg)
                        if sb - t1 - x - l < .20:
                            l = sb - t1 - x
                        bouts.append((x, x + l, f))
                        x += l
                for a_, b_, f in bouts:
                    sa_ = r.uniform(.015, .055)
                    e = ep + 2 * sa_ if f == 0 else .22
                    c = p0 + d * (a_ + b_) / 2 + n * (0 if f == 0 else f * (ep / 2 + sa_ - .11))
                    g = 'n' if neuf is not None and neuf((a_ + b_) / 2, z + hr / 2) else 'a' if autre is not None and autre((a_ + b_) / 2, z + hr / 2) else 'v'
                    if f and hr > .22 and r.random() < varie:
                        t = r.uniform(.35, .65)
                        u = (b_ - a_) * r.uniform(-.12, .12)                     # deux pierres plates l'une sur l'autre, joints décalés
                        G.setdefault(g, []).append((c[0], c[1], z0 + z + hr * t / 2, b_ - a_ - .02, e, hr * t - .02))
                        G[g].append((c[0] + d[0] * u, c[1] + d[1] * u, z0 + z + hr * (1 + t) / 2, b_ - a_ - .02, e - .02, hr * (1 - t) - .02))
                        continue
                    G.setdefault(g, []).append((c[0], c[1], z0 + z + hr / 2, b_ - a_ - r.uniform(.006, .022), e, hr - r.uniform(.006, .020)))
            z += hr
        for g, Q in G.items():
            Q = np.array(Q)
            s.blocs(Q[:, :3], X, Q[:, 3:], {'v': m, 'n': 'moellon-neuf', 'a': 'moellon-b'}[g], taillee, .15 if taillee else .10, .11 if taillee else .05)
        for g, Q in B.items():
            s.paves_plats(np.array(Q), X, mort if g == 'v' else 'mortier-neuf')

    def paves_plats(s, Q, X, m):
        """Des boîtes simples (cœur de mur, joints) : centre et taille en une ligne."""
        c = np.array([(a, b, d) for a in (-.5, .5) for b in (-.5, .5) for d in (-.5, .5)])
        V = Q[:, None, :3] + np.einsum('ij,nvj->nvi', X, c[None] * Q[:, None, 3:])
        f = np.array([(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)])
        s.ajoute(m, V.reshape(-1, 3), (f[None] + np.arange(len(Q))[:, None, None] * 8).reshape(-1, 4))

    def enduit(s, p0, p1, z0, plein, hmax, ep=.5, m='chaux', manque=.40, cote=-1, sortie=.055, graine=0, pas=.05, bas=0.0):
        """La chaux par-dessus la pierre. Là où elle est tombée, elle passe derrière les moellons : on les voit, avec leur relief."""
        p0, p1 = np.asarray(p0, float)[:2], np.asarray(p1, float)[:2]
        L = np.linalg.norm(p1 - p0)
        d = (p1 - p0) / L
        n = np.array([-d[1], d[0]]) * cote
        ns, nz = int(L / pas) + 1, int((hmax - bas) / pas) + 1
        S, Z = np.meshgrid(np.linspace(0, L, ns), np.linspace(bas, hmax, nz), indexing='ij')
        b = bruit2(S, Z, 1.15, 300 + graine, 5)
        f = np.clip((b + .52 - manque * 1.2 + .28 * np.clip(Z / hmax, 0, 1)) / .10, 0, 1)
        o = ep / 2 + sortie + .008 * bruit2(S, Z, 1.6, 310 + graine, 3) - .13 * (1 - f)
        V = np.dstack([p0[0] + d[0] * S + n[0] * o, p0[1] + d[1] * S + n[1] * o, z0 + Z]).reshape(-1, 3)
        i, j = np.meshgrid(np.arange(ns - 1), np.arange(nz - 1), indexing='ij')
        c = plein((S[:-1, :-1] + S[1:, 1:]) / 2, (Z[:-1, :-1] + Z[1:, 1:]) / 2) & ((f[:-1, :-1] + f[1:, 1:] + f[1:, :-1] + f[:-1, 1:]) > 0)
        i, j = i[c], j[c]
        F = np.c_[i * nz + j, (i + 1) * nz + j, (i + 1) * nz + j + 1, i * nz + j + 1]
        s.ajoute(m, V, F if cote < 0 else F[:, ::-1])

    def arc(s, p0, p1, z0, sc, larg, naiss, fl, ep=.5, m='taille', n=9, prof=.12, haut=.30):
        """Les claveaux d'une baie cintrée : sc, centre le long du mur ; naiss, hauteur où l'arc commence ; fl, sa flèche. Et ses jambages."""
        p0, p1 = np.asarray(p0, float)[:2], np.asarray(p1, float)[:2]
        d = uni(p1 - p0)
        nn = np.array([-d[1], d[0]])
        C, X, T = [], [], []
        a_ = np.linspace(0, math.pi, n + 1)
        for a, b in zip(a_, a_[1:]):
            q = (a + b) / 2
            dx, dz = (larg / 2 + haut / 2 - .02) * math.cos(q), (fl + haut / 2 - .02) * math.sin(q)
            u = uni(V3(math.cos(q) / (larg / 2), math.sin(q) / fl, 0))
            ra, ta = V3(d[0] * u[0], d[1] * u[0], u[1]), V3(-d[0] * u[1], -d[1] * u[1], u[0])
            c = p0 + d * (sc + dx)
            C.append((c[0], c[1], z0 + naiss + dz))
            X.append(np.stack([ta, V3(nn[0], nn[1], 0), ra], 1))
            la = math.hypot((larg / 2 + haut * .6) * (math.cos(a) - math.cos(b)), (fl + haut * .6) * (math.sin(a) - math.sin(b)))
            T.append((la, ep + prof, haut * s.r.uniform(.9, 1.15)))
        for g in (-1, 1):
            z = -.05
            while z < naiss - .05:
                t = min(s.r.uniform(.24, .38), naiss - z)
                w = s.r.uniform(.24, .42)
                c = p0 + d * (sc + g * (larg / 2 + w / 2 - .03))
                C.append((c[0], c[1], z0 + z + t / 2))
                X.append(np.array([[d[0], nn[0], 0], [d[1], nn[1], 0], [0, 0, 1]]))
                T.append((w, ep + prof, t - .01))
                z += t
        s.blocs(C, X, T, m, True)

    def cheminee(s, x, y, z0, z1, w0, w1=None, m='moellon', coiffe=True, prof=None, exp=1.0, neuf_z=None, m2='mortier', pots=0):
        """Souche de pierre, plus large en bas si w0 > w1, assise par assise. neuf_z : remontée à neuf au-dessus de cette hauteur."""
        w1 = w0 if w1 is None else w1
        k = 1 if prof is None else prof / w0
        z = z0
        G = {}
        B = []
        while z < z1:
            hr = s.r.uniform(.17, .27)
            w = w0 + (w1 - w0) * ((z - z0) / (z1 - z0)) ** exp
            wy = w * k if prof is None or w1 == w0 else w1 + (prof - w1) * (1 - ((z - z0) / (z1 - z0)) ** exp)
            g = 'n' if neuf_z is not None and z > neuf_z else 'v'
            B.append((x, y, z + hr / 2, w - .10, wy - .10, hr + .01))
            for ax in (0, 1):
                l, o = (w, wy) if ax == 0 else (wy, w)
                l -= .02 if (int(z / .2) % 2) == ax else .42
                for f in (-1, 1):
                    q = -l / 2
                    while q < l / 2 - .02:
                        t = s.r.uniform(.22, .42)
                        if l / 2 - q - t < .16:
                            t = l / 2 - q
                        c = (x + q + t / 2, y + f * (o / 2 - .09)) if ax == 0 else (x + f * (o / 2 - .09), y + q + t / 2)
                        G.setdefault(g, []).append((*c, z + hr / 2, *((t - .015, .22) if ax == 0 else (.22, t - .015)), hr - .012))
                        q += t
            z += hr
        for g, Q in G.items():
            Q = np.array(Q)
            s.blocs(Q[:, :3], np.eye(3), Q[:, 3:], m if g == 'v' else 'moellon-neuf')
        s.paves_plats(np.array(B), np.eye(3), m2)
        if coiffe:
            t = 'taille' if neuf_z is None else 'taille-neuve'
            wy = w1 * (k if prof is None else 1)
            s.pave((x, y, z1 + .05), (w1 + .20, wy + .20, .13), t)
            for a in (-1, 1):
                s.pave((x + a * (w1 / 2 - .10), y, z1 + .22), (.20, wy * .94, .26), t)
            s.pave((x, y, z1 + .39), (w1 + .14, wy + .14, .10), t)
        for i in range(pots):
            xx = x + (i - (pots - 1) / 2) * w1 * .45
            s.tour([(0.0, .13), (.05, .14), (.40, .11), (.44, .125), (.44, .09), (.1, .09)], (xx, y, z1 + (.42 if coiffe else 0)), 'argile')

    def tour(s, prof, p, m, n=20, axe=None, lisse=True, ech=1.0):
        """Objet tourné : prof = [(hauteur, rayon)…]. axe : matrice 3x3 (colonnes) pour le coucher."""
        A_ = np.linspace(0, PI2, n, endpoint=False)
        V = np.concatenate([np.c_[r_ * np.cos(A_), r_ * np.sin(A_), np.full(n, z)] for z, r_ in prof]) * ech
        fil = np.c_[V[:, 2], V[:, 0], V[:, 1]] + s.r.uniform(0, 40, 3)
        if axe is not None:
            V = V @ np.asarray(axe, float).T
        k = len(prof)
        F = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(k - 1) for j in range(n)]
        s.ajoute(m, V + np.asarray(p, float), F, fil, None, lisse)

    # -------------------------------------------------------------- toits
    def pan(s, O, U, V, w, l, dans=None, trou=None, neuf=None, m='bardeau', m2='bardeau-neuf', part_neuf=.0, pureau=.19, lb=.155, chevrons=.62, deb=True, glisse=.02, nx=None, ch=(.085, .115), volige=True, sec='bois', ep=.022):
        """Un versant couvert de bardeaux. O : le coin gauche du faîte ; U : le long du faîte ; V : vers le bas de la pente ; w, l : ses dimensions.
        dans(u, v) : la forme (croupe, noue). trou(u, v) : ce qui a été arraché. neuf(u, v) : ce qui a été remplacé, en bois clair."""
        r = s.r
        O, U, V = np.asarray(O, float), uni(U), uni(V)
        N = uni(np.cross(V, U)) if np.cross(V, U)[2] > 0 else uni(np.cross(U, V))
        dans = dans or (lambda u, v: np.ones_like(np.asarray(u, float), bool))
        tr = trou or (lambda u, v: np.zeros_like(np.asarray(u, float), bool))
        ne = neuf or (lambda u, v: np.zeros_like(np.asarray(u, float), bool))
        rangs = int(l / pureau) + 1
        Q = []
        for j in range(rangs):
            v1 = l + .05 - j * pureau                                     # le bas du bardeau
            u = -r.uniform(0, lb)
            while u < w:
                q = lb * r.uniform(.62, 1.35)
                Q.append((u + q / 2, v1 + r.normal(0, .010), q - r.uniform(.004, .014)))
                u += q
        Q = np.array(Q)
        k = dans(Q[:, 0], Q[:, 1] - pureau * .6) & ~tr(Q[:, 0], Q[:, 1] - pureau * .8) & (Q[:, 0] > -.03) & (Q[:, 0] < w + .03)
        k &= r.random(len(Q)) > .004
        Q = Q[k]
        n = len(Q)
        la, h0 = pureau * 2.1, .034
        neu = ne(Q[:, 0], Q[:, 1] - pureau * .8) | (r.random(n) < part_neuf)
        gl = np.where(r.random(n) < glisse, r.uniform(.02, .10, n), 0)
        ang = r.normal(0, .016, n) + np.where(gl > 0, r.normal(0, .08, n), 0)
        v0 = np.maximum(Q[:, 1] - la, -.02)
        c8 = [(a, b, c) for b in (0, 1) for a in (-.5, .5) for c in (0, 1)]
        W, fil = np.zeros((n, 8, 3)), np.zeros((n, 8, 3))
        e = ep * r.uniform(.75, 1.4, n)
        leve = np.abs(r.normal(0, .006, n))
        of = r.uniform(0, 60, (n, 3))
        for i, (a, b, c) in enumerate(c8):
            vv = np.where(b, Q[:, 1] + gl, v0 + gl)
            uu = Q[:, 0] + a * Q[:, 2] + (vv - v0) * ang
            hh = h0 + (e * 2.0 + leve + a * r.normal(0, .004, n) if b else 0) + c * e
            W[:, i] = O + np.outer(uu, U) + np.outer(vv, V) + np.outer(hh, N)
            fil[:, i] = np.c_[vv, uu, hh] + of
        f = np.array([(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)])
        t = r.random(n)
        for q, mm in ((~neu, m), (neu, m2)):
            if q.any():
                a = np.flatnonzero(q)
                s.ajoute(mm, W[a].reshape(-1, 3), (f[None] + np.arange(len(a))[:, None, None] * 8).reshape(-1, 4), fil[a].reshape(-1, 3), np.repeat(t[a], 8), False)
        # les voliges, sous les bardeaux ; elles s'arrêtent net, éclatées, au bord du trou
        if volige:
            v = .02
            while v < l - .02:
                b = min(r.uniform(.15, .22), l - v)
                S = np.arange(0, w, .05)
                ok = dans(S, np.full_like(S, v + b / 2)) & ~tr(S, np.full_like(S, v + b / 2))
                kk = np.flatnonzero(np.diff(np.r_[0, ok.astype(int), 0]))
                for a, c in zip(kk[::2], kk[1::2]):
                    u0, u1 = S[a], S[c - 1] + .05
                    if u1 - u0 < .1:
                        continue
                    cas = trou is not None and u1 < w - .1 and bool(tr(np.array([u1 + .06]), np.array([v + b / 2]))[0])
                    nv = neuf is not None and bool(ne(np.array([(u0 + u1) / 2]), np.array([v + b / 2]))[0])
                    s.bois(O + U * u0 + V * (v + b / 2) + N * .018, O + U * u1 + V * (v + b / 2) + N * .018, b - .012, .024, 'bois-neuf' if nv else 'bois-clair', N, .1, 1.2, .002, casse=cas)
                v += b
        # les chevrons
        if chevrons:
            for u in np.linspace(.10, w - .10, nx or max(2, int(round(w / chevrons)) + 1)):
                T = np.arange(0, l, .05)
                ok = dans(np.full_like(T, u), T)
                if not ok.any():
                    continue
                v0_, v1_ = T[ok][0], T[ok][-1] + .05
                g = tr(np.full_like(T, u), T) & ok
                a = O + U * u - N * ch[1] / 2
                if g.any() and r.random() < .75:
                    q0, q1 = T[g][0], T[g][-1]
                    if q0 - v0_ > .25:
                        s.bois(a + V * v0_, a + V * (q0 + r.uniform(-.05, .3)), *ch, sec, N, casse=1)
                    if v1_ - q1 > .25:
                        s.bois(a + V * v1_, a + V * (q1 - r.uniform(-.05, .3)), *ch, sec, N, casse=1)
                else:
                    s.bois(a + V * v0_, a + V * v1_, *ch, 'bois-neuf' if neuf is not None and ne(np.array([u]), np.array([l * .5]))[0] else sec, N)

    def deux_pans(s, L, l, H, R, deb=.42, rive=.40, faite=True, **k):
        """Toit à deux versants, faîte selon X, égout à la hauteur H au nu du mur. Les réglages finissant par _av ou _ar ne valent que pour l'avant ou l'arrière."""
        ang = math.atan2(R, l / 2)
        lo = (l / 2 + deb) / math.cos(ang)
        W = L + 2 * rive
        for g, suf in ((-1, '_av'), (1, '_ar')):
            q = {a: b for a, b in k.items() if not a.endswith(('_av', '_ar'))}
            q.update({a[:-3]: b for a, b in k.items() if a.endswith(suf)})
            s.pan((-W / 2, 0, H + R), (1, 0, 0), (0, g * math.cos(ang), -math.sin(ang)), W, lo, **q)
        for x in (-W / 2 + .03, W / 2 - .03):                              # planches de rive
            for g in (-1, 1):
                n = V3(0, g * math.sin(ang), math.cos(ang))
                s.bois(V3(x, 0, H + R) - n * .04, V3(x, g * (l / 2 + deb), H - deb * math.tan(ang)) - n * .04, .045, .21, 'bois', n)
        if faite:
            s.faitage((-W / 2 - .03, 0, H + R), (W / 2 + .03, 0, H + R), ang)
        return ang, lo

    def chaume(s, L, l, H, R, deb=.52, ep=.32, m='chaume', graine=0, neuf=None, brins=46000):
        """Toit de chaume : une masse coupée net à l'égout, puis des dizaines de milliers de brins posés par rangs, chacun avec sa teinte."""
        r = np.random.default_rng(graine)
        X0, y1, ang = L / 2 + deb * .8, l / 2 + deb, math.atan2(R, l / 2)
        ny, nx = 90, int(2 * X0 / .07)
        Y, X = np.linspace(-1, 1, ny) * y1, np.linspace(-X0, X0, nx)
        base = H + R + ep - math.tan(ang) * (np.sqrt(Y * Y + .09) - .12) + .10 * (np.abs(Y) / y1) ** 6
        creux = .10 * (1 - np.cos(np.linspace(0, PI2, nx))) / 2
        bosse = gaussian_filter(r.normal(0, 1, (nx, ny)), (5, 7)) * .30
        rang = lambda y: .022 * (np.abs(y) / math.cos(ang) / .34 % 1)                       # chaque rang recouvre le suivant
        Z = base[None] - creux[:, None] + bosse - .13 * (1 - np.clip((X0 - np.abs(X)) / .22, 0, 1))[:, None] ** 2 + rang(Y)[None]
        n_ = V3(0, math.sin(ang), math.cos(ang))
        G = np.dstack([np.repeat(X[:, None], ny, 1), np.repeat(Y[None], nx, 0), Z])
        bas = G - np.dstack([0 * Z, -np.sign(Y)[None] * n_[1] * 0 + 0 * Z, 0 * Z + ep / math.cos(ang) * .86])
        i, j = np.meshgrid(np.arange(nx - 1), np.arange(ny - 1), indexing='ij')
        F = np.dstack([i * ny + j, (i + 1) * ny + j, (i + 1) * ny + j + 1, i * ny + j + 1]).reshape(-1, 4)
        fil = np.dstack([np.abs(G[..., 1]) / math.cos(ang), G[..., 0], 0 * Z]).reshape(-1, 3)
        N = nx * ny
        bord = [(a, b) for a, b in [(k * ny, (k + 1) * ny) for k in range(nx - 1)] + [((k + 1) * ny + ny - 1, k * ny + ny - 1) for k in range(nx - 1)] + [(k + 1, k) for k in range(ny - 1)] + [((nx - 1) * ny + k, (nx - 1) * ny + k + 1) for k in range(ny - 1)]]
        s.ajoute(m, np.r_[G.reshape(-1, 3), bas.reshape(-1, 3)], np.r_[F, F[:, ::-1] + N, [(a, a + N, b + N, b) for a, b in bord]], np.r_[fil, fil + [0, 0, 1]], .5, True)
        zi = lambda x, y: np.interp(y, Y, base) - np.interp(x, X, creux) - .13 * (1 - np.clip((X0 - np.abs(x)) / .22, 0, 1)) ** 2 + rang(y) + bosse[np.clip(((x + X0) / (2 * X0) * (nx - 1)).astype(int), 0, nx - 1), np.clip(((y / y1 + 1) / 2 * (ny - 1)).astype(int), 0, ny - 1)]
        n = brins
        u = r.random(n)
        y = np.where(u < .20, y1 - np.abs(r.normal(0, .07, n)), y1 * np.sqrt(r.uniform(.004, 1, n))) * r.choice([-1, 1], n)
        x = np.where((u > .20) & (u < .27), np.sign(r.normal(0, 1, n)) * (X0 - np.abs(r.normal(0, .04, n))), r.uniform(-X0, X0, n))
        z = zi(x, y)
        z = np.where(u < .12, z - r.uniform(0, ep * .95, n), np.where((u > .20) & (u < .245), z - r.uniform(0, ep * .8, n), z))
        lo = r.uniform(.16, .46, n)
        D = np.c_[r.normal(0, .035, n), np.sign(y) * math.cos(ang) * lo, -math.sin(ang) * lo + r.uniform(.004, .030, n)]
        P = np.c_[x, y, z] - D * .55 + [0, 0, .006]
        P[:, 1] = np.where(np.sign(P[:, 1]) != np.sign(y), 0, P[:, 1])
        w = r.uniform(.003, .0075, n)[:, None] * [1, 0, 0]
        q = np.repeat(np.clip(r.normal(.5, .27, n), 0, 1), 4)
        s.ajoute(m, np.stack([P - w, P + w, P + D + w * .5, P + D - w * .5], 1).reshape(-1, 3), np.arange(4 * n).reshape(-1, 4)[:, ::1], np.c_[np.zeros((4 * n, 2)), np.repeat(r.random(n) * 40, 4)], q, False)
        # le faîtage : un bourrelet, ses baguettes de noisetier et leur croisillon
        t = np.linspace(-1, 1, 26)
        dz = lambda v: .62 * np.abs(v) ** 1.35 * math.tan(ang) * .92
        G = np.array([[(x_, .62 * v, H + R + ep + .11 - creux[i] + bosse[i, ny // 2] - dz(v) + .015 * math.sin(x_ * 9 + v * 3) - (.07 if abs(v) > .95 else 0)) for v in t] for i, x_ in enumerate(X)])
        i, j = np.meshgrid(np.arange(nx - 1), np.arange(25), indexing='ij')
        s.ajoute(m, G.reshape(-1, 3), np.dstack([i * 26 + j, (i + 1) * 26 + j, (i + 1) * 26 + j + 1, i * 26 + j + 1]).reshape(-1, 4), np.dstack([G[..., 1], G[..., 0], 0 * G[..., 0]]).reshape(-1, 3), .32, True)
        n = brins // 6
        v, x = r.uniform(-1, 1, n), r.uniform(-X0, X0, n)
        z = H + R + ep + .118 - np.interp(x, X, creux + 0) + np.interp(x, X, bosse[:, ny // 2]) - dz(v)
        sg = np.sign(v)
        D = np.c_[r.normal(0, .03, n), sg * math.cos(ang) * .20, -math.sin(ang) * .20 + .02 * r.random(n)]
        P = np.c_[x, .62 * v, z]
        w = r.uniform(.003, .007, n)[:, None] * [1, 0, 0]
        s.ajoute(m, np.stack([P - w, P + w, P + D + w * .5, P + D - w * .5], 1).reshape(-1, 3), np.arange(4 * n).reshape(-1, 4), np.c_[np.zeros((4 * n, 2)), np.repeat(r.random(n) * 40, 4)], np.repeat(np.clip(r.normal(.42, .25, n), 0, 1), 4), False)
        zf = lambda x_, v: float(np.interp(x_, X, H + R + ep + .135 - creux + bosse[:, ny // 2])) - float(dz(v))
        for g in (-1, 1):
            for v in (.42, .88):
                s.rond([(x_, g * .62 * v, zf(x_, v)) for x_ in np.linspace(-X0 + .05, X0 - .05, 14)], .015, .015, 'bois-clair', 6)
            for i in range(int(2 * X0 / .34)):
                a, b = -X0 + i * .34, -X0 + (i + 1) * .34
                for p in ((a, b), (b, a)):
                    s.rond([(p[0] + (p[1] - p[0]) * k, g * .62 * (.42 + .46 * k), zf(a, .42 + .46 * k) + .012) for k in (0, .5, 1)], .010, .010, 'bois-clair', 5, 0, False)
        return ang

    def faitage(s, a, b, ang, m='bois', w=.20):
        a, b = np.asarray(a, float), np.asarray(b, float)
        d = uni(b - a)
        c = uni(np.cross(V3(0, 0, 1), d))
        for g in (-1, 1):
            v = c * g * math.cos(ang) - V3(0, 0, 1) * math.sin(ang)
            n = c * g * math.sin(ang) + V3(0, 0, 1) * math.cos(ang)
            o = v * w * .46 + n * (.085 + .012 * g)
            L = np.linalg.norm(b - a)
            k = max(1, int(L / 2.6))
            for i in range(k):
                s.bois(a + d * (L * i / k - .03) + o + n * .006 * (i % 2), a + d * (L * (i + 1) / k + .03) + o + n * .006 * (i % 2), .03, w, m, v)

    def ferme(s, x, l, H, R, m='bois', w=.17, poincon=True, y0=0.0):
        """Une ferme : entrait, arbalétriers, poinçon, contrefiches."""
        s.bois((x, y0 - l / 2, H), (x, y0 + l / 2, H), w, w * 1.25, m)
        for g in (-1, 1):
            s.bois((x, y0 + g * (l / 2 - .05), H + .05), (x, y0, H + R - .10), w * .9, w, m)
            if poincon:
                s.bois((x, y0 + g * .05, H + R * .22), (x, y0 + g * l * .24, H + R * .47), w * .62, w * .62, m)
        if poincon:
            s.bois((x, y0, H), (x, y0, H + R - .05), w * .85, w * .85, m)

    def pan_de_bois(s, p0, p1, z0, z1, ep=.20, m='chaux', trames=1.05, croix=(0,), decharges=True, plein=None, bas=.0, montants=None, mb='bois', graine=0, haut=None):
        """Un étage à pans de bois entre p0 et p1 : sablières, poteaux, écharpes, remplissage de chaux. haut(s) : pour un pignon."""
        p0, p1 = np.asarray(p0, float)[:2], np.asarray(p1, float)[:2]
        L = np.linalg.norm(p1 - p0)
        d = (p1 - p0) / L
        n = np.array([d[1], -d[0]])                                       # vers le dehors : la façade regarde -Y quand on va vers +X
        P = lambda q, z, o=0.0: V3(p0[0] + d[0] * q + n[0] * o, p0[1] + d[1] * q + n[1] * o, z)
        hh = z1 - z0
        hm = (lambda q, z: z < hh) if haut is None else (lambda q, z: z < haut(q))
        pl = (lambda q, z: hm(q, z) & plein(q, z)) if plein else (lambda q, z: hm(q, z))
        top = hh if haut is None else max(haut(x) for x in np.linspace(0, L, 60))
        for c in (-1, 1):
            s.enduit(p0, p1, z0, pl, top, ep, m, -1.0, c, -.015 if c < 0 else -.02, graine)
        N = montants if montants is not None else np.linspace(.08, L - .08, max(2, int(round(L / trames)) + 1))
        o = ep / 2 + .02
        for q in N:
            t = hh if haut is None else haut(q) - .02
            if t > .15:
                s.bois(P(q, z0), P(q, z0 + t), .17, ep + .07, mb, V3(n[0], n[1], 0))
        for z in ((z0 + .09, z1 - .09) if haut is None else (z0 + .09,)):
            s.bois(P(-.06, z), P(L + .06, z), ep + .10, .18, mb)
        if haut is not None:
            for f in (.42,):
                z = f * top
                q = [x for x in np.linspace(0, L, 200) if haut(x) > z]
                s.bois(P(q[0], z0 + z), P(q[-1], z0 + z), ep + .06, .15, mb)
        if decharges and haut is None:
            for i, g in ((0, 1), (len(N) - 2, -1)):
                a, b = N[i] + .07, N[i + 1] - .07
                s.bois(P(a if g > 0 else b, z0 + .16, 0), P(b if g > 0 else a, z1 - .16, 0), .14, ep + .055, mb, V3(n[0], n[1], 0))
        for i in croix:
            if 0 < i < len(N) - 2 and haut is None:
                a, b = N[i] + .07, N[i + 1] - .07
                for u, v in ((a, b), (b, a)):
                    s.bois(P(u, z0 + .16), P(v, z1 - .16), .12, ep + .045 + .01 * (u < v), mb, V3(n[0], n[1], 0))

    # -------------------------------------------------------------- toile, corde, fer
    def toile(s, P, m, bandes=None, vague=.0, frange=0.0):
        """Une étoffe : P, grille (n, k, 3). bandes : largeur d'une rayure en colonnes, avec m = (une, autre)."""
        P = np.asarray(P, float)
        n, k = P.shape[:2]
        if frange:
            Q = np.repeat(P[-1:], 4, 0)
            Q[..., 2] -= np.linspace(.04, frange, 4)[:, None] * (1 - .55 * np.abs(np.cos(np.arange(k) / k * math.pi * max(3, k / 6)))[None] ** 3)
            P = np.concatenate([P, Q])
            n += 4
        i, j = np.meshgrid(np.arange(n - 1), np.arange(k - 1), indexing='ij')
        F = np.dstack([i * k + j, i * k + j + 1, (i + 1) * k + j + 1, (i + 1) * k + j]).reshape(-1, 4)
        if bandes:
            c = (j.ravel() // bandes) % len(m)
            for q, mm in enumerate(m):
                s.ajoute(mm, P.reshape(-1, 3), F[c == q], lisse=True)
        else:
            s.ajoute(m, P.reshape(-1, 3), F, lisse=True)

    def auvent(s, a, b, c, d, m, bandes=6, creux=.10, frange=.22, n=18, k=60):
        """Toile tendue entre le bord haut (a, b) et le bord bas (c, d)."""
        a, b, c, d = (np.asarray(q, float) for q in (a, b, c, d))
        T, U = np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, k), indexing='ij')
        P = (a * (1 - U[..., None]) + b * U[..., None]) * (1 - T[..., None]) + (c * (1 - U[..., None]) + d * U[..., None]) * T[..., None]
        P[..., 2] -= creux * np.sin(T * math.pi) * (.6 + .4 * np.sin(U * math.pi)) + creux * .35 * T * np.sin(U * math.pi * 3) ** 2
        s.toile(P, m, bandes if isinstance(m, tuple) else None, frange=frange)

    def corde(s, a, b, mou=.1, r=.012, m='corde'):
        a, b = np.asarray(a, float), np.asarray(b, float)
        s.tube([a + (b - a) * t - V3(0, 0, mou * 4 * t * (1 - t)) for t in np.linspace(0, 1, 9)], r, m)

    def tube(s, P, r, m='fer', n=7):
        s.rond(np.asarray(P, float), r, r, m, n, 0)

    def ligature(s, p, axe, r, tours=5, m='corde', pas=.022):
        """Une corde enroulée autour d'une pièce, là où elle a été éclissée."""
        x = uni(axe)
        u = uni(np.cross(x, V3(.3, .2, .93) if abs(x[2]) < .9 else V3(1, 0, 0)))
        v = np.cross(x, u)
        k = tours * 12
        s.rond([np.asarray(p, float) + x * pas * (i / 12 - tours / 2) + (u * math.cos(i / 12 * PI2) + v * math.sin(i / 12 * PI2)) * (r + .008) for i in range(k)], .011, .011, m, 5, 0, False)

    def bride(s, p, x, w, h_, m='fer', larg=.06):
        """Un collier de fer autour d'une poutre : centre p, axe x, section w par h_."""
        x = uni(x)
        y = uni(np.cross(V3(0, 0, 1) if abs(x[2]) < .92 else V3(0, 1, 0), x))
        z = np.cross(x, y)
        p = np.asarray(p, float)
        for a, t, l in ((y, w, h_), (z, h_, w)):
            o = z if a is y else y
            for g in (-1, 1):
                s.bois(p + a * g * (t / 2 + .006) - o * (l / 2 + .012), p + a * g * (t / 2 + .006) + o * (l / 2 + .012), larg, .012, m, a, .05, 9, 0)

    # -------------------------------------------------------------- petites choses
    def tonneau(s, p, r=.30, hh=.80, couche=None, m='bois-clair', ouvert=False):
        A_ = np.eye(3) if couche is None else rotation(couche) @ np.array([[0, 0, 1], [0, 1, 0], [-1, 0, 0]])
        n = 16
        for i in range(n):
            a = i / n * PI2
            w = PI2 * r / n * .97
            V, fil = [], []
            for t in np.linspace(0, 1, 7):
                R = r * (.82 + .18 * math.sin(math.pi * t))
                for q, e in ((-.5, 0), (.5, 0), (.5, .022), (-.5, .022)):
                    b = a + q * w / r
                    V.append(((R + e - .022) * math.cos(b), (R + e - .022) * math.sin(b), t * hh))
                    fil.append((t * hh, q * w, e))
            F = [(k * 4 + j, k * 4 + (j + 1) % 4, k * 4 + 4 + (j + 1) % 4, k * 4 + 4 + j) for k in range(6) for j in range(4)] + [(0, 3, 2, 1), (24, 25, 26, 27)]
            s.ajoute(m, np.array(V) @ A_.T + p, F, np.array(fil) + s.r.uniform(0, 50, 3), None, False)
        for z in (.07, .24, .76, .93):
            R = r * (.82 + .18 * math.sin(math.pi * z)) + .004
            s.tour([(z * hh - .02, R), (z * hh - .02, R + .008), (z * hh + .02, R + .008), (z * hh + .02, R)], p, 'fer', 24, A_)
        for z in (.05, .92 if not ouvert else .06):
            s.tour([(z * hh, 0.001), (z * hh, r * .84)], p, 'bois-clair', 16, A_, False)

    def caisse(s, p, t, rot=0, m='bois-clair', plein=None, incl=(0, 0)):
        R = rotation(rot, *incl)
        w, l, hh = t
        T = lambda x, y, z: np.asarray(p, float) + R @ V3(x, y, z)
        k = max(2, int(round(hh / .13)))
        for g in (-1, 1):
            for i in range(k):
                z = (i + .5) * hh / k
                s.bois(T(-w / 2, g * l / 2, z), T(w / 2, g * l / 2, z), .022, hh / k - .014, m, R[:, 2])
                s.bois(T(g * w / 2, -l / 2, z), T(g * w / 2, l / 2, z), .022, hh / k - .014, m, R[:, 2])
            for f in (-1, 1):
                s.bois(T(g * (w / 2 - .03), f * (l / 2 - .03), 0), T(g * (w / 2 - .03), f * (l / 2 - .03), hh), .045, .045, m)
        s.bois(T(-w / 2, 0, .02), T(w / 2, 0, .02), l - .02, .025, m, R[:, 2])
        if plein:
            q, (a, b), mm = plein
            C = [T(s.r.uniform(-w / 2 + a / 2, w / 2 - a / 2), s.r.uniform(-l / 2 + a / 2, l / 2 - a / 2), hh * s.r.uniform(.62, .98)) for _ in range(q)]
            s.blocs(C, [rotation(s.r.uniform(0, 360), s.r.uniform(-40, 40), 0) for _ in C], [np.array([1, .92, .86]) * s.r.uniform(a, b) for _ in C], mm, jeu=.05, bosse=.03)
            s.bois(T(-w / 2 + .03, 0, hh * .6), T(w / 2 - .03, 0, hh * .6), l - .06, .02, mm if mm in ('foin', 'charbon', 'terreau') else 'terreau', R[:, 2])

    def sacs(s, L, m='sac'):
        for x, y, z, t, a in L:
            s.tour([(0, .05), (.02, .20), (.12, .235), (.30, .225), (.44, .165), (.50, .075), (.55, .062), (.62, .115)], (x, y, z), m, 18, rotation(a, s.r.uniform(-7, 7), s.r.uniform(-7, 7)), True, t)
            s.tour([(.515, .070), (.53, .078), (.545, .070)], (x, y, z), 'corde', 14, None, True, t)

    def foin(s, p, t, graine=0, n=2600, m='foin'):
        """Un tas de foin : une masse, puis des milliers de brins qui en sortent."""
        r = np.random.default_rng(graine)
        p, t = np.asarray(p, float), np.asarray(t, float)
        s.blocs([p + V3(0, 0, t[2] * .36)], [np.eye(3)], [t * V3(.88, .88, .92)], m, jeu=.12, bosse=.09)
        d = r.normal(0, 1, (n, 3))
        d[:, 2] = np.abs(d[:, 2])
        d /= (np.abs(d) ** 2.6).sum(1, keepdims=True) ** (1 / 2.6)
        C = p + d * t / 2 * V3(.92, .92, .92) + V3(0, 0, -.10 * t[2])
        C[:, 2] = np.maximum(C[:, 2], p[2] + .01)
        e = r.normal(0, 1, (n, 3)) * V3(1, 1, .45)
        e = e / np.linalg.norm(e, axis=1, keepdims=True) * r.uniform(.06, .20, (n, 1))
        w = np.cross(e, r.normal(0, 1, (n, 3)))
        w = w / np.linalg.norm(w, axis=1, keepdims=True) * .0035
        s.ajoute(m, np.stack([C - e - w, C - e + w, C + e + w, C + e - w], 1).reshape(-1, 3), np.arange(4 * n).reshape(-1, 4), None, np.repeat(r.random(n), 4), False)

    def echelle(s, a, b, larg=.46, m='bois-clair'):
        a, b = np.asarray(a, float), np.asarray(b, float)
        d = uni(b - a)
        c = uni(np.cross(d, V3(0, 0, 1))) if abs(d[2]) < .98 else V3(1, 0, 0)
        for g in (-1, 1):
            s.rond([a + c * g * larg / 2, b + c * g * larg / 2 * .9], .032, .027, m)
        L = np.linalg.norm(b - a)
        for q in np.arange(.28, L - .1, .30):
            s.rond([a + d * q - c * larg / 2, a + d * q + c * larg / 2], .019, .019, m, 7)

    def lanterne(s, p, e=14, ech=1.0, chaine=.0):
        """Lanterne de fer à quatre vitres ; p : son anneau."""
        p = np.asarray(p, float)
        k = ech
        if chaine:
            s.tube([p, p - V3(0, 0, chaine)], .006 * k)
            p = p - V3(0, 0, chaine)
        s.tour([(-.05, .012), (-.06, .055), (-.13, .115), (-.14, .118), (-.145, .10)], p, 'fer', 4, rotation(45), False, k)
        s.tour([(-.36, .0), (-.36, .095), (-.385, .100), (-.40, .06), (-.40, 0)], p, 'fer', 4, rotation(45), False, k)
        for a in range(4):
            c, d = math.cos(a * PI2 / 4 + PI2 / 8) * .088 * k, math.sin(a * PI2 / 4 + PI2 / 8) * .088 * k
            s.tube([p + V3(c, d, -.14 * k), p + V3(c, d, -.37 * k)], .006 * k, n=5)
        s.tour([(-.35, .022), (-.30, .030), (-.24, .020), (-.19, .003)], p, 'flamme-l', 8, None, True, k)
        if e:
            lampe(tuple(p - V3(0, 0, .26 * k)), e * s.M.get('nuit', 1.0), (1, .55, .23), .05, 'lanterne')

    def table(s, p, rot=0, lg=2.0, m='bois-clair', bancs=True):
        R = rotation(rot)
        T = lambda x, y, z: np.asarray(p, float) + R @ V3(x, y, z)
        for i in range(4):
            s.bois(T(-lg / 2, -.34 + i * .225, .74), T(lg / 2, -.34 + i * .225, .74), .21, .05, m)
        for a in (-1, 1):
            for g in (-1, 1):
                s.bois(T(a * (lg / 2 - .3), g * .34, 0), T(a * (lg / 2 - .3), g * .20, .72), .075, .075, 'bois')
            s.bois(T(a * (lg / 2 - .3), -.30, .40), T(a * (lg / 2 - .3), .30, .40), .06, .08, 'bois')
            if bancs:
                s.bois(T(-lg / 2, a * .78, .44), T(lg / 2, a * .78, .44), .27, .055, m)
                for b in (-1, 1):
                    s.bois(T(b * (lg / 2 - .3), a * .78, 0), T(b * (lg / 2 - .3), a * .78, .42), .22, .06, 'bois', R[:, 1])


def rotation(z=0.0, x=0.0, y=0.0):
    """Matrice 3x3 : incline (x puis y), puis tourne autour de Z. En degrés."""
    a, b, c = (math.radians(q) for q in (z, x, y))
    Rz = np.array([[math.cos(a), -math.sin(a), 0], [math.sin(a), math.cos(a), 0], [0, 0, 1]])
    Rx = np.array([[1, 0, 0], [0, math.cos(b), -math.sin(b)], [0, math.sin(b), math.cos(b)]])
    Ry = np.array([[math.cos(c), 0, math.sin(c)], [0, 1, 0], [-math.sin(c), 0, math.cos(c)]])
    return Rz @ Ry @ Rx


# ------------------------------------------------------------------ les formes d'un mur : où il y a de la pierre
def droit(H):
    return lambda s, z: z < H


def pignon(l, H, R):
    return lambda s, z: z < H + R * (1 - np.abs(s - l / 2) / (l / 2)) - .06


def perce(f, *trous):
    """trous : (s0, s1, z0, z1) ou (s0, s1, z0, z1, flèche de l'arc au-dessus de z1)."""
    def g(s, z):
        s, z = np.asarray(s, float), np.asarray(z, float)
        k = f(s, z)
        for t in trous:
            a, b, c, e = t[:4]
            if len(t) > 4:
                q = np.clip(1 - ((s - (a + b) / 2) / ((b - a) / 2)) ** 2, 0, 1)
                e = e + t[4] * np.sqrt(q)
            k = k & ~((s > a) & (s < b) & (z > c) & (z < e))
        return k
    return g


def tache(u0, v0, ru, rv, graine=0, dents=.28):
    """Une déchirure : une ellipse au bord irrégulier."""
    r = np.random.default_rng(graine)
    a, p = r.uniform(.3, 1, 5), r.uniform(0, 6.28, 5)

    def f(u, v):
        u, v = np.asarray(u, float), np.asarray(v, float)
        x, y = (u - u0) / ru, (v - v0) / rv
        t = np.arctan2(y, x)
        return np.hypot(x, y) < 1 + dents * sum(a[i] * np.sin((i + 2) * t + p[i]) for i in range(5)) / 2
    return f
