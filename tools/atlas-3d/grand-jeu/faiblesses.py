"""Compléments de la planche des Effacés : leurs silhouettes à l'échelle d'un porteur, et ce qui les apaise (bruit, eau, lumière).

usage : faiblesses.py silhouettes cloche seau lanterne [--essai]
"""
from decor import *
from scene import cam
from human import tube, lantern, grid
from decors import boite

MARCHE = .02


def tour(prof, m, loc, n=72):
    """Un objet tourné : profil (rayon, hauteur)."""
    t = np.linspace(0, math.tau, n, endpoint=False)
    P = np.array([[(loc[0] + r * math.cos(a), loc[1] + r * math.sin(a), loc[2] + z) for a in t] for r, z in prof])
    o = grid('tour', P, m, close=True)
    for p in o.data.polygons:
        p.use_smooth = True
    return o


def chemin_dresse(x0, y0):
    from chemin import ruban, poteau
    K = [(1.3, -4.5, .02), (1.5, 1.0, .02), (2.3, 4.6, .02), (3.7, 8.2, .02), (4.75, 11.6, 1.05), (4.1, 14.6, 3.5), (1.9, 15.6, 5.9), (-.55, 14.0, 7.15), (-1.75, 11.6, 6.85), (-2.0, 9.9, 5.9)]
    C = courbe([(x0 + x, y0 + y, z) for x, y, z in K], 900)
    C[:, 2] = np.maximum(C[:, 2], .02)
    la = np.interp(np.linspace(0, 1, 900), [0, .45, .75, .90, .965, 1], [.80, .82, .78, .72, .52, .16])
    R = ruban(C, la, graine=1)
    i = 838
    Rm = Matrix(np.stack([-R['U'][i], -R['T'][i], R['N'][i]], 1)).to_4x4()
    groupe(poteau, True, 1.9).matrix_world = Matrix.Translation(Vector(C[i] + R['N'][i] * .05)) @ Rm @ Matrix.Rotation(math.radians(-14), 4, 'X')


def silhouettes():
    """Les trois et un porteur, même échelle, vus de loin pour ne rien déformer. Seul le détourage sert."""
    from heron import Heron, EFFACE
    from metier import metier
    o = Heron(EFFACE, (-11.5, 0, 0), -62, 5.3)
    o.poser(pieds={-1: (np.array([-.040, -.20, .05]), .0), 1: (np.array([.036, .15, .005]), 0)}, corps=(0, .0, -.03), tangage=-2, tete=(0, -.085, -.055), regard=(-4, 9), temps=.15)
    groupe(metier, True, 2.75, loc=(1.0, 0, 0), rot=-40, ech=2.05)
    chemin_dresse(10.4, -8)
    importer('porteur-baton', (-7.75, -.5, 0), 180)
    cam((1.1, -120, 4.1), (1.1, 0, 4.1), 24 * 120.5 / 10.6, (2860, 960))
    return dict(transparent=True), None


def poteau_bois(x, y, z0, z1, m, l=.09):
    boite((x, y, (z0 + z1) / 2), (l, l, z1 - z0), m, biseau=.012)


def decor_petit():
    A = ciel('nuit', fond=1.5, appoint=2.4)
    b = mat('chene', (.20, .125, .065), .86, bump=1, scale=12, var=.34)
    return A, b


def flou(o, d, f=1.6):
    o.data.dof.use_dof, o.data.dof.focus_distance, o.data.dof.aperture_fstop = True, d, f


def cloche():
    A, b = decor_petit()
    br = mat('bronze', (.36, .22, .085), .34, 1, bump=.35, scale=26, var=.4)
    fe = mat('fer', (.055, .055, .06), .5, 1, bump=.6, scale=30, var=.3)
    co = mat('corde', (.46, .38, .26), .9, var=.2)
    poteau_bois(.34, .06, -1.2, .52, b, .11)
    boite((.05, .06, .44), (.80, .09, .10), b, biseau=.014)
    boite((.20, .06, .30), (.07, .07, .36), b, rot=(0, 45, 0), biseau=.01)
    e = 1.15
    pr = [(.012, .205), (.045, .200), (.066, .182), (.072, .150), (.078, .095), (.092, .045), (.118, .010), (.128, -.008), (.126, -.016), (.114, -.010), (.088, .030), (.070, .100), (.060, .165), (.01, .185)]
    tour([(r * e, z * e) for r, z in pr], br, (-.06, .06, .10))
    for z in (.055, .16):
        tour([(r, zz) for r, zz in ((.094 if z < .1 else .0835, z * e - .004), (.0985 if z < .1 else .0865, z * e), (.094 if z < .1 else .0835, z * e + .004))], br, (-.06, .06, .10))
    tube('anse', [(-.06 + .035 * math.cos(t), .06, .335 + .05 * math.sin(t)) for t in np.linspace(-.3, math.pi + .3, 14)], .010, fe)
    tour([(.001, .03), (.018, .02), (.024, 0), (.018, -.02), (.001, -.028)], fe, (-.045, .06, .066))
    tube('battant', [(-.06, .06, .28), (-.052, .06, .17), (-.045, .06, .08)], .006, fe)
    tube('tirette', [(-.045, .06, .045), (-.05, .05, -.05), (-.10, .03, -.22), (-.13, .0, -.6)], .007, co)
    sun_ = panneau((-1.2, -.9, .9), (-.05, .06, .15), 11, (.60, .78, 1), .8)
    lampe((.55, -.75, -.10), 5, (1, .58, .26), .10)
    panneau((.9, 1.3, .9), (-.05, .06, .15), 20, (.55, .76, 1), .6)
    flou(cam((-.10, -1.50, .06), (-.02, .06, .155), 38, (900, 675)), 1.5, 2.8)
    return dict(exposition=.75), dict(bloom=.35, seuil=.7)


def seau():
    A, b = decor_petit()
    fe = mat('fer', (.055, .055, .06), .5, 1, bump=.6, scale=30, var=.3)
    co = mat('corde', (.46, .38, .26), .9, var=.2)
    eau = mat('eau', (.012, .020, .024), .03, var=0)
    # la margelle du puits et le seau plein, qui déborde
    r = np.random.default_rng(4)
    boite((-.05, .06, -.05), (1.7, .46, .075), b, biseau=.014)
    boite((.10, .30, -.06), (1.7, .20, .07), b, biseau=.014)
    n = 14
    for i in range(n):
        a = i / n * math.tau
        rr = .118
        boite((rr * math.cos(a), .02 + rr * math.sin(a), .125), (.012, .0515, .27), b, rot=(0, 7 * math.cos(0), math.degrees(a)), biseau=.003, r=r)
    for z, q in ((.05, .121), (.205, .1365)):
        tour([(q, z - .012), (q + .006, z - .010), (q + .006, z + .010), (q, z + .012)], fe, (0, .02, 0))
    tour([(.0001, .232), (.06, .2325), (.118, .2322), (.124, .230)], eau, (0, .02, 0))
    tube('anse', [(.137 * math.cos(t), .02, .235 + .17 * math.sin(t)) for t in np.linspace(0, math.pi, 22)], .006, fe)
    tube('corde', [(0, .02, .405), (.002, .02, .6), (0, .02, 1.4)], .010, co)
    # l'eau qui a débordé luit sur la planche
    t = np.linspace(0, math.tau, 60, endpoint=False)
    for x, y, a_, b_ in ((-.10, -.06, .20, .085), (.21, -.02, .085, .05), (-.36, -.03, .05, .028)):
        q = 1 + .14 * np.sin(3 * t + x * 9) + .08 * np.sin(5 * t + 1)
        grid('flaque', np.array([[(x + a_ * k * u * math.cos(v), y + b_ * k * u * math.sin(v), -.0118 + .0016 * (1 - k ** 6)) for v, u in zip(t, q)] for k in (.01, .5, .85, .96, 1)]), eau, close=True)
    panneau((-1.2, -.9, .9), (0, .06, .15), 11, (.60, .78, 1), .8)
    lampe((.6, -.75, .10), 4.5, (1, .58, .26), .10)
    panneau((.9, 1.3, .9), (0, .06, .15), 26, (.55, .76, 1), .6)
    flou(cam((-.05, -1.35, .52), (0, .03, .135), 38, (900, 675)), 1.42, 2.8)
    return dict(exposition=.75), dict(bloom=.35, seuil=.7)


def lanterne():
    A, b = decor_petit()
    poteau_bois(.30, .05, -1.2, .46, b, .085)
    boite((.10, .05, .40), (.52, .06, .06), b, biseau=.01)
    boite((.19, .05, .30), (.045, .05, .26), b, rot=(0, 45, 0), biseau=.008)
    lantern((-.07, .05, .375), 1.35)
    panneau((-1.2, -.9, .9), (0, .06, .15), 6, (.60, .78, 1), .8)
    panneau((.9, 1.3, .9), (0, .06, .15), 18, (.55, .76, 1), .6)
    flou(cam((-.12, -1.35, .12), (.01, .05, .19), 38, (900, 675)), 1.4, 2.8)
    return dict(exposition=.55), dict(bloom=.6, seuil=.6)


if __name__ == '__main__':
    a = sys.argv[1:]
    ess = '--essai' in a
    for n in [x for x in a if x in ('silhouettes', 'cloche', 'seau', 'lanterne')]:
        t = time.time()
        bpy.ops.wm.read_factory_settings(use_empty=True)
        k, fin = globals()[n]()
        clair = k.pop('transparent', False)
        w, h_ = bpy.context.scene.render.resolution_x, bpy.context.scene.render.resolution_y
        e = .5 if ess else 1
        sc = reglages_rendu(int(w * e), int(h_ * e), 8 if clair else 32 if ess else 128, **k)
        if clair:
            sc.render.film_transparent = True
            sc.render.image_settings.color_mode = 'RGBA'
        p = rendre(travail(f'gj-{n}.png'))
        if clair:
            from PIL import Image
            al = Image.open(p).convert('RGBA').getchannel('A')
            im = Image.new('RGBA', al.size, (16, 20, 24, 0))
            im.putalpha(al)
            im.save(p[:-4] + '-fini.png')
        else:
            finir(p, **fin).save(p[:-4] + '-fini.png')
        print('rendu', n, round(time.time() - t, 1), 's', flush=True)
