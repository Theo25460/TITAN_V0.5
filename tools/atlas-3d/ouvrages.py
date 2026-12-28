"""Les ouvrages de la Cordée (mission N8) : trois chantiers, quatre étapes chacun, et la montagne à deux versants. 1080 x 720.

usage : ouvrages.py [--essai] [--spp N] nom...      noms : four-0 … four-3, passerelle-0 … salle-3, versants
  un ouvrage fini existe aussi avec son décor : four-3-lanternes, four-3-fanions, four-3-bois, et de même pour les deux autres.
  --essai : rendu à 40 % dans travail/, sans écrire de webp.
D'une étape à l'autre rien ne bouge sauf l'ouvrage : même terrain, même lumière, même caméra. Aucun personnage : la Cordée peut être
n'importe qui. Le décor vient de decors.py, le relief derrière du socle, comme pour les scènes.
"""
from communs import *
import bpy
from human import mat, tube, mesh
from decors import *
from scenes import relief
from scipy.ndimage import gaussian_filter

L, H = 1080, 720


def finir_large(png, bloom=.45, seuil=.72, rayon=7):
    """Halo des lumières et coins à peine assombris : le texte se pose sous l'image, jamais dessus."""
    a = np.asarray(Image.open(png).convert('RGB')).astype(np.float32) / 255
    h, w = a.shape[:2]
    s = np.clip((a.max(2, keepdims=True) - seuil) / (1 - seuil), 0, 1) * a
    k = h / 720
    g = sum(gaussian_filter(s, (rayon * k * q, rayon * k * q, 0)) * p for q, p in ((1, .5), (3, .32), (8, .26)))
    a = 1 - (1 - a) * (1 - np.clip(g * bloom, 0, 1))
    y, x = np.mgrid[0:h, 0:w]
    v = np.clip(np.hypot((x / w - .5) / .72, (y / h - .5) / .72) - .55, 0, 1)
    a *= (1 - .45 * v)[..., None]
    return Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8))


# ------------------------------------------------------------------ la vie du lieu : fenêtres habitées, fumée, sol foulé
def noeuds(m, *kinds):
    N = m.node_tree.nodes
    return [N.new(f'ShaderNode{k}') for k in kinds]


def matiere_fenetre(eclat=1.0):
    """Une fenêtre habitée : une lampe à droite, le mur du fond qui s'assombrit, un rideau de chaque côté, une étagère et ses pots, une poutre.
    Jamais plus claire que le jour : au-delà, le rendu la blanchit et elle redevient un carré vide."""
    m = bpy.data.materials.new('fenetre-habitee')
    m.use_nodes = True
    N, K = m.node_tree.nodes, m.node_tree.links
    N.remove(N['Principled BSDF'])
    out = [n for n in N if n.type == 'OUTPUT_MATERIAL'][0]

    def calc(op, a, b=0.0, c=0.0):
        n = N.new('ShaderNodeMath')
        n.operation = op
        for i, v in enumerate((a, b, c)):
            if hasattr(v, 'links'):
                K.new(v, n.inputs[i])
            else:
                n.inputs[i].default_value = v
        return n.outputs[0]

    def borne(v, a, b, x=0.0, y=1.0):
        n = N.new('ShaderNodeMapRange')
        n.interpolation_type = 'SMOOTHSTEP'
        K.new(v, n.inputs['Value'])
        for k, q in (('From Min', a), ('From Max', b), ('To Min', x), ('To Max', y)):
            n.inputs[k].default_value = q
        return n.outputs['Result']
    tc, sp, ge, sn = noeuds(m, 'TexCoord', 'SeparateXYZ', 'NewGeometry', 'SeparateXYZ')
    K.new(tc.outputs['Generated'], sp.inputs[0])
    K.new(tc.outputs['Normal'], sn.inputs[0])
    # la vitre d'une façade se lit en x, celle d'un pignon en y
    face = calc('GREATER_THAN', calc('ABSOLUTE', sn.outputs['Y']), .5)
    u = calc('ADD', calc('MULTIPLY', sp.outputs['X'], face), calc('MULTIPLY', sp.outputs['Y'], calc('SUBTRACT', 1.0, face)))
    ob = N.new('ShaderNodeObjectInfo')                                      # une fenêtre sur deux se lit à l'envers : deux pièces, pas la même deux fois
    sens = calc('GREATER_THAN', calc('FRACT', calc('MULTIPLY', ob.outputs['Random'], 7.0)), .5)
    u = calc('ABSOLUTE', calc('SUBTRACT', u, sens))
    v = sp.outputs['Z']
    d = calc('SQRT', calc('ADD', calc('POWER', calc('MULTIPLY', calc('SUBTRACT', u, .60), .85), 2.0), calc('POWER', calc('SUBTRACT', v, .50), 2.0)))
    lampe_, halo = borne(d, .045, .085, 1.0, 0.0), borne(d, .02, .62, 1.0, .10)
    plis = calc('MULTIPLY_ADD', calc('SINE', calc('MULTIPLY', u, 95.0)), .18, .82)
    bord = calc('MULTIPLY_ADD', calc('SINE', calc('MULTIPLY', v, 7.0)), .025, .24)
    rideau = calc('MAXIMUM', calc('LESS_THAN', u, bord), calc('GREATER_THAN', u, calc('SUBTRACT', 1.0, bord)))
    # l'étagère, trois pots et une cruche, en ombre
    pots = 0.0
    for c, w, h in ((.34, .055, .30), (.45, .035, .25), (.73, .06, .33), (.66, .03, .23)):
        pots = calc('MAXIMUM', pots, calc('MULTIPLY', calc('LESS_THAN', calc('ABSOLUTE', calc('SUBTRACT', u, c)), w), calc('LESS_THAN', v, h)))
    noir = calc('MAXIMUM', calc('MAXIMUM', pots, calc('LESS_THAN', v, .17)), calc('GREATER_THAN', v, .90))
    force = calc('MULTIPLY', halo, calc('SUBTRACT', 1.0, calc('MULTIPLY', noir, .86)))
    force = calc('MULTIPLY', force, calc('ADD', calc('SUBTRACT', 1.0, rideau), calc('MULTIPLY', calc('MULTIPLY', rideau, plis), .62)))
    r = N.new('ShaderNodeValToRGB')
    e = r.color_ramp.elements
    e[0].position, e[0].color = 0, (.10, .022, .004, 1)
    e[1].position, e[1].color = 1, (1, .62, .24, 1)
    e.new(.35).color = (.62, .19, .030, 1)
    e.new(.70).color = (.98, .42, .095, 1)
    K.new(calc('MAXIMUM', force, calc('MULTIPLY', lampe_, 1.0)), r.inputs[0])
    em = N.new('ShaderNodeEmission')
    K.new(r.outputs['Color'], em.inputs['Color'])
    K.new(calc('MULTIPLY', calc('ADD', calc('MULTIPLY_ADD', force, .95, .22), calc('MULTIPLY', lampe_, 1.5)), eclat), em.inputs['Strength'])
    K.new(em.outputs[0], out.inputs[0])
    return m


def fumee(p, haut=4.2, larg=.34, vent=.55, force=.34, graine=0, col=(1.0, .84, .73)):
    """Un filet de fumée : un voile face à la caméra, percé par le bruit, qui s'élargit et s'efface en montant."""
    r = np.random.default_rng(graine)
    n, k = 90, 260
    U, T = np.meshgrid(np.linspace(-1, 1, n), np.linspace(0, 1, k))
    axe = vent * haut * T ** 1.7 + .10 * haut * T * np.sin(T * 7 + r.uniform(0, 6))
    lar = larg * (.62 + 3.6 * T)
    X, Z = axe + U * lar, haut * T
    b = bruit2(X * 1.0, Z * .75 - 2 * X * .2, 1.5 / larg * .34, 60 + graine, 5)
    a = np.exp(-(U / .52) ** 2 * (1 + .6 * b)) * np.clip(.62 + .55 * b * np.clip(T / .22, 0, 1), 0, 1) * (1 + 1.1 * np.exp(-T / .10)) * (1 - T) ** 1.25 * np.clip((1 - np.abs(U)) / .2, 0, 1)
    m = bpy.data.materials.new('fumee')
    m.use_nodes = True
    N, K = m.node_tree.nodes, m.node_tree.links
    N.remove(N['Principled BSDF'])
    out = [q for q in N if q.type == 'OUTPUT_MATERIAL'][0]
    vc, tr, em, mx = noeuds(m, 'VertexColor', 'BsdfTransparent', 'Emission', 'MixShader')
    vc.layer_name = 'voile'
    em.inputs['Color'].default_value, em.inputs['Strength'].default_value = (*col, 1), 1.9
    K.new(vc.outputs['Color'], mx.inputs['Fac'])
    K.new(tr.outputs[0], mx.inputs[1])
    K.new(em.outputs[0], mx.inputs[2])
    K.new(mx.outputs[0], out.inputs[0])
    o = grid('fumee', np.dstack([p[0] + X, np.full_like(X, p[1]), p[2] + Z]), m)
    c = o.data.color_attributes.new('voile', 'FLOAT_COLOR', 'POINT')
    q = np.clip(a * force, 0, 1)
    c.data.foreach_set('color', np.dstack([q, q, q, np.ones_like(q)]).astype(np.float32).ravel())
    o.visible_shadow = o.visible_diffuse = o.visible_glossy = False
    return o


def salir(o, taches):
    """Le sol n'a pas partout la même couleur : chaque tache est (masque de 0 à 1, couleur)."""
    me, m = o.data, o.active_material
    N, K = m.node_tree.nodes, m.node_tree.links
    entree = N['Principled BSDF'].inputs['Base Color']
    for i, (w, col) in enumerate(taches):
        w = np.clip(w, 0, 1)
        a = me.color_attributes.new(f'tache-{i}', 'FLOAT_COLOR', 'POINT')
        a.data.foreach_set('color', np.dstack([w, w, w, np.ones_like(w)]).astype(np.float32).ravel())
        vc, mx = noeuds(m, 'VertexColor', 'MixRGB')
        vc.layer_name = f'tache-{i}'
        avant = entree.links[0].from_socket if entree.links else None
        if avant:
            K.new(avant, mx.inputs['Color1'])
        else:
            mx.inputs['Color1'].default_value = entree.default_value
        mx.inputs['Color2'].default_value = (*col, 1)
        K.new(vc.outputs['Color'], mx.inputs['Fac'])
        K.new(mx.outputs['Color'], entree)


def au_mur(X, Y, cx, cy, LL, ll, rot):
    """La distance au rectangle d'une maison : zéro au pied du mur, négative dedans. Et le repère de la maison."""
    c, s = math.cos(math.radians(rot)), math.sin(math.radians(rot))
    x, y = (X - cx) * c + (Y - cy) * s, -(X - cx) * s + (Y - cy) * c
    a, b = np.abs(x) - LL / 2, np.abs(y) - ll / 2
    return np.hypot(np.clip(a, 0, None), np.clip(b, 0, None)) + np.minimum(np.maximum(a, b), 0), x, y


# ------------------------------------------------------------------ petites pièces de chantier
def tas_de_pierres(p, h, m, n=26, R=.95, graine=0):
    r = np.random.default_rng(graine)
    for i in range(n):
        a, d = r.uniform(0, PI2), R * math.sqrt(r.random())
        t = r.uniform(.20, .38)
        x, y = p[0] + d * math.cos(a), p[1] + d * math.sin(a) * .8
        roche((x, y, h(x, y) + t * .20 + max(0, (R * .8 - d)) * r.uniform(0, .62)), (t * 1.25, t, t * .8), m, graine * 100 + i, 4, .12)


def tas_de_bois(p, h, m, n=7, long=3.4, rot=20, graine=0, sec=.15):
    r = np.random.default_rng(graine)
    k, z, rang = n, 0, 0
    while k > 0:
        for i in range(k):
            u = (i - (k - 1) / 2) * (sec + .02)
            a = math.radians(rot)
            x, y = p[0] - u * math.sin(a), p[1] + u * math.cos(a)
            boite((x, y, h(p[0], p[1]) + sec / 2 + .06 + z), (long * r.uniform(.94, 1.04), sec, sec), m, (0, 0, rot + r.normal(0, .8)), .012)
        z += sec
        k -= 2
        rang += 1


def piquets(P, h, m, corde):
    """Le tracé au sol : piquets et cordeau."""
    for (x, y) in P:
        boite((x, y, h(x, y) + .22), (.05, .05, .62), m, biseau=.008)
    for (a, b) in zip(P, P[1:] + P[:1]):
        A, B = (*a, h(*a) + .42), (*b, h(*b) + .42)
        tube('cordeau', [A, tuple((u + v) / 2 - (0 if i < 2 else .02) for i, (u, v) in enumerate(zip(A, B))), B], .006, corde)


def mur_brut(x0, y0, x1, y1, z0, haut, M, ep=.46, graine=0, creneaux=True):
    """Un pan de moellons en cours : le haut reste irrégulier tant que l'ouvrage n'est pas couvert."""
    r = np.random.default_rng(graine)
    lg = math.hypot(x1 - x0, y1 - y0)
    rot = math.degrees(math.atan2(y1 - y0, x1 - x0))
    boite(((x0 + x1) / 2, (y0 + y1) / 2, z0 + haut / 2 - .2), (lg, ep, haut + .4), M['st'], (0, 0, rot), .02)
    if creneaux:
        n = int(lg / .34)
        for i in range(n):
            t = (i + .5) / n + r.normal(0, .01)
            if r.random() < .26:
                continue
            s = r.uniform(.20, .36)
            roche((x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, z0 + haut + s * .22), (lg / n * 1.02, ep * .92, s), M['tete'], graine * 50 + i, 4, .10)


# ------------------------------------------------------------------ le décor choisi par la Cordée
def guirlande(A, B, decor, creux=.30, pas=.52, taille=1.0, graine=0):
    """Une corde entre deux points, avec des lanternes ou des fanions."""
    A, B = np.array(A, float), np.array(B, float)
    pt = lambda t: A + (B - A) * t - np.array([0, 0, creux * 4 * t * (1 - t)])
    r = np.random.default_rng(graine)
    tube('guirlande', [tuple(pt(t)) for t in np.linspace(0, 1, 17)], .011 * taille, mat('ficelle', (.30, .23, .14), .9))
    k = max(2, int(np.linalg.norm(B - A) / (pas * taille)))
    if decor == 'lanternes':
        v = mat('papier-chaud', (.60, .28, .09), .6, emit=((1, .36, .070), 1.5), var=.16)
        for i in range(k):
            x, y, z = pt((i + .5) / k)
            roche((x, y, z - .15 * taille), (.17 * taille, .17 * taille, .21 * taille), v, 4000 + graine * 20 + i, 4, .02)
            boite((x, y, z - .035 * taille), (.07 * taille, .07 * taille, .03 * taille), mat('coiffe', (.05, .04, .03), .7), biseau=.004)
            if i % 2 == 0:
                lampe((x, y - .10 * taille, z - .20 * taille), 7 * taille, (1, .54, .22), .08)
        return
    couleurs = [mat(f'toile-{i}', c, .85, var=.15) for i, c in enumerate(((.52, .10, .045), (.72, .52, .20), (.07, .20, .26), (.62, .57, .47)))]
    d = (B - A) / np.linalg.norm(B - A)
    for i in range(k):
        c, w, hh = pt((i + .5) / k), .15 * taille, .34 * taille
        q = r.normal(0, .05 * taille)
        P = [tuple(c - d * w), tuple(c + d * w), (c[0] + q * d[1], c[1] - q * d[0], c[2] - hh)]
        mesh('fanion', P, [(0, 1, 2)], couleurs[i % 4], smooth=False)


def bucher(p, h, larg, haut, rot, graine=0, long=.46):
    """Des bûches rangées, bout visible, contre un mur."""
    r = np.random.default_rng(graine)
    ec, bois = mat('ecorce-buche', (.115, .078, .050), .95, bump=1, scale=26, var=.35), mat('bout', (.46, .315, .175), .85, bump=.4, scale=30, var=.30)
    a, z0, pas = math.radians(rot), h(p[0], p[1]) + .06, .158
    for j in range(int(haut / (pas * .87))):
        for i in range(int(larg / pas) - j % 2):
            u, R = (i - (larg / pas - 1 - j % 2) / 2) * pas, r.uniform(.066, .080)
            x, y, z, lo = p[0] + u * math.cos(a), p[1] + u * math.sin(a), z0 + R + j * pas * .87, long * r.uniform(.90, 1.06)
            c = [(R * math.cos(t) * r.uniform(.93, 1.05), R * math.sin(t) * r.uniform(.93, 1.05)) for t in np.linspace(0, PI2, 11, endpoint=False)]
            V = [(x + q * math.cos(a) + s * lo / 2 * math.sin(a), y + q * math.sin(a) - s * lo / 2 * math.cos(a), z + w) for s in (1, -1) for q, w in c]
            mesh('buche', V, [(k, (k + 1) % 11, 11 + (k + 1) % 11, 11 + k) for k in range(11)], ec, smooth=False)
            mesh('bouts', V, [tuple(range(11)), tuple(range(21, 10, -1))], bois, smooth=False)


# ------------------------------------------------------------------ 1. la salle commune du refuge
def salle(n, decor=''):
    FOG = (.46, .42, .43)
    loin = relief('hameau', 300, 110, FOG, 19000)
    M = matieres_batiment()
    M['fe'] = matiere_fenetre()
    M['tete'] = mat('moellon', (.235, .210, .175), .94, bump=1, scale=12, var=.30)
    sol = mat('pre', (.082, .078, .040), .96, bump=1, scale=11, var=.4)
    sen = lambda Y: -2.4 + .22 * np.sin(Y * .6) + .05 * Y
    plat = lambda X, Y: np.exp(-(np.clip(np.hypot((X - 1.0) / 1.5, Y - 8.6) - 3.2, 0, 9) / 1.6) ** 2)
    f = lambda X, Y: (.07 * bruit2(X, Y, .5, 3) + .05 * np.clip(Y - 4, 0, 30)) * (1 - plat(X, Y)) + .20 * plat(X, Y) + .012 * bruit2(X, Y, 5, 8) - .04 * np.exp(-((X - sen(Y)) / .45) ** 4) - np.clip(-1.5 - Y, 0, 9) * .4 - np.clip(Y - 15, 0, 30) ** 1.25 * .16
    o_sol, X, Y, Z = terrain(f, -15, 17, -5, 34, 460, sol, 'pre')
    h = lambda x, y: float(f(np.array([[x]]), np.array([[y]]))[0, 0])
    LL, ll, HH, RR, z0 = 7.4, 5.0, 2.7, 2.4, .20
    cx, cy, rot = 1.0, 8.8, -24
    # au pied des murs : la terre humide et sombre, le gravier de l'égout du toit, la terre battue du seuil et du sentier
    mur, mx, my = au_mur(X, Y, cx, cy, LL, ll, rot)
    seuil = np.exp(-(np.hypot(mx + 1.35, (my + ll / 2 + .9) * .8) / 1.25) ** 2)
    use = np.clip(np.exp(-((X - sen(Y)) / .42) ** 4) * (Y < 6.4) + seuil, 0, 1) * np.clip(.75 + .4 * bruit2(X, Y, 2.2, 31), 0, 1)
    salir(o_sol, [(np.clip(bruit2(X, Y, .55, 21) * .9 - .1, 0, .75), (.125, .100, .048)), (np.clip(bruit2(X, Y, .9, 23) * .9 - .25, 0, .7), (.050, .060, .024)),
                  (np.exp(-np.clip(mur, 0, 9) / (.34 + .12 * bruit2(X, Y, 1.6, 22))) * np.clip(.8 + .3 * bruit2(X, Y, 3, 24), 0, 1), (.036, .028, .018)), (use * .9, (.150, .118, .078))])
    ca, sa = math.cos(math.radians(rot)), math.sin(math.radians(rot))
    W = lambda x, y: (cx + x * ca - y * sa, cy + x * sa + y * ca)
    co = [(-LL / 2, -ll / 2), (LL / 2, -ll / 2), (LL / 2, ll / 2), (-LL / 2, ll / 2)]
    corde = mat('corde', (.46, .38, .26), .9, var=.2)
    if n == 0:
        # le tracé, la tranchée et la première assise à un angle
        piquets([W(*c) for c in ((-LL / 2 - .5, -ll / 2 - .5), (LL / 2 + .5, -ll / 2 - .5), (LL / 2 + .5, ll / 2 + .5), (-LL / 2 - .5, ll / 2 + .5))], h, M['bc'], corde)
        def assise():
            mur_brut(LL / 2 - 3.2, -ll / 2, LL / 2, -ll / 2, 0, .30, M, graine=1)
            mur_brut(LL / 2, -ll / 2, LL / 2, -ll / 2 + 2.3, 0, .30, M, graine=2)
        groupe(assise, loc=(cx, cy, z0), rot=rot)
    elif n in (1, 2):
        haut = 1.15 if n == 1 else HH
        def murs():
            a, b, c, d = co
            px = -1.35                                        # la porte garde sa place
            mur_brut(a[0], a[1], px - .62, a[1], 0, haut, M, graine=1, creneaux=n == 1)
            mur_brut(px + .62, a[1], b[0], b[1], 0, haut, M, graine=2, creneaux=n == 1)
            mur_brut(b[0], b[1], c[0], c[1], 0, haut * (1 if n == 2 else .82), M, graine=3, creneaux=n == 1)
            mur_brut(d[0], d[1], c[0], c[1], 0, haut * (1 if n == 2 else .9), M, graine=4, creneaux=n == 1)
            mur_brut(a[0], a[1], d[0], d[1], 0, haut, M, graine=5, creneaux=n == 1)
            for q in (-.62, .62):
                boite((px + q, a[1] - .05, (haut if n == 1 else 2.16) / 2), (.20, .56, haut if n == 1 else 2.16), M['pi'], biseau=.02)
            if n == 2:
                boite((px, a[1] - .02, 2.28), (1.75, .56, .26), M['bo'], biseau=.02)
                boite((px, a[1], 2.56), (1.44, .46, .32), M['st'], biseau=.01)
                # la charpente : sablières, fermes, faîtage, quelques liteaux
                for s in (-1, 1):
                    boite((0, s * ll / 2, HH + .08), (LL + .7, .20, .16), M['bc'], biseau=.012)
                ang = math.atan2(RR, ll / 2)
                lo = math.hypot(RR + .25, ll / 2 + .28)
                for x in np.linspace(-LL / 2, LL / 2, 7):
                    for s in (-1, 1):
                        boite((x, s * (ll / 2 + .28) / 2, HH + .12 + RR - (RR + .25) / 2), (.13, lo, .16), M['bc'], (-s * math.degrees(ang), 0, 0), .010)
                    boite((x, 0, HH + .12), (.13, ll, .16), M['bc'], biseau=.010)
                    boite((x, 0, HH + RR / 2), (.12, .12, RR), M['bc'], biseau=.010)
                boite((0, 0, HH + RR + .14), (LL + .8, .16, .18), M['bc'], biseau=.012)
                for k, u in enumerate(np.linspace(.12, .78, 7)):
                    boite((-LL / 4 + .1, -(ll / 2 + .28) * (1 - u), HH + .30 + (RR + .1) * u), (LL / 2 + .5, .05, .04), M['bn'], (math.degrees(ang), 0, 0), .003)
        groupe(murs, loc=(cx, cy, z0), rot=rot)
        # l'échelle et l'échafaudage
        def acces():
            if n == 1:
                return
            y = -ll / 2 - .95
            for x in (1.0, 2.9):
                for q in (0, .75):
                    boite((x, y + q, 1.25), (.10, .10, 2.9), M['bc'], biseau=.008)
                boite((x, y + .37, 1.62), (.09, 1.0, .09), M['bc'], biseau=.006)
            for q in (.08, .36, .64):
                boite((1.95, y + q, 1.71), (2.6, .26, .05), M['bn'], biseau=.006)
            boite((1.95, y, .75), (2.6, .05, .10), M['bc'], (0, 26, 0), .006)
            for q in (-.22, .22):
                boite((3.75 + q, y - .1, 1.5), (.06, .09, 3.3), M['bc'], (-14, 0, 0), .008)
            for k in range(9):
                boite((3.75, y - .1 - (k * .33 - 1.35) * -.249, .2 + k * .33), (.44, .045, .045), M['bn'], biseau=.004)
        groupe(acces, loc=(cx, cy, z0), rot=rot)
    else:
        groupe(maison, M, LL, ll, HH, RR, loc=(cx, cy, z0 - .02), rot=rot, porte_x=-1.35, fen=(.75, 2.55), neuf=.99, graine=5, fen_pignon=((-1, 0, 1.45), (1, 0, 1.45)))
        q = W(LL * .27, ll * .12)
        fumee((q[0] + .1, q[1] - .1, z0 + HH + RR * .78 + RR * .675 + .02), 4.6, .30, .42, .70, 1)
        for x in (-2.35, -.35):
            q = W(x, -ll / 2 - .75)
            lampe((q[0], q[1], 1.7), 9, (1, .56, .24), .06)
        if decor == 'bois':
            q = W(LL / 2 - 1.0, -ll / 2 - .42)
            bucher(q, h, 1.75, .95, rot, 6)
            q = W(-LL / 2 + .75, -ll / 2 - .42)
            bucher(q, h, 1.15, .70, rot, 7)
        elif decor:
            mats = [(-4.9, 5.0), (5.3, 4.4)]
            for q in mats:
                boite((*q, h(*q) + 1.25), (.10, .10, 2.7), M['bc'], biseau=.012)
            a, b = W(-LL / 2 - .1, -ll / 2 - .62), W(LL / 2 + .1, -ll / 2 - .62)
            guirlande((*mats[0], h(*mats[0]) + 2.5), (*a, z0 + HH - .12), decor, .28, graine=1)
            guirlande((*a, z0 + HH - .12), (*b, z0 + HH - .12), decor, .34, graine=2)
            guirlande((*b, z0 + HH - .12), (*mats[1], h(*mats[1]) + 2.5), decor, .22, graine=3)
    if n < 3:
        tas_de_pierres((-2.9 if n else -3.3, 4.7), h, M['tete'], (34, 22, 9)[n], (1.15, .95, .6)[n], 3)
        tas_de_bois((4.3, 3.9), h, M['bc'], (9, 9, 5)[n], 3.6, 12, 2)
        if n == 1:
            tas_de_bois((-5.6, 7.6), h, M['bn'], 7, 2.6, 60, 5, .10)
    else:
        for x, y in ((-3.6, 5.0), (-2.75, 5.35)):
            boite((x, y, h(x, y) + .40), (.70, .32, .07), M['bc'], (0, 0, -24), .01)
        boite((-3.2, 5.9, h(-3.2, 5.9) + .72), (2.1, .82, .08), M['bc'], (0, 0, -24), .012)
        for s in (-.8, .8):
            boite((-3.2 + s * ca, 5.9 + s * sa, h(-3.2, 5.9) + .34), (.10, .66, .70), M['bo'], (0, 0, -24), .01)
    ce = collection_cachee('cedres', [conifere(12, 70 + i, (.052, .080, .044), .12, .85, .27, .12) for i in range(3)])
    P = [(-8.2, 13.5, .95), (-11.5, 17, 1.1), (8.6, 15.5, .95), (11.2, 12.5, 1.05), (-6.2, 19.5, .85), (14.5, 18, 1.1)]
    inst(np.array([(x, y, h(x, y) - .05) for x, y, _ in P]), np.array([q for *_, q in P]), ce, .015)
    libre = 1 - np.clip(plat(X, Y) * 1.6, 0, .92)
    semer(touffes('herbe', (.120, .112, .042), .07, .20, 26, 4, 1), X, Y, Z, (np.abs(X - sen(Y)) > .34) * (Y > -3) * np.exp(-np.clip(Y - 1, 0, 99) / 7) * libre * (.35 + np.clip(bruit2(X, Y, 1.1, 5) + .8, 0, 2)), 15000, .5, 1.25, 1)
    pierres = cailloux('cailloux', (.20, .185, .165))
    semer(pierres, X, Y, Z, np.exp(-((np.abs(X - sen(Y)) - .40) / .12) ** 2) * (Y > -3) * (Y < 8), 150, .04, .15, 3, .4)
    if n:
        devant = (my < 0) * (mur > .02) * (1 - np.clip(seuil * 1.6, 0, 1))
        semer(touffes('herbe-mur', (.118, .124, .044), .10, .30, 24, 4, 7), X, Y, Z, np.exp(-((mur - .16) / .14) ** 2) * devant * np.clip(.3 + bruit2(X, Y, 1.4, 27), 0, 1), 420, .55, 1.25, 8)
        semer(pierres, X, Y, Z, np.exp(-((mur - .30) / .20) ** 2) * devant, 260, .025, .11, 9, .4)
    semer(pierres, X, Y, Z, (Y > -2) * (Y < 9) * (mur > .4) * np.clip(bruit2(X, Y, .8, 29) - .35, 0, 1), 130, .03, .16, 10, .4)
    ciel_degrade([(0, (.86, .52, .33)), (.10, (.68, .47, .38)), (.28, (.38, .38, .46)), (.6, (.17, .23, .35)), (1, (.07, .11, .20))], .95, etoiles=0, soleil=(-60, 6, (.8, .36, .14), 26))
    soleils(loin, 17, -118, 5.0, (1, .60, .34), .03, 5.2, 19, -110, (1, .54, .32))
    panneau((5, -4.5, 4.2), (1, 6, 1), 190, (.55, .70, 1), 4)
    brume(['pre', 'aiguilles*', 'ecorce-sapin', 'mur', 'herbe'], FOG, 900)
    cam((-1.1, -3.7, 2.15), (.70, 7.6, 2.38), 24.5, (L, H))
    return dict(exposition=.42)


# ------------------------------------------------------------------ 2. la passerelle du torrent
def passerelle(n, decor=''):
    FOG = (.50, .44, .41)
    loin = relief('hameau', 318, 120, FOG, 19000)
    M = matieres_batiment()
    M['fe'] = mat('lanterne', (.22, .10, .03), .5, emit=((1, .34, .060), 1.35), var=.10)
    M['tete'] = mat('moellon', (.225, .210, .185), .94, bump=1, scale=12, var=.30)
    sol = mat('berge', (.105, .100, .070), .96, bump=1, scale=9, var=.45)
    # un torrent qui vient de face : deux berges, le lit deux mètres plus bas
    ax = lambda Y: .9 * np.sin(Y * .16 - 1.0) * np.clip((Y - 6.2) / 6, -.55, 1.4)
    lit = lambda X, Y: np.clip((np.abs(X - ax(Y)) - 1.75 - .20 * bruit2(X, Y, .8, 31, 3) * np.clip(np.abs(Y - 6.2) / 2.2, 0, 1)) / (1.35 + .05 * np.clip(Y - 7, 0, 14)), 0, 1)
    def f(X, Y):
        t = lit(X, Y)
        t = t * t * (3 - 2 * t)
        return -2.0 + 2.0 * t + .10 * bruit2(X, Y, .5, 3) * t + .05 * bruit2(X, Y, 1.9, 9) + .018 * bruit2(X, Y, 5, 8) + .05 * np.clip(np.abs(X) - 5, 0, 30) + .035 * np.clip(Y - 8, 0, 40)
    o_sol, X, Y, Z = terrain(f, -15, 15, -5, 42, 520, sol, 'berge')
    h = lambda x, y: float(f(np.array([[x]]), np.array([[y]]))[0, 0])
    # la terre nue sur la pente du lit, mouillée au ras de l'eau ; un sentier foulé mène au pont de chaque côté
    pente, passe = lit(X, Y), np.exp(-((Y - 6.2 + .10 * np.abs(X) - .2 * bruit2(X, Y, .5, 33)) / .62) ** 4) * (np.abs(X) > 3)
    salir(o_sol, [(np.clip(bruit2(X, Y, .55, 21) * .9, 0, .8), (.070, .078, .032)), ((pente > .05) * np.clip(1.15 - pente, 0, 1) * np.clip(.8 + .4 * bruit2(X, Y, 1.7, 32), 0, 1), (.105, .083, .057)),
                  (np.clip(1 - pente * 3.2, 0, 1), (.040, .036, .030)), (passe * np.clip(.75 + .4 * bruit2(X, Y, 2, 34), 0, .95), (.155, .122, .082))])
    # l'eau : une nappe lisse, ridée, blanche autour des pierres
    eau = mat('eau-vive', (.030, .048, .046), .06, bump=.55, scale=7, var=.25)
    g = grid('eau-vive', np.dstack([*(lambda A, B: (A, B, -1.62 + .025 * bruit2(A, B, 3.2, 12) + .012 * bruit2(A, B, 8, 13) + .012 * B))(*np.meshgrid(np.linspace(-4.5, 4.5, 180), np.linspace(-5, 42, 420)))]), eau)
    r = np.random.default_rng(8)
    for i in range(34):
        y = r.uniform(-2.5, 24)
        x = ax(y) + r.uniform(-1.9, 1.9)
        t = r.uniform(.3, .95)
        roche((x, y, -1.66 + .012 * y), (t * 1.2, t, t * .75), M['tete'], 300 + i, 4, .14)
    corde = mat('corde', (.42, .33, .21), .9, bump=.6, scale=60, var=.25)
    Y0, zt, xa = 6.2, .34, 3.05
    if n == 0:
        piquets([(-3.9, Y0 - .8), (-2.9, Y0 - .8), (-2.9, Y0 + .8), (-3.9, Y0 + .8)], h, M['bc'], corde)
        piquets([(2.9, Y0 - .8), (3.9, Y0 - .8), (3.9, Y0 + .8), (2.9, Y0 + .8)], h, M['bc'], corde)
    else:
        # les deux culées de pierre, puis leurs montants
        for s in (-1, 1):
            haut = zt + 2.0
            boite((s * (xa + .35), Y0, zt - haut / 2 + .02), (1.35, 1.9, haut), M['st'], biseau=.03)
            for k in range(5):
                for q in (-.78, 0, .78):
                    if n > 1 or k < 3 or r.random() < .55:
                        roche((s * (xa - .30), Y0 + q + (.2 if k % 2 else -.1), -1.35 + k * .36), (.30, .74, .36), M['tete'], int(900 + k * 7 + q * 3 + s), 4, .10)
            for q in (-.62, .62):
                boite((s * (xa + .40), Y0 + q, zt + .10), (1.30, .55, .20), M['pi'], biseau=.03)
            if n > 1:
                for q in (-.62, .62):
                    boite((s * xa, Y0 + q, zt + .68), (.17, .17, 1.32), M['bo'], biseau=.015)
                boite((s * xa, Y0, zt + .12), (.20, 1.55, .18), M['bo'], biseau=.015)
    fl = lambda x, creux: creux * (1 - (x / xa) ** 2)
    if n > 1:
        xs = np.linspace(-xa - .1, xa + .1, 15)
        for q in (-.58, .58):
            tube('cable', [(x, Y0 + q, zt + .20 - fl(x, .24)) for x in xs], .030, corde)
            tube('main', [(x, Y0 + q, zt + 1.26 - fl(x, .34)) for x in xs], .024, corde)
            for x in np.linspace(-xa + .4, xa - .4, 11):
                if n == 3 or x < -.4:
                    tube('suspente', [(x, Y0 + q, zt + .20 - fl(x, .24)), (x, Y0 + q, zt + .74 - fl(x, .29)), (x, Y0 + q, zt + 1.26 - fl(x, .34))], .010, corde)
        nb = 27
        for i in range(nb):
            x = -xa + .12 + (2 * xa - .24) * i / (nb - 1)
            if n == 2 and x > -.6:
                continue
            boite((x, Y0, zt + .25 - fl(x, .24)), (.195, 1.34, .045), M['bn'] if n == 3 or i % 4 else M['bc'], (0, math.degrees(math.atan(2 * .24 * x / xa ** 2)) * -1, r.normal(0, .8)), .006)
    if n == 3:
        for s in (-1, 1):
            p = (s * xa, Y0 - .80, zt + 1.32)
            boite((s * xa, Y0 - .72, zt + 1.42), (.05, .34, .05), M['no'], biseau=.004)
            boite((p[0], p[1], p[2] - .06), (.15, .15, .20), M['fe'], biseau=.01)
            boite((p[0], p[1], p[2] + .06), (.19, .19, .03), M['no'], biseau=.004)
            lampe((p[0], p[1] - .30, p[2] - .10), 15, (1, .56, .24), .06)
        if decor == 'bois':
            bucher((-4.75, Y0 - 1.15), h, 1.5, .85, 14, 6)
            bucher((4.75, Y0 - 1.25), h, 1.3, .70, -16, 7)
        elif decor:
            guirlande((-xa, Y0 - .66, zt + 1.36), (xa, Y0 - .66, zt + 1.36), decor, .30, .48, .82, 1)
            for s, g in ((-1, 2), (1, 3)):
                q = (s * 5.1, Y0 - 1.5)
                boite((*q, h(*q) + 1.0), (.09, .09, 2.2), M['bc'], biseau=.012)
                guirlande((s * xa, Y0 - .66, zt + 1.36), (*q, h(*q) + 2.0), decor, .18, .48, .82, g)
    else:
        tas_de_pierres((-4.6, 2.9), h, M['tete'], (30, 18, 7)[n], (1.0, .85, .5)[n], 3)
        tas_de_bois((4.6, 3.2), h, M['bn'], (9, 9, 5)[n], 2.7, 76, 2, .12)
    ce = collection_cachee('sapins-proches', [conifere(11, 40 + i, (.045, .075, .040), .10, .9, .23, .30) for i in range(3)])
    P = [(-8, 9, .8), (-9.6, 14, 1.0), (-6.6, 17, .9), (7.6, 11, .85), (9.8, 15.5, 1.05), (6.7, 20, .9), (-11.5, 21, 1.15), (12, 24, 1.1), (-7.5, 26, 1.0), (8.5, 30, 1.0)]
    inst(np.array([(x, y, h(x, y) - .05) for x, y, _ in P]), np.array([q for *_, q in P]), ce, .015)
    semer(touffes('herbe', (.110, .118, .046), .07, .20, 26, 4, 1), X, Y, Z, np.clip((lit(X, Y) - .42) / .5, 0, 1) * (Y > -3) * np.exp(-np.clip(Y - 1, 0, 99) / 9) * (.35 + np.clip(bruit2(X, Y, 1.1, 5) + .8, 0, 2)) * (1 - .9 * passe), 19000, .5, 1.3, 1)
    galets = cailloux('galets', (.19, .178, .16))
    semer(galets, X, Y, Z, (pente < .8) * (pente > .05) * np.clip(1.15 - pente, 0, 1) * (Y > -4) * np.exp(-np.clip(Y, 0, 99) / 9) * np.clip(.4 + bruit2(X, Y, 1.2, 35), 0, 2), 1700, .03, .17, 3, .4)
    # les pierres que le torrent a poussées contre ses rives
    for i in range(46):
        y, s = r.uniform(-3, 17), (-1 if i % 2 else 1)
        t = r.uniform(.16, .52) * (1 if abs(y - Y0) > 1.3 else .6)
        x = ax(y) + s * r.uniform(1.80, 2.45)
        roche((x, y, max(h(x, y) + t * .16, -1.66 + .012 * y)), (t * 1.2, t, t * .72), M['tete'], 700 + i, 4, .14)
    ciel_degrade([(0, (.90, .55, .34)), (.10, (.74, .50, .38)), (.28, (.42, .41, .48)), (.6, (.19, .25, .37)), (1, (.08, .12, .22))], .95, etoiles=0, soleil=(55, 7, (.8, .38, .16), 24))
    soleils(loin, 24, 122, 5.0, (1, .64, .38), .03, 5.2, 20, 112, (1, .56, .34))
    panneau((-5, -4, 5), (0, 6, 0), 190, (.62, .75, 1), 4)
    brume(['berge', 'aiguilles*', 'ecorce-sapin', 'mur', 'herbe', 'eau-vive'], FOG, 700)
    cam((.55, -3.4, 1.95), (0, Y0, -.12), 24, (L, H))
    return dict(exposition=.40)


# ------------------------------------------------------------------ 3. le four à pain
def four(n, decor=''):
    FOG = (.50, .43, .40)
    loin = relief('hameau', 318, 110, FOG, 19000)
    M = matieres_batiment()
    M['fe'] = matiere_fenetre()
    M['tete'] = mat('moellon', (.250, .220, .180), .94, bump=1, scale=12, var=.30)
    ar = mat('argile', (.40, .255, .155), .92, bump=.9, scale=9, var=.22)
    sol = mat('cour', (.112, .092, .058), .96, bump=1, scale=12, var=.4)
    f = lambda X, Y: .05 * bruit2(X, Y, .6, 3) + .010 * bruit2(X, Y, 5, 8) + .03 * np.clip(Y - 5, 0, 30) - np.clip(Y - 12, 0, 30) ** 1.2 * .14 - np.clip(-1.2 - Y, 0, 9) * .3
    o_sol, X, Y, Z = terrain(f, -13, 13, -4, 30, 420, sol, 'cour')
    h = lambda x, y: float(f(np.array([[x]]), np.array([[y]]))[0, 0])
    r = np.random.default_rng(12)
    cx, cy = .35, 4.7
    # la cour vit : cendre et terre battue autour du four, passage vers les maisons, herbe rase ailleurs, terre sombre au pied des murs
    m1, m2 = au_mur(X, Y, -6.2, 13.5, 6.2, 4.6, 24)[0], au_mur(X, Y, 7.6, 15.5, 5.4, 4.4, -30)[0]
    mur, tour = np.minimum(m1, m2), np.hypot((X - cx) / 1.25, Y - cy + .5)
    pas = np.exp(-((X - cx + (Y - cy) * .62) / (.62 + .1 * bruit2(X, Y, .9, 41))) ** 4) * (Y > cy) + np.exp(-((X + .55 - .22 * (cy - Y)) / .60) ** 4) * (Y <= cy)
    salir(o_sol, [(np.clip(bruit2(X, Y, .5, 21) * .9, 0, .8), (.066, .070, .030)), (np.clip(bruit2(X, Y, 1.1, 23) - .3, 0, .7), (.150, .118, .070)),
                  (np.clip(pas, 0, 1) * np.clip(.7 + .4 * bruit2(X, Y, 2.0, 42), 0, .9), (.160, .124, .082)),
                  (np.exp(-np.clip(tour - 1.55, 0, 9) / .55) * np.clip(.75 + .4 * bruit2(X, Y, 2.4, 43), 0, 1) * (.85 if n == 3 else .5), (.060, .052, .046)),
                  (np.exp(-np.clip(mur, 0, 9) / .45) * .9, (.036, .028, .018))])
    B = 1.02                                                                # hauteur du socle
    def couronne(R, z, larg, haut, k, m, saut=(), g=0, incl=0.0):
        for i in range(k):
            a = i / k * PI2 + g * .37
            if any(abs((a - s + math.pi) % PI2 - math.pi) < w for s, w in saut):
                continue
            o = roche((R * math.cos(a), R * math.sin(a), z), (larg, PI2 * R / k * 1.06, haut), m, 1000 + g * 40 + i, 4, .08)
            o.rotation_euler = (0, incl, a)
    face = -math.pi / 2
    def socle_():
        rangs = {0: 1, 1: 5}.get(n, 5)
        for k in range(rangs):
            couronne(1.42, .12 + k * .205, .44, .235, 17, M['tete'], g=k)
        if n >= 1:
            cylindre = [(1.32 * math.cos(a), 1.32 * math.sin(a)) for a in np.linspace(0, PI2, 40, endpoint=False)]
            mesh('coeur', [(x, y, 0) for x, y in cylindre] + [(x, y, B - .05) for x, y in cylindre], [tuple(range(40, 80))] + [(i, (i + 1) % 40, 40 + (i + 1) % 40, 40 + i) for i in range(40)], M['tete'], smooth=False)
            # la tablette de travail
            boite((0, -1.52, B + .02), (1.5, .62, .13), M['pi'], biseau=.03)
        if n >= 2:
            bouche = [(face, .40)]
            zs = [(1.14, .0), (1.12, .20), (1.03, .40), (.88, .58), (.68, .74), (.42, .86), (.16, .92)]
            for k, (R, z) in enumerate(zs[:3] if n == 2 else zs):
                couronne(R, B + .12 + z, .34, .235, max(5, int(R * 14)), M['tete'], bouche if z < .5 else (), 10 + k, -min(1.2, z * 1.05))
            # l'arc de la bouche
            for a in np.linspace(0, math.pi, 9):
                o = roche((.44 * math.cos(a), -1.20, B + .10 + .46 * math.sin(a)), (.22, .34, .20), M['pi'], 2000 + int(a * 10), 4, .06)
                o.rotation_euler = (0, -a, 0)
        if n == 3:
            # l'enduit d'argile laisse voir les pierres du bas
            P = []
            for t in np.linspace(.16, math.pi / 2, 16):
                P.append([((1.24 * math.cos(t) + .02 * math.sin(5 * a + t * 3)) * math.cos(a), (1.24 * math.cos(t) + .02 * math.sin(5 * a + t * 3)) * math.sin(a), B + .10 + 1.12 * math.sin(t)) for a in np.linspace(0, PI2, 64, endpoint=False)])
            o = grid('enduit', np.array(P), ar, close=True)
            # le feu dedans
            br = mat('braise-four', (.9, .22, .03), 1, emit=((1, .24, .03), 9), var=.4)
            for i in range(26):
                a, d = r.uniform(0, PI2), .40 * math.sqrt(r.random())
                t = r.uniform(.05, .11)
                roche((d * math.cos(a), -.85 + d * math.sin(a) * .8, B + .12), (t, t, t * .7), br, 3000 + i, 3)
            fm = matiere_flamme()
            for i, (x, y, q) in enumerate(((0, -.72, .34), (.12, -.66, .26), (-.13, -.70, .28))):
                flamme(fm, q, q * .26, i).location = (x, y, B + .12)
            lampe((0, -1.34, B + .34), 34, (1, .46, .15), .12, 'four')
            lampe((0, -.8, B + .35), 30, (1, .42, .12), .10, 'four')
            # la cheminée et les pains
            boite((0, .55, B + 1.30), (.36, .36, .66), M['st'], biseau=.02)
            boite((0, .55, B + 1.66), (.48, .48, .08), M['pi'], biseau=.02)
            pain = mat('pain', (.42, .215, .080), .75, bump=.6, scale=24, var=.4)
            for i, x in enumerate((-.52, -.24, .50)):
                roche((x, -1.60, B + .14), (.25, .22, .14), pain, 3100 + i, 5, .03, False)
    groupe(socle_, loc=(cx, cy, h(cx, cy) - .03), rot=8)
    if n == 3:
        # l'abri : quatre poteaux et un toit de bardeaux
        zz = h(cx, cy)
        for x in (-1.95, 1.95):
            for y in (-2.0, 1.75):
                boite((cx + x, cy + y, zz + 1.35), (.17, .17, 2.8), M['bo'], biseau=.015)
        for y in (-2.0, 1.75):
            boite((cx, cy + y, zz + 2.76), (4.4, .18, .20), M['bo'], biseau=.015)
        def couvert():
            toit(4.1, 3.75, 2.86, 1.25, .34, (M['ba'], M['bn']), .97, 6)
            boite((0, 0, 2.86 + 1.25 + .055), (4.9, .20, .07), M['bc'], biseau=.02)
            for s in (-1, 1):
                x = s * 2.03
                for q in np.linspace(-1.6, 1.6, 9):
                    hq = 1.25 * (1 - abs(q) / 1.875)
                    boite((x, q, 2.86 + hq / 2), (.04, .36, max(.05, hq)), M['bo'], biseau=.004)
        groupe(couvert, loc=(cx, cy - .12, zz))
        boite((cx + 2.75, cy - 1.0, h(cx + 2.75, cy - 1.0) + .72), (.06, 1.5, .06), M['bc'], (58, 0, 12), .006)
        tas_de_bois((cx + 3.2, cy + .6), h, M['bo'], 9, 1.1, 88, 4, .13)
        if decor == 'bois':
            bucher((cx - 2.75, cy - 1.0), h, 1.35, 1.05, 10, 6)
            bucher((cx + 2.75, cy - 1.55), h, 1.0, .75, -12, 7)
        elif decor:
            zd = zz + 2.62
            guirlande((cx - 1.95, cy - 2.12, zd), (cx + 1.95, cy - 2.12, zd), decor, .26, .46, .9, 1)
            for s, g in ((-1, 2), (1, 3)):
                q = (cx + s * 3.7, cy - 1.4)
                boite((*q, h(*q) + 1.2), (.09, .09, 2.6), M['bc'], biseau=.012)
                guirlande((cx + s * 1.95, cy - 2.12, zd), (*q, h(*q) + 2.42), decor, .20, .46, .9, g)
    else:
        tas_de_pierres((-2.6, 3.0), h, M['tete'], (34, 20, 10)[n], (1.05, .85, .6)[n], 3)
        tas_de_bois((3.5, 3.5), h, M['bc'], (7, 9, 9)[n], 2.8, 68, 2, .13)
        if n < 2:
            piquets([(cx - 1.95, cy - 2.0), (cx + 1.95, cy - 2.0), (cx + 1.95, cy + 1.75), (cx - 1.95, cy + 1.75)], h, M['bc'], mat('corde', (.46, .38, .26), .9, var=.2))
        else:
            zz = h(cx, cy)
            for x in (-1.95, 1.95):
                for y in (-2.0, 1.75):
                    boite((cx + x, cy + y, zz + 1.35), (.17, .17, 2.8), M['bc'], biseau=.015)
            for y in (-2.0, 1.75):
                boite((cx, cy + y, zz + 2.76), (4.4, .18, .20), M['bc'], biseau=.015)
    # le hameau, plus loin
    groupe(maison, M, 6.2, 4.6, 2.6, 2.3, loc=(-6.2, 13.5, h(-6.2, 12.0) - .1), rot=24, porte_x=-1.2, fen=(1.2,), neuf=.25, graine=9)
    a = math.radians(24)
    fumee((-6.2 + 1.67 * math.cos(a) - .55 * math.sin(a), 13.5 + 1.67 * math.sin(a) + .55 * math.cos(a) - .4, h(-6.2, 12.0) + 6.0), 4.4, .34, .40, .62, 2)
    pierres = cailloux('cailloux-cour', (.21, .19, .165))
    semer(pierres, X, Y, Z, (Y > -2) * (Y < 11) * (tour > 1.75) * np.clip(bruit2(X, Y, .8, 29) - .15, 0, 1), 240, .025, .13, 10, .4)
    semer(pierres, X, Y, Z, np.exp(-((tour - 1.75) / .22) ** 2) * (Y < cy + 1), 130, .02, .09, 11, .4)
    groupe(maison, M, 5.4, 4.4, 2.5, 2.1, loc=(7.6, 15.5, h(7.6, 14.0) - .1), rot=-30, porte_x=1.1, fen=(-1.0,), neuf=.4, graine=11)
    ce = collection_cachee('sapins-proches', [conifere(11, 40 + i, (.050, .078, .040), .10, .9, .24, .28) for i in range(3)])
    P = [(-11.2, 16, .95), (1.8, 19, .8), (12.2, 19, 1.0), (-2.0, 21, .9), (4.6, 23, .95)]
    inst(np.array([(x, y, h(x, y) - .05) for x, y, _ in P]), np.array([q for *_, q in P]), ce, .015)
    cour = np.hypot((X - cx) / 1.4, Y - cy + .6)
    semer(touffes('herbe', (.122, .112, .044), .06, .18, 26, 4, 1), X, Y, Z, (Y > -3) * np.clip((cour - 1.9) / 1.4, 0, 1) * np.exp(-np.clip(Y - 1, 0, 99) / 8) * (.25 + np.clip(bruit2(X, Y, 1.1, 5) + .6, 0, 2)), 13000, .5, 1.2, 1)
    ciel_degrade([(0, (.90, .55, .34)), (.10, (.74, .50, .38)), (.28, (.42, .41, .48)), (.6, (.19, .25, .37)), (1, (.08, .12, .22))], .95, etoiles=0, soleil=(55, 7, (.8, .38, .16), 24))
    soleils(loin, 18, 118, 4.8, (1, .62, .36), .03, 5.2, 20, 112, (1, .56, .34))
    panneau((-5, -4, 4.2), (0, 5, 1), 170, (.58, .72, 1), 4)
    brume(['cour', 'aiguilles*', 'ecorce-sapin', 'mur', 'herbe', 'bardeau*'], FOG, 800)
    cam((-.75, -2.6, 1.95), (.42, 4.7, 1.42), 25, (L, H))
    return dict(exposition=.36)


# ------------------------------------------------------------------ 4. la montagne à deux versants
def versants(_=0):
    """Une seule cime, un sentier de chaque côté. Les deux tracés, vus par la caméra, sont écrits dans travail/versants.json : ce sont GAUCHE et
    DROITE de js/core/cordee-commune.js."""
    import json
    from bpy_extras.object_utils import world_to_camera_view
    n = 1100
    x, y = np.meshgrid(np.linspace(-3.2, 3.2, n), np.linspace(-2.6, 2.6, n))
    b = lambda q, g, o=7: bruit2(x, y, q, g, o)
    # une pyramide aux arêtes nettes, puis l'érosion ; les épaules s'étalent vers le bas
    ang = np.arctan2(y, x)
    d = np.hypot(x, y) * (1 + .13 * np.cos(4 * ang + .5) + .05 * np.cos(3 * ang)) + .05 * b(1.1, 9, 3)
    z = 1.60 * np.exp(-1.20 * d) - .22
    # l'érosion : des crêtes de plus en plus fines, nulles à la cime, plus fortes à mi-pente
    al = np.random.default_rng(11)
    nz = lambda s: (lambda q: q / q.std())(gaussian_filter(al.normal(0, 1, (n, n)), s))
    k = np.clip(d / .30, 0, 1) * np.clip(1.9 - d, .22, 1)
    for s_, h_ in ((70, .170), (34, .100), (17, .052), (8, .024), (4, .010)):
        z += k * h_ * (.55 - np.abs(nz(s_)))
    gy, gx = np.gradient(gaussian_filter(z, 1.2), y[1, 0] - y[0, 0], x[0, 1] - x[0, 0])
    pente = np.degrees(np.arctan(np.hypot(gx, gy)))
    ne = np.clip((z - .72 + .07 * b(4, 6, 5) - (pente - 42) * .012) / .05, 0, 1)
    he = np.clip((.42 - z + .06 * b(3, 8, 5) - (pente - 36) * .012) / .10, 0, 1)
    C = np.array([.205, .190, .175]) * (1 + .16 * b(12, 3, 4) + .07 * np.sin(z * 60 + b(3, 5, 4) * 3))[..., None]
    C = C * (1 - he[..., None]) + np.array([.092, .098, .040]) * (1 + .22 * b(16, 7, 4))[..., None] * he[..., None]
    C = C * (1 - ne[..., None]) + np.array([.62, .65, .70]) * ne[..., None]
    P = np.dstack([x, y, z])
    o = grid('mont', P, None)
    me = o.data
    a = me.color_attributes.new('alb', 'FLOAT_COLOR', 'POINT')
    a.data.foreach_set('color', np.dstack([np.clip(C, .01, .95), np.ones_like(z)]).astype(np.float32).ravel())
    m = bpy.data.materials.new('mont')
    m.use_nodes = True
    N, K = m.node_tree.nodes, m.node_tree.links
    v = N.new('ShaderNodeVertexColor')
    v.layer_name = 'alb'
    K.new(v.outputs['Color'], N['Principled BSDF'].inputs['Base Color'])
    N['Principled BSDF'].inputs['Roughness'].default_value = .95
    me.materials.append(m)
    zd = gaussian_filter(z, 14)                                             # le sentier suit la pente, pas chaque ravine
    haut = lambda X, Y: float(zd[np.argmin(abs(y[:, 0] - Y)), np.argmin(abs(x[0] - X))])
    c = cam((0, -4.4, 1.05), (0, 0, .57), 40, (L, H))
    bpy.context.view_layer.update()
    # deux sentiers en lacets, du pied à la cime : l'écran les trace, l'image leur laisse la place entre les sapins
    lacets = [(1.92, 12), (1.62, 30), (1.42, 9), (1.18, 33), (1.00, 8), (.80, 32), (.64, 8), (.46, 30), (.30, 10), (.14, 20), (.012, 20)]
    vue, loin_ = {}, np.full_like(z, 9.0)
    for nom, s in (('gauche', -1), ('droite', 1)):
        pts = []
        for i, ((r0, a0), (r1, a1)) in enumerate(zip(lacets, lacets[1:])):
            for t in np.linspace(0, 1, 40, endpoint=False):
                q, g = r0 + (r1 - r0) * t, a0 + (a1 - a0) * (t * t * (3 - 2 * t))
                w = math.radians(-90 + s * (24 + g + (3 if s > 0 else 0)))
                X, Y = q * math.cos(w), q * math.sin(w)
                pts.append((X, Y, haut(X, Y) + .004))
        pts.append((0, 0, float(z.max())))
        for X, Y, _z in pts[::4]:
            loin_ = np.minimum(loin_, np.hypot(x - X, y - Y))
        u = [world_to_camera_view(bpy.context.scene, c, Vector(q)) for q in pts[::20] + pts[-1:]]
        vue[nom] = [[round(q.x, 4), round(1 - q.y, 4)] for q in u]
    json.dump(vue, open(travail('versants.json'), 'w'))
    # la forêt des pieds
    sa = collection_cachee('sapins', [conifere(11, 40 + i, (.040, .068, .034), .06, 1, .22, .30) for i in range(3)])
    w = np.clip(he * 1.3 - .3, 0, 1) * (pente < 40) * np.clip(b(2.4, 21, 4) + .55, 0, 1.4) * (y < .5) * (loin_ > .045)
    semer(sa, x, y, z, w, 5200, .0050, .0092, 5, .02)
    ciel_degrade([(0, (.62, .42, .30)), (.06, (.44, .38, .38)), (.16, (.24, .30, .42)), (.4, (.12, .19, .33)), (1, (.06, .10, .20))], .95, etoiles=0, soleil=(-48, 9, (.7, .36, .16), 24))
    sun(23, -112, 8.0, (1, .70, .44), .012)
    panneau((3.2, -4, 2.6), (.4, 0, .3), 26, (.60, .74, 1), 2.5)
    brume(['mont', 'aiguilles*'], (.26, .27, .33), 60, -.1, .9)
    return dict(exposition=.10)


SCENES = {f'{k}-{i}': (f, i) for k, f in (('four', four), ('passerelle', passerelle), ('salle', salle)) for i in range(4)}
SCENES['versants'] = (versants, 0)
DECORS = {f'{k}-3-{d}': (f, 3, d) for k, f in (('four', four), ('passerelle', passerelle), ('salle', salle)) for d in ('lanternes', 'fanions', 'bois')}


def produire(nom, essai, spp, ko=52):
    t = time.time()
    f, *i = {**SCENES, **DECORS}[nom]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    k = f(*i)
    q = .4 if essai else 1
    reglages_rendu(int(L * q), int(H * q), spp or (24 if essai else 96), **k)
    p = rendre(travail(f'{"essai-" if essai else ""}ouvrage-{nom}.png'))
    im = finir_large(p)
    if essai:
        im.save(p)
    else:
        im.save(travail(f'ouvrage-{nom}-fini.png'))
        webp(im, f'{nom}.webp', ko, 84)
    print(nom, round(time.time() - t), 's en tout', flush=True)


if __name__ == '__main__':
    import argparse
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument('noms', nargs='*')
    a.add_argument('--essai', action='store_true')
    a.add_argument('--spp', type=int, default=0)
    o = a.parse_args()
    for n in o.noms or [*SCENES, *DECORS]:
        produire(n, o.essai, o.spp)
