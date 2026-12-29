"""Le relief autour du lac : on soulève le terrain, l'eau le creuse, la roche s'éboule quand c'est trop raide. Écrit $JEU_TRAVAIL/relief.npz
usage : relief.py [cote] [tours]"""
import ctypes, math, os, subprocess, sys, time
import numpy as np
from scipy.ndimage import distance_transform_edt, gaussian_filter, zoom
ICI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, ICI)
from outils import _h, rampe
T = os.environ.get('JEU_TRAVAIL', '/tmp/jeu'); CIME = (900., 5600.); DEMI = 9200.


def bruit(x, z, s):
    i, j = np.floor(x).astype(np.int64), np.floor(z).astype(np.int64); fx, fz = x - i, z - j
    u, v = fx ** 3 * (fx * (fx * 6 - 15) + 10), fz ** 3 * (fz * (fz * 6 - 15) + 10)
    a, b, c, d = (_h(i + p, j + q, 0 * i, s) for p, q in ((0, 0), (1, 0), (0, 1), (1, 1)))
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v


def fbm(x, z, o, s):
    r, a, t = 0., 1., 0.
    for k in range(o): r = r + a * bruit(x, z, s + 7 * k); t += a; a *= .5; x, z = 1.62 * x - 1.18 * z + 3.1, 1.18 * x + 1.62 * z - 7.7
    return r / t


def lac(x, z):
    """Distance signée grossière à la rive (>0 dans l'eau) : un bras de lac vers la Cime."""
    ax = CIME[0] / CIME[1] * z + 170 * np.sin(z / 760.)
    w = 300 + 330 * rampe(z, 60, 800) - 1300 * rampe(z, 1500, 3400)
    d = w - np.abs(x - ax) + 60 * np.sin(z / 170.) + 34 * np.sin(z / 61. + x / 90.) + 90 * (bruit(x / 210, z / 210, 33) - .5)
    return np.minimum(d, z + 60)


def main():
    n = int(sys.argv[1]) if len(sys.argv) > 1 else 1536; tours = int(sys.argv[2]) if len(sys.argv) > 2 else 120
    so = os.path.join(T, 'erosion.so'); subprocess.run(['gcc', '-O3', '-march=native', '-shared', '-fPIC', os.path.join(ICI, 'erosion.c'), '-o', so, '-lm'], check=True); L = ctypes.CDLL(so)
    def passe(h, u, sc, k, base, pas, dt, m, t):
        a = np.zeros_like(h); f = lambda q: q.ctypes.data_as(ctypes.c_void_p)
        L.user(f(h), f(u), f(sc), f(k), f(base), f(a), h.shape[0], ctypes.c_float(pas), ctypes.c_float(dt), ctypes.c_float(m), t); return a
    h = None; t0 = time.time()
    for N, tt in ((n // 4, tours * 2), (n // 2, tours), (n, tours // 2)):                                    # du grossier au fin : les vallées d'abord, les ravines ensuite
        pas = 2 * DEMI / (N - 1); c = np.linspace(-DEMI, DEMI, N); x, z = np.meshgrid(c, c); q = lac(x, z)
        base = (q > 0); base[0] = base[-1] = True; base[:, 0] = base[:, -1] = True
        r = np.hypot(x, z); X, Z = x - CIME[0], z - CIME[1]; R = np.hypot(X, Z); a = np.arctan2(Z, X)
        w = np.exp(-(R / 1450) ** 2); X2, Z2 = X - 1500, Z - 700
        u = .30 + .9 * fbm(x / 2600 + 3, z / 2600 + 8, 4, 5) ** 1.5 + 3.0 * w ** 1.2 + .45 * np.exp(-(np.hypot(X2, Z2) / 800) ** 2)
        u *= .35 + .65 * rampe(np.maximum(-q, 0), 0, 1100)
        sc = .62 + .50 * fbm(x / 900 + 1, z / 900, 3, 17) + 1.05 * w ** 1.2 * (1 - .34 * np.cos(3 * (a + 1.2))) + .25 * rampe(r, 3000, 7000)
        k = (.8 + .5 * fbm(x / 500, z / 500, 3, 23)) * (1 - .45 * w)
        if h is None: h = .05 * distance_transform_edt(~base) * pas + 260 * (fbm(x / 1100, z / 1100, 4, 61) - .3) * rampe(np.maximum(-q, 0), 0, 700) + 14 * bruit(x / 90, z / 90, 3) + 5 * np.random.default_rng(4).random((N, N)) + 2300 * np.exp(-R / 1000)      # l'eau part du sommet, dans tous les sens
        else: h = zoom(h, N / h.shape[0], order=1) + pas * .10 * np.random.default_rng(N).random((N, N))
        h[base] = 0; h = h.astype(np.float32).copy()
        A = passe(h, (u * 1.0).astype(np.float32), sc.astype(np.float32), (k * .0075).astype(np.float32), base.astype(np.uint8), pas, 60., .45, tt)
        print(N, round(time.time() - t0, 1), 's', 'max', h.max().round(), 'cime', h[(R < 500)].max().round(), 'reste', np.percentile(h[(R > 2500) & (q < -900)], [50, 90, 99]).round(), flush=True)
    i = np.argmax(np.where(R < 800, h, 0)); d = np.hypot(x - x.flat[i], z - z.flat[i]); h = (h * (1 + .19 * np.exp(-(d / 430) ** 2) - .10 * np.exp(-((d - 900) / 330) ** 2))).astype(np.float32); print('sommet', x.flat[i].round(), z.flat[i].round(), h.max().round())      # la plus haute pointe domine nettement
    np.savez(os.path.join(T, 'relief.npz'), h=h, a=np.log(A).astype(np.float32), demi=DEMI)
    from PIL import Image
    gz, gx = np.gradient(gaussian_filter(h, .6), pas); nn = np.sqrt(gx * gx + gz * gz + 1); l = np.array([-.72, .45, -.42]); l /= np.linalg.norm(l)
    s = np.clip((-gx * l[0] + l[1] - gz * l[2]) / nn, 0, 1) * .8 + .15; s = np.where(q > 0, .05, s); Image.fromarray((np.clip(s, 0, 1) * 255).astype(np.uint8)[::-1]).resize((1200, 1200), Image.LANCZOS).save(os.path.join(T, 'relief-vue.png'))


if __name__ == '__main__': main()
