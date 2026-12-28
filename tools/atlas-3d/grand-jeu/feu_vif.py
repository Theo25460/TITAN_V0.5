"""Un vrai feu : des gaz chauds qui montent, se tordent et s'éteignent (petite simulation de fluide), au lieu de cônes pleins.

Le coeur est presque blanc et transparent, les langues se détachent et meurent, aucun bord n'est net. La suite boucle sans couture.
usage : feu_vif.py calcul [graine]      écrit $ATLAS_TRAVAIL/feu/<graine>.npz ; feu_vif.py planche [graine]
"""
import math
import os
import sys

import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [ICI, os.path.join(ICI, '..')]
N, NX, NY, RACCORD = 108, 208, 320, 26                                        # images de la boucle, mailles, images fondues au raccord
LARG, HAUT = 1.04, 1.60                                                       # mètres couverts, pour un feu de taille 1


def fichier(graine):
    from communs import travail
    os.makedirs(travail('feu'), exist_ok=True)
    return travail(f'feu/{graine}.npz')


def calcul(graine=1, pas=3):
    r = np.random.default_rng(graine)
    Yg, Xg = np.mgrid[0:NY, 0:NX].astype(float)
    x = (Xg / NX - .5) * LARG
    y = Yg / NY * HAUT
    u, v, T = np.zeros((NY, NX)), np.zeros((NY, NX)), np.zeros((NY, NX))
    kx, ky = np.meshgrid(2 * np.pi * np.fft.rfftfreq(NX), 2 * np.pi * np.fft.fftfreq(NY))
    k2 = (2 - 2 * np.cos(kx)) + (2 - 2 * np.cos(ky))
    k2[0, 0] = 1
    foyers = [(q + r.uniform(-.02, .02), r.uniform(.028, .050) * (1.25 - 2.2 * abs(q)), r.uniform(.05, .12) + .10 * (.2 - abs(q)), r.uniform(0, 6.28), r.uniform(.8, 2.2)) for q in np.linspace(-.20, .20, 9)]
    dt = 1 / (24 * pas)
    ech = NX / LARG
    im = []
    tot = N + RACCORD
    chauffe = 60
    adv = lambda q, a, b: map_coordinates(q, [b, a], order=1, mode='nearest')
    for f in range(-chauffe, tot):
        for s in range(pas):
            t = f / 24 + s * dt
            src = np.zeros_like(T)
            for x0, w, y0, ph, om in foyers:
                a = .5 + .5 * math.sin(om * 2 * t + ph) * math.sin(om * 3.7 * t + 2 * ph)
                src += (.25 + 1.0 * a) * (1.15 - 2.6 * abs(x0)) * np.exp(-((x - x0 - .02 * math.sin(3 * t + ph)) / w) ** 2 - ((y - y0) / .035) ** 2)
            T = np.maximum(T, np.clip(src * 1.05, 0, 1.15))
            bruit_ = gaussian_filter(r.normal(0, 1, (NY // 8, NX // 8)), 1)
            bruit_ = np.kron(bruit_, np.ones((8, 8)))[:NY, :NX]
            v += dt * (7.5 * T)                                              # l'air chaud monte
            u += dt * bruit_ * 34 * T
            w_ = np.gradient(v, axis=1) - np.gradient(u, axis=0)              # tourbillons entretenus : les langues s'enroulent
            gy, gx = np.gradient(np.abs(w_))
            n = np.hypot(gx, gy) + 1e-5
            u += dt * 9 * gy / n * w_
            v -= dt * 9 * gx / n * w_
            a, b = Xg - dt * u * ech, Yg - dt * v * ech
            u, v, T = adv(u, a, b), adv(v, a, b), adv(T, a, b)
            d = (np.roll(u, -1, 1) - u) + (np.roll(v, -1, 0) - v)
            d -= .34 * np.clip(src, 0, 1) * dt * 24                            # ce qui brûle se dilate : la base s'ouvre
            p = np.fft.irfft2(-np.fft.rfft2(d) / k2, s=(NY, NX))
            u -= p - np.roll(p, 1, 1)
            v -= p - np.roll(p, 1, 0)
            u *= .994
            v *= .994
            v[:3], u[:3] = 0, 0
            T = np.maximum(0, T - dt * (1.05 + 1.5 * np.clip(y - .30, 0, 1)))
            T = gaussian_filter(T, .42)
            T[-6:] = 0
        if f >= 0:
            im.append(np.clip(T, 0, 1.2).astype(np.float32)[::-1])
    im = np.array(im)
    q = np.linspace(0, 1, RACCORD + 2)[1:-1][:, None, None]
    im[:RACCORD] = im[:RACCORD] * q + im[N:N + RACCORD] * (1 - q)             # la fin se fond dans le début
    np.savez_compressed(fichier(graine), T=(im[:N] / 1.2 * 65535).astype(np.uint16))


def couleur(T):
    """De la chaleur à la lumière : rouge sombre au bord, orange, or, presque blanc au coeur. Rend RGB (linéaire) et opacité."""
    T = np.clip(T, 0, 1.2)
    k = np.array([0, .10, .28, .50, .72, .95, 1.2])
    C = np.array([[0, 0, 0], [.10, .012, .001], [.62, .115, .008], [1.25, .37, .035], [1.75, .78, .14], [2.1, 1.28, .42], [2.3, 1.7, .85]])
    c = np.stack([np.interp(T, k, C[:, i]) for i in range(3)], -1)
    a = np.clip(1 - np.exp(-2.3 * np.clip(T - .05, 0, 2) ** 1.35), 0, 1)
    return c, a


def image(graine, i, flou=.6):
    T = np.load(fichier(graine))['T'][int(i) % N].astype(np.float32) / 65535 * 1.2
    return couleur(gaussian_filter(T, flou))


class Brasier:
    """Le feu posé dans une scène : trois nappes de gaz, l'une derrière l'autre, tournées vers la caméra. poser(t) avance la boucle."""
    COUCHES = ((1, .02, .10, .96, 0), (2, -.07, .00, .80, 37), (3, .08, -.09, .62, 71))      # graine, x, profondeur, échelle, décalage

    def __init__(s, lieu, taille=1., vers=(0, -10), force=1.5, bas=.02):
        import bpy
        s.L, s.garde = [], True
        a = math.atan2(vers[0] - lieu[0], -(vers[1] - lieu[1]))
        ca, sa = math.cos(a), math.sin(a)
        for g, dx, dy, e, dec in s.COUCHES:
            if not os.path.exists(fichier(g)):
                calcul(g)
            l, h = LARG * e * taille, HAUT * e * taille
            me = bpy.data.meshes.new('gaz')
            me.from_pydata([(-l / 2, 0, 0), (l / 2, 0, 0), (l / 2, 0, h), (-l / 2, 0, h)], [], [(0, 1, 2, 3)])
            uv = me.uv_layers.new(name='uv')
            for q, c in zip(uv.data, ((0, 0), (1, 0), (1, 1), (0, 1))):
                q.uv = c
            o = bpy.data.objects.new('gaz', me)
            o.location = (lieu[0] + (dx * ca - dy * sa) * taille, lieu[1] + (dx * sa + dy * ca) * taille, lieu[2] + bas)
            o.rotation_euler = (0, 0, a)
            o.visible_shadow = o.visible_diffuse = o.visible_volume_scatter = False
            bpy.context.scene.collection.objects.link(o)
            im = bpy.data.images.new(f'gaz-{g}', NX, NY, alpha=True, float_buffer=True)
            im.colorspace_settings.name = 'Non-Color'
            im.alpha_mode = 'CHANNEL_PACKED'
            m = bpy.data.materials.new('gaz')
            m.use_nodes = True
            N, K = m.node_tree.nodes, m.node_tree.links
            N.remove(N['Principled BSDF'])
            t = N.new('ShaderNodeTexImage')
            t.image, t.interpolation, t.extension = im, 'Cubic', 'CLIP'
            em, tr, mx = N.new('ShaderNodeEmission'), N.new('ShaderNodeBsdfTransparent'), N.new('ShaderNodeMixShader')
            em.inputs[1].default_value = force
            K.new(t.outputs['Color'], em.inputs[0])
            K.new(t.outputs['Alpha'], mx.inputs[0])
            K.new(tr.outputs[0], mx.inputs[1])
            K.new(em.outputs[0], mx.inputs[2])
            K.new(mx.outputs[0], next(n for n in N if n.type == 'OUTPUT_MATERIAL').inputs['Surface'])
            me.materials.append(m)
            s.L.append((o, im, np.load(fichier(g))['T'], dec))
        s.objets = [q[0] for q in s.L]
        s.poser(0)
        s.garde = False

    def poser(s, t):
        for o, im, T, dec in s.L:
            q = gaussian_filter(T[int(round(t * N) + dec) % N].astype(np.float32) / 65535 * 1.2, .7)[::-1]
            c, a = couleur(q)
            bord = np.clip(np.minimum(np.arange(NX), np.arange(NX)[::-1]) / 14, 0, 1) * np.clip(np.arange(NY) / 26, 0, 1)[:, None] ** 1.5   # rien ne touche le cadre, le pied se fond dans les braises
            im.pixels.foreach_set(np.concatenate([c, (a * bord)[..., None]], -1).astype(np.float32).ravel())
            im.update()
            if s.garde:
                im.pack()
        return s


if __name__ == '__main__':
    g = int(sys.argv[2]) if len(sys.argv) > 2 else 1
    if sys.argv[1] == 'calcul':
        calcul(g)
    else:
        from PIL import Image
        P = []
        for i in range(0, N, N // 9):
            c, a = image(g, i)
            q = np.clip(c * a[..., None] + np.array([.01, .014, .02]) * (1 - a[..., None]), 0, 1) ** (1 / 2.2)
            P.append((q * 255).astype(np.uint8))
        Image.fromarray(np.concatenate(P[:9], 1)).save(os.path.join(os.environ.get('ATLAS_TRAVAIL', '.'), f'feu-{g}.png'))
