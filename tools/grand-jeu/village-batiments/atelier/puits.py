"""Le puits. Le modèle sain est celui du jeu, sans retouche (village/atelier/village.py, « puits ») : ce script lui donne seulement ses deux états de dégâts.
usage : puits.py 1, puis node emballer.mjs puits
Le treuil, sa corde et son seau bougent, le jeu les dessine : les deux poteaux qui les portent tiennent donc toujours."""
from commun import *
SITE, AZ = 'puits', W.AZ; W.pierre = pierre                                       # de loin, des pierres plus simples
margelle = lambda y, z: lambda c, mat: mat == 'mur' and c[1] > y + .28 * abs(c[0] - .1) and c[2] < z
DEGATS = {1: {1: [DG.boite(-2, 2, 2.2, 2.9, -2, AZ - .1, ('bois',)), lambda c, mat, t: mat == 'mur' and c[1] > .55 and c[2] < -.4 and c[0] > .1],
              2: [DG.boite(-2, 2, 2.2, 3.1, AZ - .1, 2, ('bois',)), margelle(.05, -.25), lambda c, mat, t: mat == 'bois' and c[0] < -.9 and c[1] > 1.6 and t < 1.0]}}
ECLATS = {1: [(1, (.7, .7, -.8), -3, .55), (2, (0, 2.5, .4), 1), (2, (-.6, .5, -.8), -4, .6), (2, (-1.06, 2.5, AZ), 2)]}


def tombe(d, m, g, n):
    te = (.50, .46, .40); pan = lambda s: lambda c, mat, k: mat == 'bois' and k in (1, 2) and 2.2 < c[1] < 2.8 and (c[2] - AZ) * s > .05
    # la couverture est d'une pièce : les planches, elles, tombent une à une
    def planches(L, y0, y1, z0, z1):
        for x, u, v in L: a, b = (np.array([x + g.uniform(-.02, .02), y0 + (y1 - y0) * t, z0 + (z1 - z0) * t]) for t in (u, v)); poutre(m, g, a, b, .20, tuple(np.array(te) * g.uniform(.8, 1.15)), .25)
    d.etat(3); planches([(-1.25, .0, 1.), (-1.02, .35, 1.), (-.4, .72, 1.), (1.0, .55, 1.), (1.24, .0, 1.)], 2.16, 2.84, AZ - .84, AZ); bris(m, g, -.4, -1.75, .7, 5, te, (.5, .95), (.19, .035)); gravats(m, g, .9, -1.35, .4, 4, NEUVE, (.13, .20))
    d.etat(5); gravats(m, g, .1, -1.35, .9, 11, NEUVE, (.13, .22)); bris(m, g, -.9, -1.7, 1.0, 8, te, (.5, 1.0), (.19, .035), .5); bris(m, g, 1.5, .8, .7, 5, te, (.5, 1.0), (.19, .035), .4)
    poutre(m, g, (-1.43, 1.0, -.95), (1.0, 2.86, AZ), .15, (.42, .36, .30), .5); planches([(1.24, .0, 1.), (1.0, .5, 1.)], 2.16, 2.84, AZ + .84, AZ)


if __name__ == '__main__':
    fabriquer('puits', SITE, [int(a) for a in sys.argv[1:]] or [1], lambda m, g, n: W.puits(m, g), None, (DEGATS, tombe, ECLATS))
