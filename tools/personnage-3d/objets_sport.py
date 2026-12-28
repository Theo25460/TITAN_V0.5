"""Les objets que pose chaque famille de sport pratiquée : une gourde, une pierre à soulever, un sac de craie, un ballon de cuir, une natte.

Ils sont au sol, autour du passeur, chacun à sa place : on les voit quelle que soit l'étape, et avec chaque aide.
Ils sont modelés debout, posés sur z = 0, à la taille réelle.
"""
import math

import numpy as np
import bpy
from mathutils import Vector, noise

from corps_passeur import X, Y, Z, boucle, bruit, cuir, etoffe, laiton, loft, maille, matiere, melange, nodes, rampe, relief, rot, ruban, subdiv, tube, unit
from equipement import alea, bois, fleurs, nouveaux, place, pose   # noqa: F401

# famille : (x, y, tourne) au sol, devant la caméra du portrait. Le personnage et le fauteuil tiennent entre -.45 et .45.
PLACES = dict(mobilite=(-.84, .16, 18), jeu=(-.60, -.02, 35), force=(.475, .03, -20), endurance=(.70, .12, 12), technique=(.835, -.05, -25))


def tour(profil, n=64):
    return np.array([[(math.cos(t) * r, math.sin(t) * r, z) for t in np.linspace(0, 2 * math.pi, n, endpoint=False)] for r, z in profil])


def gourde():
    """Une gourde ronde de bois et de cuir, son bouchon de liège, sa lanière."""
    c, sombre, l = cuir((.115, .050, .022), 'cuir-gourde', .5, .35), cuir((.034, .022, .015), 'cuir-sombre', .55, .35), laiton()
    R, E = .098, .044
    def flanc(P):                                                      # un tour couché : la gourde tient sur sa tranche
        return P @ np.array([[1, 0, 0], [0, 0, 1], [0, 1, 0]], float) + [0, 0, R + .002]
    prof = [(.001, -E * .92), (R * .45, -E * .95), (R * .74, -E * .86), (R * .92, -E * .55), (R, -E * .18), (R, E * .18), (R * .92, E * .55), (R * .74, E * .86), (R * .45, E * .95), (.001, E * .92)]
    o = loft('gourde', flanc(tour(prof)), c)
    subdiv(o, 1)
    for y in (-1, 1):                                                  # la couture des deux flancs
        P = [(math.cos(t) * R * .80, y * E * .80, R + .002 + math.sin(t) * R * .80) for t in np.linspace(0, 2 * math.pi, 60, endpoint=False)]
        tube('gourde-couture', P, .0022, sombre, cyc=True, res=2)
    tr = np.linspace(-.42 * math.pi, 1.42 * math.pi, 60)               # la lanière fait le tour de la tranche et remonte en anse
    P = [(math.cos(t) * (R + .003), 0, R + .002 + math.sin(t) * (R + .003)) for t in tr[::-1]]
    ruban('gourde-laniere', P, [unit(np.array(q) - [0, 0, R]) for q in P], .024, sombre, .003)
    for g in (-1, 1):
        a = np.array([g * R * .93, 0, R * 1.42])
        boucle(a + [g * .010, 0, 0], X * g, Z, .020, .020, l, .002)
    P = [(math.cos(t) * .080 + .018 * math.sin(t * 2), .018 * math.sin(t), R * 1.44 + max(0, math.sin(t)) ** .8 * .115) for t in np.linspace(0, math.pi, 40)]
    ruban('gourde-anse', P, [unit(np.array(q) - [0, 0, R * 1.3]) for q in P], .015, sombre, .003)
    z = 2 * R
    loft('gourde-col', tour([(.018, z - .010), (.0165, z + .006), (.0175, z + .020), (.0150, z + .021)], 32), l)
    loft('gourde-bouchon', tour([(.0135, z + .018), (.0140, z + .036), (.0115, z + .040), (.001, z + .040)], 32), matiere((.36, .22, .12), 'liege', .9, grain=(150, .8, .002), var=.4))
    tube('gourde-fil', [(.014, 0, z + .030), (.034, .004, z + .022), (.040, .002, z - .004), (.022, 0, z - .012)], .0022, sombre, res=2)


def pierre():
    """Une pierre à soulever : un galet de granit, une corde nouée autour pour les mains."""
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=6, radius=1)
    o = bpy.context.object
    o.name = 'pierre'
    V = np.array([v.co for v in o.data.vertices])
    D = np.sign(V) * np.abs(V) ** .86 * [.178, .138, .118]
    for i, v in enumerate(V):
        q = Vector(v)
        D[i] *= 1 + .10 * noise.noise(q * 1.3 + Vector((3, 1, 7))) + .035 * noise.noise(q * 3.7) + .010 * noise.noise(q * 11)
    for n, d in (((.5, -.6, .62), .128), ((-.7, -.35, .5), .150), ((.2, .3, 1), .108), ((-.2, -1, .05), .128)):     # quelques faces éclatées
        n = unit(np.array(n, float))
        e = D @ n - d
        D -= np.clip(e, 0, None)[:, None] * n * .86
    D[:, 2] -= D[:, 2].min() + .006
    o.data.vertices.foreach_set('co', D.astype(np.float32).ravel())
    m, N, L, b = nodes('granit')
    tc = N.new('ShaderNodeTexCoord')
    c = melange(N, L, rampe(N, L, bruit(N, L, tc, 7, 8, .7), .35, .65), (.19, .18, .165), (.34, .32, .29))
    c = melange(N, L, rampe(N, L, bruit(N, L, tc, 150, 3, .7), .56, .62), c, (.055, .052, .050))
    c = melange(N, L, rampe(N, L, bruit(N, L, tc, 115, 3, .7, ), .60, .66, 0, .8), c, (.52, .47, .41))
    ge = N.new('ShaderNodeNewGeometry')
    sp = N.new('ShaderNodeSeparateXYZ')
    L.new(ge.outputs['Normal'], sp.inputs[0])
    mu = N.new('ShaderNodeMath')
    mu.operation = 'MULTIPLY'
    L.new(rampe(N, L, sp.outputs[2], .35, .85), mu.inputs[0])
    L.new(rampe(N, L, bruit(N, L, tc, 11, 6, .75), .50, .60), mu.inputs[1])
    c = melange(N, L, mu.outputs[0], c, (.085, .105, .038))              # la mousse prend sur le dessus
    L.new(c, b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = .88
    relief(N, L, b, bruit(N, L, tc, 45, 8, .75), .55, .006)
    o.data.materials.clear()
    o.data.materials.append(m)
    o.data.shade_smooth()
    bpy.context.view_layer.update()
    from corps_passeur import arbre
    T, corde = arbre([o]), matiere((.40, .31, .19), 'corde', .92, grain=(210, .8, .004), var=.35)

    def ceinture(axe, dec, a0=0.):
        u = unit(np.cross(axe, Z if abs(axe[2]) < .9 else X))
        v = np.cross(axe, u)
        c0 = np.array([0, 0, .105]) + np.array(axe) * dec
        out = []
        for t in np.linspace(0, 2 * math.pi, 60, endpoint=False):
            d = u * math.cos(t) + v * math.sin(t)
            h = T.ray_cast(Vector(c0 + d * .5), Vector(-d), .6)
            out.append(np.array(h[0]) + d * .005 if h[0] is not None else c0 + d * .1)
        out = np.array(out)
        for _ in range(5):
            m_ = (np.roll(out, 1, 0) + 2 * out + np.roll(out, -1, 0)) / 4
            ext = ((m_ - out) * (out - c0)).sum(1) > -2e-5
            out[ext] = m_[ext]
        return out
    for d in (-.012, .012):
        tube('pierre-corde', ceinture(unit(np.array([1, .12, 0])), .052 + d), .0068, corde, cyc=True, res=3)
        tube('pierre-corde', ceinture(unit(np.array([1, -.10, 0])), -.058 + d), .0068, corde, cyc=True, res=3)
    ht = lambda x: np.array(T.ray_cast(Vector((x, 0, .6)), Vector((0, 0, -1)))[0])
    a, b_ = ht(-.058), ht(.052)
    for e in (-.006, .006):                                            # la poignée, entre les deux ceintures
        tube('pierre-poignee', [a + [0, e, .006], a * .8 + b_ * .2 + [0, e, .030], (a + b_) / 2 + [0, e, .040], a * .2 + b_ * .8 + [0, e, .030], b_ + [0, e, .006]], .0068, corde, res=3)
    for i in range(9):
        x = -.026 + i * .0062
        c0 = (a + b_) / 2 + [x + .003, 0, .038 - 3.2 * x * x]
        tube('pierre-surliure', [c0 + [0, math.cos(t) * .0150, math.sin(t) * .0095] for t in np.linspace(0, 2 * math.pi, 18, endpoint=False)], .0036, corde, cyc=True, res=2)


def craie():
    """Un sac de craie : une petite bourse de toile, son bord roulé, blanche de poudre, son lacet."""
    toile = etoffe((.115, .150, .165), 'toile-craie', .92, 420, .34, None, .15, .012)
    poudre = matiere((.86, .85, .82), 'craie', .98, grain=(120, .8, .004), var=.08)
    n, H = 96, .150
    prof = [(.001, .000), (.052, .001), (.064, .010), (.070, .035), (.070, .070), (.064, .105), (.058, .128), (.060, .146), (.068, .153), (.070, .147), (.064, .140), (.055, .134), (.052, .118)]
    P = np.zeros((len(prof), n, 3))
    for i, (r, z) in enumerate(prof):
        for j, t in enumerate(np.linspace(0, 2 * math.pi, n, endpoint=False)):
            fr = math.exp(-((z - .122) / .022) ** 2)
            rr = r * (1 + .040 * fr * math.sin(17 * t + 1.3 * math.sin(3 * t)) + .030 * math.sin(3 * t + z * 30) + .022 * math.sin(5 * t - z * 60))
            P[i, j] = (math.cos(t) * rr + .012 * z / H, math.sin(t) * rr * .94, z + .004 * math.sin(2 * t + .5) * (z / H))
    o = loft('craie-sac', P, toile)
    subdiv(o, 2)
    N = toile.node_tree                                                 # la poudre blanchit le bord et coule le long des plis
    L, b = N.links, next(q for q in N.nodes if q.type == 'BSDF_PRINCIPLED')
    base = b.inputs['Base Color'].links[0].from_socket
    tc = N.nodes.new('ShaderNodeTexCoord')
    sp = N.nodes.new('ShaderNodeSeparateXYZ')
    L.new(tc.outputs['Generated'], sp.inputs[0])
    ad = N.nodes.new('ShaderNodeMath')
    ad.operation = 'ADD'
    L.new(sp.outputs[2], ad.inputs[0])
    mu = N.nodes.new('ShaderNodeMath')
    mu.operation = 'MULTIPLY_ADD'
    mu.inputs[1].default_value, mu.inputs[2].default_value = .9, -.45
    L.new(bruit(N.nodes, L, tc, 6, 8, .75), mu.inputs[0])
    L.new(mu.outputs[0], ad.inputs[1])
    L.new(melange(N.nodes, L, rampe(N.nodes, L, ad.outputs[0], .55, .98, 0, .92), base, (.80, .79, .76)), b.inputs['Base Color'])
    rg = alea(4)
    Q = np.array([[(math.cos(t) * r + .011, math.sin(t) * r * .94, .118 + .014 * (1 - (r / .055) ** 2) + rg.normal(0, .0011)) for t in np.linspace(0, 2 * math.pi, 40, endpoint=False)] for r in np.linspace(.056, .001, 12)])
    loft('craie-poudre', Q, poudre)
    for x, y, z, r in ((.020, -.014, .135, .017), (-.010, .010, .134, .015), (.030, .016, .132, .013)):
        bpy.ops.mesh.primitive_cube_add(size=r * 1.7, location=(x, y, z), rotation=(.4 + x * 20, .5, y * 40))
        c = bpy.context.object
        c.data.materials.append(poudre)
        e = c.modifiers.new('b', 'BEVEL')
        e.width, e.segments = r * .28, 3
    lacet = matiere((.42, .12, .05), 'lacet', .85, grain=(200, .8, .002), var=.3)
    tube('craie-lacet', [(math.cos(t) * .0615 + .010, math.sin(t) * .058, .121 + .002 * math.sin(3 * t)) for t in np.linspace(0, 2 * math.pi, 60, endpoint=False)], .0028, lacet, cyc=True, res=2)
    for g, l_ in ((-1, .070), (1, .092)):
        tube('craie-lacet', [(.012 + g * .004, -.056, .121), (.012 + g * .016, -.066, .110), (.012 + g * .020, -.071, .121 - l_ * .6), (.012 + g * .017, -.070, .121 - l_)], .0028, lacet, res=2)
        tube('craie-noeud', [(.012 + g * .017, -.070, .121 - l_ + .004), (.012 + g * .017, -.0705, .121 - l_ - .006)], .0052, lacet, res=3)
    tube('craie-anse', [(-.055, .020, .110), (-.075, .026, .150), (-.050, .032, .172), (-.030, .044, .135)], .0042, lacet, res=3)


def ballon():
    """Un ballon de cuir cousu main, dix-huit panneaux, son lacet : l'ancien ballon, valable pour tous les jeux."""
    R = .112
    m = cuir((.235, .095, .034), 'cuir-ballon', .48, .5)
    fonce = matiere((.030, .016, .010), 'couture-ballon', .9)
    n = 40
    centre = np.array([0, 0, R])
    fils = []
    for axe in range(3):
        for sg in (-1, 1):
            for bande in range(3):
                P = np.zeros((14, n, 3))
                for i, a in enumerate(np.linspace(0, 1, 14)):
                    for j, b in enumerate(np.linspace(-1, 1, n)):
                        v = -1 + (bande + a) * 2 / 3
                        q = np.array([math.tan(v * math.pi / 4), math.tan(b * math.pi / 4), 1.])
                        q = unit(q)
                        bord = min(a, 1 - a, (1 - abs(b)) * 1.5)
                        r = R * (1 - .034 * math.exp(-bord / .055))      # les panneaux se gonflent entre les coutures
                        c = np.zeros(3)
                        c[(axe + 0) % 3], c[(axe + 1) % 3], c[(axe + 2) % 3] = q[2] * sg, q[0], q[1] * sg
                        P[i, j] = c * r
                o = loft('ballon', P @ rot(X, 24).T @ rot(Z, 20).T + centre, m, ferme=False)
                e = o.modifiers.new('ep', 'SOLIDIFY')
                e.thickness, e.offset = .003, -1
                fils += [o]
    M = rot(Z, 20) @ rot(X, 24)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=R * .955, segments=48, ring_count=24, location=centre)
    bpy.context.object.data.materials.append(fonce)
    lacet = matiere((.62, .50, .34), 'lacet-ballon', .8, grain=(200, .8, .002), var=.2)
    # le laçage, tourné vers celui qui regarde
    f = lambda x, y: (lambda d: d * R * 1.012 + centre)(unit(np.array([x, -1, y + .30])))
    for i in range(6):
        y = -.20 + i * .080
        tube('ballon-lacet', [f(-.062, y - .014), f(-.030, y - .006) + [0, -.003, 0], f(.030, y + .006) + [0, -.003, 0], f(.062, y + .014)], .0030, lacet, res=2)
    tube('ballon-fente', [f(0, y) - [0, -.001, 0] for y in np.linspace(-.24, .24, 12)], .0026, fonce, res=2)


def natte():
    """Une natte de jonc tressé, roulée et liée de deux cordons, posée debout."""
    L_, R_ = .56, .066
    m, N, Li, b = nodes('jonc')
    uv = N.new('ShaderNodeUVMap')
    uv.uv_map = 'uv'
    img = bpy.data.images.new('jonc', 1024, 1024)
    u, v = np.meshgrid(np.arange(1024) / 1024, np.arange(1024) / 1024)
    brins, rangs = 84, 44
    brin, rang = np.floor(v * brins), np.floor(u * rangs)
    dessus = ((brin + np.floor(rang / 2)) % 2) < 1              # un sergé : deux dessus, deux dessous
    haut = np.where(dessus, np.sin(math.pi * (u * rangs / 2 % 1)) ** .4, .62) * np.sin(math.pi * (v * brins % 1)) ** .5
    rg = alea(2)
    ton = rg.uniform(.80, 1.10, brins)[brin.astype(int)] * (.9 + .1 * np.sin(u * 40 + brin))
    px = np.array([.80, .69, .47])[None, None] * (ton * (.55 + .45 * haut))[..., None]
    lis = ((v > .055) & (v < .11)) | ((v > .89) & (v < .945))
    px[lis] = np.array([.56, .24, .15]) * (.55 + .45 * haut[lis])[:, None]
    img.pixels = np.dstack([px, np.ones((1024, 1024))]).astype(np.float32).ravel()
    img.pack()
    t = N.new('ShaderNodeTexImage')
    t.image = img
    Li.new(uv.outputs[0], t.inputs[0])
    Li.new(t.outputs[0], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = .62
    relief(N, Li, b, t.outputs[0], .7, .004)
    n, k, tours = 260, 60, 4.6
    a = np.linspace(0, tours * 2 * math.pi, n)
    r = .010 + (R_ - .010) * a / a[-1]
    P = []
    for z in np.linspace(0, L_, k):
        serre = 1 - .10 * (math.exp(-((z - .14) / .016) ** 2) + math.exp(-((z - .42) / .016) ** 2))
        biais = .010 * (a / a[-1] - .5) * (z > L_ - .02)
        P.append(np.c_[np.cos(a) * r * serre * (1 + .02 * math.sin(z * 30)), np.sin(a) * r * serre, np.full(n, z) + biais])
    o = loft('natte', np.array(P), m, ferme=False)
    lon = np.r_[0, np.cumsum(np.hypot(np.diff(np.cos(a) * r), np.diff(np.sin(a) * r)))]
    ul = o.data.uv_layers.get('uv') or o.data.uv_layers.new(name='uv')
    for f in o.data.polygons:
        for li, vi in zip(f.loop_indices, f.vertices):
            ul.data[li].uv = (lon[vi % n] / .28, (vi // n) / (k - 1))
    e = o.modifiers.new('ep', 'SOLIDIFY')
    e.thickness, e.offset = .0065, -1
    c = matiere((.30, .10, .045), 'cordon-natte', .88, grain=(210, .8, .003), var=.3)
    for z in (.135, .145, .415, .425):
        tube('natte-cordon', [(math.cos(q) * R_ * .925, math.sin(q) * R_ * .925, z) for q in np.linspace(0, 2 * math.pi, 40, endpoint=False)], .0042, c, cyc=True, res=2)
    for z in (.14, .42):
        for g in (-1, 1):
            tube('natte-noeud', [(0, -R_ * .93, z), (g * .022, -R_ * 1.12, z + .012), (g * .026, -R_ * 1.10, z - .012), (g * .012, -R_ * 1.02, z - .045)], .0034, c, res=2)


FAIRE = dict(endurance=gourde, force=pierre, technique=craie, jeu=ballon, mobilite=natte)
PENCHE = dict(mobilite=rot(Y, 7) @ rot(X, -4), endurance=rot(X, -9))


def objet(famille, sol=lambda x, y: 0.):
    """L'objet de cette famille, posé au sol à sa place."""
    x, y, t = PLACES[famille]
    return place(nouveaux(FAIRE[famille]), pose((x, y, sol(x, y) - .003), rot(Z, t) @ PENCHE.get(famille, np.eye(3)), .88 if famille == 'force' else 1.))
