"""Décor commun du grand jeu : le lac du hameau (même panorama, même relief que F24), nappes de brume, éclats qui se détachent, roseaux.

Avant : `python hameau.py fond nuit matin soir` (deux à trois minutes par lumière), et les modèles de personnages.py et habitants.py voulus.
"""
from plumes import *
from decors import *
from decors import sun
import hameau
from hameau import AMB, monde
from scipy.ndimage import gaussian_filter


def noeud(m):
    N, K = m.node_tree.nodes, m.node_tree.links

    def calc(op, a, b=0.0, c=0.0):
        n = N.new('ShaderNodeMath')
        n.operation = op
        for i, v in enumerate((a, b, c)):
            if hasattr(v, 'links'):
                K.new(v, n.inputs[i])
            else:
                n.inputs[i].default_value = v
        return n.outputs[0]
    return N, K, calc


def eau_du_lac(z=0.0, col=(.010, .030, .036), rides=.16, ech=1.0, y0=-60, rug=.05):
    m = mat('eau', col, rug, var=0)
    N, K, calc = noeud(m)
    b = N['Principled BSDF']
    b.inputs['Specular IOR Level'].default_value = .55
    tc, mp, t1, bu = [N.new('ShaderNode' + k) for k in ('TexCoord', 'Mapping', 'TexNoise', 'Bump')]
    mp.inputs['Scale'].default_value = (.35 * ech, 1.1 * ech, 1)
    t1.inputs['Scale'].default_value, t1.inputs['Detail'].default_value = 1.15, 7
    K.new(tc.outputs['Object'], mp.inputs[0])
    K.new(mp.outputs[0], t1.inputs['Vector'])
    bu.inputs['Strength'].default_value, bu.inputs['Distance'].default_value = rides, .05
    K.new(t1.outputs['Fac'], bu.inputs['Height'])
    K.new(bu.outputs[0], b.inputs['Normal'])
    from human import mesh as maillage
    return maillage('lac', [(-900, y0, z), (900, y0, z), (2600, 3600, z), (-2600, 3600, z)], [(0, 1, 2, 3)], m, smooth=False), m


def nappe(x, y, z0, haut, larg, col, dens=.6, ech=.35, graine=0, seuil=(.38, .75), nom='nappe', etire=(1, 1, 2.6)):
    """Un voile de brume debout face à nous : le bruit le troue, les bords s'effacent. Aucun volume à calculer."""
    m = bpy.data.materials.new(nom)
    m.use_nodes = True
    N, K, calc = noeud(m)
    out = [n for n in N if n.type == 'OUTPUT_MATERIAL'][0]
    N.remove(N['Principled BSDF'])
    tc, sp, mp, no, rp = [N.new('ShaderNode' + k) for k in ('TexCoord', 'SeparateXYZ', 'Mapping', 'TexNoise', 'MapRange')]
    K.new(tc.outputs['Generated'], sp.inputs[0])
    K.new(tc.outputs['Object'], mp.inputs[0])
    mp.inputs['Location'].default_value = (graine * 7.3, graine * 3.1, graine * 1.7)
    mp.inputs['Scale'].default_value = etire
    no.inputs['Scale'].default_value, no.inputs['Detail'].default_value, no.inputs['Roughness'].default_value = ech, 5, .52
    K.new(mp.outputs[0], no.inputs['Vector'])
    rp.interpolation_type = 'SMOOTHSTEP'
    rp.inputs['From Min'].default_value, rp.inputs['From Max'].default_value = seuil
    K.new(no.outputs['Fac'], rp.inputs['Value'])
    u, v = sp.outputs['X'], sp.outputs['Z']
    bx = calc('POWER', calc('MULTIPLY', calc('MULTIPLY', u, calc('SUBTRACT', 1, u)), 4), .8)
    bz = calc('MULTIPLY', calc('MINIMUM', calc('MULTIPLY', v, 9), 1), calc('POWER', calc('SUBTRACT', 1, v), 1.4))
    al = calc('MULTIPLY', calc('MULTIPLY', rp.outputs[0], calc('MULTIPLY', bx, bz)), dens)
    lp = N.new('ShaderNodeLightPath')
    al = calc('MULTIPLY', al, calc('MAXIMUM', lp.outputs['Is Camera Ray'], calc('MULTIPLY', lp.outputs['Is Glossy Ray'], .6)))
    em, tr, mx = N.new('ShaderNodeEmission'), N.new('ShaderNodeBsdfTransparent'), N.new('ShaderNodeMixShader')
    em.inputs[0].default_value = (*col, 1)
    K.new(al, mx.inputs[0])
    K.new(tr.outputs[0], mx.inputs[1])
    K.new(em.outputs[0], mx.inputs[2])
    K.new(mx.outputs[0], out.inputs[0])
    from human import grid as grille
    o = grille(nom, np.array([[(-larg / 2, 0, 0), (larg / 2, 0, 0)], [(-larg / 2, 0, haut), (larg / 2, 0, haut)]]), m)
    o.location = (x, y, z0)
    o.visible_shadow = False
    o['decal'] = mp.name
    return o


def eclats(P, taille=.03, col=(.40, .43, .45), graine=0, nom='eclats', lueur=.0):
    """Ce qui se détache d'un Effacé : des écailles minces, tournées au hasard, une seule matière."""
    r = np.random.default_rng(graine)
    P = np.asarray(P, float)
    n = len(P)
    a, b = norme(r.normal(0, 1, (n, 3))), r.normal(0, 1, (n, 3))
    b = norme(b - a * (a * b).sum(1, keepdims=True))
    t = (taille * r.lognormal(0, .55, n))[:, None]
    V = np.stack([P - a * t, P + b * t * .42, P + a * t * r.uniform(.5, 1, (n, 1)), P - b * t * r.uniform(.2, .5, (n, 1))], 1).reshape(-1, 3)
    F = np.arange(n * 4).reshape(-1, 4)
    m = bpy.data.materials.get(nom) or mat(nom, col, .8, var=.25, emit=(col, lueur) if lueur else None)
    return Peau(nom, V, F, m, lisse_=False).o


def roseaux(nom='roseaux', col=(.150, .135, .070), var=4, graine=3, haut=(1.1, 2.3), n=17, epis=True):
    r = np.random.default_rng(graine)
    m, me = mat(nom, col, .85, var=.35), mat(nom + '-epi', (.075, .045, .026), .95, var=.2)
    vs = []
    for v in range(var):
        V, F, S = [], [], []
        for b in range(n):
            a, l, w = r.uniform(0, PI2), r.uniform(*haut), r.uniform(.006, .012)
            bx, by, le = *r.normal(0, .16, 2), r.uniform(.03, .32) * (2.2 if r.random() < .22 else 1)
            t = np.linspace(0, 1, 9)
            x, y = bx + math.cos(a) * l * le * t ** 2.2, by + math.sin(a) * l * le * t ** 2.2
            z = l * t * (1 - .30 * le * t ** 3)
            g = a + r.uniform(1.0, 2.1)
            la = w * (1 - t) ** .6 + .0006
            k = len(V)
            for i in range(9):
                V += [(x[i] - math.cos(g) * la[i], y[i] - math.sin(g) * la[i], z[i]), (x[i] + math.cos(g) * la[i], y[i] + math.sin(g) * la[i], z[i])]
            F += [(k + 2 * i, k + 2 * i + 1, k + 2 * i + 3, k + 2 * i + 2) for i in range(8)]
            S += [0] * 8
            if epis and r.random() < .28:
                c = np.array([x[7], y[7], z[7]])
                k = len(V)
                for q, ra in ((-.10, .004), (-.095, .016), (.07, .016), (.08, .004)):
                    V += [(c[0] + ra * math.cos(j * PI2 / 7), c[1] + ra * math.sin(j * PI2 / 7), c[2] + q) for j in range(7)]
                F += [(k + i * 7 + j, k + i * 7 + (j + 1) % 7, k + (i + 1) * 7 + (j + 1) % 7, k + (i + 1) * 7 + j) for i in range(3) for j in range(7)]
                S += [1] * 21
        o = mesh(f'{nom}{v}', V, F, m, smooth=False)
        o.data.materials.append(me)
        o.data.polygons.foreach_set('material_index', S)
        vs.append(o)
    return collection_cachee(nom, vs)


def ciel(amb, **k):
    """Le ciel et le lointain du hameau, tels quels, avec quelques réglages."""
    A = dict(AMB[amb], **k)
    monde(A, amb)
    return A


def finir(png, bloom=.40, seuil=.74, contraste=.30, vif=1.10, grain=0):
    return hameau.finir(png, bloom, seuil, contraste, vif)
