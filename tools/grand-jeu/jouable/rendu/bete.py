"""Le Grand Héron pour le jeu : le modèle et la marche des planches (atlas-3d/grand-jeu/heron.py, marche.py), posés sur fond transparent, couleur et relief.

usage : bete.py [--spp 16] [--essai]      écrit travail/jeu/p-heron/… comme personnes.py ; etalonner.py gens heron le range ensuite.
"""
from outils import *
from heron import Heron, EFFACE
import argparse
import sys
import importlib.util
_s = importlib.util.spec_from_file_location('marche_heron', os.path.join(os.path.dirname(sys.modules['heron'].__file__), 'marche.py'))      # « marche » est aussi un bâtiment
_m = importlib.util.module_from_spec(_s)
_s.loader.exec_module(_m)
marcher = _m.poser

ECH, PPM, CEL, PIED = 5.2, 76, (512, 512), 16
S = math.sin
lisse = lambda q: q * q * (3 - 2 * q)


def guet(o, t):
    """Arrêté, il regarde les fenêtres, l'une puis l'autre."""
    a = math.tau * t
    o.repos(corps=(0, 0, .004 * S(a)), tangage=.8 * S(a), tete=(.012 * S(a), -.02 + .015 * S(a), -.02 + .012 * S(2 * a)), regard=(26 * S(a), 8 + 5 * S(2 * a)), temps=t)


def sursaut(o, t):
    """La cloche sonne : le cou se dresse, une patte en l'air."""
    q = lisse(min(1, t / .3))
    leve = np.array(o.pied_repos(1), float)
    b = leve + np.array([0, .02, .20]) * q
    o.poser(pieds={-1: (o.pied_repos(-1), 0), 1: (b, .9 * q)}, corps=(0, 0, .010 * q), tangage=-6 * q, tete=(0, .055 * q, .05 * q + .004 * S(math.tau * t * 2)), regard=(30 * q + 6 * S(math.tau * t), -10 * q), temps=t)


def frappe(o, t):
    """Il pose son pied là où il ne faut pas : un pas haut, puis tout le poids."""
    q = lisse(min(1, t / .45)) if t < .45 else 1 - min(1, (t - .45) / .14) ** 2 if t < .59 else 0
    b = np.array(o.pied_repos(1), float) + np.array([0, -.16 * min(1, t / .5), .30 * q])
    e = max(0, 1 - abs(t - .64) / .14)
    o.poser(pieds={-1: (o.pied_repos(-1), 0), 1: (b, .8 * q)}, corps=(0, -.05 * min(1, t / .5), .02 * q - .025 * e), tangage=5 * min(1, t / .5) + 3 * e, tete=(0, -.05 * e, -.03 - .05 * e), regard=(8, 26), temps=t)


PLAN = [('marcher', (45, 90, 135), 20, lambda o, t: marcher(o, t)), ('debout', (45,), 12, guet), ('sursaut', (45,), 14, sursaut), ('frappe', (45,), 14, frappe)]

if __name__ == '__main__':
    a = argparse.ArgumentParser()
    a.add_argument('--spp', type=int, default=16)
    a.add_argument('--essai', action='store_true')
    q = a.parse_args()
    D = os.path.join(SORTIE_EXR, 'p-heron')
    os.makedirs(D, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    t0 = time.time()
    o = Heron(EFFACE, (0, 0, 0), 0, ECH)
    print('modèle', round(time.time() - t0, 1), flush=True)
    ciel_neutre()
    c = bpy.data.cameras.new('c')
    c.type, c.sensor_fit, c.ortho_scale = 'ORTHO', 'VERTICAL', CEL[1] / PPM
    k = bpy.data.objects.new('c', c)
    z = (CEL[1] / 2 - PIED) / PPM
    k.location, k.rotation_euler = (0, -40, z), (math.radians(90), 0, 0)
    sc = bpy.context.scene
    sc.collection.objects.link(k)
    sc.camera = k
    reglages_rendu(*CEL, q.spp, transparent=True, rebonds=3)
    sc.cycles.transparent_max_bounces = 16
    sc.render.use_persistent_data = True
    sc.cycles.adaptive_threshold = .1
    im = sc.render.image_settings
    im.media_type = 'MULTI_LAYER_IMAGE'
    im.file_format = 'OPEN_EXR_MULTILAYER'
    im.color_depth = '16'
    bpy.context.view_layer.use_pass_normal = True
    n_ = 0
    for cy, vues, n, f in PLAN:
        for i in range(n):
            if q.essai and i % 7:
                continue
            f(o, i / n)
            for v in vues:
                o.e.rotation_euler = (0, 0, math.radians(v))
                sc.render.filepath = os.path.join(D, f'{cy}-{v}-{i:02}.exr')
                bpy.ops.render.render(write_still=True)
                n_ += 1
    json.dump(dict(ppm=PPM, cel=CEL, pied=PIED, plan=[(cy, v, n) for cy, v, n, _ in PLAN]), open(D + '.json', 'w'))
    print('héron', n_, 'images', round(time.time() - t0, 1), 's', flush=True)
